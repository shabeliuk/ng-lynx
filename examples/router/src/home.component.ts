import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

/**
 * Content that waits: `@defer`, and an element that says when it's on screen
 * (docs/guide/visibility.md).
 *
 * An element with an `exposure-id` fires `uiappear` and `uidisappear`. `@defer (on interaction)`
 * waits for a tap on its placeholder, and `@defer (on viewport)` for its placeholder to scroll
 * into view.
 */
@Component({
  selector: 'app-home',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  host: { class: 'demo-body' },
  template: `
    <scroll-view class="demo-body" scroll-orientation="vertical">
      <view class="demo-card" exposure-id="home-card" (uiappear)="seen.set(true)" (uidisappear)="seen.set(false)">
        <text class="demo-heading">This card knows it's on screen</text>
        <text class="demo-text">Good for counting views, or starting a video only when someone can see it.</text>
        <text class="demo-status">On screen: {{ seen() ? 'yes' : 'no' }}</text>
      </view>

      @defer (on interaction) {
        <view class="demo-card loaded"><text class="demo-heading">Loaded by your tap</text></view>
      } @placeholder {
        <view class="demo-card"><text class="demo-heading">Tap to load this card</text></view>
      }

      <text class="demo-label">Scroll down. The last card loads when it comes into view.</text>
      <view class="space"><text class="demo-text">↓</text></view>
      @defer (on viewport) {
        <view class="demo-card loaded"><text class="demo-heading">Loaded by your scroll</text></view>
      } @placeholder {
        <view class="demo-card"><text class="demo-heading">Waiting to be seen</text></view>
      }
    </scroll-view>
  `,
})
export class HomeComponent {
  protected readonly seen = signal(false);
}
