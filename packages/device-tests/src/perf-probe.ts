/**
 * Every performance entry the engine delivers, from the first moment: `loadBundle`
 * arrives once, as the first render completes, so an observer made later misses it.
 * `index.ts` imports this early. The performance screen reads what it collected.
 */
export const perfSeen: Record<string, { count: number; last: Record<string, unknown> }> = {};
/** `ok`, or why there is no observer. */
export let perfStatus = 'not started';

try {
  const perf = lynx.performance as unknown as { createObserver?: unknown } | undefined;
  if (typeof perf?.createObserver !== 'function') {
    perfStatus = `no createObserver (performance is ${typeof perf})`;
  } else {
    lynx.performance
      .createObserver((entry) => {
        const key = `${entry.entryType}.${entry.name}`;
        perfSeen[key] = { count: (perfSeen[key]?.count ?? 0) + 1, last: entry as unknown as Record<string, unknown> };
      })
      .observe(['init', 'metric', 'pipeline', 'resource']);
    perfStatus = 'ok';
  }
} catch (err) {
  perfStatus = `threw ${(err as Error).message}`;
}
