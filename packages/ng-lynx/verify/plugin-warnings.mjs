// The warnings pluginAngularLynx prints at build time about `pluginLynxConfig` (docs/guide/styling.md#media-queries):
//
//   - `enableCSSRule` with an engine version below 4.0, which crashes the older engines it lets in;
//   - a second copy of @lynx-js/template-webpack-plugin, but only one that can't share its hooks. Two
//     copies that can are what a fresh install often has, and they work.
//
// The plugin's setup runs on a stand-in for Rsbuild's API: a workspace has one copy of the template
// plugin, so a real build can't show the second case. Run `npm run build` first.
import { LynxTemplatePlugin } from '@lynx-js/template-webpack-plugin';
import { pluginAngularLynx } from '../plugin/dist/index.js';

let failed = 0;
function assert(ok, message) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${message}`);
  if (!ok) failed++;
}

/** What the plugin warns about, given its options, pluginLynxConfig's and the exposed template plugin. */
async function warnings(options, lynxConfig, exposedPlugin = LynxTemplatePlugin) {
  const exposed = new Map([
    [Symbol.for('LynxTemplatePlugin'), { LynxTemplatePlugin: exposedPlugin }],
    [Symbol.for('lynx.config'), lynxConfig && { config: lynxConfig }],
  ]);
  const chains = [];
  const api = new Proxy(
    {
      context: { rootPath: process.cwd(), callerName: 'rspeedy' },
      useExposed: (key) => exposed.get(key),
      modifyBundlerChain: (fn) => chains.push(typeof fn === 'function' ? fn : fn.handler),
    },
    { get: (target, key) => (key in target ? target[key] : () => {}) },
  );
  const said = [];
  const { warn } = console;
  console.warn = (message) => said.push(String(message));
  try {
    await pluginAngularLynx(options).setup(api);
    for (const chain of chains) {
      try {
        await chain(undefined, {});
      } catch {
        // The callbacks that do edit the bundler chain have none here.
      }
    }
  } finally {
    console.warn = warn;
  }
  return said;
}

const about = (said, text) => said.filter((message) => message.includes(text)).length;

const floor = 'needs a Lynx 4.0+ engine';
assert(about(await warnings({}, { enableCSSRule: true }), floor) === 1, 'enableCSSRule at the default engine version warns, once');
assert(about(await warnings({ engineVersion: '3.9' }, { enableCSSRule: true }), floor) === 1, "and at '3.9'");
assert(about(await warnings({ engineVersion: '4.0' }, { enableCSSRule: true }), floor) === 0, "not at '4.0'");
assert(about(await warnings({ engineVersion: '4.3' }, { enableCSSRule: true }), floor) === 0, "nor at '4.3'");
assert(about(await warnings({}, undefined), floor) === 0, 'nor without enableCSSRule');

const copies = 'Two copies of @lynx-js/template-webpack-plugin';
assert(about(await warnings({}), copies) === 0, 'one copy of the template plugin: no warning');
const sharing = { getLynxTemplatePluginHooks: (compilation) => LynxTemplatePlugin.getLynxTemplatePluginHooks(compilation) };
assert(about(await warnings({}, undefined, sharing), copies) === 0, 'a second copy that shares its hooks: no warning');
const own = new WeakMap();
const separate = {
  getLynxTemplatePluginHooks(compilation) {
    if (!own.has(compilation)) own.set(compilation, {});
    return own.get(compilation);
  },
};
assert(about(await warnings({}, undefined, separate), copies) === 1, 'an older copy with hooks of its own: warns, once');

if (failed) {
  console.error(`${failed} failed`);
  process.exit(1);
}
