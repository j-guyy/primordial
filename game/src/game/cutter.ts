import { clamp, wrapAngle } from '../core/noise.ts';
import { Swimmer, type Fins } from '../creature/swimmer.ts';
import type { Limit } from '../creature/walker.ts';
import type { Life } from './life.ts';
import { CUTTER_FULL, GREAT, HALF, mark, PUP, reach, Saw, type Coil, type Coils, type Prey } from './reef-edge.ts';
import type { Flick, Ribbons } from './reef-pup.ts';

/** Centimetres. Relatives that are known whole were built like tunas and mackerel sharks: made to keep going. How fast it was is our guess. */
export const CUTTER_FINS: Fins = { cruise: 98, dash: 182, turn: 2.35, climb: 62, keel: 9, ceiling: 250, dashTime: 2.8, rest: 5, bulk: { front: 66, back: 54, wide: 9, tall: 13 } };
/** The share of its easy pace that it keeps by itself when nobody steers. It has no way of standing still. */
export const GLIDE = 0.5;
export interface Order { x: number; z: number; up: number; dash: boolean; /** The key for the jaws has just gone down. */ cut: boolean }
export interface Bite { what: 'clean' | 'bump' | 'empty' | 'lapsed'; coil?: Coil; /** A conodont, for a pup. */ small?: Flick; worth?: number }

/** Sinohelicoprion as rules: always on the move, and feeding only in passing. Used by the game and by the test player alike. */
export class Cutter {
  readonly body: Swimmer; readonly saw = new Saw(); readonly life: Life; readonly coils: Coils; readonly ribbons: Ribbons; private ground: { height(x: number, z: number): number }; /** Cut loose from the key, it still shoots forward for this long. */ private burst = 0; /** Each cut is worth more the longer the last chapter takes, so that nobody is held up in it. */ rich = 1;
  constructor(life: Life, body: Swimmer, coils: Coils, ribbons: Ribbons, ground: { height(x: number, z: number): number }) { this.life = life; this.body = body; this.coils = coils; this.ribbons = ribbons; this.ground = ground; }
  get mouth(): { x: number; y: number; z: number } { const q = this.body, L = this.life.length, c = Math.cos(q.pitch), p = q.position; return { x: p.x + Math.sin(q.yaw) * L * 0.44 * c, y: p.y + Math.sin(q.pitch) * L * 0.44 - L * 0.02, z: p.z + Math.cos(q.yaw) * L * 0.44 * c }; }
  /** What a bite would go for now. */
  get aim(): Prey | null { return mark<Prey>(this.life.stage === PUP ? this.ribbons.list : this.coils.list, this.mouth, this.body.yaw, reach(this.life.length)); }
  update(dt: number, o: Order, limit: Limit, others: ArrayLike<number>[] = []): Bite | null {
    const q = this.body, p = q.position, L = this.life.length, S = this.saw, lapsed = S.update(dt); let out: Bite | null = lapsed ? { what: 'lapsed' } : null; q.size = L / CUTTER_FULL; q.pace = S.flow;
    const push = Math.hypot(o.x, o.z), go = push > 0.05 ? { x: o.x, z: o.z } : { x: Math.sin(q.yaw) * GLIDE, z: Math.cos(q.yaw) * GLIDE }, least = push > 0.05 && push < GLIDE ? GLIDE / push : 1; q.update(dt, { x: go.x * least, z: go.z * least, up: o.up, dash: o.dash && push > 0.05 }, limit, others);
    // Among shells that sink it keeps level with the one ahead by itself, so that the player only has to steer.
    if (this.life.stage === GREAT && Math.abs(o.up) < 0.5) { const m = this.mouth, t = mark(this.coils.list, m, q.yaw, 210); if (t) p.y = Math.max(this.ground.height(p.x, p.z) + L * 0.1, p.y + clamp((t.y - m.y) * 2.2, -62, 62) * dt); }
    if (o.cut && S.press(this.aim)) this.burst = 0.16; this.burst = Math.max(0, this.burst - dt); if (S.open <= 0) return out;
    // The last bit is a jerk towards what it is after, and straight ahead if there is nothing.
    const m = this.mouth, t = S.at, v = (L * 1.5 + 50) * dt; if (t && t.state !== 'gone') { const dx = t.x - m.x, dy = t.y - m.y, dz = t.z - m.z, d = Math.hypot(dx, dy, dz) + 0.01, k = Math.min(d, v) / d; p.x += dx * k; p.y = Math.max(this.ground.height(p.x, p.z) + L * 0.1, p.y + dy * k); p.z += dz * k; q.yaw += clamp(wrapAngle(Math.atan2(dx, dz) - q.yaw) * 7, -4, 4) * dt; } else if (this.burst > 0) { p.x += Math.sin(q.yaw) * v * 0.6; p.z += Math.cos(q.yaw) * v * 0.6; }
    const n = this.mouth; if (this.life.stage === PUP) { const f = this.ribbons.list.find((c) => c.state !== 'gone' && Math.hypot(c.x - n.x, c.y - n.y, c.z - n.z) < 8.5); if (!f) return S.open - dt <= 0 ? { what: 'empty' } : out; S.clean(false); this.life.eat(1); this.ribbons.take(f); return { what: 'clean', small: f, worth: 1 }; }
    const hit = this.coils.list.find((c) => c.state !== 'gone' && c.state !== 'lying' && Math.hypot(c.x - n.x, c.y - n.y, c.z - n.z) < c.size * 0.55 + L * 0.05 + 3); if (hit) return this.meet(hit); return S.open - dt <= 0 ? { what: 'empty' } : out;
  }
  private meet(c: Coil): Bite {
    const { saw: S, body: q } = this; if (this.coils.strike(c, q.position) === 'clean') { const worth = S.clean(this.life.stage > HALF, this.life.stage === GREAT) * this.rich; this.life.eat(worth); q.stamina = Math.min(1, q.stamina + 0.22); return { what: 'clean', coil: c, worth }; } S.bump(); q.speed *= 0.35; return { what: 'bump', coil: c };
  }
}
