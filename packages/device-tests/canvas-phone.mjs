// Serves examples/canvas to an iPhone on this Mac's Wi-Fi, so the 3D demo and the runner can be
// tried on a real phone. The app is the genui example's native host, which links ng-lynx-canvas:
// install it once with `npm run ios:device` in examples/genui.
//
// Usage:  node canvas-phone.mjs     (stops with Ctrl+C)
import { mkdtempSync, rmSync } from 'node:fs';
import { networkInterfaces, tmpdir } from 'node:os';
import path from 'node:path';

import { buildExample } from './examples.mjs';
import { serve } from './server.mjs';

const address = Object.entries(networkInterfaces())
  .filter(([name]) => name.startsWith('en'))
  .flatMap(([, list]) => list)
  .find((one) => one.family === 'IPv4' && !one.internal)?.address;
if (!address) throw new Error('This Mac has no Wi-Fi address for the phone to reach.');

const dist = mkdtempSync(path.join(tmpdir(), 'ng-lynx-canvas-phone-'));
process.on('SIGINT', () => {
  rmSync(dist, { recursive: true, force: true });
  process.exit(0);
});
// The address is built into the bundle: it's where the model is fetched from.
buildExample('canvas', {
  ...process.env,
  NODE_ENV: 'production',
  DO_NOT_TRACK: '1',
  DEVICE_TESTS_ORIGIN: `http://${address}:8791/`,
  DEVICE_TESTS_DIST: dist,
});
await serve(dist, 8791, { host: '0.0.0.0' });
// The host app always asks for /main.lynx.bundle.
await serve(dist, 8792, { host: '0.0.0.0', main: 'examples/canvas/main' });

console.log(`Serving on ${address}. With the phone unlocked and on the same Wi-Fi, launch the app:

  xcrun devicectl list devices
  xcrun devicectl device process launch --device <udid> --terminate-existing \\
    -e '{"SPARKLING_DEV_SERVER_HOST":"${address}","SPARKLING_DEV_SERVER_PORT":"8792"}' <bundle id>

The bundle id is dev.angularlynx.planner plus your PLANNER_BUNDLE_ID_SUFFIX
(examples/genui/ios/Signing.local.xcconfig). A blank page means iOS is blocking the app:
Settings > Privacy & Security > Local Network > Retirement Planner.`);
