# Components

Content slots, a component the app downloads while it runs, and edits that keep your state.

<img src="../../docs/images/examples/components.jpg" width="240" alt="A profile card and a counter card with a button">
<img src="../../docs/images/examples/components-remote.jpg" width="240" alt="Buttons that load a card from another bundle">

**Use it for:** design systems, features shipped apart from the app, and a fast edit loop.

## Run it

```bash
pnpm install
pnpm --filter ng-lynx build        # the example links the package's dist
cd examples/components
npm run dev
```

Open the printed URL in Lynx Explorer, or in the browser at the printed web preview address. Add
`?tab=<name>` to the bundle's URL to open a tab directly, for example `?tab=remote`.

## What to look at

| Tab | What it shows | Code |
| --- | --- | --- |
| Slots | `<ng-content>`, with a default and a named slot | [`slots/`](src/slots/slots.component.ts) |
| Loaded later | A card built as a bundle of its own. It uses the Angular of the app that loads it, so it stays small | [`remote/`](src/remote/remote-host.component.ts), [`lynx.config.producer.ts`](lynx.config.producer.ts) |
| Hot swap | What the dev server does when you save a template: the screen changes and the counter keeps its value | [`hot-swap/`](src/hot-swap/hot-swap.component.ts) |

`npm run dev` builds the remote card first. After editing the card, run `npm run build:producer` again.

**Read more:** [Content projection](../../docs/guide/content-projection.md), [Dynamic components](../../docs/advanced/dynamic-components.md), [Hot swap](../../docs/contributing/hot-swap.md).
