import { clamp, lerp, smooth } from '../core/noise.ts';
import type { P3 } from './kit.ts';
import type { BoneKit } from './rig.ts';
import { bump, dice, mix, TAU } from './rhynie-walk.ts';

/** Pieces that several animals of the Rhynie chert are made of. */
export const LENS: P3 = [0.034, 0.024, 0.018];
/** One stiff hair, as thin as the lens can still show. */
export const hair = (k: BoneKit, from: P3, way: P3, long: number, color: P3, r = 0.0013): void => { const l = Math.hypot(...way) || 1, d: P3 = [way[0] / l, way[1] / l, way[2] / l], a: P3 = Math.abs(d[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0], s: P3 = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]], u: P3 = [s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]]; k.surface(2, 3, (t, v) => { const q = v * TAU, w = r * (1 - 0.92 * t), sag = -0.1 * long * t * t; return [0, 1, 2].map((c) => from[c] + d[c] * long * t + (s[c] * Math.cos(q) + u[c] * Math.sin(q)) * w + (c === 1 ? sag : 0)) as P3; }, { color, thin: 0.35 }); };
export interface Tone { limb: P3; pale: P3; dark: P3; horn: P3 }
/**
 * One joint of a leg along z: narrow and soft where it comes out of the one before, swollen before the next, with a hard dark collar. `tall` makes it higher
 * than wide, and `edges` gives it lengthwise ridges.
 */
export const joint = (k: BoneKit, C: Tone, L: number, r0: number, r1: number, o: { tall?: number; edges?: number; band?: number; sides?: number; steps?: number; swell?: number } = {}): void => {
  const tall = o.tall ?? 1.08, edges = o.edges ?? 0, over = Math.min(0.5, (r0 * 0.7) / L);
  k.surface(k.fine(o.steps ?? 16, 7), k.fine(o.sides ?? 14, 7), (u, v) => {
    const t = lerp(-over, 1 + over * 0.55, u), a = v * TAU, body = lerp(r0, r1, clamp(t)) * (1 + (o.swell ?? 0.16) * Math.sin(clamp(t * 0.95) * Math.PI) * 0.6 + 0.13 * bump(t - 0.93, 0.07)), neck = 0.7 + 0.3 * smooth(-0.02, 0.14, t), end = Math.sqrt(Math.max(0.0006, 1 - Math.pow(Math.abs(u * 2 - 1), 14))), ridge = edges ? 1 + 0.1 * Math.cos(a * edges) : 1, w = body * neck * end * ridge;
    return [Math.sin(a) * w, Math.cos(a) * w * tall, t * L];
  }, { color: (u, v) => {
    const t = lerp(-over, 1 + over * 0.55, u), up = Math.cos(v * TAU); let c = mix(C.limb, C.pale, 0.5 * smooth(0.1, -0.9, up)); c = mix(c, C.dark, 0.32 * bump(up - 1, 0.3) + (o.band ?? 0.5) * smooth(0.58, 0.9, t) * smooth(1.02, 0.95, t)); return mix(c, C.pale, 0.75 * smooth(0.1, -0.02, t) + 0.6 * smooth(0.97, 1.02, t));
  }, thin: (u) => 0.08 + 0.3 * smooth(0.14, 0, u) });
};
/** Hairs all round a joint, `n` of them, leaning towards its tip. */
export const bristles = (k: BoneKit, L: number, r0: number, r1: number, n: number, long: number, color: P3, seed: number, thick = 0.0012): void => { for (let i = 0; i < n; i++) { const t = 0.14 + 0.8 * ((i + 0.7 * dice(seed + i)) / n), a = i * 2.4 + dice(seed + i * 3.3) * 1.2, r = lerp(r0, r1, t) * 1.03, l = long * (0.65 + 0.7 * dice(seed + i * 7.7)); hair(k, [Math.sin(a) * r, Math.cos(a) * r * 1.06, t * L], [Math.sin(a), Math.cos(a), 0.75 + 0.5 * dice(seed + i * 1.9)], l, color, thick); } };
/** Two curved claws whose tips are exactly at the end of the joint. */
export const claws = (k: BoneKit, L: number, r: number, C: Tone, long: number, pair = true): void => { for (const s of pair ? [1, -1] : [0]) k.tube([[s * r * 0.35, 0, L - long], [s * r * 1.15, long * 0.24, L - long * 0.52], [s * r * 1.25, long * 0.1, L]], (t) => r * 0.42 * (1 - 0.88 * t), { color: (t) => mix(C.dark, C.horn, smooth(0, 0.4, t)) }, 9, 6); };
