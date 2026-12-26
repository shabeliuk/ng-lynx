// Copyright 2026 The ng-lynx Authors. Licensed under the Apache License 2.0.

package io.github.shabeliuk.nglynx.canvas;

import androidx.annotation.Nullable;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/** Reads the words src/encoder.ts wrote. The memory is reused from one batch to the next. */
final class OpReader {
  private ByteBuffer data = direct(64 * 1024);

  void load(byte[] words) {
    if (words.length > data.capacity()) data = direct(Math.max(words.length, data.capacity() * 2));
    data.clear();
    data.put(words);
    data.flip();
  }

  boolean more() {
    return data.remaining() >= 4;
  }

  int i() {
    return data.getInt();
  }

  float f() {
    return data.getFloat();
  }

  /** A block of memory, or null. Valid until the next {@link #load}. */
  @Nullable
  ByteBuffer bytes() {
    int length = data.getInt();
    if (length < 0) return null;
    ByteBuffer block = data.duplicate();
    block.limit(block.position() + length);
    block = block.slice().order(ByteOrder.nativeOrder());
    data.position(data.position() + ((length + 3) & ~3));
    return block;
  }

  private static ByteBuffer direct(int size) {
    return ByteBuffer.allocateDirect(size).order(ByteOrder.nativeOrder());
  }
}
