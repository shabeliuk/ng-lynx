# ng-lynx-canvas

**3D and animation with three.js in your Angular mobile app, without freezing the screen.**

A WebGL2 canvas for [ng-lynx](https://github.com/shabeliuk/ng-lynx), for iOS and Android. Your frame code, the model's animation and the GL
calls run on the Background Thread, so scrolling and native animations never wait for a 3D frame.

<p><img src="https://raw.githubusercontent.com/shabeliuk/ng-lynx/main/docs/images/examples/canvas-runner.jpg" width="220" alt="An endless runner drawn with three.js, showing 60 fps"> <img src="https://raw.githubusercontent.com/shabeliuk/ng-lynx/main/docs/images/examples/canvas-robot.jpg" width="220" alt="An animated 3D robot"></p>

## Use it for

- **Product viewers:** turn and animate a glTF model in a shop.
- **Games** and playful screens, such as the [endless runner](https://github.com/shabeliuk/ng-lynx/tree/main/examples/canvas) above.
- **Data in 3D**, simulations and visual effects with shaders.

## Measured

On an iPhone 14 Pro (Debug build), the animated model and the runner with 387 thousand triangles held
**60 frames a second**. The Android emulator did too. A real Android phone hasn't been tried yet; all
results are [below](#what-has-been-run).

## Quick start

```bash
npm install ng-lynx-canvas three
```

```html
<lynx-canvas class="scene" (ready)="start($event)" (unavailable)="problem.set($event)" />
```

```ts
import { LynxCanvasComponent, type LynxCanvas } from 'ng-lynx-canvas';
import { WebGLRenderer } from 'three';

start(canvas: LynxCanvas): void {
  const renderer = new WebGLRenderer({
    canvas: canvas as unknown as HTMLCanvasElement,
    context: canvas.getContext('webgl2') as unknown as WebGL2RenderingContext,
  });
  renderer.setPixelRatio(Math.min(canvas.pixelRatio, 2));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  this.stop = canvas.animate((seconds) => renderer.render(this.scene, this.camera));
}
```

It needs a **host app of your own**: Lynx Explorer and the web preview have no canvas.

## Set up

1. Install it where the host app's Autolink looks, and turn Autolink on in that app
   ([Lynx's guide](https://lynxjs.org/guide/autolink.html), Lynx 4.0 or later).
2. Tell the build about the element:

   ```ts
   pluginAngularLynx({ nativeElements: ['ng-canvas'] })
   ```

3. To `fetch()` a model or a picture, the host needs Lynx's HTTP service (`lynx-service-http` on Android, the
   `Http` subspec of `LynxService` on iOS).

## What there is

| | |
| --- | --- |
| `<lynx-canvas>` | `(ready)` gives the `LynxCanvas`, `(resized)` after a layout change, `(unavailable)` without native code. Give it a `height` or `flex` size; `position: absolute` with offsets alone leaves it empty. Touches are Lynx's `(touchstart)`, `(touchmove)`, `(touchend)` |
| `canvas.getContext('webgl2')` | The context three.js takes. `'2d'` and `'webgl'` are `null` |
| `canvas.animate(draw)` | Once a frame, with the seconds since the last one; returns how to stop. Each frame is shown when `draw` returns |
| `canvas.decodeImage(bytes)` | A PNG or JPEG for a texture. There is no `<img>`: give it to `new Texture(image)` |
| `width`, `height`, `clientWidth`, `clientHeight`, `pixelRatio` | As on an HTML canvas; `pixelRatio` stands for `devicePixelRatio` |

## What's different from a browser

- **No 2D context.** For charts and drawings use `<svg>`.
- **No DOM loaders.** `TextureLoader` needs `<img>`: fetch the bytes and use `decodeImage`. A glTF file with
  textures inside it won't load them for the same reason.
- **Not in the context:** sync objects, queries, transform feedback, samplers, reading buffers back and compressed
  3D textures. `readPixels` reads RGBA bytes, and only small areas are practical.
- Calls are recorded and cross to native once a frame. Calls that return something (`getError`,
  `getUniformLocation`, …) cross at once, so keep them to setup.
- A frame that takes long to draw holds up your app's other JavaScript, such as a tap's handler, since both are on
  the Background Thread. What runs on the UI thread alone, like scrolling, goes on.
- Lynx's engine on Android has no JIT. Generating large textures in JavaScript is slow there (seconds for a
  megapixel); paint them with a shader into a `WebGLRenderTarget`.
- iOS draws with OpenGL ES, which Apple deprecated in iOS 12 and still ships.

## What has been run

2026-12-26, with [`examples/canvas`](https://github.com/shabeliuk/ng-lynx/tree/main/examples/canvas): a skinned,
animated glTF model with shadows, and a textured knot among 240 instanced cubes, with three.js 0.188.

| Where | Result |
| --- | --- |
| Android emulator, the example's endless runner: shadows, normal maps, 180 to 730 thousand triangles, 80 to 120 draw calls | 60 frames a second at all three levels, 4 to 7 ms of JavaScript each |
| Android emulator, Lynx 4.3, on a Mac's GPU | 60 frames a second, 1 to 3 ms of JavaScript each. With the model: UI thread about 4% of a core, Lynx's JavaScript thread about 31% |
| iOS simulator, Lynx 4.0.3 | The model and shapes at about 3 frames a second, the runner a frame every several seconds: the simulator's OpenGL ES is a software renderer, on the CPU. It also tore holes in very large triangles that reach behind the camera; the runner cuts its road into pieces for that |
| iPhone 14 Pro, Lynx 4.0.3, Debug build | 60 frames a second: the animated model (about 5 ms of JavaScript each), and the runner on High (387 thousand triangles, slowest frame 17 ms) and Ultra |
| A real Android phone | **Not run yet** |
