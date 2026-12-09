import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { LYNX_ELEMENTS, type LynxEvent } from 'ng-lynx/elements';

import { BackButtonComponent } from '../../shared/back-button.component.js';

/**
 * `<scroll-coordinator>`: scrolling the rows collapses the header under the toolbar
 * before the rows themselves move.
 */
@Component({
  selector: 'app-coordinator',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackButtonComponent, LYNX_ELEMENTS],
  template: `
    <view class="page">
      <app-back-button></app-back-button>
      <text class="line" [flatten]="false">Header {{ collapsed() ? 'collapsed' : 'open' }}</text>
      <scroll-coordinator class="coordinator" (offset)="onOffset($event)">
        <scroll-coordinator-toolbar class="coordinator-toolbar">
          <text class="line" [flatten]="false">Toolbar stays</text>
        </scroll-coordinator-toolbar>
        <scroll-coordinator-header class="coordinator-header">
          <text class="line" [flatten]="false">Tall header</text>
        </scroll-coordinator-header>
        <scroll-coordinator-slot class="coordinator-slot">
          <!-- Inside the slot: the engine takes only header, slot and toolbar as its own children. -->
          <scroll-coordinator-slot-drag class="coordinator-drag">
            <text class="line" [flatten]="false">Drag strip</text>
          </scroll-coordinator-slot-drag>
          <scroll-view class="coordinator-scroll" scroll-orientation="vertical" enable-new-nested="true">
            @for (row of rows; track row) {
              <text class="coordinator-row" [flatten]="false">Slot row {{ row }}</text>
            }
          </scroll-view>
        </scroll-coordinator-slot>
      </scroll-coordinator>
    </view>
  `,
})
export class CoordinatorComponent {
  protected readonly rows = Array.from({ length: 30 }, (_, index) => index + 1);
  protected readonly collapsed = signal(false);

  protected onOffset(event: LynxEvent<unknown>): void {
    this.collapsed.set((event.detail as { offset: number }).offset > 40);
  }
}
