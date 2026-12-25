import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { DemoShell, type DemoTab, startTab } from 'ng-lynx-example-kit';

import { ResponsiveScreen } from './responsive/responsive.component.js';
import { SassScreen } from './sass/sass.component.js';
import { TailwindScreen } from './tailwind/tailwind.component.js';

const TABS = [
  { id: 'sass', label: 'Sass' },
  { id: 'tailwind', label: 'Tailwind' },
  { id: 'responsive', label: 'Responsive' },
] as const satisfies readonly DemoTab[];

/** Three ways to style: Sass, Tailwind, and layouts that follow the screen. */
@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DemoShell, SassScreen, TailwindScreen, ResponsiveScreen],
  template: `
    <demo-shell
      title="Styling"
      lead="Your Sass and Tailwind become native styles when the app is built."
      [tabs]="tabs"
      [(tab)]="tab"
    >
      @switch (tab()) {
        @case ('sass') {
          <app-sass class="demo-body" />
        }
        @case ('tailwind') {
          <app-tailwind class="demo-body" />
        }
        @case ('responsive') {
          <app-responsive class="demo-body" />
        }
      }
    </demo-shell>
  `,
})
export class AppComponent {
  protected readonly tabs = TABS;
  protected readonly tab = signal(startTab(TABS));
}
