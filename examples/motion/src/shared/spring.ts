/**
 * A damped spring, solved in closed form: where a unit step settles over time.
 * Used to pre-sample spring keyframes (the Lynx `keyframe_spring` technique) for any
 * stiffness and damping, at runtime, for `element.animate()`.
 */
export interface SpringConfig {
  stiffness: number;
  damping: number;
  mass?: number;
}

/** Position of a spring released at 0 heading for 1, at time t (seconds). */
export function springAt(t: number, { stiffness, damping, mass = 1 }: SpringConfig): number {
  const w0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t));
  }
  // Critically damped (and over-damped, approximated as critical).
  return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
}

/** How long until the spring stays within `epsilon` of 1. */
export function springDuration(config: SpringConfig, epsilon = 0.002): number {
  let last = 0;
  for (let t = 0; t < 10; t += 1 / 120) {
    if (Math.abs(springAt(t, config) - 1) > epsilon) last = t;
  }
  return Math.max(0.1, last);
}

/**
 * `steps` samples of a spring as `animate()` keyframes: `map(v)` turns the spring's
 * value (0 → 1, overshooting) into a keyframe.
 */
export function springKeyframes(
  config: SpringConfig,
  map: (v: number) => Record<string, string | number>,
  steps = 60,
): { keyframes: Record<string, string | number>[]; duration: number } {
  const seconds = springDuration(config);
  const keyframes: Record<string, string | number>[] = [];
  for (let i = 0; i <= steps; i++) keyframes.push(map(springAt((seconds * i) / steps, config)));
  return { keyframes, duration: Math.round(seconds * 1000) };
}
