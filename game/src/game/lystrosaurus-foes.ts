import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { near, type Spot } from './basin.ts';
import { bounded, half, middle, solid, type Bed } from './karoo.ts';
import type { Word } from './lystrosaurus.ts';
import { mode } from './mode.ts';
import type { Scent, Valley, Walker } from './valley.ts';

/** Those that a Lystrosaurus has to deal with: a hunter that circles it on the plain, a reptile that lies in the river, and the hunter at its door in the last night. No graphics here. That any of this happened in this way is our guess. */
const facing = (me: Scent, o: Spot): number => Math.abs(wrapAngle(Math.atan2(o.x - me.x, o.z - me.z) - me.yaw));

/** Moschorhinus on the open plain. It circles and waits for a flank. Whoever keeps its tusks towards it is let go in the end. */
export class Standoff {
  on = false; readonly news: Word[] = []; mood: 'come' | 'circle' | 'crouch' | 'leap' | 'back' | 'leave' = 'come'; timer = 0; struck = 0; private side = 1; private aim = 0; private done = false; readonly valley: Valley; readonly bed: Bed; private rand: () => number;
  constructor(valley: Valley, bed: Bed, rand: () => number) { this.valley = valley; this.bed = bed; this.rand = rand; }
  get foe(): Walker { return this.valley.mosch.body as Walker; }
  /** How often its leap has to end at the tusks. */ get need(): number { return 2; }
  end(): void { this.on = false; this.valley.rival = false; this.news.length = 0; }
  begin(me: Scent): void { const b = this.foe; this.on = true; this.valley.rival = true; this.mood = 'come'; this.struck = 0; this.timer = 14; b.prey = null; b.gone = 0; if (near(b, me) > 1900 || near(b, me) < 700) { const a = me.yaw + Math.PI * (0.6 + 0.8 * this.rand()); b.x = me.x + Math.sin(a) * 1500; b.z = me.z + Math.cos(a) * 1500; bounded(b); b.y = this.bed(b.x, b.z); b.yaw = a + Math.PI; } }
  /** One step. 'bite' when it has got hold of the player. */
  update(dt: number, me: Scent, braced: boolean): 'bite' | null {
    const b = this.foe, V = this.valley, d = near(b, me), to = Math.atan2(me.x - b.x, me.z - b.z), R = 150 + me.L * 0.75; b.ease(dt); this.timer -= dt; b.crouch = this.mood === 'crouch' ? 1 : b.crouch;
    if (this.mood === 'come') { b.go(dt, this.bed, V.level, to, d > 700 ? 215 : 120, 2.4); if (d < R * 1.35) { this.mood = 'circle'; this.timer = 1.7 + this.rand(); this.side = this.rand() < 0.5 ? -1 : 1; this.news.push('circles'); } else if (this.timer < -12) this.leave(); }
    else if (this.mood === 'circle') { const a = to + Math.PI + this.side * 0.55, x = me.x + Math.sin(a) * R, z = me.z + Math.cos(a) * R; b.go(dt, this.bed, V.level, Math.atan2(x - b.x, z - b.z), d > R * 1.7 ? 240 : 128, 3.2); b.look = clamp(wrapAngle(to - b.yaw), -1, 1); if (this.timer <= 0 && d < R * 1.5) { this.mood = 'crouch'; this.timer = 0.85 * mode.warn; this.news.push('lunges'); } else if (this.timer < -7) this.leave(); }
    else if (this.mood === 'crouch') { b.go(dt, this.bed, V.level, to, 0, 6); b.yaw += wrapAngle(to - b.yaw) * Math.min(1, dt * 7); b.jaw = 0.5; if (this.timer <= 0) { this.mood = 'leap'; this.timer = 0.75; this.aim = to; this.done = false; } }
    else if (this.mood === 'leap') { b.yaw = this.aim; b.jaw = 1; b.speed = 430; b.x += Math.sin(this.aim) * 430 * dt; b.z += Math.cos(this.aim) * 430 * dt; solid(b, b.L * 0.15); b.y = this.bed(b.x, b.z); if (!this.done && near(b.mouth, me) < me.L * 0.42) { this.done = true; if (facing(me, b) < (braced ? 0.62 : 0.34)) { this.struck++; this.news.push('struck'); this.mood = 'back'; this.timer = 1.3; b.shake = 1; return null; } this.mood = 'back'; this.timer = 2.4; if (!me.safe) { this.leave(); return 'bite'; } } if (this.timer <= 0) { this.mood = 'back'; this.timer = 0.7; this.news.push('miss'); } }
    else if (this.mood === 'back') { b.back = d < R; b.go(dt, this.bed, V.level, to, d < R ? 130 : 0, 3); b.back = false; if (this.timer <= 0) { if (this.struck >= this.need) this.leave(); else { this.mood = 'circle'; this.timer = 1.5 + 1.1 * this.rand(); this.side = this.rand() < 0.5 ? -1 : 1; } } }
    else { b.go(dt, this.bed, V.level, to + Math.PI, 190, 3); if (d > 1100 || this.timer < -3) { this.on = false; V.rival = false; V.mosch.mood = 'roam'; V.mosch.off = 1e9; b.fed = 15; } } return null;
  }
  private leave(): void { this.mood = 'leave'; this.timer = 6; this.news.push('gone'); }
}

/** A large reptile with a hooked snout, in the river that came after. */
export interface Lurker { x: number; y: number; z: number; yaw: number; L: number; speed: number; turn: number; jaw: number; nod: number; mood: 'drift' | 'surge' | 'lunge' | 'feed'; timer: number; off: number; /** How far it has come up: 0 under the water, 1 with its back out. */ up: number; prey: Walker | null }
/** The crossing: the reptile keeps level with whoever stands at the bank, and now and then a flood comes down. */
export class Ford {
  on = false; readonly news: Word[] = []; readonly beast: Lurker = { x: 0, y: 0, z: 0, yaw: 0, L: 300, speed: 0, turn: 0, jaw: 0, nod: 0, mood: 'drift', timer: 0, off: 0, up: 0, prey: null }; /** How high the flood stands now: 0 to 1. */ flood = 0; /** Seconds until the next. */ next = 0; private aim = 0; private bit = false; private warned = false; private lap = 0; private close = false; readonly valley: Valley; readonly bed: Bed; private rand: () => number; private base = 0;
  constructor(valley: Valley, bed: Bed, rand: () => number) { this.valley = valley; this.bed = bed; this.rand = rand; }
  end(): void { this.on = false; this.news.length = 0; this.flood = 0; }
  begin(at: Spot): void { const b = this.beast; this.on = true; this.base = this.valley.level; this.flood = 0; this.next = 30 * mode.peace; this.warned = false; this.lap = 0; Object.assign(b, { x: middle(at.z + 450), z: at.z + 450, yaw: Math.PI, speed: 0, mood: 'drift', timer: 0, off: 6 * mode.peace, up: 0, prey: null, jaw: 0 }); this.news.push('lurks'); }
  /** Whether the reptile is busy, so that the water is free. */ get free(): boolean { return this.beast.mood === 'feed'; }
  /** One step. True when it has got hold of the player, or the flood has. */
  update(dt: number, me: Scent, calm: boolean): boolean {
    const V = this.valley, b = this.beast, deep = (o: Spot) => V.level - this.bed(o.x, o.z), wet = deep(me) > me.L * 0.07, d = near(b, me), L = b.L; let out = false; b.jaw = Math.max(0, b.jaw - dt * 2); b.nod = damp(b.nod, 0, 3, dt); b.timer -= dt; b.off = Math.max(0, b.off - dt);
    // Rain far away: the river roars first, and comes up fast.
    this.next -= dt; if (this.next < 5.5 && !this.warned) { this.warned = true; this.news.push('flood'); } if (this.next <= 0) { this.lap += dt; this.flood = smooth(0, 2.2, this.lap) * smooth(11, 8, this.lap); if (this.lap > 11) { this.lap = 0; this.flood = 0; this.next = (70 + 20 * this.rand()) * mode.peace; this.warned = false; this.news.push('falls'); } } V.level = this.base + 46 * this.flood; if (this.flood > 0.45 && deep(me) > me.L * 0.3 && !me.safe && !calm) { out = true; this.news.push('swept'); }
    const run = (want: number, fast: number, rate = 2) => { const q = { x: b.x + Math.sin(want) * L * 0.4, z: b.z + Math.cos(want) * L * 0.4 }; if (Math.abs(q.x - middle(q.z)) > half(q.z) - 30) want = Math.atan2(middle(b.z + Math.sign(Math.cos(want) || 1) * 200) - b.x, Math.sign(Math.cos(want) || 1) * 200); b.turn = damp(b.turn, clamp(wrapAngle(want - b.yaw) * 2.6, -rate, rate), 6, dt); b.yaw = wrapAngle(b.yaw + b.turn * dt); b.speed = damp(b.speed, fast, 3, dt); b.x += Math.sin(b.yaw) * b.speed * dt; b.z += Math.cos(b.yaw) * b.speed * dt; };
    if (b.mood === 'drift') {
      const prey = V.herd.filter((w) => w.harm < 1 && w.gone <= 0 && w.L < 130 && deep(w) > 4 && near(w, b) < 420).sort((x, y) => near(x, b) - near(y, b))[0], gap = Math.abs(me.z - b.z), lane = middle(me.z) + 90 * Math.sin(V.clock * 0.3), want = gap > 60 ? Math.atan2(middle(b.z + Math.sign(me.z - b.z) * 260) - b.x, Math.sign(me.z - b.z) * 260) : Math.atan2(lane - b.x, me.z - b.z + 60 * Math.sin(V.clock * 0.4)); run(want, gap > 60 ? 64 * mode.sight : 30, 1.3); b.up = damp(b.up, 0.72, 1, dt);
      const now = d < 560; if (now && !this.close && !wet) this.news.push('lurks'); this.close = now; if (wet && !me.safe && !calm && b.off <= 0 && d < 540 * mode.sight && this.flood < 0.3) { b.mood = 'surge'; b.prey = null; b.timer = 6; this.news.push('surge'); } else if (prey && b.off <= 0) { b.mood = 'surge'; b.prey = prey; b.timer = 5; }
    } else if (b.mood === 'surge') {
      const q: Spot = b.prey ?? me, e = near(q, b), to = Math.atan2(q.x - b.x, q.z - b.z); run(to, 188, 2.8); b.up = damp(b.up, 0.88, 3, dt); if (b.prey ? b.prey.harm >= 1 || b.timer <= 0 : !wet || b.timer <= 0) { b.mood = 'drift'; b.off = b.prey ? 8 : 2.5; if (!b.prey) this.news.push('lost'); b.prey = null; } else if (e < L * 0.66) { b.mood = 'lunge'; b.timer = 0.95; this.aim = to; this.bit = false; if (!b.prey) this.news.push('snapped'); }
    } else if (b.mood === 'lunge') {
      const q: Spot = b.prey ?? me, t = 0.95 - b.timer, wait = 0.42 * mode.warn, mouth = { x: b.x + Math.sin(b.yaw) * L * 0.46, z: b.z + Math.cos(b.yaw) * L * 0.46 }; b.jaw = 1; b.up = damp(b.up, 1, 8, dt); if (t < wait) { this.aim = lerp(this.aim, this.aim + wrapAngle(Math.atan2(q.x - b.x, q.z - b.z) - this.aim), Math.min(1, dt * 5)); b.yaw += wrapAngle(this.aim - b.yaw) * Math.min(1, dt * 6); b.speed = damp(b.speed, 20, 8, dt); } else { b.speed = 400; b.x += Math.sin(b.yaw) * 400 * dt; b.z += Math.cos(b.yaw) * 400 * dt; if (!this.bit && near(mouth, q) < 46) { this.bit = true; if (b.prey) { V.fell(b.prey); b.prey.gone = 0; b.mood = 'feed'; b.timer = 15; this.news.push('busy'); return out; } if (!me.safe) out = true; } } if (b.timer <= 0) { b.mood = 'drift'; b.off = (this.bit ? 6 : 4) * mode.peace; if (!this.bit && !b.prey) this.news.push('miss'); b.prey = null; }
    } else { b.speed = damp(b.speed, 0, 4, dt); b.turn = 0; b.nod = -0.5 + 0.3 * Math.sin(V.clock * 6); b.jaw = 0.5 + 0.4 * Math.sin(V.clock * 7); b.up = damp(b.up, 0.9, 3, dt); if (b.timer <= 0) { b.mood = 'drift'; b.off = 4; b.prey = null; } }
    const g = this.bed(b.x, b.z); b.y = Math.max(g, V.level - L * lerp(0.115, 0.045, b.up)); return out;
  }
}

/** How many leaps the door has to hold against. */ export const LEAPS = 9;
/** The last night: small ones behind, a hunter in front. It runs from side to side, feints, and goes for the gap. */
export class Siege {
  readonly news: Word[] = []; home: Spot & { yaw: number } = { x: 0, z: 0, yaw: 0 }; on = false; /** How many small ones are still inside. */ young = 4; held = 0; mood: 'come' | 'prowl' | 'feint' | 'crouch' | 'dash' | 'back' | 'gone' = 'come'; timer = 0; /** Where it stands, as an angle to the way out. */ angle = 0; private to = 0; private hit = false; private feints = 0; readonly valley: Valley; readonly bed: Bed; private rand: () => number; private tales = 0; /** It has one of the small ones in its jaws. */ carries = false;
  constructor(valley: Valley, bed: Bed, rand: () => number) { this.valley = valley; this.bed = bed; this.rand = rand; }
  get foe(): Walker { return this.valley.mosch.body as Walker; }
  get part(): number { return clamp(this.held / LEAPS); }
  /** Where the player stands at first, in front of the door. */ get post(): Spot & { yaw: number } { const h = this.home; return { x: h.x + Math.sin(h.yaw) * 70, z: h.z + Math.cos(h.yaw) * 70, yaw: h.yaw }; }
  end(): void { this.on = false; this.news.length = 0; }
  begin(home: Spot & { yaw: number }): void { this.home = home; this.on = true; this.carries = false; this.young = 4; this.held = Math.max(0, this.held - 1); this.mood = 'come'; this.timer = 3.5; this.angle = 0.9; this.valley.rival = true; const b = this.foe; b.gone = 0; b.prey = null; b.x = home.x + Math.sin(home.yaw + 0.6) * 1100; b.z = home.z + Math.cos(home.yaw + 0.6) * 1100; b.y = this.bed(b.x, b.z); b.yaw = home.yaw + 0.6 + Math.PI; this.news.push('night'); }
  /** The player stays at the door: it can step from side to side in front of it, no further. */
  keep(me: { x: number; z: number }): void { const h = this.home, a = clamp(wrapAngle(Math.atan2(me.x - h.x, me.z - h.z) - h.yaw), -1.45, 1.45), d = clamp(Math.hypot(me.x - h.x, me.z - h.z), 58, 120); me.x = h.x + Math.sin(h.yaw + a) * d; me.z = h.z + Math.cos(h.yaw + a) * d; }
  update(dt: number, me: Scent, calm: boolean): 'bite' | 'lost' | 'won' | null {
    const b = this.foe, h = this.home, V = this.valley, R = 300, place = (a: number, r: number): Spot => ({ x: h.x + Math.sin(h.yaw + a) * r, z: h.z + Math.cos(h.yaw + a) * r }), face = Math.atan2(h.x - b.x, h.z - b.z), swift = lerp(150, 215, this.part); b.ease(dt); this.timer -= dt; if (this.mood === 'gone') { b.go(dt, this.bed, V.level, face + Math.PI, 170, 3); return null; }
    const walk = (a: number, fast: number) => { const q = place(a, R); b.go(dt, this.bed, V.level, Math.atan2(q.x - b.x, q.z - b.z), near(b, q) < 30 ? 0 : fast, 4); b.look = clamp(wrapAngle(face - b.yaw), -1, 1); return near(b, q) < 45; };
    if (this.mood === 'come') { if (walk(this.angle, 190) && this.timer <= 0) this.prowl(); }
    else if (this.mood === 'prowl') { if (walk(this.to, swift) || this.timer < -3) { if (this.feints > 0) { this.feints--; this.mood = 'feint'; this.timer = 0.34; this.news.push('feints'); } else { this.mood = 'crouch'; this.timer = (0.92 - 0.2 * this.part) * mode.warn; this.news.push('lunges'); } this.angle = this.to; } }
    else if (this.mood === 'feint') { b.go(dt, this.bed, V.level, face, this.timer > 0.12 ? 150 : 0, 8); b.jaw = 0.7; if (this.timer <= 0) { const keep = this.feints; this.prowl(); this.feints = keep; } }
    else if (this.mood === 'crouch') { b.go(dt, this.bed, V.level, face, 0, 8); b.yaw += wrapAngle(face - b.yaw) * Math.min(1, dt * 8); b.crouch = 1; b.jaw = 0.45; if (this.timer <= 0) { this.mood = 'dash'; this.hit = false; this.news.push('dash'); } }
    else if (this.mood === 'dash') {
      const d = near(b, h); b.yaw = face; b.jaw = 1; b.speed = 410; b.x += Math.sin(face) * 410 * dt; b.z += Math.cos(face) * 410 * dt; b.y = this.bed(b.x, b.z); const m = b.mouth;
      if (!this.hit && near(m, me) < me.L * 0.5 + 14) { this.hit = true; const a = Math.abs(wrapAngle(Math.atan2(b.x - me.x, b.z - me.z) - me.yaw)); this.mood = 'back'; this.timer = 1.1; if (a < 0.8) { this.held++; this.news.push('struck'); b.shake = 1; if (this.held >= LEAPS) { this.mood = 'gone'; this.news.push('gone'); return 'won'; } return null; } this.timer = 2.2; return me.safe || calm ? null : 'bite'; }
      if (d < b.L * 0.5) { this.mood = 'back'; this.timer = 1.8; if (calm) return null; this.young--; this.tales++; this.carries = true; this.news.push('taken'); if (this.young <= 0) return 'lost'; }
    } else { b.back = near(b, h) < R * 0.9; b.go(dt, this.bed, V.level, face, b.back ? 190 : 0, 3); b.back = false; if (this.timer <= 0) this.prowl(); } return null;
  }
  private prowl(): void { this.mood = 'prowl'; this.carries = false; const was = this.angle; do this.to = (this.rand() - 0.5) * 2.3; while (Math.abs(this.to - was) < 0.55); this.timer = 3.4; this.feints = this.held > 1 && this.rand() < 0.2 + 0.5 * this.part ? 1 + (this.held > 4 && this.rand() < 0.4 ? 1 : 0) : 0; }
}
