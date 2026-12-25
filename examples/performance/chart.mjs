// Draws docs/images/two-threads.svg from a bench.mjs result: every frame of three seconds, for each setup.
//
//   node bench.mjs --platform ios --out results.json && node chart.mjs results.json
//
// The round shown is the one whose longest frame is the median.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const [file, id = 'burn-200', out = path.join(here, '../../docs/images/two-threads.svg')] = process.argv.slice(2);
if (!file) throw new Error('usage: node chart.mjs <results.json> [case] [out.svg]');
const { results, platform } = JSON.parse(readFileSync(file, 'utf8'));

const INK = '#191919';
const MUTED = '#666666';
const GRID = '#e6e6e6';
const TWO_THREADS = '#257de0';
const ONE_THREAD = '#f47230';

/** The recorded gaps of `platform`'s `caseId`, from the round in the middle. */
function median(platform, caseId) {
  const runs = results
    .filter((result) => result.platform === platform)
    .map((result) => result.cases.find((entry) => entry.id === caseId))
    .sort((a, b) => a.longest - b.longest);
  return runs[Math.floor(runs.length / 2)];
}

const panels = [
  { title: 'ng-lynx', note: 'the work runs on the Background Thread', color: TWO_THREADS, run: median('ng-lynx', `${id}/background`) },
  { title: 'One thread, same engine', note: 'the same work on the UI thread', color: ONE_THREAD, run: median('ng-lynx', `${id}/ui`) },
  { title: 'Angular web page', note: 'the same component in the browser', color: ONE_THREAD, run: median('web page', `${id}/ui`) },
];

const WIDTH = 880;
const LEFT = 44;
const RIGHT = 20;
const PANEL = 84;
const STEP = 148;
const TOP = 104;
const SECONDS = 3;
const MAX = 250;
const HEIGHT = TOP + STEP * panels.length;
const x = (ms) => LEFT + (Math.min(ms, SECONDS * 1000) / (SECONDS * 1000)) * (WIDTH - LEFT - RIGHT);
const text = (at, y, body, { size = 13, fill = MUTED, weight = 400, anchor = 'start' } = {}) =>
  `<text x="${at}" y="${y}" font-size="${size}" fill="${fill}" font-weight="${weight}" text-anchor="${anchor}">${body}</text>`;

const parts = [
  text(LEFT, 34, `The app is busy for ${id.split('-')[1]} ms, twice a second. Does the screen keep moving?`, { size: 19, fill: INK, weight: 600 }),
  text(LEFT, 57, 'Time each frame stayed on screen, in milliseconds. A smooth 60 fps is a flat line at 17 ms; a block is a freeze.'),
];
panels.forEach(({ title, note, color, run }, index) => {
  const top = TOP + index * STEP;
  const base = top + PANEL;
  const y = (ms) => base - (Math.min(ms, MAX) / MAX) * PANEL;
  parts.push(
    `<text x="${LEFT}" y="${top - 14}" font-size="14" fill="${INK}"><tspan font-weight="600">${title}</tspan><tspan fill="${MUTED}" dx="8">${note}</tspan></text>`,
    text(WIDTH - RIGHT, top - 14, `${Math.round(run.fps)} fps, longest frame ${run.longest} ms`, { size: 14, fill: INK, weight: 600, anchor: 'end' }),
  );
  for (const tick of [0, 100, 200]) {
    parts.push(`<line x1="${LEFT}" x2="${WIDTH - RIGHT}" y1="${y(tick)}" y2="${y(tick)}" stroke="${GRID}"/>`, text(LEFT - 8, y(tick) + 4, tick, { size: 11, anchor: 'end' }));
  }
  let at = 0;
  let line = `M${x(0)},${base}`;
  for (const gap of run.gaps) {
    if (at >= SECONDS * 1000) break;
    line += `L${x(at).toFixed(1)},${y(gap).toFixed(1)}L${x(at + gap).toFixed(1)},${y(gap).toFixed(1)}`;
    at += gap;
  }
  parts.push(`<path d="${line}L${x(at).toFixed(1)},${base}Z" fill="${color}"/>`);
  if (index === panels.length - 1) for (let s = 0; s <= SECONDS; s++) parts.push(text(x(s * 1000), base + 20, `${s} s`, { size: 11, anchor: s === SECONDS ? 'end' : 'middle' }));
});

parts.push(
  text(LEFT, HEIGHT - 14, `Measured with examples/performance on ${platform === 'ios' ? 'an iOS simulator' : 'an Android emulator'} (${results[0].engine.split(', ')[1]}), not on a phone. Median of ${results.filter((result) => result.platform === 'ng-lynx').length} rounds.`, { size: 11 }),
);

mkdirSync(path.dirname(out), { recursive: true });
writeFileSync(
  out,
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif"><rect width="${WIDTH}" height="${HEIGHT}" rx="12" fill="#ffffff"/>${parts.join('')}</svg>\n`,
);
console.log(out);
