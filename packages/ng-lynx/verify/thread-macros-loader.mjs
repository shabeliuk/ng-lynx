// The thread-macros loader on its own (plugin/src/thread-macros-loader.cts): it flips
// the thread macros for Main-Thread modules, and warns when a file reached the
// Main-Thread layer only through an import while its 'main thread' functions are
// Background-Thread stand-ins (a file with inline functions that isn't in
// `mainThreadModules`). thread-macros-build.mjs covers the macros through a real build.
//
// Run with: `npm run verify:thread-macros-loader` (after `npm run build`).
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const loader = require('../plugin/dist/thread-macros-loader.cjs');

let passed = 0;
function assert(cond, label) {
  if (!cond) {
    console.error(`✗ ${label}`);
    process.exit(1);
  }
  passed += 1;
  console.log(`✓ ${label}`);
}

function run(source, { query = '', file = '/app/src/shared/helpers.ts' } = {}) {
  const warnings = [];
  const context = {
    cacheable() {},
    emitWarning(error) {
      warnings.push(error.message);
    },
    resourcePath: file,
    resourceQuery: query,
    rootContext: '/app',
  };
  const out = loader.call(context, source);
  return { out, warnings };
}

const backgroundForm = `import { ɵinlineMainThread as __ngInlineMainThread } from 'ng-lynx'; `
  + `export const double = __ngInlineMainThread("__ngInline:src/shared/helpers.ts:1:1", () => ({}), function (x) { 'main thread'; return x * 2; });`;

{
  const { out, warnings } = run('if (__MAIN_THREAD__ && !__BACKGROUND__) a(); if (__LEPUS__ || __JS__) b();');
  assert(out === 'if (true && !false) a(); if (true || false) b();', 'flips the four macros');
  assert(warnings.length === 0, 'plain Main-Thread code gets no warning');
}

{
  const { warnings } = run(backgroundForm);
  assert(warnings.length === 1, 'the Background form of a file, imported on the Main Thread, gets a warning');
  assert(warnings[0].includes('src/shared/helpers.ts') && warnings[0].includes('`mainThreadModules`'), 'which names the file, relative to the project, and the option');
}

{
  const { warnings } = run(backgroundForm, { query: '?ng-lynx-main-thread' });
  assert(warnings.length === 0, "a file's Main-Thread half is not reported");
}

{
  const { warnings } = run('export function ɵinlineMainThread(id, capture, fn) { return fn; }');
  assert(warnings.length === 0, "the runtime's own definition of the helper is not reported");
}

console.log(`\nthread-macros-loader: ${passed} checks passed`);
