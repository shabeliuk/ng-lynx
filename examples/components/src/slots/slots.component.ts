import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { CardComponent } from './card.component.js';

/**
 * Two `<app-card>` instances projecting different content into the same
 * named + default slots — including a `(tap)` handler bound on a node that
 * lives in the *consumer's* template but renders inside the card's body, to
 * prove events on projected content reach the consumer's own handler.
 */
@Component({
  selector: 'app-slots',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardComponent, LYNX_ELEMENTS],
  template: `
    <view class="demo-body">
      <text class="demo-label">One card component, filled twice. The button is written here and rendered inside the card.</text>

      <app-card class="profile">
        <text header class="demo-heading">Profile</text>
        <text class="demo-value">Ada Lovelace</text>
        <text class="demo-text">Engineer</text>
      </app-card>

      <app-card class="actions">
        <text header class="demo-heading">Counter</text>
        <text class="demo-value">Tapped {{ count() }} times</text>
        <view class="demo-button" (tap)="inc()"><text class="demo-button-label">Tap me</text></view>
      </app-card>
    </view>
  `,
})
export class SlotsScreen {
  readonly count = signal(0);
  inc(): void {
    this.count.update((n) => n + 1);
  }
}
