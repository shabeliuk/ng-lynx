# UI-thread handlers

Handlers that run where the touch arrives. Tap "Keep Angular busy", then drag: the box still follows your finger.

<img src="../../docs/images/examples/worklet.jpg" width="240" alt="A button that keeps Angular busy, and a box to drag along a track">

**Use it for:** dragging, swiping, pull-down headers, sliders: whatever has to follow a finger however busy the app is.

## Run it

```bash
pnpm install
pnpm --filter ng-lynx build        # the example links the package's dist
cd examples/worklet
npm run dev
```

Open the printed URL in Lynx Explorer, or in the browser at the printed web preview address.

## What to look at

| What | How | Code |
| --- | --- | --- |
| Drag while busy | An inline `'main thread'` function on `touchmove`, and Angular blocked for three seconds beside it | [`inline-playground.component.ts`](src/inline-playground.component.ts) |
| One element changes another | A worklet, a ref to another element, and `lynxAnimate` | [`worklets.ts`](src/worklets.ts) |
| A native gesture | `[lynxGesture]` with a pan the system recognizes | [`worklets.ts`](src/worklets.ts) |
| Ask the UI thread | `runOnMainThread`: call a function there and wait for its answer | [`app.component.ts`](src/app.component.ts) |

**Read more:** [Worklets](../../docs/main-thread/worklets.md), [Gestures](../../docs/main-thread/gestures.md), [Animations](../../docs/main-thread/animations.md).
