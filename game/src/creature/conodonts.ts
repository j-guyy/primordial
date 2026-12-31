import { clamp, lerp, smooth } from '../core/noise.ts';
import { both, Flock, Kit, type Habit, type P3 } from './kit.ts';

/**
 * Two conodonts of the Ordovician. Only their teeth are known, so each body follows a relative that kept its soft parts: Drepanoistodus a small
 * one with the same simple, cone-shaped teeth (Panderodus), and Amorphognathus the eel-shaped ones from Scotland and South Africa. One unit long, head towards +z.
 */
const TAU = Math.PI * 2, X: P3 = [1, 0, 0], EYE: P3 = [0.03, 0.028, 0.035], TOOTH: P3 = [0.95, 0.72, 0.36];
const mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const cut = (k: Kit, n: number) => Math.max(5, Math.round(n * Math.max(0.5, k.detail)));
const line = (...at: [number, number][]) => (t: number) => { for (let i = 1; i < at.length; i++) if (t <= at[i][0]) return lerp(at[i - 1][1], at[i][1], smooth(at[i - 1][0], at[i][0], t)); return at[at.length - 1][1]; };
/** How far each part swings to the side, by its place from head to tail, so that fins and eyes stay on the body. */
const sway = (t: number) => 0.01 + 0.058 * clamp(t) ** 1.4;

interface Plan { wide(t: number): number; tall(t: number): number; blocks: number; /** How far the muscle blocks bend back: as a V on a deep body, as a shallow bow on a flat one. */ bend(up: number, side: number): number; back: P3; flank: P3; belly: P3; seam: P3; eye: { x: number; y: number; z: number; r: number }; iris: P3 }
function trunk(k: Kit, o: Plan): Kit {
  k.body(0.5, -0.47, o.wide, o.tall, () => 0, { color: (u, v) => {
    const up = Math.cos(v * TAU), side = Math.sin(v * TAU), seam = Math.pow(Math.abs(Math.cos((u - o.bend(up, side)) * Math.PI * o.blocks)), 9) * smooth(0.1, 0.16, u), rod = Math.exp(-(((up - 0.12) / 0.16) ** 2)) * smooth(0.08, 0.2, u);
    return mix3(mix3(mix3(mix3(o.belly, o.flank, smooth(-0.9, 0, up)), o.back, smooth(0.25, 0.95, up)), o.belly, 0.35 * rod), o.seam, 0.55 * seam);
  }, thin: (u) => lerp(0.3, 0.6, u), side: sway }, cut(k, 110), cut(k, 20));
  both((s) => k.ball([s * o.eye.x, o.eye.y, o.eye.z], [o.eye.r * 0.72, o.eye.r, o.eye.r * 1.08], { color: (u, v) => mix3(EYE, o.iris, 0.75 * smooth(0.3, 0.42, Math.abs(u - 0.5)) * (0.7 + 0.3 * Math.cos(v * TAU))), side: sway(0.05) }, 9, 14));
  const w = o.wide(0) * 0.8, h = o.tall(0) * 0.6; k.surface(5, cut(k, 16), (u, v) => { const a = v * TAU, r = 1 - 0.7 * u; return [Math.sin(a) * w * r, -0.004 + Math.cos(a) * h * r, 0.503 - 0.006 * u]; }, { color: [0.13, 0.04, 0.045], side: sway(0) }); return k;
}
/** A thin fin along the middle, above (1) or below (-1), held out by fine rays. `z` is where its edge starts and ends. */
function fin(k: Kit, d: 1 | -1, z: [number, number], high: number, tall: (t: number) => number, a: P3, b: P3): void {
  k.surface(cut(k, 44), 4, (u, v) => { const q = lerp(z[0], z[1], u), t = 0.5 - q; return [0, d * (tall(Math.min(1, t)) * 0.82 * (1 - smooth(0.93, 0.99, t)) + v * high * Math.pow(Math.sin(Math.PI * clamp(0.01 + 0.97 * u) ** 2), 0.7)), q - v * 0.012 * (1 - u)]; }, { color: (u) => mix3(a, b, 0.5 + 0.45 * Math.cos(u * 170)), thin: 0.9, side: (u) => sway(0.5 - lerp(z[0], z[1], u)) });
}

/** Low and broad, with muscle bands that run straight across: the shape found in Panderodus. Its eyes and fins are a guess. */
export function drepanoistodus(k: Kit): Kit {
  const tall = line([0, 0.017], [0.06, 0.028], [0.3, 0.034], [0.75, 0.022], [1, 0.004]), wide = line([0, 0.03], [0.07, 0.052], [0.32, 0.066], [0.78, 0.034], [1, 0.004]), back: P3 = [0.3, 0.24, 0.3], belly: P3 = [0.86, 0.74, 0.72];
  trunk(k, { wide, tall, blocks: 34, bend: (_, side) => 0.02 * side * side, back, flank: [0.6, 0.44, 0.47], belly, seam: [0.24, 0.09, 0.11], eye: { x: 0.041, y: 0.014, z: 0.452, r: 0.0145 }, iris: [0.62, 0.66, 0.68] });
  fin(k, 1, [-0.24, -0.5], 0.024, tall, back, belly); fin(k, -1, [-0.3, -0.5], 0.02, tall, back, belly);
  // Two rows of plain cones that close on each other from the sides.
  both((s) => { for (let i = 0; i < 7; i++) { const z = 0.507 - i * 0.0035, x = s * (0.021 - i * 0.0008), y = 0.006 - i * 0.0026, hinge: P3 = [x, y, z]; k.tube([hinge, [x * 0.72, y - 0.001, z + 0.012], [x * 0.3, y - 0.002, z + 0.013]], (t) => 0.0027 * (1 - 0.85 * t), { color: TOOTH, side: sway(0), pivot: hinge, axis: [0, 1, 0], swing: s * 0.14, lag: i * 0.2 }, 5, 5); } }); return k;
}

/** Slim and deep like an eel, with V-shaped muscle blocks, large eyes and a tail fin on rays that reaches further forwards above than below, as in the animals from Scotland. */
export function amorphognathus(k: Kit): Kit {
  const tall = line([0, 0.014], [0.05, 0.031], [0.28, 0.041], [0.75, 0.028], [1, 0.004]), wide = line([0, 0.013], [0.05, 0.023], [0.28, 0.024], [0.75, 0.013], [1, 0.002]), back: P3 = [0.16, 0.2, 0.13], belly: P3 = [0.88, 0.8, 0.58];
  trunk(k, { wide, tall, blocks: 46, bend: (up) => -0.02 * Math.abs(up - 0.1), back, flank: [0.56, 0.5, 0.29], belly, seam: [0.21, 0.13, 0.06], eye: { x: 0.0175, y: 0.009, z: 0.462, r: 0.0185 }, iris: [0.8, 0.62, 0.26] });
  fin(k, 1, [-0.2, -0.52], 0.036, tall, back, belly); fin(k, -1, [-0.34, -0.51], 0.022, tall, back, belly);
  // Slender toothed bars in front that grasp, seen at the edge of the mouth. The blades that cut lie deeper in the throat.
  both((s) => { for (let i = 0; i < 5; i++) { const y = 0.006 - i * 0.0042, hinge: P3 = [s * 0.009, y, 0.5]; k.tube([hinge, [s * 0.0085, y - 0.001, 0.511], [s * 0.002, y - 0.002, 0.514]], (t) => 0.0017 * (1 - 0.8 * t), { color: TOOTH, side: sway(0), pivot: hinge, axis: X, swing: 0.12, lag: i * 0.2 }, 5, 4); } }); return k;
}

export const SWIM: Habit = { wave: 8.5, roughness: 0.26, coat: 0.9, grain: 0.25 };
export const amorphognathusFlock = (n: number, detail: number) => new Flock(n, amorphognathus(new Kit(detail)), { ...SWIM, wave: 10 });
