// The build step that writes worklet ids into `defineWorklet(fn)` and friends, so the
// minifier is free to rename `fn` (plugin/src/worklet-ids.cts). First which calls it
// rewrites and which it must refuse, then packages/device-tests through a real build:
// every id in both threads' bundles, and function names not kept for the whole app.
// The `main-thread` and `gesture` device flows run those worklets on a real engine.
//
// Run `npm run build` first.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const pkg = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const appDir = path.resolve(pkg, '../device-tests');
const { analyzeWorkletIds, writeWorkletIds, findUnresolvedWorkletIds } = require('../plugin/dist/worklet-ids.cjs');
const ts = require('typescript');

let passed = 0;
function assert(cond, label) {
  if (!cond) {
    console.error(`✗ ${label}`);
    process.exit(1);
  }
  passed += 1;
  console.log(`✓ ${label}`);
}

const IMPORT = "import { defineWorklet, registerWorklet, defineMainThreadFunction } from 'ng-lynx/worklet';\n";
const analyze = (body) => {
  const text = body.includes('ng-lynx/') ? body : IMPORT + body;
  const result = analyzeWorkletIds(ts, '/app/src/worklets.ts', text);
  return { ...result, code: writeWorkletIds(text, result.insertions) };
};
const rewrites = (label, body, call) => {
  const { code, unresolved } = analyze(body);
  assert(unresolved.length === 0 && code.includes(call), `writes the id for ${label}`);
};
const refuses = (label, body) => {
  const { insertions, unresolved } = analyze(body);
  assert(unresolved.length > 0 && insertions.length === 0, `refuses ${label}`);
};
const leaves = (label, body) => {
  const { insertions, unresolved } = analyze(body);
  assert(unresolved.length === 0 && insertions.length === 0, `leaves ${label} alone`);
};

rewrites('a named function expression', 'export const a = defineWorklet(function aMT() {});', 'defineWorklet("aMT", function aMT');
rewrites('a function declared in the file, with type arguments', 'function bMT() {}\ndefineWorklet<E, P>(bMT);', 'defineWorklet<E, P>("bMT", bMT)');
rewrites('a const arrow function', 'const cMT = () => {};\nregisterWorklet(cMT);', 'registerWorklet("cMT", cMT)');
rewrites('a const holding a named expression, by the expression\'s name', 'const d = function dMT() {};\ndefineMainThreadFunction(d);', 'defineMainThreadFunction("dMT", d)');
rewrites('an aliased import', "import { defineWorklet as dw } from 'ng-lynx/worklet';\nfunction eMT() {}\ndw(eMT);", 'dw("eMT", eMT)');
rewrites('a namespace import', "import * as w from 'ng-lynx/worklet';\nfunction fMT() {}\nw.defineWorklet(fMT);", 'w.defineWorklet("fMT", fMT)');

leaves('an explicit id', "defineWorklet('g', () => {});");
leaves('an anonymous function (the runtime reports it)', 'defineWorklet(() => {});');
leaves('an app\'s own function of the same name', "import { defineWorklet } from './mine';\nimport 'ng-lynx/worklet';\nfunction h() {}\ndefineWorklet(h);");
leaves('a type-only mention', 'type T = typeof defineWorklet;');

refuses('an imported function', "import { x } from './x';\ndefineWorklet(x);");
refuses('a parameter', 'export function make(fn) { return defineMainThreadFunction(fn); }');
refuses('a parameter shadowing a declared function', 'function iMT() {}\nfunction g(iMT) { defineWorklet(iMT); }');
refuses('a reassigned variable', 'let jMT = () => {};\njMT = other;\ndefineWorklet(jMT);');
refuses('the registering function passed around', '[f].map(defineWorklet);');
refuses('a re-export', "export { defineWorklet } from 'ng-lynx/worklet';");
refuses('a dynamic import', "const w = await import('ng-lynx/worklet');");

assert(findUnresolvedWorkletIds(appDir, ['./src/worklets.ts']).length === 0, 'packages/device-tests has none it can\'t read');
assert(findUnresolvedWorkletIds(appDir, ['some-package/worklets']).length === 1, 'a Main-Thread module from a package counts as unreadable');

console.log('building packages/device-tests (production, AOT)…');
const distDir = mkdtempSync(path.join(tmpdir(), 'ng-lynx-worklet-ids-build-'));
try {
  const log = execFileSync('npx', ['rspeedy', 'build'], {
    cwd: appDir,
    encoding: 'utf8',
    env: { ...process.env, DEVICE_TESTS_DIST: distDir },
  });
  assert(!log.includes('keeping every function name'), 'the build doesn\'t fall back to keeping names');
  const bundle = readFileSync(path.join(distDir, 'main.lynx.bundle'), 'latin1');
  const source = readFileSync(path.join(appDir, 'src/worklets.ts'), 'utf8');
  const ids = analyzeWorkletIds(ts, path.join(appDir, 'src/worklets.ts'), source).insertions.map((i) => JSON.parse(i.text.slice(0, -2)));
  assert(ids.length >= 10, `its worklets take their id from their name (${ids.length})`);
  // The Background Thread's half is JavaScript; the Main Thread's is bytecode, whose
  // strings are in a table without quotes.
  const missing = ids.filter((id) => !bundle.includes(`("${id}",`) || bundle.split(id).length - 1 < 2);
  assert(missing.length === 0, `each id is in both threads' bundles${missing.length ? `, not: ${missing.join(', ')}` : ''}`);
} finally {
  rmSync(distDir, { recursive: true, force: true });
}

console.log(`\nworklet-ids: all ${passed} assertions passed`);
