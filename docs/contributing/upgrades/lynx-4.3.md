# The Lynx 4.3 upgrade

What moved, what changed in ng-lynx because of it, and what was run. Like
[The Lynx 4.2 upgrade](lynx-4.2.md), everything here was checked against the published packages, the
engine's source or a build, or measured on a device.

**Engine 4.3.0** (`lynx-family/lynx`, tag `4.3.0`) was released on 2026-12-14, without written notes.
Its Android libraries are on Maven Central. **Its iOS pods aren't on CocoaPods**, where the newest
release is 4.0.3 (checked 2026-12-24), so the `genui` example's iOS app stays there. Bundles still
declare engine 3.2 by default, so the same bundle loads on every engine from there up.

## What moved

| package | before | after | notes |
|---|---|---|---|
| `@lynx-js/rspeedy` | 0.19.2 | **0.19.5** | the templates and `ng add` ask for it too |
| `@lynx-js/template-webpack-plugin` | 0.16.11 | **0.17.0** | drops the `encodePool` option, which ng-lynx never used |
| `@lynx-js/tasm` (transitive) | 0.0.49 | **0.0.58** | the encoder: takes an engine version up to 4.5 |
| `@lynx-js/runtime-wrapper-webpack-plugin` | 0.2.6 | **0.2.7** | |
| `@lynx-js/types` | 4.4.2 | **4.5.0** | |
| `@lynx-js/qrcode-rsbuild-plugin` | 0.7.5 | **0.7.6** | |
| `@lynx-js/web-core` (transitive) | 0.28.0 | **0.31.0** | |
| Lynx Explorer, for the device tests | 4.2.0 | **4.3.0** | `packages/device-tests/tools.json` |
| Lynx, in `android-host` | 4.2.0 | **4.3.0** | CI still builds it on 4.0.3 as well |

`@lynx-js/genui` stays on 0.9: 0.10 is outside ng-lynx's peer range and an upgrade of its own. It brings
the older build engine along, so the lockfile holds two versions of the template plugin. Only genui's
catalog extractor uses the second.

## What changed in ng-lynx

- **`<transfer-view>`** is typed: [content the host app shows](../../guide/typed-templates.md#transfer-view-content-the-host-app-shows).
- **`(input)` says what was pasted**: [`detail.inputType`](../../guide/events.md#pasted-or-typed).
- **`@media` apps declare engine 4.0.** The encoder used to stop at 3.9. The build now warns below
  4.0, and `examples/responsive` declares it. [Media queries](../../guide/styling.md#media-queries).
- **The warning about two template plugins was wrong for new apps.** npm could install 0.17.0 for
  rspeedy next to 0.16.13 for ng-lynx, and the build then said `pluginLynxConfig` wouldn't work. It did:
  since 0.16.11 or earlier both copies keep their hooks under one shared key. The same app built with
  one copy and with two gave identical bundles. The plugin now asks both for the hooks of one object and
  warns only if they differ. `verify:plugin-warnings` covers it.
- **`ng add` was a release behind again** (rspeedy 0.18). `verify:schematics` now compares its versions
  with the `create-ng-lynx` template.

## What else engine 4.3 brings

From the 508 commits between the two tags. Most are for desktop, HarmonyOS and DevTool.

- Already typed here, from newer typings: list animation events, `android-overlay-scope`,
  `ios-follow-mode-edge`, `set-soft-input-mode`, `ios-hide-keyboard-accessory-view`, `<markdown>`'s
  `textClick`.
- `pluginLynxConfig({ enableEventThroughInheritFromPage: true })`: elements that don't set
  `event-through` take the page's value. It reaches the bundle; its effect wasn't tried.
- `enableCurrentTargetTouchPosition` adds `currentTargetX` and `currentTargetY` to a touch. The engine
  and the encoder know it, but `pluginLynxConfig` 0.3.1 refuses it as unsupported, so an app can't turn
  it on yet and it isn't typed here.
- Lynx's own card reload by evaluating the entry again is opt-in and has no public setting either.
  ng-lynx keeps its own.
- `lynx.EventSource` still delivers nothing on iOS: the upstream fix isn't in 4.3.0. Use
  [`lynxEventSource`](../../guide/http.md).

`<list>`'s new update animation (`experimental-use-new-update-animation`) is in the typings from 4.4.

## What was run (2026-12-24)

- All 94 headless harnesses, on Angular 21 and 22, and a fresh app from each template on Angular 22.
- All 28 examples, built for Lynx and for the web.
- **Lynx 4.3.0 on an Android 15 emulator**, in `packages/device-tests/android-host`: all
  27 checks of the native packages, and 21 device flows (lists, animation, gestures, worklets, routing,
  memory and more).
- The flows that need an image loader, networking, SVG or a bundle fetcher can't pass in that host, which
  ships none of them. They stop at the same place on 4.2.0.
- `examples/responsive` with `engineVersion: '4.0'`, and `<transfer-view>` with a listener, both in that
  host.

- **All 77 device flows on Lynx Explorer 4.3.0**, on the iOS simulator (iPhone 17 Pro, screenshots
  compared too) and on the Android 15 emulator (arm64; its status bar differs from CI's, so no
  screenshots were compared there).
- By hand in Explorer 4.3.0, on both: `(input)` says `'normal'` for typed text and `'paste'` for pasted
  text. An `<input>` on both, a `<textarea>` on iOS. On iOS, a `<transfer-view>` nobody claims shows
  nothing.

## Still there from 4.2

Checked in Explorer 4.3.0:

- `prefers-color-scheme` stays `light` with the device in dark mode, on iOS and Android. The host's
  `theme` global prop does arrive.
- `<list-row>` isn't in Explorer, on either platform.
- `display: none` on text still paints the text (iOS).
- A `<markdown>` still aborts Explorer on Android.
- The Android build still has no SVG, markdown or advanced-text libraries for x86_64, so CI still skips
  the `drawing` flow.

## Not done

- **iOS apps on 4.3**, until its pods are published, and a real phone of either kind on 4.3.
