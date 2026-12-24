// Checks that nothing ng-lynx publishes is missing from this app without anyone saying so.
//
// Every public value export, typed element and pluginAngularLynx() option must be used by
// the app, or be listed in coverage-exempt.json with the reason it isn't. It also checks
// that every flow in flows/ belongs to a screen in src/catalog.ts, and that no flow's wait is
// too short for a slow CI machine (waits.mjs).
//
// "Used" means the app imports it, puts the tag in a template, or passes the option. It
// doesn't mean a flow asserts what it does: that's for whoever writes the screen.
//
// Usage:  node coverage.mjs [--exempt <file>]
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import ts from 'typescript';

import { checkWaits } from './waits.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const library = path.join(here, '../ng-lynx');
const { values: args } = parseArgs({
  options: { exempt: { type: 'string', default: path.join(here, 'coverage-exempt.json') } },
});

/** The entry points of the package an app calls into, and their sources. */
const SURFACES = {
  'ng-lynx': 'runtime/src/index.ts',
  'ng-lynx/elements': 'runtime/src/elements.ts',
  'ng-lynx/forms': 'runtime/src/forms-public.ts',
  'ng-lynx/router': 'runtime/src/router.ts',
  'ng-lynx/http': 'runtime/src/http.ts',
  'ng-lynx/genui': 'runtime/src/genui.ts',
  'ng-lynx/worklet': 'main-thread/src/worklet.ts',
};
/** Entry points with nothing for a screen to call. A new one has to be put in a list. */
const NOT_CHECKED = new Set([
  'ng-lynx/entry-background', // added by the plugin
  'ng-lynx/macros', // types
  'ng-lynx/forms/theme.css', // checked below, as one item
  'ng-lynx/testing', // runs on the host, not on a device
  'ng-lynx/main-thread', // added by the plugin
  'ng-lynx/worklet-runtime', // added by the plugin
  'ng-lynx/plugin', // its options are checked below
  'ng-lynx/internal/ops',
  'ng-lynx/internal/runtime',
  'ng-lynx/internal/worklet-runtime',
  'ng-lynx/package.json',
]);
/** What the app is built from. */
const ENTRIES = [
  'src/index.ts',
  'src/assets.ts',
  'src/remote/remote-entry.ts',
  ...readdirSync(path.join(here, 'src/variants'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => `src/variants/${entry.name}/index.ts`),
];
const CONFIGS = ['lynx.config.ts', 'lynx.config.producer.ts', 'lynx.config.variants.ts'];

const failures = [];
const parse = (file) => ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
const visit = (node, callback) => {
  callback(node);
  node.forEachChild((child) => visit(child, callback));
};

// --- What the package publishes -------------------------------------------------------

const manifest = JSON.parse(readFileSync(path.join(library, 'package.json'), 'utf8'));
for (const key of Object.keys(manifest.exports)) {
  const specifier = key === '.' ? 'ng-lynx' : `ng-lynx/${key.slice(2)}`;
  if (!SURFACES[specifier] && !NOT_CHECKED.has(specifier)) {
    failures.push(`${specifier} is a new entry point: add it to SURFACES or NOT_CHECKED in coverage.mjs.`);
  }
}

const tsconfig = ts.readConfigFile(path.join(library, 'tsconfig.json'), ts.sys.readFile).config;
const options = ts.parseJsonConfigFileContent(tsconfig, ts.sys, library).options;
const program = ts.createProgram(
  [...Object.values(SURFACES), 'plugin/src/index.ts'].map((file) => path.join(library, file)),
  options,
);
const checker = program.getTypeChecker();
const exportsOf = (file) =>
  checker.getExportsOfModule(checker.getSymbolAtLocation(program.getSourceFile(path.join(library, file))));
const resolve = (symbol) => (symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol);
const isDeprecated = (symbol) => symbol.getJsDocTags(checker).some((tag) => tag.name === 'deprecated');

/** The tag of a typed element directive, `@Directive({ selector: 'video' })`. */
const tagOf = (declaration) => {
  for (const decorator of (ts.canHaveDecorators(declaration) && ts.getDecorators(declaration)) || []) {
    const config = ts.isCallExpression(decorator.expression) ? decorator.expression.arguments[0] : undefined;
    for (const property of config && ts.isObjectLiteralExpression(config) ? config.properties : []) {
      if (property.name?.getText() === 'selector' && ts.isStringLiteralLike(property.initializer)) {
        return /^[a-z][a-z0-9-]*$/.test(property.initializer.text) ? property.initializer.text : undefined;
      }
    }
  }
};

/** Item id → the declaration it stands for. One export under two entry points is one item. */
const items = new Map();
const idOfDeclaration = new Map();
const tags = new Map();
for (const [specifier, file] of Object.entries(SURFACES)) {
  for (const exported of exportsOf(file)) {
    const name = exported.getName();
    const typeOnly = exported.declarations?.some(
      (node) => ts.isExportSpecifier(node) && (node.isTypeOnly || node.parent.parent.isTypeOnly),
    );
    const target = resolve(exported);
    if (name.startsWith('ɵ') || typeOnly || !(target.flags & ts.SymbolFlags.Value) || isDeprecated(target)) continue;
    const declaration = target.declarations[0];
    const tag = specifier === 'ng-lynx/elements' ? tagOf(declaration) : undefined;
    const id = tag ? `element#${tag}` : `${specifier}#${name}`;
    if (tag) tags.set(tag, id);
    else if (idOfDeclaration.has(declaration)) {
      idOfDeclaration.set(`${specifier}#${name}`, idOfDeclaration.get(declaration));
      continue;
    }
    items.set(id, declaration);
    idOfDeclaration.set(declaration, id);
    idOfDeclaration.set(`${specifier}#${name}`, id);
  }
}
items.set('ng-lynx/forms#theme.css', undefined);

for (const exported of exportsOf('plugin/src/index.ts')) {
  if (exported.getName() !== 'PluginAngularLynxOptions') continue;
  for (const member of checker.getPropertiesOfType(checker.getDeclaredTypeOfSymbol(resolve(exported)))) {
    if (!isDeprecated(member)) items.set(`plugin#${member.getName()}`, undefined);
  }
}

// --- What the app uses ----------------------------------------------------------------

const used = new Set();
const reached = new Set();

function readApp(file) {
  if (reached.has(file)) return;
  reached.add(file);
  if (file.endsWith('.css')) {
    for (const [, specifier] of readFileSync(file, 'utf8').matchAll(/@import\s+['"]([^'"]+)['"]/g)) {
      follow(file, specifier);
    }
    return;
  }
  const source = parse(file);
  const imported = new Map(); // local name → item id
  visit(source, (node) => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier) {
      const specifier = node.moduleSpecifier.text;
      follow(file, specifier);
      const bindings = ts.isImportDeclaration(node) && !node.importClause?.isTypeOnly && node.importClause?.namedBindings;
      for (const element of bindings && ts.isNamedImports(bindings) ? bindings.elements : []) {
        const id = idOfDeclaration.get(`${specifier}#${(element.propertyName ?? element.name).text}`);
        if (id && !element.isTypeOnly) imported.set(element.name.text, id);
      }
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      follow(file, node.arguments[0].text);
    } else if (ts.isPropertyAssignment(node) && node.name.getText() === 'template' && ts.isStringLiteralLike(node.initializer)) {
      for (const [, tag] of node.initializer.text.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<([a-z][a-z0-9-]*)/g)) {
        if (tags.has(tag)) used.add(tags.get(tag));
      }
    }
  });
  // An import nothing refers to doesn't count.
  visit(source, (node) => {
    if (ts.isIdentifier(node) && imported.has(node.text) && !ts.isImportSpecifier(node.parent)) {
      used.add(imported.get(node.text));
    }
  });
}

function follow(from, specifier) {
  if (specifier === 'ng-lynx/forms/theme.css') used.add('ng-lynx/forms#theme.css');
  if (!specifier.startsWith('.')) return;
  const target = path.resolve(path.dirname(from), specifier);
  const file = [target.replace(/\.js$/, '.ts'), target].find((candidate) => /\.(ts|css)$/.test(candidate) && existsSync(candidate));
  if (file) readApp(file);
}

for (const entry of ENTRIES) readApp(path.join(here, entry));

/** Option names in the argument of pluginAngularLynx(), through spreads and conditions. */
function optionNames(node) {
  if (!node) return;
  if (ts.isParenthesizedExpression(node)) optionNames(node.expression);
  else if (ts.isConditionalExpression(node)) [node.whenTrue, node.whenFalse].forEach(optionNames);
  else if (ts.isBinaryExpression(node)) optionNames(node.right);
  else if (ts.isObjectLiteralExpression(node)) {
    for (const property of node.properties) {
      if (ts.isSpreadAssignment(property)) optionNames(property.expression);
      else used.add(`plugin#${property.name.getText()}`);
    }
  }
}
for (const config of CONFIGS) {
  visit(parse(path.join(here, config)), (node) => {
    if (ts.isCallExpression(node) && node.expression.getText() === 'pluginAngularLynx') optionNames(node.arguments[0]);
  });
}

// --- Screens and flows ----------------------------------------------------------------

for (const file of readdirSync(path.join(here, 'src/screens'), { recursive: true })) {
  if (file.endsWith('.ts') && !reached.has(path.join(here, 'src/screens', file))) {
    failures.push(`src/screens/${file} isn't part of the app: add its screen to src/catalog.ts.`);
  }
}

const claimed = new Set();
visit(parse(path.join(here, 'src/catalog.ts')), (node) => {
  const list =
    ts.isPropertyAssignment(node) &&
    ts.isArrayLiteralExpression(node.initializer) &&
    node.initializer.elements.every(ts.isStringLiteralLike);
  if (list) for (const element of node.initializer.elements) claimed.add(element.text);
});
const flows = readdirSync(path.join(here, 'flows'))
  .filter((file) => file.endsWith('.yaml'))
  .map((file) => file.slice(0, -5));
for (const flow of flows) {
  if (!claimed.has(flow)) failures.push(`flows/${flow}.yaml belongs to no screen in src/catalog.ts.`);
}
for (const flow of claimed) {
  if (!flows.includes(flow)) failures.push(`src/catalog.ts names the flow "${flow}", and flows/${flow}.yaml doesn't exist.`);
}

failures.push(...checkWaits(path.join(here, 'flows')));

// --- The verdict ----------------------------------------------------------------------

const exempt = new Map();
for (const { reason, items: listed } of JSON.parse(readFileSync(args.exempt, 'utf8'))) {
  for (const id of listed) {
    if (exempt.has(id)) failures.push(`${id} is exempted twice.`);
    exempt.set(id, reason);
  }
}
for (const id of items.keys()) {
  if (!used.has(id) && !exempt.has(id)) {
    failures.push(`${id} has no device screen: use it in one, or say why not in coverage-exempt.json.`);
  }
}
for (const id of exempt.keys()) {
  if (!items.has(id)) failures.push(`${id} is exempted, but ng-lynx doesn't publish it.`);
  else if (used.has(id)) failures.push(`${id} is exempted, but the app uses it: take it off the list.`);
}

const groups = new Map();
for (const id of items.keys()) {
  const group = id.split('#')[0];
  const counts = groups.get(group) ?? groups.set(group, { used: 0, total: 0 }).get(group);
  counts.total++;
  if (used.has(id)) counts.used++;
}
for (const [group, counts] of groups) console.log(`  ${group.padEnd(18)} ${String(counts.used).padStart(3)} of ${counts.total}`);
console.log(`  ${flows.length} flows`);

if (failures.length) {
  console.error(`\n✗ ${failures.length} coverage problem(s):`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}
console.log(`\n✓ everything ng-lynx publishes is used by the app or exempted with a reason`);
