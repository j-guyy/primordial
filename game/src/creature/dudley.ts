import { clamp, lerp, smooth } from '../core/noise.ts';
import { shells } from './gogo-shells.ts';
import type { Make } from './gogo.ts';
import { herefordshireHabit } from './herefordshire.ts';
import { dalmanites, platyceras } from './herefordshire-rare.ts';
import { both, Flock, Kit, type P3 } from './kit.ts';
import { flexiFlock } from './residents.ts';

/**
 * The neighbours on the reef at Dudley, England, about 428 million years ago. Each is one unit long with its head towards +z. Colours are ours throughout: one or two fossils elsewhere keep bands on a shell, none from here keeps a hue.
 */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], ridge = (d: number, w: number) => Math.exp(-((d / w) ** 2));

/** Phragmoceras, a short curved cephalopod. From fossils: a shell flat from side to side that widens fast, and a mouth nearly closed by its own edge, which leaves one slit for the funnel and one wider gap. What looked out of it, here a few short arms and an eye on each side, is our guess. */
export function phragmoceras(k: Kit): Kit {
  const bone: P3 = [0.86, 0.74, 0.54], rust: P3 = [0.5, 0.2, 0.09], dark: P3 = [0.1, 0.05, 0.045], skin: P3 = [0.72, 0.42, 0.34], line: P3[] = [[0, -0.25, -0.3], [0, -0.13, -0.4], [0, 0.04, -0.36], [0, 0.14, -0.14], [0, 0.11, 0.12], [0, 0.05, 0.32]];
  const wide = (t: number) => lerp(0.018, 0.152, smooth(0, 0.86, t) ** 0.9) * Math.sqrt(clamp((1.02 - t) / 0.13)) * (1 + 0.012 * Math.sin(t * 150));
  k.tube(line, wide, { color: (t, v) => { const up = Math.sin(v * TAU), flame = smooth(0.1, 0.7, Math.sin(t * 46 + 1.6 * Math.cos(v * TAU * 2))) * smooth(-0.6, 0.3, up); return mix3(mix3(bone, rust, 0.75 * flame), dark, 0.25 * ridge((t * 26) % 1 - 0.5, 0.12) + 0.5 * smooth(0.975, 1, t)); }, thin: 0.04 }, 58, 34, 1.62);
  // The gap: a round window above for the arms, and a slit that runs down from it for the funnel.
  k.ball([0, 0.13, 0.345], [0.062, 0.05, 0.035], { color: dark }, 10, 16); k.ball([0, 0.01, 0.37], [0.014, 0.12, 0.03], { color: dark }, 10, 12); k.ball([0, -0.1, 0.325], [0.028, 0.03, 0.035], { color: dark }, 8, 12);
  k.guess(() => {
    k.tube([[0, -0.1, 0.32], [0, -0.115, 0.37], [0, -0.14, 0.415]], (t) => lerp(0.024, 0.015, t), { color: (t) => mix3(skin, bone, 0.4 * t), thin: 0.3 }, 8, 10);
    for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.5, s = Math.sin(a), c = Math.cos(a), pivot: P3 = [s * 0.036, 0.13 + c * 0.014, 0.36]; k.tube([pivot, [s * 0.062, 0.135 + c * 0.03, 0.42], [s * 0.075, 0.115 + c * 0.03, 0.475 + 0.02 * (i % 2)]], (t) => 0.0115 * (1.05 - 0.8 * t), { color: (t) => mix3(skin, rust, 0.5 + 0.5 * Math.sin(t * 24)), thin: 0.35, pivot, axis: [c, -s, 0], swing: 0.09, loose: 0.12, lag: i * 0.7, act: 0.5 }, 10, 6); }
    both((s) => { k.ball([s * 0.05, 0.135, 0.368], [0.021, 0.021, 0.02], { color: skin }, 8, 12); k.ball([s * 0.062, 0.137, 0.376], [0.0135, 0.015, 0.015], { color: [0.02, 0.018, 0.02] }, 8, 10); });
  }); return k;
}
/** Poleumita, a flat coiled snail with a crown of short spines. From fossils: the low spiral and the frilled ribs. The foot and feelers are those of any snail that grazes today. */
export function poleumita(k: Kit): Kit {
  const sand: P3 = [0.74, 0.62, 0.44], plum: P3 = [0.34, 0.16, 0.17], dark: P3 = [0.1, 0.06, 0.06], flesh: P3 = [0.62, 0.5, 0.36], TURNS = 3.7, W = 1.72, grow = (th: number) => Math.pow(W, -th / TAU), at = (th: number, q: number, out = 1): P3 => { const s = grow(th), R = 0.315 * s, r = 0.155 * s * (1 + 0.05 * Math.cos(th * 30)) * out, a = th + 0.3; return [Math.sin(a) * (R + Math.cos(q) * r) * -1, 0.21 + 0.06 * (1 - s) + Math.sin(q) * r * 0.86, Math.cos(a) * (R + Math.cos(q) * r)]; };
  k.surface(Math.round(170 * k.detail) + 8, Math.round(18 * k.detail) + 5, (u, v) => at(u * TURNS * TAU, v * TAU), { color: (u, v) => { const th = u * TURNS * TAU, up = Math.sin(v * TAU), rib = 0.5 + 0.5 * Math.cos(th * 30); return mix3(mix3(mix3(sand, plum, 0.75 * smooth(-0.2, 0.6, Math.sin(th * 5 + up))), dark, 0.4 * (1 - rib)), dark, smooth(0.012, 0, u)); } });
  for (let i = 0; i < 22; i++) { const th = 0.25 + i * 0.31, q = 0.62, s = grow(th), a = at(th, q, 0.95), b = at(th, q, 1.62); k.tube([a, [lerp(a[0], b[0], 0.6), lerp(a[1], b[1], 0.7), lerp(a[2], b[2], 0.6)], b], (t) => 0.02 * s * (1.05 - 0.92 * t), { color: (t) => mix3(sand, plum, 0.3 + 0.6 * t) }, 5, 6); }
  k.guess(() => { k.surface(Math.round(26 * k.detail) + 4, 14, (u, v) => { const q = v * TAU, c = Math.cos(q), w = 0.15 * Math.sqrt(clamp(1 - (2 * u - 1) ** 2)) ** 0.7; return [Math.sin(q) * w - 0.06, 0.014 + Math.max(0, c) * 0.07, lerp(0.5, -0.34, u)]; }, { color: (u) => mix3(flesh, dark, 0.3 + 0.3 * Math.sin(u * 30)), thin: 0.2, swing: 0.0005 }); both((s) => k.tube([[s * 0.04 - 0.06, 0.06, 0.44], [s * 0.08 - 0.06, 0.1, 0.53], [s * 0.12 - 0.06, 0.1, 0.6]], (t) => 0.012 * (1.1 - 0.8 * t), { color: dark, thin: 0.3, swing: 0.0005, loose: 0.08 }, 7, 6)); }); return k;
}
const MAKE: Record<string, Make> = {
  snail: shells.snail, lampshell: shells.lampshell, platyceras: { build: platyceras, habit: herefordshireHabit('platyceras'), beat: 1, effort: 0.1, act: 'still' }, caudatus: { build: dalmanites, habit: herefordshireHabit('dalmanites'), beat: 5, act: 'still' },
  phragmoceras: { build: phragmoceras, habit: { grain: 0.25, roughness: 0.34, coat: 0.7, wave: 3 }, beat: 2, effort: 0.6, act: 'still' }, poleumita: { build: poleumita, habit: { gait: 'walk', grain: 0.35, roughness: 0.42, tuck: 0.9 }, beat: 1, effort: 0.2, act: 'still' },
};
export const DUDLEY: Record<string, Make | null> = { ...MAKE, calymene: null };
/** Calymene stands in the shape of its close relative Flexicalymene for now. Both have thirteen rings in the trunk, and both could roll up. */
export const dudleyFlock = (id: string, count: number, detail = 1): Flock => id === 'calymene' ? flexiFlock(count, detail) : new Flock(count, MAKE[id].build(new Kit(detail)), MAKE[id].habit);
