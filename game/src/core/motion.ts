import { clamp, wrapAngle } from './noise.ts';

/**
 * Bodies have weight: they swing into a turn and out of it, and gather speed. The minds of the animals decide from one moment to the next, so what
 * they ask for changes at once. These helpers stand between the two. No graphics here.
 */

/** A number that follows another as if on a damped spring: it never jumps, and neither does its speed. `quick` is how fast, in radians per second: it is about there after 4 / quick seconds. */
export class Follow {
  at = 0; speed = 0;
  set(at: number): void { this.at = at; this.speed = 0; }
  /** Exact for any length of step, so it can not overshoot or shake at a low frame rate. `turns` if it is an angle that wraps round. */
  to(goal: number, quick: number, dt: number, turns = false): number {
    const off = turns ? -wrapAngle(goal - this.at) : this.at - goal, e = Math.exp(-quick * dt), k = (this.speed + quick * off) * dt;
    const next = (off + k) * e; this.speed = (this.speed - quick * k) * e; this.at += next - off; return this.at;
  }
}

/** Speed of a turn that is on its way to a heading. It swings up to `most` radians per second and slows down before it arrives, with no more than `force` radians per second squared. Returns the new speed. */
export function swing(speed: number, off: number, most: number, force: number, dt: number): number {
  const d = Math.abs(off), want = Math.sign(off) * Math.min(most, Math.sqrt(2 * force * 0.6 * d), d / Math.max(dt, 0.12)); return speed + clamp(want - speed, -force * dt, force * dt);
}

/** How quickly a body of this length (in the units of its sea) can be swung round: a big one more slowly. */
export const nimble = (length: number): number => clamp(17 / Math.max(0.5, length / 4) ** 0.25, 7, 15);

/** How quickly each number of `Eased.now` follows (yaw and pitch by the size of the animal), which of them are angles, and what is left of the way after a step. */
const QUICK = [16, 16, 16, 0, 0, 9, 8, 20, 7, 7], TURNS = QUICK.map((_, i) => i === 3 || i === 4 || i === 8 || i === 9), FADE = new Float64Array(10); let step = 0;
/** How one animal is drawn, following how its mind holds it. Coming from far away, or after a pause, it is simply put there. */
export class Eased {
  /** x, y, z, yaw, pitch, phase, effort, act, bend, roll. */ readonly now = new Float64Array(10); private speed = new Float64Array(10); private was = new Float64Array(10); private pace = new Float64Array(10); private past = new Float64Array(40); private at = -1; private before = -1; private length = 0; private long = 0;
  forget(): void { this.at = -1; }
  /** `clock` runs with the sea. A second call at the same moment replaces the first. */
  follow(to: ArrayLike<number>, length: number, clock: number): Float64Array {
    const { now, speed, was, pace, past } = this;
    if (clock === this.at) { for (let i = 0; i < 10; i++) { now[i] = past[i]; speed[i] = past[10 + i]; was[i] = past[20 + i]; pace[i] = past[30 + i]; } this.length = this.long; } else { for (let i = 0; i < 10; i++) { past[i] = now[i]; past[10 + i] = speed[i]; past[20 + i] = was[i]; past[30 + i] = pace[i]; } this.long = this.length; this.before = this.at; this.at = clock; }
    const dt = clock - this.before, far = Math.hypot(to[0] - was[0], to[1] - was[1], to[2] - was[2]);
    if (this.before < 0 || !(dt > 0) || dt > 0.25 || far > length * 1.2 + 0.5 || Math.abs(length - this.length) > length * 0.5) { now.set(to); was.set(to); speed.fill(0); pace.fill(0); this.length = length; return now; }
    this.length = length; const n = nimble(length), soon = 1 - Math.exp(-14 * dt);
    if (dt !== step) { step = dt; for (let i = 0; i < 10; i++) FADE[i] = Math.exp(-QUICK[i] * dt); } // the whole sea shares one step
    for (let i = 0; i < 10; i++) {
      const quick = i === 3 ? n : i === 4 ? n * 0.8 : QUICK[i], fade = i === 3 || i === 4 ? Math.exp(-quick * dt) : FADE[i];
      // Its place and its beat follow without falling behind: it aims for where they are going, not for where they are.
      if (i === 5 && Math.abs(to[5] - was[5]) > 2) { now[5] = to[5]; speed[5] = pace[5]; continue; }
      if (i < 3 || i === 5) pace[i] += ((to[i] - was[i]) / dt - pace[i]) * soon; const drift = pace[i];
      // `Follow.to`, written out, as this runs for every number of every animal.
      const at = now[i] + drift * dt, v = speed[i] - drift, off = TURNS[i] ? -wrapAngle(to[i] - at) : at - to[i], k = (v + quick * off) * dt; now[i] = at + (off + k) * fade - off; speed[i] = (v - quick * k) * fade + drift;
    }
    for (let i = 0; i < 10; i++) was[i] = to[i]; return now;
  }
}
