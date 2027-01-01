import { clamp, damp, rng, wrapAngle } from '../core/noise.ts';
import { Pool } from './cairo-pool.ts';
import { River } from './cairo-river.ts';
import { WayOut } from './cairo-way.ts';
import { bed, between, core, EDGE, floor, gap, HEAPS, keepOut, nearest, POSTS, TREES, WAYS, WOOD, type Post } from './drowned-wood.ts';
import { Life, type Stage } from './life.ts';
import { lenient, locked, mode } from './mode.ts';
import { Shoals, Swimmer } from './shallows.ts';

/**
 * The rules of a life as Groenlandaspis, a plated fish. It grows up under branches in a rain-filled pool (`cairo-pool.ts`), then in the river (`cairo-river.ts`),
 * and comes into the wood with the flood. There it is slow, but turns on the spot; the shark that hunts it is fast, but turns wide. So it lives by keeping a trunk
 * between the two. At the end it has to get out again (`cairo-way.ts`). Lengths are cm, times are seconds. No graphics here.
 */
export const GROENLANDASPIS_STAGES: Stage[] = [{ name: 'Young', length: 5, food: 22 }, { name: 'Half grown', length: 15, food: 26 }, { name: 'Nearly grown', length: 24, food: 26 }, { name: 'Grown', length: 30, food: 0 }];
export interface Wish { x: number; z: number; dig: boolean; rise: boolean; dash: boolean }
export const IDLE: Wish = { x: 0, z: 0, dig: false, rise: false, dash: false };
export type Told = 'stirred' | 'ate' | 'heard' | 'seen' | 'aims' | 'rush' | 'hurt' | 'dead' | 'missed' | 'crash' | 'left' | 'near' | 'grown' | 'lifted' | 'down' | 'carried' | 'over' | 'shut' | 'out';

/** A clam shrimp out of its heap, or a small land animal shaken out of a tree. */
export interface Morsel { kind: 'shrimp' | 'crawler'; x: number; y: number; z: number; vx: number; vy: number; vz: number; yaw: number; length: number; age: number; gone: boolean; seed: number; heap: number }
/** What is left in a heap, and how long until it fills again. */
export interface Store { left: number; rest: number; dug: number }
export type Mood = 'cruise' | 'search' | 'hunt' | 'aim' | 'rush' | 'rest' | 'dazed';

/** Seconds of digging that open a heap. */ export const DIG = 1.1;
/** How many clam shrimps a heap holds. */ const FILL = 3;
/** How far the shark sees the player, in cm. */ export const SIGHT = 420;

/** A young shark of 90 cm. It hunts by sight, so a trunk in between hides whoever is behind it. */
export class Hunter {
  x = 390; y = -40; z = 20; yaw = 0; turn = 0; speed = 0; jaw = 0; readonly length = 90; mood: Mood = 'cruise'; timer = 0; /** Seconds for which it leaves the player alone. */ off = 10; /** How long it has lost sight of the player. */ lost = 0; private side = 1; private at = 1; private hunt = 0; tries = 0; private last = { x: 0, z: 0 }; /** Where it will strike. */ mark = { x: 0, z: 0 }; private left = 0; private done = false; private r: () => number; private meal = 5; prey: { x: number; y: number; z: number; gone: number } | null = null; /** The trunk it has just run into. */ struck: Post | null = null;
  constructor(r: () => number) { this.r = r; }
  get after(): boolean { return this.mood === 'hunt' || this.mood === 'aim' || this.mood === 'rush'; }
  get nose(): { x: number; z: number } { return { x: this.x + Math.sin(this.yaw) * this.length * 0.44, z: this.z + Math.cos(this.yaw) * this.length * 0.44 }; }
  place(i: number): void { const p = WAYS[i]; Object.assign(this, { x: p.x, z: p.z, y: bed(p.x, p.z) + 22, at: i, mood: 'cruise', speed: 30, jaw: 0, timer: 0, lost: 0, tries: 0, prey: null, struck: null, off: 7 * mode.peace }); this.onward(); this.yaw = this.to(WAYS[this.at]); }
  private to(p: { x: number; z: number }): number { return Math.atan2(p.x - this.x, p.z - this.z); }
  /** Picks the next open place that it can reach in a straight line, not the one it comes from. */
  private onward(): void { const here = WAYS[this.at], can = WAYS.map((w, i) => ({ i, d: Math.hypot(w.x - here.x, w.z - here.z), turn: Math.abs(wrapAngle(Math.atan2(w.x - this.x, w.z - this.z) - this.yaw)) })).filter((w) => w.i !== this.at && w.d < 480 && !between(here, WAYS[w.i], 2)); const all = can.filter((w) => w.turn < 1.9), from = all.length ? all : can; if (from.length) this.at = from[Math.floor(this.r() * from.length)].i; }
  /** A noise of digging draws it there. */
  hear(p: { x: number; z: number }): boolean { if (this.mood !== 'cruise' || this.off > 0 || Math.hypot(p.x - this.x, p.z - this.z) > 620) return false; this.mood = 'search'; this.timer = 9; this.last = { x: p.x, z: p.z }; this.prey = null; return true; }
  /** The way round whatever stands between it and a place: past the side that it is already heading for. */
  private round(p: { x: number; z: number }, wall: Post): { x: number; z: number } { const c = core(wall, this.x, this.z), d = Math.hypot(c.x - this.x, c.z - this.z) || 1, a = this.to(c), R = wall.r + 46, off = wrapAngle(this.to(p) - a), turned = wrapAngle(this.yaw - a); if (Math.abs(turned) > 0.22) this.side = turned > 0 ? 1 : -1; else if (Math.abs(off) > 0.05) this.side = off > 0 ? 1 : -1; const b = a + this.side * (Math.asin(Math.min(0.97, R / Math.max(d, R * 1.03))) + 0.06); return { x: this.x + Math.sin(b) * 120, z: this.z + Math.cos(b) * 120 }; }
  update(dt: number, me: { x: number; y: number; z: number; L: number }, fair: boolean, fish: Shoals): Told | null {
    const L = this.length, d = Math.hypot(me.x - this.x, me.z - this.z), face = this.to(me), wall = between(this.nose, me), clear = !wall; let out: Told | null = null, want = this.yaw, go = 38, rate = 1.2, high = floor(this.x, this.z) + 20; this.off = Math.max(0, this.off - dt); this.timer -= dt; this.meal -= dt; this.jaw = Math.max(0, this.jaw - dt * 2.4); this.struck = null;
    const sees = fair && clear && d < SIGHT * mode.sight && (Math.abs(wrapAngle(face - this.yaw)) < 1.25 || d < 85), steer = (p: { x: number; z: number }) => { const w = between(this, p, 1.5); want = this.to(w && gap(w, p.x, p.z) > 8 ? this.round(p, w) : p); };
    if (this.mood === 'cruise' || this.mood === 'search') {
      if (this.mood === 'search') { steer(this.last); go = 62; if (this.timer <= 0 || Math.hypot(this.last.x - this.x, this.last.z - this.z) < 85) { this.mood = 'cruise'; this.at = WAYS.reduce((b, w, i) => (Math.hypot(w.x - this.x, w.z - this.z) < Math.hypot(WAYS[b].x - this.x, WAYS[b].z - this.z) ? i : b), 0); } }
      else {
        // On its own rounds it takes a fish from a shoal now and then.
        if (!this.prey && this.meal <= 0) { const f = fish.near(this); this.meal = 6; if (f && Math.hypot(f.x - this.x, f.z - this.z) < 330) { this.prey = f; this.meal = 7; } } const p = this.prey; if (p && (p.gone > 0 || this.meal <= 0)) { this.prey = null; this.meal = 4; }
        if (this.prey) { steer(this.prey); go = Math.hypot(this.prey.x - this.x, this.prey.z - this.z) < 130 ? 150 : 70; rate = 1.9; high = this.prey.y; const m = this.nose; if (Math.hypot(this.prey.x - m.x, this.prey.z - m.z) < 15) { this.prey.gone = 25; this.prey = null; this.jaw = 1; this.meal = 13; } } else { if (Math.hypot(WAYS[this.at].x - this.x, WAYS[this.at].z - this.z) < 65) this.onward(); steer(WAYS[this.at]); }
      }
      if (sees && this.off <= 0) { this.mood = 'hunt'; this.lost = this.hunt = this.tries = 0; this.prey = null; this.last = { x: me.x, z: me.z }; out = 'seen'; }
    } else if (this.mood === 'hunt') {
      this.hunt += dt; go = 84; rate = 1.3; high = me.y + 4; if (clear && fair) { this.lost = Math.max(0, this.lost - dt * 2); this.last = { x: me.x, z: me.z }; want = face; } else { this.lost += dt; want = wall && fair ? this.to(this.round(me, wall)) : this.to(this.last); }
      if (!fair || this.lost > 5 || this.hunt > 30 || this.tries > 3) out = this.leave(); else if (clear && d < 185 && d > 50 && Math.abs(wrapAngle(face - this.yaw)) < 0.3) { this.mood = 'aim'; this.timer = 0.85 * mode.warn; this.mark = { x: me.x, z: me.z }; out = 'aims'; }
    } else if (this.mood === 'aim') {
      // It slows and draws its body together. In the last moment it no longer follows.
      if (this.timer > locked(0.34, 0.85 * mode.warn)) { want = face; this.mark = { x: me.x, z: me.z }; } else want = this.to(this.mark); go = 16; rate = 2.4; high = me.y; this.jaw = Math.max(this.jaw, 0.3); if (this.timer <= 0) { this.mood = 'rush'; this.left = Math.min(330, d + 110); this.done = false; this.tries++; out = 'rush'; }
    } else if (this.mood === 'rush') {
      go = this.speed = 360; rate = 1.5; want = face; high = me.y; this.jaw = 1; const step = Math.min(this.left, 360 * dt); this.left -= step; const m = this.nose, hit = POSTS.find((p) => gap(p, m.x, m.z) < 3);
      if (!this.done && fair && Math.hypot(me.x - m.x, me.z - m.z) < 10 + me.L * 0.3 && Math.abs(me.y - this.y) < 26) { this.done = true; this.off = 9 * mode.peace; out = 'hurt'; this.mood = 'rest'; this.timer = 1.6; }
      else if (hit) { this.mood = 'dazed'; this.timer = 4.2; this.speed = -60; this.struck = hit; out = 'crash'; } else if (this.left <= 0) { this.mood = 'rest'; this.timer = 1.3; out = 'missed'; }
    } else if (this.mood === 'rest') { go = 46; want = this.yaw + 0.6; if (this.timer <= 0) { if (this.off > 0) { this.mood = 'cruise'; out = this.done ? null : 'left'; } else { this.mood = 'hunt'; this.last = { x: me.x, z: me.z }; this.lost = 0; } } }
    else { go = 8; rate = 0.5; want = this.yaw + Math.sin(this.timer * 2); if (this.timer <= 0) out = this.leave(); }
    this.turn = damp(this.turn, clamp(wrapAngle(want - this.yaw) * 2.8, -rate, rate), 5, dt); this.yaw = wrapAngle(this.yaw + this.turn * dt); this.speed = damp(this.speed, go * (this.mood === 'hunt' || this.mood === 'search' ? 1 - 0.25 * clamp(Math.abs(wrapAngle(want - this.yaw)) - 0.5) : 1), this.mood === 'rush' ? 20 : 2.2, dt);
    this.x += Math.sin(this.yaw) * this.speed * dt; this.z += Math.cos(this.yaw) * this.speed * dt; this.clear(); const f = Math.hypot(this.x, this.z); if (f > WOOD) { this.x *= WOOD / f; this.z *= WOOD / f; if (this.mood === 'rush') this.left = 0; } const g = floor(this.x, this.z); this.y = damp(this.y, clamp(high, g + L * 0.12, Math.max(g + L * 0.12, -L * 0.13)), 2.6, dt); return out;
  }
  /** Gives up, and looks for something else to eat. */
  /** Goes back to its round and never comes for the player again. */ forget(): void { this.leave(); this.off = 1e9; }
  private leave(): Told { this.mood = 'cruise'; this.off = 10 * mode.peace; this.meal = 0; this.tries = 0; this.at = WAYS.reduce((b, w, i) => (Math.hypot(w.x - this.x, w.z - this.z) < Math.hypot(WAYS[b].x - this.x, WAYS[b].z - this.z) ? i : b), 0); return 'left'; }
  /** Its whole body slides along a trunk, and not only its middle. */
  private clear(): void { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), L = this.length; for (const [f, room] of [[0.4, 6], [0.15, 9], [-0.12, 8], [-0.36, 4]]) { const p = { x: this.x + s * L * f, z: this.z + c * L * f }, was = { ...p }; if (!keepOut(p, room)) continue; const dx = p.x - was.x, dz = p.z - was.z; this.x += dx; this.z += dz; const aside = dx * c - dz * s; this.yaw = wrapAngle(this.yaw + clamp((aside / L) * f * 2.2, -0.06, 0.06)); } }
}

export class Groenlandaspis {
  readonly life: Life; readonly me = new Swimmer(floor); readonly shark: Hunter; readonly fish: Shoals; readonly news: Told[] = []; calm = false; clock = 0; stores: Store[] = HEAPS.map(() => ({ left: FILL, rest: 0, dug: 0 })); morsels: Morsel[] = []; /** The heap it is digging in or stands at, or -1. */ at = -1; digging = 0; /** Whether a trunk hides it from the shark. */ hidden = false; private r: () => number; private warned = 0; /** How hard it has just knocked against bark. */ bump = 0;
  /** The pool and the river, for the two smaller sizes, and the way out at the end, once it has begun. */ readonly pool: Pool; readonly river: River; way: WayOut | null = null; private seed: number;
  constructor(life: Life, seed = 385) { this.life = life; this.seed = seed; this.pool = new Pool(seed + 1); this.river = new River(seed + 2); this.r = rng(seed); this.shark = new Hunter(this.r); this.me.pace = 1.4; this.me.burst = 2.2; this.fish = new Shoals(bed, 4, 6, [9, 14], { spot: (r) => { const w = WAYS[Math.floor(r() * WAYS.length)]; return { x: w.x + (r() - 0.5) * 50, z: w.z + (r() - 0.5) * 50 }; }, high: 0.55 }, seed + 3); this.fish.wary = [1.8, 0.3]; }
  /** Where it is just now. */ get place(): 'pool' | 'river' | 'wood' { return this.life.stage === 0 ? 'pool' : this.life.stage === 1 ? 'river' : 'wood'; }
  /** How high the water stands. */ get level(): number { return this.ebb ?? this.way?.level ?? 0; } /** The water of the very last look, when nobody swims any more. */ ebb: number | null = null;
  /** Begins the last chapter. */ launch(): void { this.life.stage = this.life.stages.length - 1; this.way = new WayOut(this.seed + 9); this.begin(); }
  begin(): void { this.life.restart(); this.news.length = 0; this.settle(); }
  /** Puts it where its size lives. */
  settle(): void { const { life, me } = this, L = life.length = life.now.length; me.pace = life.stage === 0 ? 3.6 : life.stage === 1 ? 2 : 1.4; me.burst = life.stage === 0 ? 1.9 : this.way ? 1.8 : 2.2; if (this.way) me.pace = 1.15; if (life.stage === 0) { this.pool.begin(me, L); return; } if (life.stage === 1) { this.river.begin(me, L); return; } if (this.way) { this.way.begin(me, L); return; } this.flood(); }
  private flood(): void { const { life, me } = this; this.morsels = []; this.stores = HEAPS.map(() => ({ left: FILL, rest: 0, dug: 0 })); const h = HEAPS[0]; me.put(h.x + 95, h.z + 120, 0, life.now.length); me.yaw = Math.atan2(h.x - me.x, h.z - me.z); this.shark.place(8); this.at = -1; this.digging = 0; this.warned = 0; const f = this.food(); if (f) me.yaw = Math.atan2(f.x - me.x, f.z - me.z); }
  /** The nearest thing to eat: what is loose first, then a full heap. */
  food(): { x: number; y: number; z: number; label: string } | null {
    const { me } = this; if (this.place === 'pool') return this.pool.food(me); if (this.place === 'river') return this.river.food(me); let b: { x: number; y: number; z: number; label: 'Food' | 'Leaf heap' } | null = null, d = 1e9; for (const m of this.morsels) { const k = Math.hypot(m.x - me.x, m.z - me.z); if (!m.gone && k < d && k < 170) { d = k; b = { x: m.x, y: m.y, z: m.z, label: 'Food' }; } } if (b) return b;
    HEAPS.forEach((h, i) => { const k = Math.hypot(h.x - me.x, h.z - me.z) + (between(me, h, 0.8) ? 40 : 0); if (this.stores[i].left > 0 && k < d) { d = k; b = { x: h.x, y: bed(h.x, h.z) + 4, z: h.z, label: 'Leaf heap' }; } }); return b;
  }
  /** The side of the nearest trunk that the shark cannot see. */
  get shelter(): { x: number; z: number } { const { me, shark: s } = this, t = nearest(me.x, me.z, TREES), a = Math.atan2(t.x - s.x, t.z - s.z); return { x: t.x + Math.sin(a) * (t.r + 15), z: t.z + Math.cos(a) * (t.r + 15) }; }
  update(dt: number, w: Wish, playing: boolean): void {
    const { me, life, shark } = this, on = playing && life.alive, L = (me.L = life.length); this.clock += dt; if (playing) life.update(dt); this.warned -= dt; this.bump = Math.max(0, this.bump - dt * 3);
    const open = on && !this.calm && life.grace <= 0; if (this.place !== 'wood') { if (this.place === 'pool') this.pool.update(dt, w, on, open, me, life, this.news); else this.river.update(dt, w, on, open, me, life, this.news); this.hidden = this.place === 'pool' ? this.pool.hidden : this.river.held > 0.5; if (on && life.grow()) { this.news.push('grown'); this.settle(); life.grace = Math.max(life.grace, 4); } return; }
    if (this.way) { const W = this.way; W.update(dt, w, on, open, me, life, this.news); this.hidden = W.hidden; return; }
    const m = me.mouth; this.at = -1; HEAPS.forEach((h, i) => { if (Math.hypot(h.x - m.x, h.z - m.z) < h.r + 6) this.at = i; }); const dig = on && w.dig, s = this.stores[this.at];
    me.update(dt, { x: on ? w.x : 0, z: on ? w.z : 0, push: false, snap: false, dash: w.dash && on && !dig, rise: w.rise && on, sink: false }, 0, dig ? 0.12 : 1); if (!w.rise || dig) me.y = damp(me.y, floor(me.x, me.z) + L * 0.15, 1.9, dt);
    const was = { x: me.x, z: me.z }; for (const f of [0.34, 0, -0.3]) { const q = { x: me.x + Math.sin(me.yaw) * L * f, z: me.z + Math.cos(me.yaw) * L * f }, b = { ...q }; if (keepOut(q, L * (f < 0 ? 0.06 : 0.13))) { me.x += q.x - b.x; me.z += q.z - b.z; } } if (Math.hypot(me.x - was.x, me.z - was.z) > L * 0.6 * dt && me.speed > L * 2) this.bump = 1;
    const far = Math.hypot(me.x, me.z); if (far > EDGE) { const k = ((far - EDGE) / (WOOD - EDGE)) * L * 3.4 * dt; me.x -= (me.x / far) * k; me.z -= (me.z / far) * k; }
    // Digging opens a heap, and is heard.
    if (dig && s && s.left > 0) { this.digging = 1; s.dug += dt; if (s.dug >= DIG) { s.dug = 0; const h = HEAPS[this.at]; for (let i = 0; i < s.left; i++) this.spill('shrimp', h.x, bed(h.x, h.z) + 5, h.z, this.at); s.left = 0; s.rest = 55; this.news.push('stirred'); if (on && !this.calm && life.grace <= 0 && shark.hear(h)) this.news.push('heard'); } } else { this.digging = Math.max(0, this.digging - dt * 3); if (s) s.dug = Math.max(0, s.dug - dt); }
    this.stores.forEach((q, i) => { if (q.left <= 0 && (q.rest -= dt) <= 0 && Math.hypot(HEAPS[i].x - me.x, HEAPS[i].z - me.z) > 120) q.left = FILL; });
    for (const q of this.morsels) this.drift(q, dt); if (on) for (const q of this.morsels) { const S = Math.sin(me.yaw), C = Math.cos(me.yaw), a = clamp((q.x - me.x) * S + (q.z - me.z) * C, L * 0.1, L * 0.46); /* anywhere under its snout will do */ if (!q.gone && q.age > 0.35 && Math.hypot(q.x - me.x - S * a, (q.y - me.y) * 0.55, q.z - me.z - C * a) < 7.5 * lenient() + q.length) { q.gone = true; life.eat(); this.news.push('ate'); } } this.morsels = this.morsels.filter((q) => !q.gone);
    this.hidden = !!between(shark.nose, me); const fair = on && !this.calm && life.grace <= 0, told = shark.update(dt, me, fair, this.fish); if (told === 'hurt') { const b = life.bite(); if (b !== 'safe') this.news.push(b); const a = shark.yaw + 1.3; me.x += Math.sin(a) * 14; me.z += Math.cos(a) * 14; keepOut(me, L * 0.3); } else if (told) this.news.push(told);
    if (told === 'crash' && shark.struck) { const t = shark.struck, n = shark.nose, a = Math.atan2(n.x - t.x, n.z - t.z); if (t.kind !== 'log') for (let i = 0; i < 4; i++) { const b = a + 1.1 + i * 1.1; this.spill('crawler', t.x + Math.sin(b) * (t.r + 24), -1, t.z + Math.cos(b) * (t.r + 24), -1); } }
    if (shark.mood === 'cruise' && this.warned <= 0 && fair && shark.off < 2 && Math.hypot(shark.x - me.x, shark.z - me.z) < 400) { this.warned = 25; this.news.push('near'); }
    if (shark.mood !== 'rush') this.part(); this.fish.update(dt, 0, [{ x: me.x, y: me.y, z: me.z, L, speed: me.speed, seen: false, soft: true }, { x: shark.x, y: shark.y, z: shark.z, L: 50, speed: shark.speed * 0.7, seen: true }]); for (const f of this.fish.fish) if (f.gone <= 0) keepOut(f, f.length * 0.4);
    if (on && !life.adult && life.grow()) { this.news.push('grown'); this.shark.forget(); } // now too big for it
  }
  /** Shark and fish never share a place. */
  private part(): void { const { me, shark: s } = this; if (Math.abs(s.y - me.y) > 22) return; const S = Math.sin(s.yaw), C = Math.cos(s.yaw), a = clamp((me.x - s.x) * S + (me.z - s.z) * C, -40, 40), dx = me.x - s.x - S * a, dz = me.z - s.z - C * a, d = Math.hypot(dx, dz) || 1, room = 9 + me.L * 0.2; if (d < room) { me.x += (dx / d) * (room - d); me.z += (dz / d) * (room - d); keepOut(me, me.L * 0.13); } }
  private spill(kind: Morsel['kind'], x: number, y: number, z: number, heap: number): void { const { me, r } = this, t = nearest(x, z, TREES), a = Math.atan2(x - t.x, z - t.z) + (r() - 0.5) * 2.4, v = kind === 'shrimp' ? 62 + r() * 26 : 6; this.morsels.push({ kind, x, y, z, vx: Math.sin(a) * v, vy: kind === 'shrimp' ? 26 + r() * 16 : 0, vz: Math.cos(a) * v, yaw: a, length: kind === 'shrimp' ? 1.3 : 2.4, age: 0, gone: false, seed: r() * 6.28 + me.x * 0, heap }); }
  /** A shrimp darts off once, then tires and sinks. What falls out of a tree sinks slowly. */
  private drift(m: Morsel, dt: number): void { m.age += dt; const g = floor(m.x, m.z) + m.length * 0.6, slow = Math.exp(-2.3 * dt); m.vx *= slow; m.vz *= slow; m.vy = damp(m.vy, m.kind === 'shrimp' ? -7 : -6.5, 1.8, dt); m.x += m.vx * dt + 2.2 * Math.sin(m.seed + m.age * 2.1) * dt; m.z += m.vz * dt + 2.2 * Math.cos(m.seed + m.age * 1.7) * dt; m.y = Math.min(-0.5, Math.max(g, m.y + m.vy * dt)); keepOut(m, 1.5); m.yaw += dt * Math.sin(m.seed + m.age) * 2; if (m.age > 22) { m.gone = true; } }
}
