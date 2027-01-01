import { clamp, damp, rng, smooth } from '../core/noise.ts';
import { unit, type V3 } from '../world/footing.ts';
import type { Life, Stage } from './life.ts';
import { mode } from './mode.ts';
import { damp as wetness, peat, RHYNIE_POOLS } from './rhynie-land.ts';
import { Thicket, THICKET, type Tail } from './thicket.ts';
import { KIN, type Kin } from './thicket-others.ts';

/**
 * How Rhyniella lives in the same thicket, with no graphics in it. One unit is a millimetre. It bites nobody: it stands still to graze, and its one answer to
 * every hunter is the fork under its tail, which throws it many times its own length and then has to be folded again. So the whole life is about when
 * to leap. The smallest scrapes slime from wet ground while relatives of spiders drop from above; the half grown one climbs for spores on stems where one of them
 * feels every step; the nearly grown one eats rot in the open and leaps when the centipede rears up; and the grown one crosses a pool in the rain,
 * on the skin of the water. It sheds its skin among its own kind. Living springtails do all of this (Ortega-Jimenez and others 2022 for the leaps); for Rhyniella it is our guess.
 */
export const RHYNIELLA_STAGES: Stage[] = [{ name: 'Just hatched', length: 0.6, food: 12 }, { name: 'Half grown', length: 0.9, food: 8 }, { name: 'Nearly grown', length: 1.2, food: 10 }, { name: 'Fully grown', length: 1.5, food: 0 }];
/** By size: how fast it walks and runs, in millimetres a second, how far it leaps, and the seconds until the fork is folded again. */
const WALK = [5, 7, 9, 11], RUN = [8, 11, 14, 17]; export const FAR = [15, 24, 32, 38], FOLD = [1.1, 1.2, 1.9, 1];
const AIR = 0.6, PULL = 95, TAU = Math.PI * 2, RIDE = 0.165;
/** How long a mouthful takes, and how many there are in one place. */ const MOUTHFUL = 1.5, HELPING = 2;
/** How far apart two of them may be to keep each other company, and how many it takes to shed a skin in peace. */ export const CLOSE = 9, COMPANY = 3;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export interface Spring { /** Over the ground, as the camera sees it. */ x: number; z: number; /** Along a stem and round it. */ up: number; round: number; run: boolean; leap: boolean; huddle: boolean }
/** Something to graze on: slime on wet ground, spores that stick to a stem, or rot. */
export interface Patch { x: number; y: number; z: number; up: V3; r: number; left: number; seed: number; /** The stem it is on, and how far up. */ stem: number | null; along: number }

export class Fork extends Thicket {
  readonly patches: Patch[] = []; /** How far through a mouthful it is, 0 to 1, and what it eats from. */ bite = 0; meal: Patch | null = null; /** Seconds until the fork is folded. */ fold = 0; /** Seconds it has been in the air, and whether a wave threw it. */ flight = 0; flung = false; /** Where a leap would come down. */ spot: { x: number; z: number; y: number } | null = null;
  /** Which way the player looks, so that those who gather do not stand in the view. */ facing = 0;
  /** Where its kind gathers once its skin is too tight. */ meeting: { x: number; z: number } | null = null; /** How many are round it. */ company = 0; /** How often the centipede has bitten air. */ private airs = 0; private left = -1; private nearTo = 0;
  /** The one that sits on the stem above the spores. `alarm` is how much it has felt, 0 to 1. */ readonly lurker: Kin & { alarm: number; gap: number }; pool: Pool | null = null;
  constructor(...a: ConstructorParameters<typeof Thicket>) { super(...a); this.lurker = { stem: -1, x: 0, y: -99, z: 0, ahead: [0, -1, 0], up: [0, 0, 1], length: 3.9, mood: 'wait', t: 0, along: 0, aim: { x: 0, z: 0 }, prey: null, v: [0, 0, 0], peace: 0, alarm: 0, gap: 99 }; this.kin.list.push(this.lurker); }
  override get perils() { const s = this.life.stage; return { kin: s === 0, centipede: s === 2, giant: false, giantOut: s >= 2, chase: 38, rear: 0.85 }; }
  override get prey(): 'mite' | 'tail' | 'reaper' { return 'tail'; }
  override owns(k: object): boolean { return k === this.lurker; }
  protected override shy(): number { return 0; }
  /** It is too light to go under, and too small for warm water to be our story here. */ protected override scald(): void { this.heat = 0; }
  get ride(): number { return this.life.length * RIDE; }
  get afloat(): boolean { const p = this.body.p; return this.body.stem === null && this.h(p[0], p[2]) < this.level; }

  override begin(nx = 0, nz = 0, yaw = 0): void {
    super.begin(nx, nz, yaw); this.starting = true; const b = this.body; if (!this.patches) return; this.patches.length = 0; this.bite = this.fold = this.flight = this.airs = this.company = 0; this.meal = this.meeting = this.spot = null; this.flung = false; this.hunter.peace = 8 * mode.peace; this.lurker.stem = -1; this.lurker.y = -99;
    if (this.pool && this.pool.part !== 'done') { const s = this.pool.resume(); b.place(s.x, s.z, Math.atan2(this.pool.goal.x - s.x, this.pool.goal.z - s.z), this.ride); this.last = [...b.p]; }
    else b.place(b.p[0], b.p[2], yaw, this.ride); this.stock(true); this.starting = false;
  }
  /** What it grazes on grows back out of sight, and there is always some not far off. */
  private stock(all = false): void {
    if (this.life.adult) { this.patches.length = 0; return; } const p = this.body.p, far = this.life.stage === 1 ? 130 : 95;
    for (let i = this.patches.length - 1; i >= 0; i--) { const q = this.patches[i]; if (q.left <= 0 || Math.hypot(q.x - p[0], q.z - p[2]) > far * 1.3 && (this.life.stage !== 1 || this.patches.length > 5)) this.patches.splice(i, 1); }
    for (let k = 0; this.patches.length < 7 && k < 7; k++) { const near = this.patches.some((q) => Math.hypot(q.x - p[0], q.z - p[2]) < 42), q = this.sow(all && !this.patches.length ? 8 : 16, near ? far : 42); if (q) this.patches.push(q); }
  }
  private sow(near: number, far: number): Patch | null {
    const p = this.body.p, s = this.life.stage, S = this.footing.stems, apart = (x: number, z: number) => this.patches.every((q) => Math.hypot(q.x - x, q.z - z) > 14);
    if (s === 1) { const off = (i: number) => Math.hypot(S.list[i].points[0][0] - p[0], S.list[i].points[0][2] - p[2]), all = this.strongs.filter((i) => { const f = S.list[i].points[0]; return off(i) > near && Math.hypot(f[0], f[2]) < THICKET - 40 && apart(f[0], f[2]) && !this.seen(f[0], f[1] + 12, f[2], 2); }); let fit = all.filter((i) => off(i) < Math.max(far, 70)); if (!fit.length) fit = all.sort((a, b) => off(a) - off(b)).slice(0, 3); /* however far the next plants are */ if (!fit.length) return null; const i = fit[Math.floor(this.r() * fit.length)], along = Math.min(S.list[i].long - 6, 9 + 8 * this.r()), h = S.hold(i, along), a = this.r() * TAU, up = unit([Math.cos(a), 0, Math.sin(a)]); return { x: h.middle[0] + up[0] * h.r, y: h.middle[1], z: h.middle[2] + up[2] * h.r, up, r: 1, left: HELPING, seed: this.r() * 99, stem: i, along }; }
    for (let k = 0; k < 40; k++) { const a = this.r() * TAU, d = near + (far - near) * Math.sqrt(this.r()), x = p[0] + Math.cos(a) * d, z = p[2] + Math.sin(a) * d; if (Math.hypot(x, z) > THICKET - 40 || this.h(x, z) < this.level + 0.4 || this.wood(x, z) > -1e8 || !this.free(x, z, 2) || !apart(x, z) || this.seen(x, this.h(x, z), z, 1)) continue; if (k < 30 && (s === 0 ? wetness(x, z) < 0.35 : peat(x, z) < 0.4)) continue; const q: Patch = { x, y: 0, z, up: [0, 1, 0], r: 2.2, left: HELPING, seed: this.r() * 99, stem: null, along: 0 }; q.y = this.h(x, z); if (s === 0 && this.r() < 0.7) this.kin.watch(q); return q; } return null;
  }
  /** The nearest place to eat at. */
  nearest(): Patch | null { const p = this.body.p; let best: Patch | null = null, d = 1e9; for (const q of this.patches) { const k = Math.hypot(q.x - p[0], q.z - p[2]) + (q.stem !== null && q.stem === this.stem ? -30 : 0); if (k < d) { d = k; best = q; } } return best; }

  /** The way a leap would go: where one steers, or else where one looks. */
  private aimed(w: Spring, look: V3): { x: number; z: number } {
    const b = this.body, l = Math.hypot(w.x, w.z); let d = l > 0.15 && b.stem === null ? { x: w.x / l, z: w.z / l } : { x: look[0], z: look[2] }; const q = Math.hypot(d.x, d.z) || 1; d = { x: d.x / q, z: d.z / q };
    if (b.stem !== null) { const o = Math.hypot(b.up[0], b.up[2]) || 1, ox = b.up[0] / o, oz = b.up[2] / o, k = d.x * ox + d.z * oz; if (k < 0.35) { /* never into the stem it sits on */ const x = d.x + ox * (0.7 - k), z = d.z + oz * (0.7 - k), m = Math.hypot(x, z) || 1; d = { x: x / m, z: z / m }; } } return d;
  }
  private throwIt(d: { x: number; z: number }): void {
    const b = this.body, s = this.life.stage, W = this.pool?.lift(b.p[0], b.p[2]) ?? null; let far = FAR[s], T = AIR; const on = this.afloat; this.flung = false; if (on) { if (W && W.k > 0.5) { const a = d.x * W.x + d.z * W.z; d = a > -0.2 ? unitOf(d.x + W.x * 0.5, d.z + W.z * 0.5) : { x: W.x, z: W.z }; far *= 0.72; T *= 1.1; this.flung = true; } else { far *= 0.2; T *= 0.7; } }
    b.leap([(d.x * far) / T, 0.5 * PULL * T, (d.z * far) / T]); b.ahead = [d.x, 0, d.z]; this.fold = FOLD[s] + (on && !this.flung ? 1.3 : 0); this.flight = 0; this.bite = 0; this.left = this.nearTo; this.news.push(this.flung ? 'flung' : 'leap');
  }

  play(dt: number, w: Spring, look: V3, playing: boolean): void {
    this.clock += dt; const { life, body: b } = this, s = life.stage, L = life.length, p = b.p, alive = life.alive, S = { ride: this.ride, speed: (w.run ? RUN : WALK)[s], climb: 0.8, nimble: 9, brisk: 11, half: L * 0.5, fall: PULL, most: 46 }; if (playing) life.update(dt); this.tide(dt, playing); this.fold = Math.max(0, this.fold - dt); this.nearTo = b.stem ?? -1;
    this.pool?.update(playing && alive ? dt : 0, this); const puddle = this.afloat; if (puddle) S.speed *= this.pool?.rain ? 0.5 : 0.8;
    if (!b.loose && alive) {
      const d = this.aimed(w, look); this.spot = null; if (playing) { const far = FAR[s] * (puddle ? 0.2 : 1), x = p[0] + d.x * far, z = p[2] + d.z * far; this.spot = { x, z, y: this.floor(x, z) }; }
      const held = this.hidden; if (w.leap && this.fold <= 0 && !held) this.throwIt(d); else if (w.leap && !held) this.news.push('folding');
      if (!b.loose) { b.update(dt, held ? { x: 0, z: 0, up: 0, round: 0 } : w, S); if (b.stem === null && s > 0 && b.free > 0.5 && Math.hypot(w.x, w.z) > 0.2) this.climbOn(w as never, S); }
    } else {
      this.spot = null; this.flight += dt; if (alive) { b.v[0] += w.x * 10 * dt; b.v[2] += w.z * 10 * dt; } else if (!b.loose && b.stem !== null) b.leap([0, 0, 0]); if (b.loose || b.stem === null) b.update(dt, { x: 0, z: 0, up: 0, round: 0 }, S);
      // The wet tube under its belly clings to what it hits. Not to the stem it has just left.
      if (alive && b.loose && s > 0 && !this.pool?.rain && this.flight > 0.08) { const n = this.footing.stems.near(p, L * 0.6, (o) => !o.lies && o.radii[0] > 0.5); if (n && (n.stem !== this.left || this.flight > 0.5) && b.grab(L * 0.6, S)) { this.news.push('clings'); } }
      if (b.landed) this.news.push('landed');
    }
    // It stands on water as others do on the ground.
    if (b.stem === null) { const y = this.level + this.ride + (this.pool?.swell(p[0], p[2]) ?? 0); if (this.h(p[0], p[2]) < this.level && p[1] < y) { p[1] = y; if (b.loose && b.v[1] <= 0) { b.loose = false; b.landed = 20; b.v = [b.v[0] * 0.25, 0, b.v[2] * 0.25]; b.up = [0, 1, 0]; this.news.push('floats'); } } }
    const out = Math.hypot(p[0], p[2]), most = this.pool && this.pool.part !== 'done' ? THICKET + 180 : THICKET; if (out > most && b.stem === null) { p[0] *= most / out; p[2] *= most / out; } if (b.stem === null) { this.bump(L); this.edge(L); }
    const moved = Math.hypot(p[0] - this.last[0], p[2] - this.last[2]) / Math.max(dt, 1e-3); this.last = [...p]; this.loud = b.stem === null && !b.loose && !this.hidden ? (moved > WALK[s] * 1.2 ? 2 : moved > WALK[s] * 0.2 ? 1 : 0) : 0;
    this.graze2(dt, playing); this.gather2(dt, w, playing); this.lurk(dt, playing); this.others(dt, playing);
  }
  /** Some stems come out of a corm well above the ground, and so small an animal would walk right under where they begin. It climbs up that bit as well. */
  protected override climbOn(...[w, s]: Parameters<Thicket['climbOn']>): void { const p = this.body.p, y = p[1]; for (const up of [0, 1.2, 2.4, 3.6]) { p[1] = y + up; super.climbOn(w, s); if (this.body.stem !== null) return; } p[1] = y; }
  /** It eats by itself where there is food, but only while it stands still. */
  private graze2(dt: number, playing: boolean): void {
    const { life, body: b } = this, p = b.p; this.stock(); this.meal = null; if (!life.alive || !playing || life.ready || b.loose) return;
    for (const q of this.patches) { if (q.stem === null) q.y = this.h(q.x, q.z); const d = q.stem === null ? Math.hypot(q.x - p[0], q.z - p[2]) : b.stem === q.stem ? Math.abs(b.along - q.along) : 99; if (d < q.r + life.length * 0.5) { this.meal = q; break; } }
    if (!this.meal || b.pace > WALK[life.stage] * 0.25) { this.bite = Math.max(0, this.bite - dt); return; } if ((this.bite += dt / MOUTHFUL) < 1) return; this.bite = 0; this.meal.left--; life.eat(); this.news.push('eaten'); if (life.ready) this.news.push('ready');
  }
  /** Once its skin is too tight, those nearest come together, and among them it is safe to shed it. */
  private gather2(dt: number, w: Spring, playing: boolean): void {
    const { life, body: b } = this, p = b.p; this.hidden = false; this.company = 0; if (!life.ready || !life.alive) { this.meeting = null; return; }
    if (!this.meeting || Math.hypot(this.meeting.x - p[0], this.meeting.z - p[2]) > 110) { for (let k = 0; k < 60; k++) { const a = this.r() * TAU, d = 24 + k * 0.5, x = p[0] + Math.cos(a) * d, z = p[2] + Math.sin(a) * d; if (Math.hypot(x, z) < THICKET - 40 && this.h(x, z) > this.low + 1.5 && this.room(x, z, 5)) { this.meeting = { x, z }; break; } } this.meeting ??= { x: p[0], z: p[2] }; }
    const m = this.meeting, there = this.tails.filter((t) => t.mood !== 'held' && t.mood !== 'gone'), all = (there.length > 5 ? there : this.tails.filter((t) => t.mood !== 'held')).sort((a, c) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(c.x - m.x, c.z - m.z)).slice(0, 6); all.forEach((t, i) => { const a = this.facing + (i - 2.5) * 0.62, w = 2 + this.life.length * (i % 2 ? 1.5 : 2.3), to = { x: m.x + Math.sin(a) * w, z: m.z + Math.cos(a) * w }, d = Math.hypot(t.x - m.x, t.z - m.z); if ((t.mood === 'gone' || d > 42) && this.bring(t, m)) return; if (t.mood === 'graze') { t.to = to; if (d > 7) { const v = d > 16 ? 20 : 9; t.x += ((m.x - t.x) / d) * v * dt * 0.6; t.z += ((m.z - t.z) / d) * v * dt * 0.6; } if (Math.hypot(t.x - p[0], t.z - p[2]) < CLOSE) this.company++; } });
    const among = Math.hypot(m.x - p[0], m.z - p[2]) < CLOSE - 2; if (w.huddle && !b.loose && b.stem === null) { if (among && this.company >= COMPANY) { if (!this.huddled) this.news.push('huddled'); this.hidden = true; } else if (!this.huddled) this.news.push('alone'); this.huddled = true; } else this.huddled = false;
    if (playing && life.moult(dt, this.hidden)) { this.news.push('grown'); this.hidden = false; this.meeting = null; life.soft = 0.3; life.grace = 6; this.patches.length = 0; this.stock(true); this.hunter.peace = 6 * mode.peace; if (life.stage === 2) this.giant.begin(); }
  }
  private huddled = false;
  /** Puts one close to the meeting, if the player sees neither where it was nor where it is then. Otherwise it has to walk. */
  private bring(t: Tail, m: { x: number; z: number }): boolean { if (t.mood !== 'gone' && this.seen(t.x, t.y, t.z, t.length)) return false; for (let k = 0; k < 6; k++) { const a = this.r() * TAU, d = 16 + 14 * this.r(), x = m.x + Math.sin(a) * d, z = m.z + Math.cos(a) * d; if (!this.free(x, z, 1) || this.seen(x, this.h(x, z), z, t.length)) continue; Object.assign(t, { x, z, y: this.floor(x, z), mood: 'graze', t: 2, speed: 0, to: { x: m.x, z: m.z }, yaw: a + Math.PI }); return true; } return false; }

  /** The one that sits above the spores: it feels every step on its plant, comes down, rears up and strikes. */
  private lurk(dt: number, playing: boolean): void {
    const k = this.lurker, { body: b, life } = this, p = b.p, S = this.footing.stems; if (life.stage !== 1) { /* At another size it is gone, as soon as nobody looks. */ k.gap = 99; k.alarm = 0; k.mood = 'wait'; if (k.stem >= 0 && !this.seen(k.x, k.y, k.z, k.length)) { k.stem = -1; k.y = -99; } return; } k.t -= dt; k.peace -= dt;
    // It takes the stem that the player is making for, as long as nobody sees it arrive, and not every time.
    if (k.stem < 0 || (k.mood === 'wait' && Math.hypot(k.x - p[0], k.z - p[2]) > 60 && k.t <= 0 && !this.seen(k.x, k.y, k.z, k.length))) { const q = this.patches.filter((o) => o.stem !== null && Math.hypot(o.x - p[0], o.z - p[2]) > 22 && !this.seen(o.x, o.y + 17, o.z, 6) && !this.seen(o.x, o.y + 6, o.z, 6)).sort((a, c) => Math.hypot(a.x - p[0], a.z - p[2]) - Math.hypot(c.x - p[0], c.z - p[2]))[0]; k.t = 2; if (!q) { k.stem = -1; k.y = -99; return; } const a = this.r() * TAU; Object.assign(k, { stem: q.stem, along: Math.min(S.list[q.stem!].long - 3, q.along + 17), up: [Math.cos(a), 0, Math.sin(a)], mood: 'wait', alarm: 0 }); this.home = k.along; this.kin.seat(k); }
    const on = b.stem !== null && this.plantOf(b.stem) === this.plantOf(k.stem), same = b.stem === k.stem, open = playing && life.alive && !this.calm && on && life.grace <= 0; k.gap = same ? k.along - b.along : 99;
    if (k.mood === 'wait') { k.alarm = clamp(k.alarm + (open && b.pace > WALK[1] * 0.2 ? (b.pace > WALK[1] ? 1.4 : 0.48) * mode.sight : -0.34) * dt); k.along = damp(k.along, this.home, 1, dt); this.kin.seat(k); if (open && same && k.alarm >= 1 && k.peace <= 0) { k.mood = 'run'; k.t = 7; this.news.push('comes'); } return; }
    if (k.mood === 'run' || k.mood === 'aim') {
      if (!open || !same || k.t <= -4) { if (life.alive) this.news.push('shaken'); k.mood = 'back'; k.peace = 5 * mode.peace; k.alarm = 0; return; } const dir = Math.sign(b.along - k.along) || -1, gap = Math.abs(b.along - k.along), a0 = Math.atan2(k.up[0], k.up[2]), a1 = Math.atan2(b.up[0], b.up[2]), a = a0 + clamp(wrap(a1 - a0), -3 * dt, 3 * dt); k.up = [Math.sin(a), k.up[1], Math.cos(a)];
      if (k.mood === 'run') { if (gap > 4.2) k.along += dir * 10 * dt; else { k.mood = 'aim'; k.t = 0.8 * mode.warn; this.news.push('rearsup'); } } else if (k.t <= 0) { const c = life.bite(); if (c !== 'safe' && gap < 6.5) { this.news.push(c === 'dead' ? 'deadkin' : 'hurtkin'); b.leap([b.up[0] * 20, 6, b.up[2] * 20]); } k.mood = 'back'; k.peace = 8 * mode.peace; k.alarm = 0; } this.kin.seat(k); if (dir > 0) k.ahead = [-k.ahead[0], -k.ahead[1], -k.ahead[2]]; return;
    }
    const d = this.home - k.along; k.along += clamp(d, -7 * dt, 7 * dt); this.kin.seat(k); if (d > 0) k.ahead = [-k.ahead[0], -k.ahead[1], -k.ahead[2]]; if (Math.abs(d) < 0.2) { k.mood = 'wait'; k.t = 4; }
  }
  private home = 20;

  /** The centipede bites where it was. Leaping just as it rears up leaves it biting air, and twice is enough for it. */
  protected override stalk(dt: number, playing: boolean): void {
    const h = this.hunter, was = h.mood, hurt = this.life.wound; super.stalk(dt, playing); if (!this.life.wound) h.peace = Math.min(h.peace, 8 * mode.peace); if (was === 'roam' && h.mood === 'after') this.airs = 0;
    if (was === 'strike' && h.mood === 'after' && this.life.alive && this.life.wound <= hurt) { this.airs++; h.speed *= 0.3; h.t = 0.9; if (this.airs >= 2) { h.mood = 'puzzled'; h.t = 2.2; this.news.push('outleapt'); } else this.news.push('air'); }
  }
  override get threat(): number { const k = this.lurker?.mood, own = this.life.stage === 1 ? (k === 'aim' ? 1 : k === 'run' ? 0.7 : 0) : 0; return Math.max(own, super.threat); }
  override get foe(): { x: number; z: number } { return this.life.stage === 1 && this.lurker.mood !== 'wait' ? this.lurker : super.foe; }
  /** The last chapter: to the nearest of the two pools that are wide enough. */
  rain(): void { const p = this.body.p; this.pool = new Pool(p, (x, z) => this.base(x, z), this.lowest); }
}
const unitOf = (x: number, z: number): { x: number; z: number } => { const l = Math.hypot(x, z) || 1; return { x: x / l, z: z / l }; };

/** One heavy drop of rain. `t` is below 0 while it falls and counts up once it has struck; its wave runs outwards. */
export interface Drop { x: number; z: number; t: number; hit: boolean; big: number }
/** How far round a drop it strikes, how fast its wave runs and how far, and for how long one sees it coming. */
export const DROP = { wide: 5.5, speed: 26, far: 58, warn: 1.15 }; const WIND = 9, CREST = 3.6;
/**
 * The skin of the pool, the last chapter. The pool has to be crossed in the rain, against the wind. A leap from flat water is a poor one, as the water gives way, and the wind takes
 * most of it back. But every drop sends a wave over the skin, and whoever leaps from its crest is thrown far along with it. A drop itself knocks it under.
 */
export class Pool {
  part: 'go' | 'cross' | 'done' = 'go'; t = 0; readonly drops: Drop[] = []; readonly start: { x: number; z: number }; readonly goal: { x: number; z: number }; readonly way: { x: number; z: number }; readonly long: number; best = 0; private next = 1.5; private n = 0; private readonly r = rng(77); private readonly base: (x: number, z: number) => number; private readonly low: number;
  constructor(p: V3, base: (x: number, z: number) => number, low: number) {
    this.base = base; this.low = low; const P = RHYNIE_POOLS.slice(2).sort((a, b) => Math.hypot(a.x - p[0], a.z - p[2]) - a.r - Math.hypot(b.x - p[0], b.z - p[2]) + b.r)[0];
    // From the shore that is nearest, straight over to the other side.
    const shore = (x: number, z: number) => { let k = 0; while (k < 190 && base(P.x + x * k, P.z + z * k) < low) k += 1.5; return { x: P.x + x * k, z: P.z + z * k }; }; const u = unitOf(p[0] - P.x, p[2] - P.z); this.start = shore(u.x, u.z); this.goal = shore(-u.x, -u.z); const dx = this.goal.x - this.start.x, dz = this.goal.z - this.start.z; this.long = Math.hypot(dx, dz); this.way = { x: dx / this.long, z: dz / this.long };
  }
  get rain(): boolean { return this.part === 'cross'; }
  /** How far across a place is, in millimetres. */ along(x: number, z: number): number { return (x - this.start.x) * this.way.x + (z - this.start.z) * this.way.z; }
  get progress(): number { return this.part === 'done' ? 1 : this.part === 'go' ? 0 : clamp(this.best / this.long) * 0.97; }
  get task(): string { return this.part === 'go' ? 'Go to the pool' : 'Cross the pool'; }
  resume(): { x: number; z: number } { this.drops.length = 0; this.next = 2; const k = this.part === 'cross' ? Math.max(0, this.best - 45) : -6; return { x: this.start.x + this.way.x * k, z: this.start.z + this.way.z * k }; }
  private crest(d: Drop, x: number, z: number): { k: number; q: number } { const q = Math.hypot(x - d.x, z - d.z), R = d.t * DROP.speed; return { q, k: d.t <= 0 || R > DROP.far ? 0 : Math.exp(-(((q - R) / CREST) ** 2)) * smooth(DROP.far, DROP.far * 0.75, R) }; }
  /** The strongest wave under this place, how far up its crest one is, and the way it runs. */
  lift(x: number, z: number): { k: number; x: number; z: number } | null { let best: { k: number; x: number; z: number } | null = null; for (const d of this.drops) { const c = this.crest(d, x, z); if (c.k > (best?.k ?? 0.05)) best = { k: c.k, x: (x - d.x) / (c.q || 1), z: (z - d.z) / (c.q || 1) }; } return best; }
  /** How high the waves lift the skin here. */ swell(x: number, z: number): number { let y = 0; for (const d of this.drops) y += this.crest(d, x, z).k * 1.5; return y; }
  /** The drop that is about to strike where the player is. */ over(x: number, z: number): Drop | null { return this.drops.find((d) => d.t < 0 && Math.hypot(d.x - x, d.z - z) < DROP.wide + 1.5) ?? null; }
  update(dt: number, T: Fork): void {
    if (!dt || this.part === 'done') return; this.t += dt; const b = T.body, p = b.p, k = this.along(p[0], p[2]); if (this.part === 'go') { if (Math.hypot(p[0] - this.start.x, p[2] - this.start.z) < 16 || T.afloat && k > 0) { this.part = 'cross'; this.t = 0; T.news.push('rains'); } return; }
    this.best = Math.max(this.best, k); if (k > this.long * 0.72 && !T.afloat && !b.loose && b.stem === null && this.base(p[0], p[2]) > this.low || k > this.long - 3) { this.part = 'done'; this.drops.length = 0; T.news.push('across'); return; }
    if (T.afloat && !b.loose) { const gust = WIND * (0.85 + 0.15 * Math.sin(this.t * 0.9)); p[0] -= this.way.x * gust * dt; p[2] -= this.way.z * gust * dt; if (k < -4) { p[0] += this.way.x * gust * dt; p[2] += this.way.z * gust * dt; } }
    // Some fall behind it, and their waves run the right way; some before it or beside it; and now and then one straight at it.
    if ((this.next -= dt) <= 0) { const w = this.way, r = this.r, turn = this.n++ % 4; this.next = (1.9 + 0.7 * r()) * (turn === 3 ? 1.2 : 1); let a = Math.atan2(w.x, w.z), q = 20 + 14 * r(); if (turn === 0 || turn === 2) a += Math.PI + (r() - 0.5) * 1.5; else if (turn === 1) { a += (r() - 0.5) * 3; q += 10; } else q = 0; const x = p[0] + Math.sin(a) * q, z = p[2] + Math.cos(a) * q; if (this.base(x, z) < this.low - 0.3) this.drops.push({ x, z, t: -DROP.warn * mode.warn, hit: false, big: 1 + 0.25 * r() }); }
    for (let i = this.drops.length - 1; i >= 0; i--) { const d = this.drops[i]; d.t += dt; if (d.t >= 0 && !d.hit) { d.hit = true; T.news.push('drop'); if (!b.loose && Math.hypot(p[0] - d.x, p[2] - d.z) < DROP.wide) { const c = T.life.bite(); if (c !== 'safe') T.news.push(c === 'dead' ? 'drowned' : 'ducked'); p[0] -= this.way.x * 8; p[2] -= this.way.z * 8; } } if (d.t * DROP.speed > DROP.far + 6) this.drops.splice(i, 1); }
  }
}
void KIN; export type { Life };
