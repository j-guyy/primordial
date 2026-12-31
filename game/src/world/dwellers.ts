import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, noise2, rng, wrapAngle } from '../core/noise.ts';
import { deltaFlock } from '../creature/delta.ts';
import type { Flock } from '../creature/kit.ts';
import type { Ground } from '../creature/walker.ts';
import { dimness } from '../game/delta.ts';
import { Need, Pasture, pursue, type Diet, type Food, type Web } from '../game/needs.ts';
import type { Local } from './community.ts';
import type { Danger } from './shoal.ts';
import type { Bulk, Solids } from './solid.ts';

/** How each kind gets about. All of it is our guess, from the shape of its body. */
type Style = 'shoal' | 'zip' | 'walk' | 'hop' | 'lie' | 'stand' | /** One behind the other, each following the one ahead. */ 'file';
export interface Species { id: string; style: Style; length: [number, number]; count: number; /** Heights above the mud. */ high: [number, number]; pace: number; kick: number; beat: number; /** Which half it lives in: -1 near the river, 1 far from it, 0 both. */ side: -1 | 0 | 1; groups?: number; /** How high its middle is above the mud, in lengths, for one that walks or stands. */ lift?: number; /** How many of a kind that stays in one place stand together. */ clump?: number }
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
export interface Dweller { need: Need<Dweller>; id: string; kind: number; group: number; x: number; y: number; z: number; length: number; yaw: number; goal: number; speed: number; high: number; phase: number; timer: number; act: number; /** Seconds of fright left. */ fear: number; /** Seconds until one that was eaten turns up again as another. */ gone: number; pitch: number; ox: number; oz: number; /** Held in a claw: somebody else says where it is. */ held: boolean }
interface School { need: Need; x: number; z: number; yaw: number; high: number; timer: number; fear: number }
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
    DWELLERS.forEach((s, kind) => { const n = Math.max(3, Math.round(s.count * share)); for (let i = 0; i < n; i++) this.list.push({ need: new Need<Dweller>(rand), id: s.id, kind, group: s.groups ? i % s.groups : 0, x: 0, y: 0, z: 0, length: lerp(...s.length, rand()), yaw: 0, goal: 0, speed: 0, high: 0, phase: rand() * 9, timer: rand() * 2, act: 0, fear: 0, gone: 0, pitch: 0, ox: 0, oz: 0, held: false }); });
    DWELLERS.forEach((s, kind) => { if (s.style !== 'file') return; const last = new Map<number, Dweller>(); for (const d of this.list) if (d.kind === kind) { const a = last.get(d.group); if (a) this.ahead.set(d, a); last.set(d.group, d); } });
    this.schools = DWELLERS.map((s) => Array.from({ length: s.groups ?? 0 }, () => ({ need: new Need(rand), x: 0, z: 0, yaw: 0, high: 8, timer: 0, fear: 0 })));
    this.flocks = DWELLERS.map((s, kind) => deltaFlock(s.id, this.list.filter((t) => t.kind === kind).length, detail)); for (const f of this.flocks) this.root.add(f.mesh);
  }
  /** A spot in the ring around the player that suits the kind. False if there is none, as for a shellfish far from the river. */
  private spot(side: number, x: number, z: number, near: number, far: number, to: { x: number; z: number }): boolean {
    for (let k = 0; k < 14; k++) { const a = this.rand() * 6.283, r = lerp(near, far, Math.sqrt(this.rand())); to.x = x + Math.cos(a) * r; to.z = z + Math.sin(a) * r; if (Math.hypot(to.x, to.z) > this.edge) continue; const d = this.folk.dim(to.x); if (side === 0 || this.rand() < (side < 0 ? 1 - d : d)) return true; } return false;
  }
  private put(t: Dweller, x: number, z: number, near: number, far: number): void {
    const s = this.folk.species[t.kind], g = this.schools[t.kind][t.group]; t.speed = t.fear = t.act = 0; const had = t.need.reset(); if (had) had.held = false; t.held = false; t.gone = 0; t.high = lerp(...s.high, this.rand());
    if (g && s.style === 'file') { const a = this.ahead.get(t), gap = t.length * 1.4, x0 = a ? a.x : g.x, z0 = a ? a.z : g.z; t.x = x0 - Math.sin(g.yaw) * gap; t.z = z0 - Math.cos(g.yaw) * gap; t.high = 0; t.yaw = t.goal = g.yaw; }
    else if (g) { const wide = 3 + t.length * 2.6; t.ox = (this.rand() - 0.5) * 2 * wide; t.oz = (this.rand() - 0.5) * 2 * wide; t.x = g.x + t.ox; t.z = g.z + t.oz; t.high = g.high + (this.rand() - 0.5) * wide * 0.8; t.yaw = t.goal = g.yaw; }
    else if (s.clump && this.join(t, s.clump, x, z, near)) t.yaw = t.goal = this.rand() * 6.283;
    else { if (!this.spot(s.side, x, z, near + t.length, far, t)) t.gone = 3 + this.rand() * 4; t.yaw = t.goal = this.rand() * 6.283; }
    t.y = this.ground.height(t.x, t.z) + Math.max(0.3, t.high);
  }
  /** Puts one beside the first of its clump, unless that is close enough to the player to be seen arriving. */
  private join(t: Dweller, clump: number, x: number, z: number, near: number): boolean {
    const all = this.list.filter((o) => o.kind === t.kind), i = all.indexOf(t), first = all[i - (i % clump)]; if (first === t || first.gone > 0 || Math.hypot(first.x - x, first.z - z) < near + 8) return false;
    const mates = all.slice(i - (i % clump), i); for (let k = 0; k < 12; k++) { const a = this.rand() * 6.283, r = 1.4 + this.rand() * 4.5; t.x = first.x + Math.cos(a) * r; t.z = first.z + Math.sin(a) * r; if (mates.every((o) => Math.hypot(o.x - t.x, o.z - t.z) > 1.4)) return true; } return false;
  }
  /** Clouds of tiny food that the current carries past Herpetogaster. */
  private stream: Food = { cell: 2, at: (x, z) => clamp((noise2((x - this.clock * 0.9 + 9000) / 16, (z + 9000) / 16, 57) - 0.25) * 2), eat: (x, z, bite) => bite * this.stream.at(x, z), best: (p) => ({ x: p.x, z: p.z }) }; private clock = 0;
  private school(kind: number, i: number, x: number, z: number, near: number, far: number): boolean { const g = this.schools[kind][i], s = this.folk.species[kind], ok = this.spot(s.side, x, z, near, far, g); g.yaw = this.rand() * 6.283; g.high = lerp(...s.high, this.rand()); g.timer = 2; g.fear = 0; g.need.reset(); return ok; }
  gather(x: number, z: number, near: number, far: number, edge: number): void {
    this.edge = edge; const fits = this.schools.map((G, kind) => G.map((_, i) => this.school(kind, i, x, z, near + 6 + (far - near) * (i / G.length) * 0.6, near + 10 + (far - near) * ((i + 1) / G.length)))); for (const t of this.list) { this.put(t, x, z, near, far); if (this.schools[t.kind].length && !fits[t.kind][t.group]) t.gone = 5; }
  }
  /** Eaten: it comes back later as another one. */
  take(t: Dweller): void { t.gone = 16; t.held = false; const had = t.need.reset(); if (had) had.held = false; }
  scare(p: { x: number; y: number; z: number }, reach: number): void { for (const t of this.list) if (Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z) < reach + t.length * 0.5) { t.fear = 1.8; t.goal = Math.atan2(t.x - p.x, t.z - p.z) + (this.rand() - 0.5); t.timer = 0; } }
  /** Shoals that are not afraid wander towards a quiet spot. */
  lure(p: { x: number; z: number }, range: number, dt: number): void { for (const G of this.schools) for (const g of G) { const x = p.x - g.x, z = p.z - g.z, d = Math.hypot(x, z); if (g.fear > 0 || d > range || d < 6) continue; g.yaw += clamp(wrapAngle(Math.atan2(x, z) - g.yaw), -1.4 * dt, 1.4 * dt); if (d < 60) g.high = Math.max(7, g.high - 3 * dt); } }
  *locals(): Generator<Local> { for (const t of this.list) if (t.gone <= 0) yield t; }
  /** The closest one of these kinds within reach that is free to be hunted. */
  quarry(kinds: string[], p: { x: number; y: number; z: number }, reach: number): Dweller | null { let best: Dweller | null = null, d = reach; for (const t of this.list) { if (t.gone > 0 || t.held || !kinds.includes(t.id)) continue; const l = Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z); if (l < d) { d = l; best = t; } } return best; }
  /** How many of a kind swim close around a point. */
  around(id: string, p: { x: number; y: number; z: number }, r: number): number { let n = 0; for (const t of this.list) if (t.id === id && t.gone <= 0 && Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z) < r) n++; return n; }
  /** Draws one that is held in a claw. */
  hold(t: Dweller, at: { x: number; y: number; z: number }, share: number, yaw: number): void { t.held = true; Object.assign(t, { x: at.x, y: at.y, z: at.z, yaw }); t.phase += 0.35; const i = this.list.filter((o) => o.kind === t.kind).indexOf(t); this.flocks[t.kind].set(i, t, t.length * share, yaw, 0.3, t.phase, 1.5); }

  update(dt: number, me: THREE.Vector3, dangers: Danger[], near: number, far: number, edge: number): void {
    const DWELLERS = this.folk.species, DIETS = this.folk.diets, dimness = this.folk.dim; this.edge = edge; this.ticks++; this.clock += dt; this.pasture.update(dt); const seen = DWELLERS.map(() => 0), lost = DWELLERS.map(() => new Set<number>());
    this.schools.forEach((G, kind) => G.forEach((g, i) => {
      const s = DWELLERS[kind]; g.timer -= dt; g.fear = Math.max(0, g.fear - dt); if (Math.hypot(g.x - me.x, g.z - me.z) > far * 1.2) { if (this.school(kind, i, me.x, me.z, Math.max(near, far * 0.86), far * 1.08)) lost[kind].add(i); }
      if (g.timer <= 0) { g.timer = 2 + this.rand() * 4; g.yaw += (this.rand() - 0.5) * 1.6; g.high = clamp(g.high + (this.rand() - 0.5) * 6, ...s.high); if (s.side < 0 && dimness(g.x) > 0.6) g.yaw = -Math.PI / 2; if (Math.hypot(g.x, g.z) > edge * 0.95) g.yaw = Math.atan2(-g.x, -g.z); }
      // The school goes where the food is good, and hangs low over the mud there while it feeds.
      const N = g.need; if (g.fear > 0.9) N.startle(); N.update(dt, { x: g.x, y: 0, z: g.z }, DIETS[s.id], { pasture: this.pasture }); if (N.doing === 'seek' && N.goal && g.fear <= 0 && !(s.side < 0 && dimness(N.goal.x) > 0.6)) g.yaw += clamp(wrapAngle(Math.atan2(N.goal.x - g.x, N.goal.z - g.z) - g.yaw), -1.6 * dt, 1.6 * dt);
      if (N.doing === 'feed') g.high = damp(g.high, s.high[0] * 0.45, 0.7, dt); const go = s.pace * (N.still ? 0.14 : 0.75) * dt; g.x += Math.sin(g.yaw) * go; g.z += Math.cos(g.yaw) * go;
    }));
    this.list.forEach((t, n) => {
      const s = DWELLERS[t.kind], i = seen[t.kind]++, g = this.schools[t.kind][t.group], flock = this.flocks[t.kind]; if (t.held) return;
      const d = Math.hypot(t.x - me.x, t.z - me.z);
      if (t.gone > 0) { t.gone -= dt; if (t.gone <= 0) this.put(t, me.x, me.z, Math.max(near, far * 0.86), far * 1.05); } else if (g ? lost[t.kind].has(t.group) : d > far * 1.15) this.put(t, me.x, me.z, Math.max(near, far * 0.88), far * 1.08);
      if (t.gone > 0) { flock.set(i, t, 0, 0, 0, 0, 0); return; }
      const rooted = s.style === 'lie' || s.style === 'stand', walks = s.style === 'walk' || s.style === 'file';
      for (const e of dangers) { if (e.speed < 1.5 && e.reach < 1) continue; const D = Math.hypot(t.x - e.x, t.y - e.y, t.z - e.z); if (D < e.reach + t.length * 0.4 && t.fear < 0.5) { if (D > (e.reach + t.length * 0.4) * (g ? g.need : t.need).nerve) continue; t.fear = 1.2; if (g) g.fear = 1; if (!rooted) { t.goal = Math.atan2(t.x - e.x, t.z - e.z) + (this.rand() - 0.5) * 0.9; t.timer = Math.min(t.timer, 0.1); } } }
      t.fear = Math.max(0, t.fear - dt); t.timer -= dt; const N = t.need, diet = DIETS[t.id]; let after: ReturnType<typeof pursue> = null;
      if (diet && !g) { if (t.fear > 0) { if (N.doing !== 'roam') { const had = N.startle(); if (had) had.held = false; } } else { const ate = N.update(dt, t, diet, s.clump ? { pasture: this.stream } : this.web); if (ate) this.web.take(ate); after = pursue(dt, N, t, this.web, this.rand); } }
      if (s.clump) { // Herpetogaster: spreads its tentacles to feed, half folds them to rest, and pulls its stalk in when something comes close
        const down = t.fear > 0 ? 1 : N.doing === 'rest' ? 0.55 : N.doing === 'feed' ? 0 : 0.2; t.act = damp(t.act, down, t.fear > 0 ? 11 : 0.9, dt); t.phase += dt * (N.doing === 'feed' ? 1.7 : 0.9) * (1 - 0.7 * t.act); t.y = this.ground.height(t.x, t.z) + t.length * (0.48 - 0.24 * t.act);
        flock.set(i, t, t.length, t.yaw, 0.1 * Math.sin(t.phase * 0.27 + n) * (1 - t.act), t.phase, 1 - 0.85 * t.act, t.act, 0, 0.12 * Math.sin(t.phase * 0.35 + t.yaw) * (1 - t.act)); return;
      }
      if (rooted) {
        t.y = this.ground.height(t.x, t.z) + (s.style === 'stand' ? t.length * (s.lift ?? 0.42) : -t.length * 0.006); const open = s.style === 'stand' ? (t.fear > 0 ? 0 : 0.75 + 0.2 * Math.sin(t.phase * 0.2)) : 0; t.act = damp(t.act, open, t.fear > 0 ? 14 : 1.2, dt); t.phase += dt * (t.fear > 0 ? 6 : 1.4);
        flock.set(i, t, t.length, t.yaw, 0, t.phase, s.style === 'lie' ? (t.fear > 0 ? 0.6 : 0.42) : 0, t.act, s.style === 'lie' ? 0.35 : 0, s.style === 'stand' ? 0.12 * Math.sin(t.phase * 0.35 + t.yaw) : 0); return;
      }
      if (after) { t.goal = Math.atan2(after.x, after.z); t.high = Math.max(walks ? 0 : t.length * 0.4, t.y + after.y - this.ground.height(t.x, t.z)); if (s.kick) t.timer = Math.min(t.timer, 0.35); } else if (N.doing === 'seek' && N.goal && t.fear <= 0 && !g) t.goal = Math.atan2(N.goal.x - t.x, N.goal.z - t.z); const calm = !g && !after && t.fear <= 0 && N.still;
      if (calm && !walks) { t.high = damp(t.high, N.doing === 'feed' ? t.length * 0.55 : t.high, 1, dt); t.timer = Math.max(t.timer, 0.4); }
      if (t.timer <= 0) { t.timer = s.beat * (0.5 + this.rand()) * (t.fear > 0 ? 0.3 : 1); if (t.fear <= 0 && !g && !after && N.doing !== 'seek') { t.goal += (this.rand() - 0.5) * (s.style === 'zip' ? 2.8 : 1.5); if (this.rand() < 0.35) t.high = lerp(...s.high, this.rand()); if (s.side < 0 && dimness(t.x) > 0.7) t.goal = -Math.PI / 2; } if (!g || t.fear > 0) t.speed += s.kick * (0.7 + 0.5 * this.rand()) * (t.fear > 0 ? 1.35 : 1); }
      let pace = s.pace * Math.sqrt(t.length / s.length[1]) * (after ? 1.7 : calm ? (N.doing === 'feed' && walks ? 0.4 : 0.12) : 1);
      if (g && s.style === 'file' && t.fear <= 0) { const a = this.ahead.get(t), near = a && a.gone <= 0 && Math.hypot(a.x - t.x, a.z - t.z) < t.length * 12, gap = t.length * 1.35, gx = near ? a.x - Math.sin(a.yaw) * gap : g.x, gz = near ? a.z - Math.cos(a.yaw) * gap : g.z, off = Math.hypot(gx - t.x, gz - t.z); t.goal = off > t.length * 0.3 ? Math.atan2(gx - t.x, gz - t.z) : g.yaw; pace = near ? clamp(a.speed + (off - gap * 0.1) * 1.5, 0, s.pace * 1.8) : pace * clamp(0.4 + off * 0.3, 0, 1.4); }
      else if (g && t.fear <= 0) { const spin = g.need.doing === 'feed' ? Math.sin(t.phase * 0.05 + n) * 1.2 : 0, c = Math.cos(g.yaw + spin), q = Math.sin(g.yaw + spin), gx = g.x + t.ox * c + t.oz * q, gz = g.z - t.ox * q + t.oz * c, off = Math.hypot(gx - t.x, gz - t.z); t.goal = off > 2 ? Math.atan2(gx - t.x + q * 5, gz - t.z + c * 5) : g.yaw + spin; pace *= clamp((g.need.still ? 0.2 : 0.6) + off * 0.12, 0.2, 2.4); t.high = damp(t.high, g.high + t.oz * 0.4, 0.8, dt); }
      if (Math.hypot(t.x, t.z) > edge * 0.98) t.goal = Math.atan2(-t.x, -t.z);
      const turn = wrapAngle(t.goal - t.yaw), rate = t.fear > 0 ? 11 : after ? 5 : s.style === 'file' ? 3 : walks ? 0.8 : 3.2, nod = (g ? g.need : N).doing === 'feed' && t.fear <= 0 ? (walks ? -0.07 : -0.34) * (0.7 + 0.3 * Math.sin(t.phase * 0.4)) : 0; t.yaw += clamp(turn, -rate * dt, rate * dt); if (walks && t.fear > 0) pace *= 2.4; t.speed = damp(t.speed, pace, 3.2, dt);
      t.x += Math.sin(t.yaw) * t.speed * dt; t.z += Math.cos(t.yaw) * t.speed * dt; const floor = this.ground.height(t.x, t.z), old = t.y;
      if (walks) { const L = t.length * 0.35, dy = this.ground.height(t.x + Math.sin(t.yaw) * L, t.z + Math.cos(t.yaw) * L) - this.ground.height(t.x - Math.sin(t.yaw) * L, t.z - Math.cos(t.yaw) * L); t.y = damp(t.y, floor + t.length * (s.lift ?? (t.id === 'eoredlichia' ? 0.072 : 0.075)), 14, dt); t.pitch = damp(t.pitch, Math.atan2(dy, 2 * L), 9, dt); }
      else { const jump = s.style === 'hop' ? Math.min(2.4, t.speed * 0.35) : 0; t.y = Math.max(floor + t.length * 0.45, damp(t.y, Math.min(floor + t.high + jump, Math.max(floor + 1, this.top - 2 - t.length)), jump ? 5 : 1.6, dt)); t.pitch = damp(t.pitch, clamp((t.y - old) / Math.max(dt, 1e-3) / 14, -0.5, 0.5), 5, dt); }
      if (d < far * 0.6 && s.style !== 'hop') this.solids.push(t, t.yaw, 0, t.length, BULK);
      t.phase += dt * (walks ? t.speed / t.length * 11 : 5 + 5 * Math.min(2, t.speed / (pace + 1)) / Math.sqrt(Math.max(0.5, t.length / 3)));
      flock.set(i, t, t.length, t.yaw, t.pitch + nod, t.phase, walks ? clamp(t.speed / 2) : 0.55 + Math.min(0.8, t.speed / 40), t.act, clamp(turn, -0.4, 0.4) * 0.25);
    });
  }
}
