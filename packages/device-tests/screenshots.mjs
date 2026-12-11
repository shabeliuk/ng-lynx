// Compares a run's screenshots with the saved ones in baselines/, for what only a picture
// shows: whether the engine still draws a CSS property.
//
// Baselines are per platform and screen size, `baselines/<platform>-<width>x<height>/`. On
// Android the folder also names the status bar's height (`-bar24`): it differs between
// emulators of one screen size and moves the whole page.
// `run.mjs --update-baselines` saves the run's pictures there: look at them before
// committing, since from then on they're what "right" means.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';

const here = path.dirname(fileURLToPath(import.meta.url));

/** Each flow whose screenshots are compared. */
export const COMPARED = { css: ['css-1', 'css-2', 'css-3', 'css-4', 'css-5'], drawing: ['drawing'] };

// The status bar's clock and the home indicator change by themselves: leave them out.
const TOP = 0.14;
const BOTTOM = 0.05;
/** How far a channel may move before its pixel counts: antialiasing moves a few. */
const CHANNEL = 24;
/**
 * The share of pixels that may differ. Two runs on one simulator differ by none, and one
 * lost 20px corner radius by 0.03% on iOS.
 */
const ALLOWED = 0.0001;

/** An 8-bit RGB or RGBA PNG without interlacing, which is what the devices save. */
export function readPng(file) {
  const bytes = readFileSync(file);
  const idat = [];
  let width, height, channels;
  for (let at = 8; at < bytes.length; ) {
    const length = bytes.readUInt32BE(at);
    const type = bytes.toString('latin1', at + 4, at + 8);
    const data = bytes.subarray(at + 8, at + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      channels = { 2: 3, 6: 4 }[data[9]];
      if (data[8] !== 8 || !channels || data[12] !== 0) throw new Error(`${file}: not an 8-bit RGB(A) PNG`);
    } else if (type === 'IDAT') idat.push(data);
    at += length + 12;
  }
  const packed = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = packed[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? pixels[y * stride + x - channels] : 0;
      const up = y > 0 ? pixels[(y - 1) * stride + x] : 0;
      const corner = x >= channels && y > 0 ? pixels[(y - 1) * stride + x - channels] : 0;
      let predicted = 0;
      if (filter === 1) predicted = left;
      else if (filter === 2) predicted = up;
      else if (filter === 3) predicted = (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - corner;
        const [a, b, c] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
        predicted = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      pixels[y * stride + x] = (packed[y * (stride + 1) + 1 + x] + predicted) & 255;
    }
  }
  return { width, height, channels, pixels };
}

/** The share of differing pixels, and the box around them. */
export function difference(a, b) {
  if (a.width !== b.width || a.height !== b.height) return { share: 1, box: 'the whole picture: another size' };
  const first = Math.round(a.height * TOP);
  const last = Math.round(a.height * (1 - BOTTOM));
  let count = 0;
  let [x0, y0, x1, y1] = [Infinity, Infinity, 0, 0];
  for (let y = first; y < last; y++) {
    for (let x = 0; x < a.width; x++) {
      const i = (y * a.width + x) * a.channels;
      const j = (y * b.width + x) * b.channels;
      if ([0, 1, 2].some((c) => Math.abs(a.pixels[i + c] - b.pixels[j + c]) > CHANNEL)) {
        count++;
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
    }
  }
  return { share: count / (a.width * (last - first)), box: count ? `x ${x0}-${x1}, y ${y0}-${y1}` : '' };
}

/** `<artifacts>/maestro/<run>/<flow>/takeScreenshot/<name>.png` */
function taken(artifacts, name) {
  const root = path.join(artifacts, 'maestro');
  if (!existsSync(root)) return undefined;
  const found = readdirSync(root, { recursive: true }).find((file) => file.endsWith(path.join('takeScreenshot', `${name}.png`)));
  return found && path.join(root, found);
}

/**
 * Returns the failures. A screen nobody has saved pictures for is only reported, as there's
 * nothing to compare it with, unless `required`: CI must not stop comparing without anyone
 * noticing. `statusBar` is its height in pixels, on Android.
 */
export function checkScreenshots({ platform, artifacts, flows, statusBar, update, required }) {
  const failures = [];
  let compared = 0;
  const unknown = new Set();
  for (const [name_, names] of Object.entries(COMPARED)) {
    if (!flows.includes(name_)) continue;
    for (const name of names) {
      const picture = taken(artifacts, name);
      if (!picture) {
        failures.push(`The ${name_} flow saved no ${name} screenshot.`);
        continue;
      }
      const shot = readPng(picture);
      const bar = statusBar ? `-bar${statusBar}` : '';
      const folder = path.join(here, 'baselines', `${platform}-${shot.width}x${shot.height}${bar}`);
      const baseline = path.join(folder, `${name}.png`);
      if (update) {
        mkdirSync(folder, { recursive: true });
        copyFileSync(picture, baseline);
        console.log(`  saved ${path.relative(here, baseline)}`);
      } else if (!existsSync(baseline)) {
        unknown.add(path.relative(here, folder));
      } else {
        compared++;
        const { share, box } = difference(shot, readPng(baseline));
        if (share > ALLOWED) {
          failures.push(
            `${name} differs from ${path.relative(here, baseline)} in ${(share * 100).toFixed(2)}% of pixels (${box}). ` +
              `This run's picture: ${path.relative(here, picture)}`,
          );
        }
      }
    }
  }
  for (const folder of unknown) {
    const message = `No saved screenshots in ${folder}/, so none were compared. Save them with --update-baselines.`;
    if (required) failures.push(message);
    else console.warn(`  ! ${message}`);
  }
  if (compared) console.log(`  compared ${compared} screenshot(s) with baselines/`);
  return failures;
}
