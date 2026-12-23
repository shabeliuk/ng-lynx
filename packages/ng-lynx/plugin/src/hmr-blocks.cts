/**
 * Stamps each compiled component with a hash of what hot swap can't see from
 * the class (docs/contributing/hot-swap.md).
 *
 * AOT turns every `@if`, `@for`, `@switch`, `@defer` and `<ng-template>` body
 * into a module-level function (`AppComponent_For_3_Template`), and some
 * literals into module constants (`_c0`). The component definition only names
 * them, so an edit to the text inside an `@if` leaves it exactly as it was,
 * and the dev client took that for no template change. A dev-only loader
 * appends `AppComponent.ɵngLynxBlocks = '<hash>'`, which the client compares.
 *
 * A CommonJS module (`.cts`) so rspack can load the loader that uses it.
 */
import { createHash } from 'node:crypto';

import type * as TS from 'typescript';

/** Where each element is in its file: moves with any edit above, and isn't the template. */
const SOURCE_LOCATIONS = /attachSourceLocations["'\]\)]*\(\s*(["'])(?:\\.|(?!\1)[^\\])*\1\s*,\s*\[(?:\s*\[[\d\s,]*\]\s*,?)*\s*\]/g;

/** `code` with the stamps appended; `code` itself when there's nothing to stamp. */
export function stampBlockHashes(ts: typeof TS, code: string): string {
  const source = ts.createSourceFile('compiled.js', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const functions: TS.FunctionDeclaration[] = [];
  const classes: TS.ClassDeclaration[] = [];
  const constants = new Map<string, TS.VariableStatement>();
  for (const statement of source.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name) functions.push(statement);
    else if (ts.isClassDeclaration(statement) && statement.name) classes.push(statement);
    else if (ts.isVariableStatement(statement)) {
      for (const { name } of statement.declarationList.declarations) {
        // The compiler's own names: `_c0`, `_forTrack0`, …
        if (ts.isIdentifier(name) && name.text.startsWith('_')) constants.set(name.text, statement);
      }
    }
  }

  let stamps = '';
  for (const declaration of classes) {
    const name = declaration.name!.text;
    const blocks = functions.filter((fn) => fn.name!.text.startsWith(`${name}_`) && fn.name!.text.endsWith('_Template'));
    const used = new Set<TS.VariableStatement>();
    const collect = (node: TS.Node): void => {
      if (ts.isIdentifier(node)) {
        const statement = constants.get(node.text);
        if (statement && !used.has(statement)) {
          used.add(statement);
          collect(statement);
        }
      }
      ts.forEachChild(node, collect);
    };
    collect(declaration);
    blocks.forEach(collect);
    if (blocks.length === 0 && used.size === 0) continue;
    const hash = createHash('sha256');
    for (const node of [...blocks, ...used]) {
      hash.update(node.getText(source).replace(SOURCE_LOCATIONS, 'attachSourceLocations(')).update('\0');
    }
    stamps += `\n;${name}.ɵngLynxBlocks = ${JSON.stringify(hash.digest('hex').slice(0, 16))};`;
  }
  return stamps ? `${code}${stamps}\n` : code;
}
