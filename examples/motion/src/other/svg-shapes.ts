/**
 * SVG strings built from numbers. A main-thread module (`mainThreadModules` in
 * lynx.config.ts), so a Main-Thread loop can call them every frame; the Background
 * Thread imports them too, as plain functions.
 */

/**
 * hsl() as #rrggbb. Lynx's SVG renderer doesn't parse hsl() fills (they draw
 * grey on iOS and Android), so colours built from a hue go through this.
 */
export function hslHex(h: number, s: number, l: number): string {
  const sat = s / 100;
  const light = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sat * Math.min(light, 1 - light);
  const f = (n: number) => light - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const hex = (x: number) => Math.round(x * 255).toString(16).padStart(2, '0');
  return `#${hex(f(0))}${hex(f(8))}${hex(f(4))}`;
}

/** A closed polygon of `n` points, morphing from a circle (k=0) to a star (k=1). */
export function morphSvg(k: number, hue: number): string {
  const n = 10;
  const points: string[] = [];
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2;
    const r = i % 2 === 0 ? 50 : 50 - 28 * k;
    points.push(`${(60 + Math.cos(a) * r).toFixed(1)},${(60 + Math.sin(a) * r).toFixed(1)}`);
  }
  return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg"><polygon points="${points.join(' ')}" fill="${hslHex(hue, 80, 60)}"/></svg>`;
}

/** A progress ring at `p` (0..1). */
export function ringSvg(p: number): string {
  const c = 2 * Math.PI * 42;
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="42" fill="none" stroke="#1d2544" stroke-width="10"/><circle cx="50" cy="50" r="42" fill="none" stroke="#4cc9f0" stroke-width="10" stroke-linecap="round" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${(c * (1 - p)).toFixed(2)}" transform="rotate(-90 50 50)"/></svg>`;
}

/** Points of a heart curve, and its length, for line drawing. */
export function heartPoints(): { d: string; length: number } {
  let d = '';
  let length = 0;
  let px = 0;
  let py = 0;
  for (let i = 0; i <= 120; i++) {
    const t = (Math.PI * 2 * i) / 120;
    const x = 150 + 3.8 * 16 * Math.pow(Math.sin(t), 3);
    const y = 55 - 3.8 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)} `;
    if (i > 0) length += Math.hypot(x - px, y - py);
    px = x;
    py = y;
  }
  return { d, length };
}

/** The heart drawn up to `p` (0..1) with stroke-dashoffset. */
export function drawSvg(p: number, d: string, length: number): string {
  return `<svg viewBox="0 0 300 130" xmlns="http://www.w3.org/2000/svg"><path d="${d}" fill="${p >= 1 ? '#f72585' : 'none'}" fill-opacity="${p >= 1 ? '0.25' : '0'}" stroke="#f72585" stroke-width="4" stroke-linejoin="round" stroke-dasharray="${length.toFixed(1)}" stroke-dashoffset="${(length * (1 - p)).toFixed(1)}"/></svg>`;
}

/** A wave of bars, for an audio-visualiser look. */
export function barsSvg(t: number): string {
  let bars = '';
  for (let i = 0; i < 24; i++) {
    const h = 10 + 40 * (0.5 + 0.5 * Math.sin(t * 4 + i * 0.5)) * (0.6 + 0.4 * Math.sin(t * 1.3 + i));
    bars += `<rect x="${i * 12 + 2}" y="${(60 - h).toFixed(1)}" width="8" height="${h.toFixed(1)}" rx="3" fill="${hslHex((i * 12 + t * 40) % 360, 75, 60)}"/>`;
  }
  return `<svg viewBox="0 0 290 60" xmlns="http://www.w3.org/2000/svg">${bars}</svg>`;
}
