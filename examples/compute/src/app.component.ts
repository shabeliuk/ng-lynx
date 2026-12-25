import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { DemoShell, type DemoTab, startTab } from 'ng-lynx-example-kit';

import { LifeScreen } from './life/life.component.js';
import { SkeletonScreen } from './skeleton/skeleton.component.js';
import { WaterScreen } from './water/water.component.js';

const TABS = [
  { id: 'water', label: 'Water' },
  { id: 'skeleton', label: '3D skeleton' },
  { id: 'life', label: 'Game of Life' },
] as const satisfies readonly DemoTab[];

/** Work a UI thread shouldn't do: three.js and WebAssembly, on the Background Thread. */
@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DemoShell, WaterScreen, SkeletonScreen, LifeScreen],
  template: `
    <demo-shell
      title="Heavy computing"
      lead="three.js and WebAssembly work out every frame on the Background Thread. The UI thread only moves native views."
      [tabs]="tabs"
      [(tab)]="tab"
    >
      @switch (tab()) {
        @case ('water') {
          <app-water class="demo-body" />
        }
        @case ('skeleton') {
          <app-skeleton class="demo-body" />
        }
        @case ('life') {
          <app-life class="demo-body" />
        }
      }
    </demo-shell>
  `,
})
export class AppComponent {
  protected readonly tabs = TABS;
  protected readonly tab = signal(startTab(TABS));
}
