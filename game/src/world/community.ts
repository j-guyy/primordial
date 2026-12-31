import * as THREE from 'three/webgpu';
import { BELL, GRIP, makeFlock, makeShells } from '../creature/fauna.ts';
import { Flock } from '../creature/kit.ts';
import { clamp, damp, noise2, wrapAngle } from '../core/noise.ts';
import { Shoal, sheltered, towards, type Danger, type Fish, type Style } from './shoal.ts';
import type { Terrain } from './terrain.ts';
import { HOME } from './bounds.ts';
import type { Obstacle } from './flora.ts';
import type { Bulk, Solids } from './solid.ts';
import { Need, Pasture, pursue, type Diet, type Food, type Web } from '../game/needs.ts';
import type { Body } from './apart.ts';
import { bearing, Helm } from './helm.ts';
import { cambrian } from './bodies.ts';

/** Sizes are typical adults in cm, kept within the range of the fossils. */
export const SIZE: Record<string, number> = { marrella: 2, waptia: 5, metaspriggina: 6, opabinia: 6, nectocaris: 5.6, sanctacaris: 8, hallucigenia: 2.6, ovatiovermis: 2.7, banffia: 7, wiwaxia: 3.6, haplophrentis: 3, canadaspis: 5, cambroraster: 22, burgessomedusa: 15, liangshanella: 0.32, elrathina: 2 };
/** Thick shell or stiff spines: ruinous for the thin limbs of Anomalocaris. */
export const ARMOURED = new Set(['hallucigenia', 'wiwaxia', 'haplophrentis', 'cambroraster', 'elrathina']);
// How many of each there are is a guess, chosen so that the sea feels alive; Metaspriggina was very rare at the main quarry.
const SWARMS: Record<string, { count: number; groups: number; style: Style }> = {
  marrella: { count: 26, groups: 2, style: { cruise: 2.2, flee: 7, dart: 13, low: 0.7, band: 2.4, spread: 7, full: 2, beat: 2.4, bulk: { front: 0.55, back: 0.45, wide: 0.2, tall: 0.09 }, diet: { lasts: 60, fills: 12, range: 30, wakes: 200, rests: 12 }, mud: true } },
  waptia: { count: 9, groups: 2, style: { cruise: 3.4, flee: 9, dart: 26, low: 1.6, band: 4, spread: 9, full: 5, beat: 2, bulk: { front: 0.7, back: 0.5, wide: 0.12, tall: 0.09 }, diet: { lasts: 75, fills: 22, range: 34, hunts: ['liangshanella', 'marrella'], sight: 13, chase: 5, wakes: 190, rests: 12 }, mud: true } }, // a flick of the tail sends it off
  metaspriggina: { count: 6, groups: 2, style: { cruise: 5, flee: 13, dart: 22, low: 4, band: 6, spread: 6, full: 6, beat: 1.5, bulk: { front: 0.5, back: 0.5, wide: 0.045, tall: 0.07 }, diet: { lasts: 80, fills: 18, range: 45, wakes: 240, rests: 10 }, mud: false } },
  canadaspis: { count: 18, groups: 2, style: { cruise: 1.7, flee: 7, dart: 14, low: 0.95, band: 0.5, spread: 11, full: 5, beat: 2.2, bulk: { front: 0.55, back: 0.52, wide: 0.1, tall: 0.12 }, diet: { lasts: 60, fills: 14, range: 32, wakes: 200, rests: 18 }, mud: true } }, // herds just off the mud
};
const LONERS: Record<string, number> = { opabinia: 2, nectocaris: 3, sanctacaris: 1, hallucigenia: 5, ovatiovermis: 3, banffia: 6, wiwaxia: 5, haplophrentis: 6, cambroraster: 1, burgessomedusa: 2, elrathina: 6, liangshanella: 60 };
/**
 * How the others live. What is known: Sidneyia had small trilobites like Elrathina in its gut, Waptia and Sanctacaris had limbs for catching soft prey, Cambroraster
 * raked or sieved the mud, Hallucigenia is found beside sponges, Ovatiovermis had limbs for sieving the water, and Banffia had mud in its gut.
 * Nectocaris probably took small prey with its tentacles; a close relative had swimming arthropods in its gut. The rest, and every number, is our guess.
 */
const DIETS: Record<string, Diet> = {
  opabinia: { lasts: 70, fills: 16, range: 30, hunts: ['liangshanella'], sight: 16, chase: 7, wakes: 200, rests: 14 },
  nectocaris: { lasts: 200, fills: 1, range: 0, hunts: ['liangshanella', 'marrella'], sight: 22, chase: 8, wakes: 180, rests: 12 },
  sanctacaris: { lasts: 85, fills: 1, range: 0, hunts: ['marrella', 'waptia'], sight: 34, chase: 9, wakes: 160, rests: 12 },
  hallucigenia: { lasts: 120, fills: 26, range: 40, wakes: 260, rests: 20 },
  ovatiovermis: { lasts: 90, fills: 30, range: 1, wakes: 220, rests: 18 },
  banffia: { lasts: 100, fills: 32, range: 20, wakes: 240, rests: 18 },
  wiwaxia: { lasts: 130, fills: 34, range: 16, wakes: 300, rests: 16 },
  haplophrentis: { lasts: 60, fills: 30, range: 1, wakes: 90, rests: 14 },
  cambroraster: { lasts: 90, fills: 22, range: 60, wakes: 400, rests: 8 },
  burgessomedusa: { lasts: 170, fills: 1, range: 0, hunts: ['metaspriggina', 'waptia', 'marrella'], sight: 45, chase: 25, wakes: 1e9, rests: 1 },
  elrathina: { lasts: 80, fills: 18, range: 22, wakes: 200, rests: 14 },
  liangshanella: { lasts: 40, fills: 10, range: 20, wakes: 200, rests: 8 },
};
/** Liangshanella keeps together in patches of this many, this far across. Its empty shells lie scattered over a square with sides of `FIELD` cm that repeats as you move. */
const PATCH = 10, PATCH_WIDE = 6, SHELLS = 170, FIELD = 130;
/** Banffia lies in groups: how many keep together, and how far across. */
const HERD = 6, HERD_WIDE = 13;
/** Too small for the limbs of Anomalocaris to close on. */
export const TINY = 1;
/** How much of a meal an animal is for its length, where that is less than it looks. */
export const FILLING: Record<string, number> = { canadaspis: 0.5 };
/** A crowd of Canadaspis this close, and this many, makes one animal among them hard to pick out. */
const CROWD = 11, MANY = 4;
/** How long a cloud of raked-up mud hides whatever is in it, in seconds, and how wide it gets. */
const MURK = 7, CLOUD = 5;

/** On the side of a sponge an Ovatiovermis reaches up as well as out: how far it folds even when it is at ease. */
const LEANS = 0.35;
/** The shapes of the others, for a length of 1. */
export const BULK: Record<string, Bulk> = { opabinia: { front: 0.82, back: 0.5, wide: 0.16, tall: 0.08 }, nectocaris: { front: 0.5, back: 0.5, wide: 0.19, tall: 0.06 }, sanctacaris: { front: 0.56, back: 0.5, wide: 0.2, tall: 0.09 }, hallucigenia: { front: 0.45, back: 0.45, wide: 0.09, tall: 0.08 }, ovatiovermis: { front: 0.5, back: 0.3, wide: 0.2, tall: 0.1 }, banffia: { front: 0.5, back: 0.5, wide: 0.11, tall: 0.09 }, wiwaxia: { front: 0.45, back: 0.5, wide: 0.3, tall: 0.25 }, haplophrentis: { front: 0.42, back: 0.5, wide: 0.28, tall: 0.1 }, cambroraster: { front: 0.5, back: 0.5, wide: 0.36, tall: 0.09 }, burgessomedusa: { front: 0.18, back: 0.18, wide: 0.18, tall: 0.18 }, elrathina: { front: 0.5, back: 0.5, wide: 0.26, tall: 0.1 } };
/** Cambroraster as a set of balls, for a length of 1: across, along and radius. */
const PLATE: [number, number, number][] = [[0, 0.4, 0.07], [0, 0.25, 0.085], [0, 0.1, 0.085], [0, -0.05, 0.07], [0, -0.2, 0.055], [0, -0.35, 0.045], ...[-1, 1].flatMap((s): [number, number, number][] => [[s * 0.14, 0.36, 0.07], [s * 0.13, 0.22, 0.08], [s * 0.13, 0.08, 0.07], [s * 0.25, 0.26, 0.065], [s * 0.25, 0.12, 0.065], [s * 0.25, -0.02, 0.055], [s * 0.3, 0.05, 0.055], [s * 0.29, -0.14, 0.045]])];

/** Harmless animals of the mud that live closer together around a very small player, whose whole world is a few steps wide. */
const CLOSE = new Set(['marrella', 'liangshanella', 'elrathina', 'banffia', 'haplophrentis']);
/** How far off the camera stands from an animal for which the sea is as wide as it is built, and the least share of that width for a smaller one. */
const LENS = 13, LEAST = 0.36;

/** A swarm that turns up out of the picture, and whose animals curve and lean into their turns. */
class Herd extends Shoal {
  /** Whether something this long would be seen turning up at a place. */ seen: (x: number, z: number, length: number) => boolean = () => false;
  static leaning(art: Flock): Flock { const set = art.set.bind(art); art.set = (i, p, length, yaw, pitch, phase, effort, act = 0) => { const turn = (p as Partial<Fish>).helm?.turn ?? 0; set(i, p, length, yaw, pitch, phase, effort, act, clamp(turn * 0.09, -0.22, 0.22), clamp(-turn * 0.14, -0.42, 0.42)); }; return art; }
  override settle(g: number, x: number, z: number, near: number, far: number, length: number, way = NaN): void {
    for (const f of this.list) if (f.group === g && f.alive && this.seen(f.x, f.z, length) && Math.hypot(f.x - x, f.z - z) < far) return; // some of them are still in view
    for (let k = 0; k < 24; k++) { const a = towards(way), r = near + Math.random() * (far - near), X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (Math.hypot(X, Z) < this.range && !this.seen(X, Z, length)) { super.settle(g, X, Z, 0, 0, length); return; } }
    super.settle(g, x, z, near, far, length, way);
  }
}

/** One animal that is not part of a swarm. */
export interface Loner { id: string; need: Need; /** In somebody's mouth, who says where it is. */ held: boolean; i: number; x: number; y: number; z: number; yaw: number; pitch: number; bend: number; length: number; phase: number; speed: number; act: number; timer: number; mood: 'go' | 'stop' | 'work' | 'flee'; goal: number; gone: number; path: { x: number; y: number; z: number; yaw: number }[]; along: number; way: number; helm: Helm; /** Which way it slips off when it flees, for how long it still walks clear of something it ran into, and whether it is on its way back to where the others are. */ slant: number; snag: number; homing: boolean; /** How hard it rows, which changes little by little. */ row: number; /** Where the water carries it. */ drift: { x: number; z: number } }
export type Local = { id: string; x: number; y: number; z: number; length: number; fish?: Fish; loner?: Loner };
/** Finds the surface of a sponge from outside, at one height. */
export type Stem = (o: Obstacle, angle: number, y: number) => THREE.Vector3 | null;

/** Everything that shares the sea with the player and is neither played nor feared. It lives around whichever animal is chosen. */
export class Community {
  readonly root = new THREE.Group(); readonly swarms: { id: string; shoal: Shoal }[] = []; readonly loners: Loner[] = []; readonly size = SIZE; private art: Record<string, Flock> = {}; private stones: Obstacle[] = []; private look = 0; private edge = HOME; /** Loners further off than this turn back towards the player. */ private stray = 60; private last = { x: 0, z: 0 }; private pace = { x: 0, z: 0 }; private fresh = true; private clouds: { x: number; z: number; age: number }[] = []; private raked = 0; private bared = 5; private mark = { x: 0, z: 0, t: 0 }; private backing = 0; private veer = 1; private shells: Flock; private lie: number[][] = []; /** Where the shells were last laid out around. */ private laid = { x: NaN, z: 0 }; /** Which way the camera looks, once it is known, and how much closer together the small ones live. */ private gaze = NaN; private tight = 1;
  /** What grows and lies on the mud here, and who could catch whom. Everybody feeds from the same mud. */
  readonly pasture = new Pasture(4, 24); readonly web: Web<any> = {
    pasture: this.pasture, quarry: (kinds: string[], p: { x: number; y: number; z: number }, reach: number) => this.quarry(kinds, p, reach), there: (t: Fish | Loner) => ('group' in t ? t.alive : t.gone <= 0),
    frighten: (t: Fish | Loner, from: { x: number; z: number }) => { if ('group' in t) this.shoalOf(t).startle(t, from); else { t.need.startle(); t.mood = 'flee'; t.timer = 1; t.goal = Math.atan2(t.x - from.x, t.z - from.z) + (Math.random() - 0.5) * 1.6; } },
    hold: (t: Fish | Loner, at: { x: number; y: number; z: number }, share: number, yaw: number) => { this.hold('group' in t ? { ...at, id: t.id, length: t.length, fish: t } : { ...at, id: t.id, length: t.length, loner: t }, at, share, yaw, (t.phase += 0.3)); },
    take: (t: Fish | Loner) => { if (t.length > 1) this.pasture.drop(t.x, t.z, 2.5); if ('group' in t) this.shoalOf(t).take(t); else { t.gone = 25; t.held = false; } },
  };
  /** Food for Hallucigenia: it feeds at sponges, not on the mud. */
  private stand: Food = { cell: 2, at: () => 0.8, eat: (_x, _z, bite) => bite, best: (p, range) => { let to = { x: p.x, z: p.z }, d = range; for (const o of this.stones) { const l = Math.hypot(o.x - p.x, o.z - p.z); if (l < d && l > 0.1) { d = l; to = { x: o.x + ((p.x - o.x) / l) * (o.r + 1.4), z: o.z + ((p.z - o.z) / l) * (o.r + 1.4) }; } } return to; } };
  /** Food for Ovatiovermis: clouds of tiny things that the current carries past. It waits for them where it is. */
  private stream: Food = { cell: 2, at: (x, z) => clamp((noise2((x - this.clock * 0.9 + 9000) / 16, (z + 9000) / 16, 57) - 0.25) * 2), eat: (x, z, bite) => bite * this.stream.at(x, z), best: (p) => ({ x: p.x, z: p.z }) }; private clock = 0;
  private shoalOf(f: Fish): Shoal { return this.swarms.find((s) => s.id === f.id)!.shoal; }
  /** The closest of these kinds within reach that nobody holds and that is not down among the stems. */
  quarry(kinds: string[], p: { x: number; y: number; z: number }, reach: number): Fish | Loner | null {
    let best: Fish | Loner | null = null, d = reach; const look = (t: Fish | Loner) => { if (t.held || Math.abs(t.x - p.x) > d || Math.abs(t.z - p.z) > d) return; const l = Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z); if (l < d && (t.length < TINY || !sheltered(this.stones, t.x, t.y, t.z, 0.6))) { d = l; best = t; } };
    for (const { id, shoal } of this.swarms) if (kinds.includes(id)) for (const f of shoal.list) if (f.alive) look(f); for (const l of this.loners) if (l.gone <= 0 && kinds.includes(l.id)) look(l); return best;
  }
  /** Told where Cambroraster has just laid the mud bare behind it. */
  onRake: (x: number, z: number) => void = () => {};

  private terrain: Terrain; private rocks: Obstacle[]; private solids: Solids; readonly stem: Stem; private puff: (x: number, y: number, z: number, strength: number) => void;
  constructor(terrain: Terrain, rocks: Obstacle[], solids: Solids, stem: Stem, puff: (x: number, y: number, z: number, strength: number) => void, detail: number, share = 1) {
    this.terrain = terrain; this.rocks = rocks; this.solids = solids; this.stem = stem; this.puff = puff;
    for (const id in SWARMS) { const s = SWARMS[id], n = Math.max(s.groups * 3, Math.round(s.count * share)), art = makeFlock(id, n, detail), shoal = new Herd(terrain, rocks, solids, n, s.groups, 0, HOME, Herd.leaning(art), s.style, id); shoal.web = this.web; shoal.seen = (x, z, length) => this.seen(x, z, length); this.swarms.push({ id, shoal }); this.root.add(art.mesh); }
    this.shells = makeShells(SHELLS, detail); this.root.add(this.shells.mesh); for (let i = 0; i < SHELLS; i++) this.lie.push([Math.random() * FIELD, Math.random() * FIELD, Math.random() * 6.28, 0.15 + Math.random() * 0.25, (Math.random() - 0.5) * 0.5]);
    for (const id in LONERS) { this.art[id] = makeFlock(id, LONERS[id], detail); this.root.add(this.art[id].mesh); for (let i = 0; i < LONERS[id]; i++) this.loners.push({ id, need: new Need(), held: false, i, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, bend: 0, length: SIZE[id] * (0.8 + 0.25 * Math.random()), phase: Math.random() * 6, speed: 0, act: 0, timer: 1, mood: 'go', goal: 0, gone: 0, path: [], along: 0, way: 1, helm: new Helm(), slant: 0, snag: 0, homing: false, row: 0.95, drift: { x: 0, z: 0 } }); }
  }

  /** Brings everything near a point, as when a life begins. */
  gather(x: number, z: number, near: number, far: number, edge: number): void {
    this.edge = edge; this.fresh = false; this.gaze = NaN; for (const { id, shoal } of this.swarms) { shoal.range = edge; for (let g = 0; g < SWARMS[id].groups; g++) shoal.settle(g, x, z, near, g ? far : (near + far) / 2, SIZE[id]); } for (const l of this.loners) this.settle(l, x, z, near, far);
  }

  /** Would an animal this long be seen here? In the haze or far to the side it is not. */
  private seen(x: number, z: number, length: number): boolean { const e = Flock.eye, dx = x - e.x, dz = z - e.z; return !Number.isNaN(this.gaze) && Math.hypot(dx, dz) < length * 75 && Math.abs(wrapAngle(Math.atan2(dx, dz) - this.gaze)) < 0.78; }
  private settle(l: Loner, x: number, z: number, near: number, far: number, way = NaN): void {
    const had = l.need.reset(); if (had) had.held = false; l.held = false; l.helm.rest(); l.snag = l.drift.x = l.drift.z = 0; l.homing = false; l.bend = 0;
    if (l.id === 'cambroraster' || l.id === 'burgessomedusa') { near += 16; far += 16; } // big, or best kept clear of at first
    l.gone = 0; l.act = 0; l.mood = 'go'; l.timer = 1 + Math.random() * 6; l.path = []; l.speed = 0;
    const base = l.i - (l.i % PATCH), first = l.id === 'liangshanella' && l.i % PATCH ? this.loners.find((o) => o !== l && o.id === l.id && o.i >= base && o.i < base + PATCH && o.gone <= 0 && Math.hypot(o.x - x, o.z - z) < far * 1.3) : null; // the first of its patch, or whoever is left of it
    if (first) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * PATCH_WIDE; l.x = first.x + Math.cos(a) * r; l.z = first.z + Math.sin(a) * r; l.yaw = l.goal = Math.random() * 6.28; l.y = this.terrain.height(l.x, l.z); l.pitch = 0; return; }
    const herd = l.id === 'banffia' && l.i % HERD ? this.herd(l) : null; if (herd && Math.hypot(herd.x - x, herd.z - z) > near) { for (let k = 0; k < 12; k++) { const a = Math.random() * 6.28, r = (0.4 + 0.6 * Math.random()) * HERD_WIDE; l.x = herd.x + Math.cos(a) * r; l.z = herd.z + Math.sin(a) * r; if (Math.hypot(l.x, l.z) < this.edge && !this.rocks.some((o) => Math.hypot(o.x - l.x, o.z - l.z) < o.wide + l.length * 0.6) && !this.loners.some((o) => o !== l && o.id === l.id && o.gone <= 0 && Math.hypot(o.x - l.x, o.z - l.z) < l.length * 0.6)) break; } l.yaw = l.goal = Math.random() * 6.28; this.ground(l, 0.1); return; }
    if (l.id === 'hallucigenia' && l.i % 5 < 2 && this.climb(l, x, z, near, far)) return; // some are on sponges: a few fossils lie beside Vauxia
    if (l.id === 'ovatiovermis' && this.rocks.length) { if (!this.climb(l, x, z, near, far)) l.gone = 2; return; } // it needs something hard to hold on to, and tries again if there is no room
    for (let k = 0; k < 20; k++) { const a = towards(way), r = near + Math.random() * (far - near), X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, d = Math.max(1, Math.hypot(X, Z) / this.edge); l.x = X / d; l.z = Z / d; if (!this.rocks.some((o) => Math.hypot(o.x - l.x, o.z - l.z) < o.wide + (l.id === 'cambroraster' ? l.length * 0.5 : l.id === 'burgessomedusa' ? 4 : l.length)) && (k > 16 || !this.seen(l.x, l.z, l.length))) break; }
    l.yaw = l.goal = Math.random() * 6.28; l.y = this.terrain.height(l.x, l.z) + (l.id === 'sanctacaris' || l.id === 'nectocaris' ? 5 : l.id === 'opabinia' ? 3 : l.id === 'cambroraster' ? 2.2 : l.id === 'burgessomedusa' ? 12 : 0); l.pitch = 0;
  }
  /** The Banffia that the others of its group keep close to. */
  private herd(l: Loner): Loner | null { const o = this.loners.find((o) => o.id === l.id && o.i === l.i - (l.i % HERD)); return o && o !== l && o.gone <= 0 && !o.held ? o : null; }
  /** Puts a Hallucigenia or an Ovatiovermis on the side of a sponge and works out a line for it to climb along. Ovatiovermis takes Hazelia, the commonest sponge where it was found, and sits well above the mud. */
  private climb(l: Loner, x: number, z: number, near: number, far: number): boolean {
    const all = this.rocks.filter((o) => { const d = Math.hypot(o.x - x, o.z - z); return d > near && d < far; }), stands = l.id === 'ovatiovermis', thin = all.filter((o) => o.slim !== stands);
    for (let k = 0; k < 8 && all.length; k++) {
      const from = k < 4 && thin.length ? thin : all, o = from[Math.floor(Math.random() * from.length)], a = Math.random() * 6.28, low = this.terrain.height(o.x, o.z) + (stands ? 1.2 + Math.random() * Math.max(0.5, o.h * 0.75 - 2.4) : 0.9 + Math.random() * 1.2), path: Loner['path'] = [];
      for (let i = 0; i < 6; i++) { const p = this.stem(o, a, low + i * 0.4), last = path[path.length - 1]; if (!p || (last && Math.hypot(p.x - last.x, p.z - last.z) > 0.42)) break; path.push({ x: p.x, y: p.y, z: p.z, yaw: a + Math.PI }); }
      if (path.length < 3 || this.loners.some((n) => n !== l && n.gone <= 0 && n.path.length > 0 && Math.hypot(n.path[0].x - path[0].x, n.path[0].z - path[0].z) < l.length * 1.6)) continue; l.path = path; // not where another one climbs
      // Only where there is room for its body between the branches, all the way along.
      let room = true; for (let t = 0; t <= path.length - 1 && room; t += 0.25) { if (stands) { this.plant(l, this.perch(l, t, 0), LEANS); if (this.solids.depth(l, l.yaw, l.pitch + GRIP.rise, l.length, BULK.ovatiovermis) > 0.12) room = false; continue; } const q = this.perch(l, t); for (const lean of [-0.12, 0.12]) if (this.solids.depth(q, q.yaw, Math.PI / 2 - q.lean + lean, l.length, BULK.hallucigenia) > 0.02) room = false; } if (!room) { l.path = []; continue; }
      l.along = Math.random() * (path.length - 1); l.way = 1; return true;
    }
    return false;
  }

  /** Where a climbing animal's body is at some point of its line, standing on its legs, and how the surface leans there. */
  /** Stands an Ovatiovermis on a spot, `down` (0 to 1) of the way folded flat against it. It turns about the claws it holds on with. */
  private plant(l: Loner, q: { x: number; y: number; z: number; yaw: number; lean: number }, down: number, turn = 0): void {
    l.yaw = q.yaw + turn; l.pitch = Math.PI / 2 - q.lean - down * 0.85; const s = Math.sin(l.yaw), c = Math.cos(l.yaw), sp = Math.sin(l.pitch), cp = Math.cos(l.pitch), y = GRIP.y * l.length, z = GRIP.z * l.length;
    l.x = q.x - (z * cp - y * sp) * s; l.y = q.y - (y * cp + z * sp); l.z = q.z - (z * cp - y * sp) * c;
  }
  private perch(l: Loner, along: number, out = 0.215 * l.length): { x: number; y: number; z: number; yaw: number; lean: number } {
    const i = Math.min(l.path.length - 2, Math.floor(along)), t = along - i, a = l.path[i], b = l.path[i + 1], s = Math.sin(a.yaw), c = Math.cos(a.yaw);
    return { x: a.x + (b.x - a.x) * t - s * out, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t - c * out, yaw: a.yaw, lean: clamp(Math.atan2((b.x - a.x) * s + (b.z - a.z) * c, b.y - a.y), -0.5, 0.5) };
  }

  /** `near` and `far` set how close newcomers appear; dangers are what the animals flee from. */
  update(dt: number, me: { x: number; y: number; z: number }, dangers: Danger[], near: number, far: number, edge: number): void {
    if ((this.look -= dt) < 0) { this.look = 0.7; this.stones = this.rocks.filter((o) => Math.hypot(o.x - me.x, o.z - me.z) < far * 1.5 + 20); this.laid.x = NaN; }
    if (!(Math.hypot(me.x - this.laid.x, me.z - this.laid.z) < 1)) this.strew(me);
    if (this.fresh) this.gather(me.x, me.z, near, far, edge); this.edge = edge;
    const back = far * 0.7, off = far * 1.1; // whatever was left behind turns up again too far away to be seen arriving, and ahead of a player on the move
    const dx = me.x - this.last.x, dz = me.z - this.last.z, jump = Math.hypot(dx, dz) > 20; this.last = { x: me.x, z: me.z }; this.pace.x = jump ? 0 : damp(this.pace.x, dx / Math.max(dt, 1e-3), 0.4, dt); this.pace.z = jump ? 0 : damp(this.pace.z, dz / Math.max(dt, 1e-3), 0.4, dt); const way = Math.hypot(this.pace.x, this.pace.z) > 1.5 ? Math.atan2(this.pace.z, this.pace.x) : NaN;
    { const e = Flock.eye, ex = me.x - e.x, ez = me.z - e.z, off = Math.hypot(ex, me.y - e.y, ez); if (off < 400 && !jump) { this.gaze = Math.atan2(ex, ez); this.tight = damp(this.tight, clamp(off / LENS, LEAST, 1), 1.5, dt); } else this.gaze = NaN; }
    this.clock += dt; this.pasture.update(dt); const wary = [...dangers, ...this.hazards]; for (const c of this.clouds) c.age += dt; if (this.clouds[0]?.age > MURK) this.clouds.shift();
    for (const { id, shoal } of this.swarms) { shoal.range = edge; const t = CLOSE.has(id) ? this.tight : 1; shoal.update(dt, wary, me, SIZE[id], back * t, off * t, way); }
    for (const l of this.loners) {
      const t = CLOSE.has(l.id) ? this.tight : 1, from = back * t * (l.id === 'liangshanella' ? t : 1), to = off * t; this.stray = far * 0.7 * t;
      if (l.held) { l.helm.rest(); continue; } if (l.gone > 0) { l.gone -= dt; if (l.gone <= 0) { this.settle(l, me.x, me.z, from, to, way); if (l.id === 'liangshanella' && l.i % PATCH === 0) this.rejoin(l, me, from, to); } else { this.art[l.id].set(l.i, l, 0, 0, 0, 0, 0); continue; } }
      const away = Math.hypot(l.x - me.x, l.z - me.z); if (away > far * 1.5 * t && (away > far * 2.6 || !this.seen(l.x, l.z, l.length))) this.settle(l, me.x, me.z, from, to, way); // never while somebody looks at it
      let scare: Danger | null = null; for (const d of dangers) if (Math.hypot(l.x - d.x, l.y - d.y, l.z - d.z) < d.reach * (d.speed > 14 ? 1 : 0.6 * l.need.nerve)) scare = d;
      if (scare && l.id !== 'cambroraster' && l.id !== 'burgessomedusa') { const had = l.need.startle(); if (had) had.held = false; }
      const follows = l.id === 'liangshanella' && l.i % PATCH > 0; if (!follows) { const ate = l.need.update(dt, l, DIETS[l.id], l.id === 'hallucigenia' ? { pasture: this.stand } : l.id === 'ovatiovermis' ? { pasture: this.stream } : this.web); if (ate) this.web.take(ate); }
      if (l.id === 'cambroraster') { this.rake(l, dt, me, dangers); continue; } if (l.id === 'burgessomedusa') { this.hang(l, dt, me); continue; }
      if (l.id === 'liangshanella') { this.scuttle(l, dt, me, scare); continue; }
      this[l.id === 'opabinia' || l.id === 'sanctacaris' || l.id === 'nectocaris' ? 'swim' : l.id === 'haplophrentis' ? 'sit' : l.id === 'ovatiovermis' ? 'reach' : 'crawl'](l, dt, me, scare);
    }
  }

  /** Names every sponge in the way that this one cannot pass over, `room` clear of its middle. `spread` counts in its lowest branches. */
  private around(l: Loner, view: number, room: number, spread = 0): void { for (const o of this.stones) { const ox = o.x - l.x, oz = o.z - l.z, r = o.r + (o.wide - o.r) * spread + room; if (Math.abs(ox) < view + r && Math.abs(oz) < view + r && l.y <= o.top) l.helm.shy(ox, oz, r, view); } }
  /** Turns its mind to a place, but never to one outside the sea, where the current would only send it back. */
  private aim(l: Loner, to: { x: number; z: number }, margin: number): void { const d = Math.max(1, Math.hypot(to.x, to.z) / (this.edge - margin)); l.goal = Math.atan2(to.x / d - l.x, to.z / d - l.z); }
  /** One that has strayed too far from a place goes back until it is well inside, instead of turning round at the line again and again. */
  private home(l: Loner, to: { x: number; z: number }, far: number): boolean { const d = Math.hypot(l.x - to.x, l.z - to.z); return (l.homing = d > far * (l.homing ? 0.75 : 1)); }
  private swim(l: Loner, dt: number, me: { x: number; z: number }, scare: Danger | null): void {
    const opabinia = l.id === 'opabinia', slick = l.id === 'nectocaris', floor = this.terrain.height(l.x, l.z); l.timer -= dt; let want = opabinia ? 3.2 : 5.5, height = opabinia ? 2.4 + l.i : (slick ? 4 + l.i * 1.3 : 5) + Math.sin(l.phase * 0.05) * 2;
    if (scare) { if (l.mood !== 'flee') l.slant = (Math.random() - 0.5) * 1.2; l.mood = 'flee'; l.timer = 1.6; l.goal = Math.atan2(l.x - scare.x, l.z - scare.z) + l.slant; }
    const N = l.need, go = l.mood === 'flee' ? null : pursue(dt, N, l, this.web); if (l.mood !== 'flee') { if (N.doing === 'feed' && opabinia) { l.mood = 'work'; l.timer = 0.5; } else if (N.doing === 'rest') { l.mood = 'stop'; l.timer = 0.5; } }
    if (l.timer <= 0) {
      { l.mood = 'go'; l.timer = 5 + Math.random() * 7; l.goal = Math.hypot(l.x - me.x, l.z - me.z) > this.stray ? Math.atan2(me.x - l.x, me.z - l.z) + (Math.random() - 0.5) * 1.6 : l.yaw + (Math.random() - 0.5) * 2.4; }
    }
    if (N.doing === 'seek' && N.goal && l.mood === 'go') this.aim(l, N.goal, 9); if (go) { l.mood = 'go'; l.goal = Math.atan2(go.x, go.z); }
    if (Math.hypot(l.x, l.z) > this.edge - 6) l.goal = Math.atan2(-l.x, -l.z);
    let act = opabinia ? 0 : Math.max(0, Math.sin(l.phase * 0.21)) ** 12 * 0.6;
    if (l.mood === 'flee') { want = opabinia ? 12 : 15; height += 3; }
    if (go) { want = opabinia ? 5.5 : 12.5; height = l.y - floor + go.y; act = go.d < l.length * 1.5 ? 0.9 : 0.35; } else if (N.doing === 'eat') { want = 1; act = 0.5 + 0.4 * Math.sin(l.phase * 2); } else if (l.mood === 'stop') { want = 0.15; height = l.length * 0.4; act = 0; }
    if (l.mood === 'work') { want = 0.25; height = l.length * 0.33; act = l.y - floor < l.length * 0.5 ? 0.62 + 0.38 * Math.sin(l.phase * 0.55) : 0; if (act > 0.93 && Math.random() < dt * 3) this.puff(l.x + Math.sin(l.yaw) * l.length * 0.62, floor + 0.1, l.z + Math.cos(l.yaw) * l.length * 0.62, 0.35); }
    // It curves round a sponge well before reaching it, and swings its whole weight into every turn.
    const hurry = l.mood === 'flee' || !!go, L = l.length, helm = l.helm, view = Math.min(go ? go.d : Infinity, L * 1.5 + 4 + l.speed * 1.2); this.around(l, view, (hurry ? 0.6 : 1.3) + L * 0.2);
    l.yaw = helm.to(l.yaw, helm.way(l.goal, l.yaw, dt), hurry ? 3.2 : bearing(l.speed, L, 1), hurry ? 24 : 2.2, dt); const turn = helm.turn; l.bend = damp(l.bend, clamp(turn, -1, 1) * 0.2, 5, dt); l.speed = helm.pace(l.speed, want, l.mood === 'flee' ? 13 : go ? 10 : 3, dt); l.act = damp(l.act, act, 5, dt);
    const up = helm.climb(clamp((floor + height - l.y) * (go ? 2.5 : 0.8), go ? -6 : -2.2, 2.2 + (go ? 4 : 0) + (l.mood === 'flee' ? 2 : 0)), hurry ? 12 : 5, dt); l.y += up * dt; l.x += Math.sin(l.yaw) * l.speed * dt; l.z += Math.cos(l.yaw) * l.speed * dt;
    const touch = this.solids.push(l, l.yaw, l.pitch, l.length, BULK[l.id]); if (touch.hit) { helm.touch(touch.twist, 1.5, 16, dt); l.speed *= Math.exp(-3 * dt); if (l.mood === 'go') l.goal = l.yaw; }
    l.y = Math.max(l.y, this.terrain.height(l.x, l.z) + l.length * 0.12);
    l.pitch = damp(l.pitch, l.mood === 'work' ? -0.16 : clamp(up / Math.max(3, l.speed), -0.4, 0.4), 2.5, dt); l.phase += dt * (3 + l.speed * 0.7); this.art[l.id].set(l.i, l, l.length, l.yaw, l.pitch, l.phase, 0.7 + clamp(l.speed / 12) * 0.5, l.act, l.bend, clamp(-turn * 0.2, -0.45, 0.45));
  }

  /** Cambroraster: ploughs slowly along just off the mud, raking it, and turns away from anything it would run into. */
  private rake(l: Loner, dt: number, me: { x: number; z: number }, dangers: Danger[]): void {
    l.timer -= dt; const floor = this.terrain.height(l.x, l.z), L = l.length, half = L * 0.42, S = Math.sin(l.yaw), C = Math.cos(l.yaw), away = Math.hypot(l.x - me.x, l.z - me.z);
    // It rakes where the mud is rich, moves on when it has raked it clean, and keeps an eye out for the next good place.
    const N = l.need; if (N.doing === 'feed' && l.mood !== 'work') { l.mood = 'work'; l.timer = 0; } if (N.doing !== 'feed' && l.mood === 'work') { l.mood = 'go'; l.timer = 0; }
    if (l.timer <= 0) { l.timer = 4 + Math.random() * 5; l.goal = away > this.stray ? Math.atan2(me.x - l.x, me.z - l.z) + (Math.random() < 0.5 ? -0.45 : 0.45) : l.yaw + (Math.random() - 0.5) * 1.8; } if (N.doing === 'seek' && N.goal && away < this.stray) this.aim(l, N.goal, 18);
    if (Math.hypot(l.x, l.z) > this.edge - 14) l.goal = Math.atan2(-l.x, -l.z);
    // As wide as a table and in no hurry, it swings out early round whatever it would run into, and leans into the turn.
    const helm = l.helm, view = L * 1.7, room = half * 1.05, shy = (x: number, z: number, r: number) => helm.shy(x - l.x, z - l.z, r + room, view); this.around(l, view, room, 1);
    for (const d of dangers) if (d.y < floor + 6) shy(d.x, d.z, 3.5); for (const o of this.loners) if (o !== l && o.gone <= 0 && ARMOURED.has(o.id) && !o.path.length) shy(o.x, o.z, o.length * 0.6);
    const back = this.backing > 0, clear = helm.way(back ? l.yaw + this.veer * 0.9 : l.goal, l.yaw, dt), heading = back ? l.yaw + this.veer * 0.9 : clear, bend = Math.abs(wrapAngle(heading - l.yaw)), aside = Math.abs(wrapAngle(clear - l.goal)) > 0.05, want = l.mood === 'work' ? 2.6 : N.doing === 'rest' ? 0.4 : 5;
    l.yaw = helm.to(l.yaw, heading, aside || back ? 0.55 : Math.min(0.35, 0.12 + l.speed * 0.09), 0.5, dt); const turn = helm.turn; l.bend = damp(l.bend, clamp(turn * 0.2, -0.1, 0.1), 3, dt); l.speed = helm.pace(l.speed, back ? -3 : want * (0.85 + 0.15 * Math.cos(bend)), 2.4, dt);
    // Wedged between sponges: back out while turning, then head off the new way.
    if (this.backing > 0 && (this.backing -= dt) <= 0) { l.goal = l.yaw; l.timer = 4; this.mark = { x: l.x, z: l.z, t: 2 }; }
    if (N.doing === 'rest') this.mark = { x: l.x, z: l.z, t: 4 }; // one that has only just woken up is not stuck
    if ((this.mark.t -= dt) <= 0) { if (this.backing <= 0 && N.doing !== 'rest' && Math.hypot(l.x - this.mark.x, l.z - this.mark.z) < 2) { this.backing = 2.5 + Math.random() * 1.5; this.veer = Math.random() < 0.5 ? -1 : 1; } this.mark = { x: l.x, z: l.z, t: 2 }; }
    l.x += S * l.speed * dt; l.z += C * l.speed * dt; const low = (this.terrain.height(l.x + S * L * 0.35, l.z + C * L * 0.35) + this.terrain.height(l.x - S * L * 0.35, l.z - C * L * 0.35)) / 2, side = Math.max(this.terrain.height(l.x + C * L * 0.3, l.z - S * L * 0.3), this.terrain.height(l.x - C * L * 0.3, l.z + S * L * 0.3));
    l.y = damp(l.y, Math.max(low, side - 0.6) + L * (l.mood === 'work' ? 0.105 : 0.16), 2, dt);
    const free = { x: l.x, y: l.y, z: l.z }, touch = this.solids.push(l, l.yaw, l.pitch, L, BULK.cambroraster); if (touch.hit) { // so heavy a body is eased off a sponge, not thrown off it
      const by = Math.min(1, (7 * dt) / (Math.hypot(l.x - free.x, l.y - free.y, l.z - free.z) || 1)); l.x = free.x + (l.x - free.x) * by; l.y = free.y + (l.y - free.y) * by; l.z = free.z + (l.z - free.z) * by; helm.touch(touch.twist, 0.55, 1.5, dt); l.speed *= Math.exp(-1.5 * dt); if (!aside && l.snag <= 0) { l.snag = 3; l.goal = l.yaw + (touch.twist < 0 ? -1.2 : 1.2); } } l.snag -= dt;
    l.act = damp(l.act, l.mood === 'work' ? 0.5 + 0.5 * Math.sin(l.phase * 0.5) : 0, 4, dt); l.pitch = damp(l.pitch, clamp(Math.atan2(this.terrain.height(l.x + S * 5, l.z + C * 5) - this.terrain.height(l.x - S * 5, l.z - C * 5), 10), -0.3, 0.3) - (l.mood === 'work' ? 0.05 : 0), 2, dt); l.phase += dt * (2 + l.speed * 0.6);
    if (l.mood === 'work') {
      if ((this.raked -= dt) <= 0) { this.raked = 0.16; const b = (Math.random() - 0.5) * L * 0.5, at = L * (Math.random() * 0.7 - 0.5); if (away < 90) this.puff(l.x + S * at + C * b, floor + 0.3, l.z + C * at - S * b, 2.6 + Math.random()); const last = this.clouds[this.clouds.length - 1], x = l.x - S * L * 0.3, z = l.z - C * L * 0.3; if (!last || last.age > 1.1) this.clouds.push({ x, z, age: 0 }); }
      if ((this.bared -= dt) <= 0) { this.bared = 6 + Math.random() * 4; this.onRake(l.x - S * L * 0.75, l.z - C * L * 0.75); }
    }
    this.art[l.id].set(l.i, l, L, l.yaw, l.pitch, l.phase, (l.row = damp(l.row, l.mood === 'work' ? 0.6 : 0.95, 3, dt)), l.act, l.bend, -turn * 0.4);
  }
  /** Burgessomedusa: beats slowly up and drifts down again, often close to the bottom, and sees nothing. */
  private hang(l: Loner, dt: number, me: { x: number; z: number }): void {
    l.timer -= dt; if (l.timer <= 0) { l.timer = 8 + Math.random() * 9; l.goal = Math.hypot(l.x - me.x, l.z - me.z) > this.stray ? Math.atan2(me.x - l.x, me.z - l.z) + (Math.random() - 0.5) * 1.4 : Math.random() * 6.28; if (Math.hypot(l.x, l.z) > this.edge - 8) l.goal = Math.atan2(-l.x, -l.z); l.act = 3.4 + Math.random() * 8; }
    // It has no eyes to hunt with, but drifts on longer where there is something about, and holds whatever blunders into its tentacles.
    const N = l.need, t = N.doing === 'hunt' ? N.prey : null; if (t) { l.goal = Math.atan2(t.x - l.x, t.z - l.z); l.act = clamp(t.y - this.terrain.height(l.x, l.z) + l.length * 0.25, 3.4, 12); }
    if (N.doing === 'hunt') for (const { shoal } of this.swarms) for (const f of shoal.list) if (f.alive && !f.held && N.doing === 'hunt' && Math.hypot(f.x - l.x, f.z - l.z) < l.length * BELL.wide + f.length * 0.5 && f.y < l.y - l.length * 0.1 && f.y > l.y - l.length * 0.55) { N.prey = f; N.seize(); }
    if (N.doing === 'eat') { if (N.meal?.held) this.web.hold(N.meal, { x: l.x, y: l.y - l.length * (0.12 + 0.2 * N.left), z: l.z }, N.left, l.yaw); else N.meal = null; }
    let gx = Math.sin(l.goal), gz = Math.cos(l.goal); for (const o of this.stones) { const x = l.x - o.x, z = l.z - o.z, d = Math.hypot(x, z) || 1, r = o.wide + 6; if (d < r && l.y - l.length * 0.5 < o.top) { gx += (x / d) * (r - d) * 0.9; gz += (z / d) * (r - d) * 0.9; } }
    const g = Math.hypot(gx, gz) || 1, stroke = Math.max(0, Math.sin(l.phase)), want = this.terrain.height(l.x, l.z) + (l.act || 7) - BELL.mouth * l.length; l.speed = damp(l.speed, 0.7 + stroke * 1.5, 2, dt); const D = l.drift; D.x = damp(D.x, (gx / g) * l.speed, 0.8, dt); D.z = damp(D.z, (gz / g) * l.speed, 0.8, dt); l.x += D.x * dt; l.z += D.z * dt; // a bag of water comes round slowly
    l.y += l.helm.climb(clamp((want - l.y) * 0.4, -0.7, 0.5 + stroke), 5, dt) * dt; this.solids.push(l, l.yaw, 0, l.length, BULK.burgessomedusa); l.y = Math.max(l.y, this.terrain.height(l.x, l.z) + l.length * 0.53);
    l.phase += dt * 1.7; l.yaw = l.helm.to(l.yaw, l.goal, 0.3, 0.25, dt); l.pitch = Math.PI / 2 - 0.16 - 0.05 * Math.sin(l.phase * 0.31); this.art[l.id].set(l.i, l, l.length, l.yaw, l.pitch, l.phase, 1);
  }
  outlines(): Iterable<Body> { return cambrian(this); }
  /** What small swimmers keep clear of besides the hunters. */
  get hazards(): Danger[] { return this.loners.filter((l) => l.gone <= 0 && (l.id === 'cambroraster' || l.id === 'burgessomedusa')).map((l) => ({ x: l.x, y: l.id === 'cambroraster' ? l.y : l.y + BELL.mouth * l.length, z: l.z, speed: 0, reach: l.id === 'cambroraster' ? l.length * 0.62 : 6.5 })); }
  /** The jellyfish whose tentacles touch a body of this half width at this point, if any. */
  stinging(p: { x: number; y: number; z: number }, half: number): Loner | null {
    return this.loners.find((l) => l.id === 'burgessomedusa' && l.gone <= 0 && Math.hypot(l.x - p.x, l.z - p.z) < l.length * (BELL.wide + 0.02) + half && p.y > l.y - l.length * 0.52 - half && p.y < l.y - l.length * 0.22) ?? null;
  }
  /** Is this point inside a cloud of raked-up mud? */
  murky(p: { x: number; y: number; z: number }): boolean { return this.clouds.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < Math.min(CLOUD, 2.5 + c.age * 1.6)) && p.y < this.terrain.height(p.x, p.z) + 5; }
  /** Is this point in among a herd of Canadaspis? */
  crowded(p: { x: number; z: number }): boolean { let n = 0; for (const f of this.swarms.find((s) => s.id === 'canadaspis')!.shoal.list) if (f.alive && Math.hypot(f.x - p.x, f.z - p.z) < CROWD) n++; return n >= MANY; }
  /** The two big ones as solid shapes: the shield and body of Cambroraster, and the bell of the jellyfish. */
  bulky(): number[][] {
    return this.loners.filter((l) => l.gone <= 0 && (l.id === 'cambroraster' || l.id === 'burgessomedusa')).map((l) => {
      const s = Math.sin(l.yaw), c = Math.cos(l.yaw), L = l.length; if (l.id === 'burgessomedusa') return [0.34, 0.2, 0.06, -0.08].flatMap((y) => [l.x, l.y + y * L, l.z, L * 0.15]);
      return PLATE.flatMap(([x, z, r]) => [l.x + (c * x + s * z) * L, l.y + Math.sin(l.pitch) * z * L + 0.01 * L, l.z + (c * z - s * x) * L, r * L]);
    });
  }

  /** Lays the empty shells out around a point. Each keeps its place on the mud, shrinks away towards the edge of the field, and only moves on once nothing is left to be seen of it. */
  private strew(me: { x: number; z: number }): void {
    this.laid = { x: me.x, z: me.z };
    this.lie.forEach(([a, b, yaw, length, lean], i) => { const x = a + Math.round((me.x - a) / FIELD) * FIELD, z = b + Math.round((me.z - b) / FIELD) * FIELD, far = Math.max(Math.abs(x - me.x), Math.abs(z - me.z)); this.shells.set(i, { x, y: this.terrain.height(x, z), z }, length * clamp((FIELD / 2 - far) / 15), yaw, 0, 0, 0, 0, 0, lean); });
  }
  /** Liangshanella: short runs over the mud with stops to feed, and a quick dash when something comes close. */
  /** The first of a patch was eaten: the next one takes its place among the others, not somewhere far away from them. */
  private rejoin(l: Loner, me: { x: number; z: number }, near: number, far: number): void {
    const rest = this.loners.filter((o) => o !== l && o.id === l.id && o.i > l.i && o.i < l.i + PATCH && o.gone <= 0 && !o.held), o = rest.find((o) => Math.hypot(o.x - me.x, o.z - me.z) > near && Math.hypot(o.x - me.x, o.z - me.z) < far) ?? rest[0]; if (o) { l.x = o.x + Math.random() - 0.5; l.z = o.z + Math.random() - 0.5; l.y = this.terrain.height(l.x, l.z); }
  }

  private scuttle(l: Loner, dt: number, me: { x: number; y: number; z: number }, scare: Danger | null): void {
    l.timer -= dt; const x = l.x - me.x, z = l.z - me.z, near = Math.hypot(x, l.y - me.y, z) < 2.2;
    if ((scare || near) && l.mood !== 'flee') { const from = scare ?? me; l.mood = 'flee'; l.timer = 0.5 + Math.random() * 0.7; l.goal = Math.atan2(l.x - from.x, l.z - from.z) + (Math.random() - 0.5) * 1.6; }
    else if (l.timer <= 0) {
      // The patch goes where its first one finds food, and stops there to feed.
      const first = this.loners.find((o) => o.id === l.id && o.i === l.i - (l.i % PATCH))!, N = first.need, on = N.doing === 'seek'; l.mood = l.mood === 'go' && !on ? 'stop' : 'go'; l.timer = l.mood === 'go' ? 0.8 + Math.random() * 1.8 : (N.still ? 3 : 1.5) + Math.random() * 4; l.goal = on && N.goal ? Math.atan2(N.goal.x - l.x, N.goal.z - l.z) + (Math.random() - 0.5) * 0.7 : l.yaw + (Math.random() - 0.5) * 2.4;
      if (first !== l && first.gone <= 0 && Math.hypot(first.x - l.x, first.z - l.z) > PATCH_WIDE) { l.goal = Math.atan2(first.x - l.x, first.z - l.z); if (Math.hypot(first.x - l.x, first.z - l.z) > PATCH_WIDE * 2) { l.mood = 'go'; l.timer = 2; } } // one that was left far behind does not stop on the way
    }
    this.around(l, 1.5, 0.4); const want = l.mood === 'flee' ? 4.5 : l.mood === 'go' ? 0.8 : 0; l.yaw = l.helm.to(l.yaw, want ? l.helm.way(l.goal, l.yaw, dt) : l.yaw, 5, 40, dt); l.speed = l.helm.pace(l.speed, want, 18, dt); l.x += Math.sin(l.yaw) * l.speed * dt; l.z += Math.cos(l.yaw) * l.speed * dt; l.phase += dt * (2 + l.speed * 11);
    this.ground(l, 0.27); this.art[l.id].set(l.i, l, l.length, l.yaw, l.pitch, l.phase, 0.25 + clamp(l.speed) * 0.75);
  }

  private crawl(l: Loner, dt: number, me: { x: number; z: number }, scare: Danger | null): void {
    l.timer -= dt; const N = l.need, runs = l.id === 'elrathina' && (scare || l.mood === 'flee'), going = (l.mood === 'go' && !scare) || runs; if (runs && scare) l.goal = Math.atan2(l.x - scare.x, l.z - scare.z); else if (N.doing === 'seek' && N.goal) { l.mood = 'go'; l.timer = Math.max(l.timer, 1); if (l.snag <= 0) this.aim(l, N.goal, 6); } else if (N.still && l.mood === 'go') { l.mood = 'stop'; l.timer = 2; }
    if (l.timer <= 0) { l.mood = l.mood === 'go' || N.doing === 'rest' ? 'stop' : 'go'; l.timer = l.mood === 'go' ? 6 + Math.random() * 10 : 2 + Math.random() * 4; if (l.mood === 'go') l.goal = l.yaw + (Math.random() - 0.5) * 1.8; }
    // While it feeds it creeps on slowly, so that it grazes a trail.
    let pace = (l.id === 'wiwaxia' ? 0.32 : l.id === 'elrathina' ? (runs ? 3 : 0.9) : l.id === 'banffia' ? 0.36 : 0.42) * (N.doing === 'feed' ? 0.6 : N.doing === 'seek' ? 1.25 : 1); if (l.path.length && going) { const end = l.path.length - 1, left = l.way > 0 ? end - l.along : l.along; pace *= clamp(left * 1.5 + 0.12); } // it slows down before the end of its line
    l.speed = l.helm.pace(l.speed, going ? pace : 0, 6, dt); l.phase += dt * l.speed * (l.id === 'wiwaxia' ? 9 : 7) + (l.id === 'banffia' ? dt * (N.doing === 'feed' ? 0.7 : 0.25) : 0);
    if (l.path.length) {
      l.along += (l.way * l.speed * dt) / 0.4; const end = l.path.length - 1; if (l.along > end || l.along < 0) { l.along = clamp(l.along, 0, end); l.way *= -1; l.mood = 'stop'; l.timer = 5 + Math.random() * 6; }
      const q = this.perch(l, l.along); l.pitch = damp(l.pitch || 1.57, Math.PI / 2 - q.lean, 3, dt); l.yaw = q.yaw; l.x = q.x; l.y = q.y; l.z = q.z;
      this.art[l.id].set(l.i, l, l.length, l.yaw, l.pitch, l.phase, 0.25 + Math.min(1, l.speed * 1.8)); return;
    }
    const herd = l.id === 'banffia' ? this.herd(l) : null, to = herd ?? me; if (this.home(l, to, herd ? HERD_WIDE * 1.3 : this.stray) && l.snag <= 0) l.goal = Math.atan2(to.x - l.x, to.z - l.z);
    // One that walks turns only as it goes, and round whatever it would run into.
    const L = l.length, b = BULK[l.id], helm = l.helm, was = l.yaw; this.around(l, L * 0.8 + 2, b.wide * L + 0.35, clamp(L / 6)); const way = helm.way(l.goal, l.yaw, dt); l.yaw = helm.to(l.yaw, way, (runs ? 3 : 0.45) * Math.min(1, l.speed / pace), runs ? 16 : 1.2, dt); l.x += Math.sin(l.yaw) * l.speed * dt; l.z += Math.cos(l.yaw) * l.speed * dt; l.snag -= dt;
    const free = { x: l.x, z: l.z }, most = 0.6 * dt, brace = (yaw: number, stiff: boolean) => this.solids.brace(l, yaw, b.back * L, b.wide * L, l.y - 0.2 * L, l.y + 0.7 * L, [], stiff); let held = brace(l.yaw, false);
    if (held.hit) { // pressed against something, it is turned along it no faster than it could turn itself, and then walks clear of it for a while
      if (Math.abs(held.yaw - was) > most) { l.x = free.x; l.z = free.z; held = brace(was + clamp(held.yaw - was, -most, most), true); } l.yaw = held.yaw; helm.turn = 0;
      if (l.snag <= 0) { l.snag = 4; const o = this.stones.reduce((n, q) => (Math.hypot(q.x - l.x, q.z - l.z) < Math.hypot(n.x - l.x, n.z - l.z) ? q : n)); l.goal = Math.atan2(l.x - o.x, l.z - o.z); }
    }
    this.ground(l, l.id === 'wiwaxia' ? 0 : l.id === 'elrathina' ? 0.07 : l.id === 'banffia' ? 0.1 : 0.215); this.art[l.id].set(l.i, l, l.length, l.yaw, l.pitch - (l.id === 'banffia' && N.doing === 'feed' ? 0.05 + 0.03 * Math.sin(l.phase) : 0), l.phase, l.id === 'wiwaxia' ? 1 : 0.25 + Math.min(1, l.speed * 1.8));
  }
  private sit(l: Loner, dt: number, me: { x: number; y: number; z: number }, scare: Danger | null): void { // shuts its lid when anything comes close, then opens slowly
    const close = scare || Math.hypot(l.x - me.x, l.y - me.y, l.z - me.z) < 3.2; l.act = damp(l.act, close ? 1 : l.need.doing === 'rest' ? 0.9 : 0, close ? 14 : 0.9, dt); l.phase += dt * 2.2; this.ground(l, 0.08); this.art[l.id].set(l.i, l, l.length, l.yaw, l.pitch + 0.13, l.phase, 1, l.act);
  }
  /** Ovatiovermis: stands on its back legs and combs the water with its front limbs. It folds flat when anything comes close, and only creeps on when the water brings nothing. */
  private reach(l: Loner, dt: number, me: { x: number; y: number; z: number }, scare: Danger | null): void {
    const N = l.need, open = l.path.length ? LEANS : 0; l.timer -= dt; if (scare || Math.hypot(l.x - me.x, l.y - me.y, l.z - me.z) < 3.6) { l.mood = 'flee'; l.timer = 2 + Math.random() * 2; } else if (l.timer <= 0) l.mood = 'stop';
    const shy = l.mood === 'flee', down = shy ? 1 : N.doing === 'rest' ? 0.6 : 0, feeds = N.doing === 'feed' && !shy; l.act = damp(l.act, down, shy ? 9 : 0.9, dt); l.phase += dt * (feeds ? 2.2 : 1.1) * (1 - 0.8 * l.act);
    // It draws its limbs past its mouth now and then while it feeds.
    const wipe = feeds ? 0.55 * Math.max(0, Math.sin(l.phase * 0.31 + l.i)) ** 10 : 0, turn = Math.sin(l.phase * 0.23 + l.i * 2) * 0.22 * (1 - l.act), end = l.path.length - 1; let q;
    if (end > 0) { l.speed = damp(l.speed, feeds && this.stream.at(l.x, l.z) < 0.12 ? 0.1 : 0, 2, dt); l.along += (l.way * l.speed * dt) / 0.4; if (l.along > end || l.along < 0) { l.along = clamp(l.along, 0, end); l.way *= -1; } q = this.perch(l, l.along, 0); }
    else q = { x: l.x, y: 0, z: l.z, yaw: l.goal, lean: Math.PI / 2 };
    this.plant(l, q, open + (1 - open) * l.act, turn); if (end <= 0) { l.x = q.x; l.z = q.z; l.y = this.terrain.height(l.x, l.z) - (GRIP.y * Math.cos(l.pitch) + GRIP.z * Math.sin(l.pitch)) * l.length; }
    this.art[l.id].set(l.i, l, l.length, l.yaw, l.pitch, l.phase, (feeds ? 1 : 0.55) * (1 - 0.8 * l.act), Math.max(l.act, wipe));
  }
  private ground(l: Loner, height: number): void { const s = Math.sin(l.yaw) * l.length * 0.4, c = Math.cos(l.yaw) * l.length * 0.4, a = this.terrain.height(l.x + s, l.z + c), b = this.terrain.height(l.x - s, l.z - c); l.y = (a + b) / 2 + height * l.length; l.pitch = Math.atan2(a - b, l.length * 0.8); }

  /** Every animal that is there now, for looking at and for catching. */
  *all(): Generator<Local> {
    for (const { id, shoal } of this.swarms) for (const f of shoal.list) if (f.alive) yield { id, x: f.x, y: f.y, z: f.z, length: f.length, fish: f };
    for (const l of this.loners) if (l.gone <= 0) yield { id: l.id, x: l.x, y: l.y, z: l.z, length: l.length, loner: l };
  }
  /** The slow animals of the sea floor, which stay put when something bumps into them. */
  lumps(): number[] { return this.loners.filter((l) => l.gone <= 0 && ARMOURED.has(l.id) && l.id !== 'cambroraster' && !l.path.length).flatMap((l) => [l.x, l.y + l.length * (l.id === 'wiwaxia' ? 0.2 : 0), l.z, l.length * 0.32]); }
  hidden(a: Local): boolean { return sheltered(this.rocks, a.x, a.y, a.z, 1); }
  /** Moves a caught animal to the mouth and shrinks it as it is eaten. */
  hold(a: Local, p: { x: number; y: number; z: number }, size: number, yaw: number, phase: number): void {
    if (a.fish) { a.fish.held = true; const s = this.swarms.find((x) => x.id === a.id)!.shoal; Object.assign(a.fish, { x: p.x, y: p.y, z: p.z, speed: 0, dart: 0 }); s.art.set(s.list.indexOf(a.fish), p, a.length * size, yaw, 0, phase, 1.4); }
    if (a.loner) { a.loner.held = true; Object.assign(a.loner, { x: p.x, y: p.y, z: p.z, speed: 0 }); this.art[a.id].set(a.loner.i, p, a.length * size, yaw, 0, phase, 1.4); }
  }
  take(a: Local): void { if (a.fish) this.swarms.find((x) => x.id === a.id)!.shoal.take(a.fish); if (a.loner) { a.loner.gone = 25; a.loner.held = false; const had = a.loner.need.reset(); if (had) had.held = false; } }
}
