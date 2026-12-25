import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal, viewChild } from '@angular/core';
import { injectSystemInfo, LynxLazyFor, LynxModel } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { openMarket, type Quote, trade } from './market.js';

/** How often prices change, and how many of the instruments change each time. */
const TICK_MS = 250;
const SHARE = 0.15;

/**
 * A market screen: 10,000 instruments, about 1,500 new prices four times a second, a search
 * and a sort.
 *
 * `*lynxLazyFor` tells the native list about all 10,000 rows and builds only the ones on
 * screen and a few around them, so a tick sends the UI thread those rows' new prices and
 * nothing else (docs/guide/virtual-lists.md).
 */
@Component({
  selector: 'app-prices',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS, LynxLazyFor, LynxModel],
  template: `
    <view class="demo-body">
      <input
        class="search"
        placeholder="Search by name or symbol"
        confirm-type="search"
        [lynxModel]="query()"
        (lynxModelChange)="query.set($event)"
      />
      <view class="demo-row">
        <view class="demo-button" (tap)="live.set(!live())"><text class="demo-button-label">{{ live() ? 'Pause' : 'Go live' }}</text></view>
        <view class="demo-button demo-quiet" (tap)="toggleSort()"><text class="demo-button-label">{{ sorted() ? 'By name' : 'Top movers' }}</text></view>
      </view>
      <text class="demo-status">{{ summary() }}</text>

      <list class="list" list-type="single" [span-count]="1" scroll-orientation="vertical">
        <list-item *lynxLazyFor="let quote of shown(); trackBy: byId; estimatedSize: 58">
          <view class="quote">
            <view class="quote-names">
              <text class="quote-symbol">{{ quote.symbol }}</text>
              <text class="quote-name">{{ quote.name }}</text>
            </view>
            <text class="quote-price" [class.up]="quote.move === 'up'" [class.down]="quote.move === 'down'">{{ quote.price.toFixed(2) }}</text>
            <text class="quote-change" [class.up]="quote.change >= 0" [class.down]="quote.change < 0">{{ percent(quote.change) }}</text>
          </view>
        </list-item>
      </list>
    </view>
  `,
})
export class PricesScreen {
  // The web preview's list isn't virtualized: it builds every row it's given.
  private readonly quotes = signal(openMarket(injectSystemInfo().platform === 'web' ? 300 : 10_000));
  private readonly rows = viewChild(LynxLazyFor);

  protected readonly query = signal('');
  protected readonly live = signal(true);
  /** The order "Top movers" found, as ids. It's kept while prices change, so rows don't jump. */
  protected readonly sorted = signal<readonly number[] | null>(null);

  protected readonly shown = computed(() => {
    const quotes = this.quotes();
    const order = this.sorted();
    const all = order ? order.map((id) => quotes[id]!) : quotes;
    const query = this.query().trim().toLowerCase();
    return query ? all.filter((quote) => `${quote.symbol} ${quote.name}`.toLowerCase().includes(query)) : all;
  });

  protected readonly built = signal(0);
  /** Not `toLocaleString()`: Android's engine returns the bare digits, 10000. */
  protected readonly summary = computed(
    () => `${String(this.shown().length).replace(/\B(?=(\d{3})+$)/g, ',')} rows, ${this.built()} of them built`,
  );

  constructor() {
    const timer = setInterval(() => this.tick(), TICK_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected readonly byId = (_index: number, quote: Quote): number => quote.id;

  protected percent(change: number): string {
    return `${change >= 0 ? '+' : ''}${change.toFixed(2)}%`;
  }

  protected toggleSort(): void {
    const byChange = (): number[] =>
      [...this.quotes()].sort((a, b) => b.change - a.change).map((quote) => quote.id);
    this.sorted.update((order) => (order ? null : byChange()));
  }

  private tick(): void {
    if (this.live()) this.quotes.update((quotes) => trade(quotes, SHARE));
    const range = this.rows()?.builtRange;
    if (range) this.built.set(range.end - range.start);
  }
}
