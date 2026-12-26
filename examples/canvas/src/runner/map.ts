/**
 * The map, made a row at a time from a seed, so the same seed is the same run. One lane of each
 * row is the way through: it never has a wall, and it moves at most one lane from row to row.
 */
export const LANES = 3;

/** `low` can be jumped over, `wall` can't. */
export type Cell = 'empty' | 'low' | 'wall' | 'coin';

export interface Row {
  cells: Cell[];
  /** The lane the way through takes. */
  safe: number;
}

export function mapGenerator(seed: number): () => Row {
  const random = seededRandom(seed);
  let safe = 1;
  let index = 0;
  return () => {
    index++;
    const cells: Cell[] = new Array(LANES).fill('empty');
    // A clear start, then obstacles on every other row, with room to change lanes between.
    if (index <= 6 || index % 2 === 1) {
      if (index > 6 && random() < 0.5) cells[safe] = 'coin';
      return { cells, safe };
    }
    const step = Math.floor(random() * 3) - 1;
    safe = Math.min(LANES - 1, Math.max(0, safe + step));
    for (let lane = 0; lane < LANES; lane++) {
      const roll = random();
      if (lane === safe) cells[lane] = roll < 0.3 ? 'low' : roll < 0.6 ? 'coin' : 'empty';
      else cells[lane] = roll < 0.55 ? 'wall' : roll < 0.75 ? 'low' : 'empty';
    }
    return { cells, safe };
  };
}

/** mulberry32: small, and the same numbers on every engine. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
