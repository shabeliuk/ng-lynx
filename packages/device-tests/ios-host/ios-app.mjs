#!/usr/bin/env node
/**
 * Build an ng-lynx (or any Lynx) app into this native iOS app, install it and launch it.
 *
 *   node ios-app.mjs                      booted simulator, loading from the dev server
 *   node ios-app.mjs --device             a connected iPhone, loading from the dev server
 *   node ios-app.mjs --release [--device] the bundle inside the app, no dev server
 *
 *   --app <dir>        the app to build (default: the folder this one is in)
 *   --port <number>    the app's dev server port (default: 3000)
 *   --simulator <udid> a particular booted simulator
 *
 * The steps: build the app's Lynx bundle into LynxResources, `pod install`, `xcodebuild`,
 * install, launch. A Debug build launched from the Mac loads from the dev server
 * (start it first, `npm run dev`); opened from the home screen it uses the bundle inside.
 *
 * For a device: IOS_DEVICE=<name|udid>, IOS_TEAM_ID, IOS_BUNDLE_ID_SUFFIX.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { networkInterfaces, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const { values: args } = parseArgs({
  options: {
    app: { type: 'string' },
    port: { type: 'string' },
    device: { type: 'boolean' },
    release: { type: 'boolean' },
    simulator: { type: 'string' },
  },
});
/** This folder: the Xcode project. */
const root = dirname(fileURLToPath(import.meta.url));
const app = resolve(args.app ?? join(root, '..'));
const DEV_PORT = args.port ?? '3000';
const CONFIGURATION = args.release ? 'Release' : 'Debug';
// SparklingGo links no developer tools, so it's the one to ship.
const SCHEME = args.release ? 'SparklingGo' : 'SparklingGoInHouse';
const PBXPROJ = join(root, 'SparklingGo.xcodeproj/project.pbxproj');
const LOCAL_SIGNING = join(root, 'Signing.local.xcconfig');
// Homebrew's ruby@3.3 isn't on PATH by itself, and CocoaPods wants a UTF-8 locale.
const ENV = {
  ...process.env,
  PATH: `/opt/homebrew/opt/ruby@3.3/bin:${process.env.PATH}`,
  LANG: 'en_US.UTF-8',
  LC_ALL: 'en_US.UTF-8',
};

/** DEVELOPMENT_TEAM and PLANNER_BUNDLE_ID_SUFFIX from Signing.local.xcconfig. */
function readLocalSigning() {
  if (!existsSync(LOCAL_SIGNING)) return {};
  const text = readFileSync(LOCAL_SIGNING, 'utf8');
  const get = (key) => new RegExp(`^[ \\t]*${key}[ \\t]*=[ \\t]*(.*?)[ \\t]*$`, 'm').exec(text)?.[1];
  return {
    team: get('DEVELOPMENT_TEAM') || undefined,
    suffix: get('PLANNER_BUNDLE_ID_SUFFIX(?:\\[sdk=iphoneos\\*\\])?'),
  };
}

function writeLocalSigning(team, suffix) {
  writeFileSync(
    LOCAL_SIGNING,
    '// Written by `ios-app.mjs --device`: your signing team, kept out of the\n' +
      '// committed project.pbxproj (see Signing.xcconfig). Gitignored.\n' +
      `DEVELOPMENT_TEAM = ${team}\n` +
      '// Device builds only: the simulator needs no registered ID, so\n' +
      '// there it keeps the plain ID.\n' +
      `PLANNER_BUNDLE_ID_SUFFIX[sdk=iphoneos*] = ${suffix}\n`,
  );
}

/** Every team the Xcode accounts list knows (Xcode → Settings → Accounts). */
function xcodeTeams() {
  try {
    const plist = join(process.env.HOME, 'Library/Preferences/com.apple.dt.Xcode.plist');
    const teams = JSON.parse(
      execFileSync('plutil', ['-extract', 'IDEProvisioningTeamByIdentifier', 'json', '-o', '-', plist], { encoding: 'utf8' }),
    );
    return [...new Set(Object.values(teams).flat().map((entry) => entry.teamID).filter(Boolean))];
  } catch {
    return []; // Xcode hasn't recorded any team yet
  }
}

/** DEVELOPMENT_TEAM of `target`'s `configuration`, from a project.pbxproj. */
function teamOfTarget(pbxproj, target, configuration) {
  const native = new RegExp(`/\\* ${target} \\*/ = \\{\\s*isa = PBXNativeTarget;[^}]*?buildConfigurationList = (\\w+)`).exec(pbxproj);
  if (!native) return undefined;
  const list = new RegExp(`${native[1]} /\\*[^*]*\\*/ = \\{\\s*isa = XCConfigurationList;\\s*buildConfigurations = \\(([^)]*)\\)`).exec(pbxproj);
  for (const [id] of list?.[1].matchAll(/\b[0-9A-F]{24}\b/g) ?? []) {
    const block = new RegExp(`${id} /\\* ${configuration} \\*/ = \\{\\s*isa = XCBuildConfiguration;([\\s\\S]*?)\\n\\t\\t\\};`).exec(pbxproj);
    const team = block && /DEVELOPMENT_TEAM = ([A-Z0-9]{10});/.exec(block[1])?.[1];
    if (team) return team;
  }
  return undefined;
}

function fail(message) {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
}

function run(command, args, options = {}) {
  console.log(`\n$ ${command} ${args.join(' ')}`);
  const result = spawnSync(command, args, { stdio: 'inherit', cwd: root, env: ENV, ...options });
  if (result.status !== 0) fail(`${command} exited with ${result.status}`);
}

/** The connected iPhone or iPad. */
function findPhone() {
  const devicesJson = join(mkdtempSync(join(tmpdir(), 'lynx-ios-')), 'devices.json');
  execFileSync('xcrun', ['devicectl', 'list', 'devices', '--json-output', devicesJson], { stdio: 'ignore' });
  const devices = JSON.parse(readFileSync(devicesJson, 'utf8')).result.devices.filter(
    // Simulators aren't listed by devicectl; `reality` is only reported once paired.
    (device) => device.hardwareProperties?.platform === 'iOS' && ['iPhone', 'iPad'].includes(device.hardwareProperties?.deviceType),
  );
  const wanted = process.env.IOS_DEVICE;
  const device = wanted
    ? devices.find((d) => [d.identifier, d.hardwareProperties.udid, d.deviceProperties?.name].includes(wanted))
    : devices.find((d) => d.connectionProperties?.tunnelState !== 'unavailable') ?? devices[0];
  if (!device) fail('No iPhone found. Connect it with a cable, unlock it, and tap "Trust This Computer".');
  const name = device.deviceProperties?.name ?? device.hardwareProperties.marketingName;
  if (device.connectionProperties?.pairingState !== 'paired') {
    fail(`"${name}" isn't paired with this Mac yet. Unlock it, tap "Trust This Computer", enter the passcode, then run this again.`);
  }
  console.log(`Device: ${name} (${device.hardwareProperties.udid})`);
  return { udid: device.hardwareProperties.udid, identifier: device.identifier, name };
}

/** The booted simulator to use. */
function findSimulator() {
  const { devices } = JSON.parse(execFileSync('xcrun', ['simctl', 'list', 'devices', 'booted', '--json'], { encoding: 'utf8' }));
  const booted = Object.values(devices).flat();
  const device = args.simulator ? booted.find((d) => d.udid === args.simulator || d.name === args.simulator) : booted[0];
  if (!device) fail('No booted simulator. Run `open -a Simulator` (or `xcrun simctl boot <udid>`) first.');
  if (!args.simulator && booted.length > 1) console.log(`Several simulators are booted; using ${device.name}. Pick one with --simulator.`);
  console.log(`Simulator: ${device.name} (${device.udid})`);
  return { udid: device.udid, name: device.name };
}

/** Your signing team and bundle ID suffix, remembered in Signing.local.xcconfig. */
function signing() {
  // A team picked in Xcode → target → Signing & Capabilities is the newest
  // choice, so it wins over the one remembered in Signing.local.xcconfig. But
  // Xcode writes it into project.pbxproj, which is committed, so it moves to
  // the local file (below). The committed project has no team of its own.
  const local = readLocalSigning();
  let pbxproj = readFileSync(PBXPROJ, 'utf8');
  const pickedInXcode = teamOfTarget(pbxproj, SCHEME, 'Debug');
  let team = process.env.IOS_TEAM_ID || pickedInXcode || local.team;
  if (!team) {
    const teams = xcodeTeams();
    team = teams[0];
    if (teams.length > 1) console.log(`Xcode knows teams ${teams.join(', ')}; using ${team}. Set IOS_TEAM_ID to pick another.`);
  }
  if (!team) {
    fail(
      'No signing team. Add your Apple ID in Xcode → Settings → Accounts (a free "Personal Team" works), ' +
        'then run this again. Or set IOS_TEAM_ID.',
    );
  }
  console.log(`Signing team: ${team}`);

  const xcodeTeamLine = /\n\t+DEVELOPMENT_TEAM = [A-Z0-9]{10};/g;
  // And so a team Xcode writes later never reaches a commit either: .gitattributes runs
  // project.pbxproj through this filter, which drops those lines from what git stores. Git config
  // isn't committed, so each clone turns it on here.
  const SIGNING_FILTER = "sed -E '/^[[:space:]]*DEVELOPMENT_TEAM = [A-Z0-9]{10};$/d'";
  if (spawnSync('git', ['config', '--get', 'filter.signing-team.clean'], { cwd: root, encoding: 'utf8' }).stdout.trim() !== SIGNING_FILTER) {
    spawnSync('git', ['config', 'filter.signing-team.clean', SIGNING_FILTER], { cwd: root });
    console.log('Turned on the git filter that keeps a signing team out of project.pbxproj commits (.gitattributes).');
  }
  if (xcodeTeamLine.test(pbxproj)) {
    pbxproj = pbxproj.replace(xcodeTeamLine, '');
    writeFileSync(PBXPROJ, pbxproj);
    console.log('Took the team Xcode wrote out of project.pbxproj (committed); it lives in Signing.local.xcconfig (gitignored).');
  }

  // A bundle ID belongs to the first team that registers it, across all of
  // Apple — so `dev.angularlynx.planner` can only ever sign for one team, and
  // every other Apple ID fails with "cannot be registered to your development
  // team because it is not available". Give each team its own, stable ID (the
  // SparklingGoInHouse target reads PLANNER_BUNDLE_ID_SUFFIX). Stable matters:
  // a free team may create only 10 app IDs a week, and the phone keeps one app.
  // IOS_BUNDLE_ID_SUFFIX overrides it ('' for the plain ID, if it's yours), and
  // a suffix edited into Signing.local.xcconfig sticks for that team.
  const suffix =
    process.env.IOS_BUNDLE_ID_SUFFIX ??
    (local.team === team && local.suffix !== undefined ? local.suffix : `.${team.toLowerCase()}`);
  // Remembered for next time, and for Xcode's own Run button.
  if (local.team !== team || local.suffix !== suffix) writeLocalSigning(team, suffix);
  return { team, suffix };
}

/** Builds the app's Lynx bundle, with its assets, into the native app's resources. */
function bundle() {
  const config = ['lynx.config.ts', 'lynx.config.js', 'lynx.config.mjs'].find((file) => existsSync(join(app, file)));
  if (!config) fail(`No lynx.config in ${app}. Point --app at your app.`);
  // A folder of its own, so a running dev server's dist/ is left alone.
  const out = mkdtempSync(join(tmpdir(), 'lynx-ios-bundle-'));
  // TypeScript like most configs, so rspeedy loads both the same way.
  const wrapper = join(app, '.lynx.config.ios.ts');
  writeFileSync(
    wrapper,
    `import base from './${config.replace(/\.ts$/, '.js')}';\n` +
      'export default {\n' +
      '  ...base,\n' +
      '  environments: { lynx: {} },\n' +
      `  output: { ...base.output, assetPrefix: 'asset:///', distPath: { root: ${JSON.stringify(out)} } },\n` +
      '};\n',
  );
  // Removed however this ends: a failed build stops the script from inside `run`.
  process.once('exit', () => rmSync(wrapper, { force: true }));
  run('npx', ['rspeedy', 'build', '--config', wrapper], { cwd: app, env: { ...ENV, NODE_ENV: 'production' } });
  rmSync(wrapper, { force: true });
  const resources = join(root, 'LynxResources');
  for (const file of readdirSync(resources)) {
    if (file !== '.placeholder') rmSync(join(resources, file), { recursive: true, force: true });
  }
  cpSync(out, resources, { recursive: true });
  rmSync(out, { recursive: true, force: true });
  if (!existsSync(join(resources, 'main.lynx.bundle'))) fail('The build made no main.lynx.bundle: the app needs an entry named "main".');
}

/** The dev server a Debug build will load from, checked before a multi-minute build. */
async function devServer(phone) {
  let host = '127.0.0.1';
  if (phone) {
    host = Object.values(networkInterfaces())
      .flat()
      // 169.254.x is link-local, e.g. the USB link to the phone itself.
      .find((address) => address?.family === 'IPv4' && !address.internal && !address.address.startsWith('169.254.'))?.address;
    if (!host) fail('No LAN IPv4 address: is this Mac on Wi-Fi?');
  }
  const url = `http://${host}:${DEV_PORT}/main.lynx.bundle`;
  const answer = await fetch(url, { signal: AbortSignal.timeout(20_000) }).catch(() => undefined);
  if (!answer?.ok) {
    fail(`No dev server at ${url}. Start it in ${app} with \`npm run dev\` (--port if it isn't ${DEV_PORT}), or use --release.`);
  }
  console.log(`Dev server: ${url}`);
  return { host, url };
}

const phone = args.device ? findPhone() : undefined;
const target = phone ?? findSimulator();
const signed = phone ? signing() : undefined;
const server = args.release ? undefined : await devServer(phone);

bundle();
run('bundle', ['exec', 'pod', 'install']);

const derived = join(root, phone ? 'build-device' : 'build');
run('xcodebuild', [
  '-workspace', 'SparklingGo.xcworkspace',
  '-scheme', SCHEME,
  '-configuration', CONFIGURATION,
  '-destination', `id=${target.udid}`,
  '-derivedDataPath', derived,
  '-quiet',
  ...(signed
    ? [
        '-allowProvisioningUpdates',
        '-allowProvisioningDeviceRegistration',
        `DEVELOPMENT_TEAM=${signed.team}`,
        `PLANNER_BUNDLE_ID_SUFFIX=${signed.suffix}`,
        'CODE_SIGN_STYLE=Automatic',
      ]
    : []),
  'build',
]);
const product = join(derived, `Build/Products/${CONFIGURATION}-${phone ? 'iphoneos' : 'iphonesimulator'}/${SCHEME}.app`);
if (!existsSync(product)) fail(`Build finished but ${product} is missing.`);
const bundleId = execFileSync('plutil', ['-extract', 'CFBundleIdentifier', 'raw', join(product, 'Info.plist')], { encoding: 'utf8' }).trim();

const launchEnv = server ? { SPARKLING_DEV_SERVER_HOST: server.host, SPARKLING_DEV_SERVER_PORT: DEV_PORT } : {};
if (phone) {
  run('xcrun', ['devicectl', 'device', 'install', 'app', '--device', phone.identifier, product]);
  run('xcrun', [
    'devicectl', 'device', 'process', 'launch', '--device', phone.identifier,
    '--terminate-existing', '--environment-variables', JSON.stringify(launchEnv), bundleId,
  ]);
} else {
  run('xcrun', ['simctl', 'install', target.udid, product]);
  const forSimulator = Object.fromEntries(Object.entries(launchEnv).map(([key, value]) => [`SIMCTL_CHILD_${key}`, value]));
  run('xcrun', ['simctl', 'launch', '--terminate-running-process', target.udid, bundleId], { env: { ...ENV, ...forSimulator } });
}
console.log(`\n✓ Launched ${bundleId} on ${target.name}, ${server ? `loading from ${server.url}` : 'with the bundle inside the app'}`);
if (phone) console.log('  "Untrusted Developer"? Settings → General → VPN & Device Management → trust your Apple ID.');
