import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import { near, type Roamer, type Spot } from './basin.ts';
import { Flank, LongNight, Prowl } from './daptocephalus-foes.ts';
import { running, STILL, walking, type Wish } from './dimetrodon.ts';
import { bounded, half, inland, karoo, LOW, middle, solid, STANDS, sunken, TREES, TRUNK, type Bed } from './karoo.ts';
import type { Life, Stage } from './life.ts';
import { mode } from './mode.ts';
import type { Tree } from './rift.ts';
import { Valley, Walker, type Scent } from './valley.ts';

/**
 * The life of Daptocephalus, the heaviest plant eater in the valley. Everything works by weight: it is slow to get going, and then little stops it. The small one hides behind the grown ones, the half-grown one
 * runs down young trees, the nearly grown one digs for water in the dry river, and the last one walks through a night with a hunter behind it. No graphics here. How it lived is not known: all of this is our guess.
 */
export const DAPTOCEPHALUS_STAGES: Stage[] = [{ name: 'Small', length: 72, food: 11 }, { name: 'Half grown', length: 128, food: 4 }, { name: 'Nearly grown', length: 185, food: 5 }, { name: 'Grown', length: 232, food: 0 }];
/** How low the river lies when even its pools are gone. */ export const DRY = -138;
/** And in the last night, when one pool is left. */ export const NIGHT = -105;
/** A branch that a grown one has pulled down. */ export interface Branch extends Spot { age: number; yaw: number; left: number; size: number }
/** A place in the dry river where water lies under the sand: how far it is dug, and how much has come up. */ export interface Well extends Spot { dug: number; left: number; r: number; old: number; /** Where whoever dug it stood. */ yaw: number }
export type Say = 'pulls' | 'eats' | 'caught' | 'comes' | 'circles' | 'crouches' | 'dash' | 'shielded' | 'hurt' | 'dead' | 'miss' | 'gone' | 'grown' | 'hit' | 'weak' | 'falls' | 'guests' | 'flanks' | 'runs' | 'tossed' | 'grazed' | 'water' | 'drinks' | 'dry' | 'thirst' | 'creeps' | 'spotted' | 'rush' | 'struck' | 'follows' | 'slinks' | 'dust' | 'deep' | 'dawn' | 'bars' | 'yields' | 'pool' | 'over' | 'left';
/** How hard it has to run into something to move it: a share of its full speed. */ export const FORCE = 0.6;
/** How many blows a young tree takes. */ export const blows = (t: Tree): number => (t.tall < 400 ? 2 : 3);
const YOUNG = TREES.filter((t) => t.kind === 'young' && inland(t.x, t.z) > 40 && Math.hypot(t.x - TRUNK.x, t.z - TRUNK.z) > 420), BIG = TREES.filter((t) => t.kind !== 'young' && inland(t.x, t.z) > 60 && Math.abs(t.z) < 3800);
/** The places in the bed where the water lies closest to the surface, a walk apart. */
export const SEEPS: Spot[] = (() => { const all: (Spot & { y: number })[] = []; for (let z = -3900; z <= 3900; z += 60) for (let k = -0.8; k <= 0.8; k += 0.1) { const x = middle(z) + k * half(z); all.push({ x, z, y: karoo(x, z) }); } const out: Spot[] = []; for (const q of all.sort((a, b) => a.y - b.y)) if (out.every((o) => near(o, q) > 640) && out.length < 11) out.push({ x: q.x, z: q.z }); return out.sort((a, b) => a.z - b.z); })();

export class Daptocephalus {
  readonly kind = 'daptocephalus'; readonly valley: Valley; readonly life: Life; readonly bed: Bed; readonly news: Say[] = []; readonly me = { x: 0, y: 0, z: 0, yaw: 0, L: 72, speed: 0, turn: 0, stamina: 1, running: false, snap: 0, low: 0, back: false, depth: 0, shake: 0, /** How much weight is behind it: 0 to 1. */ force: 0 }; hidden = false; calm = false;
  readonly sky = { dust: 0, dusk: 0, dark: 0, moon: 0 }; /** The grown one besides `valley.dapto`, and another small one. */ readonly mate: Walker; readonly sib: Walker; branches: Branch[] = []; wells: Well[] = []; /** The young tree that it is at, how often it was hit, and the ones that lie. */ tree: Tree | null = null; hits = 0; readonly lying = new Map<Tree, number>(); /** Trees that are bare. */ readonly stripped = new Set<Tree>(); /** How thirsty: 1 is full, 0 is dying of it. */ water = 1; digging = 0; readonly prowl: Prowl; readonly flank: Flank; readonly night: LongNight; private rand: () => number; private stop: Tree[] = []; private step = 0; private pulled = 0; private rest = 0; private beat = 0; private air = 0; private dry = false; private well = 0; private came = false; private bump = 0;
  constructor(life: Life, bed: Bed = karoo, seed = 1) { this.life = life; this.bed = bed; this.valley = new Valley(bed, seed + 70); this.rand = rng(311 + seed); this.mate = new Walker('daptocephalus', 208, { x: 0, z: 0 }, 0.35); this.sib = new Walker('daptocephalus', 80, { x: 0, z: 0 }, 0.62); this.prowl = new Prowl(this, this.rand); this.flank = new Flank(this, this.rand); this.night = new LongNight(this); }
  get stage(): number { return this.life.stage; }
  get mouth(): Spot { const m = this.me; return { x: m.x + Math.sin(m.yaw) * m.L * 0.46, z: m.z + Math.cos(m.yaw) * m.L * 0.46 }; }
  get tall(): number { return this.me.L * 0.36; }
  /** Others of its kind that are here now, the player not counted. */ get kin(): Walker[] { return this.stage === 0 ? [this.valley.dapto, this.mate, this.sib] : []; }

  begin(): void { this.life.restart(); this.news.length = 0; this.settle(); }
  /** Puts every tree back up. */ restore(): void { for (const t of TREES) if (t.fall) t.fall = 0; this.lying.clear(); this.stripped.clear(); this.tree = null; this.hits = 0; this.bump = 0; }
  private settle(): void {
    const V = this.valley, S = this.stage, { me } = this; this.restore(); this.branches = []; this.wells = []; this.water = S === 2 ? 0.75 : 1; this.digging = this.rest = this.pulled = 0; this.dry = this.came = false; V.counted = false; V.blow = null; V.led = V.rival = true; V.reset(); V.level = S < 2 ? LOW : S === 2 ? DRY : NIGHT; V.dapto.mood = 'led'; V.dapto.gone = S ? 1e9 : 0; V.giant.body.gone = S < 2 ? 1e9 : 0; V.mosch.body.gone = S < 2 ? 0 : 1e9; this.prowl.end(); this.flank.end(); this.night.end(); let at: Spot & { yaw: number };
    V.groups.forEach((g, i) => { g.timer = 8 + 7 * i; }); if (S === 0) {
      // They go from tree to tree along the river, and come back the same way.
      const from = BIG.filter((t) => t.x > middle(t.z) && t.z > -3300 && t.z < 2600).sort((a, b) => a.z - b.z); this.stop = []; for (const t of from) if (!this.stop.length || (near(t, this.stop[this.stop.length - 1]) > 340 && near(t, this.stop[this.stop.length - 1]) < 900 && inland(t.x, t.z) < 620)) this.stop.push(t); this.step = 1; const a = this.stop[0], b = this.stop[1], yaw = Math.atan2(b.x - a.x, b.z - a.z), put = (w: Walker, along: number, out: number) => { Object.assign(w, { x: a.x + Math.sin(yaw) * along + Math.cos(yaw) * out, z: a.z + Math.cos(yaw) * along - Math.sin(yaw) * out, yaw, speed: 0, harm: 0, down: 0, gone: 0, mood: 'walk', timer: 0 }); w.y = this.bed(w.x, w.z); }; put(V.dapto, 190, 130); V.dapto.mood = 'led'; put(this.mate, -60, 220); put(this.sib, 40, 330); at = { x: V.dapto.x + Math.cos(yaw) * 150 - Math.sin(yaw) * 60, z: V.dapto.z - Math.sin(yaw) * 150 - Math.cos(yaw) * 60, yaw }; this.prowl.begin(9 * mode.peace);
    } else if (S === 1) { const best = YOUNG.map((t) => ({ t, n: YOUNG.filter((o) => near(o, t) < 1500).length })).sort((a, b) => b.n - a.n)[0].t; at = { x: best.x + 330, z: best.z + 60, yaw: -1.7 }; this.flank.rest(1e9); } else if (S === 2) { const i = Math.floor(SEEPS.length / 2), q = SEEPS[i]; this.well = i; this.spring(q); at = { x: q.x + 130, z: q.z + 420, yaw: Math.PI + 0.3 }; const g = V.groups[1]; g.at = { x: q.x - 160, z: q.z + 560 }; g.goal = { ...g.at }; for (const w of V.herd) if (w.group === 1) { w.x = g.at.x + 90 * Math.sin(w.seed * 20); w.z = g.at.z + 90 * Math.cos(w.seed * 20); } this.flank.lurk(11 * mode.peace); } else { this.night.begin(); at = this.night.start; V.groups.forEach((g, i) => { g.at = { x: middle(-3000 + i * 1800) - half(0) - 1900, z: -3000 + i * 1800 }; g.goal = { ...g.at }; g.timer = 1e9; for (const w of V.herd) if (w.group === i) { w.x = g.at.x; w.z = g.at.z + w.seed * 90; } }); }
    Object.assign(me, { ...at, y: this.bed(at.x, at.z), L: this.life.now.length, speed: 0, turn: 0, stamina: 1, running: false, snap: 0, low: 0, back: false, shake: 0, force: 0 });
  }
  private spring(q: Spot): void { this.wells.push({ x: q.x, z: q.z, dug: 0, left: 1, r: 62, old: 0, yaw: 0 }); }

  update(dt: number, h: Wish, playing = true): void {
    const { me, life, valley: V } = this, S = this.stage; V.calm = this.calm; me.L = life.length; if (playing) life.update(dt); const alive = life.alive && playing, k = alive ? h : STILL; this.walk(dt, k); const seen = this.scent(); V.update(dt, seen, {}); this.weather(dt); this.topple(dt); if (!alive) { if (S === 0) this.family(dt); return; }
    if (S === 0) { this.family(dt); if (this.prowl.update(dt, seen)) this.wound(); this.browse(dt, k); } if (S === 1) { this.fell(dt, k); if (this.flank.update(dt, seen)) this.wound(); } if (S === 2) { this.drink(dt, k); if (this.flank.ambush(dt, seen, this.digging > 0.4 || me.snap > 0)) this.wound(); }
    if (S === 3 && !life.legacy) { const r = this.night.update(dt, seen, k); if (r === 'bite') this.wound(); if (r === 'won') { life.eat(); life.legacy = 1; this.news.push('over'); } }
    if (!life.adult && life.grow()) { this.news.push('grown'); this.settle(); life.grace = Math.max(life.grace, 5); life.wound = 0; }
  }
  scent(): Scent { const m = this.me; return { x: m.x, y: m.y, z: m.z, yaw: m.yaw, L: m.L, speed: m.speed, hidden: false, safe: !this.life.alive || this.life.grace > 0 || this.calm, crouch: 0, tall: this.tall }; }
  wound(): void { const b = this.life.bite(); if (b === 'safe') return; this.news.push(b as Say); this.me.speed *= 0.3; this.me.shake = 1; }

  private walk(dt: number, h: Wish): void {
    const { me } = this, L = me.L, S = this.stage, D = (me.depth = this.valley.depth(me.x, me.z)), hard = Math.min(1, Math.hypot(h.x, h.z)); me.snap = Math.max(0, me.snap - dt); me.shake = Math.max(0, me.shake - dt * 1.5); me.back = false; const turns = S === 3 && h.hold && !this.life.legacy && !this.night.barred, dig = S === 2 && h.hold && !!this.seep && this.seep.dug < 1; this.digging = damp(this.digging, dig ? 1 : 0, 8, dt);
    // Turning round to face whoever follows takes the whole body: its neck is short.
    const want = turns ? this.night.behind : hard > 0.1 ? Math.atan2(h.x, h.z) : me.yaw, need = wrapAngle(want - me.yaw), run = (me.running = h.run && hard > 0.1 && !turns && !dig && me.stamina > (me.running ? 0 : 0.3)); me.stamina = clamp(me.stamina + dt * (run ? -1 / 4.4 : 1 / 4.2));
    const top = L * running(L) * 1.06, wade = lerp(1, 0.55, smooth(L * 0.06, L * 0.24, D)), full = turns || dig ? 0 : (run ? top : L * walking(L)) * wade * hard, heavy = smooth(50, 200, L), slow = lerp(1, 0.42, clamp(me.speed / top)), rate = (turns ? 3.3 : lerp(4.2, 2.5, heavy) * slow); me.turn = damp(me.turn, (hard > 0.1 && !dig) || turns ? clamp(need * 5, -rate, rate) : 0, 9, dt); me.yaw = wrapAngle(me.yaw + me.turn * dt);
    me.speed = damp(me.speed, full * (Math.abs(need) > 1.4 ? 0.35 : 1), full > me.speed ? (run ? lerp(2.1, 1.35, heavy) : 4) : lerp(5, 2.6, heavy) * (turns ? 2 : 1), dt); me.force = run || me.speed > L * walking(L) * 1.25 ? clamp(me.speed / top) : 0; me.low = damp(me.low, me.force > 0.4 || turns ? 1 : 0, 7, dt); me.x += Math.sin(me.yaw) * me.speed * dt; me.z += Math.cos(me.yaw) * me.speed * dt;
    const was = { x: me.x, z: me.z }; solid(me, L * 0.15); if (S !== 1 && me.force > 0.3 && near(was, me) > 1) me.speed *= 0.5;
    const others: Roamer[] = [...this.kin, this.valley.mosch.body, this.valley.giant.body, ...this.valley.herd]; for (const o of others) { if (o.gone > 0) continue; const big = o.L > L * 1.5, d = near(me, o), room = o.L * (big ? 0.2 : 0.14) + L * 0.14; if (d < room && d > 0.5) { if (big || o.L > 120) { me.x += ((me.x - o.x) / d) * (room - d); me.z += ((me.z - o.z) / d) * (room - d); } else { o.x -= ((me.x - o.x) / d) * (room - d); o.z -= ((me.z - o.z) / d) * (room - d); } } }
    bounded(me); me.y = this.bed(me.x, me.z);
  }
  /** Whether somebody hits this with its full weight now: head first, and fast enough. */
  rams(o: Spot, room: number, wide = 0.75): boolean { const m = this.me; return m.force > FORCE && near(m, o) < room && Math.abs(wrapAngle(Math.atan2(o.x - m.x, o.z - m.z) - m.yaw)) < wide; }

  /** The grown ones walk from tree to tree, pull down what hangs there, and the small ones eat what falls. */
  private family(dt: number): void {
    const V = this.valley, lead = V.dapto, t = this.stop[this.step % this.stop.length]; for (const b of this.branches) b.age += dt; this.branches = this.branches.filter((b) => b.left > 0 && (b.age < 40 || near(b, this.me) < 300)); const foe = this.prowl.on ? V.mosch.body : null; this.rest = Math.max(0, this.rest - dt);
    for (const [i, w] of [lead, this.mate].entries()) {
      w.ease(dt); w.timer -= dt; const side = i ? 1 : -1, yaw = Math.atan2(t.x - lead.x, t.z - lead.z), q = { x: t.x + Math.sin(i * 2.4 + this.step) * 165, z: t.z + Math.cos(i * 2.4 + this.step) * 165 }, d = near(w, q); void yaw; void side;
      if (foe && near(foe, w) < 620) { w.go(dt, this.bed, V.level, Math.atan2(foe.x - w.x, foe.z - w.z), 0, 0.42); w.yaw = wrapAngle(w.yaw + clamp(wrapAngle(Math.atan2(foe.x - w.x, foe.z - w.z) - w.yaw), -0.3, 0.3) * dt * 1.1); w.nod = -0.2; w.look = clamp(wrapAngle(Math.atan2(foe.x - w.x, foe.z - w.z) - w.yaw), -1, 1); continue; }
      if (d > 75 && this.rest <= 0) { const wait = near(this.me, lead) > 900; w.go(dt, this.bed, V.level, Math.atan2(q.x - w.x, q.z - w.z), wait ? 20 : 76, 1.1); w.nod = 0.03 * Math.sin(V.clock * 2); } else { w.go(dt, this.bed, V.level, w.yaw + clamp(wrapAngle(Math.atan2(t.x - w.x, t.z - w.z) - w.yaw), -0.8, 0.8), 0); w.nod = 0.34 + 0.16 * Math.sin(V.clock * 3.1 + i); w.jaw = 0.35 + 0.35 * Math.sin(V.clock * 5 + i); if (w.timer <= 0) { w.timer = 2.6 + 1.5 * this.rand(); if (this.branches.length < 5 && this.pulled < 5) { const a = w.yaw + (this.rand() - 0.5) * 2.6, e = w.L * (0.55 + 0.35 * this.rand()); this.branches.push({ x: w.x + Math.sin(a) * e, z: w.z + Math.cos(a) * e, age: 0, yaw: this.rand() * 6, left: 1, size: 60 + 26 * this.rand() }); w.shake = 0.6; this.pulled++; this.news.push('pulls'); } } }
    }
    const here = [lead, this.mate].every((w, i) => near(w, { x: t.x + Math.sin(i * 2.4 + this.step) * 165, z: t.z + Math.cos(i * 2.4 + this.step) * 165 }) < 150); if (here && this.pulled >= 5 && !this.branches.some((b) => b.left > 0 && b.age < 14) && !foe) { this.step++; this.pulled = 0; if (this.step >= this.stop.length) { this.stop.reverse(); this.step = 1; } }
    // The other small one does the same as you, and gets there first now and then.
    const s = this.sib; s.ease(dt); s.timer -= dt; const b = [...this.branches].filter((b) => b.age > 3).sort((a, c) => near(a, s) - near(c, s))[0], far = foe ? { x: lead.x + ((lead.x - foe.x) / near(lead, foe)) * 150, z: lead.z + ((lead.z - foe.z) / near(lead, foe)) * 150 } : null, g = far ?? b ?? { x: this.mate.x + Math.cos(this.mate.yaw) * 150, z: this.mate.z - Math.sin(this.mate.yaw) * 150 }, d = near(g, s); if (d > 46) s.go(dt, this.bed, V.level, Math.atan2(g.x - s.x, g.z - s.z), far || d > 320 ? 150 : 72, 2.6); else { s.go(dt, this.bed, V.level, s.yaw, 0); if (!far && b) { s.nod = -0.7; s.jaw = 0.4 + 0.3 * Math.sin(V.clock * 9); b.left -= dt * 0.13; } }
    for (const o of [this.me, lead, this.mate]) { const e = near(o, s) || 1, room = o === this.me ? 62 : o.L * 0.36; if (e < room) { const k = ((room - e) / e) * Math.min(1, dt * 5); s.x += (s.x - o.x) * k; s.z += (s.z - o.z) * k; s.y = this.bed(s.x, s.z); } }
    const all = [...this.kin]; for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) { const a = all[i], c = all[j], e = near(a, c), room = (a.L + c.L) * 0.24; if (e < room && e > 0.1) { const k = (room - e) / e / (a.L + c.L), x = a.x - c.x, z = a.z - c.z; a.x += x * k * c.L; a.z += z * k * c.L; c.x -= x * k * a.L; c.z -= z * k * a.L; } }
  }
  /** What it would bite. */
  get at(): Branch | null { const m = this.mouth, L = this.me.L; return this.branches.filter((b) => b.age > 0.7 && near(b, m) < L * 0.42 + b.size * 0.25).sort((a, b) => near(a, m) - near(b, m))[0] ?? null; }
  private browse(_dt: number, h: Wish): void { const { me, life } = this; if (!h.bite || me.snap > 0) return; me.snap = 0.42; const b = this.at; if (!b) return; b.left -= 0.5; this.news.push('eats'); if (b.left > 0.05) return; b.left = 0; life.eat(); this.news.push('caught'); }

  /** How far a tree can fall here before its crown lies on the ground. */ private flat(t: Tree): number { const c = this.crown(t); return clamp(Math.PI / 2 - Math.atan2(this.bed(c.x, c.z) + 9 - t.foot, t.tall * 0.66), 1.05, 2.1); } /** Whether it has come to rest. */ lies(t: Tree): boolean { return (t.fall ?? 0) >= this.flat(t) - 0.02; }
  /** Where the crown of a fallen tree lies. */ crown(t: Tree): Spot { const w = t.way ?? 0; return { x: t.x + Math.sin(w) * t.tall * 0.66, z: t.z + Math.cos(w) * t.tall * 0.66 }; }
  /** The young tree that is next. */ get next(): Tree | null { if (this.tree && !this.lying.has(this.tree) && near(this.tree, this.me) < 900) return this.tree; return YOUNG.filter((t) => !this.lying.has(t)).sort((a, b) => near(a, this.me) - near(b, this.me))[0] ?? null; }
  /** A fallen tree with leaves left. */ get feast(): Tree | null { let best: Tree | null = null; for (const [t, left] of this.lying) if (left > 0 && (!best || near(this.crown(t), this.me) < near(this.crown(best), this.me))) best = t; return best; }
  private fell(dt: number, h: Wish): void {
    const { me, life, valley: V } = this, t = YOUNG.find((o) => !this.lying.has(o) && near(o, me) < me.L * 0.5 + 22 && Math.abs(wrapAngle(Math.atan2(o.x - me.x, o.z - me.z) - me.yaw)) < 0.6); this.beat = Math.max(0, this.beat - dt);
    if (t && this.beat <= 0 && me.speed > me.L * 0.25) { this.beat = 0.8; if (me.force > FORCE) { if (this.tree !== t) { if (this.tree && !this.lying.has(this.tree)) this.tree.fall = 0; this.tree = t; this.hits = 0; } this.hits++; me.shake = 0.7; t.way = me.yaw; this.bump = 1; me.speed = -0.0; if (this.hits >= blows(t)) { this.lying.set(t, 1); this.news.push('falls'); this.came = false; if (!this.flank.on) this.flank.rest((life.food ? 5 : 9) * mode.peace); } else this.news.push('hit'); } else this.news.push('weak'); }
    const f = this.feast, c = f && this.crown(f); if (c) for (const [i, g] of V.groups.entries()) if (near(g.at, c) < 2300 && g.alarm <= 0 && near(g.goal, c) > 200 && (i % 2 === 0 || near(g.at, c) < 1200)) { g.goal = { x: c.x + 110 * Math.sin(i * 3), z: c.z + 110 * Math.cos(i * 3) }; g.timer = 25; const d = near(g.at, c); if (d > 900) g.at = { x: lerp(g.at.x, c.x, 1 - 900 / d), z: lerp(g.at.z, c.z, 1 - 900 / d) }; }
    if (f && c) { const n = V.herd.filter((w) => w.harm < 1 && near(w, c) < 230).length; if (n) { this.lying.set(f, Math.max(0, this.lying.get(f)! - dt * 0.007 * n)); if (!this.came) { this.came = true; this.news.push('guests'); } if (this.lying.get(f)! <= 0) this.stripped.add(f); } }
    if (h.bite && me.snap <= 0) { me.snap = 0.5; if (!f || !c || !this.reach) return; const left = this.lying.get(f)! - 0.34; this.lying.set(f, Math.max(0, left)); this.news.push('eats'); if (left <= 0.02) { this.lying.set(f, 0); this.stripped.add(f); life.eat(); this.news.push('caught'); } }
  }
  /** Whether its mouth is at the leaves of the fallen tree. */ get reach(): boolean { const f = this.feast; return !!f && this.lies(f) && near(this.crown(f), this.mouth) < f.tall * 0.28 + 24; }
  /** Trees that were hit lean and shake, and the broken ones come down. */
  private topple(dt: number): void { const t = this.tree; this.bump = Math.max(0, this.bump - dt * 1.3); if (t && !this.lying.has(t)) t.fall = 0.05 * this.hits + 0.09 * this.bump * Math.sin(this.bump * 17); for (const o of this.lying.keys()) if (!this.lies(o)) { const a = Math.max(0.06, o.fall ?? 0), end = this.flat(o); o.fall = Math.min(end, a + dt * (0.25 + 2.6 * a)); if (o.fall >= end) this.bump = Math.max(this.bump, 0.3); } }

  /** The dark place under its feet. */ get seep(): Well | null { const m = this.mouth; return this.wells.find((w) => w.left > 0 && near(w, m) < w.r + this.me.L * 0.22) ?? null; }
  private drink(dt: number, h: Wish): void {
    const { me, life, valley: V } = this; this.water = clamp(this.water - dt / (78 * lerp(0.75, 1.2, mode.peace / 1.5))); if (this.water < 0.25 && !this.dry) { this.dry = true; this.news.push('thirst'); } if (this.water > 0.4) this.dry = false; if (this.water <= 0) { this.water = 0.3; this.wound(); }
    for (const w of this.wells) w.old += dt; const w = this.seep; if (w && this.digging > 0.5 && w.dug < 1) { if (!w.dug) w.yaw = Math.atan2(me.x - w.x, me.z - w.z); w.dug = Math.min(1, w.dug + dt / 4.2); if (w.dug >= 1) this.news.push('water'); } const open = this.wells.find((o) => o.dug >= 1 && o.left > 0), g = V.groups[1]; if (open && g.alarm <= 0) { g.goal = { x: open.x - 40, z: open.z - 130 }; g.timer = 20; } else if (!open && g.alarm <= 0 && near(g.at, me) > 560) { g.goal = { x: me.x - 200, z: me.z + 220 }; g.timer = 20; }
    if (!h.bite || me.snap > 0 || !w || w.dug < 1) return; me.snap = 0.75; w.left -= 0.34; this.water = clamp(this.water + 0.24); this.news.push('drinks'); if (w.left > 0.02) return; w.left = 0; life.eat(); this.news.push('caught'); this.news.push('dry'); this.wells = this.wells.filter((o) => o.old < 200); this.well += this.well >= SEEPS.length - 1 || (this.rand() < 0.5 && this.well > 1 && !this.used.has(this.well - 1)) ? -1 : 1; for (let i = 0; i < SEEPS.length && this.used.has(this.well); i++) this.well = (this.well + 1) % SEEPS.length; this.used.add(this.well); this.spring(SEEPS[this.well]);
  }
  private used = new Set<number>();
  private weather(dt: number): void { const s = this.sky, S = this.stage; this.air += dt; const N = this.night, D = S === 2 ? 0.14 + 0.1 * Math.sin(this.air / 6) : S === 3 ? N.dust : 0; s.dust = damp(s.dust, D, 0.9, dt); this.valley.dust = s.dust; const n = S === 3 ? (this.life.legacy ? 1 : N.part) : 0; s.dusk = S === 3 ? Math.max(smooth(0.35, 0, n) * 0.9, smooth(0.86, 1, n) * 0.85) : S === 2 ? 0.18 : 0; s.dark = S === 3 ? smooth(0, 0.3, n) * smooth(1, 0.86, n) * 0.1 : 0; s.moon = S === 3 ? smooth(0.12, 0.34, n) * smooth(1, 0.86, n) * 0.84 : 0; }
  /** What the arrow points to. */
  target(): Spot | null {
    const { me, life } = this, S = this.stage; if (life.adult) return life.legacy ? null : this.night.goal; if (S === 0) { if (this.prowl.near) return this.prowl.lee; return this.branches.filter((b) => b.left > 0 && b.age > 0.6).sort((a, b) => near(a, me) - near(b, me))[0] ?? (near(this.valley.dapto, me) > 330 ? this.valley.dapto : null); } if (S === 1) { const f = this.feast; return f ? (this.lies(f) ? this.crown(f) : null) : this.next; } return this.wells.filter((w) => w.left > 0).sort((a, b) => b.dug - a.dug)[0] ?? null;
  }
}
/** Stands low enough to lie behind, near the river: where the large hunter waits for the thirsty. */
export const LAIRS: Spot[] = STANDS.filter((s) => s.kind === 'horsetail' && sunken(s.x, s.z) < 10);
