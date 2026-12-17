import { defineConfig } from '@lynx-js/rspeedy';

import { pluginQRCode } from '@lynx-js/qrcode-rsbuild-plugin';
import { pluginAngularLynx } from 'ng-lynx/plugin';

export default defineConfig({
  source: {
    entry: {
      main: './src/index.ts',
    },
  },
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
      // `[lynxGesture]` needs the engine's new gesture handlers.
      enableNewGesture: true,
      // Plain helpers that 'main thread' functions import: loaded on the Main Thread.
      mainThreadModules: ['./src/shared/easing.ts', './src/shared/page-scroll.ts', './src/other/svg-shapes.ts', './src/showcase/timeline.ts'],
      // AnimaX's Lottie player, registered natively by Lynx Explorer. Without this
      // ng-lynx turns the unknown tag into a plain <view>.
      nativeElements: ['animax-view'],
    }),
  ],
});
