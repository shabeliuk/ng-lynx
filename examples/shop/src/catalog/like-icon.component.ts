import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

/**
 * A tap likes the product, with two ripples. `catchtap` keeps the tap from opening it too. The
 * card places the host (`class="like-icon"`), and the view inside fills it.
 */
@Component({
  selector: 'app-like-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  template: `
    <view class="like-button" (catchtap)="liked.set(!liked())" [accessibility-label]="liked() ? 'Unlike' : 'Like'">
      @if (liked()) {
        <view class="circle"></view>
        <view class="circle circleAfter"></view>
      }
      <text class="heart-love" [class.liked]="liked()">{{ liked() ? '♥' : '♡' }}</text>
    </view>
  `,
})
export class LikeIconComponent {
  readonly liked = signal(false);
}
