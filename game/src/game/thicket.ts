import { clamp, damp, rng, smooth } from '../core/noise.ts';
import { add, Climber, sub, unit, type Footing, type Stem, type V3 } from '../world/footing.ts';
import type { Life, Stage } from './life.ts';

/**
 * How Palaeocharinus lives in the thicket of Rhynie, with no graphics in it, so that whole lives can be played by a test. One unit is a millimetre.
 * A stem is its web: whoever holds on to a plant feels every step on it and round its foot. Springtails feel steps on the ground too, but not somebody
 * above them, so the way to catch one is to climb and drop. That it hunted so is our guess; that it had feelers for tremors near the tips of its legs is not.
 */
export const PALAEOCHARINUS_STAGES: Stage[] = [{ name: 'Half grown', length: 2.5, food: 10 }, { name: 'Fully grown', length: 4, food: 0 }];
/** How far from the middle of the map one can go. */ export const THICKET = 640;
/** Beyond this height on a stem the centipede cannot reach. */ export const SAFE = 12;
/** How far round the foot of a plant its stems feel steps, and how far off a springtail feels somebody walk and run. */ export const FEEL = 42, HEARS = 8, HEARS_RUN = 20;
/** Seconds: from one flood to the next, its warning, and how long it stands. Seconds in warm water that one survives. */ export const FLOOD = { every: 85, warn: 7, stand: 13 }, SCALD = 2.6;
const PULL = 95, MOST = 46, TAU = Math.PI * 2;

export type Mood = 'graze' | 'hop' | 'held' | 'gone';
export interface Tail { x: number; y: number; z: number; yaw: number; length: number; mood: Mood; /** Seconds left of what it does. */ t: number; to: { x: number; z: number }; speed: number; /** Its leap: how it moves, and how far through it is. */ v: V3; long: number; seed: number }
export type HuntMood = 'roam' | 'after' | 'strike' | 'eat' | 'puzzled';
export interface Hunter { x: number; y: number; z: number; yaw: number; length: number; speed: number; mood: HuntMood; t: number; to: { x: number; z: number }; prey: Tail | null; /** Seconds until it is hungry for the player again. */ peace: number; meal: number }
export interface Wants { /** Over the ground, as the camera sees it. */ x: number; z: number; /** Along the stem and round it. */ up: number; round: number; run: boolean; leap: boolean; hide: boolean }
/** Where a leap would come down. */ export interface Aim { x: number; z: number; far: number; on: Tail | null }

const turn = (from: number, to: number, most: number): number => { const d = Math.atan2(Math.sin(to - from), Math.cos(to - from)); return from + clamp(d, -most, most); };

export class Thicket {
  readonly body: Climber; readonly life: Life; readonly tails: Tail[] = []; readonly hunter: Hunter; news: string[] = []; clock = 0;
  /** How high the water stands, and where it is going. */ level = 0; flood = { next: FLOOD.every * 0.8, phase: 'low' as 'low' | 'warn' | 'rise' | 'stand' | 'fall', t: 0, high: 0 }; /** 0 to 1, how much of the heat it has borne. */ heat = 0;
  /** What it has caught, and how far it is through eating it. */ catch: Tail | null = null; chew = 0; /** Seconds since it last moved over the ground, and how loud its steps are now. */ loud = 0; aim: Aim | null = null; hidden = false; calm = false; /** Seconds since it last touched the ground. */ private still = 0; /** The straw it is folded up in. */ den: { stem: number; at: V3 } | null = null;
  private r = rng(11); private last: V3 = [0, 0, 0]; private wet = false; /** The plant that each stem belongs to. */ private plant: number[] = []; /** Stems that come up from the ground. */ private uprights: number[] = []; private feet = new Map<number, V3[]>(); private leaping = false; private target: Tail | null = null; private goal: { stem: number; t: number } | null = null; readonly dens: { stem: number; at: V3 }[] = [];
  readonly footing: Footing; private readonly low: number;
  constructor(footing: Footing, life: Life, hollow: (s: Stem) => boolean, low = 0) {
    this.footing = footing; this.life = life; this.low = low; this.body = new Climber(footing); const S = footing.stems.list;
    S.forEach((s, i) => { let p = i; while (S[p].parent !== undefined) p = S[p].parent!; this.plant[i] = p; if (!s.lies && s.parent === undefined || (s.parent !== undefined && S[s.parent].lies)) { this.uprights.push(i); (this.feet.get(p) ?? this.feet.set(p, []).get(p)!).push(s.points[0]); } if (hollow(s) && s.radii[0] > 1.7) this.dens.push({ stem: i, at: s.points[0] }, { stem: i, at: s.points[s.points.length - 1] }); });
    this.hunter = { x: 200, y: 0, z: 200, yaw: 0, length: 28, speed: 0, mood: 'roam', t: 0, to: { x: 0, z: 0 }, prey: null, peace: 25, meal: 0 }; for (let i = 0; i < 26; i++) this.tails.push(this.fresh(i));
  }
  private fresh(i: number): Tail { return { x: 0, y: 0, z: 0, yaw: this.r() * TAU, length: 1 + 0.6 * this.r(), mood: 'gone', t: 0, to: { x: 0, z: 0 }, speed: 0, v: [0, 0, 0], long: 1, seed: i }; }
  private h(x: number, z: number): number { return this.footing.ground.height(x, z); }
  /** The ground, or the water that stands on it: a springtail is too light to break through the skin of the water. */ floor(x: number, z: number): number { return Math.max(this.h(x, z), this.level); }
  private free(x: number, z: number, wide: number): boolean { return !this.footing.stems.near([x, this.h(x, z) + 1, z], wide, (s) => !s.lies); }

  private strong(id: number): boolean { const s = this.footing.stems.list[id], P = s.points; return !s.lies && s.radii[0] >= 0.6 && P[P.length - 1][1] > P[0][1] + 28; }
  /** A good place to begin near here: free ground above the water, with several strong stems round it. */
  private open(x: number, z: number): [number, number] {
    const all = this.uprights.filter((i) => this.strong(i)).map((i) => this.footing.stems.list[i].points[0]).filter((q) => Math.hypot(q[0] - x, q[2] - z) < 260); let best: [number, number] = [x, z], score = -1e9;
    for (let k = 0; k < 160; k++) { const a = k * 2.4, d = 15 * Math.sqrt(k), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (Math.hypot(px, pz) > THICKET * 0.8 || this.h(px, pz) < this.low + 4 || !this.free(px, pz, 5)) continue; let n = 0; for (const q of all) if (Math.hypot(q[0] - px, q[2] - pz) < 42) n++; const v = Math.min(n, 5) * 30 - d; if (v > score) { score = v; best = [px, pz]; } } return best;
  }
  begin(nx = 0, nz = 0, yaw = 0): void {
    const [x, z] = this.open(nx, nz);
    const L = this.life.length; this.body.place(x, z, yaw, L * 0.185); this.catch = null; this.chew = this.heat = 0; this.level = this.low; this.flood = { next: FLOOD.every * 0.8, phase: 'low', t: 0, high: 0 }; this.leaping = this.hidden = false; this.den = null; this.last = [...this.body.p];
    for (const t of this.tails) this.settle(t, 9, 70); const a = this.r() * TAU, h = this.hunter; Object.assign(h, { x: x + Math.cos(a) * 130, z: z + Math.sin(a) * 130, mood: 'roam', prey: null, peace: 25, t: 0, speed: 0 }); h.y = this.h(h.x, h.z); h.to = { x: h.x, z: h.z };
  }
  /** Puts a springtail somewhere round the player, out of sight if it can, and near a plant, as nobody can drop on one in the open. */
  private settle(t: Tail, near: number, far: number): void {
    const p = this.body.p; for (let k = 0; k < 50; k++) { const a = this.r() * TAU, d = near + (far - near) * Math.sqrt(this.r()), x = p[0] + Math.cos(a) * d, z = p[2] + Math.sin(a) * d; if (Math.hypot(x, z) > THICKET || this.h(x, z) < this.level + 0.6 || !this.free(x, z, 1.2) || (k < 35 && !this.footing.stems.near([x, this.h(x, z) + 8, z], 9, (s) => !s.lies))) continue; Object.assign(t, { x, z, y: this.floor(x, z), mood: 'graze', t: 1 + this.r() * 4, speed: 0, to: { x, z }, yaw: this.r() * TAU }); return; } t.mood = 'gone'; t.t = 3;
  }

  get stem(): number | null { return this.body.stem; }
  /** How high it is over the ground, or over the water if that is higher. */ get high(): number { const p = this.body.p; return p[1] - this.floor(p[0], p[2]); }
  private get mouth(): V3 { return add(this.body.p, this.body.ahead, this.life.length * 0.5); }
  /** Whether it feels the steps of somebody here, through the plant it holds on to. */
  feels(x: number, z: number, y = -Infinity): number {
    const b = this.body; if (b.stem === null) return 0; const id = this.plant[b.stem], own = this.footing.stems.near([x, y, z], 3, (s) => !s.lies); if (own && this.plant[own.stem] === id && y > this.h(x, z) + 3) return 1;
    let d = Infinity; for (const f of this.feet.get(id) ?? []) d = Math.min(d, Math.hypot(f[0] - x, f[2] - z)); return smooth(FEEL, FEEL * 0.55, d);
  }

  /** A leap comes down where one looks: `look` runs from the lens through the animal. */
  private sight(look: V3): Aim | null {
    const b = this.body, p = b.p, L = this.life.length, up = this.high; if (b.stem === null || up < 3 || this.catch) return null; const flat = Math.hypot(look[0], look[2]) || 1, sink = Math.max(0.06, -look[1]), far = clamp((up * flat) / sink, 1.5, 8 + up * 0.65); let x = p[0] + (look[0] / flat) * far, z = p[2] + (look[2] / flat) * far, on: Tail | null = null, best = L * 0.95;
    for (const t of this.tails) { if (t.mood !== 'graze') continue; const d = Math.hypot(t.x - x, t.z - z); if (d < best) { best = d; on = t; } } if (on) { x = on.x + Math.sin(on.yaw) * on.speed * 0.3; z = on.z + Math.cos(on.yaw) * on.speed * 0.3; } return { x, z, far, on };
  }
  /** In the air it keeps to the one it let go for, unless that one leaps. */
  private track(t: Tail, ride: number, dt: number): void { const b = this.body, p = b.p; if (t.mood !== 'graze') { this.target = null; return; } let y = p[1], v = b.v[1], T = 0; const low = this.floor(t.x, t.z) + ride; while (y > low && T < 3) { v = Math.max(-MOST, v - PULL / 30); y += v / 30; T += 1 / 30; } T = Math.max(T, dt * 2); const k = 1 - Math.exp(-9 * dt), most = 32; b.v[0] += (clamp((t.x + Math.sin(t.yaw) * t.speed * T - p[0]) / T, -most, most) - b.v[0]) * k; b.v[2] += (clamp((t.z + Math.cos(t.yaw) * t.speed * T - p[2]) / T, -most, most) - b.v[2]) * k; }
  private jump(a: Aim): void { this.target = a.on; const p = this.body.p, y = this.floor(a.x, a.z) - p[1], hop = 7, T = (hop + Math.sqrt(Math.max(1, hop * hop - 2 * PULL * y))) / PULL; this.body.leap([(a.x - p[0]) / T, hop, (a.z - p[2]) / T]); this.leaping = true; this.news.push('leap'); }

  update(dt: number, w: Wants, look: V3, playing: boolean): void {
    this.clock += dt; this.still = this.body.stem === null ? 0 : this.still + dt; const { life, body: b } = this, L = life.length, S = { ride: L * 0.185, speed: L * (w.run ? 6 : 4), climb: 0.8, nimble: 7, brisk: 10, half: L * 0.5, fall: PULL, most: MOST }, alive = life.alive; if (playing) life.update(dt); this.tide(dt, playing);
    this.hidden = false; if (this.den && (!w.hide || !alive)) this.den = null; if (alive && w.hide && !b.loose && b.stem === null && !this.catch) { const d = this.den ?? this.nearDen(L * 1.6); if (d) { if (!this.den) this.news.push('hidden'); this.den = d; this.hidden = true; } }
    if (alive && !b.loose) { const still = this.catch || this.hidden, go = still ? { x: 0, z: 0, up: 0, round: 0 } : w; this.aim = playing ? this.sight(look) : null;
      if (this.hidden) { const d = this.den!, to: V3 = [d.at[0], Math.max(d.at[1], this.h(d.at[0], d.at[2]) + S.ride), d.at[2]]; b.p = add(b.p, sub(to, b.p), 1 - Math.exp(-7 * dt)); b.v = [0, 0, 0]; b.pace = 0; }
      else { b.update(dt, go, S); if (b.stem === null && !still && b.free > 0.5 && Math.hypot(w.x, w.z) > 0.2) this.climbOn(w, S); }
      if (w.leap && !still) { if (this.aim) this.jump(this.aim); else if (b.stem === null && b.free > 0.5) { const f = Math.hypot(w.x, w.z) > 0.1 ? unit([w.x, 0, w.z]) : unit([b.ahead[0], 0, b.ahead[2]]); b.leap([f[0] * L * 7, 17, f[2] * L * 7]); this.leaping = true; this.news.push('hop'); } }
    } else if (alive) { this.aim = null; if (this.target) this.track(this.target, S.ride, dt); else { b.v[0] += w.x * 26 * dt; b.v[2] += w.z * 26 * dt; } b.update(dt, w, S); if (b.landed) this.land(); } else { this.aim = null; if (b.loose || b.stem !== null) { if (b.stem !== null) b.leap([0, 0, 0]); b.update(dt, { x: 0, z: 0, up: 0, round: 0 }, S); } }
    const p = b.p, out = Math.hypot(p[0], p[2]); if (out > THICKET && b.stem === null) { p[0] *= THICKET / out; p[2] *= THICKET / out; } if (b.stem === null) this.bump(L); const moved = Math.hypot(p[0] - this.last[0], p[2] - this.last[2]) / Math.max(dt, 1e-3); this.last = [...p]; this.loud = b.stem === null && !b.loose && !this.hidden ? (moved > L * 4.7 ? 2 : moved > L * 0.5 ? 1 : 0) : 0;
    if (this.catch) { const m = this.mouth; Object.assign(this.catch, { x: m[0], y: m[1], z: m[2] }); if ((this.chew += dt / 1.1) >= 1) { this.settleLater(this.catch, 4); this.catch = null; this.chew = 0; life.eat(); this.news.push('eaten'); if (life.ready) this.news.push('ready'); } }
    if (alive && life.ready && playing && life.moult(dt, this.hidden)) this.news.push('grown'); this.graze(dt); this.stalk(dt, playing);
  }
  private settleLater(t: Tail, s: number): void { t.mood = 'gone'; t.t = s; }
  nearDen(reach: number): { stem: number; at: V3 } | null { const p = this.body.p; let best = null, d = reach; for (const e of this.dens) { const k = Math.hypot(e.at[0] - p[0], e.at[1] - p[1], e.at[2] - p[2]); if (k < d) { d = k; best = e; } } return best; }
  /** The way to the nearest empty straw. */ shelter(): V3 | null { return this.nearDen(260)?.at ?? null; }
  /** Walking up against a stem takes one onto it. */
  private climbOn(w: Wants, s: { half: number; ride: number; speed: number; climb: number; nimble: number; brisk: number; fall: number; most: number }): void { const b = this.body, n = this.footing.stems.near(b.p, s.half * 1.1, (x) => !x.lies && x.radii[0] > 0.5); if (!n) return; const to = sub(n.middle, b.p), l = Math.hypot(to[0], to[2]) || 1; if ((to[0] * w.x + to[2] * w.z) / l > 0.55 * Math.hypot(w.x, w.z) && b.grab(s.half * 1.1, s)) this.news.push('climbs'); }
  /** Nobody walks through a stem. */
  private bump(L: number): void { const b = this.body; if (b.loose) return; const n = this.footing.stems.near([b.p[0], b.p[1], b.p[2]], L * 0.16, (s) => !s.lies); if (!n) return; const d = [b.p[0] - n.middle[0], b.p[2] - n.middle[2]], l = Math.hypot(d[0], d[1]) || 1, push = L * 0.16 - n.gap; b.p[0] += (d[0] / l) * push; b.p[2] += (d[1] / l) * push; }
  private land(): void {
    const b = this.body, L = this.life.length, p = b.p; let best: Tail | null = null, d = L * 0.62; for (const t of this.tails) { if (t.mood !== 'graze') continue; const k = Math.hypot(t.x - p[0], t.z - p[2]) - t.length * 0.4; if (k < d) { d = k; best = t; } } const dropped = this.leaping && b.landed > 14; this.leaping = false; this.target = null;
    if (best && dropped && this.life.alive) { best.mood = 'held'; this.catch = best; this.chew = 0; b.v = [0, 0, 0]; const to = unit([best.x - p[0], 0, best.z - p[2]]); if (Math.hypot(best.x - p[0], best.z - p[2]) > 0.3) b.ahead = to; this.news.push('caught'); } else this.news.push(this.h(p[0], p[2]) < this.level - 0.3 ? 'splash' : dropped ? 'missed' : 'landed'); for (const t of this.tails) if (t !== best && t.mood === 'graze' && Math.hypot(t.x - p[0], t.z - p[2]) < 13) this.hop(t, p[0], p[2]);
  }

  private hop(t: Tail, fx: number, fz: number): void {
    let best = 0, score = -1e9; for (let k = 0; k < 7; k++) { const a = Math.atan2(t.x - fx, t.z - fz) + (this.r() - 0.5) * 2, x = t.x + Math.sin(a) * 22, z = t.z + Math.cos(a) * 22, s = (this.free(x, z, 1.4) ? 3 : 0) + (Math.hypot(x, z) < THICKET ? 3 : 0) + this.r(); if (s > score) { score = s; best = a; } }
    const far = 12 + 7 * this.r(), T = 0.62 + 0.12 * this.r(); t.long = T; t.t = T; t.mood = 'hop'; t.yaw = best; const y1 = this.floor(t.x + Math.sin(best) * far, t.z + Math.cos(best) * far); t.v = [(Math.sin(best) * far) / T, (y1 - t.y) / T + 0.5 * PULL * T, (Math.cos(best) * far) / T];
  }
  /** Whether that lies no further from a plant. Food falls round their feet, so once it is quiet they come back, first of all to the plant that the player holds on to, as nobody walks there. */
  private nearer(t: Tail, x: number, z: number): boolean { const b = this.body; if (b.stem !== null && this.still > 1.5) { const d = Math.hypot(t.x - b.p[0], t.z - b.p[2]); if (d < 60 && d > 11) return Math.hypot(x - b.p[0], z - b.p[2]) < d - 2; } return !!this.footing.stems.near([x, this.h(x, z) + 4, z], 11, (s) => !s.lies); }
  private graze(dt: number): void {
    const p = this.body.p, on = this.body.stem === null && !this.body.loose && this.life.alive; let mind = false;
    for (const t of this.tails) {
      if (t.mood === 'held') continue; t.t -= dt; if (t.mood === 'gone') { if (t.t <= 0) this.settle(t, 38, 85); continue; }
      if (t.mood === 'hop') { t.v[1] -= PULL * dt; t.x += t.v[0] * dt; t.z += t.v[2] * dt; t.y += t.v[1] * dt; if (t.t <= 0) { t.y = this.floor(t.x, t.z); t.mood = 'graze'; t.speed = 0; t.t = 1.5 + this.r() * 2; t.to = { x: t.x, z: t.z }; } continue; }
      const d = Math.hypot(t.x - p[0], t.z - p[2]); if (d > 120) { this.settle(t, 45, 95); continue; }
      if (on && !this.hidden && !this.calm && d < (this.loud === 2 ? HEARS_RUN : this.loud ? HEARS : 3.2)) { this.hop(t, p[0], p[2]); if (!mind && d < 30) this.news.push('felt'); mind = true; continue; }
      const h = this.hunter; if (h.speed > 2 && Math.hypot(t.x - h.x, t.z - h.z) < h.length * 0.42 && h.prey !== t) { this.hop(t, h.x, h.z); continue; }
      // It walks from one mouthful to the next, and keeps away from where somebody sits on the ground.
      const gx = t.to.x - t.x, gz = t.to.z - t.z, g = Math.hypot(gx, gz); if (g > 0.4 && this.free(t.x + (gx / g) * 1.2, t.z + (gz / g) * 1.2, 0.5)) { const want = Math.atan2(gx, gz); t.yaw = turn(t.yaw, want, 3.4 * dt); t.speed = damp(t.speed, 2.6 * t.length * clamp(Math.cos(want - t.yaw)), 5, dt); } else { t.speed = damp(t.speed, 0, 8, dt); if (t.t <= 0) { t.t = 2 + this.r() * 3; for (let k = 0; k < 8; k++) { const a = t.yaw + (this.r() - 0.5) * (k < 3 ? 3.4 : 6.2), q = 4 + this.r() * 9, x = t.x + Math.sin(a) * q, z = t.z + Math.cos(a) * q; if (this.free(x, z, 1) && (k > 5 || this.nearer(t, x, z)) && (!on || Math.hypot(x - p[0], z - p[2]) > 14) && Math.hypot(x, z) < THICKET) { t.to = { x, z }; break; } } } else if (g > 0.4) t.to = { x: t.x, z: t.z }; }
      t.x += Math.sin(t.yaw) * t.speed * dt; t.z += Math.cos(t.yaw) * t.speed * dt; t.y = damp(t.y, this.floor(t.x, t.z), 16, dt);
    }
  }

  /** The centipede runs on the ground. It feels steps as well, and gives up on whoever is out of its reach. */
  private stalk(dt: number, playing: boolean): void {
    const h = this.hunter, p = this.body.p, life = this.life, d = Math.hypot(p[0] - h.x, p[2] - h.z), low = this.body.stem === null || this.high < SAFE, flooded = this.level > this.h(h.x, h.z) + 1; h.peace -= dt; h.t -= dt; const seen = playing && life.alive && !this.calm && !this.hidden && life.grace <= 0 && low && !flooded; let go = { x: h.to.x, z: h.to.z }, fast = 13;
    if (h.mood === 'eat') { h.speed = damp(h.speed, 0, 6, dt); if (h.t <= 0) { if (h.prey) { this.settleLater(h.prey, 6); h.prey = null; } h.mood = 'roam'; h.t = 9; } h.y = this.h(h.x, h.z); return; }
    if (h.mood === 'puzzled') { h.speed = damp(h.speed, 0, 5, dt); h.y = this.h(h.x, h.z); if (seen && d < 24 && this.loud) { h.mood = 'after'; return; } if (h.t <= 0) { h.mood = 'roam'; h.peace = 22; h.t = 0; this.news.push('left'); } return; }
    if (h.mood === 'roam' && seen && !this.catch && h.peace <= 0 && d < (this.loud === 2 ? 75 : this.loud ? 52 : 18)) { h.mood = 'after'; h.t = 1.3; h.prey = null; this.news.push('hunted'); }
    if (h.mood === 'after' || h.mood === 'strike') {
      if (!seen) { h.mood = 'puzzled'; h.t = 2.6; this.news.push(this.hidden ? 'lost' : 'baulked'); return; } go = { x: p[0], z: p[2] }; fast = life.length * 5.3 + 2; if (d > 110) { h.mood = 'roam'; h.peace = 20; this.news.push('left'); }
      const reach = h.length * 0.46 + 1.5; if (h.mood === 'after' && h.t <= 0 && d < reach + 4) { h.mood = 'strike'; h.t = 0.42; this.news.push('rears'); } if (h.mood === 'strike') { fast *= 1.12; if (h.t <= 0) { h.mood = 'after'; if (d < reach + 1 && Math.cos(Math.atan2(go.x - h.x, go.z - h.z) - h.yaw) > 0.45) { const b = life.bite(); if (b !== 'safe') { this.news.push(b); if (this.body.stem !== null) this.body.leap([0, 4, 0]); h.mood = b === 'dead' ? 'eat' : 'puzzled'; h.t = b === 'dead' ? 6 : 3.2; h.peace = 30; } } } }
    } else { // Somebody else is on its menu most of the time.
      if (!h.prey && h.t <= 0 && this.r() < dt * 0.5) h.prey = this.tails.find((t) => t.mood === 'graze' && Math.hypot(t.x - h.x, t.z - h.z) < 55) ?? null; if (h.prey) { const t = h.prey; if (t.mood === 'hop' || t.mood === 'gone' || t.mood === 'held') { h.prey = null; h.t = 4; } else { go = t; fast = 16; if (Math.hypot(t.x - h.x, t.z - h.z) < h.length * 0.5) { t.mood = 'held'; h.mood = 'eat'; h.t = 5; this.news.push('feast'); } } }
      else if (Math.hypot(go.x - h.x, go.z - h.z) < 12 || h.t < -9) { h.t = 0; for (let k = 0; k < 20; k++) { const a = this.r() * TAU, q = 45 + this.r() * 70, x = p[0] + Math.cos(a) * q, z = p[2] + Math.sin(a) * q; if (Math.hypot(x, z) < THICKET && this.h(x, z) > 2 && this.free(x, z, 2.5)) { h.to = { x, z }; break; } } go = h.to; }
    }
    if (d > 230) { const a = this.r() * TAU; h.x = p[0] + Math.cos(a) * 150; h.z = p[2] + Math.sin(a) * 150; h.to = { x: h.x, z: h.z }; h.mood = 'roam'; h.prey = null; h.y = this.h(h.x, h.z); return; }
    // It picks the clearest way that still leads there.
    const want = Math.atan2(go.x - h.x, go.z - h.z), half = h.length * 0.5; let way = want, best = -1e9; for (let k = -5; k <= 5; k++) { const a = want + k * 0.3; let room = 26; for (const q of [half * 0.7, half + 4, half + 11, half + 20]) { const x = h.x + Math.sin(a) * q, z = h.z + Math.cos(a) * q; if (!this.free(x, z, 1.6) || this.h(x, z) < this.low - 0.5) { room = q; break; } } const s = room * 0.09 - Math.abs(k) * 0.24 - Math.abs(Math.atan2(Math.sin(a - h.yaw), Math.cos(a - h.yaw))) * 0.25; if (s > best) { best = s; way = a; } }
    const was = h.yaw; h.yaw = turn(h.yaw, way, 2.6 * dt); const bend = Math.abs(Math.atan2(Math.sin(way - was), Math.cos(way - was))); h.speed = damp(h.speed, (flooded ? 0.35 : 1) * fast * clamp(1.15 - bend * 0.55, 0.25, 1), 3.5, dt); h.x += Math.sin(h.yaw) * h.speed * dt; h.z += Math.cos(h.yaw) * h.speed * dt; h.y = damp(h.y, this.floor(h.x, h.z), 12, dt);
  }
  /** How much it is to be feared now, 0 to 1. */ get threat(): number { const h = this.hunter; return h.mood === 'strike' ? 1 : h.mood === 'after' ? 0.75 : 0; }

  /** Warm water wells up between the plants now and then, with a warning, and runs off again. */
  private tide(dt: number, playing: boolean): void {
    const f = this.flood, p = this.body.p; if (playing && this.life.alive) f.t += dt; const next = (phase: typeof f.phase, n: string) => { f.phase = phase; f.t = 0; this.news.push(n); };
    if (f.phase === 'low') { this.level = damp(this.level, this.low, 0.7, dt); if (f.t > f.next && !this.calm) { f.high = clamp(this.h(p[0], p[2]) + 4.5, 7, 17); next('warn', 'trembles'); } }
    else if (f.phase === 'warn') { if (f.t > FLOOD.warn) next('rise', 'rises'); } else if (f.phase === 'rise') { this.level = Math.min(f.high, this.level + dt * 2.3); if (this.level >= f.high) next('stand', 'stands'); } else if (f.phase === 'stand') { if (f.t > FLOOD.stand) next('fall', 'falls'); } else { this.level = damp(this.level, this.low, 0.55, dt); if (this.level < this.low + 0.4) { f.next = FLOOD.every; next('low', 'low'); } }
    const under = this.life.alive && f.phase !== 'low' && p[1] < this.level + this.life.length * 0.05; if (under && !this.wet) this.news.push('scalds'); this.wet = under; this.heat = clamp(this.heat + (under ? dt / SCALD : -dt / 3)); if (this.heat >= 1) { this.life.die(); this.news.push('boiled'); }
  }
  /** How strongly the ground trembles before the water comes, 0 to 1. */ get tremble(): number { const f = this.flood; return f.phase === 'warn' ? smooth(0, 2, f.t) : f.phase === 'rise' ? 1 : f.phase === 'stand' ? 0.35 : 0; }
  /** The nearest springtail that is worth going for. */ food(): Tail | null { const p = this.body.p; let best: Tail | null = null, d = 1e9; for (const t of this.tails) if (t.mood === 'graze') { const k = Math.hypot(t.x - p[0], t.z - p[2]); if (k < d) { d = k; best = t; } } return best; }
  /** A stem worth climbing: strong, not far off, and with springtails round its foot. It stays the same one until that is reached or it takes too long. */
  perch(): { x: number; z: number } | null {
    const S = this.footing.stems.list, p = this.body.p, spot = (i: number) => ({ x: S[i].points[0][0], z: S[i].points[0][2] }); if (this.goal && this.clock - this.goal.t < 14 && this.clock >= this.goal.t && this.body.stem === null) return spot(this.goal.stem);
    let best = -1, score = -1e9; for (const id of this.uprights) { const s = S[id]; if (s.lies || !this.strong(id)) continue; const q = spot(id), d = Math.hypot(q.x - p[0], q.z - p[2]); if (d > 150) continue; let n = 0; for (const t of this.tails) if (t.mood === 'graze' && Math.hypot(t.x - q.x, t.z - q.z) < 22) n++; const v = Math.min(3, n) * 9 - d; if (v > score) { score = v; best = id; } }
    if (best < 0) return null; this.goal = { stem: best, t: this.clock }; return spot(best);
  }
}
