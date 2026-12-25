/** What a run of frames comes to, from the milliseconds between each two. */
export interface FrameStats {
  frames: number;
  /** Frames drawn per second, over the whole run. */
  fps: number;
  /** The longest gap between two frames: how long the screen stood still at worst. */
  longest: number;
  p95: number;
  /** Percent of the frames a 60 Hz screen could have shown that never came. */
  dropped: number;
}

const FRAME = 1000 / 60;

export function frameStats(gaps: readonly number[]): FrameStats {
  if (!gaps.length) return { frames: 0, fps: 0, longest: 0, p95: 0, dropped: 0 };
  const total = gaps.reduce((sum, gap) => sum + gap, 0);
  const sorted = [...gaps].sort((a, b) => a - b);
  const possible = Math.round(total / FRAME);
  return {
    frames: gaps.length,
    fps: Math.round((gaps.length * 10_000) / total) / 10,
    longest: sorted[sorted.length - 1]!,
    p95: sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))]!,
    dropped: Math.max(0, Math.round(((possible - gaps.length) / possible) * 1000) / 10),
  };
}
