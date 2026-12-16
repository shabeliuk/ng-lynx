/**
 * A tiny keyframe timeline for the showcases. A main-thread module
 * (`mainThreadModules` in lynx.config.ts): the clips sample it every frame
 * from a Main-Thread loop, and the Background Thread can import it too.
 *
 * A track is a list of `[time, value]` pairs, sorted by time. Before the first
 * pair the track holds its first value, after the last its last value.
 */

export type NumberKeys = readonly (readonly [number, number])[];
export type ColorKeys = readonly (readonly [number, string])[];

/** Smoothstep: eases in and out of every segment. */
function smooth(p: number): number {
  return p * p * (3 - 2 * p);
}

function segment<T>(keys: readonly (readonly [number, T])[], t: number): [T, T, number] {
  const first = keys[0]!;
  const last = keys[keys.length - 1]!;
  if (t <= first[0]) return [first[1], first[1], 0];
  if (t >= last[0]) return [last[1], last[1], 0];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i]!;
    if (t <= t1) {
      const [t0, v0] = keys[i - 1]!;
      return [v0, v1, (t - t0) / (t1 - t0)];
    }
  }
  return [last[1], last[1], 0];
}

/** The number at `t`; `ease` false keeps each segment linear. */
export function num(keys: NumberKeys, t: number, ease = true): number {
  const [a, b, p] = segment(keys, t);
  return a + (b - a) * (ease ? smooth(p) : p);
}

/** The #rrggbb colour at `t`, mixed channel by channel. */
export function color(keys: ColorKeys, t: number): string {
  const [a, b, p] = segment(keys, t);
  if (a === b) return a;
  const mix = (i: number) => {
    const x = parseInt(a.slice(i, i + 2), 16);
    const y = parseInt(b.slice(i, i + 2), 16);
    return Math.round(x + (y - x) * smooth(p)).toString(16).padStart(2, '0');
  };
  return `#${mix(1)}${mix(3)}${mix(5)}`;
}

/** Which of `starts` (sorted) `t` is in: the index of the last start at or before it. */
export function sceneAt(starts: readonly number[], t: number): number {
  let index = 0;
  for (let i = 0; i < starts.length; i++) if (t >= starts[i]!) index = i;
  return index;
}
