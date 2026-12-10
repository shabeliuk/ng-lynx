import { ChangeDetectionStrategy, Component, signal, ViewChild } from '@angular/core';
import { LynxVirtualFor } from 'ng-lynx';
import { LYNX_ELEMENTS, type LynxListScrollEvent } from 'ng-lynx/elements';

import { BackButtonComponent } from '../../shared/back-button.component.js';

const ROWS = 400;

/**
 * `LynxVirtualFor`: 400 rows in a `<list>`, with views only for a window around the ones
 * on screen, moved from the list's `(scroll)`. examples/virtual-list also holds the
 * window up under a hard fling; this checks that it moves and stays small.
 */
@Component({
  selector: 'app-virtual',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackButtonComponent, LYNX_ELEMENTS, LynxVirtualFor],
  template: `
    <view class="page">
      <app-back-button></app-back-button>
      <text class="line" [flatten]="false">Window moved {{ moved() }}, small {{ small() }}</text>
      <list
        class="list"
        list-type="single"
        [span-count]="1"
        scroll-orientation="vertical"
        [need-visible-item-info]="true"
        [lower-threshold-item-count]="15"
        (scroll)="onScroll($event)"
        (scrolltolower)="onScroll($event)"
      >
        <ng-template
          lynxVirtualFor
          let-row
          #window="lynxVirtualFor"
          [lynxVirtualForOf]="rows"
          [lynxVirtualForInitialCount]="30"
          [lynxVirtualForBufferSize]="40"
        >
          <list-item class="row" [attr.item-key]="row" [estimated-main-axis-size-px]="48">
            <text class="line" [flatten]="false">Virtual row {{ row }}</text>
          </list-item>
        </ng-template>
      </list>
    </view>
  `,
})
export class VirtualComponent {
  @ViewChild('window') private window?: LynxVirtualFor<number>;
  protected readonly rows = Array.from({ length: ROWS }, (_, index) => index);
  protected readonly moved = signal('no');
  protected readonly small = signal('yes');

  protected onScroll(event: LynxListScrollEvent): void {
    const shown = (event.detail.attachedCells ?? [])
      .map((cell) => Number((cell as { itemKey?: string }).itemKey))
      .filter((row) => Number.isInteger(row));
    if (!this.window || !shown.length) return;
    this.window.updateVisibleRange(Math.min(...shown), Math.max(...shown));
    const { start, end } = this.window.materializedRange;
    if (start > 0) this.moved.set('yes');
    if (end - start > 150) this.small.set('no');
  }
}
