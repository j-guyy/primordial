import { clamp, wrapAngle } from '../core/noise.ts';
import { HOME } from '../world/bounds.ts';
import { mode } from './mode.ts';

/** How a Sidneyia decides where to go. No graphics here, so that hunts can be simulated in tests. */
export interface Prey { x: number; z: number; altitude: number; length: number; speed: number; digging: boolean; hidden: boolean; soft: boolean; wanted: boolean; /** Somebody other than the player. */ other?: boolean }
/** Something to walk round. `wide` is how far a sponge's lowest branches reach, where that is more than its base. */
export interface Rock { x: number; z: number; r: number; wide?: number }
export interface Self { x: number; z: number; yaw: number; half: number; radius: number }
export type Mood = 'roam' | 'notice' | 'chase' | 'search' | 'rest' | 'eat';
/** `back` means stepping backwards while turning towards the direction given. */
export interface Order { x: number; z: number; run: boolean; strike: boolean; back: boolean }

const BURST = 5.8, LOSE = 40, WAYS = 36, VIEW = 13, STILL: Order = { x: 0, z: 0, run: false, strike: false, back: false };
export const REACH_UP = 2.4;

/** How far away it can notice this prey, in cm. Movement and stirred mud give you away; hidden prey is safe, however near it comes. */
export function noticeRange(p: Prey): number {
  if (!p.wanted || p.hidden) return 0;
  return (p.digging ? 24 : p.speed > 4 ? 27 : p.speed > 0.6 ? 21 : 13) * (p.soft ? 1.35 : 1) * (p.other ? 1 : mode.sight);
}

export class Hunter {
  mood: Mood = 'roam'; timer = 0; escaped = 0; /** How far from the middle of the sea it may wander. */ edge = HOME;
  private goal = { x: 0, z: 0 }; private seen = { x: 0, z: 0 }; private breath = BURST; private passing = false;
  /** The way it has settled on, kept until another is clearly better, so that it never dithers between two. */
  private way = NaN; private mark = { x: 0, z: 0, t: 0 }; private backing = 0; private stuck = 0;

  private rand: () => number;
  constructor(rand: () => number = Math.random) { this.rand = rand; }

  begin(x: number, z: number): void { this.mood = 'roam'; this.timer = 0; this.passing = false; this.way = NaN; this.backing = this.stuck = 0; this.breath = BURST; this.goal = { x, z }; this.mark = { x, z, t: 0 }; }
  /** After a bite it is busy, which is the prey's chance to get away. */
  feed(seconds: number): void { this.mood = 'eat'; this.timer = seconds; }

  /** Driven off by its prey: it backs away and leaves it alone for a while. */
  repel(self: { x: number; z: number }, p: { x: number; z: number }): void { this.rest(self, p); this.timer = 13; }
  /** While it only roams about, sends it towards a place. */
  seek(x: number, z: number): void { if (this.mood === 'roam') { this.goal = { x, z }; this.timer = 30; } }

  private wander(self: Self, p: Prey, rocks: Rock[]): void {
    // It often drifts towards the busier water around the player, so that a quiet spell never lasts.
    // Somewhere worth walking to: on open mud, not at its own feet, and rather ahead of it than behind.
    let best = Infinity;
    for (let k = 0; k < 8; k++) {
      const near = this.rand() < (p.soft && p.wanted ? 0.55 : 0.4), a = this.rand() * Math.PI * 2, r = near ? (p.soft ? 14 + this.rand() * 18 : 16 + this.rand() * 26) : Math.sqrt(this.rand()) * 110;
      const g = { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r };
      const d = Math.hypot(g.x, g.z); if (d > this.edge) { g.x *= this.edge / d; g.z *= this.edge / d; }
      const far = Math.hypot(g.x - self.x, g.z - self.z), turn = Math.abs(wrapAngle(Math.atan2(g.x - self.x, g.z - self.z) - self.yaw));
      const cost = turn + (far < self.half * 3 ? 6 : 0) + (rocks.some((o) => Math.hypot(o.x - g.x, o.z - g.z) < (o.wide ?? o.r) + self.half) ? 4 : 0) + (near ? 0 : 0.6);
      if (cost < best) { best = cost; this.goal = g; }
    }
    this.timer = 6 + Math.hypot(this.goal.x - self.x, this.goal.z - self.z) / 2.2;
  }

  /** The best way to walk towards a direction: clear for the width of its body, and close to where it is already heading. */
  private steer(self: Self, want: number, far: number, rocks: Rock[]): { way: number; clear: number } {
    const R = self.radius + 0.5, view = Math.min(VIEW, Math.max(far, self.half)), close = rocks.filter((o) => Math.hypot(o.x - self.x, o.z - self.z) < view + R + (o.wide ?? o.r));
    const clear = (a: number): number => {
      const s = Math.sin(a), c = Math.cos(a); let free = view;
      for (const o of close) {
        const ox = o.x - self.x, oz = o.z - self.z, r = (o.wide ?? o.r) + R, on = ox * s + oz * c, off = Math.abs(ox * c - oz * s); if (on <= 0 || off >= r) continue;
        const d = Math.hypot(ox, oz); free = Math.min(free, d < r ? (on < d * 0.35 ? free : 0) : Math.max(0, on - Math.sqrt(r * r - off * off)));
      }
      return free;
    };
    const cost = (a: number, free: number) => Math.abs(wrapAngle(a - want)) + Math.abs(wrapAngle(a - self.yaw)) * 0.3 + (1 - free / view) * 3.2;
    let best = want, free = clear(want), least = cost(want, free);
    if (free < view) for (let i = 0; i < WAYS; i++) { const a = want + (i / WAYS) * Math.PI * 2, f = clear(a), q = cost(a, f); if (q < least) { least = q; best = a; free = f; } }
    if (!Number.isNaN(this.way) && free < view) { const f = clear(this.way); if (f > 1 && cost(this.way, f) < least + 0.45) { best = this.way; free = f; } }
    this.way = best; return { way: best, clear: free };
  }

  update(dt: number, self: Self, p: Prey, rocks: Rock[]): Order {
    const dx = p.x - self.x, dz = p.z - self.z, dist = Math.hypot(dx, dz), ahead = Math.abs(wrapAngle(Math.atan2(dx, dz) - self.yaw)), s = Math.sin(self.yaw), c = Math.cos(self.yaw);
    this.timer -= dt; let run = false, strike = false, stand = false;
    const sees = p.wanted && dist < noticeRange(p) * (ahead < 1.9 ? 1 : 0.6);

    if (this.mood === 'roam') {
      if (sees) { this.mood = 'notice'; this.timer = 1.4 * (p.other ? 1 : mode.warn); this.passing = false; }
      else if (this.timer <= 0 || Math.hypot(this.goal.x - self.x, this.goal.z - self.z) < self.half) this.wander(self, p, rocks);
    }
    if (this.mood === 'notice') {
      if (!p.wanted) this.calm(self, p, rocks); else if (p.hidden) this.lose(); else { this.goal = this.seen = { x: p.x, z: p.z }; if (this.timer <= 0) { this.mood = 'chase'; this.breath = BURST; this.mark = { x: self.x, z: self.z, t: 0 }; } }
    } else if (this.mood === 'chase') {
      run = true; this.breath -= dt;
      if (!p.wanted || p.hidden || dist > LOSE) this.lose();
      else {
        this.goal = this.seen = { x: p.x, z: p.z };
        // It bites what is at its head: the spiny leg bases there reach a little to each side.
        const on = clamp(dx * s + dz * c, self.half * 0.45, self.half * 0.85); strike = p.altitude < REACH_UP && Math.hypot(dx - s * on, dz - c * on) < 1 + p.length * 0.52;
        if (this.breath <= 0 && !strike) { this.escaped++; this.rest(self, p); }
      }
    } else if (this.mood === 'search') {
      if (sees && this.breath > 1) this.mood = 'chase';
      else if (this.timer <= 0) this.rest(self, p);
      // It feels about near where the prey vanished, then gives up.
      this.goal = this.seen; stand = Math.hypot(this.seen.x - self.x, this.seen.z - self.z) < self.half + 3.5;
    } else if (this.mood === 'rest') { if (this.timer <= 0) this.calm(self, p, rocks); }
    else if (this.mood === 'eat') { stand = true; if (this.timer <= 0) this.rest(self, p); }

    if (stand) { this.mark = { x: self.x, z: self.z, t: 0 }; this.backing = 0; return { ...STILL, strike }; }
    let want = Math.atan2(this.goal.x - self.x, this.goal.z - self.z), far = Math.hypot(this.goal.x - self.x, this.goal.z - self.z);
    // Too close to turn towards: it would only turn on the spot. It stands and watches, or walks on past and comes round again.
    const after = this.mood === 'notice' || this.mood === 'chase'; this.passing = after && (this.passing ? dist < self.half * 1.7 : dist < self.half * 1.25 && ahead > 0.8);
    if (this.passing) { if (this.mood === 'notice') return { ...STILL }; want = self.yaw; far = VIEW; }

    // No headway: step back from whatever is in the way, then try another direction, and in the end lose interest.
    if (this.mood !== 'notice' && this.backing <= 0 && (this.mark.t += dt) > 1.8) {
      const moved = Math.hypot(self.x - this.mark.x, self.z - this.mark.z); this.mark = { x: self.x, z: self.z, t: 0 };
      if (moved < 1.8) { this.stuck++; this.backing = 1.3; if (this.mood === 'roam') this.wander(self, p, rocks); else if (this.mood === 'chase' && !strike) { this.breath -= 2.5; } else if (this.stuck > 2) { this.stuck = 0; this.calm(self, p, rocks); } } else this.stuck = 0;
    }
    if (this.backing > 0) { this.backing -= dt; if (this.backing <= 0) { this.way = NaN; this.mark = { x: self.x, z: self.z, t: 0 }; } return { x: s, z: c, run: false, strike, back: true }; }

    const { way, clear } = this.steer(self, want, far, rocks), pace = (this.mood === 'notice' ? 0.12 : this.mood === 'rest' ? 0.7 : 1) * (clear < 1.5 ? 0.5 : 1);
    return { x: Math.sin(way) * pace, z: Math.cos(way) * pace, run, strike, back: false };
  }

  private lose(): void { this.mood = 'search'; this.timer = 4; this.escaped++; this.passing = false; }
  private rest(self: { x: number; z: number }, p: { x: number; z: number }): void { this.mood = 'rest'; this.timer = 9; this.passing = false; const a = Math.atan2(self.x - p.x, self.z - p.z) + (this.rand() - 0.5), x = self.x + Math.sin(a) * 45, z = self.z + Math.cos(a) * 45, d = Math.max(1, Math.hypot(x, z) / this.edge); this.goal = { x: x / d, z: z / d }; }
  private calm(self: Self, p: Prey, rocks: Rock[]): void { this.mood = 'roam'; this.wander(self, p, rocks); }
}
