# Testing — `ng-lynx/testing`

Headless component testing for Angular-on-Lynx, in plain Node — no device, no
simulator, no browser. The package is the same environment ng-lynx's own
verification harnesses run on, made public:

- the **real** `LynxRenderer2`, wire protocol, and Main-Thread executor run;
- only the element PAPI is mocked — every `__CreateView` / `__SetAttribute` /
  `__AddEvent` builds an in-memory tree your test can query;
- events fire through the **real sign registry**, exactly like a native tap.

## Quick start (Vitest or Jest)

```ts
import '@angular/compiler'; // JIT — must come first
import 'ng-lynx/main-thread'; // installs the ops executor

import { Component, NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { renderLynxComponent } from 'ng-lynx/testing';

@Component({
  standalone: true,
  schemas: [NO_ERRORS_SCHEMA],
  template: `
    <view class="btn" (tap)="inc()">
      <text>Count: {{ count() }}</text>
    </view>
  `,
})
class CounterComponent {
  readonly count = signal(0);
  inc() { this.count.update((n) => n + 1); }
}

it('increments on tap', async () => {
  const fixture = await renderLynxComponent(CounterComponent);

  // The tap bubbles from the <text> to the button's (tap).
  await fixture.fire(fixture.getByText('Count: 0'), 'tap');
  expect(fixture.queryByText('Count: 1')).not.toBeNull();

  fixture.destroy();
});
```

Runner config: the TS transform needs `experimentalDecorators: true` and
`useDefineForClassFields: false` (same as the app tsconfig from
[Getting started](../start/getting-started.md)). For Vitest:

```ts
// vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  esbuild: {
    tsconfigRaw: { compilerOptions: { experimentalDecorators: true, useDefineForClassFields: false } },
  },
});
```

For Jest: Angular and ng-lynx are ES modules only, so Jest runs in its ESM
mode (`node --experimental-vm-modules node_modules/jest/bin/jest.js`), with
`@swc/jest` for TypeScript and decorators:

```js
// jest.config.js (with "type": "module" in package.json)
export default {
  testEnvironment: 'node',
  extensionsToTreatAsEsm: ['.ts'],
  transform: {
    '^.+\\.ts$': ['@swc/jest', {
      jsc: {
        parser: { syntax: 'typescript', decorators: true },
        transform: { legacyDecorator: true, useDefineForClassFields: false },
        target: 'es2022',
      },
      module: { type: 'es6' },
    }],
  },
};
```

`scripts/verify-consumer.mjs` runs the quick start under both, against the packed
tarball, on Angular 21 and 22.

## The fixture API

`renderLynxComponent(Component, { providers? })` boots the component onto a
fresh mock page and resolves once the first render has been applied:

| Member | What it does |
| --- | --- |
| `instance` | The root component instance (poke signals directly). |
| `page` | The mock native root — walk `children`, read `attrs` / `text` / `events`. |
| `getByText(t)` / `queryByText(t)` / `getAllByText(t)` / `queryAllByText(t)` | The element showing text `t`: the whole text (whitespace collapsed), a `RegExp`, or a substring with `{ exact: false }`. Nested text matches its innermost element. `getBy…` throws, with the tree, when nothing or more than one element matches; `queryBy…` returns `null`. |
| `getByRole(r, { name?, hidden? })` | The element with role `r`: one of its `accessibility-traits` (`button`, `link`, `header` as `heading`, `image` as `img`, …), or what its type implies (`<input>` and `<textarea>` are `textbox`, `<image>` is `img`, `<list>` is `list`, `<list-item>` is `listitem`). `name` matches the accessible name: the `accessibility-label`, or else the text. An element with `accessibility-element="false"` is skipped unless `hidden: true`. |
| `getByLabelText(t)` | The element whose `accessibility-label` matches `t`: what a screen reader speaks. How to find an `<image>`, which has no text. |
| `getByPlaceholderText(t)` / `getByDisplayValue(t)` | An `<input>` or `<textarea>` by its `placeholder`, or by its current `value`. |
| `getByTestId(id)` | The element with `data-testid="…"` (it ends up in the element's dataset). |
| …`queryBy`, `getAllBy`, `queryAllBy` | Every `By` query above comes in the same four forms as `getByText`. |
| `findByText(t)`, `findByRole(r)`, … `findAllBy…` | The same queries, retried until they find something, for content that arrives later (a timer, a request). Reject with the query's own error after `{ timeout = 1000, interval = 50 }`. |
| `waitFor(fn, { timeout?, interval? })` | Call `fn` until it stops throwing; resolves to what it returned. Each attempt first lets pending rendering settle. |
| `findText(s)` / `findByClass(c)` / `findAllByClass(c)` / `findByType(t)` | Tree queries. `findText` returns the text, not the element. |
| `tree()` / `debug(el?)` | Printable tree — drop `tree()` into a failure message, or `debug()` it to the console. |
| `fire(el, event, payload?)` | Fire a native event through the sign registry and wait for the re-render. It bubbles like a real tap: the nearest element from `el` up with a listener gets it. **Throws if none listens** — a typo'd event name fails the test instead of silently passing. |

`within(el)` gives the same queries scoped to one subtree, and `textContent(el)`
the text an element shows:

```ts
import { textContent, within } from 'ng-lynx/testing';

const pear = fixture.findAllByClass('card')[1]!;
await fixture.fire(within(pear).getByText('Buy'), 'tap');
expect(textContent(fixture.findByClass('total')!)).toBe('Total: Pear');
```

| Member (cont.) | What it does |
| --- | --- |
| `stable()` | Await pending change detection + ops flushes (use after mutating state directly). |
| `destroy()` | Tear the app down (runs Angular's destroy pass, delivers the DESTROY ops). |

### `screen` and `renderLynxHook`

`screen` holds the same queries (sync and `findBy…`), over whichever page was rendered last,
so a helper can query without being handed the fixture:

```ts
import { screen } from 'ng-lynx/testing';

await fixture.fire(screen.getByRole('button', { name: 'Save' }), 'tap');
await screen.findByText('Saved');
```

`renderLynxHook(() => inject(CartService), { providers: [CartService] })` runs a function in an
injection context on a fresh app, like Testing Library's `renderHook`. It resolves to
`{ result, run, injector, stable, destroy }`. Angular hooks run once, so there is no `rerender`:
change a signal, `await stable()`, and read it again.

What isn't here: `getByAltText` and `getByTitle` (Lynx elements have neither), and `act` (`stable()`
and `fire()` already wait for rendering).

Lower-level pieces (`installMockPapi`, `emitGlobalEvent` for
`(window:…)` handlers, `driveList` for `<list>` virtualization, `fireWorklet`,
`getLastOps` for wire-protocol assertions, `printTree`, `tick`) are exported
too — they're what the verify harnesses use.

## Patterns & caveats

- **Sequential renders work; parallel apps don't.** `destroy()` the previous
  fixture before rendering the next (asserted by `verify:testing`). Vitest
  isolates test files by default, so one app per file is the natural shape.
  Internals note: the root component's host *is* the page root, so a destroy
  batch contains `DESTROY(1)` — `renderLynxComponent`/`destroy()` drain the
  ops buffer synchronously so that batch can't race the next test's fresh
  page (this exact race is why the drain exists).
- **JIT only.** Initializer APIs (`input()`, `viewChild()`, …) don't wire up
  under JIT — use decorator forms in components you unit-test (the AOT app
  build is unaffected; see [Build integration](../contributing/build-integration.md)).
- **Host data:** set `(globalThis as any).lynx.__initData` after
  `installMockPapi()` and before bootstrap, or drive
  `lynxCoreInject.tt.updateCardData` — see `verify/harness-hostdata.ts` for a
  complete example.
- The mock deliberately mirrors real-engine strictness where it has caught
  bugs before: unknown tags throw in `__CreateElement`, `__AddEvent` ignores
  non-PAPI handler shapes, list updates replay `@lynx-js/web-core`'s
  `update-list-info` arithmetic, a session storage listener is known by the number
  `subscribeSessionStorage` returned, and `lynxSelectAll().invoke()` fails with code 5.

## Verifying

`npm run verify:testing` dogfoods the public API end-to-end: render + queries,
event delivery, the unbound-event throw, `stable()` after direct mutation, and
destroy-then-re-render in one process.

## Why there's no second check against `@lynx-js/testing-environment`

Lynx publishes its own pure-JavaScript Element PAPI for tests
(`@lynx-js/testing-environment` 0.4.0, on jsdom: elements are real `HTMLElement`s,
with `switchToMainThread()` / `switchToBackgroundThread()`). `ng-lynx/testing` has
its own mock instead, built from what the engine does on devices, and the two
could be run against each other to catch places where a mock is kinder than the
engine. It isn't wired up. A look at it (2026-12-02) found why:

- The official environment lacks seven PAPI functions that ng-lynx's runtime
  calls: `__AdoptStyleSheet`, `__LoadStyleSheet`, `__InvokeUIMethod`,
  `__QuerySelectorAll`, `__SetGestureState`, `__OnAppEnterBackground` and
  `__OnAppEnterForeground`. The other 28 we use are there. Without those seven a
  run would stop at the first `invoke()`, selector query, gesture or lifecycle
  call, not at a difference worth knowing about.
- It needs `jsdom` as a peer, which `ng-lynx/testing` doesn't ask of an app.
- What the engine does that surprised us on devices (a `__SetCSSId` timing, how
  `<list>` asks for cells, what an event carries) is engine behaviour, and a
  JavaScript emulation reproduces it only as far as its author read the C++.

So the device tests stay the check against the engine, and this mock stays ours.
To try it anyway: install the package and `jsdom` in a scratch folder, call
`new LynxTestingEnv({ window: new JSDOM().window })`, `switchToMainThread()`, and
supply the seven functions above as stubs before running a harness.
