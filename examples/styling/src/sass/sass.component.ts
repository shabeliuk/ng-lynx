import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

/**
 * Everything here is styled by `styles.scss`. Its nesting, variables, mixins and color functions
 * are plain CSS by the time Lynx reads it, so all of Sass works.
 */
@Component({
  selector: 'app-sass',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  template: `
    <view class="demo-body sass">
      <view class="card">
        <text class="card-title">Styled with Sass</text>
        <text class="card-body">Nesting, variables, mixins and color functions become plain CSS when the app is built. This light blue and this green are both worked out by Sass.</text>
      </view>

      <view class="pill" (tap)="taps.set(taps() + 1)">
        <text class="pill-label">Tapped {{ taps() }}×</text>
      </view>

      <!-- The tap changes a class on this view only. The rules .switch-on .switch-knob and
           .switch-on .switch-label restyle what's inside it. -->
      <view class="switch" [class.switch-on]="on()" (tap)="on.set(!on())">
        <view class="switch-knob"></view>
        <text class="switch-label">{{ on() ? 'On' : 'Off' }}: colored by its parent's class</text>
      </view>
    </view>
  `,
})
export class SassScreen {
  readonly taps = signal(0);
  readonly on = signal(true);
}
