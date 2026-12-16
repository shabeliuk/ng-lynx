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
      <demo-case title="transform" note="translate + rotate + scale, three stops." status="test">
        <view class="lk-box lk-transform"></view>
      </demo-case>
      <demo-case title="text color" status="test">
        <text class="lk-text lk-text-color">color-opacity</text>
      </demo-case>
      <demo-case title="opacity + background-color" status="test">
        <view class="lk-box lk-opa-color"></view>
      </demo-case>
      <demo-case title="layout: width + height" status="test">
        <view class="lk-layout"></view>
      </demo-case>
      <demo-case title="border width + color" status="test">
        <view class="lk-bmp"></view>
      </demo-case>
      <demo-case title="Sparse stops" note="The @keyframes reference example: 0% blue/0, 30% opacity .3, 72% yellow, 100% red/1 — properties missing from a stop are interpolated." status="test">
        <view class="lk-box lk-sparse"></view>
      </demo-case>
      <demo-case title="margin + padding" note="The inner square moves because the outer's padding animates." status="test">
        <view class="lk-padding"><view class="lk-inner"></view></view>
      </demo-case>
      <demo-case title="left / top (absolute)" note="Position offsets of an absolutely positioned dot, around a square path." status="test">
        <view class="stage"><view class="lk-dot lk-position"></view></view>
      </demo-case>
      <demo-case title="flex-grow" note="Two siblings trade space." status="test">
        <view class="lk-flex-row">
          <view class="lk-flex-a"></view>
          <view class="lk-flex-b"></view>
        </view>
      </demo-case>
      <demo-case title="filter" note="blur() and grayscale() are in the animatable list." status="test">
        <view class="row">
          <view class="lk-box lk-blur"><text class="lk-emoji">🦊</text></view>
          <view class="lk-box lk-gray"><text class="lk-emoji">🌈</text></view>
        </view>
      </demo-case>
      <demo-case title="transform-origin" note="The same swing from the centre, from the top (a pendulum) and from the bottom-left corner." status="test">
        <view class="row lk-origin-row">
          <view class="lk-swing lk-origin-center"></view>
          <view class="lk-swing lk-origin-top"></view>
          <view class="lk-swing lk-origin-corner"></view>
        </view>
      </demo-case>
      <demo-case title="3D: rotateX / rotateY / perspective" note="A card flip and a coin spin." status="test">
        <view class="row lk-origin-row">
          <view class="lk-card3d"><text class="lk-emoji">🂡</text></view>
          <view class="lk-coin"><text class="lk-emoji">🪙</text></view>
        </view>
      </demo-case>
      <demo-case title="skew + translate %" note="skewX and a translate in percent of the element's own size." status="test">
        <view class="lk-box lk-skew"></view>
      </demo-case>
      <demo-case title="border-radius" note="Not in the documented list: does a square morph into a circle?" status="test">
        <view class="lk-box lk-radius"></view>
      </demo-case>
      <demo-case title="Several animations at once" note="animation: lk-spin 2s linear infinite, lk-pulse 700ms ease-in-out infinite alternate, lk-hue 3s infinite alternate." status="test">
        <view class="lk-box lk-multi"></view>
      </demo-case>
    </demo-page>
  `,
})
export class LynxKeyframesDemo {}
