import type { ScorpionBody } from './scorpions.ts';
import type { Troupe } from './rig.ts';

/** Shows an empty skin in slot `i`, and one of its claws, come loose, in slot `j`: turned by `turn` about its root, and moved by `by`. `drop` is how high its root lies then. */
export function parted(b: ScorpionBody, T: Troupe, i: number, j: number, turn: number, by: [number, number], drop?: (x: number, z: number, y: number) => number): void {
  const f = b.places.claws[0].first, claw = [f, f + 1, f + 2, f + 3], W = b.pose.world, keep = W.slice(), o = [3, 7, 11].map((k) => keep[f * 12 + k]), c = Math.cos(turn), s = Math.sin(turn), x = o[0] + by[0], z = o[2] + by[1], y = drop ? drop(x, z, o[1]) : o[1];
  W.fill(0); for (const q of claw) for (let k = 0; k < 4; k++) { const n = q * 12, t = k === 3 ? 1 : 0, X = keep[n + k] - t * o[0], Y = keep[n + 4 + k] - t * o[1], Z = keep[n + 8 + k] - t * o[2]; W[n + k] = X * c + Z * s + t * x; W[n + 4 + k] = Y + t * y; W[n + 8 + k] = Z * c - X * s + t * z; }
  T.show(j, b.pose); W.set(keep); for (const q of claw) W.fill(0, q * 12, q * 12 + 12); T.show(i, b.pose); W.set(keep);
}
