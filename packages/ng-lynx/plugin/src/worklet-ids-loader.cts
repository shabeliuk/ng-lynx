/**
 * Writes each worklet's id into the compiled code of both threads (see
 * worklet-ids.cts). Added by `pluginAngularLynx` only when every registration it
 * found can be rewritten; one found only here (in a file the scan didn't read,
 * such as a package's) fails a production build rather than ship an id the
 * minifier changes.
 */
import { loadTypeScript } from './inline-main-thread.cjs';
import { analyzeWorkletIds, mayRegisterWorklets, writeWorkletIds } from './worklet-ids.cjs';

interface LoaderContext {
  rootContext: string;
  mode?: string;
  resourcePath: string;
  cacheable?(flag?: boolean): void;
  callback(error: Error | null, code?: string, map?: unknown): void;
  emitError(error: Error): void;
  emitWarning(error: Error): void;
}

function workletIdsLoader(this: LoaderContext, source: string, map?: unknown): void {
  this.cacheable?.(true);
  if (!mayRegisterWorklets(source)) return this.callback(null, source, map);
  const { insertions, unresolved } = analyzeWorkletIds(loadTypeScript(this.rootContext), this.resourcePath, source);
  for (const { why } of unresolved) {
    const problem = new Error(
      `[ng-lynx] ${this.resourcePath} ${why}, so its worklet id would be lost in a minified build. `
        + "Pass the id yourself: defineWorklet('name', fn).",
    );
    // A dev build isn't minified, so it still works there.
    if (this.mode === 'production') this.emitError(problem);
    else this.emitWarning(problem);
  }
  this.callback(null, writeWorkletIds(source, insertions), map);
}

export = workletIdsLoader;
