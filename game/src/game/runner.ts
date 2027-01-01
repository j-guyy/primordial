import { clamp, damp, lerp, rng, wrapAngle } from '../core/noise.ts';
import type { Life, Stage } from './life.ts';
import { mode } from './mode.ts';
import { around, inland, LAND, rift, shore, stem, thick } from './rift.ts';

/**
 * The life of Thadeosaurus, the thief of the shore: cold in the shade and quick in the sun, it lives on what the lake throws up, and loses the hunters of each side in the world of the other.
 * Lengths are cm and times are seconds. It lived near the shore; whether more on land or more in the water is not known. Its food, its sunbathing and its hunters are ours.
 */
export const THADEOSAURUS_STAGES: Stage[] = [{ name: 'Hatchling', length: 13, food: 9 }, { name: 'Half grown', length: 28, food: 8 }, { name: 'Nearly grown', length: 44, food: 15 }, { name: 'Grown', length: 60, food: 0 }];
/** How far along the beach, and to which side, the fish of each run lies from the log in which it hides, on the last morning. */ export const RUNS = [420, -700, 950, -1400, -1900];
/** The old log on the beach: its refuge on the last morning. */ export const LOG = (() => { const x = 1450; return { x, z: shore(x) - 62, yaw: 1.35, long: 210, r: 46 }; })();
/** Seconds from one wave to the next, and how high it lifts the edge of the lake, in cm. */ export const WAVE = 10, SWELL = 7;
/** Seed ferns close to the shore, with room under their fronds. */
export const COVERS: { x: number; z: number; r: number }[] = (() => { const r = rng(417), all: { x: number; z: number; r: number }[] = []; for (let i = 0; i < 2400 && all.length < 120; i++) { const x = lerp(-2700, 3300, r()), d = i % 5 < 2 ? 105 + 60 * r() : 180 + 620 * r(), z = shore(x) - d; if (all.some((o) => Math.hypot(o.x - x, o.z - z) < 150)) continue; let free = true; for (const t of around(x, z, 90)) if (Math.hypot(t.x - x, t.z - z) < thick(t, 0) + 40) free = false; if (free) all.push({ x, z, r: 34 + 16 * r() }); } return all; })();
/** Gaps in the roof of leaves, where the sun reaches the ground. */
export const SUNS: { x: number; z: number; r: number }[] = (() => { const r = rng(911), all: { x: number; z: number; r: number }[] = []; for (let i = 0; i < 2000 && all.length < 46; i++) { const x = lerp(-2300, 700, r()), z = shore(x) - 150 - 560 * r(), R = 30 + 16 * r(); if (all.some((o) => Math.hypot(o.x - x, o.z - z) < 210) || COVERS.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + R + 6)) continue; let free = true; for (const t of around(x, z, 80)) if (Math.hypot(t.x - x, t.z - z) < thick(t, 0) + R * 0.6) free = false; if (free) all.push({ x, z, r: R }); } return all; })();

export interface Step { /** Which way to run, in the world, up to 1 long. */ x: number; z: number; run: boolean; bite: boolean }
export type Tale = 'ate' | 'missed' | 'took' | 'dropped' | 'stolen' | 'bite' | 'bolted' | 'cold' | 'warm' | 'seen' | 'seenwater' | 'aims' | 'lost' | 'crossed' | 'bitten' | 'dead' | 'deadwater' | 'grown' | 'wave' | 'swims' | 'home' | 'done' | 'robbed';
export interface Food { kind: 'bug' | 'scrap' | 'carcass' | 'fish'; x: number; y: number; z: number; yaw: number; L: number; seed: number; gone: number; speed: number; run: number; /** Bites left. */ bites: number; /** Who carries it: -1 nobody, 0 the player, from 1 one of the others. */ by: number; /** Seconds until a wave takes it back. */ left: number }
/** A hunter of one of the two worlds. */
export interface Foe { wet: boolean; x: number; y: number; z: number; yaw: number; speed: number; turn: number; L: number; mood: 'roam' | 'chase' | 'aim' | 'rush' | 'away' | 'sniff'; timer: number; off: number; goal: { x: number; z: number }; jaw: number; nod: number }
/** Another one of its kind, with errands of its own. */
export interface Kin { x: number; z: number; y: number; yaw: number; speed: number; L: number; mood: 'bask' | 'fetch' | 'home' | 'flee'; timer: number; food: Food | null; goal: { x: number; z: number }; seed: number; jaw: number }

export class Runner {
  readonly life: Life; readonly rand = rng(Math.floor(Math.random() * 1e9)); calm = false; clock = 0; news: Tale[] = [];
  readonly me = { x: 0, y: 0, z: 0, yaw: 0, speed: 0, turn: 0, L: 13, /** How warm it is, 0 to 1. */ warm: 0.7, /** Whether it floats. */ swims: false, breath: 1 };
  food: Food[] = []; foes: Foe[] = []; kin: Kin[] = []; /** What it has in its mouth. */ held: Food | null = null; stamina = 1; runs = 0; private chew = 0; private smell = 0; private next: 0 | 1 = 0; private was = { cold: false, wave: 0 }; private tired = false;
  readonly lie = { rift, shore, inland, COVERS, SUNS, LOG };
  constructor(life: Life) { this.life = life; this.begin(); }
  get stage(): number { return this.life.stage; }
  /** How high the lake stands just now: a slow swell runs up the beach and back. */ get level(): number { const u = (this.clock / WAVE) % 1; return SWELL * Math.max(0, Math.sin(u * Math.PI)) ** 3; }
  depth(x: number, z: number): number { return this.level - rift(x, z); }
  get mouth(): { x: number; z: number } { const m = this.me; return { x: m.x + Math.sin(m.yaw) * m.L * 0.42, z: m.z + Math.cos(m.yaw) * m.L * 0.42 }; }
  get span(): number { return this.me.L * 0.28 + 6; } reach(p: { x: number; z: number }): number { const q = this.mouth; return Math.hypot(p.x - q.x, p.z - q.z); }
  /** Under leaves, or in the old log. */ get covered(): boolean { const m = this.me; return this.under(m.x, m.z); }
  private under(x: number, z: number): boolean { return (this.stage === 3 && Math.hypot(x - LOG.x, z - LOG.z) < LOG.r + 12) || COVERS.some((c) => Math.abs(c.x - x) < c.r && Math.hypot(c.x - x, c.z - z) < c.r); }
  get sunny(): boolean { const m = this.me, d = inland(m.x, m.z); return !m.swims && !this.covered && (d < 105 || SUNS.some((s) => Math.hypot(s.x - m.x, s.z - m.z) < s.r)); }
  /** Where neither jaws nor legs of the hunter on land can follow, and where the one in the lake cannot. */ get afloat(): boolean { return this.depth(this.me.x, this.me.z) > 15; } get ashore(): boolean { return inland(this.me.x, this.me.z) > 12; }
  refuge(): { x: number; z: number } { const m = this.me; if (this.stage === 3) return LOG; return COVERS.reduce((a, b) => (Math.hypot(b.x - m.x, b.z - m.z) < Math.hypot(a.x - m.x, a.z - m.z) ? b : a)); }
  sunspot(): { x: number; z: number } { const m = this.me; return SUNS.reduce((a, b) => (Math.hypot(b.x - m.x, b.z - m.z) < Math.hypot(a.x - m.x, a.z - m.z) ? b : a)); }

  begin(): void {
    const { life, me: m } = this, S = life.stage; life.restart(); m.L = life.length; m.speed = m.turn = 0; m.warm = S ? 0.75 : 0.9; m.swims = false; this.news.length = 0; this.stamina = 1; this.held = null; this.chew = this.smell = 0; this.runs = 0; this.was.cold = false; this.tired = false; this.clock = 0;
    const s = SUNS.find((q) => q.x > -1500 && q.x < -600)!; if (S === 0) { m.x = s.x; m.z = s.z; } else if (S === 3) { m.x = LOG.x; m.z = LOG.z; } else { const c = COVERS.filter((q) => inland(q.x, q.z) < 170).sort((a, b) => Math.abs(a.x - (S === 1 ? -300 : 800)) - Math.abs(b.x - (S === 1 ? -300 : 800)))[0]; m.x = c.x; m.z = c.z; } m.yaw = S === 3 ? Math.PI / 2 : 0; m.y = rift(m.x, m.z);
    const foe = (wet: boolean, dx: number, d: number): Foe => { const x = m.x + dx, z = shore(x) - d; return { wet, x, y: wet ? -18 : rift(x, z), z, yaw: 0, speed: 0, turn: 0, L: wet ? 165 : 112, mood: 'roam', timer: 3, off: (S === 0 ? 14 : 6) * mode.warn, goal: { x: m.x - dx * 0.4, z: shore(m.x - dx * 0.4) - d }, jaw: 0, nod: 0 }; }; this.foes = [foe(false, 900, 240), ...(S ? [foe(true, -700, -330)] : []), ...(S === 3 ? [foe(false, 1900, 200), foe(true, 1200, -300)] : [])];
    this.kin = (S ? [1, 2, 3, 4] : [1, 2]).map((k) => { const x = m.x + [420, -380, 760, -820][k - 1]; return { x, z: shore(x) - 70, y: 0, yaw: k, speed: 0, L: [52, 46, 58, 40][k - 1], mood: 'bask' as const, timer: 2 + 2 * k, food: null, goal: { x, z: shore(x) - 60 }, seed: this.rand(), jaw: 0 }; }); this.people();
  }
  /** What there is to eat at its size. */
  private people(): void { const S = this.stage; this.food = []; this.held = null; if (S === 0) for (let i = 0; i < 14; i++) this.food.push(this.bug()); else if (S === 1) { this.strand(3); } else if (S === 2) for (let i = 0; i < 4; i++) this.food.push(this.carcass(i)); else RUNS.forEach((d, i) => { const x = LOG.x + d, z = shore(x) - 14 - 12 * (i % 3); this.food.push(this.item('fish', x, z, 30 + 2 * i, 1)); }); }
  private item(kind: Food['kind'], x: number, z: number, L: number, bites: number, left = Infinity): Food { return { kind, x, y: rift(x, z), z, yaw: this.rand() * 6.28, L, seed: this.rand(), gone: 0, speed: 0, run: 0, bites, by: -1, left }; }
  private bug(): Food { const r = this.rand, m = this.me; let x = 0, z = 0; for (let k = 0; k < 40; k++) { x = m.x + (r() - 0.5) * 900; z = clamp(m.z + (r() - 0.5) * 700, shore(x) - 760, shore(x) - 130); if (Math.hypot(x - m.x, z - m.z) > 70 && !SUNS.some((s) => Math.hypot(s.x - x, s.z - z) < s.r)) break; } return this.item('bug', x, z, 2.6 + 1.2 * r(), 1); }
  private strand(n: number): void { const r = this.rand, m = this.me; for (let i = 0; i < n; i++) { const x = clamp(m.x + (r() < 0.5 ? -1 : 1) * (160 + 560 * r()), LAND.west + 300, 3300); let z = shore(x) + 30; while (rift(x, z) < SWELL * (0.35 + 0.5 * r())) z -= 2; this.food.push(this.item('scrap', x, z, 9 + 5 * r(), 1, WAVE)); } }
  private carcass(i: number): Food { const r = this.rand, m = this.me, x = clamp(m.x + [-260, 320, -620, 700][i % 4] * (0.8 + 0.4 * r()), LAND.west + 300, 3300), z = shore(x) + (i % 2 ? 24 : -16); return this.item('carcass', x, z, 34 + 8 * r(), 4); }
  /** The food to go for. */
  target(): Food | null { if (this.stage === 3) return this.food[this.runs] ?? null; let best: Food | null = null, d = Infinity; for (const f of this.food) if (f.gone <= 0 && f.by < 0 && f.left > 2) { const q = this.reach(f); if (q < d) { d = q; best = f; } } return best; }

  update(dt: number, s: Step, playing: boolean): void {
    const go = playing && this.life.alive; this.clock += dt; this.life.update(dt); if (this.life.ready) { this.life.grow(); this.life.soft = 0; if (this.life.adult) { this.begin(); this.life.soft = 0; } else this.people(); this.news.push('grown'); if (this.stage && this.foes.length < 2) this.foes.push({ ...this.foes[0], wet: true, x: this.me.x - 700, z: shore(this.me.x - 700) + 330, y: -18, L: 165, mood: 'roam', timer: 2, off: 10 }); while (this.stage && this.kin.length < 4) { const k = this.kin[0], x = this.me.x + (this.kin.length === 2 ? 760 : -820); this.kin.push({ ...k, x, z: shore(x) - 60, food: null, mood: 'bask', timer: 3, L: 40 + 9 * this.kin.length, goal: { x, z: shore(x) - 60 }, seed: this.rand() }); } }
    this.me.L = this.life.length; this.move(dt, go ? s : { x: 0, z: 0, run: false, bite: false }); this.feed(dt, go && s.bite, go); this.others(dt); for (const f of this.foes) this.hunt(f, dt, go);
    const w = Math.floor(this.clock / WAVE - 0.5); if (w !== this.was.wave) { this.was.wave = w; if (this.stage === 1) { if (this.food.filter((f) => f.gone <= 0 && f.left > 2).length < 6) this.strand(3); this.news.push('wave'); } }
  }
  private move(dt: number, s: Step): void {
    const m = this.me, L = m.L, n = Math.min(1, Math.hypot(s.x, s.z)), d0 = this.depth(m.x, m.z), swims = d0 > L * 0.16 + 1, heat = lerp(0.42, 1, m.warm), dash = s.run && n > 0.1 && !this.tired, v = (32 + L * 2.3) * heat * (dash ? 1.7 : 1) * (this.held ? 0.8 : 1) * (swims ? 0.8 : 1) * (this.chew > 0 ? 0.15 : 1); if (swims && !m.swims) this.news.push('swims'); m.swims = swims;
    this.stamina = clamp(this.stamina + (dash ? -dt / 5.5 : dt / 4)); if (this.stamina <= 0) this.tired = true; if (this.stamina > 0.35) this.tired = false;
    if (n > 0.1) m.turn = damp(m.turn, clamp(wrapAngle(Math.atan2(s.x, s.z) - m.yaw) * 7, -6, 6), 14, dt); else m.turn = damp(m.turn, 0, 10, dt); m.yaw = wrapAngle(m.yaw + m.turn * dt); const off = n > 0.1 ? Math.abs(wrapAngle(Math.atan2(s.x, s.z) - m.yaw)) : 0; m.speed = damp(m.speed, n * v * (off > 1.4 ? 0.35 : 1), 7, dt); m.x += Math.sin(m.yaw) * m.speed * dt; m.z += Math.cos(m.yaw) * m.speed * dt;
    this.solid(m, L * 0.1); m.x = clamp(m.x, LAND.west, 3600); m.z = clamp(m.z, shore(m.x) - 1000, shore(m.x) + 900); m.y = Math.max(rift(m.x, m.z), this.level - L * 0.07);
    const sun = this.sunny, was = m.warm; m.warm = clamp(m.warm + dt * (sun ? 0.3 : m.swims ? -0.05 : dash ? -0.1 : -0.055), 0.12, 1); if (m.warm < 0.35 && !this.was.cold) { this.was.cold = true; this.news.push('cold'); } if (was < 0.95 && m.warm >= 0.95 && this.was.cold) { this.was.cold = false; this.news.push('warm'); }
  }
  /** Stems stop it without a bounce. */
  private solid(o: { x: number; z: number }, room: number): void { for (const t of around(o.x, o.z, 90)) { const c = stem(t, 10), r = thick(t, 4) + room, dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz); if (d < r && d > 0.01) { o.x = c.x + (dx / d) * r; o.z = c.z + (dz / d) * r; } } }
  private feed(dt: number, bite: boolean, go: boolean): void {
    const { me: m, life, rand: r } = this, S = this.stage; this.chew = Math.max(0, this.chew - dt);
    this.food.forEach((f, i) => {
      if (f.gone > 0) { if ((f.gone -= dt) <= 0) { if (f.kind === 'bug') this.food[i] = this.bug(); else if (f.kind === 'carcass') this.food[i] = this.carcass(Math.floor(r() * 4)); else f.gone = 1e9; } return; } if (f.by >= 0) return;
      if (f.kind === 'scrap') { f.left -= dt; if (f.left < 1.2) { f.z += 40 * dt; if (f.left <= 0) f.gone = 1e9; } } else if (f.kind === 'bug' && Math.hypot(f.x - m.x, f.z - m.z) > 620) { this.food[i] = this.bug(); return; } else if (f.kind === 'bug') { // It feels a slow step long before it is reached.
        const d = Math.hypot(f.x - m.x, f.z - m.z); if (f.run > 0) { f.run -= dt; f.speed = damp(f.speed, 74, 10, dt); } else { f.speed = damp(f.speed, 0, 12, dt); if (d < 34 + m.L && go) { f.run = 0.6 + 0.6 * r(); f.yaw = Math.atan2(f.x - m.x, f.z - m.z) + (r() - 0.5) * 1.5; if (m.warm < 0.45) this.news.push('bolted'); } } f.x += Math.sin(f.yaw) * f.speed * dt; f.z += Math.cos(f.yaw) * f.speed * dt; if (inland(f.x, f.z) < 110) { f.z = shore(f.x) - 110; f.yaw = Math.PI; } this.solid(f, 2); } f.y = Math.max(rift(f.x, f.z), this.level - 3 * Number(f.kind !== 'bug'));
    });
    if (S === 1) this.food = this.food.filter((f) => f.gone < 1e8 || f.by > 0);
    if (this.held) { const q = this.mouth; this.held.x = q.x; this.held.z = q.z; this.held.y = m.y + m.L * 0.09; this.held.yaw = m.yaw + Math.PI / 2; if (this.covered && go) { const f = this.held; f.by = -1; f.gone = 1e9; this.held = null; this.chew = 0.6; if (S === 3) { this.runs++; if (this.runs >= RUNS.length) { life.legacy = 1; this.news.push('done'); } else this.news.push('home'); } else { life.eat(); this.news.push('ate'); } } }
    if (!bite || !go || this.chew > 0.1) return; if (this.held) return; const f = S === 3 ? [this.food[this.runs]].filter(Boolean)[0] : this.target(); if (!f || f.by > 0 || this.reach(f) > this.span + (f.kind === 'carcass' || f.kind === 'fish' ? f.L * 0.25 : 0)) { this.news.push('missed'); return; }
    if (f.kind === 'bug') { f.gone = 5; life.eat(); this.news.push('ate'); } else if (f.kind === 'carcass') { f.bites--; this.chew = 1.15; life.eat(); this.news.push('bite'); this.smell += 1; if (f.bites <= 0) f.gone = 6; } else { f.by = 0; this.held = f; this.news.push('took'); if (S === 3) this.smell += 2; }
  }
  private others(dt: number): void {
    const m = this.me, r = this.rand; this.kin.forEach((k, i) => {
      k.timer -= dt; k.jaw = Math.max(0, k.jaw - dt * 3); let v = 0; const S = this.stage, to = (p: { x: number; z: number }) => { const a = Math.atan2(p.x - k.x, p.z - k.z); k.yaw = wrapAngle(k.yaw + clamp(wrapAngle(a - k.yaw) * 5, -4, 4) * dt); return Math.hypot(p.x - k.x, p.z - k.z); }; if (k.food && k.food.by !== i + 1 && (k.food.by >= 0 || k.food.gone > 0 || k.food.left < 0.5)) k.food = null;
      if (k.mood === 'bask') { if (k.timer < 0) { const f = this.food.find((q) => q.kind === 'scrap' && q.gone <= 0 && q.by < 0 && Math.hypot(q.x - k.x, q.z - k.z) < 420 && !this.kin.some((o) => o.food === q)); k.mood = 'fetch'; k.food = f ?? null; const x = clamp(k.x + (r() - 0.5) * 500, m.x - 1100, m.x + 1100); k.goal = f ?? { x, z: shore(x) - 20 - 60 * r() }; k.timer = 7; } }
      else if (k.mood === 'fetch') { const f = k.food; if (f) k.goal = f; v = f ? 95 : 60; if (to(k.goal) < k.L * 0.45 || k.timer < 0) { if (f && k.timer > 0) { f.by = i + 1; k.jaw = 1; } else k.food = null; k.mood = 'home'; k.timer = 9; const c = COVERS.reduce((a, b) => (Math.hypot(b.x - k.x, b.z - k.z) < Math.hypot(a.x - k.x, a.z - k.z) ? b : a)); k.goal = k.food ? c : { x: k.x + (r() - 0.5) * 200, z: shore(k.x) - 50 - 30 * r() }; } }
      else { v = k.mood === 'flee' ? 215 : 100; if (to(k.goal) < 24 || k.timer < 0) { if (k.food) { k.food.gone = 1e9; k.food.by = -1; k.food = null; } k.mood = 'bask'; k.timer = 3 + 5 * r(); } }
      k.speed = damp(k.speed, v, 6, dt); k.x += Math.sin(k.yaw) * k.speed * dt; k.z += Math.cos(k.yaw) * k.speed * dt; this.solid(k, 7); const d = Math.hypot(k.x - m.x, k.z - m.z), room = (k.L + m.L) * 0.26; if (d < room && d > 0.1) { k.x += ((k.x - m.x) / d) * (room - d); k.z += ((k.z - m.z) / d) * (room - d); } k.y = Math.max(rift(k.x, k.z), this.level - k.L * 0.07); if (k.food && k.food.by === i + 1) { const f = k.food; f.x = k.x + Math.sin(k.yaw) * k.L * 0.44; f.z = k.z + Math.cos(k.yaw) * k.L * 0.44; f.y = k.y + k.L * 0.09; f.yaw = k.yaw + Math.PI / 2; } void S;
    });
  }
  /** Each hunter keeps to its own world: one never wades deeper than its elbows, the other never leaves the lake. */
  private hunt(q: Foe, dt: number, go: boolean): void {
    const m = this.me, S = this.stage, r = this.rand, d = Math.hypot(q.x - m.x, q.z - m.z), safe = this.covered || (q.wet ? this.ashore : this.afloat), old = q.yaw; q.off -= dt; q.timer -= dt; q.jaw = Math.max(0, q.jaw - dt * 2.4); q.nod = damp(q.nod, 0, 4, dt); const aim = (x: number, z: number, t: number) => { q.yaw = wrapAngle(q.yaw + clamp(wrapAngle(Math.atan2(x - q.x, z - q.z) - q.yaw) * 3.4, -t, t) * dt); }, go_ = (v: number, k = 4) => { q.speed = damp(q.speed, v, k, dt); };
    const leave = () => { q.mood = 'away'; q.timer = 6; q.off = (S === 3 ? 4 : 8) * mode.warn; const k = this.kin.filter(() => !q.wet || S > 0).sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z))[0]; q.goal = { x: k.x, z: k.z }; if (!q.wet && Math.hypot(k.x - q.x, k.z - q.z) < 500) { k.mood = 'flee'; k.timer = 6; const c = COVERS.filter((o) => Math.hypot(o.x - k.x, o.z - k.z) > 120).reduce((a, b) => (Math.hypot(b.x - k.x, b.z - k.z) < Math.hypot(a.x - k.x, a.z - k.z) ? b : a)); k.goal = c; } };
    if (q.mood === 'roam' || q.mood === 'away') {
      if (q.timer < 0 || Math.hypot(q.goal.x - q.x, q.goal.z - q.z) < 90) { q.mood = 'roam'; q.timer = 12; const x = clamp(m.x + (r() < 0.5 ? -1 : 1) * (S === 2 ? 90 + 330 * r() : 200 + 700 * r()), LAND.west + 300, 3300); q.goal = { x, z: q.wet ? shore(x) + 190 + 240 * r() : shore(x) - 40 - (S === 2 ? 90 : S ? 200 : 560) * r() }; } aim(q.goal.x, q.goal.z, 1.5); go_(q.mood === 'away' ? (q.wet ? 110 : 165) : q.wet ? 40 : 62);
      const call = this.smell >= 1 && (q.wet ? 1 : 0) === this.next && d < 1500, sight = (q.wet ? 400 : 520) * mode.sight; if (go && !this.calm && !safe && this.life.grace <= 0 && (call || (q.off < 0 && d < sight)) && !this.foes.some((o) => o !== q && (o.mood === 'chase' || o.mood === 'aim' || o.mood === 'rush') && S < 3)) { if (call) { this.next = (1 - this.next) as 0 | 1; } this.smell = 0; q.mood = 'chase'; q.timer = 11; this.news.push(q.wet ? 'seenwater' : 'seen'); }
    } else if (q.mood === 'chase') { aim(m.x, m.z, 2.7); go_(q.wet ? 175 : lerp(95, 205, clamp((m.L - 13) / 40)) * (q.mood === 'chase' ? 1.2 : 1), 3); if (safe || !go || q.timer < 0) { this.news.push(this.covered ? 'lost' : 'crossed'); q.mood = 'sniff'; q.timer = 1.6; } else if (d < q.L * 0.62 + m.L * 0.3) { q.mood = 'aim'; q.timer = 0.6 * mode.warn; this.news.push('aims'); } }
    else if (q.mood === 'aim') { aim(m.x, m.z, 3); go_(q.wet ? 70 : 100); q.jaw = 0.75; if (q.timer < 0) { q.mood = 'rush'; q.timer = 0.4; } } else if (q.mood === 'rush') { q.jaw = 1; go_(390, 10); const hx = q.x + Math.sin(q.yaw) * q.L * 0.46, hz = q.z + Math.cos(q.yaw) * q.L * 0.46; if (go && !safe && Math.hypot(hx - m.x, hz - m.z) < q.L * 0.13 + m.L * 0.18) { if (this.held) { const f = this.held; f.by = -1; this.held = null; if (S === 3) { const x = LOG.x + RUNS[this.runs]; f.x = x; f.z = shore(x) - 20; f.y = rift(f.x, f.z); } else f.gone = 1e9; this.news.push('robbed'); } const hit = S ? this.life.bite() : (this.life.die(), 'dead'); if (hit !== 'safe') this.news.push(hit === 'dead' ? (q.wet ? 'deadwater' : 'dead') : 'bitten'); leave(); } else if (q.timer < 0) { q.mood = 'chase'; q.timer = Math.min(6, 4); } }
    else { go_(0, 6); q.nod = 0.6; if (q.timer < 0) leave(); }
    q.turn = wrapAngle(q.yaw - old) / Math.max(dt, 1e-4); q.x += Math.sin(q.yaw) * q.speed * dt; q.z += Math.cos(q.yaw) * q.speed * dt; const s = shore(q.x); if (q.wet) { q.z = Math.max(q.z, s + 78); q.y = Math.max(rift(q.x, q.z) + 9, -q.L * 0.08); } else { q.z = Math.min(q.z, s + 42); this.solid(q, 16); q.y = rift(q.x, q.z); } for (const o of this.foes) if (o !== q && o.wet === q.wet) { const k = Math.hypot(o.x - q.x, o.z - q.z); if (k < 120 && k > 0.1) { q.x += ((q.x - o.x) / k) * (120 - k) * 0.1; q.z += ((q.z - o.z) / k) * (120 - k) * 0.1; } }
    const edge = shore(q.x); q.z = q.wet ? Math.max(q.z, edge + 78) : Math.min(q.z, edge + 42); // also after the others have pushed it
  }
}
