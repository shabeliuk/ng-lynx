// `__MAIN_THREAD__`, `__BACKGROUND__`, `__LEPUS__` and `__JS__` through a real build.
//
// A bundler define can't depend on the module, so the plugin defines one value for the
// whole build and a loader flips them for the Main-Thread layer. This builds
// packages/device-tests (production, minified) and checks each thread's bundle holds the
// string its own values select: src/index.ts reads the macros on the Background Thread,
// src/worklets.ts on both (the Main-Thread list names it, and a component imports its ids).
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const appDir = path.join(repoRoot, 'packages/device-tests');
const distDir = mkdtempSync(path.join(tmpdir(), 'ng-lynx-macros-build-'));

let passed = 0;
function assert(cond, label) {
  if (!cond) {
    console.error(`✗ ${label}`);
    process.exit(1);
  }
  passed += 1;
  console.log(`✓ ${label}`);
}

console.log('building packages/device-tests (production, AOT)…');
try {
  execFileSync('npx', ['rspeedy', 'build'], {
    cwd: appDir,
    stdio: 'inherit',
    env: { ...process.env, DEVICE_TESTS_DIST: distDir },
  });
  const bundle = readFileSync(path.join(distDir, 'main.lynx.bundle'), 'latin1');
  const count = (needle) => bundle.split(needle).length - 1;
  assert(count('ngmacro:background') === 1, `Background code reads __BACKGROUND__ and __JS__ as true (${count('ngmacro:background')})`);
  assert(count('ngmacro:main-thread') === 1, `Main-Thread code reads __MAIN_THREAD__ and __LEPUS__ as true (${count('ngmacro:main-thread')})`);
  assert(count('ngmacro:worklets-seen-from-background') === 1, 'a file both threads import gets each thread its own values');
  assert(count('ngmacro:inconsistent') === 0, 'no module saw a mix of the two sets');
} finally {
  rmSync(distDir, { recursive: true, force: true });
}

console.log(`\nthread-macros-build: all ${passed} assertions passed`);
