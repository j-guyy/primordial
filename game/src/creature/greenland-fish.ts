import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, smooth } from '../core/noise.ts';
import { both, type P3 } from './kit.ts';
import { egg, Hide, loft, rod, Solid, Stance, type Hold, type Paint } from './flesh.ts';
import { EYE, line } from './greenland-limbed.ts';

/**
 * The fish of East Greenland's rivers, about 360 million years ago. Eusthenodon and Holoptychius are lobe-finned hunters, Oervigia a lungfish that crushes and
 * sucks up small food, Remigolepis a small armoured fish with arms of bone. What is known of each is in data/greenland.ts; the colours are ours.
 */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const end = (t: number) => Math.sqrt(clamp((1 - t) / 0.14));
export type FishKind = 'eusthenodon' | 'holoptychius' | 'oervigia' | 'remigolepis' | 'orthacanthus';
/** An upright fin with its foot between two places along z. `up` 1 is on the back. */
interface Sail { up: 1 | -1; from: number; to: number; high: number; lean: number }
/** A pair of fins with a fleshy stem: where it leaves the body, which way it points and how long and wide it is. */
interface Oar { z: number; low: number; out: P3; stem: number; long: number; wide: number }
interface Plan {
  head: number; wide(z: number): number; up(z: number): number; down(z: number): number; mid(z: number): number; box?(z: number): number;
  eye: { z: number; high: number; r: number; flat?: number }; jaw?: { at: number; lip: number; teeth: number; long: number; fang: number; gape: number }; sails: Sail[]; oars: Oar[]; tail: { from: number; top(t: number): number; low(t: number): number; lean: number };
  scales: number; bend: number; armour?: { end: number; arm: number }; /** A shark: slits over its gills, no scales, and a spine on the back of its head. */ shark?: { spine: number }; skin: { back: P3; side: P3; belly: P3; dark: P3; fin: P3; spots: number };
}
const PLAN: Record<FishKind, Plan> = {
  // A long fish that waits and strikes: its fins sit far back, so that one beat throws it forwards.
  eusthenodon: {
    head: 0.27, wide: line([-0.5, 0.003], [-0.38, 0.017], [-0.22, 0.04], [0, 0.062], [0.2, 0.066], [0.3, 0.058], [0.4, 0.05], [0.47, 0.036], [0.492, 0.022], [0.5, 0.007]), up: line([-0.5, 0.004], [-0.38, 0.026], [-0.2, 0.055], [0, 0.073], [0.16, 0.074], [0.28, 0.058], [0.38, 0.04], [0.46, 0.025], [0.49, 0.015], [0.5, 0.005]), down: line([-0.5, 0.004], [-0.38, 0.026], [-0.2, 0.052], [0, 0.07], [0.2, 0.068], [0.3, 0.056], [0.4, 0.04], [0.47, 0.025], [0.492, 0.014], [0.5, 0.005]), mid: line([-0.5, 0.004], [0.2, 0], [0.5, -0.012]),
    eye: { z: 0.418, high: 0.42, r: 0.0098 }, jaw: { at: 0.3, lip: 0.2, teeth: 17, long: 0.0055, fang: 0.0145, gape: 0.5 },
    sails: [{ up: 1, from: -0.1, to: -0.165, high: 0.062, lean: 0.9 }, { up: 1, from: -0.205, to: -0.29, high: 0.08, lean: 0.85 }, { up: -1, from: -0.215, to: -0.295, high: 0.074, lean: 0.85 }],
    oars: [{ z: 0.225, low: 0.5, out: [0.62, -0.42, -0.66], stem: 0.05, long: 0.098, wide: 0.034 }, { z: -0.075, low: 0.78, out: [0.4, -0.6, -0.7], stem: 0.034, long: 0.07, wide: 0.026 }],
    tail: { from: -0.33, top: (t) => 0.098 * smooth(0, 0.42, t) * (1 - 0.86 * smooth(0.52, 0.86, t)) * end(t), low: (t) => 0.106 * smooth(0, 0.4, t) * (1 - 0.86 * smooth(0.52, 0.86, t)) * end(t), lean: 0.75 }, scales: 74, bend: 1,
    skin: { back: [0.1, 0.105, 0.055], side: [0.34, 0.31, 0.15], belly: [0.7, 0.64, 0.44], dark: [0.045, 0.045, 0.028], fin: [0.27, 0.2, 0.1], spots: 0.75 },
  },
  // Deep and heavy, in big round scales, with long narrow fins behind its head.
  holoptychius: {
    head: 0.28, wide: line([-0.5, 0.003], [-0.36, 0.018], [-0.2, 0.046], [0.02, 0.084], [0.2, 0.088], [0.32, 0.078], [0.42, 0.061], [0.475, 0.042], [0.493, 0.026], [0.5, 0.008]), up: line([-0.5, 0.004], [-0.36, 0.022], [-0.22, 0.062], [0, 0.125], [0.16, 0.124], [0.3, 0.092], [0.4, 0.065], [0.47, 0.04], [0.492, 0.022], [0.5, 0.007]), down: line([-0.5, 0.004], [-0.36, 0.024], [-0.22, 0.06], [0, 0.112], [0.2, 0.108], [0.32, 0.082], [0.42, 0.056], [0.475, 0.036], [0.493, 0.02], [0.5, 0.007]), mid: line([-0.5, 0.06], [-0.4, 0.028], [-0.25, 0.004], [0.2, 0], [0.5, -0.016]),
    eye: { z: 0.428, high: 0.45, r: 0.0095 }, jaw: { at: 0.318, lip: 0.24, teeth: 15, long: 0.005, fang: 0.0135, gape: 0.42 },
    sails: [{ up: 1, from: -0.1, to: -0.16, high: 0.05, lean: 1 }, { up: 1, from: -0.195, to: -0.285, high: 0.1, lean: 0.85 }, { up: -1, from: -0.205, to: -0.275, high: 0.088, lean: 0.9 }],
    oars: [{ z: 0.215, low: 0.05, out: [0.6, -0.34, -0.72], stem: 0.125, long: 0.185, wide: 0.022 }, { z: -0.055, low: 0.8, out: [0.4, -0.6, -0.7], stem: 0.05, long: 0.085, wide: 0.024 }],
    tail: { from: -0.31, top: (t) => 0.036 * smooth(0, 0.4, t) * (1 - 0.7 * smooth(0.8, 1, t)) * end(t), low: (t) => 0.135 * smooth(0, 0.42, t) * (1 - 0.88 * smooth(0.5, 0.95, t)) * end(t), lean: 0.7 }, scales: 34, bend: 0.85,
    skin: { back: [0.15, 0.1, 0.05], side: [0.47, 0.33, 0.13], belly: [0.76, 0.62, 0.36], dark: [0.055, 0.036, 0.022], fin: [0.34, 0.19, 0.08], spots: 0.3 },
  },
  // Only its skull is known: the body follows Scaumenacia and Fleurantia, lungfish of about the same time.
  oervigia: {
    head: 0.29, wide: line([-0.5, 0.003], [-0.36, 0.014], [-0.18, 0.036], [0.05, 0.058], [0.22, 0.062], [0.34, 0.056], [0.44, 0.042], [0.485, 0.027], [0.5, 0.007]), up: line([-0.5, 0.004], [-0.36, 0.02], [-0.18, 0.05], [0.05, 0.082], [0.2, 0.08], [0.34, 0.06], [0.44, 0.04], [0.485, 0.024], [0.5, 0.007]), down: line([-0.5, 0.004], [-0.36, 0.02], [-0.18, 0.048], [0.05, 0.076], [0.22, 0.072], [0.34, 0.056], [0.44, 0.038], [0.485, 0.022], [0.5, 0.007]), mid: line([-0.5, 0.045], [-0.38, 0.018], [-0.2, 0.002], [0.2, 0], [0.5, -0.014]),
    eye: { z: 0.4, high: 0.36, r: 0.0088 }, jaw: { at: 0.415, lip: 0.36, teeth: 0, long: 0, fang: 0, gape: 0.42 }, sails: [{ up: 1, from: -0.02, to: -0.07, high: 0.024, lean: 0.9 }, { up: 1, from: -0.08, to: -0.33, high: 0.07, lean: 0.7 }, { up: -1, from: -0.235, to: -0.29, high: 0.082, lean: 0.95 }],
    oars: [{ z: 0.23, low: 0.5, out: [0.6, -0.45, -0.66], stem: 0.12, long: 0.165, wide: 0.024 }, { z: -0.1, low: 0.8, out: [0.42, -0.6, -0.68], stem: 0.1, long: 0.14, wide: 0.022 }],
    tail: { from: -0.33, top: (t) => 0.02 * smooth(0, 0.3, t) * (1 - 0.6 * smooth(0.8, 1, t)) * end(t), low: (t) => 0.11 * smooth(0, 0.42, t) * (1 - 0.8 * smooth(0.45, 1, t)) * end(t), lean: 0.65 }, scales: 58, bend: 1.1,
    skin: { back: [0.16, 0.12, 0.1], side: [0.4, 0.27, 0.19], belly: [0.72, 0.55, 0.4], dark: [0.06, 0.042, 0.036], fin: [0.3, 0.17, 0.12], spots: 0.55 },
  },
  // Armour round its head and chest, and a soft tail behind. No fin on its back and none under its belly.
  remigolepis: {
    head: 0.3, wide: line([-0.5, 0.003], [-0.36, 0.012], [-0.2, 0.03], [-0.06, 0.058], [0.02, 0.094], [0.16, 0.112], [0.3, 0.1], [0.4, 0.08], [0.46, 0.056], [0.49, 0.03], [0.5, 0.01]), up: line([-0.5, 0.004], [-0.36, 0.016], [-0.2, 0.036], [-0.06, 0.056], [0.03, 0.084], [0.15, 0.104], [0.28, 0.086], [0.4, 0.058], [0.46, 0.038], [0.49, 0.022], [0.5, 0.008]), down: line([-0.5, 0.004], [-0.36, 0.016], [-0.2, 0.032], [-0.05, 0.046], [0.05, 0.052], [0.3, 0.05], [0.44, 0.036], [0.49, 0.018], [0.5, 0.007]), mid: line([-0.5, 0.046], [-0.38, 0.018], [-0.2, 0], [0.5, -0.004]), box: line([-0.12, 2], [0.02, 2.5], [0.2, 2.7], [0.4, 2.4], [0.5, 2]),
    eye: { z: 0.415, high: 0.9, r: 0.0115, flat: 1 }, sails: [], oars: [], tail: { from: -0.3, top: (t) => 0.022 * smooth(0, 0.3, t) * (1 - 0.6 * smooth(0.7, 1, t)) * end(t), low: (t) => 0.1 * smooth(0, 0.4, t) * (1 - 0.82 * smooth(0.45, 1, t)) * end(t), lean: 0.7 }, scales: 0, bend: 1.25, armour: { end: -0.035, arm: 0.2 },
    skin: { back: [0.2, 0.13, 0.075], side: [0.42, 0.29, 0.16], belly: [0.7, 0.58, 0.4], dark: [0.07, 0.045, 0.03], fin: [0.36, 0.22, 0.12], spots: 0.5 },
  },
  // A river shark of Texas, long after the others: a fin all along its back, a pointed tail, and a barbed spine behind its head.
  orthacanthus: {
    head: 0.33, wide: line([-0.5, 0.002], [-0.4, 0.007], [-0.25, 0.018], [-0.05, 0.036], [0.12, 0.048], [0.26, 0.052], [0.35, 0.055], [0.42, 0.051], [0.465, 0.04], [0.489, 0.025], [0.5, 0.008]), up: line([-0.5, 0.003], [-0.4, 0.01], [-0.25, 0.027], [-0.05, 0.047], [0.15, 0.056], [0.3, 0.049], [0.4, 0.037], [0.46, 0.026], [0.49, 0.014], [0.5, 0.005]), down: line([-0.5, 0.003], [-0.4, 0.01], [-0.25, 0.025], [-0.05, 0.045], [0.15, 0.053], [0.3, 0.046], [0.42, 0.034], [0.475, 0.023], [0.491, 0.013], [0.5, 0.005]), mid: line([-0.5, 0.012], [-0.3, 0.002], [0.2, 0], [0.5, -0.008]), box: line([-0.1, 2], [0.3, 2.2], [0.42, 2.5], [0.5, 2.4]),
    eye: { z: 0.437, high: 0.5, r: 0.0075 }, jaw: { at: 0.372, lip: 0.34, teeth: 15, long: 0.0055, fang: 0.0085, gape: 0.55 }, sails: [{ up: 1, from: 0.27, to: -0.37, high: 0.05, lean: 0.55 }, { up: -1, from: -0.13, to: -0.175, high: 0.05, lean: 1 }, { up: -1, from: -0.2, to: -0.24, high: 0.044, lean: 1 }],
    oars: [{ z: 0.285, low: 0.62, out: [0.72, -0.34, -0.6], stem: 0.085, long: 0.135, wide: 0.033 }, { z: -0.03, low: 0.8, out: [0.5, -0.5, -0.7], stem: 0.05, long: 0.085, wide: 0.024 }],
    tail: { from: -0.385, top: (t) => 0.024 * smooth(0, 0.3, t) * end(t), low: (t) => 0.021 * smooth(0, 0.35, t) * end(t), lean: 0.7 }, scales: 0, bend: 1.3, shark: { spine: 0.13 },
    skin: { back: [0.13, 0.11, 0.07], side: [0.33, 0.27, 0.16], belly: [0.72, 0.64, 0.47], dark: [0.05, 0.042, 0.03], fin: [0.24, 0.18, 0.1], spots: 0.55 },
  },
};
const CHAIN = [0.12, 0.01, -0.09, -0.18, -0.265, -0.34, -0.41, -0.465];
export class FishHide extends Hide {
  readonly plan: Plan;
  constructor(kind: FishKind, detail = 1) {
    super(); const tiny = detail < 0.15; if (tiny) this.coarse = 0.36; const P = (this.plan = PLAN[kind]), A = P.armour, start = P.head - 0.03, spots = A ? CHAIN.filter((z) => z < A.end) : CHAIN; let last = this.bone('head', -1, [0, 0, start]); const chain = [last, ...spots.map((z, i) => (last = this.bone(`back${i}`, last, [0, P.mid(z), z])))], zs = [A ? A.end + 0.03 : start, ...spots];
    const along: Hold = (p) => { const z = p[2]; let i = 0; while (i < zs.length - 1 && z < zs[i + 1]) i++; if (z >= zs[0] || i >= zs.length - 1) return [[chain[z >= zs[0] ? 0 : zs.length - 1], 1]]; const t = smooth(0, 1, (zs[i] - z) / (zs[i] - zs[i + 1])); return [[chain[i], 1 - t], [chain[i + 1], t]]; };
    const trunk = loft(-0.5, 0.5, (z) => ({ w: P.wide(z), up: P.up(z), down: P.down(z), mid: P.mid(z), n: P.box?.(z) })), J = P.jaw, E = P.eye, C = P.skin;
    const a0 = Math.asin(clamp(E.high)), eye = (q: number): P3 => [q * P.wide(E.z) * Math.cos(a0) * (E.flat ? 0.5 : 0.93), P.mid(E.z) + P.up(E.z) * E.high * (E.flat ? 1.04 : 0.93), E.z];
    const body = new Solid().add(trunk, along); both((q) => { const [x, y, z] = eye(q); body.add(egg([x * 0.97, y - E.r * 0.2, z], [E.r * 1.35, E.r * 1.25, E.r * 1.6]), along, 0.016); body.carve(egg([x + q * E.r * (E.flat ? 0.1 : 0.45), y + E.r * (E.flat ? 0.6 : 0.25), z], [E.r * 1.02, E.r * 1.02, E.r * 1.06]), 0.003); if (!A) body.carve(egg([q * P.wide(0.474) * 0.8, P.mid(0.474) + P.up(0.474) * 0.42, 0.474], [0.0026, 0.0026, 0.0034]), 0.003); });
    // A cover of bone over the gills, with a fold behind it.
    const lid = (x: number, y: number, z: number) => z - (P.head - 0.02 - 6 * (y - P.mid(P.head) + 0.012) ** 2); if (P.shark) for (let i = 0; i < 5; i++) body.carve((x, y, z) => Math.max(Math.abs(z - P.head + 0.006 + i * 0.0125 + 2.2 * (y - P.mid(z)) ** 2) - 0.0014, -(trunk(x, y, z) + 0.0055), Math.abs(y - P.mid(z) + 0.006) - P.down(z) * (0.6 - 0.05 * i)), 0.004);
    else if (!A) body.carve((x, y, z) => Math.max(Math.abs(lid(x, y, z)) - 0.0018, -(trunk(x, y, z) + 0.006), y - P.mid(z) - P.up(z) * 0.55), 0.007);
    // Plates of the armour meet in fine seams, and the shield ends in an open rim round the tail.
    const plates = (x: number, y: number, z: number) => { const ax = Math.abs(x), up = (y - P.mid(z)) / (y > P.mid(z) ? P.up(z) : P.down(z)), g = (d: number, w = 0.0016) => Math.exp(-((d / w) ** 2)), h = (z - P.head) / (0.5 - P.head), roof = P.wide(z) * 0.62; return Math.max(up > 0 ? Math.max(g(ax) * smooth(0.75, 0.6, h), g(ax - roof) * smooth(0.85, 0.7, h), ax < roof ? Math.max(g(h * 0.2 - 0.075 - ax * 0.25), g(h * 0.2 - 0.022)) : 0) : 0, up < 0.62 && up > -0.45 ? g((h - 0.27 - 0.5 * (up - 0.1) ** 2) * 0.2) : 0, up < -0.5 ? Math.max(g(ax), g(ax - P.wide(z) * 0.42)) * smooth(0.95, 0.8, h) : 0); };
    const seams = (x: number, y: number, z: number) => { if (P.shark) return 0; if (!A) return z > P.head - 0.03 ? plates(x, y, z) : 0; const ax = Math.abs(x), up = (y - P.mid(z)) / P.up(z), g = (d: number, w = 0.0022) => Math.exp(-((d / w) ** 2)); return Math.max(g(z - 0.325 - ax * 0.25), z < 0.325 && up > 0 ? Math.max(g(ax - 0.04 - 0.02 * Math.sin((z - 0.02) * 12)) * (z > A.end ? 1 : 0), ax < 0.045 ? g(z - 0.13 - ax * 0.6) : g(z - 0.16 + (ax - 0.045) * 0.8)) : 0, up < 0.12 ? g(y - P.mid(z) + 0.012) : 0, z > 0.325 && up > 0 ? Math.max(g(Math.hypot(ax / 1.9, z - 0.408) - 0.021, 0.0018), g(ax - 0.018) * smooth(0.396, 0.385, z), g(ax - 0.062) * 0.7) : 0); };
    if (A) both((q) => body.carve(rod([0, P.mid(0.488) - 0.016, 0.491], [q * 0.03, P.mid(0.488) - 0.02, 0.474], 0.0028, 0.0022), 0.004)); // a small mouth, low on the snout
    if (A) { const inner: Solid['at'] = (x, y, z) => { const c = clamp(z, -0.5, 0.5); return trunk(x / 0.86, P.mid(c) + (y - P.mid(c)) / 0.86, z); }; body.lumps[0].d = (x, y, z) => { const t = smooth(A.end + 0.006, A.end - 0.004, z); return lerp(trunk(x, y, z) + 0.0011 * seams(x, y, z), inner(x, y, z), t); }; }
    const lip = (z: number) => P.mid(z) - P.down(z) * (J ? lerp(J.lip * 1.6, J.lip * 0.4, smooth(J.at, 0.48, z)) : 0.3), hinge = J ? this.bone('jaw', this.id('head'), [0, lip(J.at), J.at]) : 0;
    const pecs = P.oars.flatMap((o, i) => [1, -1].map((q) => { const on = o.z > CHAIN[0] ? 0 : chain[zs.findIndex((z, k) => o.z <= z && o.z > (zs[k + 1] ?? -1)) + 1] ?? 0, x = q * P.wide(o.z) * Math.sqrt(1 - o.low ** 2) * 0.9; return { o, q, at: [x, P.mid(o.z) - P.down(o.z) * o.low * 0.9, o.z] as P3, b: this.bone(`oar${i}${q > 0 ? 'L' : 'R'}`, on, [x, P.mid(o.z) - P.down(o.z) * o.low * 0.9, o.z]) }; }));
    for (const f of P.sails) { const m = lerp(f.from, f.to, 0.42), long = (f.from - f.to) * 0.42; body.add(egg([0, P.mid(m) + f.up * (f.up > 0 ? P.up(m) : P.down(m)), m - f.high * 0.12], [0.0085, f.high * 0.26, long]), along, 0.012); }
    const flat: P3 = [0.35, 0.85, -0.25], unit = (v: P3): P3 => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };
    for (const { o, q, at, b } of pecs) { const d = unit([q * o.out[0], o.out[1], o.out[2]]), end: P3 = [at[0] + d[0] * o.stem, at[1] + d[1] * o.stem, at[2] + d[2] * o.stem]; body.add(rod(at, end, o.wide * 0.62, o.wide * 0.2, unit([q * flat[0], flat[1], flat[2]]), 0.5), b, 0.016); }
    // Arms of bone in one piece. Its relatives had a joint half way; Remigolepis did not.
    if (A) both((q) => { const b = this.bone(q > 0 ? 'armL' : 'armR', this.id('head'), [q * 0.097, -0.022, 0.255]), tip: P3 = [q * 0.176, -0.052, 0.255 - A.arm * 0.92], half: P3 = [q * 0.138, -0.037, 0.255 - A.arm * 0.46]; body.add(egg([q * 0.1, -0.022, 0.255], [0.017, 0.015, 0.018]), b, 0.004).add(rod([q * 0.1, -0.022, 0.255], half, 0.015, 0.021, [0, 1, 0], 0.45), b, 0.01).add(rod(half, tip, 0.021, 0.0085, [0, 1, 0], 0.42), b, 0.012); });
    const paint = (p: P3): Paint => {
      const [x, y, z] = p, up = clamp((y - P.mid(z)) / ((y > P.mid(z) ? P.up(z) : P.down(z)) + 1e-4), -1.2, 1.2), out = trunk(x, y, z), fin = smooth(0.004, 0.014, out), isHead = A ? smooth(A.end - 0.004, A.end + 0.004, z) : smooth(-0.004, 0.004, lid(x, y, z)), wave = 0.12 * Math.sin(z * 39 + 2 * Math.sin(z * 17));
      const spot = smooth(0.35, 0.75, Math.sin(z * 71 + 2.2 * Math.sin(y * 60)) * Math.sin(y * 74 + 1.7 * Math.sin(z * 43)) + 0.25 * Math.sin(z * 23)) * C.spots; let c = mix3(mix3(C.belly, C.side, smooth(-0.85, -0.2, up + wave)), C.back, smooth(-0.05, 0.75, up + wave)); c = mix3(c, C.dark, 0.72 * spot * smooth(-0.35, 0.15, up)); c = mix3(c, mix3(C.side, C.back, 0.4), 0.7 * fin);
      if (!A) { const lat = Math.exp(-(((y - P.mid(z) - P.up(z) * 0.08) / 0.0022) ** 2)) * (1 - isHead) * (1 - fin); c = mix3(c, C.dark, 0.4 * lat); }
      c = mix3(c, C.dark, isHead * 0.75 * seams(x, y, z)); const inside = J && z > J.at - 0.01 ? smooth(-0.0022, -0.005, trunk(x, y, z)) * (Math.hypot(Math.abs(x) - Math.abs(eye(1)[0]), y - eye(1)[1], z - E.z) > E.r * 1.7 ? 1 : 0) : 0; c = mix3(c, mix3([0.5, 0.25, 0.2], [0.2, 0.085, 0.07], smooth(0.46, J?.at ?? 0, z)), inside);
      return { color: c, thin: 0.05 + 0.12 * fin, scales: A || P.shark ? 0 : (1 - isHead) * (1 - 0.35 * fin), bone: inside > 0.3 ? -inside : P.shark ? 0 : isHead * (A ? 1 : 0.95) };
    };
    const cell = 0.0044 / Math.sqrt(detail), fine = 0.0032 / Math.sqrt(detail), lo: P3 = [-0.24, -0.22, -0.506], hi: P3 = [0.24, 0.17, 0.506];
    if (J) {
      const cave = (dy: number, deep: number) => (x: number, y: number, z: number) => { const c = clamp(z, J.at + 0.014, 0.484), a = x / (P.wide(c) * (J.teeth ? 0.76 : 0.62)), b = (y - lip(c) - dy) / (P.down(c) * deep); return (Math.hypot(a, b) - 1) * P.down(c) * deep + Math.abs(z - c); };
      const skull = new Solid(); skull.lumps.push(...body.lumps); skull.carve((_x, y, z) => Math.max(y - lip(z), J.at - 0.004 - z), 0.0016).carve(cave(0.002, 0.5), 0.002); const chin = new Solid().add(trunk, hinge).carve((_x, y, z) => lip(z) - 0.0006 - y, 0.0016).carve((_x, _y, z) => z - J.at + 0.016, 0.01).carve(cave(-0.001, 0.4), 0.002);
      const cut = lo[2] + Math.round((J.at - 0.04 - lo[2]) / cell) * cell; this.skin(skull, [-0.12, -0.12, cut], [0.12, 0.12, 0.506], fine, paint, 0.008, P.mid); this.skin(chin, [-0.12, -0.12, J.at - 0.04], [0.12, 0.08, 0.506], fine, paint, 0.008, P.mid); this.skin(body, lo, [hi[0], hi[1], cut + cell], cell, paint, 0.012, P.mid);
    } else this.skin(body, lo, hi, A ? 0.0036 / Math.sqrt(detail) : cell * 0.92, paint, 0.012, P.mid);
    const ray = (u: number, n: number) => Math.pow(Math.abs(Math.cos(u * n)), 4), web = (u: number, v: number, n: number): Paint => ({ color: mix3(mix3(C.fin, C.dark, 0.5 * ray(u, n) * smooth(0.1, 0.4, v)), mix3(C.fin, C.belly, 0.4), 0.35 * v), thin: 0.35 + 0.6 * v });
    both((q) => {
      const [x, y, z] = eye(q), look = new THREE.Vector3(q * (E.flat ? 0.35 : 0.92), E.flat ? 0.92 : 0.36, 0.16).normalize(), a = new THREE.Vector3(0, 0, 1).cross(look).normalize(), b = look.clone().cross(a); this.ball([x, y, z], [E.r, E.r, E.r], { color: EYE }, 0, 14);
      this.sheet(3, 22, (u, v) => { const t = lerp(0.62, 1.02, u), w = v * TAU, s = Math.sin(t) * E.r * 1.01, k = Math.cos(t) * E.r * 1.01; return [x + (a.x * Math.cos(w) + b.x * Math.sin(w)) * s + look.x * k, y + (a.y * Math.cos(w) + b.y * Math.sin(w)) * s + look.y * k, z + (a.z * Math.cos(w) + b.z * Math.sin(w)) * s + look.z * k]; }, (u) => ({ color: mix3([0.48, 0.4, 0.2], [0.24, 0.17, 0.08], u) }), 0);
      if (J && !tiny) for (let i = 0; i < J.teeth; i++) { const t = (i + 0.5) / J.teeth, zz = J.at + 0.022 + (0.488 - J.at - 0.024) * t, xx = P.wide(zz) * 0.88, big = i === J.teeth - 2 || i === J.teeth - 6 ? 1 : 0, long = J.long * (0.7 + 0.4 * Math.abs(Math.sin(i * 2.4))), f = big ? J.fang : long; this.tooth([q * xx * (big ? 0.84 : 1), lip(zz) + 0.0014, zz], [q * xx * (big ? 0.84 : 0.98), lip(zz) - f, zz - f * 0.22], big ? 0.0029 : 0.0014, 0); this.tooth([q * xx * (big ? 0.76 : 0.92), lip(zz + 0.004) - 0.0014, zz + 0.004], [q * xx * (big ? 0.76 : 0.92), lip(zz) + f * 0.85, zz], big ? 0.0027 : 0.0013, hinge); }
    });
    if (kind === 'holoptychius' && !tiny) both((q) => { for (let i = 0; i < 4; i++) { const zz = 0.478 - i * 0.005; this.tooth([q * 0.008, lip(zz) - 0.002, zz], [q * 0.0075, lip(zz) + 0.0125 - i * 0.002, zz - 0.004], 0.0021, hinge); } });
    if (P.shark) { const long = P.shark.spine, z0 = P.head + 0.035, y0 = P.mid(z0) + P.up(z0) * 0.9, at = (u: number): P3 => [0, y0 + long * 0.42 * u, z0 - long * 0.9 * u]; this.sheet(14, 8, (u, v) => { const a = v * TAU, r = 0.0042 * (1 - u) ** 0.6, [x, y, zz] = at(u); return [x + Math.cos(a) * r, y + Math.sin(a) * r, zz]; }, (u) => ({ color: mix3([0.5, 0.42, 0.28], [0.74, 0.66, 0.48], u) }), 0);
      if (!tiny) for (let i = 0; i < 9; i++) both((q) => { const p = at(0.42 + i * 0.06), r = 0.0042 * (0.58 - i * 0.06) ** 0.6; this.tooth([q * r * 0.7, p[1] - r * 0.4, p[2]], [q * (r + 0.0035), p[1] - r * 1.1, p[2] + 0.006], 0.0011, 0); }); }
    // A thick, scaled foot under every upright fin.
    for (const s of P.sails) this.sheet(26, 7, (u, v) => { const z = lerp(s.from, s.to, u), h = s.high * Math.sqrt(clamp(u / 0.3) * (2 - clamp(u / 0.3))) ** 0.7 * Math.pow(clamp(1 - u), s.from - s.to > 0.15 ? 0.5 : 0.42) * 1.08 * v, foot = P.mid(z) + s.up * (s.up > 0 ? P.up(z) : P.down(z)) * 0.88; return [0, foot + s.up * h, z - h * s.lean]; }, (u, v) => web(u, v, 34 * (s.from - s.to) / 0.09), along);
    // Fins with a stem: rays fan out all round it, longer behind.
    for (const { o, q, at, b } of pecs) { const d = unit([q * o.out[0], o.out[1], o.out[2]]), w = new THREE.Vector3(...d).cross(new THREE.Vector3(q * flat[0], flat[1], flat[2])).normalize().multiplyScalar(q); this.sheet(34, 6, (u, v) => { const a = (u - 0.5) * TAU * 0.9, tip = Math.cos(a), side = Math.sin(a), foot = o.stem * (0.52 + 0.4 * tip), len = lerp(0, 1, v), reach = foot + (o.long - o.stem * 0.8) * (0.32 + 0.68 * Math.max(0, tip)) * len, wide = side * o.wide * lerp(0.2, 1, len) * (side * q > 0 ? 1.15 : 0.95); return [at[0] + d[0] * reach + w.x * wide, at[1] + d[1] * reach + w.y * wide, at[2] + d[2] * reach + w.z * wide]; }, (u, v) => web(u, v, 60), b); }
    const T = P.tail, z = (t: number) => lerp(T.from, -0.498, t); for (const [s, high] of [[1, T.top], [-1, T.low]] as [1 | -1, (t: number) => number][]) this.sheet(56, 8, (u, v) => { const zz = z(u), h = s > 0 ? P.up(zz) : P.down(zz); return [0, P.mid(zz) + s * (h * 0.7 * (1 - v) + (h + high(u)) * v), zz - high(u) * v * T.lean]; }, (u, v) => web(u, v, 120), along);
  }
}

/** What a fish is asked to do: `strike` is a lunge, and `walk` lets Remigolepis row along the mud with its arms. */
export interface Gliding { /** Lengths a second. */ speed: number; turn?: number; climb?: number; jaw?: number; walk?: number; limp?: boolean }
/** A fish that swims: a wave runs down its back and grows towards the tail, harder the faster it goes. */
export class Fish {
  readonly hide: FishHide; readonly kind: FishKind; readonly stance: Stance; x = 0; y = 0; z = 0; yaw = 0; pitch = 0; phase = 0; private pace = 0; private bend = 0; private jaw = 0; private roll = 0; private t = 0;
  private readonly spine: number;
  private readonly steering?: Float32Array;
  private alive = 1;
  private push = 0;
  constructor(hide: FishHide, kind: FishKind) {
    this.spine = hide.bones.filter(b => b.name.startsWith('back')).length;
    if (kind === 'orthacanthus') this.steering = new Float32Array(this.spine);
    this.hide = hide; this.kind = kind; this.stance = new Stance(hide); }
  /** Forget the previous animal when a flood or a respawn reuses its rig. */
  resetMotion(phase = 0): void {
    this.steering?.fill(0);
    this.phase = phase;
    this.t = phase * TAU;
    this.alive = 1;
    this.push = this.pace = this.bend = this.pitch = this.roll = this.jaw = 0;
  }
  update(dt: number, go: Gliding): void {
    const L = this.stance.length, s = this.stance, h = this.hide, turn = go.turn ?? 0, k = this.hide.plan.bend; this.t += dt; this.pace = damp(this.pace, go.speed, 5, dt); this.bend = damp(this.bend, clamp(turn * 0.55, -0.9, 0.9), 5, dt); this.jaw = damp(this.jaw, go.jaw ?? 0, 18, dt); this.phase += dt * lerp(0.5, 2.6, clamp(this.pace / 1.4)); this.yaw += turn * dt; this.pitch = damp(this.pitch, clamp((go.climb ?? 0) * 1.1, -0.8, 0.8), 4, dt);
    const river = this.steering;
    const bank = river ? clamp(this.pace * 1.6) : 1;
    this.roll = damp(this.roll, turn * -0.16 * bank, 4, dt);
    if (river) this.alive = damp(this.alive, go.limp ? 0 : 1, 5, dt);
    const c = Math.cos(this.pitch); this.x += Math.sin(this.yaw) * c * this.pace * L * dt; this.z += Math.cos(this.yaw) * c * this.pace * L * dt; this.y += Math.sin(this.pitch) * this.pace * L * dt; s.place.set(this.x, this.y, this.z);
    // A burst starts with a strong stroke. On release, coast while the body catches up.
    if (river) this.push = damp(this.push, clamp(go.speed - this.pace, -0.65, 0.65), 18, dt);
    const drive = river ? lerp(0.09, 1, clamp((this.pace + this.push * 0.65) / 0.9)) * this.alive : lerp(0.25, 1, clamp(this.pace / 0.9));
    const W = this.phase * TAU, power = drive * k, e = new THREE.Euler(), own = new THREE.Quaternion(), set = (n: string, nod: number, side: number, roll = 0) => { const b = h.id(n); if (b >= 0) s.follow(b, own.setFromEuler(e.set(nod, side, roll, 'YXZ'))); };
    s.aim.setFromEuler(e.set(-this.pitch, this.yaw + 0.035 * power * Math.sin(W + 0.6), this.roll, 'YXZ')); s.at[0].set(...h.bones[0].at); s.turn[0].setFromEuler(e.set(0, this.bend * 0.1 * this.alive, 0));
    // The flexible river shark takes a turn progressively from head to tail.
    for (let i = 0; i < this.spine; i++) {
      const t = (i + 1 + (8 - this.spine)) / 8;
      const bend = river ? (river[i] = damp(river[i], this.bend * this.alive, 30 / (1 + 6 * t * t), dt)) : this.bend;
      set(`back${i}`, 0, -bend * 0.15 + power * lerp(0.03, 0.2, t) * Math.sin(W - t * 3.4));
    }
    set('jaw', (this.jaw * (h.plan.jaw?.gape ?? 0) + 0.01 * (1 + Math.sin(this.t * 2))) * this.alive, 0);
    for (let j = 0; j < h.plan.oars.length; j++) both((q) => {
      const slow = 0.24 * Math.sin(this.t * 1.9 + j * 1.4 + (q > 0 ? 0 : 2.2)) * this.alive;
      // Spread the front pair to brake. The rear pair follows with less movement.
      const brake = river ? Math.max(0, -this.push) * (j === 0 ? 0.38 : 0.15) * this.alive : 0;
      const fold = clamp(this.pace * 0.7) * 0.35;
      set(`oar${j}${q > 0 ? 'L' : 'R'}`, slow * 0.7, q * ((river ? fold : -fold) * 0.8 + slow * 0.4 - brake), q * (slow - 0.1) - q * this.bend * 0.45 * this.alive);
    });
    const row = Math.sin(this.t * 3.1), walk = go.walk ?? 0; both((q) => set(q > 0 ? 'armL' : 'armR', 0.1 * walk * Math.cos(this.t * 3.1), q * (0.13 * Math.sin(this.t * 1.7 + q * 1.2) + this.bend * q * 0.25 + walk * 0.36 * row + 0.1 * clamp(this.pace)), q * -0.05));
  }
}
