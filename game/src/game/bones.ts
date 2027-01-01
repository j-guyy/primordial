import type { Bone, Hunt } from '../data/greenland-bones.ts';
import { clamp } from '../core/noise.ts';

/**
 * Between two lives: the grown animal looks for the bones of the next one. They lie about in the world it already knows. It pulls each out of the mud with its
 * mouth, and once all are found the next animal opens. Lengths are cm, times are seconds. No graphics here.
 */
export interface Finder { x: number; y: number; z: number; yaw: number; L: number }
export type HuntNews = 'near' | 'pull' | 'free' | 'whole';
/** Seconds between two pulls that count, and how long a piece takes to sink back by one pull when it is left alone. */ export const PULL = 0.42, SINK = 2.6;
/** What is left of it: the ones that were found before, whoever asks again. */
export class BoneHunt {
  readonly hunt: Hunt; readonly found: Set<string>; readonly news: { what: HuntNews; bone: Bone }[] = []; /** The piece it could pull at now. */ near: Bone | null = null; /** How far that one has come out, 0 to 1. */ readonly loose = new Map<string, number>(); private rest = 0; private since = 0; private told = new Set<string>();
  constructor(hunt: Hunt, found: Iterable<string> = []) { this.hunt = hunt; const all = new Set(hunt.bones.map((b) => b.id)); this.found = new Set([...found].filter((id) => all.has(id))); }
  get left(): Bone[] { return this.hunt.bones.filter((b) => !this.found.has(b.id)); }
  get done(): boolean { return !this.left.length; }
  /** How close the middle of the finder has to be. */ static reach = (L: number): number => 24 + L * 0.5;
  /** The nearest piece that still lies somewhere. */
  next(me: { x: number; z: number }): Bone | null { let best: Bone | null = null, d = 1e9; for (const b of this.left) { const k = Math.hypot(b.x - me.x, b.z - me.z); if (k < d) { d = k; best = b; } } return best; }
  update(dt: number, me: Finder, pull: boolean): void {
    this.rest = Math.max(0, this.rest - dt); this.since += dt; const b = this.next(me), d = b ? Math.hypot(b.x - me.x, b.z - me.z) : 1e9; this.near = b && d < BoneHunt.reach(me.L) ? b : null;
    if (b && d < BoneHunt.reach(me.L) * 2.4 && !this.told.has(b.id)) { this.told.add(b.id); this.news.push({ what: 'near', bone: b }); }
    for (const [id, v] of this.loose) if (id !== this.near?.id || this.since > 1.4) { const w = v - dt / SINK / 4; if (w <= 0) this.loose.delete(id); else this.loose.set(id, w); }
    if (!this.near || !pull || this.rest > 0) return; this.rest = PULL; this.since = 0; const n = this.near, v = (this.loose.get(n.id) ?? 0) + 1 / n.pulls;
    if (v < 0.999) { this.loose.set(n.id, v); this.news.push({ what: 'pull', bone: n }); return; }
    this.loose.delete(n.id); this.found.add(n.id); this.near = null; this.news.push({ what: 'free', bone: n }); if (this.done) this.news.push({ what: 'whole', bone: n });
  }
}

/** What has been found so far, for every animal that can be found. Animals outside it are always open. */
export class Finds {
  readonly hunts: Hunt[]; private found: Record<string, string[]> = {};
  constructor(hunts: Hunt[], saved?: unknown) { this.hunts = hunts; if (saved && typeof saved === 'object') for (const [k, v] of Object.entries(saved)) if (Array.isArray(v)) this.found[k] = v.filter((x) => typeof x === 'string'); }
  save(): Record<string, string[]> { return this.found; }
  of(id: string): { hunt: Hunt; have: number; all: number } | null { const hunt = this.hunts.find((h) => h.of === id); return hunt ? { hunt, have: hunt.bones.filter((b) => this.found[id]?.includes(b.id)).length, all: hunt.bones.length } : null; }
  complete(id: string): boolean { const f = this.of(id); return !f || f.have === f.all; }
  /** What an animal that has finished its life can go and look for. */
  after(id: string): Hunt | null { return this.hunts.find((h) => h.by === id && !this.complete(h.of)) ?? null; }
  begin(h: Hunt): BoneHunt { return new BoneHunt(h, this.found[h.of]); }
  note(h: BoneHunt): void { this.found[h.hunt.of] = [...h.found]; }
}
/** How the hovering outline comes and goes: 0 to 1 over its time. */
export const glow = (age: number, long: number): number => clamp(age / 0.5) * clamp((long - age) / 0.9);
