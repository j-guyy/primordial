import { swing } from '../core/motion.ts';
import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import { mode } from './mode.ts';

/**
 * How a blind trilobite lives, with nothing drawn: Ampyx on plain silt, with a line of its own kind to join, food to find, black mud without
 * oxygen to go round, one young sea scorpion to fear and now and then a giant that rakes the mud. The lines are real fossils
 * (doi.org/10.1038/s41598-019-51012-3); how they walked, what they felt and what hunted them are guesses.
 * Lengths are half body lengths of the player, which is cm for one that is fully grown, and times are seconds.
 */
export interface Place { x: number; z: number }
export interface Member extends Place { yaw: number; speed: number; phase: number; player: boolean; /** How fast it is turning. Not used for the player, whose steps are its own. */ spin?: number }
export interface Patch extends Place { r: number; key: string; left: number }
/** A scrap that the feet ahead have kicked up beside the line. */
export interface Crumb extends Place { born: number }
export interface Ring extends Place { born: number; power: number; danger: boolean }
export type Mood = 'roam' | 'chase' | 'search' | 'leave' | 'eat';
export type Told = 'joined' | 'lead' | 'left' | 'broke' | 'chased' | 'gone' | 'caught' | 'snatched' | 'ask' | 'foul' | 'choked' | 'rake' | 'raked' | 'passed' | 'newline' | 'torn' | 'stray' | 'finished' | 'crumb' | 'front';
/** How far to one side a follower can lean without letting go. */
export const LEAN = 1.5;
/** Nobody is caught sooner than this after the first warning, in seconds. */
const NOTICE = 1.7;
/** Seconds until a loose scrap has sunk in. */
export const LASTS = 9;
export const BODY = 2, GAP = 2.75, WALK = 3, HURRY = 5.6, CURRENT = { x: 0.9, z: 0.35 };
/** A giant's rake coming down a straight lane. `clock` runs up to 0, when it is here, and a little beyond. */
export interface Rake extends Place { yaw: number; wide: number; clock: number; /** Whether it has gone over the player. */ met?: boolean }
export const RAKE_WARNING = 9, RAKE_PACE = 16, /** The longest line found holds 22. */ LONGEST = 22, STRAYS = 4;
const apart = (a: Place, b: Place) => Math.hypot(a.x - b.x, a.z - b.z), CELL = 46;

export class Blind {
  readonly me: Member = { x: 0, z: 0, yaw: 0, speed: 0, phase: 0, player: true };
  /** Whoever walks in the line, first to last. The player is among them once joined. */
  line: Member[] = [];
  /** Others of its kind that walk about alone. Whoever leads can gather them. */ strays: (Member & { way: number; clock: number })[] = []; gathering = false;
  hunter = { x: 0, z: 0, yaw: 0, speed: 0, spin: 0, phase: 0, mood: 'roam' as Mood, clock: 0, target: null as Member | null, off: 14, last: { x: 0, z: 0 } };
  /** Scraps beside the line, for a follower that leans out to them. */ crumbs: Crumb[] = []; lean = 0; /** Whether loose scraps lie on the way from one patch to the next. */ strewn = false; private kick = 1; private hunts = 0;
  rings: Ring[] = []; food = 0; caught = 0; inLine = 0; time = 0; eating = false; private left = new Map<string, number>(); private r: () => number; private step = 0; private soft = 0; private touch = 0; private away = 0; private twist = 0; private felt = 0; private asked = -25; private alone = 0;
  private goal: Patch | null = null; private been: string[] = []; private roam: Place = { x: 0, z: 0 };
  onTell: (what: Told) => void = () => {}; private readonly seed: number;

  /** Whether there are lines about, whether the hunter leaves the player alone, and whether the giant comes by. */ lines = true; calm = false; raked = false;
  rake: Rake | null = null; private nextRake = 55; /** What the giant has turned up. */ private fresh: Patch[] = []; /** How long it can still hold out in black mud, 0 to 1. */ breath = 1; stale = 0; private bare = 0; private sick = false;
  constructor(seed = 1, lines = true) {
    this.lines = lines; this.seed = seed; const r = this.r = rng(seed * 97 + 5), a = r() * 6.28, x = Math.sin(a) * 20, z = Math.cos(a) * 20, way = a + Math.PI / 2 + 0.35; this.me.yaw = a;
    if (lines) for (let i = 0; i < 8; i++) this.line.push({ x: x - Math.sin(way) * GAP * i, z: z - Math.cos(way) * GAP * i, yaw: way, speed: 0, phase: r() * 6, player: false });
    const b = a + Math.PI * 0.8; Object.assign(this.hunter, { x: Math.sin(b) * 62, z: Math.cos(b) * 62 });
  }
  get joined(): number { return this.line.indexOf(this.me); }
  patches(p: Place, reach = 1): Patch[] {
    const out: Patch[] = [], i = Math.floor(p.x / CELL), j = Math.floor(p.z / CELL);
    for (let a = i - reach; a <= i + reach; a++) for (let b = j - reach; b <= j + reach; b++) { const q = rng((Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ this.seed) >>> 0), key = `${a} ${b}`; q(); const x = (a + 0.2 + 0.6 * q()) * CELL, z = (b + 0.2 + 0.6 * q()) * CELL, r = 3 + 1.8 * q(); if (Math.hypot(x, z) < 9 || this.foul({ x, z }) > 0.3) continue; out.push({ x, z, r, key, left: this.left.get(key) ?? 1 }); }
    for (const f of this.fresh) if (apart(f, p) < CELL * (reach + 0.5)) out.push({ ...f, left: this.left.get(f.key) ?? 1 });
    return out;
  }
  /** The patches of black mud around a place: nothing breathes there. */
  bad(p: Place, reach = 1): Patch[] {
    const C = 74, out: Patch[] = [], i = Math.floor(p.x / C), j = Math.floor(p.z / C);
    for (let a = i - reach; a <= i + reach; a++) for (let b = j - reach; b <= j + reach; b++) { const q = rng((Math.imul(a, 19349663) ^ Math.imul(b, 83492791) ^ (this.seed * 31)) >>> 0); q(); if (q() > 0.55) continue; const x = (a + 0.25 + 0.5 * q()) * C, z = (b + 0.25 + 0.5 * q()) * C, r = 7 + 6 * q(); if (Math.hypot(x, z) > r + 24) out.push({ x, z, r, key: `bad ${a} ${b}`, left: 1 }); }
    return out;
  }
  /** How foul the mud is here, 0 to 1. */
  foul(p: Place): number { let v = 0; for (const b of this.bad(p)) v = Math.max(v, clamp((b.r - apart(b, p)) / 2.5)); return v; }
  /** Puts a line of its own kind this far away, walking past. */
  gatherLine(count: number, away: number): void { const a = this.r() * 6.28, me = this.me, x = me.x + Math.sin(a) * away, z = me.z + Math.cos(a) * away, way = a + Math.PI + (this.r() < 0.5 ? 0.5 : -0.5); this.line = Array.from({ length: count }, (_, i) => ({ x: x - Math.sin(way) * GAP * i, z: z - Math.cos(way) * GAP * i, yaw: way, speed: 0, phase: this.r() * 6, player: false })); this.goal = null; this.touch = 0; }
  /** The player walks at the head of this many others. */
  leadLine(count: number): void { const me = this.me; this.line = [me, ...Array.from({ length: count }, (_, i): Member => ({ x: me.x - Math.sin(me.yaw) * GAP * (i + 1), z: me.z - Math.cos(me.yaw) * GAP * (i + 1), yaw: me.yaw, speed: 0, phase: this.r() * 6, player: false }))]; this.twist = 0; }
  /** Water that drags along the mud. Whoever is alone or walking is carried off; a line that stands still holds together. Speed in lengths a second. */
  drag(dt: number, x: number, z: number, power: number): void {
    if (power < 0.02) return; const push = (m: Member, k: number) => { m.x += x * power * k * dt; m.z += z * power * k * dt; }, inside = this.joined >= 0, still = this.line.every((m) => m.speed < 0.6);
    push(this.me, inside ? (still ? 0.6 : 1.6) : 7); for (const m of this.line) if (!m.player) push(m, still ? 0.6 : 1.6);
    if (this.joined === 0 && !still && this.line.length > 2 && this.r() < dt * power * 0.55) { this.line.pop(); this.onTell('torn'); }
  }
  private walk(m: Member, dt: number, way: number, speed: number, turn = 3.4, brisk = 9): void {
    const d = wrapAngle(way - m.yaw); let by: number; if (m === this.me) { by = clamp(d * 5, -turn, turn) * dt; this.twist += Math.abs(by); } else { m.spin = swing(m.spin ?? 0, d, turn, turn * 5, dt); by = m.spin * dt; }
    m.yaw += by; m.speed = damp(m.speed, speed * Math.max(0.3, Math.cos(d)), brisk, dt); m.x += Math.sin(m.yaw) * m.speed * dt; m.z += Math.cos(m.yaw) * m.speed * dt; m.phase += m.speed * dt * 4.2;
  }
  private ring(p: Place, power: number, danger: boolean): void { this.rings.push({ x: p.x, z: p.z, born: this.time, power, danger }); if (this.rings.length > 24) this.rings.shift(); }
  private drop(tell: Told): void { const i = this.joined; if (i < 0) return; this.line.splice(i, 1); this.touch = -1.2; this.onTell(tell); }

  /** `still` is the button that stops the animal dead, even in the line. */
  update(dt: number, want: { x: number; z: number; hurry: boolean; still: boolean }): void {
    this.time += dt; this.rings = this.rings.filter((r) => this.time - r.born < 6); this.me_(dt, want); this.others(dt); this.loose(dt); this.hunt(dt); this.eat(dt); this.scraps(dt); this.air(dt); this.giant(dt);
    if (this.lines && this.line.filter((m) => !m.player).length < 2) { if ((this.bare += dt) > 9 && this.joined < 0) { this.bare = 0; this.gatherLine(5 + Math.floor(this.r() * 5), 42); this.onTell('newline'); } } else this.bare = 0;
    if (this.joined >= 0) { this.inLine += dt; this.alone = 0; } else this.alone += dt;
    // Many feet at once: the line can be felt too, but softly.
    if ((this.soft -= dt) < 0 && this.line.length) { this.soft = 0.85; const m = this.line[Math.floor(this.r() * this.line.length)]; if (!m.player && m.speed > 0.6) this.ring(m, 0.45, false); }
  }
  /** The feet ahead stir up more than they eat, first on one side and then on another. Whoever follows without leaning out gets none of it. */
  private scraps(dt: number): void {
    const me = this.me, i = this.joined; this.crumbs = this.crumbs.filter((c) => this.time - c.born < LASTS);
    for (const c of this.crumbs) if (apart(c, me) < 0.95) { this.crumbs.splice(this.crumbs.indexOf(c), 1); this.food += 1.3; this.onTell('crumb'); break; }
    if (i < 1) {
      if (!this.strewn || this.eating || me.speed < 1.5 || (this.kick -= dt) > 0) return; this.kick = 3.4 + this.r() * 1.6; const a = me.yaw + (this.r() - 0.5) * 0.75, p = { x: me.x + Math.sin(a) * 13, z: me.z + Math.cos(a) * 13 }; if (this.foul(p) < 0.05) this.crumbs.push({ ...p, born: this.time }); return;
    }
    if (this.line[i - 1].speed < 0.8 || (this.kick -= dt) > 0) return; this.kick = 1.25 + this.r() * 0.6;
    const m = this.line[Math.max(0, i - 2)], side = (this.r() < 0.5 ? -1 : 1) * (1.25 + this.r() * 0.35), on = i === 1 ? 2 : 0; this.crumbs.push({ x: m.x + Math.cos(m.yaw) * side + Math.sin(m.yaw) * on, z: m.z - Math.sin(m.yaw) * side + Math.cos(m.yaw) * on, born: this.time });
  }
  /** One that is nearly grown turns to the front, and the nearest few follow it. The others walk on alone, and can be gathered. */
  lead(): void { const me = this.me, all = this.line.filter((m) => !m.player).sort((a, b) => apart(a, me) - apart(b, me)); this.line = [me, ...all.splice(0, 3)]; this.free(all, 14); this.goal = null; this.twist = this.touch = this.lean = 0; this.crumbs.length = 0; this.hunter.off = Math.max(this.hunter.off, 8); this.onTell('front'); }
  private air(dt: number): void {
    const was = this.breath; this.stale = this.foul(this.me); this.breath = clamp(this.breath + (this.stale > 0.25 && !this.calm ? (-this.stale * mode.air) / 9 : 1 / 5) * dt); if (this.stale > 0.25 && !this.sick) { this.sick = true; this.onTell('foul'); } if (this.stale < 0.05) this.sick = false; if (this.breath <= 0 && was > 0) this.onTell('choked');
  }
  /** How far a place lies from the middle of the lane that is being raked. */
  lane(p: Place): number { const k = this.rake; return k ? Math.abs((p.x - k.x) * Math.cos(k.yaw) - (p.z - k.z) * Math.sin(k.yaw)) : 1e9; }
  private giant(dt: number): void {
    if (!this.raked) return; const k = this.rake, me = this.me;
    if (!k) { if (this.calm || (this.nextRake -= dt) > 0 || this.hunter.target === me) return; const yaw = this.r() * 6.28; this.rake = { x: me.x + Math.cos(yaw) * (this.r() - 0.5) * 7, z: me.z - Math.sin(yaw) * (this.r() - 0.5) * 7, yaw, wide: 17, clock: -RAKE_WARNING * mode.warn }; this.step2 = 0; this.onTell('rake'); return; }
    const was = k.clock; k.clock += dt; const at = { x: k.x + Math.sin(k.yaw) * RAKE_PACE * k.clock, z: k.z + Math.cos(k.yaw) * RAKE_PACE * k.clock };
    // It can be felt long before it is here: a deep, slow beat that comes from one side.
    if (k.clock < 2 && (this.step2 -= dt) < 0) { this.step2 = lerp(0.42, 1.1, clamp(-k.clock / RAKE_WARNING)); const near = Math.max(-1, k.clock * 0.25), s = RAKE_PACE * near; this.ring({ x: k.x + Math.sin(k.yaw) * s, z: k.z + Math.cos(k.yaw) * s }, 1.6, true); }
    const hit = (m: Place) => { const a = (m.x - k.x) * Math.sin(k.yaw) + (m.z - k.z) * Math.cos(k.yaw); return this.lane(m) < k.wide / 2 && a > RAKE_PACE * was - 1 && a <= RAKE_PACE * k.clock + 1; };
    if (k.clock > -1.5) { if (hit(me) && !k.met) { k.met = true; this.caught++; this.drop('left'); this.onTell('raked'); } const n = this.line.length; this.line = this.line.filter((m) => m.player || !hit(m)); if (this.line.length < n) this.goal = null; this.strays = this.strays.filter((m) => !hit(m)); if (apart(at, this.hunter) < 30) this.hunter.off = Math.max(this.hunter.off, 14); }
    if (k.clock > 9) { this.fresh = [-34, -19, -5, 8, 22, 37].map((s, i) => ({ x: k.x + Math.sin(k.yaw) * s, z: k.z + Math.cos(k.yaw) * s, r: 4.4, key: `fresh ${Math.round(this.time)} ${i}`, left: 1 })); this.rake = null; this.nextRake = 75 + this.r() * 45; this.onTell('passed'); }
  }
  private step2 = 0;
  /** Asks for the giant to come by soon, or not for a while. */ callRake(seconds: number): void { this.nextRake = seconds; if (seconds > 20) this.rake = null; }
  private me_(dt: number, want: { x: number; z: number; hurry: boolean; still: boolean }): void {
    const me = this.me, amount = Math.min(1, Math.hypot(want.x, want.z)), way = Math.atan2(want.x, want.z), i = this.joined; this.twist *= Math.exp(-dt / 0.55);
    if (want.still) { me.speed = damp(me.speed, 0, 16, dt); if (i > 0 && apart(me, this.line[i - 1]) > GAP * 1.9) this.drop('left'); return; }
    if (i > 0) {
      // In the line the one ahead sets the way and the pace. Pushing to one side leans out, and pushing back lets go.
      const ahead = this.line[i - 1], turn = wrapAngle(way - me.yaw - wrapAngle(ahead.yaw - me.yaw) / 2), side = Math.sin(turn) * amount, off = amount > 0.5 ? Math.abs(turn) : 0; this.lean = damp(this.lean, off > 2.5 ? 0 : side * LEAN, 6, dt);
      /* It leaves by turning back, or sideways when the giant is coming. */ this.away = off > (this.rake ? 1.15 : 2.5) ? this.away + dt : 0; if (this.away > 0.45) { this.away = this.lean = 0; this.drop('left'); return; }
      this.follow(me, ahead, dt); if (apart(me, ahead) > GAP * 2.6) this.drop('left'); return;
    }
    this.walk(me, dt, amount > 0.05 ? way : me.yaw, amount > 0.05 ? amount * (want.hurry ? HURRY : WALK) : 0, 3.6);
    if (i === 0 && this.line.length > 1) { if (this.twist > 1.35) { this.twist = 0; const n = Math.max(1, Math.round((this.line.length - 1) / 3)); this.free(this.line.splice(this.line.length - n), 3); this.onTell('broke'); } return; }
    // Loose: whoever touches a tail falls in behind it, and whoever is touched from behind leads.
    let near = -1; for (let k = 0; k < this.line.length; k++) { const m = this.line[k], tail = { x: m.x - Math.sin(m.yaw) * GAP * 0.8, z: m.z - Math.cos(m.yaw) * GAP * 0.8 }; if (apart(me, tail) < 1.7 && Math.cos(me.yaw - m.yaw) > 0.1) near = k + 1; }
    const first = this.line[0]; if (first && near < 0) { const nose = { x: first.x + Math.sin(first.yaw) * GAP * 0.9, z: first.z + Math.cos(first.yaw) * GAP * 0.9 }; if (apart(me, nose) < 1.7 && Math.cos(me.yaw - first.yaw) > 0.1) near = 0; }
    this.touch = near >= 0 ? this.touch + dt : Math.min(0, this.touch + dt); if (near >= 0 && this.touch > 0.3) { this.line.splice(near, 0, me); this.touch = this.away = this.twist = this.lean = 0; if (this.gathering) this.lead(); else this.onTell(near ? 'joined' : 'lead'); }
  }
  private free(list: Member[], wait: number): void { for (const m of list) this.strays.push(Object.assign(m, { way: m.yaw, clock: wait + this.r() })); /* the same animals, so that each is drawn on where it was */ }
  /** The lone ones wander from meal to meal. When a line passes that the player leads, they fall in at its end. */
  private loose(dt: number): void {
    if (!this.gathering) { this.strays.length = 0; return; } const me = this.me, S = this.strays; this.strays = S.filter((m) => apart(m, me) < 74); const lead = this.joined === 0 || (this.joined < 0 && (!this.line.length || apart(this.line[0], me) > 45));
    if (this.strays.length < STRAYS) { const a = me.yaw + (this.r() - 0.5) * (me.speed > 1 ? 2.4 : 6.28), d = 52 + this.r() * 12, p = { x: me.x + Math.sin(a) * d, z: me.z + Math.cos(a) * d }; if (this.foul(p) < 0.1) this.strays.push({ ...p, yaw: this.r() * 6.28, speed: 0, phase: this.r() * 6, player: false, way: this.r() * 6.28, clock: 0 }); }
    for (const m of [...this.strays]) {
      m.clock -= dt; const team = this.joined === 0 ? this.line : [me], tail = team[team.length - 1], close = lead && m.clock <= 0 && team.length < LONGEST && team.some((q) => apart(q, m) < 6.5);
      if (close) { const to = { x: tail.x - Math.sin(tail.yaw) * GAP, z: tail.z - Math.cos(tail.yaw) * GAP }; this.walk(m, dt, Math.atan2(to.x - m.x, to.z - m.z), HURRY, 5); if (apart(m, to) < 2.2 || apart(m, tail) < GAP * 1.1) { this.strays.splice(this.strays.indexOf(m), 1); if (this.joined < 0) { this.line = [me]; this.twist = 0; } this.line.push(m); this.onTell('stray'); } continue; }
      if (this.r() < dt * 0.25) m.way = m.yaw + (this.r() - 0.5) * 1.6; for (const b of this.bad(m)) if (apart(m, b) < b.r + 6) m.way = Math.atan2(m.x - b.x, m.z - b.z); this.walk(m, dt, m.way, 1.1 * smooth(-0.45, 0.05, Math.sin(this.time * 0.3 + m.phase * 0.02)), 1, 3);
    }
  }
  private follow(m: Member, ahead: Member, dt: number): void { const d = apart(m, ahead), out = m === this.me ? this.lean : 0, t = { x: ahead.x - Math.sin(ahead.yaw) * 0.7 + Math.cos(ahead.yaw) * out * 1.6, z: ahead.z - Math.cos(ahead.yaw) * 0.7 - Math.sin(ahead.yaw) * out * 1.6 }; const go = clamp(ahead.speed + (d - GAP) * 3, 0, HURRY);
    // The player's own steps stay as they were. The others slow down as they close up, and do not stop and start on every step.
    if (m === this.me) this.walk(m, dt, Math.atan2(t.x - m.x, t.z - m.z), d < GAP * 0.94 ? 0 : go, 5); else this.walk(m, dt, Math.atan2(t.x - m.x, t.z - m.z), go * smooth(GAP * 0.76, GAP * 0.94, d), 5, 7); }
  private froze = false; private rounds = { key: '', side: 1 };
  private others(dt: number): void {
    const L = this.line, h = this.hunter; if (!L.length) return;
    // When the scorpion is nearly upon them the whole line stops, each because it feels the next one stop.
    const near = (h.mood === 'chase' || h.mood === 'search') && L.some((m) => apart(m, h) < (this.froze ? 11.5 : 10)); this.froze = near;
    for (let i = 0; i < L.length; i++) {
      const m = L[i]; if (m.player) continue; if (near) { m.spin = 0; m.speed = damp(m.speed, 0, 12, dt); continue; } if (i) { this.follow(m, L[i - 1], dt); continue; }
      if (!this.goal || apart(m, this.goal) < 1.5) { if (this.goal) this.been.push(this.goal.key); if (this.been.length > 7) this.been.shift(); const from = apart(m, this.me) > 60 ? this.me : m; this.goal = this.patches(from).filter((p) => !this.been.includes(p.key) && p.left > 0.4).sort((a, b) => apart(a, m) - apart(b, m))[0] ?? null; }
      const on = this.patches(m).some((p) => p.left > 0.4 && L.some((q) => apart(q, p) < p.r)); let way = this.goal ? Math.atan2(this.goal.x - m.x, this.goal.z - m.z) + 0.14 * Math.sin(this.time * 0.35) : m.yaw; const K = this.rake; if (K && K.clock < 0.5) { const side = (m.x - K.x) * Math.cos(K.yaw) - (m.z - K.z) * Math.sin(K.yaw) >= 0 ? 1 : -1; way = this.lane(m) < K.wide * 0.5 + 24 ? Math.atan2(Math.cos(K.yaw) * side, -Math.sin(K.yaw) * side) : m.yaw; }
      // It smells black mud ahead and leads the others round it.
      for (const b of this.bad(m)) { const d = apart(m, b), w = Math.atan2(b.x - m.x, b.z - m.z), off = wrapAngle(way - w); if (d < b.r + 9 && Math.abs(off) < 1.4) { if (this.rounds.key !== b.key) this.rounds = { key: b.key, side: off >= 0 ? 1 : -1 }; /* once round one side, it stays with it */ way = w + 1.45 * this.rounds.side; } }
      this.walk(m, dt, way, on && !this.rake ? 1.4 : this.rake ? HURRY * 0.7 : 3, this.rake ? 2.4 : 1.1);
    }
  }
  private eat(dt: number): void {
    // Many feet in one place stir up more: the first in a line finds most, and a follower a little more than it would alone, besides the scraps it leans out for.
    this.eating = false; for (const p of this.patches(this.me)) for (const m of new Set([this.me, ...this.line])) if (apart(m, p) < p.r && m.speed < 4) { const left = this.left.get(p.key) ?? 1, i = this.joined, bite = Math.min(left, (m.player ? 0.04 * (i < 0 ? 1 : i === 0 ? Math.min(2.3, 1.3 + this.line.length * 0.08) : 1.3) : 0.0012 * left) * dt); this.left.set(p.key, left - bite); if (m.player && left > 0) { this.food += bite * 24; this.eating = true; if (left - bite <= 0) this.onTell('finished'); } }
  }
  private hunt(dt: number): void {
    const h = this.hunter, me = this.me, i = this.joined, d = apart(h, me); h.clock -= dt; h.off -= dt;
    const go = (p: Place, speed: number, turn = 2.2) => { const w = wrapAngle(Math.atan2(p.x - h.x, p.z - h.z) - h.yaw); h.spin = swing(h.spin, w, turn, turn * 4, dt); h.yaw += h.spin * dt; h.speed = damp(h.speed, speed * Math.max(0.25, Math.cos(w)), 4, dt); h.x += Math.sin(h.yaw) * h.speed * dt; h.z += Math.cos(h.yaw) * h.speed * dt; h.phase += h.speed * dt * 1.5; };
    const leave = (off: number) => { h.mood = 'leave'; h.clock = 7; h.off = off; h.target = null; const a = Math.atan2(h.x - me.x, h.z - me.z) + (this.r() - 0.5); this.roam = { x: me.x + Math.sin(a) * 58, z: me.z + Math.cos(a) * 58 }; };
    if (h.mood === 'roam') {
      // It walks round and closer until it feels feet. Only the two ends of a line stand out from the rest.
      go(this.roam, 4.2); if (h.clock < 0 || apart(h, this.roam) < 4) { h.clock = 9; const a = this.r() * 6.28, w = 12 + this.r() * 16; this.roam = { x: me.x + Math.sin(a) * w, z: me.z + Math.cos(a) * w }; if (d > 90) { const q = 60 / d; h.x = me.x + (h.x - me.x) * q; h.z = me.z + (h.z - me.z) * q; } }
      if (h.off < 0 && !this.calm) { /* one danger at a time: what helps against one would be wrong for another */ const busy = !!this.rake || this.stale > 0.1, ends = [this.line[0], this.line[this.line.length - 1]].filter(Boolean), ok = (m: Member) => m.speed > 0.5 && apart(h, m) < (9 + 13 * Math.min(1, m.speed / HURRY)) * (m === me ? mode.sight : 1); const heard = [...(i < 0 ? [me] : []), ...ends].filter((m) => (m !== me || !busy) && ok(m)).sort((a, b) => apart(h, a) - apart(h, b))[0]; if (heard) { h.target = heard; h.mood = 'chase'; h.clock = 14; if (heard === me) { this.hunts++; this.onTell('chased'); } } }
    } else if (h.mood === 'chase') {
      const t = h.target!; if (t.speed > 0.35) h.last = { x: t.x, z: t.z }; go(h.last, /* the first time it comes slowly, so that there is time to read what to do */ t === me && this.hunts < 2 ? 4 : /* felt from close by, it still gropes for a moment */ t === me && apart(h, t) < 5 && h.clock > 14 - NOTICE * mode.warn ? 1.5 : 6.7, 3); const gone = t.speed < 0.35 && (t === me || this.seed % 2 === 0);
      /* Whoever is felt from right beside it still gets a moment to stop. */ if (apart(h, t) < 2.9 && (!gone || t !== me) && (t !== me || h.clock < 14 - NOTICE * mode.warn)) { if (t === me) { this.caught++; this.drop('left'); this.onTell('caught'); leave(34 * mode.peace); } else { const n = this.line.indexOf(t); if (n >= 0) this.line.splice(n, 1); else this.strays = this.strays.filter((m) => m !== t); this.goal = null; h.mood = 'eat'; h.clock = 7; this.onTell('snatched'); } }
      else if (gone && apart(h, h.last) < 3.4) { h.mood = 'search'; h.clock = 3.4; } else if (h.clock < 0) { if (t === me) this.onTell('gone'); leave(16 * mode.peace); }
    } else if (h.mood === 'search') {
      // It has lost the feeling of feet, and gropes round the last place. Any step gives the hider away.
      const a = this.time * 1.4; go({ x: h.last.x + Math.sin(a) * 4.5, z: h.last.z + Math.cos(a) * 4.5 }, 2.6, 3); const t = h.target!; if (t.speed > 0.7 && apart(h, t) < 9) { h.mood = 'chase'; h.clock = 10; } else if (h.clock < 0) { if (t === me) this.onTell('gone'); leave((i >= 0 ? 34 : 24) * mode.peace); }
    } else if (h.mood === 'eat') { h.speed = damp(h.speed, 0, 6, dt); if (h.clock < 0) leave(20); } else { go(this.roam, 5); if (h.clock < 0) { h.mood = 'roam'; h.clock = 0; } }
    if ((this.step -= dt * h.speed) < 0 && h.speed > 0.5) { this.step = 3.1; this.ring(h, 1, true); }
    // Danger that has been felt for a while but not yet touched, which can be asked about.
    this.felt = d > 13 && d < 34 && h.speed > 1 ? this.felt + dt : 0; if (this.felt > 2.6 && this.time - this.asked > 38 && h.mood !== 'chase') { this.asked = this.time; this.felt = 0; this.onTell('ask'); }
  }
}
