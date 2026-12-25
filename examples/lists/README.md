# Long lists

10,000 rows with live prices, a search and a sort, and the list still scrolls as a native list does. Only the rows
near the screen exist.

<img src="../../docs/images/examples/lists-prices.jpg" width="240" alt="A market list with symbols, prices and changes, a search field and two buttons">
<img src="../../docs/images/examples/lists-contacts.jpg" width="240" alt="A list of contacts with buttons to add, remove and reverse them">

**Use it for:** trading and dashboards, inboxes and feeds, contacts, order and delivery lists, anything long that changes.

## Run it

```bash
pnpm install
pnpm --filter ng-lynx build        # the example links the package's dist
cd examples/lists
npm run dev
```

Open the printed URL in Lynx Explorer, or in the browser at the printed web preview address. Add
`?tab=<name>` to the bundle's URL to open a tab directly, for example `?tab=contacts`.

## What to look at

| Tab | What it shows | Code |
| --- | --- | --- |
| Live prices | `*lynxLazyFor` (experimental): the native list knows all 10,000 rows and builds a few dozen. About 1,500 prices change four times a second, and only the visible rows cost the UI thread anything | [`prices/`](src/prices/prices.component.ts) |
| Contacts | A native `<list>` with plain `@for`: add, remove, reorder and scroll from code. Enough for a few hundred rows | [`contacts/`](src/contacts/contacts.component.ts) |
| Windowed | `LynxVirtualFor`: the app picks the range of rows that exist, for when it has to be in charge of that | [`windowed/`](src/windowed/windowed.component.ts) |

The web preview shows 300 rows, because its list builds every row it is given.

**Read more:** [Lists](../../docs/guide/lists.md), [Virtual lists](../../docs/guide/virtual-lists.md), [What an update costs](../../docs/guide/performance.md#what-an-update-costs-on-ios).
