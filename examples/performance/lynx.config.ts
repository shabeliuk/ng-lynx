import { defineConfig } from '@lynx-js/rspeedy';

import { pluginQRCode } from '@lynx-js/qrcode-rsbuild-plugin';
import { pluginAngularLynx } from 'ng-lynx/plugin';

export default defineConfig({
  source: {
    entry: {
      main: './src/index.ts',
    },
    define: {
      // Where `?auto=1` sends its results. bench.mjs sets it, for a phone that can't reach this Mac as 127.0.0.1.
      __BENCH_ORIGIN__: JSON.stringify(process.env.BENCH_ORIGIN ?? 'http://127.0.0.1:8795'),
    },
  },
  output: process.env.BENCH_DIST ? { distPath: { root: process.env.BENCH_DIST } } : {},
  environments: {
    lynx: {},
    web: {},
  },
  plugins: [
    pluginQRCode({
      schema(url) {
        return `${url}?fullscreen=true`;
      },
    }),
    pluginAngularLynx({
      enableCSSSelector: true,
      enableCSSInheritance: true,
      // The frame recorder, and the same work the Background Thread does, for the one-thread comparison.
      mainThreadModules: ['./src/ui-thread.mt.ts'],
    }),
  ],
});
