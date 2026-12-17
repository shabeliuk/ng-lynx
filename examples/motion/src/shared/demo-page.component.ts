import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { Nav } from './nav.js';

/** A demo screen's frame: a header with a way back, and a scrolling body. */
@Component({
  selector: 'demo-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS],
  template: `
    <view class="page">
      <view class="page-header">
        <view class="back" (tap)="nav.back()" [accessibility-element]="true" accessibility-label="Back">
          <text class="back-label">‹ Back</text>
        </view>
        <text class="page-title">{{ title() }}</text>
        <text class="page-family">{{ family() }}</text>
      </view>
      <scroll-view class="page-scroll" scroll-orientation="vertical" [enable-scroll]="scroll()">
        <view class="page-content">
          <ng-content></ng-content>
          <view class="page-end"></view>
        </view>
      </scroll-view>
    </view>
  `,
})
export class DemoPage {
  protected readonly nav = inject(Nav);
  readonly title = input.required<string>();
  readonly family = input('');
  /** Turn scrolling off for screens whose gestures need vertical drags. */
  readonly scroll = input(true);
}
