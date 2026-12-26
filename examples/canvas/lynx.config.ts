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
  // The model and the picture are in public/, which is served at the app's root: the app fetches them.
  plugins: [
    pluginQRCode({
      // Open the page full-screen in LynxExplorer when scanning the QR code.
      schema(url) {
        return `${url}?fullscreen=true`;
      },
    }),
    pluginAngularLynx({
      enableCSSSelector: true,
      enableCSSInheritance: true,
      // The host app's own element, from ng-lynx-canvas.
      nativeElements: ['ng-canvas'],
    }),
  ],
});
