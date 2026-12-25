import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { bindWorklet, injectSystemInfo, LynxMainThread, LynxMainThreadRef, mainThreadRef } from 'ng-lynx';
import { DemoShell } from 'ng-lynx-example-kit';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import type { MainThreadElement } from 'ng-lynx/worklet';

import { ProductCardComponent } from './catalog/product-card.component.js';
import { adjustScrollbar } from './catalog/scrollbar.mt.js';
import { ProductComponent } from './product/product.component.js';
import { type Product, PRODUCTS } from './products.js';

/** The page's side padding, the gap between columns, and a card's text below its picture. */
const PADDING = 20;
const GAP = 12;
const CARD_TEXT = 58;

/**
 * A small shop: a native waterfall list, and a product page with a picture swiper.
 *
 * The state is plain Angular. Only the two things that must keep up with a finger run on the UI
 * thread: the scrollbar's thumb and the swiper, each a worklet in a `.mt.ts` file. They come from
 * Lynx's official Gallery and Product Detail tutorials (https://lynxjs.org).
 */
@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DemoShell, LYNX_ELEMENTS, LynxMainThread, LynxMainThreadRef, ProductCardComponent, ProductComponent],
  template: `
    <demo-shell title="Shop" lead="A native waterfall list, and pictures that follow your finger.">
      <text class="bag">{{ bagLabel() }}</text>
      <view class="demo-body">
        <list
          class="products"
          list-type="waterfall"
          [span-count]="2"
          scroll-orientation="vertical"
          [scroll-event-throttle]="0"
          [lynxMainThread]="mainThreadScroll"
        >
          @for (product of products; track product.id) {
            <list-item
              [item-key]="'product-' + product.id"
              [estimated-main-axis-size-px]="estimatedHeight(product)"
              (tap)="opened.set(product)"
            >
              <app-product-card [product]="product" />
            </list-item>
          }
        </list>
        <view class="scrollbar" [lynxMainThreadRef]="thumb"></view>
      </view>
    </demo-shell>

    @if (opened(); as product) {
      <app-product class="product" [product]="product" (add)="addToBag(product)" (back)="opened.set(null)" />
    }
  `,
})
export class AppComponent {
  protected readonly products = PRODUCTS;
  protected readonly opened = signal<Product | null>(null);

  private readonly bag = signal<readonly Product[]>([]);
  protected readonly bagLabel = computed(() => {
    const bag = this.bag();
    if (!bag.length) return 'Your bag is empty';
    return `In your bag: ${bag.length}, $${bag.reduce((sum, product) => sum + product.price, 0)}`;
  });

  protected readonly thumb = mainThreadRef<MainThreadElement | null>();
  protected readonly mainThreadScroll = {
    scroll: bindWorklet(adjustScrollbar, { thumb: this.thumb }),
  };

  private readonly system = injectSystemInfo();
  private readonly cardWidth = (this.system.pixelWidth / this.system.pixelRatio - PADDING * 2 - GAP) / 2;

  protected estimatedHeight(product: Product): number {
    return Math.round(this.cardWidth / product.ratio + CARD_TEXT);
  }

  protected addToBag(product: Product): void {
    this.bag.update((bag) => [...bag, product]);
    this.opened.set(null);
  }
}
