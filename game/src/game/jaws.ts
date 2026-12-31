import { clamp, damp, lerp } from '../core/noise.ts';
import type { Stage } from './life.ts';
import { mode } from './mode.ts';

/**
 * How Megamastax hunts: a short rush in a straight line, a grip with long fangs, and then a fight with whatever hangs on them. Its fangs
 * suit holding soft, slippery prey, which is known from its skull; how it hunted, and every number here, is our guess. Lengths are cm, times seconds.
 */
export const MEGAMASTAX_STAGES: Stage[] = [{ name: 'Young', length: 25, food: 14 }, { name: 'Half grown', length: 50, food: 12 }, { name: 'Nearly grown', length: 80, food: 16 }, { name: 'Full grown', length: 100, food: 3 }, { name: 'Master of the channel', length: 105, food: 0 }];
export const MEGA_FULL = 105;
/** Prey up to this share of its own length goes down in one gulp. Anything longer has to be held. */
export const GULP = 0.24;
/** How long the largest size can go without food, and what a meal of this length gives back. */
export const STARVE = 95; export const feeds = (length: number): number => clamp(length / 42, 0.12, 0.8);
/** How many ordinary meals prey of this length counts for. */
export const worth = (prey: number): number => (prey < 10 ? 1 : prey < 25 ? 2 : 4);

/** The rush. It winds up for a moment, and can hardly turn once it is under way. */
export class Strike {
  left = 0; wind = 0; rest = 0; private long = 1;
  get on(): boolean { return this.left > 0; } get busy(): boolean { return this.left > 0 || this.wind > 0; }
  /** Speed in cm/s for a fish of this length. */ static speed(length: number): number { return 205 * Math.sqrt(length / MEGA_FULL); }
  begin(length: number): boolean { if (this.busy || this.rest > 0) return false; this.wind = 0.16; this.long = (length * 1.55) / Strike.speed(length); return true; }
  /** True at the moment it shoots forward. */
  update(dt: number): boolean { this.rest = Math.max(0, this.rest - dt); if (this.wind > 0) { this.wind -= dt; if (this.wind <= 0) { this.wind = 0; this.left = this.long; return true; } return false; } if (this.left > 0 && (this.left -= dt) <= 0) this.stop(0.9); return false; }
  stop(rest: number): void { this.left = this.wind = 0; this.rest = rest; }
}

/** What the one that hangs on its teeth is doing: lying still for a moment, twitching just before it pulls, or pulling. */
export type Phase = 'rest' | 'tell' | 'surge';
/** 'steady' is easy to read; 'quick' has short pauses; 'false' sometimes twitches without pulling. */
export type Temper = 'steady' | 'quick' | 'false';
class Rhythm {
  phase: Phase = 'rest'; timer = 1.1; /** Seconds since this phase began. */ since = 0; private temper: Temper; private rand: () => number; constructor(temper: Temper, rand: () => number) { this.temper = temper; this.rand = rand; }
  /** Tells what has just begun, if anything. */
  update(dt: number): Phase | null {
    this.since += dt; if ((this.timer -= dt) > 0) return null; this.since = 0; const r = this.rand, q = this.temper === 'quick' ? 0.62 : 1;
    if (this.phase === 'rest') { this.phase = 'tell'; this.timer = 0.36 * mode.warn; } else if (this.phase === 'tell' && !(this.temper === 'false' && r() < 0.35)) { this.phase = 'surge'; this.timer = lerp(0.75, 1.25, r()) * (this.temper === 'quick' ? 0.8 : 1); } else { this.phase = 'rest'; this.timer = lerp(1.1, 1.9, r()) * q; } return this.phase;
  }
}
/** How hard a pull has become after this many seconds: from nothing to its full force. Whoever lets go when the pull is felt loses little, and whoever hangs on loses nearly all. */
export const strain = (since: number): number => clamp(since / 0.5);
/** Holding on to prey: give way while it pulls, and work it down until then. Pulling against it tears it loose. */
export class Hold {
  grip = 1; down = 0; /** Seconds since the bite. */ time = 0; readonly rhythm: Rhythm; private weight: number;
  /** `share`: the length of the prey as a share of the fish's own. */
  constructor(share: number, temper: Temper = 'steady', rand: () => number = Math.random) { this.weight = clamp(share, 0.1, 1); this.rhythm = new Rhythm(temper, rand); }
  update(dt: number, pull: boolean, teeth: number): Phase | 'swallowed' | 'lost' | null {
    this.time += dt; const news = this.rhythm.update(dt); if (this.rhythm.phase === 'surge') { if (pull) this.grip -= dt * strain(this.rhythm.since) * lerp(3, 2.2, teeth) / mode.warn; } else if (pull) this.down += dt / (1 + 4.6 * this.weight); else this.grip = Math.min(1, this.grip + dt * 0.18);
    if (this.grip <= 0) return 'lost'; if (this.down >= 1) return 'swallowed'; return news;
  }
}
/** Two of them with their jaws locked. `share` runs from -1, where the other one has won, to 1. */
export class Lock {
  share = 0; time = 0; readonly rhythm: Rhythm; private force: number; private gain: number; constructor(temper: Temper, force: number, start: number, rand: () => number = Math.random) { this.rhythm = new Rhythm(temper, rand); this.force = (temper === 'quick' ? 0.8 : 1) * force / mode.warn; this.gain = temper === 'quick' ? 0.5 : 0.36; /* short pauses, but it gives more in each */ this.share = start; }
  update(dt: number, pull: boolean): Phase | 'won' | 'lost' | null {
    this.time += dt; const news = this.rhythm.update(dt), surge = this.rhythm.phase === 'surge', force = this.force * clamp(1 - (this.time - 9) / 30, 0.2, 1) /* a long fight wears it out */; this.share += dt * (surge ? (pull ? -1.7 * strain(this.rhythm.since) * force : -0.1 * force) : pull ? (this.rhythm.phase === 'rest' ? this.gain : 0) : -0.07); if (this.share >= 1) return 'won'; if (this.share <= -1) return 'lost'; return news;
  }
}
/** Another giant that wants the channel. It comes, shows its open mouth from the front, and rushes in if nobody answers. Nobody knows if they fought; some fish of today lock jaws like this. */
export class Challenger {
  x = 0; y = 0; z = 0; yaw = 0; speed = 0; jaw = 0; phase = 0; length = 100; mood: 'gone' | 'come' | 'show' | 'rush' | 'locked' | 'back' | 'flee' = 'gone'; timer = 0; private way = 1; /** Rushes that met nothing. Each one makes the next better aimed, so that nobody can circle it for minutes. */ private missed = 0; private rand: () => number;
  constructor(rand: () => number = Math.random) { this.rand = rand; }
  get here(): boolean { return this.mood !== 'gone'; }
  get mouth(): { x: number; z: number } { return { x: this.x + Math.sin(this.yaw) * this.length * 0.46, z: this.z + Math.cos(this.yaw) * this.length * 0.46 }; }
  begin(x: number, y: number, z: number, length: number): void { Object.assign(this, { x, y, z, length, mood: 'come', timer: 0, speed: 40, jaw: 0 }); this.missed = 0; this.way = this.rand() < 0.5 ? -1 : 1; }
  /** `me.mouth` is where the player's teeth are. 'met': the mouths touch. 'rammed': it was hit from the side while it showed off. 'caught': it got hold first. */
  update(dt: number, me: { x: number; y: number; z: number; mouth: { x: number; z: number }; length: number; striking: boolean }): 'shows' | 'rushes' | 'met' | 'rammed' | 'caught' | null {
    if (!this.here || this.mood === 'locked') return null; this.timer -= dt; const dx = me.x - this.x, dz = me.z - this.z, d = Math.hypot(dx, dz), way = Math.atan2(dx, dz), q = this.mouth, touch = Math.hypot(q.x - me.mouth.x, q.z - me.mouth.z), side = Math.min(...[0.25, 0, -0.25].map((k) => Math.hypot(this.x + Math.sin(this.yaw) * this.length * k - me.mouth.x, this.z + Math.cos(this.yaw) * this.length * k - me.mouth.z))); let want = way, pace = 40, rate = 1.6, jaw = 0.1, out: ReturnType<Challenger['update']> = null;
    switch (this.mood) {
      case 'come': pace = 62; if (d < this.length * 2.1) { this.mood = 'show'; this.timer = 4.5 + this.rand() * 2; out = 'shows'; } break;
      case 'show': want = way + this.way * (d < this.length * 1.25 ? 0.9 : 0.35); pace = d > this.length * 1.9 ? 46 : 20; jaw = 0.75 + 0.25 * Math.sin(this.phase * 2); if (this.timer <= 0) { this.mood = 'rush'; this.timer = 2.2; out = 'rushes'; } break;
      case 'rush': pace = 165; rate = 1.25 + Math.min(4, this.missed) * 0.45; jaw = 1; if (this.timer <= 0) { this.missed++; this.mood = 'show'; this.timer = Math.max(1.5, 3 - this.missed * 0.5) + this.rand() * 2; } break;
      case 'back': want = way + Math.PI; pace = 60; if (this.timer <= 0) this.mood = 'come'; break;
      case 'flee': want = way + Math.PI; pace = 130; rate = 3; if (d > 620 || this.timer <= 0) this.mood = 'gone'; break;
    }
    if (this.mood === 'show' || this.mood === 'rush') { const reach = this.length * 0.17 + 4; if (me.striking && touch < reach * 1.25) out = 'met'; else if (me.striking && side < reach) out = 'rammed'; else if (this.mood === 'rush' && touch < reach) out = 'caught'; else if (this.mood === 'rush' && [0.6, 0.2, -0.3, -0.8].some((k) => Math.hypot(q.x - me.x - (me.mouth.x - me.x) * k, q.z - me.z - (me.mouth.z - me.z) * k) < reach)) out = 'caught'; }
    this.yaw += clamp(Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)) * 3, -rate, rate) * dt; this.speed = damp(this.speed, pace, this.mood === 'rush' ? 3.5 : 1.8, dt); this.x += Math.sin(this.yaw) * this.speed * dt; this.z += Math.cos(this.yaw) * this.speed * dt; this.y = damp(this.y, me.y, 1.4, dt); this.jaw = damp(this.jaw, jaw, 8, dt); this.phase += dt * (1.6 + this.speed * 0.055); return out;
  }
}
