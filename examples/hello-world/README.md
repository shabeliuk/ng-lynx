# Hello world

The smallest ng-lynx app: a counter, a list and an animation. It uses nothing but `ng-lynx`, so it is the one
to copy from.

<img src="../../docs/images/examples/hello-world.jpg" width="240" alt="A red counter button, a list with two items and an Add item button">

**Use it for:** a first look at how an Angular component becomes native views.

## Run it

```bash
pnpm install
pnpm --filter ng-lynx build        # the example links the package's dist
cd examples/hello-world
npm run dev
```

Open the printed URL in Lynx Explorer, or in the browser at the printed web preview address.

## What to look at

| What | How | Code |
| --- | --- | --- |
| Counter | A signal, a `computed` and a `(tap)` | [`app.component.ts`](src/app.component.ts) |
| List | `@for` with `track`. New items slide in with `lynxEnter`, removed ones slide out with `lynxLeave` | [`app.component.ts`](src/app.component.ts) |
| Styles | Ordinary CSS, in one global file | [`app.css`](src/app.css) |
| First screen | A snapshot built into the app, so the first frame has content before Angular starts. `npm run capture` makes it again after you change the first screen | [`first-screen-entry.ts`](src/first-screen-entry.ts) |

**Read more:** [Getting started](../../docs/start/getting-started.md), [First screen](../../docs/main-thread/first-screen.md), [Animations](../../docs/main-thread/animations.md).
