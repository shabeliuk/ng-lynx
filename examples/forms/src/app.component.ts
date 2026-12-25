import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { DemoShell, type DemoTab, startTab } from 'ng-lynx-example-kit';

import { KeyboardScreen } from './keyboard/keyboard.component.js';
import { SignUpScreen } from './sign-up/sign-up.component.js';
import { ThemeScreen } from './theme/theme.component.js';

const TABS = [
  { id: 'signup', label: 'Sign up' },
  { id: 'keyboard', label: 'Keyboard' },
  { id: 'theme', label: 'Themes' },
] as const satisfies readonly DemoTab[];

/** Angular's forms and Lynx's inputs: the reactive kind, the small kind, and how they look. */
@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DemoShell, SignUpScreen, KeyboardScreen, ThemeScreen],
  template: `
    <demo-shell
      title="Forms"
      lead="Reactive forms, ngModel and validation work as you know them, on native inputs."
      [tabs]="tabs"
      [(tab)]="tab"
    >
      @switch (tab()) {
        @case ('signup') {
          <app-sign-up class="demo-body" />
        }
        @case ('keyboard') {
          <app-keyboard class="demo-body" />
        }
        @case ('theme') {
          <app-theme class="demo-body" />
        }
      }
    </demo-shell>
  `,
})
export class AppComponent {
  protected readonly tabs = TABS;
  protected readonly tab = signal(startTab(TABS));
}
