# Native elements

What Lynx has built in and ng-lynx types for your templates: SVG, blur, dialogs, pull to refresh, pagers, video and
web pages. No plugins, and no native code of your own.

<img src="../../docs/images/examples/elements-graphics.jpg" width="240" alt="A progress ring drawn with SVG, and a mountain drawing">
<img src="../../docs/images/examples/elements-media.jpg" width="240" alt="A video player with buttons">

**Use it for:** players, onboarding pages, charts and icons, dialogs, terms and payment pages.

## Run it

```bash
pnpm install
pnpm --filter ng-lynx build        # the example links the package's dist
cd examples/elements
npm run dev
```

Open the printed URL in Lynx Explorer, or in the browser at the printed web preview address. Add
`?tab=<name>` to the bundle's URL to open a tab directly, for example `?tab=media`.

## What to look at

| Tab | What it shows | Code |
| --- | --- | --- |
| Graphics | `<svg>` drawn from a signal or loaded from a file, `<blur-view>` | [`graphics/`](src/graphics/graphics.component.ts) |
| Containers | `<overlay>`, `<refresh>`, `<viewpager>`, `<scroll-coordinator>` | [`containers/`](src/containers/containers.component.ts) |
| Media | `<video>` with its events and methods, and sound through a `<video>` you don't see | [`media/`](src/media/media.component.ts) |
| Web page | `<webview>` | [`web/`](src/web/web.component.ts) |

Three things that aren't in the app, because they don't work everywhere:

- **`<frame>`** embeds another Lynx page, and needs a host app that loads its bundle. Lynx Explorer doesn't
  ([why](../../docs/guide/typed-templates.md)).
- **`<title-bar-view>`** exists on Lynx's desktop only.
- **An SVG file whose colors come from a `<style>` block** is drawn black on iOS and Android. Use `fill`
  attributes; SVGO can convert them for you.

Sources and licences of the video, the music and the drawing are in [THIRD-PARTY.md](../../THIRD-PARTY.md#media-in-the-examples).

**Read more:** [Typed templates](../../docs/guide/typed-templates.md), which lists every element with the engine version it needs.
