# ng-lynx documentation

New here? Read [Getting started](start/getting-started.md), then [Architecture](start/architecture.md)
for how Angular ends up on a phone screen. What is stable and which versions are supported is in
[Stability](start/stability.md).

## I want to…

| I want to… | Read |
| --- | --- |
| see what I can build, and copy a working app | [Examples](../examples/README.md) |
| start a new app, or add ng-lynx to one I have | [Getting started](start/getting-started.md), [Scaffolding](start/scaffolding.md) |
| change the build: plugin options, polyfills, JIT, Sass, Tailwind | [Build integration](contributing/build-integration.md), [Styling](guide/styling.md) |
| get Lynx's elements and events typed in templates | [Typed templates](guide/typed-templates.md) |
| handle taps, touches and global events | [Events](guide/events.md) |
| show a long list | [Lists](guide/lists.md), then [Virtual lists](guide/virtual-lists.md) if it's slow |
| take text input, or build a form | [Forms](guide/forms.md) |
| move between screens, open deep links, use the back button | [Routing](guide/routing.md) |
| call a server, stream events, open a socket | [HTTP](guide/http.md) |
| follow a finger, or animate | [Gestures](main-thread/gestures.md), [Animations](main-thread/animations.md), [Worklets](main-thread/worklets.md) |
| measure, scroll or focus an element | [Element queries](guide/element-queries.md) |
| know when something is on screen | [Visibility](guide/visibility.md) |
| keep the app smooth, or see what two threads change | [Performance](guide/performance.md) |
| build an iOS app, on the simulator or your iPhone | [Build an iOS app](guide/ios-app.md) |
| show the first frame sooner | [First screen](main-thread/first-screen.md) |
| get data from the host app, or know when the app goes to the background | [Host data](native/host-data.md), [App events](native/app-events.md) |
| call native code | [Native modules](native/native-modules.md) |
| confirm the person with Face ID or a fingerprint | [Biometrics](native/biometrics.md) |
| keep a token or another secret on the phone | [Secure storage](native/secure-storage.md) |
| draw 3D or animation on a canvas | [Canvas](native/canvas.md) |
| translate the app, or make it work with a screen reader | [i18n](guide/i18n.md), [Accessibility](guide/accessibility.md) |
| test components | [Testing](guide/testing.md) |
| find out why something doesn't work | [Debugging](guide/debugging.md) |
| load a bundle built separately | [Dynamic components](advanced/dynamic-components.md) |
| render a UI that a model writes | [GenUI](advanced/genui.md) |

## All pages

**[start/](start)**: setting up

- [Getting started](start/getting-started.md)
- [Scaffolding](start/scaffolding.md): new apps, existing workspaces, generators
- [Architecture](start/architecture.md)
- [Stability and supported versions](start/stability.md)

**[guide/](guide)**: writing an app

- [Typed templates](guide/typed-templates.md)
- [Events](guide/events.md)
- [Styling](guide/styling.md)
- [Content projection](guide/content-projection.md)
- [Lists](guide/lists.md)
- [Virtual lists](guide/virtual-lists.md)
- [Forms and input](guide/forms.md)
- [Routing](guide/routing.md)
- [HTTP, server-sent events and WebSocket](guide/http.md)
- [i18n](guide/i18n.md)
- [Accessibility](guide/accessibility.md)
- [Element queries](guide/element-queries.md)
- [Visibility](guide/visibility.md)
- [Testing](guide/testing.md)
- [Debugging](guide/debugging.md)
- [Build an iOS app](guide/ios-app.md)
- [Performance](guide/performance.md): two threads measured, what to do with it, and the performance API

**[main-thread/](main-thread)**: motion, and code on the UI thread

- [Worklets](main-thread/worklets.md)
- [Gestures](main-thread/gestures.md)
- [Animations](main-thread/animations.md)
- [First-screen snapshot](main-thread/first-screen.md)
- [The motion lab](../examples/motion/README.md): every way to animate, side by side, and the
  [research behind it](../examples/motion/RESEARCH.md)

**[native/](native)**: the phone and the host app

- [Native modules](native/native-modules.md)
- [Biometrics](native/biometrics.md)
- [Secure storage](native/secure-storage.md)
- [Canvas](native/canvas.md)
- [Host data](native/host-data.md)
- [App events and lifecycle](native/app-events.md)
- [Platform APIs](native/platform-apis.md): system info, error reporting, session storage, `reload()`

**[advanced/](advanced)**

- [GenUI](advanced/genui.md): A2UI and OpenUI
- [Dynamic components](advanced/dynamic-components.md)
- [UI gallery](advanced/ui-gallery.md)

**[contributing/](contributing)**: working on ng-lynx itself. Start with
[CONTRIBUTING.md](../CONTRIBUTING.md).

- [Build integration](contributing/build-integration.md): what the plugin does, and its options
- [Renderer internals](contributing/renderer-internals.md)
- [Wire protocol](contributing/wire-protocol.md)
- [The worklet runtime](contributing/worklet-runtime.md)
- [Hot-swap](contributing/hot-swap.md)
- [Verifying](contributing/verifying.md): the headless harnesses
- [Device testing](contributing/device-testing.md): what has been run where
- [CI and publishing](contributing/ci.md)
- [The Lynx 4.1 upgrade](contributing/upgrades/lynx-4.1.md),
  [the Lynx 4.2 upgrade](contributing/upgrades/lynx-4.2.md),
  [the Lynx 4.3 upgrade](contributing/upgrades/lynx-4.3.md)

## Old page numbers

Until 1.3.0 these pages were numbered, and that version's messages and type comments still name
them that way (`docs/11-worklets.md`). Where each one is now:

[01](start/architecture.md) · [02](start/getting-started.md) ·
[03](contributing/renderer-internals.md) · [04](contributing/wire-protocol.md) ·
[05](contributing/build-integration.md) · [07](contributing/verifying.md) · [08](guide/lists.md) ·
[09](guide/forms.md) · [10](guide/element-queries.md) · [11](main-thread/worklets.md) ·
[12](guide/events.md) · [13](guide/styling.md) · [14](guide/content-projection.md) ·
[15](guide/routing.md) · [17](native/host-data.md) · [18](guide/typed-templates.md) ·
[19](guide/testing.md) · [20](main-thread/first-screen.md) · [21](start/scaffolding.md) ·
[22](guide/http.md) · [23](native/app-events.md) · [24](guide/visibility.md) ·
[25](guide/performance.md) · [26](guide/debugging.md) · [27](native/native-modules.md) ·
[28](advanced/genui.md) · [29](native/platform-apis.md) · [30](guide/virtual-lists.md) ·
[31](contributing/hot-swap.md) · [32](main-thread/gestures.md) · [33](main-thread/animations.md) ·
[34](guide/accessibility.md) · [35](guide/i18n.md) · [36](contributing/ci.md) ·
[37](advanced/ui-gallery.md) · [38](advanced/dynamic-components.md) ·
[39](contributing/upgrades/lynx-4.1.md) · [40](contributing/upgrades/lynx-4.2.md) ·
[41](contributing/device-testing.md) · [42](contributing/worklet-runtime.md) ·
[43](start/stability.md)
