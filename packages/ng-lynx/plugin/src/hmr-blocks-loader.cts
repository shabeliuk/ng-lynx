/** Runs hmr-blocks.cts on compiled components; `pluginAngularLynx` adds it to dev builds only. */
import { stampBlockHashes } from './hmr-blocks.cjs';
import { loadTypeScript } from './inline-main-thread.cjs';

interface LoaderContext {
  rootContext: string;
  cacheable?(flag?: boolean): void;
  callback(error: Error | null, code?: string, map?: unknown): void;
}

function hmrBlocksLoader(this: LoaderContext, source: string, map?: unknown): void {
  this.cacheable?.(true);
  // Only a compiled component has a definition to compare.
  if (!source.includes('ɵɵdefineComponent')) return this.callback(null, source, map);
  this.callback(null, stampBlockHashes(loadTypeScript(this.rootContext), source), map);
}

export = hmrBlocksLoader;
