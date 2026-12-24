// Verify which files the build runs the Angular linker over (plugin/src/angular-linker-loader.cts).
//
// Any Angular library on npm ships partial declarations. One the linker misses still builds, and
// then stops the app at startup with "JIT compiler unavailable", so this checks the built loader
// on a library that is neither ng-lynx nor @angular/*, and that the plugin puts no path in its way.
import { createRequire } from 'node:module';

import { pluginAngularLynx } from '../plugin/dist/index.js';

const require = createRequire(import.meta.url);
const loader = require('../plugin/dist/angular-linker-loader.cjs');

let passed = 0;
function assert(cond, label) {
  if (!cond) {
    console.error(`✗ ${label}`);
    process.exit(1);
  }
  passed += 1;
  console.log(`✓ ${label}`);
}

// The rule as the plugin really adds it, from a chain that records what is called on it.
const rules = {};
const recorder = (into) =>
  new Proxy(() => {}, {
    get: (_, key) => (...args) => {
      if (key === 'rule') return recorder((rules[args[0]] ??= []));
      into?.push([key, ...args]);
      return recorder(into);
    },
    apply: () => recorder(into),
  });
const chain = { module: recorder() };
const api = new Proxy(
  {},
  {
    get: (_, key) => (hook) => {
      if (key !== 'modifyBundlerChain') return {};
      try {
        hook(chain, { environment: { name: 'lynx' }, isProd: true, isDev: false });
      } catch {
        // Hooks for other parts of the build want a real chain; only the linker's rule matters.
      }
      return {};
    },
  },
);
try {
  pluginAngularLynx({}).setup(api);
} catch {
  // Same: setup goes on to parts this stand-in doesn't have.
}
const rule = rules['angular-linker'];
assert(rule, 'the plugin adds the linker rule');
assert(!rule.some(([key]) => key === 'include' || key === 'exclude' || key === 'add'), 'it limits it to no package');
const options = rule.find(([key]) => key === 'options')[1];

const run = (resourcePath, source, map) =>
  new Promise((resolve, reject) => {
    loader.call(
      {
        resourcePath,
        sourceMap: true,
        getOptions: () => options,
        async: () => (error, code, outMap) => (error ? reject(error) : resolve({ code, map: outMap })),
      },
      source,
      map,
    );
  });

const library = `import * as i0 from '@angular/core';
export class Clock {
  static ɵfac = i0.ɵɵngDeclareFactory({ minVersion: "12.0.0", version: "21.2.0", ngImport: i0, type: Clock, deps: [], target: i0.ɵɵFactoryTarget.Injectable });
  static ɵprov = i0.ɵɵngDeclareInjectable({ minVersion: "12.0.0", version: "21.2.0", ngImport: i0, type: Clock, providedIn: 'root' });
}
`;
const linked = await run('/app/node_modules/some-angular-library/fesm2022/index.mjs', library);
assert(!linked.code.includes('ngDeclare'), 'a third-party library is linked');
assert(linked.code.includes('ɵɵdefineInjectable'), 'its service has a full definition');
assert(linked.map?.sources?.length === 1, 'with a source map');

const plain = 'export const answer = 42;\n';
const theirMap = { version: 3 };
const untouched = await run('/app/node_modules/plain/index.js', plain, theirMap);
assert(untouched.code === plain && untouched.map === theirMap, 'a file with no declarations goes on as it came, with its map');

let failure;
await run('/app/node_modules/broken/index.mjs', `${library}\nthis is not JavaScript`).catch((error) => (failure = error));
assert(failure?.message.includes('broken/index.mjs'), 'a file it cannot parse fails the build and is named');

console.log(`\n✅ ${passed} linker-loader assertions passed.\n`);
