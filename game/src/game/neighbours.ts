import { clamp, damp, lerp, smooth } from '../core/noise.ts';
import { near, type Roamer, type Spot } from './basin.ts';
import type { Burrow } from './burrow.ts';
import { LAKE, LOW, shore, TREES, type Bed } from './leeukloof.ts';
import { Treader, type Digger } from './town.ts';

/**
 * The rest of the burrow town: a tusked pair that digs for roots, an armoured giant that fears nobody, two middle-sized hunters with needs of their own, a big amphibian at the lake,
 * and the small reptiles that live in other animals' holes. No graphics here.
 */
/** A small reptile of the group: where it suns itself, and the hole that it runs to. */
export interface Lodger { body: Treader; hole: number; mood: 'bask' | 'dart' | 'bolt' | 'in'; timer: number; goal: Spot }
const on = (x: number, z: number): Spot => ({ x, z });

export class Neighbours {
  readonly tusked: Treader[]; readonly giant: Treader; readonly prowler: Treader; readonly knobbed: Treader; readonly lurker: Treader; readonly lodgers: Lodger[]; private clock = 0; private stalked: Lodger | null = null; private full = 20; private dens: Burrow[]; private bed: Bed; private rand: () => number;
  /** Some of them are led by the rules of the player's life, and not by their own. */ led = new Set<Roamer>(); /** The player, once it is a hunter. */ dread: Roamer | null = null;
  constructor(bed: Bed, rand: () => number, dens: Burrow[]) { this.dens = dens;
    this.bed = bed; this.rand = rand; const T = TREES.filter((t) => t.kind !== 'young' && Math.hypot(t.x, t.z) < 1500), by = (i: number): Spot => { const t = T[i % T.length]; return on(t.x + 120, t.z + 40); };
    this.tusked = [new Treader('tropidostoma', 128, by(5), 0.35), new Treader('tropidostoma', 112, on(by(5).x + 160, by(5).z + 70), 0.8)]; this.giant = new Treader('pareiasaurus', 250, on(560, -520), 0.15); this.prowler = new Treader('microwhaitsia', 100, by(11), 0.55); this.knobbed = new Treader('lophorhinus', 84, by(17), 0.9);
    this.lurker = new Treader('rhinesuchus', 205, on(LAKE.x - LAKE.r * 0.82, LAKE.z - 90), 0.25); this.lodgers = Array.from({ length: 6 }, (_, i) => { const hole = 1 + (i % 2) * 2, d = dens[hole].door, b = new Treader('scyllacerta', 18 + 2.4 * rand(), on(d.x + 20 * i - 50, d.z + 60), i * 0.17 + 0.05); return { body: b, hole, mood: 'bask', timer: 2 + 5 * rand(), goal: on(b.x, b.z) }; });
  }
  get heavy(): Treader[] { return [...this.tusked, this.giant, this.prowler, this.knobbed, this.lurker]; }
  get all(): Treader[] { return [...this.heavy, ...this.lodgers.map((l) => l.body)]; }
  reset(): void { for (const b of this.all) { Object.assign(b, { gone: 0, harm: 0, down: 0, x: b.home.x, z: b.home.z, speed: 0, mood: 'rest' }); b.y = this.bed(b.x, b.z); } for (const l of this.lodgers) { l.mood = 'bask'; l.timer = 2 + 5 * this.rand(); } this.led.clear(); this.stalked = null; this.full = 20; }

  /** `fear` is the big hunter, and `food` whoever it has killed. */
  update(dt: number, big: Roamer, folk: readonly Digger[]): void {
    const from = (b: Treader): Roamer => { const o = this.dread; return o && near(b, o) < near(b, big) && o.L > b.L * 0.72 ? o : big; };
    this.clock += dt; const free = (b: Treader) => b.gone <= 0 && b.harm < 1 && !this.led.has(b); for (const b of this.all) if (b.gone > 0 && (b.gone -= dt) <= 0) { Object.assign(b, { gone: 0, harm: 0, down: 0, x: b.home.x, z: b.home.z }); b.mood = 'rest'; }
    this.tusked.forEach((b, i) => { if (free(b)) this.root(b, dt, from(b), i ? this.tusked[0] : null); }); if (free(this.giant)) this.browse(dt, from(this.giant)); if (free(this.prowler)) this.prowl(dt, from(this.prowler), folk); if (free(this.knobbed)) this.nose(dt, from(this.knobbed)); if (free(this.lurker)) this.lurk(dt); for (const l of this.lodgers) if (free(l.body)) this.lodge(l, dt, from(l.body));
  }
  private to(b: Treader, q: Spot, dt: number, fast: number, rate = 1.8): number { b.go(dt, this.bed, LOW, Math.atan2(q.x - b.x, q.z - b.z), fast, rate); return near(b, q); }
  private flee(b: Treader, from: Spot, dt: number, fast: number): void { b.go(dt, this.bed, LOW, Math.atan2(b.x - from.x, b.z - from.z), fast, 2.4); b.nod = 0.3; }
  /** Tropidostoma: from tree to tree, where it tears roots out with its tusks. The second one stays near the first. They face a hunter side by side rather than run. */
  private root(b: Treader, dt: number, fear: Roamer, mate: Treader | null): void {
    b.ease(dt); b.timer -= dt; const d = near(b, fear); if (d < 520) { b.go(dt, this.bed, LOW, Math.atan2(fear.x - b.x, fear.z - b.z), d < 190 ? 46 : 0, 2.2); b.nod = d < 260 ? -0.25 : 0.5; b.jaw = d < 300 ? 0.5 : 0; b.mood = 'guard'; return; }
    if (b.mood === 'walk') { const q = mate && near(b, mate) > 420 ? mate : b.goal; if (this.to(b, q, dt, 44) < 75) { b.mood = 'eat'; b.timer = 9 + 7 * this.rand(); } return; }
    b.go(dt, this.bed, LOW, b.yaw, 0); const dig = Math.sin(this.clock * 0.7 + b.seed * 20) > -0.1; b.nod = dig ? -0.75 : -0.45; b.dig = dig ? 0.8 : 0; b.jaw = dig ? 0 : 0.3 + 0.3 * Math.sin(this.clock * 6 + b.seed * 9);
    if (b.timer < 0) { const list = TREES.filter((t) => t.kind !== 'young' && near(t, mate ?? b) < (mate ? 420 : 900) && near(t, b) > 130), t = list[Math.floor(this.rand() * list.length)]; b.goal = t ? on(t.x + 90 * Math.sin(b.seed * 12), t.z + 90 * Math.cos(b.seed * 12)) : { ...b.home }; b.mood = 'walk'; }
  }
  /** Pareiasaurus: crops what grows low on the flat, drinks, and turns its cheek to whoever comes close. */
  private browse(dt: number, fear: Roamer): void {
    const b = this.giant; b.ease(dt); b.timer -= dt; const d = near(b, fear); if (d < 420) { b.go(dt, this.bed, LOW, Math.atan2(fear.x - b.x, fear.z - b.z), 0, 1.3); b.nod = -0.5; b.shake = d < 330 ? 0.5 : 0; return; }
    if (b.mood === 'walk') { if (this.to(b, b.goal, dt, 52, 1) < 130) { b.mood = 'eat'; b.timer = 14 + 9 * this.rand(); } return; } b.go(dt, this.bed, LOW, b.yaw + 0.25 * Math.sin(this.clock * 0.21), 0, 0.4); b.nod = -0.6 + 0.15 * Math.sin(this.clock * 1.1); b.jaw = 0.22 + 0.22 * Math.sin(this.clock * 3.4);
    if (b.timer < 0) { const drink = this.rand() < 0.35, z = (this.rand() - 0.5) * 2400; b.goal = drink ? on(LAKE.x - LAKE.r * 1.02, LAKE.z + 420 * (this.rand() - 0.5)) : on(lerp(-50, 950, this.rand()), z); b.mood = 'walk'; }
  }
  /** Microwhaitsia: goes after the small reptiles, and comes to what the big hunter has left. It keeps out of that one's way. */
  private prowl(dt: number, fear: Roamer, folk: readonly Digger[]): void {
    const b = this.prowler; b.ease(dt); b.timer -= dt; this.full -= dt; if (near(b, fear) < 480) { this.stalked = null; return this.flee(b, fear, dt, 130); }
    const left = folk.find((f) => f.body.harm >= 1 && f.body.gone <= 0 && near(f.body, fear) > 500 && near(f.body, b) < 1500)?.body; if (left) { if (this.to(b, left, dt, 90) < 62) { b.go(dt, this.bed, LOW, b.yaw, 0); b.nod = -0.8; b.jaw = 0.4 + 0.4 * Math.sin(this.clock * 6); this.full = 40; } return; }
    const P = this.stalked; if (P) { const q = P.body, d = near(b, q); if (P.mood === 'in' || b.timer < 0 || q.gone > 0) { this.stalked = null; this.full = 22; b.mood = 'rest'; b.timer = 3; return; } this.to(b, q, dt, d < 210 ? 158 : 40, d < 210 ? 3.4 : 1.8); b.crouch = d < 210 ? 0 : 0.7; if (d < 52) { b.jaw = 1; if (this.rand() < 0.5) { q.harm = 1; q.gone = 60; } this.stalked = null; this.full = 45; b.mood = 'rest'; b.timer = 6; } return; }
    if (this.full < 0) { const l = this.lodgers.filter((o) => o.mood !== 'in' && o.body.gone <= 0 && !this.led.has(o.body)).sort((p, q) => near(p.body, b) - near(q.body, b))[0]; if (l && near(l.body, b) < 900) { this.stalked = l; b.timer = 12; return; } this.full = 4; } this.stroll(b, dt, 42, 780);
  }
  /** Lophorhinus: follows its nose from trunk to trunk, turns over old leaves, and stands and stares. */
  private nose(dt: number, fear: Roamer): void { const b = this.knobbed; b.ease(dt); b.timer -= dt; if (near(b, fear) < 460) return this.flee(b, fear, dt, 120); this.stroll(b, dt, 36, 620); }
  private stroll(b: Treader, dt: number, fast: number, far: number): void {
    if (b.mood === 'walk') { b.look = 0.3 * Math.sin(this.clock * 1.4 + b.seed * 9); b.nod = -0.2; if (this.to(b, b.goal, dt, fast) < 60) { b.mood = 'rest'; b.timer = 4 + 5 * this.rand(); } return; }
    b.go(dt, this.bed, LOW, b.yaw, 0); b.nod = Math.sin(this.clock * 0.5 + b.seed * 7) > 0 ? -0.55 : 0.45; b.look = 0.7 * Math.sin(this.clock * 0.9 + b.seed * 5); if (b.timer > 0) return; const a = this.rand() * 6.28, q = on(b.home.x + Math.sin(a) * far * this.rand(), b.home.z + Math.cos(a) * far * this.rand()); if (q.x > shore(q.z) + 60) { b.goal = q; b.mood = 'walk'; }
  }
  /** Rhinesuchus: lies at the edge of the lake with its eyes above the water, and now and then moves on. Its bed is deeper than anybody else would go. */
  private lurk(dt: number): void {
    const b = this.lurker; b.ease(dt); b.timer -= dt; const swims = b.mood === 'walk'; if (swims) { const a = Math.atan2(b.goal.x - b.x, b.goal.z - b.z), need = Math.atan2(Math.sin(a - b.yaw), Math.cos(a - b.yaw)); b.turn = damp(b.turn, clamp(need * 1.6, -0.7, 0.7), 3, dt); b.speed = damp(b.speed, 42, 1.5, dt); if (near(b, b.goal) < 90) { b.mood = 'rest'; b.timer = 18 + 16 * this.rand(); } } else { b.turn = damp(b.turn, 0, 4, dt); b.speed = damp(b.speed, 0, 3, dt); b.nod = 0.15 + 0.1 * Math.sin(this.clock * 0.4); b.look = 0.4 * Math.sin(this.clock * 0.23); if (b.timer < 0) { const a = -1.57 + (this.rand() - 0.5) * 2.6; b.goal = on(LAKE.x + Math.sin(a) * LAKE.r * 0.84, LAKE.z + Math.cos(a) * LAKE.r * 1.02); b.mood = 'walk'; } }
    b.yaw += b.turn * dt; b.x += Math.sin(b.yaw) * b.speed * dt; b.z += Math.cos(b.yaw) * b.speed * dt; const g = this.bed(b.x, b.z); b.y = damp(b.y || g, Math.max(g, LOW - b.L * 0.075), 3, dt); b.afloat = b.y > g + 2;
  }
  /** Scyllacerta: suns itself in a row with the others, darts after insects, and is gone into a hole that somebody else has dug. */
  private lodge(l: Lodger, dt: number, fear: Roamer): void {
    const b = l.body, h = this.dens[l.hole], D = h.door; b.ease(dt); l.timer -= dt; const scare = Math.min(near(b, fear), this.prowler.gone > 0 ? 1e9 : near(b, this.prowler) * (this.stalked === l ? 1.5 : 1)); if (l.mood !== 'in' && l.mood !== 'bolt' && scare < 250 + 60 * b.seed) l.mood = 'bolt';
    if (l.mood === 'in') { const p = h.along(22 + 30 * b.seed); b.x = p.x; b.z = p.z; b.y = this.bed(p.x, p.z) - p.deep; b.speed = 0; if (l.timer < 0 && near(D, fear) > 620 && near(D, this.prowler) > 400) { b.x = D.x - Math.sin(h.yaw) * 14; b.z = D.z - Math.cos(h.yaw) * 14; b.yaw = h.yaw + Math.PI; l.mood = 'bask'; l.timer = 3 + 4 * this.rand(); l.goal = on(D.x + Math.sin(b.seed * 40) * 70, D.z + Math.cos(b.seed * 40) * 70); } return; }
    if (l.mood === 'bolt') { if (this.to(b, D, dt, 150, 9) < 12) { l.mood = 'in'; l.timer = 7 + 8 * this.rand(); } return; } const d = near(b, l.goal);
    if (l.mood === 'dart') { this.to(b, l.goal, dt, 105, 9); if (d < 9) { b.jaw = 1; l.mood = 'bask'; l.timer = 2 + 7 * this.rand(); } return; } if (d > 12) { this.to(b, l.goal, dt, smooth(0.35, 0.6, Math.sin(this.clock * 2.3 + b.seed * 30)) * 74, 6); return; }
    b.go(dt, this.bed, LOW, b.yaw, 0); b.nod = 0.35 + 0.25 * Math.sin(this.clock * 2.1 + b.seed * 11); b.look = 0.8 * Math.sign(Math.sin(this.clock * 0.8 + b.seed * 17)); if (l.timer < 0) { const a = this.rand() * 6.28, r = 50 + 90 * this.rand(); l.goal = on(D.x + Math.sin(a) * r, D.z + Math.cos(a) * r); l.mood = this.rand() < 0.6 ? 'dart' : 'bask'; }
  }
}
