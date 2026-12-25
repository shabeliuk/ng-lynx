/**
 * A scrollbar that keeps up. The list's `scroll` runs here, on the UI thread, so the thumb moves
 * in the same frame as the list, however busy the Background Thread is. From the official Gallery
 * tutorial (https://lynxjs.org/guide/start/tutorial-gallery).
 */
import { defineWorklet, type MainThreadElement, type MainThreadRef } from 'ng-lynx/worklet';

export interface ScrollbarState {
  thumb: MainThreadRef<MainThreadElement | null>;
}

interface ScrollDetail {
  scrollTop: number;
  scrollHeight: number;
  listHeight: number;
}

export const adjustScrollbar = defineWorklet<unknown, ScrollbarState>(function adjustScrollbarMT(ctx) {
  const { scrollTop, scrollHeight, listHeight } = (ctx.event as { detail: ScrollDetail }).detail;
  if (!scrollHeight || !listHeight) return;
  ctx.params.thumb.current?.setStyleProperties({
    height: `${listHeight * (listHeight / scrollHeight)}px`,
    top: `${listHeight * (scrollTop / scrollHeight)}px`,
  });
});
