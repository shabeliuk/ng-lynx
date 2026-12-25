/**
 * Sass, Tailwind and `@media` in one app (docs/guide/styling.md).
 *
 *  - `pluginSass()` compiles `.scss` to CSS before Lynx's own CSS step sees it.
 *  - `pluginTailwindCSS()` generates the utilities that tailwind.config.ts finds in the source.
 *  - `enableCSSRule` puts `@media` blocks in the bundle. Without it they're left out, silently.
 *  - `engineVersion: '4.0'`, because engines before 4.0 can't read those blocks. An older engine
 *    then refuses the bundle with a version error. An app without `@media` doesn't need it.
 */
import { pluginLynxConfig } from '@lynx-js/config-rsbuild-plugin';
import { pluginQRCode } from '@lynx-js/qrcode-rsbuild-plugin';
import { defineConfig } from '@lynx-js/rspeedy';
import { pluginSass } from '@rsbuild/plugin-sass';
import { pluginAngularLynx } from 'ng-lynx/plugin';
import { pluginTailwindCSS } from 'rsbuild-plugin-tailwindcss';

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
    pluginSass(),
    pluginTailwindCSS({ config: 'tailwind.config.ts' }),
    pluginLynxConfig({ enableCSSRule: true }),
    pluginAngularLynx({
      enableCSSSelector: true,
      enableCSSInheritance: true,
      engineVersion: '4.0',
    }),
  ],
});
