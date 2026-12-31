import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { both, type P3 } from './kit.ts';
import { Pose, Reach, Shape, type Build, type Look } from './rig.ts';
import { EYE, TAU, limbJoint, line, mix3, push, taper, type Ground } from './scorpions.ts';

/**
 * The neighbours of the sea scorpions in the Bertie lagoon, New York, and two rare visitors from the open sea. What fossils show and what we chose is said beside each.
 * One unit is the length of the animal (for the plant its height, for the mound its width), with the head towards +z.
 */
type Skin = { top: P3; side: P3; belly: P3; dark: P3; limb: P3; horn: P3 };
export type Neighbour = 'ceratiocaris' | 'naraoia' | 'proscorpius' | 'mound' | 'cooksonia' | 'bertratis' | 'dawsonoceras';
const bump = (d: number, w: number) => Math.exp(-((d / w) ** 2));

/** What all of them share: whoever steers one sets its place and heading, and it works out from that how fast it goes and turns. */
export abstract class Dweller {
  readonly pose: Pose; x = 0; y = 0; z = 0; yaw = 0; pitch = 0; roll = 0; length = 1; /** 1 for the youngest, 0 when grown. */ youth = 0; /** 1 off the bottom, 0 on it. */ swim = 0; /** Eating, 0 to 1. */ feed = 0; /** Claws or arms stretched out, 0 to 1. */ reach = 0; /** Lies as an empty skin. */ dead = false;
  speed = 0; stroke = Math.random(); protected vx = 0; protected vz = 0; protected turn = 0; protected climb = 0; protected clock = Math.random() * 20; protected wet = 0; protected f = 0; protected r = 0; private was = { x: 0, y: 0, z: 0, yaw: 0 };
  abstract readonly ride: number; abstract readonly shell: number[]; abstract readonly limbs: number[]; abstract readonly lively: number; abstract readonly swims: boolean;
  constructor(shape: Shape) { this.pose = new Pose(shape); }
  place(x: number, y: number, z: number, yaw: number): void { this.x = x; this.y = y; this.z = z; this.yaw = yaw; this.was = { x, y, z, yaw }; this.vx = this.vz = this.turn = this.climb = 0; }
  update(dt: number, ground?: Ground): void {
    const k = Math.max(dt, 1e-3), L = this.length, w = this.was, far = Math.hypot(this.x - w.x, this.z - w.z) > L * 3, rate = (d: number) => (far ? 0 : clamp(d / k / L, -12, 12)); this.clock += dt;
    this.vx = damp(this.vx, rate(this.x - w.x), 10, dt); this.vz = damp(this.vz, rate(this.z - w.z), 10, dt); this.climb = damp(this.climb, clamp(rate(this.y - w.y), -3, 3), 6, dt); this.turn = damp(this.turn, wrapAngle(this.yaw - w.yaw) / k, 5, dt); this.was = { x: this.x, y: this.y, z: this.z, yaw: this.yaw };
    this.speed = Math.hypot(this.vx, this.vz); this.wet = damp(this.wet, this.swim, 5, dt); this.f = damp(this.f, this.feed, 7, dt); this.r = damp(this.r, this.reach, this.reach > this.r ? 14 : 5, dt); this.pose.youth = this.youth;
    this.pose.root(this.x, this.y, this.z, L); this.pose.set(0, -this.pitch, this.yaw, this.roll); this.move(dt, ground ?? (() => this.y - this.ride * L));
  }
  protected abstract move(dt: number, ground: Ground): void;
}

// ---------------------------------------------------------------- Ceratiocaris
/**
 * Ceratiocaris, a shrimp-like crustacean. From fossils of the genus: an oval shell of two valves with fine lengthwise ridges and a small horn plate in front, eight short
 * thorax rings hidden in it, seven longer rings behind with the last the longest, and three tail spines. Its colours, the leaf limbs of the thorax and how the swimming limbs
 * beat (a wave from the tail to the head, as in living crustaceans) are taken from living relatives.
 */
const CERA = { rings: [0.05, 0.05, 0.052, 0.054, 0.056, 0.062, 0.096] };
const cera: Build = (k, b, y) => {
  const S: Skin = { top: [0.27, 0.3, 0.2], side: [0.5, 0.47, 0.31], belly: [0.72, 0.6, 0.43], dark: [0.1, 0.1, 0.07], limb: [0.66, 0.42, 0.27], horn: [0.36, 0.17, 0.1] }, long = lerp(0.43, 0.47, y), tall = lerp(0.092, 0.1, y), wide = 0.05, front = 0.47, big = lerp(1, 1.3, y);
  b.add(-1, [0, 0, 0]);
  // 1: the shell. It hangs open below, like a book lying on its edges.
  k.bone = b.add(0, [0, 0, 0]); const up = line([0, 0.012], [0.12, 0.5], [0.45, 0.72], [0.8, 0.66], [1, 0.5]), down = line([0, 0.03], [0.14, 0.55], [0.5, 1.02], [0.82, 0.92], [0.95, 0.52], [1, 0.3]), fat = line([0, 0.05], [0.2, 0.7], [0.55, 1], [1, 0.72]);
  const ridges = (h: number, t: number) => 0.5 + 0.5 * Math.sin(h * 150 + Math.sin(t * 5) * 1.5);
  const valve = (inner: number): ((u: number, v: number) => P3) => (u, v) => { const h = (v - 0.5) * 2, a = Math.abs(h), g = smooth(0, 1, a), Y = lerp(up(u), -down(u), Math.pow(a, 1.25)) * tall, X = Math.sign(h) * wide * fat(u) * Math.sin(Math.min(1, a * 1.28 + 0.02) * Math.PI * 0.62) * (1 + 0.012 * ridges(h, u) * (1 - inner)); return [X * (1 - inner * 0.07), Y - inner * 0.004 * (1 - g), front - 0.005 - u * long]; };
  k.surface(k.fine(44, 12), k.fine(64, 14), valve(0), { color: (u, v) => { const a = Math.abs(v - 0.5) * 2; let o = mix3(S.top, S.side, smooth(0.12, 0.6, a)); o = mix3(o, S.belly, 0.7 * smooth(0.6, 0.95, a)); o = mix3(o, S.dark, 0.3 * ridges((v - 0.5) * 2, u) * smooth(1, 0.7, a) + 0.4 * bump(a, 0.035) + 0.4 * bump(Math.sin(u * 13 + a * 3) * Math.sin(a * 11 + 1), 0.35) * smooth(0.75, 0.2, a)); return mix3(o, S.horn, 0.5 * smooth(0.955, 0.99, Math.max(a, u))); }, thin: (_, v) => 0.16 + 0.3 * Math.abs(v - 0.5) });
  k.surface(k.fine(20, 8), k.fine(24, 8), valve(1), { color: mix3(S.belly, S.side, 0.4), thin: 0.3 });
  k.tube([[0, tall * 0.34, front - 0.05], [0, tall * 0.16, front - 0.01], [0, tall * 0.02, front + 0.032]], taper(0.0085, 0.12), { color: S.horn }, 10, 8, 0.6);
  // The head and thorax inside, with eyes on short stalks.
  k.tube([[0, 0.004, front - 0.03], [0, 0.008, front - 0.12], [0, 0.004, front - long * 0.6], [0, 0, 0.075]], (t) => lerp(0.02, 0.031, Math.sin(t * 2.4)), { color: S.belly, thin: 0.3 }, 14, 12, 0.95);
  both((s) => { k.tube([[s * 0.012, 0.008, front - 0.035], [s * 0.026, 0.004, front - 0.012]], () => 0.006, { color: S.limb }, 4, 6); k.ball([s * 0.0285, 0.003, front - 0.006], [0.0105 * big, 0.0105 * big, 0.0115 * big], { color: EYE }, 9, 12); });
  // 2 to 8: the rings of the hind body. 9 to 11: the tail spines.
  let from = 0; const at0 = front - long + 0.04; CERA.rings.forEach((L0, i) => {
    const L = L0 * lerp(1, 0.93, y), t = i / 6, w = lerp(0.0275, 0.017, t), h = lerp(0.038, 0.021, t); from = k.bone = b.add(from, i ? [0, 0, -CERA.rings[i - 1] * lerp(1, 0.93, y)] : [0, 0.002, at0]);
    k.surface(k.fine(12, 6), k.fine(28, 12), (u, v) => { const q = lerp(-0.2, 1.05, u), a = v * TAU, c = Math.cos(a), g = lerp(1, 0.94, clamp(q)) * (0.92 + 0.08 * smooth(-0.1, 0.2, q)) * (u > 0.98 ? 0.92 : 1), corner = i < 6 ? 0.2 * bump(c + 0.75, 0.3) * smooth(0.3, 1, q) : 0; return [Math.sin(a) * w * g, c * h * g * (1 + corner), -q * L]; }, { color: (u, v) => { const c = Math.cos(v * TAU), o = mix3(mix3(S.belly, S.side, smooth(-0.7, 0.1, c)), S.top, 0.85 * smooth(0.1, 0.9, c)); return mix3(mix3(o, S.dark, 0.45 * smooth(0.3, 0.1, u)), S.horn, 0.4 * smooth(0.93, 1, u)); }, thin: 0.22 });
  });
  const end = from, tail = (side: number, L: number, r: number) => { k.bone = b.add(end, [side * 0.009, side ? -0.002 : 0.004, -CERA.rings[6] * lerp(1, 0.93, y) * 0.96]); k.surface(k.fine(20, 8), k.fine(12, 8), (u, v) => { const a = v * TAU, w = r * lerp(1, 0.08, Math.pow(u, 1.3)) * (0.75 + 0.6 * bump(u - 0.12, 0.12)); return [Math.sin(a) * w * (side ? 1.5 : 1), Math.cos(a) * w * 0.7, -u * L]; }, { color: (u) => mix3(S.side, S.horn, smooth(0.1, 0.9, u)), thin: 0.15 }); if (side) for (let i = 0; i < 9; i++) { const z = -L * (0.16 + i * 0.075); k.tube([[-side * r * 0.9, 0, z], [-side * r * 2.6, 0, z - 0.02]], taper(0.0011, 0.2), { color: S.belly, thin: 0.6 }, 3, 4); } };
  tail(0, lerp(0.15, 0.12, y), 0.0085); tail(1, 0.105, 0.0065); tail(-1, 0.105, 0.0065);
  // Two pairs of feelers. The long pair has three joints that trail behind one another.
  both((s) => { let o = 0; const L = [0.09, 0.1, 0.11]; L.forEach((l, j) => { o = k.bone = b.add(o, j ? [0, 0, L[j - 1]] : [s * 0.016, -0.012, front - 0.025]); k.tube([[0, 0, -0.003], [0, 0, l * 0.5], [0, 0, l]], (t) => lerp(0.0036, 0.0007, (j + t) / 3), { color: (t) => mix3(S.limb, S.horn, 0.5 + 0.5 * Math.sin((j + t) * 40)), thin: 0.2 }, 10, 5); }); });
  both((s) => { k.bone = b.add(0, [s * 0.009, 0.002, front - 0.01]); both((q) => k.tube([[0, 0, 0], [s * 0.012 + q * 0.004, 0.006, 0.035], [s * 0.026 + q * 0.012, 0.004, 0.075]], taper(0.0024, 0.2), { color: S.limb, thin: 0.2 }, 8, 5)); });
  // Leaf limbs of the thorax: eight pairs, hanging in the shell.
  for (let i = 0; i < 8; i++) both((s) => { const z = front - 0.115 - i * 0.031, L = tall * down((front - z) / long) * 0.98; k.bone = b.add(0, [s * 0.016, -0.012, z]); k.surface(k.fine(9), k.fine(8), (u, v) => { const a = v * TAU, w = 0.0125 * Math.sin(Math.PI * clamp(0.12 + 0.8 * u)); return [s * u * 0.012 + Math.sin(a) * 0.0018, -u * L, Math.cos(a) * w]; }, { color: mix3(S.limb, S.belly, 0.45), thin: 0.45 }); });
  // Swimming limbs: a pair on each of the first six rings, each a stem with two feathered blades.
  for (let i = 0; i < 6; i++) both((s) => {
    const L = lerp(0.062, 0.044, i / 5), stem = (k.bone = b.add(2 + i, [s * lerp(0.017, 0.011, i / 5), -lerp(0.034, 0.02, i / 5), -CERA.rings[i] * 0.45])); k.surface(k.fine(7), k.fine(8), (u, v) => { const a = v * TAU, w = lerp(0.0078, 0.0055, u); return [s * u * L * 0.22 + Math.sin(a) * w * 0.6, -u * L * 0.5, Math.cos(a) * w]; }, { color: S.limb, thin: 0.2 });
    k.bone = b.add(stem, [s * L * 0.11, -L * 0.48, 0]); both((q) => k.surface(k.fine(9), k.fine(8), (u, v) => { const a = v * TAU, w = 0.0088 * Math.pow(Math.sin(Math.PI * clamp(0.1 + 0.85 * u)), 0.7); return [s * u * L * 0.1 + q * u * 0.008 + Math.cos(a) * w, -u * L * 0.72, Math.sin(a) * 0.0014]; }, { color: (u) => mix3(S.limb, S.belly, u), thin: (u) => 0.35 + 0.4 * u }));
  });
};
class Ceratiocaris extends Dweller {
  readonly ride = 0.115; readonly shell = [1]; readonly limbs = Array.from({ length: 6 }, (_, i) => 37 + i * 4); readonly lively = 0.02; readonly swims = true; private flick = 0;
  protected move(dt: number): void {
    // A sudden dash bends the hind body right under and snaps it back, as shrimps flee.
    const P = this.pose, on = this.dead ? 0 : 1, busy = clamp(0.35 + this.speed * 0.5 + Math.max(0, this.climb) * 0.4, 0.35, 1) * lerp(0.35, 1, this.wet) * on; this.stroke += dt * clamp(1.4 + this.speed * 1.1, 1.4, 5); const s = this.stroke * TAU, dash = smooth(2, 3.4, this.speed); this.flick = damp(this.flick, dash, 5, dt);
    P.set(1, 0.012 * Math.sin(s) * busy, 0); const curl = this.dead ? 0.1 : -0.035 - this.flick * 0.3 * (0.5 + 0.5 * Math.sin(this.stroke * 0.75 * TAU)) - clamp(this.climb * 0.03, -0.05, 0.05);
    for (let i = 0; i < 7; i++) P.set(2 + i, curl + 0.028 * busy * Math.sin(s * 0.5 - i * 0.75) - this.f * 0.03, -clamp(this.turn * 0.05, -0.13, 0.13) * on + (this.dead ? 0.04 : 0));
    const fan = 0.16 + 0.1 * Math.sin(s * 0.5 - 5) * busy + this.flick * 0.25; P.set(9, -0.05 + 0.08 * Math.sin(s * 0.5 - 5.4) * busy, 0); P.set(10, -0.04, -fan); P.set(11, -0.04, fan);
    [1, -1].forEach((q, i) => { const o = 12 + i * 3, back = clamp(this.speed / 2) * on, sway = 0.09 * Math.sin(this.clock * 1.7 + i * 2) * on; P.set(o, -0.12 + sway + 0.25 * back, q * (0.55 + 0.7 * back + sway)); for (const j of [1, 2]) P.set(o + j, 0.12 + 0.12 * Math.sin(this.clock * 1.7 + i * 2 - j), q * (0.25 + 0.55 * back)); P.set(18 + i, 0.12 * Math.sin(this.clock * 3.1 + i) * on, q * 0.08 * Math.sin(this.clock * 2.3)); });
    for (let i = 0; i < 8; i++) for (const j of [0, 1]) P.set(20 + i * 2 + j, on * ((0.16 + 0.2 * this.f) * Math.sin(this.clock * (5 + 4 * this.f) + i * 0.8) + 0.08 * Math.sin(s + i * 0.8)));
    // The wave runs from the tail to the head: each pair is about a quarter beat after the one behind it. The blades fold on the way forwards.
    for (let i = 0; i < 6; i++) for (const j of [0, 1]) { const a = s + i * 1.45, q = 36 + i * 4 + j * 2; P.set(q, 0.2 + 0.85 * busy * Math.sin(a) + 0.35 * clamp(this.speed / 3) + (this.dead ? 0.6 : 0)); P.set(q + 1, 0.12 + 0.6 * busy * Math.max(0, -Math.cos(a)) * 1.2 - 0.15 * busy); }
    P.solve();
  }
}

// ---------------------------------------------------------------- Naraoia
/**
 * Naraoia, a soft relative of the trilobites whose kin are mostly Cambrian. Its shape, two smooth domed shields, one for the head and a longer one for the body, comes from fossils, as do the
 * feelers, the many legs with gill branches and the branched gut that showed through the head (here from its Cambrian cousins). No size was found for the one from Bertie. The colours are ours.
 */
const NARA = { pairs: 15, head: 3, joint: 0.13 };
const naraWide = (z: number, y: number) => { const t = (0.5 - z) / 1, w = lerp(0.265, 0.3, y); return w * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * t - 0.92) / 1.08, 2.7)), 0.5); };
const naraLeg = (i: number, y: number) => { const z = 0.4 - (i / (NARA.pairs - 1)) * 0.78, w = Math.max(0.075, naraWide(z, y)); return { z, a: lerp(0.95, 2.05, i / (NARA.pairs - 1)), up: w * 0.62, low: Math.max(0.06, w * 0.5) }; };
const nara: Build = (k, b, y) => {
  const S: Skin = { top: [0.26, 0.13, 0.075], side: [0.45, 0.25, 0.13], belly: [0.66, 0.49, 0.32], dark: [0.09, 0.04, 0.03], limb: [0.55, 0.35, 0.2], horn: [0.3, 0.14, 0.08] }, H = 0.075, pivot = NARA.joint;
  b.add(-1, [0, 0, 0]);
  const shield = (z0: number, z1: number, tall: number, lift: number, off: number, paint: (x: number, z: number, e: number) => P3) => {
    const mid = (z0 + z1) / 2, half = (z0 - z1) / 2, rim = (a: number): P3 => { const c = Math.cos(a), z = mid + half * c; return [Math.sign(Math.sin(a)) * naraWide(z, y) * Math.pow(Math.abs(Math.sin(a)), 0.32), 0, z]; };
    const at = (q: number) => (u: number, v: number): P3 => { const e = 1 - (1 - u) ** 1.4, r = rim(v * TAU), x = r[0] * e, z = mid + (r[2] - mid) * e, w = naraWide(z, y) || 0.001, dome = Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.hypot(x / (w + 0.012), 0)), 2.3)), 0.75) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * (0.5 - z) - 1), 3.2)), 0.6); return [x, lift + q * tall * dome - 0.004 * smooth(0.93, 1, e), z - off]; };
    k.surface(k.fine(30, 9), k.fine(60, 18), at(1), { color: (u, v) => { const p = at(1)(u, v); return paint(p[0], p[2] + off, 1 - (1 - u) ** 1.4); }, thin: (u) => 0.06 + 0.3 * smooth(0.7, 1, u) }); k.surface(k.fine(10, 5), k.fine(36, 14), at(0.55), { color: (u) => mix3(S.belly, S.limb, 0.5 * u), thin: 0.25 });
  };
  const base = (x: number, z: number, e: number): P3 => { const q = Math.abs(x) / 0.27; let o = mix3(S.top, S.side, smooth(0.15, 0.95, q)); o = mix3(o, S.dark, 0.35 * bump(x, 0.012) + 0.3 * smooth(0.35, 0.9, Math.sin(x * 47 + Math.sin(z * 31) * 1.7) * Math.sin(z * 39 + Math.sin(x * 23) * 2))); return mix3(o, S.belly, 0.75 * smooth(0.9, 0.97, e) * smooth(1.01, 0.985, e)); };
  k.bone = b.add(0, [0, 0, 0]); // 1: the head shield, with the gut's branches showing faintly
  shield(0.5, pivot - 0.035, H, 0.012, 0, (x, z, e) => { const ax = Math.abs(x), r = Math.hypot(ax, z - 0.2), a = Math.atan2(ax, z - 0.2), twig = bump(Math.sin(a * 7 + Math.sin(r * 60) * 0.5), 0.32) * smooth(0.02, 0.06, r) * smooth(0.21, 0.13, r); return mix3(base(x, z, e), S.dark, 0.6 * twig); });
  k.bone = b.add(0, [0, 0, pivot]); shield(pivot + 0.03, -0.5, H * 0.97, 0.004, pivot, (x, z, e) => mix3(base(x, z, e), S.dark, 0.16 * bump(Math.sin(z * 60), 0.35) * smooth(0.2, 0.05, Math.abs(x)))); // 2: the body shield
  k.tube([[0, 0.0, 0.22 - pivot], [0, 0.002, -0.1 - pivot], [0, 0, -0.46 - pivot]], (t) => lerp(0.045, 0.02, t), { color: S.belly, thin: 0.2 }, 14, 12, 0.6); k.bone = 1; k.tube([[0, 0, 0.42], [0, 0, 0.3], [0, 0, 0.12]], () => 0.043, { color: S.belly, thin: 0.2 }, 10, 12, 0.6);
  both((s) => { let o = 1; const L = [0.1, 0.1, 0.1]; L.forEach((l, j) => { o = k.bone = b.add(o, j ? [0, 0, L[j - 1]] : [s * 0.035, -0.006, 0.42]); k.tube([[0, 0, -0.003], [0, 0, l * 0.5], [0, 0, l]], (t) => lerp(0.0085, 0.0012, (j + t) / 3) * (1 + 0.12 * Math.sin(t * 50)), { color: (t) => mix3(S.limb, S.horn, 0.4 + 0.4 * Math.sin((j + t) * 30)) }, 14, 7); }); });
  for (let i = 0; i < NARA.pairs; i++) both((s) => {
    const l = naraLeg(i, y), front = i < NARA.head, g = k.bone = b.add(front ? 1 : 2, [s * 0.034, -0.012, l.z - (front ? 0 : pivot)]), thick = lerp(0.0125, 0.008, i / (NARA.pairs - 1)); limbJoint(k, S, l.up, thick, thick * 0.8, 0.8, 0);
    k.surface(k.fine(6), k.fine(10), (u, v) => { const w = l.up * (0.25 + 0.75 * v); return [-s * u * 0.045 * (1 - 0.18 * Math.abs(Math.sin(v * 28))), 0.006 - u * 0.004, w]; }, { color: (u) => mix3(S.limb, S.belly, 0.4 + 0.5 * u), thin: 0.55 }); // the gill branch
    k.bone = b.add(g, [0, 0, l.up]); limbJoint(k, S, l.low, thick * 0.8, thick * 0.3, 0.85, 0.1); for (const t of [0.25, 0.55]) k.tube([[0, -thick * 0.4, l.low * t], [0, -thick * 1.5, l.low * (t + 0.16)]], taper(thick * 0.24, 0.1), { color: S.horn }, 4, 4);
  });
};
class Naraoia extends Dweller {
  readonly ride = 0.066; readonly shell = [1, 2]; readonly limbs = Array.from({ length: NARA.pairs }, (_, i) => 10 + i * 4); readonly lively = 0.03; readonly swims = false; private gait = Math.random();
  protected move(dt: number): void {
    const P = this.pose, on = this.dead ? 0 : 1, going = clamp(Math.max(this.speed * 3, Math.abs(this.turn) * 1.5)) * on, swing = 0.3, stride = 2 * swing * 0.2; this.gait += dt * (going ? clamp(Math.max(this.speed, Math.abs(this.turn) * 0.15) / stride / 1.7, 0.8, 4) : 0); const bend = 0.02 * Math.sin(this.clock * 1.4) + 0.06 * this.f;
    P.set(1, bend * on + 0.02 * going * Math.sin(this.gait * TAU * 2), clamp(this.turn * 0.05, -0.12, 0.12)); P.set(2, (0.02 * Math.sin(this.clock * 1.4 - 1) + 0.02 * going * Math.sin(this.gait * TAU * 2 - 1) - 0.05 * clamp(this.climb)) * on, -clamp(this.turn * 0.08, -0.2, 0.2) * on);
    [1, -1].forEach((q, i) => { const o = 3 + i * 3; for (let j = 0; j < 3; j++) P.set(o + j, (j ? 0.03 : 0.12) + (0.1 + 0.05 * j) * Math.sin(this.clock * 2.6 + i * 1.9 - j * 0.9) * on, q * ((j ? 0.22 : 0.42) + 0.14 * Math.sin(this.clock * 1.9 + i * 2.6 - j * 0.8) * on)); });
    // The legs step in a wave from back to front, and the two of a pair are out of step, as in a trilobite.
    for (let i = 0; i < NARA.pairs; i++) [1, -1].forEach((q, j) => {
      const l = naraLeg(i, this.youth), o = 9 + i * 4 + j * 2, t = ((((this.gait + i * 0.13 + j * 0.5) % 1) + 1) % 1), back = t < 0.62 ? lerp(1, -1, t / 0.62) : lerp(-1, 1, smooth(0, 1, (t - 0.62) / 0.38)), up = t > 0.62 ? Math.sin(((t - 0.62) / 0.38) * Math.PI) : 0, rake = this.f * (i < 7 ? 1 : 0.3) * Math.sin(this.clock * 6 + i * 0.8 + j * 3), dip = 0.13, low = Math.asin(clamp((this.ride - 0.012 - Math.sin(dip) * l.up) / l.low, 0.2, 0.98));
      const row = this.wet * Math.sin(this.clock * 9 + i * 0.7); P.set(o, dip - 0.0 * up, q * (l.a - swing * back * going - 0.3 * row - 0.12 * rake)); P.set(o + 1, this.dead ? 0.3 : Math.max(-0.08, low - dip - 0.62 * up * going - 0.35 * this.wet + 0.2 * rake), -q * 0.12);
    }); P.solve();
  }
}

// ---------------------------------------------------------------- Proscorpius
/**
 * Proscorpius osborni, a small scorpion, 13 to 41 mm long. From fossils: a plain matt head shield with large compound eyes at its front corners, slim claws about a third as long as the
 * body, four pairs of legs that grow longer backwards and end in two short claws, seven back plates of which the last is the longest, five tail rings with ridges, and a gently curved sting. It
 * stood on the tips of its feet. Whether it lived in the water or beside it is not settled; the colours and the raised tail are taken from living scorpions.
 */
const PRO = { hips: [[0.03, 0.455], [0.036, 0.425], [0.038, 0.39], [0.036, 0.355]], feet: [[0.155, 0.585], [0.225, 0.475], [0.272, 0.25], [0.3, -0.05]], long: [0.17, 0.22, 0.28, 0.36], joints: [0.3, 0.27, 0.25, 0.18], share: [0, 1.5, 1.1, 0.5], plates: [0.036, 0.044, 0.052, 0.058, 0.062, 0.064, 0.09], tail: [0.054, 0.062, 0.07, 0.08, 0.092] };
/** The hidden first joint reaches just past the edge of the shell on the heading of its leg. */
const proHidden = (i: number) => { const [hx, hz] = PRO.hips[i], [fx, fz] = PRO.feet[i], a = Math.atan2(fx - hx, fz - hz); let far = 0; for (let q = -4; q <= 4; q++) for (let d = 0.004; d < 0.3; d += 0.002) { const e = a + q * 0.1; if (hx + Math.sin(e) * d > 0.084 || hz + Math.cos(e) * d > 0.51) { far = Math.max(far, d); break; } } return far + 0.008; };
const pro: Build = (k, b, y) => {
  const S: Skin = { top: [0.13, 0.085, 0.06], side: [0.27, 0.17, 0.1], belly: [0.52, 0.38, 0.24], dark: [0.05, 0.03, 0.025], limb: [0.36, 0.22, 0.12], horn: [0.09, 0.04, 0.03] }, H = 0.028, fat = lerp(1, 1.12, y), short = lerp(1, 0.9, y);
  b.add(-1, [0, 0, 0]); const head = (k.bone = b.add(0, [0, 0, 0.37])); // 1
  const grain = (x: number, z: number) => 0.5 + 0.5 * Math.sin(x * 310 + Math.sin(z * 190) * 2) * Math.sin(z * 270 + Math.sin(x * 130) * 2);
  k.surface(k.fine(26, 10), k.fine(40, 14), (u, v) => { const t = clamp(lerp(-0.04, 1, 1 - (1 - u) ** 1.4), -0.04, 0.9999), a = v * TAU, c = Math.cos(a), w = lerp(0.077, 0.058, t) * fat * Math.sqrt(Math.max(0, 1 - Math.pow(clamp((t - 0.5) / 0.5), 5))) + 0.0005, d = Math.sqrt(Math.max(0, 1 - Math.pow(clamp((t - 0.3) / 0.71), 3))), groove = c > 0 ? 0.0035 * bump(Math.sin(a), 0.1) * smooth(0.65, 0.2, t) : 0; return [Math.sin(a) * w, c * H * (c > 0 ? 0.35 + 0.65 * d : 0.55 * d) - groove, t * 0.13]; }, { color: (u, v) => { const a = v * TAU, c = Math.cos(a), q = Math.abs(Math.sin(a)); if (c < 0) return S.belly; return mix3(mix3(S.top, S.side, smooth(0.4, 0.95, q)), S.dark, 0.35 * grain(Math.sin(a) * 0.07, u * 0.13)); }, thin: 0.05 });
  both((s) => { k.ball([s * 0.047 * fat, H * 0.6, 0.098], [0.0125, 0.0105, 0.0165], { color: (u, v) => mix3(EYE, [0.2, 0.13, 0.07], 0.5 * Math.abs(Math.sin(u * 30) * Math.sin(v * 36))) }, 10, 14); k.ball([s * 0.005, H * 0.95, 0.103], [0.0038, 0.0038, 0.0042], { color: EYE }, 5, 7); }); k.ball([0, H * 0.78, 0.1], [0.011, 0.006, 0.014], { color: S.side }, 7, 10);
  both((s) => { k.tube([[s * 0.013, -0.003, 0.115], [s * 0.015, -0.004, 0.142]], () => 0.0095, { color: S.side }, 5, 8); both((q) => k.tube([[s * 0.015 + q * 0.005, -0.004, 0.142], [s * 0.015 + q * 0.0065, -0.005, 0.153], [s * 0.015 + q * 0.001, -0.006, 0.162]], taper(0.0036, 0.15), { color: S.horn }, 5, 5)); }); // the small jaws
  // 2 to 8: the plates of the back, 9 to 13: the tail rings, 14: the sting.
  let from = 0, L0 = 0; PRO.plates.forEach((L, i) => {
    const w0 = line([0, 0.077], [0.5, 0.088], [0.8, 0.078], [1, 0.05])(i / 7) * fat, w1 = line([0, 0.077], [0.5, 0.088], [0.8, 0.078], [1, 0.034])((i + 1) / 7) * fat; from = k.bone = b.add(from, i ? [0, 0, -L0] : [0, 0, 0.37]); L0 = L;
    k.surface(k.fine(11, 6), k.fine(36, 14), (u, v) => { const t = lerp(-0.18, 1.06, u), a = v * TAU, c = Math.cos(a), w = lerp(w0, w1, clamp(t)) * (0.95 + 0.05 * smooth(-0.1, 0.2, t)) * (u > 0.98 ? 0.93 : 1); return [Math.sin(a) * w, Math.sign(c) * Math.pow(Math.abs(c), 1.05) * (c > 0 ? 0.03 : 0.024) * Math.min(1, w / 0.05) * (0.93 + 0.07 * clamp(t)), -t * L]; }, { color: (u, v) => { const a = v * TAU, c = Math.cos(a), q = Math.abs(Math.sin(a)); if (c < 0) return mix3(S.belly, S.limb, 0.6 * smooth(0.8, 1, u)); let o = mix3(mix3(S.top, S.side, 0.8 * smooth(0.45, 0.97, q)), S.dark, 0.3 * grain(Math.sin(a) * w0, u * L + i) + 0.5 * smooth(0.35, 0.1, u)); return mix3(o, S.belly, 0.6 * smooth(0.86, 0.95, u)); }, thin: (_, v) => (Math.cos(v * TAU) < 0 ? 0.15 : 0.04) });
  });
  PRO.tail.forEach((l, i) => { const L = l * short, r = lerp(0.031, 0.0215, i / 4); from = k.bone = b.add(from, [0, 0, -L0]); L0 = L; k.surface(k.fine(16, 7), k.fine(24, 12), (u, v) => { const t = lerp(-0.08, 1.02, u), a = v * TAU, g = Math.sqrt(Math.max(0.05, 1 - ((u - 0.5) * 2) ** 8)) * (0.9 + 0.12 * Math.sin(clamp(t) * Math.PI)), keel = 1 + 0.09 * Math.pow(Math.abs(Math.cos(a * 4)), 6) * (0.8 + 0.2 * Math.sin(u * 40)); return [Math.sin(a) * r * g * keel, Math.cos(a) * r * 0.92 * g * keel, -t * L]; }, { color: (u, v) => mix3(mix3(S.side, S.top, 0.6 * smooth(-0.2, 0.8, Math.cos(v * TAU))), S.dark, 0.5 * Math.pow(Math.abs(Math.cos(v * TAU * 4)), 6) + 0.5 * smooth(0.85, 1, u)), thin: 0.05 }); });
  k.bone = b.add(from, [0, 0, -L0]); k.surface(k.fine(14, 7), k.fine(16, 10), (u, v) => { const a = v * TAU, w = 0.0215 * Math.pow(Math.sin(Math.PI * clamp(0.1 + 0.86 * u)), 0.6); return [Math.sin(a) * w, Math.cos(a) * w * 0.95 - 0.004 * u, -u * 0.056]; }, { color: (u) => mix3(S.side, S.limb, u), thin: 0.12 }); k.tube([[0, -0.004, -0.048], [0, -0.007, -0.072], [0, -0.018, -0.094], [0, -0.034, -0.106]], taper(0.0088, 0.08), { color: (t) => mix3(S.limb, S.horn, smooth(0.1, 0.6, t)) }, 14, 8);
  // 15 to 22: the claws, four pieces each.
  both((s) => { const L = [0.072, 0.066], o = (k.bone = b.add(head, [s * 0.034, -0.008, 0.1])); limbJoint(k, S, L[0], 0.0085, 0.0098, 0.9, 0); k.bone = b.add(o, [0, 0, L[0]]); limbJoint(k, S, L[1], 0.0105, 0.0112, 0.9, 0); k.bone = b.add(o + 1, [0, 0, L[1]]); k.surface(k.fine(14, 7), k.fine(14, 8), (u, v) => { const a = v * TAU, w = 0.0165 * Math.pow(Math.sin(Math.PI * clamp(0.14 + 0.74 * u)), 0.55); return [Math.sin(a) * w, Math.cos(a) * w * 0.85, u * 0.07]; }, { color: (u) => mix3(S.limb, S.side, 0.5 * u), thin: 0.06 });
    const finger = (q: number, x: number, z: number, long: number) => { k.tube([[x, 0, z], [x + q * 0.007, 0, z + long * 0.5], [x - q * 0.003, 0, z + long]], taper(0.0068, 0.22), { color: (t) => mix3(S.limb, S.horn, smooth(0.1, 0.9, t)) }, 12, 8); }; finger(s, s * 0.0085, 0.058, 0.078); k.bone = b.add(o + 2, [-s * 0.0085, 0, 0.06]); finger(-s, 0, 0, 0.076); });
  // From 23: the legs, a hidden joint and four free ones.
  PRO.hips.forEach(([x, z], i) => both((s) => { let on = k.bone = b.add(head, [s * x, -0.012, z - 0.37]), was = proHidden(i); const r = lerp(0.0085, 0.0105, i / 3); limbJoint(k, S, was, r, r, 0.85, 0); PRO.joints.forEach((q, j) => { const L = PRO.long[i] * q, a = r * lerp(1, 0.38, j / 4), e = r * lerp(1, 0.38, (j + 1) / 4); on = k.bone = b.add(on, [0, 0, was]); was = L; limbJoint(k, S, L, a, e, 0.9, 0.12 * j / 4); if (j > 1) both((c) => k.tube([[c * a * 0.5, -a * 0.4, L * 0.8], [c * a * 1.4, -a * 1.1, L * 0.99]], taper(a * 0.22, 0.1), { color: S.horn }, 3, 4)); if (j === 3) both((c) => k.tube([[0, 0, L * 0.95], [c * e * 1.1, 0, L * 1.1], [c * e * 1.5, -e * 1.6, L * 1.2]], taper(e * 0.6, 0.1), { color: S.horn }, 5, 5)); }); }));
};
interface Foot { x: number; y: number; z: number; fx: number; fy: number; fz: number; t: number; last: number }
class Proscorpius extends Dweller {
  readonly ride = 0.062; readonly shell = Array.from({ length: 14 }, (_, i) => i + 1); readonly limbs = PRO.hips.flatMap((_, i) => [27 + i * 10, 32 + i * 10]); readonly lively = 0.06; readonly swims = false; private gait = Math.random(); private ready = false;
  private feet: Foot[] = Array.from({ length: 8 }, () => ({ x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: 0, t: -1, last: 0 })); private legs = PRO.long.map((l) => new Reach(PRO.joints.map((j) => j * l), PRO.share)); private hidden = PRO.hips.map((_, i) => proHidden(i));
  override place(x: number, y: number, z: number, yaw: number): void { super.place(x, y, z, yaw); this.ready = false; }
  protected move(dt: number, ground: Ground): void {
    const P = this.pose, L = this.length, on = this.dead ? 0 : 1, n = this.clock; P.set(1, 0, clamp(this.turn * 0.04, -0.1, 0.1) * on);
    for (let i = 0; i < 7; i++) P.set(2 + i, (i > 4 ? 0.05 : 0.006) * on, (-clamp(this.turn * 0.04, -0.09, 0.09) + 0.018 * clamp(this.speed) * Math.sin(this.gait * TAU - i * 0.5)) * on);
    // The tail is carried in an arch over the back. With `reach` it strikes forwards.
    const arch = lerp(0.56, 0.66, this.r) + 0.03 * Math.sin(n * 0.9); for (let i = 0; i < 5; i++) P.set(9 + i, this.dead ? 0.02 : arch * [0.8, 1.05, 1.15, 1.05, 0.95][i], this.dead ? 0.16 : 0.05 * Math.sin(n * 0.7 - i * 0.5) - clamp(this.turn * 0.04, -0.1, 0.1)); P.set(14, this.dead ? 0 : lerp(0.5, 0.05, this.r) + 0.05 * Math.sin(n * 1.1), 0);
    [1, -1].forEach((q, i) => { const o = 15 + i * 4, w = 0.05 * Math.sin(n * 1.2 + i * 2.2) * on, pick = this.f * (0.5 + 0.5 * Math.sin(n * 3.4 + i * Math.PI)), R = this.r * (1 - this.f); P.set(o, -0.08 + w + 0.1 * pick, q * lerp(lerp(0.98, 0.5, R), 0.75, pick)); P.set(o + 1, 0.1 - w, -q * lerp(lerp(0.95, 0.35, R), 1.35, pick)); P.set(o + 2, 0.08 + 0.15 * pick, -q * lerp(lerp(0.3, 0.12, R), 0.75, pick)); P.set(o + 3, 0, -q * (0.42 * (1 - pick) * (0.75 + 0.25 * Math.sin(n * 1.9 + i)) + 0.05) * (this.dead ? 0.3 : 1)); });
    P.solve(0, 22); const moving = this.speed > 0.06 || Math.abs(this.turn) > 0.25, quick = Math.max(this.speed, Math.abs(this.turn) * 0.16), stride = clamp(0.12 + quick * 0.06, 0.12, 0.36), freq = moving ? clamp(quick / stride, 1, 11) : 0, SWING = 0.4, lead = moving ? ((1 - SWING) / Math.max(1, freq)) * 0.5 : 0, cy = Math.cos(this.yaw), sy = Math.sin(this.yaw); this.gait += dt * freq;
    PRO.hips.forEach((_, i) => [1, -1].forEach((q, j) => {
      // Neighbouring legs take turns, so that four feet always stand.
      const F = this.feet[i * 2 + j], phase = (((this.gait + i * 0.27 + j * 0.5) % 1) + 1) % 1, crossed = phase < F.last, x0 = q * PRO.feet[i][0], z0 = PRO.feet[i][1]; F.last = phase; const lx = x0 + (cy * this.vx - sy * this.vz) * lead, lz = z0 + (sy * this.vx + cy * this.vz) * lead, ax = this.x + (cy * lx + sy * lz) * L, az = this.z + (cy * lz - sy * lx) * L, ay = this.wet > 0.45 ? this.y - this.ride * L * 1.2 : ground(ax, az);
      if (!this.ready || this.wet > 0.45) { F.x = ax; F.y = ay; F.z = az; F.t = -1; } const off = Math.hypot(F.x - ax, F.z - az) / L; if (F.t < 0 && ((moving && crossed) || off > (moving ? 0.14 : 0.03))) { F.t = 0; F.fx = F.x; F.fy = F.y; F.fz = F.z; }
      if (F.t >= 0) { F.t += (dt * Math.max(freq, 1.6)) / SWING; const t = Math.min(1, F.t), e = t * t * (3 - 2 * t); F.x = lerp(F.fx, ax, e); F.z = lerp(F.fz, az, e); F.y = lerp(F.fy, ay, e) + Math.sin(Math.PI * t) * 0.045 * L; if (F.t >= 1) F.t = -1; } else if (this.wet <= 0.45) F.y = ground(F.x, F.z);
      const o = 23 + i * 10 + j * 5, d = P.into(1, [F.x, F.y, F.z]), hx = P.offset(o, 0), hy = P.offset(o, 1), hz = P.offset(o, 2), dx = (d[0] - hx) * q, dz = d[2] - hz, rest = Math.atan2(PRO.feet[i][0] - PRO.hips[i][0], PRO.feet[i][1] - PRO.hips[i][1]), r = this.legs[i].solve(Math.max(Math.hypot(dx, dz) - this.hidden[i], PRO.long[i] * 0.28), Math.max(hy - d[1], 0.01) + PRO.long[i] * 0.0);
      P.set(o, 0.02, q * (rest + clamp(wrapAngle(Math.atan2(dx, dz) - rest), -0.4, 0.4))); PRO.joints.forEach((_, m) => P.set(o + 1 + m, this.dead ? [-0.1, 0.4, 0.5, 0.3][m] : m ? r.bend * PRO.share[m] : r.first - 0.02));
    })); this.ready = true; P.solve(23);
  }
}

// ---------------------------------------------------------------- Bertratis
/**
 * Bertratis, a jellyfish-like float. From fossils: a nearly round disc 4 to 17 cm across, flat with a slight dome, with fine lines running outwards that are strongest near the rim and a few rings.
 * No sail or tentacles are preserved; the short fringe, the glassy blue and the slow pulse are ours.
 */
const PETALS = 24;
const float: Build = (k, b, y) => {
  const S = { a: [0.34, 0.5, 0.62] as P3, b: [0.72, 0.8, 0.82] as P3, c: [0.62, 0.42, 0.5] as P3 }, tall = lerp(0.085, 0.125, y), R = 0.2, M = 0.35, rays = (a: number) => Math.pow(0.5 + 0.5 * Math.cos(a * PETALS * 2), 6), high = (r: number) => tall * Math.pow(Math.max(0, 1 - (r / 0.56) ** 2), 0.8);
  b.add(-1, [0, 0, 0]); k.bone = b.add(0, [0, 0, 0]); // 1: the middle of the disc
  k.surface(k.fine(24, 8), k.fine(144, 24), (u, v) => { const r = u * R * 1.015, a = v * TAU; return [Math.sin(a) * r, high(r), Math.cos(a) * r]; }, { color: (u, v) => mix3(mix3(S.a, S.b, 0.6 * rays(v * TAU) * u), S.c, 0.6 * bump(u - 0.35, 0.05) + 0.35 * bump(u - 0.7, 0.03)), thin: (u, v) => 0.62 - 0.3 * rays(v * TAU) * u - 0.3 * bump(u - 0.35, 0.05) });
  k.surface(k.fine(10, 5), k.fine(48, 16), (u, v) => { const r = u * R, a = v * TAU; return [Math.sin(a) * r, high(r) * 0.45 - 0.004, Math.cos(a) * r]; }, { color: S.a, thin: 0.85 }); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; k.ball([Math.sin(a) * 0.075, tall * 0.62, Math.cos(a) * 0.075], [0.045, 0.012, 0.045], { color: S.c, thin: 0.35 }, 8, 14); }
  const mouth = k.bone = b.add(0, [0, tall * 0.4, 0]); void mouth; for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; k.surface(k.fine(12), k.fine(6), (u, v) => { const r = 0.014 + 0.03 * u + (v - 0.5) * 0.03, w = (v - 0.5) * 0.05 * (1 - 0.5 * u); return [Math.sin(a) * r + Math.cos(a) * (w + 0.006 * Math.sin(u * 14 + v * 5)), -u * 0.13, Math.cos(a) * r - Math.sin(a) * w]; }, { color: S.c, thin: 0.5 }); }
  // 3 onwards: the rim in many leaves that overlap when it closes, each with a wisp of fringe that trails.
  for (let i = 0; i < PETALS; i++) {
    const a0 = (i / PETALS) * TAU, half = (TAU / PETALS) * 0.53, leaf = (r0: number, r1: number) => (u: number, v: number): P3 => { const r = lerp(r0 * 0.985, r1, u) * (r1 === 0.5 ? 1 - 0.03 * Math.pow(Math.abs(v - 0.5) * 2, 4) * u : 1), a = (v - 0.5) * 2 * half; return [Math.sin(a) * r, high(r) - high(r0), Math.cos(a) * r - r0]; };
    const paint = (r0: number, r1: number) => ({ color: (u: number, v: number) => { const r = lerp(r0, r1, u); return mix3(mix3(S.a, S.b, 0.25 + 0.75 * bump(v - 0.5, 0.1) * (r / 0.5) + 0.4 * smooth(0.2, 0.5, r)), S.c, 0.4 * smooth(0.48, 0.5, r) + 0.3 * bump(r - 0.31, 0.008)); }, thin: (u: number, v: number) => { const r = lerp(r0, r1, u); return 0.7 - 0.42 * bump(v - 0.5, 0.1) * (r / 0.5) - 0.3 * smooth(0.48, 0.5, r); } });
    const inner = (k.bone = b.add(0, [Math.sin(a0) * R, high(R), Math.cos(a0) * R])); k.surface(k.fine(9, 4), k.fine(7, 4), leaf(R, M), paint(R, M)); k.bone = b.add(inner, [0, high(M) - high(R), M - R]); k.surface(k.fine(10, 4), k.fine(8, 4), leaf(M, 0.5), paint(M, 0.5));
    const rim = k.bone; k.bone = b.add(rim, [0, high(0.5) - high(M), 0.5 - M]); for (const q of [-1, 0, 1]) { const L = lerp(0.085, 0.05, Math.abs(q)) * (1 + 0.25 * Math.sin(i * 2.7 + q)); k.tube([[q * half * 0.36, 0, 0], [q * half * 0.38, -L * 0.5, 0.004], [q * half * 0.36, -L, 0]], taper(0.0024, 0.3), { color: S.b, thin: 0.45 }, 8, 4); }
  }
};
class Bertratis extends Dweller {
  readonly ride = 0.2; readonly shell = [1]; readonly limbs = [5, 20, 35]; readonly lively = 0.02; readonly swims = true;
  protected move(dt: number): void {
    // Closing is quick and opening slow. The disc is laid level: the way it drifts only tips it a little.
    this.stroke += dt * (0.34 + 0.3 * clamp(this.speed + Math.max(0, this.climb) * 2)); const P = this.pose, squeeze = (t: number) => { const s = ((t % 1) + 1) % 1; return s < 0.3 ? smooth(0, 1, s / 0.3) : 1 - smooth(0, 1, (s - 0.3) / 0.7); }, c = squeeze(this.stroke); P.set(0, 0.05 * Math.sin(this.clock * 0.5) + clamp(this.speed * 0.12, 0, 0.25) - this.pitch, this.yaw, this.roll + 0.05 * Math.sin(this.clock * 0.37));
    P.set(1, 0, 0); P.set(2, 0.12 * Math.sin(this.clock * 0.9) - 0.15 * clamp(this.speed), 0, 0.1 * Math.sin(this.clock * 0.7));
    const late = squeeze(this.stroke - 0.06), last = squeeze(this.stroke - 0.18); for (let i = 0; i < PETALS; i++) { const a = (i / PETALS) * TAU, ripple = 0.05 * Math.sin(a * 2 + this.clock * 0.8), o = 3 + i * 3, one = 0.03 + 0.26 * c + ripple, two = 0.03 + 0.42 * late + ripple; P.set(o, one, a); P.set(o + 1, two, 0); P.set(o + 2, -(one + two) + 0.8 * (last - late) + 0.18 * Math.sin(this.clock * 1.3 + a * 3), 0); }
    P.solve();
  }
}

// ---------------------------------------------------------------- Dawsonoceras
/** Dawsonoceras, a straight-shelled cephalopod, a rare visitor from the open sea. From fossils: the slim cone with wavy rings, and colour bands on Swedish shells. The animal inside, its ten arms and its colours follow living nautiluses and squids. */
const ARMS = 10, JOIN = [0.05, 0.045, 0.04];
const dawson: Build = (k, b, y) => {
  const S = { pale: [0.72, 0.62, 0.45] as P3, band: [0.36, 0.16, 0.08] as P3, skin: [0.6, 0.33, 0.22] as P3, spot: [0.34, 0.13, 0.1] as P3, under: [0.78, 0.6, 0.46] as P3 }, L = lerp(0.8, 0.74, y), z0 = 0.3, R = lerp(0.062, 0.075, y); b.add(-1, [0, 0, 0]); k.bone = b.add(0, [0, 0, 0]); // 1: the shell
  const rings = 26, wave = (v: number, t: number) => t * rings + 0.16 * Math.cos(v * TAU * 2), r = (t: number) => R * lerp(1, 0.045, t), ring = (q: number) => Math.pow(0.5 + 0.5 * Math.cos(q * TAU), 1.6);
  k.surface(k.fine(230, 60), k.fine(40, 14), (u, v) => { const t = u, a = v * TAU, w = r(t) * (1 + 0.115 * ring(wave(v, t))); return [Math.sin(a) * w, Math.cos(a) * w - 0.02 * t * t, z0 - t * L]; }, { color: (u, v) => { const q = wave(v, u), stripe = smooth(0.1, 0.45, Math.sin(v * TAU * 5 + Math.sin(u * 9) * 0.6)) * smooth(-0.9, -0.2, Math.cos(v * TAU)); return mix3(mix3(S.pale, S.band, 0.72 * stripe), [0.2, 0.12, 0.07], 0.42 * (1 - ring(q)) + 0.18 * (0.5 + 0.5 * Math.sin(q * TAU * 7))); }, thin: 0.02 });
  k.surface(k.fine(8), k.fine(28, 12), (u, v) => { const a = v * TAU, w = R * 0.95; return [Math.sin(a) * w, Math.cos(a) * w, z0 - u * 0.09]; }, { color: [0.75, 0.62, 0.5] });
  const head = (k.bone = b.add(0, [0, 0, z0 - 0.03])); // 2: the head
  const mottle = (a: number, z: number) => smooth(0.25, 0.75, Math.sin(a * 9 + Math.sin(z * 90) * 2) * Math.sin(z * 150 + Math.sin(a * 5) * 2)); k.surface(k.fine(20, 8), k.fine(30, 12), (u, v) => { const a = v * TAU, w = R * lerp(0.82, 0.72, u) * (1 + 0.12 * Math.sin(u * 3)); return [Math.sin(a) * w, Math.cos(a) * w, lerp(-0.05, 0.085, u)]; }, { color: (u, v) => mix3(mix3(S.under, S.skin, smooth(-0.6, 0.3, Math.cos(v * TAU))), S.spot, 0.6 * mottle(v * TAU, u * 0.13)), thin: 0.12 });
  k.ball([0, 0, 0.083], [R * 0.72, R * 0.72, 0.012], { color: S.skin, thin: 0.1 }, 8, 16); k.ball([0, 0, 0.094], [0.009, 0.009, 0.01], { color: [0.2, 0.11, 0.07] }, 6, 8);
  both((s) => { k.ball([s * R * 0.72, R * 0.12, 0.052], [0.016, 0.0225, 0.0225], { color: S.under }, 9, 14); k.ball([s * R * 0.87, R * 0.12, 0.053], [0.0125, 0.0165, 0.0165], { color: EYE }, 9, 14); });
  k.bone = b.add(head, [0, -R * 0.72, 0.03]); k.surface(k.fine(10), k.fine(16, 8), (u, v) => { const a = v * TAU, w = lerp(0.021, 0.0125, u); return [Math.sin(a) * w, Math.cos(a) * w * 0.85, lerp(-0.02, 0.06, u)]; }, { color: (u) => mix3(S.under, S.skin, 0.5 * u), thin: 0.3 }); // 3: the funnel
  for (let i = 0; i < ARMS; i++) { const a = ((i + 0.5) / ARMS) * TAU; let o = head; JOIN.forEach((l, j) => { const r0 = lerp(0.0135, 0.0025, j / 3), r1 = lerp(0.0135, 0.0025, (j + 1) / 3); o = k.bone = b.add(o, j ? [0, 0, JOIN[j - 1]] : [Math.sin(a) * R * 0.52, Math.cos(a) * R * 0.52, 0.076]); k.surface(k.fine(8, 5), k.fine(10, 6), (u, v) => { const q = v * TAU, w = lerp(r0, r1, u) * (u < 0.04 ? 0.8 : 1); return [Math.sin(q) * w, Math.cos(q) * w, lerp(-0.006, l * 1.02, u)]; }, { color: (u, v) => mix3(mix3(S.skin, S.under, 0.6 * smooth(0.2, 1, -Math.cos(v * TAU - a))), S.spot, 0.55 * (0.5 + 0.5 * Math.sin((j + u) * 22))), thin: 0.14 }); if (j === 2) k.ball([0, 0, l], [r1, r1, r1 * 1.4], { color: S.skin }, 5, 6); }); }
};
class Dawsonoceras extends Dweller {
  readonly ride = 0.085; readonly shell = [1]; readonly limbs = Array.from({ length: ARMS }, (_, i) => 6 + i * 3); readonly lively = 0.03; readonly swims = true;
  protected move(dt: number): void {
    // It swims by jets: the head pulls in as it squeezes water out of the funnel, and the arms close into a point, then drift open again.
    this.stroke += dt * clamp(0.45 + this.speed * 0.6, 0.45, 1.8); const P = this.pose, on = this.dead ? 0 : 1, j = push(this.stroke) * clamp(0.35 + this.speed * 0.6, 0.35, 1) * on, open = lerp(lerp(0.42, 0.14, clamp(this.speed)), 0.78, this.r) * (1 - 0.6 * j); P.set(0, -this.pitch + 0.03 * j + 0.015 * Math.sin(this.clock * 0.8), this.yaw, this.roll); P.set(1, 0, 0); P.set(2, 0.02 * Math.sin(this.clock) * on, clamp(this.turn * 0.1, -0.2, 0.2) * on); P.size[2] = 1 - 0.09 * j; P.set(3, 0.18 - 0.1 * j, -clamp(this.turn * 0.4, -0.8, 0.8) * on); P.size[3] = 1 + 0.3 * Math.max(0, Math.sin((this.stroke - 0.05) * TAU)) * (0.4 + 0.6 * j);
    for (let i = 0; i < ARMS; i++) { const a = ((i + 0.5) / ARMS) * TAU, grab = this.f * (0.5 + 0.5 * Math.sin(this.clock * 4 + i * 2.1)); for (let m = 0; m < 3; m++) { const w = (m ? -0.42 * open + 0.34 * Math.sin(this.clock * 1.5 + i * 1.3 - m * 0.9) * (1 - 0.6 * j) * 0.55 : open) * on - grab * (m ? 0.75 : -0.15) + (this.dead ? 0.2 : 0), t = 0.1 * Math.sin(this.clock * 1.1 + i * 2.7 - m) * on; P.set(4 + i * 3 + m, -Math.cos(a) * w + Math.sin(a) * t, Math.sin(a) * w + Math.cos(a) * t); } }
    P.solve();
  }
}

// ---------------------------------------------------------------- Cooksonia and the mounds
/** Cooksonia, one of the first land plants, a few centimetres tall. From fossils: bare stems that fork evenly and end in rounded spore cases, with no leaves. Here it grows on the shore, or has been washed in. Its green is ours. */
const STEMS = 4, FORKS = 3;
const cook: Build = (k, b, y) => {
  b.add(-1, [0, 0, 0]); const G: P3 = [0.2, 0.27, 0.11], D: P3 = [0.13, 0.15, 0.07], C: P3 = [0.36, 0.22, 0.1], grow = (on: number, at: P3, dir: P3, L: number, r: number, level: number, seed: number): void => {
    const bone = (k.bone = b.add(on, at)), end: P3 = [dir[0] * L, dir[1] * L, dir[2] * L], sag: P3 = [end[0] * 0.42, end[1] * 0.56, end[2] * 0.42]; k.tube([[0, 0, 0], sag, end], (t) => r * lerp(1, 0.82, t), { color: (t) => mix3(D, G, clamp((level + t) / 3 + 0.2)), thin: 0.12 }, 12, 8);
    if (level === FORKS) { const w = lerp(0.023, 0.011, y); k.surface(k.fine(12, 6), k.fine(16, 8), (u, v) => { const a = v * TAU, q = Math.pow(Math.sin(Math.PI * clamp(0.06 + 0.94 * u)), 0.62) * w; return [end[0] + Math.sin(a) * q, end[1] + (u - 0.12) * w * 1.6, end[2] + Math.cos(a) * q]; }, { color: (u) => mix3(G, C, smooth(0.15, 0.6, u) * (1 - 0.7 * y)), thin: 0.1 }); return; }
    const turn = seed * 2.4 + level * 1.4; for (const s of [1, -1]) { const w = 0.42 * (1 + 0.2 * Math.sin(seed * 3 + s)), d: P3 = [dir[0] + s * Math.cos(turn) * w, dir[1], dir[2] + s * Math.sin(turn) * w], n = Math.hypot(...d); grow(bone, end, [d[0] / n, d[1] / n, d[2] / n], L * lerp(0.8, 0.96, 0.5 + 0.5 * Math.sin(seed * 5 + s * 2)), r * 0.8, level + 1, seed * 1.7 + s * 1.1); }
  };
  for (let i = 0; i < STEMS; i++) { const a = i * 2.4, d: P3 = [Math.sin(a) * 0.2, 1, Math.cos(a) * 0.2], n = Math.hypot(...d); grow(0, [Math.sin(a) * 0.05 * (i ? 1 : 0), 0, Math.cos(a) * 0.05 * (i ? 1 : 0)], [d[0] / n, d[1] / n, d[2] / n], [0.3, 0.25, 0.27, 0.22][i], 0.0108, 0, i + 1); }
};
class Cooksonia extends Dweller { readonly ride = 0; readonly shell: number[] = []; readonly limbs = [8, 30]; readonly lively = 0.004; readonly swims = false; /** How hard the wind or water pulls at it, and towards where. */ wind = 1; towards = 0.6;
  protected move(): void { const P = this.pose, parent = P.shape.parent; for (let i = 1; i < P.shape.bones; i++) { let deep = 0; for (let q = i; parent[q] > 0; q = parent[q]) deep++; const g = this.wind * (0.018 + 0.014 * deep) * (0.6 + Math.sin(this.clock * 1.9 - deep * 0.7 + i * 0.35 + this.x)); P.set(i, Math.cos(this.towards) * g, 0, -Math.sin(this.towards) * g); } P.solve(); } }

/** A mound built by microbes, as they stood in the salty, quiet water of the lagoon. From fossils: low domes with a lumpy, clotted top, between which sea scorpions sheltered. The dark living film and its paler edges are ours. */
const mound: Build = (k, b, y) => {
  b.add(-1, [0, 0, 0]); k.bone = b.add(0, [0, 0, 0]); const domes: [number, number, number, number][] = [[0, 0, 0.36, 0.23], [0.24, 0.13, 0.22, 0.15], [-0.21, 0.17, 0.2, 0.13], [-0.13, -0.25, 0.23, 0.16], [0.18, -0.22, 0.19, 0.12], [0.36, -0.04, 0.12, 0.08], [-0.36, -0.05, 0.13, 0.085]], lump = (x: number, z: number) => 0.5 + 0.25 * Math.sin(x * 41 + Math.sin(z * 29) * 1.6) * Math.sin(z * 37 + Math.sin(x * 23) * 1.8) + 0.18 * Math.sin(x * 97 + Math.sin(z * 71) * 2) * Math.sin(z * 89 + Math.sin(x * 61) * 2);
  const high = (x: number, z: number) => { let h = 0; for (const [cx, cz, r, t] of domes) { const d = Math.hypot(x - cx, z - cz) / r; if (d < 1) h = Math.max(h, t * lerp(1, 0.55, y) * Math.pow(1 - d ** 3.2, 0.6)); } return h; };
  const at = (u: number, v: number): P3 => { const a = v * TAU, r = 0.5 * u * (1 + 0.06 * Math.sin(a * 5 + 1) + 0.04 * Math.sin(a * 9)), x = Math.sin(a) * r, z = Math.cos(a) * r, h = high(x, z); return [x, h + (h > 0.01 ? 0.03 * lump(x, z) : 0) - 0.03 * smooth(0.85, 1, u), z]; };
  k.surface(k.fine(90, 22), k.fine(150, 36), at, { color: (u, v) => { const p = at(u, v), n = lump(p[0], p[2]), h = p[1]; return mix3(mix3([0.36, 0.33, 0.25], [0.12, 0.17, 0.1], smooth(0.04, 0.15, h) * (0.55 + 0.6 * n)), [0.45, 0.33, 0.24], 0.7 * smooth(0.55, 0.3, n) * smooth(0.02, 0.08, h)); }, thin: 0.02 });
};
class Mound extends Dweller { readonly ride = 0; readonly shell: number[] = []; readonly limbs: number[] = []; readonly lively = -1; readonly swims = false; protected move(): void { this.pose.set(1, 0); this.pose.solve(); } }

export const NEIGHBOURS: Record<Neighbour, { build: Build; make: (shape: Shape) => Dweller; look: Look }> = {
  ceratiocaris: { build: cera, make: (s) => new Ceratiocaris(s), look: { grain: 0.25, roughness: 0.36 } }, naraoia: { build: nara, make: (s) => new Naraoia(s), look: { grain: 0.25, roughness: 0.42 } }, proscorpius: { build: pro, make: (s) => new Proscorpius(s), look: { grain: 0.55, roughness: 0.4 } },
  mound: { build: mound, make: (s) => new Mound(s), look: { grain: 0.35, roughness: 0.85 } }, cooksonia: { build: cook, make: (s) => new Cooksonia(s), look: { grain: 0.2, roughness: 0.55 } }, bertratis: { build: float, make: (s) => new Bertratis(s), look: { grain: 0, roughness: 0.2, clear: true } }, dawsonoceras: { build: dawson, make: (s) => new Dawsonoceras(s), look: { grain: 0.3, roughness: 0.4 } },
};
