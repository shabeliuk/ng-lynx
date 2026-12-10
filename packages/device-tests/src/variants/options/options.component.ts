import { ChangeDetectionStrategy, Component, type ElementRef, signal, viewChild } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { measure, sleep } from '../measure.js';

/**
 * The build options with no other way to show: `defaultDisplayLinear: false` (a row with no
 * `display` lays out as flex, so its cells sit side by side), `customCSSInheritanceList`
 * (only `direction` is listed, so a parent's font size stops there), `enableCSSInvalidation` (a
 * descendant rule follows a class on its ancestor) and `enableAccessibilityElement` (a
 * labelled button is still found by its label). Each result is read off the laid-out
 * elements.
 */
@Component({
  selector: 'app-options',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  host: { class: 'app' },
  template: `
    <view class="page">
      <text class="title" [flatten]="false">Options</text>
      <view class="options-row" [flatten]="false">
        <view #first class="options-cell" [flatten]="false"></view>
        <view #second class="options-cell" [flatten]="false"></view>
      </view>
      <text class="line" [flatten]="false">Side by side: {{ sideBySide() }}</text>
      <view class="options-font" [flatten]="false"><text #plain [flatten]="false">Plain text</text></view>
      <text class="line" [flatten]="false">Font size inherited: {{ inherited() }}</text>
      <view class="options-box" [class.options-on]="on()" [flatten]="false"><view #item class="options-item" [flatten]="false"></view></view>
      <view class="button" [flatten]="false" accessibility-label="Turn class on" (tap)="turnOn()">
        <text class="button-label">Turn class on</text>
      </view>
      <text class="line" [flatten]="false">Invalidation: {{ invalidation() }}</text>
    </view>
  `,
})
export class OptionsComponent {
  private readonly first = viewChild.required<ElementRef>('first');
  private readonly second = viewChild.required<ElementRef>('second');
  private readonly plain = viewChild.required<ElementRef>('plain');
  private readonly item = viewChild.required<ElementRef>('item');
  protected readonly on = signal(false);
  protected readonly sideBySide = signal('measuring');
  protected readonly inherited = signal('measuring');
  protected readonly invalidation = signal('not turned on');

  constructor() {
    void this.measureStatic();
  }

  private async measureStatic(): Promise<void> {
    await sleep(500);
    const [a, b] = await Promise.all([measure(this.first()), measure(this.second())]);
    this.sideBySide.set(b.left > a.left && Math.abs(b.top - a.top) < 1 ? 'yes' : `no (${a.left},${a.top} and ${b.left},${b.top})`);
    const text = await measure(this.plain());
    this.inherited.set(text.height > 30 ? 'yes' : `no (height ${text.height})`);
  }

  protected async turnOn(): Promise<void> {
    const before = (await measure(this.item())).width;
    this.on.set(true);
    await sleep(500);
    const after = (await measure(this.item())).width;
    this.invalidation.set(after > before * 2 ? 'followed' : `stuck (${before} to ${after})`);
  }
}
