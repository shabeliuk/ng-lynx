import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { BackButtonComponent } from '../../shared/back-button.component.js';

/**
 * A two-column waterfall `<list>` with a full-width header that sticks to the top, and
 * `(scrolltolower)` at the end.
 */
@Component({
  selector: 'app-waterfall',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackButtonComponent, LYNX_ELEMENTS],
  template: `
    <view class="page">
      <app-back-button></app-back-button>
      <text class="line" [flatten]="false">End reached {{ end() }}</text>
      <list
        class="waterfall"
        list-type="waterfall"
        [span-count]="2"
        scroll-orientation="vertical"
        [sticky]="true"
        [lower-threshold-item-count]="2"
        (scrolltolower)="end.set('yes')"
      >
        <list-item item-key="head" [full-span]="true" [sticky-top]="true" class="waterfall-head">
          <text class="line" [flatten]="false">Sticky head</text>
        </list-item>
        @for (card of cards; track card) {
          <list-item class="waterfall-card" [attr.item-key]="'card' + card" [style.height.px]="card % 3 === 0 ? 96 : 56">
            <text class="line" [flatten]="false">Card {{ card }}</text>
          </list-item>
        }
        <list-item item-key="tail" [full-span]="true" class="waterfall-head">
          <text class="line" [flatten]="false">Last row</text>
        </list-item>
      </list>
    </view>
  `,
})
export class WaterfallComponent {
  protected readonly cards = Array.from({ length: 30 }, (_, index) => index + 1);
  protected readonly end = signal('no');
}
