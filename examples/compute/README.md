# Heavy computing

three.js and WebAssembly work out every frame on the Background Thread. The UI thread only moves native views.

<img src="../../docs/images/examples/compute-water.jpg" width="240" alt="A water surface of colored dots">
<img src="../../docs/images/examples/compute-skeleton.jpg" width="240" alt="A robot skeleton drawn with lines">

**Use it for:** simulations, analytics, parsing and crypto next to a screen that has to stay smooth, and npm libraries that don't need a DOM.

## Run it

```bash
pnpm install
pnpm --filter ng-lynx build        # the example links the package's dist
cd examples/compute
npm run dev
```

Open the printed URL in Lynx Explorer, or in the browser at the printed web preview address. Add
`?tab=<name>` to the bundle's URL to open a tab directly, for example `?tab=skeleton`.

## What to look at

| Tab | What it shows | Code |
| --- | --- | --- |
| Water | A wave equation on a grid, with three.js's scene and camera | [`water/`](src/water/water.component.ts) |
| 3D skeleton | three.js loads a glTF model and plays its animation | [`skeleton/`](src/skeleton/skeleton.component.ts) |
| Game of Life | A WebAssembly module of 746 bytes, with the same rules in JavaScript for iPhones, which have no WebAssembly here | [`life/`](src/life/life.component.ts), [`wasm-src/`](wasm-src/) |

The water asks for 40 frames a second and the skeleton for 30: set `FRAME_MS` in each file to change that.
Lynx Explorer has no canvas and no WebGL (for those, with a host app, see [`canvas`](../canvas)). three.js does the math here, and the points and bones are drawn as ordinary
native views. For charts and drawings, use [`<svg>`](../elements).

**Read more:** [Performance](../../docs/guide/performance.md), [Architecture](../../docs/start/architecture.md).
