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

/** Writes 8 joints (x, y) from hip (0,0) to foot (dx, dy). Over-long reaches are clamped. */
export function solveLeg(dx: number, dy: number, length: number, out: Float32Array): void {
  const want = Math.min(Math.hypot(dx, dy), length * 0.995);
  const end = LEG_SEGMENTS.length * 2;
  let lo = 0, hi = 0.75;
  for (let k = 0; k < 18; k++) {
    const mid = (lo + hi) / 2;
    trace(mid, length, out);
    if (Math.hypot(out[end], out[end + 1]) > want) lo = mid; else hi = mid;
  }
  trace((lo + hi) / 2, length, out);
  const turn = Math.atan2(dy, dx) - Math.atan2(out[end + 1], out[end]);
  const c = Math.cos(turn), s = Math.sin(turn);
  for (let i = 0; i <= LEG_SEGMENTS.length; i++) {
    const x = out[i * 2], y = out[i * 2 + 1];
    out[i * 2] = x * c - y * s; out[i * 2 + 1] = x * s + y * c;
  }
}
