/**
 * The rules of the chase, without any drawing: dash out for food, get back to a gap that fits before the giant does.
 * Lengths are in cm and speeds in cm/s. All speeds, senses and habits here are guesses, made for play.
 */
import { clamp, damp, rng, wrapAngle } from '../../src/core/noise.ts';
import { MEDIUM, Maze } from './maze.ts';

export interface Size { long: number; r: number; cruise: number; sprint: number; quick: number; need: number; name: string }
export const SIZES: Size[] = [
  { name: 'Small', long: 7, r: 1.35, cruise: 44, sprint: 80, quick: 11, need: 32 },
  { name: 'Half grown', long: 13, r: 2.6, cruise: 54, sprint: 96, quick: 9, need: 75 },
  { name: 'Full grown', long: 21, r: 4.3, cruise: 62, sprint: 110, quick: 7.5, need: 130 },
];
export type FoodKind = 'worm' | 'shrimp' | 'trilobite' | 'scrap' | 'crumb';
export interface Food { kind: FoodKind; x: number; z: number; y: number; h: number; worth: number; bites: number; patch: number; life: number; cool: number; vx: number; vz: number }
export type Mood = 'away' | 'stalk' | 'windup' | 'charge' | 'turn' | 'stunned' | 'lurk' | 'poke' | 'hunt' | 'feed';
export interface Order { x: number; z: number; dash: boolean }
export type Event =
  | { type: 'thump'; x: number; z: number; near: number } | { type: 'windup' } | { type: 'charge' } | { type: 'crash'; x: number; z: number; power: number }
  | { type: 'snap' } | { type: 'bite'; kind: FoodKind; worth: number; chain: number; x: number; z: number } | { type: 'hard' } | { type: 'kill'; x: number; z: number }
  | { type: 'bank'; worth: number; bites: number } | { type: 'close' } | { type: 'grow'; size: number } | { type: 'full' } | { type: 'won' } | { type: 'home' }
  | { type: 'caught'; why: string; lost: number } | { type: 'tight' } | { type: 'leaves' } | { type: 'enter' } | { type: 'exit' };

export const EDGE = 330, SNOUT = 20;
const HEAD = 7.5;

export class Chase {
  maze: Maze; foods: Food[] = []; events: Event[] = []; time = 0;
  size = 0; grown = 0; belly = 0; chain = 0; breath = 1; flow = 0; best = 0; caught: string[] = []; over = false; down = 0;
  me = { x: 0, z: 0, vx: 0, vz: 0, h: 0, inside: true, safe: 0, room: 0, blocked: 0, dash: false };
  giant = { x: 0, z: -EDGE, h: 0, speed: 0, mood: 'away' as Mood, t: 0, jaw: 0, reach: 0, turn: 0 };
  /** How far it is from coming for you, 0 to 1. */
  alert = 0;
  shoal = { x: 0, z: 0, h: 0, on: false, panic: 0 };
  private rand: () => number; private patches: { x: number; z: number; age: number }[] = [];
  private known = { x: 0, z: 0, sure: 0 }; private calm = 0; private beat = 0; private hunting = 0; private tries = 0; private ok: boolean[]; private crumbs = 0; private told = 0; private sidestep = 0;

  constructor(seed = 1) {
    this.rand = rng(seed * 7919 + 13); this.maze = new Maze(seed); this.ok = this.maze.exits(this.wide());
    const h = this.maze.rooms[this.maze.home]; this.me.x = h.x; this.me.z = h.z;
    for (let i = 0; i < 5; i++) this.sow(i, true); for (let i = 0; i < 9; i++) this.crumb();
  }
  get now(): Size { return SIZES[this.size]; }
  /** The narrowest gap that lets this size through. */
  wide(size = this.size): number { return SIZES[size].r * 2 + 0.2; }
  /** What the food in the belly is worth once home: every further bite of one raid counts for more. */
  get factor(): number { return Math.min(2.5, 1 + Math.max(0, this.chain - 1) * 0.12); }
  gapGiant(): number { return Math.hypot(this.giant.x - this.me.x, this.giant.z - this.me.z); }
  private say(e: Event): void { this.events.push(e); }

  // ---- food

  private sow(i: number, first = false): void {
    this.foods = this.foods.filter((f) => f.patch !== i);
    let x = 0, z = 0;
    for (let n = 0; n < 30; n++) {
      // One patch is always just outside, the others further and richer.
      const a = this.rand() * 6.283, d = i === 0 ? 158 + this.rand() * 14 : 175 + this.rand() * 95; x = Math.sin(a) * d; z = Math.cos(a) * d;
      if (this.patches.every((p, k) => k === i || !p || Math.hypot(p.x - x, p.z - z) > 110) && (first || Math.hypot(x - this.me.x, z - this.me.z) > 120)) break;
    }
    this.patches[i] = { x, z, age: 0 };
    const far = Math.hypot(x, z) > 205, put = (kind: FoodKind, worth: number, n: number, bites = 1) => {
      for (let k = 0; k < n; k++) { const a = this.rand() * 6.283, d = Math.sqrt(this.rand()) * 32; this.foods.push({ kind, worth, bites, x: x + Math.sin(a) * d, z: z + Math.cos(a) * d, y: 0, h: this.rand() * 6.283, patch: i, life: Infinity, cool: 0, vx: 0, vz: 0 }); }
    };
    put('worm', this.size ? 1.5 : 1, far ? 6 : 5); put('shrimp', 2, far ? 4 : 1);
    if (this.size || far) put('trilobite', 3, this.size ? 2 : 1, 3);
  }
  private crumb(): void {
    const rooms = this.maze.rooms.filter((_, i) => this.ok[i] && i !== this.me.room && !this.foods.some((f) => f.patch === -2 - i)); if (!rooms.length) return;
    const r = rooms[Math.floor(this.rand() * rooms.length)], i = this.maze.rooms.indexOf(r);
    this.foods.push({ kind: 'crumb', worth: 0.5, bites: 1, x: r.x + (this.rand() - 0.5) * 10, z: r.z + (this.rand() - 0.5) * 10, y: 0, h: 0, patch: -2 - i, life: Infinity, cool: 0, vx: 0, vz: 0 });
  }
  private feed(dt: number): void {
    const me = this.me, s = this.now, fast = Math.hypot(me.vx, me.vz), mx = me.x + Math.sin(me.h) * s.r, mz = me.z + Math.cos(me.h) * s.r;
    for (const f of this.foods) {
      f.life -= dt; f.cool -= dt; f.y = Math.max(0, f.y - 9 * dt);
      const dx = f.x - mx, dz = f.z - mz, d = Math.hypot(dx, dz) || 0.01;
      if (f.kind === 'shrimp') {
        if (d < 17 && f.cool <= 0 && !this.down) { const a = Math.atan2(dx, dz) + (this.rand() - 0.5) * 1.3; f.vx = Math.sin(a) * 78; f.vz = Math.cos(a) * 78; f.h = a; f.cool = 1.15 + this.rand() * 0.5; }
        f.x += f.vx * dt; f.z += f.vz * dt; f.vx = damp(f.vx, 0, 4.5, dt); f.vz = damp(f.vz, 0, 4.5, dt); this.maze.slide(f, 1);
      } else if (f.kind === 'trilobite') {
        if (this.rand() < dt * 0.5) f.h += (this.rand() - 0.5) * 2; f.x += Math.sin(f.h) * 3 * dt; f.z += Math.cos(f.h) * 3 * dt; if (this.maze.slide(f, 3).hit) f.h += 2;
      }
      if (this.down || f.life <= 0) continue;
      const big = f.kind === 'trilobite', reach = s.r + (big ? 2.6 : 1.9) + (this.size ? 0.6 : 0);
      if (d > reach || (f.kind === 'scrap' && f.y > 4)) continue;
      if (big && !this.size) { if (this.told <= 0) { this.told = 6; this.say({ type: 'hard' }); } continue; }
      // Armour takes a run-up: one piece comes off at each pass at speed.
      if (big && (f.cool > 0 || fast < s.cruise * 1.12)) continue;
      f.bites--; f.cool = 0.45; if (f.bites <= 0) f.life = 0;
      if (f.kind === 'crumb') { this.gain(f.worth); this.say({ type: 'bite', kind: f.kind, worth: f.worth, chain: 0, x: f.x, z: f.z }); continue; }
      this.chain++; this.belly += f.worth; if (this.giant.mood === 'away') this.alert += 0.05;
      this.say({ type: 'bite', kind: f.kind, worth: f.worth, chain: this.chain, x: f.x, z: f.z });
    }
    this.foods = this.foods.filter((f) => f.life > 0);
    this.told -= dt; this.crumbs += dt; if (this.crumbs > 9) { this.crumbs = 0; if (this.foods.filter((f) => f.kind === 'crumb').length < 9) this.crumb(); }
    this.patches.forEach((p, i) => {
      p.age += dt; const left = this.foods.filter((f) => f.patch === i && (f.kind !== 'trilobite' || this.size)).length, d = Math.hypot(p.x - me.x, p.z - me.z);
      if (d > 130 && (left < 3 || p.age > 75)) this.sow(i);
    });
  }
  private gain(worth: number): void {
    if (this.over) return;
    this.grown += worth; if (this.grown < this.now.need) return;
    if (this.size === SIZES.length - 1) { this.over = true; this.say({ type: 'won' }); return; }
    // A fish never grows in a room that it could not leave again.
    const next = this.maze.exits(this.wide(this.size + 1));
    if (this.me.room < 0 || !next[this.me.room] || this.maze.clearance(this.me.x, this.me.z) < SIZES[this.size + 1].r) { this.grown = this.now.need; if (this.told <= 0) { this.told = 5; this.say({ type: 'full' }); } return; }
    this.size++; this.grown = 0; this.ok = next; this.breath = 1; this.say({ type: 'grow', size: this.size });
    this.foods = this.foods.filter((f) => f.kind !== 'crumb' || next[-2 - f.patch]); for (let i = 1; i < 5; i++) if (Math.hypot(this.patches[i].x - this.me.x, this.patches[i].z - this.me.z) > 130) this.sow(i);
  }

  // ---- the player

  private swim(dt: number, o: Order): void {
    const me = this.me, s = this.now, push = Math.min(1, Math.hypot(o.x, o.z)), going = push > 0.12;
    me.dash = o.dash && going && this.breath > 0;
    if (me.dash) this.breath = Math.max(0, this.breath - dt / (me.inside ? 5 : 2.7)); else this.breath = Math.min(1, this.breath + dt / (me.inside ? 1.5 : 4.2));
    if (this.breath <= 0) me.dash = false;
    const top = (me.dash ? s.sprint : s.cruise) * (1 + this.flow * 0.32), vx = going ? (o.x / Math.max(1e-3, Math.hypot(o.x, o.z))) * push * top : 0, vz = going ? (o.z / Math.max(1e-3, Math.hypot(o.x, o.z))) * push * top : 0;
    const k = going ? s.quick : 4.5; me.vx = damp(me.vx, vx, k, dt); me.vz = damp(me.vz, vz, k, dt);
    // The sea carries you back at the far edge, as in the other levels.
    const out = Math.hypot(me.x, me.z); if (out > EDGE - 40) { const f = ((out - EDGE + 40) / 40) * 120 * dt; me.x -= (me.x / out) * f; me.z -= (me.z / out) * f; }
    const fast = Math.hypot(me.vx, me.vz), step = fast * dt; me.x += me.vx * dt; me.z += me.vz * dt;
    const hit = this.maze.slide(me, s.r); let lost = 0;
    if (hit.hit) { // keep the part of the speed that runs along the coral
      const l = Math.hypot(hit.x, hit.z) || 1, nx = hit.x / l, nz = hit.z / l, into = me.vx * nx + me.vz * nz;
      if (into < 0) { me.vx -= nx * into; me.vz -= nz * into; lost = step > 0 ? -into / Math.max(1, fast) : 0; }
      const now = Math.hypot(me.vx, me.vz); if (now > 1 && lost < 0.75) { const keep = Math.min(fast, now * (1 + 0.6 * (1 - lost))); me.vx *= keep / now; me.vz *= keep / now; }
    }
    // Close along coral and not into it: the current of its own wake carries the fish faster.
    const close = this.maze.clearance(me.x, me.z) - s.r < 5 && fast > s.cruise * 0.7;
    this.flow = clamp(this.flow + dt * (lost > 0.6 ? -3 : close ? 0.95 : me.inside ? -0.35 : -0.55));
    if (going && (fast > 4 || lost < 0.5)) { const want = Math.atan2(going ? o.x : me.vx, going ? o.z : me.vz); me.h = wrapAngle(me.h + wrapAngle(want - me.h) * (1 - Math.exp(-13 * dt))); }
    // Pressed against a gap that is too small.
    let tight = false; if (going && fast < s.cruise * 0.5) for (const g of this.maze.gaps) if (g.w < this.wide() && Math.hypot(g.x - me.x, g.z - me.z) < s.r + 5) tight = true;
    if (tight) { if (me.blocked < 0.25 && me.blocked + dt >= 0.25) this.say({ type: 'tight' }); me.blocked += dt; } else me.blocked = Math.max(0, me.blocked - dt * 0.5);

    me.room = this.maze.room(me.x, me.z); const was = me.inside; me.inside = me.room >= 0;
    if (me.inside && !was) { this.say({ type: 'enter' }); if (this.giant.mood === 'charge' && this.gapGiant() < 50 + HEAD) { this.belly += 2; this.say({ type: 'close' }); } this.known = { x: me.x, z: me.z, sure: 1 }; }
    if (!me.inside && was) this.say({ type: 'exit' });
    me.safe = me.inside ? me.safe + dt : 0;
    if (me.safe > 0.5 && this.belly > 0) {
      const worth = this.belly * this.factor; this.say({ type: 'bank', worth, bites: this.chain }); this.best = Math.max(this.best, worth); this.belly = 0; this.chain = 0; this.gain(worth);
    } else if (me.inside && this.grown >= this.now.need) this.gain(0);
  }

  // ---- the giant

  private mood(m: Mood): void { this.giant.mood = m; this.giant.t = 0; }
  /** Swims towards a spot, turning no faster than so big a body can. */
  private go(dt: number, x: number, z: number, speed: number, rate: number, gain = 2.5): number {
    const g = this.giant, want = wrapAngle(Math.atan2(x - g.x, z - g.z) - g.h), t = clamp(want * 4, -rate, rate); g.turn = damp(g.turn, t, 9, dt); g.h = wrapAngle(g.h + g.turn * dt);
    g.speed = damp(g.speed, speed * Math.max(0.35, Math.cos(clamp(want, -1.4, 1.4))), gain, dt); this.drift(dt); return want;
  }
  private drift(dt: number): void {
    const g = this.giant, fast = g.speed; g.x += Math.sin(g.h) * g.speed * dt; g.z += Math.cos(g.h) * g.speed * dt;
    const hit = this.maze.slide(g, HEAD); if (!hit.hit) return;
    if (g.mood === 'charge' && fast > 62) { this.say({ type: 'crash', x: g.x + Math.sin(g.h) * HEAD, z: g.z + Math.cos(g.h) * HEAD, power: clamp(fast / 140) }); g.speed = -14; this.mood('stunned'); } else g.speed *= 1 - Math.min(1, 6 * dt);
  }
  private thumps(dt: number, near: number): void { this.beat -= dt; if (this.beat <= 0) { this.beat = 1.15 - 0.72 * near; this.say({ type: 'thump', x: this.giant.x, z: this.giant.z, near }); } }
  private take(why: string): void {
    if (this.down) return; this.caught.push(why); this.say({ type: 'caught', why, lost: this.belly }); this.down = 1.7; this.belly = 0; this.chain = 0; this.me.vx = this.me.vz = 0; this.giant.jaw = 0; this.mood('feed'); this.giant.t = 3.2;
  }
  private why(): string {
    const me = this.me, from = Math.max(0, Math.round((Math.hypot(me.x, me.z) - 130) / 5) * 5);
    if (me.blocked > 0.2) return 'That gap was too small for you. Look for a bright mark on the mud: you fit there.';
    if (this.breath < 0.08) return 'You ran out of breath. Keep some sprint for the way back.';
    if (!me.dash && this.breath > 0.5) return 'You still had sprint left. Hold it as soon as the thumps get close.';
    if (from > 60) return `You were about ${from} cm from the coral. Turn back while the thumps are still slow.`;
    return 'It got you in a straight line. Turn hard to the side as it charges: it is too big to follow.';
  }
  private prowl(dt: number): void {
    const g = this.giant, me = this.me, d = this.gapGiant(), out = !me.inside && !this.down; g.t += dt; g.turn = damp(g.turn, 0, 3, dt); this.calm -= dt; this.sidestep += dt;
    let jaw = 0, reach = 0;
    if (g.mood === 'away') {
      // Out of sight around the rim. What brings it is time outside, sprinting and biting.
      const a = Math.atan2(g.x, g.z) + 0.35, r = EDGE + 20; if (Math.hypot(g.x, g.z) < EDGE - 10 || d < 170) this.go(dt, (g.x - me.x) * 4 + g.x, (g.z - me.z) * 4 + g.z, 95, 1.8); else this.go(dt, Math.sin(a) * r, Math.cos(a) * r, 45, 1);
      const far = clamp((Math.hypot(me.x, me.z) - 130) / 130);
      if (out && this.calm <= 0) this.alert += dt * (0.05 + far * 0.035 + (me.dash ? 0.07 : 0)); else this.alert -= dt * 0.09;
      this.alert = clamp(this.alert);
      if (this.alert > 0.55 && out) this.thumps(dt, (this.alert - 0.55) * 0.5);
      if (this.alert >= 1) {
        // It comes out of the haze from the open side, never out of nowhere close by.
        const from = Math.atan2(me.x, me.z) + (this.rand() - 0.5) * 2.2; g.x = me.x + Math.sin(from) * 218; g.z = me.z + Math.cos(from) * 218; g.h = from + Math.PI; g.speed = 60; this.tries = 0; this.mood('stalk');
      }
    } else if (g.mood === 'stalk') {
      this.go(dt, me.x, me.z, 104 + this.size * 8, 1.8); this.thumps(dt, clamp(1.25 - d / 220));
      if (me.inside) { this.known = { x: me.x, z: me.z, sure: 1 }; this.mood('lurk'); } else if (d < 118 + this.size * 6) { this.mood('windup'); this.say({ type: 'windup' }); }
    } else if (g.mood === 'windup') {
      jaw = 0.6; g.speed = damp(g.speed, 18, 5, dt); const want = wrapAngle(Math.atan2(me.x - g.x, me.z - g.z) - g.h); g.turn = clamp(want * 5, -3.4, 3.4); g.h = wrapAngle(g.h + g.turn * dt); this.drift(dt);
      if (g.t > (this.tries ? 0.42 : 0.6)) { if (me.inside) this.mood('lurk'); else { this.tries++; this.mood('charge'); this.say({ type: 'charge' }); } }
    } else if (g.mood === 'charge') {
      jaw = 1; const lead = clamp(d / 260, 0, 0.35), top = [128, 146, 160][this.size], want = this.go(dt, me.x + me.vx * lead, me.z + me.vz * lead, top, 1.55, 3.4); this.thumps(dt, 1);
      if (g.mood === 'charge' && ((Math.abs(want) > 1.35 && d < 70) || g.t > 2.5)) this.mood('turn');
    } else if (g.mood === 'turn') {
      this.go(dt, me.x, me.z, 46, 2.1); if (g.t > 0.75 && (me.inside || this.tries >= 4)) this.mood('lurk'); else if (g.t > 0.75 && Math.abs(wrapAngle(Math.atan2(me.x - g.x, me.z - g.z) - g.h)) < 0.7) { this.mood('windup'); this.say({ type: 'windup' }); }
    } else if (g.mood === 'stunned') { this.drift(dt); g.speed = damp(g.speed, 0, 3, dt); if (g.t > 0.7) this.mood('lurk'); }
    else if (g.mood === 'lurk') {
      // Outside the coral, going along with whoever it last saw, and looking in where a gap is wide enough for its snout.
      if (g.t < 0.05) this.hunting = 8 + this.rand() * 3;
      const rim = Math.hypot(me.x, me.z); this.hunting -= dt; if (me.inside && (rim > 84 && d < 95)) this.known = { x: me.x, z: me.z, sure: 1 }; this.known.sure -= dt * 0.25;
      let door = null, best = Infinity; for (const p of this.maze.gaps) if (p.b < 0 && p.w >= MEDIUM) { const e = Math.hypot(p.x - this.known.x, p.z - this.known.z); if (e < best) { best = e; door = p; } }
      const px = door!.x + door!.nx * (HEAD + 4), pz = door!.z + door!.nz * (HEAD + 4), left = Math.hypot(px - g.x, pz - g.z), round = Math.atan2(g.x, g.z), to = Math.atan2(px, pz), turn = wrapAngle(to - round);
      if (left > 14) { // round the outside, never across
        const a = Math.abs(turn) > 0.35 ? round + Math.sign(turn) * 0.35 : to, r = Math.abs(turn) > 0.35 ? 168 : Math.hypot(px, pz) + 12; if (left > 34) this.go(dt, Math.sin(a) * r, Math.cos(a) * r, 74, 2.6, 4); else { g.x = damp(g.x, px, 3, dt); g.z = damp(g.z, pz, 3, dt); g.speed = 0; this.face(dt, door!); }
      } else {
        g.x = damp(g.x, px, 4, dt); g.z = damp(g.z, pz, 4, dt); g.speed = 0; this.face(dt, door!);
        const ax = Math.sin(g.h), az = Math.cos(g.h), along = (me.x - g.x) * ax + (me.z - g.z) * az, side = Math.abs((me.x - g.x) * az - (me.z - g.z) * ax);
        if (!this.down && along > 0 && along < HEAD + SNOUT + 8 && side < 9 && this.sidestep > 1.6) { this.mood('poke'); this.say({ type: 'windup' }); }
      }
      this.beat -= dt; if (this.beat <= 0) { this.beat = 1.3; this.say({ type: 'thump', x: g.x, z: g.z, near: 0.3 }); }
      if (g.mood === 'lurk') { if (out && d < 165 && this.maze.open(g.x, g.z, me.x, me.z, 1.5)) { this.tries = 0; this.mood('windup'); this.say({ type: 'windup' }); } else if (this.hunting <= 0) { this.say({ type: 'leaves' }); this.tempt(); this.mood('hunt'); } }
    } else if (g.mood === 'poke') {
      jaw = g.t < 0.55 ? 0.5 : g.t < 0.78 ? 1 : 0.1; reach = g.t < 0.55 ? 0.12 : g.t < 0.85 ? 1 : 0;
      if (g.t > 0.55 && g.t < 0.8) { const ax = Math.sin(g.h), az = Math.cos(g.h), along = clamp((me.x - g.x) * ax + (me.z - g.z) * az, 0, HEAD + SNOUT * g.reach + 2); if (!this.down && Math.hypot(g.x + ax * along - me.x, g.z + az * along - me.z) < this.now.r + 2.4) this.take('Its snout is thin enough to reach through a wide gap. Go one room further in.'); }
      if (g.t > 0.76 && g.t - dt <= 0.76) this.say({ type: 'snap' }); if (g.t > 1.25 && g.mood === 'poke') { this.sidestep = 0; const keep = this.hunting; this.mood('lurk'); g.t = 0.06; this.hunting = keep; }
    } else if (g.mood === 'hunt') {
      jaw = clamp(1 - Math.hypot(this.shoal.x - g.x, this.shoal.z - g.z) / 60); this.go(dt, this.shoal.x, this.shoal.z, 112, 2.4); this.shoal.panic = jaw;
      if (Math.hypot(this.shoal.x - g.x, this.shoal.z - g.z) < 13 || g.t > 7) { this.kill(); this.mood('feed'); }
    } else if (g.mood === 'feed') {
      jaw = 0.35 + 0.35 * Math.sin(g.t * 9); g.speed = damp(g.speed, 5, 3, dt); this.drift(dt);
      const a = Math.abs(wrapAngle(Math.atan2(me.x - g.x, me.z - g.z) - g.h));
      if (out && d < 30 && a < 1.2 && g.t > 0.8) { jaw = 1; this.take('It was eating, and you came too close to its head. Steal from behind it.'); }
      if (g.t > 8 && g.mood === 'feed') { this.alert = 0; this.calm = 7; this.mood('away'); }
    }
    g.jaw = damp(g.jaw, jaw, 14, dt); g.reach = damp(g.reach, reach, reach > 0.5 ? 26 : 9, dt);
    if (!this.down && !me.inside && (g.mood === 'charge' || g.mood === 'windup' || g.mood === 'turn' || g.mood === 'stalk')) {
      const mx = g.x + Math.sin(g.h) * 9, mz = g.z + Math.cos(g.h) * 9; if (Math.hypot(mx - me.x, mz - me.z) < this.now.r + 7) this.take(this.why());
    }
  }
  private face(dt: number, p: { nx: number; nz: number }): void { this.giant.h = wrapAngle(this.giant.h + wrapAngle(Math.atan2(-p.nx, -p.nz) - this.giant.h) * (1 - Math.exp(-6 * dt))); }
  /** A shoal passes not far off, and the giant turns to it instead. */
  private tempt(): void {
    const a = Math.atan2(this.giant.x, this.giant.z) + (this.rand() < 0.5 ? -1 : 1) * (0.45 + this.rand() * 0.4), r = 195 + this.rand() * 25; this.shoal = { x: Math.sin(a) * r, z: Math.cos(a) * r, h: this.rand() * 6.283, on: true, panic: 0 };
  }
  private kill(): void {
    const s = this.shoal; s.on = false; this.say({ type: 'kill', x: s.x, z: s.z });
    for (let i = 0; i < 7; i++) { const a = this.rand() * 6.283, d = 12 + this.rand() * 34; this.foods.push({ kind: 'scrap', worth: 3, bites: 1, x: s.x + Math.sin(a) * d, z: s.z + Math.cos(a) * d, y: 14 + this.rand() * 14, h: this.rand() * 6, patch: -1, life: 24 + this.rand() * 6, cool: 0, vx: 0, vz: 0 }); }
  }

  update(dt: number, order: Order): void {
    if (this.over) return; dt = Math.min(dt, 0.05); this.time += dt;
    if (this.down) {
      this.down = Math.max(0, this.down - dt); if (this.down) this.prowl(dt);
      else { const h = this.maze.rooms[this.maze.home]; Object.assign(this.me, { x: h.x, z: h.z, vx: 0, vz: 0, inside: true, room: this.maze.home, safe: 0, blocked: 0 }); this.breath = 1; this.flow = 0; this.alert = 0; this.say({ type: 'home' }); }
    } else { this.swim(dt, order); this.prowl(dt); }
    if (this.shoal.on) { this.shoal.h += (this.rand() - 0.5) * dt * 3; this.shoal.x += Math.sin(this.shoal.h) * (14 + 30 * this.shoal.panic) * dt; this.shoal.z += Math.cos(this.shoal.h) * (14 + 30 * this.shoal.panic) * dt; }
    this.feed(dt);
  }
}
