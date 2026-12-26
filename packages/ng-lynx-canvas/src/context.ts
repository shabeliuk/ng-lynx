import { Encoder } from './encoder.js';
import { GL_CONSTANTS, OP, PlainCalls } from './generated.js';
import type { NativeCanvas } from './native.js';
import { GLLocation, GLObject } from './objects.js';

/** A decoded picture, from {@link LynxCanvas.decodeImage}: what `texImage2D` takes as its source. */
export interface LynxCanvasImage {
  readonly id: number;
  readonly width: number;
  readonly height: number;
}

/** The context type: WebGL2's calls and constants, as far as this package has them. */
export type LynxWebGL2Context = WebGL2Context & { readonly [constant: string]: any };

type Data = ArrayBufferView | ArrayBuffer;
type Numbers = ArrayLike<number>;
/** The canvas as the context sees it. */
export interface DrawingBuffer {
  width: number;
  height: number;
}

const BACK = 0x0405;
const COLOR_ATTACHMENT0 = 0x8ce0;
const FRAMEBUFFER = 0x8d40;
const READ_FRAMEBUFFER = 0x8ca8;

/** Extensions passed on to the driver's, by the name WebGL gives them. */
const EXTENSIONS: Record<string, { native: RegExp; value: object }> = {
  EXT_color_buffer_float: { native: /color_buffer_float/, value: {} },
  EXT_color_buffer_half_float: { native: /color_buffer_(half_)?float/, value: {} },
  OES_texture_float_linear: { native: /texture_float_linear/, value: {} },
  EXT_texture_filter_anisotropic: {
    native: /texture_filter_anisotropic/,
    value: { TEXTURE_MAX_ANISOTROPY_EXT: 0x84fe, MAX_TEXTURE_MAX_ANISOTROPY_EXT: 0x84ff },
  },
};

/**
 * WebGL2 on the Background Thread. Calls are recorded and cross to native together: once a
 * frame, or when one needs an answer. Only those asked during setup normally do.
 *
 * Not here: sync objects and reading buffers back, queries, transform feedback, samplers and
 * compressed 3D textures.
 */
export class WebGL2Context extends PlainCalls {
  private readonly encoder: Encoder;
  private nextId = 1;
  private drawsToCanvas = true;
  private frameChanged = false;
  private readonly sources = new Map<number, string>();
  private extensions: string[] | undefined;

  constructor(
    readonly canvas: DrawingBuffer,
    private readonly native: NativeCanvas,
    private readonly id: string,
    private readonly attributes: { antialias: boolean },
  ) {
    super();
    this.encoder = new Encoder(() => void Promise.resolve().then(() => this.commit()));
    Object.assign(this, GL_CONSTANTS);
  }

  get drawingBufferWidth(): number {
    return this.canvas.width;
  }

  get drawingBufferHeight(): number {
    return this.canvas.height;
  }

  protected begin(op: number): Encoder {
    return this.encoder.op(op);
  }

  /** Runs what was recorded, and shows the frame if something was drawn on the canvas. */
  commit(): void {
    this.send(this.frameChanged);
    this.frameChanged = false;
  }

  private send(present: boolean): void {
    if (this.encoder.empty && !present) return;
    const { words, strings } = this.encoder.take();
    this.native.execute(this.id, words, strings, present);
  }

  private ask<T>(name: string, args: number[] = [], text = ''): T {
    this.send(false);
    return (JSON.parse(this.native.query(this.id, name, args, text)) as { v: T }).v;
  }

  resize(width: number, height: number): void {
    this.begin(OP.resize).i(width).i(height);
    this.frameChanged = false;
  }

  // --- drawing: the frame changed if it went to the canvas ------------------------------------
  private drawn(): void {
    if (this.drawsToCanvas) this.frameChanged = true;
  }
  override clear(mask: number): void {
    super.clear(mask);
    this.drawn();
  }
  override drawArrays(mode: number, first: number, count: number): void {
    super.drawArrays(mode, first, count);
    this.drawn();
  }
  override drawArraysInstanced(mode: number, first: number, count: number, instances: number): void {
    super.drawArraysInstanced(mode, first, count, instances);
    this.drawn();
  }
  override drawElements(mode: number, count: number, type: number, offset: number): void {
    super.drawElements(mode, count, type, offset);
    this.drawn();
  }
  override drawElementsInstanced(mode: number, count: number, type: number, offset: number, instances: number): void {
    super.drawElementsInstanced(mode, count, type, offset, instances);
    this.drawn();
  }
  override blitFramebuffer(...a: [number, number, number, number, number, number, number, number, number, number]): void {
    super.blitFramebuffer(...a);
    this.drawn();
  }

  override readBuffer(source: number): void {
    super.readBuffer(source === BACK ? COLOR_ATTACHMENT0 : source);
  }

  bindFramebuffer(target: number, framebuffer: GLObject | null): void {
    this.begin(OP.bindFramebuffer).i(target).i(framebuffer?.id ?? 0);
    if (target !== READ_FRAMEBUFFER) this.drawsToCanvas = framebuffer === null;
  }

  // --- objects --------------------------------------------------------------------------------
  private make(kind: number): GLObject {
    const object = new GLObject(this.nextId++);
    this.begin(OP.create).i(kind).i(object.id);
    return object;
  }

  private drop(kind: number, object: GLObject | null): void {
    if (object) this.begin(OP.delete).i(kind).i(object.id);
  }

  createBuffer = (): GLObject => this.make(0);
  createTexture = (): GLObject => this.make(1);
  createFramebuffer = (): GLObject => this.make(2);
  createRenderbuffer = (): GLObject => this.make(3);
  createVertexArray = (): GLObject => this.make(4);
  deleteBuffer = (o: GLObject | null): void => this.drop(0, o);
  deleteTexture = (o: GLObject | null): void => this.drop(1, o);
  deleteFramebuffer = (o: GLObject | null): void => this.drop(2, o);
  deleteRenderbuffer = (o: GLObject | null): void => this.drop(3, o);
  deleteVertexArray = (o: GLObject | null): void => this.drop(4, o);
  deleteProgram = (o: GLObject | null): void => this.drop(5, o);
  deleteShader = (o: GLObject | null): void => this.drop(6, o);

  createProgram(): GLObject {
    const program = new GLObject(this.nextId++);
    this.begin(OP.createProgram).i(program.id);
    return program;
  }

  createShader(type: number): GLObject {
    const shader = new GLObject(this.nextId++);
    this.begin(OP.createShader).i(type).i(shader.id);
    return shader;
  }

  shaderSource(shader: GLObject, source: string): void {
    this.sources.set(shader.id, source);
    this.begin(OP.shaderSource).i(shader.id).s(source);
  }

  getShaderSource(shader: GLObject): string {
    return this.sources.get(shader.id) ?? '';
  }

  bindAttribLocation(program: GLObject, index: number, name: string): void {
    this.begin(OP.bindAttribLocation).i(program.id).i(index).s(name);
  }

  // --- memory ---------------------------------------------------------------------------------
  pixelStorei(name: number, value: number | boolean): void {
    this.begin(OP.pixelStorei).i(name).i(Number(value));
  }

  bufferData(target: number, data: Data | number, usage: number, srcOffset = 0, length = 0): void {
    if (typeof data === 'number') this.begin(OP.bufferDataSize).i(target).i(data).i(usage);
    else this.begin(OP.bufferData).i(target).bytes(part(data, srcOffset, length)).i(usage);
  }

  bufferSubData(target: number, offset: number, data: Data, srcOffset = 0, length = 0): void {
    this.begin(OP.bufferSubData).i(target).i(offset).bytes(part(data, srcOffset, length));
  }

  texImage2D(target: number, level: number, internalFormat: number, ...rest: unknown[]): void {
    if (rest.length === 3) {
      const [format, type, source] = rest as [number, number, LynxCanvasImage];
      this.begin(OP.texImageSource).i(target).i(level).i(internalFormat).i(format).i(type).i(imageId(source));
      return;
    }
    const [width, height, border, format, type, pixels, srcOffset] = rest as [number, number, number, number, number, Data | null, number?];
    this.begin(OP.texImage2D).i(target).i(level).i(internalFormat).i(width).i(height).i(border).i(format).i(type)
      .bytes(pixels ? part(pixels, srcOffset ?? 0, 0) : null);
  }

  texSubImage2D(target: number, level: number, x: number, y: number, ...rest: unknown[]): void {
    if (rest.length === 3) {
      const [format, type, source] = rest as [number, number, LynxCanvasImage];
      this.begin(OP.texSubImageSource).i(target).i(level).i(x).i(y).i(format).i(type).i(imageId(source));
      return;
    }
    const [width, height, format, type, pixels, srcOffset] = rest as [number, number, number, number, Data | null, number?];
    this.begin(OP.texSubImage2D).i(target).i(level).i(x).i(y).i(width).i(height).i(format).i(type)
      .bytes(pixels ? part(pixels, srcOffset ?? 0, 0) : null);
  }

  texImage3D(target: number, level: number, internalFormat: number, width: number, height: number, depth: number, border: number, format: number, type: number, pixels: Data | null): void {
    this.begin(OP.texImage3D).i(target).i(level).i(internalFormat).i(width).i(height).i(depth).i(border).i(format).i(type).bytes(pixels);
  }

  texSubImage3D(target: number, level: number, x: number, y: number, z: number, width: number, height: number, depth: number, format: number, type: number, pixels: Data | null): void {
    this.begin(OP.texSubImage3D).i(target).i(level).i(x).i(y).i(z).i(width).i(height).i(depth).i(format).i(type).bytes(pixels);
  }

  compressedTexImage2D(target: number, level: number, internalFormat: number, width: number, height: number, border: number, data: Data): void {
    this.begin(OP.compressedTexImage2D).i(target).i(level).i(internalFormat).i(width).i(height).i(border).bytes(data);
  }

  compressedTexSubImage2D(target: number, level: number, x: number, y: number, width: number, height: number, format: number, data: Data): void {
    this.begin(OP.compressedTexSubImage2D).i(target).i(level).i(x).i(y).i(width).i(height).i(format).bytes(data);
  }

  // --- arrays of numbers ----------------------------------------------------------------------
  private floatsAt(op: number, first: number, second: number, data: Numbers, offset: number, length: number): void {
    const all = data instanceof Float32Array ? data : new Float32Array(data);
    this.begin(op).i(first).i(second).bytes(part(all, offset, length));
  }

  private intsAt(op: number, size: number, location: GLLocation | null, data: Numbers, unsigned: boolean, offset: number, length: number): void {
    const all = data instanceof Int32Array || data instanceof Uint32Array ? data : unsigned ? new Uint32Array(data) : new Int32Array(data);
    this.begin(op).i(size).i(location?.id ?? -1).bytes(part(all, offset, length));
  }

  private floatUniform(size: number, l: GLLocation | null, v: Numbers, o = 0, n = 0): void {
    this.floatsAt(OP.uniformfv, size, l?.id ?? -1, v, o, n);
  }
  uniform1fv(l: GLLocation | null, v: Numbers, o?: number, n?: number): void { this.floatUniform(1, l, v, o, n); }
  uniform2fv(l: GLLocation | null, v: Numbers, o?: number, n?: number): void { this.floatUniform(2, l, v, o, n); }
  uniform3fv(l: GLLocation | null, v: Numbers, o?: number, n?: number): void { this.floatUniform(3, l, v, o, n); }
  uniform4fv(l: GLLocation | null, v: Numbers, o?: number, n?: number): void { this.floatUniform(4, l, v, o, n); }
  uniform1iv(l: GLLocation | null, v: Numbers, o = 0, n = 0): void { this.intsAt(OP.uniformiv, 1, l, v, false, o, n); }
  uniform2iv(l: GLLocation | null, v: Numbers, o = 0, n = 0): void { this.intsAt(OP.uniformiv, 2, l, v, false, o, n); }
  uniform3iv(l: GLLocation | null, v: Numbers, o = 0, n = 0): void { this.intsAt(OP.uniformiv, 3, l, v, false, o, n); }
  uniform4iv(l: GLLocation | null, v: Numbers, o = 0, n = 0): void { this.intsAt(OP.uniformiv, 4, l, v, false, o, n); }
  uniform1uiv(l: GLLocation | null, v: Numbers, o = 0, n = 0): void { this.intsAt(OP.uniformuiv, 1, l, v, true, o, n); }
  uniform2uiv(l: GLLocation | null, v: Numbers, o = 0, n = 0): void { this.intsAt(OP.uniformuiv, 2, l, v, true, o, n); }
  uniform3uiv(l: GLLocation | null, v: Numbers, o = 0, n = 0): void { this.intsAt(OP.uniformuiv, 3, l, v, true, o, n); }
  uniform4uiv(l: GLLocation | null, v: Numbers, o = 0, n = 0): void { this.intsAt(OP.uniformuiv, 4, l, v, true, o, n); }

  private matrix(size: number, l: GLLocation | null, transpose: boolean, v: Numbers, o = 0, n = 0): void {
    const all = v instanceof Float32Array ? v : new Float32Array(v);
    this.begin(OP.uniformMatrix).i(size).i(l?.id ?? -1).i(Number(transpose)).bytes(part(all, o, n));
  }
  uniformMatrix2fv(l: GLLocation | null, t: boolean, v: Numbers, o?: number, n?: number): void { this.matrix(2, l, t, v, o, n); }
  uniformMatrix3fv(l: GLLocation | null, t: boolean, v: Numbers, o?: number, n?: number): void { this.matrix(3, l, t, v, o, n); }
  uniformMatrix4fv(l: GLLocation | null, t: boolean, v: Numbers, o?: number, n?: number): void { this.matrix(4, l, t, v, o, n); }

  vertexAttrib1fv(index: number, v: Numbers): void { this.floatsAt(OP.vertexAttribfv, 1, index, v, 0, 0); }
  vertexAttrib2fv(index: number, v: Numbers): void { this.floatsAt(OP.vertexAttribfv, 2, index, v, 0, 0); }
  vertexAttrib3fv(index: number, v: Numbers): void { this.floatsAt(OP.vertexAttribfv, 3, index, v, 0, 0); }
  vertexAttrib4fv(index: number, v: Numbers): void { this.floatsAt(OP.vertexAttribfv, 4, index, v, 0, 0); }

  drawBuffers(buffers: number[]): void {
    const real = buffers.map((b) => (b === BACK ? COLOR_ATTACHMENT0 : b));
    this.begin(OP.drawBuffers).bytes(new Int32Array(real));
  }

  invalidateFramebuffer(target: number, attachments: number[]): void {
    this.begin(OP.invalidateFramebuffer).i(target).bytes(new Int32Array(attachments));
  }

  clearBufferfv(buffer: number, index: number, values: Numbers): void { this.floatsAt(OP.clearBufferfv, buffer, index, values, 0, 0); this.drawn(); }
  clearBufferiv(buffer: number, index: number, values: Numbers): void { this.begin(OP.clearBufferiv).i(buffer).i(index).bytes(new Int32Array(values)); this.drawn(); }
  clearBufferuiv(buffer: number, index: number, values: Numbers): void { this.begin(OP.clearBufferuiv).i(buffer).i(index).bytes(new Uint32Array(values)); this.drawn(); }
  clearBufferfi(buffer: number, index: number, depth: number, stencil: number): void { this.begin(OP.clearBufferfi).i(buffer).i(index).f(depth).i(stencil); this.drawn(); }

  // --- questions ------------------------------------------------------------------------------
  getParameter(name: number): any {
    if (name === 0x1f02) return 'WebGL 2.0 (ng-lynx)';
    if (name === 0x8b8c) return 'WebGL GLSL ES 3.00 (ng-lynx)';
    return this.ask('parameter', [name]);
  }

  getContextAttributes(): object {
    return { alpha: true, antialias: this.attributes.antialias, depth: true, stencil: true, premultipliedAlpha: true, preserveDrawingBuffer: false };
  }

  getSupportedExtensions(): string[] {
    if (!this.extensions) {
      const native = this.ask<string>('extensions');
      this.extensions = Object.keys(EXTENSIONS).filter((name) => EXTENSIONS[name]!.native.test(native));
    }
    return this.extensions;
  }

  getExtension(name: string): object | null {
    return this.getSupportedExtensions().includes(name) ? EXTENSIONS[name]!.value : null;
  }

  isContextLost(): boolean {
    return false;
  }

  getError(): number {
    return this.ask('error');
  }

  getShaderPrecisionFormat(shaderType: number, precisionType: number): { rangeMin: number; rangeMax: number; precision: number } {
    const [rangeMin, rangeMax, precision] = this.ask<[number, number, number]>('precision', [shaderType, precisionType]);
    return { rangeMin, rangeMax, precision };
  }

  getShaderParameter(shader: GLObject, name: number): number | boolean {
    const value = this.ask<number>('shader', [shader.id, name]);
    return name === 0x8b81 || name === 0x8b80 ? value !== 0 : value;
  }

  getProgramParameter(program: GLObject, name: number): number | boolean {
    const value = this.ask<number>('program', [program.id, name]);
    return name === 0x8b82 || name === 0x8b83 || name === 0x8b80 ? value !== 0 : value;
  }

  getShaderInfoLog(shader: GLObject): string {
    return this.ask('shaderLog', [shader.id]);
  }

  getProgramInfoLog(program: GLObject): string {
    return this.ask('programLog', [program.id]);
  }

  getActiveUniform(program: GLObject, index: number): { name: string; size: number; type: number } | null {
    return this.ask('activeUniform', [program.id, index]);
  }

  getActiveAttrib(program: GLObject, index: number): { name: string; size: number; type: number } | null {
    return this.ask('activeAttrib', [program.id, index]);
  }

  getAttribLocation(program: GLObject, name: string): number {
    return this.ask('attribLocation', [program.id], name);
  }

  getUniformLocation(program: GLObject, name: string): GLLocation | null {
    const id = this.nextId++;
    return this.ask<boolean>('uniformLocation', [program.id, id], name) ? new GLLocation(id) : null;
  }

  getUniformBlockIndex(program: GLObject, name: string): number {
    return this.ask('uniformBlockIndex', [program.id], name);
  }

  checkFramebufferStatus(target = FRAMEBUFFER): number {
    return this.ask('framebufferStatus', [target]);
  }

  /** RGBA bytes only. It crosses as a list of numbers, so keep it to small areas. */
  readPixels(x: number, y: number, width: number, height: number, format: number, type: number, out: Uint8Array): void {
    if (format !== 0x1908 || type !== 0x1401) throw new Error('readPixels reads RGBA, UNSIGNED_BYTE here');
    out.set(this.ask<number[]>('pixels', [x, y, width, height]));
  }
}

/** `length` elements from `offset`, as WebGL2's srcOffset and length arguments mean them. */
function part(data: Data, offset: number, length: number): Data {
  if (!offset && !length) return data;
  if (!ArrayBuffer.isView(data)) return data.slice(offset, length ? offset + length : undefined);
  const view = data as Float32Array;
  return view.subarray(offset, length ? offset + length : undefined);
}

function imageId(source: unknown): number {
  const id = (source as LynxCanvasImage | null)?.id;
  if (typeof id !== 'number') throw new TypeError('A texture from a picture needs one from canvas.decodeImage().');
  return id;
}
