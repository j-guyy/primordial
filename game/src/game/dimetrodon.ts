import { makeRoom } from './ground-contact.ts';
import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import { Basin, near, Roamer, type Me, type Shark, type Spot } from './basin.ts';
import type { Life, Stage } from './life.ts';
import { mode } from './mode.ts';
import { bounded, CLUMPS, cover, FLOODED, half, LAST, middle, PARTED, POOLS, redbed, shallows, type Bed } from './redbed.ts';

/**
 * The life of Dimetrodon at the last pool. A hatchling hunts insects under cover of the heavy steps of its elders. Half grown, it follows footprints over the mud and
 * pulls out whoever has dug in at their end. Nearly grown, it bites, lets go and follows. Grown, it stands in the flood and takes sharks as they pass.
 * No graphics here.
 */
export const DIMETRODON_STAGES: Stage[] = [{ name: 'Hatchling', length: 30, food: 7 }, { name: 'Half grown', length: 125, food: 4 }, { name: 'Nearly grown', length: 210, food: 3 }, { name: 'Grown', length: 310, food: 0 }];
/** Sharks to be taken in the flood. */ export const CATCHES = 5;
/** What the player asks for in one moment: a way to go in the world, and the two things it can do. `bite` is true only when the key goes down. */
export interface Wish { x: number; z: number; run: boolean; hold: boolean; bite: boolean }
export const STILL: Wish = { x: 0, z: 0, run: false, hold: false, bite: false };
/** How fast it walks and runs, in lengths a second: small ones are quick for their size. */
export const walking = (L: number): number => lerp(1.25, 0.46, smooth(30, 300, L)), running = (L: number): number => walking(L) * lerp(2.15, 1.95, smooth(30, 300, L));

/** An insect of the thicket. */
export interface Bug { x: number; z: number; y: number; yaw: number; speed: number; L: number; mood: 'feed' | 'flee' | 'hide'; timer: number; gone: number; goal: Spot }
/** Somebody that has dug itself into the mud, with the tracks that lead to it. An old one is empty. */
export interface Den { x: number; z: number; L: number; kind: 'diplocaulus' | 'trimerorhachis'; fresh: boolean; trail: { x: number; z: number; yaw: number }[]; /** How far it is dug out, and how far pulled out. */ bare: number; out: number; /** 1 when the teeth are about to slip. */ strain: number; state: 'shut' | 'bare' | 'held' | 'taken' | 'empty'; /** It fights, rather than lies slack. */ fights: boolean; timer: number; known: boolean }
/** A drop of blood on the mud. */ export interface Drop { x: number; z: number; age: number }
export type Say = 'shaking' | 'caught' | 'missed' | 'bolted' | 'grown' | 'sinks' | 'parted' | 'closing' | 'seen' | 'aims' | 'hurt' | 'dead' | 'miss' | 'lost' | 'shark' | 'sharkaims' | 'sharkbite' | 'sharkdead' | 'sniff' | 'empty' | 'bared' | 'held' | 'slipping' | 'slack' | 'slipped' | 'out' | 'stolen' | 'bitten' | 'front' | 'turns' | 'pressed' | 'weak' | 'fell' | 'swam' | 'rival' | 'sideon' | 'won' | 'robbed' | 'rain' | 'flood' | 'swept' | 'snatched' | 'spine' | 'tail' | 'empty snap' | 'done' | 'meal';

/** Whom a nearly grown one has bitten, and what that one does about it. */
export interface Hunt { prey: Roamer; bites: number; mood: 'turns' | 'flees' | 'weak'; timer: number; /** How long it has been followed too closely. */ press: number; /** Seconds until it tires, kept while it turns. */ wind: number }
/** A shark that the flood carries past. `s` is how far along its body the mouth is, 0.5 at the snout. */
export interface Runner { shark: Shark; pass: number; told: boolean }

export class Dimetrodon {
  readonly basin: Basin; readonly life: Life; readonly news: Say[] = []; readonly me = { x: 0, y: 0, z: 0, yaw: 0, L: 30, speed: 0, turn: 0, stamina: 1, running: false, leap: 0, snap: 0, low: 0, back: false, depth: 0 }; readonly bed: Bed; bugs: Bug[] = []; dens: Den[] = []; drops: Drop[] = []; hunt: Hunt | null = null; /** What lies dead and is mine, until a rival takes it. */ kill: { prey: Roamer; left: number; rival: number; side: number; safe: boolean } | null = null; rival: Roamer | null = null; runners: Runner[] = []; held: Den | null = null; hidden = false; /** How strongly the ground shakes, 0 to 1. */ quake = 0; taken = 0; calm = false; /** How strong the flood runs, 0 to 1. */ flow = 0; /** How well a den is smelled here, 0 to 1. */ scent = 0; adrift = 0; private wait = 0; private next = 0; private rand: () => number; /** Kills made and kills lost to a rival. */ private kills = 0; private robbed = 0; private way = 0; private told = 0; private surge = 0; /** How often its teeth slipped since it last pulled one out. After a few times, the next one tires sooner. */ slips = 0;
  constructor(life: Life, bed: Bed = redbed, seed = 1) { this.life = life; this.bed = bed; this.basin = new Basin(bed, 279 + seed); this.rand = rng(309 + seed); }
  get stage(): number { return this.life.stage; }
  get mouth(): Spot { const m = this.me; return { x: m.x + Math.sin(m.yaw) * m.L * 0.47, z: m.z + Math.cos(m.yaw) * m.L * 0.47 }; }
  begin(): void {
    const { life, me } = this; life.restart(); this.news.length = 0; const S = life.stage, at = S === 0 ? { x: CLUMPS[2].x + 10, z: CLUMPS[2].z + 6, yaw: 1.2 } : S === 1 ? { ...this.bankside(-520, -1), yaw: 1.4 } : S === 2 ? { ...this.bankside(600, -1), yaw: 1.5 } : { ...this.bankside(120, -1), yaw: 1.57 };
    Object.assign(me, { ...at, y: this.bed(at.x, at.z), L: life.now.length, speed: 0, turn: 0, stamina: 1, running: false, leap: 0, snap: 0, low: 0, back: false }); this.basin.season(S); this.hunt = null; this.kill = null; this.rival = null; this.held = null; this.runners = []; this.drops = []; this.flow = 0; this.taken = 0; this.adrift = 0; this.surge = 0; this.stock(); if (S === 3) { this.wait = 9; this.news.push('rain'); }
  }
  private bankside(z: number, side: 1 | -1): Spot { return { x: middle(z) + side * (half(z) - 130), z }; }
  /** What there is to eat at this size. */
  private stock(): void {
    const S = this.life.stage, r = this.rand; this.bugs = []; this.dens = []; if (S === 0) for (let i = 0; i < 18; i++) this.bugs.push(this.hatch({ x: 0, z: 0, y: 0, yaw: 0, speed: 0, L: 4 + r() * 2.2, mood: 'feed', timer: r() * 4, gone: 0, goal: { x: 0, z: 0 } }, i));
    if (S === 1) { let n = 0; for (let i = 0; i < 400 && n < 11; i++) { const p = POOLS[i % 3], a = r() * 6.28, d = p.r * (1.15 + r() * 0.75), x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d * p.long, h = this.bed(x, z); if (Math.abs(x - middle(z)) > half(z) - 120 || h < PARTED + 6 || h > 52 || this.dens.some((q) => near(q, { x, z }) < 330)) continue; this.dens.push(this.den(x, z, p, n % 3 !== 2, n++)); } }
  }
  private den(x: number, z: number, p: { x: number; z: number }, fresh: boolean, n: number): Den {
    // From the water to the hole, in a wandering line.
    const trail: Den['trail'] = [], far = Math.hypot(x - p.x, z - p.z); let t = 1; while (t > 0.05 && PARTED - this.bed(lerp(p.x, x, t), lerp(p.z, z, t)) < 3) t -= 20 / far; const nx = (z - p.z) / far, nz = -(x - p.x) / far, bow = (n % 2 ? 1 : -1) * (40 + 50 * this.rand()), at = (k: number) => { const u = lerp(t, 1, k), b = bow * Math.sin(Math.PI * k) + 16 * Math.sin(k * 11 + n) * Math.sin(Math.PI * k); return { x: lerp(p.x, x, u) + nx * b, z: lerp(p.z, z, u) + nz * b }; }, many = Math.max(8, Math.round((far * (1 - t)) / 17));
    for (let i = 0; i <= many; i++) { const a = at(i / many), b = at((i + 1) / many), c = at((i - 1) / many); trail.push({ ...a, yaw: Math.atan2(b.x - c.x, b.z - c.z) }); } return { x, z, L: n % 2 ? 72 : 108, kind: n % 2 ? 'trimerorhachis' : 'diplocaulus', fresh, trail, bare: 0, out: 0, strain: 0, state: fresh ? 'shut' : 'empty', fights: false, timer: 0, known: false };
  }
  private hatch(b: Bug, i = Math.floor(this.rand() * 99)): Bug { const low = CLUMPS.filter((c) => c.tall < 75), c = low[(i * 7 + 3) % low.length], a = this.rand() * 6.28, d = c.r * (0.5 + 0.9 * this.rand()); b.x = c.x + Math.sin(a) * d; b.z = c.z + Math.cos(a) * d; b.y = this.bed(b.x, b.z); b.goal = { x: b.x, z: b.z }; b.mood = 'feed'; b.gone = 0; return b; }

  update(dt: number, h: Wish, playing = true): void {
    const { me, life, basin: B } = this; B.calm = this.calm; me.L = life.length; if (playing) life.update(dt); const alive = life.alive && playing, S = this.stage; this.walk(dt, alive ? h : STILL);
    const c = cover(me.x, me.z, me.L), quiet = me.speed < me.L * 0.75; this.hidden = !!c && quiet; const seen: Me = { x: me.x, y: me.y, z: me.z, yaw: me.yaw, L: me.L, speed: me.speed, hidden: this.hidden, safe: !life.alive || life.grace > 0 || !playing };
    B.update(dt, seen, S === 0 ? { adults: 100, sharks: true, lizard: true } : S === 1 ? { adults: 232, sharks: true } : {});
    if (S === 0) { const big = B.adults[0], d = near(big.body, me), step = big.beat ? smooth(900, 250, d) : 0; this.quake = Math.max(step, this.quake - dt * 1.15); if (step > 0.35 && this.told < 1) { this.told = 1; this.news.push('shaking'); } } else this.quake = Math.max(0, this.quake - dt);
    if (alive) this.threats(); for (const d of this.drops) d.age += dt; this.drops = this.drops.filter((d) => d.age < 70); if (!alive) { this.lead(dt); return; }
    if (S === 0) this.insects(dt, h); else if (S === 1) this.digging(dt, h); else if (S === 2) this.follow(dt, h); else this.stand(dt, h); this.lead(dt);
    if (!life.adult && life.grow()) { this.news.push('grown', 'sinks'); const s = life.stage; B.goal = s === 1 ? PARTED : LAST; B.rate = s === 1 ? 4.5 : 6.5; this.stock(); this.held = null; if (life.adult) { this.wait = 14; this.news.push('rain'); } for (const a of B.adults) { a.off = 16; if (a.after) a.mood = 'roam'; } } if (B.goal === PARTED && B.level - PARTED < 9 && this.way < 1) { this.way = 1; this.news.push('parted'); }
  }
  private walk(dt: number, h: Wish): void {
    const { me } = this, L = me.L, D = (me.depth = this.basin.depth(me.x, me.z)), hard = Math.min(1, Math.hypot(h.x, h.z)), want = hard > 0.1 ? Math.atan2(h.x, h.z) : me.yaw, tug = this.held, need = wrapAngle(want - me.yaw); me.snap = Math.max(0, me.snap - dt); me.leap = Math.max(0, me.leap - dt); this.adrift = Math.max(0, this.adrift - dt);
    if (tug) { me.back = true; me.yaw += wrapAngle(Math.atan2(tug.x - me.x, tug.z - me.z) - me.yaw) * Math.min(1, dt * 6); me.turn = 0; const r = tug.L * 0.42 * tug.out + L * 0.47, x = tug.x - Math.sin(me.yaw) * r, z = tug.z - Math.cos(me.yaw) * r, was = { x: me.x, z: me.z }; me.x = damp(me.x, x, 9, dt); me.z = damp(me.z, z, 9, dt); me.speed = Math.hypot(me.x - was.x, me.z - was.z) / Math.max(dt, 1e-4); me.y = this.bed(me.x, me.z); return; } // After a bite it backs away without turning its face from the one it bit.
    const away = this.hunt?.mood === 'turns' && hard > 0.1 && Math.abs(need) > 1.7; me.back = away;
    const low = (me.low = damp(me.low, h.hold && this.stage !== 1 ? 1 : 0, 8, dt)), run = (me.running = h.run && hard > 0.1 && low < 0.5 && me.stamina > (me.running ? 0 : 0.2)); me.stamina = clamp(me.stamina + dt * (run ? -1 / lerp(3.2, 5.5, smooth(30, 200, L)) : 1 / 4.5));
    const wade = lerp(1, 0.42, smooth(L * 0.05, L * 0.2, D)), stand = this.stage === 3 && low > 0.5, full = L * (run ? running(L) : walking(L)) * lerp(1, this.stage === 3 ? 0.16 : 0.3, low) * wade, rate = lerp(4.2, 2, smooth(30, 300, L)) * (stand ? 0.8 : 1); me.turn = damp(me.turn, hard > 0.1 && !away ? clamp(need * 5, -rate, rate) : 0, 10, dt); me.yaw = wrapAngle(me.yaw + me.turn * dt); me.speed = damp(me.speed, away ? L * 0.85 * hard : full * hard * (Math.abs(need) > 1.5 ? 0.35 : 1), 7, dt);
    let v = away ? -me.speed : me.speed; if (me.leap > 0) v = L * 5.2; if (me.snap > 0.34 && this.stage) v += L * 0.45; const nx = me.x + Math.sin(me.yaw) * v * dt, nz = me.z + Math.cos(me.yaw) * v * dt, most = L * (this.stage === 3 ? 0.3 : 0.2), deep = this.basin.level - this.bed(nx, nz); if (deep < most || deep < D) { me.x = nx; me.z = nz; } else me.speed *= 0.5;
    // A flood that reaches its belly carries it off, unless it has planted its feet.
    if (this.flow > 0.05) { const push = this.flow * smooth(L * 0.045, L * 0.19, D) * (stand ? 0.05 : 1); me.z += push * 120 * dt; if (D > L * (stand ? 0.215 : 0.17) && this.adrift <= 0) { this.adrift = 1.7; this.news.push('swept'); } if (this.adrift > 0) { me.z += 190 * dt; const m = middle(me.z); me.x += Math.sign(me.x - m || 1) * 150 * dt; } }
    for (const c of CLUMPS) if (c.tall < L * 0.34 || L > 150) { const d = near(me, c), room = c.r * (L > 150 ? 0.55 : 0); if (d < room && d > 1) { me.x += ((me.x - c.x) / d) * (room - d); me.z += ((me.z - c.z) / d) * (room - d); } } for (const o of [...this.basin.adults.map((a) => a.body), ...this.basin.eryops, this.basin.grazer, this.basin.lizard.body]) { if (o.gone > 0) continue; if (o.harm < 1) makeRoom(me, o, true);
      else { const d = near(me, o), room = o.L * 0.12 + L * 0.14; if (d < room && d > 1) { me.x += ((me.x - o.x) / d) * (room - d); me.z += ((me.z - o.z) / d) * (room - d); } }
    }
    bounded(me); me.y = this.bed(me.x, me.z);
  }
  private threats(): void {
    const { life, me } = this, B = this.basin; for (const t of B.told) { const shark = t.who === 'orthacanthus'; if (t.what === 'bite') { if (this.held) { this.held.state = 'bare'; this.held = null; } const b = this.stage ? life.bite() : (life.die(), 'dead'); if (b !== 'safe') { this.news.push(shark ? (b === 'dead' ? 'sharkdead' : 'sharkbite') : b as Say); me.speed = 0; } } else if (t.what === 'seen') this.news.push(shark ? 'shark' : 'seen'); else if (t.what === 'aims') this.news.push(shark ? 'sharkaims' : 'aims'); else this.news.push(t.what as Say); }
  }
  /** A hatchling: it creeps, or uses the moment in which a giant's step drowns its own, and leaps. */
  private insects(dt: number, h: Wish): void {
    const { me, life } = this, L = me.L; if (h.bite && me.leap <= 0 && me.snap <= 0) { me.leap = 0.26; me.snap = 0.6; this.surge = 1; } const m = this.mouth;
    for (const b of this.bugs) {
      if (b.gone > 0) { if ((b.gone -= dt) <= 0) { this.hatch(b); if (near(b, me) < 150) b.gone = 3; } continue; } const d = near(b, me); b.timer -= dt;
      // It feels steps through the ground: fast ones from far, creeping ones from close by, and none at all while the ground shakes.
      const felt = (me.leap > 0 ? 0 : me.speed < 2 ? 4 : lerp(16, 92, smooth(L * 0.25, L * 1.4, me.speed)) * lerp(1, 0.62, me.low)) * (1 - 0.8 * smooth(0.15, 0.5, this.quake)) * lerp(1, mode.sight, 0.5);
      if (b.mood !== 'flee' && d < felt) { b.mood = 'flee'; b.timer = 1.1 + 0.5 * this.rand(); const c = CLUMPS.filter((q) => q.tall < 75 && near(q, me) > 70).sort((p, q) => near(p, b) - near(q, b))[0]; b.goal = c ? { x: c.x + (this.rand() - 0.5) * c.r, z: c.z + (this.rand() - 0.5) * c.r } : { x: b.x * 2 - me.x, z: b.z * 2 - me.z }; if (d < 60) this.news.push('bolted'); }
      let fast = 0, want = b.yaw; if (b.mood === 'flee') { fast = 128; want = Math.atan2(b.goal.x - b.x, b.goal.z - b.z); if (near(b, b.goal) < 8 || b.timer <= 0) { b.mood = 'hide'; b.timer = 4; } } else if (b.mood === 'hide') { if (b.timer <= 0) b.mood = 'feed'; } else if (this.quake > 0.25) fast = 0; else { if (b.timer <= 0) { b.timer = 2 + 3 * this.rand(); const a = this.rand() * 6.28, r = 10 + 26 * this.rand(); b.goal = { x: b.x + Math.sin(a) * r, z: b.z + Math.cos(a) * r }; } if (near(b, b.goal) > 3) { fast = 9; want = Math.atan2(b.goal.x - b.x, b.goal.z - b.z); } }
      b.yaw = wrapAngle(b.yaw + clamp(wrapAngle(want - b.yaw) * 9, -11, 11) * dt); b.speed = damp(b.speed, fast, 12, dt); b.x += Math.sin(b.yaw) * b.speed * dt; b.z += Math.cos(b.yaw) * b.speed * dt; b.y = this.bed(b.x, b.z);
      if (this.surge > 0 && near(b, m) < L * 0.3 + b.L) { b.gone = 14 + 10 * this.rand(); this.surge = 0; me.leap = Math.min(me.leap, 0.05); life.eat(); this.news.push('caught'); break; }
    }
    if (this.surge > 0 && me.leap <= 0) { this.surge = 0; this.news.push('missed'); }
  }
  /** The best food to point to: for a hatchling the nearest insect, for a half-grown one the start of a fresh trail and then its end. */
  target(): Spot | null {
    const { me } = this, S = this.stage, by = <T extends Spot>(l: T[]) => [...l].sort((a, b) => near(a, me) - near(b, me))[0] ?? null; if (S === 0) return by(this.bugs.filter((b) => b.gone <= 0 && b.mood !== 'flee')); if (S === 1) { const d = by(this.dens.filter((q) => q.state !== 'taken' && !(q.state === 'empty' && q.known))); if (!d) return null; const k = d.trail.map((t, i) => ({ i, d: near(t, me) })).sort((a, b) => a.d - b.d)[0]; return near(d, me) < 150 ? d : k.d > 110 ? d.trail[Math.min(k.i, d.trail.length - 1)] : d.trail[Math.min(d.trail.length - 1, k.i + 6)]; }
    if (S === 2) return this.kill ? this.kill.prey : this.hunt ? this.hunt.prey : by(this.basin.eryops.filter((e) => e.harm < 1 && e.gone <= 0 && this.basin.depth(e.x, e.z) < e.L * 0.08)); return this.post();
  }
  private digging(dt: number, h: Wish): void {
    const { me, life } = this, m = this.mouth, d = this.held ?? [...this.dens].filter((q) => q.state !== 'taken').sort((a, b) => near(a, m) - near(b, m))[0]; if (!d) { this.stock(); return; } const r = near(d, m); this.scent = d.state === 'empty' && d.known ? 0 : smooth(330, 20, r);
    if (d.state === 'held') {
      // It clings to the mud by turns. Pulling while it fights strains the teeth, and pulling while it is slack brings it out.
      const worn = smooth(2, 6, this.slips); d.timer -= dt; if (d.timer <= 0) { d.fights = !d.fights; d.timer = d.fights ? 1.0 + 0.5 * this.rand() : (1.15 + 0.4 * this.rand()) * lerp(1, mode.warn, 0.6) * lerp(1, 1.5, worn); this.news.push(d.fights ? 'slipping' : 'slack'); } if (h.hold) { if (d.fights) { d.strain += dt / (0.95 * mode.warn * lerp(1, 1.35, worn)); d.out += dt * 0.05; } else { d.out += dt * (d.kind === 'diplocaulus' ? 0.36 : 0.46); d.strain = Math.max(0, d.strain - dt * 0.9); } } else { d.strain = Math.max(0, d.strain - dt * 1.5); d.out = Math.max(0, d.out - dt * (d.fights ? 0.09 : 0.02)); }
      if (d.strain >= 1) { d.state = 'bare'; d.bare = 0.55; d.out = 0; d.strain = 0; this.held = null; this.slips++; this.news.push('slipped'); } else if (d.out >= 1) { d.state = 'taken'; this.held = null; me.snap = 0.5; this.slips = 0; life.eat(); this.news.push('out'); for (const a of this.basin.adults) if (near(a.body, me) < 1500) a.off = Math.min(a.off, 3); } return;
    }
    if (r < me.L * 0.34 && !d.known) { if (d.state === 'empty') { d.known = h.hold && (d.bare += dt / 0.9) >= 1; if (d.known) this.news.push('empty'); } else { d.known = true; this.news.push('sniff'); } }
    if (d.state === 'shut' && r < me.L * 0.36 && h.hold) { me.speed *= Math.exp(-8 * dt); d.bare = Math.min(1, d.bare + dt / 1.5); if (d.bare >= 1) { d.state = 'bare'; this.news.push('bared'); } } if (d.state === 'bare') { if (h.hold && d.bare < 1) d.bare = Math.min(1, d.bare + dt / 1.1); if (h.bite && d.bare >= 1 && r < me.L * 0.42) { d.state = 'held'; d.fights = false; d.timer = 1.2; d.strain = 0; d.out = 0.05; this.held = d; me.snap = 0.5; this.news.push('held'); return; } } if (h.bite && me.snap <= 0) me.snap = 0.5;
  }
  /** Nearly grown: one bite, then out of the way and after it, neither so near that it turns nor so far that it gets away. */
  private follow(dt: number, h: Wish): void {
    const { me, life } = this, B = this.basin, L = me.L, m = this.mouth; if (this.kill) { this.guard(dt, h); return; } const H = this.hunt;
    if (h.bite && me.snap <= 0) {
      me.snap = 0.55; const e = B.eryops.filter((q) => q.harm < 1 && q.gone <= 0).map((q) => { const s = Math.sin(q.yaw), c = Math.cos(q.yaw), a = clamp((m.x - q.x) * s + (m.z - q.z) * c, -q.L * 0.45, q.L * 0.46); return { q, a: a / q.L, d: Math.hypot(m.x - q.x - s * a, m.z - q.z - c * a) }; }).sort((a, b) => a.d - b.d)[0];
      if (e && e.d < L * 0.13 + e.q.L * 0.12) {
        if (e.a > 0.2 && !(H?.mood === 'weak' && H.prey === e.q)) { this.news.push('front'); e.q.jaw = 1; if (life.bite() === 'dead') this.news.push('dead'); else { this.news.push('hurt'); } me.x -= Math.sin(me.yaw) * L * 0.2; me.z -= Math.cos(me.yaw) * L * 0.2; }
        else { const mine = H && H.prey === e.q ? H : (this.hunt = { prey: e.q, bites: Math.round(e.q.harm * 3), mood: 'turns', timer: 0, press: 0, wind: 13 }); if (H && H.prey !== e.q) { H.prey.mood = 'rest'; } mine.bites++; e.q.harm = mine.bites / 3; e.q.mood = 'led'; e.q.crouch = 0; mine.mood = 'turns'; mine.timer = 1.5; mine.press = 0; mine.wind = 13; if (mine.bites >= 3) { e.q.harm = 1; e.q.down = 1; e.q.speed = 0; this.news.push('fell'); this.kill = { prey: e.q, left: 1, rival: 1.5, side: 0, safe: this.kills++ % 2 === 1 || this.robbed > 1 }; this.hunt = null; } else this.news.push('bitten'); } } return;
    }
    if (!H) return; const e = H.prey, d = near(e, me) - (e.L + L) * 0.3, to = Math.atan2(me.x - e.x, me.z - e.z); e.ease(dt); H.timer -= dt;
    if (H.mood === 'turns') { e.go(dt, this.bed, B.level, to, 30, 3.6); e.jaw = 0.8; if (H.timer < 0.55 && near(e.mouth, me) < L * 0.2 + 16 && H.timer > 0.2) { H.timer = 0.15; e.jaw = 1; const b = life.bite(); if (b !== 'safe') this.news.push(b === 'dead' ? 'dead' : 'turns'); } if (H.timer <= 0) { H.mood = 'flees'; H.timer = H.wind; } }
    else { // it makes for the pool, but never past its hunter, slower the more it has lost, and turns on whoever treads on its heels
      const p = B.nearPool(e), lame = lerp(0.95, 0.5, e.harm), wet = B.depth(e.x, e.z), run = Math.atan2(p.x - e.x, p.z - e.z), fear = 1.2 * smooth(760, 200, d), aside = Math.atan2(Math.sin(run) - Math.sin(to) * fear, Math.cos(run) - Math.cos(to) * fear); const tired = clamp(1 - H.timer / 13); e.go(dt, this.bed, B.level, aside, 92 * lame * lerp(1, 0.42, tired) * (d > 320 ? 0.5 : 1), 1.6); e.nod = -0.5 * e.harm; if (this.rand() < dt * 2.4) this.drops.push({ x: e.x + (this.rand() - 0.5) * 24, z: e.z + (this.rand() - 0.5) * 24, age: 0 });
      if (d < L * 0.32 && tired < 0.55) { H.press += dt; if (H.press > 0.9) { H.press = 0; H.wind = Math.max(0, H.timer) + 1; H.mood = 'turns'; H.timer = 1.25; this.news.push('pressed'); return; } } else H.press = Math.max(0, H.press - dt); if (tired >= 0.55 && H.mood !== 'weak') { H.mood = 'weak'; this.news.push('weak'); } if (wet > e.L * 0.24) { this.news.push('swam'); e.mood = 'fish'; e.timer = 20; this.hunt = null; } else if (d > 900) { e.mood = 'rest'; this.hunt = null; this.news.push('lost'); }
    }
  }
  /** At its kill. A rival comes, and the two settle it with their sails: side-on, held still, and the smaller gives way. */
  private guard(dt: number, h: Wish): void {
    const K = this.kill!, { me, life } = this, B = this.basin, L = me.L, at = near(K.prey, this.mouth); if (!K.safe && (K.rival -= dt) <= 0 && !this.rival) { const a = B.adults[1].body; this.rival = a; B.adults[1].mood = 'feed'; const w = Math.atan2(K.prey.x - me.x, K.prey.z - me.z); a.x = K.prey.x + Math.sin(w + 0.5) * 1150; a.z = K.prey.z + Math.cos(w + 0.5) * 1150; bounded(a); this.news.push('rival'); }
    const a = this.rival; if (a) {
      const d = near(a, me), to = Math.atan2(K.prey.x - a.x, K.prey.z - a.z), gap = near(a, K.prey); a.ease(dt);
      if (K.safe) { a.go(dt, this.bed, B.level, to + Math.PI, 130, 1.8); if (gap > 1000) { B.adults[1].mood = 'roam'; B.adults[1].timer = 5; this.rival = null; } }
      else { const facing = Math.abs(wrapAngle(Math.atan2(a.x - me.x, a.z - me.z) - me.yaw)), side = Math.abs(facing - Math.PI / 2) < 0.5 && me.speed < L * 0.12 && d < 720; if (gap > 330) a.go(dt, this.bed, B.level, to, 105, 1.6); else a.go(dt, this.bed, B.level, Math.atan2(me.x - a.x, me.z - a.z) + Math.PI / 2, 0, 1.4); K.side = clamp(K.side + dt * (side ? 1 / 2.4 : -0.5)); if (side && K.side < 0.1) this.news.push('sideon'); if (K.side >= 1) { K.safe = true; this.news.push('won'); } else if (gap <= 330) { K.left -= dt / 26; if (K.left <= 0) { this.robbed++; this.news.push('robbed'); K.prey.gone = 1; this.kill = null; B.adults[1].mood = 'roam'; this.rival = null; this.revive(K.prey); return; } } }
    }
    if ((K.safe || !a) && at < L * 0.34 + K.prey.L * 0.26 && h.bite && me.snap <= 0) { me.snap = 0.55; if (!K.safe) return; this.robbed = 0; life.eat(); this.news.push('meal'); this.kill = null; this.revive(K.prey); }
  }
  /** Another one takes the place of the one that was eaten, far from here. */ private revive(e: Roamer): void { const q = [POOLS[1], POOLS[2], POOLS[3]].sort((a, b) => near(b, this.me) - near(a, this.me))[this.rand() < 0.5 ? 0 : 1], a = this.rand() * 6.28; e.harm = e.down = e.gone = 0; e.mood = 'rest'; e.timer = 8; e.home = { x: q.x + Math.sin(a) * q.r * 0.6, z: q.z + Math.cos(a) * q.r * 0.6 }; e.x = e.home.x; e.z = e.home.z; e.y = this.bed(e.x, e.z); }

  /** Where to stand in the flood: the nearest water about as deep as its wrists. */ post(): Spot | null { const m = this.me; return shallows(this.bed, this.basin.level, m, m.L * 0.105, 7); }
  /** The last part: the rain in the hills comes down the channel, and the sharks of the pools run with it. */
  private stand(dt: number, h: Wish): void {
    const { me } = this, B = this.basin, L = me.L; this.wait -= dt; if (this.life.legacy || this.taken >= CATCHES) { this.flow = Math.max(0, this.flow - dt * 0.1); return; } if (this.wait <= 0 && this.flow <= 0) { this.news.push('flood'); this.flow = 0.01; B.goal = FLOODED; B.rate = 1.35; this.next = 9; } if (this.flow > 0) this.flow = Math.min(1, this.flow + dt * 0.12);
    if (this.flow > 0.5 && (this.next -= dt) <= 0) { const wave = this.taken >= 2 && this.rand() < 0.5 ? 2 : 1; for (let k = 0; k < wave; k++) this.run(k); this.next = 5.2 + 2 * this.rand(); }
    const m = this.mouth; let hit = h.bite && me.snap <= 0; if (hit) me.snap = 0.5; let near_ = false; for (const r of this.runners) { const s = r.shark; if (s.gone > 0) continue; const a = (m.x - s.x) * Math.sin(s.yaw) + (m.z - s.z) * Math.cos(s.yaw), side = Math.abs((m.x - s.x) * Math.cos(s.yaw) - (m.z - s.z) * Math.sin(s.yaw)); r.pass = a / s.L; if (!hit || side > L * 0.125 || Math.abs(a) > s.L * 0.56) continue; near_ = true; hit = false; if (r.pass > 0.2) { this.news.push('spine'); if (this.life.wound <= 0) this.life.wound = 0.6; s.speed += 90; } else if (r.pass < -0.3) this.news.push('tail'); else { s.gone = 1e9; this.taken++; this.news.push('snatched'); if (this.taken >= CATCHES) { this.life.legacy = 1; this.news.push('done'); B.goal = B.level - 12; } } }
    if (h.bite && hit && !near_ && this.runners.some((r) => near(r.shark, m) < 320)) this.news.push('empty snap');
  }
  private run(k: number): void {
    const { me } = this, B = this.basin, L = 150 + 45 * this.rand(), m = this.mouth; // it keeps to water that carries it, as near to the player as that is
    let x = m.x + (this.rand() - 0.5) * 50 + k * 90 * Math.sign(middle(me.z) - me.x); for (let i = 0; i < 12 && B.depth(x, m.z) < L * 0.12; i++) x += 25 * Math.sign(middle(me.z) - me.x); const z = me.z - 1250 - k * 210; this.runners.push({ pass: 1, told: false, shark: { x, y: B.level - L * 0.07, z, yaw: 0, L, speed: 235, turn: 0, jaw: 0, mood: 'away', timer: 0, off: 0, pool: 0, lane: x, aim: { x, z: m.z }, prey: null, bit: false, gone: 0 } });
  }
  /** Those that the flood carries past. */ private lead(dt: number): void { for (const r of this.runners) { const s = r.shark; if (s.gone > 0) continue; const ahead = s.z < this.me.z + 100; if (ahead && B_(this, s) < s.L * 0.1) s.lane += 60 * dt * Math.sign(middle(s.z) - s.x); const want = Math.atan2(clamp(s.lane - s.x, -60, 60), 150) + 0.12 * Math.sin(this.basin.clock * 2 + s.L); s.turn = damp(s.turn, clamp(wrapAngle(want - s.yaw) * 3, -1.5, 1.5), 6, dt); s.yaw = wrapAngle(s.yaw + s.turn * dt); s.speed = damp(s.speed, 240 * lerp(0.9, 1.1, this.flow), 1, dt); s.x += Math.sin(s.yaw) * s.speed * dt; s.z += Math.cos(s.yaw) * s.speed * dt; s.y = Math.max(this.bed(s.x, s.z) + s.L * 0.075, this.basin.level - s.L * 0.065); } this.runners = this.runners.filter((r) => r.shark.gone <= 0 && r.shark.z < this.me.z + 1400); }
}
const B_ = (d: Dimetrodon, s: Spot): number => d.basin.depth(s.x, s.z);
