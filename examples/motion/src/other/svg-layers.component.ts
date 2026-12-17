import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';
import { BALLOON, CLOUD, SUN_CORE, SUN_RAYS, WINDMILL_BLADES, WINDMILL_TOWER } from './svg-art.js';

/**
 * Layered SVG: each moving part is its own `<svg>`, positioned and animated as a
 * view with CSS — the "cut-out animation" way, and what makes SVG move on Lynx
 * where SMIL inside an SVG doesn't (see RESEARCH.md).
 */
@Component({
  selector: 'o-svg-layers',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase],
  template: `
    <demo-page title="Layered SVG" family="Other">
      <demo-case title="Windmill" note="Static tower; the blades are a second <svg> spinning with @keyframes rotate around its centre." status="ok">
        <view class="osl-scene">
          <view class="osl-windmill">
            <svg class="osl-tower" [content]="tower"></svg>
            <svg class="osl-blades" [class.osl-fast]="fast()" [content]="blades"></svg>
          </view>
          <view class="btn osl-btn" (tap)="fast.set(!fast())"><text class="btn-label">{{ fast() ? 'Calm' : 'Windy' }}</text></view>
        </view>
      </demo-case>

      <demo-case title="Sun with rays" note="Rays rotate slowly, the face bobs, the halo pulses: three layers, three animations." status="ok">
        <view class="osl-scene osl-sky">
          <view class="osl-sun">
            <view class="osl-halo"></view>
            <svg class="osl-rays" [content]="rays"></svg>
            <svg class="osl-core" [content]="core"></svg>
          </view>
        </view>
      </demo-case>

      <demo-case title="Drifting clouds and a balloon" note="Clouds loop across at different speeds (depth); the balloon floats on a sine-ish keyframe path while swaying." status="ok">
        <view class="osl-scene osl-sky">
          <svg class="osl-cloud osl-cloud1" [content]="cloud"></svg>
          <svg class="osl-cloud osl-cloud2" [content]="cloud"></svg>
          <svg class="osl-cloud osl-cloud3" [content]="cloud"></svg>
          <svg class="osl-balloon" [content]="balloon"></svg>
        </view>
      </demo-case>

      <demo-case title="Swap a picture: content changes" note="Tap to change the SVG's content string: the picture is replaced, not tweened (no morph). The old picture goes at once and the new one fades in." status="ok">
        <view class="osl-swap" (tap)="swap()">
          @for (k of [which()]; track k) {
            <svg class="osl-swap-svg osl-swap-in" [content]="k === 0 ? core : balloon"></svg>
          }
        </view>
      </demo-case>
    </demo-page>
  `,
})
export class OtherSvgLayersDemo {
  protected readonly tower = WINDMILL_TOWER;
  protected readonly blades = WINDMILL_BLADES;
  protected readonly rays = SUN_RAYS;
  protected readonly core = SUN_CORE;
  protected readonly cloud = CLOUD;
  protected readonly balloon = BALLOON;
  protected readonly fast = signal(false);
  protected readonly which = signal(0);

  protected swap(): void {
    this.which.update((w) => 1 - w);
  }
}
