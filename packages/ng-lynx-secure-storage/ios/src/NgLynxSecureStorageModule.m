// Copyright 2026 The ng-lynx Authors. Licensed under the Apache License 2.0.

#import "NgLynxSecureStorageModule.h"

#import <LocalAuthentication/LocalAuthentication.h>
#import <Security/Security.h>
#import <stdatomic.h>

// One prompt at a time, in the whole app: iOS can only show one.
static atomic_bool gPrompting = false;

static NSDictionary *Answer(NSString *code, NSString *_Nullable message) {
  return message == nil ? @{@"code" : code} : @{@"code" : code, @"message" : message};
}

@interface NgLynxSecureStorageModule ()
// The open prompt's context, so closing the page closes the prompt. Guarded by @synchronized(self).
@property(nonatomic, strong, nullable) LAContext *openContext;
@end

@implementation NgLynxSecureStorageModule

+ (NSString *)name {
  return @"NgLynxSecureStorage";
}

+ (NSDictionary<NSString *, NSString *> *)methodLookup {
  return @{
    @"getItem" : NSStringFromSelector(@selector(getItem:callback:)),
    @"setItem" : NSStringFromSelector(@selector(setItem:callback:)),
    @"hasItem" : NSStringFromSelector(@selector(hasItem:callback:)),
    @"removeItem" : NSStringFromSelector(@selector(removeItem:callback:)),
    @"clear" : NSStringFromSelector(@selector(clear:)),
  };
}

// The Keychain is another process, so none of it runs on Lynx's JavaScript thread. One queue for the
// whole app keeps calls in order. Nothing on it waits for the person.
+ (dispatch_queue_t)queue {
  static dispatch_queue_t queue;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    queue = dispatch_queue_create("ng-lynx.secure-storage", DISPATCH_QUEUE_SERIAL);
  });
  return queue;
}

#pragma mark - Methods called from JavaScript

- (void)getItem:(NSDictionary *)options callback:(LynxCallbackBlock)callback {
  NSString *key = [NgLynxSecureStorageModule stringIn:options key:@"key"];
  if (key == nil) return callback([NgLynxSecureStorageModule noKey]);
  NSString *reason = [NgLynxSecureStorageModule stringIn:options key:@"reason"];
  NSString *cancelLabel = [NgLynxSecureStorageModule stringIn:options key:@"cancelLabel"];
  dispatch_async([NgLynxSecureStorageModule queue], ^{
    // The protected one first: if both exist, a write was cut short, and the prompt is the safe side.
    OSStatus found = [NgLynxSecureStorageModule find:key protected:YES];
    if (found == errSecItemNotFound) {
      callback([NgLynxSecureStorageModule read:key protected:NO context:nil]);
    } else if (found != errSecSuccess) {
      callback([NgLynxSecureStorageModule failure:found]);
    } else if (reason == nil) {
      callback(Answer(@"needsReason", nil));
    } else {
      [self promptFor:key reason:reason cancelLabel:cancelLabel callback:callback];
    }
  });
}

- (void)setItem:(NSDictionary *)options callback:(LynxCallbackBlock)callback {
  NSString *key = [NgLynxSecureStorageModule stringIn:options key:@"key"];
  if (key == nil) return callback([NgLynxSecureStorageModule noKey]);
  NSData *value = [[NgLynxSecureStorageModule stringIn:options key:@"value"] dataUsingEncoding:NSUTF8StringEncoding];
  id protectedOption = options[@"requireBiometrics"];
  BOOL protected = [protectedOption isKindOfClass:[NSNumber class]] && [protectedOption boolValue];
  if (value == nil) return callback(Answer(@"failed", @"No value."));
  dispatch_async([NgLynxSecureStorageModule queue], ^{
    callback(protected ? [NgLynxSecureStorageModule storeProtected:value key:key]
                       : [NgLynxSecureStorageModule storePlain:value key:key]);
  });
}

- (void)hasItem:(NSDictionary *)options callback:(LynxCallbackBlock)callback {
  NSString *key = [NgLynxSecureStorageModule stringIn:options key:@"key"];
  if (key == nil) return callback([NgLynxSecureStorageModule noKey]);
  dispatch_async([NgLynxSecureStorageModule queue], ^{
    OSStatus status = [NgLynxSecureStorageModule find:key protected:YES];
    if (status == errSecItemNotFound) status = [NgLynxSecureStorageModule find:key protected:NO];
    if (status != errSecSuccess && status != errSecItemNotFound) {
      callback([NgLynxSecureStorageModule failure:status]);
      return;
    }
    // @YES, not @(a == b): that is the number 1 in JavaScript.
    callback(@{@"code" : @"ok", @"found" : status == errSecSuccess ? @YES : @NO});
  });
}

- (void)removeItem:(NSDictionary *)options callback:(LynxCallbackBlock)callback {
  NSString *key = [NgLynxSecureStorageModule stringIn:options key:@"key"];
  if (key == nil) return callback([NgLynxSecureStorageModule noKey]);
  dispatch_async([NgLynxSecureStorageModule queue], ^{
    callback([NgLynxSecureStorageModule removeKey:key]);
  });
}

- (void)clear:(LynxCallbackBlock)callback {
  dispatch_async([NgLynxSecureStorageModule queue], ^{
    callback([NgLynxSecureStorageModule removeKey:nil]);
  });
}

/// The page is gone: take its prompt with it.
- (void)destroy {
  LAContext *context = nil;
  @synchronized(self) {
    context = self.openContext;
    self.openContext = nil;
  }
  [context invalidate];
}

#pragma mark - The prompt

- (void)promptFor:(NSString *)key
           reason:(NSString *)reason
      cancelLabel:(nullable NSString *)cancelLabel
         callback:(LynxCallbackBlock)callback {
  if (atomic_exchange(&gPrompting, true)) {
    callback(Answer(@"busy", @"A secure storage prompt is already open."));
    return;
  }
  void (^finish)(NSDictionary *) = ^(NSDictionary *answer) {
    @synchronized(self) {
      self.openContext = nil;
    }
    atomic_store(&gPrompting, false);
    callback(answer);
  };

  LAContext *context = [[LAContext alloc] init];
  // Takes the "Enter Password" button away: a passcode doesn't open these values.
  context.localizedFallbackTitle = @"";
  if (cancelLabel != nil) context.localizedCancelTitle = cancelLabel;
  NSDictionary *problem = [NgLynxSecureStorageModule problemWithBiometrics:context];
  if (problem != nil) {
    finish(problem);
    return;
  }
  // Shown if the Keychain should ask for itself.
  context.localizedReason = reason;

  @synchronized(self) {
    self.openContext = context;
  }
  // Asking first, rather than letting the read below prompt, gives LAError's codes and keeps the
  // queue free while the person decides. The Keychain still holds the context against the item's own
  // rule. evaluateAccessControl: would say the same, but always fails on a simulator, which has no
  // "current set" of faces.
  [context evaluatePolicy:LAPolicyDeviceOwnerAuthenticationWithBiometrics
          localizedReason:reason
                    reply:^(BOOL success, NSError *_Nullable error) {
                      if (!success) {
                        finish(Answer([NgLynxSecureStorageModule codeForError:error context:context],
                                      error.localizedDescription));
                        return;
                      }
                      dispatch_async([NgLynxSecureStorageModule queue], ^{
                        finish([NgLynxSecureStorageModule read:key protected:YES context:context]);
                      });
                    }];
}

/// Nil if a prompt can be shown.
+ (nullable NSDictionary *)problemWithBiometrics:(LAContext *)context {
  NSError *error = nil;
  BOOL ready = [context canEvaluatePolicy:LAPolicyDeviceOwnerAuthenticationWithBiometrics error:&error];
  if (context.biometryType == LABiometryTypeFaceID) {
    // iOS fails Face ID in an app that doesn't say why it wants it.
    id text = [[NSBundle mainBundle] objectForInfoDictionaryKey:@"NSFaceIDUsageDescription"];
    if (![text isKindOfClass:[NSString class]] || [text length] == 0) {
      return Answer(@"unavailable", @"Face ID needs NSFaceIDUsageDescription in the app's Info.plist.");
    }
  }
  return ready ? nil : Answer([self codeForError:error context:context], error.localizedDescription);
}

+ (NSString *)codeForError:(nullable NSError *)error context:(LAContext *)context {
  if (![error.domain isEqualToString:LAErrorDomain]) return @"failed";
  switch (error.code) {
    case LAErrorUserCancel:
    case LAErrorSystemCancel:
    case LAErrorAppCancel:
    case LAErrorUserFallback:
      return @"canceled";
    case LAErrorBiometryLockout:
      return @"lockout";
    case LAErrorBiometryNotEnrolled:
    case LAErrorPasscodeNotSet:
      return @"notEnrolled";
    case LAErrorBiometryNotAvailable:
      // With a sensor there, it's the person's own "no" to Face ID in this app.
      if (context.biometryType != LABiometryTypeNone) return @"denied";
      return @"unavailable";
    default:
      return @"failed";
  }
}

#pragma mark - The Keychain

/// Two sets of items, because a value's protection can't be changed or updated without a prompt.
+ (NSMutableDictionary *)query:(nullable NSString *)key protected:(BOOL)protected {
  NSString *app = [[NSBundle mainBundle] bundleIdentifier] ?: @"app";
  NSMutableDictionary *query = [@{
    (__bridge id)kSecClass : (__bridge id)kSecClassGenericPassword,
    (__bridge id)kSecAttrService :
        [NSString stringWithFormat:@"%@.ng-lynx-secure-storage%@", app, protected ? @".biometrics" : @""],
  } mutableCopy];
  if (key != nil) query[(__bridge id)kSecAttrAccount] = key;
  return query;
}

/// The value is lost when a face or finger is added, or the passcode is turned off.
+ (nullable SecAccessControlRef)createBiometricAccess:(NSError **)error CF_RETURNS_RETAINED {
  CFErrorRef cfError = NULL;
  SecAccessControlRef access = SecAccessControlCreateWithFlags(
      NULL, kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly, kSecAccessControlBiometryCurrentSet, &cfError);
  NSError *made = (__bridge_transfer NSError *)cfError;
  if (error != NULL) *error = made;
  return access;
}

/// Whether the item is there: errSecSuccess or errSecItemNotFound. Never prompts.
+ (OSStatus)find:(NSString *)key protected:(BOOL)protected {
  NSMutableDictionary *query = [self query:key protected:protected];
  LAContext *silent = [[LAContext alloc] init];
  silent.interactionNotAllowed = YES;
  query[(__bridge id)kSecUseAuthenticationContext] = silent;
  OSStatus status = SecItemCopyMatching((__bridge CFDictionaryRef)query, NULL);
  if (!protected) return status;
  // "It would have to ask" is a yes. "No answer would do" means another face or finger was added.
  if (status == errSecInteractionNotAllowed) return errSecSuccess;
  return status == errSecAuthFailed ? errSecItemNotFound : status;
}

+ (NSDictionary *)read:(NSString *)key protected:(BOOL)protected context:(nullable LAContext *)context {
  NSMutableDictionary *query = [self query:key protected:protected];
  query[(__bridge id)kSecReturnData] = @YES;
  if (context != nil) query[(__bridge id)kSecUseAuthenticationContext] = context;
  CFTypeRef data = NULL;
  OSStatus status = SecItemCopyMatching((__bridge CFDictionaryRef)query, &data);
  if (status == errSecItemNotFound) return Answer(@"ok", nil);
  // The person was confirmed, and the item still refuses: it was stored for another set of faces.
  if (protected && status == errSecAuthFailed) return Answer(@"ok", nil);
  if (status != errSecSuccess) return [self failure:status];
  NSString *value = [[NSString alloc] initWithData:(__bridge_transfer NSData *)data encoding:NSUTF8StringEncoding];
  if (value == nil) return Answer(@"failed", @"The stored value isn't text.");
  return @{@"code" : @"ok", @"value" : value};
}

+ (NSDictionary *)storePlain:(NSData *)value key:(NSString *)key {
  NSMutableDictionary *query = [self query:key protected:NO];
  // After the first unlock, so a read in the background works on a locked phone. This phone only:
  // a backup restored to another one doesn't bring it.
  NSDictionary *content = @{
    (__bridge id)kSecValueData : value,
    (__bridge id)kSecAttrAccessible : (__bridge id)kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
  };
  OSStatus status = SecItemUpdate((__bridge CFDictionaryRef)query, (__bridge CFDictionaryRef)content);
  if (status == errSecItemNotFound) {
    [query addEntriesFromDictionary:content];
    status = SecItemAdd((__bridge CFDictionaryRef)query, NULL);
  }
  if (status == errSecSuccess) status = [self remove:key protected:YES];
  return status == errSecSuccess ? Answer(@"ok", nil) : [self failure:status];
}

+ (NSDictionary *)storeProtected:(NSData *)value key:(NSString *)key {
  // Before anything is deleted. A lockout passes: the value can be read once it's over.
  NSDictionary *problem = [self problemWithBiometrics:[[LAContext alloc] init]];
  if (problem != nil && ![problem[@"code"] isEqualToString:@"lockout"]) return problem;
  NSError *error = nil;
  id access = (__bridge_transfer id)[self createBiometricAccess:&error];
  if (access == nil) return Answer(@"failed", error.localizedDescription);

  // Updating the item would prompt, so it's made again.
  OSStatus status = [self remove:key protected:YES];
  if (status == errSecSuccess) {
    NSMutableDictionary *item = [self query:key protected:YES];
    item[(__bridge id)kSecValueData] = value;
    item[(__bridge id)kSecAttrAccessControl] = access;
    status = SecItemAdd((__bridge CFDictionaryRef)item, NULL);
  }
  if (status == errSecSuccess) status = [self remove:key protected:NO];
  return status == errSecSuccess ? Answer(@"ok", nil) : [self failure:status];
}

/// A nil key removes everything.
+ (NSDictionary *)removeKey:(nullable NSString *)key {
  OSStatus plain = [self remove:key protected:NO];
  OSStatus protected = [self remove:key protected:YES];
  OSStatus status = plain != errSecSuccess ? plain : protected;
  return status == errSecSuccess ? Answer(@"ok", nil) : [self failure:status];
}

+ (OSStatus)remove:(nullable NSString *)key protected:(BOOL)protected {
  OSStatus status = SecItemDelete((__bridge CFDictionaryRef)[self query:key protected:protected]);
  return status == errSecItemNotFound ? errSecSuccess : status;
}

/// A query without a key would match every item.
+ (NSDictionary *)noKey {
  return Answer(@"failed", @"No key.");
}

+ (NSDictionary *)failure:(OSStatus)status {
  NSString *text = (__bridge_transfer NSString *)SecCopyErrorMessageString(status, NULL);
  return Answer(@"failed", [NSString stringWithFormat:@"Keychain error %d: %@", (int)status, text ?: @"unknown"]);
}

#pragma mark - Helpers

+ (nullable NSString *)stringIn:(NSDictionary *)options key:(NSString *)key {
  id value = [options isKindOfClass:[NSDictionary class]] ? options[key] : nil;
  return [value isKindOfClass:[NSString class]] && [value length] > 0 ? value : nil;
}

@end
