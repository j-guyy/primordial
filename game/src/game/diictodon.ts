import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import { near, type Me, type Spot } from './basin.ts';
import { Burrow, old, type Dug, type Place } from './burrow.ts';
import { running, STILL, walking, type Wish } from './dimetrodon.ts';
import { bounded, FLOOD, ground, LOW, lumps, site, solid, TREES, type Bed, type Site } from './leeukloof.ts';
import { FloodNight, NIGHT, type NightWord } from './flood-night.ts';
import type { Life, Stage } from './life.ts';
import { mode } from './mode.ts';
import { HOME, Town, Treader } from './town.ts';

/**
 * The life of Diictodon, which is the life of a burrow. Born in one, it eats what a parent scratches free beside the door. Then it digs its own: it picks the ground, steers round hard lumps and
 * carries the earth away. Half grown it follows roots under the ground while a hunter listens above. No graphics here.
 */
export const DIICTODON_STAGES: Stage[] = [{ name: 'Newborn', length: 11, food: 10 }, { name: 'Young', length: 21, food: 8 }, { name: 'Half grown', length: 33, food: 5 }, { name: 'Grown', length: 45, food: 0 }];
export type Word = NightWord | 'watch' | 'clear' | 'chased' | 'in' | 'out' | 'eats' | 'caught' | 'seen' | 'aims' | 'miss' | 'lost' | 'hurt' | 'dead' | 'grown' | 'starts' | 'low' | 'hot' | 'root' | 'wet' | 'stone' | 'close' | 'full' | 'dumps' | 'heaped' | 'chamber' | 'home' | 'comes' | 'digs' | 'leaves' | 'smells' | 'hears' | 'above' | 'rears' | 'slams' | 'quiet' | 'found';
/** Something to eat: a sprout that the parent has laid bare, or a root under the ground. */
export interface Morsel extends Spot { left: number; rest: number; yaw: number; size: number }
/** How much of a tunnel the young one has to dig, and into how many directions it then widens the end. */ export const LONG = 150, SIDES = 6;
/** Half the width of a tunnel that somebody of this length digs. */ export const bore = (L: number): number => 1.6 + L * 0.235;
const PACK = 46;

export class Diictodon {
  readonly kind = 'diictodon'; readonly town: Town; readonly life: Life; readonly bed: Bed; readonly news: Word[] = []; readonly me = { x: 0, y: 0, z: 0, yaw: 0, L: 11, speed: 0, turn: 0, stamina: 1, running: false, snap: 0, back: false }; calm = false;
  readonly sky = { dust: 0, dusk: 0, dark: 0, moon: 0 }; /** What there is to eat now. */ food: Morsel[] = []; /** The burrow that it is in. */ inside: Burrow | null = null; /** Its own. */ own: Burrow | null = null; /** Where in the burrow it is. */ at: Place | null = null; /** How hard it digs: 0 to 1. */ digging = 0; /** The earth under it that it has not carried away: 0 to 1. */ load = 0; /** Which sides of the chamber are done. */ sides = new Set<number>(); readonly parent: Treader; /** The last chapter. */ readonly night: FloodNight; /** What the parent is doing. */ care: 'walk' | 'scratch' | 'rest' | 'watch' | 'charge' = 'rest';
  /** How loud it has been under the ground, and the hunter that listens for it. */ noise = 0; ear: { mood: 'none' | 'comes' | 'listens' | 'rears' | 'leaves'; timer: number; aim: Spot } = { mood: 'none', timer: 0, aim: { x: 0, z: 0 } }; /** How much the ground shakes. */ quake = 0; private rand: () => number; private tend = 0; private spot: Spot = HOME; private part = 0; private said: Partial<Record<Word, number>> = {}; private clock = 0; private dump = 0; private drift = 0; private pass = 0; private still = 0;
  constructor(life: Life, bed: Bed = ground, seed = 1) { this.life = life; this.bed = bed; this.town = new Town(bed, seed + 20); this.rand = rng(811 + seed); this.night = new FloodNight(bed); this.parent = new Treader('diictodon', 44, { x: HOME.x, z: HOME.z }, 0.5); }
  get stage(): number { return this.life.stage; }
  get mouth(): Spot { const m = this.me; return { x: m.x + Math.sin(m.yaw) * m.L * 0.46, z: m.z + Math.cos(m.yaw) * m.L * 0.46 }; }
  get home(): Burrow { return this.town.dens[0]; }
  /** Out of sight and out of reach of anything that only looks. */ get hidden(): boolean { return !!this.inside && !!this.at && this.at.run > this.me.L * 0.7; }
  /** What the ground is like where it stands. */ get site(): Site { return site(this.mouth.x, this.mouth.z, this.bed); }
  /** How much of the home is dug: 0 to 1. */ get done(): number { return this.own ? clamp(this.own.tip.run / LONG) : 0; }

  begin(): void { this.life.restart(); this.news.length = 0; this.settle(); }
  private settle(): void {
    const S = this.stage, { me, town: T } = this; this.night.end(); T.grazer.gone = 0; T.gorgon.body.gone = T.small.body.gone = 0; this.food = []; this.inside = null; this.at = null; this.digging = this.load = this.noise = this.quake = this.part = this.dump = this.still = this.drift = this.pass = 0; this.ear.mood = 'none'; this.said = {}; T.reset(); T.siege = null; Object.assign(me, { L: this.life.now.length, speed: 0, turn: 0, stamina: 1, running: false, snap: 0, back: false });
    T.small.way = [0, 1, 2, 3, 4, 5].map((i) => { const a = this.home.yaw + Math.PI + 0.6 + i * 2.3, r = i % 2 ? 560 : 250; return { x: HOME.x + Math.sin(a) * r, z: HOME.z + Math.cos(a) * r }; }); if (S === 0) { const D = this.home.door, yaw = this.home.yaw + Math.PI; this.care = 'rest'; this.tend = 1.2; Object.assign(this.parent, { x: D.x + Math.sin(yaw) * 52, z: D.z + Math.cos(yaw) * 52, yaw, gone: 0 }); this.sprout(D.x + Math.sin(yaw) * 46, D.z + Math.cos(yaw) * 46, 2); this.put(D.x + Math.sin(yaw) * 18, D.z + Math.cos(yaw) * 18, yaw); T.small.off = 9 * mode.peace; T.gorgon.body.x = 900; T.gorgon.body.z = -900; }
    else if (S === 1) { this.own = null; this.sides.clear(); const D = this.home.door, yaw = this.home.yaw + Math.PI; this.put(D.x + Math.sin(yaw) * 40, D.z + Math.cos(yaw) * 40, yaw); T.gorgon.off = 12 * mode.peace; this.life.food = 0; }
    else { this.own ??= this.ready(); const r = bore(this.life.now.length); for (const n of this.own.nodes) n.r = Math.max(n.r, r); const nest = this.own.nodes[this.own.nest]; nest.r = Math.max(nest.r, this.life.now.length * 0.62); this.own.rev++; if (S === 3 && !this.life.legacy) { this.night.begin(this.own, LOW); T.gorgon.body.gone = T.small.body.gone = 1e9; for (const f of [...T.folk.map((o) => o.body), ...T.others.all, T.grazer]) f.gone = 1e9; } const q = nest; this.enter(this.own); this.put(q.x, q.z, this.own.along(q.run, this.own.nest).yaw + Math.PI); this.at = this.own.at(q.x, q.z); if (S === 2) for (let i = 0; i < 3; i++) this.root(); }
    me.y = this.bed(me.x, me.z) - (this.at?.deep ?? 0);
  }
  private put(x: number, z: number, yaw: number): void { Object.assign(this.me, { x, z, yaw: wrapAngle(yaw) }); }
  /** A home as the young one digs it, for a life that starts again after that. */
  ready(): Burrow { const s = this.best(HOME); let yaw = 0, most = -1; for (let i = 0; i < 24; i++) { const a = i * 0.262, b = old(s.x, s.z, a, bore(21), LONG, 0.4, 13), clear = Math.min(20, ...b.nodes.flatMap((n) => lumps(n.x, n.z, 22).map((l) => near(l, n) - l.r))); if (clear > most) { most = clear; yaw = a; } } return old(s.x, s.z, yaw, bore(21), LONG, 0.4, 13); }
  /** The closest good place to dig, away from the doors of others. */
  best(from: Spot): Spot { for (let i = 0; i < 900; i++) { const a = i * 2.4, d = 30 + 15 * Math.sqrt(i), p = { x: from.x + Math.sin(a) * d, z: from.z + Math.cos(a) * d }; if (site(p.x, p.z, this.bed) === 'good' && this.bed(p.x, p.z) > FLOOD + 5 && this.town.dens.every((o) => o.nodes.every((n) => near(n, p) > 95))) return p; } return from; }

  update(dt: number, h: Wish, playing = true): void {
    const { me, life, town: T } = this, S = this.stage; this.clock += dt; T.calm = this.calm; me.L = life.length; if (playing) life.update(dt); const alive = life.alive && playing, k = alive ? h : STILL; this.walk(dt, k);
    const seen: Me = { x: me.x, y: me.y, z: me.z, yaw: me.yaw, L: me.L, speed: me.speed, hidden: this.hidden, safe: !life.alive || life.grace > 0 || !playing }; T.update(dt, seen, this.inside && this.at ? { den: this.inside, run: this.at.run } : null, { big: S === 1, little: S === 0 }); if (!alive) return;
    for (const t of T.told) { if (t.who === (S ? 'gorgonops' : 'charassognathus')) { if (t.what === 'bite') this.wound(); else if (t.what !== 'caught') this.news.push(t.what as Word); } }
    if (S === 0) this.nursery(dt); if (S < 3) this.eat(dt, k); if (S === 1) this.build(dt, k); if (S === 2) this.listen(dt); if (S === 3) this.flood(dt, k); this.weather(dt);
    if (!life.adult && life.grow()) { this.news.push('grown'); this.settle(); life.grace = Math.max(life.grace, 5); life.wound = 0; }
  }
  private wound(): void { const b = this.life.bite(); if (b === 'safe') return; this.news.push(b as Word); }
  /** Says something again only after a while. */
  private once(w: Word, gap = 4): void { if (this.clock - (this.said[w] ?? -99) < gap) return; this.said[w] = this.clock; this.news.push(w); }

  private enter(b: Burrow): void { this.inside = b; this.at = b.at(this.me.x, this.me.z); }
  private walk(dt: number, h: Wish): void {
    const { me } = this, L = me.L, hard = Math.min(1, Math.hypot(h.x, h.z)), want = hard > 0.1 ? Math.atan2(h.x, h.z) : me.yaw; me.snap = Math.max(0, me.snap - dt); me.back = false; me.running = h.run && hard > 0.1 && me.stamina > (me.running ? 0 : 0.25); me.stamina = clamp(me.stamina + dt * (me.running ? -1 / 4.5 : 1 / 3.5));
    this.pass -= dt; if (this.inside) return this.crawl(dt, h, hard, want); this.digging = damp(this.digging, this.dump > 0 ? 0.8 : 0, 8, dt); const need = wrapAngle(want - me.yaw);
    me.turn = damp(me.turn, hard > 0.1 ? clamp(need * 8, -6, 6) : 0, 12, dt); me.yaw = wrapAngle(me.yaw + me.turn * dt); me.speed = damp(me.speed, L * (me.running ? running(L) * 1.25 : walking(L) * 1.1) * hard * (Math.abs(need) > 1.5 ? 0.35 : 1), me.running ? 6 : 9, dt); me.x += Math.sin(me.yaw) * me.speed * dt; me.z += Math.cos(me.yaw) * me.speed * dt; solid(me, L * 0.13); bounded(me);
    const T = this.town; for (const o of [T.gorgon.body, T.small.body, T.grazer, ...T.others.heavy, ...T.folk.filter((f) => f.mood !== 'in').map((f) => f.body), ...(this.stage ? [] : [this.parent])]) { if (o.gone > 0) continue; const d = near(me, o), room = o.L * (o.L > 100 ? 0.12 : 0.17) + L * 0.14; if (d < room && d > 0.1) { me.x += ((me.x - o.x) / d) * (room - d); me.z += ((me.z - o.z) / d) * (room - d); } }
    me.y = this.bed(me.x, me.z); const X = this.night.exit, O = this.own; if (X && O && !this.night.held && hard > 0.2 && this.pass < 0 && near(X, me) < O.door.r + L * 0.16 && Math.abs(wrapAngle(want - X.yaw - Math.PI)) < 1.15) { me.x = X.x; me.z = X.z; me.yaw = wrapAngle(X.yaw + Math.PI); this.drift = me.speed; this.enter(O); this.pass = 0.5; this.news.push('in'); return; }
    if (hard > 0.2 && this.pass < 0) for (const b of [...T.dens, ...(this.own ? [this.own] : [])]) { const D = b.door; if (near(D, me) < D.r + L * 0.16 && (Math.abs(wrapAngle(want - b.yaw)) < 1.15 || (near(D, me) > 2 && Math.abs(wrapAngle(want - Math.atan2(D.x - me.x, D.z - me.z))) < 0.9)) && D.r > L * 0.2) { me.x = D.x; me.z = D.z; me.yaw = b.yaw; this.drift = me.speed; this.enter(b); this.pass = 0.5; this.news.push('in'); return; } }
  }
  /** Under the ground. Where it is too narrow to turn round it goes backwards, as anybody in a tunnel does. */
  private crawl(dt: number, h: Wish, hard: number, want: number): void {
    const { me, life, night: N } = this, L = me.L, b = this.inside!, p = b.at(me.x, me.z), wide = p.r > L * 0.52, line = Math.abs(wrapAngle(p.yaw - me.yaw)) < Math.PI / 2 ? p.yaw : wrapAngle(p.yaw + Math.PI), need = wrapAngle(want - me.yaw), free = (a: number, d = 0.46) => b.room(me.x + Math.sin(a) * L * d, me.z + Math.cos(a) * L * d) > bore(L) * 0.3 || (p.run < L * 0.7 && Math.cos(a - b.yaw) < -0.5) || (!!N.exit && b === this.own && near(me, N.exit) < L * 0.8 && Math.cos(a - N.exit.yaw) > 0.5), digs = h.hold && b === this.own && this.stage > 0 && !life.legacy && this.load < 1 && !this.night.held && !(this.stage === 3 && (p.run < NIGHT.at + NIGHT.reach || this.night.exit)); let go = 0, aim = me.yaw;
    if (hard > 0.1 && digs) { go = Math.abs(need) > 0.45 ? 0 : 1; aim = want; } else if (hard > 0.1) { if (!wide && Math.abs(need) > 1.75) { me.back = true; go = -1; aim = line; } else { let way: number | null = null; for (let i = 0; i < 9 && way === null; i++) for (const s of [1, -1]) if (free(want + s * i * 0.17) && free(want + s * i * 0.17, 0.25)) { way = want + s * i * 0.17; break; } aim = way ?? (wide ? want : line); go = way === null ? (wide ? 0.5 : 0) : Math.abs(wrapAngle(aim - me.yaw)) > 0.8 ? 0.2 : 1; } }
    const rate = digs ? 3 : 5; me.turn = damp(me.turn, clamp(wrapAngle(aim - me.yaw) * 7, -rate, rate), 12, dt); me.yaw = wrapAngle(me.yaw + me.turn * dt); const face = { x: me.x + Math.sin(me.yaw) * L * 0.46, z: me.z + Math.cos(me.yaw) * L * 0.46 }, wall = b.room(face.x, face.z) < bore(L) * 0.55, dig = digs && wall && Math.abs(hard > 0.1 ? need : 0) < 0.6; this.digging = damp(this.digging, dig || (digs && this.part > 0) ? 1 : 0, 10, dt); if (dig && go === 0) go = 1;
    const fast = dig ? this.advance(dt, face) : digs && go > 0 && wall ? 0 : L * walking(L) * (me.running ? 1.9 : 1.15) * Math.abs(go); this.drift = damp(this.drift, go < 0 ? -fast : fast, 10, dt); me.speed = Math.abs(this.drift); me.back = this.drift < -1; const v = this.drift * dt; me.x += Math.sin(me.yaw) * v; me.z += Math.cos(me.yaw) * v;
    const q = (this.at = b.keep(me, L * 0.15)); me.y = this.bed(me.x, me.z) - q.deep; const X = N.exit; if (X && b === this.own && q.i >= X.node && near(me, X) < L * 0.3 && this.pass < 0 && hard > 0.2 && Math.cos(want - X.yaw) > 0.25) { this.inside = null; this.at = null; me.x = X.x + Math.sin(X.yaw) * (bore(L) + L * 0.3); me.z = X.z + Math.cos(X.yaw) * (bore(L) + L * 0.3); me.y = this.bed(me.x, me.z); this.pass = 0.5; this.news.push('out'); return; }
    // At night the door is full of earth and water.
    if (N.on && !N.done && b === this.own) { if (q.run < NIGHT.at) { const a = b.along(NIGHT.at + 0.5, q.i); me.x = a.x; me.z = a.z; this.at = b.at(me.x, me.z); me.y = this.bed(me.x, me.z) - a.deep; } return; }
    if (q.run < L * 0.2 && this.pass < 0 && hard > 0.2 && Math.cos(want - b.yaw) < -0.25) { const D = b.door; this.inside = null; this.at = null; me.x = D.x - Math.sin(b.yaw) * (D.r + L * 0.32); me.z = D.z - Math.cos(b.yaw) * (D.r + L * 0.32); me.y = this.bed(me.x, me.z); this.pass = 0.5; this.news.push('out'); }
  }
  /** Digs on, and says how fast it gets ahead. */
  private advance(dt: number, face: Spot): number {
    const { me } = this, b = this.own!, S = this.stage, D = b.door, soft = S === 1 && site(D.x, D.z, this.bed) === 'hot' ? 0.6 : 1, by = (S === 1 ? 17 : 21) * soft * dt; if (this.part > 0) return 0; const p = b.at(face.x, face.z), N = this.night; if (S === 3) { const up = N.rises(face, me.yaw); this.load = Math.min(1, this.load + dt / 3.1); if (this.load >= 1) this.once('full', 6); if (!up) return 0; const r = b.dig(N.start, me.yaw + clamp(wrapAngle(N.way - me.yaw), -0.3, 0.3), 7.5 * dt, bore(me.L), N.rise); if (r !== 'earth' && r !== 'open') this.once(r as Word, 2.2); N.came(); return r === 'earth' ? 7.5 : r === 'open' ? me.L * 0.5 : 0; } if (S === 1 && p.run < b.tip.run - 45) { this.once('close', 4); return 0; } const r: Dug = b.dig(p, me.yaw, by, bore(me.L)); if (r === 'open') return me.L * walking(me.L) * 0.6; if (r !== 'earth') { this.once(r as Word, 2.2); return 0; }
    if (S === 1) { this.load = Math.min(1, this.load + by / PACK); if (this.load >= 1) this.once('full', 6); } else this.noise = Math.min(1.2, this.noise + dt * 0.19); return by / dt;
  }

  /** The newborn and its parent. */
  private nursery(dt: number): void {
    const { parent: P, town: T } = this, f = T.small, D = this.home.door, d = near(f.body, D); this.tend -= dt; P.ease(dt); const threat = d < 330 && f.off < 2 && !this.hidden;
    if (threat && this.care !== 'watch' && this.care !== 'charge') { this.care = 'watch'; this.tend = 2.1 * mode.warn; this.news.push('watch'); f.off = Math.max(f.off, 0.9 * mode.warn); } if (f.after && near(P, f.body) < 105 && this.care !== 'charge') { this.care = 'charge'; this.tend = 3; }
    if (this.care === 'watch') { P.go(dt, this.bed, LOW, Math.atan2(f.body.x - P.x, f.body.z - P.z), 0, 4); P.nod = 0.9; if (this.tend < 0 && !f.after) { this.care = 'rest'; this.tend = 1; if (d > 380) this.news.push('clear'); } return; }
    if (this.care === 'charge') { P.go(dt, this.bed, LOW, Math.atan2(f.body.x - P.x, f.body.z - P.z), 84, 5); P.jaw = 1; if (near(P, f.body) < 42) { if (f.after) this.news.push('chased'); f.mood = 'roam'; f.off = 11 * mode.peace; const a = Math.atan2(f.body.x - D.x, f.body.z - D.z); f.way = [0, 1, 2, 3, 4].map((i) => ({ x: D.x + Math.sin(a + i * 1.2) * 430, z: D.z + Math.cos(a + i * 1.2) * 430 })); this.tend = -1; } if (this.tend < 0) { this.care = 'rest'; this.tend = 0.8; } return; }
    if (this.care === 'walk') { const e = near(P, this.spot); P.go(dt, this.bed, LOW, Math.atan2(this.spot.x - P.x, this.spot.z - P.z), 34, 3); if (e < 16 || this.tend < 0) { this.care = 'scratch'; this.tend = 2.1; } }
    else if (this.care === 'scratch') { P.go(dt, this.bed, LOW, P.yaw, 0); P.dig = 1; P.nod = -0.5; if (this.tend < 0) { const m = P.mouth; this.sprout(m.x, m.z, 2); this.care = 'rest'; this.tend = 2.6; this.news.push('found'); } }
    else { P.go(dt, this.bed, LOW, P.yaw, 0); P.nod = -0.4; P.jaw = 0.3 + 0.3 * Math.sin(this.clock * 8); if (this.tend < 0 && this.food.filter((o) => o.left > 0).length < 3) { this.care = 'walk'; this.tend = 6; for (let i = 0; i < 20; i++) { const a = this.home.yaw + Math.PI + (this.rand() - 0.5) * 2.4, r = 62 + 95 * this.rand(); this.spot = { x: D.x + Math.sin(a) * r, z: D.z + Math.cos(a) * r }; if (near(this.spot, P) > 45 && TREES.every((t) => near(t, this.spot) > 60)) break; } } }
  }
  private sprout(x: number, z: number, n: number): void { for (let i = 0; i < n; i++) { const a = i * 3 + this.rand() * 2, r = 9 + 7 * this.rand(); this.food.push({ x: x + Math.sin(a) * r, z: z + Math.cos(a) * r, left: 1, rest: 0, yaw: a, size: 8 + 3 * this.rand() }); } }
  /** A root that can be reached from the tunnels, and no lump in front of it. */
  private root(): void { const b = this.own!; for (let i = 0; i < 300; i++) { const n = b.nodes[9 + Math.floor(this.rand() * (b.nodes.length - 9))], a = this.rand() * 6.28, d = 75 + 70 * this.rand(), p = { x: n.x + Math.sin(a) * d, z: n.z + Math.cos(a) * d }; if (b.nodes.some((o) => near(o, p) < (o.run < 30 ? 90 : 62)) || this.food.some((f) => near(f, p) < 80) || lumps(p.x, p.z, 16).length || TREES.some((t) => near(t, p) < 55) || this.bed(p.x, p.z) < FLOOD) continue; this.food.push({ ...p, left: 1, rest: 1, yaw: a, size: 26 + 8 * this.rand() }); return; } }
  /** What it would bite now. */
  get bite(): Morsel | null { const m = this.mouth, L = this.me.L; if (this.stage === 0 ? this.inside : !this.inside) return null; return this.food.filter((f) => f.left > 0 && f.rest > 0.5 && near(f, m) < (this.stage ? 15 : 3 + L * 0.5)).sort((a, b) => near(a, m) - near(b, m))[0] ?? null; }
  private eat(dt: number, h: Wish): void { const { me, life } = this; for (const f of this.food) f.rest = Math.min(1, f.rest + dt * 1.6); this.food = this.food.filter((f) => f.left > 0); if (!h.bite || me.snap > 0) return; me.snap = 0.34; const f = this.bite; if (!f) return; f.left -= this.stage ? 0.25 : 0.5; this.news.push('eats'); if (this.stage) this.noise = Math.min(1.2, this.noise + 0.08); if (f.left > 0.01) return; f.left = 0; life.eat(); this.news.push('caught'); if (this.stage === 2) this.root(); }

  /** The young one digs its home. */
  private build(dt: number, h: Wish): void {
    const { me, life } = this; if (!this.own) { const s = this.site; if (h.hold && me.speed < me.L) { this.part += dt; this.digging = Math.max(this.digging, 0.8); if (s === 'root' || this.town.dens.some((b) => b.nodes.some((n) => near(n, this.mouth) < 60))) { this.once('root'); this.part = 0; } if (this.part > 0.9) { const q = this.mouth; this.own = new Burrow(q.x, q.z, me.yaw, bore(me.L)); this.part = 0; this.load = 0.1; me.x = q.x; me.z = q.z; this.enter(this.own); this.news.push('starts'); if (s !== 'good') this.once(s as Word); } } else this.part = 0; return; }
    const b = this.own, D = b.door; if (b.tip.run > 24 && this.bed(D.x, D.z) < FLOOD) { this.news.push('wet'); this.inside = null; this.at = null; this.own = null; this.load = 0; life.food = 0; me.x = D.x - Math.sin(b.yaw) * 22; me.z = D.z - Math.cos(b.yaw) * 22; return; }
    // Earth is thrown out behind the door, or carried off and scattered.
    if (!this.inside && this.load > 0.02 && (h.hold || this.dump > 0)) { if (this.dump <= 0) { this.dump = 0.55; } this.dump -= dt; if (this.dump <= 0) { const far = near(me, D); if (far < 75) b.heap = Math.min(1, b.heap + 0.3 * this.load); this.load = 0; this.dump = 0; b.rev++; this.news.push(far < 75 ? 'heaped' : 'dumps'); } } else this.dump = 0;
    b.heap = Math.max(0, b.heap - dt * 0.006); if (b.heap > 0.5 && !this.town.lure && !this.town.siege && !this.calm) this.town.lure = { x: D.x, z: D.z, den: b };
    const tip = b.tip, end = this.inside === b && tip.run >= LONG && near(me, tip) < me.L * 0.75; life.food = Math.min(life.now.food - 2, Math.floor((6 * tip.run) / LONG + 1e-6)); if (tip.run >= LONG && this.part === 0) { this.part = 1e-3; this.once('chamber', 99); }
    if (this.part > 0) { this.load = Math.min(this.load, 0.98); if (end && h.hold) { const s = Math.floor(((wrapAngle(me.yaw) + Math.PI) / (Math.PI * 2)) * SIDES) % SIDES; if (!this.sides.has(s)) { this.part += dt; if (this.part > 0.55) { this.part = 1e-3; this.sides.add(s); tip.r = lerp(bore(me.L), me.L * 0.8, this.sides.size / SIDES); b.rev++; this.news.push('eats'); } } } life.food = 6 + Math.floor((2 * this.sides.size) / SIDES); tip.r = Math.max(tip.r, me.L * 0.53); if (this.sides.size >= SIDES) { life.food = life.now.food; b.nest = b.nodes.length - 1; this.news.push('home'); } }
  }
  /** Roots, and a hunter that puts its ear to the ground. */
  private listen(dt: number): void {
    const { me, ear: E, town: T } = this, g = T.gorgon.body, busy = this.digging > 0.3 || me.speed > me.L * 0.35; this.still = busy ? 0 : this.still + dt; if (this.digging < 0.3) this.noise = Math.max(0, this.noise - dt * 0.11); E.timer -= dt; const d = near(g, me); this.quake = damp(this.quake, E.mood === 'comes' && g.speed > 30 ? smooth(700, 120, d) * (0.5 + 0.5 * Math.sin(this.clock * 9) ** 8) : 0, 9, dt);
    if (E.mood === 'none') { if (this.noise > 0.62 && !this.calm && T.siege === null && this.life.grace <= 0) { E.mood = 'comes'; E.timer = 14; T.led = true; if (d > 620) { const a = this.rand() * 6.28; g.x = me.x + Math.sin(a) * 640; g.z = me.z + Math.cos(a) * 640; } this.news.push('hears'); } return; }
    g.ease(dt); const go = (q: Spot, fast: number) => g.go(dt, this.bed, LOW, Math.atan2(q.x - g.x, q.z - g.z), fast, 3);
    if (E.mood === 'comes') { go(me, d < 200 ? 90 : 165); if (d < 62 || E.timer < 0) { E.mood = 'listens'; E.timer = 4.2; this.still = 0.01; this.news.push('above'); } }
    else if (E.mood === 'listens') { g.go(dt, this.bed, LOW, g.yaw, 0); g.nod = -0.8; g.look = 0.6 * Math.sin(this.clock * 2); if (this.still === 0 && E.timer < 4.2 - 0.75 * mode.warn) { E.mood = 'rears'; E.timer = 0.95 * mode.warn; E.aim = { x: me.x, z: me.z }; this.news.push('rears'); } else if (E.timer < 0) { E.mood = 'leaves'; E.timer = 5; this.noise = 0; this.news.push('quiet'); } }
    else if (E.mood === 'rears') { g.go(dt, this.bed, LOW, Math.atan2(E.aim.x - g.x, E.aim.z - g.z), 0, 5); g.nod = 0.8; g.jaw = 1; if (E.timer < 0) { this.quake = 1; this.news.push('slams'); if (near(me, E.aim) < 44 && this.life.grace <= 0) this.wound(); E.mood = 'leaves'; E.timer = 6; this.noise = 0; } }
    else { const a = Math.atan2(g.x - me.x, g.z - me.z); go({ x: g.x + Math.sin(a) * 300, z: g.z + Math.cos(a) * 300 }, 95); if (E.timer < 0) { E.mood = 'none'; T.led = false; T.gorgon.mood = 'roam'; T.gorgon.off = 9; } }
  }
  /** The last night: see `flood-night.ts`. */
  private flood(dt: number, h: Wish): void {
    const { me, night: N, life } = this; if (!N.on) return; if (h.hold && this.load > 0.25 && this.inside && this.at && this.at.run < NIGHT.at + NIGHT.reach && this.dump <= 0) this.dump = 0.5; if (this.dump > 0) { this.digging = 1; this.dump -= dt; if (this.dump <= 0) { this.dump = 0; N.stop(this.load); this.load = 0; } } if (!this.inside) this.load = 0;
    if (h.bite && me.snap <= 0 && N.act(this.mouth, me.yaw, !!this.inside)) me.snap = 0.34; const q = N.held; if (q) { const m = this.mouth; q.x = m.x; q.z = m.z; q.yaw = me.yaw + 1.2; } const full = N.update(dt, this.calm); this.news.push(...N.news.splice(0)); if (full && life.alive && life.grace <= 0) { life.alive = false; life.deaths++; this.news.push('dead'); } if (N.done && !life.legacy) life.legacy = 1;
  }
  private weather(dt: number): void { const N = this.night, s = this.sky, bad = N.on && !N.done ? 1 : 0; s.dark = damp(s.dark, bad * (this.inside ? 0.1 : 0.72), 1.6, dt); s.moon = bad * 0.7; this.rain = damp(this.rain, bad, 0.5, dt); }
  /** How hard it rains. */ rain = 0;
  /** What the arrow points to. */
  target(): Spot | null {
    const { me, life, night: N } = this; if (this.stage === 3) { if (!N.on || N.done || !this.own) return null; if (N.held) return this.inside ? N.exit : N.dry; if (N.exit) return this.inside ? N.young.find((y) => y.state === 'nest') ?? null : N.exit; if (this.load >= 1 || (this.load > 0.25 && N.plug < 0.34)) { const a = this.own.along(NIGHT.at + 12, this.at?.i); return near(a, me) < NIGHT.reach * 0.8 ? null : a; } return this.own.nodes.length && N.up > 0 ? this.own.tip : N.nest; } if (life.adult) return null; if (this.stage === 0) { if (this.care === 'watch' || this.town.small.after) return this.inside ? null : this.home.door; return this.meal() ?? (this.inside ? null : { x: this.parent.x, z: this.parent.z }); }
    if (this.stage === 1) { const T = this.town, flee = T.gorgon.after || T.siege; if (!this.own) return flee ? this.home.door : this.pick(); if (this.inside) return null; return this.load > 0.5 && !flee ? null : this.own.door; } if (!this.inside) return this.own?.door ?? null; return this.meal();
  }
  private meant: Diictodon['food'][number] | null = null;
  /** The food to go for. It stays the same one until another is clearly nearer, so that the arrow does not swing to and fro. */
  private meal(): Diictodon['food'][number] | null { const { me } = this, f = this.food.filter((o) => o.left > 0).sort((a, b) => near(a, me) - near(b, me))[0] ?? null, was = this.meant; if (!f || !was || was.left <= 0 || !this.food.includes(was) || near(f, me) < near(was, me) * 0.65) this.meant = f; return this.meant; }
  private picked: Spot | null = null; private pick(): Spot { if (!this.picked || this.clock % 3 < 0.05) this.picked = this.best(this.me.L < 25 ? HOME : this.me); return this.picked; }
}
