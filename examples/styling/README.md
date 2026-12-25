# Styling

Sass and Tailwind become native styles when the app is built, and `@media` fits the layout to the screen.

<img src="../../docs/images/examples/styling-tailwind.jpg" width="240" alt="Cards styled with Tailwind utility classes">
<img src="../../docs/images/examples/styling-responsive.jpg" width="240" alt="Chips that show which media queries match">

**Use it for:** moving the styles of an existing web app, and layouts for phones, tablets and landscape.

## Run it

```bash
pnpm install
pnpm --filter ng-lynx build        # the example links the package's dist
cd examples/styling
npm run dev
```

Open the printed URL in Lynx Explorer, or in the browser at the printed web preview address. Add
`?tab=<name>` to the bundle's URL to open a tab directly, for example `?tab=tailwind`.

## What to look at

| Tab | What it shows | Code |
| --- | --- | --- |
| Sass | Nesting, variables, mixins and color functions | [`sass/`](src/sass/) |
| Tailwind | Utility classes from Lynx's own preset, also ones that change while the app runs | [`tailwind/`](src/tailwind/), [`tailwind.config.ts`](tailwind.config.ts) |
| Responsive | `@media`, the measured size of the page, and the light or dark theme of the app around it | [`responsive/`](src/responsive/) |

`@media` needs Lynx 4.0, so this app asks for it (`engineVersion: '4.0'` in
[`lynx.config.ts`](lynx.config.ts)). The web preview leaves `@media` out.

**Read more:** [Styling](../../docs/guide/styling.md), with what Lynx's CSS does differently.
