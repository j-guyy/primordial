import { clamp, damp, fbm, lerp, noise2, smooth } from '../core/noise.ts';
import type { Hand, Raker } from './raker.ts';

/**
 * The last chapter of Kimberella: a storm has buried the grown one, and it climbs out. Seen from the side, in cm: `u` across and `y` up from where it lay. Straight up the sand slides back, so it climbs at a slant and
 * changes sides. Grains trickle down where the sand is loose. Waves press from above, and it has to stop under its cape until they are past. Only young ones are known to have climbed like this: the rest is our guess. No graphics here.
 */
export const WIDE = 86, /** How high the sand lies on top of it at the start, and how much more comes down each second on the thin side and on the thick one. */ COVER = 50, RISE = [0.06, 0.42];
/** Sheets of mud that it can't get through, each with one gap. */ export const SHEETS: { y: number; gap: number; wide: number }[] = [{ y: 15, gap: 15, wide: 15 }, { y: 30, gap: -15, wide: 14 }, { y: 44, gap: 9, wide: 14 }];
/** Where a new try starts. */ export const LEDGES = [0, 18, 33];
/** How loose the sand is, 0 to 1. */
export const loose = (u: number, y: number): number => clamp(smooth(0.3, 0.7, fbm((u + 400) / 17, (y + 400) / 24, 2, 61)) * 0.85 + 0.25 * noise2(u / 5 + 90, y / 5 + 90, 7));
/** Which side of a sheet is open here: true where it is closed. */ export const shut = (u: number, y: number): boolean => SHEETS.some((s) => Math.abs(y - s.y - 1.6 * Math.sin(u / 13 + s.y)) < 1.5 && Math.abs(u - s.gap) > s.wide * 0.5);
export const PRESS = 1.5, TELL = 1.5;

export class Climb {
  phase: 'wake' | 'climb' | 'out' | 'over' = 'wake'; u = 0; y = 0; /** Which way it heads: 0 is straight up, to the right is more. */ way = 0.8; speed = 0; air = 1; t = 0; tries = 0; mark = 0; /** The next wave: seconds to it, and how hard it presses now. */ wave = 7; weight = 0; cape = 0; /** Sand sliding back over it. */ slip = 0; hurt = 0; gone = false; readonly news: string[] = []; /** The way it came. */ readonly trail: [number, number][] = []; private grown = 0; private told = new Set<string>(); private hit = false; private drop = 0;
  begin(_R: Raker): void { if (this.phase === 'over' || this.phase === 'out') return; const y = LEDGES[this.mark], s = SHEETS[this.mark - 1]; this.phase = this.tries ? 'climb' : 'wake'; this.y = y; this.u = s ? s.gap : 0; this.way = this.u > 0 ? -0.8 : 0.8; this.speed = this.slip = this.weight = this.cape = this.t = 0; this.air = 1; this.wave = 7; this.hurt = 0; this.tries++; this.trail.length = 0; this.trail.push([this.u, this.y]); }
  /** How high the sand lies here now. The storm drops more of it on the left. */ top(u: number): number { return COVER + this.grown * lerp(RISE[1], RISE[0], clamp(u / (WIDE * 1.2) + 0.5)) + 2.4 * Math.sin(u / 15 + 1) + Math.sin(u / 5.2); }
  /** How much sand has come down since this try began. */ get lid(): number { return this.grown; }
  get progress(): number { return this.phase === 'over' ? 1 : clamp(this.y / Math.max(1, this.top(this.u))) * 0.96; }
  private once(n: string): void { if (!this.told.has(n)) { this.told.add(n); this.news.push(n); } }
  /** It moves only where nothing is in the way. */ private step(du: number, dy: number): void { if (!shut(this.u + du, this.y + dy)) { this.u += du; this.y += dy; } else { this.once('sheet'); if (!shut(this.u + du, this.y)) this.u += du; } this.u = clamp(this.u, -WIDE + 12, WIDE - 12); this.y = Math.max(0, this.y); }
  update(dt: number, o: Hand, R: Raker): void {
    const m = R.me; this.t += dt; this.hurt = Math.max(0, this.hurt - dt); m.phase += dt * 2; if (this.phase === 'over') return; if (this.phase === 'out') { if (this.t > 1.6) { this.phase = 'over'; this.news.push('done'); } return; } if (this.phase === 'wake') { if (this.t > 2) { this.phase = 'climb'; this.news.push('climb'); } return; }
    this.grown = Math.min(50, this.grown + dt); const hold = o.hold && !m.puffed; this.cape = damp(this.cape, hold ? 1 : 0, 12, dt); m.breath = clamp(m.breath + (hold ? -0.26 : 0.34) * dt); if (m.breath <= 0) m.puffed = true; if (m.breath > 0.3) m.puffed = false; const before = this.wave; this.wave -= dt; if (this.wave < TELL && before >= TELL) this.news.push('tremor');
    this.weight = this.wave < 0 && this.wave > -PRESS ? Math.sin((-this.wave / PRESS) * Math.PI) : 0; if (this.weight > 0.35 && !this.hit) { this.hit = true; if (this.cape > 0.5) this.news.push('withstood'); else { this.air -= 0.17; this.hurt = 1; this.drop = 1; this.news.push('pressed'); } } if (this.wave < -PRESS) { this.wave = 5.5 + 2.5 * noise2(this.t, 3, 5); this.hit = false; }
    if (this.drop > 0) { this.drop -= dt * 2; this.step(0, -7 * dt); }
    // Left and right turn it. Straight up, the sand it loosens runs back over it.
    const up = clamp(o.z ** 2 + o.x ** 2), turn = clamp(o.side, -1, 1); this.way = clamp(this.way + turn * 2.4 * dt, -1.35, 1.35); const steep = smooth(0.62, 0.3, Math.abs(this.way)); this.slip = damp(this.slip, steep, 3, dt); if (steep > 0.6 && this.speed > 1) this.once('steep'); const l = loose(this.u, this.y), want = up > 0.05 && this.cape < 0.4 && this.weight <= 0 ? lerp(1.8, 5, l) * (1 - 0.72 * this.slip) : 0; if (l < 0.2 && want > 0) this.once('hard'); this.speed = damp(this.speed, want, 5, dt); this.step(Math.sin(this.way) * this.speed * dt, Math.cos(this.way) * this.speed * dt);
    const q = this.trail[this.trail.length - 1]; if (Math.hypot(q[0] - this.u, q[1] - this.y) > 1.2) this.trail.push([this.u, this.y]); this.air = clamp(this.air - dt / (62 * mode2()) - (want > 0 && l < 0.2 ? dt / 90 : 0)); while (this.mark < LEDGES.length - 1 && this.y > LEDGES[this.mark + 1]) { this.mark++; this.air = Math.min(1, this.air + 0.3); this.news.push('ledge'); }
    if (this.air <= 0) { this.news.push('lost'); this.gone = true; this.phase = 'wake'; this.t = -99; return; } if (this.y > this.top(this.u) - 1.5) { this.phase = 'out'; this.t = 0; this.news.push('out'); }
  }
}
import { mode } from './mode.ts';
/** How much longer the air lasts where the sea is easier. */ const mode2 = (): number => 1 / mode.air;
