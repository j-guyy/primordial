import { clamp, lerp, noise2, smooth } from '../core/noise.ts';
import { TREPTOCERAS } from '../data/hunters.ts';
import { both, Flock, Kit, type P3 } from './kit.ts';

const mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** Where the shell opens, as a share of the shell's length, and how wide it is there. */
const MOUTH = 0.5, WIDE = TREPTOCERAS.width.value / TREPTOCERAS.length.value / 2;
/** How far the arms reach beyond the shell, for a shell of length 1. */
export const ARMS = 0.24;

/**
 * Treptoceras, a straight-shelled relative of squid and Nautilus. The shell is one unit long with the open end and the head
 * towards +z. Its size, taper and dark lengthwise bands are real. The head, the eyes and the ten plain arms are a guess.
 */
export function treptoceras(k: Kit, giant = false): Kit {
  // The giant is plain: no colour pattern is known for it, and what lived on its shell is left as pale patches.
  const tan: P3 = giant ? [0.4, 0.37, 0.29] : [0.62, 0.5, 0.33], brown: P3 = giant ? [0.24, 0.21, 0.16] : [0.2, 0.1, 0.055], pale: P3 = giant ? [0.6, 0.56, 0.46] : [0.78, 0.7, 0.54], flesh: P3 = giant ? [0.36, 0.2, 0.19] : [0.5, 0.24, 0.17], dark: P3 = giant ? [0.17, 0.08, 0.09] : [0.26, 0.09, 0.08], r = (t: number) => WIDE * lerp(0.05, 1, t);
  const steps = Math.round(170 * k.detail), sides = Math.round(42 * k.detail), growth = (u: number) => smooth(1, 0.96, u) * Math.sin(u * 165 + 2.2 * Math.sin(u * 23)); // growth lines, some close together and some apart
  k.surface(steps, sides, (u, v) => { const a = v * Math.PI * 2, R = r(u) * (1 + 0.007 * growth(u)); return [Math.sin(a) * R, Math.cos(a) * R * 0.96, u - 0.5]; }, { color: (u, v) => {
    const a = v * Math.PI * 2, band = giant ? 0.55 * smooth(0.45, 0.8, noise2(u * 9, Math.sin(a) * 1.4 + 4, 11)) : smooth(0.15, 0.7, Math.sin(a * 7 + 0.5)) * smooth(-0.75, 0.1, Math.cos(a)), line = Math.max(0, -growth(u)) * 0.17, wear = noise2(u * 16, v * 9, 3);
    return mix3(mix3(mix3(pale, tan, smooth(-0.4, 0.7, Math.cos(a))), brown, band * 0.86), brown, line + 0.3 * smooth(0.62, 0.9, wear)); } });
  // The rim, and the soft body that fills the opening.
  k.surface(6, sides, (u, v) => { const a = v * Math.PI * 2, R = r(1) * (1 - 0.1 * u); return [Math.sin(a) * R, Math.cos(a) * R * 0.96, MOUTH - 0.05 * u]; }, { color: brown });
  k.guess(() => {
  k.ball([0, 0, MOUTH + 0.005], [WIDE * 0.86, WIDE * 0.82, 0.055], { color: (u, v) => mix3(flesh, dark, 0.5 * noise2(u * 14, v * 18, 5)), thin: 0.2 }, 18, 26);
  both((s) => { k.ball([s * WIDE * 0.78, 0.004, MOUTH + 0.022], [0.015, 0.0185, 0.0185], { color: mix3(flesh, dark, 0.45) }, 12, 16); k.ball([s * (WIDE * 0.78 + 0.0055), 0.004, MOUTH + 0.0225], [0.0112, 0.0135, 0.0135], { color: (u, v) => mix3([0.42, 0.27, 0.1], dark, 0.35 + 0.35 * Math.sin(v * 60)) }, 12, 20); k.ball([s * (WIDE * 0.78 + 0.0105), 0.004, MOUTH + 0.023], [0.0078, 0.0075, 0.009], { color: [0.015, 0.012, 0.012] }, 10, 12); });
  // Its eyes: a dull iris round a dark pupil, set in a fleshy cup.
  // The funnel it squirts water from, under the head.
  k.tube([[0, -WIDE * 0.62, MOUTH - 0.012], [0, -WIDE * 0.92, MOUTH + 0.02], [0, -WIDE * 0.98, MOUTH + 0.05]], (t) => lerp(0.02, 0.012, t), { color: mix3(flesh, pale, 0.35), thin: 0.3 }, 8, 12);
  for (let i = 0; i < TREPTOCERAS.arms.value; i++) {
    const a = ((i + 0.5) / 10) * Math.PI * 2, x = Math.sin(a), y = Math.cos(a), root: P3 = [x * WIDE * 0.5, y * WIDE * 0.48, MOUTH + 0.035], out: P3 = [y, -x, 0], L = ARMS * (i % 2 ? 0.92 : 1);
    // Held in a loose, open bunch; `act` spreads them wide for a catch and curls the tips in.
    k.tube([root, [x * (WIDE * 0.85), y * WIDE * 0.85, MOUTH + L * 0.38], [x * WIDE * 1.15, y * WIDE * 1.15, MOUTH + L * 0.72], [x * WIDE * 0.95, y * WIDE * 0.95, MOUTH + L]], (t) => 0.0145 * Math.pow(1 - t * 0.93, 0.75) * Math.sqrt(1 - t ** 10), { color: (t, v) => mix3(mix3(flesh, dark, 0.35 + 0.35 * Math.sin(t * 40)), pale, 0.4 * smooth(0.6, 1, Math.cos((v - 0.25) * 6.28)) + 0.25 * t), thin: (t) => 0.25 + 0.5 * t, pivot: root, axis: out, swing: (t) => 0.13 * t, lag: i * 1.9, act: (t) => 0.95 * clamp(t * 2.2) - 1.5 * t * t }, 26, 9);
  }
  });
  return k;
}
/** The giant straight shell, an endocerid. Its shape and head follow the same plan as Treptoceras. */
export const giantFlock = (count: number, detail: number) => new Flock(count, treptoceras(new Kit(detail), true), { roughness: 0.55, coat: 0.25, grain: 0.2 });
export const treptocerasFlock = (count: number, detail: number) => new Flock(count, treptoceras(new Kit(detail)), { roughness: 0.4, coat: 0.5, grain: 0.2 });

/** A jawed worm: a bristly body of many rings, two eyes, feelers, and a pair of dark jaws. Only the jaws are known here; the rest follows living bristle worms. */
export function jawedWorm(k: Kit): Kit {
  const back: P3 = [0.46, 0.13, 0.08], side: P3 = [0.72, 0.36, 0.2], jaw: P3 = [0.04, 0.02, 0.015], n = 34, w = (t: number) => 0.036 * Math.pow(Math.sin(Math.PI * clamp(0.1 + 0.86 * t)), 0.45) * lerp(1, 0.45, t * t);
  const wave = { side: 0.075, lift: 0.006 };
  k.surface(Math.round(120 * k.detail), Math.max(8, Math.round(14 * k.detail)), (u, v) => { const a = v * Math.PI * 2, r = w(u) * (0.9 + 0.13 * Math.abs(Math.sin(u * n * Math.PI))); return [Math.sin(a) * r, Math.cos(a) * r * 0.72, 0.47 - u * 0.95]; }, { color: (u, v) => mix3(mix3(back, side, smooth(-0.1, -0.8, Math.cos(v * 6.283))), [0.2, 0.05, 0.04], 0.55 * Math.pow(Math.abs(Math.cos(u * n * Math.PI)), 6)), thin: 0.35, ...wave });
  k.ball([0, 0.002, 0.472], [0.024, 0.019, 0.026], { color: back, ...wave });
  both((s) => {
    k.ball([s * 0.013, 0.017, 0.478], [0.0045, 0.0045, 0.0045], { color: [0.01, 0.01, 0.01], ...wave }, 5, 6);
    k.tube([[s * 0.008, -0.004, 0.485], [s * 0.017, -0.006, 0.505], [s * 0.004, -0.006, 0.522]], (t) => 0.0062 * (1 - 0.8 * t), { color: jaw, ...wave }, 7, 6);
    for (const [x, l] of [[0.008, 0.055], [0.017, 0.075]]) k.tube([[s * x, 0.006, 0.485], [s * (x + l * 0.4), 0.012, 0.485 + l * 0.6], [s * (x + l * 0.75), 0.004, 0.485 + l]], (t) => 0.0032 * (1 - 0.7 * t), { color: side, ...wave }, 6, 5);
    for (let i = 0; i < n; i++) { const t = (i + 0.7) / (n + 0.5), z = 0.47 - t * 0.95, r = w(t), long = 0.034 * Math.pow(Math.sin(Math.PI * clamp(0.1 + 0.85 * t)), 0.6), o = { pivot: [s * r, 0, z] as P3, axis: [0, 1, 0] as P3, swing: s * 0.5, lag: i * 0.55, ...wave };
      k.blade([[s * r * 0.85, -0.002, z + 0.008], [s * r * 0.85, -0.002, z - 0.008]], [[s * (r + long), -0.006, z + 0.001], [s * (r + long * 0.8), -0.008, z - 0.012]], { color: side, thin: 0.7, ...o }, 0.006, 3, 2);
      for (const y of [0.006, -0.008]) k.tube([[s * (r + long * 0.5), 0, z], [s * (r + long * 1.5), y, z - 0.012]], () => 0.0011, { color: [0.85, 0.72, 0.42], thin: 0.4, ...o }, 3, 4); }
  });
  return k;
}
export const jawedWorms = (count: number, detail: number) => new Flock(count, jawedWorm(new Kit(detail)), { wave: 15, roughness: 0.3, coat: 0.8 });
