/**
 * Flush coordinator: batches Background-Thread ops and ships them to the Main
 * Thread in a single cross-thread call.
 *
 * Two things trigger a flush:
 *
 *   1. A microtask scheduled by `scheduleFlush()`. Every renderer mutation calls
 *      this; the first call in a tick schedules the drain, subsequent calls are
 *      no-ops. This batches everything produced during one synchronous burst
 *      (e.g. a full Angular change-detection pass) into one payload.
 *
 *   2. `LynxRendererFactory2.end()` calling `flushOps()` directly at the end of
 *      each change-detection cycle, so updates land promptly without waiting for
 *      the microtask. `flushOps()` is idempotent — if the buffer is empty it
 *      does nothing.
 *
 * This is the Angular analog of vue-lynx's `flush.ts`, which hooks Vue's
 * `queuePostFlushCb`. We use a microtask instead so the runtime stays decoupled
 * from Angular's scheduler internals.
 */
import { encodeBatch, type MainThreadCall, PATCH_METHOD, splitSourceMap } from 'ng-lynx/internal/ops';

import { logFlush } from './op-logger.js';
import { takeOps } from './ops.js';
import { materializePendingStyleClass } from './pending-style.js';

declare const __HAS_FIRST_SCREEN__: boolean;
declare const __NG_LYNX_TEMPLATE_SOURCE_MAP__: boolean;
/**
 * A development build (`templateSourceMap`) of an app with a first-screen
 * snapshot: the snapshot is captured without template source mapping, so the
 * first batch also goes without it, for the Main Thread to compare. See
 * `splitSourceMap`.
 */
const SPLIT_FIRST_BATCH = typeof __HAS_FIRST_SCREEN__ !== 'undefined' && __HAS_FIRST_SCREEN__
  && typeof __NG_LYNX_TEMPLATE_SOURCE_MAP__ !== 'undefined' && __NG_LYNX_TEMPLATE_SOURCE_MAP__;
let firstBatchSent = false;

// `lynx` is injected by the Lynx runtime wrapper as a parameter to the bundle's
// AMD-style callback — it is NOT on globalThis. Declared module-scoped (not a
// global .d.ts) so it doesn't clash with the main-thread `lynx` ambient.
// eslint-disable-next-line no-var
declare var lynx:
  | {
      getNativeApp():
        | { callLepusMethod(method: string, params: unknown, callback: () => void): void }
        | null
        | undefined;
    }
  | null
  | undefined;

let scheduled = false;

// ---------------------------------------------------------------------------
// Session epoch — an explicit replay-guard identifier.
//
// Generated once when this module is first evaluated, so it's stable for the
// life of one Background-Thread script execution and (overwhelmingly likely
// to be) different across two separate executions of the same script — the
// scenario that actually matters here: the bundle's top-level code running
// twice within one Main-Thread page lifetime, which restarts element ids from
// 2 and would otherwise re-CREATE ids the first execution already owns. Sent
// as a sibling field alongside `data` on every flush; `ops-apply.ts` compares
// it against the epoch of the first batch it accepted and drops a batch
// carrying a different one — an explicit session-identity check replacing
// what used to be inferred from whether the batch's first op was a colliding
// CREATE (see docs/contributing/wire-protocol.md).
// ---------------------------------------------------------------------------
function generateEpoch(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}
const SESSION_EPOCH = generateEpoch();

// ---------------------------------------------------------------------------
// Main-thread acknowledgement tracking
//
// `callLepusMethod` ships ops asynchronously. Code that wants to read back the
// materialised native tree (e.g. a selector query in `afterNextRender`) needs
// to know when the Main Thread has actually applied the batch. We expose
// `whenFlushed()` which resolves on the MT callback.
// ---------------------------------------------------------------------------

// Batches can overlap: the Main Thread ack for one flush can still be in
// transit when another change-detection cycle produces and sends the next
// one. A single shared `resolve` slot would get clobbered by the second
// batch before the first's ack arrived, permanently orphaning whoever was
// awaiting it (found live: a `fields()` read in `afterNextRender` hung
// forever). Track the number of batches currently in flight instead, and
// queue every `whenFlushed()` waiter; acks are delivered in the order their
// batches were sent (same MessageChannel), so draining the queue once the
// count reaches zero always satisfies "the batch that was in flight when I
// called `whenFlushed()` has landed" for every queued waiter.
let inFlightCount = 0;
let waiters: Array<() => void> = [];

/**
 * Resolves once every ops batch in flight as of this call has been applied
 * on the Main Thread. If nothing is in flight, resolves immediately.
 */
export function whenFlushed(): Promise<void> {
  if (inFlightCount === 0) return Promise.resolve();
  return new Promise<void>((resolve) => {
    waiters.push(resolve);
  });
}

export function scheduleFlush(): void {
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(flushOps);
}

// Set while the page is being destroyed: ops produced by the app's teardown have
// no native tree left to land on. See page-destroy.ts.
let stopped = false;

/** Discard every later batch. */
export function stopFlushing(): void {
  stopped = true;
  renderCalls = [];
}

/** Ship batches again after {@link stopFlushing}, for `lynx.reload()`. */
export function resumeFlushing(): void {
  stopped = false;
}

// `runOnMainThreadWithRender` calls, waiting for the batch of the next render.
let renderCalls: MainThreadCall[] = [];
let requestRender: (() => void) | undefined;

/** How to get Angular to render, from the app that's running. */
export function setRenderRequester(request: (() => void) | undefined): void {
  requestRender = request;
}

/**
 * Send `call` with what the next render sends, for the Main Thread to run before
 * it commits the batch. A render is asked for, in case nothing else changed.
 */
export function queueRenderCall(call: MainThreadCall): void {
  renderCalls.push(call);
  if (requestRender) requestRender();
  else flushOps(true);
}

let held = 0;

/**
 * Run `fn` and send what it renders as one batch. Angular ends every
 * `detectChanges()` with `LynxRendererFactory2.end()`, which flushes, so a loop that
 * creates and checks N views sends N batches: each is a `callLepusMethod`, and the
 * engine warns (code 20401) past 800 calls of one method in 5 seconds.
 */
export function holdFlushes<T>(fn: () => T): T {
  held++;
  try {
    return fn();
  } finally {
    held--;
    if (held === 0) flushOps();
  }
}

/**
 * Drain the ops buffer and ship it to the Main Thread. Idempotent: safe to call
 * even when nothing is buffered. Called both by the scheduled microtask and
 * synchronously by `LynxRendererFactory2.end()`, which passes `rendered`: only
 * that batch takes the calls waiting for a render.
 */
export function flushOps(rendered?: boolean): void {
  // Inside holdFlushes(): the one flush at its end sends everything.
  if (held > 0) return;
  scheduled = false;
  // Serialize deferred style/class changes into the buffer first (once per
  // dirty element), so a batch whose only changes were styles isn't seen as
  // empty below. See pending-style.ts.
  materializePendingStyleClass();
  const raw = takeOps();
  const calls = rendered && renderCalls.length > 0 ? renderCalls : undefined;
  if (calls) renderCalls = [];
  if ((raw.length === 0 && !calls) || stopped) return;
  // Dev op-stream logging (no-op unless enabled via enableLynxOpLogging). It
  // logs the coalesced batch with its real values, before strings are interned.
  logFlush(raw);

  // Mark this batch in flight BEFORE sending so any `whenFlushed()` called
  // after this point queues behind it instead of resolving immediately.
  inFlightCount++;

  // Drop redundant same-target set ops, and dedupe repeated strings (CREATE
  // types, class lists, attr keys, …) into a shared table, in one walk over
  // the batch. Unchanged when there's neither. See internal/src/ops.ts.
  const wireOps = encodeBatch(raw);
  const params: { data: string; epoch: string; plain?: string; locations?: string; calls?: MainThreadCall[] } = {
    data: JSON.stringify(wireOps),
    epoch: SESSION_EPOCH,
  };
  if (calls) params.calls = calls;
  if (SPLIT_FIRST_BATCH && !firstBatchSent) {
    const { plain, locations } = splitSourceMap(raw);
    params.plain = JSON.stringify(encodeBatch(plain));
    params.locations = JSON.stringify(locations);
  }
  firstBatchSent = true;

  const app = lynx?.getNativeApp?.();
  app?.callLepusMethod?.(PATCH_METHOD, params, () => {
    inFlightCount--;
    if (inFlightCount === 0) {
      const toResolve = waiters;
      waiters = [];
      for (const resolve of toResolve) resolve();
    }
  });
}

/** Reset module state — for testing only. */
export function resetFlushState(): void {
  scheduled = false;
  firstBatchSent = false;
  stopped = false;
  inFlightCount = 0;
  waiters = [];
  renderCalls = [];
}
