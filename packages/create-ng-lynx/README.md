# create-ng-lynx

**A native iOS and Android app in one command, with the Angular you already know.**

```bash
npm create ng-lynx@latest my-app
cd my-app && npm install && npm run dev   # scan the QR code with Lynx Explorer
```

You get an [ng-lynx](https://github.com/shabeliuk/ng-lynx) app: standalone, zoneless Angular that draws real native views through
[Lynx](https://lynxjs.org), the cross-platform engine from ByteDance. No WebView, no Xcode or Android
Studio to start, and the same app runs on the web.

## Why start this way

- **Your Angular skills carry over.** Components, signals, dependency injection, router and forms.
- **It stays smooth while your app works.** Angular runs on one thread and the screen is drawn on another.
  In [our measurement](https://github.com/shabeliuk/ng-lynx#measured-the-app-is-busy-does-the-screen-keep-moving), an app busy for 200 ms
  twice a second kept 60 frames a second on an iOS simulator and an Android emulator; the same screen as an
  Angular web page dropped to 40.
- **Ready to run.** Build setup, typed Lynx elements with strict template checking, and a web preview.

## Pick a template

| Template | You start with | Good for |
| --- | --- | --- |
| `minimal` (default) | A signals counter on typed Lynx elements | learning how it fits together |
| `router` | `@angular/router` with a lazy-loaded route | apps with several screens |
| `forms` | `[(ngModel)]` and headless controls | sign-up, checkout, data entry |

```bash
npm create ng-lynx@latest my-app -- --template router
```

## Requirements

Node 22.12 or later, and [Lynx Explorer](https://lynxjs.org/guide/start/quick-start) 4.1 to 4.3 on a phone or
simulator. Publishing to a store needs a native host app. Already have an Angular workspace?
`ng add ng-lynx` adds a mobile app next to your web app.

## Next

[Getting started](https://github.com/shabeliuk/ng-lynx/blob/main/docs/start/getting-started.md) ·
[18 example apps](https://github.com/shabeliuk/ng-lynx/tree/main/examples) ·
[All guides](https://github.com/shabeliuk/ng-lynx/blob/main/docs/README.md)

Add native features when you need them: [biometrics](https://www.npmjs.com/package/ng-lynx-biometrics),
[secure storage](https://www.npmjs.com/package/ng-lynx-secure-storage) and a
[3D canvas](https://www.npmjs.com/package/ng-lynx-canvas).

Apache-2.0.
