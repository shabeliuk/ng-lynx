import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { DemoShell, type DemoTab, startTab } from 'ng-lynx-example-kit';

import { ContainersScreen } from './containers/containers.component.js';
import { GraphicsScreen } from './graphics/graphics.component.js';
import { MediaScreen } from './media/media.component.js';
import { WebScreen } from './web/web.component.js';

const TABS = [
  { id: 'graphics', label: 'Graphics' },
  { id: 'containers', label: 'Containers' },
  { id: 'media', label: 'Media' },
  { id: 'web', label: 'Web page' },
] as const satisfies readonly DemoTab[];

/** Lynx's built-in elements, typed for Angular by `ng-lynx/elements`. */
@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DemoShell, GraphicsScreen, ContainersScreen, MediaScreen, WebScreen],
  template: `
    <demo-shell
      title="Native elements"
      lead="Built into the engine and typed for Angular templates. No plugins, no native code of your own."
      [tabs]="tabs"
      [(tab)]="tab"
    >
      @switch (tab()) {
        @case ('graphics') {
          <app-graphics class="demo-body" />
        }
        @case ('containers') {
          <app-containers class="demo-body" />
        }
        @case ('media') {
          <app-media class="demo-body" />
        }
        @case ('web') {
          <app-web class="demo-body" />
        }
      }
    </demo-shell>
  `,
})
export class AppComponent {
  protected readonly tabs = TABS;
  protected readonly tab = signal(startTab(TABS));
}
