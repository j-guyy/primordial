import { lerp, smooth } from '../core/noise.ts';
import { add, banded, bump, cut, EYE, joints, knee, line, mix3, point, X, Y } from './herefordshire-parts.ts';
import { both, Flock, Kit, type Habit, type P3 } from './kit.ts';

/** The first animals known on land, from Ludford Lane in Shropshire, each one unit long with its head towards +z. The sources are in data/herefordshire.ts. Nothing in the game loads this file yet. */

/** How high above the ground the middle of each one is, as a share of its length. */
export const LUDLOW_STAND: Record<string, number> = { palaeotarbus: 0.2, centipede: 0.2, kampecarid: 0.085 };
/** A few stiff hairs along a limb. */
const hairs = (k: Kit, path: P3[], n: number, long: number, color: P3, o: object, bend?: (t: number) => number): void => { for (let i = 0; i < n; i++) { const t = 0.12 + (0.84 * i) / n, x = t * (path.length - 1), m = Math.min(path.length - 2, Math.floor(x)), a = mix3(path[m], path[m + 1], x - m), w = i * 2.4, j = (o as { knee?: object }).knee; k.tube([a, add(a, [Math.cos(w) * long * 0.5, Math.abs(Math.sin(w)) * long * 0.6, Math.sin(w) * long * 0.4]), add(a, [Math.cos(w) * long, Math.abs(Math.sin(w)) * long * 0.9, Math.sin(w) * long * 0.7])], point(0.0022, 0.25), { color, ...o, ...(j && bend ? { knee: { ...j, bend: () => bend(t) } as never } : {}) }, 3, 3); } };
/** Palaeotarbus jerami: a spider-like hunter without silk, smaller than a grain of rice, its rear half covered in plates. `act` pounces: the front legs rise and the fangs open. */
function palaeotarbus(k: Kit): Kit {
  const shell: P3 = [0.42, 0.18, 0.09], dark: P3 = [0.12, 0.05, 0.035], pale: P3 = [0.86, 0.56, 0.3];
  k.surface(cut(k, 26), cut(k, 30), (u, v) => { const a = (v - 0.5) * 2, m = Math.abs(a), z = lerp(0.5, 0.06, u), w = 0.285 * Math.pow(u, 0.72) * (1 - 0.06 * smooth(0.85, 1, u)) + 0.004; return [a * w, 0.035 + 0.095 * Math.sqrt(Math.max(0, 1 - m ** 2.2)) * Math.sqrt(Math.min(1, u * 1.9)) - 0.012 * bump(a, 0.09) * smooth(0.45, 0.8, u), z]; }, { color: (u, v) => { const a = Math.abs(v - 0.5) * 2; return mix3(mix3(shell, pale, 0.25 * smooth(0.85, 1, a) + 0.12 * Math.sin(u * 50) * Math.sin(v * 44)), dark, 0.5 * bump(a, 0.06) * smooth(0.5, 0.9, u) + 0.4 * smooth(0.94, 1, u)); } });
  k.ball([0, 0.02, 0.24], [0.17, 0.045, 0.2], { color: mix3(shell, dark, 0.3) }, 10, 14);
  k.ball([0, 0.115, 0.325], [0.034, 0.028, 0.036], { color: mix3(shell, dark, 0.3) }, 8, 10); both((s) => k.ball([s * 0.021, 0.13, 0.336], [0.0165, 0.0165, 0.0165], { color: EYE }, 9, 10));
  // The rear: nine rows of plates above, each split in three, and the flesh below.
  k.ball([0, 0.035, -0.215], [0.31, 0.105, 0.285], { color: mix3(shell, pale, 0.35) }, 16, 22);
  const half = (z: number) => 0.33 * Math.sqrt(Math.max(0.01, 1 - ((z + 0.21) / 0.292) ** 2)), z0 = 0.055; for (let i = 0; i < 8; i++) { const a = lerp(z0, -0.49, i / 8), b = lerp(z0, -0.49, (i + 1) / 8) - 0.012; k.surface(5, cut(k, 36), (u, v) => { const x = (v - 0.5) * 2, m = Math.abs(x), z = lerp(a, b, u), w = half(Math.max(-0.49, z)); return [x * w, 0.035 + (0.118 * Math.sqrt(Math.max(0, 1 - m ** 2.3)) + 0.004 * Math.sin(u * Math.PI)) * Math.pow(w / 0.33, 0.7) - 0.01 * bump(m - 0.6, 0.03), z - 0.02 * m * m]; }, { color: (u, v) => { const m = Math.abs(v - 0.5) * 2; return mix3(mix3(shell, pale, 0.22 * Math.abs(Math.sin(v * 70 + i) * Math.sin(u * 9 + 1)) + 0.2 * smooth(0.7, 1, m)), dark, 0.7 * smooth(0.75, 1, u) + 0.65 * bump(m - 0.6, 0.03)); } }); }
  both((s) => {
    const c: P3 = [s * 0.035, 0.02, 0.44], jaw = { pivot: c, axis: X, swing: 0.05, act: -0.5 }; k.tube([c, [s * 0.04, 0.0, 0.52], [s * 0.038, -0.045, 0.555]], point(0.04, 0.75), { color: mix3(shell, dark, 0.35), ...jaw }, 10, 12); k.tube([[s * 0.038, -0.045, 0.555], [s * 0.03, -0.09, 0.545], [s * 0.02, -0.105, 0.51]], point(0.014, 0.08), { color: EYE, ...jaw, knee: { at: [s * 0.038, -0.045, 0.555], bend: () => 1, rise: 0.1, act: 0.7 } }, 8, 8);
    const f: P3 = [s * 0.075, 0.015, 0.38], palp: P3[] = [f, [s * 0.15, 0.07, 0.5], [s * 0.17, 0.0, 0.62], [s * 0.155, -0.1, 0.66]], po = { pivot: f, axis: Y, swing: s * 0.2, lag: s, act: 0, knee: knee(palp, 1, 0.3, 0.4) }; k.tube(palp, joints(point(0.021, 0.5), 5), { color: banded(shell, pale, 5), ...po }, 22, 8); hairs(k, palp, 8, 0.03, pale, po, (t) => smooth(0.26, 0.4, t));
    [0.3, 0.215, 0.13, 0.055].forEach((z, i) => {
      const a = [0.75, 0.24, -0.26, -0.72][i], L = [0.8, 0.76, 0.76, 0.86][i], go = (r: number, y: number): P3 => [s * (0.12 + Math.cos(a) * r * L), y, z + Math.sin(a) * r * L], hip = go(0, 0.0), p: P3[] = [hip, go(0.13, 0.04), go(0.36, 0.17), go(0.56, 0.07), go(0.72, -0.1), go(0.83, -LUDLOW_STAND.palaeotarbus)], o = { pivot: hip, axis: Y, swing: s * 0.32, lag: i * Math.PI + (s > 0 ? 0 : Math.PI) + i * 0.3, knee: knee(p, 2, 0.4, i === 0 ? 0.75 : 0) };
      k.tube(p, joints(line([0, 0.031], [0.35, 0.031], [0.7, 0.018], [1, 0.0085]), 7, 0.26), { color: (t) => mix3(banded(shell, pale, 7)(t), dark, 0.45 * Math.max(0, Math.sin(t * 22))), ...o }, 46, 9); hairs(k, p, 26, 0.034, pale, o, (t) => smooth(0.33, 0.47, t));
      for (const q of [-1, 1]) k.tube([p[5], add(p[5], [s * 0.012 + q * 0.006, 0.006, Math.sin(a) * 0.018]), add(p[5], [s * 0.024 + q * 0.01, -0.002, Math.sin(a) * 0.03])], point(0.004, 0.2), { color: dark, ...o, knee: { ...o.knee!, bend: () => 1 } }, 4, 4);
    });
  }); return k;
}
/** A centipede of the house centipede's kind, on 15 pairs of long legs, the last of them feelers. Only its legs are known. `act` strikes with its poison claws. */
function centipede(k: Kit): Kit {
  const skin: P3 = [0.62, 0.48, 0.28], dark: P3 = [0.18, 0.1, 0.12], pale: P3 = [0.94, 0.82, 0.56], wide = line([0, 0.05], [0.3, 0.062], [0.8, 0.052], [1, 0.03]);
  k.body(0.38, -0.46, wide, (t) => wide(t) * 0.6, () => 0, { color: mix3(skin, pale, 0.35), side: 0.012 }, 40, 14); k.ball([0, 0.008, 0.44], [0.058, 0.036, 0.062], { color: mix3(skin, dark, 0.15), side: 0.012 }, 12, 16);
  for (let i = 0; i < 8; i++) { const z = 0.375 - i * 0.104, w = wide(i / 7.5) * 1.12; k.surface(5, cut(k, 18), (u, v) => { const a = (v - 0.5) * 2, m = Math.abs(a); return [a * w * (0.86 + 0.14 * Math.sin(u * Math.PI)), 0.012 + 0.036 * Math.sqrt(Math.max(0, 1 - m ** 2.4)) + 0.004 * u, z - 0.11 * u + 0.012 * bump(a, 0.25) * u]; }, { color: (u, v) => { const m = Math.abs(v - 0.5) * 2; return mix3(mix3(skin, pale, 0.5 * bump(m, 0.12)), dark, 0.75 * bump(m - 0.45, 0.13) + 0.5 * smooth(0.85, 1, u)); }, side: 0.012 }); }
  both((s) => {
    k.ball([s * 0.043, 0.022, 0.455], [0.019, 0.017, 0.025], { color: (u, v) => mix3(EYE, [0.3, 0.12, 0.1], 0.5 * Math.abs(Math.sin(u * 24) * Math.sin(v * 30))), side: 0.012 }, 10, 12);
    const a: P3 = [s * 0.025, 0.018, 0.49], way: P3[] = [a, [s * 0.12, 0.09, 0.66], [s * 0.26, 0.1, 0.86], [s * 0.4, 0.03, 1.06]]; k.tube(way, joints(point(0.0085, 0.2), 40, 0.15), { color: banded(skin, pale, 40, 0.3), thin: 0.2, pivot: a, axis: [0.4, s, 0], swing: 0.16, loose: 0.08, lag: s * 0.9, side: 0.012 }, 70, 6);
    const f: P3 = [s * 0.045, -0.018, 0.4], fang: P3[] = [f, [s * 0.062, -0.034, 0.47], [s * 0.034, -0.04, 0.525], [s * 0.012, -0.04, 0.535]]; k.tube(fang, point(0.0165, 0.1), { color: (t) => mix3(skin, EYE, smooth(0.4, 0.8, t)), pivot: f, axis: Y, swing: s * 0.06, act: s * 0.5, side: 0.012 }, 14, 8);
    for (let i = 0; i < 15; i++) {
      const last = i === 14, z = 0.345 - i * 0.056, L = lerp(0.3, 0.44, i / 14), aim = lerp(0.62, -0.75, i / 14), go = (r: number, y: number): P3 => [s * (0.045 + Math.cos(aim) * r * L), y, z + Math.sin(aim) * r * L], hip = go(0, -0.008), G = -LUDLOW_STAND.centipede, end: P3 = go(1.12, G), p: P3[] = last ? [hip, [s * 0.09, 0.06, -0.6], [s * 0.14, 0.09, -0.82], [s * 0.2, 0.04, -1.08]] : [hip, go(0.42, 0.13), go(0.78, 0.0), go(0.98, G + 0.03), end], o = { pivot: hip, axis: Y, swing: s * (last ? 0.1 : 0.3), lag: i * 0.75 + (s > 0 ? 0 : Math.PI), side: 0.012, knee: last ? undefined : knee(p, 1, 0.34) };
      k.tube(p, joints(point(0.0135, 0.18), last ? 30 : 9, 0.18), { color: (t) => mix3(banded(skin, pale, 9, 0.3)(t), dark, last ? 0 : 0.7 * smooth(0.3, 0.8, Math.sin(t * 17 + 1))), thin: 0.15, ...o }, 40, 6);
    }
  }); return k;
}
/** A kampecarid: a short relative of the millipedes with ten rings that bear legs and a swollen tail. */
function kampecarid(k: Kit): Kit {
  const shell: P3 = [0.3, 0.28, 0.3], dark: P3 = [0.09, 0.08, 0.1], pale: P3 = [0.72, 0.62, 0.52], N = 11, move = { side: 0.012 }, wide = (i: number) => lerp(0.088, 0.1, Math.sin((i / N) * Math.PI));
  k.body(0.42, -0.4, () => 0.075, () => 0.055, () => 0.005, { color: mix3(shell, pale, 0.4), ...move }, 12, 12); k.ball([0, 0.012, 0.42], [0.078, 0.062, 0.08], { color: mix3(shell, dark, 0.2), ...move }, 12, 16);
  for (let i = 0; i < N; i++) { const tail = i === N - 1, z = 0.36 - i * 0.073, w = wide(i) * (tail ? 1.12 : 1), l = tail ? 0.12 : 0.078; k.surface(cut(k, 8), cut(k, 24), (u, v) => { const a = (v - 0.5) * Math.PI * 1.25, r = w * (tail ? Math.sqrt(Math.max(0.02, 1 - Math.max(0, (u - 0.45) / 0.56) ** 2)) : 1 + 0.05 * Math.sin(u * Math.PI) - 0.05 * u); return [Math.sin(a) * r, 0.0 + Math.cos(a) * r * 0.86 + 0.0025 * Math.sin(v * 80) * Math.sin(u * 20), z - l * u]; }, { color: (u, v) => mix3(mix3(shell, pale, 0.3 * Math.max(0, Math.sin(v * 80) * Math.sin(u * 20)) + 0.35 * smooth(0.8, 1, Math.abs(v - 0.5) * 2)), dark, tail ? 0.2 : 0.7 * smooth(0.72, 1, u)), ...move }); }
  both((s) => {
    const a: P3 = [s * 0.035, 0.02, 0.485], p: P3[] = [a, [s * 0.075, 0.05, 0.545], [s * 0.115, 0.02, 0.6]]; k.tube(p, joints(point(0.0135, 0.6), 6), { color: banded(shell, pale, 6), pivot: a, axis: [0.6, s, 0], swing: 0.25, loose: 0.08, lag: s, ...move }, 18, 7);
    for (let i = 0; i < N - 1; i++) { const z = 0.325 - i * 0.073, h: P3 = [s * 0.05, -0.02, z], leg: P3[] = [h, [s * 0.098, -0.022, z + 0.004], [s * 0.125, -0.05, z + 0.008], [s * 0.132, -LUDLOW_STAND.kampecarid, z + 0.012]], o = { pivot: h, axis: Y, swing: s * 0.36, lag: i * 0.9, knee: knee(leg, 1, 0.4), ...move }; k.tube(leg, joints(point(0.0165, 0.35), 5), { color: banded(shell, pale, 5), ...o }, 16, 6); }
  }); return k;
}

const MAKE: Record<string, { build: (k: Kit) => Kit; habit: Habit }> = { palaeotarbus: { build: palaeotarbus, habit: { gait: 'walk', roughness: 0.4, coat: 0.6 } }, centipede: { build: centipede, habit: { gait: 'walk', wave: 6, roughness: 0.4, coat: 0.6 } }, kampecarid: { build: kampecarid, habit: { gait: 'walk', wave: 4, roughness: 0.5, coat: 0.5 } } };
export const LUDLOW_IDS = Object.keys(MAKE);
export const ludlowKit = (id: string, detail = 1): Kit => MAKE[id].build(new Kit(detail));
export const ludlowHabit = (id: string): Habit => MAKE[id].habit;
export const ludlowFlock = (id: string, count: number, detail = 1): Flock => new Flock(count, ludlowKit(id, detail), MAKE[id].habit);
