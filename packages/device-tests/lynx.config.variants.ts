/**
 * The variant apps (variants.mjs): one build each, picked by `DEVICE_TESTS_VARIANT`, into
 * `<dist>/variants/<name>/`. run.mjs builds them after the app. Each uses a plugin option or a
 * tool the main app leaves out, so a flow can show what it does on a device.
 */
import path from 'node:path';

import { pluginTailwindCSS } from 'rsbuild-plugin-tailwindcss';
import { pluginSass } from '@rsbuild/plugin-sass';
import { defineConfig, type RsbuildPlugin } from '@lynx-js/rspeedy';
import { pluginAngularLynx } from 'ng-lynx/plugin';

import { pluginNoFlatten } from './plugin-no-flatten.js';
import { FIRST_SCREEN_SNAPSHOT, VARIANTS } from './variants.mjs';

const name = process.env.DEVICE_TESTS_VARIANT ?? '';
if (!VARIANTS.includes(name)) throw new Error(`DEVICE_TESTS_VARIANT is one of ${VARIANTS.join(', ')}`);

/** The app's public/ files are the app's: these builds copy none of them. */
const pluginNoPublicDir: RsbuildPlugin = {
  name: 'device-tests-no-public-dir',
  setup(api) {
    api.modifyRsbuildConfig((config) => {
      config.server = { ...config.server, publicDir: false };
    });
  },
};

// iphone.mjs sets DEVICE_TESTS_ENGINE_VERSION to its host's engine, as for the main app.
const common = {
  enableCSSSelector: true,
  enableCSSInheritance: true,
  tsconfig: 'tsconfig.variants.json',
  ...(process.env.DEVICE_TESTS_ENGINE_VERSION ? { engineVersion: process.env.DEVICE_TESTS_ENGINE_VERSION } : {}),
};

const PLUGINS: Record<string, () => RsbuildPlugin[]> = {
  options: () => [
    pluginAngularLynx({
      ...common,
      // The cells of a row with no `display` sit side by side. DEVICE_TESTS_OPTIONS_CONTROL=true
      // builds the default instead: the flow must then fail, which shows it can tell them apart.
      defaultDisplayLinear: process.env.DEVICE_TESTS_OPTIONS_CONTROL === 'true',
      // Only `direction` inherits, so a font size stops at the parent (the control inherits everything).
      // Listing `color` was no use here: on Explorer 4.2 for iOS the size came through with it.
      customCSSInheritanceList: process.env.DEVICE_TESTS_OPTIONS_CONTROL === 'true' ? undefined : ['direction'],
      enableCSSInvalidation: true,
      enableAccessibilityElement: true,
    }),
  ],
  i18n: () => [
    pluginAngularLynx({
      ...common,
      i18n: { locale: 'uk', translationFile: './src/variants/i18n/uk.json' },
    }),
  ],
  styling: () => [
    pluginTailwindCSS({ config: 'tailwind.config.ts' }),
    pluginSass(),
    pluginAngularLynx({ ...common }),
  ],
  'first-screen': () => [
    // run.mjs has captured it with ng-lynx-capture.
    pluginAngularLynx({ ...common, firstScreen: `./${FIRST_SCREEN_SNAPSHOT}` }),
  ],
  'worklet-runtime': () => [pluginAngularLynx({ ...common, workletRuntime: true })],
  // GenUI's components are plain views and texts: on Android a flow reads them only with flattening off.
  genui: () => [pluginAngularLynx({ ...common }), pluginNoFlatten('main')],
};

const appDist = process.env.DEVICE_TESTS_DIST ?? 'dist';

export default defineConfig({
  source: { entry: { main: `./src/variants/${name}/index.ts` } },
  // All of them build under one folder, so none may empty it. Nothing here has a lazy chunk,
  // but the prefix is each variant's own folder all the same.
  output: {
    distPath: { root: path.join(appDist, 'variants', name) },
    cleanDistPath: false,
    assetPrefix: `${process.env.DEVICE_TESTS_ORIGIN ?? 'http://127.0.0.1:8791/'}variants/${name}/`,
  },
  environments: { lynx: {} },
  plugins: [pluginNoPublicDir, ...PLUGINS[name]!()],
});
