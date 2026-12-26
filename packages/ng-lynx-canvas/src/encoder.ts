/**
 * Records a frame's GL calls as 32-bit words, to cross to native in one call.
 *
 * Each command is its opcode followed by its arguments. Floats are stored as their bits. A block
 * of memory is its length in bytes (-1 for none), then the bytes, padded to a whole word.
 * Strings travel beside the words, and are written as their index.
 */
export class Encoder {
  private ints = new Int32Array(4096);
  private floats = new Float32Array(this.ints.buffer);
  private length = 0;
  private strings: string[] = [];

  /** `onFirst` runs when a command goes into an empty encoder: the time to plan a flush. */
  constructor(private readonly onFirst: () => void = () => {}) {}

  get empty(): boolean {
    return this.length === 0;
  }

  op(code: number): this {
    if (this.length === 0) this.onFirst();
    return this.i(code);
  }

  i(value: number): this {
    this.reserve(1);
    this.ints[this.length++] = value;
    return this;
  }

  f(value: number): this {
    this.reserve(1);
    this.floats[this.length++] = value;
    return this;
  }

  s(value: string): this {
    this.strings.push(value);
    return this.i(this.strings.length - 1);
  }

  bytes(data: ArrayBufferView | ArrayBuffer | null): this {
    if (data === null) return this.i(-1);
    const view = ArrayBuffer.isView(data)
      ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
      : new Uint8Array(data);
    this.i(view.byteLength);
    const words = (view.byteLength + 3) >> 2;
    this.reserve(words);
    new Uint8Array(this.ints.buffer, this.length * 4, view.byteLength).set(view);
    this.length += words;
    return this;
  }

  /** The commands so far, in a buffer of their own, and starts over. */
  take(): { words: ArrayBuffer; strings: string[] } {
    const words = this.ints.buffer.slice(0, this.length * 4) as ArrayBuffer;
    const strings = this.strings;
    this.length = 0;
    this.strings = [];
    return { words, strings };
  }

  private reserve(words: number): void {
    const needed = this.length + words;
    if (needed <= this.ints.length) return;
    let size = this.ints.length * 2;
    while (size < needed) size *= 2;
    const next = new Int32Array(size);
    next.set(this.ints.subarray(0, this.length));
    this.ints = next;
    this.floats = new Float32Array(next.buffer);
  }
}
