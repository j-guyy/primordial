import { clamp, damp, smooth } from '../core/noise.ts';
import type { Stage } from './life.ts';
import { mode } from './mode.ts';
import { damp as wetness, peat } from './rhynie-land.ts';
import { Thicket, THICKET, type Tail } from './thicket.ts';
import type { Kin, Reaper } from './thicket-others.ts';

/**
 * How Crussolum lives in the same thicket, with no graphics in it. One unit is a millimetre. It never climbs: it runs over the ground between the stems, fast
 * and with a long body that cannot turn on the spot, and snaps up what its first legs can reach. Its legs wind round prey like a lasso, so that it can hold
 * several and run on, as its living relatives do (Kenning and others 2017). It dries out in the open, and lies in wait under the litter, which
 * hides it from everybody. Springtails have to be caught where they land, relatives of spiders before they get to their stem, harvestmen are shaken
 * down, and the largest prey of all is run down in the last chapter. What it ate at Rhynie is not known.
 */
export const CRUSSOLUM_STAGES: Stage[] = [{ name: 'Very young', length: 10, food: 12 }, { name: 'Half grown', length: 18, food: 7 }, { name: 'Nearly grown', length: 27, food: 6 }, { name: 'Fully grown', length: 35, food: 0 }];
/** How fast it runs at each size, in millimetres a second, and how many turns of a circle it makes in that time at most. */ const RUN = [40, 52, 60, 66], TURN = [4.6, 4, 3.5, 3.1];
/** Seconds of running until it has dried out; seconds of a lunge, and until the next. */ const DRY = 46, LUNGE = { long: 0.24, rest: 0.75 };
/** How many it can hold in its legs at once. */ export const HOLDS = 3;
/** How much litter it takes to hide in, and how wet ground has to be to drink from. */ export const LITTER = 0.55, WET = 0.45;
const TAU = Math.PI * 2, wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), turn = (from: number, to: number, most: number): number => from + clamp(wrap(to - from), -most, most);

export interface Run { x: number; z: number; run: boolean; leap: boolean; hide: boolean }
type Food = Tail | Kin | Reaper;
/** Something within reach of a lunge, or the foot of a stem that it can shake. */ export interface Reach { x: number; z: number; y: number; on: Food | Foe | null; shake?: Reaper; }
/** A hunter that lies in wait or comes running: the giant, or another of its own kind. */
export interface Foe { x: number; y: number; z: number; yaw: number; length: number }
/** Where a hunter is about to strike: from where, which way and how soon, 1 to 0. */ export interface Strike { x: number; z: number; left: number; wide: number }
/** How a harvestman on the ground gets on: seconds it has run, and legs it has lost. */ interface Shaken { t: number; lost: number; slow: number; swing: number }

export class LongRun extends Thicket {
  /** How fast it goes, and how long its lunge lasts and has to rest. */ speed = 0; lunge = 0; rest = 0; /** 1 when it is full of water, 0 when it has dried out. */ water = 1; /** What it holds in its legs, and how far it is through the first. */ readonly held: Food[] = []; /** What can be had now. */ reach: Reach | null = null; strike: Strike | null = null; /** Springtails that have just landed, and how long they cannot leap. */ readonly tired = new Map<Tail, number>(); private flying = new Set<Tail>(); private shaken = new Map<Reaper, Shaken>(); /** Seconds it has lain in the litter. */ lurk = 0; private caughtNow = false; private parched = false; private shake = 0; /** The last chapter. */ chase: Chase | null = null; private raid = { mood: 'away' as 'away' | 'come' | 'rear' | 'charge' | 'spent' | 'flee', t: 0, n: 0, yaw: 0 }; private snap = { t: 0, x: 0, z: 0, hit: false }; /** Each spider's cousin on the ground: what it is doing. */ private walks = new Map<Kin, { to: { x: number; z: number }; t: number; up: boolean; flee: boolean; /** The stem that it dashes away from, or -1. */ dash: number }>();
  override get perils() { return { kin: false, centipede: false, giant: false, giantOut: true, chase: 0 }; }
  override get prey(): 'mite' | 'tail' | 'reaper' { return 'tail'; }
  get yaw(): number { return Math.atan2(this.body.ahead[0], this.body.ahead[2]); }
  /** A point along its back, `k` lengths ahead of its middle. */ at(k: number): { x: number; z: number } { const { p, ahead: a } = this.body, l = Math.hypot(a[0], a[2]) || 1, L = this.life.length; return { x: p[0] + (a[0] / l) * L * k, z: p[2] + (a[2] / l) * L * k }; }
  get front(): { x: number; z: number } { return this.at(0.44); }
  /** The great trunk is a wall for everybody here: how far to step to get off it. */
  private off(x: number, z: number): [number, number] { const t = this.trunk; if (!t || this.wood(x, z) < this.base(x, z) + 1.5) return [0, 0]; const ux = t.b[0] - t.a[0], uz = t.b[2] - t.a[2], l = Math.hypot(ux, uz), side = ((x - t.a[0]) * uz - (z - t.a[2]) * ux) / l, g = Math.sign(side) || 1, k = clamp(33 - Math.abs(side), 0.5, 3) * g; return [(uz / l) * k, (-ux / l) * k]; }
  /** The ground, with the great trunk on it. */ top(x: number, z: number): number { return Math.max(this.base(x, z), this.wood(x, z)); }
  /** Far enough from the trunk to run past it. */ clear(x: number, z: number): boolean { const t = this.trunk; if (!t) return true; const ux = t.b[0] - t.a[0], uz = t.b[2] - t.a[2], k = clamp(((x - t.a[0]) * ux + (z - t.a[2]) * uz) / (ux * ux + uz * uz)); return Math.hypot(x - t.a[0] - ux * k, z - t.a[2] - uz * k) > 65; }
  private aside(o: { x: number; z: number }): void { const t = this.off(o.x, o.z); o.x += t[0]; o.z += t[1]; }
  /** How close any part of its body comes to a place. */ near(x: number, z: number): number { let d = 1e9; for (const k of [0.4, 0.2, 0, -0.2, -0.4]) { const q = this.at(k); d = Math.min(d, Math.hypot(q.x - x, q.z - z)); } return d; }
  litter(x: number, z: number): boolean { return peat(x, z) > LITTER && this.footing.ground.height(x, z) > this.lowest + 1; } moist(x: number, z: number): boolean { return wetness(x, z) > WET; }
  /** How far its lunge gets. */ get span(): number { return RUN[this.life.stage] * 1.75 * LUNGE.long + 2.5; }

  protected override shy(t: Tail): number { return this.hidden || (this.tired.get(t) ?? 0) > this.clock || this.life.stage > 0 && !t.mite ? 0 : t.mite ? 0.7 : this.loud === 2 ? 1 : 2.1; }
  override begin(nx = 0, nz = 0, yaw = 0): void {
    super.begin(nx, nz, yaw); this.starting = true; const L = this.life.length; this.body.place(this.body.p[0], this.body.p[2], yaw, L * 0.1); this.speed = this.lunge = this.rest = this.lurk = this.shake = 0; this.water = 1; this.held.length = 0; this.reach = null; this.strike = null; this.tired?.clear(); this.flying?.clear(); this.shaken?.clear(); this.flood.next = 1e9; this.raid = { mood: 'away', t: 9 * mode.peace, n: 0, yaw: 0 }; this.snap = { t: 0, x: 0, z: 0, hit: false }; this.parched = false;
    /* The relatives of spiders and the giant do here what the rules below say, and nothing else moves them. */ this.kin.update = this.giant.update = () => {}; this.hunter.length = 0; this.out(); const g = this.giant.it; g.mood = 'roam'; g.t = 0; g.peace = 8 * mode.peace; if (this.life.adult && this.chase && this.chase.part !== 'done') this.chase.begin(this); else if (this.life.stage >= 2) this.far(g); else this.post(g); this.walks.clear(); this.kin.list.forEach((k, i) => this.down(k, 28 + i * 14, 75)); this.starting = false;
  }
  /** Out of the picture. */ private out(): void { Object.assign(this.hunter, { x: this.body.p[0] + 400, z: this.body.p[2], length: 0, mood: 'roam', prey: null }); }
  private far(g: Foe): void { g.x = this.body.p[0] + 300; g.z = this.body.p[2] + 300; g.y = -99; }
  /** Free ground somewhere round the player. */
  spot(near: number, far: number, wide = 2.5, fit?: (x: number, z: number) => boolean, /** The length of somebody who is put there, out of sight. */ hide = 0): { x: number; z: number } | null { const p = this.body.p; for (let k = 0; k < 70; k++) { const a = this.r() * TAU, d = near + (far - near) * this.r(), x = p[0] + Math.cos(a) * d, z = p[2] + Math.sin(a) * d; if (Math.hypot(x, z) < THICKET - 30 && this.h(x, z) > this.low + 1 && this.room(x, z, wide) && (!fit || k > 55 || fit(x, z)) && (!hide || !this.seen(x, this.h(x, z), z, hide))) return { x, z }; } return null; }

  // ---- The one that is played ----
  private legs(dt: number, w: Run): void {
    const b = this.body, L = this.life.length, s = this.life.stage, p = b.p, go = Math.min(1, Math.hypot(w.x, w.z)), dry = this.water <= 0.02; let want = go * RUN[s] * (w.run && !dry ? 1 : 0.4) * (1 - 0.05 * this.held.length) * (this.life.wound > 0 ? 0.9 : 1); this.rest -= dt; this.lunge = Math.max(0, this.lunge - dt); this.shake = Math.max(0, this.shake - dt); let yaw = this.yaw;
    if (this.lunge > 0) { want = RUN[s] * 1.75; this.speed = want; if (this.aimAt) yaw = turn(yaw, Math.atan2(this.aimAt.x - p[0], this.aimAt.z - p[2]), 7 * dt); } else { if (this.shake > 0 || this.hidden) want = 0; const off = go > 0.05 ? Math.abs(wrap(Math.atan2(w.x, w.z) - yaw)) : 0, slow = 1 - 0.55 * smooth(0.5, 2.2, off); this.speed = damp(this.speed, want * slow, want > this.speed ? 5 : 7, dt); if (go > 0.05 && !this.hidden) yaw = turn(yaw, Math.atan2(w.x, w.z), TURN[s] * (1.5 - 0.5 * clamp(this.speed / RUN[s])) * dt); }
    let dx = Math.sin(yaw), dz = Math.cos(yaw), v = this.speed; const f = { x: p[0] + dx * L * 0.44, z: p[2] + dz * L * 0.44 };
    // It does not run into deep water: along its edge it slides.
    if (this.h(f.x, f.z) < this.low - 0.6) { const n = this.footing.slope(f.x, f.z, 8), k = Math.hypot(n[0], n[2]) || 1; const away = Math.atan2(-n[0], -n[2]); yaw = turn(yaw, away, 5 * dt); p[0] -= (n[0] / k) * 14 * dt; p[2] -= (n[2] / k) * 14 * dt; v *= 0.5; dx = Math.sin(yaw); dz = Math.cos(yaw); }
    p[0] += dx * v * dt; p[2] += dz * v * dt; b.ahead = [dx, 0, dz];
    // Stems and the great trunk stop it, and turn it aside: first its head, then the rest of its body.
    for (const k of [0.42, 0.12, -0.2, -0.42]) {
      const q = this.at(k), wide = L * 0.085 + 0.4, n = this.footing.stems.near([q.x, this.h(q.x, q.z) + 1.5, q.z], wide, (o) => !o.lies); let ox = 0, oz = 0; if (n) { const ex = q.x - n.middle[0], ez = q.z - n.middle[2], d = Math.hypot(ex, ez) || 1, push = wide - n.gap; ox = (ex / d) * push; oz = (ez / d) * push; }
      const t = this.off(q.x, q.z); ox += t[0]; oz += t[1];
      if (!ox && !oz) continue; p[0] += ox * 0.9; p[2] += oz * 0.9; const yawBy = ((oz * -dx + ox * dz) / (L * 0.5)) * (k >= 0 ? 1 : -1) * (Math.abs(k) + 0.2); yaw += clamp(yawBy, -0.2, 0.2); if (k > 0.3 && this.lunge <= 0) { const head = -(ox * dx + oz * dz) / (Math.hypot(ox, oz) || 1); if (head > 0.5) this.speed *= 1 - 0.5 * head * Math.min(1, dt * 20); if (head > 0.85 && go > 0) yaw += 1.6 * dt; } dx = Math.sin(yaw); dz = Math.cos(yaw); b.ahead = [dx, 0, dz];
    }
    const out = Math.hypot(p[0], p[2]); if (out > THICKET) { p[0] *= THICKET / out; p[2] *= THICKET / out; }
    const H = (k: number): number => { const q = this.at(k); return Math.max(this.wood(q.x, q.z) > this.base(q.x, q.z) + 1.5 ? this.base(q.x, q.z) : this.footing.ground.height(q.x, q.z), this.level - 0.6); }, y1 = H(0.34), y0 = H(-0.34), rise = Math.atan2(y1 - y0, L * 0.68), c = Math.cos(rise); p[1] = damp(p[1], Math.max((y0 + y1) / 2, H(0) * 0.7 + (y0 + y1) * 0.15) + L * 0.1, 14, dt); b.ahead = [dx * c, Math.sin(rise), dz * c]; b.up = [-dx * Math.sin(rise), c, -dz * Math.sin(rise)]; b.stem = null; b.loose = false; b.v = [dx * this.speed, 0, dz * this.speed]; b.pace = this.speed;
    this.loud = this.hidden || this.speed < L * 0.15 ? 0 : this.lunge > 0 || this.speed > RUN[s] * 0.62 ? 2 : 1;
  }
  private aimAt: { x: number; z: number } | null = null;
  /** What lies in front of it, near enough for a lunge. */
  private look(): Reach | null {
    if (this.held.length >= HOLDS || this.life.ready) return null; const f = this.front, yaw = this.yaw, s = this.life.stage; let best: Reach | null = null, score = 1e9; const see = (o: { x: number; z: number; y: number }, on: Food | Foe, far: number, wide = 0.55) => { const d = Math.hypot(o.x - f.x, o.z - f.z), q = this.at(0.1), off = Math.abs(wrap(Math.atan2(o.x - q.x, o.z - q.z) - yaw)); if (d > far || off > wide + (d < 3 ? 0.5 : 0)) return; const v = d + off * 6; if (v < score) { score = v; best = { x: o.x, z: o.z, y: o.y, on }; } };
    if (s === 0) for (const t of this.tails) if (t.mood === 'graze' || (t.mood === 'hop' && t.t < 0.12)) see(t, t, this.span); if (s === 1) for (const k of this.kin.list) if (k.mood !== 'held' && k.stem >= 0 && (k.along <= 0 || k.along < this.tall)) see(k, k, this.span);
    if (s === 2) { for (const h of this.reapers.list) if (h.mood === 'run') see(h, h, this.span); if (!best) for (const h of this.reapers.list) if (h.mood === 'graze') { const m = this.footOf(h), d = Math.hypot(m.x - f.x, m.z - f.z); if (d < 9 && d < score) { score = d; best = { x: m.x, z: m.z, y: m.y, on: null, shake: h }; } } if (this.raid.mood === 'spent') { const h = this.hunter; see({ x: h.x, y: h.y, z: h.z }, h, this.span + h.length * 0.3, 0.8); } }
    if (s === 3 && this.chase?.part === 'run') { const g = this.giant.it; see(g, g, this.span + 5, 0.7); } return best;
  }
  /** The ground at the foot of a harvestman's stem. */ footOf(h: Reaper): { x: number; y: number; z: number } { const f = this.footing.stems.list[this.upright(h.stem)].points[0]; return { x: f[0], y: this.h(f[0], f[2]), z: f[2] }; }
  /** How far up a stem it can snatch somebody. */ get tall(): number { return this.life.length * 0.4; }

  /** What its first legs touch during a lunge. */
  private snatch(): void {
    if (this.lunge <= 0 || this.caughtNow) return; const f = this.front, s = this.life.stage, hit = (o: { x: number; z: number }, wide: number) => Math.hypot(o.x - f.x, o.z - f.z) < wide; const take = (o: Food) => { o.mood = 'held'; this.held.push(o); this.caughtNow = true; this.news.push('caught'); };
    if (this.held.length < HOLDS) { if (s === 0) for (const t of this.tails) if ((t.mood === 'graze' || t.mood === 'hop' && t.y < this.floor(t.x, t.z) + 2) && hit(t, 2.6)) { take(t); return; } if (s === 1) for (const k of this.kin.list) if (k.mood !== 'held' && k.stem >= 0 && (k.along <= 0 || k.along < this.tall) && hit(k, 4.2)) { take(k); return; }
      if (s === 2) for (const h of this.reapers.list) { if (h.mood !== 'run') continue; const q = this.shaken.get(h); if (!hit(h, 5.5)) continue; if (!q || q.t < 0.9 || q.lost) { this.shaken.delete(h); take(h); return; } q.lost++; q.slow = 0.9; this.caughtNow = true; this.news.push('leg'); return; } }
    if (s === 2 && this.raid.mood === 'spent' && this.along(this.hunter, f.x, f.z) < 5) { this.caughtNow = true; this.raid.mood = 'flee'; this.raid.t = 3; this.raid.n = 0; this.news.push('drove'); }
    if (s === 3 && this.chase?.part === 'run') this.chase.hit(this, f);
  }
  /** How near a place is to the body of a long animal. */ private along(o: Foe, x: number, z: number): number { const s = Math.sin(o.yaw), c = Math.cos(o.yaw), k = clamp((x - o.x) * s + (z - o.z) * c, -o.length * 0.42, o.length * 0.42); return Math.hypot(x - o.x - s * k, z - o.z - c * k); }
  /** Bitten: it throws off a leg and gets away, or not. */ bitten(by: 'giant' | 'rival'): boolean { const b = this.life.bite(); if (b === 'safe') return false; if (b === 'dead') this.drop(); this.news.push(b === 'dead' ? `dead${by}` : `hurt${by}`); return true; }
  private drop(): void { for (const o of this.held) this.settleLater(o as { mood: string; t: number }, 3); this.held.length = 0; }

  playRun(dt: number, w: Run, playing: boolean): void {
    this.clock += dt; const { life, body: b } = this, alive = life.alive, L = life.length; if (playing) life.update(dt); const p = b.p;
    const was = this.hidden; this.hidden = alive && w.hide && this.lunge <= 0 && this.litter(p[0], p[2]); if (this.hidden && !was) this.news.push('hidden'); this.lurk = this.hidden ? this.lurk + dt : 0; if (alive && w.hide && !this.hidden && !was && this.clock - this.told > 4) { this.told = this.clock; this.news.push('bare'); }
    this.reach = alive && playing && !this.hidden || this.lurk > 0.4 ? this.look() : null; if (w.leap && alive && playing && this.rest <= 0 && this.lunge <= 0) { const r = this.reach; if (r?.shake) { this.rest = 0.6; this.shake = 0.35; r.shake.mood = 'fall'; this.news.push('shook'); } else { this.lunge = LUNGE.long; this.rest = LUNGE.long + LUNGE.rest; this.caughtNow = false; this.hidden = false; this.aimAt = r; this.water = Math.max(0, this.water - 0.012); this.news.push('lunge'); } }
    const had = this.lunge > 0; if (alive) { this.legs(dt, w); this.snatch(); if (had && this.lunge <= 0) { this.aimAt = null; if (!this.caughtNow) this.news.push('missed'); } } else { this.speed = 0; b.pace = 0; }
    // Holding still, or walking, it eats the first of what it holds.
    this.held.forEach((o, i) => { const q = this.at(0.33 - i * 0.14), y = p[1] + b.ahead[1] * L * (0.33 - i * 0.14); Object.assign(o, { x: q.x, y: y - L * 0.03, z: q.z }); }); const first = this.held[0]; if (first && alive && this.speed < RUN[life.stage] * 0.5) { if ((this.chew += dt / ('home' in first ? 1.8 : 'mite' in first || !('stem' in first) ? 0.5 : 1.3)) >= 1) { this.chew = 0; this.held.shift(); if ('stem' in first && !('home' in first)) { first.mood = 'back'; this.down(first as Kin, 45, 90); } else this.settleLater(first as { mood: string; t: number }, 3); const full = life.ready; life.eat(); this.water = Math.min(1, this.water + 0.05); this.news.push('eaten'); if (life.ready && !full) this.news.push('ready'); } }
    if (alive && playing && !this.calm) this.thirst(dt); else if (this.calm) this.water = 1;
    if (alive && life.ready && playing && life.moult(dt, this.hidden)) { this.news.push('grown'); life.soft = 0.3; life.grace = 7; this.settleStage(); }
    this.others(dt, playing);
  }
  private told = -9;
  private settleStage(): void { this.raid.mood = 'away'; this.raid.t = 11 * mode.peace; if (this.life.stage === 2) this.reapers.closer(); this.snap = { t: 0, x: 0, z: 0, hit: false }; this.strike = null; }
  /** In the open it loses water, most of all when it runs. Wet ground fills it up at once, litter slowly. */
  private thirst(dt: number): void { const { p } = this.body, drink = this.moist(p[0], p[2]) || this.moist(this.front.x, this.front.z), loss = this.life.stage ? 1 : 0.55; this.water = clamp(this.water + (drink ? 0.45 : this.hidden ? 0.1 : (-loss / DRY) * (this.loud === 2 ? 1 : 0.42)) * dt); this.drinks = drink && this.water < 0.98; if (this.water < 0.3 && !this.parched) { this.parched = true; this.news.push('dry'); } if (this.water > 0.6) this.parched = false; if (this.water > 0) { this.heat = Math.max(0, this.heat - dt / 2); return; } if ((this.heat += dt / (14 * mode.warn)) >= 1) { this.life.die(); this.drop(); this.news.push('dried'); } }
  drinks = false;
  /** The nearest ground that fits, by a search outwards. */
  seek(fit: (x: number, z: number) => boolean, far = 260): { x: number; z: number } | null { const p = this.body.p; for (let d = 0; d < far; d += 7) { const n = Math.max(1, Math.round(d / 5)); for (let k = 0; k < n; k++) { const a = (k / n) * TAU, x = p[0] + Math.cos(a) * d, z = p[2] + Math.sin(a) * d; if (Math.hypot(x, z) < THICKET - 10 && this.wood(x, z) < 0 && fit(x, z)) return { x, z }; } } return null; }

  // ---- Everybody else ----
  override get threat(): number { return Math.max(this.snap?.t > 0 ? 1 : 0, this.chasing ? 0.7 : 0, this.raid?.mood === 'rear' || this.raid?.mood === 'charge' ? 1 : this.raid?.mood === 'come' ? 0.55 : 0, this.chase?.part === 'run' && this.chase.bay > 0 ? 0.9 : 0); }
  override get foe(): { x: number; z: number } { return this.hunter.length && !this.chase ? this.hunter : this.giant.it; }
  private chasing = false;
  protected override others(dt: number, playing: boolean): void {
    for (const t of this.tails) if (t.mood === 'hop') this.flying.add(t); else if (this.flying.delete(t) && t.mood === 'graze') this.tired.set(t, this.clock + 0.95 * mode.warn); super.others(dt, playing);
  }
  get rand(): () => number { return this.r; }
  override drives(h: Reaper, dt: number): boolean {
    if (h.mood !== 'run') return false; const q = this.shaken.get(h) ?? { t: 0, lost: 0, slow: 0, swing: this.r() * TAU }; this.shaken.set(h, q); q.t += dt; q.slow = Math.max(0, q.slow - dt); const p = this.body.p, d = Math.hypot(h.x - p[0], h.z - p[2]), f = this.life.stage === 2;
    if ((q.t > (f ? 11 : 3) || d > 130) && !this.seen(h.x, h.y, h.z, h.length * 2)) { this.shaken.delete(h); this.reapers.settle(h, 50, 110); return true; } const pace = q.t < 0.7 ? 0 : q.slow > 0 ? 6 : (q.lost ? 24 : 42) * (0.85 + 0.15 * Math.sin(q.t * 3)), away = Math.atan2(h.x - p[0], h.z - p[2]) + 0.9 * Math.sin(q.t * 2.1 + q.swing); h.yaw = this.steer(h, away, 1.2, 7 * dt); h.speed = pace; h.x += Math.sin(h.yaw) * pace * dt; h.z += Math.cos(h.yaw) * pace * dt; h.y = damp(h.y, this.floor(h.x, h.z) + h.length * 0.55, 14, dt); h.up = [0, 1, 0]; h.ahead = [Math.sin(h.yaw), 0, Math.cos(h.yaw)]; return true;
  }
  /** Turns somebody towards `want`, round whatever stands in the way. */
  steer(o: { x: number; z: number; yaw: number }, want: number, wide: number, most: number, feel = 13): number { let way = want, best = -1e9; for (let k = -6; k <= 6; k++) { const a = want + k * 0.38; let room = feel; for (const q of [feel * 0.3, feel * 0.65, feel]) { const x = o.x + Math.sin(a) * q, z = o.z + Math.cos(a) * q; if (!this.room(x, z, wide) || this.h(x, z) < this.low || Math.hypot(x, z) > THICKET - 12) { room = q * 0.8; break; } } const s = (room / feel) * 2.4 - Math.abs(k) * 0.27 - Math.abs(wrap(a - o.yaw)) * 0.12; if (s > best) { best = s; way = a; } } return turn(o.yaw, way, most); }
  /** In place of the centipede that hunts in the other lives: relatives of spiders on the ground, the giant that lies in wait, and the rival. */
  protected override stalk(dt: number, playing: boolean): void {
    const open = playing && this.life.alive && !this.calm && !this.hidden && this.life.grace <= 0; this.strike = null; this.chasing = false; for (const k of this.kin.list) this.walk(k, dt); if (this.chase && this.life.adult) { this.chase.update(this, dt, open); if (this.hunter.length) this.rival(dt, false); } else if (this.life.stage < 2) this.ambush(dt, open); else { this.rival(dt, open && this.life.stage === 2); this.gone(dt); } this.aside(this.giant.it); this.aside(this.hunter); for (const k of this.kin.list) if (k.stem >= 0 && k.along <= 0) this.aside(k); for (const h of this.reapers.list) if (h.mood === 'run') this.aside(h);
  }

  /** The giant has no part in the life of the third size: it walks off, and is taken away once nobody sees it. */
  private gone(dt: number): void { const g = this.giant.it, p = this.body.p; if (g.y < -50) return; if (!this.seen(g.x, g.y, g.z, g.length)) { this.far(g); return; } g.mood = 'roam'; g.yaw = this.steer(g, Math.atan2(g.x - p[0], g.z - p[2]), 2, 2.4 * dt); g.speed = damp(g.speed, 22, 3, dt); g.x += Math.sin(g.yaw) * g.speed * dt; g.z += Math.cos(g.yaw) * g.speed * dt; g.y = damp(g.y, this.floor(g.x, g.z), 10, dt); }
  /** Puts one down at the foot of a stem, where the player does not see it come. */
  private down(k: Kin, near: number, far: number): void { const p = this.body.p, S = this.footing.stems.list; let best = -1; for (let n = 0; n < 60; n++) { const i = this.strongs[Math.floor(this.r() * this.strongs.length)], f = S[i].points[0], d = Math.hypot(f[0] - p[0], f[2] - p[2]); if (d > near && d < far && Math.hypot(f[0], f[2]) < THICKET - 40 && this.h(f[0], f[2]) > this.low + 2 && !this.seen(f[0], f[1], f[2], 18) && !this.kin.list.some((o) => o !== k && o.stem === i)) { best = i; break; } if (n > 40) far += 12; } if (best < 0) { k.stem = -1; k.t = 1; k.y = -99; return; } const f = S[best].points[0], a = this.r() * TAU, x = f[0] + Math.cos(a) * 14, z = f[2] + Math.sin(a) * 14; Object.assign(k, { stem: best, along: 0, mood: 'back', x, z, y: this.floor(x, z) + k.length * 0.185, up: [0, 1, 0], ahead: [Math.cos(a), 0, Math.sin(a)], prey: null, peace: 0, t: 0 }); this.walks.set(k, { to: { x, z }, t: 1, up: false, flee: false, dash: -1 }); }
  /** A relative of spiders looks for food on the ground, and runs for the nearest stem when it feels the long hunter. The way there may be cut off. */
  private walk(k: Kin, dt: number): void {
    if (k.mood === 'held') return; if (k.stem < 0) { if ((k.t -= dt) < 0) this.down(k, 45, 100); return; } const w = this.walks.get(k); if (!w) { this.down(k, 45, 100); return; } const p = this.front, d = Math.hypot(k.x - p.x, k.z - p.z), S = this.footing.stems.list; const shown = this.seen(k.x, k.y, k.z, k.length); if (d > 170 && !shown) { this.down(k, 50, 100); return; } w.t -= dt;
    const feels = this.hidden ? 0 : (this.loud === 2 ? 52 : this.loud ? 24 : 7) * (this.life.stage === 1 ? 1 : 0.8);
    if (k.along > 0) { // on its stem
      const high = Math.min(18, S[k.stem].long - 3), near = d < 32 && !this.hidden; if (w.up) { k.along = Math.min(high, k.along + 17 * dt); if (k.along >= high && !near && w.t <= 0) w.up = false; if (near) w.t = Math.max(w.t, 2.5); if (near && k.along >= high && (k.peace += dt) > 5) { /* It has had enough of being watched: it goes elsewhere, or makes a dash for another stem, and can be caught on the way. */ if (!shown) { k.peace = 0; this.down(k, 60, 100); return; } if (d > 13) { k.peace = 0; w.up = false; w.dash = k.stem; } } } else { k.along -= 9 * dt; if (near && w.dash < 0) { w.up = true; w.t = 3; } } k.mood = 'wait'; k.t = 9; if (k.along <= 0) { k.along = 0; k.mood = 'back'; k.up = [0, 1, 0]; const f = S[k.stem].points[0], a = this.r() * TAU; k.x = f[0] + Math.cos(a) * 2.5; k.z = f[2] + Math.sin(a) * 2.5; w.flee = w.dash >= 0; w.t = 0; } else { this.kin.seat(k); if (!w.up) return; k.ahead = [-k.ahead[0], -k.ahead[1], -k.ahead[2]]; } return; }
    if (!w.flee && d < feels) { w.flee = true; this.refuge(k); if (this.life.stage === 1 && d < 60) this.news.push('bolts'); } if (w.flee && d > feels + 40 && w.t < -3) w.flee = false; const f = S[k.stem].points[0];
    if (w.flee) { if (w.t <= 0 && w.t > -50) { w.t = 0.45; this.refuge(k); } w.to = { x: S[k.stem].points[0][0], z: S[k.stem].points[0][2] }; } else if (w.t <= 0 || Math.hypot(w.to.x - k.x, w.to.z - k.z) < 1.5) { w.t = 2.5 + this.r() * 3; const a = this.r() * TAU, q = 10 + this.r() * 22; if (this.room(f[0] + Math.cos(a) * q, f[2] + Math.sin(a) * q, 2)) w.to = { x: f[0] + Math.cos(a) * q, z: f[2] + Math.sin(a) * q }; }
    const gx = w.to.x - k.x, gz = w.to.z - k.z, g = Math.hypot(gx, gz), pace = w.flee ? 27 : g > 1.5 ? 7 : 0, yaw = g < 9 ? turn(Math.atan2(k.ahead[0], k.ahead[2]), Math.atan2(gx, gz), 9 * dt) : this.steer({ x: k.x, z: k.z, yaw: Math.atan2(k.ahead[0], k.ahead[2]) }, Math.atan2(gx, gz), 1.2, 8 * dt, 8); k.ahead = [Math.sin(yaw), 0, Math.cos(yaw)]; k.up = [0, 1, 0]; k.x += k.ahead[0] * pace * dt; k.z += k.ahead[2] * pace * dt; k.y = damp(k.y, this.floor(k.x, k.z) + k.length * 0.185, 14, dt); k.mood = 'back';
    if (w.flee && g < 2.4) { k.along = 1; k.up = [-gx / (g || 1), 0, -gz / (g || 1)]; w.up = true; w.t = 5; k.peace = 0; w.dash = -1; if (this.life.stage === 1 && d < 40) this.news.push('climbed'); }
  }
  /** Which stem it runs for: a near one that does not lie behind the hunter. */
  private refuge(k: Kin): void { const S = this.footing.stems.list, p = this.front; const not = this.walks.get(k)?.dash ?? -1; let best = k.stem, score = 1e9; for (const i of this.strongs) { const f = S[i].points[0], d = Math.hypot(f[0] - k.x, f[2] - k.z); if (d > 75 || i === not || this.kin.list.some((o) => o !== k && o.stem === i)) continue; const q = Math.hypot(f[0] - p.x, f[2] - p.z), v = d + (q < d + 4 ? 60 : 0) + (i === k.stem ? -5 : 0); if (v < score) { score = v; best = i; } } k.stem = best; }
  /** The stem that the one the player is after runs for. */ goalOf(k: Kin): { x: number; z: number } | null { const w = this.walks.get(k); if (!w?.flee || k.along > 0 || k.stem < 0) return null; const f = this.footing.stems.list[k.stem].points[0]; return { x: f[0], z: f[2] }; }

  /** The giant lies in wait beside the way, rears up when somebody comes by, and throws itself on that place. */
  private post(g: Foe): void { const q = this.spot(55, 105, 5, undefined, 14.5); if (!q) { this.far(g); return; } g.x = q.x; g.z = q.z; g.yaw = this.r() * TAU; g.y = this.floor(q.x, q.z); }
  private ambush(dt: number, open: boolean): void {
    const g = this.giant.it, S = this.snap, p = this.body.p, d = this.near(g.x, g.z); g.peace -= dt; g.climb = 0; g.stem = -1; if (Math.hypot(g.x - p[0], g.z - p[2]) > 190) { this.post(g); g.mood = 'roam'; S.t = 0; return; } g.y = damp(g.y, this.floor(g.x, g.z), 10, dt);
    if (S.t > 0) { S.t -= dt; const warn = 1.05 * mode.warn; g.mood = S.t > 0 ? 'listen' : 'lunge'; if (S.t > 0.4) { const v = this.speed * 0.35; S.x = p[0] + Math.sin(this.yaw) * v; S.z = p[2] + Math.cos(this.yaw) * v; } g.yaw = turn(g.yaw, Math.atan2(S.x - g.x, S.z - g.z), 6 * dt); this.strike = { x: S.x, z: S.z, left: clamp(S.t / warn), wide: 6.5 }; if (S.t <= 0) { S.t = 0; S.hit = false; g.t = 0.34; this.news.push('springs'); } return; }
    if (g.mood === 'lunge') { const k = Math.min(1, dt / Math.max(dt, g.t)); g.x += (S.x - g.x) * k; g.z += (S.z - g.z) * k; g.t -= dt; this.strike = { x: S.x, z: S.z, left: 0, wide: 6.5 }; if (g.t <= 0.06 && !S.hit) { S.hit = true; if (open && this.near(g.x, g.z) < 6) this.bitten('giant'); else this.news.push('dodged'); } if (g.t <= 0) { g.mood = 'come'; g.t = 2.6; } return; }
    if (g.mood === 'come') { g.t -= dt; if (!open || g.t <= 0) { g.mood = 'roam'; g.peace = 17 * mode.peace; g.to = this.spot(50, 110, 4) ?? g.to; this.news.push('giantleft'); return; } this.chasing = true; g.yaw = this.steer(g, Math.atan2(p[0] - g.x, p[2] - g.z), 2, 5 * dt); g.speed = damp(g.speed, 27, 4, dt); g.x += Math.sin(g.yaw) * g.speed * dt; g.z += Math.cos(g.yaw) * g.speed * dt; if (d < 4) { g.t = 0; if (this.bitten('giant')) { g.mood = 'roam'; g.peace = 25 * mode.peace; } } return; }
    if (open && g.peace <= 0 && d < 30 * mode.sight && this.held.length < HOLDS + 1) { S.t = 1.05 * mode.warn; S.x = p[0]; S.z = p[2]; this.news.push('rears'); return; }
    const far = Math.hypot(g.to.x - g.x, g.to.z - g.z); if (far > 5 && g.peace > 0) { g.yaw = this.steer(g, Math.atan2(g.to.x - g.x, g.to.z - g.z), 2, 2.4 * dt); g.speed = damp(g.speed, 13, 3, dt); g.x += Math.sin(g.yaw) * g.speed * dt; g.z += Math.cos(g.yaw) * g.speed * dt; } else { g.speed = damp(g.speed, 0, 5, dt); if (g.peace > 3) g.to = this.spot(45, 100, 4) ?? g.to; }
  }

  /** Another one of its kind wants the ground for itself. It rears up, charges in a straight line, and is open to a bite until it has turned. */
  private rival(dt: number, open: boolean): void {
    const h = this.hunter, R = this.raid, p = this.body.p; R.t -= dt; if (R.mood === 'away') { if (h.length && !this.seen(h.x, h.y, h.z, h.length)) this.out(); else if (h.length) { /* it runs on until it is out of sight */ h.yaw = this.steer(h, Math.atan2(h.x - p[0], h.z - p[2]), 2, 4 * dt, 18); h.speed = damp(h.speed, 50, 5, dt); h.x += Math.sin(h.yaw) * h.speed * dt; h.z += Math.cos(h.yaw) * h.speed * dt; h.y = damp(h.y, this.floor(h.x, h.z), 12, dt); return; } if (R.t <= 0 && open && !this.life.ready) { const q = this.spot(75, 105, 4, undefined, 28); if (!q) { R.t = 2; return; } Object.assign(h, { x: q.x, z: q.z, y: this.floor(q.x, q.z), length: 28, yaw: Math.atan2(p[0] - q.x, p[2] - q.z), speed: 0, mood: 'roam' }); R.mood = 'come'; R.t = 9; R.n = 0; this.news.push('rival'); } return; }
    const d = Math.hypot(h.x - p[0], h.z - p[2]), to = Math.atan2(p[0] - h.x, p[2] - h.z), warn = 1.1 * mode.warn, leave = () => { R.mood = 'flee'; R.t = 3; }; let pace = 0; h.mood = 'roam';
    if (R.mood === 'come') { if (!open || R.t < -6) { leave(); this.news.push('rivalleft'); } h.yaw = this.steer(h, to, 2, 3.4 * dt, 18); pace = 44; if (d < 46 && R.t < 7.5) { R.mood = 'rear'; R.t = warn; this.news.push('rivalrears'); } }
    else if (R.mood === 'rear') { h.mood = 'strike'; h.t = 1; if (R.t > 0.35) { const v = this.speed * 0.4; R.yaw = Math.atan2(p[0] + Math.sin(this.yaw) * v - h.x, p[2] + Math.cos(this.yaw) * v - h.z); } h.yaw = turn(h.yaw, R.yaw, 6 * dt); this.strike = { x: h.x + Math.sin(R.yaw) * 40, z: h.z + Math.cos(R.yaw) * 40, left: clamp(R.t / warn), wide: 7 }; if (R.t <= 0) { R.mood = 'charge'; R.t = 0.55; h.yaw = R.yaw; } }
    else if (R.mood === 'charge') { h.mood = 'strike'; h.t = 0.1; pace = 115; h.speed = 115; const f = { x: h.x + Math.sin(h.yaw) * h.length * 0.42, z: h.z + Math.cos(h.yaw) * h.length * 0.42 }; if (!this.room(f.x, f.z, 0.6)) pace = h.speed = 20; if (open && this.near(f.x, f.z) < 4.5 && this.bitten('rival')) { leave(); } else if (R.t <= 0) { R.mood = 'spent'; R.t = 2.1 * mode.warn; R.n++; this.news.push('spent'); } }
    else if (R.mood === 'spent') { h.mood = 'puzzled'; pace = 4; h.yaw = turn(h.yaw, to, 0.9 * dt); if (R.t <= 0) { if (R.n >= 3) { leave(); this.news.push('rivalleft'); } else { R.mood = 'come'; R.t = 7.5; } } }
    else { h.yaw = this.steer(h, to + Math.PI, 2, 4 * dt, 18); pace = 58; if (R.t <= 0) { R.mood = 'away'; R.t = 38 * mode.peace; } }
    h.speed = damp(h.speed, pace, R.mood === 'spent' ? 9 : 5, dt); h.x += Math.sin(h.yaw) * h.speed * dt; h.z += Math.cos(h.yaw) * h.speed * dt; h.y = damp(h.y, this.floor(h.x, h.z), 12, dt); if (Math.hypot(h.x, h.z) > THICKET) leave();
  }
  get raiding(): string { return this.raid.mood; }
  /** The nearest food for its size on the ground. */
  wants(): { x: number; y: number; z: number; label: string } | null {
    const f = this.front, s = this.life.stage; let best: { x: number; y: number; z: number; label: string } | null = null, d = 1e9; const see = (o: { x: number; y: number; z: number }, label: string, extra = 0) => { const k = Math.hypot(o.x - f.x, o.z - f.z) + extra; if (k < d) { d = k; best = { x: o.x, y: o.y, z: o.z, label }; } };
    if (s === 0) for (const t of this.tails) if (t.mood === 'graze' || t.mood === 'hop') see(t, 'Springtail', (this.tired.get(t) ?? 0) > this.clock ? -25 : 0); if (s === 1) for (const k of this.kin.list) if (k.stem >= 0 && k.mood !== 'held' && k.along <= 0) see(k, 'Spider’s cousin'); if (s === 2) for (const h of this.reapers.list) if (h.mood === 'run' || h.mood === 'fall') see(h, 'Harvestman', -60); else if (h.mood === 'graze') see(this.footOf(h), 'Harvestman above'); return best;
  }
  /** Begins the last chapter. */ hunt(): void { this.chase = new Chase(); this.chase.begin(this); }
}

/** Seconds that it stands at bay, and for how long it darts off after that. */ const BAY = 1.15, DART = 0.9;
/** How many times its legs have to close round the giant. */ export const GRIPS = 5;
/**
 * The last chapter: the largest prey in the thicket. It bolts from one hole to the next, and out of a hole that it reaches it comes again elsewhere, rested.
 * Each time it is seized it whirls round and strikes, and only then can it be seized again. That Crussolum hunted it is our guess.
 */
export class Chase {
  part: 'go' | 'run' | 'done' = 'go'; grips = 0; /** Seconds left of standing at bay, and of darting off. */ bay = 0; private dart = 0; readonly holes: { x: number; z: number }[] = []; to = 0; /** The hole that it came out of: it does not turn back to that one. */ private came = -1; private hid = 0; private wait = 0; private clock = 0; private struck = false; escapes = 0; private breath = 1; private end: { x: number; z: number } | null = null;
  get progress(): number { return this.part === 'done' ? 1 : this.grips / GRIPS; } get task(): string { return this.part === 'go' ? 'Find the giant' : this.part === 'run' ? `Run it down: ${this.grips} of ${GRIPS}` : 'Fully grown'; } get down(): boolean { return this.hid > 0; }
  begin(T: LongRun): void { const g = T.giant.it, p = T.body.p; this.bay = this.dart = this.hid = this.wait = 0; this.grips = Math.max(0, this.grips - 1); this.part = 'go'; this.came = -1; const q = T.spot(75, 115, 4, (x, z) => T.clear(x, z), 14.5) ?? T.spot(75, 115, 4) ?? { x: p[0] + 80, z: p[2] }; Object.assign(g, { x: q.x, z: q.z, y: T.floor(q.x, q.z), yaw: 0, mood: 'eat', speed: 0, climb: 0, stem: -1, t: 0, sunk: 0 }); this.holes.length = 0; const r = T.rand; for (let n = 0; n < 200 && this.holes.length < 3; n++) { const a = r() * TAU, d = 120 + r() * 70, x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d; if (Math.hypot(x, z) < THICKET - 60 && T.footing.ground.height(x, z) > T.lowest + 2 && T.room(x, z, 4) && T.clear(x, z) && this.holes.every((h) => Math.hypot(h.x - x, h.z - z) > 110)) this.holes.push({ x, z }); } if (!this.holes.length) this.holes.push({ x: q.x + 100, z: q.z }); }
  /** The hole that is best for it: near, and not behind the hunter. */
  private choose(T: LongRun): void { const g = T.giant.it, f = T.front; let score = 1e9; const was = this.to; this.holes.forEach((h, i) => { if (i === this.came) return; const d = Math.hypot(h.x - g.x, h.z - g.z), q = Math.hypot(h.x - f.x, h.z - f.z), v = d + Math.max(0, d + 12 - q) * 2.2 + (i === was ? -14 : 0); if (v < score) { score = v; this.to = i; } }); }
  hit(T: LongRun, f: { x: number; z: number }): void {
    const g = T.giant.it; if (this.hid > 0 || this.struck || Math.hypot(g.x - f.x, g.z - f.z) > 8.5) return; this.struck = true; this.wait = 0.5; const face = Math.cos(Math.atan2(f.x - g.x, f.z - g.z) - g.yaw);
    if (this.bay > 0 && face > 0.35) { T.bitten('giant'); return; } if (this.bay > 0) return; this.grips++; this.dart = 0; T.news.push('grip'); if (this.grips >= GRIPS) { this.part = 'done'; g.mood = 'down'; this.wait = 1.2; T.news.push('won'); return; } this.bay = BAY * mode.warn; g.mood = 'listen'; g.speed = 0; }
  update(T: LongRun, dt: number, open: boolean): void {
    const g = T.giant.it, f = T.front, d = T.near(g.x, g.z); g.stem = -1; g.climb = 0; this.wait -= dt; if (this.wait <= 0) this.struck = false; if (this.part === 'done') { /* It lies before its jaws. */ g.speed = 0; if (this.wait > 0) this.end = T.at(0.66); if (this.end) { g.x = damp(g.x, this.end.x, 5, dt); g.z = damp(g.z, this.end.z, 5, dt); } g.y = damp(g.y, T.floor(g.x, g.z), 10, dt); return; }
    if (this.hid > 0) { this.hid -= dt; /* It goes down its hole, and is gone once it is under the ground. */ g.speed = 0; g.sunk = Math.min(1, g.sunk + dt / 0.55); if (g.sunk >= 1) g.y = -99; if (this.hid <= 0) { const from = this.to; let best = from, far = -1; this.holes.forEach((h, i) => { const q = Math.hypot(h.x - f.x, h.z - f.z); if (i !== from && q < 230 && q > far) { far = q; best = i; } }); this.to = this.came = best; const h = this.holes[best]; g.x = h.x; g.z = h.z; g.y = T.floor(h.x, h.z); g.mood = 'eat'; this.part = 'go'; this.breath = 1; T.news.push('again'); } return; }
    g.sunk = Math.max(0, g.sunk - dt / 0.7); g.y = damp(g.y, T.floor(g.x, g.z), 10, dt);
    if (this.part === 'go') { g.mood = 'eat'; g.speed = 0; if (T.life.alive && (d < (T.loud === 2 ? 34 : T.loud ? 20 : 8)) && !T.hidden) { this.part = 'run'; this.to = -1; this.choose(T); this.clock = 0; this.dart = DART * 0.6; T.news.push('bolt'); } return; }
    if (this.bay > 0) { // It whirls round and strikes at whoever is before it.
      this.bay -= dt; const to = Math.atan2(f.x - g.x, f.z - g.z); if (this.bay > 0.4) g.yaw = turn(g.yaw, to, 5.5 * dt); T.strike = { x: g.x + Math.sin(g.yaw) * 10, z: g.z + Math.cos(g.yaw) * 10, left: clamp(this.bay / (BAY * mode.warn)), wide: 8 }; g.mood = this.bay > 0.25 ? 'listen' : 'lunge';
      if (this.bay <= 0) { const x = g.x + Math.sin(g.yaw) * 10, z = g.z + Math.cos(g.yaw) * 10; if (open && T.near(x, z) < 8) T.bitten('giant'); else T.news.push('whirled'); this.dart = DART; this.breath = 1; this.choose(T); } return; }
    this.dart = Math.max(0, this.dart - dt); this.clock += dt; if (this.clock > 0.5) { this.clock = 0; this.choose(T); } const h = this.holes[this.to], q = Math.hypot(h.x - g.x, h.z - g.z); this.breath = Math.max(0, this.breath - dt / 9); const fast = (this.dart > 0 ? 74 : 42 + 12 * this.breath) - this.grips * 2.5; g.mood = 'roam'; g.yaw = T.steer(g, Math.atan2(h.x - g.x, h.z - g.z), 2, 6.5 * dt, 12); g.speed = damp(g.speed, fast, this.dart > 0 ? 11 : 5, dt); g.x += Math.sin(g.yaw) * g.speed * dt; g.z += Math.cos(g.yaw) * g.speed * dt;
    if (q < 5) { this.hid = 2.2; this.escapes++; T.news.push('slipped'); } }
  /** Where to go: the giant, or the hole where it will come out. */ guide(T: LongRun): { x: number; y: number; z: number; label: string } | null { const g = T.giant.it; if (this.part === 'done') return null; if (this.hid > 0) return null; return { x: g.x, y: g.y + 3, z: g.z, label: 'The giant' }; }
  /** The hole it runs for. */ get hole(): { x: number; z: number } | null { return this.part === 'run' && this.bay <= 0 && this.hid <= 0 ? this.holes[this.to] ?? null : null; }
}
