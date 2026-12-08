// The dev-build stamp that lets hot swap see an edit inside `@if` / `@for`
// (plugin/src/hmr-blocks.cts), on components compiled by Angular's own compiler.
//
// Run `npm run build` first.
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const pkg = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { stampBlockHashes } = require('../plugin/dist/hmr-blocks.cjs');
const ts = require('typescript');
const { performCompilation, readConfiguration } = await import('@angular/compiler-cli');

let passed = 0;
function assert(cond, label) {
  // Thrown, not `process.exit`, so the `finally` below still removes the folder.
  if (!cond) throw new Error(`✗ ${label}`);
  passed += 1;
  console.log(`✓ ${label}`);
}

// Inside the package, so `@angular/core` resolves.
const dir = mkdtempSync(path.join(pkg, 'verify/out-hmr-blocks-'));

/** Angular's AOT output for one component with this template. */
function compile(template, extra = '') {
  writeFileSync(
    path.join(dir, 'c.ts'),
    `import { Component, NO_ERRORS_SCHEMA } from '@angular/core';\n@Component({ selector: 'x-c', standalone: true, schemas: [NO_ERRORS_SCHEMA], template: ${JSON.stringify(template)} })\nexport class C { on = true; items = [1]; ${extra} }\n`,
  );
  writeFileSync(
    path.join(dir, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: { target: 'ES2022', module: 'ES2022', moduleResolution: 'bundler', outDir: './out', experimentalDecorators: true, skipLibCheck: true, strict: false, rootDir: '.' },
      files: ['c.ts'],
    }),
  );
  const config = readConfiguration(path.join(dir, 'tsconfig.json'));
  const { diagnostics } = performCompilation({ rootNames: config.rootNames, options: config.options });
  if (diagnostics.length) throw new Error(diagnostics.map((d) => d.messageText).join('\n'));
  return readFileSync(path.join(dir, 'out/c.js'), 'utf8');
}

const stampOf = (code) => /ɵngLynxBlocks = "([0-9a-f]+)"/.exec(stampBlockHashes(ts, code))?.[1];
/** The component definition: what hot swap compared before. */
const definition = (code) => code.slice(code.indexOf('static ɵcmp'), code.indexOf('\n}', code.indexOf('static ɵcmp')));

try {
  for (const [label, a, b] of [
    ['text inside @if', '@if (on) {<text>one</text>}', '@if (on) {<text>two</text>}'],
    ['text inside @for', '@for (i of items; track i) {<text>one</text>}', '@for (i of items; track i) {<text>two</text>}'],
    ['text inside a nested block', '@if (on) {@for (i of items; track i) {<text>one</text>}}', '@if (on) {@for (i of items; track i) {<text>two</text>}}'],
    ['a literal that became a constant', `<view [title]="['a', items]"></view>`, `<view [title]="['b', items]"></view>`],
  ]) {
    const one = compile(a);
    const two = compile(b);
    assert(definition(one) === definition(two) && stampOf(one) !== stampOf(two), `${label}: the definition is the same, the stamp isn't`);
  }
  const base = compile('@if (on) {<text>one</text>}');
  assert(stampOf(base) === stampOf(compile('@if (on) {<text>one</text>}', 'other() { return 2; }')), 'a logic-only edit keeps the stamp');
  assert(stampBlockHashes(ts, compile('<text>one</text>')) === compile('<text>one</text>'), 'a template with no blocks is left alone');
  const located = (offset) =>
    `function C_Conditional_0_Template(rf) { i0["ɵɵattachSourceLocations"]("src/c.ts", [[0, ${offset}, 7, 4], [1, ${offset + 29}, 8, 6]]); }\nclass C {}\n`;
  assert(stampOf(located(100)) === stampOf(located(98)), 'a block that only moved in the file keeps its stamp');
} finally {
  rmSync(dir, { recursive: true, force: true });
}

console.log(`\nhmr-blocks: all ${passed} assertions passed`);
