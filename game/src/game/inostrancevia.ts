import { makeRoom } from './ground-contact.ts';
import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import { near, type Spot } from './basin.ts';
import { running, STILL, walking, type Wish } from './dimetrodon.ts';
import { bounded, half, hides, karoo, LOW, middle, smells, solid, STANDS, sunken, type Bed } from './karoo.ts';
import type { Life, Stage } from './life.ts';
import { mode } from './mode.ts';
import { SHRUNK, Trail, type Tale } from './last-trail.ts';
import { Valley, type Scent, type Walker } from './valley.ts';

/**
 * The life of Inostrancevia in the drying valley. Small, it lives on what a grown one leaves, close enough to be safe and never in front of its face. Half grown, it stalks Lystrosaurus with the
 * wind in its face, rushes, and holds on until its prey is tired enough for one clean bite. No graphics here.
 */
export const INOSTRANCEVIA_STAGES: Stage[] = [{ name: 'Small', length: 90, food: 10 }, { name: 'Half grown', length: 170, food: 3 }, { name: 'Nearly grown', length: 235, food: 3 }, { name: 'The last hunter', length: 272, food: 0 }];
/** A piece of meat that flew from the giant's jaws. */
export interface Scrap { x: number; z: number; age: number; fx: number; fz: number; yaw: number; gone: boolean; by: 0 | 1 | 2 }
/** Holding on to somebody: how firm the grip is, how tired the prey, and which way it throws itself, as seen from behind it: -1 left, 1 right. */
export interface Grip { prey: Walker; grip: number; tired: number; way: -1 | 0 | 1; timer: number; mood: 'rest' | 'warns' | 'throws' | 'ripe'; well: number; bites: number }
export type Say = 'follow' | 'feeds' | 'caught' | 'stolen' | 'swings' | 'growl' | 'snapped' | 'far' | 'close' | 'on' | 'seen' | 'aims' | 'miss' | 'lost' | 'hurt' | 'dead' | 'grown' | 'stare' | 'alarm' | 'held' | 'throws' | 'ripe' | 'early' | 'broke' | 'thrown' | 'fell' | 'meal' | 'missed' | 'rival' | 'regrown' | 'gust' | 'clears' | 'robbed' | 'off' | `trail:${Tale}`;
/** How many Lystrosaurus are left when the river fails. */ export const LEFT = 9;
/** A gust of dust lasts this long, and so does the clear air after it. */ export const GUST = 7.5, CLEAR = 4.8;
/** How far the presence of a grown one keeps others away from the small one. */ export const SHELTER = 560;
/** How long a new sabre takes to come in. That they were replaced is known, the time is not. */ export const REGROW = 45;
/** Somebody that lies dead and is the player's. */ export interface Kill { prey: Walker; left: number }

export class Inostrancevia {
  readonly kind = 'inostrancevia';
  readonly valley: Valley; readonly life: Life; readonly news: Say[] = []; readonly bed: Bed; readonly me = { x: 0, y: 0, z: 0, yaw: 0, L: 90, speed: 0, turn: 0, stamina: 1, running: false, snap: 0, low: 0, back: false, depth: 0 }; hidden = false; calm = false; /** What hangs in the air: dust on the wind, the red of evening, the dark and the moon, each 0 to 1. */ readonly sky = { dust: 0, dusk: 0, dark: 0, moon: 0 }; scraps: Scrap[] = []; grip: Grip | null = null; kill: Kill | null = null; /** 1 with both sabres whole, and less while one grows back. */ sabre = 1; readonly trail: Trail; /** The hunter that comes for the kill: where it is going, and how long it stays away. */ rival: { away: number; eats: boolean; side: number } | null = null; private air = 0; private gusty = false; sib = { x: 0, y: 0, z: 0, yaw: 0, L: 84, speed: 0, turn: 0, jaw: 0, nod: 0, goal: null as Scrap | null, busy: 0 };
  /** What the giant does: walks to its next prey, rushes at it, feeds on it. */ giant: { mood: 'walk' | 'rush' | 'feed'; timer: number; prey: Walker | null; bite: number; /** Where it stands round the carcass, and where it goes. */ round: number; to: number; growl: number; snap: number; meals: number } = { mood: 'walk', timer: 0, prey: null, bite: 0, round: 0, to: 0, growl: 0, snap: 0, meals: 0 }; /** Seconds spent too far from the giant. */ alone = 0; private rand: () => number; private stared = 0;
  constructor(life: Life, bed: Bed = karoo, seed = 1) { this.life = life; this.bed = bed; this.valley = new Valley(bed, seed); this.trail = new Trail(this.valley, bed); this.rand = rng(77 + seed); }
  get stage(): number { return this.life.stage; }
  get mouth(): Spot { const m = this.me; return { x: m.x + Math.sin(m.yaw) * m.L * 0.47, z: m.z + Math.cos(m.yaw) * m.L * 0.47 }; }
  /** How high it carries its back. */ get tall(): number { return this.me.L * lerp(0.27, 0.15, this.me.low); }
  get sheltered(): boolean { return near(this.valley.giant.body, this.me) < SHELTER; }

  begin(): void {
    const { life, me, valley: V } = this; life.restart(); this.news.length = 0; const S = life.stage; V.led = S === 0; V.reset(); this.settle(); this.grip = null; this.kill = null; this.scraps = []; this.sabre = 1; this.alone = 0; let at: Spot & { yaw: number };
    if (S === 0) { const g = V.giant.body, q = { x: middle(-700) - half(-700) - 420, z: -700 }; Object.assign(g, { x: q.x, z: q.z, yaw: 0.2, y: this.bed(q.x, q.z), speed: 0, jaw: 0, nod: 0 }); this.giant = { mood: 'walk', timer: 0, prey: null, bite: 0, round: 0, to: 0, growl: 0, snap: 0, meals: 0 }; this.pick(true); at = { x: q.x + 30, z: q.z - 330, yaw: 0.1 }; Object.assign(this.sib, { x: q.x - 90, z: q.z - 300, yaw: 0.2, speed: 0, goal: null, busy: 0 }); this.news.push('follow'); }
    else if (S === 3) { this.trail.begin(); V.blow = this.trail.wind; at = this.trail.start; }
    else if (S === 2) { const g = V.groups[0].at, w = V.wind; at = { x: g.x + Math.sin(w) * 950, z: g.z + Math.cos(w) * 950, yaw: w + Math.PI }; }
    else { const c = STANDS.filter((s) => s.kind !== 'dry' && s.x > middle(s.z)).sort((a, b) => Math.abs(near(a, V.groups[1].at) - 1150) - Math.abs(near(b, V.groups[1].at) - 1150))[0]; at = { x: c.x, z: c.z, yaw: Math.atan2(V.groups[1].at.x - c.x, V.groups[1].at.z - c.z) }; }
    Object.assign(me, { ...at, y: this.bed(at.x, at.z), L: life.now.length, speed: 0, turn: 0, stamina: 1, running: false, snap: 0, low: 0, back: false });
  }
  update(dt: number, h: Wish, playing = true): void {
    const { me, life, valley: V } = this; V.calm = this.calm; me.L = life.length; if (playing) life.update(dt); const alive = life.alive && playing, S = this.stage; this.walk(dt, alive ? h : STILL); this.sabre = Math.min(1, this.sabre + (this.sabre < 1 ? dt / REGROW : 0));
    this.hidden = hides(me.x, me.z, this.tall) && me.speed < me.L * 1.1; const seen: Scent = { x: me.x, y: me.y, z: me.z, yaw: me.yaw, L: me.L, speed: me.speed, hidden: this.hidden, safe: !life.alive || life.grace > 0 || !playing || (S === 0 && this.sheltered), crouch: me.low, tall: this.tall };
    V.update(dt, seen, S === 0 ? { mosch: true } : S === 1 ? { giant: this.grip ? 0 : 268, prey: true } : S === 2 ? { giant: this.grip || this.kill ? 0 : 290, prey: true } : {}); this.weather(dt); if (S === 0) this.lead(dt); if (!alive) return; this.threats(); if (S === 0) this.scavenge(dt, h); else if (S === 3) this.follow(dt, h, seen); else this.hunt(dt, h); if (this.stage !== 2 || !this.kill) this.leave(); else this.contest(dt);
    if (!life.adult && life.grow()) { this.news.push('grown'); const was = V.led; V.led = life.stage === 0; if (was) { V.giant.mood = 'roam'; V.giant.off = 20; V.giant.timer = 2; V.giant.body.prey = null; this.scraps = []; } this.kill = null; this.settle(); if (life.stage === 3) { this.trail.leg = 0; this.trail.begin(); V.blow = this.trail.wind; const s = this.trail.start; Object.assign(me, { x: s.x, z: s.z, yaw: s.yaw, y: this.bed(s.x, s.z), speed: 0, low: 0 }); life.grace = Math.max(life.grace, 4); } }
  }
  private walk(dt: number, h: Wish): void {
    const { me } = this, L = me.L, D = (me.depth = this.valley.depth(me.x, me.z)), hard = Math.min(1, Math.hypot(h.x, h.z)), want = hard > 0.1 ? Math.atan2(h.x, h.z) : me.yaw, need = wrapAngle(want - me.yaw); me.snap = Math.max(0, me.snap - dt); me.back = false;
    if (this.grip) { const e = this.grip.prey, a = e.yaw + 0.5, r = e.L * 0.2 + L * 0.3, x = e.x - Math.sin(a) * r, z = e.z - Math.cos(a) * r, was = { x: me.x, z: me.z }; me.yaw += wrapAngle(Math.atan2(e.x + Math.sin(e.yaw) * e.L * 0.2 - me.x, e.z + Math.cos(e.yaw) * e.L * 0.2 - me.z) - me.yaw) * Math.min(1, dt * 7); me.x = damp(me.x, x, 9, dt); me.z = damp(me.z, z, 9, dt); me.speed = Math.hypot(me.x - was.x, me.z - was.z) / Math.max(dt, 1e-4); me.turn = 0; me.y = this.bed(me.x, me.z); me.low = damp(me.low, 0.3, 6, dt); return; }
    const low = (me.low = damp(me.low, h.hold ? 1 : 0, 8, dt)), run = (me.running = h.run && hard > 0.1 && low < 0.5 && me.stamina > (me.running ? 0 : 0.25)); me.stamina = clamp(me.stamina + dt * (run ? -1 / (this.stage ? 4.2 : 5) : 1 / (this.stage ? 6.5 : 4)));
    const wade = lerp(1, 0.45, smooth(L * 0.05, L * 0.2, D)), full = L * (run ? running(L) * (this.stage ? 1.12 : 1) : walking(L)) * lerp(1, 0.52, low) * wade, rate = lerp(4.4, 2.3, smooth(60, 280, L)); me.turn = damp(me.turn, hard > 0.1 ? clamp(need * 5, -rate, rate) : 0, 10, dt); me.yaw = wrapAngle(me.yaw + me.turn * dt); me.speed = damp(me.speed, full * hard * (Math.abs(need) > 1.5 ? 0.4 : 1), run ? 4.5 : 7, dt); const v = me.speed + (me.snap > 0.34 ? L * 0.9 : 0); me.x += Math.sin(me.yaw) * v * dt; me.z += Math.cos(me.yaw) * v * dt;
    solid(me, L * 0.11); for (const o of [this.valley.giant.body, this.valley.mosch.body, this.valley.dapto, ...this.valley.herd]) { if (o.gone > 0) continue; if (o.harm < 1) makeRoom(me, o, true);
      else { const d = near(me, o), room = o.L * 0.08 + L * 0.12; if (d < room && d > 1) { me.x += ((me.x - o.x) / d) * (room - d); me.z += ((me.z - o.z) / d) * (room - d); } }
    } bounded(me); me.y = this.bed(me.x, me.z);
  }
  private threats(): void {
    for (const t of this.valley.told) {
      if (this.stage === 3) continue; if (t === 'stare') { if (!this.grip && !this.kill) this.news.push('stare'); continue; } if (t === 'alarm') { if (!this.grip) this.news.push('alarm'); continue; } const what = t.split(':')[1]; if (what === 'bite') this.wound(); else this.news.push(what as Say);
    }
  }
  private wound(): void { const b = this.life.bite(); if (b === 'safe') return; if (this.grip) this.letGo(); this.news.push(b as Say); this.me.speed = 0; }

  /** The giant: from one prey to the next, and round each of them while it feeds. */
  private pick(first = false): void { const V = this.valley, b = V.giant.body, q = V.herd.filter((w) => w.harm < 1 && w.gone <= 0 && (first ? w.group === 2 : near(w, b) > 350 && near(w, b) < 2600)).sort((x, y) => near(x, b) - near(y, b))[0] ?? V.herd.find((w) => w.harm < 1); Object.assign(this.giant, { mood: 'walk', timer: 16, prey: q ?? null }); }
  private lead(dt: number): void {
    const V = this.valley, G = this.giant, b = V.giant.body as Walker, q = G.prey; if (!q || (G.mood !== 'feed' && q.harm >= 1)) return this.pick(); b.ease(dt); G.timer -= dt; const d = near(b, q), to = Math.atan2(q.x - b.x, q.z - b.z);
    if (G.mood === 'walk') { b.go(dt, this.bed, V.level, to, 88); b.look = 0.25 * Math.sin(V.clock * 0.6); b.nod = -0.1; if (d < 430 || (G.timer <= 0 && d < 700)) { G.mood = 'rush'; G.timer = 6; V.scare(q.group, b, 5); } }
    else if (G.mood === 'rush') { b.go(dt, this.bed, V.level, to, 285, 2.8); q.lame = 1; if (d < (b.L + q.L) * 0.33) { b.jaw = 1; V.fell(q); q.lame = 0; G.mood = 'feed'; G.timer = 19; G.bite = 2.2; G.round = G.to = Math.atan2(b.x - q.x, b.z - q.z); G.meals++; this.news.push('feeds'); } else if (G.timer <= 0) { q.lame = 0; this.pick(); } }
    else {
      // It tears with its head down, and every few bites steps round to another side. Whoever stands there has to move.
      q.timer = 20; const R = b.L * 0.44 + q.L * 0.1, off = wrapAngle(G.to - G.round); G.round += clamp(off, -0.95 * dt, 0.95 * dt); const x = q.x + Math.sin(G.round) * R, z = q.z + Math.cos(G.round) * R, moved = Math.hypot(x - b.x, z - b.z) / Math.max(dt, 1e-4); b.x = damp(b.x, x, 5, dt); b.z = damp(b.z, z, 5, dt); b.y = this.bed(b.x, b.z); b.yaw += wrapAngle(Math.atan2(q.x - b.x, q.z - b.z) - b.yaw) * Math.min(1, dt * 4); b.speed = Math.min(moved, 90); b.nod = -0.85; G.bite -= dt; b.shake = G.bite < 0.5 && G.bite > 0 ? 1 : 0; b.jaw = Math.max(b.jaw, 0.25 + 0.25 * Math.sin(V.clock * 6));
      if (G.bite <= 0) { G.bite = 3 + 1.1 * this.rand(); const a = G.round + (this.rand() < 0.5 ? -1 : 1) * (0.9 + 1.5 * this.rand()), far = q.L * 0.3 + 80 + 130 * this.rand(); if (this.scraps.filter((s) => !s.gone).length < 5) this.scraps.push({ fx: q.x, fz: q.z, x: q.x + Math.sin(a) * far, z: q.z + Math.cos(a) * far, age: 0, yaw: this.rand() * 6, gone: false, by: 0 }); if (this.rand() < 0.45) { G.to = G.round + (this.rand() < 0.5 ? -1 : 1) * (1 + 0.7 * this.rand()); this.news.push('swings'); } }
      if (G.timer <= 0) { this.news.push('on'); this.pick(); }
    }
    // Nobody eats in front of its face.
    const m = this.me, at = b.mouth, close = near(at, m) < b.L * 0.19 + m.L * 0.34 && this.life.alive && this.life.grace <= 0 && G.mood !== 'rush'; G.snap = Math.max(0, G.snap - dt); if (close && G.snap <= 0) { if (G.growl <= 0) this.news.push('growl'); G.growl += dt; b.jaw = 0.8; b.look = clamp(wrapAngle(Math.atan2(m.x - b.x, m.z - b.z) - b.yaw) * 1.5, -1, 1); if (G.growl > 0.85 * mode.warn) { G.growl = 0; G.snap = 2.5; b.jaw = 1; this.news.push('snapped'); this.wound(); const a = Math.atan2(m.x - at.x, m.z - at.z); m.x += Math.sin(a) * m.L * 0.5; m.z += Math.cos(a) * m.L * 0.5; } } else G.growl = Math.max(0, G.growl - dt * 2);
  }
  private scavenge(dt: number, h: Wish): void {
    const { me, life, valley: V } = this, g = V.giant.body, far = !this.sheltered; if (far && this.alone < 1) { if ((this.alone += dt * 1.4) >= 1) this.news.push('far'); } else if (!far) { if (this.alone >= 1) this.news.push('close'); this.alone = Math.max(0, this.alone - dt * 2); if (this.alone > 0.5) this.alone = 0.5; }
    for (const s of this.scraps) s.age += dt; this.scraps = this.scraps.filter((s) => s.age < 45 && !(s.gone && s.age > 40)); const m = this.mouth;
    if (h.bite && me.snap <= 0) { me.snap = 0.5; const s = this.scraps.filter((q) => !q.gone && q.age > 0.5).sort((a, b) => near(a, m) - near(b, m))[0]; if (s && near(s, m) < me.L * 0.42) { s.gone = true; s.by = 1; life.eat(); this.news.push('caught'); } else if (s && near(s, m) < me.L * 1.4) this.news.push('missed'); }
    // Its brother or sister, as hungry as it is.
    const b = this.sib, free = this.scraps.filter((q) => !q.gone && q.age > 0.8); b.busy = Math.max(0, b.busy - dt); b.jaw = Math.max(0, b.jaw - dt * 2); b.nod = damp(b.nod, b.busy > 0 ? -0.5 : 0, 5, dt); if (b.goal && (b.goal.gone || b.goal.age > 44)) b.goal = null; if (!b.goal && b.busy <= 0) b.goal = free.sort((p, q) => near(p, b) - near(q, b))[0] ?? null;
    const aside = g.yaw + Math.PI + 0.5, rest = { x: g.x + Math.sin(aside) * 260, z: g.z + Math.cos(aside) * 260 }, go = b.goal ?? rest, d = near(go, b), want = Math.atan2(go.x - b.x, go.z - b.z), fast = b.busy > 2.4 ? 0 : d < 26 ? 0 : b.goal ? 118 : d > 420 ? 205 : d > 120 ? 96 : 0; b.turn = damp(b.turn, d > 20 ? clamp(wrapAngle(want - b.yaw) * 4, -3, 3) : 0, 8, dt); b.yaw = wrapAngle(b.yaw + b.turn * dt); b.speed = damp(b.speed, fast, 6, dt); b.x += Math.sin(b.yaw) * b.speed * dt; b.z += Math.cos(b.yaw) * b.speed * dt; const gap = near(b, me), room = (b.L + me.L) * 0.2; if (gap < room && gap > 1) { b.x += ((b.x - me.x) / gap) * (room - gap); b.z += ((b.z - me.z) / gap) * (room - gap); } { const e = near(b, g), r = g.L * 0.17 + b.L * 0.2; if (e < r && e > 1) { b.x += ((b.x - g.x) / e) * (r - e); b.z += ((b.z - g.z) / e) * (r - e); } } solid(b, b.L * 0.12); bounded(b); b.y = this.bed(b.x, b.z);
    if (b.goal && near(b.goal, { x: b.x + Math.sin(b.yaw) * 40, z: b.z + Math.cos(b.yaw) * 40 }) < 34) { b.goal.gone = true; b.goal.by = 2; b.goal = null; b.jaw = 1; b.busy = 3.6 + 2 * this.rand(); this.news.push('stolen'); }
  }
  /** The one to go for: the closest that is still unaware, a little rather a small one. */
  mark(): Walker | null { const { me } = this; return this.valley.herd.filter((w) => w.harm < 1 && w.gone <= 0).sort((a, b) => near(a, me) - near(b, me))[0] ?? null; }
  private hunt(dt: number, h: Wish): void {
    const { me, life, valley: V } = this, L = me.L, m = this.mouth, bite = h.bite && me.snap <= 0; this.stared = Math.max(0, this.stared - dt); if (this.grip) return this.hold(dt, h);
    if (this.kill) { const e = this.kill.prey; if (bite) me.snap = 0.5; if (bite && Math.min(near(e, m), near(e, me) - L * 0.3) < e.L * 0.3 + L * 0.2) { this.kill.left -= this.stage === 2 ? 0.125 : 0.34; if (this.kill.left <= 0) { life.eat(); this.kill = null; e.timer = 6; this.news.push('meal'); } } else if (near(e, me) > 1300) this.kill = null; return; }
    if (bite) { me.snap = 0.5; const e = V.herd.filter((w) => w.harm < 1 && w.gone <= 0).map((w) => ({ w, d: Math.hypot(m.x - w.x, m.z - w.z) - w.L * 0.24 })).sort((a, b) => a.d - b.d)[0]; if (e && e.d < L * 0.24) { const w = e.w; w.mood = 'held'; w.speed = 0; V.scare(w.group, me); this.grip = { prey: w, grip: 1, tired: this.stage === 2 ? 0.72 : 0, way: 0, timer: 0.9, mood: 'rest', well: 1, bites: 0 }; me.snap = 0.3; this.news.push('held'); } else if (e && e.d < L * 1.1) this.news.push('missed'); }
  }
  private letGo(): void { const g = this.grip; if (!g) return; g.prey.mood = 'flee'; g.prey.timer = 0; g.prey.lame = Math.min(1, g.tired); this.valley.groups[g.prey.group].alarm = 4; this.grip = null; }
  /** On top of it: lean against every throw, and bite only when it lies still. */
  private hold(dt: number, h: Wish): void {
    const g = this.grip!, { me } = this, w = g.prey, side = clamp(-(h.x * Math.cos(w.yaw) - h.z * Math.sin(w.yaw)), -1, 1), worn = lerp(1, 0.75, smooth(95, 145, w.L)); w.ease(dt); w.y = this.bed(w.x, w.z); g.timer -= dt; /* `side` is above 0 to the right of the prey, as seen from behind it */
    if (g.timer <= 0) { if (g.mood === 'rest') { g.mood = 'warns'; g.way = this.rand() < 0.5 ? -1 : 1; g.timer = 0.42 * mode.warn; this.news.push('throws'); } else if (g.mood === 'warns') { g.mood = 'throws'; g.timer = 1.15; g.well = 0; } else if (g.mood === 'throws') { g.tired += 0.1 + 0.22 * g.well * worn; g.way = 0; if (g.tired >= 1) { g.mood = 'ripe'; g.timer = 1.9 * mode.warn; this.news.push('ripe'); } else { g.mood = 'rest'; g.timer = 0.55; } } else { g.mood = 'rest'; g.timer = 0.4; g.tired = 0.72; } }
    if (g.mood === 'throws') { const against = side * -g.way; if (against > 0.35) { g.grip = Math.min(1, g.grip - 0.05 * dt); g.well += dt / 1.15; } else g.grip -= (against < -0.35 ? 0.85 : 0.52) * dt; w.yaw = wrapAngle(w.yaw - g.way * 1.5 * dt); w.x += Math.sin(w.yaw) * 46 * dt - Math.cos(w.yaw) * g.way * 30 * dt; w.z += Math.cos(w.yaw) * 46 * dt + Math.sin(w.yaw) * g.way * 30 * dt; w.speed = 120; w.turn = -g.way * 1.6; w.nod = 0.4; w.jaw = 0.9; solid(w, w.L * 0.16); bounded(w); } else { w.speed = damp(w.speed, 0, 9, dt); w.turn = 0; w.crouch = g.mood === 'ripe' ? 1 : 0.35; w.jaw = 0.5; w.look = g.mood === 'warns' ? -g.way * 0.9 : 0; if (g.mood === 'ripe') w.nod = -0.5; }
    if (!h.hold) g.grip -= (g.mood === 'throws' ? 0.7 : 0.4) * dt; else if (g.mood === 'rest') g.grip = Math.min(1, g.grip + 0.22 * dt);
    if (h.bite && me.snap <= 0) { me.snap = 0.5; if (g.mood === 'ripe') { g.bites += this.sabre < 1 ? 0.5 : 1; if (g.bites >= 1) { this.grip = null; this.valley.fell(w); w.crouch = 0; this.kill = { prey: w, left: 1 }; if (this.stage === 2) this.call(w); this.news.push('fell'); return; } g.mood = 'rest'; g.timer = 0.5; g.tired = 0.8; this.news.push('early'); } else if (g.mood === 'throws' || g.mood === 'warns') { g.grip -= 0.3; if (this.sabre >= 1) { this.sabre = 0; this.news.push('broke'); } else this.news.push('early'); } else { g.grip -= 0.14; this.news.push('early'); } }
    if (g.grip <= 0) { this.letGo(); me.speed = 0; me.snap = 0.3; this.news.push('thrown'); }
  }
  /** Sets the valley up for this size. */
  private settle(): void {
    const V = this.valley, S = this.stage; this.rival = null; V.rival = false; V.blow = null; V.level = S === 3 ? SHRUNK : S === 2 ? -42 : LOW; if (S < 2) return; if (S === 2) { const left = Math.max(V.counted ? V.alive : LEFT, this.life.now.food - Math.floor(this.life.food) + 2); V.thin(left); return; }
    V.thin(0); V.mosch.body.gone = V.giant.body.gone = 1e9;
  }
  /** Dust comes in gusts once the plain is bare, and the last hunt goes through a whole night. */
  private weather(dt: number): void {
    const s = this.sky, V = this.valley, S = this.stage; this.air += dt; if (S === 2) { const t = this.air % (GUST + CLEAR), on = t < GUST; if (on !== this.gusty) { this.gusty = on; this.news.push(on ? 'gust' : 'clears'); } s.dust = smooth(0, 1.4, t) * smooth(GUST + 0.9, GUST - 0.5, t); } else s.dust = damp(s.dust, 0, 1, dt); V.dust = s.dust;
    const n = S === 3 ? this.trail.night : 0; s.dusk = S === 3 ? Math.max(smooth(0.5, 0, n) * 0.9, smooth(0.78, 0.95, n) * 0.8) : 0; s.dark = S === 3 ? smooth(0, 0.3, n) * smooth(1, 0.8, n) * 0.12 : 0; s.moon = smooth(0.15, 0.4, n) * smooth(0.96, 0.8, n) * 0.9; if (S === 3) V.blow = this.trail.wind;
  }
  /** The smell of a kill brings the other hunter. */
  private call(w: Walker): void { const b = this.valley.mosch.body, a = this.valley.wind + (this.rand() - 0.5) * 1.6; this.valley.rival = true; b.x = w.x + Math.sin(a) * 1150; b.z = w.z + Math.cos(a) * 1150; bounded(b); b.y = this.bed(b.x, b.z); b.yaw = a + Math.PI; b.prey = null; this.rival = { away: 0, eats: false, side: this.rand() < 0.5 ? -1 : 1 }; }
  private leave(): void { if (!this.rival) return; this.rival = null; this.valley.rival = false; const s = this.valley.mosch; s.mood = 'roam'; s.off = 20; }
  /** It comes for the meat, runs when the larger one runs at it, and tries again from another side. */
  private contest(dt: number): void {
    const R = this.rival, K = this.kill; if (!R || !K) return; const V = this.valley, b = V.mosch.body as Walker, e = K.prey, { me } = this, d = near(b, e), mine = near(b, me), at = Math.atan2(me.x - b.x, me.z - b.z), coming = me.speed > me.L * 0.55 && Math.cos(wrapAngle(me.yaw - at - Math.PI)) > 0.7; b.ease(dt); R.away -= dt;
    if (R.away <= 0 && ((coming && mine < 360) || mine < 120)) { R.away = 3.4 + 1.5 * this.rand(); R.side = -R.side; if (R.eats || d < 420) this.news.push('off'); R.eats = false; }
    if (R.away > 0) { b.go(dt, this.bed, V.level, at + Math.PI + R.side * 0.35, mine > 760 ? 40 : 265, 3); b.nod = 0.1; return; }
    const round = Math.atan2(e.x - me.x, e.z - me.z), goal = d > 250 && near(me, e) < 260 ? { x: e.x + Math.sin(round) * 130, z: e.z + Math.cos(round) * 130 } : e; if (d > e.L * 0.36 + b.L * 0.3) { b.go(dt, this.bed, V.level, Math.atan2(goal.x - b.x, goal.z - b.z), d > 500 ? 190 : 120, 2.6); b.crouch = d < 400 ? 0.5 : 0; } else { if (!R.eats) { R.eats = true; this.news.push('rival'); } b.go(dt, this.bed, V.level, Math.atan2(e.x - b.x, e.z - b.z), 0); b.nod = -0.8; b.jaw = 0.4 + 0.4 * Math.sin(V.clock * 9); K.left -= dt * 0.1; if (K.left <= 0) { this.kill = null; this.news.push('robbed'); const need = this.life.now.food - Math.floor(this.life.food); if (V.alive < need) V.thin(need + 1); } }
  }
  /** The last one: along its trail through the night, out of its way when it turns, and at its side when it has run itself out of breath. */
  private follow(dt: number, h: Wish, seen: Scent): void {
    const { me, trail: T } = this; if (this.life.legacy) return; if (T.update(dt, seen)) this.wound(); if (h.bite && me.snap <= 0) { me.snap = 0.5; const r = T.bite(this.mouth, me.L); if (r === 'none') { if (near(T.prey, me) < me.L * 1.3) this.news.push('missed'); } else if (r === 'early') this.news.push('early'); } for (const n of T.news.splice(0)) this.news.push(`trail:${n}`);
  }
  /** What an arrow should point to. */
  target(): Spot | null {
    const { me } = this; if (this.grip) return null; if (this.stage === 0) { const s = this.scraps.filter((q) => !q.gone && q.age > 0.5).sort((a, b) => near(a, me) - near(b, me))[0]; return s ?? (near(this.valley.giant.body, me) > 330 ? this.valley.giant.body : null); } if (this.stage === 3) return this.life.legacy ? null : this.trail.mark(me); return this.kill ? this.kill.prey : this.mark();
  }
  /** How strongly the prey in `target` could smell the player now, and the player it. */
  get drift(): { them: number; us: number } { const w = this.stage === 3 ? this.trail.prey : this.mark(), V = this.valley; return w ? { them: smells(w, this.me, V.wind, 950), us: smells(this.me, w, V.wind, 1700) } : { them: 0, us: 0 }; }
  get down(): number { return sunken(this.me.x, this.me.z); }
}
