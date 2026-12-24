// Writes flows/example-<name>.yaml for every example: its first screen, and one thing to do on it.
// The flows are generated so that adding an example is one row here. Run it after editing the table:
//   node examples-flow.mjs
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { EXAMPLES, exampleBundle } from './examples.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const q = (text) => `'${String(text).replaceAll("'", "''")}'`;
/** A CI runner's simulator can take this long to show what a tap changed. */
const SLOW_MS = 30000;
const wait = (text, ms = SLOW_MS) => `- extendedWaitUntil:\n    visible: ${q(text)}\n    timeout: ${ms}\n`;
const see = (text) => `- assertVisible: ${q(text)}\n`;
const tap = (text) => `- tapOn: ${q(text)}\n`;
const scroll = (text, ms = SLOW_MS) => `- scrollUntilVisible:\n    element: ${q(text)}\n    direction: DOWN\n    timeout: ${ms}\n`;

/** A literal for Maestro's full-string, case-insensitive regex match. */
const rx = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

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
  ['Animation events', null, tap('Start'), `- scrollUntilVisible:\n    element: ${q('.*animationend le-bounce keyframe-animation')}\n    direction: DOWN\n    timeout: 15000\n`],
  ['animate() API'],
  ['lynxEnter / lynxLeave'],
  ['Main-thread tweens'],
  ['@lynx-js/motion', null, tap('Spring'), wait('done after .* frames', 8000)],
  ['<animax-view>', 'AnimaX (Lottie)', wait('ready, 60 frames', 15000)],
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
/**
 * The motion screens never stop moving (the home's logo orbits), and Maestro on iOS waits for a
 * still screen before each tap and scroll, up to seconds each: a whole tour ran past 12 minutes and
 * a 45 s scroll ran out (Explorer 4.2, iOS simulator, 2026-12-17). Wait half a second at most.
 */
const SETTLE = '    waitToSettleTimeoutMs: 500\n';
const quickScroll = (text, ms) => scroll(text, ms) + SETTLE;
const quickTap = (text) => `- tapOn:\n    text: ${q(text)}\n` + SETTLE;
const motionTour = MOTION_SCREENS.flatMap(([title, page, ...steps]) => [
  // Back returns to the card it left (the home keeps its scroll offset), so each scroll is short.
  quickScroll(rx(title), 45000),
  again(quickTap(rx(title)), wait('Back', 8000)),
  see(rx(page ?? title)),
  ...steps,
  again(quickTap('Back'), wait('Motion Lab', 8000)),
]);

/**
 * name → what shows first and one interaction with a visible result. `todo` marks an example whose
 * screen shows nothing to check an interaction against: it gets the first screen only, and says why.
 */
const SMOKE = {
  accessibility: { ready: 'Profile', steps: [tap('Follow Ada Lovelace'), wait('(Following|Unfollow Ada Lovelace)')] },
  // No native module in Lynx Explorer: the package has to say so, on screen and as an error.
  biometrics: { ready: 'Biometrics', steps: [wait('Status: unavailable'), tap("Confirm it's you"), wait('Result: unavailable')] },
  'secure-storage': { ready: 'Secure storage', steps: [wait('Stored: unavailable'), tap('Save the note'), wait('Result: unavailable')] },
  'control-theme': { ready: 'Themed control kit', steps: [tap('Imperial'), wait('Metric')] },
  'dynamic-component': { ready: 'Dynamic component host', steps: [tap('Load the remote card'), wait('Loaded from a separate bundle')] },
  // The gallery scrolls itself, so no one picture is on screen for long.
  gallery: { ready: 'Gallery', steps: [see('Picture .*')] },
  genui: { ready: 'Retirement planner', steps: [tap('A2UI demo'), `- extendedWaitUntil:\n    notVisible: ${q('What does your retirement look like?')}\n    timeout: 8000\n`] },
  'hello-world': { ready: 'Angular on Lynx', steps: [tap('Add item'), `- extendedWaitUntil:\n    notVisible: ${q('No items yet')}\n    timeout: 8000\n`] },
  'hot-swap': { ready: 'Hot-swap demo', steps: [tap('Swap to v2'), wait('template v2.*')] },
  i18n: { ready: 'Welcome', steps: [tap('Say hello'), wait('Hello, .*!')] },
  list: { ready: 'Contacts \\(3\\)', steps: [tap('Remove first'), wait('Contacts \\(2\\)')] },
  'lynx-forms': { ready: 'Sign up', steps: [tap('Your name'), '- inputText: Ada\n', wait('.*Ada.*')] },
  // Every screen, not one interaction: the lab has no other device test.
  motion: { ready: 'Motion Lab', steps: motionTour },
  media: { ready: 'Video & audio', steps: [scroll('Autoplay: off'), tap('Autoplay: off'), wait('Autoplay: on')] },
  'ng-forms': { ready: 'Sign up', steps: [scroll('Fill example'), tap('Fill example'), wait('Filled from code')] },
  primitives: { ready: 'Built-in Primitives', steps: [tap('Bigger circle'), wait('Reset')] },
  'product-detail': { ready: 'Canvas backpack, 20 litres', steps: [see('\\$49.00')] },
  projection: { ready: 'Content projection', steps: [tap('Tap me'), wait('Tapped 1 times')] },
  responsive: { ready: 'Responsive with @media', steps: [see('portrait')] },
  router: { ready: 'Visibility-tracked banner \\(exposure\\)', steps: [tap('Users'), wait('Users')] },
  styling: { ready: 'Styled with Sass', steps: [tap('Tapped 0×'), wait('Tapped 1×')] },
  tailwind: { ready: 'Styled with Tailwind', steps: [scroll('Tapped 0×'), tap('Tapped 0×'), wait('Tapped 1×')] },
  'threejs-rpg-skeleton': { ready: '3D Skeleton Viewer', steps: [tap('Pause'), wait('Play')] },
  'threejs-water': { ready: 'Three.js Water', steps: [tap('Drop'), wait('Calm')] },
  'ui-gallery': { ready: 'UI Gallery', steps: [see('Draggable'), tap('Reset on release: On'), wait('Reset on release: Off')] },
  'virtual-list': { ready: 'LynxVirtualFor — 5000 rows', steps: [scroll('#20 — item 20')] },
  'wasm-life': { ready: 'Game of Life — WebAssembly', steps: [tap('Randomize'), wait('.*generation.*')] },
  worklet: {
    ready: 'Main-thread worklets',
    steps: [
      scroll('Check MainThread.Element \\(runOnMainThread\\)'),
      tap('Check MainThread.Element \\(runOnMainThread\\)'),
      `- extendedWaitUntil:\n    notVisible: ${q('Not checked yet')}\n    timeout: 8000\n`,
    ],
  },
};

const missing = EXAMPLES.filter((name) => !SMOKE[name]);
const extra = Object.keys(SMOKE).filter((name) => !EXAMPLES.includes(name));
if (missing.length || extra.length) {
  throw new Error(`examples-flow.mjs: no row for ${missing.join(', ') || '-'}; row for a missing example: ${extra.join(', ') || '-'}`);
}

for (const name of EXAMPLES) {
  const { ready, steps } = SMOKE[name];
  const yaml = `# ${name}: the first screen, then one thing to do on it. Generated by examples-flow.mjs from its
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
