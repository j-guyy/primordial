import { clamp, damp } from '../core/noise.ts';

/** The rules of one trilobite life, free of graphics so that they can be tested. Lengths are cm. */
export interface Stage { name: string; length: number; food: number }
// Sizes run from a juvenile to a full adult. How many moults that takes, and how fast, is chosen for play.
export const STAGES: Stage[] = [
  { name: 'Juvenile', length: 2.5, food: 4 },
  { name: 'Young', length: 3.8, food: 5 },
  { name: 'Nearly grown', length: 5.6, food: 6 },
  { name: 'Adult', length: 8, food: 0 },
];
export const SOFT_TIME = 25, WOUND_TIME = 45, MOULT_TIME = 3, GRACE = 5;
/** Sidneyia takes small trilobites, or larger ones whose new shell has not hardened. */
export const PREY_LENGTH = 6;

export interface Saved { stage: number; scar: number; deaths: number; eaten: number }

export class Life {
  stage = 0; food = 0; soft = 0; wound = 0; grace = 0; scar = 0; deaths = 0; eaten = 0; alive = true; moulting = 0;
  length = STAGES[0].length;

  constructor(saved?: Partial<Saved> | null) {
    if (saved) {
      const n = (v: unknown, max: number) => (typeof v === 'number' && Number.isFinite(v) ? clamp(Math.floor(v), 0, max) : 0);
      this.stage = n(saved.stage, STAGES.length - 1); this.scar = clamp(Number(saved.scar) || 0); this.deaths = n(saved.deaths, 1e6); this.eaten = n(saved.eaten, 1e6);
      this.length = STAGES[this.stage].length;
    }
  }
  get now(): Stage { return STAGES[this.stage]; }
  get adult(): boolean { return this.stage === STAGES.length - 1; }
  get full(): number { return this.adult ? 1 : clamp(this.food / this.now.food); }
  get ready(): boolean { return this.alive && !this.adult && this.food >= this.now.food; }
  get hunted(): boolean { return this.alive && (this.now.length < PREY_LENGTH || this.soft > 0.15); }

  eat(): void { this.eaten++; if (!this.adult) this.food = Math.min(this.now.food, this.food + 1); }

  /** Call every frame with whether the player is holding still to moult. Returns true at the moment the shell splits. */
  moult(dt: number, holding: boolean): boolean {
    if (!this.ready || !holding) { this.moulting = Math.max(0, this.moulting - dt / MOULT_TIME * 2); return false; }
    this.moulting += dt / MOULT_TIME; if (this.moulting < 1) return false;
    this.moulting = 0; this.stage++; this.food = 0; this.soft = 1; this.wound = 0;
    this.scar = this.scar > 0.3 ? this.scar * 0.5 : 0; // trilobites regrew damaged parts over several moults
    return true;
  }

  /** Being caught. A hard-shelled animal gets away once; a second bite before healing, or any bite while soft, is fatal. */
  bite(): 'safe' | 'hurt' | 'dead' {
    if (!this.alive || this.grace > 0) return 'safe';
    if (this.soft > 0.15 || this.wound > 0) { this.alive = false; this.deaths++; return 'dead'; }
    this.wound = 1; this.scar = 1; this.grace = GRACE; return 'hurt';
  }

  update(dt: number): void {
    this.soft = Math.max(0, this.soft - dt / SOFT_TIME); this.wound = Math.max(0, this.wound - dt / WOUND_TIME); this.grace = Math.max(0, this.grace - dt);
    this.length = damp(this.length, this.now.length, 1.1, dt);
  }

  /** Back to the last moult: same size, hungry again, with a little time to get going. */
  restart(): void { this.alive = true; this.food = this.soft = this.wound = this.moulting = 0; this.grace = 12; this.length = this.now.length; }
  save(): Saved { return { stage: this.stage, scar: this.scar, deaths: this.deaths, eaten: this.eaten }; }
}
