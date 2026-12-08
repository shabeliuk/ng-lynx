/**
 * Writes worklet ids into the code at build time, so minification can't lose them.
 *
 * `defineWorklet(pressMT)`, `registerWorklet(pressMT)` and
 * `defineMainThreadFunction(pressMT)` take their id from `pressMT.name`, on both
 * threads, and a minifier renames or inlines `pressMT`. Keeping every function
 * name in the build fixes that, and costs about 100 kB on an app that has none to
 * do with worklets. Instead each such call gets the name as a string,
 * `defineWorklet("pressMT", pressMT)`: the same id the function would have had.
 *
 * Only what can be read from the one file is rewritten: a named function
 * expression, or a name declared in that file. A call whose id can't be known
 * that way (an imported function, a parameter, the registering function passed
 * around) is reported, and the plugin keeps every function name for that build.
 *
 * A CommonJS module (`.cts`) so rspack can load the loader that uses it.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import type * as TS from 'typescript';

import { createChecker, loadTypeScript, relativeId, SKIPPED_DIRS } from './inline-main-thread.cjs';

/** The functions whose one-argument form takes its id from the function's name. */
const REGISTERING = new Set(['defineWorklet', 'registerWorklet', 'defineMainThreadFunction']);
/** The modules that export them. */
const SPECIFIERS = new Set(['ng-lynx/worklet', 'ng-lynx/main-thread']);

const MARKER = /ng-lynx\/(worklet|main-thread)['"]/;
const SOURCE_FILE = /\.[cm]?[jt]sx?$/;
const NOT_SOURCE = /(\.d\.[cm]?ts|\.(spec|test)\.[cm]?[jt]sx?)$/;

export interface WorkletIdAnalysis {
  /** The id argument to write, and where. */
  insertions: { at: number; text: string }[];
  /** Registrations whose id the build can't know. */
  unresolved: { line: number; why: string }[];
}

/** Whether the text could register a worklet: a cheap check before parsing. */
export function mayRegisterWorklets(text: string): boolean {
  return MARKER.test(text);
}

export function analyzeWorkletIds(ts: typeof TS, file: string, text: string): WorkletIdAnalysis {
  const result: WorkletIdAnalysis = { insertions: [], unresolved: [] };
  if (!mayRegisterWorklets(text)) return result;
  const kind = /x$/.test(file) ? ts.ScriptKind.TSX : /\.[cm]?js$/.test(file) ? ts.ScriptKind.JS : ts.ScriptKind.TS;
  const source = ts.createSourceFile(file.replace(/\.[cm]?jsx?$/, '.ts'), text, ts.ScriptTarget.Latest, true, kind);
  const checker = createChecker(ts, source, text);
  const report = (node: TS.Node, why: string): void => {
    result.unresolved.push({ line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1, why });
  };
  const fromWorklet = (specifier: TS.Expression | undefined): boolean =>
    specifier !== undefined && ts.isStringLiteralLike(specifier) && SPECIFIERS.has(specifier.text);

  /** Imported binding → the registering function it is, or `*` for `import * as`. */
  const bindings = new Map<TS.Symbol, string>();
  for (const statement of source.statements) {
    if (ts.isExportDeclaration(statement) && fromWorklet(statement.moduleSpecifier) && !statement.isTypeOnly) {
      const clause = statement.exportClause;
      if (!clause || !ts.isNamedExports(clause)) report(statement, 're-exports ng-lynx/worklet');
      else if (clause.elements.some((e) => !e.isTypeOnly && REGISTERING.has((e.propertyName ?? e.name).text))) {
        report(statement, 're-exports a registering function');
      }
    }
    if (!ts.isImportDeclaration(statement) || !fromWorklet(statement.moduleSpecifier)) continue;
    const named = statement.importClause?.namedBindings;
    if (!named || statement.importClause?.isTypeOnly) continue;
    if (ts.isNamespaceImport(named)) {
      const symbol = checker.getSymbolAtLocation(named.name);
      if (symbol) bindings.set(symbol, '*');
      continue;
    }
    for (const element of named.elements) {
      const imported = (element.propertyName ?? element.name).text;
      const symbol = checker.getSymbolAtLocation(element.name);
      if (symbol && !element.isTypeOnly && REGISTERING.has(imported)) bindings.set(symbol, imported);
    }
  }

  /** `const x = …` and `function x` names that something assigns to again. */
  const reassigned = new Set<TS.Symbol>();
  const findAssignments = (node: TS.Node): void => {
    if (
      ts.isBinaryExpression(node)
      && node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment
      && node.operatorToken.kind <= ts.SyntaxKind.LastAssignment
      && ts.isIdentifier(node.left)
    ) {
      const symbol = checker.getSymbolAtLocation(node.left);
      if (symbol) reassigned.add(symbol);
    }
    ts.forEachChild(node, findAssignments);
  };
  findAssignments(source);

  const unwrap = (node: TS.Expression): TS.Expression =>
    ts.isParenthesizedExpression(node)
      || ts.isAsExpression(node)
      || ts.isNonNullExpression(node)
      || ts.isSatisfiesExpression(node)
      || ts.isTypeAssertionExpression(node)
      ? unwrap(node.expression)
      : node;

  /** The `.name` the argument will have at run time; `''` when it has none. */
  const nameOf = (argument: TS.Expression): string | undefined => {
    const node = unwrap(argument);
    if (ts.isFunctionExpression(node)) return node.name?.text ?? '';
    if (ts.isArrowFunction(node) || ts.isStringLiteralLike(node)) return '';
    if (!ts.isIdentifier(node)) return undefined;
    const symbol = checker.getSymbolAtLocation(node);
    const declaration = symbol?.valueDeclaration;
    if (!symbol || !declaration || reassigned.has(symbol)) return undefined;
    if (ts.isFunctionDeclaration(declaration)) return declaration.name?.text;
    if (!ts.isVariableDeclaration(declaration) || !ts.isIdentifier(declaration.name) || !declaration.initializer) {
      return undefined;
    }
    const initializer = unwrap(declaration.initializer);
    if (ts.isFunctionExpression(initializer)) return initializer.name?.text ?? declaration.name.text;
    if (ts.isArrowFunction(initializer)) return declaration.name.text;
    return undefined;
  };

  const register = (call: TS.CallExpression): void => {
    const [first, second] = call.arguments;
    if (!first || second) return; // An explicit id.
    if (ts.isSpreadElement(first)) return report(call, 'spreads its arguments');
    const name = nameOf(first);
    if (name === undefined) return report(call, `registers \`${first.getText(source)}\`, which isn't a function declared in this file`);
    // An anonymous function has no id with or without minification: the runtime says so.
    if (name) result.insertions.push({ at: first.getStart(source), text: `${JSON.stringify(name)}, ` });
  };

  const isCallee = (node: TS.Node): boolean => ts.isCallExpression(node.parent) && node.parent.expression === node;

  const visit = (node: TS.Node): void => {
    // Imports are read above; types are gone from the build.
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) && node.moduleSpecifier || ts.isTypeNode(node)) return;
    if (
      ts.isCallExpression(node)
      && node.expression.kind === ts.SyntaxKind.ImportKeyword
      && fromWorklet(node.arguments[0])
    ) {
      report(node, 'imports ng-lynx/worklet dynamically');
    }
    if (ts.isExportSpecifier(node)) {
      const symbol = checker.getExportSpecifierLocalTargetSymbol(node);
      if (symbol && bindings.has(symbol)) report(node, 're-exports a registering function');
      return;
    }
    if (ts.isIdentifier(node)) {
      const symbol = ts.isShorthandPropertyAssignment(node.parent)
        ? checker.getShorthandAssignmentValueSymbol(node.parent)
        : checker.getSymbolAtLocation(node);
      const binding = symbol && bindings.get(symbol);
      if (!binding) return;
      if (binding !== '*') {
        if (isCallee(node)) register(node.parent as TS.CallExpression);
        else report(node, `passes \`${node.text}\` around instead of calling it`);
        return;
      }
      const access = node.parent;
      if (!ts.isPropertyAccessExpression(access) || access.expression !== node) {
        report(node, `passes \`${node.text}\` around`);
      } else if (REGISTERING.has(access.name.text)) {
        if (isCallee(access)) register(access.parent as TS.CallExpression);
        else report(node, `passes \`${access.name.text}\` around instead of calling it`);
      }
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return result;
}

/** The text with the ids written in. Lines don't move: only a string is added before an argument. */
export function writeWorkletIds(text: string, insertions: WorkletIdAnalysis['insertions']): string {
  let out = text;
  for (const { at, text: id } of [...insertions].sort((a, b) => b.at - a.at)) out = out.slice(0, at) + id + out.slice(at);
  return out;
}

/** The file an import of `specifier` from `from` means, for a relative specifier. */
function resolveRelative(from: string, specifier: string): string | undefined {
  const base = path.resolve(path.dirname(from), specifier);
  const bare = base.replace(/\.[cm]?js$/, '');
  const candidates = [base, ...['.ts', '.tsx', '.mts', '.js', '.mjs'].map((ext) => bare + ext), path.join(base, 'index.ts'), path.join(base, 'index.js')];
  return candidates.find((candidate) => SOURCE_FILE.test(candidate) && existsSync(candidate) && statSync(candidate).isFile());
}

function sourceFilesUnder(dir: string, found: string[] = []): string[] {
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return found;
  }
  for (const name of names.sort()) {
    if (name.startsWith('.') || SKIPPED_DIRS.has(name)) continue;
    const full = path.join(dir, name);
    let isDir = false;
    try {
      isDir = statSync(full).isDirectory();
    } catch {
      continue;
    }
    if (isDir) sourceFilesUnder(full, found);
    else if (SOURCE_FILE.test(name) && !NOT_SOURCE.test(name)) found.push(full);
  }
  return found;
}

/**
 * Every registration in the app whose id the build can't know, as `file:line why`:
 * the sources under `src/` (or the project), `mainThreadModules`, and what they
 * import by a relative path. A `mainThreadModules` entry that isn't a file here (a
 * package) counts too, since its calls can't be read.
 */
export function findUnresolvedWorkletIds(root: string, mainThreadModules: readonly string[]): string[] {
  const unresolved: string[] = [];
  const src = path.join(root, 'src');
  const queue = sourceFilesUnder(existsSync(src) ? src : root);
  for (const entry of mainThreadModules) {
    const file = resolveRelative(path.join(root, 'package.json'), path.resolve(root, entry));
    if (file) queue.push(file);
    else unresolved.push(`${entry}: it isn't a source file in the project`);
  }
  let ts: typeof TS | undefined;
  const seen = new Set<string>();
  for (let i = 0; i < queue.length; i++) {
    const file = queue[i]!;
    if (seen.has(file)) continue;
    seen.add(file);
    const text = readFileSync(file, 'utf8');
    ts ??= loadTypeScript(root);
    for (const { fileName } of ts.preProcessFile(text, true, true).importedFiles) {
      if (!fileName.startsWith('.')) continue;
      const next = resolveRelative(file, fileName);
      if (next && !next.includes(`${path.sep}node_modules${path.sep}`)) queue.push(next);
    }
    for (const { line, why } of analyzeWorkletIds(ts, file, text).unresolved) {
      unresolved.push(`${relativeId(root, file)}:${line} ${why}`);
    }
  }
  return unresolved;
}
