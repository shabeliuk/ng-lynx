/**
 * What runs on the Main Thread, the one that draws: the animation, the frame recorder, the card that
 * follows a finger, and, for the one-thread comparison only, the app's own work.
 */
import {
  defineMainThreadFunction,
  defineMainThreadRef,
  defineWorklet,
  mainThreadLynx,
  runOnBackground,
  type BackgroundFunctionHandle,
  type MainThreadTouchEvent,
  type WorkletContext,
} from 'ng-lynx/worklet';

import { frameStats, type FrameStats } from './shared/frames.js';
import type { Load } from './shared/suite.js';
import { burn, digestFeed, makeFeed, type Quote } from './shared/work.js';

export const ball = defineMainThreadRef('perfBall');

const TRAVEL = 220;
const state = { running: false, last: 0, recording: undefined as number[] | undefined, live: [] as number[], liveSince: 0 };

/** One frame: note the time since the last one, and move the ball by hand. No CSS animation, on purpose. */
function frame(report: BackgroundFunctionHandle<[FrameStats], void>): void {
  if (!state.running) return;
  const now = Date.now();
  if (state.last) {
    const gap = now - state.last;
    state.recording?.push(gap);
    state.live.push(gap);
  }
  state.last = now;
  const phase = (now % 2000) / 1000;
  const x = (phase < 1 ? phase : 2 - phase) * TRAVEL;
  ball.current?.setStyleProperty('transform', `translateX(${x}px)`);
  if (now - state.liveSince >= 1000) {
    // Not while recording: the message would be work of its own.
    if (!state.recording) void runOnBackground(report)(frameStats(state.live));
    state.live = [];
    state.liveSince = now;
  }
  mainThreadLynx.requestAnimationFrame(() => frame(report));
}

export const startAnimation = defineMainThreadFunction(function perfStartAnimationMT(report: BackgroundFunctionHandle<[FrameStats], void>) {
  if (state.running) return;
  Object.assign(state, { running: true, last: 0, live: [], liveSince: Date.now() });
  mainThreadLynx.requestAnimationFrame(() => frame(report));
});

export const stopAnimation = defineMainThreadFunction(function perfStopAnimationMT() {
  state.running = false;
});

export const startRecording = defineMainThreadFunction(function perfStartRecordingMT() {
  state.recording = [];
});

export const stopRecording = defineMainThreadFunction(function perfStopRecordingMT(): number[] {
  const gaps = state.recording ?? [];
  state.recording = undefined;
  return gaps;
});

export const ping = defineMainThreadFunction(function perfPingMT(): number {
  return 1;
});

let feed: string | undefined;

export const prepareOnUiThread = defineMainThreadFunction(function perfPrepareMT(): void {
  feed ??= makeFeed();
});

/** The one-thread way: the work the Background Thread would do, on the thread that draws. */
export const workOnUiThread = defineMainThreadFunction(function perfWorkMT(load: Load, round: number): Quote[] | null {
  if (load.kind === 'burn') burn(load.ms);
  if (load.kind !== 'feed') return null;
  feed ??= makeFeed();
  return digestFeed(feed, round);
});

type DragParams = { report: BackgroundFunctionHandle<[string], void> };
const drag = { x: 0, from: 0, moves: 0, last: 0, longest: 0 };

export const dragStart = defineWorklet<MainThreadTouchEvent>(function perfDragStartMT(ctx) {
  Object.assign(drag, { from: ctx.event.touches[0]!.clientX - drag.x, moves: 0, last: Date.now(), longest: 0 });
});

export const dragMove = defineWorklet<MainThreadTouchEvent>(function perfDragMoveMT(ctx) {
  const now = Date.now();
  drag.longest = Math.max(drag.longest, now - drag.last);
  drag.last = now;
  drag.moves++;
  drag.x = Math.max(0, Math.min(TRAVEL, ctx.event.touches[0]!.clientX - drag.from));
  ctx.element.setStyleProperty('transform', `translateX(${drag.x}px)`);
});

export const dragEnd = defineWorklet<MainThreadTouchEvent, DragParams>(function perfDragEndMT(ctx: WorkletContext<MainThreadTouchEvent, DragParams>) {
  void runOnBackground(ctx.params.report)(`${drag.moves} moves, longest wait ${drag.longest} ms`);
});
