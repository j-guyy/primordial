import { mode } from './mode.ts';
import { clamp, smooth } from '../core/noise.ts';
import { bed, EDGE, ledge, type Coil, type Coils } from './reef-edge.ts';

/**
 * The day the sky fell, as rules. Beds of volcanic ash lie in the rocks of South China from just this time. That ash weighed ammonoids down until they sank, that it was dark and cold for a while, and
 * everything about the hunt below is our guess.
 */
type P3 = { x: number; y: number; z: number };
/** A column of shells on its way down. `born` counts how many have come, `next` is the time to the next one. */
export interface Fall { x: number; z: number; born: number; next: number; age: number; id: number; /** How close its shark is to finding you, 0 to 1. */ scent: number }
export const WIDE = 92, SHELLS = 26, SINKS = 16, HIGH = 26, /** Seconds inside a falling cloud until the large shark in it has found you. */ HIDDEN = 13;
export type SkyNews = 'boom' | 'fall' | 'scent' | 'found';
export class SkyFall {
  t = 0; readonly falls: Fall[] = []; /** How close the shark is to finding you, 0 to 1. */ scent = 0; private made = 0; private warned = -1; private rand: () => number;
  constructor(rand: () => number = Math.random) { this.rand = rand; }
  /** How dark it is, 0 to 1. */ get dark(): number { return smooth(3, 30, this.t); }
  /** How much more a cut is worth by now. */ get rich(): number { return 1 + Math.max(0, this.t - 75) / 75; }
  reset(): void { this.t = this.scent = this.made = 0; this.falls.length = 0; this.warned = -1; }
  /** The cloud that a place is in, if any. */ inside(p: P3, room = 26): Fall | null { return this.falls.find((f) => f.born > 2 && Math.hypot(f.x - p.x, f.z - p.z) < WIDE + room) ?? null; }
  /** Where the next meal comes down, for the arrow: the cloud that one is in, unless it is time to leave it. */
  goal(p: P3): Fall | null { const here = this.inside(p, 40), rest = this.falls.filter((f) => f !== here || (this.scent < 0.72 && f.age < 38)); return rest.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0] ?? null; }
  private open(me: P3): void {
    const last = this.falls[this.falls.length - 1], from = last?.x ?? me.x, way = from > EDGE * 0.35 ? -1 : from < -EDGE * 0.35 ? 1 : this.rand() < 0.5 ? -1 : 1, x = last ? from + way * (290 + this.rand() * 70) : me.x + way * 210, z = ledge(x, -200) + 46; this.falls.push({ x, z, born: 0, next: 0, age: 0, id: this.made++, scent: 0 });
  }
  /** `hunted` says that the shark is after the player already. */
  update(dt: number, me: P3 & { dash: boolean; bit: boolean }, coils: Coils, hunted: boolean, tell: (n: SkyNews, at?: P3) => void): void {
    const before = this.t; this.t += dt; if (before < 1 && this.t >= 1) tell('boom'); if (this.t < 7) return;
    const F = this.falls, last = F[F.length - 1]; if (!last || (F.length < 2 && (last.age > 24 || this.scent > 0.55))) { this.open(me); tell('fall', { ...F[F.length - 1], y: -60 }); }
    for (let i = F.length - 1; i >= 0; i--) { const f = F[i]; f.age += dt; if (f.born < SHELLS && (f.next -= dt) <= 0) { f.next = f.born < 11 ? 0.25 : 0.75 + this.rand() * 0.5; if (coils.drop(f, HIGH - (f.born < 11 ? 190 * this.rand() : 0))) f.born++; } if (f.age > 12 && f.born >= SHELLS && !coils.list.some((c) => c.fall === f && c.state !== 'gone' && c.state !== 'lying')) F.splice(i, 1); }
    // Each cloud has its own shark to fear, so getting over to the next one starts afresh. Blood and haste draw it sooner, and in every later cloud it is quicker.
    const here = this.inside(me); for (const f of F) { const calm = f.id === 0 && this.t < 22; f.scent = clamp(f.scent + (f === here && !calm ? ((dt / HIDDEN) * (me.dash ? 1.4 : 1) + (me.bit ? 0.11 : 0)) * (1 + 0.15 * Math.min(4, f.id)) * mode.sight ** 0.5 : -dt / 30)); } const was = this.scent; this.scent = here?.scent ?? Math.max(0, was - dt / 3);
    if (here && this.scent > 0.55 && this.warned !== here.id) { this.warned = here.id; tell('scent'); } if (here && this.scent >= 1 && !hunted) { here.scent = 0.5; tell('found'); }
  }
}
/** One more shell sinks in a cloud, turning slowly. */
export function sink(c: Coil, f: Fall, y: number, r: () => number): void { const a = r() * 6.283, d = Math.sqrt(r()) * WIDE, x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d; Object.assign(c, { x, z, y: Math.max(y, bed(x, z) + 30), yaw: r() * 6.283, state: 'fall', left: 0, vx: (r() - 0.5) * 8, vy: -SINKS * (0.8 + r() * 0.45), vz: (r() - 0.5) * 8, turn: (r() < 0.5 ? -1 : 1) * (0.35 + r() * 0.4), tilt: 0.3, band: -1, fall: f, size: 12 + r() * 4 }); }
