import { WebGL2Context, type LynxCanvasImage, type LynxWebGL2Context } from './context.js';
import type { NativeCanvas } from './native.js';

declare const console: { error(message: string): void };

/** Runs a callback before the next frame, and answers with a way to cancel it. */
export type FrameScheduler = (callback: () => void) => () => void;

/**
 * A `<lynx-canvas>`'s drawing surface, shaped like an `HTMLCanvasElement` as far as WebGL
 * libraries need one: pass it to three.js as `new WebGLRenderer({ canvas, context })`.
 */
export class LynxCanvas {
  /** three.js writes CSS sizes here. The element's layout decides the size, so they're ignored. */
  readonly style: Record<string, string> = {};
  private bufferWidth: number;
  private bufferHeight: number;
  private context: WebGL2Context | undefined;
  private readonly loops = new Set<() => void>();

  constructor(
    private readonly native: NativeCanvas,
    private readonly id: string,
    /** The element's size on screen, in layout pixels. */
    public clientWidth: number,
    public clientHeight: number,
    /** Screen pixels per layout pixel. */
    readonly pixelRatio: number,
    private readonly schedule: FrameScheduler,
  ) {
    this.bufferWidth = Math.round(clientWidth * pixelRatio);
    this.bufferHeight = Math.round(clientHeight * pixelRatio);
  }

  /** The drawing buffer's size in pixels. The element scales it to fit. */
  get width(): number {
    return this.bufferWidth;
  }

  set width(value: number) {
    this.size(Math.floor(value), this.bufferHeight);
  }

  get height(): number {
    return this.bufferHeight;
  }

  set height(value: number) {
    this.size(this.bufferWidth, Math.floor(value));
  }

  private size(width: number, height: number): void {
    if (width === this.bufferWidth && height === this.bufferHeight) return;
    this.bufferWidth = width;
    this.bufferHeight = height;
    this.context?.resize(width, height);
  }

  /** The WebGL2 context: the same one every time. Other kinds are `null`. */
  getContext(kind: string, attributes?: { antialias?: boolean }): LynxWebGL2Context | null {
    if (kind !== 'webgl2') return null;
    if (!this.context) {
      const antialias = attributes?.antialias ?? true;
      const answer = JSON.parse(this.native.create(this.id, antialias)) as { ok: boolean; error?: string };
      if (!answer.ok) {
        console.error(`[ng-lynx-canvas] ${answer.error}`);
        return null;
      }
      this.context = new WebGL2Context(this, this.native, this.id, { antialias });
      this.context.resize(this.bufferWidth, this.bufferHeight);
    }
    return this.context as unknown as LynxWebGL2Context;
  }

  /** Decodes a PNG or JPEG for a texture: `texImage2D(target, level, format, format, type, image)`. */
  decodeImage(bytes: ArrayBuffer): LynxCanvasImage {
    const answer = JSON.parse(this.native.decodeImage(this.id, bytes)) as LynxCanvasImage & { error?: string };
    if (answer.error) throw new Error(answer.error);
    return answer;
  }

  /**
   * Calls `draw` once a frame until the returned function, or the canvas's end, stops it.
   * `seconds` is the time since the last call, and each frame is shown when `draw` returns.
   */
  animate(draw: (seconds: number) => void): () => void {
    let last = Date.now();
    let cancel: () => void = () => {};
    const stop = (): void => {
      cancel();
      this.loops.delete(stop);
    };
    const step = (): void => {
      const now = Date.now();
      const seconds = (now - last) / 1000;
      last = now;
      // Scheduled first, so a `draw` that stops the loop stops it.
      cancel = this.schedule(step);
      draw(seconds);
      this.context?.commit();
    };
    this.loops.add(stop);
    cancel = this.schedule(step);
    return stop;
  }

  /** For libraries that expect them. Touch events come from the element, in the template. */
  addEventListener(): void {}
  removeEventListener(): void {}

  /** Stops the loops and frees the context. `<lynx-canvas>` calls it when it's destroyed. */
  destroy(): void {
    for (const stop of [...this.loops]) stop();
    this.native.destroy(this.id);
    this.context = undefined;
  }
}
