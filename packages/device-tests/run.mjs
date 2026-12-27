// Runs the Maestro flows in flows/ on a real Lynx engine, in the pinned Lynx Explorer,
// then checks what only shows outside the screen: what the device fetched from the
// server, and what the engine logged. See docs/contributing/device-testing.md.
//
// Usage:  node run.mjs --platform <ios|android> [--flow <name>]... [--shard <i>/<n>]
//                     [--timeout <minutes>] [--screen <ci|device>] [--update-baselines] [--keep-going]
//
// --shard 1/3 runs every third flow, so CI can split a run across three machines.
//
// The run stops at the first flow that fails: a flow must pass every time, and one that
// failed says the run can't be trusted. --keep-going runs the rest anyway, to see
// everything that fails at once.
//
// Some screenshots are compared with the saved ones in baselines/ (screenshots.mjs).
// --update-baselines saves this run's instead.
//
// DEVICE_TESTS_DIST=<folder> builds and serves there instead of dist/, which
// `npm run dev` writes to.
//
// DEVICE_TESTS_SIMULATOR=<name> uses another iOS simulator than the tests' own.
//
// The app's build is run first, so build ng-lynx before this. Android needs a
// booted emulator or device; iOS boots its own simulator and leaves yours alone.
//
// On Android the run uses CI's screen size (--screen ci, the default) and puts the
// device's own size back afterwards; --screen device keeps the device's.
import { execFile, execFileSync, spawn } from 'node:child_process';
import { appendFileSync, createWriteStream, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs, promisify } from 'node:util';

import { checkScreenshots } from './screenshots.mjs';
import { serve } from './server.mjs';
import { EXAMPLES, buildExample } from './examples.mjs';
import { FIRST_SCREEN_SNAPSHOT, VARIANTS } from './variants.mjs';
import { adbPath, ensureExplorer, ensureMaestro, javaHome, tools } from './tools.mjs';
import { nearMisses } from './waits.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const { values: args } = parseArgs({
  options: {
    platform: { type: 'string' },
    flow: { type: 'string', multiple: true },
    shard: { type: 'string' },
    timeout: { type: 'string', default: '60' },
    screen: { type: 'string', default: 'ci' },
    'update-baselines': { type: 'boolean', default: false },
    'keep-going': { type: 'boolean', default: false },
  },
});
const { platform } = args;
if (args.screen !== 'ci' && args.screen !== 'device') {
  console.error('--screen is ci or device');
  process.exit(1);
}
if (platform !== 'ios' && platform !== 'android') {
  console.error('usage: node run.mjs --platform <ios|android> [--flow <name>]... [--shard <i>/<n>] [--timeout <minutes>] [--screen <ci|device>] [--update-baselines] [--keep-going]');
  process.exit(1);
}

/** The flows this run drives, by name. */
function selectFlows() {
  const all = readdirSync(path.join(here, 'flows'))
    .filter((file) => file.endsWith('.yaml'))
    .map((file) => file.slice(0, -'.yaml'.length))
    .sort();
  const unknown = (args.flow ?? []).filter((name) => !all.includes(name));
  if (unknown.length) throw new Error(`No flows/${unknown[0]}.yaml`);
  const named = args.flow ?? all;
  if (!args.shard) return named;
  const [index, count] = args.shard.split('/').map(Number);
  if (!(index >= 1 && index <= count)) throw new Error('--shard is <i>/<n>, like 1/2');
  return named.filter((_, at) => at % count === index - 1);
}
let flows = selectFlows();
let partial = Boolean(args.flow || args.shard);

/**
 * Flows that can't run on an x86_64 Android emulator, which is what CI has. The pinned Explorer's APK
 * ships no x86_64 build of libserval_svg.so (nor of libserval_markdown, liblynxtextra, libanimax_textra
 * or libharfbuzz), so an <svg> fails with an UnsatisfiedLinkError. They run on arm64 devices.
 */
const NEEDS_ARM64 = { drawing: 'its <svg> elements need libserval_svg.so, which Explorer 4.3 has no x86_64 build of' };

const PORT = 8791; // lynx.config.ts's assetPrefix
/**
 * The CI emulator's screen: android-emulator-runner with no `profile` creates a
 * generic AVD, 320x640 at 160 dpi. Flows that passed on a phone-sized emulator
 * failed there (a slider right above the navigation handle), so every Android run
 * uses this size, and passing here means passing on CI.
 */
const CI_SCREEN = { size: '320x640', density: '160' };
const SIMULATOR = process.env.DEVICE_TESTS_SIMULATOR ?? 'Angular Lynx Device Tests';
const appId = tools.explorer[platform].appId;
const artifacts = path.join(here, 'artifacts', platform);
const run = (command, argv, options) => execFileSync(command, argv, { encoding: 'utf8', stdio: 'pipe', ...options });

/** Puts the Android device's own screen size back. Set once the size is changed. */
let restoreScreen = () => {};

/** A plain "iPhone <n> Pro": Explorer's page ignores taps on some newer screen shapes. */
function bootSimulator() {
  const simctl = (...argv) => run('xcrun', ['simctl', ...argv]);
  const { devices } = JSON.parse(simctl('list', 'devices', 'available', '-j'));
  let udid = Object.values(devices).flat().find((device) => device.name === SIMULATOR)?.udid;
  if (!udid) {
    const { runtimes } = JSON.parse(simctl('list', 'runtimes', 'available', '-j'));
    const candidates = runtimes
      .filter((runtime) => runtime.platform === 'iOS')
      .sort((a, b) => b.version.localeCompare(a.version, undefined, { numeric: true }))
      .flatMap((runtime) =>
        runtime.supportedDeviceTypes
          .filter((type) => /^iPhone \d+ Pro$/.test(type.name))
          .sort((a, b) => b.name.localeCompare(a.name, undefined, { numeric: true }))
          .map((type) => [type.identifier, runtime.identifier]),
      );
    if (!candidates.length) throw new Error('No iOS runtime with an iPhone Pro is installed.');
    udid = simctl('create', SIMULATOR, ...candidates[0]).trim();
  }
  try {
    simctl('boot', udid);
  } catch (err) {
    if (!/current state: Booted/.test(err.stderr)) throw err;
  }
  simctl('bootstatus', udid, '-b');
  return udid;
}

async function prepareDevice() {
  const explorer = await ensureExplorer(platform);
  if (platform === 'ios') {
    const udid = bootSimulator();
    run('xcrun', ['simctl', 'install', udid, explorer]);
    // Answers iOS's "Open in LynxExplorer?" once and for all. It shows for the first link on a new
    // simulator only, and a flow that looked for it cost each one seven seconds.
    run('xcrun', ['simctl', 'spawn', udid, 'defaults', 'write', 'com.apple.launchservices.schemeapproval',
      'com.apple.CoreSimulator.CoreSimulatorBridge-->lynx', appId]);
    const log = spawn('xcrun', ['simctl', 'spawn', udid, 'log', 'stream', '--level', 'debug', '--style', 'compact',
      '--predicate', 'process == "LynxExplorer"']);
    return { id: udid, log };
  }
  const adb = adbPath();
  const id = run(adb, ['devices']).split('\n').find((line) => /\tdevice$/.test(line))?.split('\t')[0];
  if (!id) throw new Error('No booted Android device. Start an emulator first.');
  if (args.screen === 'ci') {
    run(adb, ['-s', id, 'shell', 'wm', 'size', CI_SCREEN.size]);
    run(adb, ['-s', id, 'shell', 'wm', 'density', CI_SCREEN.density]);
    restoreScreen = () => {
      restoreScreen = () => {};
      for (const setting of ['size', 'density']) {
        try {
          run(adb, ['-s', id, 'shell', 'wm', setting, 'reset']);
        } catch {}
      }
    };
    process.once('SIGINT', () => {
      restoreScreen();
      process.exit(130);
    });
    console.log(`  screen ${CI_SCREEN.size} at ${CI_SCREEN.density} dpi, as on CI`);
  }
  // A slow CI runner can stall a system app, and Android's "isn't responding" dialog then covers
  // Explorer for every flow after it. Show no new ones, and close one that is already up.
  if (process.env.CI) {
    run(adb, ['-s', id, 'shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1']);
    run(adb, ['-s', id, 'shell', 'am', 'broadcast', '-a', 'android.intent.action.CLOSE_SYSTEM_DIALOGS']);
  }
  // Read after the size is set. The screenshots are compared only with ones from the same height.
  const statusBar = /type=statusBars frame=\[0,0\]\[\d+,(\d+)\]/.exec(run(adb, ['-s', id, 'shell', 'dumpsys', 'window']))?.[1];
  if (!statusBar) throw new Error("Couldn't read the status bar's height from `adb shell dumpsys window`.");
  run(adb, ['-s', id, 'install', '-r', explorer]);
  run(adb, ['-s', id, 'reverse', `tcp:${PORT}`, `tcp:${PORT}`]);
  run(adb, ['-s', id, 'logcat', '-c']);
  const abi = run(adb, ['-s', id, 'shell', 'getprop', 'ro.product.cpu.abi']).trim();
  return { id, statusBar, abi, log: spawn(adb, ['-s', id, 'logcat', '-v', 'time']) };
}

/**
 * Opens the test app once before the flows, on iOS, so that no flow pays for a cold start. On a
 * GitHub Mac the first link after Explorer's first launch was dropped, and WebKit took 42 s to start,
 * so this opens the screen with a web view. It also shows that the simulator reaches the server.
 */
async function warmUp(udid, requests, logFile) {
  const until = async (done, seconds) => {
    for (const end = Date.now() + seconds * 1000; Date.now() < end; await new Promise((resolve) => setTimeout(resolve, 500))) {
      if (done()) return true;
    }
    return false;
  };
  const started = Date.now();
  const logged = (pattern) => pattern.test(readFileSync(logFile, 'utf8'));
  // `log stream` prints its header once it's listening. Earlier, it would miss what comes next.
  await until(() => logged(/^Timestamp/m), 30);
  const fetched = () => requests.some(({ pathname }) => pathname === '/main.lynx.bundle');
  for (let tries = 0; tries < 4 && !fetched(); tries++) {
    try {
      run('xcrun', ['simctl', 'openurl', udid, `lynx://open?url=http://127.0.0.1:${PORT}/main.lynx.bundle?screen=drawing`]);
    } catch (err) {
      console.warn(`  opening Explorer failed, trying again: ${err.stderr || err.message}`);
    }
    await until(fetched, 45);
  }
  if (!fetched()) throw new Error('Lynx Explorer never asked for the test app, so no flow could pass. This is the simulator or Explorer, not a flow.');
  // Not finding this isn't a failure: the drawing flow waits for the page itself.
  const webKit = await until(() => logged(/WebProcessProxy::didFinishLaunching/), 90);
  console.log(`  warmed up in ${Math.round((Date.now() - started) / 1000)} s${webKit ? '' : ', without seeing WebKit start'}`);
  // What the flows leave on the server is checked: this visit doesn't count.
  requests.length = 0;
}

/** Whether the device still answers. An emulator that drops out fails every flow after it. */
function answers(id) {
  if (platform === 'ios') return true;
  try {
    return run(adbPath(), ['-s', id, 'get-state'], { timeout: 30_000 }).trim() === 'device';
  } catch {
    return false;
  }
}

/**
 * On GitHub Actions, the name of another job of this run that has failed, if one has: one
 * failure means the run has failed, so every job stops rather than run on. Needs the token
 * (`actions: read`); without it, or if GitHub doesn't answer, this job just runs on.
 */
async function anotherJobFailed() {
  const { GITHUB_ACTIONS, GITHUB_TOKEN, GITHUB_API_URL, GITHUB_REPOSITORY, GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT } = process.env;
  if (!GITHUB_ACTIONS || !GITHUB_TOKEN || args['keep-going']) return undefined;
  const url = `${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}/attempts/${GITHUB_RUN_ATTEMPT}/jobs?per_page=100`;
  try {
    const response = await fetch(url, { headers: { Authorization: `Bearer ${GITHUB_TOKEN}`, Accept: 'application/vnd.github+json' } });
    if (!response.ok) return undefined;
    // This job is still running, so a failed one is another.
    return (await response.json()).jobs.find((job) => job.conclusion === 'failure')?.name;
  } catch {
    return undefined;
  }
}

/**
 * Runs the flows, and stops Maestro at the first one that fails unless --keep-going.
 * Resolves to the flows that passed and the one that failed, from Maestro's own lines, and whether
 * Maestro gave up waiting for its iOS driver.
 */
function runMaestro(maestro, deviceId) {
  const targets = partial ? flows.map((name) => path.join(here, 'flows', `${name}.yaml`)) : [path.join(here, 'flows')];
  const argv = ['--device', deviceId, 'test',
    '--format', 'junit', '--output', path.join(artifacts, 'report.xml'),
    '--test-output-dir', path.join(artifacts, 'maestro'),
    '-e', `APP_ID=${appId}`, '-e', `ORIGIN=http://127.0.0.1:${PORT}/`,
    ...targets];
  const env = {
    ...process.env,
    JAVA_HOME: javaHome(),
    MAESTRO_CLI_NO_ANALYTICS: '1',
    // A cold driver start takes longer than the default: on a GitHub Mac, a minute on a good day and
    // over three on a bad one. A driver that comes up sooner is not waited for.
    MAESTRO_DRIVER_STARTUP_TIMEOUT: '300000',
  };
  return new Promise((resolve) => {
    // Its own process group, so stopping it also stops the iOS driver (xcodebuild) it started.
    const child = spawn(maestro, argv, { env, stdio: ['ignore', 'pipe', 'pipe'], cwd: artifacts, detached: true });
    const stop = () => {
      try {
        process.kill(-child.pid, 'SIGKILL');
      } catch {}
    };
    // Detached, it no longer gets the terminal's Ctrl+C.
    process.prependOnceListener('SIGINT', stop);
    const passed = [];
    const failed = [];
    let stoppedFor;
    let noDriver = false;
    const lookForNoDriver = (text) => {
      noDriver ||= /IOSDriverTimeoutException|iOS driver not ready in time/.test(text);
    };
    let pending = '';
    const watch = setInterval(async () => {
      const job = await anotherJobFailed();
      if (!job || stoppedFor) return;
      stoppedFor = job;
      console.error(`\nStopping the run: "${job}" failed.`);
      stop();
    }, 60_000);
    child.stdout.on('data', (chunk) => {
      process.stdout.write(chunk);
      pending += chunk;
      const lines = pending.split('\n');
      pending = lines.pop();
      for (const line of lines) {
        lookForNoDriver(line);
        const result = /^\[(Passed|Failed)\] (\S+)/.exec(line);
        if (!result) continue;
        (result[1] === 'Passed' ? passed : failed).push(result[2]);
        if (result[1] === 'Failed' && !args['keep-going']) {
          console.error(`\nStopping the run: ${result[2]} failed.`);
          stop();
        }
      }
    });
    child.stderr.on('data', (chunk) => {
      process.stderr.write(chunk);
      lookForNoDriver(String(chunk));
    });
    const timer = setTimeout(() => {
      console.error(`Maestro was still running after ${args.timeout} minutes. Stopping it.`);
      stop();
    }, Number(args.timeout) * 60_000);
    child.on('exit', (code) => {
      clearTimeout(timer);
      clearInterval(watch);
      process.removeListener('SIGINT', stop);
      resolve({ ok: code === 0 && !failed.length && !stoppedFor, passed, failed, stoppedFor, noDriver, stop });
    });
  });
}

/**
 * Runs the flows, and once more if the iOS driver never came up. No flow has run then, so starting
 * again hides no failure; the second start is warm.
 */
async function runFlows(maestro, deviceId) {
  const result = await runMaestro(maestro, deviceId);
  if (!result.noDriver || result.passed.length || result.failed.length || result.stoppedFor) return result;
  const note = "Maestro's iOS driver didn't start in time, before any flow ran. Starting it once more.";
  console.warn(`\n! ${note}`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### The iOS driver was started twice\n\n${note}\n`);
  // Whatever of the first start is still running (xcodebuild) would hold the driver's port.
  result.stop();
  return runMaestro(maestro, deviceId);
}

/** What each flow leaves on the server. A failing flow's own failure is reported by Maestro. */
const SERVED = [
  { flow: 'counter', label: 'the main bundle', test: /^\/main\.lynx\.bundle$/ },
  { flow: 'lazy-route', label: 'the lazy route chunk', test: /^\/static\/js\/async\/lazy-route\.[^/]+\.js$/ },
  { flow: 'assets', label: 'the image from lynxAssetUrl()', test: /^\/square\.png$/ },
  { flow: 'assets', label: 'the image imported as a module', test: /^\/static\/image\/imported-photo\.[0-9a-f]+\.png$/ },
  { flow: 'bundle', label: 'the fetchBundle card bundle', test: /^\/remote\/remote-fetch\.lynx\.bundle$/ },
  { flow: 'bundle-query', label: 'the QueryComponent card bundle', test: /^\/remote\/remote-query\.lynx\.bundle$/ },
  { flow: 'platform', label: 'the server-sent events stream', test: /^\/sse$/ },
  { flow: 'selfcheck', label: 'the WebSocket upgrade', test: /^\/ws$/ },
  { flow: 'selfcheck', label: 'the card bundle the self-check loads', test: /^\/remote\/remote-fetch\.lynx\.bundle$/ },
  { flow: 'drawing', label: 'the SVG file', test: /^\/drawing\.svg$/ },
  { flow: 'video', label: 'the video clip', test: /^\/media\/clip\.mp4$/ },
  { flow: 'network', label: 'the lazy chunk on a slow network', test: /^\/static\/js\/async\/lazy-route\.[^/]+\.js$/ },
  { flow: 'network', label: "HttpClient's GET to the headers echo", test: /^\/__headers\/get$/ },
];

function checkRequests(requests) {
  const failures = [];
  for (const { flow, label, test } of SERVED) {
    if (!flows.includes(flow)) continue;
    if (!requests.some(({ pathname, status }) => status === 200 && test.test(pathname))) {
      failures.push(`The server never served ${label}.`);
    }
  }
  // The network screen's HttpClient requests, each with the Content-Type it should carry.
  for (const { pathname, contentType, expect } of requests) {
    if (expect != null && contentType !== expect) {
      failures.push(`${pathname} arrived with Content-Type: ${contentType}, expected ${expect}.`);
    }
  }
  for (const { pathname, status } of requests) {
    // The network flow cuts the lazy chunk's connection on purpose, and the bundle flow asks for a bundle that isn't there.
    if (/^\/remote\/nothing-here\./.test(pathname)) continue;
    // The genui example asks whether a planner API is there. This server has none, so it plays its script.
    if (pathname === '/examples/genui/api/health') continue;
    if (status !== 200 && status !== 'dropped') failures.push(`The device got ${status} for ${pathname}.`);
  }
  return failures;
}

// Lines that mean a failure on either engine. Noise is listed in docs/contributing/device-testing.md.
const ENGINE_ERRORS = [
  /\b(Uncaught|TypeError|ReferenceError|RangeError|SyntaxError)\b/,
  /is not a function/,
  /\bNG0\d{3,}/,
  /LynxError.*\b\d{4,}\b/,
  /FiberElement re-insert node/,
  /Lynx(Detach|Insert|Create)UIException/,
];
// The last two are the network flow cutting the lazy chunk's connection on purpose, and the bundle
// flow asking for a bundle that isn't there (the server's empty 404 reads as an empty template).
// The self-check reports an error through its error handler on purpose: the engine shows it as a toast.
const NOISE = /device-tests deliberate error|Duplicated Behavior|timing_map|lynx_plugin: load original|load external js script failed! url: http:\/\/127\.0\.0\.1:8791\/static\/js\/async\/lazy-route\.|Load lazy bundle failed, the error message is: template binary is empty/;

function checkLog(file, { deviceLost }) {
  const lines = readFileSync(file, 'utf8').split('\n');
  const failures = lines
    .filter((line) => /lynx/i.test(line) && !NOISE.test(line) && ENGINE_ERRORS.some((pattern) => pattern.test(line)))
    .map((line) => `Engine log: ${line.slice(0, 300)}`);
  // Android only: the iOS log doesn't carry the app's console output, so there the
  // flow can only show that leaving the page raises no error.
  const wantsDestroy = platform === 'android' && flows.includes('page-exit') && !deviceLost;
  if (wantsDestroy && !lines.some((line) => line.includes('[device-tests] app destroyed'))) {
    failures.push("Leaving the page never ran the app's destroy hook.");
  }
  const version =lines.map((line) => /lynx sdk version: ?([\d.]+)/i.exec(line)?.[1]).find(Boolean);
  const pinned = tools.explorer.version.split('.').slice(0, 2).join('.');
  if (!version) console.warn(`  (the log didn't name the engine, pinned ${pinned})`);
  else if (version !== pinned) failures.push(`The engine reports ${version}, but Explorer ${pinned} is pinned.`);
  else console.log(`  engine ${version}`);
  return failures;
}

rmSync(artifacts, { recursive: true, force: true });
mkdirSync(artifacts, { recursive: true });

// DEVICE_TESTS_DIST builds somewhere else (lynx.config.ts reads it too), so a run
// leaves alone the dist/ that `npm run dev` may be writing to.
const dist = process.env.DEVICE_TESTS_DIST ? path.resolve(process.env.DEVICE_TESTS_DIST) : path.join(here, 'dist');
console.log('Building the test app');
const buildEnv = { ...process.env, NODE_ENV: 'production', DO_NOT_TRACK: '1' };
run('pnpm', ['exec', 'rspeedy', 'build'], { cwd: here, env: buildEnv });
// The bundles the `bundle` screen loads, built after the app: the app's build empties dist/.
for (const fetcher of ['fetch-bundle', 'query-component']) {
  run('pnpm', ['exec', 'rspeedy', 'build', '--config', 'lynx.config.producer.ts'], {
    cwd: here,
    env: { ...buildEnv, DEVICE_TESTS_FETCHER: fetcher },
  });
}
// The variant apps, only for the flows that open them. The first-screen one is captured first.
for (const variant of VARIANTS.filter((name) => flows.some((flow) => flow === `variant-${name}` || flow.startsWith(`variant-${name}-`)))) {
  if (variant === 'first-screen') {
    mkdirSync(path.dirname(path.join(here, FIRST_SCREEN_SNAPSHOT)), { recursive: true });
    run('pnpm', ['exec', 'ng-lynx-capture', 'src/variants/first-screen/entry.ts', FIRST_SCREEN_SNAPSHOT], { cwd: here, env: buildEnv });
  }
  run('pnpm', ['exec', 'rspeedy', 'build', '--config', 'lynx.config.variants.ts'], {
    cwd: here,
    env: { ...buildEnv, DEVICE_TESTS_VARIANT: variant },
  });
}
// The examples, for the flows that open them: each into <dist>/examples/<name>/, not its own dist/.
for (const example of EXAMPLES.filter((name) => flows.includes(`example-${name}`))) {
  // Android's driver reads only views: the examples are built without flattening there, as the genui variant is.
  buildExample(example, { ...buildEnv, ...(platform === 'android' ? { DEVICE_TESTS_NO_FLATTEN: 'true' } : {}) });
}
console.log('Preparing the tools and the device');
const maestro = await ensureMaestro();
const device = await prepareDevice();
if (device.abi === 'x86_64') {
  for (const [flow, reason] of Object.entries(NEEDS_ARM64)) {
    if (!flows.includes(flow)) continue;
    console.log(`  skipping ${flow}: ${reason}`);
    flows = flows.filter((name) => name !== flow);
    partial = true;
  }
}
const logFile = path.join(artifacts, 'engine.log');
const logStream = createWriteStream(logFile);
device.log.stdout.pipe(logStream);
// Not execFileSync: the server must keep answering while simctl works.
const stopApp = async () => {
  try {
    await promisify(execFile)('xcrun', ['simctl', 'terminate', device.id, appId], { timeout: 120_000 });
  } catch (err) {
    // The app wasn't running: before the first flow, or after it was closed.
    if (!/found nothing to terminate/.test(err.stderr)) throw err;
  }
};
const server = await serve(dist, PORT, platform === 'ios' ? { stopApp } : {});
if (platform === 'ios') {
  try {
    await warmUp(device.id, server.requests, logFile);
  } catch (err) {
    console.error(`\n✗ ${err.message}`);
    device.log.kill();
    process.exit(1);
  }
}

console.log(`Running the flows on ${platform} (${device.id})`);
const result = await runFlows(maestro, device.id);
const flowsPassed = result.ok;
const deviceLost = !answers(device.id);
// The checks below look only at flows that passed: a stopped run never reached the rest,
// and the failed flow's own failure is the one to read.
const notRun = flows.filter((name) => !result.passed.includes(name) && !result.failed.includes(name));
flows = result.passed;

device.log.kill();
server.close();
restoreScreen();
await new Promise((resolve) => logStream.end(resolve));
writeFileSync(path.join(artifacts, 'requests.json'), JSON.stringify(server.requests, null, 2));

// Reported, not failed: these passed, and are what will fail on a slower day.
const near = nearMisses(artifacts);
if (near.length) {
  console.warn(`\n! ${near.length} step(s) only just made it:`);
  for (const line of near) console.warn(`  ${line}`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Only just made it, on ${platform}\n\n${near.map((line) => `- ${line}`).join('\n')}\n`);
  }
}

const failures = [
  ...(deviceLost ? ['The device stopped answering during the run: flows after that point failed for that reason.'] : []),
  ...(flowsPassed ? [] : [
    result.failed.length
      ? `${result.failed.join(', ')} failed: see the output above and artifacts/${platform}/maestro.`
      : result.stoppedFor
        ? `Stopped because "${result.stoppedFor}" failed.`
        : 'Maestro stopped before reporting every flow: see the output above.',
  ]),
  ...(notRun.length ? [`Not run, as the run stopped: ${notRun.join(', ')}.`] : []),
  ...checkRequests(server.requests),
  ...checkLog(logFile, { deviceLost }),
  // A failed run's pictures never become what "right" means.
  ...checkScreenshots({
    platform,
    artifacts,
    flows,
    statusBar: device.statusBar,
    update: args['update-baselines'] && flowsPassed,
    required: Boolean(process.env.CI),
  }),
];
if (failures.length) {
  console.error(`\n✗ ${failures.length} failure(s) on ${platform}:`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}
console.log(`\n✓ every check passed on ${platform}`);
process.exit(0);
