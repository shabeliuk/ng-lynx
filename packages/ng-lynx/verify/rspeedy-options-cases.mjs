// The rspeedy options verify/rspeedy-options.mjs tries, each as a change to
// packages/device-tests' own config, and what to look for in the build it makes.
// `check` gets { files, bundle, baseline } and returns what it saw, or throws.
//
// A check returns a string (the option did what rspeedy's docs say: `works`), or
// `{ result, saw }`: `builds` is a build that passed with no effect checked, `inert` a build
// that passed where the option should have changed something and nothing did.

const hasFile = (files, pattern) => files.some((file) => pattern.test(file));
const jsChunks = (files) => files.filter((file) => /static\/js\/.*\.js$/.test(file));

function expect(cond, message) {
  if (!cond) throw new Error(message);
}

function chunkSplitCheck({ files, bundle, baseline }) {
  const same = jsChunks(files).length === jsChunks(baseline.files).length && bundle.length === baseline.bundle.length;
  return same
    ? { result: 'inert', saw: `${jsChunks(files).length} JS file, same as the baseline: the code is packed into one .lynx.bundle` }
    : { result: 'works', saw: `${jsChunks(files).length} JS files, bundle ${baseline.bundle.length} → ${bundle.length} bytes` };
}

export const cases = [
  {
    name: 'output.minify: false',
    config: { output: { minify: false } },
    check: ({ bundle, baseline }) => {
      expect(bundle.length > baseline.bundle.length * 1.2, `the bundle only grew from ${baseline.bundle.length} to ${bundle.length} bytes`);
      return `bundle ${baseline.bundle.length} → ${bundle.length} bytes`;
    },
  },
  {
    name: 'output.filenameHash: false',
    config: { output: { filenameHash: false } },
    check: ({ files }) => {
      expect(hasFile(files, /static\/js\/async\/lazy-route\.js$/), `no unhashed lazy-route.js in ${jsChunks(files).join(', ')}`);
      return 'lazy-route.js has no hash';
    },
  },
  {
    name: 'performance.removeConsole: true',
    config: { performance: { removeConsole: true } },
    check: ({ bundle, baseline }) => {
      expect(baseline.bundle.includes('[ng-lynx] bootstrap failed'), 'the baseline has no console message to remove');
      expect(!bundle.includes('[ng-lynx] bootstrap failed'), 'the console.error message is still in the bundle');
      return 'the console.error message is gone';
    },
  },
  {
    name: 'source.define',
    config: { source: { define: { __NG_LYNX_MATRIX_DEFINE__: JSON.stringify('matrix-define-set-by-config') } } },
    check: ({ bundle }) => {
      expect(bundle.includes('matrix-define-set-by-config'), 'the defined value is not in the bundle');
      expect(!bundle.includes('matrix-define-unset'), 'the unset branch is still in the bundle');
      return 'the value replaced the identifier';
    },
  },
  {
    name: 'output.copy',
    config: { output: { copy: [{ from: './public', to: 'matrix-copied' }] } },
    check: ({ files }) => {
      expect(hasFile(files, /matrix-copied\/square\.png$/), 'public/square.png was not copied');
      return 'public/ copied to matrix-copied/';
    },
  },
  {
    name: "performance.chunkSplit: 'all-in-one'",
    config: { performance: { chunkSplit: { strategy: 'all-in-one' } } },
    check: chunkSplitCheck,
  },
  {
    name: "performance.chunkSplit: 'split-by-experience'",
    config: { performance: { chunkSplit: { strategy: 'split-by-experience' } } },
    check: chunkSplitCheck,
  },
  {
    name: "performance.chunkSplit: 'split-by-module'",
    config: { performance: { chunkSplit: { strategy: 'split-by-module' } } },
    check: chunkSplitCheck,
  },
  {
    name: 'output.dataUriLimit: 0',
    config: { output: { dataUriLimit: 0 } },
    check: ({ files }) => {
      expect(hasFile(files, /static\/image\/imported-dot/), 'the small image was not emitted as a file');
      return 'the small image is a file, not an inlined data URI';
    },
  },
  {
    name: "output.legalComments: 'none'",
    config: { output: { legalComments: 'none' } },
    check: () => ({ result: 'builds', saw: 'the build passes; no effect checked' }),
  },
  {
    name: 'output.sourceMap',
    config: { output: { sourceMap: { js: 'source-map' } } },
    check: ({ files }) => {
      const maps = files.filter((file) => file.endsWith('.map')).length;
      return maps > 0 ? `${maps} .map files` : { result: 'inert', saw: 'no .map files: nothing is emitted' };
    },
  },
  {
    name: 'output.cssModules',
    config: { output: { cssModules: { auto: false } } },
    check: () => ({ result: 'builds', saw: 'the build passes; no effect checked' }),
  },
  {
    name: 'performance.printFileSize: false',
    config: { performance: { printFileSize: false } },
    check: () => ({ result: 'builds', saw: 'the build passes; no effect checked' }),
  },
  {
    name: 'performance.buildCache: true',
    config: { performance: { buildCache: true } },
    check: () => ({ result: 'builds', saw: 'the build passes; no effect checked' }),
  },
  {
    name: 'tools.rspack',
    config: { tools: { rspack: { output: { chunkFilename: 'static/js/async/matrix-[name].js' } } } },
    check: ({ files }) => {
      expect(hasFile(files, /matrix-/), `no matrix- chunk in ${jsChunks(files).join(', ')}`);
      return 'tools.rspack reached the config';
    },
  },
  {
    name: 'tools.bundlerChain',
    bundlerChain: (chain) => {
      chain.output.set('chunkFilename', 'static/js/async/chain-[name].js');
    },
    check: ({ files }) => {
      expect(hasFile(files, /chain-/), `no chain- chunk in ${jsChunks(files).join(', ')}`);
      return 'tools.bundlerChain reached the config';
    },
  },
  {
    name: 'source.transformImport',
    config: { source: { transformImport: [{ libraryName: 'not-used-anywhere', customName: 'not-used-anywhere/{{member}}' }] } },
    check: () => ({ result: 'builds', saw: 'the build passes; no effect checked' }),
  },
  {
    name: 'resolve.alias',
    config: { resolve: { alias: { 'matrix-alias': './src/boot-clock.ts' } } },
    check: () => ({ result: 'builds', saw: 'the build passes; no effect checked' }),
  },
];
