import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import { near, Stalker, type Me, type Spot } from './basin.ts';
import type { Burrow, Place } from './burrow.ts';
import { STILL, type Wish } from './dimetrodon.ts';
import { FloodNight } from './flood-night.ts';
import { bounded, ground, HOLLOW, LOW, shade, solid, TREES, type Bed } from './leeukloof.ts';
import type { Life, Stage } from './life.ts';
import { mode } from './mode.ts';
import { HOME, Town, Treader, type Digger } from './town.ts';

/**
 * The life of Scyllacerta, a small reptile that cannot dig. Everything cool and safe belongs to somebody else. It takes insects from behind, creeps past a sleeping owner for the grubs in the
 * last chamber, and leaps for flies over a carcass. Grown, it leads the others from one borrowed hole to the next while the ground gets too hot to stand on. No graphics here.
 */
export const SCYLLACERTA_STAGES: Stage[] = [{ name: 'Hatchling', length: 7, food: 6 }, { name: 'Young', length: 11, food: 6 }, { name: 'Half grown', length: 15, food: 7 }, { name: 'Grown', length: 20, food: 0 }];
export type LizardWord = 'eats' | 'miss' | 'scares' | 'flies' | 'seen' | 'aims' | 'dodged' | 'lost' | 'hurt' | 'dead' | 'grown' | 'in' | 'out' | 'stirs' | 'wakes' | 'sleeps' | 'empty' | 'hot' | 'burns' | 'cool' | 'feeds' | 'falls' | 'owner' | 'away' | 'left' | 'joins' | 'taken' | 'alone' | 'shut' | 'hollow' | 'lies' | 'rises' | 'safe';
/** An insect on the ground, a grub in a chamber, or a fly in the air. */
export interface Bug extends Spot { yaw: number; size: number; kind: 'roach' | 'grub' | 'fly'; /** How high it is. */ up: number; mood: 'sit' | 'run' | 'fly' | 'low'; timer: number; goal: Spot; seed: number; speed: number; den: number }
/** Somebody at home, asleep in the last chamber. `wake` runs from 0 to 1. */
export interface Host { who: Digger; den: number; wake: number; mood: 'sleep' | 'up' | 'back'; timer: number; bit: boolean }
/** One of the group that follows. */
export interface Mate { body: Treader; state: 'line' | 'lost' | 'lies' | 'taken'; /** How far inside a burrow it is, or -1. */ run: number; seen: boolean }
/** The holes of the last day, in order, and then the hollow. */ export const ROUTE = [4, 3, 2] as const;
/** How long a follower sees the one in front, and how far off the player finds one again. */ export const SIGHT = 105, FIND = 62;
const SUN = [0, 1 / 19, 1 / 25, 1 / 30], on = (x: number, z: number): Spot => ({ x, z });

export class Scyllacerta {
  readonly kind = 'scyllacerta'; readonly town: Town; readonly life: Life; readonly bed: Bed; readonly news: LizardWord[] = []; readonly me = { x: 0, y: 0, z: 0, yaw: 0, L: 7, speed: 0, turn: 0, stamina: 1, running: false, snap: 0, back: false }; calm = false; readonly sky = { dust: 0, dusk: 0, dark: 0, moon: 0 }; readonly rain = 0;
  bugs: Bug[] = []; inside: Burrow | null = null; at: Place | null = null; /** How hot it is: 0 to 1. */ heat = 0; /** How flat it lies: 0 to 1. */ low = 0; /** How far it has got in a leap, and how high it is then. */ leap = 0; up = 0; hosts: Host[] = []; readonly prowler: Stalker; /** Whom that one is after: -1 for the player. */ hunted = -1; /** What somebody has left lying. */ carcass: (Spot & { yaw: number }) | null = null; mates: Mate[] = []; /** How far the last day has got: which hole it is making for. */ leg = 0; /** Seconds until something happens in the hole that it is in. */ private fuse = 0; /** They have to get out of the hole that they are in. */ trouble = false; /** How many lie beside it in the hollow. */ lying = 0; private place = 0;
  // What a burrow digger has and this one does not. The world that is drawn asks for it.
  readonly own = null; readonly load = 0; readonly digging = 0; readonly food: never[] = []; readonly parent: null = null; readonly night: FloodNight; readonly quake = 0;
  private rand: () => number; private clock = 0; private pass = 0; private said: Partial<Record<LizardWord, number>> = {}; private feast = 12; private hit = false;
  constructor(life: Life, bed: Bed = ground, seed = 1) { this.life = life; this.bed = bed; this.town = new Town(bed, seed + 40); this.rand = rng(977 + seed); this.night = new FloodNight(bed); this.prowler = new Stalker(this.town.others.prowler); Object.assign(this.prowler, { brisk: 0.62, keen: 1.15 }); }
  get stage(): number { return this.life.stage; }
  get mouth(): Spot { const m = this.me; return on(m.x + Math.sin(m.yaw) * m.L * 0.42, m.z + Math.cos(m.yaw) * m.L * 0.42); }
  get cool(): number { return this.inside && this.at ? smooth(8, 40, this.at.run) : 0; }
  /** How much sun falls on it. */ get sun(): number { return this.inside ? 0 : 1 - shade(this.me.x, this.me.z); }
  get hunter(): Stalker { return this.stage ? this.prowler : this.town.small; }
  get hidden(): boolean { const h = this.hunter, d = near(h.body, this.me); return !!this.inside || (this.low > 0.7 && this.me.speed < 3 && (h.after ? d > 125 : d > 42)); }
  get left(): number { return this.mates.filter((m) => m.state !== 'taken').length; }
  /** The hole that it is making for, or null when that is the hollow. */ get goal(): Burrow | null { return this.leg < ROUTE.length && !(this.leg === ROUTE.length - 1 && this.shut) ? this.town.dens[ROUTE[this.leg]] : null; } shut = false;

  begin(): void { this.life.restart(); this.news.length = 0; this.settle(); }
  private put(x: number, z: number, yaw: number): void { Object.assign(this.me, { x, z, yaw: wrapAngle(yaw), y: this.bed(x, z) }); }
  private settle(): void {
    const S = this.stage, { me, town: T } = this; T.reset(); Object.assign(me, { L: this.life.now.length, speed: 0, turn: 0, stamina: 1, running: false, snap: 0 }); this.bugs = []; this.hosts = []; this.mates = []; this.inside = null; this.at = null; this.heat = S ? 0.15 : 0; this.low = this.leap = this.up = this.pass = this.leg = this.lying = this.fuse = 0; this.carcass = null; this.trouble = this.shut = this.hit = false; this.said = {}; this.hunted = -1; this.feast = 9;
    const P = this.prowler, O = T.others; if (S) { O.led.add(P.body); P.mood = 'roam'; P.off = 9 * mode.peace; } T.gorgon.body.x = 1100; T.gorgon.body.z = -1100;
    if (S === 0) { const D = this.home.door, a = this.home.yaw + Math.PI; this.put(D.x + Math.sin(a) * 60, D.z + Math.cos(a) * 60, a); T.small.off = 12 * mode.peace; T.small.way = [0, 1, 2, 3, 4, 5].map((i) => on(HOME.x + Math.sin(i * 2.3) * (i % 2 ? 520 : 230), HOME.z + Math.cos(i * 2.3) * (i % 2 ? 520 : 230))); for (let i = 0; i < 6; i++) this.roach(); }
    else if (S === 1) { const order = [1, 2, 3, 4], D = this.home.door, a = this.home.yaw + Math.PI; this.put(D.x + Math.sin(a) * 40, D.z + Math.cos(a) * 40, a); for (const d of order) { this.host(d); for (let i = 0; i < 2; i++) this.grub(d, i); } P.way = [on(-340, -40), on(-420, 300), on(-250, -420), on(60, 200)]; P.body.x = 500; P.body.z = 300; }
    else if (S === 2) { const D = T.dens[2].door, f = T.folk[3], a = T.dens[2].yaw + Math.PI + 0.35, c = on(D.x + Math.sin(a) * 215, D.z + Math.cos(a) * 215); T.busy.add(f); this.carcass = { ...c, yaw: 1.1 }; Object.assign(f.body, { x: c.x, z: c.z, yaw: 1.1, harm: 1, down: 1, speed: 0, gone: 0 }); f.body.y = this.bed(c.x, c.z); for (let i = 0; i < 8; i++) this.fly(i); this.put(D.x + Math.sin(a) * 40, D.z + Math.cos(a) * 40, a); P.way = [on(c.x + 520, c.z + 200), on(c.x + 420, c.z - 420)]; P.body.x = c.x + 640; P.body.z = c.z + 260; T.gorgon.body.x = 1200; }
    else if (!this.life.legacy) { const b = T.dens[ROUTE[0]], n = b.nodes[b.nest]; this.enter(b); this.put(n.x, n.z, n.run ? b.along(n.run, b.nest).yaw + Math.PI : 0); this.at = b.at(me.x, me.z); this.leg = 0; this.fuse = 4.6; this.heat = 0.2; for (const i of ROUTE) { const f = T.folk[i - 1]; T.busy.add(f); f.body.gone = 1e9; } O.lodgers.forEach((l, i) => { O.led.add(l.body); if (i > 3) { l.body.gone = 1e9; return; } l.body.L = 17.5 + i * 0.7; this.mates.push({ body: l.body, state: 'line', run: b.nodes[b.nest].run - 8 - 9 * i, seen: false }); }); P.way = [on(-420, -260), on(-120, -330), on(-330, 190), on(20, 120)]; P.body.x = 300; P.body.z = -250; P.off = 5 * mode.peace; T.gorgon.body.gone = 1e9; T.small.body.gone = 1e9; }
    me.y = this.bed(me.x, me.z) - (this.at?.deep ?? 0);
  }
  get home(): Burrow { return this.town.dens[0]; }
  private roach(): void { const D = this.home.door; for (let i = 0; i < 60; i++) { const a = this.rand() * 6.28, d = 75 + 190 * this.rand(), x = D.x + Math.sin(a) * d, z = D.z + Math.cos(a) * d; if (near(on(x, z), this.me) < 55 || TREES.some((t) => near(t, on(x, z)) < 45) || this.bugs.some((b) => near(b, on(x, z)) < 40)) continue; this.bugs.push({ x, z, yaw: this.rand() * 6.28, size: 3 + this.rand(), kind: 'roach', up: 0, mood: 'sit', timer: 2 + 3 * this.rand(), goal: on(x, z), seed: this.rand(), speed: 0, den: -1 }); return; } }
  private host(d: number): void { const T = this.town, f = T.folk[d - 1], b = T.dens[d], n = b.nodes[b.nest], a = b.along(n.run, b.nest).yaw; T.busy.add(f); f.mood = 'in'; Object.assign(f.body, { x: n.x + Math.cos(a) * 5, z: n.z - Math.sin(a) * 5, yaw: a + Math.PI, speed: 0, crouch: 1, L: 38, harm: 0, down: 0, gone: 0 }); f.body.y = this.bed(f.body.x, f.body.z) - b.at(f.body.x, f.body.z).deep; this.hosts.push({ who: f, den: d, wake: 0, mood: 'sleep', timer: 0, bit: false }); }
  private grub(d: number, i: number): void { const b = this.town.dens[d], n = b.nodes[b.nest], a = b.along(n.run, b.nest).yaw + (i ? -0.35 : -1.15), r = n.r * 0.72; this.bugs.push({ x: n.x + Math.sin(a) * r, z: n.z + Math.cos(a) * r, yaw: a + 1, size: 3.4, kind: 'grub', up: 0, mood: 'sit', timer: 0, goal: on(0, 0), seed: this.rand(), speed: 0, den: d }); }
  private fly(i: number): void { const c = this.carcass!, a = this.rand() * 6.28; this.bugs.push({ x: c.x + Math.sin(a) * 30, z: c.z + Math.cos(a) * 30, yaw: a, size: 2.6 + this.rand() * 0.8, kind: 'fly', up: 16, mood: 'fly', timer: 2 + i * 1.3, goal: on(c.x, c.z), seed: this.rand(), speed: 0, den: -1 }); }

  update(dt: number, h: Wish, playing = true): void {
    const { me, life, town: T } = this, S = this.stage; this.clock += dt; T.calm = this.calm; me.L = life.length; if (playing) life.update(dt); const alive = life.alive && playing; this.walk(dt, alive ? h : STILL);
    const safe = !life.alive || life.grace > 0 || !playing, seen: Me = { x: me.x, y: me.y, z: me.z, yaw: me.yaw, L: me.L, speed: me.speed, hidden: this.hidden, safe }; T.update(dt, seen, null, { little: S === 0 }); if (!alive) return;
    if (S === 0) { for (const t of T.told) if (t.who === 'charassognathus') this.hear(t.what); } else this.prowl(dt, seen);
    for (const b of this.bugs) this.insect(b, dt); if (S === 1) for (const q of this.hosts) this.sleeper(q, dt); if (S === 3 && !life.legacy) this.lead(dt, h); if (S) this.warm(dt); this.hunt(dt, h);
    if (!life.adult && life.grow()) { this.news.push('grown'); this.settle(); life.grace = Math.max(life.grace, 5); life.wound = 0; }
  }
  private once(w: LizardWord, gap = 4): void { if (this.clock - (this.said[w] ?? -99) < gap) return; this.said[w] = this.clock; this.news.push(w); }
  private wound(): void { const b = this.life.bite(); if (b !== 'safe') this.news.push(b as LizardWord); }
  private hear(w: string): void { if (w === 'bite') this.wound(); else if (w === 'miss') this.news.push('dodged'); else if (w === 'seen' || w === 'aims' || w === 'lost') this.news.push(w); }
  private enter(b: Burrow): void { this.inside = b; this.at = b.at(this.me.x, this.me.z); }

  private walk(dt: number, h: Wish): void {
    const { me } = this, L = me.L, hard = Math.min(1, Math.hypot(h.x, h.z)), want = hard > 0.1 ? Math.atan2(h.x, h.z) : me.yaw, need = wrapAngle(want - me.yaw); me.snap = Math.max(0, me.snap - dt); this.pass -= dt; const flat = h.hold && this.leap <= 0; this.low = damp(this.low, flat ? 1 : 0, 9, dt); me.running = h.run && hard > 0.1 && !flat && me.stamina > (me.running ? 0 : 0.25); me.stamina = clamp(me.stamina + dt * (me.running ? -1 / 3.4 : 1 / 3.2));
    if (this.leap > 0) { this.leap -= dt; const k = clamp(1 - this.leap / 0.3), high = this.stage === 2 ? L * 0.95 : L * 0.16; this.up = Math.sin(k * Math.PI) * high; me.speed = L * (this.stage === 2 ? 4.2 : 3.4); if (this.leap <= 0) { this.up = 0; me.speed = L; } } else { me.turn = damp(me.turn, hard > 0.1 && !flat ? clamp(need * 10, -9, 9) : 0, 14, dt); me.yaw = wrapAngle(me.yaw + me.turn * dt); const fast = (me.running ? 64 + 5.6 * L : 15 + 2.5 * L) * (this.heat > 0.85 ? 0.8 : 1); me.speed = damp(me.speed, flat ? 0 : fast * hard * (Math.abs(need) > 1.3 ? 0.3 : 1), me.running ? 9 : 12, dt); }
    me.x += Math.sin(me.yaw) * me.speed * dt; me.z += Math.cos(me.yaw) * me.speed * dt; const b = this.inside;
    if (b) { const q = (this.at = b.keep(me, L * 0.1)); for (const o of this.hosts) if (this.town.dens[o.den] === b) this.beside(o.who.body, 0.13, 0.36); me.y = this.bed(me.x, me.z) - q.deep; if (q.run < L * 0.2 + 2 && this.pass < 0 && hard > 0.2 && Math.cos(want - b.yaw) < -0.2) { const D = b.door; this.inside = null; this.at = null; me.x = D.x - Math.sin(b.yaw) * (D.r + 3); me.z = D.z - Math.cos(b.yaw) * (D.r + 3); me.y = this.bed(me.x, me.z); this.pass = 0.4; this.news.push('out'); } return; }
    solid(me, L * 0.08); bounded(me); const T = this.town; for (const o of [T.gorgon.body, T.small.body, T.grazer, ...T.others.heavy, ...T.folk.filter((f) => f.mood !== 'in' || f.body.harm >= 1).map((f) => f.body)]) if (o.gone <= 0) this.beside(o, 0.11, 0.33); me.y = this.bed(me.x, me.z);
    if (hard > 0.2 && this.pass < 0) for (const d of T.dens) { const D = d.door; if (near(D, me) < D.r * 0.85 && (Math.abs(wrapAngle(want - d.yaw)) < 1.2 || Math.abs(wrapAngle(want - Math.atan2(D.x - me.x, D.z - me.z))) < 0.9)) { if (this.shut && d === T.dens[ROUTE[2]]) { this.once('shut', 5); continue; } me.x = D.x + Math.sin(d.yaw) * 3; me.z = D.z + Math.cos(d.yaw) * 3; me.yaw = d.yaw; this.enter(d); this.pass = 0.4; this.news.push('in'); return; } }
  }
  /** Keeps it out of somebody long: half so wide and half so long, in shares of the length. */
  private beside(o: Treader | { x: number; z: number; yaw: number; L: number }, wide: number, long: number): void { const { me } = this, s = Math.sin(o.yaw), c = Math.cos(o.yaw), u = me.x - o.x, v = me.z - o.z, f = clamp(u * s + v * c, -o.L * long, o.L * long), px = o.x + s * f, pz = o.z + c * f, d = Math.hypot(me.x - px, me.z - pz), room = o.L * wide + me.L * 0.08; if (d < room && d > 1e-3) { me.x = px + ((me.x - px) / d) * room; me.z = pz + ((me.z - pz) / d) * room; } }

  /** What it would catch with a leap from here. */
  get bite(): Bug | null { const m = this.mouth, L = this.me.L, S = this.stage; return this.bugs.filter((b) => { const d = near(b, m), a = Math.abs(wrapAngle(Math.atan2(b.x - this.me.x, b.z - this.me.z) - this.me.yaw)); return S === 2 ? b.up < L * 0.5 && d < L * 1.05 && a < 0.5 : b.kind === 'grub' ? !!this.inside && d < 4.5 : d < L * 0.95 + b.size * 0.5 && a < 0.5; }).sort((p, q) => near(p, m) - near(q, m))[0] ?? null; }
  private hunt(dt: number, h: Wish): void {
    const { me } = this, S = this.stage; void dt; if (S === 3) return;
    if (h.bite && me.snap <= 0 && this.leap <= 0) { me.snap = 0.55; this.hit = false; this.low = 0; if (S === 1) { const g = this.bite; if (g) this.take(g); const q = this.hosts.find((o) => this.town.dens[o.den] === this.inside); if (q) q.wake += 0.1; return; } this.leap = 0.3; const b = this.bite; if (b) me.yaw = Math.atan2(b.x - me.x, b.z - me.z); return; }
    if (this.leap > 0 && !this.hit) { const m = this.mouth; for (const b of this.bugs) if (near(b, m) < me.L * 0.26 + b.size * 0.5 && Math.abs(b.up - this.up) < me.L * 0.42) { this.hit = true; this.take(b); break; } } else if (S !== 1 && me.snap > 0 && me.snap < 0.22 && !this.hit && this.leap <= 0) { this.hit = true; this.news.push('miss'); }
  }
  private take(b: Bug): void { const { life } = this; this.bugs.splice(this.bugs.indexOf(b), 1); life.eat(); this.news.push('eats'); if (life.food >= life.now.food) return; if (b.kind === 'roach') this.roach(); if (b.kind === 'fly') this.fly(1); if (b.kind === 'grub' && !this.bugs.some((o) => o.den === b.den)) { this.once('empty', 1); if (!this.bugs.length) for (const d of [1, 2, 3, 4]) if (this.town.dens[d] !== this.inside) for (let i = 0; i < 2; i++) this.grub(d, i); } }
  private insect(b: Bug, dt: number): void {
    const { me } = this; b.timer -= dt; if (b.kind === 'grub') return;
    if (b.kind === 'roach') {
      const d = near(b, me), front = Math.cos(wrapAngle(Math.atan2(me.x - b.x, me.z - b.z) - b.yaw)), know = (me.running || this.leap > 0 ? 40 : me.speed > 3 ? lerp(5.5, 25, smooth(-0.55, 0.5, front)) : 0) * (this.leap > 0.16 ? 0 : 1);
      if (b.mood === 'sit') { b.speed = 0; if (d < know) { const a = Math.atan2(b.x - me.x, b.z - me.z) + (b.seed - 0.5) * 1.2, r = 48 + 26 * this.rand(); b.goal = on(b.x + Math.sin(a) * r, b.z + Math.cos(a) * r); b.mood = 'run'; b.timer = 1.3; if (d < 30) this.once('scares', 3); return; } if (b.timer < 0) { const a = b.yaw + (this.rand() - 0.5) * 2.4, r = 6 + 10 * this.rand(); b.goal = on(b.x + Math.sin(a) * r, b.z + Math.cos(a) * r); b.mood = 'low'; b.timer = 2.4; } return; }
      const fast = b.mood === 'run' ? 92 : 9, e = near(b, b.goal); if (b.mood === 'low' && d < know) { b.mood = 'sit'; return; } const a = Math.atan2(b.goal.x - b.x, b.goal.z - b.z); b.yaw = wrapAngle(b.yaw + clamp(wrapAngle(a - b.yaw), -12 * dt, 12 * dt)); b.speed = fast; b.x += Math.sin(b.yaw) * Math.min(e, fast * dt); b.z += Math.cos(b.yaw) * Math.min(e, fast * dt); solid(b, 2); if (e < 2 || b.timer < 0) { b.mood = 'sit'; b.timer = 3 + 4 * this.rand(); } return;
    }
    // A fly circles the carcass, and comes down for a moment now and then.
    const c = this.carcass!, t = this.clock * (1.5 + b.seed) + b.seed * 40, alarm = this.leap > 0 && near(b, me) < 30; if (b.mood === 'fly') { const r = 22 + 20 * Math.sin(t * 0.37 + b.seed * 9) ** 2, q = on(c.x + Math.sin(t) * r, c.z + Math.cos(t) * r); b.yaw = Math.atan2(q.x - b.x, q.z - b.z); b.speed = near(q, b); b.x = damp(b.x, q.x, 5, dt); b.z = damp(b.z, q.z, 5, dt); b.up = damp(b.up, 17 + 7 * Math.sin(t * 1.7), 3, dt); if (b.timer < 0 && !alarm) { const a = this.rand() * 6.28, s = 21 + 17 * this.rand(); b.goal = on(c.x + Math.sin(a) * s, c.z + Math.cos(a) * s); b.mood = 'low'; b.timer = 1.9 + 0.8 * this.rand(); } }
    else { const e = near(b, b.goal); if (e > 1) b.yaw = Math.atan2(b.goal.x - b.x, b.goal.z - b.z); b.speed = e > 1 ? 20 : 0; b.x = damp(b.x, b.goal.x, 3, dt); b.z = damp(b.z, b.goal.z, 3, dt); b.up = damp(b.up, e < 9 ? 1 : 8, 4.5, dt); if (b.timer < 0 || (near(b, me) < 34 && me.running) || (this.leap > 0 && this.leap < 0.12 && near(b, me) < 60)) { b.mood = 'fly'; b.timer = 3 + 5 * this.rand(); this.once('flies', 6); } }
  }
  /** The owner of a burrow. It hears small feet, lifts its head, and then it comes. */
  private sleeper(q: Host, dt: number): void {
    const { me, town: T } = this, b = T.dens[q.den], o = q.who.body, n = b.nodes[b.nest], here = this.inside === b && !this.calm, d = near(o, me); o.ease(dt); o.crouch = q.mood === 'sleep' ? 1 : 0.2; const a0 = b.along(n.run, b.nest).yaw;
    if (q.mood === 'sleep') { const loud = here && d < 85 ? (me.speed < 4 ? 0 : me.running ? 1.5 : 0.36) * smooth(95, 22, d) : 0, was = q.wake; q.wake = clamp(q.wake + dt * (loud > 0 ? loud * (2 - mode.warn) : -0.42)); o.nod = q.wake > 0.5 ? 0.35 : -0.3; o.look = q.wake > 0.5 ? 0.6 * Math.sin(this.clock * 3) : 0; o.speed = 0; if (was <= 0.5 && q.wake > 0.5) this.once('stirs', 2); if (q.wake >= 1) { q.mood = 'up'; q.timer = 6; q.bit = false; this.news.push('wakes'); } return; }
    const go = (run: number, fast: number) => { const p = b.at(o.x, o.z), t = b.along(clamp(p.run + Math.sign(run - p.run) * 14, 0, n.run), b.nest); o.yaw = wrapAngle(o.yaw + clamp(wrapAngle(Math.atan2(t.x - o.x, t.z - o.z) - o.yaw), -5 * dt, 5 * dt)); o.speed = damp(o.speed, fast, 6, dt); o.x += Math.sin(o.yaw) * o.speed * dt; o.z += Math.cos(o.yaw) * o.speed * dt; const k = b.keep(o, 6); o.y = this.bed(o.x, o.z) - k.deep; return Math.abs(run - p.run); };
    q.timer -= dt; if (q.mood === 'up') { o.jaw = 0.8; if (here && q.timer < 5.3) { const e = go(this.at!.run, 78); if (!q.bit && near(o.mouth, me) < 9 && this.life.grace <= 0) { q.bit = true; this.wound(); } void e; } if (!here || q.timer < 0) { q.mood = 'back'; q.timer = 8; } return; }
    const e = go(n.run, 30); if (e < 6 || q.timer < 0) { q.mood = 'sleep'; q.wake = 0.2; Object.assign(o, { x: n.x + Math.cos(a0) * 5, z: n.z - Math.sin(a0) * 5, yaw: a0 + Math.PI, speed: 0 }); o.y = this.bed(o.x, o.z) - b.at(o.x, o.z).deep; this.once('sleeps', 8); }
  }
  /** Sun and shade. */
  private warm(dt: number): void { const was = this.heat, s = this.sun, k = SUN[this.stage] * (0.55 + 0.45 * mode.hunger); this.heat = clamp(this.heat + dt * (this.inside ? -0.24 * this.cool : k * (s > 0.45 ? s : s - 0.75)), 0, 1); if (was < 0.66 && this.heat >= 0.66) this.once('hot', 8); if (was > 0.4 && this.heat <= 0.4 && this.inside) this.once('cool', 15); if (this.heat >= 1 && !this.calm) { this.heat = 0.72; this.news.push('burns'); this.wound(); } }
  /** The middle-sized hunter. It comes back to what lies there, and goes after whatever moves. */
  private prowl(dt: number, seen: Me): void {
    const P = this.prowler, b = P.body, c = this.carcass; if (b.gone > 0 || this.life.legacy) return; if (this.calm) seen = { ...seen, safe: true };
    if (c && !P.after) { this.feast -= dt; if (this.feast < 0) { P.off = Math.max(P.off, 0); const d = near(b, c); if (d > 74) { b.ease(dt); b.go(dt, this.bed, LOW, Math.atan2(c.x - b.x, c.z - b.z), d > 320 ? 105 : 58, 3); if (d < 420) this.once('feeds', 14); } else { b.ease(dt); b.go(dt, this.bed, LOW, Math.atan2(c.x - b.x, c.z - b.z), 0, 3); b.nod = -0.8; b.jaw = 0.4 + 0.4 * Math.sin(this.clock * 6); } if (this.feast < -13) { this.feast = 15 + 7 * this.rand(); P.off = 5; } if (P.sees(seen) && d < 330) { P.mood = 'chase'; P.ran = 0; P.off = 0; this.news.push('seen'); this.feast = 12 + 6 * this.rand(); } return; } }
    // It goes for the nearest that it can see.
    let who = -1, you = seen; if (this.stage === 3) { let best = seen.hidden || seen.safe ? 1e9 : near(b, seen); this.mates.forEach((m, i) => { const q = m.body, still = m.run >= 0 || this.still(m); if (m.state === 'taken' || m.state === 'lies') return; const d = near(b, q); if (!still && d < best && (P.after ? i === this.hunted || d < best - 60 : true)) { best = d; who = i; you = { x: q.x, y: q.y, z: q.z, yaw: q.yaw, L: q.L, speed: q.speed, hidden: false, safe: seen.safe }; } }); if (P.after && this.hunted >= 0 && who < 0) you = { ...seen, hidden: true }; }
    const t = P.update(dt, this.bed, LOW, you, this.stage === 3 ? 118 : 126); if (P.after) this.hunted = who; if (t === 'bite' && who >= 0) { this.mates[who].state = 'taken'; this.mates[who].body.gone = 1e9; this.news.push('taken'); } else if (t) this.hear(t);
  }
  /** One of the group lies still when the player does, if it can see that. */
  private still(m: Mate): boolean { return this.low > 0.6 && m.state === 'line' && near(m.body, this.me) < SIGHT * 2.2 && m.body.speed < 6; }

  /** The last day: see the top. */
  private lead(dt: number, h: Wish): void {
    const { me, town: T, life } = this, R = this.goal, D = T.dens, here = this.inside; let front: { x: number; z: number; speed: number } = me, first = true, k = 0; const inHole = here ? this.at!.run : -1;
    for (const m of this.mates) {
      const b = m.body; if (m.state === 'taken') continue; b.ease(dt); k++; if (m.state === 'lies') continue; b.crouch = this.low > 0.5 && !here ? 1 : 0.1;
      if (m.run >= 0) { const den = this.hole!, to = here === den ? Math.max(3, Math.min(den.nodes[den.nest].run + 6, inHole - 5 - 11 * k)) : -6, v = clamp((to - m.run) * 4, -74, 74); m.run += v * dt; const p = den.along(clamp(m.run, 0, 1e3), den.nest), s = (k % 2 ? 1 : -1) * 4.2; b.x = p.x + Math.cos(p.yaw) * s; b.z = p.z - Math.sin(p.yaw) * s; b.y = this.bed(p.x, p.z) - p.deep; b.speed = Math.abs(v); b.yaw = wrapAngle(b.yaw + clamp(wrapAngle(p.yaw + (v < -3 ? Math.PI : 0) - b.yaw), -8 * dt, 8 * dt)); if (m.run <= 0 && here !== den) { m.run = -1; const q = den.door; b.x = q.x - Math.sin(den.yaw) * (q.r + 2); b.z = q.z - Math.cos(den.yaw) * (q.r + 2); b.y = this.bed(b.x, b.z); } front = b; first = false; continue; }
      const d = near(b, front), sight = first ? SIGHT * 1.15 : SIGHT; if (m.state === 'lost') { b.go(dt, this.bed, LOW, b.yaw + 0.4 * Math.sin(this.clock * 2 + b.seed * 9), 0, 3); b.nod = 0.5; b.look = 0.9 * Math.sin(this.clock * 1.7 + b.seed * 7); if (near(b, me) < FIND || (d < FIND && !first && front.speed < 90)) { m.state = 'line'; this.once('joins', 1); } continue; }
      if (here && this.hole === here && first) { const q = here.door; b.go(dt, this.bed, LOW, Math.atan2(q.x - b.x, q.z - b.z), 84, 9); if (near(q, b) < q.r) m.run = 1; }
      else if (here && !first) { const q = here.door; b.go(dt, this.bed, LOW, Math.atan2(q.x - b.x, q.z - b.z), 84, 9); if (near(q, b) < q.r) m.run = 1; }
      else if (this.low > 0.5) b.go(dt, this.bed, LOW, b.yaw, 0, 3); else { b.go(dt, this.bed, LOW, Math.atan2(front.x - b.x, front.z - b.z), clamp((d - 17) * 4, 0, 96), 9); if (d > sight) { m.state = 'lost'; this.once('left', 2); } } front = b; first = false;
    }
    if (this.left < 2 && life.alive) { life.alive = false; life.deaths++; this.news.push('alone'); return; }
    if (here) { const all = this.mates.every((m) => m.state === 'taken' || m.run >= 0), hereGoal = here === R; if (hereGoal && this.leg < ROUTE.length && all && !this.trouble) { this.fuse -= dt; if (this.fuse < 0) { this.trouble = true; this.fuse = 9; this.news.push(this.leg ? 'owner' : 'falls'); this.leg++; } } else if (this.trouble && here === D[ROUTE[this.leg - 1]]) { this.fuse -= dt; if (this.fuse < 0) { this.fuse = 5; this.wound(); } } }
    else { if (this.trouble && this.mates.every((m) => m.state === 'taken' || m.run < 0)) { this.trouble = false; this.fuse = 2.4; const q = this.goal?.door ?? HOLLOW, P = this.prowler, a = Math.atan2(q.x - me.x, q.z - me.z), e = near(q, me), s = this.leg % 2 ? 1 : -1; if (!P.after) { const at = (f: number, g: number) => on(me.x + Math.sin(a) * e * f + Math.cos(a) * s * g, me.z + Math.cos(a) * e * f - Math.sin(a) * s * g); P.way = [at(0.55, -260), at(0.5, 330), at(0.1, 420), at(0.9, 380)]; P.off = Math.min(P.off, 2); if (near(P.body, me) > 600) { const b = at(0.6, 560); P.body.x = b.x; P.body.z = b.z; } } } if (this.leg === ROUTE.length - 1 && !this.shut && near(me, D[ROUTE[this.leg]].door) < 110) { this.shut = true; this.news.push('shut'); } }
    // In the hollow they lie down side by side, one after the other, as long as the player lies still.
    if (!this.goal && near(me, HOLLOW) < HOLLOW.r * 0.8) { this.once('hollow', 99); const ready = this.mates.filter((m) => m.state === 'line' && m.run < 0 && near(m.body, me) < SIGHT); if (this.low > 0.6) { const s = ready[0]; this.place = s ? this.place + dt : 0; if (s && this.place > 0.25) { const side = this.lying % 2 ? -1 : 1, off = side * (Math.floor(this.lying / 2) + 1) * me.L * 0.2, q = on(me.x + Math.cos(me.yaw) * off, me.z - Math.sin(me.yaw) * off), b = s.body, e = near(b, q); b.crouch = 0.5; b.yaw = wrapAngle(b.yaw + clamp(wrapAngle((e < 9 ? me.yaw : Math.atan2(q.x - b.x, q.z - b.z)) - b.yaw), -7 * dt, 7 * dt)); const v = Math.min(e / Math.max(dt, 1e-4), 34); b.x += ((q.x - b.x) / (e || 1)) * v * dt; b.z += ((q.z - b.z) / (e || 1)) * v * dt; b.y = this.bed(b.x, b.z); b.speed = e > 1 ? v : 0; if (e < 1 && Math.abs(wrapAngle(me.yaw - b.yaw)) < 0.1) { s.state = 'lies'; b.speed = 0; b.crouch = 1; this.lying++; this.place = 0; this.news.push('lies'); } } if (this.lying >= this.left && this.left > 0 && !life.legacy) { life.legacy = 1; this.news.push('safe'); } } else if (this.lying && me.speed > 6) { for (const m of this.mates) if (m.state === 'lies') m.state = 'line'; this.lying = 0; this.once('rises', 3); } }
    void h;
  }
  /** The hole that the group is in, or about to go into. */ private get hole(): Burrow | null { return this.inside ?? this.town.dens.find((d) => d === this.last) ?? null; } private get last(): Burrow { return this.town.dens[ROUTE[this.trouble ? this.leg - 1 : Math.min(this.leg, ROUTE.length - 1)]]; }

  /** What the arrow points to. */
  target(): Spot | null {
    const { me, life, town: T } = this, S = this.stage; if (S === 3) { if (life.legacy) return null; if (this.inside) return this.trouble ? this.inside.door : null; const lost = this.mates.find((m) => m.state === 'lost'); if (lost) return lost.body; return this.goal?.door ?? (near(me, HOLLOW) < HOLLOW.r * 0.6 ? null : HOLLOW); }
    if (this.hunter.after) return this.inside ? null : this.shelter(); if (S === 0) return this.pick(); const host = this.hosts.find((q) => T.dens[q.den] === this.inside);
    if (S === 1) { if (this.inside) { if (host?.mood === 'up') return this.inside.door; const g = this.bugs.find((b) => T.dens[b.den] === this.inside); return g ?? this.inside.door; } return this.pick(); }
    if (this.heat > 0.8) return this.inside ? null : this.shelter(); if (this.inside) return this.heat > 0.3 || this.feast < 0 ? null : this.inside.door; return this.feast < 0 ? this.shelter() : this.carcass;
  }
  /** The nearest door. */ shelter(): Spot { const m = this.me; return this.town.dens.map((d) => d.door).sort((a, b) => near(a, m) - near(b, m))[0]; }
  private meant: Bug | null = null;
  /** The one to go for. It stays the same until another is clearly nearer. */
  private pick(): Spot | null { const { me } = this, way = (b: Bug) => (b.den >= 0 ? near(this.town.dens[b.den].door, me) : near(b, me)), f = [...this.bugs].sort((a, b) => way(a) - way(b))[0] ?? null; if (!f || !this.meant || !this.bugs.includes(this.meant) || way(f) < way(this.meant) * 0.6) this.meant = f; const b = this.meant; return b && b.den >= 0 ? this.town.dens[b.den].door : b; }
}
