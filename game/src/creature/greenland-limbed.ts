import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, smooth } from '../core/noise.ts';
import { both, type P3 } from './kit.ts';
import { egg, Hide, loft, rod, Solid, Stance, type Hold, type Paint } from './flesh.ts';

/**
 * The limbed animals of East Greenland's rivers, about 360 million years ago: Ichthyostega, Acanthostega and the small Brittagnathus. One plan with different
 * numbers makes all three. What is known of each, and what we chose, is in data/greenland.ts. No skin or colour is preserved, so both are ours.
 */
const TAU = Math.PI * 2, mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const EYE: P3 = [0.028, 0.026, 0.022];
/** A smooth line through a few points, each a place along z and a value. */
export const line = (...p: [number, number][]) => (t: number): number => { if (t <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (t <= p[i][0]) { const u = (t - p[i - 1][0]) / (p[i][0] - p[i - 1][0]); return lerp(p[i - 1][1], p[i][1], u * u * (3 - 2 * u)); } return p[p.length - 1][1]; };
/** A tail fin comes to a soft point. */
const end = (t: number) => Math.sqrt(clamp((1 - t) / 0.16));
export type LimbedKind = 'ichthyostega' | 'acanthostega' | 'brittagnathus';
export type Age = 'young' | 'half' | 'grown';

interface Limb { root: P3; joint: P3; end: P3; thick: [number, number, number]; hand: { long: number; wide: number; toes: number[]; web: number } }
interface Plan {
  /** Along z: where the skull ends, the shoulder, the hip and the jaw joint. */ neck: number; hip: number; jaw: number;
  wide: (z: number) => number; up: (z: number) => number; down: (z: number) => number; mid: (z: number) => number; box: (z: number) => number;
  eye: { x: number; z: number; r: number }; arm: Limb; leg: Limb; fin: { top: (t: number) => number; low: (t: number) => number; from: number };
  teeth: { n: number; long: number; fang: number }; skin: { back: P3; side: P3; belly: P3; dark: P3; fin: P3; bars: number };
}
/** `y` is 1 for the youngest: a bigger head and eyes, thinner limbs and a longer fin. No young Ichthyostega has been described whole; this follows how young salamanders and fish differ from grown ones. */
const ichthyostega = (y: number): Plan => {
  const L = lerp(1, 0.72, y), H = 0.5 - lerp(0.2, 0.235, y), W = lerp(1, 0.86, y);
  return {
    neck: H, hip: -0.12, jaw: H + 0.012,
    wide: line([-0.5, 0.004], [-0.4, 0.013], [-0.26, 0.03 * W], [-0.14, 0.052 * W], [-0.05, 0.078 * W], [0.09, 0.098 * W], [0.2, 0.092 * W], [H, 0.079], [H + 0.05, 0.081], [H + 0.115, 0.07], [0.465, 0.055], [0.489, 0.035], [0.5, 0.01]),
    up: line([-0.5, 0.004], [-0.4, 0.014], [-0.26, 0.036], [-0.12, 0.057], [0.02, 0.072], [0.16, 0.074], [H - 0.02, 0.058], [H + 0.03, 0.046], [H + 0.1, 0.036], [0.46, 0.024], [0.49, 0.015], [0.5, 0.005]),
    down: line([-0.5, 0.004], [-0.4, 0.012], [-0.26, 0.031], [-0.1, 0.055], [0.06, 0.071], [0.2, 0.064], [H, 0.046], [H + 0.08, 0.036], [0.46, 0.024], [0.49, 0.014], [0.5, 0.004]),
    mid: line([-0.5, -0.012], [-0.25, -0.006], [0, 0], [0.2, 0], [0.36, -0.004], [0.5, -0.008]), box: line([-0.2, 2], [0.1, 2.3], [H, 2.7], [0.5, 2.5]),
    eye: { x: 0.036, z: H + lerp(0.104, 0.118, y), r: lerp(0.0162, 0.021, y) },
    arm: { root: [0.072 * W, -0.022, 0.222], joint: [0.072 * W + 0.062 * L, -0.034, 0.196], end: [0.072 * W + 0.088 * L, -0.078, 0.226], thick: [0.031 * L, 0.0265 * L, 0.0185 * L], hand: { long: 0.046 * L, wide: 0.027 * L, toes: [0.62, 0.86, 1, 0.98, 0.8], web: 0.55 } },
    leg: { root: [0.042 * W, -0.03, -0.12], joint: [0.042 * W + 0.05 * L, -0.036, -0.112], end: [0.042 * W + 0.077 * L, -0.056, -0.142], thick: [0.0225 * L, 0.0195 * L, 0.0165 * L], hand: { long: 0.056 * L, wide: 0.031 * L, toes: [0.42, 0.5, 0.56, 0.92, 1, 0.98, 0.84], web: 0.8 } },
    fin: { from: -0.2, top: (t) => lerp(0.03, 0.036, y) * smooth(0, 0.35, t) * (1 - 0.35 * smooth(0.7, 0.92, t)) * end(t), low: (t) => lerp(0.016, 0.026, y) * smooth(0.35, 0.8, t) * end(t) },
    teeth: { n: 16, long: 0.0078, fang: 0.012 }, skin: { back: [0.2, 0.165, 0.095], side: [0.4, 0.32, 0.18], belly: [0.72, 0.62, 0.44], dark: [0.075, 0.06, 0.038], fin: [0.36, 0.26, 0.14], bars: 0.25 },
  };
};
/** Acanthostega: a flatter, longer snout, larger eyes close together on top, a slimmer body, eight fingers, and a deep tail fin above and below. */
const acanthostega = (y: number): Plan => {
  const H = 0.5 - lerp(0.19, 0.215, y), L = lerp(1, 0.7, y);
  return {
    neck: H, hip: -0.06, jaw: H + 0.014,
    wide: line([-0.5, 0.003], [-0.36, 0.01], [-0.2, 0.022], [-0.06, 0.04], [0.08, 0.056], [0.2, 0.06], [H, 0.063], [H + 0.045, 0.067], [H + 0.11, 0.052], [0.462, 0.037], [0.488, 0.024], [0.5, 0.008]),
    up: line([-0.5, 0.004], [-0.36, 0.013], [-0.2, 0.029], [-0.05, 0.041], [0.1, 0.05], [H - 0.03, 0.046], [H + 0.03, 0.038], [H + 0.085, 0.031], [0.45, 0.017], [0.488, 0.01], [0.5, 0.004]),
    down: line([-0.5, 0.004], [-0.36, 0.012], [-0.2, 0.027], [-0.05, 0.041], [0.1, 0.05], [H - 0.03, 0.046], [H + 0.03, 0.034], [H + 0.1, 0.026], [0.46, 0.018], [0.489, 0.01], [0.5, 0.004]),
    mid: line([-0.5, 0], [0, 0], [0.3, 0], [0.42, -0.004], [0.5, -0.009]), box: line([-0.1, 2], [0.2, 2.1], [H, 2.6], [0.5, 2.5]),
    eye: { x: 0.026, z: H + lerp(0.092, 0.105, y), r: lerp(0.0155, 0.021, y) },
    arm: { root: [0.05, -0.02, 0.236], joint: [0.05 + 0.046 * L, -0.03, 0.216], end: [0.05 + 0.08 * L, -0.046, 0.222], thick: [0.019 * L, 0.0155 * L, 0.013 * L], hand: { long: 0.044 * L, wide: 0.028 * L, toes: [0.6, 0.78, 0.9, 0.98, 1, 0.96, 0.84, 0.66], web: 0.72 } },
    leg: { root: [0.032, -0.022, -0.06], joint: [0.032 + 0.045 * L, -0.03, -0.062], end: [0.032 + 0.078 * L, -0.044, -0.086], thick: [0.0185 * L, 0.0155 * L, 0.013 * L], hand: { long: 0.048 * L, wide: 0.029 * L, toes: [0.55, 0.72, 0.86, 0.96, 1, 0.95, 0.82, 0.62], web: 0.8 } },
    fin: { from: -0.09, top: (t) => 0.056 * smooth(0, 0.4, t) * (1 - 0.5 * smooth(0.62, 0.94, t)) * end(t), low: (t) => 0.043 * smooth(0.12, 0.5, t) * (1 - 0.45 * smooth(0.66, 0.94, t)) * end(t) },
    teeth: { n: 24, long: 0.0042, fang: 0.0068 }, skin: { back: [0.1, 0.145, 0.085], side: [0.28, 0.32, 0.17], belly: [0.66, 0.64, 0.45], dark: [0.04, 0.058, 0.036], fin: [0.3, 0.3, 0.15], bars: 0.85 },
  };
};
/** Brittagnathus: only one lower jaw of 44.8 mm is known. All the rest is a small, plain animal between the other two, so it is our guess. */
const brittagnathus = (): Plan => { const a = acanthostega(0.35), i = ichthyostega(0.4); return { ...a, arm: { ...a.arm, thick: [0.02, 0.017, 0.0135], hand: { ...a.arm.hand, toes: [0.62, 0.85, 1, 0.97, 0.82, 0.62] } }, leg: { ...a.leg, thick: [0.0195, 0.0165, 0.0135], hand: { ...a.leg.hand, toes: [0.62, 0.85, 1, 0.97, 0.82, 0.62] } }, fin: { ...i.fin, from: -0.1 }, teeth: { n: 15, long: 0.0058, fang: 0.009 }, skin: { back: [0.3, 0.15, 0.07], side: [0.5, 0.3, 0.13], belly: [0.78, 0.66, 0.44], dark: [0.07, 0.04, 0.025], fin: [0.44, 0.26, 0.13], bars: 0.5 } }; };
const PLAN: Record<LimbedKind, (y: number) => Plan> = { ichthyostega, acanthostega, brittagnathus }, YOUTH: Record<Age, number> = { young: 1, half: 0.45, grown: 0 };

/** The bones: a chain down the back, the jaw, and three for each limb. */
const BACK = ['tail5', 'tail4', 'tail3', 'tail2', 'tail1', 'hip', 'loin', 'chest', 'neck'] as const;
export class LimbedHide extends Hide {
  readonly plan: Plan; readonly spots: number[];
  constructor(kind: LimbedKind, age: Age, detail = 1) {
    super(); const P = (this.plan = PLAN[kind](YOUTH[age])), chestZ = P.arm.root[2] - 0.02, H = P.hip;
    const spots = (this.spots = [-0.43, -0.36, -0.29, lerp(-0.29, H, 0.36), lerp(-0.29, H, 0.7), H, lerp(H, chestZ, 0.45), chestZ, P.neck - 0.005]);
    // The chest carries everything; the back hangs behind it and the skull in front.
    const chest = this.bone('chest', -1, [0, 0, chestZ]); this.bone('neck', chest, [0, 0, spots[8]]); let last = chest; for (let i = 6; i >= 0; i--) last = this.bone(BACK[i], last, [0, P.mid(spots[i]), spots[i]]);
    const jaw = this.bone('jaw', this.id('neck'), [0, P.mid(P.jaw) - P.down(P.jaw) * 0.3, P.jaw]);
    both((s) => { for (const [n, l, on] of [['arm', P.arm, chest], ['leg', P.leg, this.id('hip')]] as [string, Limb, number][]) { const q = (p: P3): P3 => [s * p[0], p[1], p[2]], side = s > 0 ? 'L' : 'R'; let b = this.bone(`${n}${side}0`, on, q(l.root)); b = this.bone(`${n}${side}1`, b, q(l.joint)); this.bone(`${n}${side}2`, b, q(l.end)); } });
    const order = BACK.map((n) => this.id(n)), along: Hold = (p) => { const z = p[2]; if (z >= spots[8] + 0.012) return [[order[8], 1]]; if (z <= spots[0]) return [[order[0], 1]]; const out: [number, number][] = []; let i = 0; while (i < 8 && z > spots[i + 1]) i++; if (i >= 8) return [[order[8], 1]]; const t = smooth(0, 1, (z - spots[i]) / (spots[i + 1] - spots[i])); out.push([order[i], 1 - t], [order[i + 1], t]); return out; };
    const trunk = loft(-0.5, 0.5, (z) => ({ w: P.wide(z), up: P.up(z), down: P.down(z), mid: P.mid(z), n: P.box(z) }));
    // The mouth: a line that rises a little towards the tip of the snout and dips to the joint of the jaw.
    const lip = (z: number) => P.mid(z) - P.down(z) * lerp(0.34, 0.12, smooth(P.jaw, 0.48, z)), front = 0.5 - P.jaw, cave: (y: number, deep: number) => (x: number, y: number, z: number) => number = (dy, deep) => (x, y, z) => { const c = clamp(z, P.jaw + 0.02, 0.482), a = x / (P.wide(c) * 0.74), b = (y - lip(c) - dy) / (P.down(c) * deep); return (Math.hypot(a, b) - 1) * P.down(c) * deep + Math.abs(z - c); };
    const E = P.eye, eyeY = P.mid(E.z) + P.up(E.z) * 0.86, sockets = (s: Solid) => both((q) => { s.add((x, y, z) => { const d = Math.hypot(x - q * E.x, (y - eyeY) * 1.25, z - E.z) - E.r * 1.36; return Math.max(d, y - eyeY - E.r * 0.62); }, along, 0.012); s.carve(egg([q * E.x * 1.02, eyeY + E.r * 0.38, E.z], [E.r * 1.06, E.r * 1.0, E.r * 1.1]), 0.003); });
    const head = new Solid().add(trunk, along); sockets(head); both((q) => {
      head.carve(egg([q * P.wide(0.478) * 0.72, lip(0.478) + 0.006, 0.4835], [0.0032, 0.0028, 0.0036]), 0.004); // nostrils, low on the snout
      head.carve(rod([q * P.wide(P.neck + 0.03) * 0.62, P.mid(P.neck) + P.up(P.neck + 0.03) * 0.86, P.neck + 0.034], [q * P.wide(P.neck + 0.01) * 0.66, P.mid(P.neck) + P.up(P.neck + 0.01) * 0.84, P.neck + 0.012], 0.004, 0.0055), 0.007); // the notch behind the eye, for a breathing hole
      // The flap over the gills, with a fold behind it.
      head.carve((x, y, z) => { const a = q * x - P.wide(P.neck) * 0.62, zz = P.neck - 0.012 - 1.4 * (y - P.mid(P.neck)) ** 2 * 10; return Math.max(Math.abs(z - zz) - 0.0022, -a, y - P.mid(P.neck) - P.up(P.neck) * 0.5, -(trunk(x, y, z) + 0.006)); }, 0.007);
    });
    const skull = new Solid(); skull.lumps.push(...head.lumps); skull.carve((x, y, z) => Math.max(y - lip(z), P.jaw - 0.004 - z), 0.0016).carve(cave(0.002, 0.5), 0.002);
    const chin = new Solid().add(trunk, jaw).carve((_x, y, z) => lip(z) - 0.0006 - y, 0.0016).carve((_x, _y, z) => z - P.jaw + 0.018, 0.012).carve(cave(-0.001, 0.26), 0.002);
    // Limbs grow out of the body: a broad muscle over the joint, then the two parts of the limb and the palm.
    const limbs = (s: Solid) => both((q) => { for (const [n, l] of [['arm', P.arm], ['leg', P.leg]] as [string, Limb][]) {
      const m = (p: P3): P3 => [q * p[0], p[1], p[2]], side = q > 0 ? 'L' : 'R', b = [0, 1, 2].map((i) => this.id(`${n}${side}${i}`)), [a, c, e] = [m(l.root), m(l.joint), m(l.end)], arm = n === 'arm';
      s.add(rod([a[0] * 0.72, a[1] + 0.004, a[2] + (arm ? 0.004 : 0)], a, l.thick[0] * 1.12, l.thick[0]), along, 0.035); s.add(rod(a, c, l.thick[0], l.thick[1]), b[0], 0.022); s.add(rod(c, e, l.thick[1] * 0.97, l.thick[2]), b[1], 0.012);
      const [f] = palm(l, q, arm); s.add(rod(e, f, l.thick[2] * 0.98, l.hand.wide * 0.72, [0, 1, 0], 0.5), b[2], 0.012);
    } });
    const body = new Solid(); body.lumps.push(...head.lumps); limbs(body);
    const C = P.skin, paint = (p: P3, n: P3): Paint => {
      const [x, y, z] = p, isHead = smooth(P.neck - 0.012, P.neck + 0.012, z), up = clamp((y - P.mid(z)) / (P.up(z) + 1e-4), -1, 1), out = Math.abs(x) - P.wide(z), limb = smooth(0.004, 0.02, out);
      const bar = smooth(0.25, 0.8, Math.sin(z * 62 + 1.4 * Math.sin(Math.abs(x) * 60 + z * 17)) * 0.5 + 0.5) * C.bars * smooth(0.36, 0.1, z), wave = Math.sin(z * 47 + Math.sin(x * 60) * 1.2) * 0.12;
      let c = mix3(mix3(C.belly, C.side, smooth(-0.78, -0.12, up + wave)), C.back, smooth(0, 0.72, up + wave)); c = mix3(c, C.dark, 0.75 * bar * smooth(-0.35, 0.2, up)); c = mix3(c, mix3(C.side, C.back, smooth(-0.2, 0.7, n[1])), limb * 0.9); if (limb > 0.3) c = mix3(c, C.belly, 0.7 * smooth(-0.35, -0.9, n[1]));
      const lipY = Math.abs(y - lip(z)); c = mix3(c, mix3(C.back, C.dark, 0.35), isHead * smooth(0.1, 0.8, up) * 0.55); if (z > P.jaw) c = mix3(c, mix3(C.belly, C.side, 0.35), 0.6 * smooth(0.0045, 0.001, lipY) * smooth(-0.2, 0.4, 1 - Math.abs(n[1])));
      // Sense organs for movement in the water lie in grooves of the skull.
      const lat = isHead * Math.max(groove(Math.abs(x) - P.wide(z) * 0.72, 0.0016) * smooth(0.2, 0.4, up), groove(up + 0.55, 0.035) * (z > P.jaw ? 1 : 0)); c = mix3(c, C.dark, 0.5 * lat);
      const inside = z > P.jaw - 0.006 && trunk(x, y, z) < -0.0028 && Math.hypot(Math.abs(x) - E.x, y - eyeY, z - E.z) > E.r * 1.5 ? smooth(-0.0028, -0.006, trunk(x, y, z)) : 0; c = mix3(c, mix3([0.5, 0.24, 0.2], [0.17, 0.07, 0.06], smooth(0.47, P.jaw, z)), inside);
      return { color: c, thin: 0.06 + 0.12 * limb, scales: (1 - isHead) * (1 - limb) * (1 - inside) * smooth(0, -0.6, up) * 0.7, bone: inside > 0.3 ? -inside : isHead * smooth(-0.95, -0.5, up) * 0.85 };
    };
    const fine = 0.0031 / Math.sqrt(detail), rough = 0.0062 / Math.sqrt(detail), hx = 0.1, split = P.neck - 0.03, floor = Math.min(P.arm.end[1], P.leg.end[1]) - 0.05, cutAt = snap(split, -0.5, rough);
    this.skin(new Solid2(skull, body, P.jaw - 0.004), [-hx - 0.004, -0.09, cutAt], [hx, 0.09, 0.506], fine, paint, 0.008, P.mid); this.skin(chin, [-hx - 0.004, -0.09, P.jaw - 0.045], [hx, 0.04, 0.506], fine, paint, 0.008, P.mid);
    this.skin(body, [-0.24, floor, -0.506], [0.24, 0.1, cutAt + rough], rough, paint, 0.012, P.mid);
    this.features(P, E, eyeY, lip, jaw, along, front);
  }
  private features(P: Plan, E: Plan['eye'], eyeY: number, lip: (z: number) => number, jaw: number, along: Hold, front: number): void {
    const C = P.skin, neck = this.id('neck'), gold: P3 = [0.42, 0.3, 0.11];
    both((q) => {
      this.ball([q * E.x * 1.02, eyeY - E.r * 0.12, E.z], [E.r * 0.98, E.r * 0.98, E.r * 0.98], { color: EYE }, neck, 18);
      // The iris: a ring that lies on the eye, looking up and out.
      const look = new THREE.Vector3(q * 0.55, 0.8, 0.24).normalize(), a = new THREE.Vector3(0, 0, 1).cross(look).normalize(), b = look.clone().cross(a); this.sheet(3, 26, (u, v) => { const t = lerp(0.46, 1.4, u), w = v * TAU, r = E.r * 0.992, s = Math.sin(t) * r, c = Math.cos(t) * r; return [q * E.x * 1.02 + a.x * Math.cos(w) * s + b.x * Math.sin(w) * s + look.x * c, eyeY - E.r * 0.12 + a.y * Math.cos(w) * s + b.y * Math.sin(w) * s + look.y * c, E.z + a.z * Math.cos(w) * s + b.z * Math.sin(w) * s + look.z * c]; }, (u, v) => ({ color: mix3(mix3(gold, [0.3, 0.2, 0.08], 0.6 * Math.abs(Math.sin(v * 60))), C.dark, smooth(0.35, 1, u) * 0.8) }), neck);
      // Teeth: a row on each jaw, with a pair of fangs in front.
      const T = P.teeth; for (let i = 0; i < T.n; i++) { const t = (i + 0.5) / T.n, z = P.jaw + 0.026 + (front - 0.034) * t, x = P.wide(z) * 0.885, big = i === T.n - 3 ? 1 : 0, long = (T.long * (0.7 + 0.45 * Math.abs(Math.sin(i * 2.4))) + big * (T.fang - T.long)); this.tooth([q * x, lip(z) + 0.0016, z], [q * x * 0.985, lip(z) - long, z - long * 0.2], 0.0017 + big * 0.0009, neck); if (i % 2 === 0) this.tooth([q * x * 0.92, lip(z + 0.004) - 0.0016, z + 0.004], [q * x * 0.92, lip(z) + long * 0.72, z], 0.0015 + big * 0.0008, jaw); }
      for (const [n, l] of [['arm', P.arm], ['leg', P.leg]] as [string, Limb][]) this.toes(l, q, n === 'arm', this.id(`${n}${q > 0 ? 'L' : 'R'}2`), C);
    });
    // The fin round the tail, held up by fine rays of bone.
    const F = P.fin, z = (t: number) => lerp(F.from, -0.497, t); for (const [s, high] of [[1, F.top], [-1, F.low]] as [1 | -1, (t: number) => number][]) this.sheet(64, 8, (u, v) => { const lean = high(u) * v * 0.7, zz = z(u), h = s > 0 ? P.up(zz) : P.down(zz); return [0, P.mid(zz) + s * (h * 0.7 * (1 - v) + (h + high(u)) * v), zz - lean]; }, (u, v) => ({ color: mix3(mix3(C.fin, C.dark, 0.55 * Math.pow(Math.abs(Math.cos(u * 150 + v * 2)), 3) * smooth(0.25, 0.5, v)), C.dark, 0.6 * C.bars * smooth(0.3, 0.7, Math.sin(z(u) * 62) * 0.5 + 0.5) + 0.12), thin: 0.25 + 0.65 * v }), along);
  }
  private toes(l: Limb, q: 1 | -1, arm: boolean, bone: number, C: Plan['skin']): void {
    const [f, way, across] = palm(l, q, arm), n = l.hand.toes.length, tips: P3[] = [], roots: P3[] = []; l.hand.toes.forEach((long, i) => {
      const t = i / (n - 1) - 0.5, spread = t * (arm ? 1.25 : 1.05), W = l.hand.wide * 1.42, r: P3 = [f[0] + across[0] * t * W, f[1], f[2] + across[2] * t * W], d: P3 = [way[0] * Math.cos(spread) + across[0] * Math.sin(spread), 0, way[2] * Math.cos(spread) + across[2] * Math.sin(spread)], L = l.hand.long * long, thick = (l.hand.wide * 2) / (n + 2.2) * (long < 0.6 ? 0.42 : 0.56), tip: P3 = [r[0] + d[0] * L, r[1] - 0.004, r[2] + d[2] * L]; roots.push(r); tips.push(tip);
      this.sheet(12, 9, (u, v) => { const a = v * TAU, s = u * L * 1.02, w = thick * (u < 0.86 ? 1 - 0.22 * u + 0.1 * Math.max(0, Math.sin(u * 13)) : 0.86 * Math.sqrt(clamp(1 - ((u - 0.86) / 0.14) ** 2))), x = Math.cos(a) * w, y = Math.sin(a) * w * 0.8, arch = 0.18 * L * Math.sin(Math.PI * clamp(u * 1.02)) * 0.5; return [r[0] + d[0] * s - d[2] * x, r[1] + y + arch - 0.004 * u, r[2] + d[2] * s + d[0] * x]; }, (u, v) => ({ color: mix3(mix3(C.side, C.back, 0.5 + 0.5 * Math.sin(v * TAU)), C.belly, 0.3 * u + 0.35 * smooth(0, -1, Math.sin(v * TAU))), thin: 0.2 }), bone);
    });
    // Skin between the toes, down to a share of their length.
    for (let i = 0; i + 1 < n; i++) this.sheet(6, 6, (u, v) => { const a = mix3(roots[i], tips[i], u * l.hand.web), b = mix3(roots[i + 1], tips[i + 1], u * l.hand.web), sag = 1 - 0.3 * Math.sin(Math.PI * v) * u; const p = mix3(a, b, v), r = mix3(roots[i], roots[i + 1], v); return [lerp(r[0], p[0], sag), lerp(r[1], p[1], sag) + 0.0012, lerp(r[2], p[2], sag)]; }, (u) => ({ color: mix3(C.side, C.fin, 0.4 + 0.4 * u), thin: 0.55 }), bone);
  }
}
/** Where the palm ends, which way the toes point, and the line across them from the leading edge. */
export function palm(l: Limb, q: 1 | -1, arm: boolean): [P3, P3, P3] { const a = arm ? 0.55 : 2.25, w: P3 = [q * Math.sin(a), 0, Math.cos(a)], c: P3 = arm ? [q * w[2] * q * -q * -1, 0, 0] : [0, 0, 0]; c[0] = -q * Math.cos(a) * 1; c[2] = Math.sin(a); const L = l.hand.long * 0.42; return [[q * l.end[0] + w[0] * L, l.end[1] - 0.009, l.end[2] + w[2] * L], w, c]; }
const groove = (d: number, w: number) => Math.exp(-((d / w) ** 2)), snap = (z: number, from: number, cell: number) => from + Math.round((z - from) / cell) * cell;
/** The skull in front of the jaw joint, and the whole body behind it. */
class Solid2 extends Solid { constructor(skull: Solid, body: Solid, z: number) { super(); this.lumps.push(...body.lumps); this.at = (x, y, w) => (w > z - 0.02 ? skull.at(x, y, w) : body.at(x, y, w)); } }

const V = THREE.Vector3, X = new V(1, 0, 0), Y = new V(0, 1, 0), Q = () => new THREE.Quaternion();
/** What an animal is asked to do in one moment. */
export interface Going { /** Lengths a second. */ speed: number; /** 1 on land, 0 in water deep enough to swim. */ land: number; /** To the left above 0. */ turn?: number; /** Up above 0, in the water. */ climb?: number; jaw?: number; /** 1 to stand on its arms and look about. */ prop?: number;
  /** Where the rules have it already, so that it only has to look the part: `beat` is the moment within a haul, and `back` that it shoves itself backwards. */ at?: { x: number; y: number; z: number; yaw: number; beat: number; back?: boolean } }
/**
 * A limbed animal that moves. On land Ichthyostega swings both arms forwards together, plants them and hauls itself over them, as a mudskipper does (the joints of
 * its shoulders and hips did not let it walk as a salamander does: Pierce and others 2012). In the water its hind paddles kick in turn and its tail sways.
 */
export class Limbed {
  readonly hide: LimbedHide; readonly kind: LimbedKind; readonly stance: Stance; x = 0; y = 0; z = 0; yaw = 0; pitch = 0; phase = 0; /** How much of a haul has been done, 0 to 1. */ haul = 0; private land = 0; private pace = 0; private bend = 0; private jaw = 0; private prop = 0; private lean = 0;
  private t = 0; /** How far one haul carries it: shorter arms, shorter hauls. */ readonly stride: number;
  constructor(hide: LimbedHide, kind: LimbedKind) { const { root: a, joint: b, end: c } = hide.plan.arm; this.stride = 0.15 * clamp((Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) + Math.hypot(b[0] - c[0], b[1] - c[1], b[2] - c[2])) / 0.127, 0.5, 1) ** 1.5; this.hide = hide; this.kind = kind; this.stance = new Stance(hide); }
  /** Share of the way that one haul has carried it by moment `u` of its beat. It lies still while the arms swing forwards. */
  static ride = (u: number) => smooth(0.4, 0.93, u);
  /** The same haul run backwards: the hands swing back first, are planted, and shove the body away from them. */
  static reverse = (beat: number): number => { const u = ((beat % 1) + 1) % 1; return u < 0.34 ? 0.34 - u : u < 0.4 ? lerp(0.9999, 0.93, (u - 0.34) / 0.06) : u < 0.93 ? 1.33 - u : lerp(0.4, 0.34, (u - 0.93) / 0.07); };
  /** Moves for one moment. `ground` gives the height of the bed or the bank. */
  update(dt: number, go: Going, ground: (x: number, z: number) => number): void {
    const L = this.stance.length, land = (this.land = damp(this.land, go.land, 5, dt)), P = this.hide.plan; this.t += dt; this.pace = damp(this.pace, go.speed, 7, dt); const led = go.at; this.bend = damp(this.bend, clamp((go.turn ?? 0) * 0.5, -0.7, 0.7), 4, dt); this.jaw = damp(this.jaw, go.jaw ?? 0, 16, dt); this.prop = damp(this.prop, go.prop ?? 0, 4, dt); this.yaw += (go.turn ?? 0) * dt * lerp(1, 0.55 + 0.45 * this.haul, land);
    const STEP = this.stride, before = this.phase; let ahead: number;
    if (land > 0.5) { this.phase += this.pace > 0.01 ? dt * Math.max(0.35, this.pace / STEP) : 0; const u = this.phase % 1, was = before % 1; ahead = this.phase === before ? 0 : (Limbed.ride(u) - (u < was ? Limbed.ride(was) - 1 : Limbed.ride(was))) * STEP; } else { this.phase += dt * lerp(0.45, 2.1, clamp(this.pace)); ahead = this.pace * dt; }
    if (led) { ahead = 0; this.x = led.x; this.z = led.z; this.yaw = led.yaw; if (land > 0.5) this.phase = led.back ? Math.floor(led.beat) + Limbed.reverse(led.beat) : led.beat; }
    const f = Math.sin(this.yaw), c = Math.cos(this.yaw); this.x += f * ahead * L; this.z += c * ahead * L; if (led && land < 0.5) this.y = damp(this.y, led.y, 16, dt); else if (land < 0.5) this.y += (go.climb ?? 0) * L * dt;
    // The slope below it, and how high its belly rides.
    const u = this.phase % 1, rest = this.hide.plan.down(0.1) * 0.97, hoist = land * (0.042 * Math.sin(Math.PI * clamp((u - 0.36) / 0.58)) * clamp(this.pace * 8) + this.prop * 0.035), gz = (s: number) => ground(this.x + f * s * L, this.z + c * s * L), front = gz(0.2), rear = gz(-0.14), slope = Math.atan2(front - rear, 0.34 * L), tilt = land * (slope + hoist * 2.6) + (1 - land) * clamp((go.climb ?? 0) * 1.1, -0.7, 0.7);
    this.pitch = damp(this.pitch, tilt, 9, dt); this.lean = damp(this.lean, (1 - land) * (go.turn ?? 0) * -0.22, 4, dt); if (land > 0.02) this.y = damp(this.y, lerp(front, rear, 0.32) + (rest + hoist * 0.75) * L, land * 14, dt);
    const s = this.stance; s.place.set(this.x, this.y, this.z); s.aim.setFromEuler(new THREE.Euler(-this.pitch, this.yaw, this.lean, 'YXZ')); this.pose(u, land, hoist, ground, P); this.haul = Limbed.ride(u);
  }
  private pose(u: number, land: number, hoist: number, ground: (x: number, z: number) => number, P: Plan): void {
    const s = this.stance, h = this.hide, id = (n: string) => h.id(n), go = clamp(this.pace * lerp(5, 12, land)), swim = 1 - land, breathe = Math.sin(this.t * 1.5), W = this.phase * TAU, chest = id('chest'), own = Q(), e = new THREE.Euler(), set = (n: string, nod: number, side: number, roll = 0) => s.follow(id(n), own.setFromEuler(e.set(nod, side, roll, 'YXZ')));
    s.at[chest].set(...h.bones[chest].at); s.turn[chest].setFromEuler(e.set(0, this.bend * 0.12, 0));
    // A back that is stiff from side to side but can arch, a neck that hardly turns, and a tail that does the swaying.
    const stiff = this.kind === 'ichthyostega' ? 0.35 : 1; set('neck', -land * hoist * 1.6 - this.prop * 0.12 + breathe * 0.006, this.bend * 0.1 - swim * go * 0.05 * stiff * Math.sin(W)); set('jaw', this.jaw * 0.42 + 0.012 * (1 + breathe), 0);
    const chain = ['loin', 'hip', 'tail1', 'tail2', 'tail3', 'tail4', 'tail5'], sway = [0.05 * stiff, 0.09 * stiff, 0.15, 0.2, 0.25, 0.29, 0.32], arch = [0.5, 0.45, 0.1, 0.05, 0, 0, 0];
    chain.forEach((n, i) => { const slow = 0.05 * Math.sin(this.t * 0.9 - i * 0.6) * (i > 1 ? 1 : 0), water = sway[i] * go * Math.sin(W - 0.75 - i * 0.62) * swim, drag = land * go * 0.05 * (i > 1 ? 1 : 0) * Math.sin(Math.floor(this.phase) % 2 ? u * Math.PI : -u * Math.PI); set(n, arch[i] * hoist * 5.2 + (i > 1 ? land * 0.012 : 0), -this.bend * (0.1 + 0.05 * i) + water + slow * (0.4 + 0.6 * swim) + drag); });
    const inv = s.aim.clone().invert(), flat = (x: number, z: number, lift: number) => { const f = Math.sin(this.yaw), c = Math.cos(this.yaw), wx = this.x + (c * x + f * z) * s.length, wz = this.z + (-f * x + c * z) * s.length; return new V(wx - this.x, ground(wx, wz) + lift * s.length - this.y, wz - this.z).applyQuaternion(inv).divideScalar(s.length); };
    const row = this.kind === 'ichthyostega';
    both((q) => {
      const side = q > 0 ? 'L' : 'R', k = q > 0 ? 0 : 1;
      for (const [n, l] of [['arm', P.arm], ['leg', P.leg]] as [string, Limb][]) {
        const arm = n === 'arm', b = [0, 1, 2].map((i) => id(`${n}${side}${i}`)), root = s.on(arm ? chest : id('hip'), [q * l.root[0], l.root[1], l.root[2]]); s.at[b[0]].copy(root);
        // On land: where the sole is, first swung forwards through the air, then left where it stands while the body moves over it.
        const swing = smooth(0.02, 0.34, u), back = Limbed.ride(u) * this.stride, reach = arm ? lerp(-0.45 * this.stride, 0.55 * this.stride, swing) - (u > 0.4 ? back : 0) : lerp(-0.078, -0.046, swing) - (u > 0.4 ? back * 0.21 : 0), up = go * Math.sin(Math.PI * clamp((u - 0.02) / 0.34)) * (arm ? 0.03 : 0.003), stand = lerp(arm ? 0.02 : -0.045, reach, go);
        const wristUp = arm ? 0.013 : 0.012, onLand = flat(q * (l.root[0] + (arm ? 0.078 : 0.07) * (l.end[0] - l.root[0]) / 0.088), (arm ? l.root[2] : l.root[2] - 0.02) + stand, up + wristUp);
        // In the water: held close, and rowing. The arms of Ichthyostega steer, and its legs kick in turn.
        const beat = W * 0.5 + (q > 0 ? 0 : Math.PI) + (arm ? 0.8 : 0), kick = go * Math.sin(beat), idle = 0.012 * Math.sin(this.t * 1.3 + k * 2 + (arm ? 0 : 1)), strong = arm ? (row ? 0.3 : 0.7) : 1, spanX = l.end[0] - l.root[0], inWater = new V(q * (l.root[0] + spanX * (0.92 - 0.3 * go * (arm ? 1 : 0.4) + 0.12 * Math.cos(beat) * go * strong)), l.root[1] - 0.026 + idle + 0.012 * Math.cos(beat) * go * strong, l.root[2] - 0.022 - (arm ? 0.03 * go : 0.02) + 0.034 * kick * strong);
        const goal = inWater.lerp(onLand, land), A = Math.hypot(l.joint[0] - l.root[0], l.joint[1] - l.root[1], l.joint[2] - l.root[2]), B = Math.hypot(l.end[0] - l.joint[0], l.end[1] - l.joint[1], l.end[2] - l.joint[2]), to = goal.sub(root), D = clamp(to.length(), Math.abs(A - B) * 1.08 + 0.004, (A + B) * 0.985); to.normalize(); s.at[b[2]].copy(root).addScaledVector(to, D);
        const pole = new V(q * 0.25, 1, arm ? -0.75 : 0.55).addScaledVector(to, -new V(q * 0.25, 1, arm ? -0.75 : 0.55).dot(to)).normalize(), ca = clamp((A * A + D * D - B * B) / (2 * A * D), -1, 1), elbow = root.clone().addScaledVector(to, A * ca).addScaledVector(pole, A * Math.sqrt(1 - ca * ca)); s.at[b[1]].copy(elbow);
        // Turn each part from how it rests to where it has to point.
        const m = (p: P3) => new V(q * p[0], p[1], p[2]), r0 = m(l.root), r1 = m(l.joint), r2 = m(l.end), rest = r2.clone().sub(r0), bendy = r1.clone().sub(r0); aim(s.turn[b[0]], bendy.clone(), rest, elbow.clone().sub(root), to); aim(s.turn[b[1]], r2.clone().sub(r1), rest, s.at[b[2]].clone().sub(elbow), to);
        // The sole lies flat on the ground, and trails like an oar in the water.
        const level = inv.clone().multiply(Q().setFromAxisAngle(Y, this.yaw)), slack = arm ? clamp((0.3 - u) / 0.3) * go * 0.7 : 0; level.multiply(Q().setFromAxisAngle(X, slack * Math.sin(Math.PI * clamp(u / 0.34)))); const oar = Q().setFromEuler(new THREE.Euler(arm ? 0.5 * go : 0.35, q * (arm ? 0.9 * go : 0.25) + q * 0.5 * kick * (arm ? 0.3 : 1), q * (-0.5 - 0.45 * kick * strong), 'YXZ')); if (!arm) level.multiply(Q().setFromEuler(new THREE.Euler(0, q * -0.35, q * -0.22, 'YXZ'))); /* the hind feet trail, their soles turned a little outwards */ s.turn[b[2]].copy(oar).slerp(level, land);
      }
    });
  }
}
/** The turn that brings direction `a`, with `n` beside it, to `b` with `m` beside it. */
function aim(out: THREE.Quaternion, a: THREE.Vector3, n: THREE.Vector3, b: THREE.Vector3, m: THREE.Vector3): void {
  const base = (d: THREE.Vector3, w: THREE.Vector3) => { const z = d.clone().normalize(), x = new V().crossVectors(d, w); if (x.lengthSq() < 1e-12) x.set(1, 0, 0); x.normalize(); return new THREE.Matrix4().makeBasis(x, new V().crossVectors(z, x), z); }; out.setFromRotationMatrix(base(b, m).multiply(base(a, n).transpose()));
}
