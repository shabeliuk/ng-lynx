import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  inject,
  output,
  type OnDestroy,
} from '@angular/core';
import { LYNX_NATIVE_MODULES, lynxCancelAnimationFrame, lynxRequestAnimationFrame } from 'ng-lynx';

import { LynxCanvas } from './canvas.js';
import { NATIVE_MODULE, type NativeCanvas } from './native.js';

const NO_MODULE =
  'This host app has no canvas. Lynx Explorer and the web preview have none; an app of your own '
  + "links it with Lynx Autolink (see ng-lynx-canvas' README).";

/** What the native element reports: its size in layout pixels, and screen pixels per one. */
interface SurfaceEvent {
  detail: { width: number; height: number; ratio: number };
}

let canvases = 0;
// Two pages in one app have their own JavaScript but share the native registry.
const page = Math.random().toString(36).slice(2, 8);

const frame = (callback: () => void): (() => void) => {
  const handle = lynxRequestAnimationFrame(callback);
  return () => lynxCancelAnimationFrame(handle);
};

/**
 * A canvas for WebGL2. Give it a size with a class or style; `(ready)` then hands over the
 * {@link LynxCanvas}. Touches are ordinary Lynx events on it.
 *
 * Add `nativeElements: ['ng-canvas']` to `pluginAngularLynx`, or nothing draws.
 *
 * ```html
 * <lynx-canvas class="scene" (ready)="start($event)" (unavailable)="problem.set($event)" />
 * ```
 *
 * @public
 */
@Component({
  selector: 'lynx-canvas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  // Only in a host that has the element: Lynx reports an unknown one as an error, and on
  // Android that breaks the page around it.
  template: `@if (native) {
    <ng-canvas
      [attr.canvas-id]="id"
      style="width: 100%; height: 100%"
      (ready)="surface($event)"
      (canvasresize)="resize($event)"
    ></ng-canvas>
  }`,
})
export class LynxCanvasComponent implements OnDestroy {
  /** The surface exists: draw on it. Emits once. */
  readonly ready = output<LynxCanvas>();
  /** The element changed size. Set `width` and `height` to match, as with `renderer.setSize`. */
  readonly resized = output<LynxCanvas>();
  /** There is no canvas in this host. */
  readonly unavailable = output<string>();

  protected readonly id = `${page}-${++canvases}`;
  protected readonly native = inject(LYNX_NATIVE_MODULES)[NATIVE_MODULE] as NativeCanvas | undefined;
  private canvas: LynxCanvas | undefined;

  constructor() {
    afterNextRender(() => {
      if (!this.native) this.unavailable.emit(NO_MODULE);
    });
  }

  protected surface(event: unknown): void {
    const { width, height, ratio } = (event as SurfaceEvent).detail;
    if (!this.native || this.canvas) return;
    this.canvas = new LynxCanvas(this.native, this.id, width, height, ratio, frame);
    this.ready.emit(this.canvas);
  }

  protected resize(event: unknown): void {
    const { width, height } = (event as SurfaceEvent).detail;
    const canvas = this.canvas;
    if (!canvas || (canvas.clientWidth === width && canvas.clientHeight === height)) return;
    canvas.clientWidth = width;
    canvas.clientHeight = height;
    this.resized.emit(canvas);
  }

  ngOnDestroy(): void {
    this.canvas?.destroy();
    this.canvas = undefined;
  }
}
