import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { DemoShell, type DemoTab, startTab } from 'ng-lynx-example-kit';

import { BiometricsScreen } from './biometrics.component.js';
import { StorageScreen } from './storage.component.js';

const TABS = [
  { id: 'biometrics', label: 'Biometrics' },
  { id: 'storage', label: 'Secure storage' },
] as const satisfies readonly DemoTab[];

/** Confirm the person, and keep a secret: `ng-lynx-biometrics` and `ng-lynx-secure-storage`. */
@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DemoShell, BiometricsScreen, StorageScreen],
  template: `
    <demo-shell
      title="Device security"
      lead="Ask for a face or a finger, and keep a token where only this phone can read it."
      [tabs]="tabs"
      [(tab)]="tab"
    >
      @if (tab() === 'biometrics') {
        <app-biometrics class="demo-body" />
      } @else {
        <app-storage class="demo-body" />
      }
    </demo-shell>
  `,
})
export class AppComponent {
  protected readonly tabs = TABS;
  protected readonly tab = signal(startTab(TABS));
}
