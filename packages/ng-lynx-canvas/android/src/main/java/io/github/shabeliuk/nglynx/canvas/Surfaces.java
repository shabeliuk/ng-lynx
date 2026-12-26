// Copyright 2026 The ng-lynx Authors. Licensed under the Apache License 2.0.

package io.github.shabeliuk.nglynx.canvas;

import android.graphics.SurfaceTexture;
import androidx.annotation.Nullable;
import java.util.concurrent.ConcurrentHashMap;

/** Where an element and the module find each other: by the canvas's id. */
final class Surfaces {
  /** One element's surface. Lock it while drawing: the main thread locks it to take it away. */
  static final class Slot {
    @Nullable SurfaceTexture texture;
    /** Counts the surfaces this element has had. */
    int generation;
  }

  private static final ConcurrentHashMap<String, Slot> SLOTS = new ConcurrentHashMap<>();

  static Slot slot(String id) {
    Slot slot = SLOTS.get(id);
    if (slot != null) return slot;
    Slot created = new Slot();
    Slot raced = SLOTS.putIfAbsent(id, created);
    return raced != null ? raced : created;
  }

  static void remove(String id) {
    SLOTS.remove(id);
  }

  private Surfaces() {}
}
