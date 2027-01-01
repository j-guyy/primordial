import { clamp, fbm, lerp, smooth } from '../core/noise.ts';
import { mode } from './mode.ts';
import { AIRLESS, NEST, type Body, type Taster, type Wish } from './taster.ts';
import type { Flat } from './mat.ts';

/**
 * The last chapter of Ikaria: a storm has buried a whole sea floor, and under the new sand lies more food than ever. Everything that rots uses up the oxygen round it, so the sand turns black from every body it has fed on,
 * and from the side where the storm dropped most. It has to choose how far to go before it turns for the thin edge. That the worms scavenged is a likely reading of the fossils. This feast is our guess. No graphics here.
 */
export const EDGE_AT = 15.5, /** How many bodies it has to feed on. */ NEED = 5;
export class Feast {
  phase: 'feed' | 'out' | 'over' = 'feed'; t = 0; eaten = 0; gone = false; tries = 0; readonly news: string[] = []; readonly bodies: Body[] = []; /** From which side the sand comes. */ side = 0.7; private told = new Set<string>(); private out = 0;
  begin(R: Taster): void { if (this.phase !== 'feed') return; this.t = this.eaten = this.out = 0; this.tries++; this.bodies.length = 0; for (const [ring, n, d] of [[0, 3, 3.6], [1, 5, 7.3], [2, 6, 10.9]]) for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + ring * 0.7 + 0.35 * Math.sin(i * 5 + ring), r = 0.55 + 0.25 * ((i * 7 + ring * 3) % 4) / 3, full = 1.5 + r; this.bodies.push({ x: NEST.x + Math.sin(a) * d, z: NEST.z + Math.cos(a) * d, r, left: full, full, seed: (i * 0.37 + ring * 0.21) % 1, stale: false, t: -1, mine: false }); } R.bodies.length = 0; R.bodies.push(...this.bodies); Object.assign(R.me, { x: NEST.x, z: NEST.z, air: 1, speed: 0, stuck: 0, tumble: 0, bare: 0 }); R.trail.length = 0; R.trail.push({ x: NEST.x, z: NEST.z }); }
  /** How thick the new sand is: thin all round the rim, and more of it all the time. */
  sand(x: number, z: number): number { const d = Math.hypot(x - NEST.x, z - NEST.z), s = (x - NEST.x) * Math.sin(this.side) + (z - NEST.z) * Math.cos(this.side); return clamp(0.5 + 0.25 * (fbm(x / 4 + 60, z / 4 + 60, 2, 5) - 0.5) + 0.018 * s, 0.05, 1) * smooth(EDGE_AT + 2.5, EDGE_AT - 2.5, d); }
  /** How black the sand is here: 1 has no oxygen left at all. */
  black(x: number, z: number): number { const s = (x - NEST.x) * Math.sin(this.side) + (z - NEST.z) * Math.cos(this.side), rough = (fbm(x / 1.9 + 20, z / 1.9 + 20, 2, 15) - 0.5) * 2.4; let k = smooth(-0.6, 0.6, s - (19 - this.t * 0.27) + rough); for (const b of this.bodies) if (b.mine) k = Math.max(k, smooth(0.5, -0.5, Math.hypot(b.x - x, b.z - z) - Math.min(4.2, -0.5 + 0.24 * b.t) + rough * 0.5)); return k; }
  get smells(): { x: number; z: number; k: number }[] { return this.phase === 'feed' ? this.bodies.filter((b) => b.left > 0).map((b) => ({ x: b.x, z: b.z, k: 0.8 })) : []; }
  /** The nearest way out that has not turned black. */ exit(m: Flat): Flat { let best = { x: NEST.x, z: NEST.z + EDGE_AT + 1 }, top = 1e9; for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283, p = { x: NEST.x + Math.sin(a) * (EDGE_AT + 0.8), z: NEST.z + Math.cos(a) * (EDGE_AT + 0.8) }; let s = Math.hypot(p.x - m.x, p.z - m.z); for (let k = 1; k <= 5; k++) s += 5 * this.black(lerp(m.x, p.x, k / 5), lerp(m.z, p.z, k / 5)); if (s < top) { top = s; best = p; } } return best; }
  get progress(): number { return this.phase === 'over' ? 1 : 0.8 * clamp(this.eaten / NEED) + (this.phase === 'out' ? 0.2 : 0); }
  private once(n: string): void { if (!this.told.has(n)) { this.told.add(n); this.news.push(n); } }
  update(dt: number, _o: Wish, R: Taster): void {
    const m = R.me; this.t += dt; if (this.phase === 'over') return; if (this.phase === 'out') { if ((this.out += dt) > 1.5) { this.phase = 'over'; this.news.push('done'); } return; } for (const b of this.bodies) if (!b.mine) b.t = 0;
    const k = this.black(m.x, m.z), d = Math.hypot(m.x - NEST.x, m.z - NEST.z), b = this.bodies.find((q) => q.left > 0 && Math.hypot(q.x - m.x, q.z - m.z) < q.r); m.eating = Math.max(0, m.eating - dt * 2.5); m.air = clamp(m.air + (k > 0.5 ? -0.14 * mode.air : this.sand(m.x, m.z) > AIRLESS ? -0.03 : 0.2) * dt); if (k > 0.5) this.once('black');
    if (b) { b.left -= 0.85 * dt; m.eating = 1; if (!b.mine) { b.mine = true; b.t = 0; } if (b.left <= 0) { this.eaten++; this.news.push(`body:${this.eaten}`); if (this.eaten === NEED) this.news.push('enough'); } }
    if (m.air <= 0) { this.news.push('lost'); this.gone = true; return; } if (d > EDGE_AT) { if (this.eaten >= NEED) { this.phase = 'out'; this.news.push('out'); } else { this.once('early'); m.x = NEST.x + ((m.x - NEST.x) / d) * EDGE_AT; m.z = NEST.z + ((m.z - NEST.z) / d) * EDGE_AT; } }
  }
}
