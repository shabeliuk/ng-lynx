// Which rspeedy options work with pluginAngularLynx.
//
// The config reference lists about 80 options, and the Angular compile runs through
// @ngtools/webpack where ReactLynx's goes through its own loader, so an option isn't
// known to work until a build shows it. This builds packages/device-tests once as a
// baseline, then once per case in rspeedy-options-cases.mjs with that one option added,
// into a scratch folder, and checks the effect each option should have. Prints a table;
// docs/contributing/build-integration.md has the result.
//
// Usage: node verify/rspeedy-options.mjs [name-substring]
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { cases } from './rspeedy-options-cases.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(here, '../../device-tests');
const only = process.argv[2];
const scratch = mkdtempSync(path.join(tmpdir(), 'ng-lynx-rspeedy-options-'));
const configFile = path.join(appDir, 'lynx.config.matrix.ts');

writeFileSync(
  configFile,
  `import base from './lynx.config.ts';
import { cases } from ${JSON.stringify(path.join(here, 'rspeedy-options-cases.mjs'))};

const found = cases.find((c) => c.name === process.env.NG_LYNX_MATRIX_CASE);
function merge(a: any, b: any): any {
  if (Array.isArray(b) || b === null || typeof b !== 'object') return b;
  const out: any = { ...a };
  for (const key of Object.keys(b)) out[key] = key in out && typeof out[key] === 'object' && !Array.isArray(out[key]) ? merge(out[key], b[key]) : b[key];
  return out;
}
let config: any = base;
if (found?.config) config = merge(config, found.config);
if (found?.bundlerChain) config = merge(config, { tools: { bundlerChain: found.bundlerChain } });
export default config;
`,
);

function walk(dir, base = dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(path.join(dir, entry.name), base) : [path.relative(base, path.join(dir, entry.name))],
  );
}

function build(name) {
  const dist = path.join(scratch, name.replace(/[^a-z0-9]+/gi, '-'));
  execFileSync('npx', ['rspeedy', 'build', '--config', 'lynx.config.matrix.ts'], {
    cwd: appDir,
    stdio: 'pipe',
    env: { ...process.env, DEVICE_TESTS_DIST: dist, NG_LYNX_MATRIX_CASE: name },
    encoding: 'utf8',
  });
  return { files: walk(dist), bundle: readFileSync(path.join(dist, 'main.lynx.bundle'), 'latin1') };
}

const rows = [];
let failures = 0;
try {
  console.log('baseline…');
  const baseline = build('baseline');
  for (const c of cases.filter((c) => !only || c.name.includes(only))) {
    process.stdout.write(`${c.name} … `);
    try {
      const built = build(c.name);
      const checked = c.check({ ...built, baseline });
      const { result, saw } = typeof checked === 'string' ? { result: 'works', saw: checked } : checked;
      rows.push([c.name, result, saw]);
      console.log(`${result}: ${saw}`);
    } catch (err) {
      failures += 1;
      const text = `${err.stderr ?? ''}${err.stdout ?? ''}${err.message}`;
      const detail = text.split('\n').find((line) => /error|Error/.test(line)) ?? text.split('\n')[0];
      rows.push([c.name, 'FAILS', detail.trim().slice(0, 160)]);
      console.log(`FAILS: ${detail.trim().slice(0, 160)}`);
    }
  }
} finally {
  rmSync(configFile, { force: true });
  rmSync(scratch, { recursive: true, force: true });
}

console.log('\n| Option | Result | What the build showed |\n| --- | --- | --- |');
for (const [name, result, saw] of rows) console.log(`| \`${name}\` | ${result} | ${saw} |`);
process.exit(failures === 0 ? 0 : 1);
