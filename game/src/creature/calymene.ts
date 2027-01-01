import { clamp, lerp, smooth } from '../core/noise.ts';
import { both, coil, Flock, Kit, type Curl, type P3 } from './kit.ts';

/**
 * Calymene blumenbachii, one unit long with its head towards +z. From fossils: a wide head with rounded corners and an upturned edge in front, a bell-shaped middle with three pairs of lumps that shrink forwards, small eyes set far apart, a trunk of 13 rings, a small ribbed tail, and a skin full of fine grains. It rolled up so that its tail met its head.
 * Legs and feelers of its kind are known from relatives only, and the colours are ours.
 */
const mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], hump = (d: number, w: number) => Math.exp(-((d / w) ** 2)), wrap = (t: number) => t - Math.floor(t);
const HEAD = 0.2, TAIL = -0.33, RINGS = 13, WIDE = 0.315;
/** It rolls about a line high in its body, so that the sides close to a ball. */ export const CALYMENE_CURL: Curl = { hinge: 0.125, turn: 6.6, back: 0.2 };
/** Half its width along its length. */
export function calymeneWidth(z: number): number { if (z > HEAD) return WIDE * Math.pow(Math.max(0, 1 - ((z - HEAD) / (0.5 - HEAD)) ** 2.25), 0.5) * lerp(1, 0.985, hump(z - HEAD, 0.02)); if (z > TAIL) return WIDE * lerp(0.57, 0.97, 1 - (1 - (z - TAIL) / (HEAD - TAIL)) ** 1.75); return WIDE * 0.565 * Math.pow(Math.max(0, 1 - ((TAIL - z) / (0.5 + TAIL)) ** 2), 0.55); }
/** Height and shade of the shell at one spot. */
function shell(z: number, x: number, fine: number): { y: number; dark: number; grain: number } {
  const w = Math.max(1e-4, calymeneWidth(z)), ax = Math.abs(x), u = clamp(ax / w), full = Math.pow(w / WIDE, 0.75), grain = Math.sin(z * 151 + 3 * Math.sin(x * 47)) * Math.sin(x * 163 + 2 * Math.sin(z * 61)); let y = 0.016 + 0.105 * full * Math.pow(1 - u ** 2.7, 0.62), dark = 0;
  if (z > HEAD) {
    const t = (z - HEAD) / (0.5 - HEAD), a = lerp(0.112, 0.064, smooth(0.02, 0.7, t)), front = Math.sqrt(Math.max(0, 1 - clamp((t - 0.3) / 0.47) ** 2.4)), mid = Math.pow(Math.max(0, 1 - (x / a) ** 2), 0.6); y += 0.072 * front * mid;
    // The furrow round the middle part, and the three lumps on each side of it.
    const g = hump(ax - a * 1.03, 0.013) * smooth(0.82, 0.7, t) + hump(t - 0.79, 0.04) * smooth(0.1, 0.05, ax); y -= 0.027 * g; dark += 0.85 * g; for (const [q, r, s] of [[0.2, 0.098, 0.036], [0.41, 0.079, 0.025], [0.56, 0.066, 0.016]]) { const l = Math.hypot((ax - r) / 1.05, (z - HEAD) - q * (0.5 - HEAD)) / s; y += 0.03 * hump(l, 0.8) * (s / 0.036) ** 0.7; dark += 0.5 * hump(l - 1.22, 0.22); }
    // The upturned edge in front, the ring at the back, and the eyes.
    y += 0.036 * hump(t - 0.955, 0.06) * (1 - u * 0.45); dark += 0.35 * hump(t - 0.875, 0.035) * (1 - u); const back = hump(t - 0.095, 0.03); y -= 0.024 * back; dark += 0.65 * back; const rim = hump(u - 0.9, 0.05) * smooth(0.05, 0.3, t); y += 0.008 * rim; dark += 0.3 * hump(u - 0.82, 0.035) * smooth(0.1, 0.4, t); const eye = Math.hypot((ax - 0.178) / 0.028, (z - HEAD - 0.125) / 0.036); y += 0.031 * Math.exp(-(eye ** 4)); dark += 1.1 * hump(eye - 0.15, 0.55);
    y += 0.0016 * fine * grain * (1 - clamp(g + back)) * smooth(1, 0.8, u);
  } else {
    const tail = z < TAIL, seg = tail ? 0.028 : (HEAD - TAIL) / RINGS, t = wrap((tail ? TAIL - z : HEAD - z) / seg), fade = tail ? smooth(-0.49, -0.42, z) : 1, a = lerp(0.046, 0.104, smooth(-0.49, HEAD, z)), ring = Math.sin(Math.PI * t); y += 0.06 * Math.pow(Math.max(0, 1 - (x / a) ** 2), 0.55) * (tail ? fade : 1); const g = hump(ax - a, 0.012); y -= 0.022 * g; dark += 0.7 * g;
    y += (ring ** 0.6 * 0.026 - 0.013) * fade * (ax > a ? 0.85 : 1); dark += 0.85 * hump(Math.min(t, 1 - t), 0.11) * fade; if (ax > a) { const f = hump(t - 0.45, 0.09) * fade * smooth(1, 0.75, u); y -= 0.011 * f; dark += 0.4 * f; y -= 0.012 * (1 - ring) * smooth(0.82, 1, u); } else y += 0.008 * hump(ax - a * 0.82, 0.014) * ring * fade; y += 0.0014 * fine * grain * ring;
  } return { y, dark: clamp(dark), grain };
}
export function calymene(k: Kit): Kit {
  const brown: P3 = [0.46, 0.25, 0.12], deep: P3 = [0.075, 0.04, 0.03], pale: P3 = [0.88, 0.67, 0.4], moss: P3 = [0.3, 0.27, 0.12], limb: P3 = [0.56, 0.33, 0.16], fine = clamp((k.detail - 0.7) * 2), nu = Math.round(128 * k.detail), nv = Math.round(21 * k.detail) * 2, Z = (u: number) => 0.5 - 0.35 * (0.5 - 0.5 * Math.cos(Math.PI * u)) - 0.65 * u, X = (z: number, v: number) => (2 * v - 1) * calymeneWidth(z);
  k.surface(nu, nv, (u, v) => { const z = Z(u), x = X(z, v); return [x, shell(z, x, fine).y, z]; }, { color: (u, v) => { const z = Z(u), x = X(z, v), s = shell(z, x, fine), side = clamp(Math.abs(x) / Math.max(1e-3, calymeneWidth(z))), band = smooth(-0.2, 0.8, Math.sin(z * 24 + side * 4)), lit = clamp(s.y * 4.4 - 0.1); return mix3(mix3(mix3(mix3(brown, moss, 0.5 * smooth(0.35, 0.9, side)), pale, lit * (0.38 + 0.42 * band)), pale, 0.1 * fine * Math.max(0, s.grain) * (1 - s.dark)), deep, s.dark * 0.96); } });
  // The underside of the edge, so that nobody looks into a hollow shell.
  k.surface(Math.max(10, Math.round(40 * k.detail)), 8, (u, v) => { const z = Z(0.012 + u * 0.976), x = X(z, v); return [x * 0.97, Math.min(shell(z, x, 0).y - 0.022, 0.022 + 0.05 * (1 - (2 * v - 1) ** 2)), z * 0.98]; }, { color: mix3(limb, pale, 0.4) });
  k.guess(() => both((s) => {
    for (let i = 0; i < 16; i++) { const z = 0.32 - i * 0.047, w = calymeneWidth(z), hip: P3 = [s * 0.05, 0.05, z]; k.tube([hip, [s * w * 0.56, 0.06, z + 0.004], [s * w * 0.88, 0.016, z - 0.014], [s * (w - 0.006), -0.006, z - 0.022]], (t) => 0.0125 * (1 - 0.66 * t), { color: (t) => mix3(limb, deep, 0.5 * smooth(0.75, 1, t)), thin: 0.35, pivot: hip, axis: [0, 1, 0], swing: s * 0.3, lag: i * 0.75 }, 7, 6); }
    const root: P3 = [s * 0.035, 0.03, 0.44]; k.tube([root, [s * 0.1, 0.04, 0.56], [s * 0.19, 0.085, 0.68], [s * 0.25, 0.05, 0.82]], (t) => 0.0066 * (1 - 0.75 * t) * (1 + 0.14 * Math.sin(t * 110)), { color: (t) => mix3(limb, deep, 0.4 * t), thin: 0.5, pivot: root, axis: [0, 1, 0], swing: s * 0.13 }, 18, 5);
  })); return k;
}
export const calymeneFlock = (count: number, detail: number): Flock => new Flock(count, calymene(new Kit(detail)), { wave: 0, roughness: 0.46, coat: 0.55, grain: 0.5, curl: CALYMENE_CURL });
/** Where the body has to be put so that the ball turns about its own middle: `ground` is where it touches, `spin` how far it has rolled. */
export function rolled(p: { x: number; y: number; z: number }, length: number, yaw: number, ball: number, spin: number, pitch: number): { x: number; y: number; z: number; pitch: number } { const c = coil(CALYMENE_CURL, ball), a = pitch * (1 - ball) - spin, m = c.middle * length * smooth(0, 0.5, ball), s = Math.sin(a), k = Math.cos(a); return { x: p.x + Math.sin(yaw) * s * m, y: p.y + c.sink * length + m - k * m, z: p.z + Math.cos(yaw) * s * m, pitch: a }; }
