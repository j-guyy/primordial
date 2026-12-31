import { clamp, lerp, smooth } from '../core/noise.ts';
import { drepanoistodus, SWIM as EEL } from './conodonts.ts';
import { aegirocassis } from './faraway.ts';
import { both, Flock, Kit, type Habit, type P3, type Part } from './kit.ts';

/**
 * The animals of the Fezouata Shale, each one unit long with its head towards +z. Counts of segments, flaps, limbs and arms follow the
 * fossils where they are known; what is guessed is said in data/fezouata.ts. No fossil here keeps its colour, so every colour is ours.
 */
const X: P3 = [1, 0, 0], Y: P3 = [0, 1, 0], Z: P3 = [0, 0, 1], TAU = Math.PI * 2, EYE: P3 = [0.03, 0.025, 0.03];
const mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const point = (r: number, tip = 0.15) => (t: number) => r * lerp(1, tip, t);
const cut = (k: Kit, n: number) => Math.max(6, Math.round(n * Math.max(0.5, k.detail)));
const bump = (t: number, a: number, b: number, p = 0.6) => Math.pow(Math.max(0, Math.sin(Math.PI * clamp(a + t * (b - a)))), p);
const line = (...at: [number, number][]) => (t: number) => { for (let i = 1; i < at.length; i++) if (t <= at[i][0]) return lerp(at[i - 1][1], at[i][1], smooth(at[i - 1][0], at[i][0], t)); return at[at.length - 1][1]; };
const crease = (t: number, n: number, sharp = 10) => Math.pow(Math.abs(Math.cos(t * Math.PI * n)), sharp);
function spindle(k: Kit, from: number, to: number, tall: (t: number) => number, wide: (t: number) => number, mid: (t: number) => number, o: Part, nu = 40, nv = 18, ends: [number, number] = [0.5, 0.5]): Kit { return k.body(from, to, wide, tall, mid, o, cut(k, nu), cut(k, nv), ends); }

/** The two combs that work together as a net. `act` 1 spreads them, 0 folds them under the belly. */
function net(k: Kit, long = 0.2, plates = 5, base: P3 = [0.5, 0.24, 0.12], tip: P3 = [0.98, 0.78, 0.46]): Kit {
  both((s) => { for (let i = 0; i < plates; i++) { const root: P3 = [s * 0.03, -0.05, 0.45 - i * 0.022], out = 0.02 + i * 0.03; k.surface(cut(k, 9), cut(k, 22), (u, v) => { const q = v - 0.5; return [root[0] + s * (out * u + 0.05 * q * u + 0.012), root[1] - 0.012 * Math.sin(u * 3) + 0.004 * i, root[2] - long * u * (1 - 0.35 * q * q) + q * 0.02]; }, { color: (u, v) => mix3(base, tip, u * (0.35 + 0.65 * Math.abs(Math.sin(v * 62)))), thin: (u) => 0.25 + 0.6 * u, pivot: root, axis: X, act: -1.55 - i * 0.07, lag: i * 0.35 }); } }); return k;
}

/** The body plan that Aegirocassis's relatives share: a shield over a long head, and pairs of flaps along the sides. */
interface Plan { head: number; wide: number; tall: number; flaps: number; reach: number; top: P3; side: P3; under: P3; low?: boolean; eye?: number }
function radiodont(k: Kit, o: Plan): Kit {
  const { top, side, under } = o, from = 0.42, H = o.head, dark: P3 = [0.05, 0.05, 0.05], tall = (t: number) => 0.008 + o.tall * bump(t, 0.12, 0.985, 0.8), wide = (t: number) => 0.01 + o.wide * bump(t, 0.12, 0.985, 0.8);
  spindle(k, from, -0.48, tall, wide, () => 0, { color: (u, v) => { const up = Math.cos(v * TAU), ring = crease(u, 17) * smooth(H, H + 0.08, u); return mix3(mix3(mix3(under, side, smooth(-0.8, 0.1, up)), top, smooth(0, 0.75, up)), dark, 0.5 * ring); }, thin: 0.12, lift: (u) => 0.02 * u * u }, 60, 22);
  k.surface(cut(k, 26), cut(k, 24), (u, v) => { const z = lerp(0.5, from - H * 0.86, u), w = o.wide * 1.02 * bump(u, 0.03, 0.8, 0.55), q = (v - 0.5) * 2; return [q * w, o.tall * 0.72 + 0.04 * (1 - q * q) * bump(u, 0.06, 0.9, 0.5) - 0.03 * q * q, z]; }, { color: (u, v) => mix3(mix3(top, side, 0.35 * Math.abs(Math.sin(u * 41 + Math.cos(v * 17) * 2))), dark, smooth(0.4, 0.5, Math.abs(v - 0.5))), thin: 0.06 });
  both((s) => {
    if (o.low) k.surface(cut(k, 20), cut(k, 12), (u, v) => { const z = lerp(0.48, from - H * 0.8, u), h = o.tall * bump(u, 0.05, 0.92, 0.6); return [s * (o.wide * 0.86 + 0.028 * Math.sin(v * Math.PI) * bump(u, 0.1, 0.9)), o.tall * 0.5 - v * h * 1.3, z]; }, { color: (u) => mix3(side, top, 0.5 + 0.35 * Math.sin(u * 33)), thin: 0.05 });
    const e = o.eye ?? 0.02, stalk: P3 = [s * (o.wide + 0.03), o.tall * 0.45, 0.42 - H * 0.55]; k.tube([[s * o.wide * 0.7, o.tall * 0.35, stalk[2] + 0.01], stalk], point(e * 0.6, 0.9), { color: side }, 4, 7); k.ball(stalk, [e, e, e * 1.15], { color: (u, v) => mix3(EYE, [0.22, 0.1, 0.05], 0.5 * Math.abs(Math.sin(u * 26) * Math.sin(v * 34))) }, 10, 14);
    for (let i = 0; i < o.flaps; i++) { const t = i / (o.flaps - 1), z = from - H - 0.02 - i * (0.86 - H) / o.flaps, w = wide((from - z) / 0.9) * 0.86, L = lerp(o.reach, o.reach * 0.3, t ** 1.4), hip: P3 = [s * w, -0.012, z];
      k.surface(cut(k, 10), cut(k, 7), (u, v) => { const c = lerp(0.05, 0.02, u) * (1 - 0.6 * smooth(0.7, 1, u)); return [s * (w + u * L), -0.012 - 0.03 * u * u - 0.007 * Math.sin(v * Math.PI), z + (0.5 - v) * 2 * c - u * L * 0.45]; }, { color: (u, v) => mix3(mix3(side, under, u * 0.6), dark, 0.5 * crease(u, 8, 7) * smooth(0.5, 0, v)), thin: (u) => 0.2 + 0.45 * u, pivot: hip, axis: Z, swing: s * 0.36, lag: i * 0.55 });
      if (i < o.flaps - 1) k.surface(3, cut(k, 18), (u, v) => [s * lerp(0.012, w * 0.92, v), tall((from - z) / 0.9) * Math.sqrt(1 - (v * 0.8) ** 2) + 0.004 + 0.008 * u, z + 0.017 - 0.034 * u], { color: (_, v) => mix3([0.5, 0.17, 0.13], [0.24, 0.08, 0.08], 0.5 + 0.5 * Math.cos(v * 70)), thin: 0.4 }); }
  }); return k;
}
/** Falciscaris: only its front limbs are known, with long sickle-shaped spines that raked the mud. The body follows its relatives. `act` 1 lowers the rake. */
function falciscaris(k: Kit): Kit {
  const claw: P3 = [0.6, 0.27, 0.12], horn: P3 = [0.13, 0.07, 0.05]; radiodont(k, { head: 0.3, wide: 0.115, tall: 0.062, flaps: 10, reach: 0.17, top: [0.2, 0.15, 0.13], side: [0.42, 0.3, 0.22], under: [0.7, 0.58, 0.44], eye: 0.024 });
  both((s) => {
    const root: P3 = [s * 0.05, -0.03, 0.44], hold = { pivot: root, axis: X, swing: 0.03, act: 0.75 }, at = (t: number): P3 => [s * (0.05 + 0.055 * Math.sin(t * 2.6)), -0.03 - 0.05 * t * t, 0.44 + 0.2 * Math.sin(t * 1.7)];
    k.tube([0, 0.25, 0.5, 0.75, 1].map(at), (t) => lerp(0.028, 0.008, t) * (1 - 0.16 * crease(t, 11, 8)), { color: (t) => mix3(claw, horn, 0.75 * crease(t, 11, 8)), thin: 0.08, ...hold }, 34, 9);
    // The sickles: long blades that bend forwards, each with a comb of fine spines along its front edge.
    for (let i = 0; i < 5; i++) { const a = at(0.2 + i * 0.13), L = 0.16 - i * 0.012, mid: P3[] = [a, [a[0] * 0.8, a[1] - L * 0.45, a[2] - 0.035], [a[0] * 0.55, a[1] - L * 0.85, a[2] - 0.012], [a[0] * 0.35, a[1] - L, a[2] + 0.04]]; k.tube(mid, point(0.0095, 0.12), { color: (t) => mix3(claw, horn, t), ...hold }, 10, 5, 0.6);
      for (let j = 1; j < 6; j++) { const q = j / 6, b: P3 = [lerp(mid[0][0], mid[2][0], q), lerp(mid[0][1], mid[2][1], q), lerp(mid[0][2], mid[2][2], q) - 0.03 * Math.sin(q * 3)]; k.blade([b, [b[0], b[1] - 0.004, b[2]]], [[b[0], b[1] - 0.008, b[2] + 0.028], [b[0], b[1] - 0.01, b[2] + 0.028]], { color: horn, ...hold }, 0, 2, 1, 0); } }
  }); return k;
}
/** Pseudoangustidontus: again only the comb is known, longer and finer than any other. Everything behind it follows its relatives. */
const pseudoangustidontus = (k: Kit): Kit => net(radiodont(k, { head: 0.36, wide: 0.07, tall: 0.05, flaps: 11, reach: 0.13, top: [0.3, 0.16, 0.13], side: [0.55, 0.34, 0.26], under: [0.8, 0.62, 0.5], low: true, eye: 0.015 }), 0.3, 4, [0.45, 0.2, 0.16], [0.95, 0.72, 0.6]);

/** Ampyx: no eyes, a swollen middle to the head, six body segments, and three long spines, one straight ahead and two swept back past the tail. */
function ampyx(k: Kit): Kit {
  const shell: P3 = [0.42, 0.24, 0.13], pale: P3 = [0.78, 0.55, 0.32], dark: P3 = [0.12, 0.06, 0.04], HEAD = 0.08, TAIL = -0.24;
  const wide = (z: number) => (z > HEAD ? 0.36 * Math.pow(Math.max(0, 1 - ((z - HEAD) / (0.5 - HEAD)) ** 1.6), 0.62) : z > TAIL ? lerp(0.3, 0.33, smooth(TAIL, HEAD, z)) : 0.3 * Math.pow(Math.max(0, 1 - ((TAIL - z) / 0.26) ** 1.5), 0.75));
  const back = (z: number, x: number) => { const w = Math.max(1e-4, wide(z)), u = Math.min(1, Math.abs(x) / w); let y = 0.03 + 0.07 * Math.pow(w / 0.36, 0.8) * Math.pow(1 - u ** 2.2, 0.8), d = 0; if (z > HEAD) { const g = Math.hypot(x / 0.1, (z - 0.27) / 0.2); y += 0.12 * Math.sqrt(Math.max(0, 1 - g * g)); d = 0.6 * Math.exp(-(((g - 1) / 0.12) ** 2)); } else { const t = ((HEAD - z) / (z > TAIL ? 0.0534 : 0.045)) % 1, r = Math.sin(Math.PI * t); y += 0.05 * Math.sqrt(Math.max(0, 1 - (x / 0.085) ** 2)) + 0.018 * r ** 0.7; d = 0.7 * Math.exp(-((Math.min(t, 1 - t) / 0.14) ** 2)); } return { y, d }; };
  k.surface(cut(k, 80), cut(k, 28), (u, v) => { const z = 0.5 - u, x = (2 * v - 1) * wide(z); return [x, back(z, x).y, z]; }, { color: (u, v) => { const z = 0.5 - u, x = (2 * v - 1) * wide(z), b = back(z, x); return mix3(mix3(shell, pale, Math.min(1, b.y * 3.6)), dark, b.d * 0.8); } });
  const horn = (t: number) => 0.021 * (1 - 0.85 * t); k.tube([[0, 0.12, 0.44], [0, 0.13, 0.8], [0, 0.12, 1.2], [0, 0.1, 1.58]], horn, { color: (t) => mix3(pale, shell, t) }, 14, 7);
  both((s) => { k.tube([[s * 0.31, 0.035, 0.12], [s * 0.46, 0.04, -0.12], [s * 0.5, 0.05, -0.8], [s * 0.42, 0.06, -1.9]], horn, { color: (t) => mix3(pale, shell, t) }, 22, 7);
    k.guess(() => { for (let i = 0; i < 9; i++) { const z = 0.24 - i * 0.065, hip: P3 = [s * 0.07, 0.05, z]; k.tube([hip, [s * 0.24, 0.07, z - 0.01], [s * 0.37, 0.03, z - 0.02], [s * 0.42, 0, z - 0.03]], (t) => 0.013 * (1 - 0.6 * t), { color: shell, thin: 0.4, pivot: hip, axis: Y, swing: s * 0.3, lag: i * 0.7 }, 6, 5); } }); /* no legs of this kind are known */ });
  return k;
}

/** The young sea scorpion, after Carcinosoma: a broad oval body, a narrow curved tail, spiny limbs held forwards and a pair of paddles. `act` 1 closes the limbs. */
function carcinosoma(k: Kit): Kit {
  const top: P3 = [0.34, 0.2, 0.12], pale: P3 = [0.68, 0.47, 0.28], dark: P3 = [0.1, 0.055, 0.04], NECK = 0.3, WAIST = -0.1;
  const wide = (z: number) => (z > NECK ? 0.125 * Math.pow(Math.max(0, 1 - ((z - NECK) / 0.2) ** 2.6), 0.5) : z > WAIST ? line([0, 0.122], [0.42, 0.185], [0.8, 0.12], [1, 0.05])((NECK - z) / (NECK - WAIST)) : line([0, 0.05], [0.8, 0.028], [1, 0.02])((WAIST - z) / (0.5 + WAIST)));
  k.guess(() => k.surface(cut(k, 120), cut(k, 34), (u, v) => { const z = 0.5 - u, w = Math.max(1e-4, wide(z)), a = v * TAU, up = Math.cos(a), q = z > WAIST ? ((NECK - z) / (NECK - WAIST)) * 7 : 7 + ((WAIST - z) / (0.4 + WAIST)) * 5, f = z < NECK && z > -0.4 ? q - Math.floor(q) : 0, arch = (z > WAIST ? 0.052 : 0.024) * Math.pow(w / 0.15, 0.5); return [Math.sin(a) * w * (1 + 0.06 * f), (up > 0 ? up * (arch + 0.007 * f) : up * arch * 0.55) + 0.05 * smooth(-0.2, -0.5, z), z]; },
    { color: (u, v) => { const z = 0.5 - u, up = Math.cos(v * TAU), q = z > WAIST ? ((NECK - z) / (NECK - WAIST)) * 7 : 7 + ((WAIST - z) / (0.4 + WAIST)) * 5, f = z < NECK && z > -0.4 ? q - Math.floor(q) : 0; return mix3(mix3(pale, mix3(top, pale, 0.35 * Math.max(0, Math.sin(z * 190) * Math.sin(v * 70))), smooth(-0.3, 0.2, up)), dark, 0.8 * smooth(0.78, 0.97, f)); }, lift: (u) => 0.03 * smooth(0.55, 1, u) }));
  k.guess(() => k.tube([[0, 0.05, -0.47], [0, 0.066, -0.55], [0, 0.09, -0.62]], point(0.016, 0.1), { color: dark, lift: 0.03 }, 6, 6, 0.7));
  both((s) => {
    k.guess(() => k.ball([s * 0.062, 0.034, 0.455], [0.016, 0.013, 0.02], { color: EYE }, 8, 11)); // small eyes near the front edge
    k.guess(() => k.tube([[s * 0.012, -0.022, 0.46], [s * 0.022, -0.028, 0.51], [s * 0.01, -0.03, 0.535]], point(0.009, 0.3), { color: dark, pivot: [s * 0.012, -0.022, 0.46], axis: X, swing: 0.1 }, 5, 6));
    // Three pairs of limbs, each joint with a pair of long spines, held out like a cage.
    for (let n = 0; n < 3; n++) { const root: P3 = [s * (0.04 + n * 0.022), -0.02, 0.43 - n * 0.045], L = 0.26 + n * 0.02, a0 = 0.3 + n * 0.5, at = (t: number): P3 => [root[0] + s * L * Math.sin(a0) * Math.sin(t * 1.9), root[1] + 0.02 * Math.sin(t * 3) - 0.05 * t, root[2] + L * Math.cos(a0) * t * 1.05], hold = { pivot: root, axis: Y, swing: s * 0.1, lag: n * 1.4, act: -s * (0.28 + n * 0.22) };
      k.tube([0, 0.25, 0.5, 0.75, 1].map(at), (t) => lerp(0.0165, 0.005, t) * (1 - 0.18 * crease(t, 7, 9)), { color: (t) => mix3(top, dark, 0.75 * crease(t, 7, 9)), ...hold }, 26, 8);
      for (let i = 1; i < 6; i++) { const a = at(i / 6), long = 0.075 * Math.sin(0.7 + i * 0.36); /* one spine of each pair is longer, and the sides swap from joint to joint, as in the fossils */ both((q) => { const l = long * (q * (i % 2 ? 1 : -1) > 0 ? 1.15 : 0.62); k.tube([a, [a[0] + q * l * 0.4, a[1] - l * 0.4, a[2] + l * 0.35], [a[0] + q * l * 0.45, a[1] - l * 0.75, a[2] + l * 0.75]], point(0.005, 0.1), { color: dark, ...hold }, 5, 4); }); } }
    k.guess(() => { const hip: P3 = [s * 0.12, -0.015, 0.27], walk = { pivot: hip, axis: Y, swing: s * 0.16, lag: 3 }; k.tube([hip, [s * 0.21, 0.02, 0.27], [s * 0.28, -0.03, 0.24], [s * 0.31, -0.075, 0.22]], point(0.012, 0.3), { color: (t) => mix3(top, pale, t * 0.6), ...walk }, 12, 7);
    const oar: P3 = [s * 0.13, -0.012, 0.21], row = { pivot: oar, axis: Y, swing: s * 0.32 }; k.tube([oar, [s * 0.205, 0.008, 0.19], [s * 0.26, 0, 0.13]], point(0.016, 0.8), { color: top, ...row }, 9, 7);
    k.surface(cut(k, 12), cut(k, 16), (u, v) => { const a = v * TAU, w = 0.036 * bump(u, 0.12, 0.93, 0.5), c: P3 = [s * (0.248 + 0.09 * u), -0.002 - 0.012 * u, 0.145 - 0.125 * u]; return [c[0] + s * Math.sin(a) * w * 0.78, c[1] + Math.cos(a) * 0.006, c[2] + Math.sin(a) * w * 0.62]; }, { color: (u) => mix3(top, pale, 0.4 + 0.4 * Math.sin(u * 24)), ...row }); });
  }); return k;
}

interface Bug { rings: number; head: number; tail: number; wide: number; high: number; axis: number; shell: P3; pale: P3; dark: P3; /** Eyes: how far forward in the head, how far out and how big. */ eye: [number, number, number]; /** Length of a spine behind the tail, of the corners of the head, and how many spines fringe the tail. */ spike?: number; horn?: number; fringe?: number; legs: number; smooth?: number }
/** A trilobite. The front of its tail shield is `tail` long and its head `head`, as shares of the body. */
function trilobite(k: Kit, o: Bug): Kit {
  const H = 0.5 - o.head, T = -0.5 + o.tail, ends = o.fringe ? 0.9 : 1.7, wide = (z: number) => o.wide * (z > H ? Math.pow(Math.max(0, 1 - ((z - H) / o.head) ** 2.1), 0.55) : z > T ? lerp(0.9, 0.99, smooth(T, H, z)) : 0.9 * Math.pow(Math.max(0, 1 - ((T - z) / o.tail) ** ends), 0.62)), soft = o.smooth ?? 0;
  const back = (z: number, x: number) => { const w = Math.max(1e-4, wide(z)), u = Math.min(1, Math.abs(x) / w), A = o.axis * (z > H ? 1 : lerp(0.55, 1, smooth(-0.5, H, z))), ridge = Math.sqrt(Math.max(0, 1 - (Math.abs(x) / (w * A + 1e-4)) ** 2)); let y = o.high * Math.pow(w / o.wide, 0.7) * Math.pow(1 - u ** 2.4, 0.75), d = 0; if (z > H) { const g = Math.hypot(x / (o.wide * A), (z - H - o.head * 0.42) / (o.head * 0.44)); y += o.high * 0.45 * (1 - soft * 0.7) * Math.sqrt(Math.max(0, 1 - g * g)); d = (1 - soft) * 0.6 * Math.exp(-(((g - 1) / 0.12) ** 2)); } else if (z > T) { const t = ((H - z) / ((H - T) / o.rings)) % 1; y += o.high * 0.36 * ridge + o.high * 0.16 * Math.sin(Math.PI * t) ** 0.7; d = 0.85 * Math.exp(-((Math.min(t, 1 - t) / 0.13) ** 2)) + 0.3 * Math.exp(-(((u - A) / 0.06) ** 2)); } else { const t = ((T - z) / (o.tail / 6)) % 1; y += o.high * 0.3 * ridge * (1 - soft * 0.6); d = (1 - soft) * 0.4 * Math.exp(-((Math.min(t, 1 - t) / 0.16) ** 2)); } return { y: y + 0.012, d }; };
  k.surface(cut(k, 90), cut(k, 32), (u, v) => { const z = 0.5 - u, x = (2 * v - 1) * wide(z); return [x, back(z, x).y, z]; }, { color: (u, v) => { const z = 0.5 - u, q = 2 * v - 1, b = back(z, q * wide(z)); return mix3(mix3(o.shell, o.pale, 0.55 * smooth(0.55, 1, Math.abs(q)) + 0.25 * smooth(0, 1, b.y / (o.high * 1.5))), o.dark, b.d * 0.85); } });
  if (o.spike) k.tube([[0, o.high * 0.5, -0.46], [0, o.high * 0.36, -0.5 - o.spike * 0.5], [0, o.high * 0.3, -0.5 - o.spike]], point(0.024, 0.1), { color: (t) => mix3(o.shell, o.dark, t) }, 12, 7, 0.8);
  both((s) => {
    const [f, out, r] = o.eye, ez = H + o.head * f, ex = o.wide * out, ey = back(ez, ex).y; k.ball([s * ex, ey + r * 0.25, ez], [r * 0.85, r, r * 1.35], { color: (u, v) => mix3(EYE, [0.3, 0.18, 0.08], 0.5 * Math.abs(Math.sin(u * 24) * Math.sin(v * 28))) }, 9, 12);
    if (o.horn) k.tube([[s * o.wide * 0.93, 0.02, H + 0.02], [s * o.wide * 0.98, 0.022, H - o.horn * 0.5], [s * o.wide * 0.9, 0.024, H - o.horn]], point(0.017, 0.1), { color: (t) => mix3(o.shell, o.dark, t * 0.6) }, 8, 6, 0.7);
    for (let i = 0; i < (o.fringe ?? 0); i++) { const t = (i + 0.5) / o.fringe!, x = s * o.wide * lerp(0.8, 0.12, t), z = T - o.tail * lerp(0.15, 0.85, t); k.tube([[x, 0.02, z], [x * 1.12, 0.022, z - 0.09], [x * 1.08, 0.026, z - 0.17]], point(0.015, 0.1), { color: (q) => mix3(o.shell, o.dark, q) }, 6, 5, 0.7); }
    const feel: P3 = [s * 0.035, 0.02, 0.45]; k.tube([feel, [s * 0.08, 0.035, 0.56], [s * 0.15, 0.03, 0.66], [s * 0.24, 0.02, 0.73]], point(0.0055, 0.2), { color: o.pale, thin: 0.4, pivot: feel, axis: Y, swing: s * 0.14 }, 9, 4);
    for (let i = 0; i < o.legs; i++) { const z = lerp(0.36, -0.36, i / (o.legs - 1)), hip: P3 = [s * o.wide * 0.22, 0.025, z], w = wide(z); k.tube([hip, [s * w * 0.62, 0.035, z - 0.01], [s * w * 1.02, 0.005, z - 0.02], [s * w * 1.1, -0.045, z - 0.025]], (t) => 0.0095 * (1 - 0.6 * t), { color: mix3(o.shell, o.pale, 0.4), thin: 0.3, pivot: hip, axis: Y, swing: s * 0.22, lag: i * 0.7 }, 6, 5); }
  }); return k;
}
const megistaspis = (k: Kit) => trilobite(k, { rings: 8, head: 0.33, tail: 0.31, wide: 0.27, high: 0.075, axis: 0.3, shell: [0.24, 0.17, 0.12], pale: [0.6, 0.47, 0.31], dark: [0.08, 0.05, 0.035], eye: [0.36, 0.42, 0.028], spike: 0.36, legs: 12, smooth: 0.7 });
const asaphellus = (k: Kit) => trilobite(k, { rings: 8, head: 0.31, tail: 0.3, wide: 0.31, high: 0.08, axis: 0.32, shell: [0.42, 0.27, 0.15], pale: [0.75, 0.56, 0.34], dark: [0.12, 0.07, 0.045], eye: [0.34, 0.4, 0.034], horn: 0.12, legs: 12, smooth: 0.8 });
const anacheirurus = (k: Kit) => trilobite(k, { rings: 11, head: 0.28, tail: 0.13, wide: 0.27, high: 0.085, axis: 0.36, shell: [0.3, 0.13, 0.09], pale: [0.72, 0.4, 0.22], dark: [0.09, 0.04, 0.03], eye: [0.5, 0.6, 0.03], horn: 0.16, fringe: 3, legs: 14 });

/** A floating colony of Sagenograptus: branches that spread from one point, each a row of cups along a thread. */
function sagenograptus(k: Kit): Kit {
  const skin: P3 = [0.15, 0.09, 0.05], light: P3 = [0.52, 0.34, 0.15], cups = 13;
  const branch = (a: number, long: number, from: P3): void => { const d: P3 = [Math.cos(a), -0.32, Math.sin(a)], at = (t: number): P3 => [from[0] + d[0] * long * t, from[1] + d[1] * long * t * (0.4 + 0.6 * t), from[2] + d[2] * long * t], saw = (t: number) => { const f = (t * cups) % 1; return f < 0.8 ? lerp(0.6, 1.3, f / 0.8) : lerp(1.3, 0.6, (f - 0.8) / 0.2); };
    k.surface(Math.max(30, cut(k, 60)), 6, (u, v) => { const p = at(u), q = v * TAU, c = Math.cos(q), r = 0.014 * Math.sqrt(clamp((1 - u) / 0.05)); return [p[0] - Math.sin(a) * Math.sin(q) * r * 0.5, p[1] + c * r * (c < 0 ? saw(u) * 1.7 : 0.6), p[2] + Math.cos(a) * Math.sin(q) * r * 0.5]; }, { color: (u, v) => mix3(skin, light, clamp(0.55 * saw(u) - 0.25 - 0.4 * Math.cos(v * TAU))), thin: 0.45 });
    for (let i = 1; i < cups; i++) { const p = at((i - 0.2) / cups), root: P3 = [p[0], p[1] - 0.026, p[2]]; both((s) => k.tube([root, [root[0] - s * Math.sin(a) * 0.016, root[1] - 0.012, root[2] + s * Math.cos(a) * 0.016], [root[0] - s * Math.sin(a) * 0.034, root[1] - 0.02, root[2] + s * Math.cos(a) * 0.034]], point(0.0032, 0.4), { color: [0.95, 0.75, 0.5], thin: 1, pivot: root, axis: d, swing: s * 0.3, lag: i * 0.7 }, 3, 4)); } };
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; branch(a, 0.5, [0, 0, 0]); branch(a + 0.55, 0.36, [Math.cos(a) * 0.1, -0.01, Math.sin(a) * 0.1]); }
  k.tube([[0, 0, 0], [0.004, 0.06, 0], [-0.003, 0.17, 0.004]], point(0.008, 0.3), { color: skin }, 5, 5); return k;
}
/** One of the small early cephalopods: a slim, gently curved shell with a banded pattern, and a bunch of arms. How the soft parts looked is a guess. */
function cephalopod(k: Kit): Kit {
  const shell: P3 = [0.72, 0.56, 0.38], band: P3 = [0.34, 0.16, 0.1], flesh: P3 = [0.62, 0.3, 0.24], mid = (z: number) => 0.055 * (0.3 - z) ** 2;
  k.surface(cut(k, 46), cut(k, 20), (u, v) => { const z = lerp(0.24, -0.5, u), r = lerp(0.092, 0.006, u ** 0.92) * (1 + 0.025 * Math.sin(u * 90)), a = v * TAU; return [Math.sin(a) * r, mid(z) + Math.cos(a) * r, z]; }, { color: (u, v) => mix3(shell, band, 0.75 * smooth(-0.1, 0.5, Math.sin(u * 34 + Math.cos(v * TAU) * 0.9)) * smooth(-0.9, 0.4, Math.cos(v * TAU))), thin: 0.06 });
  k.ball([0, 0.005, 0.26], [0.068, 0.066, 0.075], { color: flesh, thin: 0.35 }, 9, 12); k.tube([[0, -0.05, 0.24], [0, -0.085, 0.28], [0, -0.095, 0.33]], (t) => 0.021 * (1 - 0.2 * t), { color: flesh, thin: 0.5, pivot: [0, -0.05, 0.24], axis: X, act: 0.5 }, 5, 8);
  both((s) => k.ball([s * 0.058, 0.02, 0.29], [0.016, 0.022, 0.022], { color: (u) => mix3(EYE, [0.75, 0.6, 0.3], 0.6 * smooth(0.6, 0.75, u)) }, 7, 10));
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, c = Math.cos(a), s = Math.sin(a), root: P3 = [s * 0.034, c * 0.034, 0.32]; k.tube([root, [s * 0.056, c * 0.052, 0.38], [s * 0.06, c * 0.06 - 0.01, 0.44], [s * 0.036, c * 0.036 - 0.02, 0.5]], point(0.0105, 0.25), { color: (t) => mix3(flesh, [0.85, 0.6, 0.45], t), thin: 0.4, pivot: root, axis: [c, -s, 0], swing: 0.16, lag: i * 0.6, act: 0.35 }, 7, 5); }
  return k;
}
/** A marrellid: a small head under a shield drawn out into three pairs of curved, thorny spines, over a comb of legs. */
function marrellid(k: Kit): Kit {
  const horn: P3 = [0.16, 0.09, 0.1], glow: P3 = [0.55, 0.32, 0.36], soft: P3 = [0.74, 0.55, 0.42];
  spindle(k, 0.24, -0.34, (t) => 0.035 * bump(t, 0.2, 0.97), (t) => 0.035 * bump(t, 0.2, 0.97), () => 0, { color: (u) => mix3(soft, horn, 0.5 * crease(u, 22, 6)), thin: 0.4 }, 34, 10); k.ball([0, 0.026, 0.2], [0.075, 0.034, 0.075], { color: mix3(horn, glow, 0.35) }, 9, 12);
  both((s) => {
    const arms: P3[][] = [[[s * 0.04, 0.03, 0.24], [s * 0.15, 0.05, 0.36], [s * 0.3, 0.04, 0.38], [s * 0.42, 0.02, 0.28]], [[s * 0.06, 0.03, 0.19], [s * 0.22, 0.055, 0.17], [s * 0.38, 0.04, 0.02], [s * 0.4, 0.02, -0.2]], [[s * 0.03, 0.045, 0.16], [s * 0.1, 0.09, 0.04], [s * 0.15, 0.09, -0.2], [s * 0.12, 0.06, -0.5]]];
    for (const a of arms) { k.tube(a, point(0.021, 0.12), { color: (t) => mix3(horn, glow, 0.35 + 0.5 * Math.sin(t * 8)) }, 18, 7, 0.7); for (let i = 1; i < 8; i++) { const t = i / 8, j = Math.min(2, Math.floor(t * 3)), f = t * 3 - j, p: P3 = [lerp(a[j][0], a[j + 1][0], f), lerp(a[j][1], a[j + 1][1], f), lerp(a[j][2], a[j + 1][2], f)]; k.tube([p, [p[0] + s * 0.018, p[1] + 0.01, p[2] + 0.018], [p[0] + s * 0.034, p[1] + 0.012, p[2] + 0.034]], point(0.0045, 0.2), { color: horn }, 3, 4); } }
    const feel: P3 = [s * 0.02, 0, 0.26]; k.tube([feel, [s * 0.05, -0.01, 0.38], [s * 0.07, -0.02, 0.5]], point(0.007, 0.2), { color: soft, thin: 0.4, pivot: feel, axis: Y, swing: s * 0.2 }, 7, 4);
    for (let i = 0; i < 14; i++) { const t = i / 13, z = lerp(0.14, -0.3, t), L = lerp(0.16, 0.06, t), hip: P3 = [s * 0.02, -0.02, z], o = { pivot: hip, axis: X, swing: 0.42, lag: i * 0.6 }; k.tube([hip, [s * L * 0.7, -0.03, z], [s * L * 0.85, -0.03 - L * 0.6, z + 0.01]], point(0.0065, 0.3), { color: soft, thin: 0.4, ...o }, 5, 4); k.blade([[s * 0.02, -0.012, z + 0.01], [s * 0.02, -0.012, z - 0.01]], [[s * L, -0.03, z + 0.004], [s * L, -0.03, z - 0.03]], { color: [0.7, 0.42, 0.4], thin: 0.8, ...o }, 0.006, 3, 3); }
  }); return k;
}
/** Setapedites: a few millimetres long, a wide head shield, a short body that ends in a spine, and no eyes that anyone has found. */
function setapedites(k: Kit): Kit {
  const top: P3 = [0.4, 0.25, 0.15], pale: P3 = [0.78, 0.58, 0.38], dark: P3 = [0.13, 0.07, 0.05];
  k.surface(cut(k, 18), cut(k, 22), (u, v) => { const x = (v - 0.5) * 2, w = 0.3 * bump(u, 0.004, 0.62, 0.42); return [x * w, 0.02 + 0.13 * Math.sqrt(Math.max(0, 1 - x * x)) * bump(u, 0.004, 0.7, 0.6), 0.5 - u * 0.42 - 0.1 * x * x * u]; }, { color: (u, v) => mix3(mix3(top, pale, 0.6 * smooth(0.3, 0.5, Math.abs(v - 0.5))), dark, 0.5 * smooth(0.9, 1, u)) });
  k.surface(cut(k, 36), cut(k, 16), (u, v) => { const x = (v - 0.5) * 2, f = (u * 9) % 1, w = lerp(0.23, 0.07, u ** 1.1) * (1 + 0.07 * f); return [x * w, 0.02 + lerp(0.11, 0.04, u) * Math.sqrt(Math.max(0, 1 - x * x)) + 0.012 * f, 0.12 - u * 0.4]; }, { color: (u) => mix3(mix3(top, pale, 0.3 * u), dark, 0.8 * smooth(0.75, 0.98, (u * 9) % 1)) });
  k.tube([[0, 0.05, -0.26], [0, 0.05, -0.38], [0, 0.045, -0.5]], point(0.024, 0.1), { color: dark }, 6, 6);
  both((s) => { for (let i = 0; i < 6; i++) { const z = 0.34 - i * 0.06, hip: P3 = [s * 0.08, 0.02, z]; k.tube([hip, [s * 0.26, 0.03, z + 0.01], [s * 0.35, -0.07, z]], point(0.015, 0.3), { color: pale, thin: 0.4, pivot: hip, axis: Y, swing: s * 0.3, lag: i * 0.8 }, 6, 5); } }); return k;
}
/** Babinka: a small clam, wedged upright in the mud with its shell a little open. */
function babinka(k: Kit): Kit { both((s) => k.half(s, 0.34, 0.5, 0.78, 0.2, 0.035, { color: (u, v) => mix3([0.62, 0.55, 0.42], [0.25, 0.19, 0.13], 0.6 * crease(u, 13, 6) + 0.2 * Math.sin(v * 9)), thin: 0.1, pivot: [0, 0.34, 0], axis: Z, act: s * 0.12 }, 0.12)); k.ball([0, -0.05, 0], [0.1, 0.24, 0.36], { color: [0.7, 0.45, 0.34], thin: 0.6 }, 7, 9); return k; }
/** Rhopalocystis: a club of many plates on a short stalk, with a crown of thin feeding arms. It stands upright: its length runs up. */
export function rhopalocystis(k: Kit): Kit {
  const plate: P3 = [0.74, 0.55, 0.32], seam: P3 = [0.26, 0.15, 0.09], r = line([0, 0.045], [0.25, 0.05], [0.6, 0.13], [0.85, 0.15], [1, 0.07]);
  k.surface(cut(k, 44), cut(k, 24), (u, v) => { const a = v * TAU, w = r(u) * (1 + 0.05 * Math.cos(a * 5)); return [Math.sin(a) * w, -0.42 + u * 0.56, Math.cos(a) * w]; }, { color: (u, v) => { const row = Math.floor(u * 11), q = Math.min(Math.abs(Math.sin(u * 11 * Math.PI)), Math.abs(Math.sin((v * 7 + (row % 2) * 0.5) * Math.PI))); return mix3(seam, plate, clamp(q * 2.6)); } });
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, c = Math.cos(a), s = Math.sin(a), root: P3 = [s * 0.075, 0.14, c * 0.075]; k.tube([root, [s * 0.13, 0.27, c * 0.13], [s * 0.18, 0.4, c * 0.18], [s * 0.2, 0.5, c * 0.2]], point(0.013, 0.25), { color: (t) => mix3(plate, [0.92, 0.76, 0.5], 0.5 + 0.5 * Math.sin(t * 50)), thin: 0.3, pivot: root, axis: [c, 0, -s], swing: 0.07, lag: i * 0.8, act: -0.35 }, 12, 5); }
  return k;
}
/** Choia: a low sponge like a flat hat, held up on long glassy needles that stick out all round its rim. */
export function choia(k: Kit): Kit {
  const pale: P3 = [0.82, 0.76, 0.55], dark: P3 = [0.4, 0.33, 0.19]; k.surface(cut(k, 16), cut(k, 40), (u, v) => { const a = v * TAU, r = 0.24 * (0.02 + 0.98 * u) * (1 + 0.05 * Math.sin(a * 7 + 1)); return [Math.sin(a) * r, 0.045 + 0.085 * (1 - u ** 1.7) - 0.03 * u ** 6, Math.cos(a) * r]; }, { color: (u, v) => mix3(mix3(dark, pale, 0.35 + 0.5 * u), dark, 0.6 * Math.pow(Math.abs(Math.sin(v * TAU * 24)), 3) * smooth(0.05, 0.4, u)), thin: 0.35 });
  const n = Math.max(26, cut(k, 64)); for (let i = 0; i < n; i++) { const a = ((i + 0.4 * Math.sin(i * 5)) / n) * TAU, long = 0.36 + 0.14 * Math.abs(Math.sin(i * 12.9)), s = Math.sin(a), c = Math.cos(a), h = 0.052 + 0.012 * Math.sin(i * 3.1); k.tube([[s * 0.1, h + 0.05, c * 0.1], [s * 0.24, h, c * 0.24], [s * long, h - 0.04, c * long]], point(0.0065 * Math.max(1, 0.75 / k.detail), 0.15), { color: (t) => mix3(pale, [0.95, 0.92, 0.78], t), thin: 0.7 }, 4, 4); } return k;
}
/** Pirania: a thin upright tube with thick, blunt spines all over that point outwards and up. */
export function pirania(k: Kit): Kit {
  const body: P3 = [0.5, 0.32, 0.2], light: P3 = [0.9, 0.82, 0.6], r = (t: number) => 0.03 + 0.022 * Math.sin(Math.min(1, t * 1.05 + 0.05) * 2.6); k.surface(cut(k, 30), cut(k, 16), (u, v) => { const a = v * TAU, w = r(u) * (1 + 0.06 * Math.sin(u * 60) * Math.sin(v * TAU * 6)); return [Math.sin(a) * w, -0.42 + u * 0.84, Math.cos(a) * w]; }, { color: (u, v) => mix3(body, light, 0.25 + 0.25 * Math.sin(u * 60) * Math.sin(v * TAU * 6)), thin: 0.25 });
  k.surface(4, cut(k, 14), (u, v) => { const a = v * TAU, w = r(1) * (1 - 0.5 * u); return [Math.sin(a) * w, 0.42 - 0.05 * u, Math.cos(a) * w]; }, { color: (u) => mix3(body, [0.05, 0.03, 0.02], u) });
  const rows = Math.max(7, cut(k, 13)); for (let i = 0; i < rows; i++) for (let j = 0; j < 6; j++) { const t = 0.12 + 0.82 * (i / (rows - 1)), a = ((j + (i % 2) * 0.5) / 6) * TAU + 0.3 * Math.sin(i * 2), w = r(t), y = -0.42 + t * 0.84, s = Math.sin(a), c = Math.cos(a), long = 0.13 + 0.05 * Math.sin(i * 5 + j * 3); k.tube([[s * w * 0.8, y, c * w * 0.8], [s * (w + long * 0.45), y + long * 0.3, c * (w + long * 0.45)], [s * (w + long * 0.75), y + long * 0.75, c * (w + long * 0.75)]], (q) => 0.0085 * (1 - 0.55 * q), { color: light, thin: 0.3 }, 4, 5); } return k;
}
/** The long head shield of a giant filter feeder, shed or left behind, lying hollow side down with one edge broken. It is one unit long. */
export function fallenShield(k: Kit): Kit {
  const top: P3 = [0.46, 0.3, 0.17], rim: P3 = [0.17, 0.1, 0.06], wide = (t: number) => 0.235 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, 0.05 + t * 0.95)) ** 0.72), 0.62), high = (u: number, v: number) => { const x = (v - 0.5) * 2, bite = 0.09 * Math.max(0, Math.sin(u * 19) * Math.sin(u * 7 + 1)) * smooth(0.5, 1, x); return { x: x * wide(u) * (1 - bite * 3), y: 0.155 * Math.sqrt(Math.max(0, 1 - Math.abs(x) ** 2.3)) * Math.pow(Math.sin(Math.PI * (0.06 + 0.9 * u)), 0.55) + 0.012 * Math.sin(u * 24 + x * 5) * (1 - Math.abs(x)) }; };
  const paint = (u: number, v: number): P3 => { const net = Math.pow(Math.abs(Math.sin(u * 21 + Math.sin(v * 13) * 0.9) * Math.sin(v * 17 + Math.sin(u * 15) * 0.8)), 0.35); return mix3(mix3(rim, top, 0.1 + 0.9 * net), [0.17, 0.17, 0.12], 0.75 * smooth(0.55, 1, Math.abs(v - 0.5) * 2) + 0.25 * smooth(0.6, 0.9, Math.sin(u * 9 + v * 11))); };
  k.surface(cut(k, 84), cut(k, 62), (u, v) => { const q = high(u, v); return [q.x, q.y, 0.5 - u]; }, { color: paint }); k.surface(cut(k, 30), cut(k, 20), (u, v) => { const q = high(u, 1 - v); return [q.x * 0.96, q.y * 0.94 - 0.006, 0.485 - u * 0.97]; }, { color: [0.09, 0.08, 0.06] }); return k;
}
/** The skin that a big ploughing trilobite has climbed out of. */
export const shedSkin = (k: Kit): Kit => megistaspis(k);
/** Villebrunaster: an early starfish with five blunt arms full of tiny plates and a wide gap down the middle of each. */
function villebrunaster(k: Kit): Kit {
  const top: P3 = [0.62, 0.3, 0.18], pale: P3 = [0.86, 0.62, 0.38], dark: P3 = [0.2, 0.09, 0.06], out = (a: number) => { const q = Math.abs((((a / TAU) * 5 + 5.5) % 1) - 0.5) * 2; return lerp(0.15, 0.48, Math.pow(1 - q, 1.15)) - 0.06 * Math.pow(1 - q, 14); };
  k.surface(cut(k, 26), Math.max(50, cut(k, 110)), (u, v) => { const a = v * TAU, r = out(a) * u, q = Math.abs((((a / TAU) * 5 + 5.5) % 1) - 0.5) * 2; return [Math.sin(a) * r, 0.02 + 0.075 * Math.sqrt(1 - u ** 2.2) * (1 - 0.35 * u) - 0.02 * Math.exp(-((q / 0.08) ** 2)) * u, Math.cos(a) * r]; }, { color: (u, v) => { const n = Math.abs(Math.sin(u * 44) * Math.sin(v * TAU * 34)), q = Math.abs((((v * 5) + 5.5) % 1) - 0.5) * 2; return mix3(mix3(top, pale, 0.55 * n + 0.3 * smooth(0.85, 1, u)), dark, 0.55 * Math.exp(-((q / 0.07) ** 2)) * smooth(0.1, 0.3, u)); } });
  for (let i = 0; i < 5; i++) for (let j = 1; j < 9; j++) both((s) => { const a = (i / 5) * TAU, t = j / 9, r = 0.48 * t, w = 0.115 * (1 - t * 0.75), p: P3 = [Math.sin(a) * r + s * Math.cos(a) * w, 0.022, Math.cos(a) * r - s * Math.sin(a) * w]; k.tube([p, [p[0] + s * Math.cos(a) * 0.03, 0.01, p[2] - s * Math.sin(a) * 0.03]], point(0.007, 0.3), { color: pale }, 3, 4); });
  return k;
}
/** Selkirkia: a worm in a ringed tube, with a spiny snout that it pushes out at the front. `act` 1 pulls it in. */
function selkirkia(k: Kit): Kit {
  k.surface(cut(k, 60), cut(k, 16), (u, v) => { const r = lerp(0.075, 0.04, u) * (1 + 0.04 * Math.sin(u * 200)), a = v * TAU; return [Math.sin(a) * r, Math.cos(a) * r, lerp(0.24, -0.5, u)]; }, { color: (u) => mix3([0.5, 0.36, 0.2], [0.24, 0.15, 0.09], 0.5 + 0.5 * Math.sin(u * 200)), thin: 0.15 });
  k.surface(cut(k, 22), cut(k, 14), (u, v) => { const r = 0.062 * bump(u, 0.2, 0.93, 0.6), a = v * TAU; return [Math.sin(a) * r, Math.cos(a) * r, lerp(0.22, 0.46, u)]; }, { color: [0.8, 0.5, 0.36], thin: 0.5, side: (u) => 0.05 * u });
  for (let j = 0; j < 5; j++) for (let i = 0; i < 9; i++) { const a = ((i + (j % 2) * 0.5) / 9) * TAU, z = 0.28 + j * 0.036, r = 0.056 * bump((z - 0.22) / 0.24, 0.2, 0.93, 0.6); k.tube([[Math.sin(a) * r, Math.cos(a) * r, z], [Math.sin(a) * (r + 0.02), Math.cos(a) * (r + 0.02), z + 0.012], [Math.sin(a) * (r + 0.03), Math.cos(a) * (r + 0.03), z - 0.008]], point(0.0048, 0.2), { color: [0.2, 0.1, 0.07], side: 0.05 * ((z - 0.22) / 0.24) }, 3, 4); }
  return k;
}
/** Calvapilosa: a slug covered in short bristles, with a single shell over its head end. */
function calvapilosa(k: Kit): Kit {
  const wide = (t: number) => 0.21 * bump(t, 0.1, 0.94, 0.55); k.surface(cut(k, 40), cut(k, 26), (u, v) => { const x = (v - 0.5) * 2; return [x * wide(u), 0.012 + 0.125 * Math.sqrt(Math.max(0, 1 - x * x)) * bump(u, 0.1, 0.92, 0.5), 0.5 - u]; }, { color: (u, v) => mix3([0.36, 0.26, 0.16], [0.6, 0.47, 0.3], Math.abs(Math.sin(u * 70) * Math.sin(v * 60))), lift: (u) => 0.012 * Math.sin(u * 3) });
  k.surface(cut(k, 12), cut(k, 20), (u, v) => { const a = v * TAU, r = 0.02 + 0.98 * u; return [Math.sin(a) * 0.12 * r, 0.128 + 0.035 * (1 - r * r) - 0.03 * r * r * Math.abs(Math.sin(a)), 0.33 + Math.cos(a) * 0.105 * r]; }, { color: (u) => mix3([0.72, 0.58, 0.4], [0.3, 0.2, 0.13], 0.5 * crease(u, 8, 5)) });
  const n = k.detail < 0.7 ? 14 : 26; both((s) => { for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, w = wide(t), z = 0.5 - t; for (let j = 0; j < 3; j++) { const x = w * (1 - j * 0.22), y = 0.012 + 0.125 * Math.sqrt(Math.max(0, 1 - (x / (w + 1e-4)) ** 2)) * bump(t, 0.1, 0.92, 0.5); k.tube([[s * x, y, z], [s * (x + 0.022), y + 0.014, z - 0.018], [s * (x + 0.03), y + 0.012, z - 0.045]], point(0.006, 0.2), { color: [0.78, 0.62, 0.4] }, 3, 4); } } }); return k;
}
/** Plumulites: a worm under rows of overlapping, ribbed plates, with bristled feet at its sides. */
function plumulites(k: Kit): Kit {
  const n = 14, plate: P3 = [0.72, 0.6, 0.42], dark: P3 = [0.24, 0.16, 0.1]; spindle(k, 0.5, -0.5, (t) => 0.045 * bump(t, 0.12, 0.95), (t) => 0.05 * bump(t, 0.12, 0.95), () => 0.045, { color: [0.6, 0.3, 0.24], thin: 0.4, side: (u) => 0.05 * u }, 30, 10);
  both((s) => { for (let i = 0; i < n; i++) { const t = i / (n - 1), z = 0.44 - t * 0.86, w = 0.17 * bump(t, 0.16, 0.92, 0.5), S = 0.05 * t; k.surface(cut(k, 7), cut(k, 9), (u, v) => [s * (0.008 + w * u * (1 - 0.3 * (v - 0.4) ** 2)), 0.1 - 0.075 * u * u + 0.012 * (i % 2) + 0.012 * v, z + 0.045 - v * 0.105 - 0.03 * u], { color: (u, v) => mix3(plate, dark, 0.6 * crease(v, 7, 5) + 0.3 * u), side: S }); const hip: P3 = [s * 0.04, 0.03, z]; for (let j = 0; j < 3; j++) k.tube([hip, [s * (w * 0.8 + 0.03), 0.02, z + 0.012 - j * 0.012], [s * (w + 0.05), -0.015, z + 0.02 - j * 0.02]], point(0.005, 0.2), { color: [0.85, 0.7, 0.45], thin: 0.5, pivot: hip, axis: Y, swing: s * 0.28, lag: i * 0.7, side: S }, 4, 4); } }); return k;
}

const SWIM: Habit = { wave: 3, roughness: 0.45, coat: 0.55 }, WALKS: Habit = { gait: 'walk', roughness: 0.48, coat: 0.45 }, STILL: Habit = { wave: 0, roughness: 0.65, coat: 0.2 };
const MAKE: Record<string, { build(k: Kit): Kit; habit: Habit }> = {
  aegirocassis: { build: (k) => net(aegirocassis(k, false)), habit: SWIM }, pseudoangustidontus: { build: pseudoangustidontus, habit: SWIM }, falciscaris: { build: falciscaris, habit: SWIM },
  ampyx: { build: ampyx, habit: WALKS }, carcinosoma: { build: carcinosoma, habit: { ...WALKS, wave: 4 } }, megistaspis: { build: megistaspis, habit: WALKS }, asaphellus: { build: asaphellus, habit: WALKS }, anacheirurus: { build: anacheirurus, habit: WALKS },
  sagenograptus: { build: sagenograptus, habit: { ...STILL, coat: 0.4 } }, cephalopod: { build: cephalopod, habit: { wave: 0, roughness: 0.36, coat: 0.7 } }, marrellid: { build: marrellid, habit: { wave: 5, roughness: 0.3, coat: 0.9, grain: 0.3 } }, setapedites: { build: setapedites, habit: WALKS }, drepanoistodus: { build: drepanoistodus, habit: EEL },
  babinka: { build: babinka, habit: STILL }, rhopalocystis: { build: rhopalocystis, habit: STILL }, choia: { build: choia, habit: { ...STILL, coat: 0.3 } }, pirania: { build: pirania, habit: STILL }, villebrunaster: { build: villebrunaster, habit: STILL }, selkirkia: { build: selkirkia, habit: { wave: 4, roughness: 0.6, coat: 0.2 } }, calvapilosa: { build: calvapilosa, habit: { wave: 5, roughness: 0.6, coat: 0.25 } }, plumulites: { build: plumulites, habit: { wave: 5, roughness: 0.55, coat: 0.3 } },
};
export const FEZOUATA_IDS = Object.keys(MAKE);
export function fezouataFlock(id: string, count: number, detail = 1): Flock { const m = MAKE[id]; return new Flock(count, m.build(new Kit(detail)), m.habit); }
/** For things that lie about: an empty cephalopod shell. */
export function emptyShell(k: Kit): Kit { const at: P3 = [0.05, 0.028, 0.02]; k.surface(cut(k, 26), cut(k, 14), (u, v) => { const r = lerp(0.1, 0.006, u ** 0.92), a = v * TAU; return [Math.sin(a) * r, Math.cos(a) * r, lerp(0.5, -0.5, u)]; }, { color: (u) => mix3([0.66, 0.56, 0.42], [0.32, 0.24, 0.17], 0.6 * crease(u, 16, 6)) }); k.surface(3, cut(k, 12), (u, v) => { const a = v * TAU; return [Math.sin(a) * 0.095 * u, Math.cos(a) * 0.095 * u, 0.44]; }, { color: at }); return k; }
