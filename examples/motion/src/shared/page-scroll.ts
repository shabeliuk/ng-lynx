import { mainThreadLynx } from 'ng-lynx/worklet';

/**
 * Stops the demo page's scroll-view from scrolling while a finger drags something
 * inside it, and lets it scroll again on release. Without it a vertical drag moves the
 * dragged element and scrolls the page at once. Called from 'main thread' touch
 * handlers, so the change lands before the next touchmove; a main-thread module
 * (`mainThreadModules` in lynx.config.ts).
 */
export function lockPageScroll(locked: boolean): void {
  for (const scroll of mainThreadLynx.querySelectorAll('.page-scroll')) {
    scroll.setAttribute('enable-scroll', !locked);
  }
}
