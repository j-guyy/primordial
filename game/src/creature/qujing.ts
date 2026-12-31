import { clamp, lerp, smooth } from '../core/noise.ts';
import { both, Flock, Kit, type Habit, type P3, type Part } from './kit.ts';

/**
 * The animals of the bay at Qujing, each one unit long with its head towards +z. What is known of each, and what is borrowed from its relatives,
 * is in data/qujing.ts. `act` opens the jaws of those that have any. No fossil here keeps its colour, so every colour is ours.
 */
const X: P3 = [1, 0, 0], Y: P3 = [0, 1, 0], TAU = Math.PI * 2, EYE: P3 = [0.03, 0.028, 0.026], MOUTH: P3 = [0.3, 0.12, 0.1];
export const mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const cut = (k: Kit, n: number) => Math.max(5, Math.round(n * Math.max(0.5, k.detail)));
export const point = (r: number, tip = 0.12) => (t: number) => r * lerp(1, tip, t);
/** An outline through a few points: share of the way back, and the size there. */
export const line = (...p: [number, number][]) => (t: number): number => { for (let i = 1; i < p.length; i++) if (t <= p[i][0] || i === p.length - 1) { const u = clamp((t - p[i - 1][0]) / (p[i][0] - p[i - 1][0])); return lerp(p[i - 1][1], p[i][1], u * u * (3 - 2 * u)); } return 0; };

export interface Shape { tall: (t: number) => number; wide: (t: number) => number; mid: (t: number) => number; /** Where the jaw joint is, as a share of the way back, and how deep the lower jaw is; none if the mouth is underneath. */ jaw?: { at: number; deep: number; open: number }; paint: (t: number, up: number, v: number) => P3; sway: (t: number) => number; nu?: number; nv?: number }
const FROM = 0.5, BACK = 0.9; export const zOf = (t: number) => FROM - BACK * t;
/** A fish's body. The front of its underside is cut away for a lower jaw that hangs from its joint. */
export function trunk(k: Kit, s: Shape): Kit {
  const J = s.jaw, low = (t: number) => (J ? lerp(0.12, 1, smooth(J.at - 0.015, J.at + 0.05, t)) : 1), lip = (t: number) => s.mid(t) - s.tall(t) * 0.12;
  k.surface(cut(k, s.nu ?? 64), cut(k, s.nv ?? 30), (u, v) => { const t = u ** 1.12, a = v * TAU, c = Math.cos(a), r = Math.sqrt(clamp(t / 0.03)); return [Math.sin(a) * s.wide(t) * r, s.mid(t) + c * s.tall(t) * r * (c < 0 ? low(t) : 1), zOf(t)]; }, { color: (u, v) => s.paint(u ** 1.12, Math.cos(v * TAU), v), thin: (u) => 0.05 + 0.15 * u, side: (u) => s.sway(u ** 1.12) });
  if (!J) return k; const hinge: P3 = [0, lip(J.at), zOf(J.at)], o: Partial<Part> = { pivot: hinge, axis: X, act: J.open }, wide = (t: number) => s.wide(t) * 0.965 * Math.sqrt(clamp(t / 0.03)), deep = (t: number) => J.deep * Math.pow(clamp(t / J.at), 0.42) * lerp(1, 0.86, t / J.at);
  k.surface(cut(k, 22), cut(k, 18), (u, v) => { const t = lerp(0.004, J.at + 0.045, u), a = (v - 0.5) * Math.PI; return [Math.sin(a) * wide(t), lip(t) - Math.cos(a) * deep(Math.min(t, J.at)), zOf(t)]; }, { color: (u, v) => s.paint(lerp(0, J.at, u), -Math.cos((v - 0.5) * Math.PI) * 0.8 - 0.1, v), thin: 0.08, ...o });
  k.surface(cut(k, 12), cut(k, 8), (u, v) => { const t = lerp(0.01, J.at + 0.03, u), x = (v - 0.5) * 1.96; return [x * wide(t), lip(t) - 0.002 - deep(Math.min(t, J.at)) * 0.35 * (1 - x * x), zOf(t)]; }, { color: (u) => mix3([0.46, 0.24, 0.2], MOUTH, u), ...o });
  return k.surface(cut(k, 12), cut(k, 8), (u, v) => { const t = lerp(0.008, J.at + 0.05, u), x = (v - 0.5) * 1.94; return [x * wide(t), lip(t) + s.tall(t) * 0.25 * (1 - x * x), zOf(t)]; }, { color: (u) => mix3([0.42, 0.2, 0.17], [0.1, 0.04, 0.04], u) });
}
/** An upright fin with rays on the back (`up` 1) or the belly (-1), from share `a` to share `b` of the way back. */
export function sail(k: Kit, s: Shape, a: number, b: number, high: number, lean: number, up: 1 | -1, tint: P3, spine = 0, horn: P3 = [0.5, 0.45, 0.32]): void {
  const foot = (t: number) => s.mid(t) + up * s.tall(t) * 0.86, tip = (u: number) => high * Math.pow(clamp(1 - u * 0.72), 0.8) * smooth(-0.12, 0.1, u);
  k.surface(cut(k, 22), cut(k, 5), (u, v) => { const t = lerp(a, b, u), h = tip(u) * v; return [0, foot(t) + up * h, zOf(t) - h * lean]; }, { color: (u, v) => mix3(mix3(tint, [tint[0] * 0.55, tint[1] * 0.55, tint[2] * 0.5], Math.pow(Math.abs(Math.cos(u * 38)), 5)), [tint[0] * 1.25, tint[1] * 1.2, tint[2] * 1.1], 0.4 * v), thin: (_, v) => 0.55 + 0.4 * v, side: (u, v) => s.sway(lerp(a, b, u) + high * v * lean * 0.6) });
  if (spine) { const y = foot(a), z = zOf(a); k.tube([[0, y - up * 0.012, z + 0.012], [0, y + up * high * 0.55, z - high * lean * 0.45], [0, y + up * high * 1.12, z - high * lean * 1.25]], point(spine, 0.1), { color: (t) => mix3(horn, [0.75, 0.7, 0.55], t), side: s.sway(a) }, 9, 7); }
}
/** The tail fin. The upper lobe is the longer one, as in other early jawed fish. */
export function tail(k: Kit, s: Shape, up: number, down: number, tint: P3): void {
  const y = s.mid(1), z = zOf(0.965); k.surface(cut(k, 30), cut(k, 7), (u, v) => { const a = lerp(0.95, -1.02, u), L = lerp(up, down, smooth(0.25, 0.8, u)) * (1 - 0.52 * Math.exp(-(((u - 0.5) / 0.2) ** 2))); return [0, y + (0.5 - u) * s.tall(0.965) * 1.7 * (1 - v) + Math.sin(a) * L * v, z - Math.cos(a) * L * v]; },
    { color: (u, v) => mix3(mix3(tint, [tint[0] * 0.5, tint[1] * 0.5, tint[2] * 0.48], Math.pow(Math.abs(Math.cos(u * 52)), 5)), [tint[0] * 1.3, tint[1] * 1.25, tint[2] * 1.15], 0.35 * v), thin: (_, v) => 0.4 + 0.5 * v, side: (_, v) => s.sway(0.97 + 0.12 * v) });
}
/** A pair of fins low on the sides. They scull a little. */
export function pair(k: Kit, s: Shape, at: number, out: number, long: number, tint: P3, spine = 0, height = -0.55, lag = 0): void {
  both((q) => {
    const x = s.wide(at) * 0.84, y = s.mid(at) + s.tall(at) * height, z = zOf(at), o: Partial<Part> = { pivot: [q * x, y, z], axis: [0.35, q * 0.9, 0], swing: 0.16, lag: lag + (q > 0 ? 0 : 0.5), side: s.sway(at) };
    k.surface(cut(k, 9), cut(k, 12), (u, v) => { const w = long * lerp(0.42, 1, Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.5)) * Math.sqrt(clamp(1.02 - u ** 3)), b = v * w; return [q * (x + u * out), y - u * out * 0.42 - 0.004 * Math.sin(v * Math.PI), z + 0.012 - u * out * 0.55 - b]; }, { color: (u, v) => mix3(mix3(tint, [tint[0] * 0.55, tint[1] * 0.55, tint[2] * 0.5], Math.pow(Math.abs(Math.cos(v * 24)), 5) * smooth(0.15, 0.5, u)), [tint[0] * 1.3, tint[1] * 1.25, tint[2] * 1.1], 0.4 * u), thin: (u) => 0.25 + 0.6 * u, ...o });
    if (spine) k.tube([[q * x * 0.9, y, z + 0.016], [q * (x + out * 0.6), y - out * 0.27, z - out * 0.28], [q * (x + out * 1.15), y - out * 0.5, z - out * 0.72]], point(spine, 0.1), { color: [0.62, 0.56, 0.42], ...o }, 8, 6);
  });
}
export function eyes(k: Kit, x: number, y: number, z: number, r: number, ring: P3): void { both((q) => { k.ball([q * x, y, z], [r * 0.7, r, r], { color: EYE }, 9, 12); k.surface(4, cut(k, 16), (u, v) => { const a = v * TAU, R = r * lerp(0.94, 1.42, u); return [q * (x + r * (0.36 - 0.42 * u)), y + Math.sin(a) * R, z + Math.cos(a) * R]; }, { color: (u) => mix3([ring[0] * 1.25, ring[1] * 1.2, ring[2]], ring, u) }); }); }
/** Seams between plates of bone, drawn as thin dark lines where any of these runs through zero. */
export const seam = (...d: number[]) => { let m = 0; for (const x of d) m = Math.max(m, Math.exp(-((x / 0.006) ** 2))); return m; };
/** Rows of scales, slanted as they are on early bony fish. */
export const scales = (t: number, v: number, n: number, m: number) => { const a = t * n + v * m, b = v * m * 2; return Math.pow(Math.abs(Math.cos(a * Math.PI)), 9) * 0.75 + Math.pow(Math.abs(Math.cos(b * Math.PI)), 12) * 0.4; };

/** Entelognathus: head and shoulders in bone, real jaws, a groove along each side, and a scaly rear half with a spine before the back and the anal fin. */
function entelognathus(k: Kit): Kit {
  const top: P3 = [0.17, 0.24, 0.17], side: P3 = [0.46, 0.43, 0.25], belly: P3 = [0.74, 0.68, 0.5], bone: P3 = [0.36, 0.35, 0.21], END = 0.46;
  const s: Shape = {
    tall: line([0, 0.03], [0.08, 0.072], [0.3, 0.122], [0.5, 0.108], [0.8, 0.047], [1, 0.024]), wide: line([0, 0.052], [0.08, 0.094], [0.3, 0.118], [0.5, 0.086], [0.8, 0.03], [1, 0.011]), mid: line([0, -0.012], [0.3, 0.004], [1, 0.026]), jaw: { at: 0.17, deep: 0.05, open: 0.62 }, nu: 84, nv: 40,
    sway: (t) => 0.095 * smooth(0.42, 1.05, t) ** 1.6,
    paint: (t, up, v) => {
      const plated = t < END, lat = Math.abs(v - 0.5) * 2; // 1 on the back, 0 on the belly
      let c = mix3(mix3(belly, plated ? bone : side, smooth(-0.85, -0.1, up)), top, smooth(0, 0.8, up)); const blot = Math.sin(t * 41 + lat * 9) * Math.sin(t * 17 - lat * 23); c = mix3(c, [0.2, 0.2, 0.12], 0.32 * smooth(0.25, 0.8, blot) * smooth(-0.3, 0.3, up));
      if (plated) { const q = t + 0.02 * Math.sin(lat * 7); c = mix3(c, [0.09, 0.09, 0.055], 0.8 * seam(q - 0.245, q - END + 0.008, (q - 0.13) * (lat > 0.55 ? 1 : 9), (lat - 0.62) * 0.35, (lat - 0.9) * (q < 0.24 ? 0.3 : 9), (lat - 0.36) * (q > 0.25 ? 0.4 : 9), (q - 0.35) * (lat < 0.62 && lat > 0.36 ? 1 : 9))); }
      else c = mix3(c, [0.12, 0.12, 0.075], 0.55 * scales(t, v, 46, 11) * smooth(END, END + 0.03, t));
      return mix3(c, [0.07, 0.075, 0.05], 0.75 * Math.exp(-(((lat - 0.55 - 0.05 * Math.sin(t * 5)) / 0.016) ** 2)) * smooth(0.05, 0.12, t) * smooth(0.95, 0.8, t)); // the groove that feels the water
    },
  };
  trunk(k, s); eyes(k, s.wide(0.115) * 0.86, 0.036, zOf(0.115), 0.021, [0.5, 0.42, 0.2]); sail(k, s, 0.62, 0.8, 0.085, 0.75, 1, [0.4, 0.38, 0.22], 0.0075); sail(k, s, 0.7, 0.84, 0.07, 0.8, -1, [0.52, 0.47, 0.3], 0.0065); tail(k, s, 0.17, 0.105, [0.4, 0.38, 0.22]); pair(k, s, 0.43, 0.105, 0.085, [0.44, 0.41, 0.24], 0.007); pair(k, s, 0.66, 0.05, 0.05, [0.5, 0.46, 0.3], 0, -0.8, 1); return k;
}
/** Megamastax: a long, narrow skull with a hooked snout, small eyes and fangs that stand on cushions. Its tail and fins follow other early bony fish. */
function megamastax(k: Kit): Kit {
  const top: P3 = [0.075, 0.11, 0.095], side: P3 = [0.21, 0.24, 0.19], belly: P3 = [0.56, 0.55, 0.43];
  const s: Shape = {
    tall: line([0, 0.026], [0.05, 0.043], [0.22, 0.078], [0.42, 0.097], [0.75, 0.053], [1, 0.022]), wide: line([0, 0.024], [0.05, 0.036], [0.22, 0.06], [0.42, 0.066], [0.75, 0.032], [1, 0.009]), mid: line([0, -0.004], [0.05, 0], [0.42, 0.004], [1, 0.018]), jaw: { at: 0.215, deep: 0.036, open: 0.72 }, nu: 110, nv: 42,
    sway: (t) => 0.1 * smooth(0.3, 1.05, t) ** 1.5,
    paint: (t, up, v) => { const lat = Math.abs(v - 0.5) * 2; let c = mix3(mix3(belly, side, smooth(-0.8, 0, up)), top, smooth(0, 0.7, up)); const bar = Math.sin(t * 44 + 2.2 * Math.sin(lat * 6)) * 0.5 + 0.5; c = mix3(c, [0.05, 0.07, 0.06], 0.45 * smooth(0.55, 0.95, bar) * smooth(-0.4, 0.2, up) * smooth(0.22, 0.32, t));
      return mix3(c, [0.035, 0.045, 0.04], t < 0.25 ? 0.7 * seam(t - 0.235 + 0.02 * lat, (t - 0.14) * (lat > 0.6 ? 1 : 9), (lat - 0.7) * 0.4) + 0.2 * Math.abs(Math.sin(t * 300) * Math.sin(v * 160)) : 0.62 * scales(t, v, 62, 13)); },
  };
  trunk(k, s); eyes(k, s.wide(0.075) * 0.9, 0.022, zOf(0.075), 0.0088, [0.45, 0.4, 0.2]);
  k.tube([[0, 0.012, 0.485], [0, 0.004, 0.507], [0, -0.016, 0.508]], point(0.02, 0.45), { color: side }, 7, 9); // the hook of the snout
  const lip = (t: number) => s.mid(t) - s.tall(t) * 0.12, hinge: P3 = [0, lip(0.215), zOf(0.215)];
  both((q) => { for (let i = 0; i < 11; i++) { const t = 0.012 + i * 0.0165, big = i % 3 === 0 ? 1.5 : 0.85, w = s.wide(t) * 0.8, z = zOf(t), y = lip(t); k.tube([[q * w, y + 0.004, z], [q * w * 0.95, y - 0.013 * big, z - 0.002], [q * w * 0.86, y - 0.023 * big, z - 0.008]], point(0.0042 * big, 0.08), { color: [0.86, 0.82, 0.68] }, 4, 5); k.tube([[q * w * 0.92, y - 0.004, z - 0.008], [q * w * 0.88, y + 0.013 * big, z - 0.01], [q * w * 0.78, y + 0.022 * big, z - 0.015]], point(0.0042 * big, 0.08), { color: [0.86, 0.82, 0.68], pivot: hinge, axis: X, act: 0.72 }, 4, 5); } });
  sail(k, s, 0.4, 0.55, 0.07, 0.85, 1, [0.14, 0.17, 0.14], 0.0055); sail(k, s, 0.68, 0.82, 0.072, 0.9, 1, [0.14, 0.17, 0.14], 0.005); sail(k, s, 0.72, 0.85, 0.062, 0.9, -1, [0.3, 0.31, 0.24], 0.0045); tail(k, s, 0.165, 0.12, [0.15, 0.18, 0.15]); pair(k, s, 0.27, 0.095, 0.06, [0.2, 0.22, 0.17], 0.005); pair(k, s, 0.6, 0.055, 0.05, [0.26, 0.28, 0.22], 0.003, -0.8, 1); return k;
}
/** Guiyu: a deep-chested bony fish in thick scales, with a great spine on its back and more at its chest and hips. */
function guiyu(k: Kit): Kit {
  const top: P3 = [0.24, 0.17, 0.1], side: P3 = [0.56, 0.41, 0.2], belly: P3 = [0.8, 0.7, 0.48];
  const s: Shape = {
    tall: line([0, 0.03], [0.08, 0.07], [0.33, 0.128], [0.5, 0.118], [0.8, 0.05], [1, 0.024]), wide: line([0, 0.03], [0.08, 0.05], [0.33, 0.072], [0.5, 0.062], [0.8, 0.028], [1, 0.01]), mid: line([0, -0.01], [0.33, 0.012], [1, 0.022]), jaw: { at: 0.15, deep: 0.04, open: 0.65 }, nu: 80, nv: 36,
    sway: (t) => 0.1 * smooth(0.36, 1.05, t) ** 1.5,
    paint: (t, up, v) => { const lat = Math.abs(v - 0.5) * 2, c = mix3(mix3(belly, side, smooth(-0.8, -0.05, up)), top, smooth(0.1, 0.85, up)); return mix3(mix3(c, [0.16, 0.1, 0.05], 0.4 * smooth(0.3, 0.9, Math.sin(t * 27 + lat * 5))  * smooth(-0.2, 0.4, up)), [0.1, 0.07, 0.035], t < 0.22 ? 0.75 * seam(t - 0.2 + 0.015 * lat, (lat - 0.62) * 0.4, (t - 0.11) * (lat > 0.6 ? 1 : 9)) : 0.66 * scales(t, v, 40, 10)); },
  };
  trunk(k, s); eyes(k, s.wide(0.09) * 0.92, 0.034, zOf(0.09), 0.019, [0.7, 0.55, 0.2]); sail(k, s, 0.36, 0.52, 0.12, 0.85, 1, [0.5, 0.36, 0.18], 0.011, [0.6, 0.48, 0.28]); sail(k, s, 0.68, 0.82, 0.075, 0.85, 1, [0.5, 0.36, 0.18], 0.007); sail(k, s, 0.7, 0.84, 0.075, 0.85, -1, [0.62, 0.48, 0.26], 0.007); tail(k, s, 0.17, 0.12, [0.52, 0.38, 0.19]); pair(k, s, 0.27, 0.11, 0.06, [0.58, 0.44, 0.22], 0.0095); pair(k, s, 0.58, 0.07, 0.05, [0.62, 0.48, 0.26], 0.0075, -0.82, 1); return k;
}
/** Qilinyu: a long, flat-bottomed box of bone with its mouth and nostrils underneath. Only the box is known; the rear follows Entelognathus. */
function qilinyu(k: Kit): Kit {
  const top: P3 = [0.27, 0.2, 0.13], side: P3 = [0.5, 0.4, 0.27], belly: P3 = [0.78, 0.7, 0.55], END = 0.56;
  const s: Shape = {
    tall: line([0, 0.018], [0.1, 0.06], [0.35, 0.092], [0.55, 0.08], [0.82, 0.036], [1, 0.02]), wide: line([0, 0.05], [0.1, 0.098], [0.35, 0.122], [0.55, 0.095], [0.82, 0.03], [1, 0.01]), mid: line([0, -0.012], [0.35, 0.02], [1, 0.012]), nu: 72, nv: 34, sway: (t) => 0.09 * smooth(0.5, 1.05, t) ** 1.5,
    paint: (t, up, v) => { const lat = Math.abs(v - 0.5) * 2; let c = mix3(mix3(belly, side, smooth(-0.75, 0, up)), top, smooth(0.05, 0.8, up)); c = mix3(c, [0.62, 0.5, 0.32], 0.4 * smooth(0.5, 0.95, Math.sin(t * 60 + Math.sin(lat * 25)) * Math.sin(lat * 38)) * smooth(0, 0.4, up)); if (up < -0.6 && t < 0.13 && t > 0.09) c = mix3(c, MOUTH, smooth(-0.6, -0.8, up));
      return mix3(c, [0.12, 0.085, 0.055], t < END ? 0.75 * seam(t - 0.27 + 0.03 * lat, t - END + 0.008, (lat - 0.6) * 0.35, (t - 0.4) * (lat > 0.6 ? 1 : 9)) : 0.55 * scales(t, v, 44, 10)); },
  };
  trunk(k, s); eyes(k, s.wide(0.1) * 0.82, 0.03, zOf(0.1), 0.016, [0.5, 0.42, 0.24]); both((q) => k.ball([q * 0.03, -0.03, zOf(0.05)], [0.007, 0.006, 0.01], { color: [0.14, 0.08, 0.06] }, 5, 7)); sail(k, s, 0.66, 0.82, 0.07, 0.8, 1, [0.4, 0.31, 0.2], 0.006); tail(k, s, 0.15, 0.08, [0.4, 0.31, 0.2]); pair(k, s, 0.46, 0.12, 0.1, [0.46, 0.36, 0.23], 0.006, -0.7); return k;
}
/**
 * Dunyu: no jaws, and a flat shield of bone drawn out into a horn at each rear corner. The shield follows the measurements of Dunyu longiforus
 * (doi.org/10.7717/peerj.18760): 8.5 cm long, 7.8 cm wide, eyes 1 cm long that look up, and a long slit between them that led water to the gills.
 * Everything behind the shield is borrowed from Tujiaaspis (doi.org/10.1038/s41586-022-04897-6): long fins along both sides, three on the back.
 */
function dunyu(k: Kit): Kit {
  const top: P3 = [0.24, 0.215, 0.15], pale: P3 = [0.6, 0.53, 0.37], rim: P3 = [0.44, 0.39, 0.27], belly: P3 = [0.78, 0.71, 0.55], FRONT = 0.5, SHIELD = 0.33, EYEZ = FRONT - 0.14, EYEX = 0.088;
  const half = (z: number) => { const t = clamp((FRONT - z) / 0.27); return 0.195 * Math.pow(Math.max(0, 1 - (1 - t) ** 2.15), 0.56); }, rise = (z: number) => 0.088 * Math.pow(clamp((FRONT - z) / SHIELD), 0.62), roof = (x: number, z: number) => { const m = clamp(Math.abs(x) / (half(z) + 1e-4)); return -0.022 + rise(z) * (1 - m ** 2.3) + 0.012 * Math.exp(-(((Math.abs(x) - EYEX) / 0.034) ** 2) - ((z - EYEZ) / 0.05) ** 2); };
  const slit = (x: number, z: number) => Math.exp(-((x / 0.0062) ** 4)) * smooth(FRONT - 0.028, FRONT - 0.036, z) * smooth(FRONT - 0.19, FRONT - 0.182, z), lip = (x: number, z: number) => Math.exp(-(((Math.abs(x) - 0.012) / 0.005) ** 2)) * smooth(FRONT - 0.02, FRONT - 0.036, z) * smooth(FRONT - 0.2, FRONT - 0.182, z);
  // Lines that feel the water run back beside the eyes, with side branches, and meet in a U behind them.
  const lines = (x: number, z: number) => { const a = Math.abs(x), b = FRONT - z; return Math.max(Math.exp(-(((a - 0.125 - 0.02 * Math.sin(b * 16)) / 0.0035) ** 2)) * smooth(0.09, 0.12, b), Math.exp(-(((a - 0.045) / 0.0035) ** 2)) * smooth(0.19, 0.21, b), ...[0.2, 0.245, 0.29].map((q) => Math.exp(-(((b - q - (a - 0.12) * 0.25) / 0.0035) ** 2)) * smooth(0.12, 0.13, a)), Math.exp(-(((b - 0.255) / 0.0035) ** 2)) * smooth(0.13, 0.12, a) * smooth(0.04, 0.05, a)); };
  const studs = (x: number, z: number) => Math.pow(Math.abs(Math.sin(x * 210 + 2 * Math.sin(z * 90)) * Math.sin(z * 200 + 2 * Math.sin(x * 95))), 0.6);
  const paint = (x: number, z: number): P3 => { const m = clamp(Math.abs(x) / (half(z) + 1e-4)), blot = Math.sin(x * 47 + Math.sin(z * 31) * 1.6) * Math.sin(z * 53 + Math.sin(x * 37) * 1.8); let c = mix3(mix3(top, pale, 0.75 * smooth(0.2, 0.75, blot)), rim, 0.6 * smooth(0.75, 1, m)); c = mix3(c, [c[0] * 0.6, c[1] * 0.6, c[2] * 0.58], 0.55 * (1 - studs(x, z))); c = mix3(c, [0.09, 0.08, 0.055], 0.65 * lines(x, z)); c = mix3(c, [0.66, 0.6, 0.45], 0.7 * lip(x, z)); return mix3(c, [0.05, 0.035, 0.03], slit(x, z)); };
  const zAt = (u: number) => FRONT - 0.0004 - (SHIELD + 0.012) * u ** 1.6;
  k.surface(cut(k, 74), cut(k, 78), (u, v) => { const z = zAt(u), x = (Math.sin((v - 0.5) * 2.9) / Math.sin(1.45)) * half(z); return [x, roof(x, z) - 0.014 * slit(x, z) + 0.004 * lip(x, z), z]; }, { color: (u, v) => { const z = zAt(u); return paint((Math.sin((v - 0.5) * 2.9) / Math.sin(1.45)) * half(z), z); }, thin: 0.02 });
  // Underneath: a flat rim, the mouth far forward, and two rows of openings for the gills.
  k.surface(cut(k, 40), cut(k, 40), (u, v) => { const z = zAt(u), x = (v - 0.5) * 2 * half(z); return [x, -0.022 - 0.01 * Math.sqrt(clamp(1 - (x / (half(z) + 1e-4)) ** 2)) * smooth(0, 0.3, u), z]; }, { color: (u, v) => { const z = zAt(u), x = Math.abs(v - 0.5) * 2 * half(z), b = FRONT - z, gill = Math.pow(Math.abs(Math.cos((b - 0.13) * Math.PI / 0.03)), 14) * smooth(0.012, 0.004, Math.abs(x - 0.1 + (b - 0.13) * 0.12)) * smooth(0.12, 0.13, b) * smooth(0.31, 0.3, b), mouth = Math.exp(-(((b - 0.07 - x * 0.5) / 0.011) ** 4)) * smooth(0.055, 0.045, x); return mix3(belly, MOUTH, clamp(gill + mouth)); }, thin: 0.05 });
  both((q) => {
    k.tube([[q * 0.155, -0.006, FRONT - SHIELD + 0.1], [q * 0.172, -0.007, FRONT - SHIELD + 0.03], [q * 0.183, -0.01, FRONT - SHIELD - 0.04], [q * 0.178, -0.013, FRONT - 0.43]], (t) => 0.03 * (1 - t) ** 0.7 + 0.0012, { color: (t, v) => mix3(mix3(paint(q * 0.17, FRONT - 0.23 - t * 0.12 + 0.02 * Math.sin(v * TAU)), rim, 0.5), [0.72, 0.66, 0.5], smooth(0.5, 1, t)) }, 18, 9, 0.6);
    const y = roof(EYEX, EYEZ); k.ball([q * EYEX, y - 0.001, EYEZ], [0.016, 0.0125, 0.023], { color: EYE }, 10, 14); k.surface(5, cut(k, 26), (u, v) => { const a = v * TAU, r = lerp(0.95, 1.5, u), x = q * EYEX + Math.cos(a) * 0.0165 * r, z = EYEZ + Math.sin(a) * 0.0235 * r; return [x, Math.max(roof(x, z), y - 0.006) + 0.006 * (1 - u ** 2), z]; }, { color: (u) => mix3([0.7, 0.6, 0.36], rim, u) });
  });
  // The body: flat below, narrowing to the tail, in rows of small scales.
  const START = FRONT - SHIELD + 0.08, END = -0.36, s: Shape = { tall: (t) => lerp(0.044, 0.016, t ** 1.1), wide: (t) => lerp(0.13, 0.009, smooth(-0.05, 1, t ** 0.85)), mid: (t) => lerp(0.012, 0.008, t), sway: (t) => 0.115 * t ** 1.5, paint: () => top }, zed = (t: number) => lerp(START, END, t);
  k.surface(cut(k, 60), cut(k, 32), (u, v) => { const a = v * TAU, c = Math.cos(a); return [Math.sin(a) * s.wide(u), s.mid(u) + (c > 0 ? c : c * 0.62) * s.tall(u), zed(u)]; }, { color: (u, v) => { const up = Math.cos(v * TAU), bar = smooth(0.2, 0.8, Math.sin(u * 24 + Math.sin(v * 12) * 0.8)); return mix3(mix3(mix3(belly, rim, smooth(-0.6, 0, up)), mix3(top, pale, 0.55 * bar), smooth(0, 0.5, up)), [0.1, 0.09, 0.06], 0.5 * scales(u, v, 40, 9)); }, thin: 0.24, side: (u) => s.sway(u) });
  const fin: P3 = [0.46, 0.4, 0.27], rays = (u: number, v: number, n: number): P3 => mix3(mix3(fin, [0.2, 0.17, 0.11], 0.7 * Math.pow(Math.abs(Math.cos(u * n)), 5)), [0.7, 0.62, 0.44], 0.45 * v), web = (_: number, v: number) => 0.4 + 0.4 * v;
  // Long fins low along both sides: they ride the water like the edge of a wing.
  both((q) => k.surface(cut(k, 44), cut(k, 6), (u, v) => { const t = lerp(0.1, 0.9, u), out = 0.062 * Math.pow(Math.sin(Math.PI * clamp(0.1 + u * 0.88)), 0.7) * v; return [q * (s.wide(t) * 0.94 + out), s.mid(t) - s.tall(t) * 0.34 - out * 0.3, zed(t) - out * 0.55]; }, { color: (u, v) => rays(u, v, 74), thin: web, side: (u) => s.sway(lerp(0.1, 0.9, u)), lift: (_, v) => 0.012 * v }));
  for (const [a, b, high] of [[0.13, 0.35, 0.052], [0.29, 0.5, 0.058], [0.62, 0.84, 0.045]]) k.surface(cut(k, 20), cut(k, 5), (u, v) => { const t = lerp(a, b, u), h = high * Math.min(1, u * 3.2) * (1 - 0.75 * smooth(0.3, 1, u)) * v; return [0, s.mid(t) + s.tall(t) * 0.9 + h, zed(t) - h * 1.1]; }, { color: (u, v) => rays(u, v, 34), thin: web, side: (u, v) => s.sway(lerp(a, b, u) + v * 0.04) });
  k.surface(cut(k, 30), cut(k, 7), (u, v) => { const a = lerp(0.8, -0.95, u), L = lerp(0.12, 0.145, u) * (1 - 0.3 * Math.exp(-(((u - 0.45) / 0.2) ** 2))); return [0, s.mid(1) + (0.5 - u) * 0.03 * (1 - v) + Math.sin(a) * L * v, END + 0.012 - Math.cos(a) * L * v]; }, { color: (u, v) => rays(u, v, 26), thin: web, side: (_, v) => s.sway(1 + 0.14 * v) });
  return k;
}
/** A small spiny fish. Those of Qujing have not been described, so this one follows the group. */
function spinyfish(k: Kit): Kit {
  const s: Shape = {
    tall: line([0, 0.02], [0.1, 0.056], [0.35, 0.085], [0.7, 0.05], [1, 0.02]), wide: line([0, 0.018], [0.1, 0.036], [0.35, 0.047], [0.7, 0.026], [1, 0.008]), mid: line([0, 0], [0.4, 0], [1, 0.016]), jaw: { at: 0.1, deep: 0.026, open: 0.5 }, nu: 44, nv: 22, sway: (t) => 0.1 * smooth(0.25, 1.05, t) ** 1.4,
    paint: (t, up, v) => { const lat = Math.abs(v - 0.5) * 2, c = mix3(mix3([0.86, 0.86, 0.76], [0.6, 0.66, 0.58], smooth(-0.6, 0.05, up)), [0.16, 0.26, 0.24], smooth(0.05, 0.7, up)); return mix3(mix3(c, [0.12, 0.2, 0.19], 0.7 * Math.exp(-(((lat - 0.55) / 0.05) ** 2))), [0.2, 0.22, 0.2], t < 0.16 ? 0 : 0.28 * scales(t, v, 60, 9)); },
  };
  const fin: P3 = [0.5, 0.52, 0.42]; trunk(k, s); eyes(k, s.wide(0.055) * 0.9, 0.018, zOf(0.055), 0.022, [0.75, 0.72, 0.5]); sail(k, s, 0.36, 0.48, 0.1, 0.8, 1, fin, 0.0085); sail(k, s, 0.68, 0.8, 0.085, 0.85, 1, fin, 0.0075); sail(k, s, 0.7, 0.82, 0.08, 0.85, -1, fin, 0.0075); tail(k, s, 0.18, 0.1, fin); pair(k, s, 0.22, 0.09, 0.05, fin, 0.0085); pair(k, s, 0.56, 0.05, 0.035, fin, 0.007, -0.85, 1); return k;
}
/** A plain trilobite, as no kind has been named with certainty here. It can roll up, as many of its time could. */
function trilobite(k: Kit): Kit {
  const dark: P3 = [0.11, 0.1, 0.07], brown: P3 = [0.34, 0.29, 0.18], pale: P3 = [0.56, 0.47, 0.3], RINGS = 11, head = 0.2, rear = -0.24;
  const wide = (z: number) => (z > head ? 0.3 * Math.sqrt(Math.max(0, 1 - ((z - head) / 0.3) ** 2.2)) : z > rear ? lerp(0.285, 0.23, (head - z) / (head - rear)) : 0.23 * Math.sqrt(Math.max(0, 1 - ((rear - z) / 0.26) ** 2))), axis = (z: number) => lerp(0.1, 0.045, clamp((0.4 - z) / 0.85));
  const high = (x: number, z: number) => { const w = wide(z) + 1e-3, a = Math.min(1, Math.abs(x) / w), m = Math.abs(x) / axis(z), ring = z < head && z > rear ? Math.abs(Math.sin(((head - z) / (head - rear)) * RINGS * Math.PI)) : 0.55; return (0.1 * Math.sqrt(Math.max(0, 1 - a ** 2.8)) * (0.5 + 1.7 * w) + 0.034 * Math.sqrt(Math.max(0, 1 - m * m)) + 0.011 * ring * (1 - a)) * smooth(-0.502, -0.44, z) * Math.sqrt(clamp((0.502 - z) / 0.1)); };
  k.surface(cut(k, 84), cut(k, 34), (u, v) => { const z = lerp(0.4995, -0.499, u), x = (v - 0.5) * 2 * wide(z); return [x, high(x, z), z]; }, { color: (u, v) => { const z = lerp(0.4995, -0.499, u), a = Math.abs(v - 0.5) * 2, m = (a * wide(z)) / axis(z), groove = Math.exp(-(((m - 1.05) / 0.17) ** 2)), ring = z < head && z > rear ? Math.pow(Math.abs(Math.cos(((head - z) / (head - rear)) * RINGS * Math.PI)), 7) : 0; return mix3(mix3(brown, pale, 0.55 * smooth(0.55, 1, a) + 0.25 * Math.sin(z * 23) ** 2), dark, clamp(0.55 * groove + 0.65 * ring)); }, thin: 0.05 });
  k.surface(cut(k, 24), 6, (u, v) => { const z = lerp(0.48, -0.48, u); return [(v - 0.5) * 1.9 * wide(z), -0.004, z]; }, { color: [0.36, 0.28, 0.2] });
  both((s) => {
    k.ball([s * 0.15, 0.108, 0.3], [0.03, 0.03, 0.042], { color: (u, v) => mix3(EYE, [0.2, 0.16, 0.1], 0.5 + 0.5 * Math.sin(u * 40) * Math.sin(v * 50)) }, 8, 10); const f: P3 = [s * 0.05, 0, 0.45]; k.tube([f, [s * 0.12, 0.004, 0.62], [s * 0.24, 0, 0.74]], point(0.008, 0.2), { color: brown, pivot: f, axis: Y, swing: s * 0.2 }, 10, 5);
    for (let i = 0; i < 13; i++) { const t = i / 12, z = 0.3 - i * 0.055, w = lerp(0.07, 0.035, t), L = lerp(0.22, 0.1, t), hip: P3 = [s * w, -0.005, z]; k.tube([hip, [s * (w + L * 0.6), -0.012, z], [s * (w + L), -0.075 * lerp(1, 0.6, t), z - 0.01]], point(0.0105, 0.4), { color: [0.46, 0.36, 0.24], pivot: hip, axis: Y, swing: s * 0.3, lag: i * 0.7 + (s > 0 ? 0 : Math.PI) }, 5, 4); }
  }); return k;
}
/** Two ribbed valves, standing on their hinge. */
function brachiopod(k: Kit): Kit {
  both((s) => k.surface(cut(k, 16), cut(k, 40), (u, v) => { const a = v * TAU, r = u, rib = 1 + 0.03 * Math.cos(a * 22) * u; return [s * (0.006 + 0.16 * Math.sqrt(Math.max(0, 1 - r ** 2.4))) * rib, 0.02 + 0.46 * Math.sin(a) * r * rib + 0.08 * r, 0.5 * Math.cos(a) * r * rib]; }, { color: (u, v) => { const g = 0.74 + 0.26 * Math.cos(v * TAU * 22) * u - 0.22 * Math.pow(Math.abs(Math.sin(u * 13)), 8); return [0.56 * g, 0.5 * g, 0.37 * g]; }, thin: 0.12, pivot: [0, -0.44, 0], axis: [0, 0, 1], act: s * -0.16 })); return k;
}
/** A seed shrimp: two bean-shaped valves that meet along a straight hinge on top and gape a little below, with two pairs of feelers in front, a few legs and a dark eye showing through each valve. */
function mite(k: Kit): Kit {
  const warm: P3 = [0.86, 0.4, 0.09], pale: P3 = [0.95, 0.68, 0.3], limb: P3 = [0.92, 0.74, 0.46];
  // `u` runs from the front to the back of a valve, `v` from the hinge down to the free edge.
  const back = (u: number) => 0.27 * Math.pow(Math.sin(Math.PI * clamp(0.04 + 0.92 * u)), 0.42), belly = (u: number) => -0.3 * Math.pow(Math.sin(Math.PI * clamp(0.03 + 0.94 * u)), 0.55) * (1 + 0.12 * u);
  k.ball([0, -0.03, 0], [0.13, 0.2, 0.38], { color: [0.7, 0.36, 0.16], thin: 0.5 }, 8, 9);
  both((s) => {
    k.surface(cut(k, 18), cut(k, 16), (u, v) => { const z = 0.48 * Math.cos(Math.PI * u), top = back(u), low = belly(u), round = Math.sqrt(Math.sin(Math.PI * clamp(0.02 + 0.98 * u))), w = (0.235 * Math.pow(Math.max(0, Math.sin(Math.PI * 0.95 * v)), 0.62) + 0.03 * v) * round; return [s * w, lerp(top, low, v), z]; }, { color: (u, v) => { const net = Math.pow(Math.abs(Math.sin(u * 40 + Math.sin(v * 17)) * Math.sin(v * 26 + Math.sin(u * 21))), 0.4); return mix3(mix3(warm, pale, 0.1 + 0.45 * v), [0.55, 0.28, 0.1], 0.3 * (1 - net) + 0.35 * smooth(0.93, 1, v)); }, thin: 0.7 });
    k.ball([s * 0.2, 0.1, 0.24], [0.035, 0.05, 0.05], { color: EYE }, 6, 7);
    const f: P3 = [s * 0.05, 0.0, 0.42], g: P3 = [s * 0.06, -0.12, 0.38]; k.tube([f, [s * 0.1, 0.1, 0.58], [s * 0.16, 0.06, 0.74], [s * 0.2, -0.06, 0.84]], point(0.026, 0.15), { color: limb, thin: 0.6, pivot: f, axis: X, swing: 0.5, lag: s }, 7, 5);
    k.tube([g, [s * 0.15, -0.16, 0.56], [s * 0.22, -0.3, 0.68], [s * 0.24, -0.4, 0.66]], point(0.03, 0.15), { color: limb, thin: 0.6, pivot: g, axis: X, swing: 0.6, lag: s + 1.4 }, 7, 5);
    for (const [i, z] of [0.16, 0.0, -0.17].entries()) { const h: P3 = [s * 0.045, -0.2, z]; k.tube([h, [s * 0.08, -0.33, z + 0.05], [s * 0.1, -0.43, z - 0.03]], point(0.022, 0.2), { color: limb, thin: 0.6, pivot: h, axis: X, swing: 0.4, lag: i * 0.9 + s }, 5, 4); }
  }); return k;
}

const MAKE: Record<string, { build: (k: Kit) => Kit; habit: Habit }> = {
  entelognathus: { build: entelognathus, habit: { wave: 4.4, roughness: 0.4, coat: 0.6 } }, megamastax: { build: megamastax, habit: { wave: 4.8, roughness: 0.4, coat: 0.65 } }, guiyu: { build: guiyu, habit: { wave: 4.6, roughness: 0.34, coat: 0.8 } }, qilinyu: { build: qilinyu, habit: { wave: 4, roughness: 0.48, coat: 0.4 } },
  dunyu: { build: dunyu, habit: { wave: 5.4, roughness: 0.5, coat: 0.4 } }, spinyfish: { build: spinyfish, habit: { wave: 5, roughness: 0.26, coat: 0.9 } }, kuantitrilobite: { build: trilobite, habit: { gait: 'walk', roughness: 0.45, coat: 0.5, curl: { hinge: 0.02, turn: 5.3, back: 0.12 } } }, kuantibrachiopod: { build: brachiopod, habit: { roughness: 0.6, coat: 0.3 } }, seedshrimp: { build: mite, habit: { roughness: 0.3, coat: 0.8 } },
};
export function qujingFlock(id: string, count: number, detail = 1): Flock { const m = MAKE[id]; return new Flock(count, m.build(new Kit(detail)), m.habit); }
