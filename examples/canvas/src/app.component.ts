import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { DemoShell, type DemoTab, startTab } from 'ng-lynx-example-kit';

import { RobotScreen } from './robot/robot.component.js';
import { RunnerScreen } from './runner/runner.component.js';
import { ShapesScreen } from './shapes/shapes.component.js';

const TABS = [
  { id: 'robot', label: '3D model' },
  { id: 'shapes', label: 'Shapes' },
  { id: 'runner', label: 'Runner' },
] as const satisfies readonly DemoTab[];

/** three.js with its own WebGL renderer, on the Background Thread. Needs a host app. */
@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DemoShell, RobotScreen, ShapesScreen, RunnerScreen],
  template: `
    <demo-shell
      title="Canvas and 3D"
      lead="three.js draws with WebGL2 from the Background Thread, so scrolling never waits for a frame."
      [tabs]="tabs"
      [(tab)]="tab"
    >
      @switch (tab()) {
        @case ('robot') {
          <app-robot class="demo-body" />
        }
        @case ('shapes') {
          <app-shapes class="demo-body" />
        }
        @case ('runner') {
          <app-runner class="demo-body" />
        }
      }
    </demo-shell>
  `,
})
export class AppComponent {
  protected readonly tabs = TABS;
  protected readonly tab = signal(startTab(TABS));
}
