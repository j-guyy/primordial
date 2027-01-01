import { clamp } from '../core/noise.ts';
import { bed, Ground, PUSH, REEFS, rise, type Swell, WAY } from './dudley.ts';
import { mode } from './mode.ts';

/**
 * Lepidaster's last chapter as rules: one evening it climbs to the top of the reef while the swell grows, and there rises onto the tips of its arms to let its eggs go into the water. Starfish alive today climb and rise so.
 * That Lepidaster did is our guess, and so is every number here. Lengths are cm, times seconds.
 */
export const TOP_REEF = REEFS[0], FOOT = { x: 40, z: 128 };
/** Releases that are needed, how strong a swell must be to sweep away whoever does not lie flat, and how hard the water may pull at one on the tips of its arms. */
export const NEED = 3, SWEEPS = 1.5, TOPPLES = 0.8;
/** One push in three is a great one. An odd number, so that they come from both sides in turn. */
export const SET = [0.9, 1.1, 2.1];
export type DuskWord = 'great' | 'swept' | 'held' | 'top' | 'early' | 'late' | 'sent' | 'toppled' | 'done';

/** The open spot nearest to the middle of the reef's top. */
export function crest(walk: Ground): { x: number; z: number } {
  let best = { x: TOP_REEF.x, z: TOP_REEF.z }, s = -1e9; for (let i = 0; i < 400; i++) { const a = i * 2.4, d = Math.sqrt(i) * 2.2, x = TOP_REEF.x + Math.cos(a) * d, z = TOP_REEF.z + Math.sin(a) * d; let room = 30; for (const c of walk.near(x, z)) room = Math.min(room, Math.hypot(c.x - x, c.z - z) - c.r); const k = Math.min(room, 11) * 3 - d * 0.35 + bed(x, z) * 0.25 - Math.hypot(bed(x + 4, z) - bed(x - 4, z), bed(x, z + 4) - bed(x, z - 4)); if (k > s && rise(x, z) > 0.6) { s = k; best = { x, z }; } } return best;
}

export class Dusk {
  phase: 'climb' | 'stand' | 'over' = 'climb'; readonly top: { x: number; z: number }; /** How dark it is, 0 to 1. */ dark = 0; clock = 0; /** How far it has risen onto the tips of its arms. */ up = 0; sent = 0; /** Seconds for which it lies knocked over. */ down = 0;
  /** What a great swell carries it along, and for how long still. */ tumble = { x: 0, z: 0, left: 0 }; readonly news: DuskWord[] = []; private pushes = 1; private spent = false; private hit = false; private was = 0; private great = false; private swell: Swell; constructor(swell: Swell, walk: Ground) { this.swell = swell; this.top = crest(walk); }
  private get next(): number { return this.phase === 'climb' ? SET[this.pushes % SET.length] : this.sent < NEED - 1 ? 0.9 : 1.35; }
  /** How hard the water pulls now. */ get pull(): number { return Math.abs(this.swell.flow) * this.swell.power; }
  /** Whether the coming push, or the one that runs, is a great one. */ get looms(): boolean { return this.phase === 'climb' && this.great && (this.swell.calm > 0 || this.swell.power > SWEEPS * 0.8); }
  /** The moment to let go: the water is about to run, or has just begun to, and carries the eggs away. */ get now(): boolean { const S = this.swell, c = S.calm; return this.up > 0.8 && !this.spent && (c > 0 ? c < 0.4 * mode.warn : this.pull < TOPPLES && this.runs); }
  /** In the first half of a push. */ private get runs(): boolean { return this.was > 0 && this.was < PUSH * 0.5; }
  get progress(): number { return this.phase === 'climb' ? 0 : clamp(this.sent / NEED); }

  /** `flat` from 0 to 1, `rising` while the key is held, `let` at the moment of pressing the other. `lee` is how open the place is to the swell. */
  update(dt: number, me: { x: number; z: number }, flat: number, rising: boolean, let_: boolean, lee: number): void {
    const S = this.swell, still = S.calm > 0; this.clock += dt; this.dark = Math.min(1, this.dark + dt / 9); this.was = still ? 0 : this.was + dt; this.down = Math.max(0, this.down - dt); if (this.phase === 'over') { S.power += (1 - S.power) * (1 - Math.exp(-dt)); this.up = Math.max(0, this.up - dt / 0.8); return; }
    // The strength of a push is settled while the water rests, so that everything that bends with it does so smoothly.
    if (still && !this.hit) { this.hit = true; this.pushes++; this.spent = false; this.great = this.phase === 'climb' && this.next > SWEEPS; if (this.great) this.news.push('great'); } if (still) S.power += (this.next - S.power) * (1 - Math.exp(-4 * dt)); else if (this.hit && this.was > PUSH * 0.6) this.hit = false;
    const T = this.tumble; T.left = Math.max(0, T.left - dt); if (this.phase === 'climb') {
      this.up = 0; if (T.left <= 0 && this.great && !still && this.pull > SWEEPS) { this.great = false; if (flat > 0.5 || lee < 0.45) this.news.push('held'); else { const s = Math.sign(S.flow), o = Math.hypot(me.x - this.top.x, me.z - this.top.z) || 1; T.x = WAY.x * s * 26 + ((me.x - this.top.x) / o) * 14; T.z = WAY.z * s * 26 + ((me.z - this.top.z) / o) * 14; T.left = 1.3; this.news.push('swept'); } }
      if (T.left <= 0 && Math.hypot(me.x - this.top.x, me.z - this.top.z) < 9) { this.phase = 'stand'; this.great = false; this.news.push('top'); } return;
    }
    const was = this.now; this.up = clamp(this.up + (rising && this.down <= 0 ? dt / 0.95 : -dt / 0.3)); if (let_ && !this.spent && this.down <= 0) { const good = was || this.now; this.spent = true; if (good) { this.sent++; this.news.push('sent'); if (this.sent >= NEED) { this.phase = 'over'; this.news.push('done'); return; } } else this.news.push(still || this.up < 0.8 ? 'early' : 'late'); }
    if (this.up > 0.35 && this.pull > TOPPLES) { this.up = 0; this.down = 1.1; this.news.push('toppled'); }
  }
}
