// Copyright 2026 The ng-lynx Authors. Licensed under the Apache License 2.0.

#import "NgLynxCanvasModule.h"
#import "NgLynxGLCanvas.h"

@implementation NgLynxCanvasModule {
  NSMutableDictionary<NSString *, NgLynxGLCanvas *> *_canvases;
}

+ (NSString *)name {
  return @"NgLynxCanvas";
}

+ (NSDictionary<NSString *, NSString *> *)methodLookup {
  return @{
    @"create" : NSStringFromSelector(@selector(create:antialias:)),
    @"execute" : NSStringFromSelector(@selector(execute:words:strings:present:)),
    @"query" : NSStringFromSelector(@selector(query:name:args:text:)),
    @"decodeImage" : NSStringFromSelector(@selector(decodeImage:bytes:)),
    @"destroy" : NSStringFromSelector(@selector(destroyCanvas:)),
  };
}

- (instancetype)init {
  if (self = [super init]) _canvases = [NSMutableDictionary new];
  return self;
}

- (NSString *)create:(NSString *)identifier antialias:(BOOL)antialias {
  if (!_canvases[identifier]) {
    NgLynxGLCanvas *canvas = [[NgLynxGLCanvas alloc] initWithSurfaceId:identifier antialias:antialias];
    if (!canvas) return @"{\"ok\":false,\"error\":\"No OpenGL ES 3 context\"}";
    _canvases[identifier] = canvas;
  }
  return @"{\"ok\":true}";
}

- (void)execute:(NSString *)identifier words:(NSData *)words strings:(NSArray *)strings present:(BOOL)present {
  [_canvases[identifier] execute:words strings:strings present:present];
}

- (NSString *)query:(NSString *)identifier name:(NSString *)name args:(NSArray *)args text:(NSString *)text {
  return [_canvases[identifier] query:name args:args text:text] ?: @"{\"v\":null}";
}

- (NSString *)decodeImage:(NSString *)identifier bytes:(NSData *)bytes {
  return [_canvases[identifier] decodeImage:bytes] ?: @"{\"error\":\"the canvas is gone\"}";
}

- (void)destroyCanvas:(NSString *)identifier {
  [_canvases removeObjectForKey:identifier]; // its dealloc frees the context
}

@end
