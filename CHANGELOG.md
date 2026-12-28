# Changelog

The packages, `ng-lynx`, `create-ng-lynx`, `ng-lynx-biometrics`, `ng-lynx-secure-storage` and `ng-lynx-canvas`, share
one version and one changelog.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and
versions follow [Semantic Versioning](https://semver.org/). What a release promises, and
which parts are experimental and may change in a minor release, is in
[docs/start/stability.md](docs/start/stability.md).

## [Unreleased]

### Fixed

- `templateSourceMap` works with Angular 22: a development build maps elements to their templates again,
  and no longer warns that `@angular/compiler` has no template source locations.

## [1.5.1] - 2026-12-27

Package descriptions on npm only: no code changes.

### Changed

- New READMEs for `create-ng-lynx`, `ng-lynx-biometrics`, `ng-lynx-secure-storage` and `ng-lynx-canvas`: what
  each is for, a quick start, and where it has been run. The biometrics and secure storage READMEs now say they
  were run on a real iPhone.

## [1.5.0] - 2026-12-27

A WebGL2 canvas for three.js in a new package, `ng-lynx-canvas` (experimental), cheaper updates in
`*lynxLazyFor`, and fewer, clearer examples.

### Added

- `ng-lynx-canvas`, a new package: `<lynx-canvas>`, a WebGL2 canvas for iOS and Android that three.js draws into
  from the Background Thread, linked into a host app by Lynx Autolink. Lynx Explorer has no canvas. 3D only: there is
  no 2D context yet. `examples/canvas` shows an animated glTF model, a picture as a texture, instancing, and an endless runner on a
  generated road with its frame rate on screen: 60 frames a second on an iPhone 14 Pro and the Android emulator.
  `pnpm --filter ng-lynx-device-tests serve:canvas-phone` serves it to an iPhone.
- `examples/performance`, the performance lab: the same work on the Background Thread, on the UI thread
  and in an Angular web page, with every frame counted. `node bench.mjs` runs all three on a simulator or
  an emulator and prints the medians.
- `examples/README.md` shows every example with a picture, grouped by what you want to build, and each
  example has a README: what to use it for, what each tab shows, and which file to read.

### Changed

- The 29 examples are now 17, with one look. Those about the same thing became tabs of one app: `lists`,
  `forms`, `shop`, `elements`, `components`, `styling`, `compute` and `device-security`. `examples/README.md`
  says where each one went. New in `lists` is a market screen: 10,000 rows, about 1,500 new prices four times a
  second, a search and a sort.
- The npm page: what people can build, each use case with a picture and a runnable example, what two threads
  change, with measured numbers, what moves over from an existing Angular app and what doesn't, and what to
  know before choosing ng-lynx.
- docs/guide/performance.md starts with those measurements and what to do with them, and says what an
  update costs on iOS and why. The performance API is in its second half.
- `*lynxLazyFor` tells the native list about its rows again only when a key, an estimated size or the order
  changes. Before, new values in any row sent every row's key to the UI thread: in a list of 10,000 rows, a
  batch of 70 kB for 20 changed rows. It is now 0.6 kB, and holds the UI thread for 4.5 ms instead of 8.2 on
  an Android emulator, and 11.4 instead of 13.3 on an iOS simulator.

## [1.4.0] - 2026-12-24

Support for Lynx 4.3, and two new packages for the phone's hardware: `ng-lynx-biometrics` and
`ng-lynx-secure-storage`, both experimental. The device flows pass on Lynx Explorer 4.3.0, on the iOS
simulator and the Android emulator; 4.3 hasn't run on a real phone yet.

### Added

- `ng-lynx-biometrics` (experimental), a new package: `LynxBiometrics` confirms the person with
  Face ID, Touch ID or a fingerprint, or the phone's passcode. `availability()` says what the phone
  can do, `authenticate()` shows the prompt and rejects with a `BiometricsError` whose `code` says
  why. Its native code is linked into the host app by Lynx Autolink (Lynx 4.0 or later); in Lynx
  Explorer and on the web it answers `unavailable`. `ng-lynx-biometrics/testing` has a fake phone.
  Run on the iOS simulator, a real iPhone and the Android emulator, not on a real Android phone.
  docs/native/biometrics.md.
- `ng-lynx-secure-storage` (experimental), a new package: `LynxSecureStorage` keeps tokens and other
  secrets encrypted on the phone, in the iOS Keychain or under an Android Keystore key. With
  `requireBiometrics` the system hands a value over only after Face ID, Touch ID or a fingerprint, and
  a newly enrolled one ends it. Without the native module every method rejects with `unavailable`,
  rather than storing a secret unencrypted. `ng-lynx-secure-storage/testing` has a fake phone. Run on
  the iOS simulator, a real iPhone and the Android emulator, not on a real Android phone.
  docs/native/secure-storage.md.
- `examples/biometrics` and `examples/secure-storage`, and the genui example's iOS host links both
  packages.
- `packages/device-tests/android-host`: a small Android app with Lynx Autolink, which runs the native
  packages on an emulator (`test:android-host`). CI builds it on Lynx 4.0.3 and 4.3.0.
- Lynx 4.3: `<transfer-view>` is typed (`LynxTransferView`, in `LYNX_ELEMENTS`), for content the host
  app shows in a native view of its own, and `(input)`'s `detail.inputType` says whether the text was
  pasted. docs/contributing/upgrades/lynx-4.3.md.

### Changed

- The docs are in folders by reader (`start`, `guide`, `main-thread`, `native`, `advanced`,
  `contributing`) instead of numbered pages, with an index in docs/README.md that also says where
  each old number went. Error messages and type comments name the new paths.
- The Lynx toolchain is rspeedy 0.19.5, `@lynx-js/template-webpack-plugin` 0.17 and `@lynx-js/types`
  4.5. Its encoder takes an `engineVersion` up to `'4.5'`, where it used to stop at `'3.9'`. So an app
  with `@media` can declare `'4.0'`, the engine it needs, and the build now warns below that.

### Fixed

- A new app no longer gets a warning about two copies of `@lynx-js/template-webpack-plugin`. Two
  copies work together since 0.16.11 (builds with one and with two are byte for byte the same), so
  the warning now only comes when the other copy is too old for that.
- `ng add ng-lynx` installs the same rspeedy as `create-ng-lynx`: it was still adding 0.18.
- An app that uses any Angular library besides `@angular/*` and `ng-lynx` no longer stops at startup
  with "JIT compiler unavailable". The plugin ran the Angular linker only on those two, by path; now
  it links every file with partial declarations. docs/contributing/build-integration.md.

## [1.3.0] - 2026-12-17

Closes the gaps the motion lab (`examples/motion`, its `RESEARCH.md`) turned up: `@lynx-js/motion`
takes an ng-lynx element, animation events are typed where the engine puts their fields, dev
builds warn about a tag that falls back to a plain `<view>`, and `<animax-view>` is typed.
Nothing is removed. Two event fields are deprecated (`animation_name` and `animation_type` at
the top level of `LynxAnimationEvent` and `LynxTransitionEvent`).

### Added

- `MainThreadElement.element`: the engine's own element, as on ReactLynx's `MainThread.Element`.
  `@lynx-js/motion`'s full `animate()` now takes an ng-lynx element or a selector. A getter, so
  it stays out of `JSON.stringify`. docs/main-thread/worklets.md.
- `LynxAnimationEventDetail`, the type of `detail` on `LynxAnimationEvent` and
  `LynxTransitionEvent`: `animation_name`, `animation_type`, `new_animator`, where the engine
  puts them.
- A dev-build warning, once per tag, when an element that is neither a Lynx element, an Angular
  component nor in `nativeElements` turns into a plain `<view>`. It names `nativeElements`.
  docs/guide/typed-templates.md.
- A build warning for a file whose `'main thread'` functions Main-Thread code imports but that
  isn't in `mainThreadModules`. docs/main-thread/worklets.md.
- `LynxAnimaxView` in `ng-lynx/elements`: typed attributes and events for `<animax-view>`, Lynx's
  Lottie player, so `$event` is `LynxAnimaxReadyEvent`, `LynxAnimaxErrorEvent` and so on instead
  of a DOM `Event`. Not in `LYNX_ELEMENTS`, since the host app has to ship AnimaX; it still needs
  `nativeElements: ['animax-view']`. docs/guide/typed-templates.md.
- `asLynxElement<'animax-view'>(el).invoke(…)` types AnimaX's methods, with the results measured
  on Explorer 4.2. docs/guide/element-queries.md.
- docs/guide/typed-templates.md shows how an app types a native element of its own: a directive that extends
  `LynxStandardElement`.

### Changed

- Calling such a function on the Main Thread now throws an error that names
  `mainThreadModules`, instead of the Background-Thread one about binding it.

### Fixed

- `LynxAnimationOptions.fill` accepts `'both'`, as the engine and the Main-Thread options do.

### Tests

- `test:iphone` opens each flow's own screen: the host app passes `SPARKLING_TEST_SCREEN` on as the
  `screen` global prop, as Explorer does with `?screen=`. Since the flows started choosing their
  screen that way, every phone flow had been opening the home screen. It also runs the motion lab's
  flow (`example-motion`), inlines shared `runFlow` files, converts `retry`, and gains `--no-skips`.
  docs/contributing/device-testing.md.
- The `genui` example's iOS app, the phone tests' host, moves from Lynx 3.9 to the 4.0.3 pods, with
  AnimaX, so `<animax-view>` plays there. 40 of 47 phone flows pass with nothing excused. With the
  host's exclusions (three flows left out, steps left out of four) the rest pass; 4.0.3 fixed two
  that 3.9 needed. docs/contributing/device-testing.md, examples/genui/README.md.

### Deprecated

- The top-level `animation_name` and `animation_type` on `LynxAnimationEvent` /
  `LynxTransitionEvent`. The engine never sets them there; read `event.detail`.

## [1.2.0] - 2026-12-15

Closes gaps with Lynx's own API (thread macros, the testing queries, performance entries), makes
hot swap and `mainThreadModules` behave, and adds the device test catalog that found most of
what is fixed here. Nothing is removed. One type is wider (`LynxPipelineEntry.pipelineStart` is
optional) and one call is deprecated (`lynxSelectAll().invoke()`).

### Added

- `runOnMainThreadWithRender()` (experimental): a Main Thread function that runs in the same update as
  the next render, after its changes are applied and before they're committed. docs/main-thread/worklets.md.
- `@lynx-js/genui` 0.9 is supported, with `MessageStore.replace()`: `<a2ui-surface>` reconciles to the
  new messages. 0.8.1 still works. docs/advanced/genui.md.
- `onLynxLowMemory()` (experimental) and `fireLowMemory()` in `ng-lynx/testing`. The host app has to
  call `LynxEnv.trimMemory`; not yet seen on a device.
- **`workletRuntime` option of `pluginAngularLynx`** (default `false`). `true` puts the worklet
  runtime in an app with no Main-Thread code of its own, so `<lynx-slider>` drags on the Main
  Thread, for about 9 kB of bundle. docs/contributing/worklet-runtime.md.
- **Which thread am I on:** ReactLynx's `__MAIN_THREAD__`, `__BACKGROUND__`, `__LEPUS__` and
  `__JS__`, typed by `ng-lynx/macros`, and `isMainThread()` / `isBackgroundThread()`. docs/main-thread/worklets.md.
- `ng-lynx/testing`: `getByRole`, `getByLabelText`, `getByPlaceholderText`, `getByDisplayValue`,
  `getByTestId`, the `findBy*` forms, `waitFor`, `screen` and `renderLynxHook`. docs/guide/testing.md.
- `pluginAngularLynx` options `enableRemoveCSSScope` and `removeDescendantSelectorScope`, passed to the
  template plugin. docs/contributing/build-integration.md says why ReactLynx's other options don't apply.
- Typed performance entries (pipeline, load-bundle, lazy-bundle and the rest) with `isPipelineEntry`,
  `isLoadBundleEntry` and `isLazyBundleEntry`. Shapes Explorer 4.2 didn't send are marked untested.
  docs/guide/performance.md.

### Changed

- `LynxPipelineEntry.pipelineStart` is now optional, so TypeScript may ask you to check it: Explorer
  4.2 doesn't send it.
- `@lynx-js/template-webpack-plugin` 0.16.11 or later, the version genui 0.9 brings, so one copy is
  installed and plugins such as `pluginLynxConfig` still reach the bundle.

### Documentation

- docs/contributing/build-integration.md: which rspeedy options work with ng-lynx. docs/guide/styling.md: which CSS properties draw on iOS and
  Android. docs/native/platform-apis.md: `beforePublishEvent`, `addFont` and `requestResourcePrefetch` on a device, and why
  shared data isn't wrapped.
- docs/advanced/dynamic-components.md: on a Lynx 3.9 engine, the host and each dynamic bundle must declare the same
  `engineVersion`, or the bundle's CSS is silently ignored.
- docs/main-thread/gestures.md and docs/contributing/worklet-runtime.md: a bound `[style.x]` writes the element's whole inline style, undoing what a
  worklet set on it.
- docs/native/app-events.md: `lynxForeground()` depends on the host; Explorer 4.2 reports nothing on the home screen.
- docs/main-thread/first-screen.md: the first-screen snapshot measured on the Android emulator. docs/contributing/device-testing.md: which engines the
  automated flows cover.
- docs/guide/performance.md no longer says that no performance entry arrives on 4.2: only a flagged update is reported.
- HarmonyOS should work by design, and has never been tested.

### Deprecated

- `lynxSelectAll().invoke()`: native engines refuse it (code 5), as the web preview does. docs/guide/element-queries.md.

### Fixed

- `mainThreadLynx`'s session storage, against what engine 4.2 does: `getSessionStorageItem` reads the
  value (it threw), `setSessionStorageItem` is typed to take an object, which is all the engine
  accepts, and `subscribeSessionStorage`, which the Main Thread lacks, says so. docs/main-thread/worklets.md.
- `LynxSessionStorage`: the function `subscribe()` returns now stops the callback. The engine knows a
  listener by the number it gave it, and was handed the callback, which stopped nothing of that
  subscription and could stop another one. `ng-lynx/testing`'s mock now does as the engine does.
- `<list-item>`'s `full-span`, `sticky-top` and `sticky-bottom` had no effect on a native list: a
  full-width head took one column and scrolled away. The flags now reach the item's element too, and
  one that changes or is removed later is sent to the list. Bind them as booleans,
  `[full-span]="true"`. docs/guide/lists.md.
- `ng-lynx/testing`'s mock fails `lynxSelectAll().invoke()` with code 5, as the engine does, so a test
  that relied on it succeeding now sees the failure.
- **Hot swap rebuilt components that hadn't changed, losing their state.** A dev template records each
  element's position in its file, so an edit swapped every component below it in the same file, a parent
  among them. Positions are no longer compared.
- **Hot swap ignored an edit made only inside `@if`, `@for`, `@switch`, `@defer` or `<ng-template>`** (or
  to a literal the compiler moves into a constant): you got the reload notice, or nothing if another
  component swapped in the same save.
- Reordering an `@for` whose rows have `lynxLeave` treated the moved rows as removed: each got its leave
  classes, was inserted a second time while still attached, and was then removed and destroyed.
- **`mainThreadModules` no longer makes the whole bundle larger.** The build kept every function
  name in the app so `defineWorklet(fn)` could take its id from `fn.name` (about 100 kB on a 560 kB
  bundle). The id is now written into the call before minifying. A call whose id can't be read from
  its file (an imported function, a parameter) keeps the old behaviour, and the build says which line
  it is. docs/main-thread/worklets.md, harness `verify:worklet-ids`.

### Security

- **Workspace dependencies:** engine.io 6.6.13 and ws 8.23.2 (GHSA-v775-f652-7rv6,
  GHSA-c8pq-854x-25q2, GHSA-37g9-w4hg-h9qr, high), dompurify 3.5.1 (GHSA-hrxw-jjj6-2g2j, high) and
  terser 5.51.4 (GHSA-6jpm-p5cq-9q44, moderate). No version range in the published packages changed.
- **css-what 8 and minimatch 11.0.10 or later through overrides** (GHSA-4x64-245j-54h4,
  GHSA-2xp8-p559-r942, GHSA-9j36-46c5-8qff, moderate; GHSA-3924-r96c-gp9w, low). css-select 6 and
  svgo 4 ask for css-what ^7, which has no fix. Overrides apply to this repository only.
- **`examples/genui`'s iOS tooling:** addressable 2.10.0 (14 advisories, low and moderate).

### Tests

- CI runs the harnesses through `coverage --check`: a library function that none of them runs fails the
  build unless `verify/coverage-exempt.json` says why. 23 are listed. docs/contributing/ci.md.
- `verify:elements-surface` compares every input and output of the 30 typed elements with a saved
  snapshot. New harnesses for list item flags, public members no harness called, and using the A2UI
  basic catalog.
- The device test app is a catalog of screens with flows for form controls, elements, lists, platform
  APIs, Angular features, build options, GenUI and every example. `check:coverage` fails on a
  published export, element or plugin option with neither a screen nor a reason. The weekly Android
  run is split into three shards. docs/contributing/device-testing.md.
- `test:iphone` runs variant builds and names each step the host app can't do, instead of reporting a
  soft "gap". docs/contributing/device-testing.md.
- The device tests pass on CI. Android baselines are saved per status bar height, and the emulator
  renders in the guest; a flow stops the run at the first failure instead of being retried; 52 flows
  open their screen through `?screen=<route>`; iOS waits for the old Explorer to go before it
  launches, and gets 90 minutes a run and 220 for the job (Angular 21, then 22). docs/contributing/ci.md, docs/contributing/device-testing.md.

## [1.1.1] - 2026-11-27

Two fixes to `LynxLazyFor` (experimental), found by MyAssets, a real app built from the
published packages, the first time it put a 721-row list on the directive.

### Fixed

- **`LynxLazyFor` could crash the app** (Lynx Explorer 4.2, iOS simulator) when rows the
  native list still held a cell for left the list: a sort followed by a fling, or a filter
  that removed the rows on screen. The Main Thread took a dropped row's element off the
  `<list>` in the same batch, which freed it, while the engine's C++ list container still
  had an item holder pointing at it. When the list recycled that holder it read the freed
  element (`ListItemMediator::HasBoundEvent`, from `ListEventManager::SendExposureEvent`
  in `DefaultListAdapter::OnEnqueueElement`): EXC_BAD_ACCESS. A dropped row the list
  still holds now stays on the list until the list lets go of its cell
  (`enqueueComponent`), and leaves it a turn later, since the engine reads the element
  again after that callback returns. Found by MyAssets, a real app built from the
  published packages, on its 721-row markets list and coin search. `verify:lazy-list`'s
  native list now reads a cell's element as it lets go, as the engine does, with a sort
  and a search on screen; the `lazy-list` device flow sorts, flings and filters.
- **A sort could make `LynxLazyFor` build thousands of rows.** After a change that moved
  every row, the C++ list container asked for every cell from the top down to its old
  scroll position in one layout pass, then kept a screen of them; on the iOS simulator
  the window grew to 4,956 of 10,000 rows, and stayed that big. A range report now spans
  at most 200 rows, from the first cell the list asked for; a window far bigger than the
  rows the list holds shrinks at the next report; and a held row the change moved is no
  longer wanted back where it went, which pulled the window away from the screen.

## [1.1.0] - 2026-11-27

Everything since 1.0.1, including the HttpClient fix prepared as 1.0.2, which was never
published on its own. That fix was found by MyAssets, a real app built from the published
packages, querying HM Land Registry's SPARQL endpoint from Lynx Explorer 4.2.

### Added

- **A2UI v1.0 in `ng-lynx/genui` (experimental).** `[messageHandler]` on `<a2ui-surface>` is the
  transport for everything the renderer sends the agent (upstream's `onMessage`): actions, protocol
  errors, `callAgentFunction` for functions a catalog declares without an implementation, and
  `rendererFunctionResponse`, with the data model of `sendDataModel` surfaces. `@checks` with
  ValidationResult messages (`ctx.checks()`, and TextField shows the first failure);
  `@accessibility` as Lynx accessibility attributes through the `a2uiA11y` directive;
  catalog-schema coercion of resolved props; `serializeA2uiCatalog` for the agent handshake;
  `[messageStore]="null"`, and swapping stores for a fresh session. Checked on Lynx Explorer 4.2
  on the iOS simulator (the `genui` example's A2UI tab). docs/advanced/genui.md, harness `verify:genui-a2ui`.
- **`lynxEnter` / `lynxLeave` (experimental).** Enter and leave animations from CSS classes, what
  Angular's `animate.enter` / `animate.leave` do on the web (they compile, but do nothing on Lynx:
  Angular turns them on only with a DOM). `lynxEnter` puts classes on a new element and takes them
  off at its own `animationend` or `transitionend`; `lynxLeave` puts classes on a removed element
  and keeps it on screen until its animation ends, then removes and destroys it. Each has a timeout,
  2 s by default. `examples/hello-world`'s list animates its items in and out. docs/main-thread/animations.md, harness
  `verify:transition`, and the `transition` device flow.
- **Element-to-template source mapping.** In a development build (`templateSourceMap`, on by
  default outside production, AOT only), each element carries the place in its template that
  created it. Angular's compiler records it (the flag the Angular CLI's dev server sets), the
  element gets it as `data-ng-source-location`, which Lynx DevTool's Elements panel and the web
  preview's browser DevTools show, and it is created with a `nodeIndex` the engine keeps for
  DevTool. Each index's file, line and column go into the `uiSourceMap` of `debug-metadata.json`,
  the format ReactLynx's `enableUiSourceMap` produces. Checked on Explorer 4.2 on the iOS
  simulator: a tap's `event.target.nodeIndex` came back as the index `debug-metadata.json` maps to
  the tapped element's line. docs/guide/debugging.md, harnesses `verify:template-source-map` and
  `verify:template-source-map-off`.
- **`lynx.fetchBundle` (experimental).** `fetchBundle(url, { sync?, timeout? })` is the Promise
  form of the engine's loader (engine 3.9, the one ReactLynx's own lazy bundles use): it resolves
  once the bundle is in the engine's cache, caches a success and not a failure, and rejects with a
  `LynxBundleError` carrying the engine's `code` and message. `loadBundleScript` and
  `hasFetchBundle` go with it. `loadDynamicComponent(source, { fetcher: 'fetch-bundle' })` loads a
  component packaged with the new plugin option `dynamicComponentFetcher: 'fetch-bundle'`, which
  encodes the bundle as named sections. The default, `'query-component'`, is unchanged. Neither engine applies a
  dynamic bundle's own CSS to the host's page (measured on Explorer 4.2, both packagings), so
  `loadDynamicComponent` adopts the bundle's `CSS` section from the Main Thread before the component is
  created, as ReactLynx's loader does (`bundle.adoptStyleSheet()`); the `query-component` packaging now carries
  that section too, next to its style info. The async
  form has a `timeout` (30 s by default): Explorer 4.2 on Android never calls back for a 404.
  docs/advanced/dynamic-components.md, a "Load it with fetchBundle" button in `examples/dynamic-component`, harness
  `verify:fetch-bundle`, the packaging checks in `verify:dynamic-component-build`, and the `bundle` and
  `bundle-query` device flows on the iOS simulator and the Android emulator.
- **Inline `'main thread'` functions (experimental).** Write a worklet or a main-thread
  function in the component, with `'main thread'` as the first statement of its body,
  and `pluginAngularLynx` moves the body to the Main-Thread bundle: no Main-Thread
  module, `defineWorklet` or `bindWorklet`. Bind it with `[lynxMainThread]` or
  `[lynxGesture]`, call it with `runOnMainThread`, or pass it to another one. Imports
  it uses are imported again on the Main Thread; other names from the file, and
  `this.name`, are captured when it's bound or called, and cross like `bindWorklet`
  params. The build rejects what can't work (assigning to `this.x`, a plain helper
  function, an import from `ng-lynx` or `@angular/*`), pointing at the line. Under AOT
  the plugin wraps the input file system ngtsc reads through, which docs/contributing/build-integration.md used to
  say made this impossible. On by default; `inlineMainThread: false` turns it off.
  docs/main-thread/worklets.md, a demo in `examples/worklet`, harnesses `verify:inline-main-thread`,
  `-transform` and `-build`, and the `main-thread` device flow.
- **`LynxLazyFor` (experimental): a `<list>` that builds only the rows it asks for.** Put
  `*lynxLazyFor="let row of rows(); trackBy: trackById; estimatedSize: 48"` on the
  `<list-item>`. The list is told every row's `item-key` and estimated size, so it scrolls
  its whole length, and the Main Thread tells the Background Thread which rows the list
  holds, so only those and a buffer are built. Unlike `LynxVirtualFor` there's no
  `(scroll)` wiring and no edge for a fling to stop at. A row the list asks for before it's
  built shows as an empty cell until it arrives; an `updateAction` then makes the list ask
  for it again. The web preview's list isn't virtualized, so there every row is built.
  docs/guide/virtual-lists.md, harness `verify:lazy-list`, device flow `lazy-list`.

### Changed

- **GenUI speaks A2UI v1.0 (breaking for A2UI streams; GenUI is experimental).** `ng-lynx/genui`
  needs `@lynx-js/genui` 0.8.1 or later, below 0.9 (was 0.7), whose store accepts only A2UI v1.0,
  the version the spec marks current. Agents must send `version: '1.0'` on every message,
  `{ '@path' }` bindings, `{ '@call' }` function calls, `@checks` / `@catalogId` / `@metadata` /
  `@accessibility`, and a `catalogId` in `createSurface`; older messages are rejected with
  `UNSUPPORTED_VERSION`. The renderer sends `{ version: '1.0', action }` instead of `userAction`;
  `(action)` emits the same `UserActionPayload` as before. `<a2ui-surface>` registers its catalog
  under `[catalogId]` (default `A2UI_DEFAULT_CATALOG_ID`), and a surface renders only from the
  catalog it names. Custom components read `ctx.checks()` for `@checks`, and `ctx.sendAction()`
  returns a promise. `ResolvedProps.touchedPaths` is gone. Migration table in docs/advanced/genui.md.
- **GenUI props re-resolve on every signal they read.** Props and `@checks` resolve inside a
  signals effect on the store's own runtime (`trackA2uiSignals`), as upstream's `effect()` does, so
  a value read inside a function implementation, or an agent function's answer, re-renders the
  component. Before, only the bindings the props named directly did.
- `mainThreadRef()` returns a `MainThreadRef<T>`, so `current` is typed inside a
  `'main thread'` function. Reading it on the Background Thread throws, rather than
  being `undefined`. It's still a `MainThreadRefHandle<T>`, so existing code compiles.
- `runOnMainThread` and `ToMainThread` accept a `'main thread'` function wherever they
  took a `defineMainThreadFunction` handle.
- **`@lynx-js/rspeedy` 0.19 is supported.** The peer range is `>=0.18.0 <0.20.0`, so 0.18 keeps
  working. The workspace builds with 0.19 (Rsbuild 2.3.3), and new apps from `create-ng-lynx` get
  rspeedy `^0.19.0` with `@lynx-js/qrcode-rsbuild-plugin` `^0.7.4`, the first one that accepts 0.19.
- Both packages are at 1.1.0, and the templates require `ng-lynx@^1.1.0`.

### Fixed

- **`HttpClient` sent `Content-Type: text/plain` on every request on a device**, a GET
  without a body included, and strict servers refuse that (Land Registry answers 415).
  Lynx's own `Request` adds it whenever the headers lack a `Content-Type` in that exact
  spelling, and nothing a caller passes avoids it. A `content-type` in another spelling
  got a second header beside it: iOS could send Lynx's instead, and Android sent both.
  Seen on Explorer 4.2 on the iOS simulator and the Android emulator. During each engine
  fetch, `provideLynxHttpClient()` now puts a `Request` on `globalThis` that drops the
  made-up header. It keeps the header the standard sets for a string or
  `URLSearchParams` body. `verify:http` fakes the engine's `Request`.
- **`examples/genui`: the keyboard covered the planner's message box** on a phone. The planner pads
  its bottom by the height `keyboardstatuschanged` reports, so the box sits above the keyboard.
- **`examples/genui`'s iOS app didn't build with Xcode 27**, which supports iOS 15.0 and up: the
  pods declared iOS 8 to 12. The Podfile targets 15.0 and raises every pod below it.
- **Animation and transition listeners leaked.** Angular never unlistens a template's
  `(animationend)`, `(transitionend)` or other `animation*` / `transition*` listener when it destroys
  the view: on the web the browser drops it with the element. On Lynx each stayed in the event registry
  for good. The renderer now drops an element's listeners when it destroys the element.
- **`LynxLazyFor` sent one batch per row it built when the window moved**, because Angular
  flushes the renderer after every `detectChanges()`. In a very hard fling the engine
  warned "CallLepusMethod called too frequently" (code 20401, `ngPatchUpdate`). A move is
  one batch now (`holdFlushes()` in the runtime), and moves are throttled to one per
  `lynxLazyForThrottle` (50 ms). `verify:lazy-list` flings 3,000 rows in half a second:
  5,945 batches a second before, 17 after; the engine's limit is 160.
- **A destroyed `<list>` kept its rows on the Main Thread.** Angular removes only the list,
  not each row from it, so every row's element, `item-key` and platform info stayed in the
  list registries for the rest of the session, and every later batch walked every list ever
  created. Each visit to a list screen added to it. They're freed with the list now, and
  `verify:lazy-list` checks the registries are empty afterwards.

### Security

- **zod 4 in the workspace** (GHSA-mrhx-c7xc-m3w5, high, zod < 4.6.6). ng-lynx's dev dependency and
  `examples/genui` move from zod 3.25 to 4.6.7. The peer range (`>=3.25.0`) is unchanged, and the
  code already imported `zod/v4`.
- **minimatch 11 through an override** (GHSA-g3hv-75wg-m249, moderate). typedoc, which
  `@lynx-js/genui`'s catalog extractor uses, asks for minimatch ^10 with no fixed 10.x;
  `pnpm-workspace.yaml` overrides it to 11. `verify:genui-tools` runs the extractor on it.
- **`examples/genui`'s iOS tooling:** activesupport 7.2.4 (GHSA-2j26-frm8-cmj9, GHSA-89vf-4333-qx8v,
  GHSA-cg4j-q9v8-6v38). GHSA-8474-xrp6-wh69 has no 7.2 fix, and CocoaPods needs activesupport < 8,
  so it stays until CocoaPods moves; it needs untrusted input to `safe_constantize`, which
  CocoaPods doesn't take.

### Documentation

- docs/guide/http.md: the made-up Content-Type, where it comes from, and the form-POST workaround
  for 1.0.1.

### Tests

- The mock PAPI has `virtualizingList()`, a native list that virtualizes the way the iOS
  collection list and the C++ list container do: it asks only for the cells on screen, lets
  go of the ones that leave with `enqueueComponent`, asks again for a cell an `updateAction`
  refreshes, and records what a device rejects. The mock's `<list>` now keeps
  `enqueueComponent` and every `update-list-info` in order.
- The device `network` flow sends `HttpClient` requests to a server endpoint that
  echoes the Content-Type each one arrived with. The screen shows it, and `run.mjs`
  fails the run when it's wrong. The screen scrolls, since on CI's 320x640 emulator the
  last line is below the fold. The device-tests app now uses `provideLynxHttpClient()`.

## [1.0.1] - 2026-11-22

Fixes found by building a real app, MyAssets (live crypto prices and charts), from the
published 1.0.0 packages and running it in Lynx Explorer 4.2 on the iOS simulator. Each one
worked in the web preview, which is why the harnesses didn't catch them.

### Fixed

- **`HttpClient` failed on every request on a device.** There's no `globalThis.fetch` on the
  Background Thread (Lynx passes `fetch` to the bundle as a wrapper parameter), and
  Angular's fetch backend calls `globalThis.fetch`. Then Lynx's responses have no stream,
  and reading their `body` uses the body up. `provideLynxHttpClient()` now installs
  `lynx.fetch` as the global and reads every engine response through `text()`, never
  `.body`. `verify:http` fakes that engine.
- **No `WebSocket` in release builds.** rspeedy provides `@lynx-js/websocket` only for
  `rspeedy dev`. `pluginAngularLynx` now provides it for every lynx build; new harness
  `verify:websocket-build`. `ng-lynx` depends on `@lynx-js/websocket`.

### Documentation

- docs/guide/lists.md: `span-count` and `estimated-main-axis-size-px` are numbers, so the examples
  bind them (`[span-count]="1"`); the string form fails strict template checking.
- docs/guide/events.md: how touch events behave on iOS (one finger per event, unstable `identifier`,
  `x`/`y` relative to the element touched).
- docs/guide/styling.md: CSS variables work from stylesheets, not inline; `<text>` keeps whitespace.
- docs/guide/content-projection.md: a component's host element has no size; give it a class.
- docs/guide/http.md: what failed on a device, and how it's fixed.
- docs/guide/http.md: `WebSocket` on a device.

### Changed

- The templates require `ng-lynx@^1.0.1`.

### Tests

- **The weekly Android device run failed on `main-thread`.** CI's emulator is 320x640 (no
  device profile), which nothing local had matched: the slider sat just above Android's
  navigation handle, the system took the swipe, and the slider got `touchcancel`. The page
  now scrolls, the flow centres the slider first, and the slider is narrow enough for
  Maestro's swipes to pass both its ends. `run.mjs` now runs Android at CI's screen size
  by default (`--screen device` keeps the device's). At that size two more flows failed
  locally and are fixed: `gesture` couldn't see its link on the home screen (every flow
  now scrolls to its link first), and the keyboard covered `input`'s model line (now
  above its field).
- The iOS device jobs run one at a time. Both waiting on the small `xcode-27` runner pool
  left one never given a runner, and it was cancelled without running.

## [1.0.0] - 2026-11-22

The first stable release. From here on, a breaking change to the covered API needs a major
release ([Stability](docs/start/stability.md)). The changes below are since `0.1.0-rc.0`.

### Supported

- Angular 21 and 22, with TypeScript 5.9 and 6.0. Node 22.12 or later, `@lynx-js/rspeedy`
  0.18.
- Lynx engines 4.1 and 4.2, tested in Lynx Explorer on the iOS simulator and the Android
  emulator, and on a real iPhone. Android has not been tested on a real phone.

### Experimental

Native gestures, dynamic components (with the shared-runtime exports), GenUI, HarmonyOS and
the desktop-only elements. They work and are tested, but their API may still change in a
minor release; their types say `@experimental`.

### Changed

- `enableSelectorQueries` now defaults to `'lazy'`: an element gets its `[ng-ref-{id}]`
  attribute on its first query, instead of every element paying a native call at
  creation. The first query on an element waits one extra round trip to the Main
  Thread. Set `enableSelectorQueries: true` for the old behaviour.
- Encoding a batch for the Main Thread is about 3 times faster: coalescing and the
  string table run in one walk over the batch, and the Main Thread resolves the table
  in place.
- Bundles are about 10 kB smaller: `ng-lynx` now declares its `sideEffects`.
- A commit that changes no native element tells the engine so (`emptyPatch`), as
  ReactLynx does.
- ng-lynx no longer depends on `@lynx-js/react`, a 24 MB install with a Preact fork and
  an `@types/react` peer. It used only its Main-Thread worklet runtime, and now has its
  own: the same engine contract, about 4 kB instead of 13 kB minified, with its own
  tests. See docs/contributing/worklet-runtime.md. `ng-lynx/genui` users still install
  `@lynx-js/react`, as `@lynx-js/genui`'s own peer.
- In a worklet, `ctx.event.target` and `ctx.event.currentTarget` are `MainThreadElement`s,
  with `setStyle` and `getComputedStyleProperty`, and keep the `id`, `uid` and `dataset`
  the engine sent. Printing an event or sending it to the Background Thread no longer
  reaches the native element.
- Angular's comment anchors no longer become native nodes. Each `@if`, `@switch`, `@for`,
  `<ng-container>` and `*ngIf`, and each block inside a `@for` row, made an empty raw-text
  element on the Main Thread, with its own create and insert calls. They now stay on the
  Background Thread, as they already did under `<list>`.
- `<lynx-slider>` drags on the Main Thread in a build that has the worklet runtime
  (`mainThreadModules`): the thumb follows the finger without a round trip to the
  Background Thread on each move, and the model hears only of values that change. It
  is marked touched when the finger lifts. Without the runtime it works as before.
- `examples/ui-gallery`'s Draggable, Swiper, Sheet, SwipeAction and Sortable drag on the Main
  Thread, with worklets, as `examples/product-detail` does, instead of a round trip to the
  Background Thread on each move. The page stops scrolling on the touch that starts a drag.
- `ng add ng-lynx` writes `lynx/lynx.config.mts`, so Node no longer warns that the config
  "doesn't parse as CommonJS" in an Angular CLI workspace. A `"type": "module"` workspace
  still gets `lynx.config.ts`.
- `loadDynamicComponent`'s error starts with the engine's own reason, such as "The network
  connection was lost", before the raw result.
- `mainThreadLynx.getTextInfo` says the engine has no text measurement, on the web
  preview, instead of `lynx.getTextInfo is not a function`.

### Removed

- From `ng-lynx/worklet`: `applySetRef`, `applySetWorkletEvent`, `applyRunOnMainThread`,
  `applyReleaseMainThreadRef` and `resetWorkletState`, the Main-Thread executor's own op
  handlers, which the entry exported by mistake. From `ng-lynx`: the `WorkletRef` type,
  the wire form of a worklet binding.

### Added

- Typed attributes and events from `@lynx-js/types` 4.4 that templates could only bind
  with `NO_ERRORS_SCHEMA`: on every element `consume-slide-event`,
  `block-native-event-areas`, `event-through-active-regions`, `native-interaction-enabled`,
  `ios-enable-simultaneous-touch`, `enable-touch-pseudo-propagation`, `focusable`,
  `hardware-layer` and three accessibility attributes; `<list>` `scroll-event-throttle`,
  `item-snap`, `bounces` and the `listanimation*` events; `<image>` `image-config`,
  `cap-insets-scale`, `defer-src-invalidation` and the animated-image events; and more
  on `<input>`, `<textarea>`, `<text>`, `<overlay>`, `<scroll-coordinator>`, `<blur-view>`
  and `<webview>`. `verify:element-templates` compiles them with `strictTemplates`.
- `examples/gallery`: the official Gallery tutorial in Angular, a waterfall `<list>` that
  scrolls itself, with a Background-Thread and a Main-Thread scrollbar side by side.
- `verify:memory`: 1,000 mounts of a screen leave every registry on both threads at its
  baseline. The device tests' `memory` flow runs the same churn on an engine (docs/contributing/device-testing.md).
- `ng-lynx/worklet-runtime`, for a build that doesn't use `pluginAngularLynx`: import it
  first among the Main-Thread modules.
- `@experimental` in the types on gestures, dynamic components, GenUI and
  `<title-bar-view>`, so editors show it. These were already experimental in the README.
- docs/start/stability.md: what 1.0 promises, what's experimental, and the supported Angular,
  TypeScript, Node and engine versions.

### Fixed

- `lynxTween` and `lynxAnimate` time an animation by the clock, not by counting 16 ms frames.
  When the Main Thread's timers fired late, as on the iOS simulator, a 240 ms snap took twice
  as long or more; it now ends after its `duration`, in fewer steps. On the web preview, whose
  timers are throttled to about a second, an animation now ends on time instead of crawling.
- The `ng-lynx/forms/theme.css` default theme had no rules for the option list that
  `<lynx-select>`, `<lynx-date-picker>` and `<lynx-time-picker>` open, so the options were
  black on the dark sheet, and its backdrop wasn't fixed, so the sheet opened inside the
  form. Both are styled now.
- `<lynx-select>` shows its placeholder for a value of `''` that no option has, as
  `FormControl('')` and `name = ''` start, instead of an empty trigger.
- `create-ng-lynx` and `ng add`: the page background now fills the screen; the `router`
  template's nav is a row, as meant; the `forms` template imports the default theme, so
  its select, checkbox and toggle are visible, and its placeholder is readable. Found by
  running each template from npm on the iOS simulator and the Android emulator.
- `lynxEventSource()` turned a character split between two network chunks into
  `U+FFFD`s, on both platforms: neither engine has a `TextDecoder`, and the polyfill
  ignored `stream: true`. The polyfill is now the WHATWG UTF-8 decoder, and about 3.5
  times faster on large bodies.
- `LynxIntersectionObserver`'s `relativeTo` finds the ancestor by id, so it works with
  lazy selector queries.
- A lazy route whose chunk failed to load, on a dropped network, stayed broken until the
  app restarted: Lynx's chunk-loading runtime kept the rejected promise, so every later
  navigation failed at once without a request. `pluginAngularLynx` patches the runtime
  so the next navigation fetches the chunk again.

## [0.1.0-rc.0]

The first release candidate.

### Supported

- Angular 21 and 22, Node 22.12 or later, `@lynx-js/rspeedy` 0.18.
- Lynx engines 4.1 and 4.2, tested in Lynx Explorer on the iOS simulator, the Android
  emulator and a real iPhone. Android has not been tested on a real phone.

### Added

- `ng-lynx`: a custom `Renderer2` that runs Angular on Lynx's Background Thread and
  applies the UI on the Main Thread, with zoneless change detection and signals.
- `ng-lynx/plugin`: `pluginAngularLynx()` for rspeedy, with AOT by default (JIT
  optional), a first-screen snapshot, i18n builds and hot swap during development.
- `ng-lynx/elements`: typed templates for every built-in Lynx element.
- `ng-lynx/forms`, `ng-lynx/router`, `ng-lynx/http`: `@angular/forms`,
  `@angular/router` and `HttpClient` on Lynx, plus ten headless form controls.
- Main Thread worklets (`ng-lynx/worklet`), `runOnMainThread`, `runOnBackground`,
  per-instance refs, `MainThread.Element` and `lynxAnimate`.
- Host data, app events, native modules, selector queries, exposure, `@defer`
  triggers, performance timing and session storage.
- `ng-lynx/testing`: `renderLynxComponent()` with text queries, under Vitest or Jest.
- `create-ng-lynx`: `npm create ng-lynx` with `minimal`, `router` and `forms`
  templates, and `ng add ng-lynx` for an existing Angular CLI workspace.

### Experimental

Native gestures (`[lynxGesture]`), dynamic components, GenUI (`ng-lynx/genui`),
HarmonyOS and the desktop-only elements.

Gestures: pan, tap, long press and fling run on iOS and Android. Lynx's engines have no
recognizer for `pinch` or `rotation`, so those never fire, and a dev build warns when you
bind one. A fling's event is typed as `MainThreadFlingGestureEvent`.

[Unreleased]: https://github.com/shabeliuk/ng-lynx/compare/v1.5.1...HEAD
[1.5.1]: https://github.com/shabeliuk/ng-lynx/compare/v1.5.0...v1.5.1
[1.5.0]: https://github.com/shabeliuk/ng-lynx/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/shabeliuk/ng-lynx/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/shabeliuk/ng-lynx/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/shabeliuk/ng-lynx/compare/v1.1.1...v1.2.0
[1.1.1]: https://github.com/shabeliuk/ng-lynx/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/shabeliuk/ng-lynx/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/shabeliuk/ng-lynx/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/shabeliuk/ng-lynx/compare/v0.1.0-rc.0...v1.0.0
[0.1.0-rc.0]: https://github.com/shabeliuk/ng-lynx/releases/tag/v0.1.0-rc.0
