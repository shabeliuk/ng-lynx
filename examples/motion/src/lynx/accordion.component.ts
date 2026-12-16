import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { DemoCase } from '../shared/demo-case.component.js';
import { DemoPage } from '../shared/demo-page.component.js';

/**
 * lynx-examples `transition_toggle`: an accordion whose content animates
 * `max-height` from 14px to an estimated 200px (CSS can't transition to `auto`),
 * the chevron rotates 180°, and the header's background fades.
 */
@Component({
  selector: 'l-accordion',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'fill' },
  imports: [LYNX_ELEMENTS, DemoPage, DemoCase],
  template: `
    <demo-page title="Accordion" family="Lynx">
      <demo-case title="transition_toggle" note="max-height 2s linear (estimated 200px), chevron transform 0.5s, header background-color 0.5s." status="test">
        <view class="la-accordion">
          @for (item of items; track item.title; let i = $index) {
            <view class="la-item" [class.la-active]="open()[i]">
              <view class="la-header" (tap)="toggle(i)">
                <text class="la-title">{{ item.title }}</text>
                <text class="la-icon" [class.la-rotate]="open()[i]">▼</text>
              </view>
              <view class="la-content" [class.la-content-open]="open()[i]">
                <text class="la-text">{{ item.content }}</text>
              </view>
            </view>
          }
        </view>
      </demo-case>
      <demo-case title="Why max-height" note="The estimate sets the speed: content shorter than 200px finishes early and then sits still while the transition keeps running; longer content is cut. Angular's grid 0fr→1fr trick is on the Angular 'Auto height' screen." status="test">
        <text class="label">Item 1 has ~3 lines (fast close lag), Item 3 has 12 lines (cut at 200px).</text>
      </demo-case>
    </demo-page>
  `,
})
export class LynxAccordionDemo {
  protected readonly items = [
    { title: 'Item 1', content: 'This is the content of item 1. '.repeat(4) },
    { title: 'Item 2', content: 'This is the content of item 2. '.repeat(10) },
    { title: 'Item 3', content: 'This is the content of item 3. '.repeat(24) },
  ];
  protected readonly open = signal([false, false, false]);

  protected toggle(i: number): void {
    this.open.update((open) => open.map((value, at) => (at === i ? !value : value)));
  }
}
