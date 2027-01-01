import { clamp, damp, lerp, rng, wrapAngle } from '../core/noise.ts';
import { beside, DENS, footing, height, keepOut, LOGS, logOver, onPath, porch, sandy, shore, TREES, WOOD, type Den, type Flat, type Log } from './coal-forest.ts';
import { HollowTrees, WARN, type Hunter, type Order } from './hollow-trees.ts';
import type { Life, Stage } from './life.ts';
import { Path } from './long-body.ts';
import { mode } from './mode.ts';
import { Way } from './ways.ts';

/**
 * The rules of Arthropleura's life at Joggins, in cm and seconds: it ploughs through heaps of rotting leaves, and each furrow can be felt by whoever hunts. What it ate, who hunted it and how it
 * moulted are our guesses. No graphics here.
 */
export const ARTHROPLEURA_STAGES: Stage[] = [{ name: 'Hatchling', length: 4, food: 5 }, { name: 'Young', length: 14, food: 6 }, { name: 'Half grown', length: 45, food: 7 }, { name: 'Adult', length: 105, food: 0 }];
/** Mouthfuls: how many spots of fresh rot fill its mouth at each size, and how long it chews. */ export const BITES = [3, 3, 4, 4], CHEW = 1.4;
/** How often a hunter bites into the plates before it gives up, and how often soft wood has to be rammed. */ export const TEETH = 3, RAMS = 3;
/** A heap of rotting leaves. Each spot of it can be eaten once. `size` is for which stage it is a meal. */
export interface Heap extends Flat { r: number; size: number; spots: (Flat & { left: number })[]; /** A heap that spills from a rotten trunk is not there before. */ shut: boolean }
/** A rotten place in the side of a fallen trunk. */
export interface Soft extends Flat { log: Log; along: number; side: number; hits: number; pile: Heap; /** Shakes after a blow. */ shake: number }
const gap = (a: Flat, b: Flat): number => Math.hypot(a.x - b.x, a.z - b.z), least = <T extends Flat>(p: Flat, l: T[]): T => l.reduce((a, b) => (gap(a, p) < gap(b, p) ? a : b));
const spots = (x: number, z: number, step: number, rings: number, turn: number): Heap['spots'] => { const out: Heap['spots'] = []; for (let i = -rings; i <= rings; i++) for (let j = -rings; j <= rings; j++) { if (Math.abs(i + j) > rings) continue; const a = (i + j / 2) * step, b = j * step * 0.866, s = Math.sin(turn), c = Math.cos(turn); out.push({ x: x + a * c + b * s, z: z + b * c - a * s, left: 1 }); } return out; };
/** From one spot of a heap to the next, and rings of them round the middle, for each size. */ const STEP = [3.3, 5.6, 12], RINGS = [1, 2, 2];
const heap = (x: number, z: number, size: number, turn: number, shut = false): Heap => ({ x, z, size, r: STEP[size] * (RINGS[size] + 0.5), spots: spots(x, z, STEP[size], RINGS[size], turn), shut });
/** Where the heaps lie: small ones in the middle of the forest, where it hatches, and larger ones all over. */
const LAID = (() => { const r = rng(1863), out: { x: number; z: number; size: number; turn: number }[] = []; for (const [size, n, reach, apart] of [[0, 20, 250, 62], [1, 38, 760, 130]] as const) for (let i = 0, k = 0; i < 4000 && k < n; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * reach, x = Math.sin(a) * d, z = Math.cos(a) * d, R = STEP[size] * (RINGS[size] + 1); if (d < 24 || shore(z) - x < 90 || height(x, z) < 2.5 || sandy(x, z) > 0.4 || out.some((o) => Math.hypot(o.x - x, o.z - z) < (o.size === size ? apart : 45))) continue; if (keepOut({ x, z }, R + 7, false)) continue; out.push({ x, z, size, turn: a * 7 }); k++; } return out; })();
/** Slabs of fallen bark, one beside each small heap. Only the smallest fits under. */
export const SLABS: (Flat & { yaw: number; r: number })[] = LAID.filter((h) => !h.size).map((h, i) => { for (let k = 0; k < 12; k++) { const a = i * 2.4 + k * 1.1, p = { x: h.x + Math.sin(a) * 17, z: h.z + Math.cos(a) * 17 }; if (height(p.x, p.z) > 1.5 && !keepOut({ ...p }, 8, false)) return { ...p, yaw: a + 1.3, r: 6 }; } return { x: h.x + 17, z: h.z, yaw: 1, r: 6 }; });
const WIDE_DENS = DENS.filter((d) => d.taken), NARROW = DENS.filter((d) => !d.taken);
export interface PloughOrder extends Order { /** Pressed flat to the ground. */ clamp: boolean }

export class Plougher extends HollowTrees {
  readonly heaps: Heap[] = LAID.map((h) => heap(h.x, h.z, h.size, h.turn)); readonly soft: Soft[] = []; readonly path = new Path();
  /** Its mouth, 0 to 1, and how much of a mouthful is left to chew. */ mouthful = 0; chewing = 0; /** How much its digging can be felt, 0 to 1. */ stir = 0; clamped = false; ploughing = false; /** Who has come for it. */ foe: Hunter | null = null; blunted = 0; /** Seconds it has been running. */ rush = 0; walked = 0; /** The hollow it is on its way out of: until it is clear of the door, the way leads on outwards. */ private leaving: Den | null = null; private recoil = 0; private round2 = 1; private bold = 0; /** Seconds its hunter has been on the way. */ private trip = 0; private ways = new Way(-14); /** The soft place it has room to run at. */ aimed: Soft | null = null; private idle = 0; private trips = new Map<object, Way>(); private peace = 0; /** Set by the flood: how fast it gets along there, and whether it may go into the water. */ wading = 1; flooded = false; /** The jams of driftwood that stand in the way in the flood. */ bars: ((p: Flat, w: number) => boolean) | null = null;
  constructor(life: Life) {
    super(life); for (const [i, l] of LOGS.entries()) for (const k of [0, 1]) { const side = (i + k) % 2 ? 1 : -1, along = clamp(l.hole + (k ? 1 : -1) * (62 + (i * 13) % 30), -l.long / 2 + 30, l.long / 2 - 30), s = Math.sin(l.yaw), c = Math.cos(l.yaw), at = (d: number): Flat => ({ x: l.x + s * along + c * d * side, z: l.z + c * along - s * d * side }), q = at(l.r), p = at(l.r + 27); if (Math.abs(along - l.hole) < 34 || height(p.x, p.z) < 1 || keepOut({ ...at(l.r + 60) }, 6, false)) continue; const pile = heap(p.x, p.z, 2, i, true); this.heaps.push(pile); this.soft.push({ ...q, log: l, along, side, hits: 0, pile, shake: 0 }); }
    for (let i = 0; i < 2; i++) this.hunters.push(this.hunter('calligenethlon', this.place(), 110)); this.path.lay(0, 0, 0.6, this.L);
  }
  override get w(): number { const w = this.L * 0.09 + 0.15; return this.life.stage === 2 ? Math.min(w, 3.7) : w; } override get mouth(): Flat { const m = this.me; return { x: m.x + Math.sin(m.yaw) * this.L * 0.05, z: m.z + Math.cos(m.yaw) * this.L * 0.05 }; }
  protected override get flat(): boolean { return this.life.stage < 2; }
  protected override wades(x: number, z: number): boolean { return shore(z) - x > (this.flooded ? 6 : 22) && height(x, z) > -14; }
  override stand(x: number, z: number): number { return footing(x, z); } override get afloat(): boolean { return false; }
  /** Under water to its back: it can walk there for a while. */ get under(): boolean { return !this.flooded && this.me.y < -this.L * 0.05 - 0.4; }
  get slab(): (typeof SLABS)[number] | null { return this.life.stage ? null : SLABS.find((s) => gap(s, this.me) < s.r) ?? null; }
  override get safe(): boolean { const d = this.den; return this.life.stage < 2 && (!!this.slab || (d ? !d.taken : !!logOver(this.me.x, this.me.z))); }
  override get cover(): boolean { return this.safe; } override get hidden(): boolean { return this.safe; }
  /** The middle of its body, and where that points. */ get middle(): Flat & { yaw: number } { return this.path.at(this.L * 0.45); }
  protected override snug(hold: boolean): boolean { const d = this.den, m = this.me; return hold && !!d && d.taken === (this.life.stage > 1) && gap(m, d) < d.inner && this.me.speed < this.L; }
  protected override eats(h: Hunter): boolean { return !!h.home && this.life.stage < 2; } protected override get prized(): boolean { return !this.life.adult; }
  get pace(): number { return 9 + 6.5 * Math.sqrt(this.L); }
  /** The dens where it can moult: narrow ones while it fits, later the wide ones. */
  override get bed(): Flat { return this.toward(least(this.me, this.life.stage > 1 ? WIDE_DENS : NARROW)); }
  override get refuge(): Flat { return this.life.stage ? super.refuge : least(this.me, [...SLABS, this.bed]); }

  override begin(): void {
    super.begin(); this.flooded = false; this.bars = null; this.wading = 1; const { me: m, life } = this; if (life.stage === 0) Object.assign(m, { x: 0, z: 0, yaw: 0.6 }); for (const h of this.heaps) for (const s of h.spots) s.left = 1; for (const s of this.soft) { s.hits = 0; s.pile.shut = true; } this.foe = null; this.peace = 9 * mode.peace; this.stir = this.mouthful = this.chewing = this.rush = this.recoil = 0; this.clamped = this.ploughing = false; this.leaving = null; this.put(m.x, m.z, m.yaw);
  }
  put(x: number, z: number, yaw: number): void { Object.assign(this.me, { x, z, yaw, speed: 0 }); this.me.y = this.stand(x, z); this.path.lay(x, z, yaw, this.L); }

  /** Heaps that are a meal at this size and still have something fresh. */
  private get meals(): Heap[] { return this.heaps.filter((h) => h.size === this.life.stage && !h.shut && h.spots.some((s) => s.left > 0)); }
  override food(): { x: number; y: number; z: number; label: string } | null {
    const { life, me: m } = this; if (life.adult || life.ready) return null; if (this.den) this.leaving = this.den; else if (this.leaving && gap(this.leaving, m) > this.leaving.r + 6 + this.L * 0.3) this.leaving = null; const inside = this.leaving; if (inside) { const q = porch(inside, 14 + this.L * 0.4); return { x: q.x, y: footing(q.x, q.z), z: q.z, label: 'Way out' }; }
    const all = this.meals, h = all.length ? least(m, all) : null, at = (p: Flat, label: string) => ({ x: p.x, y: footing(p.x, p.z), z: p.z, label }); if (life.stage === 2 && (!h || gap(h, m) > 130)) { const s = this.soft.filter((q) => q.pile.shut); if (s.length) { const q = least(m, s); return at(this.aimed === q ? this.front(q, 3) : this.front(q, 50), this.aimed === q ? 'Run into it' : 'Rotten trunk'); } }
    if (!h) return null; return at(least(m, h.spots.filter((s) => s.left > 0)), life.stage === 2 ? 'Rotten wood' : 'Rotting leaves');
  }
  /** Before a soft place, this far from the trunk. */ front(s: Soft, d: number): Flat { const c = Math.cos(s.log.yaw), q = Math.sin(s.log.yaw); return { x: s.x + c * s.side * d, z: s.z - q * s.side * d }; }
  /** The soft place right before it, if it would run into it. */
  get facing(): Soft | null { const m = this.me; return this.life.stage === 2 ? this.soft.find((s) => s.pile.shut && gap(s, m) < 100 && Math.cos(Math.atan2(s.x - m.x, s.z - m.z) - m.yaw) > 0.8) ?? null : null; }

  override update(dt: number, o: PloughOrder, playing: boolean): void {
    const was = this.life.stage; this.clamped = o.clamp && this.life.alive && this.recoil <= 0; this.peace = Math.max(0, this.peace - dt); super.update(dt, { ...o, leap: false }, playing && !this.flooded); for (const s of this.soft) s.shake = Math.max(0, s.shake - dt * 2);
    if (this.life.stage !== was) { this.life.soft = 0.5; this.life.grace = 3; this.mouthful = this.chewing = this.stir = 0; }
    this.plough(dt, o.creep && !this.den); if (this.life.soft > 0 && this.den && o.creep) { this.life.soft = Math.max(0, this.life.soft - dt * 0.09); }
    if (this.life.stage === 2) { const m = this.me, s = this.soft.filter((q) => q.pile.shut), q = s.length ? least(m, s) : null; if (this.aimed !== q) this.aimed = null; if (q && !this.aimed && gap(this.front(q, 50), m) < 27) this.aimed = q; this.idle = this.aimed && gap(q!, m) < 24 && this.rush <= 0 && this.recoil <= 0 ? this.idle + dt : 0; if (this.idle > 0.7) this.aimed = null; }
    // Whoever lives in a wide hollow makes way for somebody as large as this.
    if (this.life.stage === 2 && this.life.ready) for (const h of this.hunters) if (h.home && gap(h.home, this.me) < 190) { const d = h.home; h.home = null; h.prey = null; h.mood = 'roam'; h.off = 99; h.goal = porch(d, 60); h.hurry = 62; this.news.push('vacated'); } for (const h of this.hunters) if (h !== this.foe && h.hurry && gap(h, h.goal) < h.length) { h.hurry = undefined; h.goal = this.place(this.me, 260, 480); }
  }
  /** Eats its way through whatever fresh rot lies under its head. */
  private plough(dt: number, hold: boolean): void {
    const { life, me: m } = this, n = BITES[life.stage]; this.ploughing = false; this.stir = Math.max(0, this.stir - dt * (this.foe ? 0.2 : 0.028)); if (this.chewing > 0) { const t = this.chewing; this.chewing = Math.max(0, t - dt / CHEW); this.mouthful = this.chewing; if (this.chewing === 0) { this.feed(1, life.stage === 2 ? 'wood' : 'leaves'); this.mouthful = 0; } return; }
    if (!hold || !life.alive || life.ready || life.adult || this.clamped || m.rest > 0) return; const q = this.mouth; for (const h of this.heaps) { if (h.shut || h.size > life.stage || gap(h, q) > h.r + this.L * 0.2) continue; for (const s of h.spots) { if (s.left <= 0 || gap(s, q) > STEP[h.size] * 0.62 + this.L * 0.02) continue; this.ploughing = true; s.left = Math.max(0, s.left - dt * 3.4); if (s.left > 0) continue; this.news.push('furrow'); if (h.size < life.stage) { this.mouthful += 0.12 / n; } else { this.mouthful += 1 / n; this.stir += life.stage === 2 ? 0.1 : 0.15; } if (this.mouthful > 0.99) { this.mouthful = this.chewing = 1; this.news.push('mouthful'); return; } } }
  }
  protected override move(dt: number, o: Order): void {
    const { me: m, L, path } = this, full = Math.hypot(o.x, o.z), go = full > 0.08, run = go && o.run && !m.puffed && !o.creep && !this.clamped, before = m.yaw; m.rest = Math.max(0, m.rest - dt); m.leap = m.air = 0;
    m.breath = clamp(m.breath + (run && m.speed > this.pace * 0.8 * this.wading ? -dt / 4.2 : this.under ? -dt / 11 : dt * (go ? 0.2 : 0.4))); if (m.breath <= 0) { if (!m.puffed) this.news.push('puffed'); m.puffed = true; } if (m.breath > 0.35) m.puffed = false;
    if (this.recoil > 0) { const v = L * 1.1 * dt; this.recoil -= dt; path.back(v); Object.assign(m, { x: path.points[0].x, z: path.points[0].z, speed: 0 }); this.walked -= v; m.y = this.stand(m.x, m.z); this.rush = 0; return; }
    if (this.clamped) {
      // It turns on the spot, as a body on sixty legs can.
      m.speed = damp(m.speed, 0, 14, dt); if (go) { const mid = this.middle, want = wrapAngle(Math.atan2(o.x, o.z) - mid.yaw), a = clamp(want * 4, -1.9, 1.9) * dt; path.turn(a, mid); const f = path.points[0], g = { x: f.x, z: f.z }; if (!keepOut(g, this.w * 0.6, this.flat) || this.life.stage > 1) { m.x = f.x; m.z = f.z; m.yaw = wrapAngle(m.yaw + a); } else path.turn(-a, mid); m.yaw += wrapAngle(mid.yaw + a - m.yaw) * (1 - Math.exp(-5 * dt)); this.walked += Math.abs(a) * L * 0.2; } this.rush = 0;
    } else {
      const want = !go || m.rest > 0 ? 0 : this.pace * (this.under ? (run ? 1 : 0.7) : run ? 1.75 : o.creep && !this.den && !this.life.ready ? 0.5 : 1) * (m.puffed ? 0.6 : 1) * (this.chewing > 0 ? 0.75 : 1) * (this.life.soft > 0.15 ? 0.7 : 1) * this.wading * Math.min(1, full); m.speed = damp(m.speed, want, want > m.speed ? 5 : 9, dt); if (go) { const most = lerp(5.5, 2.6, clamp(L / 105)) * (run ? 0.75 : 1); m.yaw += clamp(wrapAngle(Math.atan2(o.x, o.z) - m.yaw) * 7, -most, most) * dt; }
      this.rush = run && m.speed > this.pace * 1.25 * this.wading ? this.rush + dt : 0; const from = { x: m.x, z: m.z }; this.step(Math.sin(m.yaw) * m.speed * dt, Math.cos(m.yaw) * m.speed * dt); this.walked += gap(from, m); path.move(m.x, m.z, L);
    }
    m.yaw = wrapAngle(m.yaw); m.turn = damp(m.turn, wrapAngle(m.yaw - before) / Math.max(dt, 1e-3), 12, dt); m.still = m.speed < L * 0.3 + 1 ? m.still + dt : 0; m.y = this.stand(m.x, m.z);
  }
  protected override step(dx: number, dz: number): void {
    const { me: m, w } = this, p = { x: m.x + dx, z: m.z + dz }, want = Math.hypot(dx, dz), far = Math.hypot(p.x, p.z); if (far > WOOD) { p.x *= WOOD / far; p.z *= WOOD / far; }
    if (!this.wades(p.x + dx * 2, p.z + dz * 2)) { const e = 2, gx = this.flooded ? -1 : height(m.x + e, m.z) - height(m.x - e, m.z), gz = this.flooded ? 0 : height(m.x, m.z + e) - height(m.x, m.z - e), g = Math.hypot(gx, gz) || 1, into = (dx * gx + dz * gz) / g; if (into < 0) { p.x -= (gx / g) * into; p.z -= (gz / g) * into; } p.x += (gx / g) * want * 0.3; p.z += (gz / g) * want * 0.3; }
    const s = Math.sin(m.yaw) * this.L * 0.05, c = Math.cos(m.yaw) * this.L * 0.05, q = { x: p.x + s, z: p.z + c }, hit = keepOut(q, w, this.flat); let stop = false; if (this.bars?.(q, w)) stop = true; if (hit || stop) { p.x = q.x - s; p.z = q.z - c; }
    if (hit && this.rush > 0.3) this.ram(); if (want > 1e-4 && !stop && !DENS.some((d) => onPath(d, p.x, p.z, 4) && gap(d, p) < d.r + this.L * 0.3) && gap(p, m) < want * 0.6) { const o = [...TREES, ...DENS].find((t) => { const k = gap(t, p); return k > t.r * 0.95 && k < t.r * 1.06 + w * 2 + this.L * 0.1; }); if (o) { const ox = o.x - m.x, oz = o.z - m.z, k = Math.hypot(ox, oz) || 1, turn = (dx * oz - dz * ox) / (want * k), way = Math.abs(turn) > 0.04 ? Math.sign(turn) : this.round; this.round = way; p.x += (oz / k) * way * want * 0.7; p.z -= (ox / k) * way * want * 0.7; keepOut(p, w, this.flat); } } m.x = p.x; m.z = p.z;
  }
  /** Runs its head into wood. */
  private ram(): void {
    const { me: m } = this; if (this.life.stage < 2) return; const s = this.soft.find((q) => q.pile.shut && Math.cos(Math.atan2(-Math.cos(q.log.yaw) * q.side, Math.sin(q.log.yaw) * q.side) - m.yaw) > 0.45 && Math.abs(beside(q.log, m.x, m.z).along - q.along) < 21 && beside(q.log, m.x, m.z).side * q.side > 0); this.bump(); if (!s) { if (LOGS.some((l) => { const b = beside(l, m.x, m.z); return Math.abs(b.side) < l.r + this.w + this.L * 0.2 && Math.abs(b.along) < l.long / 2; })) this.news.push('hard'); return; }
    s.hits++; s.shake = 1; this.stir += 0.12; if (s.hits >= RAMS) { s.pile.shut = false; this.news.push('open'); } else this.news.push('ram');
  }
  /** Not being thrown back just now. */ get still(): boolean { return this.recoil <= 0; }
  /** Thrown back by a blow, and a little short of breath. */ bump(): void { this.recoil = 0.42; this.me.breath = Math.max(0, this.me.breath - 0.16); this.rush = 0; }

  protected override hunt(dt: number, able: boolean): void {
    const all = this.hunters, f = this.foe; this.hunters = all.filter((h) => h !== f && !(this.flooded && h.kind === 'dendrerpeton' && !h.home)); super.hunt(dt, able); this.hunters = all; if (!able && f) { this.part(f, 'left'); return; }
    if (!f) { if (able && this.stir >= 1 && this.peace <= 0 && this.life.grace <= 0 && !this.safe) this.summon(); this.stir = Math.min(this.stir, 1); return; } this.chase(f, dt);
  }
  /** Somebody has felt the digging, and comes. */
  private summon(): void { const kind = (['scorpion', 'dendrerpeton', 'calligenethlon'] as const)[this.life.stage]; if (!kind) return; const own = this.hunters.filter((h) => h.kind === kind && !h.home), h = least(this.me, own), m = this.me, near = [70, 150, 240][this.life.stage]; if (gap(h, m) > near * 1.5 || gap(h, m) < near * 0.5) Object.assign(h, this.behind(near)); h.prey = 'me'; h.mood = 'stalk'; h.timer = 30; h.lost = 0; h.jaw = 0; h.hurry = undefined; this.foe = h; this.blunted = 0; this.bold = this.trip = 0; this.news.push('felt'); }
  private behind(d: number): Flat { let best = this.place(this.me, d * 0.85, d * 1.2); for (let i = 0; i < 8; i++) { const p = this.place(this.me, d * 0.85, d * 1.2); if (Math.cos(Math.atan2(p.x - this.me.x, p.z - this.me.z) - this.me.yaw) < -0.1) return p; best = p; } return best; }
  private part(h: Hunter, why: string): void { this.foe = null; h.prey = null; h.mood = 'roam'; h.off = 15; h.jaw = 0; h.goal = this.place(h, 200, 480); this.stir = 0; this.peace = (why === 'left' ? 2 : 5) * mode.peace; this.news.push(why); }
  /** From where somebody stands to its head: 0 straight before it, a half turn behind it. */
  angle(h: Flat): number { const q = this.middle; return wrapAngle(Math.atan2(h.x - q.x, h.z - q.z) - q.yaw); }
  private chase(h: Hunter, dt: number): void {
    const { me: m, L, life } = this, small = life.stage === 0, big = life.stage === 2, mid = small ? { ...m, yaw: m.yaw } : this.middle, S = h.length, d = gap(h, mid), R = small ? 0 : L * 0.42 + S * 0.44 + (big ? 14 : 7); h.timer -= dt; h.jaw = damp(h.jaw, h.mood === 'aim' || h.mood === 'strike' ? 1 : 0, 12, dt); const face = (x: number, z: number, k: number) => { h.yaw += wrapAngle(Math.atan2(x - h.x, z - h.z) - h.yaw) * (1 - Math.exp(-k * dt)); };
    if (this.safe) { h.lost += dt; if (h.lost > 1.5) { this.part(h, 'shut'); return; } } else h.lost = 0;
    if (h.mood === 'stalk') {
      if (small) { const felt = m.speed > 5; h.speed = damp(h.speed, this.safe ? 0 : 17.5, 4, dt); this.drive(h, m, dt, 0.8, 4.5); if (d > 130 && !felt) { this.part(h, 'lost'); return; } if (!this.safe && d < S * 0.45 + 6) { h.mood = 'aim'; h.timer = WARN * mode.warn; h.mark = { x: m.x, z: m.z }; this.news.push('aims'); } return; }
      if (d > R * 1.35) { h.speed = damp(h.speed, big ? 125 : 74, 4, dt); this.drive(h, this.ways.next(h, mid), dt, S * 0.07, 5, -40); h.timer = Math.min(h.timer, 1.5); if (h.timer < 0.5) h.timer = 0.5; this.trip += dt; if (this.trip > 13) this.part(h, 'lost'); return; } this.trip = 0;
      // It walks round to where the head is. A large one changes its mind now and then.
      if (big && this.r() < dt * 0.45) this.round2 = -this.round2; const a = this.angle(h), way = Math.abs(a) > 2.7 ? this.round2 : -Math.sign(a), turn = (big ? 0.95 : 0.8) * way * (Math.abs(a) < 0.15 ? 0 : 1), b = Math.atan2(h.x - mid.x, h.z - mid.z) + turn * dt, q = { x: mid.x + Math.sin(b) * damp(d, R, 2.5, dt), z: mid.z + Math.cos(b) * damp(d, R, 2.5, dt) }; keepOut(q, S * 0.05, false); h.speed = gap(q, h) / dt; h.x = q.x; h.z = q.z; face(mid.x + Math.sin(b + turn * 1.3) * R * (turn ? 0.75 : 0), mid.z + Math.cos(b + turn * 1.3) * R * (turn ? 0.75 : 0), 5);
      if (h.timer <= 0) { h.mood = 'aim'; h.timer = (big ? 0.5 : 0.62) * mode.warn; this.news.push('aims'); } return;
    }
    if (h.mood === 'aim') { h.speed = damp(h.speed, 0, 12, dt); if (small && h.timer > 0.22) h.mark = { x: lerp(h.mark.x, m.x, 8 * dt), z: lerp(h.mark.z, m.z, 8 * dt) }; if (small) face(h.mark.x, h.mark.z, 9); else face(mid.x, mid.z, 9); if (h.timer <= 0) { h.mood = 'strike'; h.timer = 0.24; h.mark = small ? h.mark : this.nearest(h); this.news.push('strikes'); } return; }
    if (h.mood === 'strike') {
      const head = { x: h.x + Math.sin(h.yaw) * S * 0.44, z: h.z + Math.cos(h.yaw) * S * 0.44 }, k = gap(h.mark, head), v = Math.min(k / Math.max(h.timer, 0.03), small ? 60 : 260) * dt; face(h.mark.x, h.mark.z, 14); h.x += Math.sin(h.yaw) * v; h.z += Math.cos(h.yaw) * v; h.speed = v / dt; const touch = small ? gap(head, m) < 2.4 + L * 0.2 && !this.safe : gap(head, this.nearest(head)) < (big ? 8 : 4) && !this.safe;
      if (touch && (small || h.timer < 0.05)) { const open = Math.abs(this.angle(h)) < 0.72; h.mood = 'rest'; h.timer = big ? 1.5 : 1.2; if (!small && this.clamped && !open && life.soft < 0.15) { this.blunted++; this.news.push('blunted'); if (this.blunted >= TEETH) { this.part(h, 'gaveup'); h.goal = { x: h.x + (h.x - mid.x) * 4, z: h.z + (h.z - mid.z) * 4 }; } return; } const r = life.bite(); if (r === 'safe') return; this.news.push(`${r}:${h.kind}`); if (r === 'hurt' && ++this.bold > 0) this.part(h, 'fed'); return; }
      if (h.timer <= -0.15) { h.mood = 'rest'; h.timer = 1.3; this.news.push('dodged'); } return;
    }
    // Out of balance after a bite: a large one can be driven off by running into it.
    h.speed = damp(h.speed, 0, 8, dt); if (!small && d < R) { const b = Math.atan2(h.x - mid.x, h.z - mid.z); h.x += Math.sin(b) * 26 * dt; h.z += Math.cos(b) * 26 * dt; } if (big && this.rush > 0.12 && gap(h, m) < S * 0.3 + 10) { this.bump(); this.part(h, 'rammed'); return; } if (h.timer <= 0) { h.mood = 'stalk'; h.timer = (big ? 0.9 : 1.2) + this.r() * 1.1; }
  }
  /** The part of its body that is closest to somebody. */ nearest(p: Flat): Flat { let best: Flat = this.me, d = Infinity; for (let i = 0; i <= 10; i++) { const q = this.path.at((this.L * i) / 10), k = gap(q, p); if (k < d) { d = k; best = q; } } return best; }
  protected override relatives(dt: number): void { if (!this.flooded) super.relatives(dt); }
  /** What closes the way for now, besides trunks. */ shut: ((p: Flat) => boolean) | null = null;
  /** Sends one of the others somewhere, round whatever stands in the way. */
  send(k: { x: number; z: number; yaw: number; speed: number }, goal: Flat, v: number, dt: number): void { let w = this.trips.get(k); if (!w) this.trips.set(k, (w = new Way(-60, (p) => !!this.shut?.(p)))); k.speed = damp(k.speed, gap(k, goal) < 9 ? 0 : v, 5, dt); this.drive(k, w.next(k, goal), dt, 1.5, 5, -60); }
}
export type { Den };
