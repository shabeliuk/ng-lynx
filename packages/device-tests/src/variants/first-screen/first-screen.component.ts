import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

/** Whatever it renders first is what `ng-lynx-capture` records, so nothing here may vary. */
@Component({
  selector: 'app-first-screen',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS],
  host: { class: 'app' },
  template: `
    <view class="page">
      <text class="title" [flatten]="false">First screen</text>
      <text class="line" [flatten]="false">Count: {{ count() }}</text>
      <view class="button" [flatten]="false" accessibility-label="Add one" (tap)="count.set(count() + 1)">
        <text class="button-label">Add one</text>
      </view>
    </view>
  `,
})
export class FirstScreenComponent {
  protected readonly count = signal(0);
}
