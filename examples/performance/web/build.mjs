// Builds the web page: ngc compiles the templates ahead of time, as ng-lynx's own build does, then esbuild
// bundles it for production.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { build } from 'esbuild';

const here = path.dirname(fileURLToPath(import.meta.url));

export async function buildWeb(out) {
  const compiled = path.join(here, '../dist-web-ngc');
  rmSync(compiled, { recursive: true, force: true });
  execFileSync('pnpm', ['exec', 'ngc', '-p', path.join(here, 'tsconfig.json'), '--outDir', compiled], { cwd: here, stdio: 'inherit' });
  mkdirSync(out, { recursive: true });
  await build({
    entryPoints: [path.join(compiled, 'web/main.js')],
    outfile: path.join(out, 'main.js'),
    bundle: true,
    minify: true,
    format: 'iife',
    target: 'es2022',
    define: { ngDevMode: 'false', ngJitMode: 'false', ngI18nClosureMode: 'false' },
    logLevel: 'warning',
  });
  copyFileSync(path.join(here, 'index.html'), path.join(out, 'index.html'));
  copyFileSync(path.join(here, '../src/app.css'), path.join(out, 'app.css'));
}
