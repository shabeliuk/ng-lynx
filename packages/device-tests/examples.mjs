// The apps in examples/, built for a device run. Each goes into <dist>/examples/<name>/ through
// lynx.config.example.ts, which keeps the example's own config and changes only where it writes.
import { execFileSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '../../examples');

/** Every example, by folder name. */
export const EXAMPLES = readdirSync(root)
  .filter((name) => statSync(path.join(root, name)).isDirectory() && statSync(path.join(root, name, 'lynx.config.ts'), { throwIfNoEntry: false }))
  .sort();

/** Bundles an example loads at run time, built into the same folder before its app. */
const PRODUCERS = { 'dynamic-component': ['lynx.config.producer.ts', 'lynx.config.producer-fetch.ts'] };

/** The path a flow opens: the example's own `main` bundle. */
export const exampleBundle = (name) => `examples/${name}/main`;

export function buildExample(name, env) {
  const cwd = path.join(root, name);
  for (const config of [...(PRODUCERS[name] ?? []), 'lynx.config.ts']) {
    execFileSync(
      'pnpm',
      ['exec', 'rspeedy', 'build', '--config', path.join(here, 'lynx.config.example.ts'), '--environment', 'lynx'],
      {
        cwd,
        stdio: 'pipe',
        encoding: 'utf8',
        env: {
          ...process.env,
          ...env,
          // The genui example bakes the key in its .env.local into the bundle when asked to. A test
          // bundle never carries one, so a run here asks for what CI, with no .env.local, asks for.
          PLANNER_EMBED_KEY: 'false',
          // Absolute: the build runs inside the example's folder, and a relative dist would be its own.
          DEVICE_TESTS_DIST: path.resolve(here, env.DEVICE_TESTS_DIST ?? 'dist'),
          DEVICE_TESTS_EXAMPLE: name,
          DEVICE_TESTS_EXAMPLE_CONFIG: config,
        },
      },
    );
  }
}
