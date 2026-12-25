import type { Quote } from './work.js';
import { frameStats, type FrameStats } from './frames.js';

/** `background`: on the thread Angular runs on in ng-lynx. `ui`: on the thread that draws. */
export type Where = 'background' | 'ui';

export type Load =
  /** Nothing but the animation: what this device can do. */
  | { kind: 'idle' }
  /** The app is busy for exactly this long, twice a second. */
  | { kind: 'burn'; ms: number }
  /** Parse, group and sort 20,000 trades, then update the 20 rows on screen, twice a second. */
  | { kind: 'feed' }
  /** New values for `count` rows, ten times a second: Angular's own work, and the renderer's. */
  | { kind: 'rows'; count: number; lazy?: boolean };

export interface Case {
  id: string;
  load: Load;
  where: Where;
}

/** What the suite needs from a platform. ng-lynx and the web page each have one. */
export interface Platform {
  readonly name: string;
  /** The JavaScript engine and version the app runs on, as the platform tells it. */
  readonly engine: string;
  /** Where Angular itself runs. */
  readonly angularOn: Where;
  readonly cases: readonly Case[];
  /** Start keeping the time between frames, on the UI thread. */
  startRecording(): Promise<unknown>;
  stopRecording(): Promise<number[]>;
  /** Make what `load` needs, and show its rows the way it wants them, before anything is measured. */
  prepare(load: Load, where: Where): Promise<unknown>;
  /** Do `load`'s work on `where`. Resolves with new values for the first rows, or nothing. */
  work(load: Load, where: Where, round: number): Promise<Quote[] | undefined>;
  /** Mount `count` rows, wait until they are applied, and take them off again. */
  mount(count: number, lazy: boolean): Promise<{ script: number; applied: number }>;
  readonly mounts: readonly { id: string; count: number; lazy: boolean }[];
  /** One call to the UI thread and back. Nothing to measure on one thread. */
  ping?(): Promise<unknown>;
}

export interface CaseResult extends FrameStats {
  id: string;
  /** The median time one piece of work took, call to result. */
  work: number;
  gaps: number[];
}
export interface MountResult extends FrameStats {
  id: string;
  script: number;
  applied: number;
}
export interface SuiteResult {
  platform: string;
  engine: string;
  cases: CaseResult[];
  mounts: MountResult[];
  /** Milliseconds for one call across the threads and back, sorted. */
  pings: number[];
}

const WINDOW_MS = 3000;
export const PERIOD: Record<Load['kind'], number> = { idle: 500, burn: 500, feed: 500, rows: 100 };

export const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const median = (values: number[]): number => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

async function runCase(platform: Platform, test: Case, show: (quotes: Quote[]) => void): Promise<CaseResult> {
  await platform.prepare(test.load, test.where);
  await sleep(300);
  await platform.startRecording();
  const times: number[] = [];
  const end = Date.now() + WINDOW_MS;
  for (let round = 0; Date.now() < end; round++) {
    const start = Date.now();
    const quotes = await platform.work(test.load, test.where, round);
    times.push(Date.now() - start);
    if (quotes) show(quotes);
    await sleep(Math.max(0, PERIOD[test.load.kind] - (Date.now() - start)));
  }
  const gaps = await platform.stopRecording();
  return { id: test.id, work: median(times), gaps, ...frameStats(gaps) };
}

/** Everything once. Repeat it, and take medians, for numbers worth quoting. */
export async function runSuite(
  platform: Platform,
  show: (quotes: Quote[]) => void,
  progress: (text: string) => void,
  only?: string,
): Promise<SuiteResult> {
  const result: SuiteResult = { platform: platform.name, engine: platform.engine, cases: [], mounts: [], pings: [] };
  for (const test of platform.cases) {
    if (only && !test.id.startsWith(only)) continue;
    progress(test.id);
    result.cases.push(await runCase(platform, test, show));
  }
  if (only) return result;
  for (const test of platform.mounts) {
    progress(test.id);
    await sleep(500);
    await platform.startRecording();
    await sleep(200);
    const times = await platform.mount(test.count, test.lazy);
    // The frame the mount held up is over only when the next one is drawn.
    await sleep(300);
    const gaps = await platform.stopRecording();
    result.mounts.push({ id: test.id, ...times, ...frameStats(gaps) });
  }
  if (platform.ping) {
    progress('ping');
    for (let i = 0; i < 100; i++) {
      const start = performanceNow();
      await platform.ping();
      result.pings.push(Math.round((performanceNow() - start) * 100) / 100);
    }
    result.pings.sort((a, b) => a - b);
  }
  return result;
}

export const performanceNow = (): number => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
