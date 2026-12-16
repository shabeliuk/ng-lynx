import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LYNX_ELEMENTS, type LynxLayoutChangeEvent } from 'ng-lynx/elements';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';

const TEXT = 'The box is now open! Animating to the height of its content is the classic hard case: CSS cannot transition to height: auto. ';

/**
 * angular.dev "Animating Auto Height": `grid-template-rows: 0fr → 1fr` as written,
 * then two ways that need no auto value: the Lynx accordion's `max-height`, and
 * measuring the content with `(layoutchange)` and transitioning a real `height`.
 */
@Component({
  selector: 'a-auto-height',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase],
  template: `
    <demo-page title="Auto height" family="Angular">
      <demo-case title="As written: grid-template-rows 0fr → 1fr" note="display: grid with transition: grid-template-rows 1s, as the guide writes it. On iOS and Android the rows don't animate: the content appears and disappears at once, and the box keeps its space." status="no">
        <view class="toggle-btn" (tap)="a.set(!a())"><text class="toggle-btn-text">Toggle Open/Close</text></view>
        <view class="ah-container" [class.open]="a()">
          <view class="ah-content"><text class="ah-text">{{ text }}</text></view>
        </view>
      </demo-case>

      <demo-case title="max-height estimate" note="The Lynx accordion's way: transition max-height 0 → 400px. Simple, but the speed and the end are guesses." status="ok">
        <view class="toggle-btn" (tap)="b.set(!b())"><text class="toggle-btn-text">Toggle Open/Close</text></view>
        <view class="ah-max" [class.ah-max-open]="b()">
          <view class="ah-content-plain"><text class="ah-text">{{ text }}</text></view>
        </view>
      </demo-case>

      <demo-case title="Measured with (layoutchange)" note="The inner view reports its height; the outer transitions height from 0px to that many px. Exact, and it follows content changes." status="ok">
        <view class="row">
          <view class="toggle-btn" (tap)="c.set(!c())"><text class="toggle-btn-text">Toggle Open/Close</text></view>
          <view class="toggle-btn" (tap)="lines.set(lines() === 2 ? 6 : 2)"><text class="toggle-btn-text">{{ lines() }} lines</text></view>
        </view>
        <view class="ah-measured" [style.height]="(c() ? measured() : 0) + 'px'">
          <view class="ah-content-plain" (layoutchange)="onLayout($event)">
            <text class="ah-text">{{ textFor(lines()) }}</text>
          </view>
        </view>
        <text class="mono">measured {{ measured() }}px</text>
      </demo-case>
    </demo-page>
  `,
})
export class AngularAutoHeightDemo {
  protected readonly text = TEXT.repeat(2);
  protected readonly a = signal(true);
  protected readonly b = signal(true);
  protected readonly c = signal(true);
  protected readonly lines = signal(2);
  protected readonly measured = signal(0);

  protected textFor(lines: number): string {
    return TEXT.repeat(lines === 2 ? 1 : 4);
  }

  protected onLayout(event: LynxLayoutChangeEvent): void {
    this.measured.set(Math.ceil(event.detail.height));
  }
}
