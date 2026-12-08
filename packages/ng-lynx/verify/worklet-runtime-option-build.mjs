// `pluginAngularLynx({ workletRuntime })` through real builds of examples/ng-forms, an app
// with a `<lynx-slider>` and no Main-Thread code of its own: without the option the
// Main-Thread bundle has no worklet runtime, and with `true` it does. The config for each
// build is written next to the example's own and removed again; the output goes to a
// temporary folder, never the example's `dist/`.
//
// Run `npm run build` first.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const appDir = path.join(repoRoot, 'examples/ng-forms');
const config = path.join(appDir, `lynx.verify-${process.pid}.config.ts`);
const distDir = mkdtempSync(path.join(tmpdir(), 'ng-lynx-worklet-runtime-build-'));

let passed = 0;
function assert(cond, label) {
  if (!cond) {
    throw new Error(`✗ ${label}`);
  }
  passed += 1;
  console.log(`✓ ${label}`);
}

/** The Main-Thread JavaScript of a build with these plugin options. */
function mainThread(name, options) {
  const out = path.join(distDir, name);
  writeFileSync(
    config,
    `import { defineConfig } from '@lynx-js/rspeedy';
import { pluginAngularLynx } from 'ng-lynx/plugin';
export default defineConfig({
  source: { entry: { main: './src/index.ts' } },
  environments: { lynx: {} },
  output: { distPath: { root: ${JSON.stringify(out)} } },
  plugins: [pluginAngularLynx(${JSON.stringify({ enableCSSSelector: true, enableCSSInheritance: true, ...options })})],
});
`,
  );
  console.log(`building examples/ng-forms (${name})…`);
  // DEBUG=rspeedy keeps the two threads' JavaScript next to the packed bundle.
  execFileSync('npx', ['rspeedy', 'build', '--config', config], {
    cwd: appDir,
    stdio: 'pipe',
    env: { ...process.env, DEBUG: 'rspeedy' },
  });
  return readFileSync(path.join(out, '.rspeedy/main/main-thread.js'), 'utf8');
}

try {
  const byDefault = mainThread('default', {});
  const asked = mainThread('asked', { workletRuntime: true });
  assert(!byDefault.includes('runWorklet'), 'by default an app with no Main-Thread code gets no worklet runtime');
  assert(asked.includes('runWorklet'), 'workletRuntime: true puts it in the Main-Thread bundle');
  assert(asked.length - byDefault.length < 20_000, `for under 20 kB of Main-Thread code (${asked.length - byDefault.length})`);
} catch (error) {
  console.error(error.message);
  if (error.stdout) console.error(String(error.stdout));
  process.exitCode = 1;
} finally {
  rmSync(config, { force: true });
  rmSync(distDir, { recursive: true, force: true });
}

if (!process.exitCode) console.log(`\nworklet-runtime-option-build: all ${passed} assertions passed`);
