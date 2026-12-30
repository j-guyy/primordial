import { noticeRange, type Hunter, type Prey } from './hunter.ts';

/** How far a walking hunter can tell that there is something to eat, before it sees it. Our guess. */
export const SCENT = 48;
/** How often it has its mind on the player, and how long it then waits before it settles for somebody else, in seconds. They keep a sea full of other prey from being a safe one. */
export const KEEN = 0.7, PATIENCE = 40;

/**
 * Hunger of a walking hunter. It decides whether it goes for the player or for somebody else, holds on to what it catches, and is in no hurry
 * once it has eaten. How it hunts is in `Hunter`. No graphics here.
 */
export class Appetite<T extends { x: number; z: number; length: number }> {
  /** Whom it is after, if that is not the player. */ after: T | null = null; /** What it is eating, and for how much longer. */ meal: T | null = null; eat = 0;
  /** Seconds until it is hungry again. */ full: number; /** True from when it turns to another animal until it roams again, also if that one is gone by then. */ other = false; caught = 0;
  /** Whether it would rather have the player. Then it leaves the others alone for a while, in case the player comes by. */ private keen: boolean; private went = false; private look = 0; private rand: () => number;
  constructor(rand: () => number = Math.random) { this.rand = rand; this.full = rand() * 10; this.keen = rand() < KEEN; }
  /** Lets go of everything, as when it is put down somewhere else. Returns what it was eating. */
  reset(): T | null { const had = this.meal; this.after = this.meal = null; this.other = false; this.eat = 0; return had; }

  /** Whom its mind should look at now. `find` gives the closest one that it could eat, and `as` says how that one looks to a hunter. All of it in the hunter's own measure. */
  aim(dt: number, mind: Hunter, self: { x: number; z: number }, player: Prey, find: () => T | null, there: (t: T) => boolean, as: (t: T) => Prey): Prey {
    this.full -= dt; this.look -= dt; if (this.after && !there(this.after)) this.after = null;
    if (this.after && mind.mood === 'rest') { this.after = null; this.keen = this.rand() < KEEN; this.full = Math.max(this.full, 3 + this.rand() * 5); } // it gave up on that one
    if (this.full > 0) this.went = false;
    if (mind.mood === 'roam') {
      // With its mind on the player it comes that way, but not straight at it.
      if (this.keen && this.full <= 0 && !this.went && !this.meal && player.wanted && !player.hidden && Math.hypot(player.x - self.x, player.z - self.z) < SCENT * 3) { this.went = true; const a = this.rand() * 6.283, r = 6 + this.rand() * 10; mind.seek(player.x + Math.cos(a) * r, player.z + Math.sin(a) * r); }
      if (this.look <= 0) {
        this.look = 0.5; this.after = null; const sees = player.wanted && !player.hidden && Math.hypot(player.x - self.x, player.z - self.z) < noticeRange(player);
        // With both in sight it goes now for the player and now for somebody else.
        if (this.full <= (this.keen ? -PATIENCE : 0) && !this.meal && !(sees && this.keen)) this.after = find();
      }
      this.other = !!this.after; if (this.after) { const p = as(this.after); mind.seek(p.x, p.z); }
    }
    if (this.after) return as(this.after);
    return this.other || this.meal || this.full > 0 ? { ...player, wanted: false } : player;
  }
  /** It comes to have a look at the player, and leaves the others alone meanwhile. */
  lure(mind: Hunter, x: number, z: number): void { if (this.meal || mind.mood !== 'roam') return; this.after = null; this.other = false; this.keen = this.went = true; this.full = 0; mind.seek(x, z); }
  /** Its bite closed on the one it was after. */
  bite(mind: Hunter): T | null { const t = this.after; if (!t) return null; this.meal = t; this.after = null; this.eat = 4.5; this.caught++; mind.feed(5); return t; }
  /** The prey has shut itself up, and it finds no way in. */
  foil(mind: Hunter): void { this.after = null; this.full = 5 + this.rand() * 6; this.keen = this.rand() < KEEN; mind.feed(1.6); }
  /** How much of the meal is left to see. */
  get left(): number { return Math.min(1, Math.max(0.05, this.eat / 2)); }
  /** Returns the meal at the moment it is gone. */
  chew(dt: number): T | null { if (!this.meal || (this.eat -= dt) > 0) return null; const t = this.meal; this.meal = null; this.full = 6 + this.rand() * 8; this.keen = this.rand() < KEEN; return t; }
}
