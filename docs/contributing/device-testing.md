# Device testing

What has been run on a real engine, what hasn't, and how to run it. The headless
harnesses ([Verifying](verifying.md)) mock the engine, so they can't show
touch feel, native layout, screen readers or performance.

## Setup

**iOS simulator.** Install Xcode. Download `LynxExplorer-arm64.app.tar.gz` from the
[Lynx release](https://github.com/lynx-family/lynx/releases) you want to test, extract
it, and drag the `.app` into the running simulator.

**Android emulator.** Install the `.apk` from the same release with `adb install`.

**Physical phone.** Android can use the release's `.apk`. iOS needs Explorer built from
source, or the community "Lynx Go Dev Explorer" on the App Store. Put the phone on the
same Wi-Fi as the Mac. **No real Android phone has run anything yet: Android results here
are from the emulator.**

**Each app:**

```bash
pnpm install
pnpm --filter ng-lynx --filter ng-lynx-biometrics --filter ng-lynx-secure-storage --filter ng-lynx-canvas build
cd examples/<app> && npm run dev
```

Scan the printed QR code, or paste the printed `main.lynx.bundle` URL into Explorer's
"Enter Card URL". The simulator shares the Mac's `localhost`; a phone needs the LAN IP.

The dev server writes what it serves into the example's `dist/`. Don't run a production build of the
same example while it's running: the phone then loads that build instead, and every
`lynxAssetUrl()` comes out relative ("unsupported URL" on iOS). Restart the dev server to recover.

**Without typing a URL.** Serve a production build's `dist/` with any static server, then:

```bash
xcrun simctl openurl booted "lynx://open?url=http://127.0.0.1:8000/main.lynx.bundle"
```

```bash
adb reverse tcp:8000 tcp:8000
```

```bash
adb shell am start -a android.intent.action.VIEW -d "'lynx://open?url=http://127.0.0.1:8000/main.lynx.bundle'"
```

Don't add `&fullscreen=true` on iOS: Explorer reads it as part of the file path, and reports
"bundle file is broken" for the 404 page it gets back. On Android it works.

**Logs:**

```bash
xcrun simctl spawn booted log show --last 2m --predicate 'process == "LynxExplorer"' | grep -i lynx
```

```bash
idevicesyslog | grep -i lynx
```

```bash
adb logcat | grep -i lynx
```

The Explorer's log line `lynx sdk version: x.y` is the engine that actually ran.

## Automated flows

[`packages/device-tests`](../../packages/device-tests) drives a small test app on a real engine with
[Maestro](https://maestro.dev). [`device-tests.yml`](ci.md#device-testsyml--weekly-on-a-real-engine)
runs it every Monday. Nothing here replaces the per-example checks below: it catches a broken engine
contract, not a slider that feels wrong.

```bash
pnpm --filter ng-lynx --filter ng-lynx-biometrics --filter ng-lynx-secure-storage --filter ng-lynx-canvas build
```

```bash
pnpm --filter ng-lynx-device-tests test:android
```

```bash
pnpm --filter ng-lynx-device-tests test:ios
```

Android needs a booted emulator. `run.mjs` switches it to the CI emulator's screen, 320x640 at
160 dpi, for the run and puts its own size back afterwards; add `--screen device` to keep the
device's. iOS creates and boots its own simulator, "Angular Lynx Device Tests", and leaves yours alone
(`DEVICE_TESTS_SIMULATOR=<name>` uses another, and creates it if it isn't there).
Close any other app open on it first: each flow waits for the home screen, and fails if another app is in front. Both need Java 17. `run.mjs` downloads Maestro and Lynx Explorer into
`~/.cache/ng-lynx-e2e` on first use (about 520 MB) and checks each against the SHA-256 in
[`tools.json`](../../packages/device-tests/tools.json). Bump Explorer there together with the Lynx
toolchain. Add `--flow <name>` to run one flow, or several with several `--flow`s; `--shard 1/3` runs every
third flow, which CI uses to split Android across three emulators. Results land in `packages/device-tests/artifacts/`:
screenshots, the JUnit report, the engine log and every request the device made.

**A run stops at the first failed flow.** A flow has to pass every time: one that fails means the run
can't be trusted, so nothing after it runs, and the report lists what was left. Add `--keep-going` to
run every flow anyway and see all that fail at once. On CI one failure stops the whole run: the other
Android jobs are cancelled (`fail-fast`), `run.mjs` stops within a minute when it sees another job of
the run has failed, and iOS runs Angular 22 only after 21 passed. A failed flow isn't run again.

**Explorer starts fresh for each flow.** [`flows/shared/open.yaml`](../../packages/device-tests/flows/shared/open.yaml)
launches it and opens the deep link. On iOS it first stops the last flow's Explorer and waits for the
home screen: on a busy CI simulator a launch straight after the stop arrived while the old process was
still being torn down, and failed with "No such process". The stop is `simctl terminate`, run by
`run.mjs` when the flow asks it to ([`stop-app.js`](../../packages/device-tests/flows/shared/stop-app.js)),
not Maestro's `stopApp`: that one goes through Maestro's XCTest driver, and when XCTest can't terminate
an app (once on a busy CI Mac) the driver ends, and no flow can run after it. The deep link alone is tried again (twice at
most), as the first one after a boot can be dropped.

**On iOS the runner opens the app once before the flows.** A new simulator is slow the first time: on
GitHub's Macs the first link after a boot was dropped, and WebKit took 42 s to start, past the `drawing`
flow's 30 s wait. So `run.mjs` first opens the screen with a web view and waits for WebKit, and stops
there, saying so, if Explorer never asks the server for the app. It also approves the `lynx://` scheme up
front, so iOS doesn't ask "Open in LynxExplorer?". Flows used to look for that button, which cost each
one 7 seconds, and Explorer's home screen has an "Open" button of its own.

**A run names the steps that only just made it.** After the flows, `run.mjs` lists every wait that used more
than half its time and every failure a retry got past, on CI in the run's summary page too. They don't fail the
run. They're the ones that will on a slower day, so fix them while the run is still green
([`waits.mjs`](../../packages/device-tests/waits.mjs)).

**The app's layout.** [`src/catalog.ts`](../../packages/device-tests/src/catalog.ts) lists every screen by
area, with the flows that drive it. The routes and the home menu are built from it. Screens are in
`src/screens/<area>/`, their styles in `src/styles/<area>.css`.

**A flow opens its screen directly.** [`flows/shared/open.yaml`](../../packages/device-tests/flows/shared/open.yaml)
takes `SCREEN`, a route, and adds `?screen=<route>` to the bundle's URL. Explorer passes the URL's query to
the app as global props on both platforms, and the home page navigates there
([`home.component.ts`](../../packages/device-tests/src/home.component.ts)). `READY` is then the first text
of that screen. Flows used to scroll the home menu and tap, and with some 40 buttons that scroll was the
slowest and least reliable step of a flow. `platform` still taps its way in, as it reloads the app and
expects the home page back.

**Text inside the form controls, on Android.** Maestro reads Android views, and Lynx draws most elements
flat, with none of their own. Your templates can set `[flatten]="false"` on what a flow reads or taps, but
not inside `ng-lynx/forms`' controls. So the app is also built as `readable.lynx.bundle`, with the
engine's `flatten` page option off, and the form flows open that one. Whether TalkBack reads the control
labels with flattening on hasn't been checked.

**What's missing from the app.** `check:coverage` fails when `ng-lynx` publishes a value export, a typed
element or a plugin option that the app neither uses nor lists, with a reason, in
[`coverage-exempt.json`](../../packages/device-tests/coverage-exempt.json). It also fails on a flow no screen
claims. CI runs it on every pull request. It reads sources, so "used" doesn't mean a flow asserts the
behaviour, and it counts exports, not their methods and options. Which functions the headless harnesses
run is checked separately ([CI](ci.md)).

```bash
pnpm --filter ng-lynx-device-tests check:coverage
```

**Screenshots compared.** The `css` flow's five pictures and `drawing`'s one are compared with the ones in
`packages/device-tests/baselines/<platform>-<width>x<height>/`, leaving out the status bar and the home
indicator. On Android the folder also names the status bar's height, as in `android-320x640-bar24`:
`run.mjs` sets every emulator to CI's screen size, but each keeps its own status bar, and a taller one
moves the whole page down. A screen with no saved pictures is reported and not compared, except on CI,
where it fails the run. So most local emulators compare nothing on Android. The saved pictures come from
an emulator made like CI's, with no device profile:

```bash
avdmanager create avd -n ci_like -k 'system-images;android-35;google_apis;arm64-v8a'
```

After a change that should look different, run the flow with `--update-baselines`, look at the new
pictures, and commit them:

```bash
pnpm --filter ng-lynx-device-tests test:ios --flow css --update-baselines
```

The `css` flow pauses before each picture (`flows/shared/settle.yaml`): on the CI emulator a picture taken
as soon as "CSS 2 of 5" was in the view tree still showed page 1, since Maestro reads the tree, which changes
before the pixels do.

### The Android emulator on CI is x86_64

The Android APK of Explorer 4.2 and 4.3 ships `libserval_svg.so`, `libserval_markdown.so`, `liblynxtextra.so`,
`libanimax_textra.so` and `libharfbuzz.so` for arm64 and armeabi-v7a only. On the x86_64 emulator CI
uses, loading one fails (`libserval_svg.so not found`, then an `UnsatisfiedLinkError` that stops the SVG
thread), so `<svg>` never draws and never fires `load`. `run.mjs` skips the `drawing` flow when the
device's ABI is x86_64 and says so; it runs on arm64 devices, such as an Apple silicon Mac's emulator
or the iPhone. A flow that needs one of those libraries goes into `NEEDS_ARM64` in
[`run.mjs`](../../packages/device-tests/run.mjs).

A flow passing on screen isn't enough, so `run.mjs` also fails the run on:

- **An error in the engine log:** a JS exception, an `NG0` error, a numbered `LynxError`, or
  `FiberElement re-insert node`.
- **A missing or failed request:** the bundle, the lazy chunk and the image must each be served, and
  nothing may get a 404, apart from the bundle the `bundle` flow asks for on purpose and the planner API
  the `genui` example looks for. Examples are built with `PLANNER_EMBED_KEY=false`, so a key in
  `examples/genui/.env.local` never reaches a test bundle.
- **A lost device:** an Android emulator that stops answering during the run is named as such, since
  every flow after that fails too.
- **The wrong engine:** the log's `lynx sdk version` must match the pinned Explorer.
- **A page exit with no destroy hook,** on Android. The iOS log doesn't carry the app's console output,
  so on iOS the flow only shows that leaving the page raises no error. Whether iOS Explorer destroys the
  page when you go back is unconfirmed: the log shows no teardown 30 seconds later.

| Flow | What it covers | The bug it guards against |
|---|---|---|
| `counter` | First render, a tap, an update back across the threads | Any boot failure |
| `lazy-route` | A lazy chunk over the network, `Location.back()` | Chunks that never reach the device |
| `route-param` | Router navigation with a param | Angular 22's router skipping every navigation |
| `list` | Scrolling a native list far enough to recycle cells, both ways | Cells appended again on each request |
| `lazy-list` | A `LynxLazyFor` list of 10,000 rows: six flings, a jump to row 5000, fewer than 100 rows built, and back up to row 4985 | The list stopping where the built rows end; cells the list asked for too early staying empty |
| `input` | Typing on the native keyboard, Return firing `(confirm)`, and, on Android, typing into the middle of an `[(ngModel)]` field | `(confirm)` needing `confirm-type` on Android; the cursor jumping to the end. iOS has no key to move the cursor with |
| `controls` | Checkbox, toggle, radio group, segmented control and stepper: taps, writes from code, and locked controls | A control that ignores the model, or a disabled one that still answers |
| `pickers` | Select, multi-select, date picker, time picker and autocomplete, each through its dialog | A dialog that doesn't open or close, or a pick that never reaches the model |
| `form` | A reactive form with validators, `<textarea>`, `[(lynxModel)]`, and fill and reset from code, read back from the native fields | A field showing empty while its model holds a value: native inputs have no `value` attribute |
| `overlay` | `<overlay>` shown, kept open by a tap on its card, closed by its button and by the backdrop | The overlay's content out of reach of touches, or left on screen after closing |
| `drawing` | `<svg>` from markup and from a file, `<webview>` with inline HTML, `<blur-view>`, compared with a saved picture. Skipped on an x86_64 Android emulator, which is what CI has: see [below](#the-android-emulator-on-ci-is-x86_64) | An element that mounts and draws nothing |
| `video` | `<video>`: `play` and `pause` through `invoke`, and their events | The clip not loading, or the events not arriving |
| `pager` | `<viewpager>` swiped and driven by `selectTab`; `<refresh>` pulled and driven by `autoStartRefresh` | A gesture the element never sees |
| `coordinator` | `<scroll-coordinator>`: scrolling the rows collapses the header under the toolbar | The header not following the scroll |
| `waterfall` | A two-column waterfall `<list>` with a full-width sticky head, and `(scrolltolower)` | `full-span` and `sticky-top` not reaching the list: the head took one column and scrolled away |
| `virtual` | `LynxVirtualFor`'s window moving as the list scrolls, and staying small | The window stuck at its first rows |
| `main-thread` | A worklet on a tap, `runOnBackground`, `runOnMainThread`; a worklet whose `stopPropagation()` keeps its tap from the box around it, reporting a live `currentTarget` with its `dataset` and `uid`; a `<lynx-slider>` dragged both ways on the Main Thread; two inline `'main thread'` functions, one bound to a tap and one called with `runOnMainThread` | Worklets not reaching the engine; the worklet runtime's event result or event targets breaking (docs/contributing/worklet-runtime.md); the slider's Main-Thread measurement; an inline function missing from one of the two bundles |
| `gesture` | A native pan, dragged twice | The detector stopping after the first drag on Android |
| `gesture-lab` | Tap and long-press detectors, a tap that waits for a long press, `ctx.gesture.fail()` and `end()` in a pan, and a fling after a fast swipe | `fail()`/`end()` throwing `not a function` |
| `assets` | An image through `lynxAssetUrl()`, with no lazy chunk in the build, and two images imported as modules: one emitted as a file, one inlined as a `data:` URL | Asset URLs staying relative |
| `network` | A lazy route whose chunk's connection is cut, then retried on a slow network; `HttpClient` GET, DELETE and POST to a server echo of their Content-Type, checked on screen and by `run.mjs` | A failed chunk failing every later navigation too, without a request; Lynx's fetch sending `Content-Type: text/plain` on a GET |
| `page-exit` | Leaving the page | `(null) is not a function`, LynxError 20100 |
| `host-data` | Init data from the host, through a data processor | `lynxInitData()` empty on every native engine |
| `attributes` | `(longpress)`, `initial-scroll-index`, `default-value`, `<markdown>` drawing and `<filter-image>` loading (iOS only: Explorer 4.2.0's Android APK crashes on the first and lacks the second, see [Typed templates](../guide/typed-templates.md)), and the engine accepting the other typed attributes and events | Attributes the engine rejects |
| `platform` | `lynxSelectRoot()`, `lynxSelectUniqueID()`, `lynxEventSource()` with the line held open and a `✓` split between two network chunks, and `reload()` with new init data | Lynx's `EventSource` delivering nothing on iOS; `removeComponents is not a function` on reload; a split character decoding as `���` |
| `timing` | Each measurement on the timing screen completes: boot, 50 updates, 1,000 rows, a fling | The timing screen breaking. Its numbers are for a phone: see below |
| `memory` | 1,000 mounts and unmounts of a screen of rows, a slider and a checkbox | The churn crashing or stalling. Memory is read from outside: see below |
| `bundle`, `bundle-query` | A component loaded from its own bundle through `fetchBundle` and `QueryComponent`, with its stylesheet; a synchronous fetch; a missing bundle | A bundle's CSS not applied; a missing bundle that never answers |
| `transition` | `lynxEnter` and `lynxLeave`, and a CSS transition's `transitionend` | A leaving element removed at once, or only by its timeout |
| `churn` | 400 swaps, reorders and leave animations | Tree operations the engine refuses |
| `css` | Five pages of CSS properties, compared with saved screenshots | A property the engine stops drawing, which raises no error |
| `performance` | The entries `lynx.performance` delivers, and a flagged update's pipeline entry, and what the type guards make of them | The engine changing what it reports |
| `selfcheck` | 25 checks the screen runs on its own: selector queries (`fields`, `path`, `setNativeProps`, `lynxSelectAll` and its refused `invoke`, `lynxSelectRoot`, `lynxSelectUniqueID`), `LynxIntersectionObserver`, `(uiappear)`, `@defer (on viewport)`, session storage and global events with a stopped listener, `mainThreadLynx` (queries, text info, global props, animation frames, session storage), the foreground signal, `LynxPerformance`, `requestAnimationFrame`, the error handler, native modules, op logging, threads and system info, shared modules, `fetchBundle` and `loadBundleScript`, the fetch shim, and a WebSocket echo from the test server | An API that works headlessly and not on an engine. The flow fails on any line under `Failures:`. `DEVICE_TESTS_SELECTOR_QUERIES=true` builds it with the other `enableSelectorQueries` mode |
| `nested` | A parent route's outlet, the redirect to its first child, a query parameter changed in place, a resolver with route data, and a guard that turns a navigation away until a gate opens | A child route that doesn't render, or a navigation the guard let through |
| `defer` | `@defer` on `timer`, `when`, `idle` and `immediate` with their placeholders; `@switch` and `@let` following a signal. `on interaction` and `on hover` wait for DOM events Lynx never sends, so they aren't there | A block stuck on its placeholder |
| `projection` | `<ng-content>` by attribute, by tag with fallback content and by default, `ngProjectAs`, and projected content staying reactive; `below` and `above` check which slot each landed in | Content in the wrong slot |
| `events` | `(tap.self)`, `(catchtap)`, `(capture-bindtap)` before the target's own handler, `(global-bindtap)` | A bubbled tap counted by `.self`, or a stopped one still reaching its parent |
| `animate` | `lynxAnimate` fading the tapped box, `lynxTween` running to its end and one cancelled, a worklet registered under a name and bound by it | A tween that never finishes, or one that finishes after `cancel()` |
| `variant-options` | A build with `defaultDisplayLinear: false`, `customCSSInheritanceList`, `enableCSSInvalidation` and `enableAccessibilityElement`, read off the laid-out boxes | An option that changes nothing on the engine |
| `variant-i18n` | A build translated to Ukrainian: `$localize` with a placeholder, and the `i18n` attribute | Untranslated text, or a placeholder left out |
| `variant-styling` | Sass nesting and arithmetic, and Tailwind utilities, in one build | A stylesheet that compiles to nothing |
| `variant-first-screen` | A build with a snapshot captured by `ng-lynx-capture`: the app boots and responds | A snapshot that breaks the first frame |
| `variant-worklet-runtime` | `workletRuntime: true` in an app with no worklets: `<lynx-slider>` drags | |
| `variant-genui-a2ui` | A2UI v1.0 messages scripted offline: basic-catalog components, `@path` bindings, `formatString`, a template of children, `@checks` blocking a button, a catalog component of our own with a child node, and the actions an agent answers by updating the data model | A binding that doesn't follow the model, or an action with the wrong context |
| `variant-genui-more` | Tabs, modal, radio group, choice picker, date input, icon, line and pie charts, a component the catalog lacks (a notice), and an agent deleting and creating a surface | A control that doesn't write back, or a surface that survives `deleteSurface` |
| `variant-genui-openui` | An OpenUI response replayed in chunks: streaming into a finished tree, `$state` with `@Set`/`@Append`, `@Each`, a bound field, a `Query` through a tool provider with `@Run`, `@ToAssistant`, and a component of our own in the library | A half-streamed tree that never completes, or a query that never answers |
| `variant-genui-parts` | The pieces of `ng-lynx/genui` no screen draws, checked as the tab opens: catalog helpers, prop and check resolution on a session, signal tracking, message normalizing, both parsers and the libraries' classes | A helper that throws |
| `lifecycle` | `lynxForeground()` when another page covers this one (iOS) | The signal not following the host |

**The timing screen** ("Open timing") shows numbers to take from a real phone:

- **Boot:** from the app's script starting, before Angular evaluates, to Angular ready, and to the first
  batch applied on the Main Thread. The engine's own start is before that, and invisible to JavaScript.
- **Updates:** 50 changes of one text binding, each timed from the change until the Main Thread has
  applied it (`whenFlushed()`). The median, p95 and max.
- **Rows:** 1,000 rows, a view and a text each, rendered and applied, then removed.
- **Fling:** scroll the list at the bottom. Frames per second on the Main Thread
  (`requestAnimationFrame`) from the touch to the last scroll event, and the longest frame.

"Applied" means the Main Thread ran the batch and called `__FlushElementTree`; the paint after it can't
be seen from JavaScript. On the iOS simulator and the Android emulator (2026-11-18) they were:

| | iOS simulator | Android emulator |
|---|---|---|
| Boot, to first batch applied | 52 ms | 174 ms |
| Update, median / p95 | 3 / 7 ms | 17 / 39 ms |
| 1,000 rows rendered / removed | 789 / 474 ms | 270 / 89 ms |
| Fling | 60 fps, longest frame 19 ms | 42 fps, longest frame 42 ms |

Simulators and emulators share the Mac's CPU and say little about a phone. Run it on one, release
build of Explorer if you can, and put those numbers here.

**Memory** ("Open memory"): each tap of "Churn 1000" mounts and destroys a screen of 20 rows, each
with an `@if`, `(tap)` handlers, a `<lynx-slider>` and a `<lynx-checkbox>`, 1,000 times, waiting for
each batch to reach the Main Thread. Read the app's memory between taps: on Android
`adb shell dumpsys meminfo com.lynx.explorer` (TOTAL PSS), on the iOS simulator `footprint -p <pid>`
on the Mac. A leak climbs with every round; a heap that's collected rises and falls. Headless,
`verify:memory` checks that 1,000 mounts leave every registry on both threads at its baseline.

| After | Android emulator, PSS | iOS simulator, footprint |
|---|---|---|
| 1,000 mounts | 87.6 MB | 68 MB |
| 2,000 | 92.5 MB | 77 MB |
| 3,000 | 97.3 MB | 76 MB |
| 4,000 | 94.3 MB | 79 MB |
| 5,000 | 92.7 MB | 93 MB |
| 6,000 | 92.4 MB | 96 MB |
| 7,000 | | 104 MB |

Measured 2026-11-20, engine 4.2. Android levels off. The iOS simulator climbed about 4 MB per 1,000
mounts of this 95-element screen, while `verify:memory` showed every registry ng-lynx keeps, on both
threads, back at its baseline.

**The climb is Lynx DevTool's, not ng-lynx's** (found 2026-11-22). That simulator's Explorer had Lynx
DevTool switched on (Settings → Lynx DevTool Switches; `enable_devtool` in its preferences). Launched
with `MallocStackLogging=1` and compared with `heap -s` before and after 2,000 mounts, 11 MB of the
12 MB that grew was one `std::unordered_map<int, lynx::starlight::LayoutObject*>`, 184,000 entries,
about one per element created. It's DevTool's `InspectorUIExecutor::layout_objects_`: the engine's
`LayoutContext` reports each new layout node to DevTool (`OnLayoutObjectCreated`), but
`DestroyLayoutNode` never reports the node's end (`OnLayoutObjectDestroy` has no caller in
`lynx-family/lynx` at `5955097`), so the map keeps an entry, and a dangling pointer, for every element
ever created. With DevTool off, the same 2,000 mounts left the map alone and the footprint flat (88 to
89 MB; of the heap's 2.7 MB change, 2.3 MB is JavaScriptCore's own collected heap). An app without
DevTool doesn't have it. Measure memory with DevTool off.

### Native packages on Android

Lynx Explorer can't link a package's native code, so those packages run in an app of our own,
[`android-host`](../../packages/device-tests/android-host): one activity that shows the bundle a
`nglynx://open?url=<bundle>` link names, with the packages from `packages/device-tests`' own
`node_modules` linked by Autolink. To add one, list it in `packages/device-tests/package.json`. (On iOS
[`ios-host`](../../packages/device-tests/ios-host) does this, from the same list.) The host has the log service but no image or HTTP service, and no
XElement, so an `<image>`, `fetch` or an `<input>` needs its dependency added first.

```bash
pnpm --filter ng-lynx --filter ng-lynx-biometrics --filter ng-lynx-secure-storage --filter ng-lynx-canvas build
```

```bash
pnpm --filter ng-lynx-device-tests test:android-host
```

It needs Java 17, the Android SDK (platform 35, build tools 35.0.0) and a booted emulator with **no
screen lock**: `android-host.mjs` sets a PIN and enrols fingers through Settings, in English, and
removes them at the end. About six minutes; `--only biometrics`, `--only storage` or `--only canvas` runs one
package. `--lynx 4.0.3` builds the host on another engine (the
default is Explorer's 4.3.0), and `--build-only` stops after the build, which is what CI does on every
pull request. The run itself isn't on CI yet.

An emulator for it, so that yours keeps its own settings:

```bash
avdmanager create avd -n ng_lynx_host -k 'system-images;android-35;google_apis;arm64-v8a' -d pixel_6
```

- **The prompt can't be in a screenshot.** Android draws it as a secure window, so the picture is black.
  `uiautomator dump` reads it, except for the PIN page.
- **The emulator's sensor locks after two to five wrong fingers, for a few seconds.** A phone allows five
  and locks for 30 seconds.

### The canvas

`android-host.mjs --only canvas` opens the three scenes of [`examples/canvas`](../../examples/canvas) in the host app and
passes when each has its own color on screen and has moved a second later. It reads the screen's pixels, not its
text: `uiautomator` gets no dump of a page while a canvas animates. In Lynx Explorer, `flows/example-canvas.yaml`
only checks that the tabs say there is no canvas. Nothing checks the iOS code automatically.

### On a real iPhone

Maestro drives simulators only (2.11 says "Physical iOS devices are not yet supported"), and Lynx
Explorer's iOS build runs only on the simulator. So `iphone.mjs` replays the same flows with an
XCUITest, [`iphone/DeviceFlows.swift`](../../packages/device-tests/iphone/DeviceFlows.swift), in the
native host app ([`ios-host`](../../packages/device-tests/ios-host), see [Build an iOS app](../guide/ios-app.md)), which loads any bundle
URL it's launched with:

```bash
pnpm --filter ng-lynx-device-tests test:iphone
```

It builds the test app with this Mac's Wi-Fi address in place of `127.0.0.1`, into `dist-iphone/`,
serves it there, turns `flows/*.yaml` into a plan of the same steps (`node iphone.mjs --plan` prints
it), copies the test into the host's UI-test target for the run, and runs it with `xcodebuild test`.
`--flow <name>` (repeatable) runs those flows, and `--no-skips` runs everything the host is excused from
(the host flows and steps below), to see what a new engine fixed. The xcodebuild log lands in `artifacts-iphone.log`, and each
flow's screenshots in the run's `.xcresult`. `--simulator <udid>` runs the same host app and test on a
simulator, to try the runner without a phone. A flow that opens a variant build gets a port of its own that
answers `/main.lynx.bundle` with that build (the host always asks for that path), and the variants are built
for the host's engine like the app. `variant-first-screen` is skipped, as its snapshot is captured for the
simulators' engine, and so are the `example-*` flows except `example-motion`: the runner builds the
examples in its `PHONE_EXAMPLES` the same way, each on a port of its own.

Once per phone and Mac:

1. `node packages/device-tests/ios-host/ios-app.mjs --device --release`: it writes your signing team to
   `Signing.local.xcconfig`.
2. On the phone: Settings → General → VPN & Device Management → your developer certificate → Trust.
3. On the Mac, the first build asks whether `codesign` may use your signing key: Always Allow.

The phone must be unlocked, and on the same Wi-Fi as the Mac. A free Apple developer account allows three
apps per phone, and the run needs two of them (the host app and the test runner): with more than one other
you'll get "This device has reached the maximum number of installed apps". Xcode 27 rejects the pods' own
deployment targets, so the run raises them to iOS 15.

Differences from the simulator run: `page-exit` and `lifecycle` are skipped, since they need
Explorer's back button and deep link and the host app has neither; the host's engine is its own
Lynx pods, not the pinned Explorer; and the engine log isn't checked, only what the phone fetched from
the server.

The host app's debug builds read three launch variables from the runner (`DebugDevURLSupport.applyDeviceTestHooks`):
`SPARKLING_TEST_INIT_DATA` becomes `mockData` in the page's init data, as Explorer passes it, and
`SPARKLING_TEST_SCREEN` becomes the `screen` global prop, as Explorer passes a deep link's `?screen=`.
Without the last one every flow opened the home screen; from 2026-12-10, when the flows started choosing
their screen that way, until 2026-12-17 only 11 of 47 flows passed on the phone. (A third,
`SPARKLING_TEST_ELEMENTS`, registered `<markdown>` while XElement 3.9 had it only as `x-markdown`; XElement
4.0 registers it itself.) The runner inlines `runFlow` of a shared flow file and converts `retry`.
The runner converts `waitForAnimationToEnd` (a pause), `hideKeyboard`, `below:` and `above:`
(`assertVisible`, `tapOn`) and a bare `tapOn: {below: <label>}` (the nearest text field under the label),
and `node iphone.mjs --plan` converts all of `flows/`. It matches text against an element's label,
identifier or value.

On a simulator the test runner's output doesn't reach `xcodebuild`, so the runner writes each step and verdict
to a file the Mac reads (`FLOW_LOG`), and each failure's screenshot to `artifacts-iphone/` (`FLOW_SHOTS`). It
doesn't call `XCTFail`: recording an issue blocks the test runner for minutes while XCTest snapshots a big
screen. A run that reports nothing for four minutes (`IPHONE_STALL_SECONDS`) is killed and its flow marked as
hung. After that, or after a killed run, the simulator can refuse the next one ("Busy"): `xcrun simctl --set
~/Library/Developer/XCTestDevices delete all` clears it.

What the host can't do is written down in `iphone.mjs`, as exclusions and not as a soft "gap" status (the runner
once reported "7 stopping at known host gaps and none failing", which hid how little of those flows ran):

As of the Lynx 4.0.3 pods (2026-12-17):

- **Left out of the phone run** (`HOST_FLOWS`, with a reason, still run on Lynx Explorer on the simulator and
  the emulator): `defer` (the page stays blank in the host, back button included; the host app logs nothing
  readable, so the cause is not found), `video` (the host draws a blank area for `<video>`, so play and pause
  raise no events) and `variant-genui-a2ui` (the agent's reply to "Add to cart" never shows; on 3.9 it hung
  the test runner there), besides the flows that need Explorer's own back button or deep link.
- **One step left out, the rest of the flow runs** (`HOST_SKIPS`, listed in the run's summary): `assets`
  (`Inlined image loaded`: the host's image loader doesn't load `data:` URLs), `drawing` (its screen opens on
  `Drawn yes, .*` instead of `Drawn yes, from a file yes`: the canvas draws, but not from a file) and `form`
  (typing into the `<textarea>`: a tap draws a caret, but XCUITest reports no keyboard focus and typing through
  it ends the test run). A skip that matches no step fails the run, so a changed flow can't leave a stale one
  behind.
- **A known failure asserted exactly:** `selfcheck` expects `Failures: 2`, the `@defer (on viewport)` placeholder
  and `WebSocket echo: no answer`, which the host's engine fails, on 3.9 and on 4.0.3. A third failure, or either
  one fixed, fails the flow.

4.0.3 fixed two of the 3.9 exclusions: `<input default-value>` (`attributes`) and the `<webview>` loading
inline HTML (`drawing`).

Any other failure fails the run.

**Real iPhone 14 Pro, 2026-12-17 (genui host, Lynx 4.0.3 pods):** with `--no-skips`, 40 of 47 flows
passed, `example-motion` among them (378 s, its AnimaX screen included). The other 7 are what the exclusions
above were written from: `assets`, `defer`, `drawing`, `form`, `selfcheck`, `variant-genui-a2ui`, `video`.
With the exclusions, the flows that have them pass.

**Real iPhone 14 Pro, 2026-12-09 (Sparkling host, engine 3.9 pods):** 38 of 45 flows passed, the other 7 stopped
partway at what the host couldn't do, and none failed otherwise. `variant-genui-a2ui` hung the test runner. The simulator gave the same results, so a simulator run is a fair check of the runner. Five runner fixes came from reading failure
screenshots: a tap `point:` is a share of the element, not of the screen (`events`); a native input's text is its
value, matched as a pattern (`form`); text matches without regard to case, as in Maestro (`variant-genui-openui`
wants "Inside the badge" for the text "inside the badge"); `scroll` starts mid-screen, so a list shorter than the
screen is hit (`waterfall`); and `pager` swipes from the pager itself, as the host has no Explorer title bar and a
fixed share of the screen hit the wrong box (it passes under Maestro on iOS and Android, and on the phone). A
typeText with nothing focused ends the whole test run, so the runner checks for focus first. A longer `scroll`
broke `virtual`, which skipped past its rows.

**Simulator host run, 2026-12-09 (iOS 26.5):** the same as the phone once the runner fixes above were in; before
them `events`, `form`, `pager`, `waterfall` and `variant-genui-openui` failed for runner reasons.

**First run, 2026-11-22, iPhone 14 Pro:** 12 of 15 flows passed (counter, gesture, gesture-lab,
input, lazy-route, list, main-thread, memory, network, platform, route-param, timing), and the three
above stopped at their host gaps.

**2026-12-08, same phone, engine 3.9:** 18 of 22 flows passed, the same three stopped at their host
gaps, and `bundle` failed: the card loaded with `fetch-bundle` came without its stylesheet, with
`main`'s code too. On 3.9 the app and its bundles have to declare the same engine version
([Dynamic components](../advanced/dynamic-components.md#the-bundles-own-css)), and `iphone.mjs` now builds all of them for
3.9; with that, both bundle flows pass in the same host on the iOS simulator.

**Opening a bundle by hand on the iOS simulator:** leave `&fullscreen=true` off the deep link. Explorer
4.2 on iOS takes it as part of the bundle's URL and fails with error 102, "the template file size is 0".
Android takes it as a flag.

**To try the screens by hand**, on a phone or a simulator: `npm run dev` in `packages/device-tests`,
then scan the printed code with Lynx Explorer. The dev server also serves the `/sse` stream the
platform screen connects to.

**Leave the emulator alone during a run.** A click in its window lands in the app and can fail a flow
with a confusing screenshot. In the engine log, Maestro's touches are on whole numbers, and a person's
are fractional.

**Keep swipes away from the bottom of the screen on Android.** With gesture navigation, the system
takes a horizontal swipe that starts near the navigation handle ("Gesture Monitor swipe-up is
stealing input gesture" in logcat), and the element gets `touchcancel` a few pixels in. On the
320x640 CI screen, swipes starting 56 and 70 pixels above the bottom edge were both taken. Let the page scroll, and scroll the
element up first (`scrollUntilVisible` with `centerElement: true`, and room under the last line so
it can reach the middle).

**Maestro only sees unflattened elements on Android.** Lynx draws a flattened element into its parent
with no View of its own, so every element a flow taps or reads sets `[flatten]="false"`. iOS doesn't need
it. A new screen that a flow can't find on Android is usually missing this.

**Give every wait at least 60 seconds** (`scrollUntilVisible` and `extendedWaitUntil`, unless
`optional`). `check:coverage` fails on a shorter one. The timeout counts the time Maestro takes to read
the screen, and on a CI macOS runner one read once took over 10 seconds: `lifecycle` failed with "No
visible element found" while the button was on screen. A longer timeout costs nothing on a run that
passes.

**Put a swipe and the wait for its effect in one `retry`.** On a stalled device a swipe's moves are lost and
only the finger going down and up arrives, which Lynx reads as a tap: `timing`'s 150 ms fling did that on an
overloaded Android emulator (2026-12-24). Swiping again is safe where the first one did nothing, a broken gesture
still fails all three tries, and the run lists each retry it needed.

**Give a tap on a moving screen `waitToSettleTimeoutMs: 500`.** Maestro waits for a still screen before it
taps, which a playing video never is: one tap on "Pause video" took 25 seconds on CI and landed as the clip
wrapped, where iOS loses the pause.

**Don't check a moment that passes quickly.** A check of a state that lasts a few seconds fails when one
read of the screen is slower than that. `transition`'s panel stays still for 20 of its 25 second leave
animation. `variant-genui-openui` reads how many partial trees were drawn once the stream is over, not the word
"streaming" while it lasts. The slow network's 3 seconds can't grow (the engine gives up on a script after 5), so the
`network` flow no longer looks for "loading": the screen keeps how long the load took, and the flow reads
it on coming back. An `assertVisible`
right after a tap is a wait (`extendedWaitUntil`, 60 seconds) instead, and each tap whose effect a later
step depends on is confirmed before the next.

**What this doesn't cover:** live editing, which needs a dev server; anything visual beyond the compared
screenshots, such as the invisible slider thumb; touch feel, screen readers and performance; the examples'
features, as their flows only open each one and tap once. `<list-row>`, `<frame>`, `<title-bar-view>` and a
low-memory warning have no device coverage.

> **"Engine 3.7" below.** Early passes were recorded as "Explorer 4.0.0", but that
> Explorer logged `lynx sdk version: 3.7`: it was installed before 4.0.0's release.

## Engines the flows cover

The automated flows run on one engine, the Explorer pinned in `packages/device-tests/tools.json`.
A phone's app can be newer, and has differed:

| Engine | Where | Automated flows |
|---|---|---|
| 3.7, 4.1 | iOS simulator and Android emulator | checked by hand, in the table below |
| 4.0.3 | the `genui` example's own iOS app (CocoaPods; 3.9 until 2026-12-17) | by hand, through [`test:iphone`](#on-a-real-iphone) |
| 4.2 | Lynx Explorer, iOS simulator and Android emulator | yes, until 2026-12-24 |
| **4.3** | Lynx Explorer, iOS simulator and Android emulator, pinned since 2026-12-24 | **yes**: all 77 on both ([The Lynx 4.3 upgrade](upgrades/lynx-4.3.md)) |
| 4.4 | Lynx Go on a real iPhone | no: no 4.4 Explorer has been released (checked 2026-12-24) |

The table of examples below was filled in by hand up to 4.2; on 4.3 each example ran in its own flow.

So a pass here says nothing about 4.4. One case: a drag-to-reorder row that behaved on 4.2
jumped to the top of the screen on 4.4 when a worklet set its `z-index`.

## What has been run

✅ passed, ◐ partly, blank not run. Bundles declare engine 3.2, so one build loads on
every engine here.

On 2026-12-25 the 29 examples became 17, with related ones as tabs of one app and a shared look. The
runs below are of the apps as they were before that. That day all 17 passed their `example-*` flows on the
iOS simulator and the Android emulator, both on Explorer 4.3, and `device-security` passed `android-host.mjs`.
None of the 17 has run on a real phone in its new form.

| Example | iOS sim 3.7 | iOS sim 4.1 | iOS sim 4.2 | Android emu 4.1 | Android emu 4.2 | Real iPhone | Real Android |
|---|---|---|---|---|---|---|---|
| `hello-world` | ✅ | | ✅ | ✅ | ✅ | ✅ | |
| `shop`, the product page (was `product-detail`) | | | ✅ | | ✅ | ✅ | |
| `shop`, the list (was `gallery`) | | | ✅ | | ✅ | | |
| `lists`, Contacts (was `list`) | ✅ |  | ✅ | ✅ | ✅ | ✅ |  |
| `lists`, Windowed (was `virtual-list`) | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | |
| `forms`, Keyboard (was `lynx-forms`) | ✅ |  | ✅ | ◐ | ✅ | ✅ |  |
| `forms`, Sign up (was `ng-forms`) | ✅ | | ◐ | | ◐ | ✅ | |
| `forms`, Themes (was `control-theme`) | ✅ |  | ✅ | ✅ | ✅ | ✅ |  |
| `router` | ✅ | ◐ | ✅ | ✅ | ✅ | ✅ | |
| `worklet` | ✅ | | ✅ | ✅ | ✅ | ✅ | |
| `components`, Slots (was `projection`) | ✅ |  | ✅ |  | ✅ | ✅ |  |
| `styling`, Sass | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | |
| `styling`, Tailwind (was `tailwind`) | ✅ |  | ✅ |  | ✅ | ✅ |  |
| `styling`, Responsive (was `responsive`) | | ✅ | ✅ | ✅ | ✅ | ✅ | |
| `elements`, all but Media (was `primitives`) | ◐ | ✅ | ◐ | ✅ | ◐ | ◐ | |
| `elements`, Media (was `media`) |  | ✅ | ✅ | ✅ | ✅ | ✅ |  |
| `ui-gallery` | ✅ |  | ✅ | ✅ | ✅ | ✅ |  |
| `accessibility` | ◐ |  | ◐ |  | ◐ | ✅ VoiceOver |  |
| `i18n` | ✅ |  | ✅ |  | ✅ | ✅ |  |
| `components`, Loaded later (was `dynamic-component`) | ✅ |  | ✅ |  | ✅ | ✅ |  |
| `components`, Hot swap (was `hot-swap`) | ◐ |  | ✅ |  | ✅ | ✅ |  |
| `compute`, Game of Life (was `wasm-life`) | ✅ |  | ✅ | ✅ | ✅ | ✅ |  |
| `compute`, Water (was `threejs-water`) | ✅ |  | ✅ |  | ✅ | ✅ |  |
| `compute`, 3D skeleton (was `threejs-rpg-skeleton`) | ✅ |  | ✅ |  | ✅ | ✅ |  |
| `genui` | ◐ | | ✅ | ✅ | ✅ | ✅ | |
| `motion` | | | ✅ | | ✅ | ✅ | |
| `performance`: on Explorer 4.3, not 4.2 ([the measurements](../guide/performance.md#two-threads-measured)) | | | ✅ | | ✅ | | |
| `device-security`, Biometrics (was `biometrics`): says "unavailable" in Explorer, which has no such module; Face ID and fingerprints run in host apps of our own ([Biometrics](../native/biometrics.md#what-has-been-run)) | | | ✅ | | | | |
| `device-security`, Secure storage (was `secure-storage`): the same, for the Keychain and the Android Keystore ([Secure storage](../native/secure-storage.md#what-has-been-run)) | | | ✅ | | | | |

`genui` also runs as a native iOS app through Sparkling (Lynx 4.0.3 pods, iOS simulator and a real iPhone): see
[its README](../../examples/genui/README.md).

**Every example has run on Angular 22** on Explorer 4.2, on both the iOS simulator
(JavaScriptCore) and the Android emulator (PrimJS), as a production build with `output.assetPrefix`.
Each one was driven, not just opened. What each row left out:

- `accessibility` is ◐ on simulators and emulators because no screen reader ran there, only the visuals
  and controls. VoiceOver has run it on a real iPhone. TalkBack hasn't run at all.
- `elements` is ◐ because `<frame>` needs a host app. On a real iPhone, `<video>`, `<refresh>` and
  `<viewpager>` work, including pull-to-refresh and a `<viewpager>` swipe by finger (2026-11-10).
  `autoStartRefresh()` and every other element ran.
- `forms`, Sign up, is ◐ because only typing and a dialog were tried. Since then, on the iOS simulator:
  "Fill example", "Reset", and typing with the cursor moved mid-field, in a `[formControl]` and an
  `[(ngModel)]` field. The cursor stays where it was put (2026-11-10).
- `genui` ran the offline planner and both protocol tabs, not a real LLM.
- `components`, Loaded later, on a bad network, both platforms (2026-11-19): with the remote bundle's
  connection cut, loading fails at once with code 160101 and the engine's reason (iOS "The network
  connection was lost", Android "unexpected end of stream"). Retried on a slow network (4 s), it loads
  and the card works. The engine doesn't keep the failure, unlike the lazy-chunk runtime's (see
  `network` above). iOS tried the cut request three times before failing; Android once.
- `bundle` and `bundle-query` (2026-11-25, Explorer 4.2): the iOS simulator and the Android emulator loaded a
  card through `fetchBundle` and through `QueryComponent` (`bundle-query`), kept it live, and applied the
  stylesheet inside its bundle. `bundle` also read a section synchronously and failed a missing bundle:
  iOS reports it at once, with the engine's message; Android never calls back, which `fetchBundle`'s
  `timeout` turns into an error ([Dynamic components](../advanced/dynamic-components.md#loading-with-lynxfetchbundle)). Without
  the Main-Thread adopt step the stylesheet wasn't applied by either engine
  ([Dynamic components](../advanced/dynamic-components.md#the-bundles-own-css)).
- `transition` (2026-11-26, Explorer 4.2): on the iOS simulator and the Android emulator, `lynxEnter`'s
  keyframe animation ran and the engine sent the element its `animationend`, which took the classes off.
  A panel removed with `lynxLeave` stayed on screen through its 3 s leave animation and was gone about 3 s
  later, against a 20 s timeout, so its `animationend` removed it. A class change with a CSS `transition`
  sent `transitionend`. The web preview sends both events too
  ([Animations](../main-thread/animations.md#enter-and-leave-lynxenter--lynxleave)).
- `compute`'s two three.js screens ran, but only a phone's frame rate means anything.

### Before 1.0.0

On 2026-11-22, the tree tagged for `1.0.0`: the package build and typecheck, all 71 harnesses, the
packed tarball scaffolded into all three templates and built, with the Vitest and Jest quick starts,
on Angular 22 and 21 (`scripts/verify-consumer.mjs`), every example's production build (25 examples,
27 configs), and the 16 device flows on the iOS simulator and the Android emulator, engine 4.2. On a
real iPhone 14 Pro, through `test:iphone`: 12 of 15 flows passed, and three stopped at host gaps
(above).

### Installing from npm

On 2026-11-19, the published `0.1.0-rc.0`, as a user gets it, outside the repository:

- `npm create ng-lynx@rc` with each template (`minimal`, `router`, `forms`): install, build, and
  run on the iOS simulator and the Android emulator. **Found and fixed:** the page background
  stopped below the content in all three; the `router` nav stacked vertically, since
  `flex-direction` does nothing without `display: flex`; the `forms` select, checkbox and toggle
  were invisible, since the template didn't import the theme, and the theme itself left the
  select's options unstyled and opened its sheet inside the form.
- `ng add ng-lynx@rc` in `ng new` workspaces on Angular 21.2 and 22.3: the Lynx build, the
  workspace's own `ng build`, and the app on both platforms. **Found and fixed:** Node warned on
  every run that `lynx.config.ts` "doesn't parse as CommonJS"; `ng add` now writes
  `lynx.config.mts`.

Not run: `npm run dev` with an edit swapped in, in a created app.

## What to check, per example

Each example lists what only a real engine can show.

**`hello-world`.** The first frame appears at once, with no flash when the live app takes
over (first-screen snapshot). The dev log says the snapshot matched. Counter taps never
miss or double-count. "Add item" appends one row.

**`lists`.**

- **Live prices.** The rows keep changing while you scroll, and the scroll never stutters. Fling hard and
  repeatedly: there may be a blank for a moment, but the rows fill in. The status line counts the rows that
  exist, a few dozen of 10,000. Search and sort while it scrolls.
- **Contacts.** Flings feel native. `scrolltolower`/`scrolltoupper` fire at the ends.
  "Scroll to top" animates. Rubber-banding at the edges.
- **Windowed.** Fling hard and repeatedly: the reachable row keeps advancing, with no
  blank gaps. The materialized numbers move steadily and don't flip between two values, even on a
  slow scroll. A very fast fling can stop at the window's edge, but the next one must carry on
  without scrolling back. Reach row 4999 and back. See the [wall described in Virtual lists](../guide/virtual-lists.md).

**`forms`.**

- **Sign up.** Slider: first tap lands, a drag tracks the finger and clamps at both ends,
  and a drag mid-scroll claims the gesture. Every dialog opens, picks, and scrolls to the
  selected row on reopen. `initial-scroll-to-index` lands the same way in both time columns.
  A pre-filled or reset field shows its value.
- **Keyboard.** The form sits at the bottom of the screen, where the keyboard opens over it. The keyboard
  opens and text appears with no lag. The form moves up with the keyboard, so it doesn't cover the
  focused field, and moves back when it closes. Return on the soft keyboard fires `(confirm)` and submits.
- **Themes.** Pick each theme: all six controls take its accent colour, stay themed after a tap, and
  the slider fill follows it during a drag.

**`shop`.** The catalogue is a waterfall list in two columns, with pictures of different heights. Drag it
fast: the scrollbar, a worklet on the Main Thread, keeps up. Tap a heart: it turns red with two ripples.
Open a product and swipe its pictures: the page follows the finger and snaps, a tap on a dot jumps there,
and a short or slow swipe snaps back. "Add to bag" changes the line above the list.

**`router`.** `uiappear` fires, `@defer (on interaction)` and `(on viewport)` load, route
params resolve, `Location.back()` returns. The lazy route loads from the dev server. For a
production build, set `output.assetPrefix` and serve `static/js/async/`.

**`worklet`.** Tap "Keep Angular busy", then drag the box at the top: it follows the finger the whole 3
seconds and stops at 200 px. "Released at" catches up when Angular is free. "Fade it" dims the box, and
"3 × 14" shows 42. Below: tap to dim, the count of taps, "Fade out" and "Bring back". Drag the chip: it follows
the finger, and the last phase reads `onEnd`, on every drag. Tap "Inspect the box": the line below it should
read `attribute worklet, names true, items 4, scrollTo ok, text width true, border 2px` (a fraction on
Android), the box fades in with a border, and its list scrolls. Run a production build too: worklet ids come
from function names.

**`ui-gallery`.** Drag, Swiper, Sheet, Swipe to delete and Reorder with a finger: the page
doesn't scroll underneath. Feed's pull and load-more. Since 2026-11-20 the five drags run on
the Main Thread ([UI gallery](../advanced/ui-gallery.md)): each was dragged on the iOS simulator, the
Android emulator and, on 2026-12-08, a real iPhone (engine 3.9, driven by XCUITest).

**`elements`.**

- **Graphics.** The ring follows its number, the mountains load from a file, `<blur-view>` blurs in each of
  its effects.
- **Containers.** `<overlay>` closes by its button, its backdrop and Android's back key, with no error 2298.
  `<refresh>` with a finger. `<viewpager>` by swipe and by button. `<scroll-coordinator>` collapses and expands inside
  the page's scroller.
- **Media.** The video shows its first frame and plays on `play()`. `playing`, `paused`,
  `ended`, `timeupdate` fire and drive the progress bar. The mp3 plays through the hidden
  `<video>`. Reload with Autoplay on starts the new source; with it off, the video waits on its
  first frame. On a real iPhone, Autoplay had done nothing at first: Reload didn't change the
  source, and the toggle only set an attribute Lynx doesn't have. Fixed and confirmed there.
- **Web page.** `<webview>` loads both pages and reports them.

**`components`.**

- **Slots.** Both slots project, and a `(tap)` from the consumer's template works
  inside the card.
- **Loaded later.** `npm run dev`, which builds the remote bundle first. Load the remote card,
  tap its button, load it again. On a phone, a slow connection and a dropped one (Network Link
  Conditioner): it should fail with the engine's reason, not hang, and load on the retry.
- **Hot swap.** On the dev server, with the app open and visible, edit `CounterCard`'s template and
  save: the text changes in place and the counter survives. Save again: it chains. A logic edit isn't
  applied. With Explorer's Lynx DevTool switch on, the page reloads by itself, with or without the
  desktop app (Explorer shows "Start to download & reload…"; iOS simulator, 2026-11-09 and 2026-11-10).
  With the switch off, the console says to reopen the page.

**`styling`.**

- **Sass.** The parent-state switch restyles its children at first render and on every
  tap. Sass output renders.
- **Tailwind.** One card per family of utilities: colours, typography, shape (rounding, borders,
  opacity, shadows), flex layout and transforms. Then classes that change at runtime: the counter, the
  On/Off row, and the progress bar's width steps.
- **Responsive.** Portrait and landscape re-evaluate in place. Width and resolution chips.
  Dark mode follows the host's `theme` global prop. Open question: what a 3.9 engine does
  with the stylesheet.

**`compute`.**

- **Water and 3D skeleton.** Only a phone's frame rate means anything: sustained
  frame rate, no thermal stall after a minute, rain toggled repeatedly with no leak. The glTF model
  loads over the network.
- **Game of Life.** The grid animates and the generation climbs. The subtitle says which kernel ran: the
  WASM module, or on a real iPhone the same rules in JavaScript.

**`device-security`.** In a host app that links the packages: [Biometrics](../native/biometrics.md#what-has-been-run)
and [Secure storage](../native/secure-storage.md#what-has-been-run) say what to try. In Lynx Explorer both tabs
say `unavailable`.

**`accessibility`.** VoiceOver and TalkBack: heading, avatar label, divider skipped, progress
bar and value, Follow button and changing label, message row's custom actions, stepper
buttons. `accessibilityAnnounce()` is audible. Focus order follows the screen. The slider's
swipe-to-adjust is a known engine gap: see [Accessibility](../guide/accessibility.md).

**`i18n`.** `npm run dev` is English, and `npm run dev:ua` (`lynx.config.uk.ts`) is Ukrainian: each
shows its own strings, the interpolated greeting keeps the name, and the button's reply is
translated too. The locale is fixed when the bundle is built, so the phone's language changes
nothing.

**`genui`.** The offline planner end to end, with a slider, number fields and the results chart.
With a key: streaming builds the screen progressively. Typing on the native keyboard. The A2UI
and OpenUI tabs.

## Known engine limits

- **`prefers-color-scheme`** stays `light` on Explorer 4.1 to 4.3: the host has to report it. Use
  the host's `theme` global prop meanwhile.
- **`display: none` on text still paints it** on engines 4.1 to 4.3. Remove it with `@if`, or collapse a
  wrapping `<view>`.
- **SVG fills from a `<style>` class render black**, on iOS and Android. Use `fill="…"` attributes.
- **`<frame>` never fetches its own `src`** on a native engine: the host hands it a `TemplateBundle`.
- **iOS fires `dismissoverlay`** when an `<overlay>` is created hidden, before it was ever shown.
- **`accessibility-traits="adjustable"`** announces, but swiping up/down doesn't adjust: no hook
  reaches `accessibilityIncrement`.
- **A production build's lazy routes and assets need `output.assetPrefix`**: the device has no base
  URL to resolve them against.
- **`Number.toLocaleString('en-US')` doesn't group digits on Android**, on Explorer 4.3: 10,000 came out as `10000`.
  iOS groups them. Group them yourself, or use Angular's `DecimalPipe`, which brings its own locale data.
- **Lynx's Background-Thread `URL` is partial** on Explorer 4.2, on both platforms' builds tested:
  `origin` and `pathname` are `undefined`. `es-polyfills.ts` replaces it, because Angular 22's router
  depends on them ([Routing](../guide/routing.md)).
- **Writing a style to a flattened view stops its native gesture** on Android, on Explorer 4.2.
  `[lynxGesture]` turns `flatten` off for this ([Gestures](../main-thread/gestures.md)).
- **A real iPhone has no `WebAssembly`.** Explorer runs JavaScriptCore there, and iOS lets it compile
  code only in Apple's browser, so the global is missing: the Game of Life example threw `ReferenceError` on open.
  The iOS simulator runs on the Mac, which has it, and Android's PrimJS has it. Ship a JavaScript
  fallback, as `examples/compute` now does.
- **`@media` isn't reliably re-evaluated when an iOS device rotates**, on Explorer 4.2: the page resizes,
  and the queries kept their old result on a real iPhone and in one simulator run, and updated in a
  later one. To follow rotation, measure: the Responsive tab of `examples/styling` sets its columns from the page's
  `(layoutchange)`, which follows it on both runs. On Android, Explorer recreates the page on
  rotation, so the queries are right and the app's state resets ([Styling](../guide/styling.md)).
- **`blur-radius` does nothing with `blur-effect="glass"`** on iOS 26: the engine makes a `UIGlassEffect`,
  which has a style (`glass-style`, regular or clear) but no radius. The radius applies to `light`,
  `dark` and `extra-light`. Android has no glass and ignores `blur-effect`.
- **`<video>` on iOS needs a server with HTTP range requests.** Without them it fires `error` and never
  plays. The dev server has them; a minimal static server may not.
- **iOS fails a `selectTab` that's still animating** when a newer one or a touch interrupts it, with
  `break by next selectTab` or `selectTab break by touch`. Without a `fail` callback on the `invoke`, a
  dev build reports that as LynxError 20100. Production builds stay silent.
- **`<input>` doesn't avoid the keyboard on its own,** as Lynx's docs say. Move the content yourself by
  the height in `keyboardstatuschanged`, through `LynxGlobalEvents`: see the Keyboard tab of `examples/forms`. Explorer 4.2,
  iOS simulator and Android emulator, and a real iPhone.
- **`(confirm)` needs `confirm-type` on Android.** Without it, Return does nothing
  ([Events](../guide/events.md)).
- **`<video>` has no `autoplay`, and iOS ignores a `src` equal to the current one.** Call `play` from
  `(firstframe)`, and change the URL to load the same file again ([Typed templates](../guide/typed-templates.md#video)).
- **A `pause` sent as a looping `<video>` wraps is lost on iOS**, on Explorer 4.2. At the end of the clip
  the player has already stopped, so the pause raises no `paused`, and about 170 ms later Explorer's loop
  starts it playing again. A pause sent from `(looped)` loses every time. Not yet tried on Android.
- **`<video>` fires both `pause` and `paused` on iOS**, and only one on Android, so binding both, as
  `examples/elements` does, counts a pause twice on iOS.
- **Explorer keeps images on disk between launches,** on both platforms, so a repeated URL loads without
  a request. Change the URL to prove a fresh load.
- **Log lines that don't mean a failure:** `[List] Fail to erase item holder` when `LynxVirtualFor`
  moves its window while scrolling back, and `DestroyLayoutNodeBeforeRemoveFromParent` when a view is
  destroyed. Both engines log them, and nothing on screen changes.

### Example smoke run

Every app in `examples/` has a flow, `example-<name>`: open its bundle, wait for its first screen, do one thing
on each of its tabs and see the result. `examples.mjs` builds each one into `<dist>/examples/<name>/` through
`lynx.config.example.ts`, which loads the example's own config and changes only where it writes: never the
example's `dist/`, which a dev server may be running from. `components` also builds its two producer
bundles there. The flows are generated by `node examples-flow.mjs` from a table of first-screen text and
interactions per example; the script stops if an
example has no row. Nothing here tests an example's features: that is what the screens above are for. It
catches an example that stopped building, opening or answering a tap.

### Variant builds

`variant-*` flows open a small app of its own (`src/variants/<name>/`), built by `lynx.config.variants.ts`
with a plugin option or tool the main app leaves out: `run.mjs` builds only the ones a run asks for, into
`<dist>/variants/<name>/` (`variants.mjs` lists them). The first-screen one is captured first with
`ng-lynx-capture`. `iphone.mjs` runs them too, except `variant-first-screen` and `variant-genui-a2ui`.

The `genui` variant is one app with a tab per flow and no LLM: agents are scripts (messages pushed into a store,
a response sliced into chunks, a tool provider that answers after a delay). It is built without flattening on
Android, like the `readable` bundle (`plugin-no-flatten.ts`), because its text is plain `<text>` the driver
reads only as a view. Two things about the basic catalog to know before writing a flow: `List` is a scroll
view with `flex: 1`, so it gets a surface of its own in a box of fixed height (in an unbounded parent it takes
the screen and swallows vertical swipes), and the native `<input>` of `TextField` has no text of its own, so a
flow taps `below:` its label.

Two findings from building them: `customCSSInheritanceList: ['color']` still let a parent's `font-size`
through on Explorer 4.2 for iOS, while `['direction']` stopped it; and the options variant has a control,
`DEVICE_TESTS_OPTIONS_CONTROL=true`, that builds the defaults and must fail its flow.
