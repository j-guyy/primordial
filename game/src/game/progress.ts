import { PERIODS } from '../periods/period.ts';
import { PLACES } from '../data/places.ts';
import { SHELVES } from '../data/record.ts';

/** While the game is being built, every period is open unless somebody chooses to earn them. Set this to false for the finished game. */
export const OPEN_AT_FIRST = true;
const ALL = 'primordial.allopen', EARNED = 'primordial.opened', WATCHED = 'primordial.films';

/** The period a place belongs to, and all periods with a place to go to, oldest first. */
export const periodOf = (place: string): string => PERIODS[PLACES[place].level].name;
export const CHAPTERS: string[] = [...new Set(SHELVES.map((s) => periodOf(s.place)))];
/** The next period with a place to go to, if there is one yet. */
export const after = (period: string): string | undefined => CHAPTERS[CHAPTERS.indexOf(period) + 1];

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
/**
 * Which periods can be visited. The next one opens once every life of all earlier ones is finished, as many as there are in the data.
 * What has been earned stays open, also when a later version of the game adds a life to an earlier period.
 */
export class Progress {
  /** Whether everything is open without being earned. */ private all = OPEN_AT_FIRST; private earned = new Set<string>(); private films = new Set<string>();
  private done: (id: string) => boolean; private store?: Store;
  constructor(done: (id: string) => boolean, store?: Store) {
    this.done = done; this.store = store;
    const list = (key: string) => { try { const v = JSON.parse(this.read(key) ?? '[]'); return new Set<string>(Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []); } catch { return new Set<string>(); } };
    const all = this.read(ALL); if (all) this.all = all === '1'; this.earned = list(EARNED); this.films = list(WATCHED); this.check();
  }
  private read(key: string): string | null { try { return this.store?.getItem(key) ?? null; } catch { return null; } }
  private write(key: string, value: string): void { try { this.store?.setItem(key, value); } catch { /* it still holds for this visit */ } }

  get everything(): boolean { return this.all; }
  set everything(on: boolean) { this.all = on; this.write(ALL, on ? '1' : '0'); }
  /** Lives that still have to be finished before this period opens, oldest place first, and how many there are in all. */
  missing(period: string): { left: { place: string; id: string }[]; of: number } {
    const before = SHELVES.filter((s) => CHAPTERS.indexOf(periodOf(s.place)) < CHAPTERS.indexOf(period)).flatMap((s) => s.players.map((id) => ({ place: s.place, id })));
    return { left: before.filter((x) => !this.done(x.id)), of: before.length };
  }
  /** Looks whether a finished life has opened a period, and names it. */
  check(): string | null { let fresh: string | null = null; for (const p of CHAPTERS.slice(1)) if (!this.earned.has(p) && !this.missing(p).left.length) { this.earned.add(p); fresh = p; } if (fresh) this.write(EARNED, JSON.stringify([...this.earned])); return fresh; }
  /** Whether it was opened by finishing lives, whatever the switch says. */
  won(period: string): boolean { return period === CHAPTERS[0] || this.earned.has(period); }
  open(period: string): boolean { return this.all || this.won(period); }
  visitable(place: string): boolean { return this.open(periodOf(place)); }

  /** Whether the film before a period has been shown or skipped here. */
  watched(period: string): boolean { return this.films.has(period); }
  watch(period: string): void { this.films.add(period); this.write(WATCHED, JSON.stringify([...this.films])); }
  /** For starting over. The switch stays as it is. */
  static forget(store: Store): void { store.removeItem(EARNED); store.removeItem(WATCHED); }
}
