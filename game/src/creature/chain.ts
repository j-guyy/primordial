import { clamp } from '../core/noise.ts';

/**
 * Leg pose. A leg is a chain of segments that all bend the same way, as a walking limb does.
 * We find the one bend that makes the chain span the hip-to-foot distance, so the pose is
 * exact and never jitters. 2D: x runs from hip to foot, y is up.
 */
export const LEG_SEGMENTS = [0.24, 0.17, 0.15, 0.135, 0.12, 0.1, 0.085]; // fractions of leg length

/** How much of the total bend each joint takes. The body-side joints do most of the work (Losso et al. 2025). */
const JOINT_SHARE = [0, 1.5, 1.25, 1, 0.85, 0.75, 0.65];

function trace(bend: number, length: number, out: Float32Array): void {
  let x = 0, y = 0, a = 0;
  out[0] = 0; out[1] = 0;
  for (let i = 0; i < LEG_SEGMENTS.length; i++) {
    a -= bend * JOINT_SHARE[i];
    x += Math.cos(a) * LEG_SEGMENTS[i] * length;
    y += Math.sin(a) * LEG_SEGMENTS[i] * length;
    out[i * 2 + 2] = x; out[i * 2 + 3] = y;
  }
}

/** The bend for each share of its length that a leg spans, worked out once: a sea full of legs asks for thousands of them a second. */
const FINE = 4096, BENDS = new Float64Array(FINE + 1), end = LEG_SEGMENTS.length * 2, probe = new Float32Array(end + 2);
for (let i = 0; i <= FINE; i++) {
  let lo = 0, hi = 0.75;
  for (let k = 0; k < 24; k++) { const mid = (lo + hi) / 2; trace(mid, 1, probe); if (Math.hypot(probe[end], probe[end + 1]) > i / FINE) lo = mid; else hi = mid; }
  BENDS[i] = (lo + hi) / 2;
}

/** Writes 8 joints (x, y) from hip (0,0) to foot (dx, dy). Over-long reaches are clamped. */
export function solveLeg(dx: number, dy: number, length: number, out: Float32Array): void {
  const share = clamp(Math.sqrt(dx * dx + dy * dy) / length, 0, 0.995) * FINE, k = Math.floor(share);
  trace(BENDS[k] + (BENDS[k + 1] - BENDS[k]) * (share - k), length, out);
  const turn = Math.atan2(dy, dx) - Math.atan2(out[end + 1], out[end]);
  const c = Math.cos(turn), s = Math.sin(turn);
  for (let i = 0; i <= LEG_SEGMENTS.length; i++) {
    const x = out[i * 2], y = out[i * 2 + 1];
    out[i * 2] = x * c - y * s; out[i * 2 + 1] = x * s + y * c;
  }
}
