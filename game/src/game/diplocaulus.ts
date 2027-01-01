import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import { Basin, near, Roamer, Stalker, type Me, type Spot } from './basin.ts';
import { STILL, type Wish } from './dimetrodon.ts';
import type { Life, Stage } from './life.ts';
import { mode } from './mode.ts';
import type { Buried, Mite, PoolGame } from './pool-game.ts';
import { half, JOINED, LAST, middle, PARTED, POOLS, redbed, type Bed } from './redbed.ts';

/**
 * The life of Diplocaulus, which never leaves the bottom. A young one lies under its prey and sinks into the mud when something large comes. Half grown, it lies flat in
 * the current and lets the water throw it up at whatever drifts past. Nearly grown, it turns its horns to every shark. Grown, it digs itself in before the last pool is
 * gone, and waits for the rain. No graphics here.
 */
export const DIPLOCAULUS_STAGES: Stage[] = [{ name: 'Young', length: 13, food: 7 }, { name: 'Half grown', length: 46, food: 6 }, { name: 'Nearly grown', length: 84, food: 5 }, { name: 'Grown', length: 110, food: 0 }];
export type Word = 'caught' | 'missed' | 'nothing' | 'rushing' | 'scared' | 'seen' | 'aims' | 'miss' | 'lost' | 'dead' | 'hurt' | 'sunk' | 'grown' | 'swept' | 'lifted' | 'shark' | 'sharkaims' | 'sharkbite' | 'sharkdead' | 'turned' | 'found' | 'pinned' | 'bolted' | 'parted' | 'drying' | 'steps' | 'heard' | 'sniffed' | 'clawed' | 'dug' | 'air' | 'choked' | 'hard' | 'baked' | 'drums' | 'rain' | 'early' | 'out' | 'done';
/** How fast the river runs over the bars, in cm a second, in the middle of its channel. */ export const CURRENT = 62;
/** Seconds after the push off the bottom at which the head is highest, and how long the whole throw lasts. */ export const TOP = 0.34, THROW = 0.95;
/** How deep a burrow must be before it is safe from claws and sun, in lengths of its owner. */ export const SAFE = 0.72;
/** Seconds it takes to press somebody into the mud for good. */ const HELD = 1.5;
/** Seconds until the last mud is hard. */ export const DRIES = 72;
const CALMER = { x: -690, z: -1480 }; // a quiet bight on the west side, out of the current

export class Diplocaulus implements PoolGame {
  readonly basin: Basin; readonly life: Life; readonly bed: Bed; readonly news: Word[] = []; readonly me = { x: 0, y: 0, z: 0, yaw: 0, L: 13, speed: 0, turn: 0, stamina: 1, depth: 0, /** Pressed to the bottom, 0 to 1. */ flat: 0, /** How far it has sunk into the mud. */ sunk: 0, /** Seconds since it threw itself up, or -1. */ up: -1, snap: 0, /** Height over the bed. */ high: 0, /** Carried by the river. */ adrift: 0 };
  readonly dens = []; readonly bugs = []; readonly drops = []; readonly runners = []; mites: Mite[] = []; drift: Roamer[] = []; buried: Buried[] = []; calm = false; hidden = false; readonly lurker: Stalker; /** Sharks turned away with the horns. */ turned = 0;
  /** The last burrow: how deep it is, how far down the mud is dry already, its air, and what goes on above. */ burrow: { deep: number; dry: number; air: number; time: number; x: number; z: number; rain: number; out: number; bitten: number; /** Bites through a roof that was too thin. The second one is the end. */ torn: number } | null = null; visit: { mood: 'comes' | 'listens' | 'digs' | 'goes'; timer: number; from: Spot; heard: number } | null = null; private next = 0; private visits = 0; private told = new Set<Word>(); private rand: () => number; private pinned: Buried | null = null; private hold = 0; private missed = 0; /** How much food it has scared away. After many, the food grows calmer. */ private spooks = 0; /** Where the food drifts past just now, from the middle of the river. */ lane = 0;
  constructor(life: Life, bed: Bed = redbed, seed = 1) { this.life = life; this.bed = bed; this.basin = new Basin(bed, 377 + seed); this.rand = rng(411 + seed); this.lurker = new Stalker(new Roamer('trimerorhachis', 84, CALMER, 0.4)); this.lurker.way = [0, 1, 2, 3].map((i) => ({ x: CALMER.x + Math.sin(i * 1.7) * 150, z: CALMER.z + Math.cos(i * 1.7) * 190 })); }
  get stage(): number { return this.life.stage; }
  get others(): Roamer[] { return this.stage === 0 ? [this.lurker.body] : this.drift; }
  get mouth(): Spot { const m = this.me; return { x: m.x + Math.sin(m.yaw) * m.L * 0.44, z: m.z + Math.cos(m.yaw) * m.L * 0.44 }; }
  /** How fast the water runs here: not in the pools, and not once they are cut off from each other. */
  current(x: number, z: number): number { const d = this.basin.depth(x, z); return d < 2 || this.stage !== 1 ? 0 : CURRENT * smooth(half(z) * 0.86, half(z) * 0.4, Math.abs(x - middle(z))) * (1 - 0.75 * smooth(70, 150, d)) * smooth(PARTED + 12, JOINED - 10, this.basin.level); }
  private once(w: Word): void { if (!this.told.has(w)) { this.told.add(w); this.news.push(w); } }

  begin(): void {
    const { life, me, basin: B } = this; life.restart(); this.news.length = 0; this.told.clear(); const S = life.stage, lane = POOLS[1].z + 760, at = S === 0 ? { x: CALMER.x + 40, z: CALMER.z, yaw: 1 } : S === 1 ? { x: middle(lane) + 60, z: lane, yaw: Math.PI } : S === 2 ? { x: POOLS[0].x - 330, z: POOLS[0].z - 200, yaw: 1 } : { x: POOLS[0].x - 290, z: POOLS[0].z + 60, yaw: 1.6 };
    B.season(S === 1 ? 0 : S); B.rate = 1.6; Object.assign(me, { ...at, L: life.now.length, speed: 0, turn: 0, stamina: 1, flat: 0, sunk: 0, up: -1, snap: 0, high: 0, adrift: 0 }); me.y = this.bed(me.x, me.z); this.burrow = null; this.visit = null; this.pinned = null; this.turned = 0; this.visits = 0; this.missed = 0; /* Whoever keeps dying here gets calmer food and more time alone. */ const again = Math.min(4, life.falls); life.spared = 3; this.spooks = again * 5; this.lurker.mood = 'roam'; this.lurker.off = (12 + 14 * again) * mode.peace; this.lurker.body.x = CALMER.x - 60; this.lurker.body.z = CALMER.z - 190; this.stock();
  }
  private stock(): void {
    const S = this.stage; this.mites = []; this.drift = []; this.buried = []; if (S === 0) for (let i = 0; i < 16; i++) this.mites.push(this.mite({} as Mite, i * 0.61)); if (S === 1) { this.lane = 40; for (let i = 0; i < 5; i++) { const r = new Roamer('trimerorhachis', 15 + 4 * this.rand(), { x: 0, z: 0 }, i * 0.3); this.drift.push(r); this.send(r, 420 + i * 260); } }
    if (S === 2) for (let i = 0; i < 5; i++) this.buried.push(this.bury({} as Buried)); if (S === 3 && !this.life.legacy) { this.basin.goal = -152; this.basin.rate = 1.1; this.next = 24; }
  }
  private mite(m: Mite, seed = this.rand() * 7): Mite { let x = 0, z = 0; for (let i = 0; i < 30; i++) { const a = this.rand() * 6.28, d = 30 + 250 * Math.sqrt(this.rand()); x = CALMER.x + Math.sin(a) * d; z = CALMER.z + Math.cos(a) * d * 1.2; const D = this.basin.depth(x, z); if (D > 16 && D < 90 && near({ x, z }, this.me) > 26) break; } return Object.assign(m, { x, z, high: 0, yaw: this.rand() * 6.28, L: 3 + 1.4 * this.rand(), phase: seed, gone: 0, rate: 0.8 + 0.35 * this.rand() }); }
  /** Another small one comes down the river, `far` cm upstream of the player. */
  private send(r: Roamer, far: number): void { const z = clamp(this.me.z - far, -3000, 3000); r.x = middle(z) + this.lane + (this.rand() - 0.5) * 60; r.z = z; r.yaw = (this.rand() - 0.5) * 2; r.gone = 0; r.seed = this.rand(); r.afloat = true; r.goal = { x: this.lane, z: 0 }; }
  private bury(b: Buried): Buried { const p = POOLS[0]; for (let i = 0; i < 60; i++) { const a = this.rand() * 6.28, d = p.r * (0.38 + 0.45 * this.rand()), x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d * p.long, D = this.basin.depth(x, z); if (D > 20 && D < 120 && near({ x, z }, this.me) > 420 && this.buried.every((o) => o === b || near(o, { x, z }) > 150)) { Object.assign(b, { x, z }); break; } } return Object.assign(b, { L: 34, gone: 0, next: 1 + 2 * this.rand(), out: 0 }); }

  update(dt: number, h: Wish, playing = true): void {
    const { me, life, basin: B } = this, S = this.stage; B.calm = this.calm; me.L = life.length; if (playing) life.update(dt); const alive = life.alive && playing, w = alive ? h : STILL; if (this.burrow) { this.sit(dt, w, alive); return; } this.move(dt, w);
    this.hidden = S === 0 ? me.sunk > 0.6 : S === 1 ? me.flat > 0.6 && me.speed < me.L * 0.5 : false; const seen: Me = { x: me.x, y: me.y, z: me.z, yaw: me.yaw, L: me.L, speed: me.speed, hidden: this.hidden, safe: !alive || life.grace > 0 };
    B.update(dt, seen, { sharks: S === 1 || S === 2 }); if (S === 0) { const t = this.lurker.update(dt, this.bed, B.level, this.calm ? { ...seen, safe: true } : seen, 46), k = this.lurker; if (t === 'bite' || alive && k.mood === 'snap' && !this.hidden && !seen.safe && near(k.body.mouth, me) < 15) { k.mood = 'search'; k.timer = 2; k.off = (14 + 14 * Math.min(4, life.falls)) * mode.peace; life.die(); this.news.push('dead'); } else if (t && alive) this.news.push(t); this.lurker.body.y = this.bed(this.lurker.body.x, this.lurker.body.z) + 5; }
    if (alive) this.bitten(); if (!alive) return; if (S === 0) this.under(dt, h); else if (S === 1) this.river(dt, h); else if (S === 2) this.pin(dt, h); else this.start(dt, h);
    if (!life.adult && life.grow()) { this.news.push('grown'); B.goal = [JOINED, JOINED, PARTED, LAST][life.stage]; B.rate = 4; this.begun(); }
  }
  /** A new size begins elsewhere, where that size finds its food. */ private begun(): void { const food = this.life.food; this.begin(); this.life.food = food; this.news.push('grown'); if (this.stage === 2) this.news.push('parted'); if (this.stage === 3) this.news.push('drying'); }

  private move(dt: number, h: Wish): void {
    const { me } = this, L = me.L, S = this.stage, hard = Math.min(1, Math.hypot(h.x, h.z)), want = hard > 0.1 ? Math.atan2(h.x, h.z) : me.yaw, need = wrapAngle(want - me.yaw); me.depth = this.basin.depth(me.x, me.z); me.snap = Math.max(0, me.snap - dt); me.adrift = Math.max(0, me.adrift - dt);
    me.flat = damp(me.flat, h.hold && me.up < 0 ? 1 : 0, 9, dt); me.sunk = S === 0 ? clamp(me.sunk + dt * (h.hold && hard < 0.1 && me.speed < L * 0.4 ? 1.7 : -3)) : 0; if (me.sunk > 0.6) this.once('sunk'); const run = h.run && hard > 0.1 && me.flat < 0.5 && me.stamina > 0.05; me.stamina = clamp(me.stamina + dt * (run ? -1 / 2.6 : 1 / 5));
    const quick = lerp(1.5, 0.72, smooth(13, 90, L)), full = L * quick * (run ? 2.3 : 1) * lerp(1, 0.42, me.flat) * (1 - me.sunk), rate = lerp(4.5, 2.6, smooth(13, 110, L)) * (this.pinned ? 0.6 : 1); me.turn = damp(me.turn, hard > 0.1 ? clamp(need * 5, -rate, rate) : 0, 10, dt); me.yaw = wrapAngle(me.yaw + me.turn * dt); me.speed = damp(me.speed, full * hard * (Math.abs(need) > 1.5 ? 0.3 : 1), 6, dt);
    if (me.up >= 0) { me.up += dt; if (me.up > THROW) { me.up = -1; } } me.high = me.up >= 0 ? Math.sin(Math.PI * clamp(me.up / (TOP * 2))) * L * (S === 0 ? 0.95 : 0.8) : Math.max(0, me.high - dt * L * 2);
    const c = this.current(me.x, me.z), loose = me.up >= 0 ? 1.15 : lerp(hard > 0.1 ? 0.55 : 0.85, 0, smooth(0.35, 0.75, me.flat)); if (c * loose > 30 && me.flat < 0.2) this.once('swept'); const to = (x: number, z: number) => { if (this.basin.level - this.bed(x, z) > L * 0.1) { me.x = x; me.z = z; return true; } return false; };
    const x = me.x + Math.sin(me.yaw) * me.speed * dt, z = me.z + Math.cos(me.yaw) * me.speed * dt + c * loose * dt; if (!to(x, z) && !to(x, me.z) && !to(me.x, z)) me.speed *= 0.5; me.z = clamp(me.z, -2700, 2700); if (S === 0) { const d = near(me, CALMER); if (d > 420) { me.x = lerp(CALMER.x, me.x, 420 / d); me.z = lerp(CALMER.z, me.z, 420 / d); } }
    if (S === 1 && me.z > POOLS[1].z + 920) me.z = POOLS[1].z + 920; // a sunken trunk holds it there
    for (const o of this.basin.eryops) { const d = near(me, o), room = o.L * 0.15 + L * 0.2; if (d < room && d > 1) { me.x += ((me.x - o.x) / d) * (room - d); me.z += ((me.z - o.z) / d) * (room - d); } } me.y = this.bed(me.x, me.z) + L * 0.05 * (1 - me.sunk * 1.3) + Math.min(me.high, Math.max(0, me.depth - L * 0.12));
  }
  private bitten(): void {
    const { life, me } = this; for (const t of this.basin.told) { if (t.who !== 'orthacanthus') continue; if (t.what !== 'bite') { if (t.what === 'seen' || t.what === 'aims' || t.what === 'lost') this.news.push(t.what === 'seen' ? 'shark' : t.what === 'aims' ? 'sharkaims' : 'lost'); continue; }
      const s = this.basin.sharks.filter((q) => q.bit && !q.prey).sort((a, b) => near(a, me) - near(b, me))[0]; if (this.stage === 2 && s && Math.abs(wrapAngle(Math.atan2(s.x - me.x, s.z - me.z) - me.yaw)) < 0.62) { this.turned++; this.news.push('turned'); s.timer = 0; s.off = 7 * mode.peace; s.speed *= -0.25; continue; } const b = life.bite(); if (b !== 'safe') this.news.push(b === 'dead' ? 'sharkdead' : 'sharkbite'); }
  }
  /** Young: the food hops up and sinks again. Whoever lies below it has only to wait for it to come down. */
  private under(dt: number, h: Wish): void {
    const { me, life } = this, L = me.L, m = this.mouth, loud = me.up >= 0 ? 0 : me.speed < 1 ? 0 : lerp(3, 62, smooth(L * 0.7, L * 1.6, me.speed)) * lerp(1, mode.sight, 0.5) * lerp(1, 0.38, smooth(8, 20, this.spooks)); if (h.bite && me.up < 0 && me.snap <= 0 && me.sunk < 0.3) { me.up = 0; me.snap = 0.8; this.hold = 1; }
    for (const q of this.mites) {
      if (q.gone > 0) { if ((q.gone -= dt) <= 0) this.mite(q); continue; } q.phase += dt * q.rate; const t = q.phase % 3, D = this.basin.depth(q.x, q.z), d = near(q, m); q.high = (t < 0.5 ? smooth(0, 0.5, t) : 1 - smooth(0.5, 2.5, t)) * clamp(D * 0.55, 10, 26) + 1.5; q.yaw += dt * 0.7 * Math.sin(q.phase * 3);
      if (D < 11) { q.yaw = Math.atan2(CALMER.x - q.x, CALMER.z - q.z); q.x += Math.sin(q.yaw) * 26 * dt; q.z += Math.cos(q.yaw) * 26 * dt; } if (t < 0.5) { q.x += Math.sin(q.yaw) * 11 * dt; q.z += Math.cos(q.yaw) * 11 * dt; } if (d < loud && q.rate < 2) { if (++this.spooks === 9) this.news.push('rushing'); q.rate = 2.4; q.yaw = Math.atan2(q.x - me.x, q.z - me.z); this.once('scared'); } if (q.rate > 2) { q.x += Math.sin(q.yaw) * 30 * dt; q.z += Math.cos(q.yaw) * 30 * dt; if (d > 48) q.rate = 0.9;  if (near(q, CALMER) > 330) q.yaw = Math.atan2(CALMER.x - q.x, CALMER.z - q.z) + 0.8 * Math.sin(q.phase); }
      if (this.hold > 0 && me.up > 0.08 && me.up < TOP * 1.5 && d < L * 0.5 && Math.abs(q.high - me.high - 1) < L * 0.5) { this.hold = 0; q.gone = 5 + 6 * this.rand(); this.spooks = Math.max(4 * Math.min(4, life.falls), this.spooks - 5); life.eat(); this.news.push('caught'); }
    } if (this.hold > 0 && me.up < 0) { this.hold = 0; this.news.push('missed'); }
  }
  /** Something hops or drifts within reach of a throw that starts now. */
  get ripe(): boolean {
    const { me } = this, m = this.mouth, L = me.L; if (me.up >= 0) return false; if (this.stage === 0) return this.mites.some((q) => q.gone <= 0 && near(q, m) < L * 0.45 && q.high < L * 1.15 && q.high > 1 && q.phase % 3 > 0.9); if (this.stage === 1) return this.drift.some((q) => { const a = this.meets(q); return q.gone <= 0 && Math.hypot(a.x - m.x, a.z - m.z) < L * 0.36; }); return false;
  }
  /** Where that one and the thrown-up player will be, seen from the mouth, when the head is highest. */ private meets(q: Roamer): Spot { const c = this.current(this.me.x, this.me.z) * 1.15 * TOP, v = this.current(q.x, q.z) * TOP; return { x: q.x, z: q.z + v - c }; }
  /** Half grown: pressed flat, the current holds it down; with its head tipped up, the same current throws it up. */
  private river(dt: number, h: Wish): void {
    const { me, life } = this, L = me.L, m = this.mouth; if (h.bite && me.up < 0 && me.snap <= 0) { me.up = 0; me.snap = 1; this.hold = 1; this.once('lifted'); }
    for (const q of this.drift) { if (q.gone > 0) { if ((q.gone -= dt) <= 0) this.send(q, 560 + 260 * this.rand()); continue; } const c = this.current(q.x, q.z); q.seed += dt; q.x = damp(q.x, middle(q.z) + this.lane + 46 * Math.sin(q.seed * 0.9), 0.8, dt); q.z += Math.max(c, 16) * dt; q.speed = L * 0.3; q.turn = 0.5 * Math.cos(q.seed * 1.7); q.yaw = 0.7 * Math.sin(q.seed * 1.7); const D = this.basin.depth(q.x, q.z); q.y = this.bed(q.x, q.z) + Math.min(D * 0.75, L * 0.78); q.afloat = true;
      if (this.hold > 0 && me.up > TOP * 0.55 && me.up < TOP * 1.5 && Math.hypot(q.x - m.x, q.z - m.z) < L * 0.46) { this.hold = 0; q.gone = 3; life.eat(); this.missed = 0; this.news.push('caught'); this.lane = clamp(this.lane + (this.rand() < 0.5 ? -1 : 1) * (95 + 60 * this.rand()), -210, 210); } else if (q.z > me.z + 260) this.send(q, 560 + 380 * this.rand()); }
    if (this.hold > 0 && me.up < 0) { this.hold = 0; this.missed++; this.news.push('missed'); }
  }
  /** Nearly grown: bubbles show who lies in the mud. Its broad head holds them down; its horns hold off the sharks. */
  private pin(dt: number, h: Wish): void {
    const { me, life } = this, m = this.mouth; for (const b of this.buried) { if (b.gone > 0) { if ((b.gone -= dt) <= 0) this.bury(b); continue; } b.next -= dt; const d = near(b, m); if (d < 120) this.once('found'); if (d < me.L * 0.5 && me.flat < 0.3 && b !== this.pinned && (b.out += dt) > 2.2) { b.gone = 12; this.news.push('bolted'); } }
    { const busy = this.facing ? B_(this).find((s) => !s.prey && s.mood !== 'cruise') : null; if (busy) for (const s of B_(this)) if (s !== busy) s.off = Math.max(s.off, 3); } // they come one at a time
    const b = this.pinned ?? this.buried.find((q) => q.gone <= 0 && near(q, m) < me.L * 0.34); if (b && h.hold && near(b, m) < me.L * 0.5) { if (this.pinned !== b) { this.pinned = b; this.hold = 0; } const was = this.hold; this.hold += dt; if (was < HELD && this.hold >= HELD) this.news.push('pinned'); } else if (this.pinned) { if (this.pinned.gone <= 0 && this.hold > 0.25) { this.pinned.gone = 9; this.news.push('bolted'); } this.pinned = null; this.hold = 0; }
    if (h.bite && me.snap <= 0) { me.snap = 0.6; if (this.pinned && this.hold >= HELD) { this.pinned.gone = 1e9; life.eat(); this.news.push('caught'); for (const s of B_(this)) s.off = Math.min(s.off, 0.6); this.bury(this.pinned); this.pinned = null; this.hold = 0; } else this.news.push('nothing'); }
  }
  get held(): number { return this.pinned ? clamp(this.hold / HELD) : 0; }
  /** The shark that is a danger now, for whoever wants to turn to it. */ get facing(): { way: number; off: number; near: number; aims: boolean } | null { const { me } = this, s = this.basin.sharks.filter((q) => !q.prey && (q.mood === 'hunt' || q.mood === 'aim' || q.mood === 'rush')).sort((a, b) => near(a, me) - near(b, me))[0]; if (!s) return null; const way = Math.atan2(s.x - me.x, s.z - me.z); return { way, off: Math.abs(wrapAngle(way - me.yaw)), near: near(s, me), aims: s.mood !== 'hunt' }; }
  target(): Spot | null { const { me } = this, S = this.stage, by = <T extends Spot & { gone: number }>(l: T[]) => l.filter((q) => q.gone <= 0).sort((a, b) => near(a, me) - near(b, me))[0] ?? null; if (S === 0) return by(this.mites.filter((q) => near(q, CALMER) < 400)); if (S === 1) { const q = this.drift.filter((d) => d.gone <= 0 && d.z < me.z).sort((a, b) => b.z - a.z)[0]; return q ? { x: q.x, z: me.z } : null; } return S === 2 ? by(this.buried) : null; }

  /** Grown: any soft place beside the last water will do. Keep the key down to begin. */
  private start(dt: number, h: Wish): void { const { me } = this; if (this.life.legacy || !h.hold || me.speed > me.L * 0.5 || me.depth > 75) { this.hold = 0; return; } this.hold += dt; if (this.hold < 0.8) return; this.burrow = { deep: 0.06, dry: 0, air: 1, time: 0, x: me.x, z: me.z, rain: 0, out: 0, bitten: 0, torn: 0 }; this.hold = 0; this.basin.goal = -152; this.basin.rate = 1.9; this.news.push('dug'); }
  /** In the burrow: down after the sinking damp, up for air, and without a sound while somebody listens above. */
  private sit(dt: number, h: Wish, on: boolean): void {
    const { me, life, basin: B } = this, b = this.burrow!, A = B.adults[0], a = A.body; A.mood = this.visit ? 'feed' : A.mood === 'feed' ? 'roam' : A.mood; B.update(dt, { ...me, hidden: true, safe: true }, {}); me.speed = me.turn = 0; me.depth = B.depth(b.x, b.z); me.snap = Math.max(0, me.snap - dt); me.flat = 1; me.x = b.x; me.z = b.z; me.y = this.bed(b.x, b.z) - me.L * (0.04 + 0.5 * b.deep); for (const o of [...B.swimmers, ...B.sharks]) { const d = near(o, b), p = POOLS[0], e = near(o, p) || 1, k = Math.min(1, dt * 2) * (d < 210 ? 210 - d : B.depth(o.x, o.z) < o.L * 0.16 ? 60 : 0); o.x += ((p.x - o.x) / e) * k; o.z += ((p.z - o.z) / e) * k; } if (!on) return; b.time += dt; const wet = b.rain > 0;
    b.dry = wet ? Math.max(0, b.dry - dt * 0.12) : clamp(b.time / DRIES) * 0.92 - 0.06; const digs = h.hold && b.air > 0 && !wet, hard = smooth(0.02, 0.16, b.dry - b.deep);
    if (digs) { b.deep = Math.min(1, b.deep + dt * 0.055 * lerp(1, 0.25, hard) * lerp(1.25, 0.8, b.deep)); b.air -= dt / lerp(7.5, 4.6, b.deep); if (hard > 0.5) this.once('hard'); if (b.air <= 0.25) this.once('air'); } else b.air = Math.min(1, b.air + dt / 3); if (b.air <= 0) { this.news.push('choked'); b.air = 0.3; b.deep = Math.max(0.05, b.deep - 0.15); }
    // Dry mud draws the water out of its skin.
    if (b.dry - b.deep > 0.17) { b.bitten += dt; if (b.bitten > 5) { b.bitten = 0; const r = life.bite(); if (r === 'dead') this.news.push('baked'); else this.news.push('hard'); } } else b.bitten = Math.max(0, b.bitten - dt);
    if (!this.visit && !wet && (this.next -= dt) <= 0 && this.visits < 3) { const w = this.rand() * 6.28; this.visits++; this.visit = { mood: 'comes', timer: 14, from: { x: b.x + Math.sin(w) * 900, z: b.z + Math.cos(w) * 900 }, heard: 0 }; a.x = this.visit.from.x; a.z = this.visit.from.z; a.yaw = w + Math.PI; this.news.push('steps'); }
    const V = this.visit; if (V) {
      const d = near(a, b); V.timer -= dt; a.ease(dt); const dug = (fast: number, to: Spot) => { a.yaw += wrapAngle(Math.atan2(to.x - a.x, to.z - a.z) - a.yaw) * Math.min(1, dt * 2.4); a.speed = damp(a.speed, fast, 4, dt); a.x += Math.sin(a.yaw) * a.speed * dt; a.z += Math.cos(a.yaw) * a.speed * dt; a.y = this.bed(a.x, a.z); a.afloat = false; };
      if (digs && d < 620 && V.mood !== 'digs' && V.mood !== 'goes') { V.heard += (dt * (V.mood === 'listens' ? 2.4 : 0.8 + b.deep * -0.35)) / mode.warn; if (V.heard > 0.45) this.once('heard'); }
      if (V.mood === 'comes') { dug(118, V.heard > 1 ? b : { x: b.x + 190, z: b.z + 60 }); if (d < (V.heard > 1 ? 190 : 240)) { V.mood = V.heard > 1 ? 'digs' : 'listens'; V.timer = V.mood === 'digs' ? 2.1 : 5 + 1.5 * this.rand(); if (V.mood === 'digs') this.news.push('sniffed'); else this.once('sniffed'); } else if (V.timer <= 0) { V.mood = 'goes'; V.timer = 9; } }
      else if (V.mood === 'listens') { dug(0, b); a.nod = -0.9; a.look = 0.5 * Math.sin(V.timer * 1.6); if (V.heard > 1) { V.mood = 'digs'; V.timer = 2.1; this.news.push('sniffed'); } else if (V.timer <= 0) { V.mood = 'goes'; V.timer = 9; } }
      else if (V.mood === 'digs') { dug(d > 165 ? 70 : 0, b); a.dig = 1; a.nod = -1; if (V.timer <= 0) { V.mood = 'goes'; V.timer = 9; if (b.deep < SAFE) { if (++b.torn > 1) { life.die(); this.news.push('dead'); } else { life.bite(); this.news.push('hurt'); } a.jaw = 1; b.deep = Math.max(0.05, b.deep - 0.06); } else this.news.push('clawed'); } }
      else { dug(112, V.from); if (V.timer <= 0) { this.visit = null; this.next = 7 + 4 * this.rand(); A.mood = 'roam'; } }
    }
    // The rain drums on the hard mud. Whoever breaks out before it has soaked in finds no water.
    if (b.time > DRIES && !this.visit && !wet) { b.rain = 0.001; B.rate = 7; B.goal = LAST; this.news.push('drums'); } if (wet) { b.rain = Math.min(1, b.rain + dt / 9); b.air = Math.min(1, b.air + dt); if (b.rain >= 1) this.once('rain'); }
    if (h.bite && me.snap <= 0) { me.snap = 0.35; if (b.rain >= 1) { b.out += 1 / 6; this.news.push('out'); if (b.out >= 1) { this.burrow = null; life.legacy = 1; B.goal = LAST + 46; this.news.push('done'); } } else this.once('early'); }
  }
}
const B_ = (d: Diplocaulus) => d.basin.sharks.filter((s) => s.pool === 0);
