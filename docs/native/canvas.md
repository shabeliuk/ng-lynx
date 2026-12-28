# Canvas

A WebGL2 canvas, for 3D and animation with three.js. It's a package of its own, `ng-lynx-canvas`, with native code
for iOS and Android, so it needs a host app of your own: Lynx Explorer has no canvas.

How to set it up, what it offers and what differs from a browser are in the
[package's README](../../packages/ng-lynx-canvas/README.md).

<img src="../images/examples/canvas-runner.jpg" width="240" alt="The runner on an iPhone: a robot on a highway between pine forests and mountains, with striped barriers, containers and 60 fps at the top">

## The demo

[`examples/canvas`](../../examples/canvas) has three tabs: an animated glTF model, textured and instanced shapes, and
an endless runner on a generated road with its frame rate on screen.

## What has been measured

The runner, 2026-12-26, with three.js 0.188. A frame rate of 60 was the most seen anywhere.

| Where | Level | Frames a second | Notes |
| --- | --- | --- | --- |
| iPhone 14 Pro, Lynx 4.0.3, Debug build | High | 60 | 387 thousand triangles, 118 draw calls, about 5 ms of JavaScript a frame, slowest frame 17 ms |
| the same | Ultra | 60 | read off the screen while playing |
| Android emulator on a Mac, Lynx 4.3.0 | Low, High, Ultra | 60 | under 1% janky frames in 15-second windows; 4 to 7 ms of JavaScript |
| iOS simulator, Lynx 4.0.3 | High | under 1 | its OpenGL ES is a software renderer, on the CPU: use it to check what is drawn, not how fast |

Not measured: a real Android phone, heat and battery over a long run, and Low on the iPhone. The iPhone's screen can
refresh 120 times a second; why frames stop at 60 there hasn't been looked into.

## On your iPhone

1. Set up and install the host app once: `node packages/device-tests/ios-host/ios-app.mjs --app examples/canvas
   --device --release` (the first time on a phone: [Build an iOS app](../guide/ios-app.md#on-your-iphone)).
2. `pnpm --filter ng-lynx-device-tests serve:canvas-phone`, and follow what it prints.

## How it works

```
Background Thread                                             UI thread
Angular, three.js ─ records GL calls ─▶ native module ─▶ GPU ─▶ <ng-canvas> shows the frame
```

- **The context is a recorder.** `gl.drawElements(…)` writes a few 32-bit words. Once a frame the words cross to
  native in one call, as an `ArrayBuffer`, and are replayed there.
- **Lynx calls native modules on the Background Thread**, so that thread makes the GL calls too. A call that returns
  something sends what was recorded first, then asks. Nothing is faked: a shader's errors and its uniforms are the
  driver's.
- **WebGL's default framebuffer is one of the canvas's own**, multisampled when `antialias` is on, copied to the
  element at the end of a frame.
- The UI thread only composites the finished picture.

The command list is written once, in `tools/generate.mjs`, which writes the opcodes for TypeScript, Java and
Objective-C. After changing it, run `pnpm --filter ng-lynx-canvas generate`.

## Testing it

```bash
pnpm --filter ng-lynx --filter ng-lynx-canvas build
pnpm --filter ng-lynx-device-tests test:android-host --only canvas
```

It checks that the three scenes of the example draw and move, on an emulator
([Device testing](../contributing/device-testing.md)). The iOS code is not built on CI.
