// Which of the library's functions no headless harness runs.
//
// Runs `verify:all` with V8 coverage on, maps what ran back to the sources, and compares it
// with every named function, method and accessor in them. The list comes from the sources,
// not from the bundles, so a function no harness even imports counts as not run.
//
// Usage:  node verify/coverage-report.mjs            run the harnesses, then report
//         node verify/coverage-report.mjs --report   report on the last run
//         ... --json                                  the missed functions as JSON
//         ... --check                                 fail on a function coverage-exempt.json doesn't explain
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { SourceMap } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';

const pkg = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCES = ['runtime/src', 'main-thread/src', 'internal/src', 'testing/src'];
const raw = path.join(tmpdir(), 'ng-lynx-v8-coverage');

if (!process.argv.includes('--report')) {
  rmSync(raw, { recursive: true, force: true });
  mkdirSync(raw, { recursive: true });
  try {
    // The scripts expect npm's PATH (verify:invoke-types calls tsc).
    const PATH = [path.join(pkg, 'node_modules/.bin'), process.env.PATH].join(path.delimiter);
    execFileSync('node', ['verify/run-all.mjs'], { cwd: pkg, stdio: 'inherit', env: { ...process.env, PATH, NODE_V8_COVERAGE: raw } });
  } catch {
    process.exitCode = 1;
  }
}

/** "file:line" (1-based, in the sources) where a function that ran starts. */
const ran = new Map();
for (const name of readdirSync(raw)) {
  const { result, 'source-map-cache': maps = {} } = JSON.parse(readFileSync(path.join(raw, name), 'utf8'));
  for (const script of result) {
    const entry = maps[script.url];
    if (!entry?.data || !script.url.endsWith('/verify/out.mjs')) continue;
    const map = new SourceMap(entry.data);
    const starts = [0];
    for (const length of entry.lineLengths) starts.push(starts.at(-1) + length + 1);
    for (const fn of script.functions) {
      const { startOffset, count } = fn.ranges[0];
      if (!count) continue;
      let low = 0;
      let high = starts.length - 1;
      while (low < high) {
        const middle = (low + high + 1) >> 1;
        if (starts[middle] <= startOffset) low = middle;
        else high = middle - 1;
      }
      const at = map.findEntry(low, startOffset - starts[low]);
      if (!at.originalSource) continue;
      const source = new URL(at.originalSource, script.url).pathname;
      const key = `${path.relative(pkg, source)}:${at.originalLine + 1}`;
      (ran.get(key) ?? ran.set(key, new Set()).get(key)).add(at.originalColumn);
    }
  }
}

const missed = [];
const totals = new Map();
for (const root of SOURCES) {
  for (const relative of readdirSync(path.join(pkg, root), { recursive: true })) {
    if (!relative.endsWith('.ts') || relative.endsWith('.d.ts')) continue;
    const file = path.join(root, relative);
    const source = ts.createSourceFile(file, readFileSync(path.join(pkg, file), 'utf8'), ts.ScriptTarget.Latest, true);
    const lineOf = (position) => source.getLineAndCharacterOfPosition(position).line + 1;
    const count = { total: 0, missed: 0 };
    const visit = (node, owner) => {
      let name;
      if (ts.isFunctionDeclaration(node) && node.body) name = node.name?.text;
      else if ((ts.isMethodDeclaration(node) || ts.isGetAccessor(node) || ts.isSetAccessor(node)) && node.body) {
        name = `${owner ? `${owner}.` : ''}${node.name.getText()}`;
      } else if (
        ts.isVariableDeclaration(node) &&
        node.initializer &&
        (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer)) &&
        ts.isSourceFile(node.parent.parent.parent)
      ) {
        name = node.name.getText();
      }
      if (name) {
        const fn = ts.isVariableDeclaration(node) ? node.initializer : node;
        const first = lineOf((node.name ?? node).getStart(source));
        const last = lineOf(fn.body.getStart(source));
        let covered = false;
        for (let line = first; line <= last && !covered; line++) covered = ran.has(`${file}:${line}`);
        count.total++;
        if (!covered) {
          count.missed++;
          missed.push({ file, line: first, name });
        }
      }
      const inside = ts.isClassDeclaration(node) ? node.name?.text : owner;
      node.forEachChild((child) => visit(child, inside));
    };
    visit(source);
    if (count.total) totals.set(file, count);
  }
}

if (process.argv.includes('--check')) {
  const exempt = new Set(
    JSON.parse(readFileSync(path.join(pkg, 'verify/coverage-exempt.json'), 'utf8')).flatMap((group) => group.items),
  );
  const keys = new Set(missed.map((one) => `${one.file}#${one.name}`));
  const problems = [
    ...missed
      .filter((one) => !exempt.has(`${one.file}#${one.name}`))
      .map((one) => `no harness runs ${one.name} (${one.file}:${one.line}): test it, or list it in verify/coverage-exempt.json`),
    ...[...exempt].filter((key) => !keys.has(key)).map((key) => `${key} is exempted, but it runs or is gone: take it off the list`),
  ];
  for (const problem of problems) console.error(`  ${problem}`);
  if (problems.length) process.exitCode = 1;
  console.log(problems.length ? `\n✗ ${problems.length} coverage problem(s)` : `\n✓ every library function runs in a harness, or ${exempt.size} say why not`);
} else if (process.argv.includes('--json')) {
  console.log(JSON.stringify(missed));
} else {
  let total = 0;
  for (const [file, count] of [...totals].sort((a, b) => b[1].missed - a[1].missed)) {
    total += count.total;
    if (!count.missed) continue;
    const names = missed.filter((one) => one.file === file).map((one) => `${one.name}:${one.line}`);
    console.log(`\n${file}  ${count.total - count.missed}/${count.total}\n  ${names.join(', ')}`);
  }
  console.log(`\n${total - missed.length} of ${total} functions run in a headless harness`);
}
