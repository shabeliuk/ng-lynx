// Copyright 2026 The ng-lynx Authors. Licensed under the Apache License 2.0.

package io.github.shabeliuk.nglynx.canvas;

import android.content.Context;
import android.graphics.SurfaceTexture;
import android.view.TextureView;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import com.lynx.tasm.behavior.LynxContext;
import com.lynx.tasm.behavior.LynxElement;
import com.lynx.tasm.behavior.LynxProp;
import com.lynx.tasm.behavior.ui.LynxUI;
import com.lynx.tasm.event.LynxCustomEvent;

/** {@code <ng-canvas>}: a TextureView the module draws into from Lynx's JavaScript thread. */
@LynxElement(name = "ng-canvas")
public final class NgCanvasElement extends LynxUI<TextureView> implements TextureView.SurfaceTextureListener {
  @Nullable private String canvasId;
  @Nullable private SurfaceTexture texture;
  private int width;
  private int height;
  private boolean announced;

  public NgCanvasElement(LynxContext context) {
    super(context);
  }

  @Override
  protected TextureView createView(Context context) {
    TextureView view = new TextureView(context);
    view.setOpaque(false);
    view.setSurfaceTextureListener(this);
    return view;
  }

  @LynxProp(name = "canvas-id")
  public void setCanvasId(@Nullable String id) {
    canvasId = id;
    publish();
  }

  @Override
  public void onSurfaceTextureAvailable(@NonNull SurfaceTexture surface, int w, int h) {
    texture = surface;
    width = w;
    height = h;
    publish();
  }

  @Override
  public void onSurfaceTextureSizeChanged(@NonNull SurfaceTexture surface, int w, int h) {
    width = w;
    height = h;
    send("canvasresize");
  }

  @Override
  public boolean onSurfaceTextureDestroyed(@NonNull SurfaceTexture surface) {
    texture = null;
    if (canvasId != null) {
      Surfaces.Slot slot = Surfaces.slot(canvasId);
      synchronized (slot) {
        slot.texture = null;
      }
    }
    return true;
  }

  @Override
  public void onSurfaceTextureUpdated(@NonNull SurfaceTexture surface) {}

  private void publish() {
    if (canvasId == null || texture == null) return;
    Surfaces.Slot slot = Surfaces.slot(canvasId);
    synchronized (slot) {
      if (slot.texture == texture) return;
      slot.texture = texture;
      slot.generation++;
    }
    // Once: a surface lost in the background comes back without JavaScript having to know.
    send(announced ? "canvasresize" : "ready");
    announced = true;
  }

  private void send(String name) {
    float density = mView.getResources().getDisplayMetrics().density;
    LynxCustomEvent event = new LynxCustomEvent(getSign(), name);
    event.addDetail("width", (double) (width / density));
    event.addDetail("height", (double) (height / density));
    event.addDetail("ratio", (double) density);
    getLynxContext().getEventEmitter().sendCustomEvent(event);
  }

  @Override
  public void destroy() {
    if (canvasId != null) Surfaces.remove(canvasId);
    super.destroy();
  }
}
