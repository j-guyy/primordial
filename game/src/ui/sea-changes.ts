import { lerp, smooth } from '../core/noise.ts';

/** A worm's midline in the Nilpena film. The sediment is disturbed where it crosses the surface. */
export function wormDepth(d: number, seed: number): number {
  return 0.62 * Math.sin(d * 0.62 + seed * 2) - 0.12;
}
export function crossings(seed: number, pace: number, seconds: number): number[] {
  const out: number[] = [], angle = Math.asin(0.12 / 0.62);
  for (let wave = 0; wave * Math.PI * 2 <= seconds * pace * 0.62 + seed * 2; wave++) {
    for (const phase of [angle, Math.PI - angle]) {
      const d = (wave * Math.PI * 2 + phase - seed * 2) / 0.62;
      if (d >= 0 && d <= seconds * pace) out.push(d);
    }
  }
  return out;
}

/** Pick up the Ohio view where the ebb ended, then submerge the camera and let the last lilies fall. */
export function flood(t: number) {
  const sea = lerp(-1.9, 18, smooth(0.9, 5, t)) + 382 * smooth(5, 9, t);
  return { sea, dry: 1 - smooth(1, 3, t), move: smooth(1, 8, t), collapse: Math.max(0, t - 3) };
}

/** A wave of rocking shells in the threatened column. Only the drawn tilt changes, never the bite angle. */
export function shellRock(scent: number, height: number, seconds: number): number {
  const strength = smooth(0.34, 0.85, scent);
  return strength * 0.48 * Math.sin(seconds * 6 + height * 0.045);
}
