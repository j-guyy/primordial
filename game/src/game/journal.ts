import { CREATURES } from '../data/creatures.ts';

/** Which parts of the database are open: 0 not met, 1 seen, 2 observed, 3 understood. */
export type Level = 0 | 1 | 2 | 3;
export const LEVELS = ['Not met yet', 'Seen', 'Observed', 'Understood'] as const;

export class Journal {
  private level = new Map<string, Level>();
  /** Told about every new part, with the creature and the level it reached. */
  onNew: (id: string, level: Level) => void = () => {};

  constructor(saved?: Record<string, unknown> | null) {
    for (const c of CREATURES) { const v = saved?.[c.id]; if (c.ready && (v === 1 || v === 2 || v === 3)) this.level.set(c.id, v); }
  }
  of(id: string): Level { return this.level.get(id) ?? 0; }
  /** Opens one part. Parts open in order, so an early "understood" waits until the animal has been observed. */
  learn(id: string, to: Level): void { while (this.of(id) < to && this.of(id) === to - 1) { this.level.set(id, to); this.onNew(id, to); } }
  get met(): number { return this.level.size; }
  save(): Record<string, Level> { return Object.fromEntries(this.level); }
}
