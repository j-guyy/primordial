import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import { near, Roamer, Stalker, type BeastId, type Me, type Spot } from './basin.ts';
import { Burrow, old } from './burrow.ts';
import { bounded, FLOOD, ground, LAKE, LOW, shore, site, solid, STANDS, type Bed } from './leeukloof.ts';
import { mode } from './mode.ts';
import { Neighbours } from './neighbours.ts';

/**
 * Everybody in the burrow town besides the player: neighbours that graze and vanish into the ground, the big hunter on its round, a small one that slinks between the plants, and a heavy
 * plant eater. Each goes after its own needs. Lengths are cm and times are seconds. No graphics here, so that whole lives can be played in tests.
 */
export class Treader extends Roamer {
  private side = 1; private stuck = 0; private was: Spot; constructor(id: BeastId, L: number, home: Spot, seed: number) { super(id, L, home, seed); this.was = { ...home }; }
  override go(dt: number, bed: Bed, _level: number, want: number, fast: number, rate = 2): void {
    const L = this.L, bad = (a: number) => bed(this.x + Math.sin(a) * L * 0.6, this.z + Math.cos(a) * L * 0.6) < LOW - L * 0.12; this.stuck = Math.max(0, this.stuck - dt);
    if (fast > 3 && !this.back) { const moved = Math.hypot(this.x - this.was.x, this.z - this.was.z) / Math.max(dt, 1e-4); if (this.speed > L * 0.2 && moved < this.speed * 0.45) { if (this.stuck <= 0) this.side = -this.side; this.stuck = 0.9; } if (this.stuck > 0) want += this.side * 1.1; if (bad(want)) for (let i = 1; i < 7; i++) { if (!bad(want + this.side * i * 0.45)) { want += this.side * i * 0.45; break; } if (!bad(want - this.side * i * 0.45)) { want -= this.side * i * 0.45; break; } } } this.was = { x: this.x, z: this.z };
    const need = wrapAngle(want - this.yaw); this.turn = damp(this.turn, clamp(need * 3, -rate, rate), 7, dt); this.yaw = wrapAngle(this.yaw + this.turn * dt); this.speed = damp(this.speed, fast * (Math.abs(need) > 1.3 && !this.back ? 0.3 : 1), 4, dt); const v = this.speed * dt * (this.back ? -1 : 1); this.x += Math.sin(this.yaw) * v; this.z += Math.cos(this.yaw) * v; solid(this, L * 0.13); bounded(this); this.y = bed(this.x, this.z);
  }
}
/** A neighbour with a burrow of its own. */
export interface Digger { body: Treader; den: Burrow; mood: 'graze' | 'look' | 'bolt' | 'in'; timer: number; goal: Spot; /** How far inside it is: 0 at the door. */ deep: number; /** When it notices a hunter, in cm. */ wary: number }
export type Told = { who: 'gorgonops' | 'charassognathus'; what: 'seen' | 'aims' | 'bite' | 'miss' | 'lost' | 'comes' | 'digs' | 'leaves' | 'caught' };
/** What somebody under the ground shows of itself. */
export interface Buried { den: Burrow; /** How far along the tunnel it is. */ run: number }

/** Where the family lives in which the player is born, and the doors of the neighbours. All of them lie above the line of the floods. */
const settle = (x: number, z: number, taken: Spot[], gap = 250): Spot => { for (let i = 0; i < 500; i++) { const a = i * 2.4, d = 14 * Math.sqrt(i), p = { x: x + Math.sin(a) * d, z: z + Math.cos(a) * d }; if (site(p.x, p.z) === 'good' && ground(p.x, p.z) > FLOOD + 7 && taken.every((t) => near(t, p) > gap)) return p; } return { x, z }; };
export const DOORS: Spot[] = (() => { const all: Spot[] = []; for (const [x, z] of [[-560, -240], [-640, 120], [-250, 400], [-130, -60], [-420, -700], [-60, -780], [-800, 640]]) all.push(settle(x, z, all)); return all; })();
export const HOME = DOORS[0];

export class Town {
  clock = 0; readonly bed: Bed; readonly rand: () => number; readonly gorgon: Stalker; readonly small: Stalker; readonly grazer: Treader; readonly others: Neighbours; readonly folk: Digger[]; readonly dens: Burrow[]; readonly told: Told[] = []; calm = false; /** The big hunter is led by the rules of the player's life. */ led = false; /** Neighbours that are led by them too. */ readonly busy = new Set<Digger>(); /** The player, once it is a hunter that the others run from. */ dread: Roamer | null = null;
  /** The door at which the big hunter digs, how far in it has got, and how long it stays. */ siege: { den: Burrow; reach: number; left: number } | null = null; private prey: Digger | null = null; private hungry = 14; /** Something that it wants to look at: a fresh heap, or a noise under the ground. */ lure: (Spot & { den: Burrow | null }) | null = null;
  constructor(bed: Bed = ground, seed = 1) {
    this.bed = bed; const r = (this.rand = rng(4400 + seed)); this.dens = DOORS.map((d, i) => old(d.x, d.z, i * 2.3 + 0.4, 12, 150 + (i % 3) * 22, (i % 2 ? 1 : -1) * (0.5 + 0.2 * i), 26));
    this.folk = this.dens.slice(1).map((den, i) => { const L = 36 + 9 * r(), b = new Treader('diictodon', L, { x: den.door.x, z: den.door.z }, i * 0.31 + 0.1); return { body: b, den, mood: 'graze', timer: 3 + 8 * r(), goal: { x: b.x, z: b.z }, deep: 0, wary: 420 + 240 * r() }; });
    const on = (x: number, z: number): Spot => ({ x, z }); this.gorgon = new Stalker(new Treader('gorgonops', 178, on(700, -1100), 0.4)); this.gorgon.way = [on(700, -900), on(120, -420), on(-380, 110), on(-700, 420), on(-420, 1050), on(600, 900), on(980, 100)]; this.gorgon.brisk = 0.42; this.gorgon.keen = 1.15;
    this.small = new Stalker(new Treader('charassognathus', 31, STANDS[0] ?? on(-900, 0), 0.7)); this.small.brisk = 0.9; this.small.keen = 3.2; this.small.way = [0, 1, 2, 3, 4].map((i) => on(HOME.x + Math.sin(i * 1.26 + 0.5) * 420, HOME.z + Math.cos(i * 1.26 + 0.5) * 420)); this.small.body.x = HOME.x + 600; this.small.body.z = HOME.z; this.grazer = new Treader('endothiodon', 172, on(300, 500), 0.2); this.others = new Neighbours(bed, this.rand, this.dens);
  }
  reset(): void { this.others.reset(); this.busy.clear(); for (const f of this.folk) { Object.assign(f.body, { gone: 0, harm: 0, down: 0, x: f.den.door.x, z: f.den.door.z }); f.mood = 'graze'; f.deep = 0; f.timer = 2 + 6 * this.rand(); f.goal = { x: f.body.x, z: f.body.z }; } this.siege = this.lure = this.prey = null; this.led = false; this.dread = null; this.hungry = 14; this.told.length = 0; for (const s of [this.gorgon, this.small]) { s.mood = 'roam'; s.off = 8 * mode.peace; s.body.x = s.way[0].x; s.body.z = s.way[0].z; s.body.y = this.bed(s.body.x, s.body.z); } }
  /** `big` and `little` say who may go after the player. `hid` is where the player is under the ground. */
  update(dt: number, me: Me, hid: Buried | null, hunts: { big?: boolean; little?: boolean } = {}): void {
    this.clock += dt; this.told.length = 0; const blind: Me = { ...me, safe: true }; this.round(dt, hunts.big && !this.calm ? me : blind, hid); this.slink(dt, hunts.little && !this.calm ? me : blind); for (const f of this.folk) if (!this.busy.has(f)) this.live(f, dt); this.graze(dt); this.others.dread = this.dread; this.others.update(dt, this.gorgon.body, this.folk);
    const all = [this.gorgon.body, this.grazer, this.small.body, ...this.others.heavy].filter((b) => b.gone <= 0 && b.gone < 1e8); for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], b = all[j], d = near(a, b), room = (a.L + b.L) * 0.2; if (d < room && d > 0.1) { const k = (room - d) / d / (a.L + b.L), u = a.x - b.x, v = a.z - b.z; a.x += u * k * b.L; a.z += v * k * b.L; b.x -= u * k * a.L; b.z -= v * k * a.L; } }
  }
  /** The big hunter: its round, a neighbour that it runs down, and a door that it digs at. */
  private round(dt: number, me: Me, hid: Buried | null): void {
    if (this.led) return; const G = this.gorgon, b = G.body, tell = (what: Told['what']) => this.told.push({ who: 'gorgonops', what }); this.hungry -= dt;
    if (this.siege) {
      const S = this.siege, D = S.den.door, hold = b.L * 0.47, x = D.x - Math.sin(S.den.yaw) * hold, z = D.z - Math.cos(S.den.yaw) * hold, d = Math.hypot(x - b.x, z - b.z); b.ease(dt); if (d > 26 && S.reach <= 0) { b.go(dt, this.bed, LOW, Math.atan2(x - b.x, z - b.z), d > 220 ? 150 : 74, 2.4); return; }
      b.go(dt, this.bed, LOW, S.den.yaw, 0, 3); b.nod = -0.9; b.dig = 1; b.jaw = 0.25 + 0.25 * Math.sin(this.clock * 7); if (S.reach <= 0) { tell('digs'); S.reach = 16; } S.reach = Math.min(74, S.reach + dt * 11 * (2 - mode.peace)); S.left -= dt; if (hid && hid.den === S.den && hid.run - me.L * 0.5 < S.reach && !me.safe) { tell('bite'); S.left = 0; } if (S.left <= 0) { this.siege = null; G.mood = 'roam'; G.off = 20 * mode.peace; tell('leaves'); } return;
    }
    if (this.prey) {
      const P = this.prey, q = P.body, d = near(b, q); b.ease(dt); if (b.mood === 'feed') { b.go(dt, this.bed, LOW, b.yaw, 0); b.nod = -0.8 + 0.15 * Math.sin(this.clock * 3); b.jaw = 0.4 + 0.4 * Math.sin(this.clock * 6); if ((b.timer -= dt) < 0) { b.mood = 'rest'; q.gone = 70; this.prey = null; this.hungry = 55; } return; }
      b.timer -= dt; b.go(dt, this.bed, LOW, Math.atan2(q.x - b.x, q.z - b.z), 205, 2.6); if (P.mood === 'in' && P.deep > 20 || b.timer < 0) { this.prey = null; this.hungry = 20; G.off = Math.max(G.off, 4); } else if (d < b.L * 0.55) { q.harm = q.down = 1; q.speed = 0; b.mood = 'feed'; b.timer = 13; b.jaw = 1; tell('caught'); } return;
    }
    const t = G.update(dt, this.bed, LOW, me, 218); if (t) { tell(t); if (t === 'bite') this.hungry = 20; } if (G.mood === 'search' && hid && near(b, hid.den.door) < 340 && !me.safe) return this.besiege(hid.den, 4.5); if (G.mood !== 'roam') return;
    if (this.lure) { const L = this.lure; if (near(b, L) < 900) { this.lure = null; if (L.den) { tell('comes'); this.besiege(L.den, 5.5); } } }
    if (this.hungry < 0) { const f = this.folk.filter((o) => o.body.gone <= 0 && o.mood !== 'in' && near(o.body, b) < 620).sort((p, q) => near(p.body, b) - near(q.body, b))[0]; if (f) { this.prey = f; b.timer = 6; b.mood = 'hunt'; } else this.hungry = 3; }
  }
  besiege(den: Burrow, left: number): void { this.siege = { den, reach: 0, left }; }
  /** The little one. It looks for the smallest, and gives way to a parent. */
  private slink(dt: number, me: Me): void { const S = this.small, t = S.update(dt, this.bed, LOW, me, 96); if (t) this.told.push({ who: 'charassognathus', what: t }); }
  /** A neighbour: eats, looks up, and is gone into the ground before a hunter gets there. Mostly. */
  private live(f: Digger, dt: number): void {
    const b = f.body, D = f.den.door, a = this.gorgon.body, o = this.dread, g = o && near(b, o) < near(b, a) ? o : a; if (b.gone > 0) { if ((b.gone -= dt) <= 0) { Object.assign(b, { gone: 0, harm: 0, down: 0, x: D.x, z: D.z }); f.mood = 'in'; f.deep = 90; f.timer = 6; } return; } if (b.harm >= 1) { b.down = 1; b.speed = 0; return; } b.ease(dt); f.timer -= dt; const d = near(b, g), fear = d < f.wary * (g.speed > 90 ? 1.25 : 0.8);
    if (f.mood === 'in') { const q = near(D, g) < 560 ? 110 : f.timer < 0 ? 0 : 60; f.deep = damp(f.deep, q, 1.4, dt); const p = f.den.along(Math.max(2, f.deep)); b.x = p.x; b.z = p.z; b.y = this.bed(p.x, p.z) - p.deep; b.yaw = wrapAngle(p.yaw + (q < f.deep ? Math.PI : 0)); b.speed = Math.abs(q - f.deep) * 0.8; if (q === 0 && f.deep < 6) { f.mood = 'look'; f.timer = 1.6 + this.rand(); b.yaw = wrapAngle(f.den.yaw + Math.PI); } return; }
    if (f.mood === 'look') { b.go(dt, this.bed, LOW, b.yaw, 0); b.nod = 0.6; b.look = 0.8 * Math.sin(this.clock * 1.7 + b.seed * 9); if (fear) f.mood = 'bolt'; else if (f.timer < 0) { f.mood = 'graze'; f.timer = 6 + 8 * this.rand(); const a = this.rand() * 6.28, r = 60 + 190 * this.rand(); f.goal = { x: D.x + Math.sin(a) * r, z: D.z + Math.cos(a) * r }; } return; }
    if (f.mood === 'bolt') { const e = near(b, D); b.go(dt, this.bed, LOW, Math.atan2(D.x - b.x, D.z - b.z), 118, 7); if (e < 13) { f.mood = 'in'; f.deep = 4; f.timer = 9 + 7 * this.rand(); } return; }
    if (fear) { f.mood = 'bolt'; return; } const e = near(b, f.goal); b.go(dt, this.bed, LOW, Math.atan2(f.goal.x - b.x, f.goal.z - b.z), e < 14 ? 0 : 27, 2.4); if (e < 16) { b.nod = -0.6; b.jaw = 0.3 + 0.3 * Math.sin(this.clock * 8 + b.seed * 20); b.dig = Math.sin(this.clock * 0.9 + b.seed * 30) > 0.5 ? 1 : 0; } if (f.timer < 0) { f.mood = 'look'; f.timer = 1.5; }
  }
  /** Endothiodon: along the flat between the lake and the bank, head down. */
  private graze(dt: number): void { const g = this.grazer; g.ease(dt); g.timer -= dt; const e = near(g, g.goal); if (e < 90) { g.go(dt, this.bed, LOW, g.yaw, 0); g.nod = -0.7 + 0.2 * Math.sin(this.clock * 1.3); g.jaw = 0.25 + 0.25 * Math.sin(this.clock * 4.4); if (g.timer < 0) { g.goal = { x: lerp(-100, LAKE.x - 500, this.rand()), z: (this.rand() - 0.5) * 2600 }; g.timer = 20; } } else { g.go(dt, this.bed, LOW, Math.atan2(g.goal.x - g.x, g.goal.z - g.z), 58, 1.2); g.timer = Math.max(g.timer, 9); } }
}
export { shore, smooth };
