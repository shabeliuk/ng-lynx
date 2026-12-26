// Copyright 2026 The ng-lynx Authors. Licensed under the Apache License 2.0.

#import <Lynx/LynxComponentRegistry.h>
#import <Lynx/LynxEvent.h>
#import <Lynx/LynxEventEmitter.h>
#import <Lynx/LynxPropsProcessor.h>
#import <Lynx/LynxUI.h>
#import <OpenGLES/EAGLDrawable.h>
#import <UIKit/UIKit.h>

#import "NgLynxSurfaces.h"

/// A view backed by a layer OpenGL ES can draw into.
@interface NgLynxCanvasView : UIView
@property(nonatomic, copy, nullable) void (^sized)(void);
@end

@implementation NgLynxCanvasView

+ (Class)layerClass {
  return [CAEAGLLayer class];
}

- (instancetype)initWithFrame:(CGRect)frame {
  if (self = [super initWithFrame:frame]) {
    CAEAGLLayer *layer = (CAEAGLLayer *)self.layer;
    layer.opaque = NO;
    layer.contentsScale = UIScreen.mainScreen.scale;
    layer.drawableProperties = @{kEAGLDrawablePropertyColorFormat : kEAGLColorFormatRGBA8};
  }
  return self;
}

- (void)layoutSubviews {
  [super layoutSubviews];
  if (self.sized) self.sized();
}

@end

/// `<ng-canvas>`. The module draws into its layer from Lynx's JavaScript thread.
@interface NgLynxCanvasElement : LynxUI <NgLynxCanvasView *>
@end

@LynxElement("ng-canvas")
@implementation NgLynxCanvasElement {
  NSString *_canvasId;
  CGSize _size;
  BOOL _announced;
}

- (NgLynxCanvasView *)createView {
  NgLynxCanvasView *view = [NgLynxCanvasView new];
  __weak NgLynxCanvasElement *weak = self;
  view.sized = ^{
    [weak publish];
  };
  return view;
}

LYNX_PROP_SETTER("canvas-id", setCanvasId, NSString *) {
  _canvasId = [value copy];
  _size = CGSizeZero;
  [self publish];
}

- (void)publish {
  CGSize size = self.view.bounds.size;
  if (!_canvasId || size.width < 1 || size.height < 1 || CGSizeEqualToSize(size, _size)) return;
  _size = size;
  [NgLynxSurfaces setLayer:(CAEAGLLayer *)self.view.layer forId:_canvasId];
  NSDictionary *detail = @{@"width" : @(size.width), @"height" : @(size.height), @"ratio" : @(UIScreen.mainScreen.scale)};
  LynxDetailEvent *event = [[LynxDetailEvent alloc] initWithName:_announced ? @"canvasresize" : @"ready"
                                                      targetSign:[self sign]
                                                          detail:detail];
  _announced = YES;
  [self.context.eventEmitter dispatchCustomEvent:event];
}

- (void)dealloc {
  if (_canvasId) [NgLynxSurfaces removeId:_canvasId];
}

@end
