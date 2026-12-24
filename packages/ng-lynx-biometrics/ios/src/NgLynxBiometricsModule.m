// Copyright 2026 The ng-lynx Authors. Licensed under the Apache License 2.0.

#import "NgLynxBiometricsModule.h"

#import <LocalAuthentication/LocalAuthentication.h>
#import <stdatomic.h>

// One prompt at a time, in the whole app: iOS can only show one.
static atomic_bool gPrompting = false;

@interface NgLynxBiometricsModule ()
// The open prompt's context, so closing the page closes the prompt. Guarded by @synchronized(self).
@property(nonatomic, strong, nullable) LAContext *openContext;
@end

@implementation NgLynxBiometricsModule

+ (NSString *)name {
  return @"NgLynxBiometrics";
}

+ (NSDictionary<NSString *, NSString *> *)methodLookup {
  return @{
    @"availability" : NSStringFromSelector(@selector(availability:)),
    @"authenticate" : NSStringFromSelector(@selector(authenticate:callback:)),
  };
}

// LocalAuthentication talks to another process, so none of it runs on Lynx's JavaScript thread.
+ (dispatch_queue_t)queue {
  static dispatch_queue_t queue;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    queue = dispatch_queue_create("ng-lynx.biometrics", DISPATCH_QUEUE_SERIAL);
  });
  return queue;
}

#pragma mark - Methods called from JavaScript

- (void)availability:(LynxCallbackBlock)callback {
  dispatch_async([NgLynxBiometricsModule queue], ^{
    LAContext *context = [[LAContext alloc] init];
    NSError *error = nil;
    BOOL ready = [context canEvaluatePolicy:LAPolicyDeviceOwnerAuthenticationWithBiometrics error:&error];
    BOOL credential = [[[LAContext alloc] init] canEvaluatePolicy:LAPolicyDeviceOwnerAuthentication error:nil];

    NSString *status = ready ? @"ready" : [NgLynxBiometricsModule codeForError:error context:context];
    if ([NgLynxBiometricsModule missingFaceIDReason:context]) status = @"unavailable";
    // Only the codes that describe the phone are a status.
    if (![@[ @"ready", @"notEnrolled", @"lockout", @"denied" ] containsObject:status]) status = @"unavailable";

    callback(@{
      @"type" : [NgLynxBiometricsModule typeOf:context],
      @"status" : status,
      @"deviceCredential" : @(credential),
    });
  });
}

- (void)authenticate:(NSDictionary *)options callback:(LynxCallbackBlock)callback {
  NSString *reason = [NgLynxBiometricsModule stringIn:options key:@"reason"];
  NSString *cancelLabel = [NgLynxBiometricsModule stringIn:options key:@"cancelLabel"];
  id credentialOption = options[@"allowDeviceCredential"];
  BOOL allowCredential = [credentialOption isKindOfClass:[NSNumber class]] && [credentialOption boolValue];
  if (reason == nil) {
    // LAContext throws an exception for an empty reason, which would end the app.
    callback(@{@"code" : @"failed", @"message" : @"No reason to show the person."});
    return;
  }
  if (atomic_exchange(&gPrompting, true)) {
    callback(@{@"code" : @"busy", @"message" : @"A biometrics prompt is already open."});
    return;
  }

  dispatch_async([NgLynxBiometricsModule queue], ^{
    void (^finish)(NSString *, NSString *) = ^(NSString *code, NSString *message) {
      @synchronized(self) {
        self.openContext = nil;
      }
      atomic_store(&gPrompting, false);
      callback(message == nil ? @{@"code" : code} : @{@"code" : code, @"message" : message});
    };

    LAContext *context = [[LAContext alloc] init];
    LAPolicy policy = allowCredential ? LAPolicyDeviceOwnerAuthentication
                                      : LAPolicyDeviceOwnerAuthenticationWithBiometrics;
    // An empty title takes the "Enter Password" button away, which would only end in an error here.
    if (!allowCredential) context.localizedFallbackTitle = @"";
    if (cancelLabel != nil) context.localizedCancelTitle = cancelLabel;

    NSError *error = nil;
    BOOL ready = [context canEvaluatePolicy:policy error:&error];
    if ([NgLynxBiometricsModule missingFaceIDReason:context]) {
      finish(@"unavailable", @"Face ID needs NSFaceIDUsageDescription in the app's Info.plist.");
      return;
    }
    if (!ready) {
      finish([NgLynxBiometricsModule codeForError:error context:context], error.localizedDescription);
      return;
    }

    @synchronized(self) {
      self.openContext = context;
    }
    [context evaluatePolicy:policy
            localizedReason:reason
                      reply:^(BOOL success, NSError *_Nullable evaluateError) {
                        if (success) {
                          finish(@"ok", nil);
                        } else {
                          finish([NgLynxBiometricsModule codeForError:evaluateError context:context],
                                 evaluateError.localizedDescription);
                        }
                      }];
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

#pragma mark - Helpers

/// Set only once canEvaluatePolicy: has run.
+ (NSString *)typeOf:(LAContext *)context {
  switch (context.biometryType) {
    case LABiometryTypeFaceID:
      return @"faceID";
    case LABiometryTypeTouchID:
      return @"touchID";
    default:
      break;
  }
  if (@available(iOS 17.0, *)) {
    if (context.biometryType == LABiometryTypeOpticID) return @"opticID";
  }
  return @"none";
}

/// iOS fails Face ID in an app that doesn't say why it wants it. Say so instead of "failed".
+ (BOOL)missingFaceIDReason:(LAContext *)context {
  if (context.biometryType != LABiometryTypeFaceID) return NO;
  id text = [[NSBundle mainBundle] objectForInfoDictionaryKey:@"NSFaceIDUsageDescription"];
  return ![text isKindOfClass:[NSString class]] || [text length] == 0;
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
      return context.biometryType == LABiometryTypeNone ? @"unavailable" : @"denied";
    default:
      return @"failed";
  }
}

+ (nullable NSString *)stringIn:(NSDictionary *)options key:(NSString *)key {
  id value = [options isKindOfClass:[NSDictionary class]] ? options[key] : nil;
  return [value isKindOfClass:[NSString class]] && [value length] > 0 ? value : nil;
}

@end
