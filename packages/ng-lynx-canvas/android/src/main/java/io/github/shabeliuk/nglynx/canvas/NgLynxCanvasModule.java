// Copyright 2026 The ng-lynx Authors. Licensed under the Apache License 2.0.

package io.github.shabeliuk.nglynx.canvas;

import com.lynx.jsbridge.LynxContextModule;
import com.lynx.jsbridge.LynxMethod;
import com.lynx.jsbridge.LynxNativeModule;
import com.lynx.react.bridge.ReadableArray;
import com.lynx.tasm.behavior.LynxContext;
import java.util.HashMap;
import java.util.Map;

/**
 * Runs the GL calls {@code LynxCanvas} records (src/native.ts). Lynx calls every method on its
 * JavaScript thread, which is the thread that draws.
 */
@LynxNativeModule(name = "NgLynxCanvas")
public final class NgLynxCanvasModule extends LynxContextModule {
  private final Map<String, GlCanvas> canvases = new HashMap<>();

  public NgLynxCanvasModule(LynxContext context) {
    super(context);
  }

  @LynxMethod
  public String create(String id, boolean antialias) {
    try {
      if (!canvases.containsKey(id)) canvases.put(id, new GlCanvas(Surfaces.slot(id), antialias));
      return "{\"ok\":true}";
    } catch (RuntimeException e) {
      return GlCanvas.error(e);
    }
  }

  @LynxMethod
  public void execute(String id, byte[] words, ReadableArray strings, boolean present) {
    GlCanvas canvas = canvases.get(id);
    if (canvas != null) canvas.execute(words, strings, present);
  }

  @LynxMethod
  public String query(String id, String name, ReadableArray args, String text) {
    GlCanvas canvas = canvases.get(id);
    return canvas != null ? canvas.query(name, args, text) : "{\"v\":null}";
  }

  @LynxMethod
  public String decodeImage(String id, byte[] bytes) {
    GlCanvas canvas = canvases.get(id);
    return canvas != null ? canvas.decodeImage(bytes) : "{\"error\":\"the canvas is gone\"}";
  }

  @LynxMethod
  public void destroy(String id) {
    GlCanvas canvas = canvases.remove(id);
    if (canvas != null) canvas.release();
  }

  @Override
  public void destroy() {
    for (GlCanvas canvas : canvases.values()) canvas.release();
    canvases.clear();
  }
}
