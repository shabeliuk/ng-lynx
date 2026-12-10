import type { RsbuildPlugin } from '@lynx-js/rspeedy';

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
export const pluginNoFlatten = (bundlePrefix: string): RsbuildPlugin => ({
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
                if (!args.chunkGroups.some((group) => group.name?.startsWith(bundlePrefix))) return args;
                args.encodeData.sourceContent.config = { ...args.encodeData.sourceContent.config, flatten: false };
                return args;
              },
            );
          });
        },
      });
    });
  },
});
