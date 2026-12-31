import { clamp, lerp, smooth } from '../core/noise.ts';
import { both, Flock, Kit, type Curl, type P3 } from './kit.ts';

/** The small neighbours on the sea floor of Ohio. Each is one mesh, 1 unit long, head towards +z. Every colour here is a guess. */
const mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const bump = (d: number, w: number) => Math.exp(-((d / w) ** 2)), wrap = (t: number) => t - Math.floor(t), TAU = Math.PI * 2;

// ---------------------------------------------------------------- Flexicalymene
/** The back of the head, the 13 thorax segments (Hunda and Hughes 2007) and the small tail. */
const HEAD = 0.215, TAIL = -0.315, SEGMENTS = 13, WIDE = 0.315;
export const FLEXI_CURL: Curl = { hinge: 0.055, turn: 5.75, back: 0.165 };
export function flexiWidth(z: number): number {
  if (z > HEAD) return WIDE * Math.pow(Math.max(0, 1 - ((z - HEAD) / (0.5 - HEAD)) ** 2.3), 0.52);
  if (z > TAIL) return WIDE * lerp(0.64, 0.95, smooth(0, 1, (z - TAIL) / (HEAD - TAIL)));
  return WIDE * 0.64 * Math.pow(Math.max(0, 1 - ((TAIL - z) / (0.5 + TAIL)) ** 2.1), 0.55);
}
function flexi(k: Kit): Kit {
  const shell: P3 = [0.33, 0.25, 0.135], deep: P3 = [0.075, 0.05, 0.03], pale: P3 = [0.6, 0.47, 0.27];
  // Three high lobes side by side. The middle one is bell-shaped on the head, with rounded lumps along its sides.
  const at = (z: number, x: number): { y: number; dark: number } => {
    const w = Math.max(1e-4, flexiWidth(z)), ax = Math.abs(x), u = clamp(ax / w), full = Math.pow(w / WIDE, 0.8); let y = 0.02 + 0.085 * full * Math.pow(1 - u ** 2.4, 0.8), dark = 0;
    if (z > HEAD) {
      const t = (z - HEAD) / (0.5 - HEAD), a = lerp(0.118, 0.066, smooth(0, 0.72, t)), front = Math.sqrt(Math.max(0, 1 - clamp((t - 0.28) / 0.52) ** 2.2)); y += 0.07 * front * Math.pow(Math.max(0, 1 - (x / a) ** 2), 0.62); const g = bump(ax - a, 0.016) * smooth(0.84, 0.7, t) + bump(t - 0.8, 0.045) * smooth(0.09, 0.05, ax); y -= 0.022 * g; dark += 0.75 * g;
      for (const [q, r, s] of [[0.2, 0.1, 0.034], [0.4, 0.078, 0.025], [0.55, 0.066, 0.018]]) { const l = Math.hypot(ax - r, (z - HEAD) - q * (0.5 - HEAD)) / s; y += 0.021 * bump(l, 0.85) * (s / 0.034); dark += 0.4 * bump(l - 1.25, 0.25); }
      y += 0.026 * bump(t - 0.95, 0.08) * (1 - u * 0.5); const back = bump(t - 0.07, 0.035); y -= 0.02 * back; dark += 0.5 * back;
      const eye = Math.hypot((ax - 0.185) / 0.028, (z - HEAD - 0.115) / 0.036); y += 0.046 * Math.exp(-(eye ** 4)); dark += 0.95 * bump(eye, 0.62);
    } else {
      const tail = z < TAIL, seg = tail ? 0.034 : (HEAD - TAIL) / SEGMENTS, t = wrap((tail ? TAIL - z : HEAD - z) / seg), fade = tail ? smooth(-0.49, -0.42, z) : 1, a = lerp(0.05, 0.11, smooth(-0.48, HEAD, z)), ring = Math.sin(Math.PI * t);
      y += 0.066 * Math.sqrt(Math.max(0, 1 - (x / a) ** 2)) * (tail ? fade : 1); const g = bump(ax - a, 0.013); y -= 0.018 * g; dark += 0.6 * g; y += (ring ** 0.7 * 0.02 - 0.01) * fade; dark += 0.7 * bump(Math.min(t, 1 - t), 0.13) * fade; if (ax > a) { const f = bump(t - 0.42, 0.1) * fade; y -= 0.007 * f; dark += 0.3 * f; }
    }
    return { y, dark: clamp(dark) };
  };
  const nu = Math.round(118 * k.detail), nv = Math.round(34 * k.detail / 2) * 2, Z = (u: number) => 0.5 - 0.35 * (0.5 - 0.5 * Math.cos(Math.PI * u)) - 0.65 * u, X = (z: number, v: number) => (2 * v - 1) * flexiWidth(z);
  k.surface(nu, nv, (u, v) => { const z = Z(u), x = X(z, v); return [x, at(z, x).y, z]; }, { color: (u, v) => { const z = Z(u), x = X(z, v), s = at(z, x), band = 0.5 + 0.5 * Math.sin(z * 31 + Math.abs(x) * 9); return mix3(mix3(shell, pale, clamp(s.y * 3.4 - 0.12) * 0.75 * (0.6 + 0.4 * band)), deep, s.dark * 0.95); } });
  const limb: P3 = [0.42, 0.27, 0.13];
  both((s) => {
    for (let i = 0; i < 15; i++) { const z = 0.34 - i * 0.05, w = flexiWidth(z), hip: P3 = [s * 0.06, 0.05, z]; k.tube([hip, [s * w * 0.58, 0.07, z - 0.005], [s * w * 0.88, 0.03, z - 0.02], [s * (w * 0.96 + 0.008), 0.0, z - 0.028]], (t) => 0.012 * (1 - 0.65 * t), { color: limb, thin: 0.4, pivot: hip, axis: [0, 1, 0], swing: s * 0.32, lag: i * 0.75 }, 6, 5); }
    const root: P3 = [s * 0.035, 0.03, 0.44]; k.tube([root, [s * 0.09, 0.035, 0.56], [s * 0.17, 0.06, 0.68], [s * 0.21, 0.04, 0.8]], (t) => 0.0065 * (1 - 0.75 * t), { color: limb, thin: 0.5, pivot: root, axis: [0, 1, 0], swing: s * 0.1 }, 9, 4);
  });
  return k;
}

// ---------------------------------------------------------------- Rafinesquina
/** How far apart its valves open here, in radians. The hinge would let them gape 40 to 45 degrees (doi.org/10.1111/pala.12697). */
const GAPE = 0.75;
/** 1 unit wide, hinge at the back. The bulging half is on top, which is one of two ways it may have lain. */
function lampshell(k: Kit): Kit {
  const nu = Math.max(5, Math.round(9 * k.detail)), nv = Math.round(72 * k.detail), edge = (c: number, s: number) => 1 / Math.pow(Math.pow(Math.abs(c) / 0.5, 2.5) + Math.pow(Math.abs(s) / 0.76, 2.5), 0.4);
  const half = (dome: number, y0: number) => (u: number, v: number): P3 => { const a = v * Math.PI, c = Math.cos(a), s = Math.sin(a), r = edge(c, s) * (0.02 + 0.98 * u); return [c * r, y0 + dome * (1 - u ** 2.5) * smooth(-0.1, 0.25, u), s * r - 0.38]; };
  // Fine ribs of alternating size, crossed by growth lines, on bone and brown.
  const paint = (u: number, v: number): P3 => { const i = Math.round(v * nv), rib = i % 4 === 0 ? 1 : i % 2 === 0 ? 0.55 : 0.12, grow = 0.85 + 0.15 * Math.sin(u * u * 38); return mix3([0.2, 0.085, 0.045], [0.66, 0.4, 0.2], rib * 0.75 + 0.1 * Math.sin(v * 9)).map((x) => x * grow * (0.75 + 0.35 * u)) as P3; };
  k.surface(nu, nv, half(0.19, 0.035), { color: paint, pivot: [0, 0.03, -0.38], axis: [1, 0, 0], act: -GAPE });
  k.surface(nu, nv, half(0.05, 0.0), { color: (u, v) => mix3(paint(u, v), [0.7, 0.5, 0.34], 0.25) });
  // The feeding arms inside: two loops of fine threads. Their shape is a guess.
  both((s) => { for (let i = 0; i < 2; i++) k.tube([[s * 0.04, 0.03, -0.2], [s * (0.24 - i * 0.1), 0.045, -0.12], [s * (0.27 - i * 0.12), 0.05, 0.13 - i * 0.07], [s * 0.06, 0.045, 0.12 - i * 0.12]], () => 0.022, { color: [0.95, 0.5, 0.32], thin: 0.9, pivot: [0, 0.03, -0.38], axis: [1, 0, 0], act: -GAPE * 0.35 }, 12, 5); });
  return k;
}

// ---------------------------------------------------------------- Cyclonema
/** The coiled shell, 1 unit high with its tip up: 3.4 whorls with fine ridges running along them. `u` runs from the tip to the mouth. */
export function turban(u: number, v: number): P3 {
  const turns = 4.4, f = u * turns * TAU, s = Math.exp((u - 1) * 2.78) * smooth(-0.004, 0.05, u), r = 0.28 * s, a = v * TAU, out = 0.235 * s + Math.cos(a) * r; return [Math.cos(f) * out, 0.99 - 0.71 * s + Math.sin(a) * r * 1.02, Math.sin(f) * out];
}
export const turbanPaint = (u: number, v: number): P3 => { const rib = 0.5 + 0.5 * Math.cos(v * TAU * 12), grow = 0.9 + 0.1 * Math.sin(u * 160); return mix3([0.17, 0.085, 0.05], mix3([0.5, 0.3, 0.16], [0.68, 0.5, 0.3], u), rib * 0.8).map((x) => x * grow) as P3; };
function snail(k: Kit): Kit {
  const flesh: P3 = [0.52, 0.36, 0.25], tilt = 0.5, c = Math.cos(tilt), s = Math.sin(tilt);
  // The tip leans backwards over the foot.
  k.surface(Math.round(96 * k.detail), Math.round(48 * k.detail), (u, v) => { const [x, y, z] = turban(u, v), Y = y - 0.05; return [x, 0.09 + Y * c + z * s * 0.6, z * c - Y * s + 0.12]; }, { color: turbanPaint });
  k.surface(Math.round(14 * k.detail), Math.round(18 * k.detail), (u, v) => { const a = u * Math.PI, q = v * TAU, w = 0.2 * (1 - 0.35 * Math.cos(a)); return [Math.sin(a) * Math.cos(q) * w, 0.06 + Math.max(-0.06, Math.sin(a) * Math.sin(q) * 0.09) + (Math.sin(q) > 0 ? 0.13 * Math.sin(q) * Math.exp(-(((Math.cos(a) - 0.1) / 0.42) ** 2)) : 0), 0.06 + Math.cos(a) * 0.5]; }, { color: flesh, thin: 0.35, pivot: [0, 0.05, 0], axis: [1, 0, 0], lift: 0.012 });
  both((q) => k.tube([[q * 0.07, 0.09, 0.47], [q * 0.13, 0.15, 0.58], [q * 0.17, 0.14, 0.7]], (t) => 0.02 * (1 - 0.7 * t), { color: flesh, thin: 0.5, pivot: [q * 0.07, 0.09, 0.47], axis: [0, 1, 0], swing: q * 0.16 }, 6, 5)); return k;
}

// ---------------------------------------------------------------- Promopalaeaster and its clam
/** Five arms, 1 unit across. The special act bends the arms down, for standing humped over a shell. */
function starfish(k: Kit): Kit {
  const nu = Math.round(34 * k.detail), nv = Math.round(18 * k.detail), red: P3 = [0.46, 0.13, 0.055], knob: P3 = [0.85, 0.5, 0.24], pale: P3 = [0.75, 0.5, 0.32];
  for (let i = 0; i < 5; i++) {
    const q = (i / 5) * TAU, d: P3 = [Math.sin(q), 0, Math.cos(q)], e: P3 = [Math.cos(q), 0, -Math.sin(q)], pivot: P3 = [d[0] * 0.05, 0.04, d[2] * 0.05], bow = 0.03 * Math.sin(i * 2.4);
    const place = (r: number, x: number, y: number): P3 => { const b = bow * (r / 0.5) ** 2; return [d[0] * r + e[0] * (x + b), y, d[2] * r + e[2] * (x + b)]; }, wide = (t: number) => 0.085 * Math.pow(1 - t, 0.42) * (1 - 0.32 * t) + 0.004, bend = (u: number) => 1.22 * u, common = { pivot, axis: [d[2], 0, -d[0]] as P3 };
    // Rows of small plates run along each arm, with a row of larger ones along its edge.
    k.surface(nu, nv, (u, v) => { const a = v * TAU, w = wide(u) * (u < 0.12 ? lerp(1.25, 1, u / 0.12) : 1), top = Math.sin(a) > 0, row = 1 + (top ? 0.07 * Math.sin(u * 75) * Math.sin(a * 9) : 0); return place(u * 0.5, Math.cos(a) * w * row, 0.028 + Math.sin(a) * (top ? 0.075 * Math.pow(w / 0.085, 0.8) * row : 0.026)); }, { color: (u, v) => { const a = v * TAU, dots = Math.max(0, Math.sin(u * 75) * Math.sin(a * 9)), rim = bump(Math.sin(a), 0.22) * (0.6 + 0.4 * Math.sin(u * 95)); return Math.sin(a) < -0.2 ? pale : mix3(mix3(red, knob, dots * 0.7), knob, clamp(rim) * 0.75); }, ...common, act: (u) => bend(u) });
    // Tube feet along both edges.
    const feet = Math.round(9 * k.detail); for (let n = 0; n < feet; n++) both((s) => { const t = (n + 0.8) / (feet + 0.8), r = t * 0.5, w = wide(t); k.tube([place(r, s * w * 0.6, 0.03), place(r, s * w * 1.12, 0.018), place(r + 0.008, s * w * 1.28, 0)], (x) => 0.0065 * (1 + 0.5 * smooth(0.8, 1, x)), { color: [0.9, 0.66, 0.42], thin: 0.7, ...common, act: bend(t) }, 4, 4); });
  }
  k.ball([0, 0.045, 0], [0.095, 0.06, 0.095], { color: (u, v) => mix3(red, knob, 0.5 * Math.max(0, Math.sin(u * 30) * Math.sin(v * 40))) }, 10, 16); return k;
}
/** Cuneamya, a clam that lived partly buried: 1 unit long, hinge upwards. The act lets the two halves gape. */
function clam(k: Kit): Kit {
  both((s) => k.surface(Math.round(14 * k.detail), Math.round(26 * k.detail), (u, v) => { const a = v * TAU, r = u, z = Math.cos(a) * 0.5 * r + 0.16 * (1 - r), y = Math.sin(a) * 0.33 * r * (1 + 0.12 * Math.cos(a)) + 0.2 * (1 - r) - 0.05; return [s * 0.17 * Math.pow(Math.max(0, 1 - r ** 2.2), 0.7), y, z]; }, { color: (u) => mix3([0.27, 0.24, 0.19], [0.62, 0.56, 0.44], 0.5 + 0.5 * Math.sin(u * u * 52)), pivot: [0, 0.26, 0], axis: [0, 0, 1], act: s * 0.42 })); return k;
}

const flock = (n: number, k: Kit, roughness: number, coat: number, grain: number, curl?: Curl) => new Flock(n, k, { wave: 0, roughness, coat, grain, ...(curl ? { curl } : {}) });
export const flexiFlock = (n: number, detail: number) => flock(n, flexi(new Kit(detail)), 0.5, 0.35, 0.45, FLEXI_CURL);
export const lampFlock = (n: number, detail: number) => flock(n, lampshell(new Kit(detail)), 0.6, 0.25, 0.2);
export const snailFlock = (n: number, detail: number) => flock(n, snail(new Kit(detail)), 0.4, 0.5, 0.25);
export const starFlock = (n: number, detail: number) => flock(n, starfish(new Kit(detail)), 0.65, 0.2, 0.8);
export const clamFlock = (n: number, detail: number) => flock(n, clam(new Kit(detail)), 0.55, 0.3, 0.2);
