import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { BackButtonComponent } from '../../shared/back-button.component.js';

/**
 * The event name forms of docs/guide/events.md: `.self`, `catch`, `capture-bind` and `global-bind`. Each
 * box counts what reaches it; a handler on a box says which of the three nested ones fired.
 */
@Component({
  selector: 'app-events',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackButtonComponent, LYNX_ELEMENTS],
  // Three boxes and their lines outgrow the CI emulator's screen: the page scrolls.
  host: { class: 'fill' },
  template: `
    <scroll-view class="fill" scroll-orientation="vertical">
    <view class="page">
      <app-back-button></app-back-button>
      <text class="title" [flatten]="false">Events</text>
      <view class="events-self" [flatten]="false" accessibility-label="Self area" (tap.self)="selfTaps.set(selfTaps() + 1)">
        <view class="events-inner" [flatten]="false" accessibility-label="Inside self"></view>
      </view>
      <text class="line" [flatten]="false">Self taps: {{ selfTaps() }}</text>
      <view class="events-self" [flatten]="false" (tap)="outerTaps.set(outerTaps() + 1)">
        <view class="events-inner" [flatten]="false" accessibility-label="Caught" (catchtap)="caught.set(caught() + 1)"></view>
      </view>
      <text class="line" [flatten]="false">Caught: {{ caught() }}, outer: {{ outerTaps() }}</text>
      <view class="events-self" [flatten]="false" (capture-bindtap)="record('capture')">
        <view class="events-self" [flatten]="false" (tap)="record('outer')">
          <view class="events-inner" [flatten]="false" accessibility-label="Ordered" (tap)="record('inner')"></view>
        </view>
      </view>
      <text class="line" [flatten]="false">Order: {{ order().join(', ') || 'none' }}</text>
      <view class="button" [flatten]="false" accessibility-label="Reset order" (tap)="order.set([])">
        <text class="button-label">Reset order</text>
      </view>
      <view class="events-global" [flatten]="false" (global-bindtap)="anywhere.set(anywhere() + 1)"></view>
      <text class="line" [flatten]="false">Anywhere: {{ anywhere() > 0 ? 'seen' : 'none' }}</text>
    </view>
    </scroll-view>
  `,
})
export class EventsComponent {
  protected readonly selfTaps = signal(0);
  protected readonly caught = signal(0);
  protected readonly outerTaps = signal(0);
  protected readonly order = signal<string[]>([]);
  protected readonly anywhere = signal(0);

  protected record(who: string): void {
    this.order.update((all) => [...all, who]);
  }
}
