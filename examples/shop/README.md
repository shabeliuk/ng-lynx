# Shop

A catalogue and a product page. The state is plain Angular, and the two things that must keep up with a finger,
the pictures and the scrollbar, run on the UI thread.

<img src="../../docs/images/examples/shop.jpg" width="240" alt="Two columns of product cards with pictures of different heights">
<img src="../../docs/images/examples/shop-product.jpg" width="240" alt="A product page with a picture, dots, a price and an Add to bag button">

**Use it for:** shops, food and travel apps, portfolios, any catalogue with pictures.

## Run it

```bash
pnpm install
pnpm --filter ng-lynx build        # the example links the package's dist
cd examples/shop
npm run dev
```

Open the printed URL in Lynx Explorer, or in the browser at the printed web preview address.

## What to look at

| What | How | Code |
| --- | --- | --- |
| Catalogue | A native `<list>` with two waterfall columns, and a like button of its own | [`app.component.ts`](src/app.component.ts) |
| Scrollbar | One worklet: it reads the scroll position and moves the thumb in the same frame | [`scrollbar.mt.ts`](src/catalog/scrollbar.mt.ts) |
| Pictures | A swiper that follows the finger, snaps, and tells Angular which page it is on | [`swiper/`](src/swiper/swiper.mt.ts) |
| Bag | A signal and a `computed`, as in any Angular app | [`app.component.ts`](src/app.component.ts) |

It builds on Lynx's official [Gallery](https://lynxjs.org/guide/start/tutorial-gallery) and
[Product Detail](https://lynxjs.org/learn/product-detail) tutorials.

**Read more:** [Worklets](../../docs/main-thread/worklets.md), [Lists](../../docs/guide/lists.md).
