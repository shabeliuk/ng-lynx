import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { DemoShell, type DemoTab, startTab } from 'ng-lynx-example-kit';

import { ContactsScreen } from './contacts/contacts.component.js';
import { PricesScreen } from './prices/prices.component.js';
import { WindowedScreen } from './windowed/windowed.component.js';

const TABS = [
  { id: 'prices', label: 'Live prices' },
  { id: 'contacts', label: 'Contacts' },
  { id: 'windowed', label: 'Windowed' },
] as const satisfies readonly DemoTab[];

/** Long lists, from the one to start with to the one with the most control. */
@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DemoShell, PricesScreen, ContactsScreen, WindowedScreen],
  template: `
    <demo-shell
      title="Long lists"
      lead="Scrolling is the UI thread's job, so it stays smooth while Angular updates, sorts and searches the rows."
      [tabs]="tabs"
      [(tab)]="tab"
    >
      @switch (tab()) {
        @case ('prices') {
          <app-prices class="demo-body" />
        }
        @case ('contacts') {
          <app-contacts class="demo-body" />
        }
        @case ('windowed') {
          <app-windowed class="demo-body" />
        }
      }
    </demo-shell>
  `,
})
export class AppComponent {
  protected readonly tabs = TABS;
  protected readonly tab = signal(startTab(TABS));
}
