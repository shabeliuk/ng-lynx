import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { BackButtonComponent } from '../../shared/back-button.component.js';

/**
 * One swatch per group of CSS properties the Lynx CSS reference lists and docs/guide/styling.md hadn't
 * run: grid, relative and linear layout, mask, clip-path, filter, text stroke, auto font
 * size, font variations, logical and per-corner properties, perspective, a bound vendor
 * property, a custom property, and a media query. The engine draws them, so the flow
 * photographs each page and run.mjs compares the pictures with the saved ones: what each
 * drew is written down in docs/guide/styling.md, "Which properties draw".
 *
 * Pages, not a scroller: a swipe stops somewhere else on each run, and the pictures have
 * to line up. Each page fits CI's 320x640 screen.
 */
@Component({
  selector: 'app-css',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackButtonComponent, LYNX_ELEMENTS],
  template: `
    <view class="page">
      <view class="button-row">
        <app-back-button class="button-half"></app-back-button>
        <view class="button button-half" [flatten]="false" accessibility-label="Next swatches" (tap)="next()">
          <text class="button-label">Next swatches</text>
        </view>
      </view>
      <text class="title" [flatten]="false">CSS {{ page() }} of 5</text>
      @switch (page()) {
        <!-- 1: layout -->
        @case (1) {
          <view class="css-row"><text class="css-label">grid: 3 columns, the orange cell spans 2</text>
            <view class="css-grid">
            <view class="css-grid-wide"></view><view class="css-grid-cell"></view>
            <view class="css-grid-cell"></view><view class="css-grid-cell"></view><view class="css-grid-cell"></view>
            </view></view>
          <view class="css-row"><text class="css-label">relative layout: orange right of blue</text>
            <view class="css-rel"><view class="css-rel-a"></view><view class="css-rel-b"></view></view></view>
          <view class="css-row"><text class="css-label">linear layout: weights 1 : 2</text>
            <view class="css-linear"><view class="css-linear-1"></view><view class="css-linear-2"></view></view></view>
          <view class="css-row"><text class="css-label">aspect-ratio 2: 80 x 40</text><view class="css-aspect"></view></view>
        }
        <!-- 2: effects -->
        @case (2) {
          <view class="css-row"><text class="css-label">mask-image: fades to the right</text><view class="css-mask"></view></view>
          <view class="css-row"><text class="css-label">clip-path: a circle</text><view class="css-clip"></view></view>
          <view class="css-row"><text class="css-label">filter: grayscale (grey, not orange)</text><view class="css-filter"></view></view>
          <view class="css-row"><text class="css-label">filter: blur</text><view class="css-blur"></view></view>
        }
        <!-- 3: text -->
        @case (3) {
          <view class="css-row"><text class="css-label">text-stroke</text><text class="css-stroke">Stroke</text></view>
          <view class="css-row"><text class="css-label">-x-auto-font-size</text><text class="css-autosize">Auto size text that is long</text></view>
          <view class="css-row"><text class="css-label">font-variation-settings</text><text class="css-fvs">Variable weight</text></view>
          <view class="css-row"><text class="css-label">bound vendor property: [style.-x-handle-color]</text>
            <input class="css-input" [style.-x-handle-color]="'#e76f51'" value="Handle colour" /></view>
        }
        <!-- 4: boxes -->
        @case (4) {
          <view class="css-row"><text class="css-label">margin-inline-start: 24px</text><view class="css-logical"></view></view>
          <view class="css-row"><text class="css-label">border-start-start / end-end radius</text><view class="css-radius"></view></view>
          <view class="css-row"><text class="css-label">perspective + rotateY</text><view class="css-perspective"><view class="css-persp-child"></view></view></view>
          <view class="css-row"><text class="css-label">background-image: linear-gradient</text><view class="css-gradient"></view></view>
          <view class="css-row"><text class="css-label">box-shadow</text><view class="css-shadow"></view></view>
        }
        <!-- 5: selectors -->
        @case (5) {
          <view class="css-row"><text class="css-label">custom property: green</text><view class="css-var"></view></view>
          <view class="css-row"><text class="css-label">descendant selector: green</text><view class="css-scope"><view class="css-scope-child"></view></view></view>
          <view class="css-row"><text class="css-label">@media (min-width: 200px): green</text><view class="css-media"></view></view>
        }
      }
    </view>
  `,
})
export class CssComponent {
  protected readonly page = signal(1);

  protected next(): void {
    this.page.update((page) => (page % 5) + 1);
  }
}
