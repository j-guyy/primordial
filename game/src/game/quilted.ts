import { clamp, damp, lerp, wrapAngle } from '../core/noise.ts';
import { CLEAN, Commons, face, seg, SPEED, type Season } from './commons.ts';
import { Glide } from './long-glide.ts';
import type { Life, Stage } from './life.ts';
import { BIG, HOME, PADS, slim, SMALL, thicketsBy, type Lie } from './mat.ts';
export { CLEAN, GUST, LULL, SPEED, WARN, type Rival, type Weather } from './commons.ts';
import { mode } from './mode.ts';

/**
 * The rules of the life of Dickinsonia at Nilpena, in cm and seconds. No graphics here. Nobody hunts it. It feeds by lying still on clean mat, each print beside the last, while others
 * do the same and storms drag at whatever does not hold on. How fast it moved, and that others got in its way, are our guesses, and its time is sped up many times over.
 */
export const DICKINSONIA_STAGES: Stage[] = [{ name: 'Young', length: 1.2, food: 17 }, { name: 'Half grown', length: 8, food: 13 }, { name: 'Nearly grown', length: 30, food: 14 }, { name: 'Fully grown', length: 80, food: 0 }];
/** The storms of each size. Only the nearly grown one, out in the open, has the water turn between two pulls. */ const SEASONS: Season[] = [{ calm: 15, gusts: 3, veer: 0 }, { calm: 16, gusts: 3, veer: 0 }, { calm: 14, gusts: 4, veer: 0.95 }, { calm: 20, gusts: 3, veer: 0.6 }];
export interface Order { x: number; z: number; /** Stretch out and hurry. */ run: boolean; /** Flatten and hold on. */ hold: boolean; /** Lie down to feed. */ feed: boolean }
/** Seconds of lying still that a print takes, by size. */ export const SOAK = [0.8, 1.05, 1.5, 1.7];
/** How long a row stays open for the next print. */ const ROW = 14;

export class Quilted extends Commons {
  readonly me = { x: 0, z: 0, yaw: 0, speed: 0, bend: 0, /** What it has left to hold on or to hurry with. */ breath: 1, puffed: false, /** How far it has sunk onto the mat, and how far through a meal it is. */ press: 0, soak: 0, /** It has to get up before it can feed again. */ sated: false, flat: 0, stretch: 0, phase: 0, /** How much water has got under it, 1 to be torn off. */ lift: 0, tumble: 0, roll: 0, grow: 0 };
  /** The last print of the row, how long ago, and how many there are in it. */ row: { lie: Lie; t: number; n: number } | null = null; best = 0;
  glide: Glide | null = null; private life: Life; private next: { at: Lie; label: string } | null = null; private look = 0;
  constructor(life: Life, seed = 5) { super(seed); this.life = life; }
  protected get season(): Season { return SEASONS[this.size]; } protected override get solid(): boolean { return this.life.alive && !(this.glide && this.glide.phase !== 'row'); }
  get L(): number { return this.life.length; } get size(): number { return this.life.stage; }
  /** As it lies now. */ get lie(): Lie { const m = this.me; return { x: m.x, z: m.z, yaw: m.yaw, length: this.L, bend: m.bend }; }

  begin(): void {
    const { me: m, life } = this; life.restart(); const first = this.clock < 1; if (!first) { const pads = life.stage < 2 ? SMALL : BIG, all = pads.filter((p) => seg(p, m) < HOME * 1.3 && this.mat.taste({ ...p, yaw: 0, length: Math.min(this.L, p.r * 1.6), bend: 0 }).fresh > 0.7), p = (all.length ? all : pads).sort((a, b) => seg(a, m) - seg(b, m))[0]; m.x = p.x; m.z = p.z - p.r - this.L * 0.7; } else { m.x = 20; m.z = life.stage ? 8 : 24; if (life.stage === 2) { const p = BIG[0]; m.x = p.x; m.z = p.z - p.r - 20; } }
    Object.assign(m, { yaw: 0, speed: 0, bend: 0, breath: 1, puffed: false, press: 0, soak: 0, sated: false, flat: 0, stretch: 0, lift: 0, tumble: 0, roll: 0, grow: 0 }); this.row = null; this.next = null; this.look = 0; this.sky = { mode: 'calm', t: first ? (life.stage ? 18 : 13) : 15, way: this.sky.way, gust: 0, g: 0, count: this.sky.count }; this.news.length = 0; this.free(m, this.L); if (this.glide) this.glide.begin(this);
  }
  /** 1 when its head points into the water that comes, -1 when its tail does. */
  get facing(): number { return -Math.cos(wrapAngle(this.me.yaw - this.sky.way)); }
  /** What lying down right here would be: how clean, how much food, and whether it goes on with the row. */
  get offer(): { fresh: number; food: number; row: boolean } { const t = this.mat.taste(this.lie); return { ...t, row: t.fresh >= CLEAN && this.joins(this.lie) }; }
  /** A print goes on with the row if it lies right beside the last one. */
  joins(q: Lie): boolean { const R = this.row; if (!R || this.clock - R.t > ROW) return false; const a = Math.abs(Math.cos(face(R.lie, q) - q.yaw)), b = Math.abs(Math.cos(face(R.lie, q) - R.lie.yaw)), half = (l: Lie, c: number) => l.length * 0.5 * Math.hypot(c, Math.sqrt(1 - c * c) / slim(l.length)); return seg(R.lie, q) < (half(q, a) + half(R.lie, b)) * 1.32 + Math.min(1, q.length * 0.12); }

  private get grounds(): typeof PADS { return this.glide?.phase === 'row' ? PADS.slice(-1) : this.size < 2 ? PADS.slice(0, -1) : BIG; }
  food(): { at: Lie; label: string } | null { if ((this.life.adult && this.glide?.phase !== 'row') || this.life.ready) return null; if (this.look <= 0 || (this.next && this.mat.taste(this.next.at).fresh < CLEAN)) { this.look = 0.5; this.next = this.seek(this.lie, this.grounds, this.row && this.clock - this.row.t < ROW ? this.row.lie : null); } return this.next; }


  update(dt: number, o: Order, playing: boolean): void {
    this.clock += dt; this.look -= dt; const { life, me: m } = this; life.update(dt); if (this.glide && this.glide.phase !== 'row' && this.glide.phase !== 'over') { this.glide.update(dt, o, this); this.sky.g = 0; this.others(dt); return; } if (!this.glide) this.storm(dt); else this.sky.g = 0;
    if (!life.alive) { m.tumble = 1; m.roll += dt * 3; const c = Math.max(0.4, this.sky.g); m.x += Math.sin(this.sky.way) * 90 * c * dt; m.z += Math.cos(this.sky.way) * 90 * c * dt; this.others(dt); return; }
    if (playing && !life.adult) { const low = life.energy < 0.25; life.energy = Math.max(0, life.energy - (dt * mode.hunger) / 95); if (!low && life.energy < 0.25) this.news.push('hungry'); if (life.energy <= 0) { life.die(); this.news.push('starved'); return; } }
    this.move(dt, o); this.others(dt); if (life.ready) { m.grow += dt / 2.4; if (m.grow >= 1) { m.grow = 0; life.grow(); life.energy = 1; this.row = null; this.next = null; this.look = 0; this.news.push('grown'); } }
  }
  private move(dt: number, o: Order): void {
    const { me: m, L, life, sky: S } = this, full = Math.min(1, Math.hypot(o.x, o.z)), lee = this.lee(), old = { x: m.x, z: m.z };
    if (m.tumble > 0) { m.tumble -= dt; m.roll += dt * 5.2; const v = (2.2 * L + (L < 4 ? 12 : 30)) * clamp(m.tumble + 0.2); m.x += Math.sin(S.way) * v * dt; m.z += Math.cos(S.way) * v * dt; m.press = m.soak = 0; m.flat = damp(m.flat, 0, 8, dt); if (m.tumble <= 0) { m.roll = 0; m.lift = 0; } this.free(m, L); return; }
    const hold = o.hold && !m.puffed && m.breath > 0, feed = o.feed && !hold && !life.ready; m.flat = damp(m.flat, hold ? 1 : 0, 14, dt); if (!o.feed) m.sated = false;
    // Lying down takes a moment. Then it soaks up what is there, once.
    const down = feed && !m.sated; m.press = clamp(m.press + (down ? dt / 0.28 : -dt / 0.22)); if (down && m.press >= 1) { m.soak += dt / SOAK[this.size]; if (m.soak >= 1) { m.soak = 0; m.sated = true; this.eat(); } } else if (!down) m.soak = Math.max(0, m.soak - dt * 3);
    const go = full > 0.08 && !feed, run = go && o.run && !m.puffed && !hold; m.breath = clamp(m.breath + (hold ? -dt * (this.size > 1 ? 0.19 : 0.25) : run ? -dt / 4.5 : dt * 0.3)); if (m.breath <= 0 && !m.puffed) { m.puffed = true; this.news.push('puffed'); } if (m.breath > 0.3) m.puffed = false;
    m.stretch = damp(m.stretch, run ? 1 : 0, 6, dt); const inside = L <= 14 && thicketsBy(m.x, m.z).some((t) => seg(t, m) < t.r), want = !go ? 0 : SPEED(L) * full * (run ? 1.75 : 1) * (hold ? 0.16 : 1) * (inside ? 0.62 : 1) * (m.puffed ? 0.7 : 1); m.speed = damp(m.speed, want, want > m.speed ? 5 : 8, dt); m.phase += dt * (1.2 + (m.speed / L) * 5.2);
    const off = go ? wrapAngle(Math.atan2(o.x, o.z) - m.yaw) : 0, turn = lerp(3.6, 1.7, clamp((L - 8) / 22)) * (L > 40 ? 0.7 : L < 4 ? 1.3 : 1); m.yaw = wrapAngle(m.yaw + clamp(off * 3, -turn, turn) * dt); m.bend = damp(m.bend, clamp(off * 1.1, -1, 1) * (go ? 1 : 0), 5, dt); if (m.press > 0.5) m.bend = this.pressed ??= m.bend; else this.pressed = undefined;
    m.x += Math.sin(m.yaw) * m.speed * dt; m.z += Math.cos(m.yaw) * m.speed * dt;
    // The storm. Whatever lies flat with its head into the water lets it pass over. From the side it gets under the rim.
    if (S.g > 0) { const into = this.facing > 0.55, bare = ((lee ? 0.06 : 1) * (S.count < 2 ? 0.72 : 1)) / clamp(mode.warn, 0.7, 1.3), rate = !hold ? (m.press > 0.8 ? 0.95 : 1.3) : this.size < 2 ? (into ? 0.1 : 0.34) : into ? 0 : 0.62; m.lift += S.g * bare * rate * dt; const v = S.g * bare * (hold ? 0.3 : 1) * (1.5 * L + (L < 4 ? 7 : 16)); m.x += Math.sin(S.way) * v * dt; m.z += Math.cos(S.way) * v * dt; if (!hold) m.soak = Math.max(0, m.soak - S.g * bare * dt * 1.5); if (m.lift >= 1) this.torn(); } else m.lift = Math.max(0, m.lift - dt * 0.22);
    this.free(m, L); const far = Math.hypot(m.x, m.z); if (!this.glide && far > HOME) { m.x *= HOME / far; m.z *= HOME / far; if (!this.rim) this.news.push('edge'); this.rim = true; } else if (far < HOME - 60) this.rim = false; if (seg(old, m) > 1e-3 && m.press > 0.6 && S.g <= 0) { m.x = old.x; m.z = old.z; }
  }
  /** It stands at the edge of its home ground. */ private rim = false; private pressed: number | undefined;
  private torn(): void { const { life, me: m } = this, r = life.bite(); m.lift = 0; m.tumble = 1.25; this.row = null; if (r === 'safe') { this.news.push('slid'); return; } this.news.push(r === 'dead' ? 'taken' : 'torn'); }
  private eat(): void {
    const { life, me: m } = this, lie = this.lie, t = this.mat.taste(lie), joins = t.fresh >= CLEAN && this.joins(lie), n = joins ? this.row!.n + 1 : 1; if (t.food < 0.06) { this.news.push('nothing'); return; }
    this.mat.lay({ ...lie, mine: true, deep: clamp(t.food * 1.3), t: this.clock, row: n }); this.look = 0; const torn = life.wound > 0 ? 0.65 : 1, worth = t.food * (1 + 0.25 * Math.min(4, n - 1)) * torn; if (t.fresh >= CLEAN) { this.row = { lie, t: this.clock, n }; this.best = Math.max(this.best, n); } else this.row = null; life.energy = Math.min(1, life.energy + 0.2 * t.food); m.phase += 1;
    if (this.glide) { this.glide.pressed(t.fresh >= CLEAN, n); this.news.push(t.fresh >= CLEAN ? `print:${n}` : 'overlap'); return; } const was = life.ready; life.eat(worth); this.news.push(t.fresh < CLEAN ? (t.fresh < 0.5 ? 'overlap' : 'partly') : `print:${n}`); if (life.ready && !was) { m.grow = 0; this.news.push('ready'); }
  }

  /** The last journey begins, or begins again. */
  launch(g: Glide): void { this.glide = g; this.row = null; g.begin(this); }
  settle(): void { this.glide = null; const m = this.me; Object.assign(m, { x: 60, z: -40, roll: 0, tumble: 0 }); this.sky.mode = 'calm'; this.sky.t = 25; this.free(m, this.L); }
}
