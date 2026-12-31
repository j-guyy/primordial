import type { Walker } from '../creature/walker.ts';
import type { Swimmer } from '../creature/swimmer.ts';
import type { Darter } from '../creature/darter.ts';
import type { Stalker } from '../game/stalker.ts';
import type { Grazers } from '../game/grazers.ts';
import type { Appetite } from '../game/hunting.ts';
import type { Need } from '../game/needs.ts';
import type { Hunter } from '../game/hunter.ts';
import type { Overhead } from '../game/overhead.ts';
import type { Body, Place } from './apart.ts';
import { GRIP } from '../creature/fauna.ts';
import { BULK, type Community } from './community.ts';
import type { Dwellers } from './dwellers.ts';
import type { Lurkers } from './chengjiang.ts';
import type { Residents } from './residents.ts';
import type { Shoal } from './shoal.ts';
import type { Bulk } from './solid.ts';
import { SPECIES, type Tinies } from './tinies.ts';

/** The space each kind of animal takes up, as `Apart` needs it. One that is gone, or held by somebody, takes up none. */
type Height = (x: number, z: number) => number;
type More = Partial<Body>;
const shape = (b: Bulk, size: number) => ({ front: b.front * size, back: b.back * size, wide: b.wide * size, tall: b.tall * size });
/** Prey that an animal is after because it is hungry. It may touch that one, or it could never eat. */
const after = (t: { need?: Need<any> | null }): More => (t.need?.doing === 'hunt' && t.need.prey ? { touches: [t.need.prey] } : {});
/** Whom a walking hunter is after, if that is not the player. Every catch is known by what moves it about. */
const dish = (h: Appetite<Partial<{ bug: Place; grazer: { body: Walker }; loner: Place; walker: { body: Walker } }> & { x: number; z: number; length: number }> | undefined): Place | null => { const t = h?.after; return t ? t.bug ?? t.loner ?? (t.grazer ?? t.walker)?.body.position ?? null : null; };
/** One of the small animals of a place, which wanders towards a `goal`. */
export const wanderer = (t: { x: number; y: number; z: number; yaw: number; pitch: number; length: number; goal: number; need?: Need<any> }, b: Bulk, more: More = {}): Body => ({ at: t, x: t.x, y: t.y, z: t.z, yaw: t.yaw, pitch: t.pitch, ...shape(b, t.length), turn: (by) => { t.yaw += by; t.goal += by; }, ...after(t), ...more });
export const away = (t: { gone?: number; alive?: boolean; held?: boolean }) => (t.gone ?? 0) > 0 || t.alive === false || t.held === true;

export function walker(w: Walker, more: More = {}): Body {
  const A = w.anatomy, S = w.size, wide = A.width * 0.8 * S, half = A.half * S * (w.rolled > 0.5 ? 0.5 : 1), swims = w.altitude > 0.6 * S;
  return { at: w.position, x: w.position.x, y: w.position.y, z: w.position.z, yaw: w.yaw, pitch: 0, front: half, back: half, wide, tall: Math.min(wide, A.half * S * 0.35) * 0.8, floor: !swims, velocity: w.velocity, ...more };
}
export const swimmer = (m: Swimmer, more: More = {}): Body => ({ at: m.position, x: m.position.x, y: m.position.y, z: m.position.z, yaw: m.yaw, pitch: m.pitch, ...shape(m.fins.bulk, m.size), velocity: m.velocity, ...more });
export const darter = (m: Darter, length: number, more: More = {}): Body => ({ at: m.position, x: m.position.x, y: m.position.y, z: m.position.z, yaw: m.yaw, pitch: m.pitch, ...shape(m.oars.bulk, length), velocity: m.velocity, ...more });

/** Whether prey is still in front of a hunter's mouth. One that was missed is pushed aside by its body like anybody else. */
const ahead = (m: { x: number; z: number; yaw: number }, prey: Place, length: number): boolean => (prey.x - m.x) * Math.sin(m.yaw) + (prey.z - m.z) * Math.cos(m.yaw) > length * 0.3;

const STALKERS: Record<string, Bulk> = { falciscaris: { front: 0.5, back: 0.5, wide: 0.17, tall: 0.07 }, scorpion: { front: 0.5, back: 0.5, wide: 0.16, tall: 0.06 }, elder: { front: 0.5, back: 0.5, wide: 0.16, tall: 0.06 }, isoxys: { front: 0.5, back: 0.5, wide: 0.12, tall: 0.16 }, amplectobelua: { front: 0.5, back: 0.5, wide: 0.19, tall: 0.067 }, cambropachycope: { front: 0.5, back: 0.5, wide: 0.14, tall: 0.12 }, shadow: { front: 0.5, back: 0.5, wide: 0.055, tall: 0.04 } };
/** A hunter that stares and darts. It passes nobody by but its own `prey`, and only while it darts. */
export function stalker(id: string, m: Stalker, length: number, prey: Place | null, more: More = {}): Body {
  return { at: m, x: m.x, y: m.y, z: m.z, yaw: m.yaw, pitch: m.pitch, ...shape(STALKERS[id] ?? { front: 0.5, back: 0.5, wide: 0.16, tall: 0.14 }, length), touches: prey && m.mood !== 'roam' && m.mood !== 'notice' && ahead(m, prey, length) ? [prey] : [], turn: m.mood === 'roam' ? (by) => { m.yaw += by; m.lead(m.yaw + Math.sign(by) * 0.4, 0.4); } : undefined, ...more };
}
/** A straight shell that hangs head down. `y` is where the tips of its arms are, and the arms themselves may touch anything. */
export function hanging(m: Place & { length: number; h?: number; mood?: string }, y: number, more: More = {}): Body { const L = m.length; return { at: m, x: m.x, y: y + L * 0.72, z: m.z, yaw: 0, pitch: Math.PI / 2, front: L * 0.5, back: L * 0.5, wide: L * 0.07, tall: L * 0.07, ...more }; }
/** Hunters on the bottom may touch the player only once they are after it, and eat at close quarters. */
export function scorpion(s: { body: Walker; mind: Hunter; hunger?: Parameters<typeof dish>[0]; table?: { hunger: Parameters<typeof dish>[0] } | null }, player: Place | null): Body {
  const H = s.hunger ?? s.table?.hunger, other = dish(H), prey = other ?? (H?.other || H?.meal ? null : player), b = s.body, near = s.mind.mood === 'eat' || (s.mind.mood === 'chase' && !!prey && ahead({ x: b.position.x, z: b.position.z, yaw: b.yaw }, prey, b.anatomy.half * 2 * b.size));
  return walker(b, { touches: prey && near ? [prey] : [] });
}
export function overhead(o: Overhead, player: Place): Body {
  const a = o.after ?? o.meal, prey = a ? a.fish ?? a.loner ?? a : player, m = o.move, low = o.mind.mood === 'stoop' || o.mind.mood === 'strike';
  return swimmer(m, { touches: low && ahead({ x: m.position.x, z: m.position.z, yaw: m.yaw }, prey, 40 * m.size) ? [prey] : [] });
}
export function* shoal(s: Shoal): Generator<Body> { for (const f of s.list) if (!away(f)) yield { at: f, x: f.x, y: f.y, z: f.z, yaw: f.yaw, pitch: f.pitch, ...shape(s.style.bulk, f.length), turn: (by) => { f.yaw += by; }, ...after(f) }; }
export function* grazers(g: Grazers): Generator<Body> { for (const q of g.list) if (q.body.group.visible && !q.held) yield walker(q.body, { turn: (by) => { q.goal += by; } }); }

/** Burgess Shale. */
const SHRIMP: Bulk = { front: 0.5, back: 0.5, wide: 0.3, tall: 0.3 }, BELLS: Bulk = { front: 0.46, back: 0.2, wide: 0.16, tall: 0.16 }, WALKS = new Set(['hallucigenia', 'wiwaxia', 'haplophrentis', 'cambroraster', 'elrathina', 'banffia']);
export function* cambrian(c: Community): Generator<Body> {
  for (const { shoal: s } of c.swarms) yield* shoal(s);
  for (const l of c.loners) {
    if (away(l)) continue; if (l.id === 'burgessomedusa') { yield wanderer(l, BELLS, { own: true, turn: undefined }); continue; }
    yield wanderer(l, BULK[l.id] ?? SHRIMP, { floor: WALKS.has(l.id), rooted: l.path.length > 0 || l.id === 'haplophrentis' || l.id === 'ovatiovermis', ...(l.id === 'ovatiovermis' ? { pitch: l.pitch + GRIP.rise } : l.path.length ? { pitch: Math.PI / 2 } : {}) });
  }
}

/** Chengjiang. */
const DELTA: Record<string, Bulk> = {
  yunnanozoon: { front: 0.5, back: 0.5, wide: 0.07, tall: 0.12 }, haikouichthys: { front: 0.5, back: 0.5, wide: 0.065, tall: 0.09 }, isoxys: STALKERS.isoxys, leanchoilia: { front: 0.5, back: 0.5, wide: 0.13, tall: 0.09 },
  eoredlichia: { front: 0.5, back: 0.5, wide: 0.29, tall: 0.08 }, fuxianhuia: { front: 0.5, back: 0.5, wide: 0.16, tall: 0.06 }, kunmingella: { front: 0.5, back: 0.5, wide: 0.25, tall: 0.3 }, diandongia: { front: 0.3, back: 0.3, wide: 0.3, tall: 0.42 }, vetulicola: { front: 0.5, back: 0.5, wide: 0.085, tall: 0.15 }, microdictyon: { front: 0.5, back: 0.5, wide: 0.075, tall: 0.1 }, herpetogaster: { front: 0.24, back: 0.24, wide: 0.24, tall: 0.42 } };
export function* chengjiang(d: Dwellers, lurkers: Lurkers): Generator<Body> {
  for (const t of d.list) { const style = d.folk.species[t.kind].style; if (away(t) || style === 'lie') continue; yield wanderer(t, DELTA[t.id], { floor: style === 'walk' || style === 'stand', rooted: style === 'stand' }); }
  // Only the back of an Omnidens: whatever comes near the ring of teeth is its business.
  for (const o of lurkers.list) if (o.mind.up > 0.3) yield { at: o, x: o.x, y: o.y + o.length * 0.02, z: o.z, yaw: o.yaw, pitch: 0, ...shape({ front: 0.3, back: 0.48, wide: 0.11, tall: 0.075 }, o.length), rooted: true, floor: true };
}

/** Orsten. */
const TINY: Record<string, Bulk> = {
  rehbachiella: { front: 0.5, back: 0.5, wide: 0.16, tall: 0.13 }, skara: { front: 0.5, back: 0.5, wide: 0.1, tall: 0.09 }, oelandocaris: { front: 0.4, back: 0.5, wide: 0.2, tall: 0.1 },
  martinssonia: { front: 0.5, back: 0.5, wide: 0.13, tall: 0.09 }, hesslandona: { front: 0.48, back: 0.46, wide: 0.29, tall: 0.31 }, agnostus: { front: 0.45, back: 0.45, wide: 0.22, tall: 0.12 } }, SHUT: Bulk = { front: 0.26, back: 0.26, wide: 0.22, tall: 0.15 };
export function* orsten(tinies: Tinies): Generator<Body> { const seen = SPECIES.map(() => 0); for (const t of tinies.list) { const i = seen[t.kind]++; if (away(t) || tinies.crowded(i, t.kind)) continue; yield wanderer(t, t.id === 'agnostus' && t.act > 0.5 ? SHUT : TINY[t.id]); } }

/** Ohio. These lie or walk on the mud, and only know where they are on the map. What a touch of the player does to them is their own affair. */
export function* ohio(r: Residents, height: Height): Generator<Body> {
  const on = (t: { x: number; z: number; yaw: number }, b: Bulk, size: number, more: More): Body => ({ at: t, x: t.x, y: height(t.x, t.z) + b.tall * size, z: t.z, yaw: t.yaw, pitch: 0, ...shape(b, size), floor: true, own: true, ...more });
  for (const b of r.bugs) if (!b.pinned) yield on(b, b.act > 0.5 ? { front: 0.24, back: 0.24, wide: 0.24, tall: 0.2 } : { front: 0.5, back: 0.5, wide: 0.27, tall: 0.12 }, b.length, { turn: b.act > 0.2 ? undefined : (by) => { b.yaw += by; b.goal += by; } });
  for (const s of r.shells) if (s.deep < 0.5 && s.hop <= 0) yield on(s, { front: 0.34, back: 0.34, wide: 0.4, tall: 0.09 }, s.size, { flat: true, rooted: true });
  for (const s of r.stars) yield on(s, { front: 0.3, back: 0.3, wide: 0.3, tall: 0.1 }, s.span, { flat: true, rooted: true });
  for (const c of r.crawlers) yield on(c, { front: 0.45, back: 0.45, wide: 0.36, tall: 0.36 }, c.size, { turn: (by) => { c.yaw += by; } });
}
