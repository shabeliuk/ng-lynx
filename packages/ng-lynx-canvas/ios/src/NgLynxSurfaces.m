// Copyright 2026 The ng-lynx Authors. Licensed under the Apache License 2.0.

#import "NgLynxSurfaces.h"

@implementation NgLynxSurface
@end

static NSMutableDictionary<NSString *, NgLynxSurface *> *NGSurfaces(void) {
  static NSMutableDictionary *surfaces;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    surfaces = [NSMutableDictionary new];
  });
  return surfaces;
}

@implementation NgLynxSurfaces

+ (void)setLayer:(CAEAGLLayer *)layer forId:(NSString *)identifier {
  @synchronized(NGSurfaces()) {
    NgLynxSurface *surface = NGSurfaces()[identifier] ?: [NgLynxSurface new];
    surface.layer = layer;
    surface.generation += 1;
    NGSurfaces()[identifier] = surface;
  }
}

+ (NgLynxSurface *)surfaceForId:(NSString *)identifier {
  @synchronized(NGSurfaces()) {
    return NGSurfaces()[identifier];
  }
}

+ (void)removeId:(NSString *)identifier {
  @synchronized(NGSurfaces()) {
    [NGSurfaces() removeObjectForKey:identifier];
  }
}

@end
