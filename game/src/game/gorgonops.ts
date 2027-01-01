import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import { near, Roamer, Stalker, type Me, type Spot } from './basin.ts';
import type { Burrow } from './burrow.ts';
import { STILL, type Wish } from './dimetrodon.ts';
import { FloodNight } from './flood-night.ts';
import { bounded, ground, LOW, solid, STANDS, type Bed } from './leeukloof.ts';
import type { Life, Stage } from './life.ts';
import { mode } from './mode.ts';
import type { Lodger } from './neighbours.ts';
import { Town, Treader, type Digger } from './town.ts';

/**
 * The life of Gorgonops, the big hunter of the river bank. The cub cuts small reptiles off from their holes. A young one listens for diggers under its feet and breaks in from above.
 * Half grown it lets a tusked pair charge past and bites them in the flank. Grown, it drives an armoured giant over hollow ground, and bites where it has sunk in. No graphics here.
 */
export const GORGONOPS_STAGES: Stage[] = [{ name: 'Cub', length: 58, food: 5 }, { name: 'Young', length: 98, food: 4 }, { name: 'Half grown', length: 140, food: 5 }, { name: 'Grown', length: 178, food: 0 }];
export type GorgonWord = 'eats' | 'miss' | 'bolts' | 'away' | 'seen' | 'aims' | 'dodged' | 'lost' | 'hurt' | 'dead' | 'grown' | 'mother' | 'hears' | 'slam' | 'breaks' | 'empty' | 'flees' | 'comes' | 'charge' | 'past' | 'gash' | 'flank' | 'front' | 'swings' | 'armour' | 'sinks' | 'sinkbite' | 'loose' | 'cheek' | 'falls' | 'legacy';
/** Somebody under the ground: how far along the tunnel, and what it does. */
export interface Hid { who: Digger; den: number; run: number; to: number; mood: 'sits' | 'shifts' | 'bare' | 'gone'; timer: number }
/** One of the tusked pair. */
export interface Tusker { body: Treader; mood: 'guard' | 'aim' | 'rush' | 'brake' | 'swing' | 'down'; timer: number; way: number; bites: number; bit: boolean }
/** A roof that has fallen in. */ export interface Pit extends Spot { den: Burrow; L: number; run: number }
/** What the giant does. */ export type Plod = 'graze' | 'goes' | 'cheek' | 'sunk' | 'swing' | 'down';
const on = (x: number, z: number): Spot => ({ x, z }), turnTo = (b: { x: number; z: number }, q: Spot): number => Math.atan2(q.x - b.x, q.z - b.z);
/** How long it rears before its feet come down, and how close to a tunnel's middle they have to. */ const REAR = 0.55; export const NEED = 4;

export class Gorgonops {
  readonly kind = 'gorgonops'; readonly town: Town; readonly life: Life; readonly bed: Bed; readonly news: GorgonWord[] = []; readonly me = { x: 0, y: 0, z: 0, yaw: 0, L: 58, speed: 0, turn: 0, stamina: 1, running: false, snap: 0, back: false }; calm = false; readonly sky = { dust: 0, dusk: 0, dark: 0, moon: 0 }; readonly rain = 0;
  /** How low it crouches: 0 to 1. */ low = 0; /** What is left of a leap. */ leap = 0; up = 0; /** What is left of rearing up, and how high the chest is: 0 to 1. */ rearing = 0; rise = 0; readonly prowler: Stalker; /** How well it hears what is under the ground: 0 to 1. */ hear = 0; hid: Hid[] = []; pit: Pit | null = null; private holes: Pit[] = []; pair: Tusker[] = []; /** What the giant is doing, for how long, and how often it was bitten. */ plod: Plod = 'graze'; plodding = 0; bites = 0; sunk = 0; private bled = false; private noise = 0; private knocked = 0; thrown = 0;
  readonly inside: Burrow | null = null; readonly at = null; readonly own = null; readonly load = 0; readonly digging = 0; readonly food: never[] = []; readonly parent: null = null; readonly night: FloodNight; readonly quake = 0;
  private rand: () => number; private clock = 0; private said: Partial<Record<GorgonWord, number>> = {}; private shape: Roamer; private hit = false; private round: Spot[]; private meant: unknown = null;
  constructor(life: Life, bed: Bed = ground, seed = 1) { this.life = life; this.bed = bed; this.town = new Town(bed, seed + 60); this.rand = rng(1471 + seed); this.night = new FloodNight(bed); this.prowler = new Stalker(this.town.others.prowler); Object.assign(this.prowler, { brisk: 0.5, keen: 1 }); this.shape = new Roamer('gorgonops', 58, on(0, 0), 0.5); this.round = [...this.town.gorgon.way]; }
  get stage(): number { return this.life.stage; }
  get mouth(): Spot { const m = this.me; return on(m.x + Math.sin(m.yaw) * m.L * 0.45, m.z + Math.cos(m.yaw) * m.L * 0.45); }
  /** Where its forefeet come down. */ get feet(): Spot { const m = this.me; return on(m.x + Math.sin(m.yaw) * m.L * 0.3, m.z + Math.cos(m.yaw) * m.L * 0.3); }
  get hunter(): Stalker | null { return this.stage === 0 ? this.prowler : this.stage === 1 ? this.town.gorgon : null; }
  /** In tall horsetails, and crouching. */ get hidden(): boolean { return this.stage < 2 && this.low > 0.55 && STANDS.some((s) => near(s, this.me) < s.r); }
  get giant(): Treader { return this.town.others.giant; }

  begin(): void { this.life.restart(); this.news.length = 0; this.settle(); }
  private put(x: number, z: number, yaw: number): void { Object.assign(this.me, { x, z, yaw: wrapAngle(yaw), y: this.bed(x, z) }); }
  private settle(): void {
    const S = this.stage, { me, town: T } = this, O = T.others; T.reset(); T.gorgon.way = [...this.round]; Object.assign(me, { L: this.life.now.length, speed: 0, turn: 0, stamina: 1, running: false, snap: 0 }); this.low = this.leap = this.up = this.rearing = this.rise = this.hear = this.plodding = this.bites = this.sunk = this.knocked = this.thrown = this.noise = 0; this.pit = null; this.holes = []; this.hid = []; this.pair = []; this.plod = 'graze'; this.bled = this.hit = false; this.said = {}; this.meant = null;
    T.dread = S ? this.shape : null; this.mirror(); const G = T.gorgon.body, P = this.prowler;
    if (S === 0) { for (const l of O.lodgers) O.led.add(l.body); O.led.add(P.body); P.mood = 'roam'; P.off = 11 * mode.peace; P.way = [on(-860, 260), on(-330, 560), on(-120, 180), on(-520, -120)]; P.body.x = 260; P.body.z = 420; G.x = -660; G.z = -60; T.gorgon.way = [on(-700, -40), on(-480, 250), on(-760, 420), on(-420, 30)]; const d = T.dens[1].door; this.put(d.x - 190, d.z - 130, 0.9); T.small.body.gone = 1e9; }
    else if (S === 1) { for (const f of T.folk) { T.busy.add(f); this.hid.push({ who: f, den: T.dens.indexOf(f.den), run: 60, to: 60, mood: 'sits', timer: 2 }); this.sink(this.hid[this.hid.length - 1], true); } const d = T.dens[1]; this.put(d.door.x - 130, d.door.z - 90, 0.9); G.x = 900; G.z = -900; T.gorgon.off = 16 * mode.peace; }
    else if (S === 2) { O.tusked.forEach((b) => O.led.add(b)); const a = on(60, 300); Object.assign(O.tusked[0], { x: a.x, z: a.z, yaw: -2 }); Object.assign(O.tusked[1], { x: a.x + 70, z: a.z + 80, yaw: -2 }); this.pair = O.tusked.map((b, i) => ({ body: b, mood: 'guard', timer: 2.5 + 2 * i, way: 0, bites: 0, bit: false })); this.put(-330, 60, 1); G.x = 1100; G.z = -1100; T.gorgon.way = [on(1100, -1100), on(900, -1500)]; }
    else { O.led.add(this.giant); G.gone = 1e9; Object.assign(this.giant, { x: 620, z: -560, yaw: 0.4 }); this.put(1060, -700, -1.3); if (this.life.legacy) { this.giant.gone = 1e9; } }
    me.y = this.bed(me.x, me.z);
  }
  /** The others see it as one more big hunter. */
  private mirror(): void { const s = this.shape, m = this.me; Object.assign(s, { x: m.x, y: m.y, z: m.z, yaw: m.yaw, L: m.L, speed: m.speed }); }
  private once(w: GorgonWord, gap = 4): void { if (this.clock - (this.said[w] ?? -99) < gap) return; this.said[w] = this.clock; this.news.push(w); }
  private wound(from: Spot | null = null, push = 0): void { const b = this.life.bite(); if (b !== 'safe') this.news.push(b as GorgonWord); if (from && push) { const a = turnTo(from, this.me); this.thrown = a; this.knocked = push; this.rearing = this.leap = 0; } }

  update(dt: number, h: Wish, playing = true): void {
    const { me, life, town: T } = this, S = this.stage; this.clock += dt; T.calm = this.calm; me.L = life.length; if (playing) life.update(dt); const alive = life.alive && playing; this.walk(dt, alive ? h : STILL); this.mirror();
    const safe = !life.alive || life.grace > 0 || !playing, seen: Me = { x: me.x, y: me.y, z: me.z, yaw: me.yaw, L: me.L, speed: me.speed, hidden: this.hidden, safe }; T.update(dt, seen, null, { big: S === 1 }); if (!alive) return;
    if (S === 0) this.cub(dt, seen); else if (S === 1) { for (const t of T.told) if (t.who === 'gorgonops') this.word(t.what); if (T.gorgon.mood === 'roam' && T.gorgon.off > 6) T.gorgon.way = this.round; this.breaker(dt); } else if (S === 2) this.duel(dt); else if (!life.legacy) this.drive(dt); this.strike(dt, h);
    if (!life.adult && life.grow()) { this.news.push('grown'); this.settle(); life.grace = Math.max(life.grace, 5); life.wound = 0; }
  }
  private word(w: string): void { if (w === 'bite') this.wound(); else if (w === 'miss') this.news.push('dodged'); else if (w === 'seen' || w === 'aims' || w === 'lost') this.news.push(w); }

  private walk(dt: number, h: Wish): void {
    const { me } = this, L = me.L, hard = Math.min(1, Math.hypot(h.x, h.z)), want = hard > 0.1 ? Math.atan2(h.x, h.z) : me.yaw, need = wrapAngle(want - me.yaw), busy = this.rearing > 0 || this.leap > 0 || this.knocked > 0; me.snap = Math.max(0, me.snap - dt); this.low = damp(this.low, h.hold && !busy ? 1 : 0, 8, dt); me.running = h.run && hard > 0.1 && !h.hold && !busy && me.stamina > (me.running ? 0 : 0.22); me.stamina = clamp(me.stamina + dt * (me.running ? -1 / 5 : 1 / 4));
    if (this.knocked > 0) { this.knocked = Math.max(0, this.knocked - dt * 260); me.speed = damp(me.speed, 0, 6, dt); me.x += Math.sin(this.thrown) * 230 * dt; me.z += Math.cos(this.thrown) * 230 * dt; }
    else if (this.rearing > 0) { this.rearing -= dt; me.speed = damp(me.speed, 0, 9, dt); me.turn = damp(me.turn, 0, 9, dt); const k = clamp(1 - this.rearing / REAR); this.rise = k < 0.72 ? smooth(0, 0.6, k) : 1 - smooth(0.78, 1, k); if (this.rearing <= 0) { this.rearing = this.rise = 0; this.stamp(); } }
    else if (this.leap > 0) { this.leap -= dt; const k = clamp(1 - this.leap / 0.32); this.up = Math.sin(k * Math.PI) * L * (this.stage ? 0.05 : 0.22); me.speed = L * (this.stage ? 2.3 : 4.3); me.turn = damp(me.turn, 0, 6, dt); if (this.leap <= 0) { this.leap = this.up = 0; me.speed = L * 0.8; } }
    else { const quick = lerp(7, 3, smooth(55, 180, L)); me.turn = damp(me.turn, hard > 0.1 ? clamp(need * 6, -quick, quick) : 0, 10, dt); const walk = 34 + 0.44 * L, fast = h.hold ? 20 + 0.24 * L : me.running ? 165 + 1.05 * L : walk; me.speed = damp(me.speed, fast * hard * (Math.abs(need) > 1.3 ? 0.35 : 1), me.running ? 4 : 6, dt); }
    if (this.knocked <= 0) { me.yaw = wrapAngle(me.yaw + me.turn * dt); me.x += Math.sin(me.yaw) * me.speed * dt; me.z += Math.cos(me.yaw) * me.speed * dt; } const T = this.town, O = T.others;
    for (const o of [T.gorgon.body, T.grazer, ...O.heavy, ...T.folk.filter((f) => f.mood !== 'in').map((f) => f.body)]) if (o.gone <= 0 && o.L > L * 0.5) this.beside(o); solid(me, L * 0.1); bounded(me); me.y = this.bed(me.x, me.z); for (const s of [0.35, -0.3]) if (this.bed(me.x + Math.sin(me.yaw) * L * s, me.z + Math.cos(me.yaw) * L * s) < LOW - L * 0.16) { const a = turnTo(me, on(0, me.z)); me.x += Math.sin(a) * me.speed * dt * 1.2; }
  }
  /** Keeps it out of somebody long. */
  private beside(o: Roamer): void { const { me } = this, s = Math.sin(o.yaw), c = Math.cos(o.yaw), u = me.x - o.x, v = me.z - o.z, f = clamp(u * s + v * c, -o.L * 0.33, o.L * 0.33), px = o.x + s * f, pz = o.z + c * f, d = Math.hypot(me.x - px, me.z - pz), room = o.L * 0.13 + me.L * 0.16; if (d < room && d > 1e-3) { me.x = px + ((me.x - px) / d) * room; me.z = pz + ((me.z - pz) / d) * room; } }
  /** How far its mouth is from the side of somebody long, and from where it stands to that one: 0 in front, pi behind. */
  private gap(o: Roamer): { d: number; side: number } { const q = this.mouth, s = Math.sin(o.yaw), c = Math.cos(o.yaw), f = clamp((q.x - o.x) * s + (q.z - o.z) * c, -o.L * 0.36, o.L * 0.36); return { d: Math.hypot(q.x - o.x - s * f, q.z - o.z - c * f) - o.L * 0.12, side: Math.abs(wrapAngle(turnTo(o, this.me) - o.yaw)) }; }

  // The cub.
  private quarry(): Lodger[] { return this.town.others.lodgers.filter((l) => l.mood !== 'in' && l.body.gone <= 0); }
  private cub(dt: number, seen: Me): void {
    const P = this.prowler, mum = this.town.gorgon.body, by = near(mum, this.me) < 330; for (const l of this.town.others.lodgers) this.lizard(l, dt); if (by && P.after && near(P.body, mum) < 620) { P.mood = 'roam'; P.off = 12 * mode.peace; this.once('mother', 3); } const t = P.update(dt, this.bed, LOW, by ? { ...seen, safe: true } : seen, 192); if (t) this.word(t);
  }
  /** A small reptile in the sun. It feels steps, and makes for its hole. Somebody in the way makes it swerve. */
  private lizard(l: Lodger, dt: number): void {
    const { me } = this, b = l.body, h = this.town.dens[l.hole], D = h.door, d = near(b, me); b.ease(dt); l.timer -= dt; if (b.gone > 0) { l.mood = 'in'; l.timer = 4; return; }
    if (l.mood === 'in') { const p = h.along(22 + 30 * b.seed); b.x = p.x; b.z = p.z; b.y = this.bed(p.x, p.z) - p.deep; b.speed = 0; if (l.timer < 0 && near(D, me) > 125) { const a = h.yaw + Math.PI + (this.rand() - 0.5) * 1.8, r = 90 + 110 * this.rand(); b.x = D.x + Math.sin(h.yaw + Math.PI) * 14; b.z = D.z + Math.cos(h.yaw + Math.PI) * 14; b.yaw = a; l.goal = on(D.x + Math.sin(a) * r, D.z + Math.cos(a) * r); l.mood = 'dart'; l.timer = 6; } return; }
    if (l.mood !== 'bolt') { const know = this.leap > 0 ? 0 : me.speed < 6 ? 22 : this.low > 0.5 ? 46 : me.running ? 190 : 105; if (d < know) { l.mood = 'bolt'; l.timer = 0; this.once('bolts', 3); } }
    if (l.mood === 'bolt') { const e = near(b, D), straight = turnTo(b, D), from = turnTo(me, b), cut = near(me, D) < e + 12 && Math.abs(wrapAngle(turnTo(b, me) - straight)) < 0.9 && d < 130, side = Math.sign(wrapAngle(straight - turnTo(b, me))) || 1, want = cut ? from + Math.PI * 0 - side * 0.7 : straight; l.timer = Math.min(0, l.timer); b.go(dt, this.bed, LOW, want, lerp(168, 105, smooth(1.3, 3.2, -l.timer)), 8); if (near(b, D) < 12) { l.mood = 'in'; l.timer = 5 + 5 * this.rand(); if (d < 220) this.once('away', 3); } else if (d > 420) { l.mood = 'dart'; l.goal = on(b.x, b.z); } return; }
    const e = near(b, l.goal); if (l.mood === 'dart' && e > 12) { b.go(dt, this.bed, LOW, turnTo(b, l.goal), 80, 7); return; } l.mood = 'bask'; b.go(dt, this.bed, LOW, b.yaw, 0); b.nod = 0.35 + 0.25 * Math.sin(this.clock * 2.1 + b.seed * 11); b.look = 0.8 * Math.sign(Math.sin(this.clock * 0.8 + b.seed * 17)); if (l.timer < 0) { const a = this.rand() * 6.28, r = 40 + 60 * this.rand(); l.goal = on(D.x + Math.sin(h.yaw + Math.PI) * 120 + Math.sin(a) * r, D.z + Math.cos(h.yaw + Math.PI) * 120 + Math.cos(a) * r); l.mood = 'dart'; l.timer = 5 + 6 * this.rand(); }
  }

  // The young one, over the burrows.
  /** Puts somebody at its place in the tunnel. */
  private sink(h: Hid, put = false): void { const den = this.town.dens[h.den], b = h.who.body, p = den.along(h.run, den.nest); if (put) { h.who.mood = 'in'; Object.assign(b, { harm: 0, down: 0, gone: 0, crouch: 0.6 }); const end = den.nodes[den.nest].run; h.run = h.to = 46 + (end - 52) * this.rand(); return this.sink(h); } b.x = p.x; b.z = p.z; b.y = this.bed(p.x, p.z) - p.deep; h.who.deep = h.run; }
  /** How near the closest buried one is, by way of the ground. */ nearest(): Hid | null { return this.hid.filter((h) => h.mood !== 'gone').sort((a, b) => near(a.who.body, this.me) - near(b.who.body, this.me))[0] ?? null; }
  private breaker(dt: number): void {
    const { me } = this, loud = this.low > 0.5 ? 0 : me.speed < 8 ? 0 : me.running ? 150 : 74, far = 320, n = this.nearest(), close = !!n && near(n.who.body, me) < far; const was = this.hear; this.hear = clamp(this.hear + dt * (me.speed < 7 && this.rearing <= 0 ? (close ? 1 / 1.1 : -0.5) : this.low > 0.5 ? -0.1 : -0.42)); if (was < 1 && this.hear >= 1) this.once('hears', 2);
    for (const h of this.hid) {
      const b = h.who.body, den = this.town.dens[h.den], end = den.nodes[den.nest].run, p = this.pit && this.pit.den === den ? this.pit : null; h.timer -= dt; b.ease(dt); if (h.mood === 'gone') { if (h.timer < 0 && near(den.door, me) > 300) { h.mood = 'sits'; this.sink(h, true); } continue; }
      if (h.mood === 'bare') { b.speed = 0; b.look = 0.9 * Math.sin(this.clock * 9); b.shake = 0.5; if (h.timer < 0) { h.mood = 'shifts'; h.to = h.run > (46 + end) / 2 ? 46 : end; h.timer = 3; this.once('flees', 2); } this.sink(h); continue; }
      const d = near(b, me); if (loud && d < loud && h.timer < 0) { const s = den.at(me.x, me.z).run, away = h.run >= s ? end : 40; h.to = clamp(h.run + Math.sign(away - h.run) * (45 + 45 * this.rand()), 40, end); if (Math.abs(h.to - h.run) < 12) h.to = h.run; h.mood = 'shifts'; h.timer = 1.1; }
      const v = clamp((h.to - h.run) * 3, -52, 52); h.run += v * dt; b.speed = Math.abs(v); const q = den.along(h.run, den.nest); b.yaw = wrapAngle(b.yaw + clamp(wrapAngle(q.yaw + (v < -2 ? Math.PI : 0) - b.yaw), -6 * dt, 6 * dt)); if (Math.abs(v) < 2) h.mood = 'sits'; b.dig = h.mood === 'sits' && Math.sin(this.clock * 1.3 + b.seed * 9) > 0 ? 0.6 : 0; this.sink(h); void p;
    }
    if (this.pit && near(this.pit, me) > 420) this.pit = null;
  }
  /** The forefeet come down. Where the ground is hollow under them, the roof gives way. */
  private stamp(): void {
    const q = this.feet, T = this.town; this.news.push('slam'); if (this.stage !== 1) return; const G = T.gorgon; this.noise += 0.42; if (this.noise > 1 && !G.after) { this.noise = 0; G.off = Math.min(G.off, 3); G.way = [on(q.x, q.z)]; this.once('comes', 14); }
    for (const den of T.dens) { const p = den.at(q.x, q.z); if (p.run < 14 || p.off > p.r + 13) continue; if (this.pit && this.pit.den === den && near(this.pit, q) < 16) continue; this.pit = { den, x: p.x, z: p.z, L: 10, run: p.run }; this.hear = 0; this.news.push('breaks'); let any = false; for (const h of this.hid) if (T.dens[h.den] === den && h.mood !== 'gone' && Math.abs(h.run - p.run) < 37) { h.mood = 'bare'; h.timer = 2.1 * mode.warn; any = true; } if (!any) this.once('empty', 1); return; }
    for (const h of this.hid) if (near(h.who.body, q) < 130) h.timer = -1; this.hear *= 0.5;
  }

  // Half grown: the tusked pair.
  private duel(dt: number): void {
    const { me } = this, [A, B] = this.pair; for (const k of this.pair) {
      const b = k.body, o = k === A ? B : A, d = near(b, me), to = turnTo(b, me); k.timer -= dt; b.ease(dt); b.jaw = k.mood === 'guard' && d < 360 ? 0.4 : b.jaw; const halt = (rate: number, want = to) => b.go(dt, this.bed, LOW, want, 0, rate);
      if (k.mood === 'down') { b.down = 1; b.speed = 0; continue; }
      if (k.mood === 'guard') {
        // Side by side, turned to the hunter.
        const c = on((A.body.x + B.body.x) / 2, (A.body.z + B.body.z) / 2), w = turnTo(c, me), s = k === A ? 1 : -1, spot = on(c.x + Math.cos(w) * s * 52, c.z - Math.sin(w) * s * 52), e = near(b, spot), busy = o.mood !== 'guard'; if (e > 46 && !busy && d > 170) b.go(dt, this.bed, LOW, turnTo(b, spot), Math.min(95, e * 1.6), 2.6); else halt((k === A ? 1.6 : 1.9) * (d < 240 ? 1.9 : 1)); b.nod = -0.25;
        if (k.timer < 0 && o.mood !== 'aim' && o.mood !== 'rush' && d < 430 && Math.abs(wrapAngle(to - b.yaw)) < 0.5) { k.mood = 'aim'; k.timer = 0.85 * mode.warn; this.once('charge', 2); }
      } else if (k.mood === 'aim') { halt(k.timer > 0.28 ? 2.6 : 0); b.nod = -0.75; b.dig = 0.7; b.jaw = 0.5; if (k.timer < 0) { k.mood = 'rush'; k.way = b.yaw; k.timer = clamp((d + 60) / 290, 0.6, 1.5); k.bit = false; } }
      else if (k.mood === 'rush') { b.yaw = k.way; b.go(dt, this.bed, LOW, k.way, 330, 0.01); b.speed = Math.max(b.speed, 250); b.nod = -0.6; const q = b.mouth, s = Math.sin(me.yaw), c = Math.cos(me.yaw), f = clamp((q.x - me.x) * s + (q.z - me.z) * c, -me.L * 0.35, me.L * 0.35); if (!k.bit && Math.hypot(q.x - me.x - s * f, q.z - me.z - c * f) < b.L * 0.17 + me.L * 0.1) { k.bit = true; this.once('gash', 0.5); this.wound(b, 90); k.timer = Math.min(k.timer, 0.25); } if (k.timer < 0) { k.mood = 'brake'; k.timer = 2.7; if (!k.bit) this.once('past', 1); } }
      else if (k.mood === 'brake') { b.go(dt, this.bed, LOW, k.timer > 1.5 ? b.yaw : to, 0, 1); b.nod = 0.2; if (k.timer < 0) { k.mood = 'guard'; k.timer = 1.6 + 1.6 * this.rand(); } }
      else { b.go(dt, this.bed, LOW, to, 0, k.timer < 0.25 ? 7 : 1); b.nod = -0.6; b.shake = 0.8; if (k.timer < 0) { if (d < b.L * 0.5 + me.L * 0.42 && Math.abs(wrapAngle(to - b.yaw)) < 1.1) { this.once('gash', 0.5); this.wound(b, 80); } k.mood = 'guard'; k.timer = 1.4 + this.rand(); } }
    }
    const a = A.body, b = B.body, d = near(a, b); if (d < 62 && d > 0.1) { const u = ((a.x - b.x) / d) * (62 - d) * 0.5, v = ((a.z - b.z) / d) * (62 - d) * 0.5; a.x += u; a.z += v; b.x -= u; b.z -= v; }
    for (const l of this.town.others.heavy) if (l !== a && l !== b && near(l, a) < 190 && l.L < 200) { const w = turnTo(a, l); l.x += Math.sin(w) * 90 * dt; l.z += Math.cos(w) * 90 * dt; }
  }

  // Grown: the giant over hollow ground.
  /** Where the ground is hollow, and has not fallen in yet. */
  get roofs(): { den: Burrow; x: number; z: number }[] { return this.town.dens.filter((d) => !this.holes.some((h) => h.den === d)).map((den) => { const p = den.along(den.nodes[den.nest].run * 0.62, den.nest); return { den, x: p.x, z: p.z }; }); }
  private drive(dt: number): void {
    const { me } = this, b = this.giant, d = near(b, me), to = turnTo(b, me), ahead = Math.abs(wrapAngle(to - b.yaw)); b.ease(dt); this.plodding -= dt; this.sunk = damp(this.sunk, this.plod === 'sunk' || this.plod === 'down' ? 1 : 0, 7, dt); if (this.plod === 'down') { b.down = 1; b.speed = 0; return; }
    if (this.plod === 'sunk') { b.go(dt, this.bed, LOW, b.yaw + 0.3 * Math.sin(this.clock * 7), 0, 1.2); b.nod = 0.4 * Math.sin(this.clock * 5); b.shake = 0.7; b.jaw = 0.6; b.y -= 17 * this.sunk; if (this.plodding < 0) { this.plod = 'swing'; this.plodding = 1.15 * mode.warn; this.once('loose', 1); } return; }
    if (this.plod === 'swing') { b.go(dt, this.bed, LOW, this.plodding < 0.3 ? to : b.yaw, 0, 5); b.nod = this.plodding < 0.3 ? -0.5 : 0.6; b.y -= 17 * this.sunk; if (this.plodding < 0) { if (d < b.L * 0.5 + me.L * 0.38) { this.once('gash', 0.5); this.wound(b, 130); } this.plod = 'goes'; this.plodding = 1.5; } return; }
    if (d > 680) { this.plod = 'graze'; b.go(dt, this.bed, LOW, b.yaw + 0.25 * Math.sin(this.clock * 0.3), 0, 0.4); b.nod = -0.6 + 0.15 * Math.sin(this.clock * 1.1); b.jaw = 0.22 + 0.22 * Math.sin(this.clock * 3.4); return; }
    // Too close in front of it, it stands and turns the knobs on its cheek to the hunter.
    if (d < 225 && ahead < 0.75) { if (this.plod !== 'cheek') { this.plod = 'cheek'; this.plodding = 1.5 * mode.warn; this.once('cheek', 6); } b.go(dt, this.bed, LOW, to, 0, 1.2); b.nod = -0.5; b.shake = 0.6; if (this.plodding < 0) { this.plod = 'swing'; this.plodding = 0.75 * mode.warn; this.once('swings', 2); } return; }
    this.plod = 'goes'; let want = turnTo(me, b) + 0.6 * Math.sin(this.clock * 0.5); const c = Math.hypot(b.x, b.z); if (c > 1500) { const home = turnTo(b, on(-300, 0)); want = Math.abs(wrapAngle(want - home)) > 1.5 ? home + Math.sign(wrapAngle(want - home)) * 1.2 : want; } b.go(dt, this.bed, LOW, want, lerp(112, 52, smooth(170, 560, d)), 1.15);
    for (const den of this.town.dens) { if (this.holes.some((h) => h.den === den)) continue; const s = on(b.x + Math.sin(b.yaw) * b.L * 0.16, b.z + Math.cos(b.yaw) * b.L * 0.16), p = den.at(s.x, s.z); if (p.run < 24 || p.off > p.r + 15) continue; this.pit = { den, x: p.x, z: p.z, L: 30, run: p.run }; this.holes.push(this.pit); if (this.holes.length > 4) this.holes.shift(); this.plod = 'sunk'; this.plodding = 5.2; this.bled = false; b.speed = 0; this.news.push('sinks'); return; }
  }

  /** What a bite from here would catch: somebody small, a flank, or the belly of the giant while it is stuck. */
  get bite(): { at: Spot; kind: 'lizard' | 'bare' | 'flank' | 'front' | 'sunk' | 'armour' } | null {
    const { me } = this, S = this.stage, q = this.mouth, L = me.L, front = (o: Spot) => Math.abs(wrapAngle(turnTo(me, o) - me.yaw));
    if (S === 0) { const l = this.quarry().filter((o) => near(o.body, me) < L * 1.55 && front(o.body) < 0.55).sort((a, b) => near(a.body, q) - near(b.body, q))[0]; return l ? { at: l.body, kind: 'lizard' } : null; }
    if (S === 1) { const h = this.hid.find((o) => o.mood === 'bare' && near(o.who.body, q) < L * 0.5); return h ? { at: h.who.body, kind: 'bare' } : null; }
    if (S === 2) { const k = this.pair.filter((o) => o.mood !== 'down').map((o) => ({ o, g: this.gap(o.body) })).filter(({ o, g }) => g.d < L * 0.3 && front(o.body) < 1.1).sort((a, b) => a.g.d - b.g.d)[0]; return k ? { at: k.o.body, kind: k.g.side > (k.o.mood === 'guard' || k.o.mood === 'aim' ? 1.9 : 0.95) ? 'flank' : 'front' } : null; }
    if (this.life.legacy || this.plod === 'down') return null; const g = this.gap(this.giant); return g.d < L * 0.3 && front(this.giant) < 1.2 ? { at: this.giant, kind: this.plod === 'sunk' && g.side > 0.7 && !this.bled ? 'sunk' : 'armour' } : null;
  }
  private strike(dt: number, h: Wish): void {
    const { me, life } = this, S = this.stage; void dt;
    if (S === 0) { if (h.bite && me.snap <= 0 && this.leap <= 0) { const b = this.bite; me.snap = 0.75; this.leap = 0.32; this.hit = false; this.low = 0; if (b) me.yaw = wrapAngle(me.yaw + clamp(wrapAngle(turnTo(me, b.at) - me.yaw), -0.5, 0.5)); return; } if (this.leap > 0 && !this.hit) { for (const l of this.quarry()) if (near(l.body, this.mouth) < me.L * 0.27) { this.hit = true; l.body.gone = 16; l.mood = 'in'; l.timer = 16; this.fed(); return; } } else if (me.snap > 0 && me.snap < 0.4 && !this.hit) { this.hit = true; this.news.push('miss'); } return; }
    if (!h.bite || me.snap > 0 || this.rearing > 0 || this.leap > 0 || this.knocked > 0) return; const b = this.bite;
    if (S === 1) { if (b) { const k = this.hid.find((o) => o.who.body === b.at)!; me.snap = 0.6; k.mood = 'gone'; k.timer = 40; k.who.body.gone = 1e9; this.fed(); } else { me.snap = 1.15; this.rearing = REAR; } return; }
    me.snap = 0.8; this.leap = 0.32; if (!b) { this.news.push('miss'); return; } const near0 = Math.max(0.05, this.leap * clamp(this.gap(b.at as Roamer).d / (me.L * 0.3))); this.leap = near0; me.yaw = wrapAngle(me.yaw + clamp(wrapAngle(turnTo(me, b.at) - me.yaw), -0.5, 0.5));
    if (S === 2) { const k = this.pair.find((o) => o.body === b.at)!; if (b.kind === 'front') { this.news.push('front'); this.thrown = turnTo(k.body, me); this.knocked = 60; return; } if (k.mood === 'swing') { this.news.push('miss'); return; } k.bites++; k.mood = 'swing'; k.timer = 0.8 * mode.warn; this.news.push('flank'); if (life.food + 1 >= life.now.food) { k.mood = 'down'; k.body.harm = k.body.down = 1; } this.fed(); return; }
    if (b.kind === 'armour') { this.once('armour', 1); return; } this.bled = true; this.bites++; this.news.push('sinkbite'); this.giant.harm = (this.bites / NEED) * 0.9; if (this.bites >= NEED) { this.plod = 'down'; this.giant.harm = 1; this.giant.down = 1; life.legacy = 1; this.news.push('falls', 'legacy'); } else { this.plod = 'swing'; this.plodding = 1.15 * mode.warn; this.once('loose', 1); }
  }
  private fed(): void { this.life.eat(); this.news.push('eats'); }

  /** The closest tall horsetails. */ shelter(): Spot { return [...STANDS].sort((a, b) => near(a, this.me) - near(b, this.me))[0]; }
  /** What the arrow points to. It keeps to one until another is clearly nearer. */
  private keep<T>(list: T[], way: (o: T) => number): T | null { const f = [...list].sort((a, b) => way(a) - way(b))[0] ?? null, was = this.meant as T; if (f && list.includes(was) && way(f) > way(was) * 0.6) return was; this.meant = f; return f; }
  target(): Spot | null {
    const S = this.stage, { me } = this; if (this.hunter?.after) return S === 0 && near(this.town.gorgon.body, me) < near(this.shelter(), me) ? this.town.gorgon.body : this.shelter();
    if (S === 0) return this.keep(this.quarry(), (l) => near(l.body, me))?.body ?? this.town.dens[1].door; if (S === 1) { const b = this.hid.find((h) => h.mood === 'bare'); if (b) return b.who.body; const h = this.keep(this.hid.filter((o) => o.mood !== 'gone'), (o) => near(this.town.dens[o.den].door, me)); if (!h) return null; const den = this.town.dens[h.den], mid = den.along(den.nodes[den.nest].run * 0.5, den.nest); return this.hear >= 1 || near(mid, me) < 150 ? (this.hear > 0.25 ? h.who.body : on(mid.x, mid.z)) : on(mid.x, mid.z); }
    if (S === 2) return this.keep(this.pair.filter((k) => k.mood !== 'down'), (k) => near(k.body, me))?.body ?? null; return this.life.legacy ? null : this.giant;
  }
  /** Where to stand so that the giant goes over the nearest hollow ground: on its far side from there. */
  post(): { den: Burrow; x: number; z: number } | null { const g = this.giant, r = this.roofs.sort((a, b) => near(a, g) - near(b, g)), was = this.aimed && r.find((o) => o.den === this.aimed), q = was && near(was, g) < near(r[0], g) * 1.7 ? was : r[0]; if (!q) return null; this.aimed = q.den; const a = turnTo(q, g); return { den: q.den, x: g.x + Math.sin(a) * 280, z: g.z + Math.cos(a) * 280 }; } private aimed: Burrow | null = null;
}
