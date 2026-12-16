import { ChangeDetectionStrategy, Component } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';

/**
 * lynx-examples `keyframe_animation` (the first five), then the rest of the
 * animatable-property list from the `@keyframes` reference, each as its own case.
 * All run `3s ease infinite alternate` unless noted.
 */
@Component({
  selector: 'l-keyframes',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase],
  template: `
    <demo-page title="@keyframes" family="Lynx">
      <demo-case title="transform" note="translate + rotate + scale, three stops." status="ok">
        <view class="lk-box lk-transform"></view>
      </demo-case>
      <demo-case title="text color" status="ok">
        <text class="lk-text lk-text-color">color-opacity</text>
      </demo-case>
      <demo-case title="opacity + background-color" status="ok">
        <view class="lk-box lk-opa-color"></view>
      </demo-case>
      <demo-case title="layout: width + height" status="ok">
        <view class="lk-layout"></view>
      </demo-case>
      <demo-case title="border width + color" status="test">
        <view class="lk-bmp"></view>
      </demo-case>
      <demo-case title="Sparse stops" note="The @keyframes reference example: 0% blue/0, 30% opacity .3, 72% yellow, 100% red/1 — properties missing from a stop are interpolated." status="ok">
        <view class="lk-box lk-sparse"></view>
      </demo-case>
      <demo-case title="margin + padding" note="The inner square moves because the outer's padding animates." status="ok">
        <view class="lk-padding"><view class="lk-inner"></view></view>
      </demo-case>
      <demo-case title="left / top (absolute)" note="Position offsets of an absolutely positioned dot, around a square path." status="ok">
        <view class="stage"><view class="lk-dot lk-position"></view></view>
      </demo-case>
      <demo-case title="flex-grow" note="Two siblings trade space." status="ok">
        <view class="lk-flex-row">
          <view class="lk-flex-a"></view>
          <view class="lk-flex-b"></view>
        </view>
      </demo-case>
      <demo-case title="filter" note="blur() and grayscale() in @keyframes don't animate on iOS or Android (the boxes stay sharp and coloured). A static filter does render: the third box." status="partial">
        <view class="row">
          <view class="lk-box lk-blur"><text class="lk-emoji">🦊</text></view>
          <view class="lk-box lk-gray"><text class="lk-emoji">🌈</text></view>
          <view class="lk-box lk-blur-static"><text class="lk-emoji">🦊</text></view>
        </view>
        <text class="label">Third box: a static filter: blur(6px), no animation.</text>
      </demo-case>
      <demo-case title="transform-origin" note="The same swing from the centre, from the top (a pendulum) and from the bottom-left corner." status="ok">
        <view class="row lk-origin-row">
          <view class="lk-swing lk-origin-center"></view>
          <view class="lk-swing lk-origin-top"></view>
          <view class="lk-swing lk-origin-corner"></view>
        </view>
      </demo-case>
      <demo-case title="3D: rotateX / rotateY / perspective" note="rotateX and rotateY animate on both platforms. transform: perspective(400px) rotateY(...) freezes the whole animation (top-left card); use the perspective property on the element instead (bottom-right card)." status="partial">
        <view class="row lk-origin-row">
          <view class="lk-card3d"><text class="lk-emoji">🂡</text></view>
          <view class="lk-coin"><text class="lk-emoji">🪙</text></view>
        </view>
        <view class="row lk-origin-row">
          <view class="lk-card3d lk-flip-plain"><text class="lk-emoji">🂡</text></view>
          <view class="lk-card3d lk-flip-prop"><text class="lk-emoji">🂡</text></view>
        </view>
        <text class="label">Second row: rotateY with no perspective(), and with the perspective property instead.</text>
      </demo-case>
      <demo-case title="skew + translate %" note="skewX and a translate in percent of the element's own size." status="ok">
        <view class="lk-box lk-skew"></view>
      </demo-case>
      <demo-case title="border-radius" note="Not in the animatable list, and it doesn't animate on iOS or Android: the square stays square." status="no">
        <view class="lk-box lk-radius"></view>
      </demo-case>
      <demo-case title="Several animations at once" note="animation: lk-spin 2s linear infinite, lk-pulse 700ms ease-in-out infinite alternate, lk-hue 3s infinite alternate." status="ok">
        <view class="lk-box lk-multi"></view>
      </demo-case>
    </demo-page>
  `,
})
export class LynxKeyframesDemo {}
