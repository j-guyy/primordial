import { clamp, lerp, rng, smooth } from '../core/noise.ts';
import type { Kit, P3 } from '../creature/kit.ts';

/** Small animals of the sea floor. The groups are known from the bay: spiny brachiopods, clams and conulariids among the sponges, branching bryozoans beside them, starfish on the mud. Their exact outlines and every colour are ours. */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

/** A few brachiopods, each a humped shell about half a unit wide that props itself up on long, thin spines. */
export function spinyshells(k: Kit, seed: number): Kit {
  const r = rng(seed), few = k.detail < 0.7; for (let i = 0; i < 4; i++) {
    const a = i * 2.3 + r(), d = i ? 0.27 + r() * 0.08 : 0.02, x = Math.cos(a) * d, z = Math.sin(a) * d, R = 0.15 * (0.75 + r() * 0.5), t0 = r() * TAU, tone = 0.8 + r() * 0.35, c = Math.cos(t0), s = Math.sin(t0), put = (p: P3): P3 => [x + p[0] * c - p[2] * s, p[1], z + p[0] * s + p[2] * c];
    const dome = (u: number, v: number): P3 => { const q = v * TAU, w = Math.sin(u * Math.PI * 0.56), rib = 1 + 0.03 * Math.sin(q * 20) * u, fold = 1 - 0.16 * Math.exp(-((Math.sin(q) + 1) ** 2) * 5) * u; return put([Math.cos(q) * R * 1.15 * w * rib, R * 0.16 + R * 0.95 * Math.cos(u * Math.PI * 0.56) * fold, Math.sin(q) * R * 0.92 * w * rib]); };
    k.surface(few ? 7 : 12, few ? 18 : 34, dome, { color: (u, v) => { const n = 0.82 + 0.18 * Math.sin(u * 30) + 0.06 * Math.sin(v * 126); return mix3([0.56 * n * tone, 0.4 * n * tone, 0.26 * n], [0.72 * n, 0.62 * n, 0.46 * n], u * u); } });
    for (let j = 0; j < (few ? 7 : 16); j++) { const q = j * 2.4 + r(), u = 0.45 + 0.5 * r(), p = dome(u, q / TAU), L = R * (0.9 + r() * 1.1), o: P3 = [p[0] - x, 0, p[2] - z], e = Math.hypot(o[0], o[2]) || 1, end: P3 = [p[0] + (o[0] / e) * L, Math.max(-0.01, p[1] - L * (0.2 + 0.5 * r())), p[2] + (o[2] / e) * L]; k.tube([p, [(p[0] + end[0]) / 2, (p[1] + end[1]) / 2 + L * 0.16, (p[2] + end[2]) / 2], end], (t) => 0.0065 * (1.15 - t), { color: [0.74 * tone, 0.64 * tone, 0.47] }, 4, 3); }
  } return k;
}
/** Clams that stand half sunk in the mud, hinge down, a little open. */
export function clams(k: Kit, seed: number): Kit {
  const r = rng(seed), few = k.detail < 0.7; for (let i = 0; i < 6; i++) {
    const a = i * 2.4 + r() * 0.5, d = 0.1 + 0.13 * Math.sqrt(i), x = Math.cos(a) * d, z = Math.sin(a) * d, R = 0.16 * (0.7 + r() * 0.6), turn = a + (r() - 0.5) * 1.6, c = Math.cos(turn), s = Math.sin(turn), blue = r();
    for (const side of [1, -1]) k.surface(few ? 7 : 12, few ? 14 : 26, (u, v) => { const q = v * TAU, e = u * (1 + 0.12 * Math.sin(q)), X = Math.cos(q) * R * 0.72 * e, Y = R * 0.62 + Math.sin(q) * R * 1.02 * e, W = side * (R * 0.34 * Math.sqrt(Math.max(0, 1 - u ** 2.3)) + R * 0.09 * smooth(0.2, 1.5, Y / R)); return [x + X * c - W * s, Y - R * 0.34, z + X * s + W * c]; }, { color: (u) => { const n = 0.72 + 0.28 * Math.sin(u * 42); return mix3([0.34 * n, 0.3 * n, 0.24 * n], mix3([0.62 * n, 0.5 * n, 0.32 * n], [0.4 * n, 0.43 * n, 0.42 * n], blue), smooth(0.1, 0.8, u)); } });
  } return k;
}
/** Conulariids: steep, four-sided pyramids on their points, with fine bands across each face and a grooved edge. Tentacles are a guess. */
export function conulariids(k: Kit, seed: number): Kit {
  const r = rng(seed), few = k.detail < 0.7; for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + r(), d = i ? 0.1 + r() * 0.1 : 0.02, H = i ? 0.5 + r() * 0.25 : 0.84, lean = 0.1 + r() * 0.22, x = Math.cos(a) * d, z = Math.sin(a) * d, tone = 0.85 + r() * 0.3, at = (t: number): P3 => [x + Math.cos(a) * lean * H * t, H * t - 0.03, z + Math.sin(a) * lean * H * t];
    const side = (t: number, q: number, inner = 1): P3 => { const p = at(t), e = Math.cos(4 * (q - 0.785)), w = (0.014 + 0.105 * H * t ** 0.9) * (1 + 0.15 * e - 0.07 * Math.max(0, e) ** 24) * inner; return [p[0] + Math.cos(q) * w, p[1], p[2] + Math.sin(q) * w]; };
    k.surface(few ? 9 : 34, few ? 16 : 32, (t, v) => { const p = side(t, v * TAU); return [p[0], p[1] + (few ? 0 : 0.004 * Math.sin(t * 110)), p[2]]; }, { color: (t, v) => { const n = few ? 0.9 : 0.8 + 0.2 * Math.sin(t * 110), g = Math.max(0, Math.cos(4 * (v * TAU - 0.785))) ** 16; return mix3(mix3([0.3 * tone, 0.2, 0.12], [0.72 * n * tone, 0.5 * n, 0.3 * n], smooth(0, 0.5, t)), [0.3, 0.19, 0.12], g * 0.5); } });
    k.surface(3, 16, (u, v) => { const p = side(1 - 0.16 * u, v * TAU, 1 - u * 0.95); return p; }, { color: (u) => mix3([0.55, 0.36, 0.23], [0.12, 0.07, 0.05], u) });
    for (let j = 0; j < (few ? 8 : 16); j++) { const q = (j / (few ? 8 : 16)) * TAU, p = side(0.97, q, 0.7), m = side(1, q, 1.1), e = side(1, q, 1.7 + 0.4 * r()), L = H * 0.17; k.tube([p, [m[0], m[1] + L * 0.6, m[2]], [e[0], e[1] + L * (0.6 + 0.5 * r()), e[2]]], (t) => 0.007 * (1.15 - t), { color: [0.88, 0.7, 0.5] }, 5, 3); }
  } return k;
}
/** A bryozoan: a stiff little bush of pale twigs that fork in turn, pricked with the doors of thousands of tiny animals. */
export function twigbush(k: Kit, seed: number): Kit {
  const r = rng(seed), few = k.detail < 0.7, pale: P3 = [0.86, 0.74, 0.58], rose: P3 = [0.62, 0.34, 0.27]; const grow = (p: P3, a: number, out: number, l: number, w: number, n: number): void => { const e: P3 = [p[0] + Math.cos(a) * l * out, p[1] + l * Math.sqrt(1 - out * out), p[2] + Math.sin(a) * l * out], end = n >= (few ? 3 : 4); k.tube([p, [(p[0] + e[0]) / 2, (p[1] + e[1]) / 2 - l * out * 0.1, (p[2] + e[2]) / 2], e], (t) => w * lerp(1, 0.84, t) * (end ? Math.sqrt(clamp((1.03 - t) / 0.2)) : 1) * (few ? 1 : 1 + 0.09 * Math.sin(t * 40)), { color: (t) => mix3(rose, pale, clamp((p[1] + (e[1] - p[1]) * t) * 1.25)) }, few ? 3 : 7, few ? 4 : 6); if (end) return; for (const s of [-1, 1]) grow(e, a + s * (0.55 + r() * 0.5) + (r() - 0.5) * 0.3, clamp(out + 0.1 + (r() - 0.5) * 0.25, 0.1, 0.8), l * (0.8 + r() * 0.15), w * 0.86, n + 1); };
  const turn = r() * TAU; for (let i = 0; i < 3; i++) grow([0, -0.03, 0], turn + i * 2.1, 0.42 + r() * 0.15, 0.25, 0.026, 0); return k;
}
/** A starfish with many slim arms, one unit across, lying at ease as they do in the rock. */
export function starfish(k: Kit, seed: number): Kit {
  const r = rng(seed), few = k.detail < 0.7, N = 24, arms = Array.from({ length: N }, (_, i) => ({ a: (i / N) * TAU + (r() - 0.5) * 0.06, c: (r() - 0.5) * 0.34, l: 0.44 + 0.06 * r() })), top: P3 = [0.66, 0.29, 0.14], rim: P3 = [0.9, 0.62, 0.36];
  for (const { a, c, l } of arms) { const at = (t: number): P3 => { const q = a + c * t * t, d = lerp(0.17, l, t); return [Math.cos(q) * d, 0, Math.sin(q) * d]; }; k.surface(few ? 5 : 16, few ? 4 : 8, (t, v) => { const p = at(t), b = at(t + 0.02), e = Math.hypot(b[0] - p[0], b[2] - p[2]) || 1, q = v * Math.PI, w = (0.026 * (1 - t) ** 0.6 + 0.007) * Math.sqrt(clamp((1.01 - t) / 0.09)), knob = few ? 0 : 0.003 * Math.sin(t * 46) * Math.sin(v * 21); return [p[0] - ((b[2] - p[2]) / e) * Math.cos(q) * w, 0.005 + Math.sin(q) * w * 0.9 + knob, p[2] + ((b[0] - p[0]) / e) * Math.cos(q) * w]; }, { color: (t, v) => mix3(mix3(top, [0.42, 0.15, 0.09], 0.5 + 0.5 * Math.sin(t * 22)), rim, Math.max(Math.abs(v * 2 - 1) ** 4, smooth(0.75, 1, t) * 0.7)) }); }
  k.surface(few ? 5 : 9, few ? 24 : 48, (u, v) => { const q = v * TAU, d = 0.215 * u * (1 + 0.035 * u * u * Math.cos(q * N)); return [Math.cos(q) * d, 0.008 + 0.05 * Math.sqrt(Math.max(0, 1 - u ** 3 * 0.9)) + (few ? 0 : 0.003 * Math.sin(u * 40) * Math.sin(v * 90)), Math.sin(q) * d]; }, { color: (u, v) => mix3(mix3(top, rim, 0.25 + 0.25 * Math.sin(u * 23 + Math.sin(v * 44))), [0.42, 0.15, 0.09], smooth(0.75, 1, u) * 0.5) }); return k;
}
