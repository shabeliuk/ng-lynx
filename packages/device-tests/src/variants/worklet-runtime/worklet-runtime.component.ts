import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';
import { LynxSlider } from 'ng-lynx/forms';

/**
 * An app with no worklet of its own, built with `workletRuntime: true`: the runtime is in
 * its Main-Thread bundle, and `<lynx-slider>` drags there.
 */
@Component({
  selector: 'app-worklet-runtime',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, LYNX_ELEMENTS, LynxSlider],
  host: { class: 'app' },
  template: `
    <view class="page">
      <text class="title" [flatten]="false">Worklet runtime</text>
      <view class="slider-box" [flatten]="false" accessibility-label="Volume slider">
        <lynx-slider [min]="0" [max]="100" [step]="10" [(ngModel)]="volume" />
      </view>
      <text class="line" [flatten]="false">Volume: {{ volume() }}</text>
    </view>
  `,
})
export class WorkletRuntimeComponent {
  protected readonly volume = signal(50);
}
