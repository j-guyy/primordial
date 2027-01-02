import { FishMotion } from '../creature/fish-motion.ts';
import * as THREE from 'three/webgpu';
import { swing } from '../core/motion.ts';
import { clamp, damp, lerp, noise2, rng, wrapAngle } from '../core/noise.ts';
import { deltaFlock } from '../creature/delta.ts';
import type { Flock } from '../creature/kit.ts';
import type { Ground } from '../creature/walker.ts';
import { dimness } from '../game/delta.ts';
import { Need, Pasture, pursue, type Diet, type Food, type Web } from '../game/needs.ts';
import type { Local } from './community.ts';
import type { Danger } from './shoal.ts';
import type { Bulk, Solids } from './solid.ts';
import { agile, climb, fresh, look, press, settleDown, steer, told, type Steered } from './steer.ts';

/** How each kind gets about. All of it is our guess, from the shape of its body. */
type Style = 'shoal' | 'zip' | 'walk' | 'hop' | 'lie' | 'stand' | /** One behind the other, each following the one ahead. */ 'file';
export interface Species { /** Bank into turns and coast between kicks. */ bank?: boolean; id: string; style: Style; length: [number, number]; count: number; /** Heights above the mud. */ high: [number, number]; /** How fast it goes without a push, how hard it pushes, and how many seconds lie between two pushes. */ pace: number; kick: number; beat: number; /** Which half it lives in: -1 near the river, 1 far from it, 0 both. */ side: -1 | 0 | 1; groups?: number; /** How high its middle is above the mud, in lengths, for one that walks or stands. */ lift?: number; /** It rolls up when something comes close, instead of running. */ rolls?: boolean; /** How many of a kind that stays in one place stand together. */ clump?: number; /** How fast one of about 4 units can turn after its prey, in radians per second. */ hunts?: number; /** How far off its course it may turn when it changes its mind, in radians both ways together. */ strays?: number }
/** Everybody small in one place: who they are, how they live, what they look like, and how a place suits those that live in one half of it. */
export interface Folk { species: Species[]; diets: Record<string, Diet>; flock(id: string, count: number, detail: number): Flock; dim(x: number): number }
export const DWELLERS: Species[] = [
  { id: 'yunnanozoon', style: 'shoal', length: [2.6, 5.6], count: 33, high: [5, 26], pace: 7, kick: 30, beat: 1, side: 0, groups: 4 },
  { id: 'haikouichthys', style: 'shoal', length: [1.8, 2.5], count: 34, high: [4, 13], pace: 6, kick: 26, beat: 0.8, side: -1, groups: 3 },
  { id: 'isoxys', style: 'zip', length: [2, 3.6], count: 9, high: [5, 24], pace: 5, kick: 32, beat: 1.3, side: 0 },
  { id: 'leanchoilia', style: 'zip', length: [2.6, 4.6], count: 8, high: [2.5, 9], pace: 4, kick: 13, beat: 1.8, side: 0 },
  { id: 'eoredlichia', style: 'walk', length: [5, 11], count: 6, high: [0, 0], pace: 3.4, kick: 0, beat: 4, side: 0 },
  { id: 'fuxianhuia', style: 'walk', length: [3.5, 8], count: 6, high: [0, 0], pace: 2.6, kick: 0, beat: 4, side: -1 },
  { id: 'kunmingella', style: 'hop', length: [0.35, 0.55], count: 70, high: [0.3, 1.8], pace: 0.9, kick: 5, beat: 1.6, side: -1 },
  { id: 'cricocosmia', style: 'lie', length: [3.2, 6], count: 13, high: [0, 0], pace: 0, kick: 0, beat: 5, side: -1 },
  { id: 'diandongia', style: 'stand', length: [1.2, 2.3], count: 32, high: [0, 0], pace: 0, kick: 0, beat: 3, side: -1 },
  { id: 'herpetogaster', style: 'stand', length: [2, 2.6], count: 15, high: [0, 0], pace: 0, kick: 0, beat: 3, side: 0, clump: 5 },
  { id: 'vetulicola', style: 'zip', length: [4.5, 7], count: 7, high: [3.5, 15], pace: 5, kick: 4, beat: 3, side: 0 },
  { id: 'microdictyon', style: 'walk', length: [3.6, 7.7], count: 5, high: [0, 0], pace: 1.1, kick: 0, beat: 5, side: 0, lift: 0.125 },
];
/**
 * How they live. Fuxianhuia shovelled mud into its mouth, and trilobites of this age dug down to worms; Isoxys and Leanchoilia had limbs for catching small prey. Vetulicola had mud in its gut, and Microdictyon may have fed on dead animals, so it goes to what others leave. The rest,
 * and every number, is our guess. Diandongia strains the water where it is and needs nothing else; Herpetogaster waits there for what the current brings.
 */
const DIETS: Record<string, Diet> = {
  yunnanozoon: { lasts: 70, fills: 18, range: 42, wakes: 230, rests: 12 },
  haikouichthys: { lasts: 55, fills: 14, range: 32, wakes: 200, rests: 12 },
  isoxys: { lasts: 170, fills: 1, range: 0, hunts: ['kunmingella'], sight: 20, chase: 4.5, wakes: 180, rests: 10 },
  leanchoilia: { lasts: 130, fills: 18, range: 30, hunts: ['kunmingella'], sight: 13, chase: 5, wakes: 180, rests: 12 },
  eoredlichia: { lasts: 90, fills: 20, range: 34, hunts: ['cricocosmia'], sight: 30, chase: 14, wakes: 220, rests: 16 },
  fuxianhuia: { lasts: 60, fills: 12, range: 30, wakes: 240, rests: 16 },
  vetulicola: { lasts: 75, fills: 20, range: 40, wakes: 230, rests: 12 },
  microdictyon: { lasts: 140, fills: 34, range: 28, wakes: 260, rests: 20 },
  herpetogaster: { lasts: 80, fills: 30, range: 1, wakes: 220, rests: 18 },
  kunmingella: { lasts: 40, fills: 9, range: 16, wakes: 200, rests: 8 },
};
const DELTA_FOLK: Folk = { species: DWELLERS, diets: DIETS, flock: deltaFlock, dim: dimness };
export interface Dweller extends Steered { fins?: FishMotion; need: Need<Dweller>; id: string; kind: number; group: number; x: number; y: number; z: number; length: number; yaw: number; goal: number; speed: number; high: number; phase: number; timer: number; act: number; /** Seconds of fright left. */ fear: number; /** Seconds until one that was eaten turns up again as another. */ gone: number; pitch: number; ox: number; oz: number; /** How far it dips its head to feed. */ nod: number; /** Held in a claw: somebody else says where it is. */ held: boolean }
interface School { need: Need; x: number; z: number; yaw: number; /** Where it wants to go, and how fast it turns and swims. */ goal: number; spin: number; speed: number; /** How far its members mill about each on their own, 0 to 1, as they do over food. */ mill: number; high: number; timer: number; fear: number }
/** How much of its push shows as faster and slower while it is calm. */
const PULSE: Record<Style, number> = { shoal: 0.06, zip: 0.2, hop: 0.5, walk: 0, file: 0, lie: 0, stand: 0 };
/** How fast one that swims by pushing goes on average: its pace and what the pushes add to it, calm, fleeing or after prey. */
const cruise = (s: Species) => (s.style === 'zip' || s.style === 'hop' ? s.kick * 0.297 / s.beat : 0), flight = (s: Species) => s.kick * 1.1 / s.beat ** 0.75, rush = (s: Species) => s.kick * 0.85;
const BULK: Bulk = { front: 0.5, back: 0.5, wide: 0.2, tall: 0.16 };

/** Everybody small in a place, on the Chengjiang delta if nothing else is said. The ones left behind turn up again ahead, out in the haze, in the half of the sea they belong to. */
export class Dwellers {
  readonly root = new THREE.Group(); readonly list: Dweller[] = []; private flocks: Flock[]; private schools: School[][]; private rand: () => number; private ticks = 0; private ground: Ground; private solids: Solids; private edge = 700; /** Where the lid of river water lies during a flood: everybody keeps below it. */ top = Infinity;
  /** The mud and what lies on it, and who can catch whom. */
  readonly pasture = new Pasture(4, 26); readonly web: Web<Dweller> = {
    pasture: this.pasture, quarry: (kinds, p, reach) => this.quarry(kinds, p, reach), there: (t) => t.gone <= 0,
    frighten: (t, from) => { if (t.fear > 0.3) return; t.fear = 1.1; t.goal = Math.atan2(t.x - from.x, t.z - from.z) + (this.rand() - 0.5) * 1.6; t.timer = 0.05; }, hold: (t, at, share, yaw) => this.hold(t, at, share, yaw), take: (t) => { if (t.length > 1) this.pasture.drop(t.x, t.z, 2.5); this.take(t); },
  };
  readonly folk: Folk; /** Whom each one in a line follows. */ private ahead = new Map<Dweller, Dweller>();
  constructor(ground: Ground, solids: Solids, detail: number, share = 1, rand = rng(518), folk: Folk = DELTA_FOLK) {
    this.folk = folk; const DWELLERS = folk.species, deltaFlock = folk.flock; this.ground = ground; this.solids = solids; this.rand = rand;
    DWELLERS.forEach((s, kind) => { const n = Math.max(3, Math.round(s.count * share)); for (let i = 0; i < n; i++) this.list.push({ need: new Need<Dweller>(rand), id: s.id, kind, group: s.groups ? i % s.groups : 0, x: 0, y: 0, z: 0, length: lerp(...s.length, rand()), yaw: 0, goal: 0, speed: 0, high: 0, phase: rand() * 9, timer: rand() * 2, act: 0, fear: 0, gone: 0, pitch: 0, ox: 0, oz: 0, nod: 0, held: false, stroke: rand() * 6.283, ...fresh() }); });
    DWELLERS.forEach((s, kind) => { if (s.style !== 'file') return; const last = new Map<number, Dweller>(); for (const d of this.list) if (d.kind === kind) { const a = last.get(d.group); if (a) this.ahead.set(d, a); last.set(d.group, d); } });
    this.schools = DWELLERS.map((s) => Array.from({ length: s.groups ?? 0 }, () => ({ need: new Need(rand), x: 0, z: 0, yaw: 0, goal: 0, spin: 0, speed: 0, mill: 0, high: 8, timer: 0, fear: 0 })));
    this.flocks = DWELLERS.map((s, kind) => deltaFlock(s.id, this.list.filter((t) => t.kind === kind).length, detail)); for (const f of this.flocks) this.root.add(f.mesh);
  }
  /** A spot in the ring around the player that suits the kind. False if there is none, as for a shellfish far from the river. */
  private spot(side: number, x: number, z: number, near: number, far: number, to: { x: number; z: number }): boolean {
    for (let k = 0; k < 14; k++) { const a = this.rand() * 6.283, r = lerp(near, far, Math.sqrt(this.rand())); to.x = x + Math.cos(a) * r; to.z = z + Math.sin(a) * r; if (Math.hypot(to.x, to.z) > this.edge) continue; const d = this.folk.dim(to.x); if (side === 0 || this.rand() < (side < 0 ? 1 - d : d)) return true; } return false;
  }
  private put(t: Dweller, x: number, z: number, near: number, far: number): void {
    t.fins?.reset();
    const s = this.folk.species[t.kind], g = this.schools[t.kind][t.group]; t.speed = t.fear = t.act = 0; const had = t.need.reset(); if (had) had.held = false; t.held = false; t.gone = 0; settleDown(t); t.high = lerp(...s.high, this.rand());
    if (g && s.style === 'file') { const a = this.ahead.get(t), gap = t.length * 1.4, x0 = a ? a.x : g.x, z0 = a ? a.z : g.z; t.x = x0 - Math.sin(g.yaw) * gap; t.z = z0 - Math.cos(g.yaw) * gap; t.high = 0; t.yaw = t.goal = g.yaw; }
    else if (g) { const wide = 3 + t.length * 2.6; t.ox = (this.rand() - 0.5) * 2 * wide; t.oz = (this.rand() - 0.5) * 2 * wide; t.x = g.x + t.ox; t.z = g.z + t.oz; t.high = g.high + (this.rand() - 0.5) * wide * 0.8; t.yaw = t.goal = g.yaw; }
    else if (s.clump && this.join(t, s.clump, x, z, near)) t.yaw = t.goal = this.rand() * 6.283;
    else { if (!this.spot(s.side, x, z, near + t.length, far, t)) t.gone = 3 + this.rand() * 4; t.yaw = t.goal = this.rand() * 6.283; }
    t.y = s.style === 'lie' || s.style === 'stand' ? this.stands(t) : this.ground.height(t.x, t.z) + Math.max(0.3, t.high);
  }
  /** How high one that stays in one place has its middle. */
  private stands(t: Dweller): number { const s = this.folk.species[t.kind]; return this.ground.height(t.x, t.z) + t.length * (s.clump ? 0.48 - 0.24 * t.act : s.style === 'stand' ? s.lift ?? 0.42 : -0.006); }
  /** How many of a kind there is room for. Around a very small player the sea is drawn in close, and a crowd of far larger animals would lie on top of each other and shove each other about. */
  private room(kind: number, far: number): number { const [a, b] = this.folk.species[kind].length; return Math.max(1, Math.floor(far * far * 0.13 / ((a + b) / 2) ** 2)); }
  /** Puts one beside the first of its clump, unless that is close enough to the player to be seen arriving. */
  private join(t: Dweller, clump: number, x: number, z: number, near: number): boolean {
    const all = this.list.filter((o) => o.kind === t.kind), i = all.indexOf(t), first = all[i - (i % clump)]; if (first === t || first.gone > 0 || Math.hypot(first.x - x, first.z - z) < near + 8) return false;
    const mates = all.slice(i - (i % clump), i); for (let k = 0; k < 12; k++) { const a = this.rand() * 6.283, r = 1.4 + this.rand() * 4.5; t.x = first.x + Math.cos(a) * r; t.z = first.z + Math.sin(a) * r; if (mates.every((o) => Math.hypot(o.x - t.x, o.z - t.z) > 1.4)) return true; } return false;
  }
  /** Clouds of tiny food that the current carries past Herpetogaster. */
  private stream: Food = { cell: 2, at: (x, z) => clamp((noise2((x - this.clock * 0.9 + 9000) / 16, (z + 9000) / 16, 57) - 0.25) * 2), eat: (x, z, bite) => bite * this.stream.at(x, z), best: (p) => ({ x: p.x, z: p.z }) }; private clock = 0;
  private school(kind: number, i: number, x: number, z: number, near: number, far: number): boolean { const g = this.schools[kind][i], s = this.folk.species[kind], ok = this.spot(s.side, x, z, near, far, g); g.yaw = g.goal = this.rand() * 6.283; g.spin = g.mill = 0; g.speed = s.pace * 0.75; g.high = lerp(...s.high, this.rand()); g.timer = 2; g.fear = 0; g.need.reset(); return ok; }
  gather(x: number, z: number, near: number, far: number, edge: number): void {
    this.edge = edge; const fits = this.schools.map((G, kind) => G.map((_, i) => this.school(kind, i, x, z, near + 6 + (far - near) * (i / G.length) * 0.6, near + 10 + (far - near) * ((i + 1) / G.length)))); for (const t of this.list) { this.put(t, x, z, near, far); if (this.schools[t.kind].length && !fits[t.kind][t.group]) t.gone = 5; }
  }
  /** Eaten: it comes back later as another one. */
  take(t: Dweller): void { t.gone = 16; t.held = false; const had = t.need.reset(); if (had) had.held = false; }
  scare(p: { x: number; y: number; z: number }, reach: number): void { for (const t of this.list) if (Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z) < reach + t.length * 0.5) { t.fear = 1.8; t.goal = Math.atan2(t.x - p.x, t.z - p.z) + (this.rand() - 0.5); t.timer = 0; } }
  /** Shoals that are not afraid wander towards a quiet spot. */
  lure(p: { x: number; z: number }, range: number, dt: number): void { for (const G of this.schools) for (const g of G) { const x = p.x - g.x, z = p.z - g.z, d = Math.hypot(x, z); if (g.fear > 0 || d > range || d < 6) continue; g.goal = Math.atan2(x, z); g.timer = Math.max(g.timer, 0.3); if (d < 60) g.high = Math.max(7, g.high - 3 * dt); } }
  *locals(): Generator<Local> { for (const t of this.list) if (t.gone <= 0) yield t; }
  /** The closest one of these kinds within reach that is free to be hunted. */
  quarry(kinds: string[], p: { x: number; y: number; z: number }, reach: number): Dweller | null { let best: Dweller | null = null, d = reach; for (const t of this.list) { if (t.gone > 0 || t.held || !kinds.includes(t.id)) continue; const l = Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z); if (l < d) { d = l; best = t; } } return best; }
  /** How many of a kind swim close around a point. */
  around(id: string, p: { x: number; y: number; z: number }, r: number): number { let n = 0; for (const t of this.list) if (t.id === id && t.gone <= 0 && Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z) < r) n++; return n; }
  /** Draws one that is held in a claw. */
  hold(t: Dweller, at: { x: number; y: number; z: number }, share: number, yaw: number): void { t.held = true; Object.assign(t, { x: at.x, y: at.y, z: at.z, yaw }); t.phase += 21 * this.step; const i = this.list.filter((o) => o.kind === t.kind).indexOf(t); this.flocks[t.kind].set(i, t, t.length * share, yaw, 0.3, t.phase, 1.5); }

  /** How large one is drawn this far from the player, as a share of its size: a place whose haze does not hide its rim can let them grow into view. */
  protected shown(_t: Dweller, _d: number, _far: number): number { return 1; }
  /** One with roots does not turn, whoever brushes past it. */
  private root_(t: Dweller): void { if (Number.isNaN(t.faced)) t.faced = t.yaw; t.yaw = t.goal = t.faced; }
  /** Steers one for its place in a school, and returns how fast it has to go: `least` at its place, less when it is too far ahead, and `more` for each unit that it is behind or aside. */
  private join_(t: Dweller, g: School, way: number, ox: number, oz: number, least: number, most: number, more: number): number {
    const s = Math.sin(way), c = Math.cos(way), x = g.x + ox - t.x, z = g.z + oz - t.z, on = x * s + z * c, side = x * c - z * s, lead = 5 + t.length, lost = Math.hypot(x, z) > lead * 4, ahead = lost ? on : lead + Math.max(on, -lead * 0.5); t.goal = way + Math.atan2(side, ahead); return clamp(least * (lost ? 1 : clamp(1 + on / (lead * 2), 0.15)) + (lost ? lead * 2 : Math.max(on, Math.abs(side) * 0.5)) * more, 0, most);
  }

  private step = 0;
  update(dt: number, me: THREE.Vector3, dangers: Danger[], near: number, far: number, edge: number): void {
    const kin = dangers.find((e) => e.kin)?.kin, DWELLERS = this.folk.species, DIETS = this.folk.diets, dimness = this.folk.dim; this.edge = edge; this.ticks++; this.clock += dt; this.step = dt; this.pasture.update(dt); const seen = DWELLERS.map(() => 0), lost = DWELLERS.map(() => new Set<number>());
    this.schools.forEach((G, kind) => G.forEach((g, i) => {
      const s = DWELLERS[kind]; g.timer -= dt; g.fear = Math.max(0, g.fear - dt); if (Math.hypot(g.x - me.x, g.z - me.z) > far * 1.2) { if (this.school(kind, i, me.x, me.z, Math.max(near, far * 0.86), far * 1.08)) lost[kind].add(i); }
      if (g.timer <= 0) { g.timer = 2 + this.rand() * 4; g.goal = g.yaw + (this.rand() - 0.5) * 1.6; g.high = clamp(g.high + (this.rand() - 0.5) * 6, ...s.high); if (s.side < 0 && dimness(g.x) > 0.6) g.goal = -Math.PI / 2; if (Math.hypot(g.x, g.z) > edge * 0.95) g.goal = Math.atan2(-g.x, -g.z); }
      // The school goes where the food is good, and hangs low over the mud there while it feeds.
      const N = g.need; if (g.fear > 0.9) N.startle(); N.update(dt, { x: g.x, y: 0, z: g.z }, DIETS[s.id], { pasture: this.pasture }); if (N.doing === 'seek' && N.goal && g.fear <= 0 && !(s.side < 0 && dimness(N.goal.x) > 0.6)) g.goal = Math.atan2(N.goal.x - g.x, N.goal.z - g.z);
      if (N.doing === 'feed') g.high = damp(g.high, s.high[0] * 0.45, 0.7, dt); g.spin = swing(g.spin, wrapAngle(g.goal - g.yaw), 1.1, 2.2, dt); g.yaw += g.spin * dt; g.mill = damp(g.mill, N.doing === 'feed' ? 1 : 0, 0.8, dt); g.speed = damp(g.speed, s.pace * (N.still ? 0.14 : 0.75), 1.2, dt); g.x += Math.sin(g.yaw) * g.speed * dt; g.z += Math.cos(g.yaw) * g.speed * dt;
    }));
    this.list.forEach((t, n) => {
      const s = DWELLERS[t.kind], i = seen[t.kind]++, g = this.schools[t.kind][t.group], flock = this.flocks[t.kind]; if (t.held) { settleDown(t); t.faced = t.yaw; return; }
      const d = Math.hypot(t.x - me.x, t.z - me.z); if (i >= this.room(t.kind, far)) t.gone = Math.max(t.gone, 0.5 + dt);
      if (t.gone > 0) { t.gone -= dt; if (t.gone <= 0) this.put(t, me.x, me.z, Math.max(near, far * 0.86), far * 1.05); } else if (g ? lost[t.kind].has(t.group) : d > far * 1.15) this.put(t, me.x, me.z, Math.max(near, far * 0.88), far * 1.08);
      if (t.gone > 0) { flock.set(i, t, 0, 0, 0, 0, 0); return; }
      // Put somewhere else: it must not be drawn sliding there, as a long one would be if it did not go far.
      if (Number.isNaN(t.faced)) flock.set(i, t, 0, 0, 0, 0, 0);
      const share = this.shown(t, d, far), rooted = s.style === 'lie' || s.style === 'stand', walks = s.style === 'walk' || s.style === 'file';
      for (const e of dangers) { if ((e.speed < 1.5 && (e.reach < 1 || t.id === kin)) || e.kin === t.id) continue; const D = Math.hypot(t.x - e.x, t.y - e.y, t.z - e.z); if (D < e.reach + t.length * 0.4 && t.fear < 0.5) { if (D > (e.reach + t.length * 0.4) * (g ? g.need : t.need).nerve) continue; const flees = t.fear > 0; t.fear = 1.2; if (g) g.fear = 1; if (!rooted) { /* Already on its way, it keeps its course and only bends it. */ t.goal = Math.atan2(t.x - e.x, t.z - e.z) + (this.rand() - 0.5) * (flees ? 0.3 : 0.9); t.timer = Math.min(t.timer, 0.1); } } }
      t.fear = Math.max(0, t.fear - dt); const idle = told(t, dt); t.timer -= dt; const N = t.need, diet = DIETS[t.id]; let after: ReturnType<typeof pursue> = null;
      if (diet && !g) { if (t.fear > 0) { if (N.doing !== 'roam') { const had = N.startle(); if (had) had.held = false; } } else { const ate = N.update(dt, t, diet, s.clump ? { pasture: this.stream } : this.web); if (ate) this.web.take(ate); after = pursue(dt, N, t, this.web, this.rand); } }
      if (s.clump) { // Herpetogaster: spreads its tentacles to feed, half folds them to rest, and pulls its stalk in when something comes close
        const down = t.fear > 0 ? 1 : N.doing === 'rest' ? 0.55 : N.doing === 'feed' ? 0 : 0.2; t.act = damp(t.act, down, t.fear > 0 ? 11 : 0.9, dt); t.phase += dt * (N.doing === 'feed' ? 1.7 : 0.9) * (1 - 0.7 * t.act); t.y = damp(t.y, this.stands(t), 12, dt); this.root_(t);
        flock.set(i, t, t.length * share, t.yaw, 0.1 * Math.sin(t.phase * 0.27 + n) * (1 - t.act), t.phase, 1 - 0.85 * t.act, t.act, 0, 0.12 * Math.sin(t.phase * 0.35 + t.yaw) * (1 - t.act)); return;
      }
      if (rooted) {
        t.y = damp(t.y, this.stands(t), 6, dt); this.root_(t); const open = s.style === 'stand' ? (t.fear > 0 ? 0 : 0.75 + 0.2 * Math.sin(t.phase * 0.2)) : 0; t.act = damp(t.act, open, t.fear > 0 ? 14 : 1.2, dt); t.phase += dt * (t.fear > 0 ? 6 : 1.4);
        flock.set(i, t, t.length * share, t.yaw, 0, t.phase, s.style === 'lie' ? (t.fear > 0 ? 0.6 : 0.42) : 0, t.act, s.style === 'lie' ? 0.35 : 0, s.style === 'stand' ? 0.12 * Math.sin(t.phase * 0.35 + t.yaw) : 0); return;
      }
      if (after) { t.goal = Math.atan2(after.x, after.z); t.high = Math.max(walks ? 0 : t.length * 0.4, t.y + after.y - this.ground.height(t.x, t.z)); } else if (N.doing === 'seek' && N.goal && t.fear <= 0 && !g) t.goal = Math.atan2(N.goal.x - t.x, N.goal.z - t.z); const flees = t.fear > 0, calm = !g && !after && !flees && N.still;
      if (calm && !walks && N.doing === 'feed') t.high = damp(t.high, t.length * 0.55, 1, dt);
      // A change of course is kept for a few pushes, or it would only waver.
      if (t.timer <= 0) { t.timer = s.beat * (0.5 + this.rand()) * (walks ? 1 : 2.2); if (!flees && !g && !after && !(calm && !walks) && N.doing !== 'seek') { t.goal = t.yaw + (this.rand() - 0.5) * (s.strays ?? (s.style === 'zip' ? 2.8 : 1.5)); if (this.rand() < 0.5) t.high = lerp(...s.high, this.rand()); if (s.side < 0 && dimness(t.x) > 0.7) t.goal = -Math.PI / 2; } }
      const own = s.pace * Math.sqrt(t.length / s.length[1]); let pace = own * (after ? 1.7 : calm ? (N.doing === 'feed' && walks ? 0.4 : 0.12) : 1) + (after ? rush(s) : g || calm || idle ? 0 : cruise(s));
      // One behind the other: each makes for the tail of the one ahead and keeps its distance to it.
      if (g && s.style === 'file' && !flees) { const a = this.ahead.get(t), x = a ? a.x - t.x : 0, z = a ? a.z - t.z : 0, D = Math.hypot(x, z); if (a && a.gone <= 0 && D < t.length * 12) { t.goal = Math.atan2(x - Math.sin(a.yaw) * t.length * 0.4, z - Math.cos(a.yaw) * t.length * 0.4); pace = clamp(a.speed + (D - t.length * 1.4) * 1.2, 0, s.pace * 1.8); } else pace = this.join_(t, g, g.yaw, 0, 0, pace * 0.4, pace * 1.4, pace * 0.3); }
      // In a school each has its own place, and slows down or hurries to keep it, rather than turning back for it.
      else if (g && !flees) { // Over food the whole school swings round in loops, some schools one way and some the other.
        const r = 3 + s.length[1], side = t.group % 2 ? 1 : -1, a = this.clock * side * s.pace * 0.95 / r + t.group * 2.4 + t.oz * 0.04, way = g.yaw + g.mill * wrapAngle(Math.atan2(-Math.sin(a) * side, Math.cos(a) * side) - g.yaw);
        pace = this.join_(t, g, way, t.ox + g.mill * r * Math.cos(a), t.oz + g.mill * r * Math.sin(a), pace * (0.65 + 0.3 * g.mill), pace * 2.4, pace * 0.12); t.high = damp(t.high, g.high + t.oz * 0.4, 0.8, dt); }
      if (Math.hypot(t.x, t.z) > edge * 0.98) t.goal = Math.atan2(-t.x, -t.z);
      // The faster it goes, the sooner it can come round; one that hardly moves does not spin on the spot.
      const L = t.length, most = Math.min(flees ? (walks ? 3 : 9) : after ? s.hunts ?? 5 : s.style === 'file' ? 2.4 : walks ? 0.8 : 2.4, 0.25 + t.speed / L * (walks ? 1.4 : 2.5)) * agile(L), solid = d < far * 0.6 && s.style !== 'hop'; if (solid) { if ((this.ticks + n) % 5 === 0) look(this.solids, t); } else t.dodge = 0;
      const off = steer(t, t.goal, most, dt, flees ? 6.5 : walks ? 4 : 5, g && !flees && !walks ? 0.2 : 0.6 /* mates in a school swim side by side, and need not turn from each other */), dip = (g ? g.need : N).doing === 'feed' && !flees ? (walks ? -0.07 : -0.34) * (0.7 + 0.3 * Math.sin(t.phase * 0.4)) : 0;
      if (s.rolls) t.act = damp(t.act, flees ? 1 : 0, flees ? 9 : 1.4, dt); if (s.rolls && (flees || t.act > 0.1)) pace = 0; else if (flees) pace = walks ? pace * 2.4 : (own + flight(s)) * (0.8 + 0.33 * Math.min(1.2, t.fear)); else if (!g) pace *= 0.5 + 0.5 * Math.max(0, Math.cos(off)); t.stroke += dt * 6.283 / s.beat * (flees ? 2.5 : after ? 2 : 1); const pulse = Math.sin(t.stroke) * PULSE[s.style];
      t.speed = press(t.speed, pace * (1 + pulse), flees ? (walks ? 5 : 14) : after ? 5 : 3.2, walks ? 3.2 : 2.4, dt); t.x += Math.sin(t.yaw) * t.speed * dt; t.z += Math.cos(t.yaw) * t.speed * dt; const floor = this.ground.height(t.x, t.z); t.nod = damp(t.nod, dip, 2.5, dt);
      if (walks) { const l = L * 0.35, dy = this.ground.height(t.x + Math.sin(t.yaw) * l, t.z + Math.cos(t.yaw) * l) - this.ground.height(t.x - Math.sin(t.yaw) * l, t.z - Math.cos(t.yaw) * l); t.y = damp(t.y, floor + L * ((s.lift ?? (t.id === 'eoredlichia' ? 0.072 : 0.075)) + (s.rolls ? 0.16 * t.act : 0)), 14, dt); t.pitch = damp(t.pitch, Math.atan2(dy, 2 * l), 9, dt); }
      else { const jump = s.style === 'hop' ? Math.min(2.4, t.speed * 0.35) : 0; t.pitch = damp(t.pitch, climb(t, Math.min(floor + t.high + jump, Math.max(floor + 1, this.top - 2 - L)), floor + L * 0.45, jump ? 5 : 2.6, dt), 6, dt); }
      if (solid) this.solids.push(t, t.yaw, 0, L, BULK);
      t.phase += dt * (walks ? t.speed / L * 11 : 5 + 5 * Math.min(2, t.speed / (own + 1)) / Math.sqrt(Math.max(0.5, L / 3))); t.due = t.timer;
      if (s.bank) {
        const fins = t.fins ??= new FishMotion('shoal');
        fins.update(dt, t.speed / Math.max(1, s.kick, 2 * s.pace), t.spin + t.veer);
        flock.set(i, t, L * share, t.yaw, t.pitch + t.nod, t.phase, fins.effort, t.act, fins.bend, fins.roll);
        return;
      }
      flock.set(i, t, L * share, t.yaw, t.pitch + t.nod, t.phase, walks ? clamp(t.speed / 2) : 0.55 + Math.min(0.8, t.speed / 40) + pulse * 0.4, t.act, clamp((t.spin + t.veer) * 0.05, -0.12, 0.12));
    });
  }
}
