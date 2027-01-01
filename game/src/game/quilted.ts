import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import { Glide } from './long-glide.ts';
import type { Life, Stage } from './life.ts';
import { BIG, feetBy, HOME, Mat, PADS, slim, SMALL, spot, thicketsBy, type Flat, type Lie } from './mat.ts';
import { mode } from './mode.ts';

/**
 * The rules of the life of Dickinsonia at Nilpena, in cm and seconds. No graphics here. Nobody hunts it. It feeds by lying still on clean mat, each print beside the last, while others
 * do the same and storms drag at whatever does not hold on. How fast it moved, and that others got in its way, are our guesses, and its time is sped up many times over.
 */
export const DICKINSONIA_STAGES: Stage[] = [{ name: 'Half grown', length: 8, food: 15 }, { name: 'Nearly grown', length: 30, food: 15 }, { name: 'Fully grown', length: 80, food: 0 }];
export type Weather = 'calm' | 'warn' | 'blow' | 'after';
export interface Order { x: number; z: number; /** Stretch out and hurry. */ run: boolean; /** Flatten and hold on. */ hold: boolean; /** Lie down to feed. */ feed: boolean }
export interface Rival extends Lie { speed: number; goal: Flat | null; aim: number; press: number; rest: number; hue: number; phase: number; wait: number; row: number; flat: number; stuck?: number }
/** How long a storm warns, a gust lasts and the lull after it, in seconds, and how many gusts there are. */ export const WARN = 4.2, GUST = 1.8, LULL = 1.5, GUSTS = 3;
/** Seconds of lying still that a print takes, by size. */ export const SOAK = [1.05, 1.5, 1.7];
/** From this share of untouched mat on, a print is clean. */ export const CLEAN = 0.8;
/** How long a row stays open for the next print. */ const ROW = 14;
const seg = (a: Flat, b: Flat): number => Math.hypot(a.x - b.x, a.z - b.z), face = (a: Flat, b: Flat): number => Math.atan2(b.x - a.x, b.z - a.z);
export const SPEED = (L: number): number => 3.3 * L ** 0.72;

export class Quilted {
  readonly mat = new Mat(); readonly news: string[] = []; clock = 0;
  readonly me = { x: 0, z: 0, yaw: 0, speed: 0, bend: 0, /** What it has left to hold on or to hurry with. */ breath: 1, puffed: false, /** How far it has sunk onto the mat, and how far through a meal it is. */ press: 0, soak: 0, /** It has to get up before it can feed again. */ sated: false, flat: 0, stretch: 0, phase: 0, /** How much water has got under it, 1 to be torn off. */ lift: 0, tumble: 0, roll: 0, grow: 0 };
  /** The last print of the row, how long ago, and how many there are in it. */ row: { lie: Lie; t: number; n: number } | null = null; best = 0;
  readonly rivals: Rival[] = []; sky: { mode: Weather; t: number; /** Where the water goes. */ way: number; gust: number; /** How hard it pulls now, 0 to 1. */ g: number; count: number } = { mode: 'calm', t: 15, way: 1.2, gust: 0, g: 0, count: 0 };
  glide: Glide | null = null; private r = rng(5); private life: Life; private next: { at: Lie; label: string } | null = null; private look = 0;
  constructor(life: Life, seed = 5) { this.life = life; this.r = rng(seed); for (let i = 0; i < 11; i++) { const L = i < 7 ? 5 + i * 1.1 : 18 + (i - 7) * 7, pads = L < 15 ? SMALL : BIG, p = pads[(i * 5 + 2) % pads.length]; this.rivals.push({ x: p.x, z: p.z + p.r, yaw: this.r() * 6.28, bend: 0, length: L, speed: 0, goal: null, aim: 0, press: 0, rest: this.r() * 3, hue: this.r(), phase: 0, wait: 0, row: 0, flat: 0 }); } this.older(); }
  get L(): number { return this.life.length; } get size(): number { return this.life.stage; }
  /** As it lies now. */ get lie(): Lie { const m = this.me; return { x: m.x, z: m.z, yaw: m.yaw, length: this.L, bend: m.bend }; }
  /** Prints that were there before the player came: whoever lived here had fed here for a long time. */
  private older(): void { const r = rng(91); for (let i = 0; i < 46; i++) { const big = i % 4 === 0, L = big ? 16 + r() * 22 : 4 + r() * 8, p = (big ? BIG : SMALL)[Math.floor(r() * (big ? BIG : SMALL).length)]; if (seg(p, { x: 20, z: 30 }) < 5) continue; const a = r() * 6.28; let q: Lie = { x: p.x + Math.sin(a) * p.r * 0.6 * r(), z: p.z + Math.cos(a) * p.r * 0.6 * r(), yaw: r() * 6.28, length: L, bend: 0 }; for (let k = 0; k < 3; k++) { if (this.mat.taste(q).fresh < 0.75) break; this.mat.lay({ ...q, mine: false, deep: 1, t: -99, row: 1 }); q = { ...q, x: q.x + Math.sin(q.yaw) * L * 1.04, z: q.z + Math.cos(q.yaw) * L * 1.04, yaw: q.yaw + (r() - 0.5) * 0.3 }; } } }

  begin(): void {
    const { me: m, life } = this; life.restart(); const first = this.clock < 1; if (!first) { const pads = life.stage === 0 ? SMALL : BIG, all = pads.filter((p) => seg(p, m) < HOME * 1.3 && this.mat.taste({ ...p, yaw: 0, length: Math.min(this.L, p.r * 1.6), bend: 0 }).fresh > 0.7), p = (all.length ? all : pads).sort((a, b) => seg(a, m) - seg(b, m))[0]; m.x = p.x; m.z = p.z - p.r - this.L * 0.7; } else { m.x = 20; m.z = 8; if (life.stage === 1) { const p = BIG[0]; m.x = p.x; m.z = p.z - p.r - 20; } }
    Object.assign(m, { yaw: 0, speed: 0, bend: 0, breath: 1, puffed: false, press: 0, soak: 0, sated: false, flat: 0, stretch: 0, lift: 0, tumble: 0, roll: 0, grow: 0 }); this.row = null; this.next = null; this.look = 0; this.sky = { mode: 'calm', t: first ? 24 : 18, way: this.sky.way, gust: 0, g: 0, count: this.sky.count }; this.news.length = 0; this.free(m, this.L); if (this.glide) this.glide.begin(this);
  }
  /** Whether the tubes of a dense thicket keep the water off it: inside one, or close behind it. Only a small body finds room there. */
  lee(q: Flat = this.me, L = this.L): boolean { if (L > 14) return false; const S = Math.sin(this.sky.way), C = Math.cos(this.sky.way); return thicketsBy(q.x, q.z).some((t) => { const dx = q.x - t.x, dz = q.z - t.z, along = dx * S + dz * C, off = Math.abs(dx * C - dz * S); return Math.hypot(dx, dz) < t.r || (along > 0 && along < t.r * 2 && off < t.r * 0.8); }); }
  /** 1 when its head points into the water that comes, -1 when its tail does. */
  get facing(): number { return -Math.cos(wrapAngle(this.me.yaw - this.sky.way)); }
  /** What lying down right here would be: how clean, how much food, and whether it goes on with the row. */
  get offer(): { fresh: number; food: number; row: boolean } { const t = this.mat.taste(this.lie); return { ...t, row: t.fresh >= CLEAN && this.joins(this.lie) }; }
  /** A print goes on with the row if it lies right beside the last one. */
  joins(q: Lie): boolean { const R = this.row; if (!R || this.clock - R.t > ROW) return false; const a = Math.abs(Math.cos(face(R.lie, q) - q.yaw)), b = Math.abs(Math.cos(face(R.lie, q) - R.lie.yaw)), half = (l: Lie, c: number) => l.length * 0.5 * Math.hypot(c, Math.sqrt(1 - c * c) / slim(l.length)); return seg(R.lie, q) < (half(q, a) + half(R.lie, b)) * 1.32 + 1; }

  /** Where it could feed next: beside its last print if there is room, else on the nearest good mat. */
  private seek(q: Lie, pads: typeof PADS, row: Lie | null): { at: Lie; label: string } | null {
    const L = q.length; let best: Lie | null = null, top = -1e9, joined = false; const take = (at: Lie, more: number, j: boolean) => { const t = this.mat.taste(at); if (t.fresh < CLEAN + 0.06 || t.food < 0.3) return; const s = t.food * 3 + more - seg(at, q) / (L * 4); if (s > top) { top = s; best = at; joined = j; } };
    if (row) for (let i = 0; i < 16; i++) { const a = row.yaw + (i / 16) * 6.283, c = Math.abs(Math.cos(a - row.yaw)); take({ x: row.x + Math.sin(a) * L * 1.06, z: row.z + Math.cos(a) * L * 1.06, yaw: a, length: L, bend: 0 }, 1 + c * 0.3, true); } if (best && top > 1.6) return { at: best, label: joined ? 'Next print' : 'Clean mat' };
    const close = pads.filter((p) => p.r * 2 > L * 0.9).sort((a, b) => seg(a, q) - a.r - seg(b, q) + b.r).slice(0, 7); for (const p of close) for (let i = 0; i < 14; i++) { const a = i * 2.4, d = p.r * 0.86 * Math.sqrt(i / 14), x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; take({ x, z, yaw: seg({ x, z }, q) > L * 0.3 ? face(q, { x, z }) : q.yaw, length: L, bend: 0 }, 0, false); } return best ? { at: best, label: 'Clean mat' } : null;
  }
  private get grounds(): typeof PADS { return this.glide?.phase === 'row' ? PADS.slice(-1) : this.size === 0 ? PADS.slice(0, -1) : BIG; }
  food(): { at: Lie; label: string } | null { if ((this.life.adult && this.glide?.phase !== 'row') || this.life.ready) return null; if (this.look <= 0 || (this.next && this.mat.taste(this.next.at).fresh < CLEAN)) { this.look = 0.5; this.next = this.seek(this.lie, this.grounds, this.row && this.clock - this.row.t < ROW ? this.row.lie : null); } return this.next; }

  /** The current at a place, in cm a second: what pushes and what drags. */
  get current(): Flat { const { way, g } = this.sky, v = 130 * g; return { x: Math.sin(way) * v, z: Math.cos(way) * v }; }
  private storm(dt: number): void {
    const S = this.sky; S.t -= dt; const to = (m: Weather, t: number) => { S.mode = m; S.t += t; }; if (S.mode === 'calm' && S.t <= 0) { S.way = wrapAngle(S.way + Math.PI + (this.r() - 0.5) * 1.5); S.count++; to('warn', WARN * mode.warn); this.news.push('warn'); } else if (S.mode === 'warn' && S.t <= 0) { S.gust = 0; to('blow', GUST); this.news.push('gust'); } else if (S.mode === 'blow' && S.t <= -LULL) { S.gust++; if (S.gust >= GUSTS) { S.t = 0; to('after', 3); this.news.push('over'); } else { S.t = 0; to('blow', GUST); this.news.push('gust'); } } else if (S.mode === 'after' && S.t <= 0) to('calm', 20 + this.r() * 9);
    S.g = S.mode === 'blow' && S.t > 0 ? Math.sin(Math.PI * clamp(1 - S.t / GUST)) ** 0.7 : 0;
  }

  update(dt: number, o: Order, playing: boolean): void {
    this.clock += dt; this.look -= dt; const { life, me: m } = this; life.update(dt); if (this.glide && this.glide.phase !== 'row' && this.glide.phase !== 'over') { this.glide.update(dt, o, this); this.sky.g = 0; this.others(dt); return; } if (!this.glide) this.storm(dt); else this.sky.g = 0;
    if (!life.alive) { m.tumble = 1; m.roll += dt * 3; const c = Math.max(0.4, this.sky.g); m.x += Math.sin(this.sky.way) * 90 * c * dt; m.z += Math.cos(this.sky.way) * 90 * c * dt; this.others(dt); return; }
    if (playing && !life.adult) { const low = life.energy < 0.25; life.energy = Math.max(0, life.energy - (dt * mode.hunger) / 95); if (!low && life.energy < 0.25) this.news.push('hungry'); if (life.energy <= 0) { life.die(); this.news.push('starved'); return; } }
    this.move(dt, o); this.others(dt); if (life.ready) { m.grow += dt / 2.4; if (m.grow >= 1) { m.grow = 0; life.grow(); life.energy = 1; this.row = null; this.next = null; this.look = 0; this.news.push('grown'); } }
  }
  private move(dt: number, o: Order): void {
    const { me: m, L, life, sky: S } = this, full = Math.min(1, Math.hypot(o.x, o.z)), lee = this.lee(), old = { x: m.x, z: m.z };
    if (m.tumble > 0) { m.tumble -= dt; m.roll += dt * 5.2; const v = (2.2 * L + 30) * clamp(m.tumble + 0.2); m.x += Math.sin(S.way) * v * dt; m.z += Math.cos(S.way) * v * dt; m.press = m.soak = 0; m.flat = damp(m.flat, 0, 8, dt); if (m.tumble <= 0) { m.roll = 0; m.lift = 0; } this.free(m, L); return; }
    const hold = o.hold && !m.puffed && m.breath > 0, feed = o.feed && !hold && !life.ready; m.flat = damp(m.flat, hold ? 1 : 0, 14, dt); if (!o.feed) m.sated = false;
    // Lying down takes a moment. Then it soaks up what is there, once.
    const down = feed && !m.sated; m.press = clamp(m.press + (down ? dt / 0.28 : -dt / 0.22)); if (down && m.press >= 1) { m.soak += dt / SOAK[this.size]; if (m.soak >= 1) { m.soak = 0; m.sated = true; this.eat(); } } else if (!down) m.soak = Math.max(0, m.soak - dt * 3);
    const go = full > 0.08 && !feed, run = go && o.run && !m.puffed && !hold; m.breath = clamp(m.breath + (hold ? -dt * (this.size ? 0.2 : 0.25) : run ? -dt / 4.5 : dt * 0.3)); if (m.breath <= 0 && !m.puffed) { m.puffed = true; this.news.push('puffed'); } if (m.breath > 0.3) m.puffed = false;
    m.stretch = damp(m.stretch, run ? 1 : 0, 6, dt); const inside = L <= 14 && thicketsBy(m.x, m.z).some((t) => seg(t, m) < t.r), want = !go ? 0 : SPEED(L) * full * (run ? 1.75 : 1) * (hold ? 0.16 : 1) * (inside ? 0.62 : 1) * (m.puffed ? 0.7 : 1); m.speed = damp(m.speed, want, want > m.speed ? 5 : 8, dt); m.phase += dt * (1.2 + (m.speed / L) * 5.2);
    const off = go ? wrapAngle(Math.atan2(o.x, o.z) - m.yaw) : 0, turn = lerp(3.6, 1.7, clamp((L - 8) / 22)) * (L > 40 ? 0.7 : 1); m.yaw = wrapAngle(m.yaw + clamp(off * 3, -turn, turn) * dt); m.bend = damp(m.bend, clamp(off * 1.1, -1, 1) * (go ? 1 : 0), 5, dt); if (m.press > 0.5) m.bend = this.pressed ??= m.bend; else this.pressed = undefined;
    m.x += Math.sin(m.yaw) * m.speed * dt; m.z += Math.cos(m.yaw) * m.speed * dt;
    // The storm. Whatever lies flat with its head into the water lets it pass over. From the side it gets under the rim.
    if (S.g > 0) { const into = this.facing > 0.55, bare = ((lee ? 0.06 : 1) * (S.count < 2 ? 0.72 : 1)) / clamp(mode.warn, 0.7, 1.3), rate = !hold ? (m.press > 0.8 ? 0.85 : 1.15) : this.size === 0 ? (into ? 0.08 : 0.3) : into ? 0 : 0.62; m.lift += S.g * bare * rate * dt; const v = S.g * bare * (hold ? 0.3 : 1) * (1.5 * L + 16); m.x += Math.sin(S.way) * v * dt; m.z += Math.cos(S.way) * v * dt; if (!hold) m.soak = Math.max(0, m.soak - S.g * bare * dt * 1.5); if (m.lift >= 1) this.torn(); } else m.lift = Math.max(0, m.lift - dt * 0.22);
    this.free(m, L); const far = Math.hypot(m.x, m.z); if (!this.glide && far > HOME) { m.x *= HOME / far; m.z *= HOME / far; if (!this.rim) this.news.push('edge'); this.rim = true; } else if (far < HOME - 60) this.rim = false; if (seg(old, m) > 1e-3 && m.press > 0.6 && S.g <= 0) { m.x = old.x; m.z = old.z; }
  }
  /** It stands at the edge of its home ground. */ private rim = false; private pressed: number | undefined;
  private torn(): void { const { life, me: m } = this, r = life.bite(); m.lift = 0; m.tumble = 1.25; this.row = null; if (r === 'safe') { this.news.push('slid'); return; } this.news.push(r === 'dead' ? 'taken' : 'torn'); }
  private eat(): void {
    const { life, me: m } = this, lie = this.lie, t = this.mat.taste(lie), joins = t.fresh >= CLEAN && this.joins(lie), n = joins ? this.row!.n + 1 : 1; if (t.food < 0.06) { this.news.push('nothing'); return; }
    this.mat.lay({ ...lie, mine: true, deep: clamp(t.food * 1.3), t: this.clock, row: n }); this.look = 0; const torn = life.wound > 0 ? 0.65 : 1, worth = t.food * (1 + 0.25 * Math.min(4, n - 1)) * torn; if (t.fresh >= CLEAN) { this.row = { lie, t: this.clock, n }; this.best = Math.max(this.best, n); } else this.row = null; life.energy = Math.min(1, life.energy + 0.2 * t.food); m.phase += 1;
    if (this.glide) { this.glide.pressed(t.fresh >= CLEAN, n); this.news.push(t.fresh >= CLEAN ? `print:${n}` : 'overlap'); return; } const was = life.ready; life.eat(worth); this.news.push(t.fresh < CLEAN ? (t.fresh < 0.5 ? 'overlap' : 'partly') : `print:${n}`); if (life.ready && !was) { m.grow = 0; this.news.push('ready'); }
  }

  /** Nobody lies in a foot or on somebody else, and nobody bounces: whoever meets something slides along it. */
  private free(q: Flat & { yaw: number; bend: number }, L: number, who: Rival | null = null): void {
    const w = (L / slim(L)) * 0.42, lie = { ...q, length: L }; for (const s of [0.6, 0, -0.6]) { const p = spot(lie, s, 0); for (const f of feetBy(p.x, p.z)) { const dx = p.x - f.x, dz = p.z - f.z, d = Math.hypot(dx, dz) || 0.01, far = f.foot + w; if (d < far) { q.x += (dx / d) * (far - d); q.z += (dz / d) * (far - d); p.x += (dx / d) * (far - d); p.z += (dz / d) * (far - d); } } if (L > 14) for (const t of thicketsBy(p.x, p.z)) { const dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz) || 0.01, far = t.r + w * 0.7; if (d < far) { q.x += (dx / d) * (far - d); q.z += (dz / d) * (far - d); p.x += (dx / d) * (far - d); p.z += (dz / d) * (far - d); } } }
    for (const o of this.rivals) if (o !== who && Math.abs(o.x - q.x) < 80 && Math.abs(o.z - q.z) < 80) this.shoulder(q, L, o, o.length, o.press > 0.5); if (who && this.life.alive && !(this.glide && this.glide.phase !== 'row')) this.shoulder(q, L, this.me, this.L, this.me.press > 0.5);
  }
  /** The heavier one pushes the lighter one aside, and one that lies down stays put. */
  private shoulder(a: Flat & { yaw: number; bend: number }, A: number, b: Flat & { yaw: number; bend: number }, B: number, rooted: boolean): void { const wa = (A / slim(A)) * 0.44, wb = (B / slim(B)) * 0.44, la = { ...a, length: A }, lb = { ...b, length: B }, share = rooted ? 1 : (B * B) / (A * A + B * B); for (const s of [0.6, 0, -0.6]) { const p = spot(la, s, 0); for (const u of [0.6, 0, -0.6]) { const q = spot(lb, u, 0), dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || 0.01, deep = wa + wb - d; if (deep <= 0) continue; const k = (deep * 0.5) / d; a.x += dx * k * share; a.z += dz * k * share; if (!rooted) { b.x -= dx * k * (1 - share); b.z -= dz * k * (1 - share); } } } }

  /** The others feed as it does. They go for the good mat near them, and it is gone when they have been there. */
  private others(dt: number): void {
    const S = this.sky; for (const o of this.rivals) {
      const blow = S.g > 0 || (S.mode === 'blow' && S.t > -0.9) || (S.mode === 'warn' && S.t < 1); o.flat = damp(o.flat, blow ? 1 : 0, 6, dt); o.phase += dt * (1.1 + (o.speed / o.length) * 5); o.wait -= dt; if (blow) { o.press = Math.max(0, o.press - dt * 2); o.speed = damp(o.speed, 0, 6, dt); const v = S.g * 0.35 * (o.length + 12); o.x += Math.sin(S.way) * v * dt; o.z += Math.cos(S.way) * v * dt; this.free(o, o.length, o); continue; }
      if (o.rest > 0) { o.rest -= dt; o.speed = damp(o.speed, 0, 5, dt); continue; }
      if (!o.goal && o.wait <= 0) { const last = o.row > 0 && o.row < 6 ? { x: o.x, z: o.z, yaw: o.yaw, length: o.length, bend: 0 } : null, n = this.seek(o, o.length < 15 ? SMALL : BIG, last); o.wait = 1.5 + this.r(); if (n) { o.goal = n.at; o.aim = n.at.yaw; } else { o.row = 0; const a = this.r() * 6.28; o.goal = { x: clamp(o.x + Math.sin(a) * 140, -480, 480), z: clamp(o.z + Math.cos(a) * 140, -480, 480) }; o.aim = a; } }
      const g = o.goal; if (!g) { o.speed = damp(o.speed, 0, 5, dt); continue; } const d = seg(g, o);
      if (o.press > 0 || d < o.length * 0.16) { o.speed = damp(o.speed, 0, 9, dt); o.bend = damp(o.bend, 0, 4, dt); o.press += dt / (1.6 + o.length * 0.05); if (o.press >= 1) { const q: Lie = { x: o.x, z: o.z, yaw: o.yaw, length: o.length, bend: o.bend }, t = this.mat.taste(q); if (t.food > 0.15) { this.mat.lay({ ...q, mine: false, deep: clamp(t.food * 1.3), t: this.clock, row: 1 }); o.row++; if (seg(o, this.me) < this.L * 2.2 + 12) this.news.push('rival'); } else o.row = 0; o.press = 0; o.goal = null; o.wait = 0; o.rest = o.row > 5 ? 3 + this.r() * 4 : 0.5; } continue; }
      const off = wrapAngle(face(o, g) - o.yaw); o.yaw = wrapAngle(o.yaw + clamp(off * 2.5, -1.6, 1.6) * dt); o.bend = damp(o.bend, clamp(off, -0.9, 0.9), 4, dt); o.speed = damp(o.speed, SPEED(o.length) * 0.62 * smooth(1.9, 0.5, Math.abs(off)), 4, dt); const px = o.x, pz = o.z; o.x += Math.sin(o.yaw) * o.speed * dt; o.z += Math.cos(o.yaw) * o.speed * dt; this.free(o, o.length, o); if (Math.hypot(o.x - px, o.z - pz) < o.speed * dt * 0.3 && o.speed > 1) { if ((o.stuck = (o.stuck ?? 0) + dt) > 1.2) { o.stuck = 0; o.goal = null; o.row = 0; o.wait = 0.3; o.yaw = wrapAngle(o.yaw + 0.3); } } else o.stuck = 0;
    }
  }
  /** The last journey begins, or begins again. */
  launch(g: Glide): void { this.glide = g; this.row = null; g.begin(this); }
  settle(): void { this.glide = null; const m = this.me; Object.assign(m, { x: 60, z: -40, roll: 0, tumble: 0 }); this.sky.mode = 'calm'; this.sky.t = 25; this.free(m, this.L); }
}
