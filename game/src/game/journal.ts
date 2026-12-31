import { CREATURES } from '../data/creatures.ts';

/** Which parts of the database are open: 0 not met, 1 seen, 2 observed, 3 understood. */
export type Level = 0 | 1 | 2 | 3;
export const LEVELS = ['Not met yet', 'Seen', 'Observed', 'Understood'] as const;

/** Seconds of watching, close by and in view, that count as observing an animal. */
export const WATCH = 7;

export class Journal {
  private level = new Map<string, Level>();
  /** Told about every new part, with the creature and the level it reached. */
  onNew: (id: string, level: Level) => void = () => {};

  constructor(saved?: Record<string, unknown> | null) {
    const seen = saved?.watched && typeof saved.watched === 'object' ? (saved.watched as Record<string, unknown>) : {};
    for (const c of CREATURES) { const w = seen[c.id]; if (Array.isArray(w)) this.watchers.set(c.id, new Set(w.filter((x) => typeof x === 'string'))); }
    for (const c of CREATURES) { const v = saved?.[c.id]; if (c.ready && (v === 1 || v === 2 || v === 3)) this.level.set(c.id, v); }
  }
  private watchers = new Map<string, Set<string>>(); private clock = new Map<string, number>();
  /** Adds watching time. Once observed, an animal is understood when it has been watched through the eyes of a second of the three. */
  watch(id: string, as: string, dt: number): void {
    const by = this.watchers.get(id) ?? new Set<string>(); if (this.of(id) < 1 || (by.has(as) && this.of(id) >= 2 && by.size < 2) || this.of(id) === 3) return;
    const k = `${id} ${as}`, t = (this.clock.get(k) ?? 0) + dt; this.clock.set(k, t); if (t < WATCH) return;
    by.add(as); this.watchers.set(id, by); this.learn(id, 2); if (by.size >= 2) this.learn(id, 3);
  }
  /** The same for one that watching alone does not open, because it is usually met in a chase: stay near it while it leaves you alone. */
  study(id: string, dt: number): void { if (this.of(id) < 1 || this.of(id) === 3) return; const k = `${id} study`, t = (this.clock.get(k) ?? 0) + dt; this.clock.set(k, t); if (t >= WATCH) this.learn(id, 2); if (t >= WATCH * 3) this.learn(id, 3); }
  of(id: string): Level { return this.level.get(id) ?? 0; }
  /** Opens one part. Parts open in order, so an early "understood" waits until the animal has been observed. */
  learn(id: string, to: Level): void { while (this.of(id) < to && this.of(id) === to - 1) { this.level.set(id, to); this.onNew(id, to); } }
  get met(): number { return this.level.size; }
  save(): Record<string, unknown> { return { ...Object.fromEntries(this.level), watched: Object.fromEntries([...this.watchers].map(([k, v]) => [k, [...v]])) }; }
}
