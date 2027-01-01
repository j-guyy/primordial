import { clamp, fbm, lerp, smooth } from '../core/noise.ts';
import { iowagnathus } from './iowa.ts';
import { both, Flock, Kit, type Habit, type P3 } from './kit.ts';

/**
 * Typhloesus wellsi and its food, from the bay at Bear Gulch. Known from the fossils (Conway Morris and Caron 2022, doi.org/10.1098/rsbl.2022.0179): a soft, spindle-shaped body up to about 9 cm
 * long, one big fin at the rear held by rays, a pair of keels below, a gut full of conodont teeth, a disc-shaped organ near the tail (named for iron, though tests reported in 2022 found none), and deep in front an organ with two rows of about
 * twenty backward-curved teeth each, a fifth of a millimetre high. No eye was found. That it was half see-through, its colours, and how far the toothed organ reached when it was turned out are our guess.
 */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], times = (c: P3, k: number): P3 => [c[0] * k, c[1] * k, c[2] * k], many = (k: Kit, n: number, low: number) => Math.max(low, Math.round(n * Math.max(0.5, k.detail)));
const line = (...at: [number, number][]) => (t: number): number => { for (let i = 1; i < at.length; i++) if (t <= at[i][0]) return lerp(at[i - 1][1], at[i][1], smooth(at[i - 1][0], at[i][0], t)); return at.at(-1)![1]; };
const SKIN: P3 = [0.72, 0.6, 0.62], ROSE: P3 = [0.8, 0.44, 0.42], PALE: P3 = [0.95, 0.88, 0.78], GUT: P3 = [0.36, 0.15, 0.1], RUST: P3 = [0.34, 0.13, 0.07], TOOTH: P3 = [0.96, 0.8, 0.5];
const sway = (t: number): number => 0.002 + 0.085 * smooth(0.35, 1.1, t) ** 1.5;

export function typhloesus(k: Kit): Kit {
  const tall = line([0, 0.024], [0.08, 0.06], [0.28, 0.102], [0.5, 0.108], [0.78, 0.066], [1, 0.014]), wide = line([0, 0.022], [0.08, 0.05], [0.28, 0.078], [0.5, 0.08], [0.78, 0.042], [1, 0.006]), A = 0.5, B = -0.24, zOf = (t: number) => lerp(A, B, t), side = (t: number) => sway(0.5 - zOf(t));
  // Inside, and drawn first, as the skin is seen through: a gut that is dark with the teeth of its meals, and behind it the disc-shaped organ that nobody can explain.
  k.tube([[0, 0.002, 0.47], [0, 0.006, 0.34], [0, 0.012, 0.2], [0, 0.004, 0.05], [0, 0.012, -0.08]], line([0, 0.008], [0.18, 0.012], [0.34, 0.046], [0.62, 0.05], [0.88, 0.024], [1, 0.006]), { color: (t, v) => { const n = fbm(t * 34, v * 22, 2, 9); return times(mix3(mix3(ROSE, GUT, smooth(0.15, 0.34, t)), TOOTH, 0.5 * smooth(0.62, 0.72, n) * smooth(0.3, 0.4, t) * smooth(0.9, 0.75, t)), 0.7 + 0.6 * n); }, side }, many(k, 34, 14), many(k, 16, 8), 1.25);
  k.ball([0, 0.006, -0.115], [0.01, 0.036, 0.036], { color: (u) => times(RUST, 0.8 + 0.4 * u), side: sway(0.6) }, 10, 16);
  k.body(A, B, wide, tall, () => 0, { color: (t, v) => {
    const up = Math.cos(v * TAU), n = fbm(t * 9 + 2, v * 7, 3, 61), ring = 0.5 + 0.5 * Math.sin(t * 92); let c = mix3(mix3(SKIN, ROSE, smooth(0.1, 0.95, up) * 0.75), PALE, smooth(-0.25, -0.95, up)); c = times(c, 0.84 + 0.14 * ring * smooth(0.06, 0.2, t) + 0.16 * n);
    return c; }, thin: (t, v) => 0.52 + 0.14 * Math.sin(t * 92) * smooth(0.06, 0.2, t) - 0.1 * Math.cos(v * TAU), side }, many(k, 46, 16), many(k, 24, 10), [0.55, 0.5]);
  // The mouth is a soft, puckered ring at the very front.
  k.surface(many(k, 6, 3), many(k, 20, 10), (u, v) => { const a = v * TAU, f = 1 + 0.12 * Math.cos(a * 7), r = lerp(0.0195, 0.006, u) * f; return [Math.sin(a) * r, Math.cos(a) * r, 0.5 + 0.0135 * (1 - u) ** 0.6 - 0.012 * u]; }, { color: (u) => mix3(ROSE, [0.16, 0.05, 0.05], smooth(0.35, 0.9, u)), side: sway(0) });
  // One fin at the rear, nearly as long above as below. A special act folds both halves flat against each other, which makes the animal small and hard to see.
  const fin = (d: 1 | -1, high: number, rays: number) => k.surface(many(k, rays * 3, 20), many(k, 7, 4), (u, v) => {
    const t = lerp(0.6, 1, u ** 0.9), z = zOf(t), g = lerp(1.25, 0.12, u ** 0.8), e = high * Math.pow(Math.sin(Math.PI * clamp(0.05 + 0.86 * u) ** 0.82), 0.7) * (1 + 0.025 * Math.cos(u * rays * TAU)) * v; return [0.0016 * Math.sin(u * rays * TAU) * (1 - v), d * (tall(t) * 0.78 * (1 - 0.6 * smooth(0.9, 1, u)) + Math.sin(g) * e), z - Math.cos(g) * e - 0.11 * v * v * smooth(0.2, 1, u)];
  }, { color: (u, v) => { const ray = Math.abs(Math.cos(u * rays * Math.PI)) ** 6, bar = 0.5 + 0.5 * Math.sin(v * 40 + u * 9); return times(mix3(mix3(PALE, ROSE, smooth(0.3, 1, v) * 0.85), times(ROSE, 0.55), 0.55 * ray * (0.7 + 0.3 * bar)), 0.9 + 0.1 * bar); }, thin: (u, v) => lerp(0.5, 0.8, v) - 0.3 * Math.abs(Math.cos(u * rays * Math.PI)) ** 6, side: (u, v) => sway(0.5 - zOf(lerp(0.6, 1, u)) + 0.2 * v), pivot: (u) => [0, d * tall(lerp(0.6, 1, u)) * 0.5, zOf(lerp(0.6, 1, u))], axis: [1, 0, 0], act: (u) => -d * lerp(1.25, 0.25, u) });
  fin(1, 0.235, 15); fin(-1, 0.215, 14);
  // A pair of keels below, which keep it upright.
  both((s) => k.surface(many(k, 20, 8), 4, (u, v) => { const t = lerp(0.3, 0.74, u), a = Math.PI - s * 0.62, h = 0.05 * Math.sin(Math.PI * clamp(0.02 + 0.96 * u)) ** 0.7 * v; return [Math.sin(a) * (wide(t) * 0.95 + h), Math.cos(a) * (tall(t) * 0.95 + h), zOf(t) - 0.03 * v]; }, { color: (u, v) => mix3(SKIN, PALE, 0.5 * v + 0.2 * Math.cos(u * 70)), thin: 0.85, side: (u) => side(lerp(0.3, 0.74, u)) })); return k;
}
/** The toothed organ, turned out: a soft tube that ends in a knob with two rows of curved teeth. It is drawn along points, so it can stretch. */
export function mouthpart(k: Kit): Kit {
  const r = line([0, 0.05], [0.1, 0.062], [0.24, 0.036], [0.8, 0.026], [1, 0.034]); k.body(0.48, -0.48, r, r, () => 0, { color: (t, v) => times(mix3([0.86, 0.42, 0.36], PALE, 0.4 * smooth(0.2, 1, t) + 0.25 * Math.cos(v * TAU)), 0.85 + 0.15 * Math.sin(t * 150)), thin: 0.55 }, many(k, 54, 20), many(k, 14, 8));
  both((s) => { for (let i = 0; i < 12; i++) { const z = 0.49 - i * 0.022, a = s * (0.55 + 0.03 * i), R = r(0.5 - z) * 0.9, o: P3 = [Math.sin(a) * R, Math.cos(a) * R, z]; k.tube([o, [o[0] * 1.55, o[1] * 1.5, z + 0.004], [o[0] * 1.95, o[1] * 1.75, z - 0.022]], (t) => 0.0085 * (1.06 - t), { color: TOOTH }, 4, 5); const q: P3 = [o[0], -o[1], z]; k.tube([q, [q[0] * 1.55, q[1] * 1.5, z + 0.004], [q[0] * 1.95, q[1] * 1.75, z - 0.022]], (t) => 0.0085 * (1.06 - t), { color: TOOTH }, 4, 5); } }); return k;
}
/** A mote of food for the smallest: a larva with a fringe of hairs. Made up; no larva of this size is kept in the rocks of the bay. */
export function larva(k: Kit): Kit {
  const glow: P3 = [1, 0.84, 0.48]; k.ball([0, 0, 0], [0.3, 0.3, 0.42], { color: (u) => mix3(glow, [0.95, 0.5, 0.28], smooth(0.5, 1, u)), thin: 0.8 }, 8, 10); k.ball([0, 0.02, 0.06], [0.16, 0.15, 0.2], { color: [0.95, 0.45, 0.2] }, 5, 6);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, p: P3 = [Math.sin(a) * 0.26, Math.cos(a) * 0.26, 0.1]; k.tube([p, [p[0] * 1.5, p[1] * 1.5, 0], [p[0] * 1.9, p[1] * 1.9, -0.5]], (t) => 0.02 * (1.1 - t), { color: PALE, thin: 0.8, pivot: p, axis: [Math.cos(a), -Math.sin(a), 0], swing: 0.4, lag: i * 0.5 }, 4, 3); } return k;
}
/** A faint streak in the water, which shows where a current runs. */
export const streak = (k: Kit): Kit => k.tube([[0, 0, 0.5], [0, 0.01, 0], [0, 0, -0.5]], (t) => 0.006 * Math.sin(Math.PI * clamp(0.04 + 0.92 * t)) + 0.0006, { color: [0.5, 0.72, 0.66], thin: 1 }, 5, 4);

const SOFT: Habit = { wave: 4.2, roughness: 0.2, coat: 1, grain: 0.12, clear: true };
/** A conodont animal: eel-like, about 4 cm, with big eyes. The ones from Scotland, a few million years older, kept their soft parts; those from this bay are known by their teeth. */
export const SOFTLINGS: Record<string, { build: (k: Kit) => Kit; habit: Habit }> = { typhloesus: { build: typhloesus, habit: SOFT }, conodont: { build: (k) => iowagnathus(k, 1), habit: { wave: 9.5, roughness: 0.24, coat: 0.95, grain: 0.15 } }, larva: { build: larva, habit: { wave: 1, roughness: 0.3, coat: 0.8, grain: 0 } }, streak: { build: streak, habit: { wave: 1, roughness: 0.5, grain: 0 } } };
export const REEL = 8, mouthpartFlock = (detail: number): Flock => new Flock(1, mouthpart(new Kit(detail)), { spine: REEL, roughness: 0.2, coat: 1, grain: 0.1 });
