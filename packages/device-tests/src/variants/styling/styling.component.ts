import { ChangeDetectionStrategy, Component, type ElementRef, signal, viewChild } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { measure, sleep } from '../measure.js';

/**
 * Sass and Tailwind in one build. Each is checked by what it does to a laid-out box: the
 * Sass inner box is half the outer one's width, as `$unit * 10` against `$unit * 20`; the
 * Tailwind `w-20` box is half a `w-40` one.
 */
@Component({
  selector: 'app-styling',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  host: { class: 'app' },
  template: `
    <view class="page">
      <text class="title" [flatten]="false">Styling</text>
      <view #outer class="sass-outer" [flatten]="false"><view #inner class="sass-inner" [flatten]="false"></view></view>
      <text class="line" [flatten]="false">Sass: {{ sass() }}</text>
      <view #wide class="w-40 h-6 bg-blue-500 mb-2" [flatten]="false"></view>
      <view #narrow class="w-20 h-6 bg-rose-500" [flatten]="false"></view>
      <text class="line" [flatten]="false">Tailwind: {{ tailwind() }}</text>
    </view>
  `,
})
export class StylingComponent {
  private readonly outer = viewChild.required<ElementRef>('outer');
  private readonly inner = viewChild.required<ElementRef>('inner');
  private readonly wide = viewChild.required<ElementRef>('wide');
  private readonly narrow = viewChild.required<ElementRef>('narrow');
  protected readonly sass = signal('measuring');
  protected readonly tailwind = signal('measuring');

  constructor() {
    void this.run();
  }

  private async run(): Promise<void> {
    await sleep(500);
    const [outer, inner, wide, narrow] = await Promise.all([
      measure(this.outer()),
      measure(this.inner()),
      measure(this.wide()),
      measure(this.narrow()),
    ]);
    this.sass.set(Math.abs(outer.width / inner.width - 2) < 0.05 ? 'nesting and maths ok' : `widths ${outer.width} and ${inner.width}`);
    this.tailwind.set(Math.abs(wide.width / narrow.width - 2) < 0.05 && wide.width > 0 ? 'utilities ok' : `widths ${wide.width} and ${narrow.width}`);
  }
}
