import { defineConfig, type RsbuildPlugin } from '@lynx-js/rspeedy';

import { pluginLynxConfig } from '@lynx-js/config-rsbuild-plugin';
import { pluginQRCode } from '@lynx-js/qrcode-rsbuild-plugin';
import { pluginAngularLynx } from 'ng-lynx/plugin';

import { sendServerEvents } from './server.mjs';

/** `npm run dev`: serve the platform screen's /sse, as run.mjs's server does. */
const pluginServerEvents: RsbuildPlugin = {
  name: 'device-tests-server-events',
  setup(api) {
    api.modifyRsbuildConfig((config) => {
      const setup = config.server?.setup;
      config.server = {
        ...config.server,
        setup: [
          ...(Array.isArray(setup) ? setup : setup ? [setup] : []),
          (context) => {
            if (context.action !== 'dev') return;
            context.server.middlewares.use((req, res, next) => {
              if (req.url?.split('?')[0] === '/sse') sendServerEvents(res);
              else next();
            });
          },
        ],
      };
    });
  },
};

interface TemplateHooks {
  beforeEncode: {
    tap(
      name: string,
      edit: (args: { chunkGroups: { name?: string | null }[]; encodeData: { sourceContent: { config: object } } }) => unknown,
    ): void;
  };
}

/**
 * Android only. Lynx draws most elements flat, with no Android view of their own, and the
 * flows' driver reads views: text inside ng-lynx's form controls was invisible to it. The
 * engine's `flatten` page option gives every element a view. It goes into the `readable`
 * bundle alone, so every other flow still runs the default an app ships with.
 * `pluginLynxConfig` doesn't pass this key through.
 */
const pluginNoFlatten: RsbuildPlugin = {
  name: 'device-tests-no-flatten',
  setup(api) {
    api.modifyBundlerChain((chain) => {
      const { LynxTemplatePlugin } = api.useExposed<{
        LynxTemplatePlugin: { getLynxTemplatePluginHooks(compilation: unknown): TemplateHooks };
      }>(Symbol.for('LynxTemplatePlugin'))!;
      chain.plugin('device-tests-no-flatten').use({
        apply(compiler: { hooks: { thisCompilation: { tap(name: string, cb: (c: unknown) => void): void } } }) {
          compiler.hooks.thisCompilation.tap('device-tests-no-flatten', (compilation) => {
            LynxTemplatePlugin.getLynxTemplatePluginHooks(compilation).beforeEncode.tap(
              'device-tests-no-flatten',
              (args) => {
                if (!args.chunkGroups.some((group) => group.name?.startsWith('readable'))) return args;
                args.encodeData.sourceContent.config = { ...args.encodeData.sourceContent.config, flatten: false };
                return args;
              },
            );
          });
        },
      });
    });
  },
};

export default defineConfig({
  source: {
    entry: {
      main: './src/index.ts',
      // A second bundle with no lazy chunks: lynxAssetUrl() once only worked in
      // a production build that had one.
      assets: './src/assets.ts',
      // The app again, for the flows that read text inside ng-lynx's form controls:
      // pluginNoFlatten turns flattening off in this bundle only.
      readable: './src/index.ts',
    },
  },
  environments: {
    lynx: {},
  },
  output: {
    // run.mjs serves dist/ here. A device has no base URL of its own to resolve
    // lazy chunks and assets against. `npm run dev` uses the dev server's own
    // address instead. iphone.mjs builds with this Mac's Wi-Fi address, into
    // its own folder, since a phone can't reach 127.0.0.1.
    assetPrefix: process.env.DEVICE_TESTS_ORIGIN ?? 'http://127.0.0.1:8791/',
    ...(process.env.DEVICE_TESTS_DIST ? { distPath: { root: process.env.DEVICE_TESTS_DIST } } : {}),
    // The video screen's clip: examples/media's, rather than a second copy in the repo.
    copy: [{ from: '../../examples/media/public/media/earth-from-iss.mp4', to: 'media/clip.mp4' }],
  },
  plugins: [
    // `npm run dev` prints a code to scan with Lynx Explorer on a phone.
    pluginQRCode(),
    pluginAngularLynx({
      // iphone.mjs sets '3.9', its host's engine, for the app and the bundles it loads: 3.9
      // only takes a bundle's CSS when both declare the same (docs/38). The simulator runs
      // keep the default.
      ...(process.env.DEVICE_TESTS_ENGINE_VERSION ? { engineVersion: process.env.DEVICE_TESTS_ENGINE_VERSION } : {}),
      // The CSS sweep checks the scope options reach the engine (docs/13-styling.md); a normal
      // run leaves them unset.
      ...(process.env.DEVICE_TESTS_CSS_SCOPE
        ? {
            enableRemoveCSSScope: process.env.DEVICE_TESTS_CSS_SCOPE === 'true',
            removeDescendantSelectorScope: process.env.DEVICE_TESTS_CSS_SCOPE === 'true',
          }
        : {}),
      // The selfcheck screen's queries go through this. DEVICE_TESTS_SELECTOR_QUERIES=true runs
      // them the other way: every element has its reference attribute from the start.
      enableSelectorQueries: process.env.DEVICE_TESTS_SELECTOR_QUERIES === 'true' ? true : 'lazy',
      enableCSSSelector: true,
      enableCSSInheritance: true,
      enableNewGesture: true,
      asyncChunks: true,
      mainThreadModules: ['./src/worklets.ts'],
      // The `bundle` screen loads a component from a bundle built on its own.
      dynamicComponentHost: true,
    }),
    // lynxEventSource reads its stream through fetch's standard streaming.
    pluginLynxConfig({ enableFetchAPIStandardStreaming: true }),
    pluginNoFlatten,
    pluginServerEvents,
  ],
});
