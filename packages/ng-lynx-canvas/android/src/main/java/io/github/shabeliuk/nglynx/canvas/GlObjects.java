// Copyright 2026 The ng-lynx Authors. Licensed under the Apache License 2.0.

package io.github.shabeliuk.nglynx.canvas;

import android.util.SparseIntArray;

/** The numbers JavaScript gave its objects, and the driver's names for them. */
final class GlObjects {
  final SparseIntArray names = new SparseIntArray();
  final SparseIntArray locations = new SparseIntArray();

  int name(int id) {
    return names.get(id, 0);
  }

  int location(int id) {
    return locations.get(id, -1);
  }
}
