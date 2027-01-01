import * as THREE from 'three/webgpu';
import { clamp, lerp, smooth } from '../core/noise.ts';
import { shells, squid } from './gogo-shells.ts';
import type { Make } from './gogo.ts';
import { herefordshireHabit } from './herefordshire.ts';
import { dalmanites, platyceras } from './herefordshire-rare.ts';
import { both, Flock, Kit, type P3 } from './kit.ts';
import { flexiFlock } from './residents.ts';

/**
 * The neighbours on the reef at Dudley, England, about 428 million years ago. Each is one unit long with its head towards +z. Colours are ours throughout: one shell from rocks of this age in England keeps slanting bands, but none keeps a hue.
 */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], ridge = (d: number, w: number) => Math.exp(-((d / w) ** 2));

/**
 * Phragmoceras, a short curved cephalopod, hanging with its mouth forward. From fossils: a shell flat from side to side that widens fast, bent towards the side of its funnel; a wide open mouth in the young, and in old ones an edge that grew inwards until it left one wide gap above for the arms and
 * a slit that runs down to a small round gap for the funnel (Manda 2008). One of a close kind from England keeps slanting colour bands (Manda and Turek 2011); their hue is ours. The arms, the eyes and the funnel are guesses. `act` draws them in.
 */
export function phragmoceras(k: Kit, grown = true): Kit {
  const bone: P3 = grown ? [0.84, 0.74, 0.56] : [0.9, 0.79, 0.58], rust: P3 = grown ? [0.42, 0.17, 0.08] : [0.6, 0.27, 0.1], dark: P3 = [0.1, 0.05, 0.045], skin: P3 = grown ? [0.66, 0.36, 0.3] : [0.78, 0.46, 0.34], pale: P3 = [0.95, 0.82, 0.66];
  const line = new THREE.CatmullRomCurve3(([[-0.27, -0.2], [-0.235, -0.3], [-0.13, -0.355], [0.015, -0.3], [0.09, -0.13], [0.095, 0.06], [0.06, 0.22]] as const).map(([y, z]) => new THREE.Vector3(0, y, z))), wide = (t: number) => lerp(0.012, grown ? 0.15 : 0.155, smooth(-0.06, 0.95, t)) * Math.sqrt(clamp(t / 0.045)) * (grown ? 1 - 0.1 * smooth(0.86, 1, t) : 1);
  /** A place on the shell: `a` runs round it from the outer side, `out` stretches it. */
  const at = (t: number, a: number, out = 1, on = 0): P3 => { const c = line.getPoint(clamp(t)), T = line.getTangent(clamp(t)), w = wide(t) * out, h = w * 1.52, n = Math.cos(a) * h * (Math.cos(a) < 0 ? 0.93 : 1), x = Math.sin(a) * w * (1 - 0.1 * Math.cos(a)); return [x, c.y + T.z * n + T.y * on, c.z - T.y * n + T.z * on]; }, cut = (n: number) => Math.max(6, Math.round(n * k.detail));
  const band = (t: number, a: number) => smooth(0.1, 0.75, Math.sin(t * 44 - 1.9 * Math.cos(a) + 0.5 * Math.sin(a * 2 + t * 9))) * smooth(-0.95, 0.1, Math.cos(a) + 0.15), growth = (t: number, a: number) => 0.5 + 0.5 * Math.sin((t - 0.022 * Math.cos(a)) * 330), fine = clamp((k.detail - 0.5) * 2);
  k.surface(cut(120), cut(44), (u, v) => { const t = u, a = v * TAU; return at(t, a, 1 + (0.008 * growth(t, a) + 0.02 * ridge(t - 0.62, 0.008) + 0.016 * ridge(t - 0.8, 0.007) + (grown ? 0.03 * ridge(t - 0.975, 0.02) : 0.05 * smooth(0.95, 1, t))) * (0.4 + 0.6 * fine)); }, { color: (u, v) => { const a = v * TAU, top = smooth(-0.3, 1, Math.cos(a)); return mix3(mix3(mix3(mix3(bone, pale, 0.5 * smooth(0.2, -0.9, Math.cos(a))), rust, 0.2 * top + (grown ? 0.72 : 0.8) * band(u, a)), dark, 0.16 * (1 - growth(u, a)) * fine + 0.35 * ridge(u - 0.62, 0.006) + 0.3 * ridge(u - 0.8, 0.006)), [0.36, 0.4, 0.2], 0.3 * smooth(0.3, 0, u)); }, thin: 0.05 });
  if (grown) { // The edge of the shell, grown over the mouth. What is dark lies open.
    const open = (x: number, n: number) => { const arms = Math.hypot(x / 0.56, (n - 0.5) / 0.25) - 1, slit = Math.max(Math.abs(x) / 0.085 - 1, Math.abs(n + 0.1) / 0.58 - 1) * 0.4, tube = Math.hypot(x / 0.21, (n + 0.72) / 0.13) - 1; return smooth(0.13, -0.13, Math.min(arms, slit, tube)); };
    k.surface(cut(44), cut(72), (u, v) => { const a = v * TAU, r = 1 - u, q = at(1, a, r, 0.07 * Math.sqrt(1 - r * r) * 1), o = open(Math.sin(a) * r, Math.cos(a) * r), T = line.getTangent(1), lip = 0.014 * ridge(o - 0.35, 0.3); return [q[0], q[1] + T.y * (lip - 0.055 * o), q[2] + T.z * (lip - 0.055 * o)]; }, { color: (u, v) => { const a = v * TAU, r = 1 - u, o = open(Math.sin(a) * r, Math.cos(a) * r); return mix3(mix3(mix3(bone, rust, 0.35 + 0.3 * Math.sin(r * 36)), pale, 0.7 * ridge(o - 0.3, 0.3)), dark, smooth(0.45, 0.85, o)); }, thin: 0.04 });
  }
  const T = line.getTangent(1), face = (x: number, n: number, on: number): P3 => { const p = at(1, 0, 0.0001, on), w = wide(1); return [x * w, p[1] + T.z * n * w * 1.52, p[2] - T.y * n * w * 1.52]; };
  k.guess(() => {
    if (grown) {
      const deep = face(0, 0.5, -0.06), own = { pivot: deep, swing: 0.0004 }; k.ball(face(0, 0.5, 0.035), [0.062, 0.042, 0.03], { color: (u, v) => mix3(skin, dark, 0.3 + 0.3 * Math.sin(v * 20 + u * 9)), ...own }, cut(12), cut(18)); const low = face(0, -0.72, -0.04); k.tube([face(0, -0.72, 0), face(0, -0.78, 0.07), face(0, -0.92, 0.12)], (t) => lerp(0.024, 0.016, t) * (1 + 0.14 * ridge(t - 1, 0.12)), { color: (t) => mix3(skin, pale, 0.3 + 0.4 * t), thin: 0.35, pivot: low, swing: 0.0004 }, cut(10), cut(12));
      for (let i = 0; i < 10; i++) { const a = (i / 9 - 0.5) * 2.9, s = Math.sin(a), c = Math.cos(a), r = face(s * 0.36, 0.5 + c * 0.1, 0.03), L = 0.15 + 0.03 * Math.cos(i * 2.2), m = face(s * 0.56, 0.5 + c * 0.24, 0.05 + L * 0.5), e = face(s * 0.66 + 0.1 * Math.sin(i * 3), 0.36 + c * 0.26, 0.05 + L); k.tube([r, m, e], (t) => 0.0125 * (1.05 - 0.85 * t), { color: (t) => mix3(skin, t > 0.5 ? pale : rust, 0.35 + 0.35 * Math.sin(t * 30)), thin: 0.35, pivot: deep, axis: [c, -s, 0], swing: 0.07, loose: 0.1, lag: i * 0.8 }, cut(11), cut(7)); }
      both((s) => { k.ball(face(s * 0.44, 0.47, 0.045), [0.02, 0.022, 0.02], { color: pale, ...own }, cut(9), cut(12)); k.ball(face(s * 0.52, 0.475, 0.056), [0.0125, 0.0145, 0.014], { color: [0.02, 0.018, 0.02], ...own }, cut(8), cut(10)); });
    } else squid(k, face(0, 0.06, -0.012), [T.x, T.y, T.z], [0, -T.z, T.y], { x: 0.125, n: 0.165 }, 10, 0.2, skin, pale, rust, 0.12, 0.7);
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
  phragmoceras: { build: (k) => phragmoceras(k), habit: { grain: 0.22, roughness: 0.36, coat: 0.7, wave: 3, tuck: 0.97 }, beat: 2, effort: 0.6, act: 'still' }, phragyoung: { build: (k) => phragmoceras(k, false), habit: { grain: 0.22, roughness: 0.34, coat: 0.7, wave: 3 }, beat: 2, effort: 0.6, act: 'still' }, ostracod: shells.ostracod, poleumita: { build: poleumita, habit: { gait: 'walk', grain: 0.35, roughness: 0.42, tuck: 0.9 }, beat: 1, effort: 0.2, act: 'still' },
};
export const DUDLEY: Record<string, Make | null> = { ...MAKE, calymene: null };
/** Calymene stands in the shape of its close relative Flexicalymene for now. Both have thirteen rings in the trunk, and both could roll up. */
export const dudleyFlock = (id: string, count: number, detail = 1): Flock => id === 'calymene' ? flexiFlock(count, detail) : new Flock(count, MAKE[id].build(new Kit(detail)), MAKE[id].habit);
