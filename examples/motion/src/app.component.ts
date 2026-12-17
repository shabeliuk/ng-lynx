import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { LynxEnter, LynxLeave, lynxGlobalProps } from 'ng-lynx';
import { LYNX_ELEMENTS } from 'ng-lynx/elements';

import { demoById } from './catalog.js';
import { DemoHost } from './demo-host.component.js';
import { Home } from './home.component.js';
import { Nav } from './shared/nav.js';

/** Opened once: going back home after a `?screen=` start stays home. */
let startScreenOpened = false;

/**
 * The shell. One screen at a time, keyed by id: when it changes, the old screen
 * leaves (`lynxLeave`) while the new one enters (`lynxEnter`), both absolutely
 * positioned so they overlap for the slide. That is the "route transition" of
 * angular.dev, rebuilt without the View Transitions API (see RESEARCH.md §2).
 *
 * `?screen=<demo id>` in the bundle URL opens that demo first (Explorer passes the
 * URL's query as global props), which is how the simulator runs reach a screen.
 */
@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LYNX_ELEMENTS, LynxEnter, LynxLeave, Home, DemoHost],
  template: `
    <view class="app">
      @for (id of [nav.screen()]; track id) {
        <view
          class="screen"
          [lynxEnter]="nav.forward() ? 'screen-in-forward' : 'screen-in-back'"
          [lynxLeave]="nav.forward() ? 'screen-out-forward' : 'screen-out-back'"
        >
          @if (id === 'home') {
            <motion-home />
          } @else {
            <demo-host [id]="id" />
          }
        </view>
      }
    </view>
  `,
})
export class AppComponent {
  protected readonly nav = inject(Nav);
  private readonly globalProps = lynxGlobalProps<{ screen?: string }>();

  constructor() {
    effect(() => {
      const screen = this.globalProps().screen;
      if (!screen || startScreenOpened || !demoById(screen)) return;
      startScreenOpened = true;
      this.nav.open(screen);
    });
  }
}
