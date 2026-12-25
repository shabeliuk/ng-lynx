import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import type { Quote } from './shared/work.js';

@Component({
  selector: 'app-quote-row',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  template: `
    <view class="row">
      <text class="row-symbol">{{ quote().symbol }}</text>
      <text class="row-cell">{{ price() }}</text>
      <text class="row-cell" [class.up]="quote().change >= 0" [class.down]="quote().change < 0">{{ change() }}</text>
      <view class="row-bar" [style.width]="width()"></view>
    </view>
  `,
})
export class QuoteRowComponent {
  readonly quote = input.required<Quote>();
  protected readonly price = computed(() => this.quote().last.toFixed(2));
  protected readonly change = computed(() => `${this.quote().change.toFixed(2)}%`);
  protected readonly width = computed(() => `${Math.min(60, 10 + Math.abs(this.quote().change) * 5).toFixed(1)}px`);
}
