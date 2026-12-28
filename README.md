# ng-lynx

**Angular for [Lynx](https://lynxjs.org/), built around Lynx's two threads.**

Lynx runs an app on two threads: a **Background Thread** for JavaScript logic and a
**Main Thread** that owns the native UI. ng-lynx is designed around that split:

- **Angular runs on the Background Thread.** Components, signals, change detection, the
  router, forms and HTTP all live there, so app logic never blocks the thread that draws.
- **The UI lives on the Main Thread.** Each change-detection pass becomes one small batch
  of ops, which the Main Thread applies to real native elements.
- **What has to react within a frame runs on the Main Thread too.** Worklets, native
  gestures and animations follow a finger without a round trip to Angular, and a
  build-time snapshot paints the first screen before Angular has started.

[Measured](docs/guide/performance.md): with the app busy for 200 ms twice a second, the screen keeps
drawing 60 frames a second. The same work on one thread freezes it for about 215 ms each time.

Everything else here, from typed templates to lists, forms and the dev loop, is built on
that split.

<table>
<tr>
<td width="25%"><a href="examples/lists/README.md"><img src="docs/images/examples/lists-prices.jpg" alt="10,000 live prices in a native list"></a></td>
<td width="25%"><a href="examples/shop/README.md"><img src="docs/images/examples/shop.jpg" alt="A shop with a waterfall list"></a></td>
<td width="25%"><a href="examples/forms/README.md"><img src="docs/images/examples/forms-signup.jpg" alt="A sign-up form with native inputs"></a></td>
<td width="25%"><a href="examples/genui/README.md"><img src="docs/images/examples/genui.jpg" alt="An AI assistant that answers with native screens"></a></td>
</tr>
</table>

**[The 18 examples](examples/README.md)** are grouped by what you want to build, from long live lists to Face ID.

```
 Background Thread                                Main Thread
 ─────────────────                                ───────────
 your components, signals,                        native elements
 change detection          ── batch of ops ──▶    (__CreateView, __SetAttribute, …)
 LynxRenderer2 + shadow tree

 your event handlers       ◀──── events ─────     taps, input, scroll

 runOnBackground() result  ◀───────────────────   worklets, gestures, animations
                                                  first-screen snapshot
```

## On the Background Thread: plain Angular

Standalone, zoneless components with signals, no Zone.js:

```ts
import { Component, signal, ChangeDetectionStrategy } from '@angular/core';
import { bootstrapLynxApplication } from 'ng-lynx';
import { LYNX_ELEMENTS, type LynxTouchEvent } from 'ng-lynx/elements';

@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS], // typed Lynx tags — no NO_ERRORS_SCHEMA
  template: `
    <view class="box" (tap)="inc($event)">
      <text>Count: {{ count() }}</text>
    </view>
  `,
})
export class AppComponent {
  count = signal(0);
  inc(e: LynxTouchEvent) { this.count.update((n) => n + 1); }
}

bootstrapLynxApplication(AppComponent);
```

A custom [`Renderer2`](https://angular.dev/api/core/Renderer2) mirrors the view as a
small shadow tree instead of a DOM, and records every change as a compact op. The ops of
one change-detection pass are sent to the Main Thread together, which replays them with
Lynx's element API. See [Architecture](docs/start/architecture.md).

## On the Main Thread: worklets

For work that can't wait for a message to cross threads, write a worklet in a module the
build loads on the Main Thread, and bind it on an element:

```ts
// worklets.ts, listed in pluginAngularLynx({ mainThreadModules: ['./src/worklets.ts'] })
import { defineWorklet, type WorkletContext } from 'ng-lynx/worklet';

function pressFadeMT(ctx: WorkletContext): void {
  ctx.setStyle('opacity: 0.6'); // applied on the Main Thread, in the same frame
  ctx.runOnBackground('pressed'); // and tell Angular about it
}
export const pressFade = defineWorklet(pressFadeMT);
```

```html
<view [lynxMainThread]="{ tap: pressFade }" (mainThreadCallback)="onPressed($event)"></view>
```

Or write it in the component, marked `'main thread'` (experimental), and the build moves
its body to the Main Thread, capturing what it reads:

```ts
readonly pressFade = (ctx: WorkletContext) => {
  'main thread';
  ctx.setStyle(`opacity: ${this.pressedOpacity}`);
};
```

The same model drives `[lynxGesture]`, `runOnMainThread()`, `MainThread.Element` and
`lynxAnimate`. See [Main-thread worklets](docs/main-thread/worklets.md).

## Status

**Released.** [`ng-lynx`](https://www.npmjs.com/package/ng-lynx) is on npm and follows
semver, with a starter: `npm create ng-lynx@latest my-app`. What changed in each version is in
the [CHANGELOG](CHANGELOG.md).

It builds and runs on Lynx Explorer 4.1, 4.2 and 4.3 on the iOS simulator and the Android
emulator, in the web preview, and as a native iOS app through Sparkling (Lynx 4.0.3), on the
simulator and on a real iPhone.

> **Android has only been tested on the emulator, not on a real phone.**

What has been run where is in [Device testing](docs/contributing/device-testing.md).

| Area | What you get | Docs |
| --- | --- | --- |
| Rendering | `Renderer2` over the element PAPI, flat ops wire protocol, zoneless + signals | [Architecture](docs/start/architecture.md), [Renderer internals](docs/contributing/renderer-internals.md), [Wire protocol](docs/contributing/wire-protocol.md) |
| Build | `pluginAngularLynx`: dual-thread split, AOT (default) or JIT, partial-Ivy linking | [Build integration](docs/contributing/build-integration.md) |
| Typed templates | `LYNX_ELEMENTS`: every built-in element, typed attributes and `$event` | [Typed templates](docs/guide/typed-templates.md) |
| Events | `(tap)`, `(catchtap)`, `(capture-bindtap)`, `(global-bindtap)`, `(tap.self)`, `(window:x)` | [Events](docs/guide/events.md) |
| Lists | Native `<list>` through `@for`; `LynxLazyFor` (experimental) builds only the rows the list asks for | [Lists](docs/guide/lists.md), [Virtual lists](docs/guide/virtual-lists.md) |
| Forms | `[(lynxModel)]`, `[(ngModel)]`, reactive forms, ten headless controls, optional theme | [Forms](docs/guide/forms.md) |
| Router & HTTP | `provideLynxRouter` (deep links, back button, lazy routes), `provideLynxHttpClient` | [Routing](docs/guide/routing.md), [HTTP](docs/guide/http.md) |
| Main thread | Worklets, inline `'main thread'` functions (experimental), `runOnMainThread`, `runOnBackground`, per-instance refs, `MainThread.Element`, gestures, `lynxAnimate` | [Worklets](docs/main-thread/worklets.md), [Gestures](docs/main-thread/gestures.md), [Animations](docs/main-thread/animations.md) |
| Host integration | `lynxInitData()`, `lynxGlobalProps()`, `LynxGlobalEvents`, `lynxForeground()`, native modules | [Host data](docs/native/host-data.md), [App events](docs/native/app-events.md), [Native modules](docs/native/native-modules.md) |
| Biometrics | `ng-lynx-biometrics`, a package of its own: Face ID, Touch ID and fingerprint. Run on the iOS simulator, a real iPhone and the Android emulator, not on a real Android phone yet | [Biometrics](docs/native/biometrics.md) |
| Secure storage | `ng-lynx-secure-storage`, a package of its own: tokens in the iOS Keychain or under an Android Keystore key, optionally behind Face ID or a fingerprint. Run on the iOS simulator, a real iPhone and the Android emulator, not on a real Android phone yet | [Secure storage](docs/native/secure-storage.md) |
| Canvas and 3D | `ng-lynx-canvas`, a package of its own: a WebGL2 canvas that three.js draws into from the Background Thread. Needs a host app of your own. Run on an iPhone 14 Pro, the Android emulator and the iOS simulator; no real Android phone yet | [Canvas](docs/native/canvas.md) |
| Platform APIs | Selector queries, exposure, `@defer` triggers, performance, session storage, `lynx.*` | [Element queries](docs/guide/element-queries.md), [Visibility](docs/guide/visibility.md), [Performance](docs/guide/performance.md), [Platform APIs](docs/native/platform-apis.md) |
| Styling | CSS files, Sass, Tailwind, `@media`, parent-state rules | [Styling](docs/guide/styling.md) |
| First screen | Build-time snapshot, painted before Angular boots | [First screen](docs/main-thread/first-screen.md) |
| Dev loop | State-preserving hot swap, op-stream logger | [Hot-swap](docs/contributing/hot-swap.md), [Debugging](docs/guide/debugging.md) |
| Dynamic components | Load separately built bundles at runtime, sharing the host's Angular | [Dynamic components](docs/advanced/dynamic-components.md) |
| i18n, accessibility | `$localize` per-locale builds and extraction; typed `accessibility-*` | [i18n](docs/guide/i18n.md), [Accessibility](docs/guide/accessibility.md) |
| GenUI | Angular renderers for A2UI and OpenUI | [GenUI](docs/advanced/genui.md) |
| Testing & tooling | `renderLynxComponent` under Vitest, `create-ng-lynx`, `ng add` | [Testing](docs/guide/testing.md), [Scaffolding](docs/start/scaffolding.md) |

**Experimental:** native gestures, dynamic components, GenUI, inline `'main thread'`
functions, `LynxLazyFor`, `lynxEnter` / `lynxLeave` and the desktop-only elements. Their API
may still change; their types say `@experimental`. **HarmonyOS is
untested:** it should work by design, but nobody has run it. What a release promises is in
[Stability](docs/start/stability.md).

Angular 21 and 22 are supported, on Node 22.12 or later. Over 90 headless harnesses
(`npm run verify:all`) drive the real runtime against a mock engine, CI fails on a library
function none of them runs without a written reason, and `scripts/verify-consumer.mjs` packs
the tarball and builds real apps from it. See [Verifying](docs/contributing/verifying.md). On a
real engine, a test app and its flows run on the iOS simulator and the Android emulator:
[Device testing](docs/contributing/device-testing.md).

## Try it

```bash
pnpm install
pnpm --filter ng-lynx build
cd examples/hello-world && npm run dev
```

Then open `http://localhost:3000/__web_preview?casename=main.web.bundle`, or load the
printed bundle URL in [Lynx Explorer](docs/start/getting-started.md#1b-get-lynx-explorer-to-run-on-a-simulator-or-phone).
To make an app of it, with your own name and the native packages: [Build an iOS app](docs/guide/ios-app.md).

## Repository layout

```
packages/ng-lynx/
  internal/      # ops.ts — the BG↔MT wire protocol (shared)
  runtime/       # Background Thread: LynxRenderer2, bootstrap, shadow tree, flush, events
  main-thread/   # Main Thread (Lepus): ops executor + page bootstrap + first-screen snapshot
  plugin/        # rspeedy/rsbuild plugin: dual-thread build + JIT/AOT + Lynx packaging
  testing/       # headless TestBed: mock PAPI + renderLynxComponent fixture
  schematics/    # ng add + ng generate
  bin/           # ng-lynx-capture, ng-lynx-extract-i18n
  verify/        # the headless harnesses
packages/create-ng-lynx/
  index.mjs      # the scaffolding CLI (zero deps)
  templates/     # minimal / router / forms app templates
packages/device-tests/
  src/           # a test app with a screen per feature (private, not published)
  flows/         # Maestro flows it runs on a real engine; docs/contributing/device-testing.md explains them
  baselines/     # the screenshots some flows are compared with
  android-host/  # a small Android app the native packages are tested in
  ios-host/      # the iOS app, for the tests and for building your own (docs/guide/ios-app.md)
examples/        # 18 runnable apps, by use case; examples/README.md shows them all
docs/            # the guides; docs/README.md is the index
scripts/         # CI helpers
```

## Docs

**[docs/README.md](docs/README.md)** lists every page, and has a table from "I want to…" to the
page that answers it.

- [Getting started](docs/start/getting-started.md) and the rest of [start/](docs/start): setting up,
  architecture, supported versions
- [guide/](docs/guide): writing an app, from templates and lists to forms, routing and testing
- [main-thread/](docs/main-thread): worklets, gestures, animations, the first-screen snapshot
- [native/](docs/native): native modules, biometrics, secure storage, canvas, host data, platform APIs
- [advanced/](docs/advanced): GenUI, dynamic components, the UI gallery
- [contributing/](docs/contributing): how ng-lynx works inside, its build, tests and releases
- [examples/](examples/README.md): 18 runnable apps, with a picture and the files to read for each
- [The motion lab](examples/motion/README.md): every way to animate, side by side, and the
  [research behind it](examples/motion/RESEARCH.md)

## License

[Apache-2.0](LICENSE), the same licence as Lynx, ReactLynx and GenUI. This project
exists because of them, and of Angular (MIT).

Code derived from other open-source projects is credited in [`NOTICE`](NOTICE), and in a comment at the
top of each derived file. [`THIRD-PARTY.md`](THIRD-PARTY.md) lists every dependency's licence,
what an app built with ng-lynx has to carry, and where the examples' media comes from.

ng-lynx is an independent project, not affiliated with the Lynx project or the Angular team.
