import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { DemoShell, type DemoTab, startTab } from 'ng-lynx-example-kit';

import { HotSwapScreen } from './hot-swap/hot-swap.component.js';
import { RemoteHostScreen } from './remote/remote-host.component.js';
import { SlotsScreen } from './slots/slots.component.js';

const TABS = [
  { id: 'slots', label: 'Slots' },
  { id: 'remote', label: 'Loaded later' },
  { id: 'hot-swap', label: 'Hot swap' },
] as const satisfies readonly DemoTab[];

/** What a component can do beyond rendering: slots, a bundle of its own, and hot swap. */
@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DemoShell, SlotsScreen, RemoteHostScreen, HotSwapScreen],
  template: `
    <demo-shell
      title="Components"
      lead="Content slots, a component loaded from another bundle at run time, and an edit that keeps your state."
      [tabs]="tabs"
      [(tab)]="tab"
    >
      @switch (tab()) {
        @case ('slots') {
          <app-slots class="demo-body" />
        }
        @case ('remote') {
          <app-remote-host class="demo-body" />
        }
        @case ('hot-swap') {
          <app-hot-swap class="demo-body" />
        }
      }
    </demo-shell>
  `,
})
export class AppComponent {
  protected readonly tabs = TABS;
  protected readonly tab = signal(startTab(TABS));
}
