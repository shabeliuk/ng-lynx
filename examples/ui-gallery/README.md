# UI gallery

Six gestures people know from native apps, each a component to copy. The drags run on the UI thread.

<img src="../../docs/images/examples/ui-gallery.jpg" width="240" alt="A box to drag and a photo swiper">

**Use it for:** photo carousels, bottom sheets, lists you reorder, rows you swipe to delete.

## Run it

```bash
pnpm install
pnpm --filter ng-lynx build        # the example links the package's dist
cd examples/ui-gallery
npm run dev
```

Open the printed URL in Lynx Explorer, or in the browser at the printed web preview address.

## What to look at

| What | How | Code |
| --- | --- | --- |
| Drag | A box that follows the finger inside its field | [`draggable`](src/components/draggable-demo.component.ts) |
| Swiper | Pages that snap, dots, autoplay | [`swiper`](src/components/swiper-demo.component.ts) |
| Sheet | A bottom sheet you pull down to close | [`sheet`](src/components/sheet-demo.component.ts) |
| Swipe to delete | A row that opens to show its action | [`swipe-action`](src/components/swipe-action-demo.component.ts) |
| Reorder | A list sorted by dragging its handles | [`sortable`](src/components/sortable-demo.component.ts) |
| Feed | Pull to refresh and load more | [`feed-list`](src/components/feed-list-demo.component.ts) |

**Read more:** [UI gallery](../../docs/advanced/ui-gallery.md), [Worklets](../../docs/main-thread/worklets.md).
