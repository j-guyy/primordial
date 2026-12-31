import { clamp, lerp } from '../core/noise.ts';
import { mode } from './mode.ts';

/** The rules of the young sea scorpion's strike that need no graphics. Lengths are cm and times seconds; all of it is chosen for play. */
/** How long it takes to throw the limbs wide open. */
export const DRAW = 0.55;
/** How far a strike carries, by how far the limbs were open (0 to 1). */
export const reach = (own: number, drawn: number): number => 3 + own * 1.6 + clamp(drawn) * (5 + own * 2.6);
export const swift = (own: number, drawn: number): number => (60 + 30 * Math.sqrt(own)) * lerp(0.8, 1.15, clamp(drawn));

/**
 * Whether the prey does not see it coming: from ambush, from steeply above, or, in open water, from behind. `flat` and `drop` are how far away and how far
 * below it is, and `ahead` is 1 if the prey looks straight at it and -1 if it looks the other way.
 */
export const unseen = (o: { ambush: boolean; flat: number; drop: number; open: boolean; ahead: number }): boolean => o.ambush || o.drop > o.flat * 0.55 || (o.open && o.ahead < 0.1);

/** How often a catch bucks before it gives up: large ones do, and one more time if it saw the strike coming. */
export const bucks = (prey: number, own: number, seen: boolean): number => (prey > own * 0.45 ? 2 : prey > own * 0.3 ? 1 : 0) + (seen && prey > own * 0.2 ? 1 : 0);
/** One buck: the ring closes for `close` seconds, and then there is this long to press. A press a little early counts too. */
export const BUCK = { close: 0.65, window: 0.6, early: 0.22 };

export class Grip {
  left: number; private clock = 0; /** 'slip' once it has got away and 'still' once it has given up. */ end: '' | 'slip' | 'still'; private slack: number;
  constructor(count: number, /** Extra time for a beginner. */ slack = 0) { this.left = count; this.end = count ? '' : 'still'; this.slack = slack; }
  /** 1 when it starts to buck, 0 when the ring has closed, below 0 while there is still time. */
  get ring(): number { return 1 - this.clock / BUCK.close; }
  get now(): boolean { return !this.end && this.clock > BUCK.close - BUCK.early; }
  /** `press` is true only in the moment the key goes down. */
  update(dt: number, press: boolean): void {
    if (this.end) return; this.clock += dt;
    if (press && this.now) { this.clock = 0; if (--this.left <= 0) this.end = 'still'; } else if (this.clock > BUCK.close + BUCK.window * mode.warn + this.slack) this.end = 'slip';
  }
}

/** What a catch counts for, in ordinary meals: by its size, more if it fought, and double for the trick of that size. */
export const pay = (prey: number, own: number, fought: number, trick: boolean): number => (clamp(prey / (own * 0.28), 0.34, 1) + (fought ? 0.6 : 0)) * (trick ? 2 : 1);

/**
 * The wall of silt that rolls after it in the last chapter. It runs along one heading and gets faster, so nobody outruns it for ever; it is kept close behind whoever is far ahead, and
 * whoever is above its top lets it pass.
 */
export class Front {
  at: number; clock = 0; speed = 0; inside = 0; above = 0; readonly angle: number; readonly top = 62;
  constructor(angle: number, p: { x: number; z: number }, gap: number) { this.angle = angle; this.at = this.along(p) - gap; }
  along(p: { x: number; z: number }): number { return p.x * Math.sin(this.angle) + p.z * Math.cos(this.angle); }
  across(p: { x: number; z: number }): number { return p.x * Math.cos(this.angle) - p.z * Math.sin(this.angle); }
  /** How far it is behind this point. Below 0 it has got there. */
  gap(p: { x: number; z: number }): number { return this.along(p) - this.at; }
  update(dt: number, p: { x: number; z: number }, high: number): void {
    this.clock += dt; const g = this.gap(p); this.speed = lerp(26, 90, clamp(this.clock / 90)) + clamp((g - 130) / 60) * 34; this.at += this.speed * dt;
    this.inside = g < 0 && high < this.top ? this.inside + dt : Math.max(0, this.inside - dt * 2); this.above = g < 0 && high >= this.top ? this.above + dt : this.above;
  }
}
