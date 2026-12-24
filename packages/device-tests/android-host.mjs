// Runs the native packages on an Android emulator, in android-host/: Lynx Explorer has no way to
// link them: ng-lynx-biometrics and ng-lynx-secure-storage, through their examples.
// See docs/contributing/device-testing.md.
//
// Usage:  node android-host.mjs [--device <serial>] [--lynx <version>] [--only <example>] [--build-only]
//
// Build ng-lynx and both packages before this, and boot an emulator with no screen lock.
// Fingers can only be sent to an emulator. The run sets a PIN and enrols fingers, and removes
// them at the end.
//
// adb rather than Maestro: the prompt belongs to the system, and fingers come from the emulator's
// console, which Maestro has no command for.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';

import { buildExample, exampleBundle } from './examples.mjs';
import { serve } from './server.mjs';
import { adbPath, buildAndroidHost } from './tools.mjs';

const { values: args } = parseArgs({
  options: {
    device: { type: 'string' },
    lynx: { type: 'string' },
    only: { type: 'string' },
    'build-only': { type: 'boolean', default: false },
  },
});
const HOST = 'io.github.shabeliuk.nglynx.host';
const PORT = 8791; // lynx.config.ts's assetPrefix
const PIN = '1111';
const MINE = 1; // the finger enrolled below
const SECOND = 2; // enrolled later, by whoever learned the PIN
const OTHER = 7;
const EXAMPLES = ['biometrics', 'secure-storage'];
if (args.only && !EXAMPLES.includes(args.only)) throw new Error(`--only takes ${EXAMPLES.join(' or ')}`);
const examples = args.only ? [args.only] : EXAMPLES;

console.log('Building the host app');
const apk = buildAndroidHost({ lynxVersion: args.lynx });
if (args['build-only']) process.exit(0);

const adb = (...argv) => execFileSync(adbPath(), argv, { encoding: 'utf8', stdio: 'pipe', maxBuffer: 64 * 1024 * 1024 });
const id = args.device ?? adb('devices').split('\n').find((line) => /^emulator-\d+\tdevice$/.test(line))?.split('\t')[0];
if (!id?.startsWith('emulator-')) throw new Error('No booted Android emulator. Fingers can only be sent to an emulator.');
const shell = (...argv) => adb('-s', id, 'shell', ...argv);

/** What's on screen: the text and content description of every element, with its center. */
function screen() {
  let xml;
  try {
    shell('uiautomator', 'dump', '/sdcard/ng-lynx-host.xml');
    xml = shell('cat', '/sdcard/ng-lynx-host.xml');
  } catch {
    return []; // the screen was still moving
  }
  const unescape = (text) => text.replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(code))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  return [...xml.matchAll(/<node [^>]*>/g)].flatMap(([node]) => {
    const [x1, y1, x2, y2] = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(node).slice(1).map(Number);
    return [/ text="([^"]+)"/, / content-desc="([^"]+)"/].flatMap((attribute) => {
      const text = attribute.exec(node)?.[1];
      return text ? [{ text: unescape(text), x: (x1 + x2) >> 1, y: (y1 + y2) >> 1 }] : [];
    });
  });
}

async function find(texts, timeout = 15_000) {
  const until = Date.now() + timeout;
  let seen = [];
  do {
    seen = screen();
    const element = seen.find(({ text }) => texts.includes(text));
    if (element) return element;
    await sleep(300);
  } while (Date.now() < until);
  throw new Error(`Never saw ${texts.map((text) => `"${text}"`).join(' or ')}. On screen: ${seen.map(({ text }) => text).join(' | ')}`);
}

async function tap(...texts) {
  const { x, y } = await find(texts);
  shell('input', 'tap', String(x), String(y));
}

async function finger(which) {
  adb('-s', id, 'emu', 'finger', 'touch', String(which));
  await sleep(500);
  adb('-s', id, 'emu', 'finger', 'remove');
  await sleep(700);
}

async function typePin() {
  shell('input', 'text', PIN);
  shell('input', 'keyevent', 'ENTER');
}

const promptOpen = () => /BiometricPrompt/.test(shell('dumpsys', 'window', 'windows'));
async function prompted(button) {
  await tap(button);
  for (const until = Date.now() + 15_000; !promptOpen(); await sleep(200)) {
    if (Date.now() > until) throw new Error(`"${button}" opened no prompt.`);
  }
  await sleep(1000); // it slides in, and only then listens to the sensor
}

/** Settings has no command for this, only its screens. */
async function enrolFinger(which) {
  const enrolled = () => Number(/"count":(\d+)/.exec(shell('dumpsys', 'fingerprint'))?.[1] ?? 0);
  const before = enrolled();
  shell('am', 'force-stop', 'com.android.settings');
  shell('am', 'start', '-a', 'android.settings.FINGERPRINT_ENROLL');
  await find(['PIN']);
  await sleep(500);
  await typePin();
  await tap('MORE', 'More');
  await tap('I AGREE', 'I agree');
  await sleep(2000);
  for (let touches = 0; touches < 30 && enrolled() === before; touches++) await finger(which);
  await tap('DONE', 'Done');
}

function openExample(example) {
  const link = `nglynx://open?url=http://127.0.0.1:${PORT}/${exampleBundle(example)}.lynx.bundle`;
  shell('am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d', `'${link}'`, HOST);
}

const CONFIRM = "Confirm it's you";
const WITH_PIN = 'Confirm, or use the passcode';
let failed = 0;
async function check(name, steps, ...expected) {
  try {
    await steps?.();
    for (const text of expected) await find([text]);
    console.log(`[Passed] ${name}`);
  } catch (error) {
    failed++;
    console.error(`[Failed] ${name}: ${error.message}`);
    if (promptOpen()) shell('input', 'keyevent', 'BACK');
  }
}

function setPin() {
  // Fails if the emulator has a screen lock already, which is somebody's.
  if (!/Pin set/.test(shell('locksettings', 'set-pin', PIN))) throw new Error('The emulator has a screen lock. Remove it first.');
  pinSet = true;
}

/** Wrong fingers until the sensor locks. The emulator's does so for a few seconds, after two to five. */
async function lockOut() {
  const lockouts = () => /"lockout":(\d+)/.exec(shell('dumpsys', 'fingerprint'))?.[1]; // since the emulator booted
  const before = lockouts();
  for (let tries = 0; tries < 8 && lockouts() === before; tries++) await finger(OTHER);
}

async function biometricsBeforeEnrolling() {
  openExample('biometrics');
  await check('nothing set up', undefined, 'Sensor: fingerprint', 'Status: notEnrolled', 'Passcode set: no');
  await check('no finger, no PIN', () => tap(CONFIRM), 'Result: notEnrolled');
  setPin();
  await check('a PIN and no finger', () => tap('Check the phone again'), 'Status: notEnrolled', 'Passcode set: yes');
  await check('the PIN instead of a finger', async () => {
    await prompted(WITH_PIN);
    await typePin();
  }, 'Result: confirmed');
}

async function biometrics() {
  openExample('biometrics');
  await check('a finger enrolled', undefined, 'Status: ready');
  await check('the right finger', async () => {
    await prompted(CONFIRM);
    await finger(MINE);
  }, 'Result: confirmed');
  await check('a wrong finger, then Cancel', async () => {
    await prompted(CONFIRM);
    await finger(OTHER);
    await tap('Cancel');
  }, 'Result: canceled');
  await check('two prompts at once', async () => {
    await prompted('Ask twice at once');
    await finger(MINE);
  }, 'Result: first confirmed, second busy');
  await check('leaving the app', async () => {
    await prompted(CONFIRM);
    shell('input', 'keyevent', 'HOME');
    await sleep(1000);
    shell('am', 'start', '-n', `${HOST}/.MainActivity`);
  }, 'Result: canceled');
  await check('another page while a prompt is open', async () => {
    await prompted(CONFIRM);
    openExample('biometrics');
    await find(['Result: nothing asked yet']);
    if (promptOpen()) throw new Error('The prompt outlived its page.');
    await prompted(CONFIRM);
    await finger(MINE);
  }, 'Result: confirmed');
  await check('too many wrong fingers', async () => {
    await prompted(CONFIRM);
    await lockOut();
  }, 'Result: lockout');
  await check('the PIN after that', async () => {
    await prompted(WITH_PIN);
    // Straight to the PIN page, unless the few seconds are over already: then the sensor comes first.
    const usePin = screen().find(({ text }) => text === 'Use PIN');
    if (usePin) {
      shell('input', 'tap', String(usePin.x), String(usePin.y));
      await sleep(1000);
    }
    await typePin();
  }, 'Result: confirmed');
}

const SAVE_TOKEN = 'Save the token behind biometrics';
const READ_TOKEN = 'Read the token';
function restartStorage() {
  shell('am', 'force-stop', HOST);
  openExample('secure-storage');
}

async function storageWithoutBiometrics() {
  openExample('secure-storage');
  await check('storage: empty', undefined, 'Stored: nothing');
  await check('storage: a value', () => tap('Save the note'), 'Result: note saved', 'Stored: note');
  await check('storage: nothing behind biometrics without a finger', () => tap(SAVE_TOKEN), 'Result: notEnrolled', 'Stored: note');
}

async function storage() {
  restartStorage();
  await check('storage: a value after a restart', () => tap('Read the note'), 'Stored: note', 'Result: Buy milk ✓');
  await check('storage: saving behind biometrics asks nothing', async () => {
    await tap(SAVE_TOKEN);
    await find(['Result: token saved']);
    if (promptOpen()) throw new Error('It prompted.');
  }, 'Stored: note and token');
  await check('storage: the right finger', async () => {
    await prompted(READ_TOKEN);
    await finger(MINE);
  }, 'Result: abc-123');
  restartStorage();
  await check('storage: the same after a restart', async () => {
    await find(['Stored: note and token']);
    await prompted(READ_TOKEN);
    await finger(MINE);
  }, 'Result: abc-123');
  await check('storage: a wrong finger, then Cancel', async () => {
    await prompted(READ_TOKEN);
    await finger(OTHER);
    await tap('Cancel');
  }, 'Result: canceled', 'Stored: note and token');
  await check('storage: two reads at once', async () => {
    await prompted('Read the token twice at once');
    await finger(MINE);
  }, 'Result: first abc-123, second busy');
  await check('storage: removing asks nothing', () => tap('Remove the token'), 'Result: token removed', 'Stored: note');
  await check('storage: nothing there', () => tap(READ_TOKEN), 'Result: no token');
  await check('storage: too many wrong fingers', async () => {
    await tap(SAVE_TOKEN);
    await find(['Result: token saved']);
    await prompted(READ_TOKEN);
    await lockOut();
  }, 'Result: lockout', 'Stored: note and token');
  await check('storage: another finger ends the token, not the note', async () => {
    await enrolFinger(SECOND);
    openExample('secure-storage');
    await find(['Stored: note']);
    await tap(READ_TOKEN);
    await find(['Result: no token']);
    await tap('Read the note');
  }, 'Result: Buy milk ✓');
  await check('storage: a new token after that', async () => {
    await tap(SAVE_TOKEN);
    await find(['Result: token saved']);
    await prompted(READ_TOKEN);
    await finger(SECOND);
  }, 'Result: abc-123');
  await check('storage: removing everything', () => tap('Remove everything'), 'Result: all removed', 'Stored: nothing');
}

console.log('Building the examples');
const dist = mkdtempSync(path.join(tmpdir(), 'ng-lynx-host-'));
let server;
let pinSet = false;
try {
  for (const example of examples) buildExample(example, { NODE_ENV: 'production', DO_NOT_TRACK: '1', DEVICE_TESTS_DIST: dist, DEVICE_TESTS_NO_FLATTEN: 'true' });
  server = await serve(dist, PORT);
  console.log(`Running on ${id}`);
  adb('-s', id, 'install', '-r', apk);
  shell('pm', 'clear', HOST); // what an earlier run stored
  adb('-s', id, 'reverse', `tcp:${PORT}`, `tcp:${PORT}`);
  adb('-s', id, 'logcat', '-c');
  shell('svc', 'power', 'stayon', 'true');
  shell('input', 'keyevent', 'WAKEUP');
  shell('wm', 'dismiss-keyguard');

  if (examples.includes('secure-storage')) await storageWithoutBiometrics();
  if (examples.includes('biometrics')) await biometricsBeforeEnrolling();
  else setPin();
  await enrolFinger(MINE);
  if (examples.includes('biometrics')) await biometrics();
  if (examples.includes('secure-storage')) await storage();

  const crash = adb('-s', id, 'logcat', '-d', '-b', 'crash').split('\n').filter((line) => line.includes(HOST));
  if (crash.length) {
    failed++;
    console.error(`[Failed] the host app crashed: ${crash[0]}`);
  }
} finally {
  // Takes the enrolled fingers with it.
  if (pinSet) shell('locksettings', 'clear', '--old', PIN);
  if (server) server.close();
  try {
    shell('svc', 'power', 'stayon', 'false');
    shell('am', 'force-stop', HOST);
  } catch {}
  rmSync(dist, { recursive: true, force: true });
}
console.log(failed ? `${failed} failed` : 'All passed');
process.exitCode = failed ? 1 : 0;
