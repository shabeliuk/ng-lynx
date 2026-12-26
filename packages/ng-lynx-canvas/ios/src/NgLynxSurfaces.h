// Copyright 2026 The ng-lynx Authors. Licensed under the Apache License 2.0.

#import <QuartzCore/QuartzCore.h>

NS_ASSUME_NONNULL_BEGIN

/// One element's layer. `generation` counts the sizes it has had.
@interface NgLynxSurface : NSObject
@property(strong) CAEAGLLayer *layer;
@property NSInteger generation;
@end

/// Where an element and the module find each other: by the canvas's id.
@interface NgLynxSurfaces : NSObject
+ (void)setLayer:(CAEAGLLayer *)layer forId:(NSString *)identifier;
+ (nullable NgLynxSurface *)surfaceForId:(NSString *)identifier;
+ (void)removeId:(NSString *)identifier;
@end

NS_ASSUME_NONNULL_END
