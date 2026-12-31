import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import { mode } from './mode.ts';

/**
 * How a filter feeder makes its living, with nothing drawn: clouds of food that drift, stretch and thin out, and a filter feeder that
 * sweeps them. Lengths are cm and times seconds. How fast Aegirocassis swam, how long it could wait for food and how its net
 * clogged are all guesses; only the gaps in the net (0.56 mm, doi.org/10.3389/fevo.2023.1214109) are measured.
 */
export interface Spot { x: number; y: number; z: number }
export const NODES = 14, LAYERS = 3;

/** How big the clouds are for an animal this long. They grow more slowly than the animal, so that a full-grown one still meets the next one soon. */
export const spread = (length: number): number => Math.pow(length / 20, 0.55);

export interface Cloud { key: string; layer: number; silt: boolean; seed: number; nodes: Spot[]; core: number; left: Float32Array; middle: Spot; /** How thick with food it is: 1, or much less for a thin one. */ rich: number }

/** An endless sea of clouds. Each layer of water slides its own way, and carries its clouds with it. */
export class Clouds {
  readonly length: number; readonly seed: number; readonly S: number; readonly cell: number; private eaten = new Map<string, Float32Array>(); private now = new Map<string, Cloud>(); private at = -1; /** Moves the whole sea of clouds, so that a new one can begin at the player. */ ox = 0; oz = 0; /** Whether some clouds are so thin that they hardly pay. */ thin = false; /** Clouds that belong to no layer, such as a bloom. */ readonly extra: Cloud[] = [];
  constructor(length: number, seed: number) { this.length = length; this.seed = seed; this.S = spread(length); this.cell = 640 * this.S; }
  /** Height of the middle of a layer above the sea floor. */
  level(layer: number): number { return this.S * (70 + layer * 62); }
  flow(layer: number): { x: number; z: number } { const a = this.seed + layer * 1.9, v = 1.6 * this.S * (0.6 + layer * 0.35); return { x: Math.cos(a) * v, z: Math.sin(a) * v }; }

  private build(layer: number, i: number, j: number, t: number): Cloud {
    const key = `${layer} ${i} ${j}`, old = this.now.get(key); if (old) return old;
    const seed = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(layer + 7, 83492791) ^ (this.seed * 7919)) >>> 0, r = rng(seed), S = this.S, f = this.flow(layer);
    const first = layer === 1 && i === 0 && j === 0, silt = r() < 0.27 && !first, x0 = this.ox + (i + (first ? 0.5 : 0.2 + 0.6 * r())) * this.cell + f.x * t, z0 = this.oz + (j + (first ? 0.5 : 0.2 + 0.6 * r())) * this.cell + f.z * t;
    const way = r() * Math.PI * 2 + 0.02 * Math.sin(t * 0.05), ph = r() * 7, pull = 1 + 0.22 * Math.sin(t * 0.06 + ph), long = S * lerp(250, 380, r()) * pull, bow = S * lerp(38, 62, r()) * (r() < 0.5 ? -1 : 1), wave = lerp(4.4, 6.4, r()), tilt = S * lerp(-26, 26, r()), core = S * lerp(13, 18, r()) / Math.sqrt(pull);
    const nodes: Spot[] = []; const c = Math.cos(way), s = Math.sin(way);
    for (let n = 0; n < NODES; n++) { const u = n / (NODES - 1) - 0.5, a = u * long, b = bow * Math.sin(u * wave + ph + t * 0.07); nodes.push({ x: x0 + c * a - s * b, y: this.level(layer) + tilt * u + S * 9 * Math.sin(u * 7 + ph * 2 + t * 0.05), z: z0 + s * a + c * b }); }
    let left = this.eaten.get(key); if (!left) this.eaten.set(key, left = new Float32Array(NODES).fill(1));
    const rich = this.thin && !first && (seed >>> 7) % 5 < 2 ? 0.3 : 1, cloud = { key, layer, silt, seed, nodes, core, left, middle: { x: x0, y: this.level(layer), z: z0 }, rich }; this.now.set(key, cloud); return cloud;
  }
  /** The four nearest clouds of every layer. */
  near(p: Spot, t: number): Cloud[] {
    if (t !== this.at) { this.now.clear(); this.at = t; } const out: Cloud[] = [];
    for (let l = 0; l < LAYERS; l++) { const f = this.flow(l), a = (p.x - this.ox - f.x * t) / this.cell - 0.5, b = (p.z - this.oz - f.z * t) / this.cell - 0.5, i = Math.floor(a), j = Math.floor(b); for (let q = 0; q < 4; q++) out.push(this.build(l, i + (q & 1), j + (q >> 1), t)); }
    return this.extra.length ? [...out, ...this.extra] : out;
  }
  /** A great bloom: thick clouds side by side round one place, at every height. */
  bloom(x: number, z: number, count = 7): void {
    const r = rng(this.seed + 77), S = this.S; this.extra.length = 0;
    for (let c = 0; c < count; c++) { const a = (c / count) * 6.283, d = c ? S * (150 + 90 * r()) : 0, x0 = x + Math.cos(a) * d, z0 = z + Math.sin(a) * d, y0 = this.level(c % LAYERS), way = r() * 3.1, bow = S * 50, nodes: Spot[] = []; for (let n = 0; n < NODES; n++) { const u = n / (NODES - 1) - 0.5, p = u * S * 340, b = bow * Math.sin(u * 5 + c); nodes.push({ x: x0 + Math.cos(way) * p - Math.sin(way) * b, y: y0 + S * 10 * Math.sin(u * 6 + c), z: z0 + Math.sin(way) * p + Math.cos(way) * b }); } this.extra.push({ key: `bloom ${c}`, layer: c % LAYERS, silt: false, seed: c, nodes, core: S * 24, left: new Float32Array(NODES).fill(1), middle: { x: x0, y: y0, z: z0 }, rich: 1.2 }); }
  }
  /** What hangs in the water here: food and silt, each 0 to about 1, and which stretch of which cloud it is. */
  taste(p: Spot, t: number): { food: number; silt: number; cloud: Cloud | null; node: number; /** How deep in a cloud of any kind it is, 0 to 1. */ thick: number } {
    let food = 0, silt = 0, cloud: Cloud | null = null, node = 0, best = 0.02;
    for (const c of this.near(p, t)) {
      let low = 1e18, at = 0; for (let n = 0; n < NODES - 1; n++) { const a = c.nodes[n], b = c.nodes[n + 1], x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, k = clamp(((p.x - a.x) * x + (p.y - a.y) * y + (p.z - a.z) * z) / (x * x + y * y + z * z)), d = (p.x - a.x - x * k) ** 2 + (p.y - a.y - y * k) ** 2 + (p.z - a.z - z * k) ** 2; if (d < low) { low = d; at = n + k; } }
      // A thick core inside a thin halo.
      const r = c.core, v = 0.85 * Math.exp(-low / (2 * r * r)) + 0.15 * Math.exp(-low / (2 * (r * 2.4) ** 2)), n = Math.round(at), here = v * c.left[n] * c.rich; if (c.silt) silt += v; food += here * (c.silt ? 0.12 : 1);
      if (v > best) { best = v; cloud = c; node = n; }
    }
    return { food: Math.min(1.1, food), silt: Math.min(1, silt), cloud, node, thick: Math.min(1, best > 0.02 ? best : 0) };
  }
}

/** `way` is where to go, and `up` runs from -1 to 1. */
export interface Helm { x: number; z: number; up: number; /** Beats all its flaps at once, for as long as its breath lasts. */ surge?: boolean }
export class Feeder {
  x = 0; y = 0; z = 0; yaw = 0; pitch = 0; turn = 0; speed = 0; rise = 0; phase = 0;
  open = true; /** How far the net is spread, how clogged it is, and how full the animal is, each 0 to 1. */ net = 1; clog = 0; fuel = 0.6;
  /** Seconds left of shaking the net clean. */ shaking = 0; eaten = 0; /** Food per second just now, 0 to about 1. */ rate = 0;
  /** Racing ahead, and how much breath it has left for that, 0 to 1. */ surging = false; breath = 1;
  length: number; /** The lowest it can swim, and how fast it burns what it has eaten. */ low: number | null = null; burn = 1;
  get quick(): number { return Math.pow(this.length / 20, 0.68); } get slow(): number { return Math.pow(this.length / 20, 0.2); }
  constructor(length: number) { this.length = length; }
  static CLOSED = 42; static OPEN = 24; static TURN = 2;
  get mouth(): Spot { const l = this.length * 0.42, c = Math.cos(this.pitch); return { x: this.x + Math.sin(this.yaw) * c * l, y: this.y + Math.sin(this.pitch) * l, z: this.z + Math.cos(this.yaw) * c * l }; }
  /** Closing the net shakes it clean, and it cannot open again until that is done. */
  toggle(): void { if (this.open) { this.open = false; this.shaking = 0.5 + this.clog * 1.6; } else if (this.shaking <= 0) this.open = true; }

  update(dt: number, want: Helm, sea: Clouds, t: number, take = true): void {
    const amount = Math.min(1, Math.hypot(want.x, want.z)); this.surging = !!want.surge && amount > 0.05 && this.breath > (this.surging ? 0 : 0.3); this.breath = clamp(this.breath + (this.surging ? -dt / 1.5 : dt / 4.5)); const top = lerp(Feeder.CLOSED, Feeder.OPEN, this.net) * this.quick * (this.fuel < 0.02 ? 0.8 : 1) * (this.surging ? 2.1 : 1);
    this.net = damp(this.net, this.open ? 1 : 0, 3.2 / this.slow, dt); if (this.shaking > 0) { this.shaking -= dt; this.clog = damp(this.clog, 0, 3, dt); if (this.shaking <= 0) this.clog = 0; }
    let goal = 0; if (amount > 0.05) { const d = wrapAngle(Math.atan2(want.x, want.z) - this.yaw), most = Feeder.TURN * lerp(1, 0.8, this.net) / this.slow; this.turn = damp(this.turn, clamp(d * 3, -most, most), 5 / this.slow, dt); goal = amount * top * Math.max(0.35, Math.cos(d)); } else this.turn = damp(this.turn, 0, 4 / this.slow, dt);
    this.yaw += this.turn * dt; this.speed = damp(this.speed, goal, (this.surging ? 5 : 2.4) / this.slow, dt); this.rise = damp(this.rise, want.up * 17 * this.quick, 3 / this.slow, dt);
    this.x += Math.sin(this.yaw) * this.speed * dt; this.z += Math.cos(this.yaw) * this.speed * dt; this.y = clamp(this.y + this.rise * dt, this.low ?? sea.S * 26, sea.S * 235);
    this.pitch = damp(this.pitch, clamp(Math.atan2(this.rise, Math.max(this.speed, 8 * this.quick)), -0.7, 0.7), 4 / this.slow, dt); this.phase += dt * (1.2 + 3.6 * this.speed / (Feeder.OPEN * this.quick)) / this.slow;
    // Too slow and nothing flows in. A clogged net lets less and less through.
    const flow = smooth(0.2, 0.85, this.speed / (Feeder.OPEN * this.quick)) * smooth(0.5, 1, this.net), s = sea.taste(this.mouth, t), through = 1 - this.clog;
    this.rate = s.food * flow * through; this.eaten += this.rate * dt; this.clog = clamp(this.clog + (s.silt * flow * 0.3 + this.rate * 0.035) * dt / this.slow);
    if (take && s.cloud && !s.cloud.silt) s.cloud.left[s.node] *= Math.exp(-this.rate * dt * 0.6 / this.slow);
    this.fuel = clamp(this.fuel + (this.rate * 0.036 - (this.burn * mode.hunger) / 75) * dt);
  }
}
/**
 * Three animals to compare a player with. Each finds clouds as well as anyone, but aims at the middle of the next one and then swims
 * straight through it with the net open all the time, however the cloud bends.
 */
export class Straight {
  readonly all: { f: Feeder; way: number; up: number; left: number; done: string[]; skip: number }[];
  constructor(from: Feeder, count = 3) { this.all = Array.from({ length: count }, (_, skip) => { const f = new Feeder(from.length); f.x = from.x; f.y = from.y; f.z = from.z; f.yaw = from.yaw; return { f, way: from.yaw, up: 0, left: 0, done: [], skip }; }); }
  update(dt: number, sea: Clouds, t: number): void {
    for (const a of this.all) {
      const f = a.f; if (a.left <= 0) { const far = (c: Cloud) => Math.hypot(c.middle.x - f.x, (c.middle.y - f.y) * 2, c.middle.z - f.z), c = sea.near(f, t).filter((c) => !c.silt && !a.done.includes(c.key)).sort((p, q) => far(p) - far(q))[a.skip]; a.skip = 0; if (c) { a.done.push(c.key); const m = c.nodes[NODES >> 1], d = Math.hypot(m.x - f.x, m.z - f.z); a.way = Math.atan2(m.x - f.x, m.z - f.z); a.left = d + 150 * sea.S; a.up = m.y; } }
      a.left -= f.speed * dt; f.update(dt, { x: Math.sin(a.way), z: Math.cos(a.way), up: clamp((a.up - f.y) / (10 * sea.S), -1, 1) }, sea, t, false); if (!f.open && f.shaking <= 0) f.toggle(); else if (f.open && f.clog > 0.7) f.toggle();
    }
  }
  get eaten(): number { return this.all.reduce((s, a) => s + a.f.eaten, 0) / this.all.length; }
}
/** Puts the animal a short swim away from its first cloud, looking at it. */
export function begin(f: Feeder, sea: Clouds): void { const c = sea.near({ x: sea.cell / 2, y: 0, z: sea.cell / 2 }, 0).find((c) => c.layer === 1 && c.key === '1 0 0')!, a = c.nodes[0], b = c.nodes[2], l = Math.hypot(a.x - b.x, a.z - b.z), away = 150 * sea.S; f.x = a.x + (a.x - b.x) / l * away; f.z = a.z + (a.z - b.z) / l * away; f.y = a.y; f.yaw = Math.atan2(a.x - f.x, a.z - f.z); }
