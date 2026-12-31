import { clamp, damp, rng, wrapAngle } from '../core/noise.ts';

/**
 * The rules of the blind walking test, with nothing drawn: Ampyx, about 2 cm long, on plain silt, with a line of its own kind to join,
 * food to find and one young sea scorpion to fear. The lines are real fossils (doi.org/10.1038/s41598-019-51012-3); how they
 * walked, what they felt and what hunted them are guesses. Lengths are cm and times seconds.
 */
export interface Place { x: number; z: number }
export interface Member extends Place { yaw: number; speed: number; phase: number; player: boolean }
export interface Patch extends Place { r: number; key: string; left: number }
export interface Ring extends Place { born: number; power: number; danger: boolean }
export type Mood = 'roam' | 'chase' | 'search' | 'leave' | 'eat';
export type Told = 'joined' | 'lead' | 'left' | 'broke' | 'chased' | 'gone' | 'caught' | 'snatched' | 'ask';
export const BODY = 2, GAP = 2.75, WALK = 3, HURRY = 5.6, CURRENT = { x: 0.9, z: 0.35 };
const apart = (a: Place, b: Place) => Math.hypot(a.x - b.x, a.z - b.z), CELL = 46;

export class Blind {
  readonly me: Member = { x: 0, z: 0, yaw: 0, speed: 0, phase: 0, player: true };
  /** Whoever walks in the line, first to last. The player is among them once joined. */
  line: Member[] = [];
  hunter = { x: 0, z: 0, yaw: 0, speed: 0, phase: 0, mood: 'roam' as Mood, clock: 0, target: null as Member | null, off: 14, last: { x: 0, z: 0 } };
  rings: Ring[] = []; food = 0; caught = 0; inLine = 0; time = 0; eating = false; private left = new Map<string, number>(); private r: () => number; private step = 0; private soft = 0; private touch = 0; private away = 0; private twist = 0; private felt = 0; private asked = -25; private alone = 0;
  private goal: Patch | null = null; private been: string[] = []; private roam: Place = { x: 0, z: 0 };
  onTell: (what: Told) => void = () => {}; private readonly seed: number;

  constructor(seed = 1) {
    this.seed = seed; const r = this.r = rng(seed * 97 + 5), a = r() * 6.28, x = Math.sin(a) * 20, z = Math.cos(a) * 20, way = a + Math.PI / 2 + 0.35; this.me.yaw = a;
    for (let i = 0; i < 8; i++) this.line.push({ x: x - Math.sin(way) * GAP * i, z: z - Math.cos(way) * GAP * i, yaw: way, speed: 0, phase: r() * 6, player: false });
    const b = a + Math.PI * 0.8; Object.assign(this.hunter, { x: Math.sin(b) * 62, z: Math.cos(b) * 62 });
  }
  get joined(): number { return this.line.indexOf(this.me); }
  patches(p: Place, reach = 1): Patch[] {
    const out: Patch[] = [], i = Math.floor(p.x / CELL), j = Math.floor(p.z / CELL);
    for (let a = i - reach; a <= i + reach; a++) for (let b = j - reach; b <= j + reach; b++) { const q = rng((Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ this.seed) >>> 0), key = `${a} ${b}`; q(); const x = (a + 0.2 + 0.6 * q()) * CELL, z = (b + 0.2 + 0.6 * q()) * CELL, r = 3 + 1.8 * q(); if (Math.hypot(x, z) < 9) continue; out.push({ x, z, r, key, left: this.left.get(key) ?? 1 }); }
    return out;
  }
  private walk(m: Member, dt: number, way: number, speed: number, turn = 3.4): void { const d = wrapAngle(way - m.yaw), by = clamp(d * 5, -turn, turn) * dt; m.yaw += by; if (m === this.me) this.twist += Math.abs(by); m.speed = damp(m.speed, speed * Math.max(0.3, Math.cos(d)), 9, dt); m.x += Math.sin(m.yaw) * m.speed * dt; m.z += Math.cos(m.yaw) * m.speed * dt; m.phase += m.speed * dt * 4.2; }
  private ring(p: Place, power: number, danger: boolean): void { this.rings.push({ x: p.x, z: p.z, born: this.time, power, danger }); if (this.rings.length > 24) this.rings.shift(); }
  private drop(tell: Told): void { const i = this.joined; if (i < 0) return; this.line.splice(i, 1); this.touch = -1.2; this.onTell(tell); }

  /** `still` is the button that stops the animal dead, even in the line. */
  update(dt: number, want: { x: number; z: number; hurry: boolean; still: boolean }): void {
    this.time += dt; this.rings = this.rings.filter((r) => this.time - r.born < 6); this.me_(dt, want); this.others(dt); this.hunt(dt); this.eat(dt);
    if (this.joined >= 0) { this.inLine += dt; this.alone = 0; } else this.alone += dt;
    // Many feet at once: the line can be felt too, but softly.
    if ((this.soft -= dt) < 0 && this.line.length) { this.soft = 0.85; const m = this.line[Math.floor(this.r() * this.line.length)]; if (!m.player && m.speed > 0.6) this.ring(m, 0.45, false); }
  }
  private me_(dt: number, want: { x: number; z: number; hurry: boolean; still: boolean }): void {
    const me = this.me, amount = Math.min(1, Math.hypot(want.x, want.z)), way = Math.atan2(want.x, want.z), i = this.joined; this.twist *= Math.exp(-dt / 0.55);
    if (want.still) { me.speed = damp(me.speed, 0, 16, dt); if (i > 0 && apart(me, this.line[i - 1]) > GAP * 1.9) this.drop('left'); return; }
    if (i > 0) {
      // In the line the one ahead sets the way and the pace. Pushing hard to one side lets go of it.
      const ahead = this.line[i - 1], off = amount > 0.5 ? Math.abs(wrapAngle(way - me.yaw)) : 0; this.away = off > 1.15 ? this.away + dt : 0; if (this.away > 0.45) { this.away = 0; this.drop('left'); return; }
      this.follow(me, ahead, dt); if (apart(me, ahead) > GAP * 2.6) this.drop('left'); return;
    }
    this.walk(me, dt, amount > 0.05 ? way : me.yaw, amount > 0.05 ? amount * (want.hurry ? HURRY : WALK) : 0, 3.6);
    if (i === 0 && this.line.length > 1) { if (this.twist > 1.35) { this.twist = 0; this.line.splice(0, 1); this.touch = -2.5; this.goal = null; this.onTell('broke'); } return; }
    // Loose: whoever touches a tail falls in behind it, and whoever is touched from behind leads.
    let near = -1; for (let k = 0; k < this.line.length; k++) { const m = this.line[k], tail = { x: m.x - Math.sin(m.yaw) * GAP * 0.8, z: m.z - Math.cos(m.yaw) * GAP * 0.8 }; if (apart(me, tail) < 1.7 && Math.cos(me.yaw - m.yaw) > 0.1) near = k + 1; }
    const first = this.line[0]; if (first && near < 0) { const nose = { x: first.x + Math.sin(first.yaw) * GAP * 0.9, z: first.z + Math.cos(first.yaw) * GAP * 0.9 }; if (apart(me, nose) < 1.7 && Math.cos(me.yaw - first.yaw) > 0.1) near = 0; }
    this.touch = near >= 0 ? this.touch + dt : Math.min(0, this.touch + dt); if (near >= 0 && this.touch > 0.3) { this.line.splice(near, 0, me); this.touch = 0; this.away = 0; this.twist = 0; this.onTell(near ? 'joined' : 'lead'); }
  }
  private follow(m: Member, ahead: Member, dt: number): void { const d = apart(m, ahead), t = { x: ahead.x - Math.sin(ahead.yaw) * 0.7, z: ahead.z - Math.cos(ahead.yaw) * 0.7 }; this.walk(m, dt, Math.atan2(t.x - m.x, t.z - m.z), d < GAP * 0.94 ? 0 : clamp(ahead.speed + (d - GAP) * 3, 0, HURRY), 5); }
  private others(dt: number): void {
    const L = this.line, h = this.hunter; if (!L.length) return;
    // When the scorpion is nearly upon them the whole line stops, each because it feels the next one stop.
    const near = (h.mood === 'chase' || h.mood === 'search') && L.some((m) => apart(m, h) < 10);
    for (let i = 0; i < L.length; i++) {
      const m = L[i]; if (m.player) continue; if (near) { m.speed = damp(m.speed, 0, 12, dt); continue; } if (i) { this.follow(m, L[i - 1], dt); continue; }
      if (!this.goal || apart(m, this.goal) < 1.5) { if (this.goal) this.been.push(this.goal.key); if (this.been.length > 7) this.been.shift(); const from = apart(m, this.me) > 60 ? this.me : m; this.goal = this.patches(from).filter((p) => !this.been.includes(p.key) && p.left > 0.4).sort((a, b) => apart(a, m) - apart(b, m))[0] ?? null; }
      const on = this.patches(m).some((p) => p.left > 0.3 && L.some((q) => apart(q, p) < p.r)); this.walk(m, dt, this.goal ? Math.atan2(this.goal.x - m.x, this.goal.z - m.z) + 0.35 * Math.sin(this.time * 0.5) : m.yaw, on ? 0.9 : 2.5, 1.1);
    }
  }
  private eat(dt: number): void {
    this.eating = false; for (const p of this.patches(this.me)) for (const m of new Set([this.me, ...this.line])) if (apart(m, p) < p.r && m.speed < 4) { const left = this.left.get(p.key) ?? 1, bite = (m.player ? 0.05 : 0.004) * left * dt; this.left.set(p.key, left - bite); if (m.player && left > 0.2) { this.food += bite * 30; this.eating = true; } }
  }
  private hunt(dt: number): void {
    const h = this.hunter, me = this.me, i = this.joined, d = apart(h, me); h.clock -= dt; h.off -= dt;
    const go = (p: Place, speed: number, turn = 2.2) => { const w = wrapAngle(Math.atan2(p.x - h.x, p.z - h.z) - h.yaw); h.yaw += clamp(w * 3, -turn, turn) * dt; h.speed = damp(h.speed, speed * Math.max(0.25, Math.cos(w)), 4, dt); h.x += Math.sin(h.yaw) * h.speed * dt; h.z += Math.cos(h.yaw) * h.speed * dt; h.phase += h.speed * dt * 1.5; };
    const leave = (off: number) => { h.mood = 'leave'; h.clock = 7; h.off = off; h.target = null; const a = Math.atan2(h.x - me.x, h.z - me.z) + (this.r() - 0.5); this.roam = { x: me.x + Math.sin(a) * 58, z: me.z + Math.cos(a) * 58 }; };
    if (h.mood === 'roam') {
      // It walks round and closer until it feels feet. Only the two ends of a line stand out from the rest.
      go(this.roam, 4.2); if (h.clock < 0 || apart(h, this.roam) < 4) { h.clock = 9; const a = this.r() * 6.28, w = 12 + this.r() * 16; this.roam = { x: me.x + Math.sin(a) * w, z: me.z + Math.cos(a) * w }; if (d > 90) { const q = 60 / d; h.x = me.x + (h.x - me.x) * q; h.z = me.z + (h.z - me.z) * q; } }
      if (h.off < 0) { const ends = [this.line[0], this.line[this.line.length - 1]].filter(Boolean), ok = (m: Member) => m.speed > 0.5 && apart(h, m) < 9 + 13 * Math.min(1, m.speed / HURRY + (i >= 0 ? 0.25 : 0)); const heard = [...(i < 0 ? [me] : []), ...ends].filter(ok).sort((a, b) => apart(h, a) - apart(h, b))[0]; if (heard) { h.target = heard; h.mood = 'chase'; h.clock = 14; if (heard === me) this.onTell('chased'); } }
    } else if (h.mood === 'chase') {
      const t = h.target!; if (t.speed > 0.35) h.last = { x: t.x, z: t.z }; go(h.last, 6.7, 3); const gone = t.speed < 0.35 && (t === me || this.seed % 2 === 0);
      if (apart(h, t) < 2.9 && (!gone || t !== me)) { if (t === me) { this.caught++; this.drop('left'); this.onTell('caught'); leave(24); } else { this.line.splice(this.line.indexOf(t), 1); this.goal = null; h.mood = 'eat'; h.clock = 7; this.onTell('snatched'); } }
      else if (gone && apart(h, h.last) < 3.4) { h.mood = 'search'; h.clock = 3.4; } else if (h.clock < 0) { if (t === me) this.onTell('gone'); leave(16); }
    } else if (h.mood === 'search') {
      // It has lost the feeling of feet, and gropes round the last place. Any step gives the hider away.
      const a = this.time * 1.4; go({ x: h.last.x + Math.sin(a) * 4.5, z: h.last.z + Math.cos(a) * 4.5 }, 2.6, 3); const t = h.target!; if (t.speed > 0.7 && apart(h, t) < 9) { h.mood = 'chase'; h.clock = 10; } else if (h.clock < 0) { if (t === me) this.onTell('gone'); leave(22); }
    } else if (h.mood === 'eat') { h.speed = damp(h.speed, 0, 6, dt); if (h.clock < 0) leave(20); } else { go(this.roam, 5); if (h.clock < 0) { h.mood = 'roam'; h.clock = 0; } }
    if ((this.step -= dt * h.speed) < 0 && h.speed > 0.5) { this.step = 3.1; this.ring(h, 1, true); }
    // Now and then the test asks where the danger is, while it can only be felt.
    this.felt = d > 13 && d < 34 && h.speed > 1 ? this.felt + dt : 0; if (this.felt > 2.6 && this.time - this.asked > 38 && h.mood !== 'chase') { this.asked = this.time; this.felt = 0; this.onTell('ask'); }
  }
}
