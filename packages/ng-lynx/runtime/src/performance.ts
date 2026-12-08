/**
 * Performance API — `LynxPerformance`, a DI wrapper over `lynx.performance`.
 *
 * Lynx exposes a standardized performance interface on the Background Thread
 * (`lynx.performance`): a **PerformanceObserver** for pipeline/metric entries
 * (FCP, TTI, actual-FMP, per-update render pipelines) and a **tracing** API
 * (`profileStart`/`profileEnd`/`profileMark`) that feeds Lynx DevTool. This
 * service surfaces both to Angular code (services, components) and cleans up
 * observers on app teardown.
 *
 * Shapes verified against `@lynx-js/types@3.7.0` and `@lynx-js/web-core`
 * (which backs `createObserver` / `addTimingListener` on the emitter).
 *
 * ## Naming a render pipeline
 *
 * To measure a specific update, put a `__lynx_timing_flag` attribute on an
 * element the update touches — the resulting `PipelineEntry` carries that flag
 * as its `identifier`:
 *
 * ```html
 * <view [attr.__lynx_timing_flag]="'checkout-render'">…</view>
 * ```
 *
 * The attribute rides through the renderer like any other, so no special
 * support is needed; observe `'pipeline'` entries and filter by `identifier`.
 */
import { Injectable, type OnDestroy } from '@angular/core';

// ---------------------------------------------------------------------------
// Native Lynx performance surface (module-local ambient; real types come from
// @lynx-js/types' background-thread/performance).
// ---------------------------------------------------------------------------

/** Base performance entry; `entryType` discriminates the concrete shape. */
export interface LynxPerformanceEntry {
  name: string;
  entryType: string;
  [key: string]: unknown;
}

/** A named metric (FCP / TTI / actual-FMP …). */
export interface LynxPerformanceMetric {
  name: string;
  duration: number;
  [key: string]: unknown;
}

/**
 * One timed span, as the engine's `PerformanceMetric` describes it: `duration` is
 * `endTimestamp - startTimestamp`, in milliseconds. The timestamps are Unix times in
 * milliseconds, and the `…Name` fields say which entry fields they came from.
 */
export interface LynxTimedMetric {
  name: string;
  duration: number;
  startTimestampName: string;
  startTimestamp: number;
  endTimestampName: string;
  endTimestamp: number;
}

/**
 * What the Main Thread and the host measured around a pipeline. `hostPlatformType` is
 * `'iOS'`, `'Android'` or `'Harmony'`; Android adds `measureStart`/`measureEnd`,
 * `layoutStart`/`layoutEnd` and `drawStart`/`drawEnd`. Nothing but the type was seen on iOS.
 */
export interface LynxHostPlatformTiming {
  hostPlatformType: string;
  [key: string]: unknown;
}

/**
 * The framework's share of a pipeline. The docs name the field `frameworkPipelineTiming`
 * and ReactLynx fills it (`dsl`, `stage`, `diffVdomStart`, …); the engine sends it as
 * `frameworkRenderingTiming`, and for an Angular app it is `{}`: nothing in ng-lynx reports into it.
 */
export type LynxFrameworkTiming = Record<string, unknown>;

/**
 * A render-pipeline entry (`entryType: 'pipeline'`). `identifier` is the timing flag: the
 * `__lynx_timing_flag` of the element the update touched, or `''`.
 *
 * Seen on Lynx Explorer 4.2 (iOS simulator), where `name` is `'pipeline'` and these fields
 * arrive: `pipelineEnd`, `paintEnd`, `resolveEnd`, `layoutStart`, `layoutEnd`,
 * `layoutUiOperationExecuteStart`/`End`, `paintingUiOperationExecuteEnd`, `identifier`,
 * `instanceId`, `frameworkRenderingTiming` and `hostPlatformTiming`. The rest are in the
 * docs for newer engines, so they're optional until a device sends them. Times are Unix
 * milliseconds.
 */
export interface LynxPipelineEntry extends LynxPerformanceEntry {
  entryType: 'pipeline';
  /**
   * `'pipeline'` on 4.2. The docs list `updateTriggeredByBts`, `updateTriggeredByNative`,
   * `updateGlobalProps`, `setNativeProps`, `loadBundle`, `reloadBundleFromNative` and
   * `reloadBundleFromBts` for newer engines.
   */
  name: string;
  identifier: string;
  instanceId?: number;
  pipelineStart?: number;
  pipelineEnd: number;
  mtsRenderStart?: number;
  mtsRenderEnd?: number;
  resolveStart?: number;
  resolveEnd: number;
  layoutStart: number;
  layoutEnd: number;
  paintingUiOperationExecuteStart?: number;
  paintingUiOperationExecuteEnd: number;
  layoutUiOperationExecuteStart: number;
  layoutUiOperationExecuteEnd: number;
  paintEnd: number;
  frameworkRenderingTiming?: LynxFrameworkTiming;
  frameworkPipelineTiming?: LynxFrameworkTiming;
  hostPlatformTiming?: LynxHostPlatformTiming;
  actualFmp?: LynxTimedMetric;
  lynxActualFmp?: LynxTimedMetric;
  totalActualFmp?: LynxTimedMetric;
}

/**
 * The first render of a bundle (`name: 'loadBundle'`), once, when it has painted. From the
 * docs; Lynx Explorer 4.2 didn't send it, so it's untested here.
 */
export interface LynxLoadBundleEntry extends LynxPipelineEntry {
  name: 'loadBundle';
  loadBundleStart: number;
  loadBundleEnd: number;
  parseStart: number;
  parseEnd: number;
  loadBackgroundStart: number;
  loadBackgroundEnd: number;
  loadCoreStart: number;
  loadCoreEnd: number;
  createLynxStart: number;
  createLynxEnd: number;
  /** Only when the host app gave the container's timestamps (`LynxView.setExtraTiming`). */
  openTime?: number;
  containerInitStart?: number;
  containerInitEnd?: number;
  prepareTemplateStart?: number;
  prepareTemplateEnd?: number;
  fcp?: LynxTimedMetric;
  /** Always there: `paintEnd - loadBundleStart`. */
  lynxFcp: LynxTimedMetric;
  totalFcp?: LynxTimedMetric;
}

/** `lynx.reload()` or the host's reload (`reloadBundleFromBts`, `reloadBundleFromNative`). From the docs; untested. */
export interface LynxReloadBundleEntry extends LynxPipelineEntry {
  name: 'reloadBundleFromBts' | 'reloadBundleFromNative';
  reloadBundleStart: number;
  reloadBundleEnd: number;
  reloadBackgroundStart: number;
  reloadBackgroundEnd: number;
  loadCoreStart: number;
  loadCoreEnd: number;
  createLynxStart: number;
  createLynxEnd: number;
  fcp?: LynxTimedMetric;
  lynxFcp?: LynxTimedMetric;
  totalFcp?: LynxTimedMetric;
}

/** A lazy bundle (`fetchBundle`, a dynamic component) loaded: `entryType: 'resource'`. From the docs; untested. */
export interface LynxLazyBundleEntry extends LynxPerformanceEntry {
  entryType: 'resource';
  name: 'lazyBundle';
  componentUrl: string;
  /** In bytes. */
  size: number;
  mode: 'preload' | 'normal' | string;
  sync: boolean;
  loadSuccess: boolean;
  requireStart: number;
  requireEnd: number;
  decodeStart: number;
  decodeEnd: number;
}

/**
 * The container's, the view's and the Background runtime's own start-up timings
 * (`entryType: 'init'`). The docs mark them deprecated since Lynx 3.7 in favour of
 * {@link LynxLoadBundleEntry}. Untested.
 */
export interface LynxInitEntry extends LynxPerformanceEntry {
  entryType: 'init';
  name: 'container' | 'lynxview' | 'backgroundRuntime';
}

/**
 * `fcp` and `actualFmp` (`entryType: 'metric'`), deprecated since Lynx 3.7: read
 * {@link LynxLoadBundleEntry} and {@link LynxPipelineEntry} instead. Untested.
 */
export interface LynxMetricEntry extends LynxPerformanceEntry {
  entryType: 'metric';
  name: 'fcp' | 'actualFmp';
}

/** Every entry shape `LynxPerformance.observe` can hand over. */
export type LynxTypedPerformanceEntry =
  | LynxPipelineEntry
  | LynxLoadBundleEntry
  | LynxReloadBundleEntry
  | LynxLazyBundleEntry
  | LynxInitEntry
  | LynxMetricEntry;

/** Narrow an entry to a render pipeline: `entryType: 'pipeline'`, whatever its `name`. */
export function isPipelineEntry(entry: LynxPerformanceEntry): entry is LynxPipelineEntry {
  return entry.entryType === 'pipeline';
}

/** Narrow an entry to the bundle's first render. */
export function isLoadBundleEntry(entry: LynxPerformanceEntry): entry is LynxLoadBundleEntry {
  return entry.entryType === 'pipeline' && entry.name === 'loadBundle';
}

/** Narrow an entry to a lazy bundle's load. */
export function isLazyBundleEntry(entry: LynxPerformanceEntry): entry is LynxLazyBundleEntry {
  return entry.entryType === 'resource' && entry.name === 'lazyBundle';
}

/** Optional tracing context for `profileStart` / `profileMark`. */
export interface LynxTraceOption {
  flowId?: number;
  flowIds?: number[];
  args?: Record<string, string>;
}

interface NativePerformanceObserver {
  observe(entryTypes: string[]): void;
  disconnect(): void;
}

interface NativePerformance {
  createObserver?(callback: (entry: LynxPerformanceEntry) => void): NativePerformanceObserver;
  profileStart?(name: string, option?: LynxTraceOption): void;
  profileEnd?(): void;
  profileMark?(name: string, option?: LynxTraceOption): void;
  profileFlowId?(): number;
  isProfileRecording?(): boolean;
}

// eslint-disable-next-line no-var
declare var lynx: { performance?: NativePerformance } | null | undefined;

declare const __DEV__: boolean;

function getPerformance(): NativePerformance | undefined {
  return typeof lynx !== 'undefined' ? lynx?.performance : undefined;
}

/**
 * Injectable wrapper over `lynx.performance`.
 *
 * @example
 * ```ts
 * export class MetricsService {
 *   private readonly perf = inject(LynxPerformance);
 *   readonly fcp = signal<number | undefined>(undefined);
 *   constructor() {
 *     this.perf.observe(['metric.fcp'], (entry) => {
 *       this.fcp.set((entry['fcp'] as { duration: number } | undefined)?.duration);
 *     });
 *   }
 * }
 * ```
 * @public
 */
@Injectable({ providedIn: 'root' })
export class LynxPerformance implements OnDestroy {
  private readonly observers: NativePerformanceObserver[] = [];

  /**
   * Observe performance entries of the given types (e.g. `['pipeline']`,
   * `['metric.fcp', 'metric.actual-fmp']`). Returns a disposer; all observers are
   * also disconnected when the app (root injector) is destroyed. No-op when
   * the runtime lacks `lynx.performance.createObserver`.
   */
  observe(
    entryTypes: string[],
    callback: (entry: LynxPerformanceEntry) => void,
  ): () => void {
    const perf = getPerformance();
    if (!perf?.createObserver) {
      if (__DEV__) {
        console.warn(
          '[ng-lynx] LynxPerformance.observe: lynx.performance.createObserver '
            + 'is unavailable in this environment; observe() is a no-op.',
        );
      }
      return () => {};
    }
    const observer = perf.createObserver((entry) => callback(entry));
    observer.observe(entryTypes);
    this.observers.push(observer);
    let disposed = false;
    return () => {
      if (disposed) return;
      disposed = true;
      observer.disconnect();
      const i = this.observers.indexOf(observer);
      if (i >= 0) this.observers.splice(i, 1);
    };
  }

  /** Begin a tracing span (Lynx DevTool). Pair with {@link profileEnd}. */
  profileStart(name: string, option?: LynxTraceOption): void {
    getPerformance()?.profileStart?.(name, option);
  }

  /** End the most recent tracing span. */
  profileEnd(): void {
    getPerformance()?.profileEnd?.();
  }

  /** Emit an instant trace mark (optionally linked via `flowId`). */
  profileMark(name: string, option?: LynxTraceOption): void {
    getPerformance()?.profileMark?.(name, option);
  }

  /** A unique flow id for correlating trace spans/marks. `0` if unsupported. */
  profileFlowId(): number {
    return getPerformance()?.profileFlowId?.() ?? 0;
  }

  /** Whether the device is currently recording a trace. */
  isProfileRecording(): boolean {
    return getPerformance()?.isProfileRecording?.() ?? false;
  }

  ngOnDestroy(): void {
    for (const observer of this.observers) observer.disconnect();
    this.observers.length = 0;
  }
}
