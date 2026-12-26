# ng-lynx

**Native iOS and Android apps, with the Angular you already know.**

ng-lynx is an Angular renderer for [Lynx](https://lynxjs.org), the cross-platform engine from
ByteDance. Your components, signals, services, router and forms drive real native views. There is no
WebView, no DOM and no Zone.js, and the same app also runs on the web.

What makes it different from a web app in a shell is **two threads**: Angular runs on one, and the
screen is drawn on the other. Your code can be busy without the app freezing. With an app that works for
200 ms twice a second, the screen keeps drawing 60 frames a second; the same screen as an Angular web page
drops to 40 ([measured](#measured-the-app-is-busy-does-the-screen-keep-moving) on an iOS simulator and an
Android emulator).

```bash
npm create ng-lynx@latest my-app
cd my-app && npm install && npm run dev   # scan the QR code with Lynx Explorer
```

Already have an Angular workspace? `ng add ng-lynx` adds a mobile app next to your web app.

## What you can build

<table>
<tr>
<td width="33%" valign="top"><a href="https://github.com/shabeliuk/ng-lynx/tree/main/examples/lists"><img src="https://raw.githubusercontent.com/shabeliuk/ng-lynx/main/docs/images/examples/lists-prices.jpg" width="200" alt="Dashboards and trading"></a><br><b>Dashboards and trading</b><br>10,000 rows, about 1,500 new prices four times a second, search and sort. Only the rows on screen are built, so the list keeps scrolling.<br><a href="https://github.com/shabeliuk/ng-lynx/tree/main/examples/lists">See the example</a></td>
<td width="33%" valign="top"><a href="https://github.com/shabeliuk/ng-lynx/tree/main/examples/shop"><img src="https://raw.githubusercontent.com/shabeliuk/ng-lynx/main/docs/images/examples/shop.jpg" width="200" alt="Shops and catalogues"></a><br><b>Shops and catalogues</b><br>A native waterfall list, and product pictures that follow the finger on the UI thread.<br><a href="https://github.com/shabeliuk/ng-lynx/tree/main/examples/shop">See the example</a></td>
<td width="33%" valign="top"><a href="https://github.com/shabeliuk/ng-lynx/tree/main/examples/forms"><img src="https://raw.githubusercontent.com/shabeliuk/ng-lynx/main/docs/images/examples/forms-signup.jpg" width="200" alt="Forms and field work"></a><br><b>Forms and field work</b><br>The reactive forms and validators of your web app, on native inputs, with ten controls and themes.<br><a href="https://github.com/shabeliuk/ng-lynx/tree/main/examples/forms">See the example</a></td>
</tr>
<tr>
<td width="33%" valign="top"><a href="https://github.com/shabeliuk/ng-lynx/tree/main/examples/genui"><img src="https://raw.githubusercontent.com/shabeliuk/ng-lynx/main/docs/images/examples/genui.jpg" width="200" alt="Apps with AI inside"></a><br><b>Apps with AI inside</b><br>A model asks questions with sliders and charts instead of paragraphs, drawn with your own components.<br><a href="https://github.com/shabeliuk/ng-lynx/tree/main/examples/genui">See the example</a></td>
<td width="33%" valign="top"><a href="https://github.com/shabeliuk/ng-lynx/tree/main/examples/compute"><img src="https://raw.githubusercontent.com/shabeliuk/ng-lynx/main/docs/images/examples/compute-water.jpg" width="200" alt="Heavy work on the phone"></a><br><b>Heavy work on the phone</b><br>three.js and WebAssembly run beside the screen, not in its way: simulations, analytics, parsing.<br><a href="https://github.com/shabeliuk/ng-lynx/tree/main/examples/compute">See the example</a></td>
<td width="33%" valign="top"><a href="https://github.com/shabeliuk/ng-lynx/tree/main/examples/device-security"><img src="https://raw.githubusercontent.com/shabeliuk/ng-lynx/main/docs/images/examples/device-security-biometrics.jpg" width="200" alt="Sign-in and payments"></a><br><b>Sign-in and payments</b><br>Face ID and fingerprints, and tokens in the Keychain or the Keystore.<br><a href="https://github.com/shabeliuk/ng-lynx/tree/main/examples/device-security">See the example</a></td>
</tr>
</table>

Every picture is a runnable app. There are [18 of them](https://github.com/shabeliuk/ng-lynx/tree/main/examples), grouped by what you
want to build, also for [navigation](https://github.com/shabeliuk/ng-lynx/tree/main/examples/router), [gestures](https://github.com/shabeliuk/ng-lynx/tree/main/examples/ui-gallery),
[animation](https://github.com/shabeliuk/ng-lynx/tree/main/examples/motion), [video, SVG and web pages](https://github.com/shabeliuk/ng-lynx/tree/main/examples/elements), [Sass and Tailwind](https://github.com/shabeliuk/ng-lynx/tree/main/examples/styling),
[translations](https://github.com/shabeliuk/ng-lynx/tree/main/examples/i18n), [3D with WebGL2](https://github.com/shabeliuk/ng-lynx/tree/main/examples/canvas) and [accessibility](https://github.com/shabeliuk/ng-lynx/tree/main/examples/accessibility). A Lynx page is a view, so an existing native app can also
host one such screen at a time.

## Two threads: why it stays smooth

In a web page, and in any app that wraps one, one thread does nearly everything: Angular, layout, your data
processing and your touch handlers. When the app parses a big response, they all wait.

Lynx splits that work, and ng-lynx is built around the split:

```
 Background Thread                                Main Thread (UI)
 ─────────────────                                ────────────────
 components, signals, change detection            native views, layout, drawing
 router, forms, HTTP, your business logic         scrolling, gestures, animations
                                                  worklets: your code, when it must react at once
        │                                                ▲
        └────────── one small batch of changes ──────────┘
```

### Measured: the app is busy. Does the screen keep moving?

<img src="https://raw.githubusercontent.com/shabeliuk/ng-lynx/main/docs/images/two-threads.gif" width="720" alt="Two balls move along two tracks. The top one, in ng-lynx, never stops. The bottom one, with the same work on the UI thread, freezes twice a second.">

*A screen recording of [`examples/performance`](https://github.com/shabeliuk/ng-lynx/tree/main/examples/performance).
In both rows the app is busy for 200 ms, twice a second.*

Frames per second, and the longest time the screen stood still. At 60 fps, a frame lasts 17 ms.

| The app is busy for, twice a second | ng-lynx | The same work on one thread | The same screen as an Angular web page |
| --- | --- | --- | --- |
| **iOS:** 50 ms | **60 fps**, 21 ms | 54 fps, 67 ms | 58 fps, 66 ms |
| 100 ms | **60 fps**, 22 ms | 48 fps, 116 ms | 52 fps, 116 ms |
| 200 ms | **60 fps**, 22 ms | 36 fps, 216 ms | 40 fps, 217 ms |
| **Android:** 50 ms | **60 fps**, 22 ms | 56 fps, 61 ms | 58 fps, 54 ms |
| 100 ms | **60 fps**, 21 ms | 50 fps, 114 ms | 52 fps, 107 ms |
| 200 ms | **60 fps**, 22 ms | 38 fps, 213 ms | 40 fps, 212 ms |

On one thread, however long the app works is how long the screen freezes. On two, it doesn't show. Touch
follows the same rule: in three-second drags with the 200 ms load (iOS), a card moved by a worklet never
waited more than 20 ms for the finger. On one thread it waited up to 221 ms. You get this without a
worker or a message protocol: whatever you write in a component or a service is already off the UI thread.

*Medians of five rounds, production builds, Lynx 4.3, December 2026, on an iOS simulator and an Android
emulator on an M1 Pro Mac. No phone has been measured yet. [All results, the method, and how to run it
yourself](https://github.com/shabeliuk/ng-lynx/blob/main/docs/guide/performance.md#two-threads-measured).*

**What two threads don't do:**

- **Changing the screen still costs the UI thread.** With new values in 100 rows ten times a second, the
  iOS simulator dropped to 45 fps, where the web page kept 60: iOS lays out every changed text again, on
  screen or not. Put such rows in a list with `*lynxLazyFor`, which leaves out the ones nobody sees, and iOS
  keeps 60 too. Android kept 60 either way
  ([what an update costs](https://github.com/shabeliuk/ng-lynx/blob/main/docs/guide/performance.md#what-an-update-costs-on-ios)).
- **They don't make your code faster.** An ordinary `(tap)` handler is Angular code, and waits for the work
  before it. What must react at once goes in a worklet.

## Built for speed, beyond the threads

- **Zoneless and signal-based.** Only what changed is checked. One change-detection pass becomes one
  batch: a counter going up by one is a single instruction to the UI thread.
- **Worklets.** Mark a function `'main thread'` and it runs where the UI is, so a drag, a swipe or a
  scroll effect follows the finger with no trip to Angular and back.
- **First screen before Angular starts.** A snapshot taken at build time is drawn while the app is
  still booting: first content after about 3 ms instead of 47 ms on an iOS simulator, and about 10 ms
  instead of 140 ms on an Android emulator
  ([how it was measured](https://github.com/shabeliuk/ng-lynx/blob/main/docs/main-thread/first-screen.md)).
- **Lists that build only what you see.** With `*lynxLazyFor`, a 10,000-row list builds the rows on
  screen and a few around them, and the scroll bar still covers all 10,000.
- **Native animations and gestures.** CSS transitions, keyframes and `animate()` run in the engine;
  pan, fling, tap and long press are native recognisers.
- **AOT by default,** with lazy routes and `@defer` for what isn't needed at the start.

```ts
@Component({
  selector: 'app-card',
  imports: [LYNX_ELEMENTS, LynxMainThread],
  template: `<view class="card" [lynxMainThread]="{ touchmove: follow }"><text>Drag me</text></view>`,
})
export class CardComponent {
  readonly follow = (ctx: WorkletContext<MainThreadTouchEvent>) => {
    'main thread'; // runs on the UI thread, even while Angular is busy
    ctx.element.setStyleProperty('transform', `translateX(${ctx.event.touches[0]!.clientX}px)`);
  };
}
```

## Bring your Angular app

Moving a web app to ng-lynx is not a rewrite, and not a recompile either. The logic moves over as it
is, and the screens get native templates.

| | What happens to it |
| --- | --- |
| Services, dependency injection, signals, RxJS, business logic, TypeScript models | **Moves as it is** |
| `@angular/router`: routes, guards, resolvers, lazy loading, deep links | **Moves**, with `provideLynxRouter()`. Links become `(tap)` and `router.navigateByUrl()` |
| `HttpClient` and interceptors | **Moves**, with `provideLynxHttpClient()`. Use absolute URLs |
| Reactive forms, `ngModel`, validators | **Moves**, with ng-lynx's inputs and controls |
| Component classes, inputs, outputs, `@if`, `@for`, `@defer`, content projection | **Moves**, as long as the class doesn't touch the DOM |
| Templates | **Rewritten**: `<div>` becomes `<view>`, text goes in `<text>`, `(click)` becomes `(tap)`. All tags are type-checked |
| Styles | **Adapted**: CSS files, Sass and Tailwind work, but not every CSS feature, and not `styles` in `@Component` |
| Angular Material, `@angular/animations`, and other libraries that need the DOM | **Replaced**: ten unstyled form controls, and Lynx's own animations |

A way in that keeps your web app shipping:

1. Run `ng add ng-lynx` in your workspace. It adds a separate mobile entry point and leaves your web app
   alone.
2. Move the logic that isn't about the DOM into shared services and libraries. Both apps import them. A library
   you import as TypeScript source needs an entry in `paths` in the mobile app's `tsconfig.json`, so that its
   components are compiled with the app.
3. Build the first screens with native templates, and preview them in the browser as you go.
4. Open the app on a simulator or a phone in Lynx Explorer, then put it in a native host app to ship it.

## A first component

```ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { bootstrapLynxApplication } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS], // typed <view>, <text>, <image>, <list>, …
  template: `
    <view class="card" (tap)="count.set(count() + 1)">
      <text>Tapped {{ count() }} times</text>
    </view>
  `,
})
export class AppComponent {
  readonly count = signal(0);
}

bootstrapLynxApplication(AppComponent);
```

```ts
// lynx.config.ts
import { defineConfig } from '@lynx-js/rspeedy';
import { pluginAngularLynx } from 'ng-lynx/plugin';

export default defineConfig({
  environments: { lynx: {}, web: {} },
  plugins: [pluginAngularLynx()],
});
```

## What's in the box

| | |
| --- | --- |
| **Typed native elements** | `<view>`, `<text>`, `<image>`, `<list>`, `<scroll-view>`, `<input>`, `<video>` and the rest, with typed attributes and events under `strictTemplates` |
| **Forms** | `ngModel`, reactive forms, and ten unstyled controls: checkbox, radio, toggle, select, date and time pickers, autocomplete, slider, stepper, segmented control |
| **Router and HTTP** | Deep links, the Android back button, lazy routes, interceptors, server-sent events |
| **Motion** | Worklets, native gestures (experimental), tweens, enter and leave animations (experimental), CSS animations |
| **Host app** | Init data and global props as signals, app lifecycle, typed native modules |
| **Hardware** | [`ng-lynx-biometrics`](https://www.npmjs.com/package/ng-lynx-biometrics) for Face ID and fingerprints, [`ng-lynx-secure-storage`](https://www.npmjs.com/package/ng-lynx-secure-storage) for tokens in the Keychain or Keystore (both experimental). A WebGL2 canvas for three.js, [`ng-lynx-canvas`](https://github.com/shabeliuk/ng-lynx/blob/main/docs/native/canvas.md) (experimental, not on npm yet) |
| **Everyday needs** | i18n with `$localize`, accessibility attributes, session storage, error reporting |
| **Developer experience** | Browser preview, hot swap that keeps your state, generators, and component tests in plain Node with `renderLynxComponent()` |

## AI inside your app: generative UI

`ng-lynx/genui` (experimental) lets an AI agent describe a screen, and your app draw it with native
components from a catalog you control. The agent never sends code, only which components to show and
with what data.

- **A2UI v1.0**, the agent-to-UI protocol: `<a2ui-surface>` renders the 20 components of the basic
  catalog, or your own, and sends taps and form input back to the agent.
- **OpenUI**: a compact UI language that renders while the model is still writing.

```html
<a2ui-surface [messageStore]="store" [catalog]="catalog" (action)="sendToAgent($event)" />
```

[`examples/genui`](https://github.com/shabeliuk/ng-lynx/tree/main/examples/genui) is a retirement
planner where a real model holds the conversation and generates the forms and charts.
[Read the guide](https://github.com/shabeliuk/ng-lynx/blob/main/docs/advanced/genui.md).

## Before you choose it

- **Tested on** Lynx Explorer 4.1, 4.2 and 4.3 on the iOS simulator and the Android emulator, in the web
  preview, and on a real iPhone (engines up to 4.2). **Android hasn't been tested on a real phone yet.**
  HarmonyOS should work by design, and nobody has run it.
- **Shipping to a store needs a native host app**, such as one made with Lynx's own templates or
  Sparkling. Lynx Explorer is for development.
- **Hardware support is young.** Biometrics, secure storage and a 3D canvas have packages. Camera, maps, push and the
  rest need a native module, which you call through `injectNativeModule()`.
- **Some parts are experimental** and may change in a minor release: gestures, dynamic components, GenUI,
  inline `'main thread'` functions, `LynxLazyFor`, enter and leave animations. The rest follows semver
  ([Stability](https://github.com/shabeliuk/ng-lynx/blob/main/docs/start/stability.md)).

## Requirements

- Angular 21 or 22: `@angular/core`, `@angular/compiler`, `@angular/compiler-cli`, and
  `@ngtools/webpack` for the default AOT build.
- `@lynx-js/rspeedy` 0.18 or 0.19, and TypeScript 5.9 (Angular 21) or 6.0 (Angular 22).
- Node 22.12 or later.
- To run: a Lynx engine. Lynx Explorer 4.1 to 4.3 for development.

## Entry points

| Import | For | Covered by semver |
| --- | --- | --- |
| `ng-lynx` | bootstrap, renderer, worklets, gestures, host data, platform APIs | yes |
| `ng-lynx/elements`, `/forms`, `/forms/theme.css`, `/router`, `/http`, `/genui` | the features above | yes |
| `ng-lynx/worklet` | authoring Main Thread worklets | yes |
| `ng-lynx/plugin` | `pluginAngularLynx()` in `lynx.config.ts` | yes |
| `ng-lynx/testing` | `renderLynxComponent()` and queries | yes |
| `ng-lynx/main-thread` | the Main Thread runtime; tests import it once in their setup | yes, as a side-effect import |
| `ng-lynx/worklet-runtime` | the worklet runtime; the plugin adds it, a build without the plugin imports it first among its Main Thread modules | yes, as a side-effect import |
| `ng-lynx/entry-background` | added to your build by the plugin; don't import it | no, internal |
| `ng-lynx/internal/ops`, `ng-lynx/internal/runtime`, `ng-lynx/internal/worklet-runtime` | the wire protocol, and test hooks for the runtime and the worklet runtime | no, internal |

Experimental parts are left out of that promise, wherever they are imported from. Their types carry
`@experimental`, so your editor shows it.

## Documentation

- [Getting started](https://github.com/shabeliuk/ng-lynx/blob/main/docs/start/getting-started.md) and
  [Architecture](https://github.com/shabeliuk/ng-lynx/blob/main/docs/start/architecture.md)
- [Performance: what to measure, and what to do about it](https://github.com/shabeliuk/ng-lynx/blob/main/docs/guide/performance.md)
- [Worklets](https://github.com/shabeliuk/ng-lynx/blob/main/docs/main-thread/worklets.md),
  [Gestures](https://github.com/shabeliuk/ng-lynx/blob/main/docs/main-thread/gestures.md) and
  [Virtual lists](https://github.com/shabeliuk/ng-lynx/blob/main/docs/guide/virtual-lists.md)
- [All guides](https://github.com/shabeliuk/ng-lynx/blob/main/docs/README.md),
  [18 example apps](https://github.com/shabeliuk/ng-lynx/tree/main/examples) and the
  [changelog](https://github.com/shabeliuk/ng-lynx/blob/main/CHANGELOG.md)

## License

Apache-2.0. Code derived from other open-source projects is credited in `NOTICE`.
ng-lynx is an independent project, not affiliated with the Lynx project or the Angular team.
