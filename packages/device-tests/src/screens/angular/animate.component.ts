import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LynxMainThread } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { BackButtonComponent } from '../../shared/back-button.component.js';
import { cancelledTween, fade, tween } from '../../worklets.js';

/**
 * Animations that run on the Main Thread: `lynxAnimate` fading the tapped box, `lynxTween`
 * handing out a value each frame (one runs to its end, one is cancelled), and a worklet
 * registered under a name of its own and bound by that name.
 */
@Component({
  selector: 'app-animate',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackButtonComponent, LYNX_ELEMENTS, LynxMainThread],
  template: `
    <view class="page">
      <app-back-button></app-back-button>
      <text class="title" [flatten]="false">Animate</text>
      <view class="button" [flatten]="false" accessibility-label="Fade box" [lynxMainThread]="{ tap: fade }" (mainThreadCallback)="fadeReport.set(str($event))">
        <text class="button-label">Fade box</text>
      </view>
      <text class="line" [flatten]="false">Fade: {{ fadeReport() }}</text>
      <view class="button" [flatten]="false" accessibility-label="Run tween" [lynxMainThread]="{ tap: tween }" (mainThreadCallback)="tweenReport.set(str($event))">
        <text class="button-label">Run tween</text>
      </view>
      <text class="line" [flatten]="false">Tween: {{ tweenReport() }}</text>
      <view class="button" [flatten]="false" accessibility-label="Cancel tween" [lynxMainThread]="{ tap: cancelledTween }" (mainThreadCallback)="cancelReport.set(str($event))">
        <text class="button-label">Cancel tween</text>
      </view>
      <text class="line" [flatten]="false">Cancel: {{ cancelReport() }}</text>
      <view class="button" [flatten]="false" accessibility-label="Tap by name" [lynxMainThread]="{ tap: 'registeredTap' }" (mainThreadCallback)="nameReport.set(str($event))">
        <text class="button-label">Tap by name</text>
      </view>
      <text class="line" [flatten]="false">Named: {{ nameReport() }}</text>
    </view>
  `,
})
export class AnimateComponent {
  protected readonly fade = fade;
  protected readonly tween = tween;
  protected readonly cancelledTween = cancelledTween;
  protected readonly fadeReport = signal('none');
  protected readonly tweenReport = signal('none');
  protected readonly cancelReport = signal('none');
  protected readonly nameReport = signal('none');

  protected str(value: unknown): string {
    return String(value);
  }
}
