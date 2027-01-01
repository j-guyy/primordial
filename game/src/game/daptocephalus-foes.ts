import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { near, type Spot } from './basin.ts';
import type { Daptocephalus } from './daptocephalus.ts';
import type { Wish } from './dimetrodon.ts';
import { bounded, half, LAST, middle, solid, type Bed } from './karoo.ts';
import { mode } from './mode.ts';
import type { Scent, Walker } from './valley.ts';

/** Those that come for a Daptocephalus: a small hunter that wants the smallest, the same one when a falling tree has called it, and the large one at the river and through the last night. No graphics here. That any of this happened in this way is our guess. */
const to = (a: Spot, b: Spot): number => Math.atan2(b.x - a.x, b.z - a.z), off = (me: Scent, o: Spot): number => Math.abs(wrapAngle(to(me, o) - me.yaw));
/** Puts a hunter somewhere out of sight, this far from a place. */
const put = (b: Walker, q: Spot, a: number, d: number, bed: Bed): void => { b.x = q.x + Math.sin(a) * d; b.z = q.z + Math.cos(a) * d; bounded(b); solid(b, b.L * 0.15); b.y = bed(b.x, b.z); b.yaw = to(b, q); b.speed = 0; b.prey = null; b.harm = b.down = b.gone = 0; };
/** A leap or a rush: straight on, and only a little after whoever turns off. */
const dash = (b: Walker, q: Spot, v: number, turn: number, dt: number, bed: Bed): void => { const k = clamp(wrapAngle(to(b, q) - b.yaw) * 4, -turn, turn); b.turn = k; b.yaw = wrapAngle(b.yaw + k * dt); b.speed = damp(b.speed, v, 9, dt); b.x += Math.sin(b.yaw) * b.speed * dt; b.z += Math.cos(b.yaw) * b.speed * dt; solid(b, b.L * 0.15); bounded(b); b.y = bed(b.x, b.z); b.jaw = 1; };

/** Moschorhinus round the herd. It wants a small one, and a grown one in its way stops it. */
export class Prowl {
  on = false; mood: 'come' | 'circle' | 'crouch' | 'dash' | 'leave' = 'come'; private timer = 0; private tries = 0; private side = 1; private wait = 0; private done = false; readonly G: Daptocephalus; private rand: () => number;
  constructor(G: Daptocephalus, rand: () => number) { this.G = G; this.rand = rand; }
  get foe(): Walker { return this.G.valley.mosch.body as Walker; }
  end(): void { this.on = false; this.wait = 1e9; }
  begin(wait: number): void { this.on = false; this.wait = wait; }
  /** Whether it is time to get behind somebody. */ get near(): boolean { return this.on && this.mood !== 'leave' && near(this.foe, this.G.me) < 900; }
  private get grown(): Walker[] { return [this.G.valley.dapto, this.G.mate]; }
  /** The safe side of the nearest grown one. */
  get lee(): Spot { const m = this.G.me, f = this.foe, w = this.grown.sort((a, b) => near(a, m) - near(b, m))[0], a = to(f, w), r = w.L * 0.44 + m.L * 0.2; return { x: w.x + Math.sin(a) * r, z: w.z + Math.cos(a) * r }; }
  /** Who stands between the hunter and the player. */
  shield(): Walker | null { const f = this.foe, m = this.G.me, d = near(f, m) || 1, x = (m.x - f.x) / d, z = (m.z - f.z) / d; return this.grown.find((w) => { const a = (w.x - f.x) * x + (w.z - f.z) * z, e = Math.abs((w.x - f.x) * z - (w.z - f.z) * x), turned = Math.abs(Math.sin(wrapAngle(w.yaw - Math.atan2(x, z)))); return a > 0 && a < d && e < w.L * lerp(0.2, 0.42, turned); }) ?? null; }
  /** One step. True when it has got hold of the player. */
  update(dt: number, me: Scent): boolean {
    const { G } = this, V = G.valley, b = this.foe, bed = G.bed; if (!this.on) { if (!G.calm) this.wait -= dt; if (this.wait > 0) return false; this.on = true; V.rival = true; this.mood = 'come'; this.tries = 0; this.timer = 12; this.side = this.rand() < 0.5 ? -1 : 1; if (near(b, me) > 1500 || near(b, me) < 800) put(b, me, this.rand() * 6.28, 1350, bed); G.news.push('comes'); }
    const d = near(b, me), a = to(b, me), c = V.dapto; this.timer -= dt; b.ease(dt);
    if (this.mood === 'come') { b.go(dt, bed, V.level, a, d > 800 ? 210 : 130, 2.4); if (d < 560 || this.timer < 0) { this.mood = 'circle'; this.timer = 2.2 + 1.4 * this.rand(); G.news.push('circles'); } }
    else if (this.mood === 'circle') { const R = 430, q = to(c, b) + this.side * 0.6, x = lerp(c.x, me.x, 0.5) + Math.sin(q) * R, z = lerp(c.z, me.z, 0.5) + Math.cos(q) * R; b.go(dt, bed, V.level, Math.atan2(x - b.x, z - b.z), d > 760 ? 250 : 165, 3.2); b.look = clamp(wrapAngle(a - b.yaw), -1, 1); if (this.timer <= 0 && (d < 620 || this.timer < -4)) { this.mood = 'crouch'; this.timer = 1.15 * mode.warn; G.news.push('crouches'); } }
    else if (this.mood === 'crouch') { b.go(dt, bed, V.level, a, 0, 6); b.yaw = wrapAngle(b.yaw + wrapAngle(a - b.yaw) * Math.min(1, dt * 7)); b.crouch = 1; b.jaw = 0.5; if (this.timer <= 0) { if (this.shield()) this.foiled(); else if (me.safe) this.leave(); else { this.mood = 'dash'; this.timer = 2; this.done = false; G.news.push('dash'); } } }
    else if (this.mood === 'dash') { dash(b, me, 345, 1.3, dt, bed); const w = this.grown.find((o) => near(o, b) < o.L * 0.34 + b.L * 0.16); if (w) { w.shake = 1; b.speed = 0; this.foiled(); return false; } if (!this.done && near(b.mouth, me) < me.L * 0.4 + 12) { this.done = true; this.leave(); return !me.safe; } if (this.timer <= 0) { G.news.push('miss'); this.again(); } }
    else { b.go(dt, bed, V.level, a + Math.PI, 200, 3); if (d > 1200 || this.timer < 0) { this.on = false; V.rival = false; V.mosch.mood = 'roam'; V.mosch.off = 1e9; b.fed = 4; this.wait = (9 + 6 * this.rand()) * mode.peace; } } return false;
  }
  private foiled(): void { this.G.news.push('shielded'); this.again(); }
  private again(): void { this.tries++; if (this.tries >= 2) return this.leave(); this.mood = 'circle'; this.timer = 2.4 + this.rand(); this.side = -this.side; }
  private leave(): void { this.mood = 'leave'; this.timer = 7; this.G.news.push('gone'); }
}

/** The same hunter on the half-grown one, and the large one that waits at the dry river. */
export class Flank {
  on = false; mood: 'come' | 'circle' | 'crouch' | 'dash' | 'back' | 'leave' | 'creep' | 'still' = 'come'; private timer = 0; /** How often it was thrown. */ tossed = 0; private side = 1; private wait = 1e9; private done = false; private seen = 0; readonly G: Daptocephalus; private rand: () => number;
  constructor(G: Daptocephalus, rand: () => number) { this.G = G; this.rand = rand; }
  get foe(): Walker { return (this.G.stage === 1 ? this.G.valley.mosch.body : this.G.valley.giant.body) as Walker; }
  end(): void { this.on = false; this.wait = 1e9; } rest(wait: number): void { this.on = false; this.wait = wait; } lurk(wait: number): void { this.rest(wait); }
  /** Moschorhinus heard the tree. It goes for the flank, and only weight gets rid of it. */
  update(dt: number, me: Scent): boolean {
    const { G } = this, V = G.valley, b = this.foe, bed = G.bed; if (!this.on) { if (!G.calm) this.wait -= dt; if (this.wait > 0) return false; this.on = true; V.rival = true; this.mood = 'come'; this.timer = 11; this.tossed = 0; if (near(b, me) > 1500 || near(b, me) < 700) put(b, me, me.yaw + Math.PI * (0.6 + 0.8 * this.rand()), 1250, bed); G.news.push('comes'); }
    const d = near(b, me), a = to(b, me), R = 250 + me.L * 0.5; this.timer -= dt; b.ease(dt);
    if (this.mood !== 'leave' && this.mood !== 'back' && this.mood !== 'come' && G.rams(b, me.L * 0.42 + b.L * 0.3)) { this.tossed++; b.shake = 1; G.me.shake = 0.5; this.side = Math.sign(wrapAngle(to(me, b) - me.yaw)) || 1; b.yaw = wrapAngle(me.yaw + Math.PI); b.back = true; b.speed = 330; this.mood = 'back'; this.timer = 1.5; G.news.push('tossed'); return false; }
    if (this.mood === 'come') { b.go(dt, bed, V.level, a, d > 700 ? 215 : 140, 2.4); if (d < R * 1.3 || this.timer < 0) { this.mood = 'circle'; this.timer = 1.8 + this.rand(); this.side = this.rand() < 0.5 ? -1 : 1; G.news.push('flanks'); } }
    else if (this.mood === 'circle') { const q = a + Math.PI + this.side * 0.55, x = me.x + Math.sin(q) * R, z = me.z + Math.cos(q) * R; b.go(dt, bed, V.level, Math.atan2(x - b.x, z - b.z), d > R * 1.7 ? 235 : 118, 3.1); b.look = clamp(wrapAngle(a - b.yaw), -1, 1); if (this.timer <= 0 && d < R * 1.5 && (off(me, b) > 0.8 || this.timer < -2.5)) { this.mood = 'crouch'; this.timer = 0.9 * mode.warn; G.news.push('crouches'); } else if (this.timer < -8) this.leave(); }
    else if (this.mood === 'crouch') { b.go(dt, bed, V.level, a, 0, 6); b.yaw = wrapAngle(b.yaw + wrapAngle(a - b.yaw) * Math.min(1, dt * 7)); b.crouch = 1; b.jaw = 0.5; if (this.timer <= 0) { this.mood = 'dash'; this.timer = 1.1; this.done = false; G.news.push('runs'); } }
    else if (this.mood === 'dash') { dash(b, me, 400, 0.8, dt, bed); if (!this.done && near(b.mouth, me) < me.L * 0.42) { this.done = true; if (off(me, b) < 0.55) { b.shake = 0.6; G.news.push('grazed'); this.mood = 'back'; this.timer = 1.4; return false; } this.leave(); return !me.safe; } if (this.timer <= 0) { G.news.push('miss'); this.mood = 'back'; this.timer = 0.8; } }
    else if (this.mood === 'back') { if (this.timer > 1 || d < R * 0.8) { b.back = true; b.go(dt, bed, V.level, a, this.timer > 1 ? 300 : 130, 3); b.back = false; } else b.go(dt, bed, V.level, a, 0, 3); if (this.timer <= 0) { if (this.tossed >= 2) this.leave(); else { this.mood = 'circle'; this.timer = 1.3 + this.rand(); } } }
    else { b.go(dt, bed, V.level, a + Math.PI, 205, 3); if (d > 1300 || this.timer < 0) { this.on = false; V.rival = false; V.mosch.mood = 'roam'; V.mosch.off = 1e9; b.fed = 4; this.wait = (15 + 8 * this.rand()) * mode.peace; } } return false;
  }
  private leave(): void { this.mood = 'leave'; this.timer = 7; this.G.news.push('gone'); }
  /** The large hunter at the river. It comes closer only while a head is down in a hole. */
  ambush(dt: number, me: Scent, busy: boolean): boolean {
    const { G } = this, V = G.valley, b = this.foe, bed = G.bed; if (!this.on) { if (b.gone < 1e8) { const d = near(b, me); if (d < 2400) { b.ease(dt); b.go(dt, bed, V.level, to(b, me) + Math.PI, d < 900 ? 170 : 70, 1.6); } } if (!G.calm) this.wait -= dt; if (this.wait > 0 || (!busy && this.wait > -8)) return false; this.on = true; this.mood = 'creep'; this.seen = 0; this.timer = 40; put(b, me, me.yaw + Math.PI * (0.55 + 0.9 * this.rand()), 900, bed); G.news.push('creeps'); }
    const d = near(b, me), a = to(b, me), looks = !busy && d < 1300 * (1 - 0.3 * G.sky.dust) && off(me, b) < 0.95; this.timer -= dt; b.ease(dt);
    if (this.mood === 'creep' || this.mood === 'still') {
      if (looks) { if (this.mood !== 'still') { this.mood = 'still'; G.news.push('spotted'); } this.seen += dt; b.go(dt, bed, V.level, a, 0, 3); b.crouch = 1; if (this.seen > 1.5) this.flee(); return false; } this.mood = 'creep'; b.crouch = 1; b.go(dt, bed, V.level, a, d > 640 ? 190 : busy ? 104 : 60, 2);
      // Whoever grazes near by sees it first.
      if (d < 560 && this.timer > 0) for (const w of V.herd) if (w.harm < 1 && near(w, b) < 520) V.scare(w.group, b, 4); if (d < 340) { this.mood = 'crouch'; this.timer = 0.95 * mode.warn; G.news.push('rush'); } else if (this.timer < 0) this.flee(); return false;
    }
    if (this.mood === 'crouch') { b.go(dt, bed, V.level, a, 60, 5); b.jaw = 0.7; if (this.timer <= 0) { this.mood = 'dash'; this.timer = 2; this.done = false; } return false; }
    if (this.mood === 'dash') { dash(b, me, 340, 1.1, dt, bed); if (!this.done && near(b.mouth, me) < me.L * 0.36) { this.done = true; if (off(me, b) < 0.6) { b.shake = 1; G.news.push('struck'); this.flee(); return false; } this.flee(); return !me.safe; } if (this.timer <= 0) { G.news.push('miss'); this.flee(); } return false; }
    b.go(dt, bed, V.level, a + Math.PI, 210, 3); if (d > 1500 || this.timer < 0) { this.on = false; this.wait = (11 + 7 * this.rand()) * mode.peace; } return false;
  }
  private flee(): void { this.mood = 'leave'; this.timer = 8; this.G.news.push('slinks'); }
}

/** The way through the night: it crosses the dry bed, and cuts over the plain where the river bends. */
const at = (z: number, k: number): Spot => ({ x: middle(z) + k * half(z), z }); export const PATH: Spot[] = [at(-3800, 0.2), at(-3000, -0.5), at(-2250, 2.1), at(-1350, 2.6), at(-500, 0.3), at(350, -2.2), at(1150, -2), LAST];
/** From this stretch on it does not stop any more when it is looked at. */ export const BOLD = 4;
/** One night on foot, with the hunter behind. It stands still while it is looked at, and every look costs time. */
export class LongNight {
  on = false; leg = 1; mood: 'creep' | 'still' | 'slink' | 'gather' | 'rush' | 'back' | 'round' | 'bar' | 'lunge' | 'beaten' = 'creep'; private timer = 0; private seen = 0; private clock = 0; private done = false; private sips = 0; /** How long it waits at the water before it snaps again. */ private rest = 0; /** How often it has run into the tusks. */ struck = 0; private bold = false; private told = new Set<string>(); readonly G: Daptocephalus;
  constructor(G: Daptocephalus) { this.G = G; }
  get foe(): Walker { return this.G.valley.giant.body as Walker; }
  get goal(): Spot { return PATH[Math.min(this.leg, PATH.length - 1)]; }
  get start(): Spot & { yaw: number } { const a = PATH[this.leg - 1], b = PATH[this.leg]; return { x: a.x, z: a.z, yaw: to(a, b) }; }
  /** How much of the night is over. */ get part(): number { const a = PATH[this.leg - 1], b = this.goal, k = 1 - clamp(near(this.G.me, b) / (near(a, b) || 1)); return clamp((this.leg - 1 + k) / (PATH.length - 1)) * 0.9 + 0.05 * Math.min(2, this.sips); }
  /** Dust hides the hunter for a part of the way. */ get dust(): number { const p = this.part; return 0.12 + 0.55 * smooth(0.24, 0.36, p) * smooth(0.62, 0.5, p); }
  /** Where it has to turn to face the hunter. */ get behind(): number { return to(this.G.me, this.foe); }
  /** Whether the hunter stands in the way: then only running helps. */ get barred(): boolean { return this.mood === 'bar' || this.mood === 'lunge' || this.mood === 'round'; }
  /** How far the last water is from its mouth. */ get drinks(): boolean { return this.mood === 'beaten' && near(this.G.mouth, LAST) < 130; }
  end(): void { this.on = false; }
  /** From the place that it had reached. */
  begin(): void { const s = this.start, { G } = this; const last = this.leg >= PATH.length - 1; this.on = true; this.mood = last ? 'round' : 'creep'; this.seen = this.sips = 0; this.timer = last ? 9 : 0; this.bold = false; G.water = 1; put(this.foe, s, s.yaw + (this.leg < 2 ? 1.75 : Math.PI), last ? 700 : 1050, G.bed); }
  /** Walks, or backs away with its face to whoever plays. It stops before it changes from one to the other. */ private rev = false; private near = false;
  private walk(dt: number, want: number, fast: number, rate: number, rev = false): void { const b = this.foe, { G } = this; if (rev !== this.rev) { if (b.speed < 14) { this.rev = rev; b.speed = 0; } else { fast = 0; want = b.yaw; b.speed = damp(b.speed, 0, 5, dt); } } b.back = this.rev; b.go(dt, G.bed, G.valley.level, want, fast, rate); b.back = false; }
  /** Leaves: first backwards, and once it is far enough it turns round. */ private leave(dt: number, a: number, d: number, far: number, fast: number): void { if (d < far) this.near = true; else if (d > far + 170) this.near = false; this.walk(dt, this.near ? a : a + Math.PI, fast, 3, this.near); }
  private tell(n: Daptocephalus['news'][number], once = false): void { if (once) { if (this.told.has(n)) return; this.told.add(n); } this.G.news.push(n); }
  update(dt: number, me: Scent, h: Wish): 'bite' | 'won' | null {
    const { G } = this, b = this.foe, bed = G.bed, d = near(b, me), a = to(b, me), last = this.leg >= PATH.length - 1; this.clock += dt; this.timer -= dt; b.ease(dt); b.crouch = 0;
    if (!last && near(me, this.goal) < 210) { this.leg++; if (this.leg === 3) this.tell('dust', true); if (this.leg === 5) this.tell('deep', true); if (this.leg === PATH.length - 1) { this.tell('dawn', true); this.mood = 'round'; this.timer = 9; } }
    if (this.mood !== 'beaten') { G.water = clamp(G.water - dt / (122 * lerp(0.75, 1.2, mode.peace / 1.5))); if (G.water < 0.3) this.tell('thirst', true); if (G.water <= 0) { G.water = 0.5; return 'bite'; } }
    const looks = d < lerp(1500, 620, smooth(0.2, 0.55, G.sky.dust)) && off(me, b) < 0.9;
    if (this.mood === 'creep' || this.mood === 'still') {
      if (this.leg >= BOLD && !this.bold && d < 700) this.bold = true;
      if (looks && !(this.bold && this.struck < 2)) { if (this.mood === 'creep') { this.mood = 'still'; this.tell('spotted'); } this.seen += dt; this.walk(dt, a, 0, 3); b.crouch = 0.6; if (this.seen > 1.3) { this.mood = 'slink'; this.timer = 3.2; this.seen = 0; this.tell('slinks'); } return null; }
      if (this.mood === 'still') this.mood = 'creep'; this.seen = Math.max(0, this.seen - dt * 0.5); b.crouch = d < 620 ? 1 : 0; this.walk(dt, a, d > 900 ? 260 : d > 620 ? 215 : 190, 2.2); if (d < 600) { if (!this.done) { this.done = true; this.tell('follows'); } } else this.done = false; if (d < 350) { this.mood = 'gather'; this.timer = 1.15 * mode.warn; this.tell('rush'); } return null;
    }
    if (this.mood === 'slink') { this.leave(dt, a, d, 420, 190); if (this.timer <= 0 || d > 950) { this.mood = 'creep'; this.done = false; } return null; }
    if (this.mood === 'gather') { this.walk(dt, a, 40, 5); b.crouch = 1; b.jaw = 0.8; if (this.timer <= 0) { this.mood = 'rush'; this.timer = 2; } return null; }
    if (this.mood === 'rush') { this.rev = false; dash(b, me, 350, 1, dt, bed); if (near(b.mouth, me) < me.L * 0.36) { this.mood = 'back'; this.timer = 2.4; if (off(me, b) < 0.55 && h.hold) { this.timer = 4.5; this.struck++; b.shake = 1; G.me.shake = 1; b.speed = 0; this.tell('struck'); return null; } return me.safe ? null : 'bite'; } if (this.timer <= 0) { this.mood = 'back'; this.timer = 2.5; this.tell('miss'); } return null; }
    if (this.mood === 'back') { this.leave(dt, a, d, 380, 185); if (this.timer <= 0) { this.mood = 'creep'; this.done = false; } return null; }
    // At the last water it is there first. Turning round is of no use now: it has to be run down.
    const gap = to(LAST, me), wall = { x: LAST.x + Math.sin(gap) * 290, z: LAST.z + Math.cos(gap) * 290 };
    if (this.mood === 'round') { const e = near(b, wall), side = Math.sign(wrapAngle(to(me, b) - to(me, LAST))) || 1, q = near(b, LAST) > near(me, LAST) - 120 && d < 700 ? { x: me.x + Math.sin(to(me, LAST) + side * 1.1) * 620, z: me.z + Math.cos(to(me, LAST) + side * 1.1) * 620 } : wall; this.walk(dt, to(b, q), 330, 3); if (e < 90 || (this.timer <= 0 && e < 400)) { this.mood = 'bar'; this.tell('bars'); } else if (this.timer < -4) put(b, LAST, gap, 290, bed); return null; }
    if (this.mood === 'bar' || this.mood === 'lunge') {
      if (G.rams(b, me.L * 0.4 + b.L * 0.3, 0.8) && G.me.force > 0.78) { this.mood = 'beaten'; b.shake = 1; G.me.shake = 0.6; this.timer = 1.4; this.tell('yields'); return null; }
      if (this.mood === 'bar') { const e = near(b, wall); if (e > 60) { this.walk(dt, to(b, wall), 190, 3); if (Math.abs(wrapAngle(to(b, wall) - a)) > 1.7) b.look = clamp(wrapAngle(a - b.yaw), -1, 1); } else { this.walk(dt, b.yaw, 0, 1.7); b.yaw = wrapAngle(b.yaw + clamp(wrapAngle(a - b.yaw) * 4, -2.4, 2.4) * dt); } b.jaw = 0.3 + 0.2 * Math.sin(this.clock * 3); this.rest = Math.max(0, this.rest - dt); if (d < 330 && G.me.force < 0.6 && this.rest <= 0) { this.rest = 3.6 * mode.peace; this.mood = 'lunge'; this.timer = 0.8 * mode.warn; this.tell('rush'); } return null; }
      this.walk(dt, a, 0, 5); b.crouch = 1; b.jaw = 1; if (this.timer <= 0) { if (d < 380) dash(b, me, 380, 1, dt, bed); if (near(b.mouth, me) < me.L * 0.36) { this.mood = 'bar'; return me.safe ? null : 'bite'; } if (this.timer < -0.8 || d > 480) this.mood = 'bar'; } return null;
    }
    const face = this.timer > 0; this.walk(dt, a + (face ? 0 : Math.PI), face ? 260 : d < 1500 ? 170 : 60, 2, face);
    if (h.bite && this.drinks && G.me.snap <= 0) { G.me.snap = 0.8; this.sips++; G.water = clamp(G.water + 0.3); this.tell('drinks'); if (this.sips >= 3) return 'won'; } return null;
  }
}
