import { clamp, fbm, noise2, rng, smooth } from '../core/noise.ts';

/**
 * What the wide sea floor of the Fezouata is made of, place by place, so that a giant swimming for minutes over it passes from one kind of
 * ground to the next. The rocks there show storm sand with ripples from millimetres to metres long, scoured surfaces and beds of shells
 * between long quiet times of burrowed mud; which of them lay where is chosen for play. No graphics here. Lengths are cm.
 */
export interface Zone { /** Storm sand, in ripples. */ sand: number; /** Shells left behind by storms. */ shells: number; /** Ground that sponges and stalked animals have settled. */ meadow: number; /** A channel scoured down to stiff dark mud. */ scour: number }
const OFF = 40000, /** The middle stays the quiet plain that the small ones walk on. */ QUIET = 620;

/** How far down in a channel, 0 to 1. */
export function scour(x: number, z: number): number {
  const X = x + OFF, Z = z + OFF, out = Math.hypot(x, z), bend = (noise2(X / 700, Z / 700, 72) - 0.5) * 0.05; if (out < QUIET) return 0;
  return smooth(0.05, 0.012, Math.abs(fbm(X / 3300, Z / 3300, 2, 71) - 0.5 + bend)) * smooth(QUIET, QUIET + 500, out);
}
export function zone(x: number, z: number): Zone {
  const X = x + OFF, Z = z + OFF, out = 0.35 + 0.65 * smooth(QUIET * 0.4, QUIET * 1.5, Math.hypot(x, z)), low = scour(x, z), torn = (noise2(X / 170, Z / 170, 62) - 0.5) * 0.12;
  const sand = smooth(0.5, 0.6, fbm(X / 1500, Z / 1500, 2, 61) + torn) * (1 - low * 0.8) * out;
  const shells = clamp(smooth(0.57, 0.68, fbm(X / 560, Z / 760, 2, 81) + torn) + 0.8 * smooth(0.05, 0.3, low) * smooth(0.85, 0.5, low)) * out;
  return { sand, shells, scour: low, meadow: smooth(0.53, 0.63, fbm(X / 820, Z / 820, 2, 91) - torn) * (1 - sand * 0.85) * (1 - low) };
}
/** The ground without anything small, for whoever swims high above it. */
export function broad(x: number, z: number): number { const X = x + OFF, Z = z + OFF; return (fbm(X / 900, Z / 900, 2, 3) - 0.5) * 22; }
/** What storms did to the ground: channels cut into it, and long low swells of sand. */
export function relief(x: number, z: number): number {
  const X = x + OFF, Z = z + OFF, low = scour(x, z), swell = noise2((X * 0.83 + Z * 0.55) / 150, (Z * 0.83 - X * 0.55) / 420, 64) - 0.5; return -62 * low * (0.85 + 0.3 * noise2(X / 90, Z / 90, 73)) + swell * 9 * smooth(300, 900, Math.hypot(x, z));
}

/** Paints the zones of the whole floor into one picture that never repeats: red sand, green shells, blue meadow, alpha channel. */
export function chart(size: number, span: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(size * size * 4); for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const q = zone(((i + 0.5) / size - 0.5) * span, ((j + 0.5) / size - 0.5) * span), k = (j * size + i) * 4; out[k] = q.sand * 255; out[k + 1] = q.shells * 255; out[k + 2] = q.meadow * 255; out[k + 3] = q.scour * 255; } return out;
}

export interface Seat { x: number; z: number; size: number; yaw: number; tilt: number }
/** Things that lie all over the floor without end: each square of it always holds the same ones, so nothing has to be kept. */
export function* seats(at: { x: number; z: number }, reach: number, how: { cell: number; each: number; seed: number; size: [number, number]; likes(z: Zone): number; inner?: number; tilt?: number }): Generator<Seat> {
  const { cell, each, seed, size, likes, inner = QUIET, tilt = 0.12 } = how, a = Math.floor((at.x - reach) / cell), b = Math.floor((at.x + reach) / cell), c = Math.floor((at.z - reach) / cell), d = Math.floor((at.z + reach) / cell);
  for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) {
    const r = rng((Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(seed, 83492791)) >>> 0); r();
    for (let n = 0; n < each; n++) { const x = (i + r()) * cell, z = (j + r()) * cell, luck = r(), big = r(), yaw = r() * 6.283, lean = (r() - 0.5) * 2 * tilt; if (Math.hypot(x - at.x, z - at.z) > reach || Math.hypot(x, z) < inner || luck > likes(zone(x, z))) continue; yield { x, z, size: size[0] + (size[1] - size[0]) * big * big, yaw, tilt: lean }; }
  }
}
