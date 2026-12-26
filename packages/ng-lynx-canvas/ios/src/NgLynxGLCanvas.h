// Copyright 2026 The ng-lynx Authors. Licensed under the Apache License 2.0.

#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/// One canvas: an EAGL context, and the framebuffer that stands for WebGL's default one. A frame is
/// drawn into that, then copied to the element's layer, so the drawing buffer can have any size.
@interface NgLynxGLCanvas : NSObject
- (nullable instancetype)initWithSurfaceId:(NSString *)identifier antialias:(BOOL)antialias;
- (void)execute:(NSData *)words strings:(NSArray *)strings present:(BOOL)present;
- (NSString *)query:(NSString *)name args:(NSArray<NSNumber *> *)args text:(NSString *)text;
- (NSString *)decodeImage:(NSData *)bytes;
@end

NS_ASSUME_NONNULL_END
