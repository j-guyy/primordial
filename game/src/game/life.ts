import { clamp, damp } from '../core/noise.ts';
import { ACUTIRAMUS_STAGES } from './acutiramus.ts';
import { EURYPTERUS_STAGES } from './lagoon.ts';
import { PENTECOPTERUS_STAGES } from './crater.ts';
import { mode } from './mode.ts';

/** The rules of one life, free of graphics so that they can be tested. Lengths are cm. */
export interface Stage { name: string; length: number; food: number }
// Sizes run from a juvenile to a full adult. How many moults that takes, and how fast, is chosen for play.
export const STAGES: Stage[] = [
  { name: 'Juvenile', length: 2.5, food: 4 },
  { name: 'Young', length: 3.8, food: 5 },
  { name: 'Nearly grown', length: 5.6, food: 8 },
  { name: 'Adult', length: 8, food: 0 },
];
export const PIKAIA_STAGES: Stage[] = [
  { name: 'Young', length: 1.8, food: 10 },
  { name: 'Growing', length: 2.8, food: 14 },
  { name: 'Nearly grown', length: 4, food: 17 },
  { name: 'Adult', length: 5.5, food: 0 },
];
export const ANOMALOCARIS_STAGES: Stage[] = [
  { name: 'Young hunter', length: 12, food: 7 },
  { name: 'Growing', length: 19, food: 9 },
  { name: 'Nearly grown', length: 28, food: 12 },
  { name: 'Adult', length: 37, food: 0 },
];
/** How long an Anomalocaris can go without food, and how much of that one Pikaia-sized catch buys back. */
export const HUNGER_TIME = 100, MEAL = 0.3;
export const ISOTELUS_STAGES: Stage[] = [
  { name: 'Very young', length: 4, food: 3 },
  { name: 'Young', length: 8, food: 5 },
  { name: 'Growing', length: 15, food: 7 },
  { name: 'Nearly grown', length: 25, food: 8 },
  { name: 'Adult', length: 37, food: 0 },
];
/** Shell lengths. It never moults: each step adds chambers at the wide end. */
export const TREPTOCERAS_STAGES: Stage[] = [
  { name: 'Very young', length: 5, food: 4 },
  { name: 'Young', length: 10, food: 7 },
  { name: 'Growing', length: 18, food: 9 },
  { name: 'Nearly grown', length: 30, food: 12 },
  { name: 'Adult', length: 46, food: 0 },
];
/** Megalograptus. The young ones have never been found: their sizes, and the number of moults, are chosen for play. */
export const MEGALOGRAPTUS_STAGES: Stage[] = [
  { name: 'Very young', length: 10, food: 3 },
  { name: 'Young', length: 18, food: 5 },
  { name: 'Growing', length: 28, food: 8 },
  { name: 'Nearly grown', length: 39, food: 9 },
  { name: 'Adult', length: 50, food: 0 },
];
export const SOFT_TIME = 25, /** Those that have nothing to do but hide while they are soft: shorter, and every meal in that time takes off a good part of what is left. */ SOFT_HIDER = 15, SOFT_MEAL = 0.3, /** The same for a wound of a trilobite. */ WOUND_MEAL = 0.2, WOUND_TIME = 45, MOULT_TIME = 3, GRACE = 5;
/** Said at the first meal in a new shell. */
export const BUILDUP = 'Your new shell is harder already. Many shelled animals today build their shell partly from what they eat. For trilobites, that is our guess.';
export const MEND = 'You are healing. Every meal helps you get over a wound sooner.';
/** Sidneyia takes small trilobites, or larger ones whose new shell has not hardened. */
export const PREY_LENGTH = 6;

export interface Saved { /** 1 once the last chapter of a grown animal is finished. */ legacy?: number; stage: number; scar: number; deaths: number; eaten: number; /** Meals towards the next size. */ food?: number }

export class Life {
  stage = 0; food = 0; soft = 0; wound = 0; grace = 0; scar = 0; deaths = 0; eaten = 0; alive = true; moulting = 0; energy = 1; wear = 0; legacy = 0;
  /** How far the last chapter of a grown animal has got, and what it is about. */ goal = 1; task = 'Fully grown';
  length: number; readonly stages: Stage[];
  /** Only the trilobites have a shell that keeps the gap where it was bitten. */
  get shelled(): boolean { return this.stages === STAGES || this.stages === ISOTELUS_STAGES; }
  /** From this length on, a hard shell is enough to be left alone. */
  private get safe(): number { return this.stages === ISOTELUS_STAGES ? 30 : this.stages === TREPTOCERAS_STAGES ? 40 : this.stages === MEGALOGRAPTUS_STAGES ? 25 : PREY_LENGTH; }

  /** Seconds a wound takes to heal. */
  get woundTime(): number { return WOUND_TIME * mode.heal; }
  /** Seconds a new shell takes to harden. */
  get softTime(): number { return this.stages === PENTECOPTERUS_STAGES ? 12 : this.stages === EURYPTERUS_STAGES ? 19 : this.stages === ACUTIRAMUS_STAGES ? 9 : this.shelled || this.stages === MEGALOGRAPTUS_STAGES ? SOFT_HIDER : SOFT_TIME; }

  constructor(saved?: Partial<Saved> | null, stages: Stage[] = STAGES) {
    this.stages = stages; this.length = stages[0].length;
    if (saved) {
      const n = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? clamp(Math.floor(v), 0, max) : 0);
      this.stage = n(saved.stage, stages.length - 1); this.scar = this.shelled ? clamp(Number(saved.scar) || 0) : 0; this.deaths = n(saved.deaths, 1e6); this.eaten = n(saved.eaten, 1e6); this.food = n(saved.food, stages[this.stage].food); this.legacy = this.adult ? n(saved.legacy, 1) : 0;
      this.length = stages[this.stage].length;
    }
  }
  /** Deaths since it last grew. Each one after the first buys it a longer safe start, so that nobody is stuck at one size for good. */ falls = 0;
  get now(): Stage { return this.stages[this.stage]; }
  get adult(): boolean { return this.stage === this.stages.length - 1; }
  get full(): number { return this.adult ? this.goal : clamp(this.food / this.now.food); }
  get ready(): boolean { return this.alive && !this.adult && this.food >= this.now.food; }
  get hunted(): boolean { return this.alive && (this.now.length < this.safe || this.soft > 0.15); }

  /** `worth` is how many ordinary meals it counts for. */
  eat(worth = 1): void { this.eaten++; if (this.shelled) { this.soft = Math.max(0, this.soft - SOFT_MEAL); this.wound = Math.max(0, this.wound - WOUND_MEAL); } if (!this.adult) this.food = Math.min(this.now.food, this.food + worth); }

  /** Growth without a moult, for an animal with no shell to shed. */
  grow(): boolean { if (!this.ready) return false; this.stage++; this.food = this.falls = 0; return true; }
  /** Caught by something it cannot survive. */
  die(): void { if (this.alive) { this.alive = false; this.deaths++; this.falls++; } }
  /** A big hunter burns through its food. Returns true at the moment it starves. */
  hunger(dt: number): boolean { if (!this.alive) return false; this.energy = Math.max(0, this.energy - (dt * mode.hunger) / HUNGER_TIME); this.wear = Math.max(0, this.wear - dt / 70); if (this.energy > 0) return false; this.die(); return true; }
  catch(): void { this.eat(); this.energy = Math.min(1, this.energy + MEAL); }
  /** Something too small to grow on still holds off hunger a little. `worth` is its length over that of good prey. */
  snack(worth: number): void { this.energy = Math.min(1, this.energy + MEAL * clamp(worth)); }
  /** Closing the limbs on hard shell bends their spines. */
  blunt(): void { this.wear = Math.min(1, this.wear + 0.4); }

  /** Call every frame with whether the player is holding still to moult. Returns true at the moment the shell splits. */
  moult(dt: number, holding: boolean): boolean {
    if (!this.ready || !holding) { this.moulting = Math.max(0, this.moulting - dt / MOULT_TIME * 2); return false; }
    this.moulting += dt / MOULT_TIME; if (this.moulting < 1) return false;
    this.moulting = 0; this.stage++; this.food = this.falls = 0; this.soft = 1; this.wound = 0; if (this.shelled) this.grace = Math.max(this.grace, GRACE); // time to get to shelter
    this.scar = this.scar > 0.3 ? this.scar * 0.5 : 0; // trilobites regrew damaged parts over several moults
    return true;
  }

  /** Battered against the sea floor by a storm: a wound, but never the end. */
  batter(): boolean { if (!this.alive || this.wound > 0 || this.grace > 0) return false; this.wound = 1; this.grace = GRACE; return true; }

  /** Being caught. A hard-shelled animal gets away once; a second bite before healing, or any bite while soft, is fatal. */
  bite(): 'safe' | 'hurt' | 'dead' {
    if (!this.alive || this.grace > 0) return 'safe';
    if (this.soft > 0.15 || this.wound > 0) { this.alive = false; this.deaths++; this.falls++; return 'dead'; }
    this.wound = 1; if (this.shelled) this.scar = 1; this.grace = GRACE; return 'hurt';
  }

  update(dt: number): void {
    this.soft = Math.max(0, this.soft - dt / this.softTime); this.wound = Math.max(0, this.wound - dt / this.woundTime); this.grace = Math.max(0, this.grace - dt);
    this.length = damp(this.length, this.now.length, 1.1, dt);
  }

  /** How many of its meals it still has after a restart: half of them once it has died, or as the difficulty has it. */
  get kept(): number { return this.alive || this.falls >= this.spared ? this.food : Math.floor(this.food * mode.kept); } /** After this many deaths at one size no food is lost any more. */ spared = Infinity;
  /** Back to the last moult: same size, with only part of the food if it died, and a little time to get going. */
  restart(): void { this.food = this.kept; this.alive = true; this.soft = this.wound = this.moulting = this.wear = 0; this.energy = 1; this.grace = 12 * mode.peace + 10 * clamp(this.falls - 1, 0, 4); this.length = this.now.length; }
  save(): Saved { return { stage: this.stage, scar: this.scar, deaths: this.deaths, eaten: this.eaten, food: this.kept, legacy: this.legacy }; }
}
