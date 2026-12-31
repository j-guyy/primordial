import * as THREE from 'three/webgpu';
import { swing } from '../core/motion.ts';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { clamFlock, FLEXI_CURL, flexiFlock, lampFlock, snailFlock, starFlock } from '../creature/residents.ts';
import { coil, type Flock } from '../creature/kit.ts';
import type { Ground, Puff } from '../creature/walker.ts';
import { Need, Pasture, type Diet } from '../game/needs.ts';
import type { Local } from './community.ts';
import type { Obstacle } from './flora.ts';
import { leap, Settlers, type Held, type Stuck } from './settlers.ts';
import type { Storm } from './storm.ts';

/** What the small neighbours need to know about the player, and about the hunters. Lengths in cm. */
export interface Visitor { x: number; z: number; yaw: number; length: number; speed: number; digging: boolean; /** For one that hangs in the water, upright: the height of its arms, and how wide it is to each side. */ above?: number; body?: number; /** How long Flexicalymene takes to react to one that it hardly sees coming, in seconds. */ stealth?: number }
export interface Threat { x: number; z: number; length: number }
/** Something worth telling the player: one rolled up, opened again, snapped shut, dug itself out, finished its clam, a snail was found on a sea lily, a clam shut, a small disc was found, or one on a clam, or a cloud of graptolites drifted by. */
export type News = 'rolled' | 'opened' | 'snapped' | 'dugout' | 'finished' | 'perched' | 'shut' | 'button' | 'guest' | 'drift';
/** The top of a sea lily with a snail on it. */
export interface Perch { x: number; y: number; z: number; size: number }

/** Flexicalymene feeds on what lies on the mud, and clears up scraps. How it lived is our guess, and so is every number. */
const BUG: Diet = { lasts: 80, fills: 20, range: 34, wakes: 200, rests: 14 };
export interface Bug { need: Need; /** How long a hunter has been close, and how long this one takes to notice it. */ alarm: number; slow: number; x: number; z: number; yaw: number; goal: number; length: number; act: number; ball: boolean; calm: number; timer: number; stride: number; vx: number; vz: number; roll: number; mine: boolean; fright: number; pinned: boolean; /** How high a hunter holds it over the mud. */ up: number; /** How fast it walks and turns just now. */ go: number; spin: number }
interface Shell { x: number; z: number; yaw: number; size: number; act: number; shut: number; /** 1 when it leaves the mud, 0 when it is down again, and how much of a full hop it is. */ hop: number; high: number; vx: number; vz: number; deep: number; /** How deep it will soon be: each clap lifts it a little. */ sunk: number; beats: number; wait: number; dug: number; phase: number }
export interface Star { x: number; z: number; yaw: number; span: number; act: number; at: number; time: number; clams: { x: number; z: number; yaw: number; size: number; act: number; up: number }[]; phase: number; /** In somebody's claws: how high, and how much of it is left. */ held?: boolean; lift?: number; left?: number }
interface Crawler { x: number; z: number; yaw: number; size: number; hide: number; phase: number; /** How fast it creeps and turns, how far it has pulled itself down, and how long it still turns away from what stands in its way. */ go: number; spin: number; low: number; balk: number }

/** The ball Flexicalymene rolls into, for a length of 1. */
export const BALL = coil(FLEXI_CURL, 1);
const STAR_MEAL = 40;
/** How long Flexicalymene takes to react to something from above, in seconds, and how far it may have rolled up and still be caught. */
const STARTLE = 0.3; export const SHUT = 0.7;

/**
 * Flexicalymene, Rafinesquina, Promopalaeaster with its clams, and Cyclonema around the player, and those that stay put, in `settlers`. Wherever the player goes there are a
 * few of each: those left far behind turn up again ahead, out in the haze. What each of them does is worked out here, without graphics.
 */
export class Residents {
  readonly settlers: Settlers; readonly root = new THREE.Group(); readonly bugs: Bug[] = []; readonly shells: Shell[] = []; readonly stars: Star[] = []; readonly crawlers: Crawler[] = [];
  /** What the player can notice, and what happened since it was last asked. */
  locals: Local[] = []; news: { kind: News; x: number; z: number }[] = [];
  private ground: Ground; private rocks: Obstacle[]; private perches: Perch[]; private storm: Storm; private edge: number; private rand: () => number;
  private flocks: { bug: Flock; shell: Flock; star: Flock; clam: Flock; snail: Flock }; private found = new Set<Perch>(); private near: Perch[] = []; private ticks = 0; private started = false; puff: Puff = () => {};

  constructor(ground: Ground, rocks: Obstacle[], perches: Perch[], storm: Storm, edge: number, density: number, rand: () => number = Math.random, held: Held[] = [], stuck: Stuck[] = []) {
    this.ground = ground; this.rocks = rocks; this.perches = perches; this.storm = storm; this.edge = edge; this.rand = rand; const many = (n: number) => Math.max(2, Math.round(n * (0.5 + 0.5 * Math.min(1, density)))), fine = density >= 1 ? 1 : 0.6;
    for (let i = 0; i < many(12); i++) this.bugs.push({ go: 0, spin: 0, need: new Need(rand), alarm: 0, slow: 0.3, up: 0, x: 0, z: 0, yaw: 0, goal: 0, length: 1.6 + rand() * 1.6, act: 0, ball: false, calm: 0, timer: 0, stride: rand() * 9, vx: 0, vz: 0, roll: 0, mine: false, fright: 0, pinned: false });
    for (let i = 0; i < many(18); i++) this.shells.push({ x: 0, z: 0, yaw: 0, size: 2.8 + rand() * 1.4, act: 0.4, shut: 0, hop: 0, high: 1, vx: 0, vz: 0, deep: 0, sunk: 0, beats: 0, wait: 0, dug: 0, phase: rand() * 9 });
    for (let i = 0; i < 3; i++) this.stars.push({ x: 0, z: 0, yaw: 0, span: 6.4 + rand() * 2, act: 0, at: 0, time: 0, clams: [0, 1].map(() => ({ x: 0, z: 0, yaw: 0, size: 3 + rand() * 0.7, act: 0, up: 0 })), phase: rand() * 9 });
    for (let i = 0; i < 4; i++) this.crawlers.push({ x: 0, z: 0, yaw: 0, size: 1.5 + rand() * 0.6, hide: 0, phase: rand() * 9, go: 0, spin: 0, low: 0, balk: 0 });
    this.flocks = { bug: flexiFlock(this.bugs.length, fine), shell: lampFlock(this.shells.length, fine), star: starFlock(3, fine), clam: clamFlock(6, fine), snail: snailFlock(4, fine) }; for (const f of Object.values(this.flocks)) this.root.add(f.mesh);
    this.settlers = new Settlers(held, stuck, (x, z) => ground.height(x, z), storm, density, rand); this.root.add(this.settlers.root);
  }

  /** The mud, and what lies on it. Isotelus feeds from it too. */ readonly pasture = new Pasture(5, 44);
  private clear(x: number, z: number, r: number): boolean { return Math.hypot(x, z) < this.edge && !this.rocks.some((o) => Math.abs(o.x - x) < o.wide + r && Math.abs(o.z - z) < o.wide + r && Math.hypot(o.x - x, o.z - z) < o.wide + r); }
  /** A free place `near` to `far` from the player, ahead of it once it is under way. */
  private spot(me: Visitor, near: number, far: number, r: number): { x: number; z: number } {
    let x = me.x, z = me.z; for (let i = 0; i < 24; i++) { const a = me.yaw + (this.started ? (this.rand() - 0.5) * 3.4 : this.rand() * 6.283), d = lerp(near, far, this.rand()); x = me.x + Math.sin(a) * d; z = me.z + Math.cos(a) * d; if (this.clear(x, z, r)) break; } return { x, z };
  }
  /** How far around the player they live. A bigger player sees farther. */
  private reach(me: Visitor): number { return 62 + me.length * 4.6; }
  /** The player and the hunters as they were a moment ago, and how far around them there is life, for those that swim. */ last: { me: Visitor; threats: Threat[]; far: number } | null = null;

  /** Puts everybody down around the player, for a start or after a jump. */
  gather(me: Visitor): void { this.started = false; const R = this.reach(me); this.bugs.forEach((b, i) => this.bug(b, me, i < 2 ? 0.25 : 0.35, i < 2 ? 0.4 : 1)); for (let i = 0; i < this.shells.length; i += 6) this.bed(i, me, i ? 0.35 : 0.25, i ? 1 : 0.45); this.stars.forEach((s, i) => this.star(s, me, i ? 0.5 : 0.35, i ? 1 : 0.55)); this.crawlers.forEach((c) => this.crawler(c, me, R * 0.2)); this.settlers.gather(me); this.started = true; }
  private bug(b: Bug, me: Visitor, a = 0.8, c = 1.05): void { const R = this.reach(me); Object.assign(b, this.spot(me, R * a, R * c, 3), { yaw: this.rand() * 6.283, act: 0, ball: false, timer: this.rand() * 4, vx: 0, vz: 0, roll: 0, mine: false, fright: 0, pinned: false, alarm: 0, slow: 0.15 + this.rand() * 0.75, up: 0, go: 0, spin: 0 }); b.goal = b.yaw; b.need.reset(); }
  /** One was eaten, so another turns up elsewhere. */
  take(b: Bug, me: Visitor): void { this.pasture.drop(b.x, b.z, 3); this.bug(b, me); }
  /** A starfish was eaten, with the clam it stood over, if it had one. Another turns up elsewhere. */
  pick(s: Star, me: Visitor): void { this.pasture.drop(s.x, s.z, 4); s.held = false; this.star(s, me); }
  /** Whether it stands over a clam and has begun to pull. */
  static feasting(s: Star): boolean { const m = s.clams[s.at]; return !!m && s.act > 0.6 && Math.hypot(m.x - s.x, m.z - s.z) < 0.5; }
  /** Living shells lie in loose beds of up to six. */
  private bed(i: number, me: Visitor, a = 0.85, c = 1.1): void {
    const R = this.reach(me), at = this.spot(me, R * a, R * c, 10);
    for (const s of this.shells.slice(i, i + 6)) { for (let k = 0; k < 12; k++) { const q = this.rand() * 6.283, d = 2 + this.rand() * 11; s.x = at.x + Math.cos(q) * d; s.z = at.z + Math.sin(q) * d; if (this.clear(s.x, s.z, 1.5) && this.shells.slice(i, i + 6).every((o) => o === s || Math.hypot(o.x - s.x, o.z - s.z) > 4.6)) break; } Object.assign(s, { yaw: this.rand() * 6.283, act: 0.4, shut: 0, hop: 0, vx: 0, vz: 0, deep: 0, sunk: 0, beats: 0, dug: 0 }); }
  }
  private star(s: Star, me: Visitor, a = 0.85, c = 1.1): void {
    const R = this.reach(me), at = this.spot(me, R * a, R * c, 12), q = this.rand() * 6.283, d = 8 + this.rand() * 3; s.clams.forEach((m, i) => Object.assign(m, { x: at.x + Math.cos(q) * d * (i ? 1 : -1), z: at.z + Math.sin(q) * d * (i ? 1 : -1), yaw: this.rand() * 6.283, act: 0, up: 0 }));
    Object.assign(s, { x: s.clams[0].x, z: s.clams[0].z, yaw: this.rand() * 6.283, act: 1, at: 0, time: this.rand() * 22 });
  }
  private crawler(c: Crawler, me: Visitor, near = this.reach(me) * 0.8): void {
    // At the foot of a sea lily that has one of its kind on top, if there is one about.
    const far = this.reach(me) * 1.1, list = this.perches.filter((p) => { const d = Math.hypot(p.x - me.x, p.z - me.z); return d > near && d < far; }), p = list[Math.floor(this.rand() * list.length)]; Object.assign(c, this.spot(me, near, far, 2), { yaw: this.rand() * 6.283, hide: 0 });
    if (p) for (let i = 0; i < 8; i++) { const q = this.rand() * 6.283, d = 2 + this.rand() * 6, x = p.x + Math.cos(q) * d, z = p.z + Math.sin(q) * d; if (this.clear(x, z, 1.5)) { c.x = x; c.z = z; break; } }
  }

  /** Distance from the player's body, not from its middle. */
  private gap(me: Visitor, x: number, z: number): { d: number; x: number; z: number } {
    if (me.body !== undefined) { const dx = x - me.x, dz = z - me.z, l = Math.hypot(dx, dz) || 1e-3; return { d: Math.hypot(l, me.above ?? 0) - me.body, x: dx / l, z: dz / l }; }
    const s = Math.sin(me.yaw), c = Math.cos(me.yaw), a = me.length * 0.22, t = clamp((x - me.x) * s + (z - me.z) * c, -a, a), dx = x - me.x - s * t, dz = z - me.z - c * t, l = Math.hypot(dx, dz) || 1e-3; return { d: l - me.length * 0.3, x: dx / l, z: dz / l };
  }
  private tell(kind: News, at: { x: number; z: number }): void { this.news.push({ kind, x: at.x, z: at.z }); }
  private lie(x: number, z: number, yaw: number, r: number): number { const s = Math.sin(yaw) * r, c = Math.cos(yaw) * r, g = this.ground; return Math.atan2(g.height(x + s, z + c) - g.height(x - s, z - c), 2 * r); }

  /** `sees` tells whether a point is in the picture. A snail counts as found only once it has been in view. */
  update(dt: number, me: Visitor, threats: Threat[], alive: boolean, sees: (x: number, y: number, z: number) => boolean = () => true): void {
    this.last = { me, threats, far: this.reach(me) }; this.news.length = 0; this.locals = []; this.pasture.update(dt); if (this.storm.push > 0.6) this.pasture.renew(); const far = this.reach(me) * 1.35; if (!this.started || Math.hypot(this.bugs[0].x - me.x, this.bugs[0].z - me.z) > far * 3) this.gather(me);
    const gone = (o: { x: number; z: number }) => Math.hypot(o.x - me.x, o.z - me.z) > far;
    for (const b of this.bugs) { if (gone(b)) this.bug(b, me); this.moveBug(dt, b, me, threats, alive); }
    for (let i = 0; i < this.shells.length; i += 6) if (gone(this.shells[i])) this.bed(i, me); for (const s of this.shells) this.moveShell(dt, s, me, alive);
    for (const s of this.stars) { if (s.held) continue; if (gone(s)) this.star(s, me); this.moveStar(dt, s, me); }
    for (const c of this.crawlers) { if (gone(c)) this.crawler(c, me); this.moveCrawler(dt, c, me); }
    if (this.ticks++ % 20 === 0) this.near = this.perches.filter((p) => Math.abs(p.x - me.x) < 90 + me.length * 2 && Math.abs(p.z - me.z) < 90 + me.length * 2);
    for (const p of this.near) { this.locals.push({ id: 'cyclonema', x: p.x, y: p.y, z: p.z, length: p.size }); if (alive && !this.found.has(p) && Math.hypot(p.x - me.x, p.z - me.z) < 14 + me.length * 0.8 && sees(p.x, p.y, p.z)) { this.found.add(p); this.tell('perched', p); } }
    this.settlers.update(dt, me, this.shells.filter((_, i) => i % 6 === 0), alive, (x, z) => this.gap(me, x, z), sees, this.locals, (kind, at) => this.tell(kind, at));
    this.draw();
  }

  private moveBug(dt: number, b: Bug, me: Visitor, threats: Threat[], alive: boolean): void {
    if (b.pinned) { b.stride = Math.abs(b.stride) + dt * 16; b.act = damp(b.act, 0, 10, dt); b.go = b.spin = 0; this.locals.push({ id: 'flexicalymene', x: b.x, y: this.ground.height(b.x, b.z) + 0.4, z: b.z, length: b.length }); return; }
    b.up = b.up < 0.01 ? 0 : damp(b.up, 0, 7, dt); const g = this.gap(me, b.x, b.z), r = BALL.radius * b.length, storm = this.storm.push, scared = alive && (g.d < 2.5 || (g.d < 5 + me.length * 0.16 && me.speed > 2.5)); b.fright = scared ? b.fright + dt : 0;
    // It takes a moment to notice something coming down from straight above.
    const close = scared && (b.ball || b.fright > (me.stealth ?? (me.above === undefined ? 0 : STARTLE))), stalked = threats.some((t) => Math.hypot(t.x - b.x, t.z - b.z) < t.length * 0.55 + 5);
    // Nor does it notice a hunter on the bottom at once, so now and then one is caught before it has closed.
    if (stalked) b.alarm += dt; else { b.alarm = 0; b.slow = 0.15 + this.rand() * 0.75; } const hunted = stalked && (b.ball || b.alarm > b.slow);
    if (close || hunted || storm > 0.25) { if (!b.ball) { b.ball = true; b.mine = close; if (close) this.tell('rolled', b); } b.calm = 3 + this.rand() * 2; if (close) b.mine = true; } else if (b.ball && (b.calm -= dt) <= 0 && Math.hypot(b.vx, b.vz) < 0.4) { b.ball = false; b.timer = 1.5; if (b.mine) this.tell('opened', b); b.mine = false; }
    b.act = damp(b.act, b.ball ? 1 : 0, b.ball ? 9 : 2.2, dt);
    const L = b.length, near = this.rocks.filter((o) => Math.abs(b.x - o.x) < o.wide + L * 3 && Math.abs(b.z - o.z) < o.wide + L * 3);
    if (b.ball) {
      // A closed ball is knocked along by whoever walks into it, and by the surge.
      if (alive && g.d < r) { const push = Math.max(1.5, me.speed * 1.15); const off = g.x * Math.cos(me.yaw) - g.z * Math.sin(me.yaw), slip = (off < 0 ? -1 : 1) * (1 - Math.abs(off)) * 0.55, wx = g.x + Math.cos(me.yaw) * slip, wz = g.z - Math.sin(me.yaw) * slip; /* it slips off to one side, so nobody trundles it along on their nose */ b.x += g.x * (r - g.d); b.z += g.z * (r - g.d); b.vx = damp(b.vx, wx * push, 14, dt); b.vz = damp(b.vz, wz * push, 14, dt); }
      if (storm > 0.25) { b.vx = damp(b.vx, this.storm.x * storm * 11, 1.5, dt); b.vz = damp(b.vz, this.storm.z * storm * 11, 1.5, dt); }
      const slow = Math.exp(-1.7 * dt), s = Math.sin(b.yaw), c = Math.cos(b.yaw); b.vx *= slow; b.vz *= slow; b.x += b.vx * dt; b.z += b.vz * dt; b.roll -= ((b.vx * s + b.vz * c) * dt) / r;
      const sp = Math.hypot(b.vx, b.vz); if (sp > 0.8) { const way = Math.atan2(b.vx, b.vz), turn = wrapAngle(way - b.yaw); b.spin = swing(b.spin, Math.abs(turn) > Math.PI / 2 ? wrapAngle(turn + Math.PI) : turn, 2, 12, dt); } else b.spin = damp(b.spin, 0, 6, dt); b.yaw += b.spin * dt; b.go = 0;
    } else {
      b.roll = damp(b.roll, Math.round(b.roll / 6.28319) * 6.28319, 5, dt); /* on to the nearest whole turn, not all the way back */ b.vx = b.vz = 0;
      const N = b.need; N.update(dt, { x: b.x, y: 0, z: b.z }, BUG, { pasture: this.pasture }); if (N.doing === 'seek' && N.goal && b.stride > 0) b.goal = Math.atan2(N.goal.x - b.x, N.goal.z - b.z);
      if ((b.timer -= dt) <= 0) { const walk = N.doing === 'seek' || (N.doing !== 'rest' && this.rand() < 0.7); b.timer = N.still ? 2 + this.rand() * 3 : walk ? 4 + this.rand() * 8 : 1 + this.rand() * 4; b.goal = b.yaw + (this.rand() - 0.5) * 2.2; b.stride = walk ? Math.abs(b.stride) : -Math.abs(b.stride) - 1e-3; }
      // It gathers speed and swings into its turns, and starts to walk round a rock before it gets there. Its legs keep time with the ground.
      const walk = b.stride > 0 && b.act < 0.1; b.go = damp(b.go, walk ? (N.doing === 'feed' ? 0.22 : 0.62) * L : 0, 4.5, dt); b.spin = swing(b.spin, walk ? wrapAngle(this.round(b, near) - b.yaw) : 0, 1, 3.5, dt); b.yaw += b.spin * dt; b.x += Math.sin(b.yaw) * b.go * dt; b.z += Math.cos(b.yaw) * b.go * dt; b.stride += Math.sign(b.stride || 1) * dt * 14.5 * b.go / L;
    }
    for (const o of near) { const w = o.wide + b.length * 0.45, dx = b.x - o.x, dz = b.z - o.z; if (Math.abs(dx) > w || Math.abs(dz) > w) continue; const l = Math.hypot(dx, dz) || 1e-3; if (l < w) { b.x = o.x + (dx / l) * w; b.z = o.z + (dz / l) * w; const into = (b.vx * dx + b.vz * dz) / l; if (into < 0) { b.vx -= (dx / l) * into; b.vz -= (dz / l) * into; } } }
    this.locals.push({ id: 'flexicalymene', x: b.x, y: this.ground.height(b.x, b.z) + 0.4, z: b.z, length: b.length });
  }

  /** The way to walk for one that wants to reach its goal: past whatever stands in between, on the side that it already faces. */
  private round(b: Bug, near: Obstacle[]): number {
    let way = b.goal, least = 1e9; const s = Math.sin(b.goal), c = Math.cos(b.goal);
    for (const o of near) { const w = o.wide + b.length * 0.6, dx = o.x - b.x, dz = o.z - b.z, d = Math.hypot(dx, dz), on = dx * s + dz * c, off = Math.abs(dx * c - dz * s); if (on <= 0 || off >= w || d > w + b.length * 2 || d >= least) continue; least = d; const at = Math.atan2(dx, dz), side = Math.sign(wrapAngle(b.yaw - at)) || 1; way = at + side * (d > w ? Math.asin(w / d) : Math.PI / 2 + 0.3); } return way;
  }

  private moveShell(dt: number, s: Shell, me: Visitor, alive: boolean): void {
    const g = this.gap(me, s.x, s.z), storm = this.storm.push; s.phase += dt; s.wait -= dt; s.shut -= dt;
    if (storm > 0.4) { s.sunk = s.deep = damp(s.deep, 1, 0.5, dt); s.shut = 1; s.beats = 4; s.wait = 0.5 + this.rand() * 3; }
    // Buried by the storm, it claps its valves until it is on top again.
    else if (s.beats > 0) { s.shut = Math.max(s.shut, 0.15); if (s.wait <= 0 && storm < 0.12) { s.wait = 0.7 + this.rand() * 0.7; s.beats--; s.sunk = Math.max(0, s.sunk - 0.34); if (s.hop <= 0) { s.hop = 1; s.high = 0.4; } s.act = 0.9; this.puff(s.x, this.ground.height(s.x, s.z) + 0.2, s.z, 0.6); if (s.beats === 0) { s.sunk = 0; this.tell('dugout', s); } } }
    else if (alive && s.shut < -1.2 && (g.d < 1.5 || (g.d < 3.5 + me.length * 0.1 && me.speed > 2))) {
      s.shut = 3 + this.rand() * 2.5; s.hop = s.high = 1; const a = Math.atan2(g.x, g.z) + (this.rand() - 0.5), v = 5 + this.rand() * 3; s.vx = Math.sin(a) * v; s.vz = Math.cos(a) * v; const y = this.ground.height(s.x, s.z); this.puff(s.x, y + 0.3, s.z, 0.7); this.puff(s.x - s.vx * 0.15, y + 0.2, s.z - s.vz * 0.15, 0.5);
      if (s.dug < 2) { s.dug++; this.ground.dig(s.x, s.z, s.size * 0.62, 0.14, 0.4); } this.tell('snapped', s);
    }
    if (storm <= 0.4) { s.deep = damp(s.deep, s.sunk, 8, dt); if (s.sunk === 0 && s.deep < 0.004) s.deep = 0; }
    // The squeezed-out water throws it: a tenth of a second to get going, then it glides to a stop, and it has turned a little on the way.
    const was = s.hop; s.hop = Math.max(0, s.hop - dt * 1.9); s.yaw += 0.6 * s.high * (smooth(0, 1, 1 - s.hop) - smooth(0, 1, 1 - was)); const k = Math.exp(-4 * dt), f = dt * smooth(0, 0.2, 1 - s.hop); if (s.hop < 0.8) { s.vx *= k; s.vz *= k; } if (this.clear(s.x + s.vx * f, s.z + s.vz * f, 1)) { s.x += s.vx * f; s.z += s.vz * f; }
    s.act = s.shut > 0 ? damp(s.act, 0, 26, dt) : damp(s.act, 0.66 + 0.08 * Math.sin(s.phase * 0.7), 1.5, dt);
    if (s.deep < 0.5) this.locals.push({ id: 'rafinesquina', x: s.x, y: this.ground.height(s.x, s.z) + 0.5, z: s.z, length: s.size });
  }

  private moveStar(dt: number, s: Star, me: Visitor): void {
    s.phase += dt; for (let i = 0; i < s.at; i++) { const m = s.clams[i]; if (m && m.act < 1) m.act = Math.min(1, m.act + dt * 0.8); } // what is left of an eaten clam falls open
    const near = Math.hypot(s.x - me.x, s.z - me.z) < 45 + me.length * 2, prey = s.clams[s.at];
    if (prey && Math.hypot(prey.x - s.x, prey.z - s.z) < 0.25) { // standing over a clam, pulling
      s.act = damp(s.act, 1, 0.8, dt); if (near && s.act > 0.9) { s.time += dt; prey.act = damp(prey.act, 0.25 * clamp(s.time / STAR_MEAL), 2, dt); prey.up = damp(prey.up, clamp(s.time / STAR_MEAL) * 0.7, 1, dt); }
      if (s.time > STAR_MEAL) { s.time = 0; s.at++; this.tell('finished', s); }
    } else { // creeping to the next one, or away
      s.act = damp(s.act, 0, 0.9, dt); const go = 1 - s.act / 0.25; /* it sets off as its arms come down */ if (prey && go > 0) { const dx = prey.x - s.x, dz = prey.z - s.z, l = Math.hypot(dx, dz), v = Math.min(l, Math.min(0.75 * go, 0.1 + l) * dt); s.x += (dx / l) * v; s.z += (dz / l) * v; } else if (!prey && go > 0 && this.clear(s.x + Math.sin(s.yaw) * 0.3, s.z + Math.cos(s.yaw) * 0.3, s.span * 0.4)) { s.x += Math.sin(s.yaw) * 0.4 * go * dt; s.z += Math.cos(s.yaw) * 0.4 * go * dt; }
    }
    this.locals.push({ id: 'promopalaeaster', x: s.x, y: this.ground.height(s.x, s.z) + 1, z: s.z, length: s.span * 0.5 });
  }
  private moveCrawler(dt: number, c: Crawler, me: Visitor): void {
    const g = this.gap(me, c.x, c.z); if (g.d < 1.2 || this.storm.push > 0.3) c.hide = 2.5; else c.hide -= dt; c.phase += dt;
    // Where its way is blocked it turns off slowly, always to the same side, and goes on for a while before it looks again.
    c.balk = this.clear(c.x + Math.sin(c.yaw) * 0.6, c.z + Math.cos(c.yaw) * 0.6, 1) ? c.balk - dt : 1.5; const out = c.hide <= 0; c.low = damp(c.low, out ? 0 : 1, out ? 1.5 : 7, dt); c.go = damp(c.go, out ? 0.16 : 0, 3, dt); c.spin = damp(c.spin, !out ? 0 : c.balk > 0 ? 0.5 : Math.sin(c.phase * 0.3) * 0.12, 2, dt); c.yaw += c.spin * dt;
    const x = c.x + Math.sin(c.yaw) * c.go * dt, z = c.z + Math.cos(c.yaw) * c.go * dt; if (this.clear(x, z, 1)) { c.x = x; c.z = z; } this.locals.push({ id: 'cyclonema', x: c.x, y: this.ground.height(c.x, c.z) + 0.8, z: c.z, length: c.size });
  }

  private draw(): void {
    const F = this.flocks, h = (x: number, z: number) => this.ground.height(x, z);
    this.bugs.forEach((b, i) => {
      const c = coil(FLEXI_CURL, b.act), L = b.length, flat = 1 - b.act, pitch = this.lie(b.x, b.z, b.yaw, L * 0.45) * flat + b.roll - 0.7 * smooth(0, L * 0.5, b.up), y = b.up + h(b.x, b.z) + 0.02 * L + c.sink * L, m = c.middle * L * smoothAct(b.act);
      // Turned about the middle of the ball, not about the line it stood on.
      const s = Math.sin(pitch), k = Math.cos(pitch); F.bug.set(i, { x: b.x + Math.sin(b.yaw) * s * m, y: y + m - k * m, z: b.z + Math.cos(b.yaw) * s * m }, L, b.yaw, pitch, Math.abs(b.stride), b.pinned ? 1 : 0.15 + 0.85 * smooth(0, 0.22, b.go / L), b.act);
    });
    this.shells.forEach((s, i) => { const air = leap(s); F.shell.set(i, { x: s.x, y: h(s.x, s.z) + air.up - s.deep * s.size * 0.3, z: s.z }, s.size, s.yaw, this.lie(s.x, s.z, s.yaw, s.size * 0.4) + air.tip, 0, 0, s.act); });
    this.stars.forEach((s, i) => {
      F.star.set(i, { x: s.x, y: h(s.x, s.z) + (s.held ? s.lift ?? 0 : 0) + s.act * s.span * (0.2 + 0.006 * Math.sin(s.phase * 1.3)), z: s.z }, s.span * (s.held ? s.left ?? 1 : 1), s.yaw, this.lie(s.x, s.z, s.yaw, s.span * 0.4) + (s.held ? 0.7 : 0), 0, 0, s.act * (0.97 + 0.03 * Math.sin(s.phase * 1.3)) + (1 - s.act) * 0.035 * Math.sin(s.phase * 0.9));
      s.clams.forEach((m, k) => F.clam.set(i * 2 + k, { x: m.x, y: h(m.x, m.z) + m.size * (0.05 + 0.16 * m.up), z: m.z }, m.size, m.yaw, 0, 0, 0, m.act));
    });
    this.crawlers.forEach((c, i) => F.snail.set(i, { x: c.x, y: h(c.x, c.z) - c.low * 0.09 * c.size, z: c.z }, c.size, c.yaw, this.lie(c.x, c.z, c.yaw, c.size * 0.4), c.phase, clamp(c.go / 0.16)));
  }
}
const smoothAct = (a: number) => clamp((a - 0.5) * 2.5);
