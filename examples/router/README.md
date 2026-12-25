# Navigation

The Angular Router as you know it: routes, parameters, and pages the app downloads only when someone opens them.

<img src="../../docs/images/examples/router.jpg" width="240" alt="A home page with cards and a tab bar">
<img src="../../docs/images/examples/router-users.jpg" width="240" alt="A list of people">

**Use it for:** any app with more than one screen, and web apps whose routes you want to keep.

## Run it

```bash
pnpm install
pnpm --filter ng-lynx build        # the example links the package's dist
cd examples/router
npm run dev
```

Open the printed URL in Lynx Explorer, or in the browser at the printed web preview address. Add
`?tab=<name>` to the bundle's URL to open a tab directly, for example `?tab=users`.

## What to look at

| Tab | What it shows | Code |
| --- | --- | --- |
| Home | `@defer` on a tap and on scrolling into view, and a card that knows when it is on screen | [`home.component.ts`](src/home.component.ts) |
| Users | A list, `/users/:id`, and `Location.back()` | [`users.component.ts`](src/users.component.ts), [`user-detail.component.ts`](src/user-detail.component.ts) |
| On demand | `loadComponent` with `asyncChunks: true`: the page is a file of its own | [`routes.ts`](src/routes.ts), [`lynx.config.ts`](lynx.config.ts) |

**Read more:** [Routing](../../docs/guide/routing.md), [Visibility](../../docs/guide/visibility.md).
