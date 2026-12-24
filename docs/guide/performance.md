# Performance API — `LynxPerformance`

Lynx exposes a standardized performance interface on the Background Thread
(`lynx.performance`): a **PerformanceObserver** for pipeline and metric entries
(FCP, TTI, actual-FMP, per-update render pipelines) and a **tracing** API that
feeds Lynx DevTool. `LynxPerformance` (`providedIn: 'root'`) surfaces both to
Angular code and disconnects observers on app teardown.

## Observing metrics & pipelines

```ts
import { inject, Injectable, signal } from '@angular/core';
import { isPipelineEntry, LynxPerformance } from 'ng-lynx';

@Injectable({ providedIn: 'root' })
export class RenderTimes {
  private readonly perf = inject(LynxPerformance);
  readonly checkout = signal<number | undefined>(undefined);

  constructor() {
    this.perf.observe(['pipeline'], (entry) => {
      // An update that touched an element with `__lynx_timing_flag="checkout"`.
      if (isPipelineEntry(entry) && entry.identifier === 'checkout') {
        this.checkout.set(entry.paintEnd - entry.layoutStart);
      }
    });
  }
}
```

`observe(entryTypes, callback)` returns a disposer; observers are also
disconnected when the app is destroyed. Because the callback is a normal async
callback, a signal write from it schedules zoneless change detection like any
other. Observe early, from a service the root component injects: an entry that
arrived before the observer existed is gone.

## Which entries arrive

An identifier is an `entryType` (`pipeline`), or `entryType.name` (`metric.fcp`). An unknown
one doesn't throw, it just never matches. Lynx's
[PerformanceObserver docs](https://lynxjs.org/api/lynx-api/performance-api/performance-observer.html)
list four entry types, with these names:

| `entryType` | `name` | The docs' type |
| --- | --- | --- |
| `pipeline` | `updateTriggeredByBts`, `updateTriggeredByNative`, `updateGlobalProps`, `setNativeProps`, `loadBundle`, `reloadBundleFromNative`, `reloadBundleFromBts` | `LynxPipelineEntry`, `LynxLoadBundleEntry`, `LynxReloadBundleEntry` |
| `resource` | `lazyBundle` | `LynxLazyBundleEntry` |
| `metric` | `fcp`, `actualFmp` (deprecated since Lynx 3.7) | `LynxMetricEntry` |
| `init` | `container`, `lynxview`, `backgroundRuntime` (deprecated since 3.7) | `LynxInitEntry` |

What a **real engine sent** (`performance` flow, Lynx Explorer 4.2, iOS simulator, 2026-12-02; the
screen lists every entry it received since the app started):

| Entry | On 4.2 |
| --- | --- |
| `pipeline`, `name: 'pipeline'` | **Arrives**, for an update that touched an element with `__lynx_timing_flag`. The docs' names (`updateTriggeredByBts`, …) are not what 4.2 sends. Fields: `identifier`, `instanceId`, `pipelineEnd`, `resolveEnd`, `layoutStart`, `layoutEnd`, `layoutUiOperationExecuteStart`, `layoutUiOperationExecuteEnd`, `paintingUiOperationExecuteEnd`, `paintEnd`, `hostPlatformTiming` (`{ hostPlatformType: 'iOS' }`) and `frameworkRenderingTiming` (`{}`: the docs call it `frameworkPipelineTiming`, and ReactLynx fills it). **No `pipelineStart`, `mtsRender*` or `resolveStart`.** |
| `pipeline`, `name: 'loadBundle'` | Not received. |
| `metric.fcp`, `metric.actualFmp`, `init.*`, `resource.lazyBundle` | Not received. |

Not measured yet: engine 4.4 (the phone), and Android. The typed entries other than
`LynxPipelineEntry` are the docs' shapes, so treat them as unconfirmed until a device sends one.
Only the update's own pipeline is reported, and an update without a flagged element reports nothing.

## Naming a render pipeline (`__lynx_timing_flag`)

To measure a *specific* update, tag an element the update touches with a
`__lynx_timing_flag` — the resulting `pipeline` entry carries it as
`identifier`:

```html
<view [attr.__lynx_timing_flag]="'checkout-render'">…</view>
```

The attribute rides through the renderer like any other (no special support
needed). Observe `'pipeline'` entries and filter by `identifier` to time that
update's full pipeline (framework render → resolve → layout → paint).

## Tracing (Lynx DevTool)

```ts
const perf = inject(LynxPerformance);
const flow = perf.profileFlowId();
perf.profileStart('load-feed', { flowId: flow });
// … work …
perf.profileEnd();
perf.profileMark('feed-ready', { flowId: flow });
```

`profileStart`/`profileEnd`/`profileMark`/`profileFlowId`/`isProfileRecording`
pass straight through to `lynx.performance`; spans show up in Lynx DevTool's
trace timeline. `isProfileRecording()` lets you cheaply skip instrumentation
when no trace is being captured.

## Measuring the runtime's own work

Two internal pipelines are worth watching with this:

- **First screen (IFR)** — how much sooner the snapshot paints vs. a
  cold Background-Thread boot ([First-screen](../main-thread/first-screen.md)).
- **Update flushes** — after the deferred style/class serialization change
  ([Renderer internals](../contributing/renderer-internals.md)), tag a style-heavy
  screen's root with a timing flag and compare pipeline durations.

## Verifying

`npm run verify:performance` covers `observe()` registration + entry delivery
driving zoneless CD, the disposer/destroy disconnect, tracing passthrough
(order preserved), and that a `[attr.__lynx_timing_flag]` binding reaches the
element.

> **What that harness does and doesn't prove.** It drives a mock that
> implements `createObserver` and feeds entries back, so it verifies *our*
> half — registration, dispatch, disposal, CD scheduling — and would catch a
> regression in any of it. It cannot prove the engine emits an entry. The
> `performance` device flow does: it fails if the `pipeline` entry for a flagged
> update doesn't arrive.
>
> An earlier version of this page said no entries arrived on 3.7 and 4.2. The
> test then observed `pipeline` without putting `__lynx_timing_flag` on anything an
> update touched, and only a flagged pipeline is reported.
