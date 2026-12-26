// Writes flows/example-<name>.yaml for every example: its first screen, and one thing to do on each tab.
// The flows are generated so that adding an example is one row here. Run it after editing the table:
//   node examples-flow.mjs
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { EXAMPLES, exampleBundle } from './examples.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const q = (text) => `'${String(text).replaceAll("'", "''")}'`;
/** A CI runner's simulator can take this long to show what a tap changed. */
const SLOW_MS = 60000;
const wait = (text, ms = SLOW_MS) => `- extendedWaitUntil:\n    visible: ${q(text)}\n    timeout: ${ms}\n`;
const see = (text) => `- assertVisible: ${q(text)}\n`;
const tap = (text) => `- tapOn: ${q(text)}\n`;
const scroll = (text, ms = SLOW_MS) => `- scrollUntilVisible:\n    element: ${q(text)}\n    direction: DOWN\n    timeout: ${ms}\n`;

/**
 * Scroll a list that starts in the lower half. `scrollUntilVisible` swipes from the middle of the
 * screen, which on CI's 320x640 Android screen is above such a list, so nothing moves.
 */
const scrollLow = (text) =>
  `- repeat:\n    times: 20\n    while:\n      notVisible: ${q(text)}\n    commands:\n      - swipe:\n          start: 50%, 85%\n          end: 50%, 70%\n          duration: 400\n` + wait(text);

/** A literal for Maestro's full-string, case-insensitive regex match. */
const rx = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The motion screens never stop moving (the home's logo orbits), and Maestro on iOS waits for a
 * still screen before each tap and scroll, up to seconds each: a whole tour ran past 12 minutes and
 * a 45 s scroll ran out (Explorer 4.2, iOS simulator, 2026-12-17). Wait half a second at most.
 */
const SETTLE = '    waitToSettleTimeoutMs: 500\n';
/**
 * The motion lab: every screen of its catalog, opened from the home list and left by its Back
 * button, with the checks whose result shows as text. `[catalog title, page title, …steps]`.
 */
const MOTION_SCREENS = [
  ['CSS transitions'],
  ['Accordion'],
  ['@keyframes'],
  ['Rotating border'],
  ['Keyframe spring'],
  ['Timing matrix'],
  ['Animation events', null, tap('Start'), `- scrollUntilVisible:\n    element: ${q('.*animationend le-bounce keyframe-animation')}\n    direction: DOWN\n    timeout: ${SLOW_MS}\n`],
  ['animate() API'],
  ['lynxEnter / lynxLeave'],
  ['Main-thread tweens'],
  ['@lynx-js/motion', null, tap('Spring'), wait('done after .* frames')],
  ['<animax-view>', 'AnimaX (Lottie)', wait('ready, 60 frames'), scroll('src: ready, 90 frames') + SETTLE],
  ['Open / close'],
  ['Auto height'],
  ['animate.enter / leave'],
  ['Increment / decrement'],
  ['Stagger & parallel'],
  ['Reorder list'],
  ['Programmatic control'],
  ['Route transitions'],
  ['Layered SVG'],
  ['Procedural SVG'],
  ['Spring physics'],
  ['FLIP'],
  ['Particles'],
  ['Sprites & text'],
  ['Parallax'],
  ['Swipe cards'],
  ['Loaders'],
  ['Cartoon clip'],
  ['Onboarding'],
  ['Product card'],
];
/**
 * Do a tap and its wait once more if the wait fails: on a real phone a notification banner can
 * land on the tap (the Back button sits under where banners drop in).
 */
const again = (...commands) =>
  `- retry:\n    maxRetries: 1\n    commands:\n${commands.join('').replace(/^(?=.)/gm, '      ')}`;
const quickScroll = (text, ms) => scroll(text, ms) + SETTLE;
const quickTap = (text) => `- tapOn:\n    text: ${q(text)}\n` + SETTLE;
const openMotion = `- runFlow:\n    file: shared/open.yaml\n    env:\n      BUNDLE: ${exampleBundle('motion')}\n      READY: 'Motion Lab'\n`;
/**
 * AnimaX loads its `src` over the network and gives up after 5 seconds, which a busy CI Mac has
 * run past (2026-12-26): Explorer's red error box then covers every screen after. So this one screen
 * is tried once more from a fresh start, which clears the box, and left only once the file loaded.
 * A file that really can't load fails both tries.
 */
const LOADS_A_FILE = '<animax-view>';
const motionTour = MOTION_SCREENS.flatMap(([title, page, ...steps]) => {
  // Back returns to the card it left (the home keeps its scroll offset), so each scroll is short.
  const find = quickScroll(rx(title));
  const open = [quickTap(rx(title)), wait('Back')];
  const checks = [see(rx(page ?? title)), ...steps];
  const back = [quickTap('Back'), wait('Motion Lab')];
  if (title === LOADS_A_FILE) return [again(openMotion, find, ...open, ...checks, ...back)];
  return [find, again(...open), ...checks, again(...back)];
});

/** name → what shows first, then one thing to do on each of its tabs, with a visible result. */
const gone = (text) => `- extendedWaitUntil:\n    notVisible: ${q(text)}\n    timeout: ${SLOW_MS}\n`;
const SMOKE = {
  accessibility: { ready: 'Accessibility', steps: [tap('Follow Ada Lovelace'), wait('(Following|Unfollow Ada Lovelace)')] },
  components: {
    ready: 'Components',
    steps: [
      tap('Tap me'), wait('Tapped 1 times'),
      tap('Loaded later'), tap('Load the remote card'), wait('Loaded from a separate bundle'),
      tap('Hot swap'), tap('Swap to v2'), wait('template v2.*'),
    ],
  },
  // It never stops moving, so the quick taps.
  compute: {
    ready: 'Heavy computing',
    steps: [
      quickScroll('Drop'), quickTap('Drop'), wait('[1-9]\\d* of \\d+ points moving.*'),
      quickTap('3D skeleton'), quickScroll('Pause'), quickTap('Pause'), wait('Play'),
      quickTap('Game of Life'), quickScroll('.*generation [1-9].*'),
    ],
  },
  // No canvas in Lynx Explorer either: each tab says so. android-host.mjs runs it where there is one.
  canvas: {
    ready: 'Canvas and 3D',
    steps: [scroll('This host app has no canvas.*'), tap('Shapes'), scroll('.*cubes drawn in one call.*'), tap('Runner'), wait('This host app has no canvas.*')],
  },
  // No native module in Lynx Explorer: the packages have to say so, on screen and as an error.
  'device-security': {
    ready: 'Device security',
    steps: [
      wait('Status: unavailable'), scroll("Confirm it's you"), tap("Confirm it's you"), scroll('Result: unavailable'),
      tap('Secure storage'), wait('Stored: unavailable'), scroll('Save the note'), tap('Save the note'), scroll('Result: unavailable'),
    ],
  },
  elements: {
    ready: 'Native elements',
    steps: [
      tap('Add 10%'), scroll('50% done'),
      tap('Containers'), tap('Open the dialog'), wait('Above everything'), tap('Close'), gone('Above everything'),
      tap('Media'), scroll('Autoplay: off'), tap('Autoplay: off'), wait('Autoplay: on'),
      tap('Web page'), wait('<webview> .*'),
    ],
  },
  forms: {
    ready: 'Forms',
    steps: [
      scroll('Fill example'), tap('Fill example'), wait('Filled from code'),
      tap('Themes'), tap('Forest'), scroll('Imperial'), tap('Imperial'), wait('Metric'),
      tap('Keyboard'), tap('Your name'), '- inputText: Ada\n', wait('.*Ada.*'),
    ],
  },
  genui: { ready: 'Retirement planner', steps: [tap('A2UI demo'), gone('What does your retirement look like?')] },
  'hello-world': { ready: 'Angular on Lynx', steps: [tap('Tap to count'), wait('1 is odd'), tap('Add item'), wait('.*Item 1')] },
  i18n: { ready: 'Welcome', steps: [tap('Say hello'), wait('Hello to you too!')] },
  lists: {
    ready: 'Long lists',
    steps: [
      wait('10,000 rows, \\d+ of them built'), quickTap('Top movers'), wait('By name'),
      quickTap('Contacts'), tap('Remove first'), wait('Contacts \\(2\\).*'),
      tap('Windowed'), scrollLow('#20 item 20'),
    ],
  },
  // Every screen, not one interaction: the lab has no other device test.
  motion: { ready: 'Motion Lab', steps: motionTour },
  // The numbers say nothing on a CI machine: that frames are counted, and that both threads take the work, does.
  performance: { ready: 'Performance lab', steps: [tap('50 ms'), wait('\\d+ fps, longest frame \\d+ ms'), tap('UI thread'), wait('\\d+ fps, longest frame \\d+ ms')] },
  router: {
    ready: 'Navigation',
    steps: [
      tap('Users'), tap('Ada Lovelace'), wait('Opened from /users/1'), tap('Back'), wait('Grace Hopper'),
      tap('On demand'), wait('.*loaded via loadComponent.*'),
    ],
  },
  shop: { ready: 'Shop', steps: [wait('Your bag is empty'), tap('\\$49'), scroll('Back to the shop'), tap('Back to the shop'), tap('\\$49'), scroll('Add to bag'), tap('Add to bag'), wait('In your bag: 1, \\$49')] },
  styling: {
    ready: 'Styling',
    steps: [
      tap('Tapped 0×'), wait('Tapped 1×'),
      tap('Tailwind'), scroll('Tapped 0×'), tap('Tapped 0×'), wait('Tapped 1×'),
      tap('Responsive'), wait('portrait'),
    ],
  },
  'ui-gallery': { ready: 'UI gallery', steps: [tap('Reset on release: On'), wait('Reset on release: Off')] },
  worklet: { ready: 'UI-thread handlers', steps: [scroll('Inspect the box'), tap('Inspect the box'), gone('Not inspected yet')] },
};

const missing = EXAMPLES.filter((name) => !SMOKE[name]);
const extra = Object.keys(SMOKE).filter((name) => !EXAMPLES.includes(name));
if (missing.length || extra.length) {
  throw new Error(`examples-flow.mjs: no row for ${missing.join(', ') || '-'}; row for a missing example: ${extra.join(', ') || '-'}`);
}

for (const name of EXAMPLES) {
  const { ready, steps } = SMOKE[name];
  const yaml = `# ${name}: the first screen, then one thing to do on each tab. Generated by examples-flow.mjs from its
# table; run.mjs builds the app into <dist>/examples/${name}/ (examples.mjs), never into its own dist/.
appId: \${APP_ID}
---
- runFlow:
    file: shared/open.yaml
    env:
      BUNDLE: ${exampleBundle(name)}
      READY: ${q(ready)}
${steps.join('')}`;
  writeFileSync(path.join(here, `flows/example-${name}.yaml`), yaml);
}
console.log(`flows/example-*.yaml: ${EXAMPLES.length} examples`);
