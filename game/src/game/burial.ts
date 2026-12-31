import { clamp, smooth } from '../core/noise.ts';

/**
 * The timetable of the ending, free of graphics so that it can be tested. A slope gives way, a wall of mud arrives,
 * the animal is buried, 505 million years pass, and the rock is split open.
 */
export type Act = 'none' | 'rest' | 'rumble' | 'flow' | 'under' | 'years' | 'reveal';
export const AGE = 505e6, RUMBLE = 3.2, UNDER = 4.5, YEARS = 17;
/** How far off the front starts and how fast it comes, in cm for a full-size trilobite. No source gives a measured speed. A tank experiment of 2021 used 40 cm/s (doi.org/10.1038/s43247-021-00176-w). */
export const START = 260, SPEED = 46;

/** What happens to the mud and the rock, each with the point in the count (0 to 1) where it is shown. */
export const EPOCHS: [number, string][] = [
  [0, 'The mud settles. There is little oxygen in it, so hardly anything can eat you.'],
  [0.2, 'More mud piles on top. Your body is pressed flat, until only a dark film, far thinner than a hair, is left.'],
  [0.42, 'The mud hardens into shale.'],
  [0.64, 'The old sea floor is squeezed and lifted into the Rocky Mountains.'],
  [0.82, '30 August 1909. Charles Walcott, riding along a ridge in British Columbia, finds the first of the fossils on this ridge.'],
];
export const epoch = (part: number): string => EPOCHS.filter(([at]) => at <= part).pop()![1];
/** The date shown at this point in the count: it races through the middle, stops at the discovery, and ends today. */
export function dateText(part: number): string {
  if (part >= 0.96) return 'Today'; if (part >= 0.82) return '1909';
  return `${Math.max(1, Math.round((AGE * (1 - smooth(0, 0.84, part))) / 1e6))} million years ago`;
}

export class Burial {
  act: Act = 'none'; time = 0; /** How far the front still has to go to reach the animal, in cm. */ gap = START; scale = 1; /** How long the warning lasts, in seconds. */ lead = RUMBLE; /** Extra seconds in which mud settles over the animal before the light is gone. */ linger = 0;

  /** Seconds in which the dead animal lies on the mud first; 0 where the mud comes for it alive. */ long = 0;
  begin(scale: number, lead = RUMBLE, linger = 0, rest = 0): void { this.lead = lead; this.linger = linger; this.long = rest; this.act = rest ? 'rest' : 'rumble'; this.time = 0; this.scale = Math.max(0.8, scale); this.gap = START * this.scale; }
  stop(): void { this.act = 'none'; this.time = 0; }
  private go(act: Act): void { this.act = act; this.time = 0; }
  /** Straight to the rock, for looking at a fossil again. */
  skip(): void { if (this.act === 'rest') return this.go('rumble'); this.go(this.act === 'years' ? 'reveal' : 'years'); }

  /** `ready` says whether the rock scene has been built, so that a slow phone waits in the dark and not on a frozen picture. */
  update(dt: number, ready = true): void {
    if (this.act === 'none') return; this.time += dt;
    if (this.act === 'rest') { if (this.time > this.long) this.go('rumble'); return; }
    if (this.act === 'rumble' || this.act === 'flow') this.gap -= dt * SPEED * this.scale * (this.act === 'flow' ? 1 : smooth(this.lead - RUMBLE, this.lead, this.time));
    if (this.act === 'rumble' && this.time > this.lead) { this.rest = Math.max(1, this.gap); this.go('flow'); }
    else if (this.act === 'flow' && this.gap <= 0) this.go('under');
    else if (this.act === 'under' && this.time > UNDER + this.linger) this.go('years');
    else if (this.act === 'years' && this.time > YEARS && ready) this.go('reveal');
  }
  /** Shaking of the ground, 0 to 1. */
  get shake(): number { return this.act === 'rumble' ? 0.3 * smooth(0, 2, this.time) : this.act === 'flow' ? 0.3 + 0.7 * (1 - clamp(this.gap / (START * 0.6 * this.scale))) : this.act === 'under' ? 1 - smooth(0.5, 3, this.time) : 0; }
  /** How thick the water is with mud, 0 to 1, for a camera `back` cm further from the front than the animal (negative: nearer to it). */
  murk(back: number): number { const k = this.scale, at = (gap: number) => smooth(58 * k, 16 * k, gap); /* The lobes of the wall reach about 20 cm ahead of it: by then the lens must be in the dark of the mud. */ return this.act === 'rumble' || this.act === 'flow' ? at(this.gap + back) : this.act === 'under' ? Math.max(at(back - this.time * SPEED * k), smooth(0, 0.8, this.time)) : 0; }
  private rest = START; /** How much of the second act is over, 0 to 1. */
  private get near(): number { return 1 - clamp(this.gap / this.rest); }
  /** The same for a storm, which clouds the whole sea at once. */
  get stirred(): number { return this.act === 'rumble' ? 0.3 * smooth(this.lead * 0.5, this.lead, this.time) : this.act === 'flow' ? 0.3 + 0.3 * this.near : this.act === 'under' ? 0.6 + 0.12 * smooth(0, 4, this.time) : 0; }
  /** How far the mud that settles out of it has covered the animal, 0 to 1. */
  get cover(): number { return this.act === 'flow' ? 0.12 * this.near : this.act === 'under' ? 0.12 + 0.88 * smooth(0, UNDER + this.linger - 1.6, this.time) : 0; }
  /** How much of the light is gone. */
  get dark(): number { return this.act === 'under' ? smooth(0.4 + this.linger, 3.4 + this.linger, this.time) : this.act === 'years' ? 1 : 0; }
}
