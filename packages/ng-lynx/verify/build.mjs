// Bundles verify/harness.ts (with the runtime source) into a runnable ESM file
// and executes it. esbuild handles: __DEV__ define, legacy Angular decorators,
// and aliasing the `ng-lynx` specifiers to the package source.
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import * as esbuild from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const pkg = resolve(here, '..');

// Exact-match resolver for the `ng-lynx` specifiers → source files.
const aliasMap = {
  'ng-lynx/internal/ops': resolve(pkg, 'internal/src/ops.ts'),
  'ng-lynx/internal/runtime': resolve(pkg, 'runtime/src/internal.ts'),
  'ng-lynx/main-thread': resolve(pkg, 'main-thread/src/entry-main.ts'),
  'ng-lynx/worklet': resolve(pkg, 'main-thread/src/worklet.ts'),
  'ng-lynx/worklet-runtime': resolve(pkg, 'main-thread/src/worklet-runtime/init.ts'),
  'ng-lynx/internal/worklet-runtime': resolve(pkg, 'main-thread/src/worklet-runtime/index.ts'),
  'ng-lynx/entry-background': resolve(pkg, 'runtime/src/entry-background.ts'),
  'ng-lynx/forms': resolve(pkg, 'runtime/src/forms-public.ts'),
  'ng-lynx/elements': resolve(pkg, 'runtime/src/elements.ts'),
  'ng-lynx/testing': resolve(pkg, 'testing/src/index.ts'),
  'ng-lynx/router': resolve(pkg, 'runtime/src/router.ts'),
  'ng-lynx/http': resolve(pkg, 'runtime/src/http.ts'),
  'ng-lynx/genui': resolve(pkg, 'runtime/src/genui.ts'),
  'ng-lynx': resolve(pkg, 'runtime/src/index.ts'),
};

const aliasPlugin = {
  name: 'ng-lynx-alias',
  setup(build) {
    build.onResolve({ filter: /^ng-lynx(\/|$)/ }, (args) => {
      const target = aliasMap[args.path];
      if (target) return { path: target };
      return null;
    });
  },
};

// pluginAngularLynx's inline 'main thread' transforms, for the fixture
// harness-inline-main-thread.ts uses: the Background form of each file, and its
// Main-Thread half for `file.ts?ng-lynx-main-thread`. From the built plugin, so
// run `npm run build` first.
const inlineFixtures = resolve(here, 'fixtures/inline-main-thread');
const inlinePlugin = {
  name: 'ng-lynx-inline-main-thread',
  setup(build) {
    const core = createRequire(import.meta.url)('../plugin/dist/inline-main-thread.cjs');
    const ts = core.loadTypeScript(pkg);
    build.onResolve({ filter: /\?ng-lynx-main-thread$/ }, (args) => ({
      path: resolve(args.resolveDir, args.path.replace(/\?ng-lynx-main-thread$/, '')),
      namespace: 'ng-lynx-main-thread',
    }));
    build.onLoad({ filter: /.*/, namespace: 'ng-lynx-main-thread' }, (args) => ({
      contents: core.extractForMainThread(ts, args.path, readFileSync(args.path, 'utf8'), core.relativeId(pkg, args.path)),
      loader: 'ts',
      resolveDir: dirname(args.path),
    }));
    build.onLoad({ filter: /\.ts$/ }, (args) => {
      if (!args.path.startsWith(inlineFixtures)) return undefined;
      const text = readFileSync(args.path, 'utf8');
      const out = core.transformForBackground(ts, args.path, text, core.relativeId(pkg, args.path));
      return out === undefined ? undefined : { contents: out, loader: 'ts' };
    });
  },
};

// Which harness to run (default: the hello-world runtime check).
const entry = process.argv[2] ?? 'harness.ts';
const outfile = resolve(here, 'out.mjs');

// Mirrors `enableSelectorQueries` (plugin/src/index.ts) — default `'lazy'`. A
// harness that needs the opt-out path sets `ENABLE_SELECTOR_QUERIES=false`,
// or the eager path sets `ENABLE_SELECTOR_QUERIES=true`. `define`'s value is
// injected as raw source text, so `true`/`false` pass through as literal
// booleans, but `lazy` must be quoted here or it substitutes the bare
// (undefined) identifier `lazy` instead of the string `'lazy'`.
const enableSelectorQueriesEnv = process.env.ENABLE_SELECTOR_QUERIES ?? 'lazy';
const enableSelectorQueries =
  enableSelectorQueriesEnv === 'lazy' ? '"lazy"' : enableSelectorQueriesEnv;

await esbuild.build({
  entryPoints: [resolve(here, entry)],
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node18',
  outfile,
  logLevel: 'info',
  // `npm run coverage` maps what V8 ran back to the sources through this.
  sourcemap: process.env.NODE_V8_COVERAGE ? 'inline' : false,
  sourcesContent: false,
  // The example component lives outside this package; resolve bare imports
  // (e.g. @angular/core) from this package's node_modules.
  nodePaths: [resolve(pkg, 'node_modules')],
  // Build in production mode, like a shipped Lynx bundle: this strips Angular's
  // dev-only checks (ngDevMode) and our renderer's dev warnings (__DEV__), unless a
  // harness of a dev warning sets `VERIFY_DEV=true`.
  define: {
    __DEV__: process.env.VERIFY_DEV === 'true' ? 'true' : 'false',
    ngDevMode: 'false',
    ngServerMode: 'false',
    ngJitMode: 'true',
    __ENABLE_SELECTOR_QUERIES__: enableSelectorQueries,
    // Always on for the harness suite (mirrors `Boolean(firstScreen)` in the
    // real plugin) — harmless for harnesses that never touch first-screen at
    // all (nothing calls `publishEvent` for an unregistered sign before its
    // handler is registered, so the buffering path never activates), and
    // exercised for real by harness-ifr.ts.
    __HAS_FIRST_SCREEN__: 'true',
    // The mock installs the worklet runtime, as a build with
    // `mainThreadModules` does. `WORKLET_RUNTIME=false` runs a harness as a
    // build without it (`<lynx-slider>`'s Background path).
    __WORKLET_RUNTIME__: process.env.WORKLET_RUNTIME === 'false' ? 'false' : 'true',
    // `templateSourceMap` (off, as in a production build); `TEMPLATE_SOURCE_MAP=true`
    // runs a harness as a development build.
    __NG_LYNX_TEMPLATE_SOURCE_MAP__: process.env.TEMPLATE_SOURCE_MAP === 'true' ? 'true' : 'false',
  },
  // GenUI stays unbundled: typedoc (used by the catalog extractor) breaks
  // under bundling, and @preact/signals must stay a single runtime instance —
  // the genui store creates signals, so any harness (or runtime/src/genui
  // code pulled in by one) must observe them through that same copy.
  external: ['@lynx-js/genui', '@lynx-js/genui/*', '@openuidev/lang-core', 'typedoc'],
  tsconfigRaw: {
    compilerOptions: {
      experimentalDecorators: true,
      useDefineForClassFields: false,
    },
  },
  plugins: [aliasPlugin, inlinePlugin],
});

// Run it.
await import(pathToFileURL(outfile).href);
