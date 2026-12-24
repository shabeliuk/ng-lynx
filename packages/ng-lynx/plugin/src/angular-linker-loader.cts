/**
 * The rspack loader behind `applyAngularLinker` (index.ts): runs the Angular linker over a
 * file that carries partial declarations, and hands every other file on untouched.
 *
 * The file's text decides, not its path. ng-lynx's own runtime and `@angular/*` have partial
 * declarations, and so does every other Angular library on npm: a list of paths misses those,
 * and an unlinked declaration only fails in the running app ("JIT compiler unavailable").
 */
interface Options {
  /** Babel's plugin from `@angular/compiler-cli/linker/babel`. */
  linkerPlugin: unknown;
  needsLinking(path: string, source: string): boolean;
}

interface LoaderContext {
  resourcePath: string;
  sourceMap?: boolean;
  getOptions(): Options;
  async(): (error: unknown, source?: string, map?: unknown) => void;
}

/** The part of `@babel/core` used here; the package ships no types of its own. */
interface Babel {
  transformAsync(source: string, options: object): Promise<{ code?: string | null; map?: unknown } | null>;
}

const { transformAsync } = require('@babel/core') as Babel;

function angularLinkerLoader(this: LoaderContext, source: string, map?: unknown): void {
  const done = this.async();
  const { linkerPlugin, needsLinking } = this.getOptions();
  if (!needsLinking(this.resourcePath, source)) {
    done(null, source, map);
    return;
  }
  transformAsync(source, {
    filename: this.resourcePath,
    babelrc: false,
    configFile: false,
    browserslistConfigFile: false,
    compact: false,
    sourceType: 'unambiguous',
    inputSourceMap: false,
    sourceMaps: this.sourceMap === true,
    plugins: [linkerPlugin],
  }).then(
    (result) => done(null, result?.code ?? source, result?.map ?? undefined),
    (error: unknown) => done(error),
  );
}

export = angularLinkerLoader;
