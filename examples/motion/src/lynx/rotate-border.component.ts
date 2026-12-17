import { ChangeDetectionStrategy, Component } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';

/**
 * lynx-examples `keyframe_rotate`: a 200% square of four gradient quadrants spins
 * behind a white panel inset by 6px, inside a container that clips to its rounded
 * corners — the classic "animated gradient border".
 */
@Component({
  selector: 'l-rotate-border',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase],
  template: `
    <demo-page title="Rotating border" family="Lynx">
      <demo-case title="keyframe_rotate" note="rotate 4s linear infinite behind, opacityChange 3s infinite alternate on the panel; overflow hidden + clip-radius." status="ok">
        <view class="lr-container" clip-radius="true">
          <view class="lr-border">
            <view class="lr-before"></view>
            <view class="lr-after"></view>
          </view>
        </view>
      </demo-case>
      <demo-case title="A glowing button" note="The same trick, small. Lynx doesn't size an absolute box from left + right / top + bottom, so the inner face has an explicit width and height." status="ok">
        <view class="lr-button" clip-radius="true">
          <view class="lr-button-spin"></view>
          <view class="lr-button-face"><text class="lr-button-text">Get started</text></view>
        </view>
      </demo-case>
    </demo-page>
  `,
})
export class LynxRotateBorderDemo {}
