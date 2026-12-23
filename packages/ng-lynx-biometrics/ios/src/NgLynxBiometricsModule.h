// Copyright 2026 The ng-lynx Authors. Licensed under the Apache License 2.0.

#import <Foundation/Foundation.h>
#import <Lynx/LynxModule.h>

NS_ASSUME_NONNULL_BEGIN

/// Face ID, Touch ID and the passcode for `LynxBiometrics` (../../src/biometrics.ts).
/// Lynx Autolink finds the marker below in this file and registers the class.
@LynxNativeModule("NgLynxBiometrics")
@interface NgLynxBiometricsModule : NSObject <LynxModule>

@end

NS_ASSUME_NONNULL_END
