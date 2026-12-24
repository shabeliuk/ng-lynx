// Runs on the Main Thread: listed in `mainThreadModules` in lynx.config.ts.
import {
  type BackgroundFunctionHandle,
  defineMainThreadFunction,
  defineMainThreadRef,
  defineWorklet,
  lynxAnimate,
  lynxTween,
  mainThreadLynx,
  registerWorklet,
  runOnBackground,
  type MainThreadGestureEvent,
  type WorkletContext,
} from 'ng-lynx/worklet';

// The thread macros. The Background bundle imports this file too, for the worklet ids,
// so it holds a copy that must read the Background values. The build check
// (verify:thread-macros-build) looks for these strings in the bundle.
(globalThis as { __ngMacroMT?: string }).__ngMacroMT =
  __MAIN_THREAD__ && __LEPUS__ && !__BACKGROUND__ && !__JS__
    ? 'ngmacro:main-thread'
    : __BACKGROUND__ && __JS__ && !__MAIN_THREAD__ && !__LEPUS__
      ? 'ngmacro:worklets-seen-from-background'
      : 'ngmacro:inconsistent';

mainThreadLynx.registerDataProcessors({
  defaultDataProcessor: (raw: { mockData?: string }) => ({ ...raw, processed: `${raw.mockData} processed` }),
  // A native host names this one: `updateData(…, processorName: "fromNative")`.
  dataProcessors: {
    fromNative: (raw: { note?: string }) => ({ named: `${raw.note} via fromNative` }),
  },
});

function countTapMT(ctx: WorkletContext): void {
  ctx.setStyle('opacity: 0.8');
  ctx.runOnBackground('tap');
}
export const countTap = defineWorklet(countTapMT);

/**
 * Stops the tap at the inner box, so the outer box's Background `(tap)` never gets
 * it, and reports what the event carried: `<stopPropagation's type> <dataset.role>
 * <uid's type>`. `currentTarget` is a live element: it fades.
 */
function stopTapMT(ctx: WorkletContext): void {
  ctx.event.stopPropagation?.();
  const box = ctx.event.currentTarget;
  box.setStyle('opacity: 0.7');
  ctx.runOnBackground(`${typeof ctx.event.stopPropagation} ${String(box.dataset?.['role'])} ${typeof box.uid}`);
}
export const stopTap = defineWorklet(stopTapMT);

export const addOnMainThread = defineMainThreadFunction(async function addOnMainThreadMT(a: number, b: number) {
  return a + b;
});

/** What `mainThreadLynx` does on a real engine, for the self-check: a failure per line. */
export const probeMainThreadApi = defineMainThreadFunction(async function probeMainThreadApiMT() {
  const failures: string[] = [];
  const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(() => resolve(), ms));
  // One by one, so a call the engine hasn't got names itself and the rest still run.
  const check = async (what: string, run: () => unknown) => {
    try {
      if (!(await run())) failures.push(what);
    } catch (error) {
      failures.push(`${what} (${(error as Error).message})`);
    }
  };

  await check('querySelector', () => mainThreadLynx.querySelector('.selfcheck-probe'));
  await check('querySelectorAll', () => mainThreadLynx.querySelectorAll('.selfcheck-probe').length >= 3);
  await check('getTextInfo', () => mainThreadLynx.getTextInfo('Angular', { fontSize: '16px' }).width > 0);
  await check('globalProps', () => typeof mainThreadLynx.globalProps === 'object');

  let frames = 0;
  let cancelled = 0;
  await check('requestAnimationFrame', async () => {
    mainThreadLynx.requestAnimationFrame(() => frames++);
    await wait(300);
    return frames === 1;
  });
  await check('cancelAnimationFrame', async () => {
    mainThreadLynx.cancelAnimationFrame(mainThreadLynx.requestAnimationFrame(() => cancelled++));
    await wait(300);
    return cancelled === 0;
  });

  const key = 'selfcheck-main-thread';
  await check('session storage, written here', async () => {
    mainThreadLynx.setSessionStorageItem(key, { from: 'main' });
    return ((await mainThreadLynx.getSessionStorageItem(key)) as { from?: string }).from === 'main';
  });
  await check('session storage, written on the Background Thread', async () => {
    const value = (await mainThreadLynx.getSessionStorageItem('selfcheck-from-background')) as { from?: string };
    return value.from === 'background';
  });
  // Engine 4.2 has no subscription here. If one arrives, this fails: then drop the note in docs/main-thread/worklets.md.
  await check('subscribeSessionStorage says it is missing', () => {
    try {
      mainThreadLynx.subscribeSessionStorage(key, () => {});
      return false;
    } catch (error) {
      return (error as Error).message.includes("isn't available");
    }
  });
  return failures.join(', ');
});

export const chipRef = defineMainThreadRef('chip');
const chipGrabX = defineMainThreadRef('chipGrabX', 0);
const chipX = defineMainThreadRef('chipX', 0);

function onPanStartMT(ctx: WorkletContext<MainThreadGestureEvent>): void {
  chipGrabX.current = ctx.event.params.clientX - chipX.current;
}
export const onPanStart = defineWorklet(onPanStartMT);

function onPanUpdateMT(ctx: WorkletContext<MainThreadGestureEvent>): void {
  chipX.current = ctx.event.params.clientX - chipGrabX.current;
  chipRef.current?.setStyleProperty('transform', `translateX(${chipX.current}px)`);
}
export const onPanUpdate = defineWorklet(onPanUpdateMT);

function onPanEndMT(ctx: WorkletContext<MainThreadGestureEvent>): void {
  ctx.runOnBackground('end');
}
export const onPanEnd = defineWorklet(onPanEndMT);

// The gesture lab: each detector reports its phases as `<label>:<phase>`.
type PhaseParams = { label: string; phase: string };

function recordPhaseMT(ctx: WorkletContext<MainThreadGestureEvent, PhaseParams>): void {
  ctx.runOnBackground(`${ctx.params.label}:${ctx.params.phase}`);
}
export const recordPhase = defineWorklet(recordPhaseMT);

/** A pan that gives up as soon as it starts: nothing after `onStart` should follow but `onEnd`. */
function failOnStartMT(ctx: WorkletContext<MainThreadGestureEvent, PhaseParams>): void {
  ctx.runOnBackground(`${ctx.params.label}:start`);
  ctx.gesture?.fail();
}
export const failOnStart = defineWorklet(failOnStartMT);

/** A pan that ends itself on its first move: one `onUpdate`, then `onEnd`. */
function endOnUpdateMT(ctx: WorkletContext<MainThreadGestureEvent, PhaseParams>): void {
  ctx.runOnBackground(`${ctx.params.label}:update`);
  ctx.gesture?.end();
}
export const endOnUpdate = defineWorklet(endOnUpdateMT);

/**
 * An `onUpdate` that also reports what the event carries, as `<label>~<json>`, so the
 * lab shows what a fling's `params` carry.
 */
function recordUpdateMT(ctx: WorkletContext<MainThreadGestureEvent, PhaseParams>): void {
  ctx.runOnBackground(`${ctx.params.label}:update`);
  ctx.runOnBackground(`${ctx.params.label}~${JSON.stringify(ctx.event.params)}`);
}
export const recordUpdate = defineWorklet(recordUpdateMT);

// The timing screen: how many frames the Main Thread draws while its list
// scrolls. A touch starts counting `requestAnimationFrame` callbacks, and
// 600 ms with no scroll event ends it.
export interface FlingResult {
  /** Frames between the touch and the last scroll event. */
  frames: number;
  ms: number;
  /** The longest gap between two frames. */
  longest: number;
  scrolls: number;
}
type FlingParams = { report: BackgroundFunctionHandle<[FlingResult], void> };

const fling = { running: false, start: 0, last: 0, frames: 0, longest: 0, scrolls: 0, lastScroll: 0, atLastScroll: { frames: 0, longest: 0 } };
let flingReport: BackgroundFunctionHandle<[FlingResult], void> | undefined;

function flingFrameMT(): void {
  const now = Date.now();
  if (fling.last) fling.longest = Math.max(fling.longest, now - fling.last);
  fling.last = now;
  fling.frames++;
  const quietFor = now - (fling.lastScroll || fling.start);
  if (quietFor < 600) {
    mainThreadLynx.requestAnimationFrame(flingFrameMT);
    return;
  }
  fling.running = false;
  if (fling.scrolls > 0 && flingReport) {
    void runOnBackground(flingReport)({
      frames: fling.atLastScroll.frames,
      ms: fling.lastScroll - fling.start,
      longest: fling.atLastScroll.longest,
      scrolls: fling.scrolls,
    });
  }
}

function flingTouchMT(ctx: WorkletContext<unknown, FlingParams>): void {
  flingReport = ctx.params.report;
  if (fling.running) return;
  Object.assign(fling, { running: true, start: Date.now(), last: 0, frames: 0, longest: 0, scrolls: 0, lastScroll: 0 });
  mainThreadLynx.requestAnimationFrame(flingFrameMT);
}
export const flingTouch = defineWorklet(flingTouchMT);

function flingScrollMT(): void {
  if (!fling.running) return;
  fling.scrolls++;
  fling.lastScroll = Date.now();
  fling.atLastScroll = { frames: fling.frames, longest: fling.longest };
}
export const flingScroll = defineWorklet(flingScrollMT);

// The animate screen. `lynxAnimate` fades the element the tap hit, and reports the value it
// ended on; `lynxTween` hands each value to a function, and a second tween is cancelled
// part way, so it never finishes.
function fadeMT(ctx: WorkletContext): void {
  lynxAnimate(ctx, (value) => `opacity: ${value};`, {
    from: 1,
    to: 0.25,
    duration: 300,
    onFinish: () => ctx.runOnBackground('faded to 0.25'),
  });
}
export const fade = defineWorklet(fadeMT);

function tweenMT(ctx: WorkletContext): void {
  let updates = 0;
  lynxTween({
    from: 0,
    to: 100,
    duration: 300,
    easing: (t) => t * t,
    onUpdate: () => {
      updates++;
    },
    onFinish: () => ctx.runOnBackground(`tween ended on 100 after ${updates > 1 ? 'several' : 'one'} updates`),
  });
}
export const tween = defineWorklet(tweenMT);

function cancelledTweenMT(ctx: WorkletContext): void {
  let last = 0;
  const handle = lynxTween({
    from: 0,
    to: 100,
    duration: 1000,
    onUpdate: (value) => {
      last = value;
    },
    onFinish: () => ctx.runOnBackground('cancelled tween finished'),
  });
  setTimeout(() => {
    handle.cancel();
    ctx.runOnBackground(last < 100 ? 'tween cancelled early' : 'tween cancelled too late');
  }, 150);
}
export const cancelledTween = defineWorklet(cancelledTweenMT);

// Registered under a name of its own, and bound by that string: `{ tap: 'registeredTap' }`.
registerWorklet('registeredTap', function registeredTapMT(ctx: WorkletContext): void {
  ctx.runOnBackground('registered by name');
});
