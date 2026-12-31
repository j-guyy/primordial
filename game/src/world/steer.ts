import { Follow, swing } from '../core/motion.ts';
import { clamp, damp, wrapAngle } from '../core/noise.ts';
import type { Solids } from './solid.ts';

/**
 * How the small neighbours carry out what they have in mind: they swing into a turn, curve round what is in their way before they touch it, and glide up
 * and down. Nothing here decides where an animal wants to go. No graphics.
 */
export interface Steered {
  x: number; y: number; z: number; yaw: number; length: number; speed: number; timer: number;
  /** How fast it turns by its own will, how fast others make it turn, and which way it pointed when it last steered. */ spin: number; veer: number; faced: number; /** 1 while it makes room for somebody, and then less and less for a second or two. */ shy: number;
  /** How hard it curves round something solid, to the right if positive. */ dodge: number; /** Its speed upwards. */ rise: number; /** How far along it is in its rhythm of push and glide. */ stroke: number;
  /** Seconds for which somebody else has told it to hold still, and what its timer said when it was last looked at. */ lull: number; due: number;
}
/** An animal at rest that has only just turned up. */
export const fresh = () => ({ spin: 0, veer: 0, faced: NaN, shy: 0, dodge: 0, rise: 0, lull: 0, due: Infinity });
export const settleDown = (t: Steered): void => { Object.assign(t, fresh()); };

/** The larger, the slower it can be turned: 1 for one about 4 units long. */
export const agile = (length: number, usual = 4): number => clamp((usual / length) ** 0.4, 0.3, 1.15);

/**
 * Swings it towards a heading with at most `most` radians a second. What eased it round a neighbour since the last time (`Apart` turns it directly)
 * is taken back and carried out as part of the same swing, and while it goes round somebody its own aim has to wait, so the two do not fight.
 * `yields` is how much of its turning it gives to neighbours. Returns how far it still has to turn.
 */
export function steer(t: Steered, goal: number, most: number, dt: number, quick = 6, yields = 0.6): number {
  if (Number.isNaN(t.faced)) t.faced = t.yaw; const by = clamp(wrapAngle(t.yaw - t.faced) / Math.max(dt, 1e-3), -most * yields, most * yields); t.yaw = t.faced; const way = clamp(by + t.dodge * most, -most, most); t.veer = damp(t.veer, way, way * t.veer < 0 ? 2.5 : Math.abs(way) > Math.abs(t.veer) ? 6 : 3, dt); t.shy = Math.max(t.shy - dt * 0.7, clamp(Math.abs(way) / most * 2)); // it gives way soon, then goes straight on for a moment, and only then comes back to its course
  // Nearly straight behind it, it goes on turning the way it has begun.
  let off = wrapAngle(goal - t.yaw); if (Math.abs(off) > 2.4 && Math.abs(t.spin) > 0.05 && off * t.spin < 0) off -= Math.sign(off) * Math.PI * 2;
  if (Math.abs(off) < 0.04) off = 0; t.spin = swing(t.spin, off, most * (1 - 0.92 * clamp(t.shy * 1.5)), most * quick, dt); t.yaw = t.faced = t.yaw + (t.spin + t.veer) * dt; return Math.min(Math.PI, Math.abs(off));
}

/** Looks ahead for something solid in its way. Once it has begun to go round one side it stays with that side until its way is clear. */
export function look(solids: Solids, t: Steered): void {
  const s = Math.sin(t.yaw), c = Math.cos(t.yaw), L = t.length, far = L * 0.6 + t.speed * 0.8 + 1; let near = far, side = 0;
  for (const l of solids.near({ x: t.x + s * far * 0.5, y: t.y, z: t.z + c * far * 0.5 }, far * 0.5 + L * 0.25)) for (let i = 0; i < l.length; i += 4) {
    const r = l[i + 3]; if (Math.abs(l[i + 1] - t.y) > r + L * 0.16) continue; const x = l[i] - t.x, z = l[i + 2] - t.z, on = x * s + z * c - r, off = x * c - z * s; if (on + r < 0 || on > near || Math.abs(off) > r + L * 0.22 + 0.2) continue; near = Math.max(0, on); side = off;
  }
  t.dodge = near >= far ? 0 : (t.dodge ? Math.sign(t.dodge) : side > 0 ? -1 : 1) * (0.35 + 0.65 * (1 - near / far));
}

const spring = new Follow();
/** Glides up or down to a height, never more steeply than it swims. Returns how steeply it points up. */
export function climb(t: Steered, want: number, least: number, quick: number, dt: number): number {
  const most = t.speed * 0.7 + t.length * 0.8; spring.at = t.y; spring.speed = t.rise; t.y = spring.to(t.y + clamp(want - t.y, -most, most), quick, dt); t.rise = spring.speed; if (t.y < least) { t.y = least; t.rise = Math.max(0, t.rise); }
  return clamp(Math.atan2(t.rise, t.speed + t.length * 0.7), -0.5, 0.5);
}

/** Whether somebody else has set its timer ahead since it was last looked at: then it only drifts until that is over, as it does near a player who has just begun. */
export function told(t: Steered, dt: number): boolean { if (t.timer > t.due + 0.01) t.lull = t.timer; t.lull = Math.max(0, t.lull - dt); return t.lull > 0; }
/** Speed is gathered over a moment, and lost as a glide. */
export const press = (speed: number, want: number, gather: number, glide: number, dt: number): number => damp(speed, want, want > speed ? gather : glide, dt);
