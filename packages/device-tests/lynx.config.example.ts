/**
 * Builds one of the examples/ apps into this package's dist, so a run can open it on a device.
 * `DEVICE_TESTS_EXAMPLE` names the example; `DEVICE_TESTS_EXAMPLE_CONFIG` picks another config of
 * its (a bundle it loads at run time, like the card in components). The example's own config is
 * used as it is, with only where it writes changed: never its own `dist/`, which a dev server
 * may be running from. examples.mjs drives it.
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { defineConfig } from '@lynx-js/rspeedy';

import { pluginNoFlatten } from './plugin-no-flatten.js';

const name = process.env.DEVICE_TESTS_EXAMPLE;
if (!name) throw new Error('DEVICE_TESTS_EXAMPLE names the example to build');
const configFile = process.env.DEVICE_TESTS_EXAMPLE_CONFIG ?? 'lynx.config.ts';
const appDist = process.env.DEVICE_TESTS_DIST ?? 'dist';

const loaded = (await import(pathToFileURL(path.join(process.cwd(), configFile)).href)) as { default: unknown };
const own = (typeof loaded.default === 'function' ? await (loaded.default as () => unknown)() : loaded.default) as {
  output?: Record<string, unknown>;
} & Record<string, unknown>;

// Android only: Maestro reads views, and Lynx draws most elements flat. run.mjs sets this for that platform.
const plugins = [...((own.plugins as unknown[] | undefined) ?? []), ...(process.env.DEVICE_TESTS_NO_FLATTEN === 'true' ? [pluginNoFlatten('main')] : [])];

export default defineConfig({
  ...own,
  plugins,
  output: {
    ...own.output,
    distPath: { root: path.join(appDist, 'examples', name) },
    // The producer builds share the folder with the app, so none may empty it.
    cleanDistPath: false,
    assetPrefix: `${process.env.DEVICE_TESTS_ORIGIN ?? 'http://127.0.0.1:8791/'}examples/${name}/`,
  },
} as never);
