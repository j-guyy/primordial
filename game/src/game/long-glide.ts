import { clamp, damp, lerp } from '../core/noise.ts';
import { FALLS, feetBy, LANE, LAST, ROWS, slim, SPINES, spot, type Flat } from './mat.ts';
import type { Order, Quilted } from './quilted.ts';

/**
 * The last chapter of Dickinsonia: a storm lifts the grown one like a carpet and carries it over the sea floor. It tilts to steer between the fronds, keeps out of the sheets of falling sand,
 * brushes the floor to slow down, and holds on where the last clean mat lies. Nobody knows that it ever rode a storm: this is made up for the game. No graphics here.
 */
export type Phase = 'lift' | 'fly' | 'row' | 'over';
/** Where a new try starts. */ export const MARKS = [LANE.from, -900, 700];
/** The middle of the next way through. */ export const gapAt = (x: number): number => (ROWS.find((w) => w.x > x - 20) ?? { gap: LAST.z }).gap;
/** How fast the storm goes, and from which speed on a hold on the floor tears loose. */ export const DRIFT = 150, GRIP = 88, /** How many prints the last row has. */ NEED = 3, TEARS = 3;

export class Glide {
  phase: Phase = 'lift'; /** How high it flies, in cm, how fast along and across, how far it leans and how far its front is raised. */ y = 0; vx = 0; vz = 0; lean = 0; nose = 0; tears = 0; mark = 0; prints = 0; t = 0; /** Seconds until it can be torn again. */ safe = 0; /** How deep it is in falling sand, 0 to 1. */ sand = 0; /** It brushes the floor. */ brush = false; tries = 0; readonly news: string[] = []; private shook = 0; private hint = new Set<string>();
  begin(R: Quilted): void { const m = R.me; if (this.phase === 'row' || this.phase === 'over') { this.land(R); return; } Object.assign(m, { x: MARKS[this.mark], z: this.mark ? gapAt(MARKS[this.mark]) : 0, yaw: Math.PI / 2, speed: 0, bend: 0, press: 0, soak: 0, flat: 0, tumble: 0, roll: 0, lift: 0, breath: 1, puffed: false }); this.phase = 'lift'; this.t = this.y = this.vx = this.vz = this.lean = this.nose = this.tears = this.sand = 0; this.safe = 2; this.tries++; }
  private land(R: Quilted): void { Object.assign(R.me, { x: LAST.x - 60, z: LAST.z, yaw: Math.PI / 2, speed: 0 }); this.y = this.vx = this.vz = 0; }
  /** How far along the way it is, 0 to 1. */
  progress(x: number): number { return this.phase === 'over' ? 1 : this.phase === 'row' ? 0.85 + 0.15 * (this.prints / NEED) : 0.85 * clamp((x - LANE.from) / (LAST.x - LANE.from)); }
  private once(n: string): void { if (!this.hint.has(n)) { this.hint.add(n); this.news.push(n); } }
  update(dt: number, o: Order, R: Quilted): void {
    const m = R.me, L = R.L, half = (L / slim(L)) * 0.5; this.t += dt; this.safe -= dt; this.shook = Math.max(0, this.shook - dt); m.phase += dt * 3; m.breath = clamp(m.breath + (o.hold && !m.puffed ? -0.2 : 0.35) * dt); if (m.breath <= 0) m.puffed = true; if (m.breath > 0.3) m.puffed = false;
    // The water under it first raises the front, and then all of it.
    if (this.phase === 'lift') { const k = clamp(this.t / 2.2); this.nose = Math.sin(k * 2.6) * 0.5; this.y = 30 * k * k; this.vx = damp(this.vx, DRIFT * k, 2, dt); m.x += this.vx * dt; if (k >= 1) { this.phase = 'fly'; this.news.push('flies'); } return; }
    const fore = clamp(o.x, -1, 1), side = clamp(o.z, -1, 1), hold = o.hold && !m.puffed; this.lean = damp(this.lean, this.shook > 0 ? 0 : side * 0.95, 4.2, dt); this.nose = damp(this.nose, -fore * 0.5, 4, dt);
    // Out in the stream it sinks slowly. With its front down it dives and gains speed, and with its front up it climbs and loses some.
    const over = FALLS.some((f) => Math.abs(m.x - f.x) < f.long && m.z * f.side > -12 && Math.abs(m.z) < LANE.half + 60); this.sand = damp(this.sand, over ? 1 : 0, 3, dt); this.brush = this.y < 2.6; const climb = -7 + (this.nose > 0 ? 96 : 120) * this.nose - 62 * this.sand - (hold ? 55 : 0) - Math.abs(this.lean) * 6; this.y = clamp(this.y + climb * dt, 0, 88); if (this.y >= 87) this.once('high');
    const top = DRIFT - 60 * this.nose - 35 * this.sand; this.vx = damp(this.vx, this.brush ? (hold ? 20 : 66) : top, this.brush ? (hold ? 2.1 : 1.15) : 1.3, dt); this.vz = damp(this.vz, this.lean * 128 * (this.brush ? 0.55 : 1), 3.4, dt); m.x += this.vx * dt; m.z += this.vz * dt; if (Math.abs(m.z) > LANE.half) { m.z = clamp(m.z, -LANE.half, LANE.half); this.vz *= 0.5; } m.yaw = Math.PI / 2 - clamp(this.vz / 420, -0.5, 0.5); m.flat = damp(m.flat, hold && this.brush ? 1 : 0, 8, dt); m.speed = this.vx;
    if (this.brush && this.vx > 40) this.once('brush'); if (over) this.once('sand'); if (m.x > 1900 && this.tears < TEARS) this.once('near'); while (this.mark < MARKS.length - 1 && m.x > MARKS[this.mark + 1]) { this.mark++; this.tears = Math.max(0, this.tears - 1); this.news.push('mark'); }
    if (this.safe <= 0) { const wide = half * Math.cos(this.lean) * 0.86, lie = { ...m, length: L }; for (const s of [0.75, 0.3, -0.3]) { const p = spot(lie, s, 0), f = feetBy(p.x, p.z).find((q) => this.y < q.tall * 0.8 && Math.hypot(q.x - p.x, q.z - p.z) < wide + (this.y < 4 ? q.foot : q.tall * 0.07)); if (f) { this.hit(m, f, 'frond'); break; } if (this.y < 3) { const c = SPINES.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.r * 0.7 + wide * 0.5); if (c) { this.hit(m, c, 'spine'); break; } } } }
    if (this.tears >= TEARS) { this.news.push('lost'); this.tears = 0; this.phase = 'lift'; this.t = -99; this.gone = true; return; }
    if (this.brush && Math.hypot(m.x - LAST.x, m.z - LAST.z) < LAST.r - 12) { if (hold && this.vx < GRIP) { this.phase = 'row'; this.vx = this.vz = this.lean = this.nose = this.y = 0; m.speed = 0; m.flat = 0; m.yaw = Math.PI / 2; this.news.push('lands'); return; } if (hold) this.once('fast'); } if (m.x > LANE.to) { this.news.push('past'); this.phase = 'lift'; this.t = -99; this.gone = true; }
  }
  /** It was carried off, and waits for the picture to go dark. */ gone = false;
  private hit(m: Flat, f: Flat, what: string): void { const side = Math.sign(m.z - f.z) || 1; this.tears++; this.safe = 1.3; this.shook = 0.5; this.vz = side * 95; this.vx *= 0.55; this.y = lerp(this.y, this.y + 14, what === 'spine' ? 1 : 0.3); this.news.push(what); }
  /** A print has been laid on the last mat. */
  pressed(clean: boolean, n: number): void { if (!clean) return; this.prints = Math.max(1, Math.min(NEED, n)); if (this.prints >= NEED && this.phase === 'row') { this.phase = 'over'; this.news.push('done'); } }
}
