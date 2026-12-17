import { ChangeDetectionStrategy, Component } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';

/** Loading indicators and skeletons from stylesheet keyframes only: no JavaScript runs. */
@Component({
  selector: 'o-loaders',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase],
  template: `
    <demo-page title="Loaders" family="Other">
      <demo-case title="Spinners" note="Ring, dual ring, orbit, pulse." status="ok">
        <view class="ld-row">
          <view class="ld-cell"><view class="ld-ring"></view></view>
          <view class="ld-cell"><view class="ld-dual"></view></view>
          <view class="ld-cell"><view class="ld-orbit"><view class="ld-orbit-dot"></view></view></view>
          <view class="ld-cell"><view class="ld-pulse"></view><view class="ld-pulse ld-pulse2"></view></view>
        </view>
      </demo-case>
      <demo-case title="Dots and bars" note="Staggered by animation-delay classes. The flipping square uses the perspective property: perspective() inside its keyframes would freeze it." status="ok">
        <view class="ld-row">
          <view class="ld-cell ld-dots">
            <view class="ld-dot"></view><view class="ld-dot ld-d2"></view><view class="ld-dot ld-d3"></view>
          </view>
          <view class="ld-cell ld-bars">
            <view class="ld-bar"></view><view class="ld-bar ld-b2"></view><view class="ld-bar ld-b3"></view><view class="ld-bar ld-b4"></view><view class="ld-bar ld-b5"></view>
          </view>
          <view class="ld-cell"><view class="ld-flip"></view></view>
          <view class="ld-cell ld-typing">
            <view class="ld-tdot"></view><view class="ld-tdot ld-d2"></view><view class="ld-tdot ld-d3"></view>
          </view>
        </view>
      </demo-case>
      <demo-case title="Progress" note="Indeterminate bar (a sliding segment) and a heartbeat." status="ok">
        <view class="ld-indet"><view class="ld-indet-bar"></view></view>
        <view class="ld-row"><text class="ld-heart">❤</text></view>
      </demo-case>
      <demo-case title="Skeleton shimmer" note="A gradient band slides over grey placeholders." status="ok">
        @for (i of [0, 1, 2]; track i) {
          <view class="ld-skel-row">
            <view class="ld-skel ld-skel-avatar"><view class="ld-shimmer"></view></view>
            <view class="col ld-skel-lines">
              <view class="ld-skel ld-skel-line"><view class="ld-shimmer"></view></view>
              <view class="ld-skel ld-skel-line ld-skel-short"><view class="ld-shimmer"></view></view>
            </view>
          </view>
        }
      </demo-case>
    </demo-page>
  `,
})
export class OtherLoadersDemo {}
