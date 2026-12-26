// Copyright 2026 The ng-lynx Authors. Licensed under the Apache License 2.0.

#import <Foundation/Foundation.h>
#import <Lynx/LynxModule.h>

NS_ASSUME_NONNULL_BEGIN

/// Runs the GL calls `LynxCanvas` records (../../src/native.ts). Lynx calls every method on its
/// JavaScript thread, which is the thread that draws.
/// Lynx Autolink finds the marker below in this file and registers the class.
@LynxNativeModule("NgLynxCanvas")
@interface NgLynxCanvasModule : NSObject <LynxModule>

@end

NS_ASSUME_NONNULL_END
