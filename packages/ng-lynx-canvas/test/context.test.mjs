import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LynxCanvas } from '../dist/canvas.js';
import { OP } from '../dist/generated.js';

function fakeNative(answers = {}) {
  const calls = [];
  return {
    calls,
    create: () => '{"ok":true}',
    execute: (_id, words, strings, present) => calls.push({ words: new Int32Array(words), strings, present }),
    query: (_id, name) => JSON.stringify({ v: answers[name] }),
    decodeImage: () => '{"id":1,"width":2,"height":2}',
    destroy: () => calls.push('destroy'),
  };
}
const canvas = (native) => new LynxCanvas(native, 'c', 100, 50, 2, () => () => {});

test('a frame crosses once, and is shown only if the canvas was drawn on', async () => {
  const native = fakeNative();
  const gl = canvas(native).getContext('webgl2');
  gl.clearColor(1, 0, 0, 1);
  await null;
  assert.equal(native.calls.length, 1);
  assert.equal(native.calls[0].present, false, 'nothing drawn yet');
  gl.clear(gl.COLOR_BUFFER_BIT);
  await null;
  assert.equal(native.calls[1].present, true);
  assert.deepEqual([...native.calls[1].words], [OP.clear, 0x4000]);
});

test('drawing into a framebuffer of its own shows nothing', async () => {
  const native = fakeNative();
  const gl = canvas(native).getContext('webgl2');
  await null;
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  await null;
  assert.equal(native.calls.at(-1).present, false);
});

test('floats travel as their bits, memory with its length, strings beside', async () => {
  const native = fakeNative({ uniformLocation: true });
  const gl = canvas(native).getContext('webgl2');
  await null;
  const program = gl.createProgram();
  const location = gl.getUniformLocation(program, 'tint');
  gl.uniform3fv(location, [1, 2, 3]);
  gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array([1, 2, 3, 4, 5]), gl.STATIC_DRAW);
  await null;
  const { words } = native.calls.at(-1);
  assert.equal(words[0], OP.uniformfv);
  assert.deepEqual([words[1], words[2], words[3]], [3, location.id, 12]);
  assert.deepEqual([...new Float32Array(words.buffer, 16, 3)], [1, 2, 3]);
  assert.deepEqual([words[7], words[8], words[9]], [OP.bufferData, gl.ARRAY_BUFFER, 5]);
  assert.deepEqual([...new Uint8Array(words.buffer, 40, 5)], [1, 2, 3, 4, 5]);
  assert.equal(words[12], gl.STATIC_DRAW);
  assert.equal(words.length, 13);
});

test('the drawing buffer follows width and height, and only webgl2 exists', async () => {
  const native = fakeNative();
  const surface = canvas(native);
  assert.equal(surface.getContext('2d'), null);
  const gl = surface.getContext('webgl2');
  assert.equal(surface.getContext('webgl2'), gl);
  assert.deepEqual([gl.drawingBufferWidth, gl.drawingBufferHeight], [200, 100]);
  await null;
  surface.width = 50;
  await null;
  assert.deepEqual([...native.calls.at(-1).words], [OP.resize, 50, 100]);
});
