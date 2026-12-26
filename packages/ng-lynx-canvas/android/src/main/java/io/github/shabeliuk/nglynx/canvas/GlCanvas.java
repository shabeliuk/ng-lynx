// Copyright 2026 The ng-lynx Authors. Licensed under the Apache License 2.0.

package io.github.shabeliuk.nglynx.canvas;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.opengl.EGL14;
import android.opengl.EGLConfig;
import android.opengl.EGLContext;
import android.opengl.EGLDisplay;
import android.opengl.EGLExt;
import android.opengl.EGLSurface;
import android.opengl.GLES30;
import android.util.Log;
import android.util.SparseArray;
import android.view.Surface;
import androidx.annotation.Nullable;
import com.lynx.react.bridge.ReadableArray;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * One canvas: an EGL context, and the framebuffer that stands for WebGL's default one. A frame is
 * drawn into that, then copied to the element's surface, so the drawing buffer can have any size.
 */
final class GlCanvas {
  private static final String TAG = "NgLynxCanvas";
  private static final int UNPACK_FLIP_Y = 0x9240;
  private static final int UNPACK_PREMULTIPLY_ALPHA = 0x9241;
  private static final int UNPACK_COLORSPACE_CONVERSION = 0x9243;

  private final Surfaces.Slot slot;
  private final EGLDisplay display;
  private final EGLConfig config;
  private final EGLContext context;
  private final EGLSurface offscreen;
  private EGLSurface window = EGL14.EGL_NO_SURFACE;
  @Nullable private Surface surface;
  private int generation;

  private final int samples;
  private int width = 1;
  private int height = 1;
  private boolean sized;
  private final int[] framebuffers = new int[2]; // [0] drawn into, [1] resolved into
  private final int[] renderbuffers = new int[3]; // color, depth and stencil, resolved color
  private int drawFramebuffer; // JavaScript's ids: 0 is the canvas
  private int readFramebuffer;

  private final OpReader reader = new OpReader();
  private final GlObjects objects = new GlObjects();
  private final SparseArray<Bitmap> images = new SparseArray<>();
  private int nextImage = 1;
  private boolean flipY;
  private boolean failed;

  GlCanvas(Surfaces.Slot slot, boolean antialias) {
    this.slot = slot;
    samples = antialias ? 4 : 0;
    display = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY);
    int[] version = new int[2];
    if (!EGL14.eglInitialize(display, version, 0, version, 1)) throw new IllegalStateException("EGL did not start");
    int[] wanted = {
      EGL14.EGL_RED_SIZE, 8, EGL14.EGL_GREEN_SIZE, 8, EGL14.EGL_BLUE_SIZE, 8, EGL14.EGL_ALPHA_SIZE, 8,
      EGL14.EGL_RENDERABLE_TYPE, EGLExt.EGL_OPENGL_ES3_BIT_KHR,
      EGL14.EGL_SURFACE_TYPE, EGL14.EGL_WINDOW_BIT | EGL14.EGL_PBUFFER_BIT, EGL14.EGL_NONE
    };
    EGLConfig[] configs = new EGLConfig[1];
    int[] count = new int[1];
    if (!EGL14.eglChooseConfig(display, wanted, 0, configs, 0, 1, count, 0) || count[0] == 0) {
      throw new IllegalStateException("No OpenGL ES 3 configuration");
    }
    config = configs[0];
    context = EGL14.eglCreateContext(display, config, EGL14.EGL_NO_CONTEXT,
        new int[] {EGL14.EGL_CONTEXT_CLIENT_VERSION, 3, EGL14.EGL_NONE}, 0);
    if (context == EGL14.EGL_NO_CONTEXT) throw new IllegalStateException("No OpenGL ES 3 context");
    // Current when the element has no surface for a moment, as in the background.
    offscreen = EGL14.eglCreatePbufferSurface(display, config,
        new int[] {EGL14.EGL_WIDTH, 1, EGL14.EGL_HEIGHT, 1, EGL14.EGL_NONE}, 0);
    synchronized (slot) {
      makeCurrent();
      GLES30.glGenFramebuffers(2, framebuffers, 0);
      GLES30.glGenRenderbuffers(3, renderbuffers, 0);
      allocate();
      GLES30.glBindFramebuffer(GLES30.GL_FRAMEBUFFER, framebuffers[0]);
    }
  }

  /** Takes up the element's current surface. Call with the slot locked. */
  private void makeCurrent() {
    if (slot.generation != generation || slot.texture == null) {
      dropWindow();
      if (slot.texture != null) {
        surface = new Surface(slot.texture);
        window = EGL14.eglCreateWindowSurface(display, config, surface, new int[] {EGL14.EGL_NONE}, 0);
        generation = slot.generation;
      }
    }
    EGLSurface target = window != EGL14.EGL_NO_SURFACE ? window : offscreen;
    EGL14.eglMakeCurrent(display, target, target, context);
  }

  private void dropWindow() {
    if (window != EGL14.EGL_NO_SURFACE) {
      EGL14.eglMakeCurrent(display, offscreen, offscreen, context);
      EGL14.eglDestroySurface(display, window);
      window = EGL14.EGL_NO_SURFACE;
    }
    if (surface != null) surface.release();
    surface = null;
    generation = 0;
  }

  private void allocate() {
    int[] bound = new int[1];
    GLES30.glGetIntegerv(GLES30.GL_RENDERBUFFER_BINDING, bound, 0);
    storage(renderbuffers[0], samples, GLES30.GL_RGBA8);
    storage(renderbuffers[1], samples, GLES30.GL_DEPTH24_STENCIL8);
    GLES30.glBindFramebuffer(GLES30.GL_FRAMEBUFFER, framebuffers[0]);
    attach(GLES30.GL_COLOR_ATTACHMENT0, renderbuffers[0]);
    attach(GLES30.GL_DEPTH_STENCIL_ATTACHMENT, renderbuffers[1]);
    if (samples > 0) {
      storage(renderbuffers[2], 0, GLES30.GL_RGBA8);
      GLES30.glBindFramebuffer(GLES30.GL_FRAMEBUFFER, framebuffers[1]);
      attach(GLES30.GL_COLOR_ATTACHMENT0, renderbuffers[2]);
    }
    GLES30.glBindRenderbuffer(GLES30.GL_RENDERBUFFER, bound[0]);
    restoreFramebuffers();
  }

  private void storage(int renderbuffer, int sampleCount, int format) {
    GLES30.glBindRenderbuffer(GLES30.GL_RENDERBUFFER, renderbuffer);
    if (sampleCount > 0) GLES30.glRenderbufferStorageMultisample(GLES30.GL_RENDERBUFFER, sampleCount, format, width, height);
    else GLES30.glRenderbufferStorage(GLES30.GL_RENDERBUFFER, format, width, height);
  }

  private static void attach(int attachment, int renderbuffer) {
    GLES30.glFramebufferRenderbuffer(GLES30.GL_FRAMEBUFFER, attachment, GLES30.GL_RENDERBUFFER, renderbuffer);
  }

  private int framebuffer(int id) {
    return id == 0 ? framebuffers[0] : objects.name(id);
  }

  private void restoreFramebuffers() {
    GLES30.glBindFramebuffer(GLES30.GL_DRAW_FRAMEBUFFER, framebuffer(drawFramebuffer));
    GLES30.glBindFramebuffer(GLES30.GL_READ_FRAMEBUFFER, framebuffer(readFramebuffer));
  }

  /** Copies the canvas's framebuffer to the element, and shows it. */
  private void present() {
    if (window == EGL14.EGL_NO_SURFACE) return;
    boolean scissor = GLES30.glIsEnabled(GLES30.GL_SCISSOR_TEST);
    if (scissor) GLES30.glDisable(GLES30.GL_SCISSOR_TEST);
    int source = framebuffers[0];
    if (samples > 0) {
      GLES30.glBindFramebuffer(GLES30.GL_READ_FRAMEBUFFER, source);
      GLES30.glBindFramebuffer(GLES30.GL_DRAW_FRAMEBUFFER, framebuffers[1]);
      GLES30.glBlitFramebuffer(0, 0, width, height, 0, 0, width, height, GLES30.GL_COLOR_BUFFER_BIT, GLES30.GL_NEAREST);
      source = framebuffers[1];
    }
    int[] w = new int[1];
    int[] h = new int[1];
    EGL14.eglQuerySurface(display, window, EGL14.EGL_WIDTH, w, 0);
    EGL14.eglQuerySurface(display, window, EGL14.EGL_HEIGHT, h, 0);
    GLES30.glBindFramebuffer(GLES30.GL_READ_FRAMEBUFFER, source);
    GLES30.glBindFramebuffer(GLES30.GL_DRAW_FRAMEBUFFER, 0);
    GLES30.glBlitFramebuffer(0, 0, width, height, 0, 0, w[0], h[0], GLES30.GL_COLOR_BUFFER_BIT, GLES30.GL_LINEAR);
    EGL14.eglSwapBuffers(display, window);
    if (scissor) GLES30.glEnable(GLES30.GL_SCISSOR_TEST);
    restoreFramebuffers();
  }

  void execute(byte[] words, ReadableArray strings, boolean present) {
    synchronized (slot) {
      makeCurrent();
      reader.load(words);
      while (reader.more()) {
        int op = reader.i();
        if (!GlOps.plain(op, reader, objects) && !special(op, strings)) {
          // What follows can't be read without knowing this one's length.
          Log.e(TAG, "Unknown command " + op + ": the package's JavaScript and native code differ");
          break;
        }
      }
      if (!failed) {
        int error = GLES30.glGetError();
        if (error != GLES30.GL_NO_ERROR) {
          failed = true; // said once: a broken frame loop would fill the log
          Log.w(TAG, "OpenGL error 0x" + Integer.toHexString(error));
        }
      }
      if (present) present();
    }
  }

  private boolean special(int op, ReadableArray strings) {
    OpReader r = reader;
    switch (op) {
      case GlOps.RESIZE: {
        int w = Math.max(1, r.i());
        int h = Math.max(1, r.i());
        width = w;
        height = h;
        allocate();
        if (!sized) { // WebGL starts with both at the canvas's size
          GLES30.glViewport(0, 0, w, h);
          GLES30.glScissor(0, 0, w, h);
          sized = true;
        }
        return true;
      }
      case GlOps.CREATE_SHADER: {
        int type = r.i();
        objects.names.put(r.i(), GLES30.glCreateShader(type));
        return true;
      }
      case GlOps.CREATE_PROGRAM:
        objects.names.put(r.i(), GLES30.glCreateProgram());
        return true;
      case GlOps.CREATE: {
        int kind = r.i();
        int id = r.i();
        int[] name = new int[1];
        if (kind == 0) GLES30.glGenBuffers(1, name, 0);
        else if (kind == 1) GLES30.glGenTextures(1, name, 0);
        else if (kind == 2) GLES30.glGenFramebuffers(1, name, 0);
        else if (kind == 3) GLES30.glGenRenderbuffers(1, name, 0);
        else GLES30.glGenVertexArrays(1, name, 0);
        objects.names.put(id, name[0]);
        return true;
      }
      case GlOps.DELETE: {
        int kind = r.i();
        int id = r.i();
        int[] name = {objects.name(id)};
        if (kind == 0) GLES30.glDeleteBuffers(1, name, 0);
        else if (kind == 1) GLES30.glDeleteTextures(1, name, 0);
        else if (kind == 2) GLES30.glDeleteFramebuffers(1, name, 0);
        else if (kind == 3) GLES30.glDeleteRenderbuffers(1, name, 0);
        else if (kind == 4) GLES30.glDeleteVertexArrays(1, name, 0);
        else if (kind == 5) GLES30.glDeleteProgram(name[0]);
        else GLES30.glDeleteShader(name[0]);
        objects.names.delete(id);
        return true;
      }
      case GlOps.BIND_FRAMEBUFFER: {
        int target = r.i();
        int id = r.i();
        if (target != GLES30.GL_READ_FRAMEBUFFER) drawFramebuffer = id;
        if (target != GLES30.GL_DRAW_FRAMEBUFFER) readFramebuffer = id;
        GLES30.glBindFramebuffer(target, framebuffer(id));
        return true;
      }
      case GlOps.SHADER_SOURCE: {
        int shader = objects.name(r.i());
        GLES30.glShaderSource(shader, strings.getString(r.i()));
        return true;
      }
      case GlOps.BIND_ATTRIB_LOCATION: {
        int program = objects.name(r.i());
        int index = r.i();
        GLES30.glBindAttribLocation(program, index, strings.getString(r.i()));
        return true;
      }
      case GlOps.PIXEL_STOREI: {
        int name = r.i();
        int value = r.i();
        if (name == UNPACK_FLIP_Y) flipY = value != 0;
        else if (name != UNPACK_PREMULTIPLY_ALPHA && name != UNPACK_COLORSPACE_CONVERSION) GLES30.glPixelStorei(name, value);
        return true;
      }
      case GlOps.BUFFER_DATA_SIZE: {
        int target = r.i();
        int size = r.i();
        GLES30.glBufferData(target, size, null, r.i());
        return true;
      }
      case GlOps.BUFFER_DATA: {
        int target = r.i();
        ByteBuffer data = r.bytes();
        GLES30.glBufferData(target, data.remaining(), data, r.i());
        return true;
      }
      case GlOps.BUFFER_SUB_DATA: {
        int target = r.i();
        int offset = r.i();
        ByteBuffer data = r.bytes();
        GLES30.glBufferSubData(target, offset, data.remaining(), data);
        return true;
      }
      case GlOps.TEX_IMAGE2D: {
        int target = r.i(), level = r.i(), internal = r.i(), w = r.i(), h = r.i(), border = r.i(), format = r.i(), type = r.i();
        GLES30.glTexImage2D(target, level, internal, w, h, border, format, type, r.bytes());
        return true;
      }
      case GlOps.TEX_SUB_IMAGE2D: {
        int target = r.i(), level = r.i(), x = r.i(), y = r.i(), w = r.i(), h = r.i(), format = r.i(), type = r.i();
        ByteBuffer data = r.bytes();
        if (data != null) GLES30.glTexSubImage2D(target, level, x, y, w, h, format, type, data);
        return true;
      }
      case GlOps.TEX_IMAGE3D: {
        int target = r.i(), level = r.i(), internal = r.i(), w = r.i(), h = r.i(), d = r.i(), border = r.i(), format = r.i(), type = r.i();
        GLES30.glTexImage3D(target, level, internal, w, h, d, border, format, type, r.bytes());
        return true;
      }
      case GlOps.TEX_SUB_IMAGE3D: {
        int target = r.i(), level = r.i(), x = r.i(), y = r.i(), z = r.i(), w = r.i(), h = r.i(), d = r.i(), format = r.i(), type = r.i();
        ByteBuffer data = r.bytes();
        if (data != null) GLES30.glTexSubImage3D(target, level, x, y, z, w, h, d, format, type, data);
        return true;
      }
      case GlOps.TEX_IMAGE_SOURCE: {
        int target = r.i(), level = r.i(), internal = r.i(), format = r.i(), type = r.i();
        Bitmap image = images.get(r.i());
        if (image != null) {
          GLES30.glTexImage2D(target, level, internal, image.getWidth(), image.getHeight(), 0, format, type, pixels(image));
        }
        return true;
      }
      case GlOps.TEX_SUB_IMAGE_SOURCE: {
        int target = r.i(), level = r.i(), x = r.i(), y = r.i(), format = r.i(), type = r.i();
        Bitmap image = images.get(r.i());
        if (image != null) {
          GLES30.glTexSubImage2D(target, level, x, y, image.getWidth(), image.getHeight(), format, type, pixels(image));
        }
        return true;
      }
      case GlOps.COMPRESSED_TEX_IMAGE2D: {
        int target = r.i(), level = r.i(), internal = r.i(), w = r.i(), h = r.i(), border = r.i();
        ByteBuffer data = r.bytes();
        GLES30.glCompressedTexImage2D(target, level, internal, w, h, border, data.remaining(), data);
        return true;
      }
      case GlOps.COMPRESSED_TEX_SUB_IMAGE2D: {
        int target = r.i(), level = r.i(), x = r.i(), y = r.i(), w = r.i(), h = r.i(), format = r.i();
        ByteBuffer data = r.bytes();
        GLES30.glCompressedTexSubImage2D(target, level, x, y, w, h, format, data.remaining(), data);
        return true;
      }
      case GlOps.UNIFORMFV: {
        int size = r.i();
        int at = objects.location(r.i());
        java.nio.FloatBuffer v = r.bytes().asFloatBuffer();
        int n = v.remaining() / size;
        if (size == 1) GLES30.glUniform1fv(at, n, v);
        else if (size == 2) GLES30.glUniform2fv(at, n, v);
        else if (size == 3) GLES30.glUniform3fv(at, n, v);
        else GLES30.glUniform4fv(at, n, v);
        return true;
      }
      case GlOps.UNIFORMIV:
      case GlOps.UNIFORMUIV: {
        int size = r.i();
        int at = objects.location(r.i());
        java.nio.IntBuffer v = r.bytes().asIntBuffer();
        int n = v.remaining() / size;
        if (op == GlOps.UNIFORMIV) {
          if (size == 1) GLES30.glUniform1iv(at, n, v);
          else if (size == 2) GLES30.glUniform2iv(at, n, v);
          else if (size == 3) GLES30.glUniform3iv(at, n, v);
          else GLES30.glUniform4iv(at, n, v);
        } else {
          if (size == 1) GLES30.glUniform1uiv(at, n, v);
          else if (size == 2) GLES30.glUniform2uiv(at, n, v);
          else if (size == 3) GLES30.glUniform3uiv(at, n, v);
          else GLES30.glUniform4uiv(at, n, v);
        }
        return true;
      }
      case GlOps.UNIFORM_MATRIX: {
        int size = r.i();
        int at = objects.location(r.i());
        boolean transpose = r.i() != 0;
        java.nio.FloatBuffer v = r.bytes().asFloatBuffer();
        int n = v.remaining() / (size * size);
        if (size == 2) GLES30.glUniformMatrix2fv(at, n, transpose, v);
        else if (size == 3) GLES30.glUniformMatrix3fv(at, n, transpose, v);
        else GLES30.glUniformMatrix4fv(at, n, transpose, v);
        return true;
      }
      case GlOps.VERTEX_ATTRIBFV: {
        int size = r.i();
        int index = r.i();
        java.nio.FloatBuffer v = r.bytes().asFloatBuffer();
        if (size == 1) GLES30.glVertexAttrib1fv(index, v);
        else if (size == 2) GLES30.glVertexAttrib2fv(index, v);
        else if (size == 3) GLES30.glVertexAttrib3fv(index, v);
        else GLES30.glVertexAttrib4fv(index, v);
        return true;
      }
      case GlOps.DRAW_BUFFERS: {
        java.nio.IntBuffer v = r.bytes().asIntBuffer();
        GLES30.glDrawBuffers(v.remaining(), v);
        return true;
      }
      case GlOps.INVALIDATE_FRAMEBUFFER: {
        int target = r.i();
        java.nio.IntBuffer v = r.bytes().asIntBuffer();
        // The canvas is a framebuffer of ours, which has no BACK or DEPTH to name.
        if (drawFramebuffer != 0) GLES30.glInvalidateFramebuffer(target, v.remaining(), v);
        return true;
      }
      case GlOps.CLEAR_BUFFERFV: {
        int buffer = r.i(), index = r.i();
        GLES30.glClearBufferfv(buffer, index, r.bytes().asFloatBuffer());
        return true;
      }
      case GlOps.CLEAR_BUFFERIV: {
        int buffer = r.i(), index = r.i();
        GLES30.glClearBufferiv(buffer, index, r.bytes().asIntBuffer());
        return true;
      }
      case GlOps.CLEAR_BUFFERUIV: {
        int buffer = r.i(), index = r.i();
        GLES30.glClearBufferuiv(buffer, index, r.bytes().asIntBuffer());
        return true;
      }
      case GlOps.CLEAR_BUFFERFI: {
        int buffer = r.i(), index = r.i();
        float depth = r.f();
        GLES30.glClearBufferfi(buffer, index, depth, r.i());
        return true;
      }
      default:
        return false;
    }
  }

  /** RGBA bytes, the first row at the top unless UNPACK_FLIP_Y_WEBGL asked for the bottom. */
  private ByteBuffer pixels(Bitmap image) {
    int row = image.getWidth() * 4;
    ByteBuffer top = ByteBuffer.allocateDirect(row * image.getHeight()).order(ByteOrder.nativeOrder());
    image.copyPixelsToBuffer(top);
    top.flip();
    if (!flipY) return top;
    ByteBuffer flipped = ByteBuffer.allocateDirect(top.capacity()).order(ByteOrder.nativeOrder());
    byte[] line = new byte[row];
    for (int y = image.getHeight() - 1; y >= 0; y--) {
      top.position(y * row);
      top.get(line);
      flipped.put(line);
    }
    flipped.flip();
    return flipped;
  }

  String decodeImage(byte[] bytes) {
    BitmapFactory.Options options = new BitmapFactory.Options();
    options.inPreferredConfig = Bitmap.Config.ARGB_8888;
    options.inPremultiplied = false;
    Bitmap image = BitmapFactory.decodeByteArray(bytes, 0, bytes.length, options);
    if (image == null) return "{\"error\":\"not a picture this phone can decode\"}";
    int id = nextImage++;
    images.put(id, image);
    return "{\"id\":" + id + ",\"width\":" + image.getWidth() + ",\"height\":" + image.getHeight() + "}";
  }

  String query(String name, ReadableArray args, String text) {
    synchronized (slot) {
      makeCurrent();
      try {
        return new JSONObject().put("v", answer(name, args, text)).toString();
      } catch (JSONException e) {
        return error(e);
      }
    }
  }

  private Object answer(String name, ReadableArray args, String text) throws JSONException {
    int[] out = new int[4];
    switch (name) {
      case "parameter":
        return parameter(args.getInt(0));
      case "extensions":
        return String.valueOf(GLES30.glGetString(GLES30.GL_EXTENSIONS));
      case "error":
        return GLES30.glGetError();
      case "precision": {
        int[] range = new int[2];
        int[] precision = new int[1];
        GLES30.glGetShaderPrecisionFormat(args.getInt(0), args.getInt(1), range, 0, precision, 0);
        return new JSONArray().put(range[0]).put(range[1]).put(precision[0]);
      }
      case "shader":
        GLES30.glGetShaderiv(objects.name(args.getInt(0)), args.getInt(1), out, 0);
        return out[0];
      case "program":
        GLES30.glGetProgramiv(objects.name(args.getInt(0)), args.getInt(1), out, 0);
        return out[0];
      case "shaderLog":
        return GLES30.glGetShaderInfoLog(objects.name(args.getInt(0)));
      case "programLog":
        return GLES30.glGetProgramInfoLog(objects.name(args.getInt(0)));
      case "activeUniform":
      case "activeAttrib": {
        int program = objects.name(args.getInt(0));
        int index = args.getInt(1);
        int[] length = new int[1];
        int[] size = new int[1];
        int[] type = new int[1];
        byte[] chars = new byte[256];
        if (name.equals("activeUniform")) {
          GLES30.glGetActiveUniform(program, index, chars.length, length, 0, size, 0, type, 0, chars, 0);
        } else {
          GLES30.glGetActiveAttrib(program, index, chars.length, length, 0, size, 0, type, 0, chars, 0);
        }
        if (length[0] == 0) return JSONObject.NULL;
        return new JSONObject().put("name", new String(chars, 0, length[0])).put("size", size[0]).put("type", type[0]);
      }
      case "attribLocation":
        return GLES30.glGetAttribLocation(objects.name(args.getInt(0)), text);
      case "uniformLocation": {
        int location = GLES30.glGetUniformLocation(objects.name(args.getInt(0)), text);
        if (location < 0) return false;
        objects.locations.put(args.getInt(1), location);
        return true;
      }
      case "uniformBlockIndex":
        return GLES30.glGetUniformBlockIndex(objects.name(args.getInt(0)), text);
      case "framebufferStatus":
        return GLES30.glCheckFramebufferStatus(args.getInt(0));
      case "pixels": {
        int w = args.getInt(2);
        int h = args.getInt(3);
        ByteBuffer pixels = ByteBuffer.allocateDirect(w * h * 4).order(ByteOrder.nativeOrder());
        if (readFramebuffer == 0 && samples > 0) { // multisampled: resolve before reading
          GLES30.glBindFramebuffer(GLES30.GL_DRAW_FRAMEBUFFER, framebuffers[1]);
          GLES30.glBlitFramebuffer(0, 0, width, height, 0, 0, width, height, GLES30.GL_COLOR_BUFFER_BIT, GLES30.GL_NEAREST);
          GLES30.glBindFramebuffer(GLES30.GL_READ_FRAMEBUFFER, framebuffers[1]);
        }
        GLES30.glReadPixels(args.getInt(0), args.getInt(1), w, h, GLES30.GL_RGBA, GLES30.GL_UNSIGNED_BYTE, pixels);
        restoreFramebuffers();
        JSONArray values = new JSONArray();
        for (int i = 0; i < w * h * 4; i++) values.put(pixels.get(i) & 0xff);
        return values;
      }
      default:
        return JSONObject.NULL;
    }
  }

  private Object parameter(int name) throws JSONException {
    if (name == GLES30.GL_VERSION || name == GLES30.GL_RENDERER || name == GLES30.GL_VENDOR) {
      return String.valueOf(GLES30.glGetString(name));
    }
    int length = name == GLES30.GL_VIEWPORT || name == GLES30.GL_SCISSOR_BOX || name == GLES30.GL_COLOR_CLEAR_VALUE ? 4
        : name == GLES30.GL_MAX_VIEWPORT_DIMS || name == GLES30.GL_ALIASED_LINE_WIDTH_RANGE
            || name == GLES30.GL_ALIASED_POINT_SIZE_RANGE || name == GLES30.GL_DEPTH_RANGE ? 2 : 1;
    int[] out = new int[4];
    GLES30.glGetIntegerv(name, out, 0);
    if (length == 1) return out[0];
    JSONArray values = new JSONArray();
    for (int i = 0; i < length; i++) values.put(out[i]);
    return values;
  }

  static String error(Exception e) {
    try {
      return new JSONObject().put("ok", false).put("error", String.valueOf(e.getMessage())).toString();
    } catch (JSONException impossible) {
      return "{\"ok\":false}";
    }
  }

  void release() {
    synchronized (slot) {
      dropWindow();
      EGL14.eglMakeCurrent(display, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT);
      EGL14.eglDestroySurface(display, offscreen);
      EGL14.eglDestroyContext(display, context); // and everything made in it
      images.clear();
    }
  }
}
