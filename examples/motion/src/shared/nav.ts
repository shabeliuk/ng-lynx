import { Injectable, signal } from '@angular/core';

/** The app's one-level navigation: home, or one demo screen. */
@Injectable({ providedIn: 'root' })
export class Nav {
  readonly screen = signal('home');
  /** Which way the last move went, so the slide runs the right way. */
  readonly forward = signal(true);
  /** How far the home list was scrolled, so Back returns to the same card. */
  homeScrollTop = 0;

  open(id: string): void {
    this.forward.set(true);
    this.screen.set(id);
  }

  back(): void {
    this.forward.set(false);
    this.screen.set('home');
  }
}
