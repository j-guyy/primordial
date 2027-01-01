import { clamp, damp as ease, lerp, smooth, wrapAngle } from '../core/noise.ts';
import type { Life, Stage } from './life.ts';
import { mode } from './mode.ts';
import { Film, meadow, POND } from './film.ts';
import { damp, DAY, FLAT, ground, height, LOW, rainAt, salty, seaAt, sunAt, sunny, THREADS } from './mudflat.ts';
import { Sowing } from './sowing.ts';

/** Lengths are mm: of a packet of spores, and then of the whole green patch. Only the packet is known from fossils. */
export const SPROUT_STAGES: Stage[] = [
  { name: 'Spore packet', length: 0.05, food: 1 },
  { name: 'Sprout', length: 0.5, food: 15 },
  { name: 'Green patch', length: 5, food: 3 },
  { name: 'Ripe plant', length: 30, food: 3 },
  { name: 'With spore cases', length: 30, food: 0 },
];
/** Seconds of growth at its best that one point takes, and a bud. */ const POINT = 2.1, BUD = 6.5;
/** How far a raindrop throws a piece, and how long that flies. Splash cups of living mosses reach 15 cm. */ export const THROW = 46, FLIGHT = 1;
/** A drop: how wide it hits, how long one sees it coming, and how late before it lands one has to let go. */ export const DROP = { wide: 5, see: 1.6, late: 0.5 };
/** How long threads of fungus help. */ export const HELP = 8; /** How many spores a packet holds. */ export const PACKET = 4;
export interface Order { x: number; z: number; /** Stretches, for speed. */ surge: boolean; curl: boolean; /** Just pressed. */ burst: boolean; lift: boolean; /** Which way it looks, for a throw. */ way: number }
export const IDLE: Order = { x: 0, z: 0, surge: false, curl: false, burst: false, lift: false, way: 0 };
/** One flap of the green body, where the tip has passed. */
export interface Lobe { x: number; y: number; z: number; r: number; yaw: number; /** Clock at which it grew. */ born: number; /** Which patch it belongs to; below 0 for a neighbour. */ patch: number; /** 0 alive, 1 brown. */ sick: number }
export interface Patch { id: number; x: number; y: number; z: number; alive: boolean; under: number }
export interface Tip { x: number; z: number; yaw: number; r: number; water: number; light: number; since: number; patch: number; rest: number; goal: number; think: number; count: number }
export interface Fall { x: number; z: number; t: number; aimed: boolean }
const CELL = 0.5, W = Math.round((FLAT * 2 + 40) / CELL), at = (x: number, z: number): number => Math.round(z / CELL + W / 2) * W + Math.round(x / CELL + W / 2);
/** How well the green grows in this much light: half the light is nearly as good as all of it. */ export const yields = (light: number): number => 0.1 + 0.9 * smooth(0.05, 0.6, light);

/** The life of an early land plant, without any graphics: a packet of spores on the wind, then the growing tip of a flat green patch that chases the edge between sun and shade. */
export class Sprout {
  readonly life: Life; clock = 0; /** Time of day and day, counted in days. */ days = 0.1; calm = false; news: string[] = [];
  readonly me = { x: 0, y: 0, z: 0, yaw: 0, r: 0.4, water: 1, light: 0, moist: 1, salt: 0, speed: 0, curl: 0 };
  /** On the wind, or lying on the mud, as a packet of spores. */ readonly spore = { aloft: true, vx: 0, vy: 0, vz: 0, left: PACKET, opening: 0, lift: 0 };
  readonly gust = { x: 0, z: 0, hard: 0, t: 2, way: 0 }; lobes: Lobe[] = []; patches: Patch[] = []; kin: Tip[] = []; here = 0; drops: Fall[] = []; /** How ripe the next piece is, 0 to 1. */ bud = 0; help = 0; readonly threads = THREADS.map((p) => ({ ...p, rest: 0 }));
  /** A piece in the air. */ flight: { t: number; from: [number, number, number]; to: [number, number, number]; good: boolean } | null = null;
  /** How wet rain has left everything. */ wet = 0; rain = 0; level = LOW; word = 'out'; sun = sunAt(0.1); private green = new Uint8Array(W * W); private bank = 0; private step = 0; private dropIn = 0; private lock = 0; private wilt = 0; private seek = { t: 0, spot: null as { x: number; z: number } | null, shade: null as { x: number; z: number } | null }; private side = 1; private look = 0; private looked = 0; private random: () => number;
  constructor(life: Life, random: () => number = Math.random) { this.life = life; this.random = random; }

  get night(): boolean { return this.sun[1] < 0.03; } get wilting(): number { return this.wilt; }
  /** How fast full sun dries the green at this hour. */ get heat(): number { return smooth(0.05, 0.8, this.sun[1]) * (1 - this.rain); }
  get living(): number { return this.patches.filter((p) => p.alive).length; }
  private fresh(x: number, z: number): boolean { return Math.hypot(x, z) < FLAT && this.green[at(x, z)] === 0; }

  /** The swim of its cells to the eggs, and its last day on the wind. */ film: Film | null = null; sow: Sowing | null = null;
  /** The green has spread over the top of a plate. `whole` also covers the middle, where the film was. */
  private spread(whole: boolean): void {
    const m = meadow(), old = this.lobes.length; if (!this.patches.length) this.patches.push({ id: 0, x: m.x, y: m.y, z: m.z, alive: true, under: 0 }); this.here = 0; const from = this.clock; for (let i = -10; i <= 10; i++) for (let k = -10; k <= 10; k++) { const x = (i + (k % 2 ? 0.5 : 0)) * 3.2 + 1.3 * (this.random() - 0.5), z = k * 2.8 + 1.3 * (this.random() - 0.5), d = Math.hypot(x, z); if (d > 31 + 3 * Math.sin(Math.atan2(x, z) * 3) || (d < POND + 1.5 && !whole)) continue; this.lay(m.x + x, m.z + z, 2.5 + 0.9 * this.random(), this.random() * 6.283, 0); }
    // Where the spore cases stand the green is young, and lies flat.
    if (whole) { this.lobes = this.lobes.filter((l, i) => i < old || Math.hypot(l.x - m.x, l.z - m.z) > 9.5); for (let i = -8; i <= 8; i++) for (let k = -9; k <= 9; k++) { const x = (i + (k % 2 ? 0.5 : 0)) * 1.35 + 0.5 * (this.random() - 0.5), z = k * 1.2 + 0.5 * (this.random() - 0.5); if (Math.hypot(x, z) < 10) this.lay(m.x + x, m.z + z, 0.95 + 0.35 * this.random(), this.random() * 6.283, 0); } } for (let i = old; i < this.lobes.length; i++) this.lobes[i].born = from - 9;
  }
  /** The last two sizes have rules of their own. */
  private late(dt: number, o: Order): void {
    const { me, life } = this; if (this.film) {
      const F = this.film, c = F.me; F.update(dt, o.x, o.z, this.calm); this.days += dt / 400; if (this.days % 1 > 0.74) this.days -= 0.12; this.sun = sunAt(this.days); this.rain = 0.25 + 0.5 * F.rain; this.wet = 1; me.x = F.at.x + c.x; me.z = F.at.z + c.z; me.y = F.at.y + F.water(c.x, c.z); me.yaw = c.yaw; me.r = 0.1; me.speed = c.speed; me.water = F.share; me.light = 0; me.curl = 0;
      if (this.news.includes('met')) { life.eat(); if (life.ready) this.news.push('sown'); } if (this.news.includes('none') && life.alive) { life.die(); this.news.push('dead:film'); } return;
    }
    const S = this.sow!, c = S.me; S.sunWay = this.sun; S.update(dt, { x: o.x, z: o.z, burst: o.burst }, this.calm); this.days = S.days; this.sun = sunAt(this.days); this.rain = 0; this.wet = Math.max(0, this.wet - dt / 20); me.x = c.x; me.y = c.y; me.z = c.z; me.yaw = c.yaw; me.r = 0.3; me.speed = c.speed; me.water = S.wind; me.curl = 0;
    S.sites.forEach((q, i) => { const most = S.phase === 'green' ? 95 : 30, id = 1000 + i; if (q.lost) { if (q.grown < 1e6) { q.grown = 1e6; for (const l of this.lobes) if (l.patch === id) this.wither(l); } return; } for (let n = 0; n < (S.phase === 'green' ? 1 : 3) && q.grown < most && q.grown < q.t * 14; n++) { q.grown++; this.creepOn(q, id); } });
  }
  /** The last evening: the green of the first patch turns brown from its rim inwards, and its last spores leave. */
  fade(part: number, dt: number): void { const S = this.sow!, m = meadow(), old = this.lobes.filter((l) => l.patch === 0 && !l.sick); this.clock += dt; for (const l of old) if (Math.hypot(l.x - m.x, l.z - m.z) > 30 * (1 - smooth(0.02, 0.5, part)) + 6 * this.random()) this.wither(l); S.drifts(part, dt); this.days = S.days; this.sun = sunAt(this.days); this.rain = this.wet = 0; Object.assign(this.me, { x: S.me.x, y: S.me.y, z: S.me.z }); }
  /** One more flap on a place that spores have reached: on along the damp of its crack. */
  private creepOn(q: { x: number; z: number; way: number; grown: number }, id: number): void { const own = this.lobes.filter((l) => l.patch === id), from = own.length ? own[Math.floor(own.length * (0.35 + 0.65 * this.random()))] : q; for (let i = 0; i < 9; i++) { const a = this.random() * 6.283, x = from.x + Math.sin(a) * 2.9, z = from.z + Math.cos(a) * 2.9; if (own.length && (ground(x, z) > -2 || Math.hypot(x, z) > FLAT - 4 || salty(x, z) > 0.1 || own.some((l) => Math.hypot(l.x - x, l.y - ground(x, z), l.z - z) < 1.5))) continue; this.lay(x, z, 2 + 1.6 * this.random(), a, id); return; } }

  begin(): void {
    const { life, me, spore } = this; this.news.length = 0; this.film = null; this.sow = null; if (life.stage >= 3) { this.flight = null; this.drops.length = 0; this.level = LOW; this.word = 'out'; this.wilt = this.help = 0; if (!this.lobes.some((l) => l.patch === 0 && Math.hypot(l.x - meadow().x, l.z - meadow().z) < 32 && l.r > 2.5) || life.stage === 4) { if (this.lobes.length > 1100 || this.lobes.some((l) => l.patch >= 1000)) this.clear(); this.spread(life.stage === 4); } if (life.stage === 3) { this.days = 0.62; this.film = new Film(life.food, this.news, this.random); } else { this.sow = new Sowing(this.news, this.random); this.sow.done = life.legacy > 0; this.days = this.sow.days; } this.sun = sunAt(this.days); this.late(1e-4, IDLE); return; } this.flight = null; this.drops.length = 0; this.lock = this.wilt = this.help = this.bank = 0; me.water = 1; me.curl = 0; this.rain = 0; this.seek.t = 0; this.seek.spot = this.seek.shade = null;
    if (life.stage === 0) { this.clear(); this.days = 0.1; this.sun = sunAt(this.days); Object.assign(spore, { aloft: true, vx: 0, vy: 0, vz: 0, left: PACKET, opening: 0, lift: 0 }); const q = this.nursery(0), a = this.random() * 6.283; Object.assign(me, { x: clamp(q.x + Math.cos(a) * 46, -FLAT + 30, FLAT - 30), z: clamp(q.z + Math.sin(a) * 46, -FLAT + 30, FLAT - 30), y: 34, r: 0.05 }); return; }
    // Carries on from the oldest patch that is still green, or from a new one where the last was lost.
    const old = this.patches.find((p) => p.alive) ?? null, size = life.stage; if (size === 1 || !old) { this.clear(); this.days = 0.1; const q = this.nursery(size); this.root(q.x, q.z); } else this.move(old); this.bud = Math.min(this.bud, 0.5); this.sun = sunAt(this.days); this.tideless(); me.r = this.radius();
  }
  private clear(): void { this.green.fill(0); this.lobes = []; this.patches = []; this.kin = []; this.here = 0; this.bud = 0; for (const t of this.threads) t.rest = 0; }
  private tideless(): void { const s = seaAt(this.days); this.level = this.life.stage >= 2 ? s.level : LOW; this.word = this.life.stage >= 2 ? s.word : 'out'; }
  /** A damp place near the middle that gets both sun and shade during a day, and is free of salt. */
  private nursery(size: number): { x: number; z: number } {
    for (let i = 0; i < 4000; i++) { const a = this.random() * 6.283, d = 90 * Math.sqrt(this.random()), x = Math.cos(a) * d, z = Math.sin(a) * d, y = height(x, z); if (y > -6 || y < (size ? -17 : -24) || salty(x, z) > 0 || salty(x + 7, z) + salty(x - 7, z) + salty(x, z + 7) + salty(x, z - 7) > 0) continue; const k = this.daylight(x, z); if (k > 0.15 && k < 0.7) return { x, z }; } return { x: 0, z: 0 };
  }
  /** The share of a day's sun that reaches a place. */ daylight(x: number, z: number): number { let k = 0; for (const u of [0.1, 0.22, 0.34, 0.46, 0.6, 0.72]) k += sunny(x, z, 0.8, sunAt(u)); return k / 6; }
  /** Whether a piece thrown there would live: with shade for some hours, and away from salt and from what is green already. */
  suits(x: number, z: number): boolean { if (Math.hypot(x, z) > FLAT - 8 || salty(x, z) > 0.1 || this.patches.some((p) => p.alive && Math.hypot(p.x - x, p.z - z) < 20)) return false; const y = ground(x, z); return y < -3.5 && this.daylight(x, z) < 0.8; }
  private root(x: number, z: number): void { const p: Patch = { id: this.patches.length, x, y: height(x, z), z, alive: true, under: 0 }; this.patches.push(p); this.move(p); for (let i = 0; i < 3; i++) this.lay(x + Math.cos(i * 2.1) * 0.3, z + Math.sin(i * 2.1) * 0.3, this.radius() * 0.8, i * 2.1, p.id); if (!this.kin.length) this.settle(); }
  private move(p: Patch): void { const m = this.me; this.here = p.id; m.x = p.x; m.z = p.z; m.y = height(p.x, p.z); m.water = Math.max(m.water, 0.75); this.wilt = 0; this.step = 0; }
  /** Neighbours from other packets, each in a crack of its own. */
  private settle(): void { for (let i = 0; i < 400 && this.kin.length < 6; i++) { const q = this.nursery(1), d = Math.hypot(q.x - this.me.x, q.z - this.me.z); if (d < 22 || this.kin.some((k) => Math.hypot(k.x - q.x, k.z - q.z) < 24)) continue; this.kin.push({ ...q, yaw: this.random() * 6, r: 0.7 + 0.7 * this.random(), water: 0.8, light: 0, since: 0, patch: -1 - this.kin.length, rest: 0, goal: 0, think: this.random(), count: 0 }); } }
  radius(): number { const l = this.life, k = clamp((l.food + this.bank) / Math.max(1, l.now.food)); return l.stage === 0 ? 0.05 : l.stage === 1 ? lerp(0.42, 1.35, k) : 1.9 + 0.5 * this.bud; }

  private lay(x: number, z: number, r: number, yaw: number, patch: number): void { this.lobes.push({ x, y: height(x, z), z, r, yaw, born: this.clock, patch, sick: 0 }); this.cover(x, z, r, patch < 0 ? 2 : 1); }
  /** Turns the mud within reach green, and says how many square millimetres of it were bare. */
  private cover(x: number, z: number, r: number, who: number): number { let n = 0; const k = Math.ceil(r / CELL); for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) { if (i * i + j * j > (r / CELL) ** 2) continue; const q = at(x + i * CELL, z + j * CELL); if (q >= 0 && q < this.green.length && !this.green[q]) { this.green[q] = who; n++; } } return n * CELL * CELL; }
  /** The share of bare mud round a point. */ bare(x: number, z: number, r: number): number { let n = this.fresh(x, z) ? 1 : 0; for (let i = 0; i < 6; i++) if (this.fresh(x + Math.cos(i * 1.047) * r, z + Math.sin(i * 1.047) * r)) n++; return n / 7; }

  update(dt: number, o: Order, playing = true): void {
    const { life, me } = this; if (!life.alive) return; if (!playing) o = { ...IDLE, way: o.way }; this.clock += dt; life.update(dt); this.lock = Math.max(0, this.lock - dt);
    if (this.film || this.sow) { this.late(dt, o); return; }
    // Curled up, it waits, and the hours run past.
    const curl = o.curl && life.stage > 0 && !this.flight; me.curl = ease(me.curl, curl ? 1 : 0, 6, dt); const fast = 1 + 4.5 * (curl ? me.curl : 0), t = dt * fast, was = this.night; this.days += t / DAY; this.sun = sunAt(this.days); this.tideless();
    const r = life.stage ? rainAt(this.days) : 0; if (r > 0.2 && this.rain <= 0.2) this.news.push('rain'); if (r < 0.2 && this.rain >= 0.2) this.news.push('clears'); this.rain = r; this.wet = Math.max(r, this.wet - t / 16 * (0.3 + this.heat)); if (this.night !== was && life.stage) this.news.push(was ? 'dawn' : 'night');
    if (life.stage === 0) { this.fly(dt, o); return; } if (this.flight) { this.soar(dt); return; }
    for (const q of this.threads) q.rest = Math.max(0, q.rest - dt); this.help = Math.max(0, this.help - dt); this.neighbours(t); this.tend(t); this.creep(dt, t, o, curl); if (life.stage === 2) this.shower(dt, t, o); this.seek.t -= dt;
  }

  /** On the wind: warm air rises over sunlit mud, and sinks into the cool cracks. */
  private fly(dt: number, o: Order): void {
    const { me, spore: s, gust: g, life } = this, h = height(me.x, me.z); this.looked -= dt; if (this.looked < 0) { this.looked = 0.15; this.look = sunny(me.x, me.z, 1.5, this.sun) * (1 - damp(h)); } me.light = this.look; me.moist = damp(h); me.salt = salty(me.x, me.z);
    if ((g.t -= dt) < 0) { if (g.hard > 0) { g.t = 2.5 + 2.5 * this.random(); g.hard = 0; } else { g.t = 1.7; g.hard = 1; g.way = this.random() * 6.283; if (s.aloft) this.news.push('gust'); } } const b = g.hard ? 13 : 0; g.x = ease(g.x, Math.sin(g.way) * b, 2, dt); g.z = ease(g.z, Math.cos(g.way) * b, 2, dt);
    if (s.opening > 0) { s.opening += dt / 1.3; if (s.opening < 1) return; s.opening = 0; if (me.moist > 0.4 && me.salt < 0.2) { life.food = 1; life.eaten++; life.grow(); me.r = this.radius(); me.water = 1; this.root(me.x, me.z); this.news.push('sprouted'); } else { s.left--; this.news.push(me.salt >= 0.2 ? 'salted' : 'parched'); if (s.left <= 0) { life.die(); this.news.push('dead:spores'); } } return; }
    if (!s.aloft) { if (o.burst) { s.opening = 0.01; this.news.push('opens'); } else if (o.lift) { s.aloft = true; s.lift = 0.9; this.news.push('lifted'); } return; }
    s.lift = Math.max(0, s.lift - dt); const up = me.y - h, rise = s.lift > 0 ? 30 : -7.5 + 12 * this.look * smooth(34, 12, up); s.vx = ease(s.vx, o.x * 19 + g.x, 3, dt); s.vz = ease(s.vz, o.z * 19 + g.z, 3, dt); s.vy = ease(s.vy, rise, 3, dt); me.x += s.vx * dt; me.z += s.vz * dt; me.y += s.vy * dt; const d = Math.hypot(me.x, me.z); if (d > FLAT - 12) { me.x *= (FLAT - 12) / d; me.z *= (FLAT - 12) / d; } me.speed = Math.hypot(s.vx, s.vz); if (me.speed > 1) me.yaw = Math.atan2(s.vx, s.vz);
    const y = height(me.x, me.z) + 0.045; if (me.y <= y) { me.y = y; s.aloft = false; s.vx = s.vy = s.vz = 0; me.moist = damp(y); me.salt = salty(me.x, me.z); this.news.push(me.salt > 0.2 ? 'down:salt' : me.moist > 0.4 ? 'down:damp' : 'down:dry'); }
  }

  /** The growing tip: it creeps, leaves green behind it, drinks in the shade and dries in the sun. */
  private creep(dt: number, t: number, o: Order, curl: boolean): void {
    const { me, life } = this, want = Math.min(1, Math.hypot(o.x, o.z)), surge = o.surge && want > 0.1 && me.water > 0.08, v = (life.stage === 1 ? 4.2 + 2.7 * me.r : 9) * (surge ? 1.75 : 1) * (this.help > 0 ? 1.25 : 1) * (1 - me.curl); me.y = height(me.x, me.z); me.r = ease(me.r, this.radius(), 2, dt); me.speed = 0; let area = 0;
    if (want > 0.1 && !curl) {
      const a = Math.atan2(o.x, o.z); me.yaw += clamp(wrapAngle(a - me.yaw), -7 * dt, 7 * dt); const ahead = height(me.x + Math.sin(me.yaw) * 0.6, me.z + Math.cos(me.yaw) * 0.6), slope = Math.min(3, Math.abs(ahead - me.y) / 0.6), go = (v * want * dt) / Math.sqrt(1 + slope * slope * 0.55), x = me.x + Math.sin(me.yaw) * go, z = me.z + Math.cos(me.yaw) * go;
      if (Math.hypot(x, z) < FLAT - 6) { me.x = x; me.z = z; me.speed = go / dt; } me.y = height(me.x, me.z); this.step += go * Math.sqrt(1 + slope * slope * 0.8); area = this.cover(me.x, me.z, me.r, 1);
      if (this.step > me.r * 0.62) { this.step = 0; this.side = -this.side; const back = me.r * 0.35, s = Math.sin(me.yaw), c = Math.cos(me.yaw), tilt = (height(me.x + c * 0.6, me.z - s * 0.6) - height(me.x - c * 0.6, me.z + s * 0.6)) / 1.2, q = (this.side * me.r * 0.45) / Math.sqrt(1 + tilt * tilt), lx = me.x - s * back + c * q, lz = me.z - c * back - s * q; if (!this.lobes.some((l) => l.patch >= 0 && l.sick < 0.5 && Math.hypot(l.x - lx, l.y - height(lx, lz), l.z - lz) < Math.min(l.r, me.r) * 0.55)) this.lobes.push({ x: lx, y: height(lx, lz), z: lz, r: me.r * (0.85 + 0.3 * this.random()), yaw: me.yaw + this.side * 0.75, born: this.clock, patch: this.here, sick: 0 }); }
    }
    me.light = ease(me.light, sunny(me.x, me.z, Math.max(0.7, me.r), this.sun) * (1 - 0.75 * this.rain), 9, dt); me.moist = Math.max(damp(me.y), this.wet); me.salt = Math.max(salty(me.x, me.z), me.y < this.level ? 1 : 0);
    const open = (1 - 0.9 * me.curl) * mode.air, drain = me.light ** 1.6 * this.heat * (1.15 - 0.35 * me.moist) * 0.19 * open + (surge ? 0.045 : 0) + (me.moist < 0.15 && !this.night ? 0.05 * open * (0.3 + this.heat) : 0), drink = me.moist * (1 - me.light * 0.85) * 0.2 + this.rain * 0.5; me.water = clamp(me.water + (me.salt > 0.3 && !(this.calm && me.y >= this.level) ? -0.55 * dt : (drink - drain) * t));
    if (me.salt > 0.3) { if (!this.brined) this.news.push(me.y < this.level ? 'sea' : 'salt'); this.brined = true; } else this.brined = false;
    // One second of growth at its best counts the same at any size.
    if (area > 0) { const best = 2 * me.r * v, gain = (area / best) * yields(me.light) * (this.help > 0 ? 1.8 : 1) * smooth(0, 0.12, me.water); this.gain = ease(this.gain, clamp(gain / dt / 1.1), 4, dt); if (life.stage === 1) { this.bank += gain / POINT; while (this.bank >= 1 && !life.ready) { this.bank--; life.eat(); this.news.push('grew'); } if (life.ready) { life.grow(); this.bank = 0; this.bud = 0.35; this.days = (this.days % 1) + 2; this.news.push('grown'); this.tideless(); } } else if (life.stage === 2 && this.bud < 1) { this.bud = Math.min(1, this.bud + gain / BUD); if (this.bud >= 1) this.news.push('ripe'); } } else this.gain = ease(this.gain, 0, 4, dt);
    for (const q of this.threads) if (q.rest <= 0 && Math.hypot(q.x - me.x, q.z - me.z) < me.r + q.r) { q.rest = 45; this.help = HELP; this.news.push('threads'); }
    // Without water the tip browns, and growth goes on from another green part.
    if (me.water <= 0 && life.grace <= 0) { if (this.wilt === 0) this.news.push('wilts'); this.wilt += dt / 1.5; if (this.wilt >= 1) this.brown(me.salt > 0.3 ? 'salt' : 'dry'); } else this.wilt = Math.max(0, this.wilt - dt);
  }
  /** How well it is growing just now, 0 to 1. */ gain = 0; private brined = false;
  private brown(why: string): void {
    const { me, life } = this; this.wilt = 0; this.help = 0; for (const l of this.lobes) if (l.patch === this.here && Math.hypot(l.x - me.x, l.z - me.z) < me.r * 5) this.wither(l); this.bud *= 0.4;
    if (life.stage === 2) { const p = this.patches[this.here], next = this.patches.filter((q) => q.alive && q !== p).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]; if (next) { this.lose(p); this.move(next); life.grace = 6; this.news.push(`moved:${why}`); return; } }
    const b = life.bite(); if (b === 'dead') { this.news.push(`dead:${why}`); for (const p of this.patches) this.lose(p); return; } const q = this.refuge(); me.x = q.x; me.z = q.z; me.y = height(q.x, q.z); me.water = 0.7; me.light = 0; this.news.push(`hurt:${why}`);
  }
  private wither(l: Lobe): void { if (l.sick) return; l.sick = 1; }
  private lose(p: Patch): void { p.alive = false; for (const l of this.lobes) if (l.patch === p.id) this.wither(l); }
  /** The nearest green part of this patch in damp shade. */
  private refuge(): { x: number; z: number } { const m = this.me; let best = { x: this.patches[this.here].x, z: this.patches[this.here].z }, d = 1e9; for (const l of this.lobes) { if (l.patch !== this.here || l.sick || salty(l.x, l.z) > 0.05 || l.y < this.level + 1) continue; const k = Math.hypot(l.x - m.x, l.z - m.z) + 60 * sunny(l.x, l.z, 1, this.sun) * this.heat + 40 * (1 - damp(l.y)) + 30 * (k0(l.x, l.z)); if (k < d) { d = k; best = { x: l.x, z: l.z }; } } return best; }

  /** Patches left alone live as long as the sea does not reach them. */
  private tend(t: number): void { if (this.life.stage !== 2) return; for (const p of this.patches) { if (!p.alive || p.id === this.here) continue; p.under = p.y < this.level ? p.under + t : 0; if (p.under > 1.5) { this.lose(p); this.news.push('drowned'); } } if (this.word === 'soon' && !this.warned) { this.warned = true; this.news.push('tide'); } if (this.word === 'out') this.warned = false; }
  private warned = false;

  /** Drops of rain, each many times as heavy as the patch. One that lands on a ripe piece throws it. */
  private shower(dt: number, _t: number, o: Order): void {
    const { me } = this; if (this.rain > 0.35 && (this.dropIn -= dt) < 0) { this.dropIn = 0.85 + 0.5 * this.random(); const close = this.random() < 0.75, a = this.random() * 6.283, d = close ? 3 + 9 * this.random() : 14 + 20 * this.random(); this.drops.push({ x: me.x + Math.cos(a) * d, z: me.z + Math.sin(a) * d, t: DROP.see * (close ? 1 : 0.7), aimed: close }); }
    const mine = this.drops.filter((q) => q.t > 0 && Math.hypot(q.x - me.x, q.z - me.z) < DROP.wide).sort((a, b) => a.t - b.t)[0]; if (o.burst && this.bud >= 1 && this.lock <= 0) { if (mine && mine.t <= DROP.late) this.ready = mine; else { this.lock = 1.4; this.news.push(mine ? 'early' : 'nodrop'); } } else if (o.burst && this.bud < 1) this.news.push('unripe');
    for (const q of this.drops) { const was = q.t; q.t -= dt; if (was > 0 && q.t <= 0) { this.news.push('drop'); if (this.ready === q && Math.hypot(q.x - me.x, q.z - me.z) < DROP.wide + 1) this.hurl(o.way); else if (Math.hypot(q.x - me.x, q.z - me.z) < DROP.wide && this.bud >= 1) this.news.push('unthrown'); if (this.ready === q) this.ready = null; } } this.drops = this.drops.filter((q) => q.t > -0.6);
  }
  private ready: Fall | null = null; get held(): boolean { return !!this.ready; } /** Where a piece would come down. */ aim(way: number): { x: number; z: number } { return { x: this.me.x + Math.sin(way) * THROW, z: this.me.z + Math.cos(way) * THROW }; }
  /** The same direction, or the nearest within a hand's breadth that comes down well: nobody aims to a degree. */ steady(way: number): number { for (const i of [0, 1, -1, 2, -2, 3, -3]) { const q = this.aim(way + i * 0.07); if (this.suits(q.x, q.z)) return way + i * 0.07; } return way; }
  /** The drop that is about to hit the tip, if there is one. */ get above(): Fall | null { return this.drops.filter((q) => q.t > 0 && Math.hypot(q.x - this.me.x, q.z - this.me.z) < DROP.wide).sort((a, b) => a.t - b.t)[0] ?? null; }
  private hurl(way: number): void { const m = this.me, q = this.aim(this.steady(way)); this.flight = { t: 0, from: [m.x, m.y, m.z], to: [q.x, height(q.x, q.z), q.z], good: this.suits(q.x, q.z) }; this.bud = 0; this.news.push('thrown'); }
  private soar(dt: number): void {
    const f = this.flight!, { me, life } = this; f.t = Math.min(1, f.t + dt / FLIGHT); me.x = lerp(f.from[0], f.to[0], f.t); me.z = lerp(f.from[2], f.to[2], f.t); me.y = lerp(f.from[1], f.to[1], f.t) + 84 * f.t * (1 - f.t); me.yaw = Math.atan2(f.to[0] - f.from[0], f.to[2] - f.from[2]); for (const q of this.drops) q.t -= dt; if (f.t < 1) return; this.flight = null;
    if (!f.good) { this.news.push(salty(me.x, me.z) > 0.1 ? 'lost:salt' : this.patches.some((p) => p.alive && Math.hypot(p.x - me.x, p.z - me.z) < 20) ? 'lost:near' : Math.hypot(me.x, me.z) > FLAT - 8 ? 'lost:edge' : 'lost:dry'); me.x = f.from[0]; me.z = f.from[2]; me.y = f.from[1]; this.bud = 0.5; return; }
    this.root(me.x, me.z); life.grace = Math.max(life.grace, 5); life.eat(); this.bud = 0.35; this.news.push('founded'); if (life.ready) { life.grow(); this.news.push('fertile'); }
  }

  /** Other sprouts: they look for the same light, drink, brown and start again. */
  private neighbours(t: number): void {
    for (const k of this.kin) { if (k.rest > 0) { k.rest -= t; continue; } k.think -= t; const s = this.sun; if (k.think < 0) { k.think = 0.5 + 0.5 * this.random(); k.light = sunny(k.x, k.z, 1, s); let best = -1e9; const thirsty = k.water < 0.4; for (let i = 0; i < 7; i++) { const a = k.yaw + (i - 3) * 0.6, x = k.x + Math.sin(a) * (k.r + 2.2), z = k.z + Math.cos(a) * (k.r + 2.2), l = sunny(x, z, 0.8, s), v = (thirsty ? 1.5 * (1 - l) : 1 - Math.abs(l - 0.5) * 1.2) + 1.3 * this.bare(x, z, k.r) - 3 * smooth(-5, -1.5, ground(x, z)) - 4 * salty(x, z) + 0.25 * this.random(); if (v > best) { best = v; k.goal = a; } } if (best < 0.9) { k.rest = 5 + 6 * this.random(); } }
      k.yaw += clamp(wrapAngle(k.goal - k.yaw), -3 * t, 3 * t); const go = 2.3 * k.r * t; k.x += Math.sin(k.yaw) * go; k.z += Math.cos(k.yaw) * go; k.since += go; k.water = clamp(k.water + ((1 - k.light) * 0.16 * damp(ground(k.x, k.z)) + this.rain * 0.4 - k.light ** 1.6 * this.heat * 0.15) * t); if (k.water <= 0) { k.rest = 14; k.water = 0.6; for (const l of this.lobes) if (l.patch === k.patch && Math.hypot(l.x - k.x, l.z - k.z) < k.r * 4) this.wither(l); const home = this.lobes.find((l) => l.patch === k.patch && !l.sick); if (home) { k.x = home.x; k.z = home.z; } }
      if (k.since > k.r * 0.62 && k.count < 110) { k.since = 0; k.count++; const q = (k.count % 2 ? 1 : -1) * k.r * 0.45; this.lay(k.x + Math.cos(k.yaw) * q, k.z - Math.sin(k.yaw) * q, k.r * (0.85 + 0.3 * this.random()), k.yaw + (k.count % 2 ? 0.75 : -0.75), k.patch); if (k.count === 110) k.rest = 1e9; }
    }
  }

  /** The best bare mud to make for now, and the nearest shade. Looked up now and then, as it takes a while. */
  private survey(): void {
    if (this.seek.t > 0) return; this.seek.t = 0.7; const { me, seek } = this, s = this.sun, dark = this.night || this.rain > 0.5; let best = -1e9, near = 1e9; const old = seek.spot; seek.spot = seek.shade = null;
    for (const d of [3, 6, 10, 15, 21, 28]) for (let i = 0, n = d < 7 ? 8 : 12; i < n; i++) { const a = (i / n) * 6.283 + d, x = me.x + Math.sin(a) * d, z = me.z + Math.cos(a) * d, y = ground(x, z); if (Math.hypot(x, z) > FLAT - 10 || salty(x, z) > 0.05 || y < this.level + 1.5) continue; const l = sunny(x, z, Math.max(0.8, me.r), s), m = Math.max(damp(y), this.wet * 0.8); if (l < 0.2 && m > 0.35 && d < near) { near = d; seek.shade = { x, z }; }
      if (m < 0.3) continue; const v = (dark ? 0.5 : 1.3 * yields(l) - 0.9 * Math.max(0, l - 0.6)) + 0.8 * this.bare(x, z, me.r * 1.3) + 0.3 * m - d * 0.035 - Math.abs(y - me.y) * 0.02 + (old && Math.hypot(old.x - x, old.z - z) < 4 ? 0.25 : 0); if (this.bare(x, z, me.r * 1.3) > 0.4 && v > best) { best = v; seek.spot = { x, z }; } }
  }
  spot(): { x: number; z: number } | null { this.survey(); return this.seek.spot; }
  shade(): { x: number; z: number } | null { this.survey(); return this.seek.shade; }
  /** The nearest damp mud without salt, for spores on the wind. */
  landing(): { x: number; z: number } | null { const m = this.me; if (this.seek.t > 0 && this.seek.spot) return this.seek.spot; this.seek.t = 0.6; this.seek.spot = null; for (let d = 0; d < 90; d += 4) for (let i = 0, n = Math.max(1, Math.round(d * 0.9)); i < n; i++) { const a = (i / n) * 6.283, x = m.x + Math.sin(a) * d, z = m.z + Math.cos(a) * d; if (Math.hypot(x, z) < FLAT - 15 && damp(ground(x, z)) > 0.85 && salty(x, z) + salty(x + 4, z) + salty(x - 4, z) + salty(x, z + 4) + salty(x, z - 4) === 0) return (this.seek.spot = { x, z }); } return null; }
  /** The nearest place above the reach of the spring tide. */
  high(): { x: number; z: number } | null { const m = this.me; for (let d = 2; d < 40; d += 2) for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, x = m.x + Math.sin(a) * d, z = m.z + Math.cos(a) * d; if (ground(x, z) > -7.5 && Math.hypot(x, z) < FLAT - 10) return { x, z }; } return null; }
  /** The direction of a throw nearest to this one that comes down well, if there is any. */
  throwTo(way: number): number | null { for (let i = 0; i <= 36; i++) for (const s of [1, -1]) { const a = way + s * i * 0.0873, q = this.aim(a); if (this.suits(q.x, q.z)) return a; } return null; }
}
/** How close a place is to salt. */ const k0 = (x: number, z: number): number => Math.max(salty(x + 3, z), salty(x - 3, z), salty(x, z + 3), salty(x, z - 3));
