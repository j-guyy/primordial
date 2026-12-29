import { clamp, wrapAngle } from '../core/noise.ts';

/** How a Sidneyia decides where to go. No graphics here, so that hunts can be simulated in tests. */
export interface Prey { x: number; z: number; altitude: number; length: number; speed: number; digging: boolean; hidden: boolean; soft: boolean; wanted: boolean }
export interface Rock { x: number; z: number; r: number }
export interface Self { x: number; z: number; yaw: number; half: number; radius: number }
export type Mood = 'roam' | 'notice' | 'chase' | 'search' | 'rest' | 'eat';
export interface Order { x: number; z: number; run: boolean; strike: boolean }

const BURST = 6.5, LOSE = 40;
export const REACH_UP = 2.4;

/** How far away it can notice this prey, in cm. Movement and stirred mud give you away; a still, buried animal is nearly safe. */
export function noticeRange(p: Prey): number {
  if (!p.wanted) return 0;
  if (p.hidden) return 2.5;
  return (p.digging ? 24 : p.speed > 4 ? 27 : p.speed > 0.6 ? 21 : 13) * (p.soft ? 1.35 : 1);
}

export class Hunter {
  mood: Mood = 'roam'; timer = 0; escaped = 0;
  private goal = { x: 0, z: 0 }; private seen = { x: 0, z: 0 }; private breath = BURST; private mark = { x: 0, z: 0, t: 0 }; private side = 1; private unstick = 0; private passing = false;

  private rand: () => number;
  constructor(rand: () => number = Math.random) { this.rand = rand; }

  begin(x: number, z: number): void { this.mood = 'roam'; this.timer = 0; this.passing = false; this.breath = BURST; this.goal = { x, z }; this.mark = { x, z, t: 0 }; }
  /** After a bite it is busy, which is the prey's chance to get away. */
  feed(seconds: number): void { this.mood = 'eat'; this.timer = seconds; }

  private wander(self: Self, p: Prey): void {
    // It often drifts towards the busier water around the player, so that a quiet spell never lasts.
    // Somewhere worth walking to: a goal at its own feet would only make it turn round and round.
    for (let k = 0; k < 6; k++) {
      const near = this.rand() < (p.soft && p.wanted ? 0.55 : 0.4), a = this.rand() * Math.PI * 2, r = near ? (p.soft ? 14 + this.rand() * 18 : 16 + this.rand() * 26) : Math.sqrt(this.rand()) * 95;
      this.goal = near ? { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r } : { x: Math.cos(a) * r, z: Math.sin(a) * r };
      const d = Math.hypot(this.goal.x, this.goal.z); if (d > 98) { this.goal.x *= 98 / d; this.goal.z *= 98 / d; }
      if (Math.hypot(this.goal.x - self.x, this.goal.z - self.z) > self.half * 2) break;
    }
    this.timer = 6 + Math.hypot(this.goal.x - self.x, this.goal.z - self.z) / 2.2;
  }

  update(dt: number, self: Self, p: Prey, rocks: Rock[]): Order {
    const dx = p.x - self.x, dz = p.z - self.z, dist = Math.hypot(dx, dz), ahead = Math.abs(wrapAngle(Math.atan2(dx, dz) - self.yaw));
    // Where the prey is along and across its own body. Anything beneath it can be seized by the spiny bases of its legs.
    const along = dx * Math.sin(self.yaw) + dz * Math.cos(self.yaw), across = Math.abs(dx * Math.cos(self.yaw) - dz * Math.sin(self.yaw)), under = along > -self.half * 0.6 && along < self.half && across < self.radius * 0.8 + p.length * 0.2;
    this.timer -= dt; let run = false, strike = false, stand = false;
    const sees = p.wanted && dist < noticeRange(p) * (ahead < 1.9 ? 1 : 0.6);

    if (this.mood === 'roam') {
      if (sees) { this.mood = 'notice'; this.timer = 1.4; }
      else if (this.timer <= 0 || Math.hypot(this.goal.x - self.x, this.goal.z - self.z) < 5) this.wander(self, p);
    }
    if (this.mood === 'notice') {
      stand = true; this.seen = { x: p.x, z: p.z }; this.goal = this.seen;
      if (!p.wanted) this.calm(self, p); else if (this.timer <= 0) { this.mood = 'chase'; this.breath = BURST; this.mark = { x: self.x, z: self.z, t: 0 }; }
    } else if (this.mood === 'chase') {
      run = true; this.breath -= dt;
      const lost = !p.wanted || dist > LOSE || (p.hidden && dist > 3.5);
      if (!lost) { this.seen = { x: p.x, z: p.z }; this.goal = this.seen; }
      const hx = self.x + Math.sin(self.yaw) * self.half * 0.75, hz = self.z + Math.cos(self.yaw) * self.half * 0.75;
      if (!lost && p.altitude < REACH_UP && (under || Math.hypot(p.x - hx, p.z - hz) < 1.5 + p.length * 0.32)) strike = true;
      // Blocked, for example by sponge stems that only a small animal fits between.
      if ((this.mark.t += dt) > 1.6) { const moved = Math.hypot(self.x - this.mark.x, self.z - this.mark.z); this.mark = { x: self.x, z: self.z, t: 0 }; if (moved < 2) this.breath -= 2.5; }
      if (lost) { this.mood = 'search'; this.timer = 5; this.escaped++; } else if (this.breath <= 0 && !strike) { this.mood = 'rest'; this.timer = 9; this.escaped++; this.goal = { x: self.x - dx * 2, z: self.z - dz * 2 }; }
    } else if (this.mood === 'search') {
      if (sees && this.breath > 1) this.mood = 'chase';
      else if (this.timer <= 0) this.rest(self, p);
      stand = Math.hypot(this.seen.x - self.x, this.seen.z - self.z) < 4; this.goal = this.seen;
    } else if (this.mood === 'rest') { if (this.timer <= 0) this.calm(self, p); }
    else if (this.mood === 'eat') { stand = true; if (this.timer <= 0) this.rest(self, p); }

    if (stand && this.mood !== 'notice') return { x: 0, z: 0, run: false, strike };
    let gx = this.goal.x - self.x, gz = this.goal.z - self.z; const g = Math.hypot(gx, gz) || 1; gx /= g; gz /= g;
    // Too close to turn towards: it would only spin on the spot. It stands and watches, or walks on past and comes round again.
    const after = this.mood === 'notice' || this.mood === 'chase'; this.passing = after && (this.passing ? dist < self.half * 1.7 : dist < self.half * 1.25 && ahead > 0.8);
    if (this.passing) { if (this.mood === 'notice') return { x: 0, z: 0, run: false, strike }; gx = Math.sin(self.yaw); gz = Math.cos(self.yaw); }
    // Steer round sponges: slide along them on the side that is already nearer to the goal.
    let ax = 0, az = 0;
    for (const o of rocks) {
      const ox = o.x - self.x, oz = o.z - self.z, d = Math.hypot(ox, oz), gap = d - o.r - self.radius;
      if (gap > 4.5 || ox * gx + oz * gz < -0.3 * d || d > g + o.r) continue;
      const w = clamp(1 - gap / 4.5), nx = ox / d, nz = oz / d, s = nx * gz - nz * gx > 0 ? 1 : -1;
      ax += (-nx * 0.7 + -nz * -s * 0.9) * w; az += (-nz * 0.7 + nx * -s * 0.9) * w;
    }
    if (this.mood !== 'chase' && this.mood !== 'notice') {
      if ((this.mark.t += dt) > 2.5) { if (Math.hypot(self.x - this.mark.x, self.z - this.mark.z) < 1.5) { this.unstick = 2; this.side = -this.side; if (this.mood === 'roam') this.wander(self, p); } this.mark = { x: self.x, z: self.z, t: 0 }; }
      if ((this.unstick -= dt) > 0) { const t = gx; gx = gz * this.side; gz = -t * this.side; }
    }
    const x = gx + ax, z = gz + az, l = Math.hypot(x, z) || 1, pace = this.mood === 'notice' ? 0.12 : this.mood === 'rest' ? 0.7 : 1;
    return { x: (x / l) * pace, z: (z / l) * pace, run, strike };
  }

  private rest(self: Self, p: Prey): void { this.mood = 'rest'; this.timer = 9; const a = Math.atan2(self.x - p.x, self.z - p.z) + (this.rand() - 0.5); this.goal = { x: self.x + Math.sin(a) * 45, z: self.z + Math.cos(a) * 45 }; }
  private calm(self: Self, p: Prey): void { this.mood = 'roam'; this.wander(self, p); }
}
