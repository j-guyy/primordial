import { clamp, damp, lerp, rng, wrapAngle } from '../core/noise.ts';
import { armZ, brink, Flood, ICHTHYOSTEGA_STAGES, LEDGE, LOW, plain, type Bed, type Hands } from './flood.ts';
import { Life, type Stage } from './life.ts';
import { lenient, mode } from './mode.ts';
import { Lurker, Swimmer, weedAt, WEED } from './shallows.ts';

/**
 * The rules of a life as Eusthenodon, the big fish of the river. Every size strikes in another way: a dart out of the weed, a strike from the dark floor at
 * what passes overhead, a blind one in a brown flood, and at last a throw onto the bank. Lengths are cm, times are seconds. No graphics here.
 */
export const EUSTHENODON_STAGES: Stage[] = [{ name: 'Young', length: 40, food: 28 }, { name: 'Half grown', length: 120, food: 7 }, { name: 'Nearly grown', length: 210, food: 10 }, { name: 'Grown', length: 250, food: 0 }];

/** What the player asks for: `coil` while the strike key is held, `still` while the key to lie still is. */
export interface Asks { x: number; z: number; coil: boolean; still: boolean; rise: boolean; dash: boolean }
export const NOTHING: Asks = { x: 0, z: 0, coil: false, still: false, rise: false, dash: false };
export type Tale = 'dart' | 'cramp' | 'caught' | 'missed' | 'grown' | 'spotted' | 'opens' | 'lost' | 'dodged' | 'hurt' | 'bitten' | 'near' | 'trunk' | 'struck' | 'crushed' | 'throw' | 'short' | 'bowled' | 'aground' | 'stroke' | 'held' | 'afloat' | 'choked' | 'fled' | 'won' | 'spoiled';

/** A fish of the deep channel, on its way past. */
export interface Passer { kind: 'oervigia' | 'remigolepis'; x: number; y: number; z: number; yaw: number; turn: number; speed: number; length: number; to: number; lane: number; high: number; gone: number; fear: number; beat: number }
/** A tree trunk that comes down with the flood. */
export interface Trunk { x: number; y: number; z: number; yaw: number; length: number; speed: number; told: boolean; hit: boolean; beat: number; roll: number; live: boolean }
/** A pulse in the water, felt along the side of the body. */
export interface Pulse { x: number; y: number; z: number; age: number; long: number; wide: number; bad: boolean }
/** A young Ichthyostega on the mud. */
export interface Basker { x: number; y: number; z: number; yaw: number; turn: number; length: number; speed: number; home: number; off: number; state: 'rest' | 'walk' | 'flee' | 'held' | 'gone'; timer: number; look: number; beat: number; goal: { x: number; z: number } }

/** The middle of the deep channel. */ export const CHANNEL = 600;
/** How steeply it shoots up from the floor. */ export const STEEP = 0.9;
/** Seconds from a slack body to a full coil. */ export const COIL = 0.75;
/** How high the river stands before each of the three throws. */ export const FALLS = [0, -8, -16];
/** How far a throw carries the snout, for a power of 0 and of 1. */ export const THROW: [number, number] = [70, 430];
/** Seconds for the power to rise from nothing to all. */ export const SWING = 1.35;
const FLOODED = 44, HALF = Math.PI / 2;

export class Eusthenodon {
  readonly life: Life; readonly world: Flood; readonly me: Swimmer; readonly news: Tale[] = []; calm = false; readonly bed: Bed; clock = 0; private rand: () => number; private held = false;
  /** How far the body is drawn together for a strike, 0 to 1, and how long it has been. */ coil = 0; private coiled = 0; private tired = 0;
  /** Seconds left of a strike, how fast it still is, and how steep. */ strike = 0; private rush = 0; pitch = 0; private took = 0; private sure = 1;
  /** 1 when nobody can tell it from the river bed. */ quiet = 0; hidden = false;
  readonly elder: Lurker; passers: Passer[] = []; spoiled: { x: number; z: number; age: number }[] = []; private warned = 0;
  /** How well it feels the water, 0 to 1. */ feel = 0; pulses: Pulse[] = []; readonly trunk: Trunk = { x: 0, y: 0, z: 0, yaw: 0, length: 300, speed: 105, told: false, hit: false, beat: 0, roll: 0, live: false }; private nextTrunk = 12;
  baskers: Basker[] = []; wins = 0; /** Where the snout would come to rest if it let go now. */ throwing = 0; private swing = 0; private left = 0; aground = false; air = 1; catching: Basker | null = null; private side = 0; private sinceStroke = 9; strokes = 0; private flung = false; private landed = false;

  constructor(life: Life, bed: Bed = plain, seed = 412) {
    this.life = life; this.bed = bed; this.world = new Flood(new Life(null, ICHTHYOSTEGA_STAGES), bed, seed); this.me = new Swimmer(bed); this.rand = rng(seed); this.elder = new Lurker(bed, 240, (t) => { const z = lerp(-1050, 1050, t); return { x: brink(z) + CHANNEL + 70 * Math.sin(z / 260), z }; });
  }
  get level(): number { return this.world.level; }
  /** How brown the water is: 1 as usual. */ get murk(): number { return this.life.stage === 2 ? clamp((this.level - 8) / 22) : 0; }
  get ahead(): { x: number; y: number; z: number } { const { me: m } = this; return m.mouth; }

  begin(): void {
    const { life, me, world: W } = this; life.restart(); W.welcome(LOW); const S = life.stage; this.news.length = 0; this.coil = this.coiled = this.tired = this.strike = this.rush = this.pitch = this.quiet = this.feel = this.throwing = this.swing = this.left = 0; this.aground = this.flung = false; this.air = 1; this.catching = null; this.held = true; this.spoiled = []; this.pulses = []; this.trunk.live = false;
    const z = S === 1 ? 260 : S === 2 ? 60 : -60; if (S === 0) { me.put(WEED[7].x, WEED[7].z, -1.2, 40, LOW); const f = W.arm.fry.near(me); if (f) me.yaw = Math.atan2(f.x - me.x, f.z - me.z); /* it looks at its first meal */ } else me.put(brink(z) + (S === 3 ? LEDGE + 230 : CHANNEL), z, S === 3 ? -HALF : 0, life.now.length, LOW);
    if (S === 2) { W.level = W.goal = FLOODED; } if (S === 3) { this.wins = life.legacy ? 0 : this.wins; W.level = W.goal = FALLS[Math.min(2, this.wins)]; } this.enter();
  }
  /** Sets out who is there for this size. */
  private enter(): void {
    const S = this.life.stage; this.me.pace = [1.35, 1, 0.78, 0.7][S]; this.world.arm.fry.wary = S === 0 ? [1.1, 0.12] : [2.6, 0.2]; this.passers = []; this.baskers = []; this.nextTrunk = 9; this.warned = 0;
    if (S === 1) { for (let i = 0; i < 9; i++) { const p = this.passer(i % 3 === 2 ? 'oervigia' : 'remigolepis', i % 3 === 2 ? 52 : 32); this.passers.push(p); this.send(p, 330 + i * 62); } this.elder.place(0.02); this.elder.off = 6 * mode.peace; }
    if (S === 2) for (let i = 0; i < 4; i++) { const p = this.passer('oervigia', 58 + i * 6); this.passers.push(p); this.send(p, 280 + i * 120); }
    if (S === 3) { [-430, 30, 470].forEach((home, i) => this.baskers.push({ x: 0, y: 0, z: home, yaw: -HALF, turn: 0, length: 58 + i * 4, speed: 0, home, off: 60 + i * 22, state: i < this.wins ? 'gone' : 'rest', timer: 3 + i, look: 2 + i, beat: 0, goal: { x: 0, z: home } })); for (const b of this.baskers) { b.x = this.shore(b.z) - b.off; b.goal = { x: b.x, z: b.z }; b.y = this.bed(b.x, b.z); } }
  }
  private passer(kind: Passer['kind'], length: number): Passer { return { kind, x: 0, y: 0, z: 0, yaw: 0, turn: 0, speed: 0, length, to: 1, lane: 0, high: 0, gone: 0, fear: 0, beat: this.rand() }; }
  /** Sends a fish on its way past the player, from beyond where one can see. */
  private send(p: Passer, far = 640): void { const { me } = this, blind = this.life.stage === 2; p.to = this.rand() < 0.5 ? 1 : -1; if (me.z > 700) p.to = 1; if (me.z < -700) p.to = -1; p.z = me.z - p.to * far; const mid = brink(p.z) + CHANNEL, near = clamp(me.x, mid - 185, mid + 260); p.lane = clamp(near - brink(me.z) + (this.rand() - 0.5) * (blind ? 420 : 150), CHANNEL - 190, CHANNEL + 265); p.x = brink(p.z) + p.lane; p.high = blind ? 62 : 50 + this.rand() * 34; p.y = this.bed(p.x, p.z) + p.high; p.yaw = p.to > 0 ? 0 : Math.PI; p.fear = 0; p.gone = 0; }
  /** Where the water ends on the flat, at this place along the river. */
  shore(z: number, level = Math.min(8, this.level)): number { const e = brink(z); for (let out = 230; out > -60; out -= 6) if (this.bed(e + out, z) > level - 0.5) return e + out; return e - 60; }

  update(dt: number, h: Asks, playing = true): void {
    const { me, life, world: W } = this, S = life.stage; this.clock += dt; const alive = life.alive, ask = alive && playing ? h : NOTHING; if (playing) life.update(dt); me.L = life.length; const pressed = ask.coil && !this.held, freed = !ask.coil && this.held; this.held = ask.coil; this.tired = Math.max(0, this.tired - dt);
    if (S >= 2) { const rush = W.goal < W.level ? 5 * dt : 0; W.level = Math.max(W.goal, W.level - rush); }
    if (S === 0) this.young(dt, ask, playing); else { if (S === 1) this.half(dt, ask, pressed, playing); else if (S === 2) this.blind(dt, ask, pressed, playing); else this.last(dt, ask, pressed, freed, playing); W.host(dt, me); }
    if (!this.aground && !this.flung) this.apart(W.hunter); if (S === 0 && W.arm.lurker.mood !== 'rush') this.apart(W.arm.lurker); if (S === 1 && this.elder.mood !== 'rush') this.apart(this.elder);
    if (alive && playing && life.grow()) { this.news.push('grown'); this.coil = this.strike = this.throwing = 0; this.wins = 0; W.goal = life.stage === 2 ? FLOODED : life.stage === 3 ? FALLS[0] : LOW; this.enter(); }
  }
  private swim(dt: number, h: Asks, slow = 1, push = { x: 0, z: 0 }, shallow = 0.16): void { const q: Hands = { x: h.x, z: h.z, push: false, snap: false, dash: h.dash && slow === 1, rise: h.rise, sink: false }; this.me.update(dt, q, this.level, slow, push, shallow); }
  /** Turns on the spot, slowly enough to take aim. */
  private aim(dt: number, h: Asks, fast = 1.1): void { const { me } = this, hard = Math.hypot(h.x, h.z), need = hard > 0.1 ? wrapAngle(Math.atan2(h.x, h.z) - me.yaw) : 0; me.turn = damp(me.turn, clamp(need * 3, -fast, fast), 9, dt); me.yaw = wrapAngle(me.yaw + me.turn * dt); me.speed = damp(me.speed, 0, 4, dt); me.depth = this.level - this.bed(me.x, me.z); me.rush = 0; me.stamina = clamp(me.stamina + dt / 3.6); }

  // Young: out of the weed and straight through a shoal.
  private young(dt: number, h: Asks, playing: boolean): void {
    const { me, life, world: W } = this, arm = W.arm, L = me.L; if (h.coil && this.tired <= 0 && this.strike <= 0) { this.coiled += dt; this.coil = clamp(this.coiled / COIL); if (this.coiled > 2.8) { this.coil = this.coiled = 0; this.tired = 1.3; this.news.push('cramp'); } }
    else if (this.coil > 0) { if (this.coil > 0.3 && this.strike <= 0) { me.rush = L * (2.6 + 5 * this.coil); this.strike = 0.62; this.took = 0; this.news.push('dart'); } this.coil = this.coiled = 0; }
    const darting = this.strike > 0; if (this.coil > 0) { const f = arm.fry.near(me.mouth); if (f && Math.hypot(f.x - me.x, f.z - me.z) < L * 4) me.y = damp(me.y, f.y, 3, dt); }
    this.swim(dt, darting ? NOTHING : h, this.coil > 0 ? 0.3 : 1); const mid = armZ(clamp(me.x, -470, 470)); me.z = clamp(me.z, mid - 190, mid + 190); me.x = Math.min(me.x, brink(me.z) + 60);
    if (darting) { const n = Math.min(3 - this.took, arm.fry.take(me.mouth, L * 0.17, 3 - this.took)); for (let i = 0; i < n; i++) life.eat(); if (n) this.news.push('caught'); this.took += n; if ((this.strike -= dt) <= 0) { this.strike = 0; this.tired = 0.35; if (!this.took) this.news.push('missed'); } }
    this.hidden = !!weedAt(me.x, me.z) && me.speed < L * 0.45 && !darting; const slow = me.speed < L * 0.5 && !darting;
    const told = W.host(dt, { x: me.x, y: me.y, z: me.z, L, yaw: me.yaw, speed: darting ? L * 2 : me.speed }, { seen: playing && life.alive && life.grace <= 0 && !this.calm, soft: slow, hidden: this.hidden, safe: !life.alive });
    if (told === 'bite') this.wound('bitten', arm.lurker.yaw); else if (told) this.news.push(told === 'seen' ? 'spotted' : told === 'aims' ? 'opens' : told === 'miss' ? 'dodged' : 'lost');
  }
  /** Two bodies never share a place: this one gives way. */
  private apart(o: { x: number; y: number; z: number; yaw: number; length: number }): void { const { me } = this, s = Math.sin(o.yaw), c = Math.cos(o.yaw), S = Math.sin(me.yaw), C = Math.cos(me.yaw); if (Math.abs(o.y - me.y) > (o.length + me.L) * 0.12) return; for (const q of [-0.3, 0, 0.3]) { const x = me.x + S * me.L * q, z = me.z + C * me.L * q, a = clamp((x - o.x) * s + (z - o.z) * c, -o.length * 0.45, o.length * 0.45), dx = x - o.x - s * a, dz = z - o.z - c * a, d = Math.hypot(dx, dz) || 1, room = (o.length + me.L) * 0.09; if (d < room) { me.x += (dx / d) * (room - d); me.z += (dz / d) * (room - d); } } }
  private wound(end: Tale, way: number): void { const b = this.life.bite(); if (b === 'safe') return; this.news.push(b === 'dead' ? end : 'hurt'); const a = way + 1.4; this.me.x += Math.sin(a) * 25; this.me.z += Math.cos(a) * 25; }

  // Half grown: one with the dark floor, until something swims over it.
  private half(dt: number, h: Asks, pressed: boolean, playing: boolean): void {
    const { me, life, elder } = this, L = me.L; const floor = this.bed(me.x, me.z) + L * 0.1;
    if (this.strike > 0) this.shoot(dt, L * 5.2, 26); else {
      if (h.still) { this.aim(dt, h); me.y = damp(me.y, floor, 2.6, dt); } else this.swim(dt, h); this.pitch = damp(this.pitch, 0, 4, dt); if (!h.still && Math.hypot(h.x, h.z) < 0.1 && !h.rise) me.y = damp(me.y, floor, 1, dt); this.quiet = clamp(this.quiet + dt * (h.still && me.y < floor + L * 0.16 && me.speed < L * 0.15 ? 0.75 : -2.2));
      if (pressed && this.tired <= 0) { this.strike = 0.62; this.rush = 1; this.took = 0; this.news.push('dart'); }
    }
    this.deep(dt); this.spoiled = this.spoiled.filter((s) => (s.age += dt) < 24); for (const p of this.passers) this.pass(p, dt);
    const d = Math.hypot(elder.x - me.x, elder.z - me.z); this.warned -= dt; if (d < 760 && this.warned <= 0 && elder.mood === 'cruise' && life.grace <= 0 && !this.calm && Math.abs(wrapAngle(Math.atan2(me.x - elder.x, me.z - elder.z) - elder.yaw)) < 1.2) { this.warned = 16; this.news.push('near'); }
    this.hidden = this.quiet > 0.55; const told = elder.update(dt, this.level, { x: me.x, y: me.y, z: me.z, L, speed: me.speed, seen: playing && life.alive && life.grace <= 0 && !this.calm, hidden: this.hidden, safe: !life.alive }, null); if (told === 'bite') this.wound('bitten', elder.yaw); else if (told) this.news.push(told === 'seen' ? 'spotted' : told === 'aims' ? 'opens' : told === 'miss' ? 'dodged' : 'lost');
  }
  /** Keeps it off the banks while it grows: the plain is not for a fish without cover. */
  private deep(dt: number): void { const { me } = this; if (me.z < 860 || me.x > brink(me.z) + 330) { const e = brink(me.z) + 330; if (me.x < e && me.z < 860) me.x = damp(me.x, e, 1.5, dt); } me.x = Math.min(me.x, brink(me.z) + 860); me.z = clamp(me.z, -900, 1190); }
  /** The strike itself, for a body that shoots off with all its fins at the tail. */
  private shoot(dt: number, v: number, reach: number): void {
    const { me, life } = this, up = life.stage === 1 ? STEEP : 0; this.pitch = damp(this.pitch, up, 18, dt); const s = v * this.rush * dt; this.rush *= Math.exp(-2.6 * dt); me.x += Math.sin(me.yaw) * Math.cos(up) * s; me.z += Math.cos(me.yaw) * Math.cos(up) * s; const top = this.level - me.L * 0.12; me.y = Math.min(top, me.y + Math.sin(up) * s); me.speed = v * this.rush; me.depth = this.level - this.bed(me.x, me.z); this.quiet = 0;
    const m = { x: me.x + Math.sin(me.yaw) * Math.cos(up) * me.L * 0.46, y: me.y + Math.sin(up) * me.L * 0.46, z: me.z + Math.cos(me.yaw) * Math.cos(up) * me.L * 0.46 };
    if (!this.took) for (const p of this.passers) if (p.gone <= 0 && Math.hypot(p.x - m.x, (p.y - m.y) * (up ? 1 : 0.4), p.z - m.z) < reach * lenient() + p.length * 0.3) { p.gone = 8; this.took = 1; life.eat(); this.news.push('caught'); break; }
    if ((this.strike -= dt) <= 0) { this.strike = 0; this.tired = 0.9; if (!this.took) this.news.push('missed'); if (up) this.spoiled.push({ x: me.x, z: me.z, age: 0 }); for (const p of this.passers) if (Math.hypot(p.x - me.x, p.z - me.z) < 380) p.fear = this.took ? 1.2 : 2.6; }
  }
  /** The way to where this size hunts, or null once there. The arm has only one way out. */
  way(): { x: number; z: number } | null { const { me } = this, S = this.life.stage; if (S !== 1 && S !== 2) return null; const e = brink(me.z); if (me.x > e + 380 && me.z < 900) return null; if (me.x < brink(1000) + 150 && me.z > 800) { const x = Math.min(me.x + 140, brink(1000) + 260); return { x, z: x > 470 ? 1010 : armZ(x) }; } return { x: brink(720) + CHANNEL, z: Math.min(720, me.z) }; }
  /** Whether fish give this place a wide berth, because of a strike not long ago. */
  get stale(): boolean { return this.spoiled.some((s) => Math.hypot(s.x - this.me.x, s.z - this.me.z) < 230); }
  /** Where the jaws would cross the way of the nearest fish, and whether one is there now. */
  mark(): { x: number; y: number; z: number; lit: boolean } { const { me } = this; let best: Passer | null = null, d = 420; for (const p of this.passers) { const k = Math.hypot(p.x - me.x, p.z - me.z); if (p.gone <= 0 && k < d) { d = k; best = p; } } const y = best ? best.y : this.bed(me.x, me.z) + 68, along = Math.max(me.L * 0.46 * Math.cos(STEEP), (y - me.y) / Math.tan(STEEP)), q = { x: me.x + Math.sin(me.yaw) * along, y, z: me.z + Math.cos(me.yaw) * along }; return { ...q, lit: !!best && Math.hypot(best.x + Math.sin(best.yaw) * best.speed * 0.2 - q.x, best.z + Math.cos(best.yaw) * best.speed * 0.2 - q.z) < 26 * lenient() + best.length * 0.2 }; }
  /** Food for the arrow. */
  prey(): { x: number; y: number; z: number } | null {
    const S = this.life.stage, { me } = this; if (S === 0) return this.world.arm.fry.near(me.mouth); if (S === 3) { let b: Basker | null = null, d = 1e9; for (const o of this.baskers) { if (o.state === 'gone' || o.state === 'held') continue; const k = Math.abs(o.z - me.z) + (o.state === 'flee' ? 500 : 0); if (k < d) { d = k; b = o; } } return b; }
    let b: Passer | null = null, d = 1e9; for (const p of this.passers) { if (p.gone > 0) continue; const k = Math.hypot(p.x - me.x, p.z - me.z) + (p.fear > 0 ? 300 : 0); if (k < d) { d = k; b = p; } } return b;
  }
  private pass(p: Passer, dt: number): void {
    const { me, life } = this, blind = life.stage === 2, L = p.length; if (p.gone > 0) { if ((p.gone -= dt) <= 0) this.send(p); return; } const dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz); p.fear = Math.max(0, p.fear - dt);
    if ((blind ? me.speed > me.L * 0.5 && d < 270 : this.quiet < 0.5 && d < me.L * 1.7) && this.strike <= 0) p.fear = Math.max(p.fear, 0.9); const lane = brink(p.z) + p.lane + 26 * Math.sin(p.z / 95 + L); let want = Math.atan2(clamp(lane - p.x, -120, 120), p.to * 170), go = blind ? 48 : 40 + L * 0.45;
    if (!blind && this.quiet > 0.6 && d < 460 && !p.fear) p.lane = damp(p.lane, me.x - brink(me.z) + 38 * Math.sin(L + p.high), 0.9, dt); // a dark shape on a dark bed: nothing here to swim round
    if (p.fear > 0) { want = Math.atan2(dx, dz); go = 150; } else for (const s of this.spoiled) { const ex = p.x - s.x, ez = p.z - s.z, e = Math.hypot(ex, ez); if (e < 280 && ex * Math.sin(want) + ez * Math.cos(want) < 0) want = Math.atan2(ex, ez) + (ex * Math.cos(want) - ez * Math.sin(want) > 0 ? -1.1 : 1.1); }
    if (!p.fear) { const ex = p.x - this.elder.x, ez = p.z - this.elder.z; if (!blind && Math.hypot(ex, ez) < 190) want = Math.atan2(ex, ez); } const out = p.x - brink(p.z); if (out < 380) want = HALF; if (out > 880) want = -HALF;
    p.turn = damp(p.turn, clamp(wrapAngle(want - p.yaw) * 3, -2.4, 2.4), 6, dt); p.yaw = wrapAngle(p.yaw + p.turn * dt); p.speed = damp(p.speed, go, 2.5, dt); p.x += Math.sin(p.yaw) * p.speed * dt; p.z += Math.cos(p.yaw) * p.speed * dt; const g = this.bed(p.x, p.z); p.y = damp(p.y, clamp(g + p.high, g + L * 0.2, this.level - L * 0.2), 1.6, dt);
    if (Math.abs(p.z - me.z) > 700 || ((p.z - me.z) * p.to > 430 && d > 430)) this.send(p); if (blind && (p.beat -= dt) <= 0) { p.beat = 0.85; this.pulse(p.x, p.y, p.z, 1.1, 85, false); }
  }
  private pulse(x: number, y: number, z: number, long: number, wide: number, bad: boolean): void { if (this.pulses.length < 30) this.pulses.push({ x, y, z, age: 0, long, wide, bad }); }

  // Nearly grown: nothing to see in a brown flood, but everything that moves can be felt.
  private blind(dt: number, h: Asks, pressed: boolean, playing: boolean): void {
    const { me, life, trunk: T } = this, L = me.L, high = this.bed(me.x, me.z) + 62; this.pulses = this.pulses.filter((p) => (p.age += dt) < p.long);
    if (this.strike > 0) this.shoot(dt, L * 4.4, 30 * (0.2 + 0.8 * this.sure)); else {
      if (h.still) { this.aim(dt, h); me.y = damp(me.y, high, 1.8, dt); } else { this.swim(dt, h, 1, { x: 0, z: 22 }); if (!h.rise) me.y = damp(me.y, high, 1, dt); } this.pitch = damp(this.pitch, 0, 4, dt); this.feel = clamp(this.feel + dt * (h.still && me.speed < L * 0.12 ? 1.1 : -2.5));
      if (pressed && this.tired <= 0) { let best = 0.17 * lenient() * this.feel, turn = 0; for (const p of this.passers) { if (p.gone > 0) continue; const X = p.x + Math.sin(p.yaw) * p.speed * 0.25 - me.x, Z = p.z + Math.cos(p.yaw) * p.speed * 0.25 - me.z, a = wrapAngle(Math.atan2(X, Z) - me.yaw); if (Math.hypot(X, Z) < L * 2.2 && Math.abs(a) < best) { best = Math.abs(a); turn = a; } } me.yaw = wrapAngle(me.yaw + turn); this.strike = 0.6; this.rush = 1; this.took = 0; this.sure = this.feel; this.feel = 0; this.news.push('dart'); }
    }
    this.deep(dt); for (const p of this.passers) this.pass(p, dt);
    if (!T.live) { if (this.level > 18 && !this.calm && (this.nextTrunk -= dt) <= 0) { Object.assign(T, { live: true, told: false, hit: false, z: me.z - 900, x: me.x + (this.rand() - 0.5) * 70, yaw: (this.rand() - 0.5) * 0.5, speed: 118, beat: 0 }); T.y = high + 4; } }
    else {
      T.z += T.speed * dt; T.roll += dt * 0.7; T.y = damp(T.y, this.bed(T.x, T.z) + 64, 1, dt); const dz = me.z - T.z, dx = me.x - T.x; if ((T.beat -= dt) <= 0) { T.beat = 0.6; this.pulse(T.x, T.y, T.z + 60, 1.5, 190, true); } if (!T.told && dz < 640) { T.told = true; this.news.push('trunk'); }
      const s = Math.sin(T.yaw), c = Math.cos(T.yaw), a = clamp(dx * s + dz * c, -T.length / 2, T.length / 2), sx = Math.sin(me.yaw), sz = Math.cos(me.yaw), b = clamp((T.x + s * a - me.x) * sx + (T.z + c * a - me.z) * sz, -L * 0.42, L * 0.42), gap = Math.hypot(me.x + sx * b - T.x - s * a, me.z + sz * b - T.z - c * a);
      if (!T.hit && playing && life.alive && gap < 30) { T.hit = true; const was = life.bite(); if (was !== 'safe') { this.news.push(was === 'dead' ? 'crushed' : 'struck'); } } if (gap < 34) { const q = dx >= 0 ? 1 : -1; me.x += q * 170 * dt; } if (T.z - me.z > 700) { T.live = false; this.nextTrunk = (7 + this.rand() * 5) * mode.peace; }
    }
  }

  // Grown: it throws itself onto the bank, and has to get back.
  private last(dt: number, h: Asks, pressed: boolean, freed: boolean, playing: boolean): void {
    const { me, life } = this, L = me.L, s = Math.sin(me.yaw), c = Math.cos(me.yaw); this.pulses = []; this.feel = 0; this.trunk.live = false; for (const b of this.baskers) this.bask(b, dt, playing); this.quiet = clamp(this.quiet + dt * (h.still ? 1 : -2)); this.pitch = damp(this.pitch, 0, 4, dt);
    if (this.flung) {
      const step = Math.min(this.left, (60 + this.left * 3.4) * dt); this.left -= step; me.x += s * step; me.z += c * step; me.speed = step / Math.max(dt, 1e-4); me.depth = this.level - this.bed(me.x, me.z); me.y = damp(me.y, Math.max(this.bed(me.x, me.z) + L * 0.085, this.level - L * 0.1), 12, dt); const m = me.mouth;
      if (!this.catching) for (const b of this.baskers) { if (b.state === 'gone' || b.state === 'held' || Math.hypot(b.x - m.x, b.z - m.z) > 24 * lenient() + b.length * 0.22) continue; if (this.left <= 78 * lenient()) { this.catching = b; b.state = 'held'; this.left *= 0.35; this.news.push('held'); } else if (b.state !== 'flee') { this.scare(b, 15); this.landed = true; this.news.push('bowled'); } break; }
      if (this.left <= 0.5) { this.flung = false; me.speed = 0; this.tired = 0.5; const dry = me.depth < L * 0.1 || me.x < this.shore(me.z); if (!this.catching && !this.landed) this.news.push(this.nearest(m) ? 'missed' : 'short'); if (dry) { this.aground = true; this.air = 1; this.side = 0; this.strokes = 0; this.news.push('aground'); } else this.home(); for (const b of this.baskers) if (b.state !== 'held' && b.state !== 'gone' && Math.abs(b.z - me.z) < 330) this.scare(b, 9); }
    } else if (this.aground) {
      // It throws its body from side to side, and every beat the other way slides it a little farther down.
      const hard = Math.hypot(h.x, h.z), way = hard > 0.3 ? clamp((h.x * c - h.z * s) / hard, -1, 1) : 0, now = way > 0.5 ? 1 : way < -0.5 ? -1 : 0; this.sinceStroke += dt; me.turn = damp(me.turn, now * 2.4, 7, dt); me.speed = damp(me.speed, 0, 5, dt); me.depth = this.level - this.bed(me.x, me.z); if (now && now !== this.side && this.sinceStroke > 0.16) { this.side = now; this.sinceStroke = 0; this.strokes++; this.left = 27; this.news.push('stroke'); }
      const step = Math.min(this.left, 150 * dt); this.left -= step; me.x += step * (0.85 + 0.15 * Math.max(0, -s)); me.z -= c * step * 0.4; if (step) me.speed = 90; me.y = damp(me.y, Math.max(this.bed(me.x, me.z) + L * 0.085, this.level - L * 0.1), 9, dt); if (!this.calm) this.air = Math.max(0, this.air - (dt * mode.air) / 17);
      if (me.depth > L * 0.1 && me.x > this.shore(me.z)) { this.aground = false; this.left = 0; this.news.push('afloat'); this.home(); } else if (this.air <= 0 && life.alive) { this.catching = null; for (const b of this.baskers) if (b.state === 'held') b.state = 'rest'; life.die(); this.news.push('choked'); }
    } else {
      const ready = this.tired <= 0 && this.level < 9; if (h.coil && ready && (this.swing > 0 || pressed)) { this.swing += dt; const t = (this.swing / SWING) % 2, p = t < 1 ? t : 2 - t; this.coil = p; this.throwing = lerp(...THROW, p); this.aim(dt, h, 0.7); me.y = damp(me.y, Math.max(this.bed(me.x, me.z) + L * 0.09, this.level - L * 0.16), 3, dt); }
      else { if (freed && this.swing > 0.12) { this.flung = true; this.landed = false; this.left = this.throwing; this.news.push('throw'); } this.swing = this.throwing = this.coil = 0; if (!this.flung) { this.swim(dt, h, h.still ? 0.45 : 1, { x: 0, z: 0 }, 0.1); if (!h.rise) me.y = damp(me.y, Math.max(this.bed(me.x, me.z) + L * 0.1, this.level - L * (h.still ? 0.5 : 0.2)), 1.4, dt); } }
      if (me.depth < L * 0.115 && !this.flung) me.x += 70 * dt; // the falling river takes it along
      me.x = clamp(me.x, brink(me.z) - 200, brink(me.z) + 900); me.z = clamp(me.z, -900, 900);
    }
    const b = this.catching; if (b) { const m = me.mouth; b.x = m.x; b.z = m.z; b.y = me.y - L * 0.02; b.yaw = me.yaw + HALF; b.speed = 0; }
  }
  /** Back in the river, with or without a catch. */
  private home(): void { const b = this.catching; if (!b) return; b.state = 'gone'; this.catching = null; this.wins++; this.life.eaten++; this.news.push('caught'); if (this.wins >= FALLS.length) { this.news.push('won'); return; } this.world.goal = FALLS[this.wins]; }
  private nearest(m: { x: number; z: number }): boolean { return this.baskers.some((b) => b.state !== 'gone' && Math.hypot(b.x - m.x, b.z - m.z) < 95); }
  private scare(b: Basker, seconds: number): void { b.state = 'flee'; b.timer = seconds * mode.peace; b.goal = { x: this.shore(b.home) - 420, z: b.home + (this.rand() - 0.5) * 60 }; }
  /** Whether this one has its head up. */ watching(b: Basker): boolean { return b.look < 1.7; }
  private bask(b: Basker, dt: number, playing: boolean): void {
    if (b.state === 'gone' || b.state === 'held') return; const { me } = this; b.timer -= dt; if ((b.look -= dt) <= 0) b.look = 5.2 + this.rand() * 2.4; const d = Math.hypot(b.x - me.x, b.z - me.z), sees = playing && !this.calm && this.watching(b) && b.look < 1.7 - 0.55 * mode.warn && d < 460 * mode.sight && me.speed > me.L * 0.42 && !this.flung && !this.aground; if (sees && b.state !== 'flee') { this.scare(b, 8); this.news.push('fled'); }
    const line = this.shore(b.z); if (b.state === 'rest' && b.timer <= 0) { b.state = 'walk'; b.timer = 5; b.off = 45 + this.rand() * 95; b.goal = { z: b.home + (this.rand() - 0.5) * 150, x: 0 }; b.goal.x = this.shore(b.goal.z) - b.off; } else if (b.state === 'flee' && b.timer <= 0) { b.state = 'walk'; b.timer = 14; b.off = 50 + this.rand() * 70; b.goal = { x: this.shore(b.home) - b.off, z: b.home }; } else if (b.state === 'walk' && (b.timer <= 0 || Math.hypot(b.goal.x - b.x, b.goal.z - b.z) < 8)) { b.state = 'rest'; b.timer = 4 + this.rand() * 4; }
    const run = b.state === 'flee', dx = b.goal.x - b.x, dz = b.goal.z - b.z, far = Math.hypot(dx, dz), go = b.state === 'rest' || far < 8 ? 0 : run ? 62 : 24, want = go ? Math.atan2(dx, dz) : b.yaw; b.turn = damp(b.turn, clamp(wrapAngle(want - b.yaw) * 3, -1.8, 1.8), 6, dt); b.yaw = wrapAngle(b.yaw + b.turn * dt); b.speed = damp(b.speed, go * (Math.abs(wrapAngle(want - b.yaw)) > 1.2 ? 0.25 : 1), 5, dt); b.x += Math.sin(b.yaw) * b.speed * dt; b.z += Math.cos(b.yaw) * b.speed * dt; b.beat += (dt * Math.min(b.speed, 60)) / (b.length * 0.16) ; if (b.state === 'rest' && b.x > line - 30) b.x -= 20 * dt; b.y = this.bed(b.x, b.z);
  }
}
