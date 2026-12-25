# Translations

Angular's own i18n: one bundle per language, translated when the app is built. This one speaks English and Ukrainian.

<img src="../../docs/images/examples/i18n.jpg" width="240" alt="A greeting, a button and an explanation in English">

**Use it for:** apps in more than one language, and Angular apps that already have message files.

## Run it

```bash
pnpm install
pnpm --filter ng-lynx build        # the example links the package's dist
cd examples/i18n
npm run dev            # or: npm run dev:ua
```

Open the printed URL in Lynx Explorer, or in the browser at the printed web preview address.

## What to look at

| What | How | Code |
| --- | --- | --- |
| Messages | `$localize` with an id for each text, and a name inside a sentence | [`app.component.ts`](src/app.component.ts) |
| Translation | One JSON file per language | [`uk.json`](src/locales/uk.json) |
| Build | A second config that names the language | [`lynx.config.uk.ts`](lynx.config.uk.ts) |

**Read more:** [Internationalization](../../docs/guide/i18n.md), with `ng-lynx-extract-i18n`, which collects the messages.
