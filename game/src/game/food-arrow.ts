import { wrapAngle } from '../core/noise.ts';

export interface Point { x: number; y: number; z: number }
/** What the arrow shows: the way in the world, whether the goal hangs above (1) or below (-1) the animal, and whether it is straight up or down, where a way round means nothing. */
export interface Shown { way: number; lift: -1 | 0 | 1; sheer: boolean }
/** Where the player is, how long it is, and how high the floor lies below a point. */
export interface Me extends Point { length: number }

/** Seconds between two looks for the nearest food, and how long food must be out of the picture before the arrow comes back. */
const LOOK = 0.2, WAIT = 0.5;

/** Above, below, or level. Two that both keep to the floor are level, whatever the slope between them; far away, a small difference does not matter yet. */
export function lift(me: Me, to: Point, floor: (x: number, z: number) => number, was = 0): -1 | 0 | 1 {
  const L = me.length, up = to.y - me.y, flat = Math.hypot(to.x - me.x, to.z - me.z); if (me.y - floor(me.x, me.z) < L * 0.6 && to.y - floor(to.x, to.z) < L * 0.6) return 0;
  const least = Math.max(L, flat * 0.15) * (was === Math.sign(up) ? 0.75 : 1); // once said, it holds a little longer, so that it does not flicker
  return Math.abs(up) < least ? 0 : up > 0 ? 1 : -1;
}

/** The arrow to the nearest food or to the next place to go: steady while prey darts about, and quiet while the goal is plain to see. */
export class FoodArrow {
  private left = 0; private goal: Point | null = null; private hid = 1e9; private shown: Shown | null = null; private last: Point = { x: 0, y: 0, z: 0 };

  /** `find` looks for the goal and is not asked in every frame. `far` is how many lengths away a goal in the picture still gets an arrow. */
  update(dt: number, me: Me, find: (() => Point | null) | null, seen: (p: Point) => boolean, floor: (x: number, z: number) => number, far = Infinity): Shown | null {
    if (Math.hypot(me.x - this.last.x, me.z - this.last.z) > me.length * 5) { this.left = 0; this.shown = null; this.hid = 1e9; } this.last = { x: me.x, y: me.y, z: me.z }; // put down somewhere else
    if (!find) { this.goal = null; this.left = 0; } else if ((this.left -= dt) <= 0) { this.left = LOOK; this.goal = find(); }
    const g = this.goal, flat = g ? Math.hypot(g.x - me.x, g.z - me.z) : 0, up = g ? lift(me, g, floor, this.shown?.lift) : 0;
    const wanted = !!g && (!seen(g) || flat > me.length * far || (up !== 0 && Math.hypot(flat, g.y - me.y) > me.length * 3));
    if (!g || !wanted) { this.hid = g || !find ? 0 : this.hid + dt; this.shown = null; return null; }
    if (!this.shown && this.hid < WAIT) { this.hid += dt; return null; } this.hid = 0;
    const way = Math.atan2(g.x - me.x, g.z - me.z), before = this.shown?.way ?? way;
    return (this.shown = { way: before + wrapAngle(way - before) * (1 - Math.exp(-9 * dt)), lift: up, sheer: up !== 0 && flat < Math.abs(g.y - me.y) * 0.4 });
  }
}
