import { signal } from '@angular/core';
import type { LynxCanvas } from 'ng-lynx-canvas';
import { type Camera, type PerspectiveCamera, type Scene, WebGLRenderer } from 'three';

/** A second of drawing, in numbers. */
export interface FrameStats {
  fps: number;
  /** Milliseconds of JavaScript per frame, on average. */
  script: number;
  /** The longest wait between two frames, in milliseconds. */
  slowest: number;
  draws: number;
  triangles: number;
}

/** What the screens do with a canvas: a renderer, a loop, a readout and turning by finger. */
export class Stage {
  /** What the screen says under the canvas. */
  readonly status = signal('Starting WebGL…');
  /** How far a drag has turned the scene, in radians. */
  angle = 0;
  /** The last second's, or null before the first is over. */
  readonly stats = signal<FrameStats | null>(null);
  private lastX: number | null = null;
  private stop: (() => void) | undefined;
  private renderer: WebGLRenderer | undefined;

  start(
    canvas: LynxCanvas,
    scene: Scene,
    camera: PerspectiveCamera,
    frame: (seconds: number) => void,
    prepare?: (renderer: WebGLRenderer) => void,
  ): void {
    const context = canvas.getContext('webgl2');
    if (!context) {
      this.status.set('This phone gave no WebGL2 context.');
      return;
    }
    const renderer = new WebGLRenderer({
      canvas: canvas as unknown as HTMLCanvasElement,
      context: context as unknown as WebGL2RenderingContext,
      antialias: true,
    });
    renderer.setPixelRatio(Math.min(canvas.pixelRatio, 2));
    renderer.shadowMap.enabled = true;
    this.renderer = renderer;
    prepare?.(renderer);
    this.fit(canvas, camera);
    this.run(canvas, renderer, scene, camera, frame);
  }

  /** How sharp the picture is: canvas pixels for each of the layout's. */
  sharpness(canvas: LynxCanvas, camera: PerspectiveCamera, most: number): void {
    this.renderer?.setPixelRatio(Math.min(canvas.pixelRatio, most));
    this.fit(canvas, camera);
  }

  fit(canvas: LynxCanvas, camera: PerspectiveCamera): void {
    this.renderer?.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
  }

  private run(canvas: LynxCanvas, renderer: WebGLRenderer, scene: Scene, camera: Camera, frame: (seconds: number) => void): void {
    let frames = 0;
    let work = 0;
    let since = Date.now();
    let slowest = 0;
    this.stop = canvas.animate((seconds) => {
      const before = Date.now();
      frame(Math.min(seconds, 0.1));
      renderer.render(scene, camera);
      const now = Date.now();
      frames++;
      work += now - before;
      slowest = Math.max(slowest, seconds * 1000);
      if (now - since >= 1000) {
        const fps = Math.round((frames * 1000) / (now - since));
        const script = work / frames;
        this.status.set(`Drawing: ${fps} frames a second, ${script.toFixed(1)} ms of JavaScript each`);
        const { calls, triangles } = renderer.info.render;
        this.stats.set({ fps, script, slowest: Math.round(slowest), draws: calls, triangles });
        slowest = 0;
        frames = 0;
        work = 0;
        since = now;
      }
    });
  }

  grab(event: unknown): void {
    this.lastX = touchX(event);
  }

  drag(event: unknown): void {
    const x = touchX(event);
    if (x !== null && this.lastX !== null) this.angle += (x - this.lastX) * 0.012;
    this.lastX = x;
  }

  release(): void {
    this.lastX = null;
  }

  destroy(): void {
    this.stop?.();
    this.renderer?.dispose();
    this.renderer = undefined;
  }
}

function touchX(event: unknown): number | null {
  return (event as { touches?: { clientX: number }[] }).touches?.[0]?.clientX ?? null;
}
