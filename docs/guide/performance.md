# Performance

What two threads do for an ng-lynx app, what they don't, and how to measure your own.

## Two threads, measured

![Every frame of three seconds, with the app busy for 200 ms twice a second. ng-lynx is a flat line at 17 ms. The same work on one thread, in Lynx and in a web page, shows six freezes of about 215 ms.](../images/two-threads.svg)

[`examples/performance`](../../examples/performance) keeps an app busy and counts every frame the screen
draws, three ways: with the work on the Background Thread, where ng-lynx runs Angular; with the same work
on Lynx's UI thread, so that only the thread differs; and with the same Angular component as a web page.
Its [README](../../examples/performance/README.md) has the method, and the command that runs it.

Each cell is the frames drawn per second, and the longest time one frame stayed on screen.

**iOS simulator** (iPhone 17 Pro, iOS 26.5; web page in Safari):

| Work | ng-lynx | One thread: the same work on Lynx's UI thread | One thread: Angular web page |
| --- | --- | --- | --- |
| None | 60 fps, 21 ms | | 60 fps, 22 ms |
| Busy 50 ms, twice a second | 60 fps, 21 ms | 54 fps, 67 ms | 58 fps, 66 ms |
| Busy 100 ms, twice a second | 60 fps, 22 ms | 48 fps, 116 ms | 52 fps, 116 ms |
| Busy 200 ms, twice a second | 60 fps, 22 ms | 36 fps, 216 ms | 40 fps, 217 ms |
| Parse and sort 1 MB of JSON, twice a second | 60 fps, 22 ms | 59 fps, 49 ms | 60 fps, 29 ms |
| New values in 20 rows, ten times a second | 59 fps, 34 ms | | 60 fps, 22 ms |
| New values in 100 rows, ten times a second | 45 fps, 51 ms | | 60 fps, 26 ms |
| The same, in a list with `*lynxLazyFor` | 60 fps, 24 ms | | |

**Android emulator** (Android 15; web page in Chrome 124):

| Work | ng-lynx | One thread: the same work on Lynx's UI thread | One thread: Angular web page |
| --- | --- | --- | --- |
| None | 60 fps, 22 ms | | 60 fps, 20 ms |
| Busy 50 ms, twice a second | 60 fps, 22 ms | 56 fps, 61 ms | 58 fps, 54 ms |
| Busy 100 ms, twice a second | 60 fps, 21 ms | 50 fps, 114 ms | 52 fps, 107 ms |
| Busy 200 ms, twice a second | 60 fps, 22 ms | 38 fps, 213 ms | 40 fps, 212 ms |
| Parse and sort 1 MB of JSON, twice a second | 60 fps, 22 ms | 59 fps, 33 ms | 60 fps, 20 ms |
| New values in 20 rows, ten times a second | 60 fps, 23 ms | | 60 fps, 21 ms |
| New values in 100 rows, ten times a second | 60 fps, 25 ms | | 60 fps, 21 ms |
| The same, in a list with `*lynxLazyFor` | 60 fps, 26 ms | | |

A list appears, all rows at once. *Angular* is the time change detection took, *done* is when the rows were
applied (in the web page, laid out), and *UI held* the longest frame meanwhile:

| | iOS: Angular | done | UI held | Android: Angular | done | UI held |
| --- | --- | --- | --- | --- | --- | --- |
| ng-lynx, 1,000 rows, `@for` | 26 ms | 135 ms | 132 ms | 262 ms | 349 ms | 96 ms |
| ng-lynx, 1,000 rows, `*lynxLazyFor` | 4 ms | 47 ms | 76 ms | 14 ms | 40 ms | 37 ms |
| ng-lynx, 10,000 rows, `*lynxLazyFor` | 9 ms | 178 ms | 182 ms | 41 ms | 129 ms | 99 ms |
| Web page, 1,000 rows, `@for` | 9 ms | 56 ms | 70 ms | 15 ms | 68 ms | 73 ms |
| Web page, 10,000 rows, `@for` | 77 ms | 1,560 ms | 1,578 ms | 160 ms | 668 ms | 682 ms |

A finger drags the card for three seconds, with the app busy for 200 ms twice a second (iOS, three drags
each). The card is moved by a worklet in both:

| The work runs on | Finger moves handled | Longest wait between two |
| --- | --- | --- |
| the Background Thread | 185 | 17 to 20 ms |
| the UI thread | 118 to 119 | 215 to 221 ms |

A call to the UI thread and back takes about 0.5 ms on iOS and 1.7 ms on Android, on average.

**What it says:**

- **App work doesn't reach the screen.** On one thread, the freeze is as long as the work. On two, the
  frames are the same as with no work at all.
- **Short work shows no difference.** This Mac parses and sorts the 1 MB in 7 to 26 ms, which costs one
  thread two or three frames at most, and the browser nothing you'd see. The gain starts with work longer than
  a few frames. A phone is slower than this Mac, so it gets there with less data.
- **Applying changes is the UI thread's job, and isn't free.** On the iOS simulator, 100 changed rows held
  it for about 30 ms each time, which costs one or two frames. Most of that is the engine laying out text
  ([the next section](#what-an-update-costs-on-ios)). On the Android emulator the same update took 9 ms and
  fitted in a frame. In a list with `*lynxLazyFor`, iOS keeps 60 fps too.
- **Rendering splits in two.** On Android, Angular needed 262 ms for 1,000 rows, and the UI thread was held
  for 96. On iOS nearly all of the time is the UI thread's, so there a long `@for` still freezes the screen
  once, and the browser is quicker. `*lynxLazyFor` is the answer on both. (A web page can leave rows out
  too, with a virtual scroller. That wasn't measured.)

**How far to trust it.** Measured 2026-12-25 on one M1 Pro Mac, with production builds on Lynx Explorer 4.3:
medians of five rounds, three seconds each, on a Mac that was at least 70% idle throughout. (The JSON and
`*lynxLazyFor` rows are from later runs the same day.) Between rounds, a case's longest frame differed by up
to 16 ms, with one exception: a single 97 ms frame in one of the five rounds with the work in the background
(iOS, 100 ms). A screen recording confirms the counter: the ball stood still six times, for 203 to 218 ms,
all of them while the work was on the UI thread. **No phone has been measured.** A simulator has the Mac's
processor, so expect other absolute numbers there.

## What an update costs on iOS

New values in 100 rows change 200 texts. ng-lynx's own part on the UI thread, reading the batch and handing
it to the engine, takes about 1 ms of the 29. The rest is inside Lynx, in one pass that has to finish before
the next frame:

- **Text is the expensive part.** iOS lays out each changed text again, whether or not it's on screen, and
  even when it has a fixed width and height. Text seen before is cheaper: the engine keeps the layouts it made.
- **Lynx Explorer also writes a log line for each text it lays out.** Without them, the update took 21 ms
  instead of 29, and the 100 rows of the lab ran at 50 fps instead of 45.

Most of that text is off the screen, which is why `*lynxLazyFor` solves it: it builds and updates only the
rows on screen and a few around them.

One kind of change at a time, in 100 rows, ten times a second. *UI held* is how long one update kept the UI
thread; what the system then draws comes on top:

| What changes in each row | UI held | without the log lines |
| --- | --- | --- |
| Two texts, a color class and a bar's width | 29 ms, 41 fps | 21 ms, 49 fps |
| Two texts | 27 ms, 43 fps | 18 ms, 51 fps |
| Two texts, back and forth between the same two values | 11 ms, 58 fps | 11 ms, 57 fps |
| A text's color class | 13 ms, 57 fps | 12 ms, 59 fps |
| A view's `width` | 10 ms, 60 fps | 9 ms, 60 fps |
| A view's `transform` | 8 ms, 60 fps | 8 ms, 60 fps |
| A view's `background-color` | 6 ms, 60 fps | 6 ms, 60 fps |

*iOS simulator, Lynx 4.3, medians of three rounds, 2026-12-25, from a copy of the lab with a switch for each
kind of change. The log lines were switched off in the running Explorer, with the call below.*

**In your own app,** the `LynxService/Log` pod writes the same lines, in release builds too, going by the
engine's source. If you include it, turn them off when the app starts, in Objective-C:

```objc
#import <LynxBase/LynxLog.h>

SetMinimumLoggingLevel(LynxLogLevelWarning);
```

## What to do with it

- **Put work in services, not in worklets.** Everything in a component or a service is on the Background
  Thread already. There is no worker to set up, and nothing to post back and forth.
- **What must react while the app is busy goes on the Main Thread:** a drag, a swipe, a pressed state.
  That's what [worklets](../main-thread/worklets.md) and [gestures](../main-thread/gestures.md) are for. An
  ordinary `(tap)` handler is Angular code, so it waits for the work before it, like any other.
- **Keep the worklet itself short.** It is on the thread that draws: 100 ms there is a 100 ms freeze, as
  the one-thread columns show.
- **Change little at a time.** The Main Thread applies every change, so its cost grows with the number of
  elements that changed, not with the work it took to find out. Use `track` with a stable key, `OnPush`,
  and signals that keep unchanged objects, so that a row that didn't change sends nothing.
- **Lists that update: [`LynxLazyFor`](virtual-lists.md),** from a few dozen rows on. It builds the rows on
  screen and a few around them, so new values for the others cost the UI thread nothing.
- **Move and resize with `transform`,** not `width` or `left`: it needs no layout.
- **Show the first screen sooner** with a [first-screen snapshot](../main-thread/first-screen.md).
- **Animate with CSS or `animate()`** where you can: the engine runs those with no JavaScript per frame
  ([Animations](../main-thread/animations.md)).

## The performance API: `LynxPerformance`

Lynx exposes a standardized performance interface on the Background Thread
(`lynx.performance`): a **PerformanceObserver** for pipeline and metric entries
(FCP, TTI, actual-FMP, per-update render pipelines) and a **tracing** API that
feeds Lynx DevTool. `LynxPerformance` (`providedIn: 'root'`) surfaces both to
Angular code and disconnects observers on app teardown.

### Observing metrics & pipelines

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

### Which entries arrive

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

### Naming a render pipeline (`__lynx_timing_flag`)

To measure a *specific* update, tag an element the update touches with a
`__lynx_timing_flag` — the resulting `pipeline` entry carries it as
`identifier`:

```html
<view [attr.__lynx_timing_flag]="'checkout-render'">…</view>
```

The attribute rides through the renderer like any other (no special support
needed). Observe `'pipeline'` entries and filter by `identifier` to time that
update's full pipeline (framework render → resolve → layout → paint).

### Tracing (Lynx DevTool)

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

### Measuring the runtime's own work

Two internal pipelines are worth watching with this:

- **First screen (IFR)** — how much sooner the snapshot paints vs. a
  cold Background-Thread boot ([First-screen](../main-thread/first-screen.md)).
- **Update flushes** — after the deferred style/class serialization change
  ([Renderer internals](../contributing/renderer-internals.md)), tag a style-heavy
  screen's root with a timing flag and compare pipeline durations.

### Verifying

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
