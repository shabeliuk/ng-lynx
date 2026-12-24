// Runs the device-test flows on a real iPhone connected to this Mac.
//
// Maestro drives simulators only ("Physical iOS devices are not yet supported", 2.11),
// and Lynx Explorer's iOS build runs only on the simulator. So this:
//
//   1. builds the test app with this Mac's Wi-Fi address as its origin, into dist-iphone/,
//   2. serves it on that address (8791, and 8792 answering /main.lynx.bundle with the
//      assets bundle, since the host app always opens that path),
//   3. turns flows/*.yaml into a plan of the same steps,
//   4. runs iphone/DeviceFlows.swift, an XCUITest, in the genui example's native host app
//      (examples/genui/ios), signed with your team from its Signing.local.xcconfig.
//
// The phone must be unlocked, on the same Wi-Fi as this Mac, and set up once with
// `npm run ios:device` in examples/genui (signing, and trusting your developer profile).
// See docs/contributing/device-testing.md, "On a real iPhone".
//
// Usage:  node iphone.mjs [--flow <name>]... [--device <udid> | --simulator <udid>] [--plan]
//         (--simulator runs the same host app on a simulator: no phone needed to try the runner)
//         (--plan prints the converted steps and stops)
import { execFileSync, spawn } from 'node:child_process';
import { copyFileSync, existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { networkInterfaces, tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { parseAllDocuments } from 'yaml';

import { serve } from './server.mjs';
import { buildExample, EXAMPLES } from './examples.mjs';
import { VARIANTS } from './variants.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const genuiIos = path.join(here, '../../examples/genui/ios');
const { values: args } = parseArgs({
  options: {
    flow: { type: 'string', multiple: true },
    device: { type: 'string' },
    simulator: { type: 'string' },
    plan: { type: 'boolean' },
    // Run what the host was skipping (HOST_SKIPS and the HOST_FLOWS), to see what a new engine fixed.
    'no-skips': { type: 'boolean' },
  },
});

const PORT = 8791;
const ASSETS_PORT = 8792;
/** A simulator run that reports nothing for this long has hung. */
const STALL_MS = Number(process.env.IPHONE_STALL_SECONDS ?? 240) * 1000;
/** Examples this runner builds for the host's engine: the rest are skipped (see SKIPPED). */
const PHONE_EXAMPLES = ['motion'];
/** Flows the host app can't run, though nothing in them needs Explorer itself. `--no-skips` runs them. */
const HOST_FLOWS = {
  // On the 3.9 pods it stopped reporting after 'Add to cart' while it scrolled (XCUITest waited on an app
  // that never went idle). On 4.0.3 (2026-12-17) it no longer hangs, but scrolling never reaches the agent's
  // reply to the tap.
  'variant-genui-a2ui': 'never shows the agent\'s reply to "Add to cart" in the host (on 3.9 it hung XCUITest); cause not found',
  // Nothing in them can be checked on the phone: the page never draws, or the control draws nothing.
  // Explorer on the simulator and emulator still runs both (docs/contributing/device-testing.md, "On a real iPhone").
  defer: 'shows a blank page in the host, back button included; cause not found (the host logs nothing we can read)',
  video: 'draws nothing for <video> in the host (a blank area), so play and pause raise no events',
};
/** Flows that need Lynx Explorer itself, or that this runner doesn't build. */
const SKIPPED = {
  'page-exit': "leaves the page through Explorer's back button; the host app has none",
  lifecycle: "covers the page with Explorer's deep link and back button; the host app has neither",
  ...(args['no-skips'] ? {} : HOST_FLOWS),
  // The first-screen variant is captured by a tool that has no phone build yet.
  'variant-first-screen': 'needs ng-lynx-capture with the host engine, which has not been tried',
  // The examples are built for the simulators (examples.mjs); this runner builds only PHONE_EXAMPLES.
  ...Object.fromEntries(
    EXAMPLES.filter((name) => !PHONE_EXAMPLES.includes(name)).map((name) => [`example-${name}`, 'is an example app this runner does not build']),
  ),
};
/**
 * Single steps the host (Lynx 4.0.3 pods, checked 2026-12-17) can't pass, each with why. They are taken out of the plan
 * (or swapped for what the host does show) and every other step of the flow still runs, so a
 * failure anywhere else still fails the run. Matched on a top-level step's type and text.
 */
const HOST_SKIPS = {
  // The host's image loader doesn't load data: URLs.
  assets: [{ type: 'wait', visible: 'Inlined image loaded', reason: "the host's image loader doesn't load data: URLs" }],
  // The host draws on the canvas but doesn't load the image from a file into it.
  // That is half its READY text, so the open step waits for the drawing alone. (The <webview> loads since 4.0.3.)
  drawing: [
    {
      type: 'open',
      ready: 'Drawn yes, from a file yes',
      with: [{ type: 'open', bundle: 'main', screen: 'drawing', ready: 'Drawn yes, .*' }],
      reason: "the host draws on the canvas but doesn't load the image from a file into it",
    },
  ],
  // XCUITest can't type into the host's <textarea>: a tap draws its caret, but it reports no keyboard focus.
  form: [
    { type: 'tap', text: 'Bio field', reason: "XCUITest can't type into the host's <textarea>" },
    { type: 'input', text: 'Hi', reason: "XCUITest can't type into the host's <textarea>" },
    { type: 'wait', visible: 'Bio is Hi', reason: "XCUITest can't type into the host's <textarea>" },
  ],
  // The host's engine fails exactly two checks (the same on 3.9 and 4.0.3). Name them: a third failure, or either fixed, fails the flow.
  selfcheck: [
    {
      type: 'assertVisible',
      text: 'Failures: none',
      with: [
        { type: 'assertVisible', text: 'Failures: 2' },
        { type: 'assertVisible', text: 'observer: @defer .*the block stayed on its placeholder' },
        { type: 'assertVisible', text: 'WebSocket echo: no answer' },
      ],
      reason: "@defer (on viewport) never leaves its placeholder and the WebSocket echo gets no answer on the host's engine",
    },
  ],
};
/** The reasons of the steps the plan left out, for the summary. */
const hostSkipped = [];

/** Takes a flow's HOST_SKIPS out of its steps. */
function applyHostSkips(name, steps) {
  const skips = args['no-skips'] ? [] : (HOST_SKIPS[name] ?? []);
  const unused = new Set(skips);
  const kept = steps.flatMap((step) => {
    const skip = skips.find((one) => one.type === step.type && (one.text ?? one.visible ?? one.ready) === (step.text ?? step.visible ?? step.ready));
    if (!skip) return [step];
    unused.delete(skip);
    hostSkipped.push(`${name}: ${skip.type} "${skip.text ?? skip.visible ?? skip.ready}", ${skip.reason}`);
    return skip.with ?? [];
  });
  // A skip that matches nothing is stale: the flow changed under it.
  for (const skip of unused) fail(`HOST_SKIPS for ${name} matches no step: ${skip.type} "${skip.text ?? skip.visible ?? skip.ready}"`);
  return kept;
}

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

function wifiAddress() {
  const candidates = Object.entries(networkInterfaces())
    .filter(([name]) => /^en\d+$/.test(name))
    .flatMap(([, addresses]) => addresses ?? [])
    .filter((address) => address.family === 'IPv4' && !address.internal);
  return candidates[0]?.address;
}

function connectedIphone() {
  const file = path.join(tmpdir(), `devicectl-${process.pid}.json`);
  execFileSync('xcrun', ['devicectl', 'list', 'devices', '--json-output', file], { stdio: 'ignore' });
  const { result } = JSON.parse(readFileSync(file, 'utf8'));
  rmSync(file, { force: true });
  if (args.simulator) return args.simulator;
  const phones = result.devices.filter(
    (device) => device.hardwareProperties?.reality === 'physical' && device.hardwareProperties?.platform === 'iOS',
  );
  const chosen = args.device
    ? phones.find((device) => device.hardwareProperties.udid === args.device || device.identifier === args.device)
    : phones.find((device) => device.connectionProperties?.transportType === 'wired') ?? phones[0];
  return chosen?.hardwareProperties.udid;
}

function signing() {
  const file = path.join(genuiIos, 'Signing.local.xcconfig');
  if (!existsSync(file)) fail('No signing set up: run `npm run ios:device` in examples/genui once.');
  const text = readFileSync(file, 'utf8');
  const get = (key) => new RegExp(`^[ \\t]*${key}[ \\t]*=[ \\t]*(.*?)[ \\t]*$`, 'm').exec(text)?.[1];
  return { team: get('DEVELOPMENT_TEAM'), suffix: get('PLANNER_BUNDLE_ID_SUFFIX(?:\\[sdk=iphoneos\\*\\])?') ?? '' };
}

// --- The plan -------------------------------------------------------------------------

const text = (value) => (value && typeof value === 'object' ? (value.text ?? value.id) : value);

/** Maestro commands → DeviceFlows.swift steps. Android-only branches are dropped. */
function convert(commands) {
  const steps = [];
  for (const command of commands) {
    const [key, value] = typeof command === 'string' ? [command, null] : Object.entries(command)[0];
    switch (key) {
      case 'runFlow':
        if (typeof value === 'string') {
          // `- runFlow: shared/x.yaml`: a shared flow by name, inlined.
          const docs = parseAllDocuments(readFileSync(path.join(here, 'flows', value), 'utf8'));
          steps.push(...convert(docs.at(-1).toJS()));
        } else if (value.file === 'shared/open.yaml') {
          // `readable` only differs from `main` on Android, and the host always opens main.
          const bundle = value.env.BUNDLE === 'readable' ? 'main' : value.env.BUNDLE;
          const screen = value.env.SCREEN === undefined ? undefined : String(value.env.SCREEN);
          steps.push({ type: 'open', bundle, screen, ready: String(value.env.READY) });
        } else if (value.when?.platform && value.when.platform !== 'iOS') {
          // Android only.
        } else if (value.commands) {
          steps.push(...convert(value.commands));
        } else {
          throw new Error(`runFlow ${JSON.stringify(value)} isn't supported`);
        }
        break;
      case 'extendedWaitUntil':
        steps.push({
          type: 'wait',
          visible: text(value.visible),
          notVisible: text(value.notVisible),
          timeout: value.timeout,
          optional: value.optional,
        });
        break;
      case 'assertVisible':
      case 'assertNotVisible':
        steps.push({ type: key, text: text(value), below: value?.below, above: value?.above });
        break;
      case 'tapOn':
        steps.push(
          typeof value === 'string'
            ? { type: 'tap', text: value }
            : { type: 'tap', text: text(value), point: value.point, optional: value.optional, below: value.below, above: value.above },
        );
        break;
      case 'waitForAnimationToEnd':
        // Nothing to ask the engine on a phone: give an animation the time it takes.
        steps.push({ type: 'sleep', ms: value?.timeout ?? 1000 });
        break;
      case 'hideKeyboard':
        steps.push({ type: 'hideKeyboard' });
        break;
      case 'longPressOn':
        steps.push({ type: 'longPress', text: text(value) });
        break;
      case 'swipe': {
        const { start, end, direction, duration } = value;
        steps.push({ type: 'swipe', from: text(value.from), start, end, direction, duration });
        break;
      }
      case 'scroll':
        // Maestro's `scroll` moves the content down a screen, so the finger moves up.
        steps.push({ type: 'swipe', direction: 'UP', scroll: true });
        break;
      case 'repeat':
        steps.push({ type: 'repeat', times: value.times, whileNotVisible: text(value.while?.notVisible), commands: convert(value.commands) });
        break;
      case 'scrollUntilVisible':
        steps.push({ type: 'scrollUntilVisible', element: text(value.element), direction: value.direction, timeout: value.timeout });
        break;
      case 'inputText':
        steps.push({ type: 'input', text: String(value) });
        break;
      case 'pressKey':
        steps.push({ type: 'key', key: value });
        break;
      case 'takeScreenshot':
        steps.push({ type: 'screenshot', name: String(value) });
        break;
      case 'retry':
        steps.push({ type: 'retry', maxRetries: value.maxRetries, commands: convert(value.commands) });
        break;
      default:
        throw new Error(`${key} isn't supported on the iPhone runner`);
    }
  }
  return steps;
}

function plan() {
  const names = args.flow
    ? args.flow
    : readdirSync(path.join(here, 'flows'))
        .filter((file) => file.endsWith('.yaml'))
        .map((file) => file.slice(0, -5))
        .sort();
  const flows = [];
  for (const name of names) {
    if (SKIPPED[name]) {
      console.log(`  skipping ${name}: it ${SKIPPED[name]}`);
      continue;
    }
    const docs = parseAllDocuments(readFileSync(path.join(here, 'flows', `${name}.yaml`), 'utf8'));
    flows.push({ name, steps: applyHostSkips(name, convert(docs.at(-1).toJS())) });
  }
  return flows;
}

// --- The run --------------------------------------------------------------------------

if (args.plan) {
  console.log(JSON.stringify(plan(), null, 2));
  process.exit(0);
}

const udid = connectedIphone();
if (!udid) fail('No iPhone connected. Plug it in, unlock it, and trust this Mac.');
const host = wifiAddress();
if (!host) fail("This Mac has no Wi-Fi address for the phone to reach.");
const { team, suffix } = signing();
const flows = plan();
/** Every bundle the flows open, found in their steps. */
function bundlesOf(steps) {
  return steps.flatMap((step) => [...(step.type === 'open' ? [step.bundle] : []), ...bundlesOf(step.commands ?? [])]);
}
const bundles = [...new Set(flows.flatMap((flow) => bundlesOf(flow.steps)))].filter((name) => name !== 'main');
/** The host always opens /main.lynx.bundle, so each other bundle gets a port that answers it with that bundle. */
const bundlePorts = Object.fromEntries(bundles.map((name, index) => [name, name === 'assets' ? ASSETS_PORT : ASSETS_PORT + 1 + index]));
console.log(`iPhone ${udid}, server http://${host}:${PORT}/, ${flows.length} flow(s)`);

console.log('Building the test app');
const dist = path.join(here, 'dist-iphone');
const buildEnv = {
  ...process.env,
  NODE_ENV: 'production',
  DO_NOT_TRACK: '1',
  DEVICE_TESTS_ORIGIN: `http://${host}:${PORT}/`,
  DEVICE_TESTS_DIST: dist,
  // The genui host's engine, for the app and its bundles (see lynx.config.ts).
  DEVICE_TESTS_ENGINE_VERSION: '3.9',
};
execFileSync('pnpm', ['exec', 'rspeedy', 'build'], { cwd: here, stdio: 'pipe', env: buildEnv });
// The bundles the `bundle` screen loads, built after the app: the app's build empties dist/.
for (const fetcher of ['fetch-bundle', 'query-component']) {
  execFileSync('pnpm', ['exec', 'rspeedy', 'build', '--config', 'lynx.config.producer.ts'], {
    cwd: here,
    stdio: 'pipe',
    env: { ...buildEnv, DEVICE_TESTS_FETCHER: fetcher },
  });
}

// The variant apps the flows open, built for the host's engine like the app.
for (const variant of VARIANTS.filter((name) => bundles.some((bundle) => bundle.startsWith(`variants/${name}/`)))) {
  execFileSync('pnpm', ['exec', 'rspeedy', 'build', '--config', 'lynx.config.variants.ts'], {
    cwd: here,
    stdio: 'pipe',
    env: { ...buildEnv, DEVICE_TESTS_VARIANT: variant },
  });
}

// The example apps the flows open, after the app too (its build empties dist/).
for (const name of PHONE_EXAMPLES.filter((one) => bundles.includes(`examples/${one}/main`))) {
  buildExample(name, buildEnv);
}

const main = await serve(dist, PORT, { host: '0.0.0.0' });
const bundleServers = await Promise.all(
  Object.entries(bundlePorts).map(([name, port]) => serve(dist, port, { host: '0.0.0.0', main: name })),
);
const assets = {
  get requests() {
    return bundleServers.flatMap((server) => server.requests);
  },
  close: () => bundleServers.forEach((server) => server.close()),
};

const runner = path.join(genuiIos, 'SparklingGoUITests/DeviceFlows.swift');
copyFileSync(path.join(here, 'iphone/DeviceFlows.swift'), runner);
/** name -> its FLOW line. A flow's failure shows up twice (printed, then reported as a test failure). */
const verdicts = new Map();
const flowLog = path.join(tmpdir(), `device-flows-${process.pid}.log`);
rmSync(flowLog, { force: true });
let code = 1;
try {
  console.log('Building and running the flows on the phone (the first build takes a while)');
  code = await new Promise((resolve) => {
    const child = spawn(
      'xcodebuild',
      [
        'test',
        '-workspace', 'SparklingGo.xcworkspace',
        '-scheme', 'SparklingGoUITests',
        '-configuration', 'Debug',
        '-destination', `id=${udid}`,
        '-derivedDataPath', process.env.IPHONE_DERIVED_DATA ?? path.join(genuiIos, 'build-device-tests'),
        '-only-testing:SparklingGoUITests/DeviceFlows/testFlows',
        '-allowProvisioningUpdates',
        `DEVELOPMENT_TEAM=${team}`,
        `PLANNER_BUNDLE_ID_SUFFIX=${suffix}`,
        'CODE_SIGN_STYLE=Automatic',
        // Xcode 27 rejects the pods' own deployment targets (8.0 to 12.0).
        'IPHONEOS_DEPLOYMENT_TARGET=15.0',
      ],
      {
        cwd: genuiIos,
        env: {
          ...process.env,
          LANG: 'en_US.UTF-8',
          LC_ALL: 'en_US.UTF-8',
          TEST_RUNNER_FLOW_PLAN: Buffer.from(JSON.stringify(flows)).toString('base64'),
          TEST_RUNNER_FLOW_HOST: host,
          TEST_RUNNER_FLOW_PORT: String(PORT),
          TEST_RUNNER_FLOW_BUNDLE_PORTS: JSON.stringify(bundlePorts),
          // A simulator shares this Mac's disk, so the runner reports through a file as it goes.
          ...(args.simulator ? { TEST_RUNNER_FLOW_LOG: flowLog, TEST_RUNNER_FLOW_SHOTS: path.join(here, 'artifacts-iphone') } : {}),
        },
      },
    );
    let log = '';
    const onData = (chunk) => {
      log += chunk;
      for (const line of chunk.toString().split('\n')) {
        const match = /FLOW (PASS|FAIL) ([\w-]+)(.*)/.exec(line);
        if (!match || verdicts.has(match[2])) continue;
        const [, verdict, name, rest] = match;
        verdicts.set(name, match[0]);
        console.log(`  ${verdict === 'PASS' ? '✓' : '✗'} ${name}${rest}`);
      }
    };
    let read = 0;
    let lastProgress = Date.now();
    let current = '';
    const poll = setInterval(() => {
      if (existsSync(flowLog)) {
        const text = readFileSync(flowLog, 'utf8');
        if (text.length > read) {
          const added = text.slice(read);
          onData(added);
          for (const [, name] of added.matchAll(/FLOW START ([\w-]+)/g)) current = name;
          lastProgress = Date.now();
        }
        read = text.length;
      }
      // XCUITest can wait on an app that never goes idle, for ever. A step takes seconds, so a quiet
      // runner is a hung one: fail that flow by name and stop, rather than run out the whole timeout.
      if (args.simulator && Date.now() - lastProgress > STALL_MS && current && !verdicts.has(current)) {
        verdicts.set(current, `FLOW FAIL ${current}`);
        console.log(`  ✗ ${current}: hung, nothing reported for ${STALL_MS / 1000}s (XCUITest waiting on the app?)`);
        child.kill('SIGKILL');
      }
    }, 500);
    child.on('exit', () => clearInterval(poll));
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('exit', (exit) => {
      writeFileSync(path.join(here, 'artifacts-iphone.log'), log);
      resolve(exit ?? 1);
    });
  });
} finally {
  rmSync(runner, { force: true });
  main.close();
  assets.close();
}

// The bundle flow asks for one that isn't there, on purpose.
const missing = [...main.requests, ...assets.requests].filter(
  ({ pathname, status }) => status !== 200 && status !== 'dropped' && !/^\/remote\/nothing-here\./.test(pathname),
);
for (const { pathname, status } of missing) console.error(`  the phone got ${status} for ${pathname}`);
const results = [...verdicts.values()];
const passed = results.filter((line) => line.startsWith('FLOW PASS')).length;
const failed = results.filter((line) => line.startsWith('FLOW FAIL')).length;
const summary = `${passed}/${flows.length} flows passed on the iPhone`;
// xcodebuild exits non-zero for any failed flow, so count the flows instead.
if (failed || missing.length || passed !== flows.length) {
  fail(`${summary}. The xcodebuild log is in artifacts-iphone.log.`);
}
if (hostSkipped.length) {
  console.log(`\n${hostSkipped.length} step(s) left out for the host, everything else in those flows ran:`);
  for (const line of hostSkipped) console.log(`  - ${line}`);
}
console.log(`\n✓ ${summary}`);
