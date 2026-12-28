# Canvas and 3D

three.js with its own WebGL renderer: lights, shadows, a skinned glTF model and textures, drawn from the Background
Thread.

<img src="../../docs/images/examples/canvas-robot.jpg" width="240" alt="An orange robot, lit and casting a shadow, with buttons for its animations">
<img src="../../docs/images/examples/canvas-shapes.jpg" width="240" alt="A striped knot inside a ring of colored cubes">

<img src="../../docs/images/examples/canvas-runner.jpg" width="240" alt="The robot running down a road of red walls and yellow barriers between pine trees, with 60 fps at the top">

**Use it for:** product viewers, games, data in 3D.

**It needs a host app** with [`ng-lynx-canvas`](../../packages/ng-lynx-canvas/README.md) linked. In Lynx Explorer the
tabs say there is no canvas. In this repository the Android host in `packages/device-tests/android-host` has it, and
so does the iOS host app ([Build an iOS app](../../docs/guide/ios-app.md)). To try it on an iPhone, see
[Canvas](../../docs/native/canvas.md#on-your-iphone).

## What to look at

| Tab | What it shows | Code |
| --- | --- | --- |
| 3D model | A glTF model, four of its animations, drag to turn | [`robot/`](src/robot/robot.component.ts) |
| Shapes | A picture as a texture, and 240 cubes in one draw call | [`shapes/`](src/shapes/shapes.component.ts) |
| Runner | An endless runner on a generated road, with the frame rate on screen | [`runner/`](src/runner/runner.component.ts) |

[`stage.ts`](src/stage.ts) makes the renderer and runs the frame loop for all three.

## The runner

Swipe left, right or up (or use the buttons) to change lane and jump; a tap jumps too. It starts on autopilot, so
you can watch and measure without playing; your first move takes over. After a crash, Jump starts the next map.

The readout is for the last second: frames a second, the longest wait between two frames, the JavaScript per frame,
draw calls and triangles. Three levels change what is drawn:

| Level | Scenery | Shadows | Sharpness |
| --- | --- | --- | --- |
| Low | Little | None | 1.5 pixels for each of the layout's |
| High | A forest | 1024 map | 2 |
| Ultra | A thick forest and meadow | 2048 map | up to 3 |

Everything you see is made in code: the textures are painted by small shaders on the GPU when the tab opens, the
trees, containers, barriers and lamps are built from shapes, and the sky is a shader. The one model file is the robot.

- [`map.ts`](src/runner/map.ts): the road, a row at a time from a seed. One lane of each row is always passable.
- [`game.ts`](src/runner/game.ts): the rules and the autopilot, in fixed steps, so fast and slow phones play the same
  game. Under 10 frames a second it slows down rather than leaping ahead.
- [`world.ts`](src/runner/world.ts): what is where. Each kind of thing is one instanced draw call, and a stretch of
  road is refilled when it comes round again, so more trees mean more triangles, not more JavaScript.
- [`art/`](src/runner/art): textures, models, sky, mountains and particles.
