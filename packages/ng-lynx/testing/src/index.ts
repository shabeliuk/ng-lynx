/**
 * ng-lynx/testing — headless component testing for Angular-on-Lynx.
 *
 * Runs entirely in Node (Vitest, Jest, plain scripts): the Lynx element PAPI
 * is mocked with an in-memory tree, the real Main-Thread executor replays the
 * real ops the renderer emits, and events are fired through the real sign
 * registry. This is the exact environment ng-lynx's own 18 verification
 * harnesses run on — packaged as a public API.
 *
 * @example
 * ```ts
 * import '@angular/compiler'; // JIT — required once per test entry
 * import { renderLynxComponent } from 'ng-lynx/testing';
 *
 * it('increments on tap', async () => {
 *   const fixture = await renderLynxComponent(CounterComponent);
 *   fixture.getByText('Count: 0');
 *
 *   await fixture.fire(fixture.getByText('Increment'), 'tap'); // bubbles to the button
 *   fixture.getByText('Count: 1');
 *
 *   fixture.destroy();
 * });
 * ```
 *
 * Notes:
 *  - Tests use **JIT** (`import '@angular/compiler'` first; the test runner's
 *    TS transform needs `experimentalDecorators` + `useDefineForClassFields:
 *    false`). Initializer APIs (`input()`, `viewChild()`) need AOT and don't
 *    wire up under JIT — use decorator forms in components you unit-test, or
 *    keep those components to on-device verification.
 *  - One rendered app per test file is the safe pattern (module state is
 *    per-process; Vitest isolates files by default). `renderLynxComponent`
 *    resets the environment, so sequential renders in one file also work.
 */
import { Component, type ApplicationRef, type EnvironmentProviders, type Injector, type Provider, runInInjectionContext, type Type } from '@angular/core';

import {
  bootstrapLynxApplication,
  whenFlushed,
} from 'ng-lynx';
import {
  flushOps,
  publishEvent,
  resetAppEventsState,
  resetEventRegistry,
  resetGestureState,
  resetHostDataState,
  resetOpLogger,
  resetPendingStyleClass,
  resetShadowTreeState,
} from 'ng-lynx/internal/runtime';

import {
  findText,
  fireLowMemory,
  fireIntersection,
  getFirstOpsString,
  getPage,
  installMockPapi,
  type MockEl,
  observedSelectors,
  printTree,
  tick,
} from './mock-papi.js';
import { type LynxQueries, type LynxRoleOptions, type LynxTextMatch, type LynxTextMatchOptions, within } from './queries.js';

// A Lynx build defines `ngServerMode: false` (see the plugin); a test runner doesn't.
// Angular 22.2.6 reads it unguarded at bootstrap (`ngDevMode || ngServerMode`), so
// without this every render throws `ngServerMode is not defined`.
const angularGlobals = globalThis as { ngServerMode?: boolean };
if (typeof angularGlobals.ngServerMode === 'undefined') angularGlobals.ngServerMode = false;

export {
  textContent,
  within,
  type LynxQueries,
  type LynxRoleOptions,
  type LynxTextMatch,
  type LynxTextMatchOptions,
} from './queries.js';

// Everything low-level stays available for advanced tests.
export {
  assert,
  driveList,
  emitGlobalEvent,
  findAllByClass,
  findByClass,
  findByType,
  findEventSign,
  findText,
  fireGestureCallback,
  fireLowMemory,
  fireIntersection,
  firePerformanceEntry,
  fireWorklet,
  getFirstOpsString,
  getLastOps,
  getLastQuery,
  getPage,
  installMockPapi,
  type MockEl,
  observedSelectors,
  performanceObservedTypes,
  performanceTrace,
  printTree,
  registerDynamicComponent,
  tick,
} from './mock-papi.js';

/**
 * Install the mock PAPI and create the page root — the state a real engine
 * has before the Background bundle runs. Called automatically by
 * {@link renderLynxComponent}; call it directly only for low-level tests.
 *
 * @public
 */
export function setupLynxTestEnvironment(): void {
  // Drain any ops still buffered from a previous app in this process (e.g. a
  // deferred destroy flush) into the *previous* environment. The root
  // component's host is the page root (id 1), so a destroy batch contains
  // DESTROY(1) — if it landed after the new renderPage() below, it would
  // delete the fresh page mapping and every INSERT into the page would
  // silently no-op (found by harness-testing's sequential-render check).
  flushOps();
  // Reset the Background-Thread counters and trees so every render is
  // deterministic: same component ⇒ byte-identical first ops batch (element
  // ids restart at 2, event signs at ng:0, fresh page root). This is what
  // makes `captureFirstScreenOps` snapshots reproducible — and it isolates
  // sequential renders from each other. (Destroy the previous fixture first;
  // an app that is still alive would be left pointing at stale state.)
  resetShadowTreeState();
  resetEventRegistry();
  resetHostDataState();
  resetAppEventsState();
  resetPendingStyleClass();
  resetOpLogger();
  resetGestureState();
  installMockPapi();
  const g = globalThis as Record<string, unknown> & { renderPage?: (d: unknown) => void };
  if (typeof g.renderPage !== 'function') {
    throw new Error(
      "[ng-lynx/testing] the Main-Thread executor isn't loaded — add "
        + "`import 'ng-lynx/main-thread'` to your test entry.",
    );
  }
  g.renderPage({});
}

/** Options for {@link LynxAsyncQueries.waitFor}. @public */
export interface LynxWaitForOptions {
  /** Give up, and throw what the last attempt threw, after this many milliseconds. Default 1000. */
  timeout?: number;
  /** The wait between attempts, in milliseconds. Default 50. */
  interval?: number;
}

/**
 * The `findBy` queries, which retry until the element is there, and `waitFor`, which
 * retries anything. Each attempt first lets pending change detection and ops settle.
 *
 * @public
 */
export interface LynxAsyncQueries {
  /** Call `callback` until it stops throwing, and return what it returned. */
  waitFor<R>(callback: () => R | Promise<R>, options?: LynxWaitForOptions): Promise<R>;

  findByText(text: LynxTextMatch, options?: LynxTextMatchOptions & LynxWaitForOptions): Promise<MockEl>;
  findAllByText(text: LynxTextMatch, options?: LynxTextMatchOptions & LynxWaitForOptions): Promise<MockEl[]>;
  findByRole(role: string, options?: LynxRoleOptions & LynxWaitForOptions): Promise<MockEl>;
  findAllByRole(role: string, options?: LynxRoleOptions & LynxWaitForOptions): Promise<MockEl[]>;
  findByLabelText(text: LynxTextMatch, options?: LynxTextMatchOptions & LynxWaitForOptions): Promise<MockEl>;
  findAllByLabelText(text: LynxTextMatch, options?: LynxTextMatchOptions & LynxWaitForOptions): Promise<MockEl[]>;
  findByPlaceholderText(text: LynxTextMatch, options?: LynxTextMatchOptions & LynxWaitForOptions): Promise<MockEl>;
  findAllByPlaceholderText(text: LynxTextMatch, options?: LynxTextMatchOptions & LynxWaitForOptions): Promise<MockEl[]>;
  findByDisplayValue(text: LynxTextMatch, options?: LynxTextMatchOptions & LynxWaitForOptions): Promise<MockEl>;
  findAllByDisplayValue(text: LynxTextMatch, options?: LynxTextMatchOptions & LynxWaitForOptions): Promise<MockEl[]>;
  findByTestId(id: LynxTextMatch, options?: LynxTextMatchOptions & LynxWaitForOptions): Promise<MockEl>;
  findAllByTestId(id: LynxTextMatch, options?: LynxTextMatchOptions & LynxWaitForOptions): Promise<MockEl[]>;
}

/** Let pending change detection and ops flushes apply. */
async function settle(): Promise<void> {
  await tick();
  await whenFlushed();
  await tick();
}

function asyncQueries(root: () => MockEl): LynxAsyncQueries {
  const waitFor = async <R>(callback: () => R | Promise<R>, options: LynxWaitForOptions = {}): Promise<R> => {
    const { timeout = 1000, interval = 50 } = options;
    const deadline = Date.now() + timeout;
    for (;;) {
      await settle();
      try {
        return await callback();
      } catch (err) {
        if (Date.now() >= deadline) throw err;
      }
      await new Promise<void>((resolve) => setTimeout(resolve, interval));
    }
  };
  const find =
    (name: string) =>
    (...args: unknown[]): Promise<unknown> => {
      const options = (args[1] ?? {}) as LynxWaitForOptions;
      const queries = within(root()) as unknown as Record<string, (...a: unknown[]) => unknown>;
      return waitFor(() => queries[name]!(...args), options);
    };
  return {
    waitFor,
    findByText: find('getByText'),
    findAllByText: find('getAllByText'),
    findByRole: find('getByRole'),
    findAllByRole: find('getAllByRole'),
    findByLabelText: find('getByLabelText'),
    findAllByLabelText: find('getAllByLabelText'),
    findByPlaceholderText: find('getByPlaceholderText'),
    findAllByPlaceholderText: find('getAllByPlaceholderText'),
    findByDisplayValue: find('getByDisplayValue'),
    findAllByDisplayValue: find('getAllByDisplayValue'),
    findByTestId: find('getByTestId'),
    findAllByTestId: find('getAllByTestId'),
  } as LynxAsyncQueries;
}

/**
 * Queries over whatever page is rendered now, like Testing Library's `screen`, so a
 * test needn't carry the fixture around: `screen.getByRole('button', { name: 'Save' })`.
 * It follows the page: after `renderLynxComponent` again it reads the new one.
 *
 * @public
 */
export const screen: LynxQueries & LynxAsyncQueries = new Proxy({} as LynxQueries & LynxAsyncQueries, {
  get(_target, name: string): unknown {
    if (name in asyncQueries(getPage)) return (asyncQueries(getPage) as unknown as Record<string, unknown>)[name];
    return (within(getPage()) as unknown as Record<string, unknown>)[name];
  },
});

/**
 * A rendered component plus queries over the reconstructed native tree.
 * @public
 */
export interface LynxTestFixture<T> extends LynxQueries, LynxAsyncQueries {
  /** The running application. */
  readonly app: ApplicationRef;
  /** The root component instance. */
  readonly instance: T;
  /** The mock native page root (walk `children`, read `attrs`/`text`/`events`). */
  readonly page: MockEl;

  /** First raw-text whose content includes `text`. Prefer {@link LynxQueries.getByText}, which returns the element. */
  findText(text: string): string | undefined;
  /** The tree, printable — great in failure messages. */
  tree(): string;
  /** Print the tree, or one element's subtree, to the console. */
  debug(el?: MockEl): void;

  /**
   * Fire a native event on an element the way the engine would (through the
   * sign registry), then wait for the update to render. Like a real tap, it
   * bubbles: the nearest element, from `el` up, with a listener for `event`
   * gets it. Throws if none has one.
   */
  fire(el: MockEl | undefined, event: string, payload?: unknown): Promise<void>;

  /** Resolve once pending change detection + ops flushes have applied. */
  stable(): Promise<void>;

  /** Destroy the application (runs Angular's destroy pass). */
  destroy(): void;
}

/** Options for {@link renderLynxComponent}. @public */
export interface RenderLynxComponentOptions {
  /** Application-level providers (router, your services, …). */
  providers?: (Provider | EnvironmentProviders)[];
}

/**
 * Bootstrap `component` onto a fresh mock Lynx page and return a fixture with
 * tree queries and event firing. The real renderer, wire protocol, and
 * Main-Thread executor all run — only the element PAPI is mocked.
 *
 * @public
 */
export async function renderLynxComponent<T>(
  component: Type<T>,
  options: RenderLynxComponentOptions = {},
): Promise<LynxTestFixture<T>> {
  setupLynxTestEnvironment();
  const app = await bootstrapLynxApplication(component, { providers: options.providers });
  const stable = settle;
  await stable();
  const page = getPage();

  return {
    app,
    instance: app.components[0].instance as T,
    page,
    ...within(page),
    ...asyncQueries(() => page),
    findText: (text) => findText(page, text),
    tree: () => printTree(page).join('\n'),
    debug: (el = page) => console.log(printTree(el).join('\n')),
    fire: async (el, event, payload = {}) => {
      let target = el;
      while (target && typeof target.events[event]?.sign !== 'string') target = target.parent;
      const sign = target?.events[event]?.sign;
      if (typeof sign !== 'string') {
        throw new Error(
          `[ng-lynx/testing] no '${event}' listener bound on <${el?.type ?? '?'}> or above it` +
            (el ? '' : ' (element is undefined)'),
        );
      }
      publishEvent(sign, payload);
      await stable();
    },
    stable,
    destroy: () => {
      app.destroy();
      // Deliver the destroy batch now, while this fixture's environment is
      // still installed — see setupLynxTestEnvironment for why.
      flushOps();
    },
  };
}

/**
 * Run `component`'s first render headlessly and return the **exact serialized
 * string** of the first ops batch the renderer ships to the Main Thread — a
 * first-screen snapshot.
 *
 * Feed the string to `pluginAngularLynx({ firstScreen })` (via a JSON file)
 * and the Main Thread paints it synchronously inside `renderPage()`, before
 * the Background Thread boots — see
 * `main-thread/src/first-screen.ts` / docs/main-thread/first-screen.md. Because
 * {@link setupLynxTestEnvironment} resets the id and event-sign counters, the
 * same component produces a byte-identical batch on-device and hydrates in
 * place; if the app's first render is nondeterministic the device falls back
 * to a teardown + re-render.
 *
 * The snapshot renders with **no host data** (empty `initData`, like
 * ReactLynx IFR's default-data constraint) — pass `providers` to control
 * anything else the first render reads.
 *
 * @public
 */
export async function captureFirstScreenOps<T>(
  component: Type<T>,
  options: RenderLynxComponentOptions = {},
): Promise<string> {
  const fixture = await renderLynxComponent(component, options);
  const first = getFirstOpsString();
  fixture.destroy();
  if (!first) {
    throw new Error(
      '[ng-lynx/testing] the bootstrap flushed no ops batch — nothing to snapshot.',
    );
  }
  return first;
}

/** What {@link renderLynxHook} returns. @public */
export interface LynxHookResult<T> {
  /** What the hook returned: usually signals, or a service. */
  readonly result: T;
  /** The running application, and its root injector. */
  readonly app: ApplicationRef;
  readonly injector: Injector;
  /** Call another function in the same injection context, as the hook ran in. */
  run<R>(fn: () => R): R;
  /** Resolve once pending change detection + ops flushes have applied. */
  stable(): Promise<void>;
  /** Destroy the application. */
  destroy(): void;
}

/**
 * Run `hook`, a function that calls `inject()`, `signal()`, `effect()`, in an injection context
 * with `providers`, like Testing Library's `renderHook`. Angular hooks run once, so there is no
 * `rerender`: change a signal the hook returned, `await stable()`, and read it again.
 *
 * ```ts
 * const { result } = await renderLynxHook(() => inject(CartService), { providers: [CartService] });
 * ```
 *
 * @public
 */
export async function renderLynxHook<T>(
  hook: () => T,
  options: RenderLynxComponentOptions = {},
): Promise<LynxHookResult<T>> {
  setupLynxTestEnvironment();
  // A component with nothing in it, to bootstrap onto. Decorated by a call, not `@Component`,
  // because this package is compiled without Angular's compiler.
  class HookHostComponent {}
  Component({ selector: 'ng-lynx-hook-host', standalone: true, template: '' })(HookHostComponent);
  const app = await bootstrapLynxApplication(HookHostComponent, { providers: options.providers });
  await settle();
  const injector = app.injector;
  return {
    result: runInInjectionContext(injector, hook),
    app,
    injector,
    run: (fn) => runInInjectionContext(injector, fn),
    stable: settle,
    destroy: () => {
      app.destroy();
      flushOps();
    },
  };
}
