// Copyright 2026 The ng-lynx Authors. Licensed under the Apache License 2.0.

#import "NgLynxGLCanvas.h"
#import "NgLynxSurfaces.h"

#import <ImageIO/ImageIO.h>
#import <OpenGLES/EAGL.h>
#import <OpenGLES/EAGLDrawable.h>
#import <OpenGLES/ES3/gl.h>
#import <OpenGLES/ES3/glext.h>
#import <UIKit/UIKit.h>
#import <stdatomic.h>

#pragma mark - Reading what src/encoder.ts wrote

typedef struct {
  const uint8_t *at;
  const uint8_t *end;
} NGReader;

static GLint NGReadInt(NGReader *r) {
  GLint value = 0;
  if (r->at + 4 <= r->end) memcpy(&value, r->at, 4);
  r->at += 4;
  return value;
}

static GLfloat NGReadFloat(NGReader *r) {
  GLint bits = NGReadInt(r);
  GLfloat value;
  memcpy(&value, &bits, 4);
  return value;
}

/// A block of memory, or NULL with a length of 0.
static const void *NGReadBytes(NGReader *r, GLsizei *length) {
  GLint bytes = NGReadInt(r);
  *length = bytes < 0 ? 0 : bytes;
  if (bytes < 0 || r->at + bytes > r->end) return NULL;
  const void *block = r->at;
  r->at += (bytes + 3) & ~3;
  return block;
}

#pragma mark - The numbers JavaScript gave its objects

typedef struct {
  GLint *values;
  int count;
  GLint missing;
} NGTable;

static GLint NGGet(const NGTable *table, int id) {
  return id > 0 && id < table->count ? table->values[id] : table->missing;
}

static void NGPut(NGTable *table, int id, GLint value) {
  if (id <= 0) return;
  if (id >= table->count) {
    int count = table->count ? table->count : 256;
    while (count <= id) count *= 2;
    table->values = realloc(table->values, count * sizeof(GLint));
    for (int i = table->count; i < count; i++) table->values[i] = table->missing;
    table->count = count;
  }
  table->values[id] = value;
}

typedef struct {
  NGTable names;
  NGTable locations;
} NGObjects;

static GLuint NGName(const NGObjects *o, int id) {
  return (GLuint)NGGet(&o->names, id);
}

static GLint NGLocation(const NGObjects *o, int id) {
  return NGGet(&o->locations, id);
}

#import "NgLynxGLOps.inc"

#define NG_UNPACK_FLIP_Y 0x9240
#define NG_UNPACK_PREMULTIPLY_ALPHA 0x9241
#define NG_UNPACK_COLORSPACE_CONVERSION 0x9243

// iOS ends an app that calls OpenGL in the background.
static atomic_bool gBackground = false;

static void NGWatchBackground(void) {
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    NSNotificationCenter *center = NSNotificationCenter.defaultCenter;
    [center addObserverForName:UIApplicationDidEnterBackgroundNotification object:nil queue:nil usingBlock:^(NSNotification *note) {
      gBackground = true;
    }];
    [center addObserverForName:UIApplicationWillEnterForegroundNotification object:nil queue:nil usingBlock:^(NSNotification *note) {
      gBackground = false;
    }];
  });
}

@interface NGImage : NSObject
@property(nonatomic, strong) NSData *pixels; // RGBA, not premultiplied, the top row first
@property(nonatomic) GLsizei width;
@property(nonatomic) GLsizei height;
@end
@implementation NGImage
@end

@implementation NgLynxGLCanvas {
  NSString *_surfaceId;
  EAGLContext *_context;
  GLsizei _samples;
  GLsizei _width;
  GLsizei _height;
  BOOL _sized;
  GLuint _framebuffers[3];  // drawn into, resolved into, the layer's
  GLuint _renderbuffers[4]; // color, depth and stencil, resolved color, the layer's
  NSInteger _generation;
  GLsizei _layerWidth;
  GLsizei _layerHeight;
  int _drawFramebuffer; // JavaScript's ids: 0 is the canvas
  int _readFramebuffer;
  NGObjects _objects;
  NSMutableDictionary<NSNumber *, NGImage *> *_images;
  int _nextImage;
  BOOL _flipY;
  BOOL _failed;
  NSMutableArray<NSArray *> *_waiting; // what arrived in the background
}

- (instancetype)initWithSurfaceId:(NSString *)identifier antialias:(BOOL)antialias {
  if (!(self = [super init])) return nil;
  NGWatchBackground();
  _surfaceId = [identifier copy];
  _context = [[EAGLContext alloc] initWithAPI:kEAGLRenderingAPIOpenGLES3];
  if (!_context) return nil;
  _samples = antialias ? 4 : 0;
  _width = _height = 1;
  _objects.locations.missing = -1;
  _images = [NSMutableDictionary new];
  _nextImage = 1;
  _waiting = [NSMutableArray new];
  [self inContext:^{
    glGenFramebuffers(3, self->_framebuffers);
    glGenRenderbuffers(4, self->_renderbuffers);
    [self allocate];
    glBindFramebuffer(GL_FRAMEBUFFER, self->_framebuffers[0]);
  }];
  return self;
}

- (void)dealloc {
  EAGLContext *before = EAGLContext.currentContext;
  if (!gBackground && [EAGLContext setCurrentContext:_context]) {
    glDeleteFramebuffers(3, _framebuffers);
    glDeleteRenderbuffers(4, _renderbuffers);
  }
  [EAGLContext setCurrentContext:before == _context ? nil : before];
  free(_objects.names.values);
  free(_objects.locations.values);
}

- (void)inContext:(void (^)(void))work {
  EAGLContext *before = EAGLContext.currentContext;
  [EAGLContext setCurrentContext:_context];
  work();
  [EAGLContext setCurrentContext:before];
}

- (void)storage:(GLuint)renderbuffer samples:(GLsizei)samples format:(GLenum)format {
  glBindRenderbuffer(GL_RENDERBUFFER, renderbuffer);
  if (samples > 0) glRenderbufferStorageMultisample(GL_RENDERBUFFER, samples, format, _width, _height);
  else glRenderbufferStorage(GL_RENDERBUFFER, format, _width, _height);
}

- (void)allocate {
  GLint bound = 0;
  glGetIntegerv(GL_RENDERBUFFER_BINDING, &bound);
  [self storage:_renderbuffers[0] samples:_samples format:GL_RGBA8];
  [self storage:_renderbuffers[1] samples:_samples format:GL_DEPTH24_STENCIL8];
  glBindFramebuffer(GL_FRAMEBUFFER, _framebuffers[0]);
  glFramebufferRenderbuffer(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_RENDERBUFFER, _renderbuffers[0]);
  glFramebufferRenderbuffer(GL_FRAMEBUFFER, GL_DEPTH_STENCIL_ATTACHMENT, GL_RENDERBUFFER, _renderbuffers[1]);
  if (_samples > 0) {
    [self storage:_renderbuffers[2] samples:0 format:GL_RGBA8];
    glBindFramebuffer(GL_FRAMEBUFFER, _framebuffers[1]);
    glFramebufferRenderbuffer(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_RENDERBUFFER, _renderbuffers[2]);
  }
  glBindRenderbuffer(GL_RENDERBUFFER, bound);
  [self restoreFramebuffers];
}

- (GLuint)framebuffer:(int)identifier {
  return identifier == 0 ? _framebuffers[0] : NGName(&_objects, identifier);
}

- (void)restoreFramebuffers {
  glBindFramebuffer(GL_DRAW_FRAMEBUFFER, [self framebuffer:_drawFramebuffer]);
  glBindFramebuffer(GL_READ_FRAMEBUFFER, [self framebuffer:_readFramebuffer]);
}

/// Gives the layer a renderbuffer of its current size. NO while there is no element.
- (BOOL)takeLayer {
  NgLynxSurface *surface = [NgLynxSurfaces surfaceForId:_surfaceId];
  if (!surface) return NO;
  if (surface.generation == _generation) return YES;
  GLint bound = 0;
  glGetIntegerv(GL_RENDERBUFFER_BINDING, &bound);
  glBindRenderbuffer(GL_RENDERBUFFER, _renderbuffers[3]);
  BOOL ok = [_context renderbufferStorage:GL_RENDERBUFFER fromDrawable:surface.layer];
  if (ok) {
    glGetRenderbufferParameteriv(GL_RENDERBUFFER, GL_RENDERBUFFER_WIDTH, &_layerWidth);
    glGetRenderbufferParameteriv(GL_RENDERBUFFER, GL_RENDERBUFFER_HEIGHT, &_layerHeight);
    glBindFramebuffer(GL_FRAMEBUFFER, _framebuffers[2]);
    glFramebufferRenderbuffer(GL_FRAMEBUFFER, GL_COLOR_ATTACHMENT0, GL_RENDERBUFFER, _renderbuffers[3]);
    _generation = surface.generation;
  }
  glBindRenderbuffer(GL_RENDERBUFFER, bound);
  [self restoreFramebuffers];
  return ok;
}

/// Copies the canvas's framebuffer to the layer, and shows it.
- (void)present {
  if (![self takeLayer]) return;
  GLboolean scissor = glIsEnabled(GL_SCISSOR_TEST);
  if (scissor) glDisable(GL_SCISSOR_TEST);
  GLuint source = _framebuffers[0];
  if (_samples > 0) {
    glBindFramebuffer(GL_READ_FRAMEBUFFER, source);
    glBindFramebuffer(GL_DRAW_FRAMEBUFFER, _framebuffers[1]);
    glBlitFramebuffer(0, 0, _width, _height, 0, 0, _width, _height, GL_COLOR_BUFFER_BIT, GL_NEAREST);
    source = _framebuffers[1];
  }
  glBindFramebuffer(GL_READ_FRAMEBUFFER, source);
  glBindFramebuffer(GL_DRAW_FRAMEBUFFER, _framebuffers[2]);
  glBlitFramebuffer(0, 0, _width, _height, 0, 0, _layerWidth, _layerHeight, GL_COLOR_BUFFER_BIT, GL_LINEAR);
  GLint bound = 0;
  glGetIntegerv(GL_RENDERBUFFER_BINDING, &bound);
  glBindRenderbuffer(GL_RENDERBUFFER, _renderbuffers[3]);
  [_context presentRenderbuffer:GL_RENDERBUFFER];
  glBindRenderbuffer(GL_RENDERBUFFER, bound);
  if (scissor) glEnable(GL_SCISSOR_TEST);
  [self restoreFramebuffers];
  [CATransaction flush]; // this thread has no run loop turn that would commit it
}

- (void)execute:(NSData *)words strings:(NSArray *)strings present:(BOOL)present {
  if (gBackground) {
    [_waiting addObject:@[ words ?: NSData.data, strings ?: @[] ]];
    return;
  }
  [self inContext:^{
    for (NSArray *batch in self->_waiting) [self run:batch[0] strings:batch[1]];
    [self->_waiting removeAllObjects];
    [self run:words strings:strings];
    if (present) [self present];
  }];
}

- (void)run:(NSData *)words strings:(NSArray *)strings {
  NGReader reader = {words.bytes, (const uint8_t *)words.bytes + words.length};
  while (reader.at + 4 <= reader.end) {
    int op = NGReadInt(&reader);
    if (!NGPlainCall(op, &reader, &_objects) && ![self special:op reader:&reader strings:strings]) {
      // What follows can't be read without knowing this one's length.
      NSLog(@"[ng-lynx-canvas] Unknown command %d: the package's JavaScript and native code differ", op);
      break;
    }
  }
  if (!_failed) {
    GLenum error = glGetError();
    if (error != GL_NO_ERROR) {
      _failed = YES; // said once: a broken frame loop would fill the log
      NSLog(@"[ng-lynx-canvas] OpenGL error 0x%x", error);
    }
  }
}

- (BOOL)special:(int)op reader:(NGReader *)r strings:(NSArray *)strings {
  GLsizei length = 0;
#define I NGReadInt(r)
  switch (op) {
    case NG_OP_RESIZE: {
      GLint w = I, h = I;
      _width = MAX(1, w);
      _height = MAX(1, h);
      [self allocate];
      if (!_sized) { // WebGL starts with both at the canvas's size
        glViewport(0, 0, _width, _height);
        glScissor(0, 0, _width, _height);
        _sized = YES;
      }
      return YES;
    }
    case NG_OP_CREATE_SHADER: {
      GLint type = I, id = I;
      NGPut(&_objects.names, id, glCreateShader(type));
      return YES;
    }
    case NG_OP_CREATE_PROGRAM: {
      GLint id = I;
      NGPut(&_objects.names, id, glCreateProgram());
      return YES;
    }
    case NG_OP_CREATE: {
      GLint kind = I, id = I;
      GLuint name = 0;
      if (kind == 0) glGenBuffers(1, &name);
      else if (kind == 1) glGenTextures(1, &name);
      else if (kind == 2) glGenFramebuffers(1, &name);
      else if (kind == 3) glGenRenderbuffers(1, &name);
      else glGenVertexArrays(1, &name);
      NGPut(&_objects.names, id, name);
      return YES;
    }
    case NG_OP_DELETE: {
      GLint kind = I, id = I;
      GLuint name = NGName(&_objects, id);
      if (kind == 0) glDeleteBuffers(1, &name);
      else if (kind == 1) glDeleteTextures(1, &name);
      else if (kind == 2) glDeleteFramebuffers(1, &name);
      else if (kind == 3) glDeleteRenderbuffers(1, &name);
      else if (kind == 4) glDeleteVertexArrays(1, &name);
      else if (kind == 5) glDeleteProgram(name);
      else glDeleteShader(name);
      NGPut(&_objects.names, id, 0);
      return YES;
    }
    case NG_OP_BIND_FRAMEBUFFER: {
      GLint target = I, id = I;
      if (target != GL_READ_FRAMEBUFFER) _drawFramebuffer = id;
      if (target != GL_DRAW_FRAMEBUFFER) _readFramebuffer = id;
      glBindFramebuffer(target, [self framebuffer:id]);
      return YES;
    }
    case NG_OP_SHADER_SOURCE: {
      GLuint shader = NGName(&_objects, I);
      const char *source = [strings[I] UTF8String];
      glShaderSource(shader, 1, &source, NULL);
      return YES;
    }
    case NG_OP_BIND_ATTRIB_LOCATION: {
      GLuint program = NGName(&_objects, I);
      GLint index = I;
      glBindAttribLocation(program, index, [strings[I] UTF8String]);
      return YES;
    }
    case NG_OP_PIXEL_STOREI: {
      GLint name = I, value = I;
      if (name == NG_UNPACK_FLIP_Y) _flipY = value != 0;
      else if (name != NG_UNPACK_PREMULTIPLY_ALPHA && name != NG_UNPACK_COLORSPACE_CONVERSION) glPixelStorei(name, value);
      return YES;
    }
    case NG_OP_BUFFER_DATA_SIZE: {
      GLint target = I, size = I, usage = I;
      glBufferData(target, size, NULL, usage);
      return YES;
    }
    case NG_OP_BUFFER_DATA: {
      GLint target = I;
      const void *data = NGReadBytes(r, &length);
      GLint usage = I;
      glBufferData(target, length, data, usage);
      return YES;
    }
    case NG_OP_BUFFER_SUB_DATA: {
      GLint target = I, offset = I;
      const void *data = NGReadBytes(r, &length);
      glBufferSubData(target, offset, length, data);
      return YES;
    }
    case NG_OP_TEX_IMAGE2D: {
      GLint target = I, level = I, internal = I, w = I, h = I, border = I, format = I, type = I;
      glTexImage2D(target, level, internal, w, h, border, format, type, NGReadBytes(r, &length));
      return YES;
    }
    case NG_OP_TEX_SUB_IMAGE2D: {
      GLint target = I, level = I, x = I, y = I, w = I, h = I, format = I, type = I;
      const void *data = NGReadBytes(r, &length);
      if (data) glTexSubImage2D(target, level, x, y, w, h, format, type, data);
      return YES;
    }
    case NG_OP_TEX_IMAGE3D: {
      GLint target = I, level = I, internal = I, w = I, h = I, d = I, border = I, format = I, type = I;
      glTexImage3D(target, level, internal, w, h, d, border, format, type, NGReadBytes(r, &length));
      return YES;
    }
    case NG_OP_TEX_SUB_IMAGE3D: {
      GLint target = I, level = I, x = I, y = I, z = I, w = I, h = I, d = I, format = I, type = I;
      const void *data = NGReadBytes(r, &length);
      if (data) glTexSubImage3D(target, level, x, y, z, w, h, d, format, type, data);
      return YES;
    }
    case NG_OP_TEX_IMAGE_SOURCE: {
      GLint target = I, level = I, internal = I, format = I, type = I;
      NGImage *image = _images[@(I)];
      if (image) glTexImage2D(target, level, internal, image.width, image.height, 0, format, type, [self pixels:image].bytes);
      return YES;
    }
    case NG_OP_TEX_SUB_IMAGE_SOURCE: {
      GLint target = I, level = I, x = I, y = I, format = I, type = I;
      NGImage *image = _images[@(I)];
      if (image) glTexSubImage2D(target, level, x, y, image.width, image.height, format, type, [self pixels:image].bytes);
      return YES;
    }
    case NG_OP_COMPRESSED_TEX_IMAGE2D: {
      GLint target = I, level = I, internal = I, w = I, h = I, border = I;
      const void *data = NGReadBytes(r, &length);
      glCompressedTexImage2D(target, level, internal, w, h, border, length, data);
      return YES;
    }
    case NG_OP_COMPRESSED_TEX_SUB_IMAGE2D: {
      GLint target = I, level = I, x = I, y = I, w = I, h = I, format = I;
      const void *data = NGReadBytes(r, &length);
      glCompressedTexSubImage2D(target, level, x, y, w, h, format, length, data);
      return YES;
    }
    case NG_OP_UNIFORMFV: {
      GLint size = I, at = NGLocation(&_objects, I);
      const GLfloat *v = NGReadBytes(r, &length);
      GLsizei n = length / 4 / size;
      if (size == 1) glUniform1fv(at, n, v);
      else if (size == 2) glUniform2fv(at, n, v);
      else if (size == 3) glUniform3fv(at, n, v);
      else glUniform4fv(at, n, v);
      return YES;
    }
    case NG_OP_UNIFORMIV:
    case NG_OP_UNIFORMUIV: {
      GLint size = I, at = NGLocation(&_objects, I);
      const void *v = NGReadBytes(r, &length);
      GLsizei n = length / 4 / size;
      if (op == NG_OP_UNIFORMIV) {
        if (size == 1) glUniform1iv(at, n, v);
        else if (size == 2) glUniform2iv(at, n, v);
        else if (size == 3) glUniform3iv(at, n, v);
        else glUniform4iv(at, n, v);
      } else {
        if (size == 1) glUniform1uiv(at, n, v);
        else if (size == 2) glUniform2uiv(at, n, v);
        else if (size == 3) glUniform3uiv(at, n, v);
        else glUniform4uiv(at, n, v);
      }
      return YES;
    }
    case NG_OP_UNIFORM_MATRIX: {
      GLint size = I, at = NGLocation(&_objects, I), transpose = I;
      const GLfloat *v = NGReadBytes(r, &length);
      GLsizei n = length / 4 / (size * size);
      if (size == 2) glUniformMatrix2fv(at, n, transpose != 0, v);
      else if (size == 3) glUniformMatrix3fv(at, n, transpose != 0, v);
      else glUniformMatrix4fv(at, n, transpose != 0, v);
      return YES;
    }
    case NG_OP_VERTEX_ATTRIBFV: {
      GLint size = I, index = I;
      const GLfloat *v = NGReadBytes(r, &length);
      if (size == 1) glVertexAttrib1fv(index, v);
      else if (size == 2) glVertexAttrib2fv(index, v);
      else if (size == 3) glVertexAttrib3fv(index, v);
      else glVertexAttrib4fv(index, v);
      return YES;
    }
    case NG_OP_DRAW_BUFFERS: {
      const GLenum *v = NGReadBytes(r, &length);
      glDrawBuffers(length / 4, v);
      return YES;
    }
    case NG_OP_INVALIDATE_FRAMEBUFFER: {
      GLint target = I;
      const GLenum *v = NGReadBytes(r, &length);
      // The canvas is a framebuffer of ours, which has no BACK or DEPTH to name.
      if (_drawFramebuffer != 0) glInvalidateFramebuffer(target, length / 4, v);
      return YES;
    }
    case NG_OP_CLEAR_BUFFERFV: {
      GLint buffer = I, index = I;
      glClearBufferfv(buffer, index, NGReadBytes(r, &length));
      return YES;
    }
    case NG_OP_CLEAR_BUFFERIV: {
      GLint buffer = I, index = I;
      glClearBufferiv(buffer, index, NGReadBytes(r, &length));
      return YES;
    }
    case NG_OP_CLEAR_BUFFERUIV: {
      GLint buffer = I, index = I;
      glClearBufferuiv(buffer, index, NGReadBytes(r, &length));
      return YES;
    }
    case NG_OP_CLEAR_BUFFERFI: {
      GLint buffer = I, index = I;
      GLfloat depth = NGReadFloat(r);
      glClearBufferfi(buffer, index, depth, I);
      return YES;
    }
    default:
      return NO;
  }
#undef I
}

/// The picture's rows from the top, or from the bottom when UNPACK_FLIP_Y_WEBGL asks.
- (NSData *)pixels:(NGImage *)image {
  if (!_flipY) return image.pixels;
  NSUInteger row = image.width * 4;
  NSMutableData *flipped = [NSMutableData dataWithLength:image.pixels.length];
  for (NSUInteger y = 0; y < (NSUInteger)image.height; y++) {
    memcpy((uint8_t *)flipped.mutableBytes + y * row, (const uint8_t *)image.pixels.bytes + (image.height - 1 - y) * row, row);
  }
  return flipped;
}

- (NSString *)decodeImage:(NSData *)bytes {
  CGImageSourceRef source = CGImageSourceCreateWithData((__bridge CFDataRef)bytes, NULL);
  CGImageRef picture = source ? CGImageSourceCreateImageAtIndex(source, 0, NULL) : NULL;
  if (source) CFRelease(source);
  if (!picture) return @"{\"error\":\"not a picture this phone can decode\"}";
  size_t width = CGImageGetWidth(picture), height = CGImageGetHeight(picture);
  NSMutableData *pixels = [NSMutableData dataWithLength:width * height * 4];
  CGColorSpaceRef space = CGColorSpaceCreateDeviceRGB();
  CGContextRef context = CGBitmapContextCreate(pixels.mutableBytes, width, height, 8, width * 4, space,
                                               (CGBitmapInfo)kCGImageAlphaPremultipliedLast);
  CGColorSpaceRelease(space);
  CGContextDrawImage(context, CGRectMake(0, 0, width, height), picture);
  CGContextRelease(context);
  CGImageRelease(picture);
  // CoreGraphics only draws premultiplied; WebGL hands shaders straight alpha.
  uint8_t *p = pixels.mutableBytes;
  for (size_t i = 0; i < width * height; i++, p += 4) {
    uint8_t alpha = p[3];
    if (alpha == 0 || alpha == 255) continue;
    for (int c = 0; c < 3; c++) p[c] = MIN(255, (p[c] * 255 + alpha / 2) / alpha);
  }
  NGImage *image = [NGImage new];
  image.pixels = pixels;
  image.width = (GLsizei)width;
  image.height = (GLsizei)height;
  int identifier = _nextImage++;
  _images[@(identifier)] = image;
  return [NSString stringWithFormat:@"{\"id\":%d,\"width\":%zu,\"height\":%zu}", identifier, width, height];
}

- (NSString *)query:(NSString *)name args:(NSArray<NSNumber *> *)args text:(NSString *)text {
  __block id value = NSNull.null;
  if (!gBackground) {
    [self inContext:^{
      value = [self answer:name args:args text:text ?: @""] ?: NSNull.null;
    }];
  }
  NSData *json = [NSJSONSerialization dataWithJSONObject:@{@"v" : value} options:0 error:NULL];
  return json ? [[NSString alloc] initWithData:json encoding:NSUTF8StringEncoding] : @"{\"v\":null}";
}

- (id)answer:(NSString *)name args:(NSArray<NSNumber *> *)args text:(NSString *)text {
  GLint a = args.count > 0 ? args[0].intValue : 0;
  GLint b = args.count > 1 ? args[1].intValue : 0;
  GLint out[4] = {0};
  if ([name isEqualToString:@"parameter"]) return [self parameter:a];
  if ([name isEqualToString:@"extensions"]) {
    const char *extensions = (const char *)glGetString(GL_EXTENSIONS);
    return extensions ? @(extensions) : @"";
  }
  if ([name isEqualToString:@"error"]) return @(glGetError());
  if ([name isEqualToString:@"precision"]) {
    GLint range[2] = {0}, precision = 0;
    glGetShaderPrecisionFormat(a, b, range, &precision);
    return @[ @(range[0]), @(range[1]), @(precision) ];
  }
  if ([name isEqualToString:@"shader"]) {
    glGetShaderiv(NGName(&_objects, a), b, out);
    return @(out[0]);
  }
  if ([name isEqualToString:@"program"]) {
    glGetProgramiv(NGName(&_objects, a), b, out);
    return @(out[0]);
  }
  if ([name isEqualToString:@"shaderLog"] || [name isEqualToString:@"programLog"]) {
    char log[4096] = {0};
    if ([name isEqualToString:@"shaderLog"]) glGetShaderInfoLog(NGName(&_objects, a), sizeof(log), NULL, log);
    else glGetProgramInfoLog(NGName(&_objects, a), sizeof(log), NULL, log);
    return @(log) ?: @"";
  }
  if ([name isEqualToString:@"activeUniform"] || [name isEqualToString:@"activeAttrib"]) {
    char chars[256] = {0};
    GLsizei length = 0;
    GLint size = 0;
    GLenum type = 0;
    if ([name isEqualToString:@"activeUniform"]) glGetActiveUniform(NGName(&_objects, a), b, sizeof(chars), &length, &size, &type, chars);
    else glGetActiveAttrib(NGName(&_objects, a), b, sizeof(chars), &length, &size, &type, chars);
    return length == 0 ? nil : @{@"name" : @(chars), @"size" : @(size), @"type" : @(type)};
  }
  if ([name isEqualToString:@"attribLocation"]) return @(glGetAttribLocation(NGName(&_objects, a), text.UTF8String));
  if ([name isEqualToString:@"uniformLocation"]) {
    GLint location = glGetUniformLocation(NGName(&_objects, a), text.UTF8String);
    if (location < 0) return @NO;
    NGPut(&_objects.locations, b, location);
    return @YES;
  }
  if ([name isEqualToString:@"uniformBlockIndex"]) return @(glGetUniformBlockIndex(NGName(&_objects, a), text.UTF8String));
  if ([name isEqualToString:@"framebufferStatus"]) return @(glCheckFramebufferStatus(a));
  if ([name isEqualToString:@"pixels"] && args.count == 4) {
    GLint w = args[2].intValue, h = args[3].intValue;
    NSMutableData *pixels = [NSMutableData dataWithLength:MAX(0, w * h * 4)];
    if (_readFramebuffer == 0 && _samples > 0) { // multisampled: resolve before reading
      glBindFramebuffer(GL_DRAW_FRAMEBUFFER, _framebuffers[1]);
      glBlitFramebuffer(0, 0, _width, _height, 0, 0, _width, _height, GL_COLOR_BUFFER_BIT, GL_NEAREST);
      glBindFramebuffer(GL_READ_FRAMEBUFFER, _framebuffers[1]);
    }
    glReadPixels(a, b, w, h, GL_RGBA, GL_UNSIGNED_BYTE, pixels.mutableBytes);
    [self restoreFramebuffers];
    NSMutableArray *values = [NSMutableArray arrayWithCapacity:pixels.length];
    for (NSUInteger i = 0; i < pixels.length; i++) [values addObject:@(((const uint8_t *)pixels.bytes)[i])];
    return values;
  }
  return nil;
}

- (id)parameter:(GLenum)name {
  if (name == GL_VERSION || name == GL_RENDERER || name == GL_VENDOR) {
    const char *value = (const char *)glGetString(name);
    return value ? @(value) : @"";
  }
  int length = name == GL_VIEWPORT || name == GL_SCISSOR_BOX || name == GL_COLOR_CLEAR_VALUE ? 4
      : name == GL_MAX_VIEWPORT_DIMS || name == GL_ALIASED_LINE_WIDTH_RANGE || name == GL_ALIASED_POINT_SIZE_RANGE
          || name == GL_DEPTH_RANGE ? 2 : 1;
  GLint out[4] = {0};
  glGetIntegerv(name, out);
  if (length == 1) return @(out[0]);
  NSMutableArray *values = [NSMutableArray arrayWithCapacity:length];
  for (int i = 0; i < length; i++) [values addObject:@(out[i])];
  return values;
}

@end
