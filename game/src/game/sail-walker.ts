import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import type { BareGround } from './bare-ground.ts';
import type { Life, Stage } from './life.ts';
import { mode } from './mode.ts';
import { TideRunner, type Beast, type Order, type Target } from './tide-runner.ts';
import { beside, brow, GLADES, height, keepOut, LAND, LOGS, out, rounding, TREES, type Flat } from './tide-wood.ts';

/**
 * The rules of the life of Ianthasaurus at Garnett, in cm and seconds, without graphics. Its sail is flat: from in front or behind it is a line, and from the side a wall. Small, it has hardly any and slips under
 * trunks. Half grown, it stands edge-on to whoever looks. Nearly grown, it also scares off hunters by turning its side to them. Its teeth fit insects and small animals; the rest is our guess.
 */
export const IANTHASAURUS_STAGES: Stage[] = [{ name: 'Hatchling', length: 16, food: 6 }, { name: 'Young', length: 32, food: 5 }, { name: 'Nearly grown', length: 54, food: 8 }, { name: 'Adult', length: 75, food: 0 }];
/** How much of the full sail each size has. */ export const SAIL = [0.05, 0.45, 0.8, 1];
/** A shed branch or a slab of bark. Something lives under each. `open` is how far it is turned over, `rest` how long until somebody lives there again. */
export interface Slab extends Flat { yaw: number; size: number; big: boolean; open: number; rest: number }
/** What was under it. A cockroach pauses in the light and then runs to the next one. A scorpion turns to whoever comes, and strikes. */
export interface Critter extends Target { kind: 'roach' | 'scorpion'; yaw: number; speed: number; to: Slab | null; wait: number; dash: number; /** 1 is its tail held high. */ tail: number; /** Where it is in its round: guard, warn, strike, spent. */ act: 'guard' | 'warn' | 'strike' | 'spent'; t: number; old: number; gone: boolean }
/** One of three long-tailed insects that sit in a row, warming up in the sun. */
export interface Sitter extends Target { row: Row; i: number; alarm: number; gone: boolean; yaw: number; fx: number; fz: number }
export interface Row extends Flat { yaw: number; /** Seconds left in the air. */ up: number; at: number; sit: Sitter[]; flee: number }
interface Turn extends Target { slab: Slab }
const seg = (a: number, b: number, x: number, z: number): number => Math.hypot(a - x, b - z), face = (a: Flat, b: Flat): number => Math.atan2(b.x - a.x, b.z - a.z);
const clear = (x: number, z: number, gap: number): boolean => TREES.every((t) => seg(t.x, t.z, x, z) > t.r + gap) && LOGS.every((l) => { const b = beside(l, x, z); return Math.abs(b.side) > l.r + gap + 14 || Math.abs(b.along) > l.long / 2 + gap; });
/** Where pieces lie. Small ones for a hatchling, and large ones for a young one. */
export const SLABS: (Flat & { yaw: number; size: number; big: boolean })[] = (() => { const r = rng(505), all: (Flat & { yaw: number; size: number; big: boolean })[] = []; for (let i = 0; i < 12000 && all.length < 150; i++) { const z = (r() - 0.5) * 2 * (LAND - 140), x = brow(z) - 30 - r() ** 1.3 * 900, big = all.length % 2 === 1; if (Math.hypot(x, z) > LAND - 110 || !clear(x, z, big ? 24 : 15) || all.some((s) => seg(s.x, s.z, x, z) < (s.big === big ? 84 : 46))) continue; all.push({ x, z, yaw: r() * 6.28, size: big ? 25 + r() * 7 : 13 + r() * 3, big }); } return all; })();
/** Sunny places where insects sit, and which way their row runs. */
export const PERCHES: (Flat & { yaw: number })[] = (() => { const r = rng(909), all = GLADES.slice(0, 9).map((g, i) => ({ x: g.x, z: g.z, yaw: i * 1.1 })); for (let i = 0; i < 6000 && all.length < 20; i++) { const z = (r() - 0.5) * 2 * 1200, x = brow(z) - 15 + 45 * r(); if (!clear(x, z, 60) || all.some((p) => seg(p.x, p.z, x, z) < 230)) continue; all.push({ x, z, yaw: r() * 3.14 }); } return all; })();
export const APART = 25;

export class SailWalker extends TideRunner {
  slabs: Slab[] = SLABS.map((s) => ({ ...s, open: 0, rest: 0 })); critters: Critter[] = []; rows: Row[] = []; /** The last chapter. */ bare: BareGround | null = null;
  /** How well it is hidden edge-on, and how far its side is turned to somebody, 0 to 1. */ veil = 0; flare = 0; /** Stung: slow, and its mouth hurts. */ sore = 0; /** Head down at a piece it turns over. */ bent = 0; private showing = false; private luck = 0;
  constructor(life: Life) { super(life); this.settleRows(); }
  override get hold(): number { return [0.97, 0.5, 0.36, 0.3][this.life.stage]; } get sail(): number { return SAIL[this.life?.stage ?? 0]; }
  override get pace() { const L = this.L, k = this.sore > 0 ? 0.5 : 1; return { walk: (1.75 * L + 22) * k, run: (4 * L + 62) * k, wind: 4, pause: 0.32, chase: 3.2 * L + 66, creep: L }; }
  override get reach(): number { return this.L * 0.3 + 8; } override get high(): number { return 40; } protected override get light(): boolean { return this.life.stage === 0; }
  protected override get peace(): boolean { return this.life.adult && !this.bare; }
  /** Under a trunk while it fits, and later beside one, to grow. */
  override get safe(): boolean { if (!this.life) return false; if (this.life.stage === 0) return super.safe; return this.life.ready && out(this.me.x, this.me.z) < -12 && LOGS.some((l) => { const b = beside(l, this.me.x, this.me.z); return Math.abs(b.side) < l.r + this.w + 26 && Math.abs(b.along) < l.long / 2; }); }
  override get hidden(): boolean { return this.life.stage === 0 && super.safe ? true : this.veil >= 1; }
  override get refuge(): Flat { if (this.life.stage === 0) return super.refuge; const m = this.me, l = LOGS.reduce((a, b) => (seg(a.x, a.z, m.x, m.z) < seg(b.x, b.z, m.x, m.z) ? a : b)), b = beside(l, m.x, m.z), s = (Math.sign(b.side) || 1) * (l.r + this.w + 12), t = clamp(b.along, -l.long * 0.35, l.long * 0.35); return { x: l.x + Math.sin(l.yaw) * t + Math.cos(l.yaw) * s, z: l.z + Math.cos(l.yaw) * t - Math.sin(l.yaw) * s }; }
  /** How much of its side somebody sees: 0 for a line, 1 for a wall. */
  side(p: Flat): number { return Math.abs(Math.sin(face(this.me, p) - this.me.yaw)); }
  /** Who matters now: whoever hunts it, or else the nearest that might. */
  get eyes(): Flat | null { const m = this.me; if (this.bare?.phase === 'meet') return this.sails[0]; const w = this.bare ? this.bare.watcher : this.danger.who; if (w) return w; let best: Beast | null = null, d = 900; for (const h of this.beasts) { const q = seg(h.x, h.z, m.x, m.z); if (q < d && this.eats(h)) { d = q; best = h; } } return best; }
  /** Somebody farther off than this takes an edge for a stem. Nearer than that, it sees an animal. */ static readonly NEAR = 130; /** And from this near, a raised side is a wall. */ static readonly WALL = 200;
  override get danger(): { level: number; who: Beast | null } { return this.bare ? this.bare.danger : super.danger; }
  protected override shown(h: Beast): number { return this.life.stage === 0 ? 0.6 : lerp(0.45, 1.25, this.side(h) * this.sail) * (this.bent > 0.3 ? 1.25 : 1) * (this.showing ? 1.3 : 1); }

  override begin(): void {
    const first = this.clock < 1; super.begin(); const m = this.me; this.critters = []; this.veil = this.flare = this.sore = this.bent = 0; for (const s of this.slabs) { s.open = 0; s.rest = 0; }
    if (first || this.life.stage > 0) { const l = LOGS[0], near = this.slabs.filter((s) => s.big === this.life.stage > 0 && seg(s.x, s.z, l.x, l.z) < 420).sort((a, b) => seg(a.x, a.z, l.x, l.z) - seg(b.x, b.z, l.x, l.z)), s = near[first ? 0 : Math.floor(this.r() * near.length)] ?? this.slabs[0]; for (let i = 0; i < 20; i++) { const a = this.r() * 6.28, q = { x: s.x + Math.sin(a) * (40 + this.L), z: s.z + Math.cos(a) * (40 + this.L) }; if (!keepOut({ ...q }, this.w + 4, false) && out(q.x, q.z) < -20) { m.x = q.x; m.z = q.z; break; } } for (const h of this.beasts) if (seg(h.x, h.z, m.x, m.z) < 420) { const p = this.place(m, 480, 850); h.x = p.x; h.z = p.z; h.goal = this.place(h, 60, 300); } }
    m.y = this.stand(m.x, m.z); this.settleRows(); this.bare?.begin(this);
  }
  /** Sets the insects down in rows, not too far off and not too near. */
  private settleRows(): void { this.rows = []; const near = PERCHES.map((p, at) => ({ at, d: seg(p.x, p.z, this.me.x, this.me.z) })).filter((o) => o.d > 130).sort((a, b) => a.d - b.d).slice(0, 7); for (const o of near) { const row: Row = { x: 0, z: 0, yaw: 0, up: 0, at: o.at, sit: [], flee: 0 }; this.seat(row, o.at); this.rows.push(row); } }
  private seat(w: Row, at: number): void { const p = PERCHES[at]; Object.assign(w, { x: p.x, z: p.z, yaw: p.yaw, at, flee: 0 }); w.sit = [-1, 0, 1].map((i) => { const x = p.x + Math.sin(p.yaw) * i * APART, z = p.z + Math.cos(p.yaw) * i * APART; return { row: w, i, x, z, y: height(x, z) + 1.5, size: 2.7, alarm: 0, gone: false, yaw: p.yaw + 1.57 + i * 0.25, fx: x, fz: z }; }); }
  /** The end of a row that is nearer, and a place to come from, in line with all three. */
  endOf(w: Row): { tip: Flat; from: Flat } { const m = this.me, s = Math.sin(w.yaw), c = Math.cos(w.yaw), q = Math.sign((m.x - w.x) * s + (m.z - w.z) * c) || 1, at = (d: number) => ({ x: w.x + s * d * q, z: w.z + c * d * q }); return { tip: at(APART), from: at(APART + 75 + this.L * 0.5) }; }

  override food(): { x: number; y: number; z: number; label: string } | null {
    const { life, me: m } = this; if (life.adult || life.ready) return null; const at = (p: Flat, label: string) => ({ x: p.x, z: p.z, y: height(p.x, p.z) + 1, label }), near = <T extends Flat>(l: T[]) => l.reduce<T | null>((a, b) => (!a || seg(b.x, b.z, m.x, m.z) < seg(a.x, a.z, m.x, m.z) ? b : a), null);
    if (life.stage < 2) { const c = near(this.critters.filter((q) => !q.gone && seg(q.x, q.z, m.x, m.z) < 130)); if (c) return at(c, c.kind === 'roach' ? 'Cockroach' : 'Scorpion'); const s = near(this.slabs.filter((q) => q.big === life.stage > 0 && q.rest <= 0)); return s ? at(s, life.stage ? 'Slab of bark' : 'Shed branch') : null; }
    const w = near(this.rows.filter((q) => q.up <= 0 && q.sit.some((i) => !i.gone))); if (!w) return null; const { tip, from } = this.endOf(w), one = near(w.sit.filter((i) => !i.gone))!, off = Math.abs(wrapAngle(face(m, w) - face(from, w))); return seg(m.x, m.z, w.x, w.z) < seg(from.x, from.z, w.x, w.z) + 20 && off < 0.5 ? at(one, 'Long-tailed insect') : seg(m.x, m.z, tip.x, tip.z) < 45 + this.L * 0.3 ? at(one, 'Long-tailed insect') : at(from, 'End of the row');
  }
  /** Where to walk for a place: round a trunk that lies across the way. */ rounded<T extends Flat>(f: T): T { const q = rounding(this.me, f, this.w); return { ...f, x: q.x, z: q.z }; }
  /** Whether a bite at a scorpion would go well. */ open(c: Critter): boolean { return c.kind === 'roach' || c.act === 'spent' || Math.abs(wrapAngle(face(c, this.mouth) - c.yaw)) > 1.25; }
  override get prey(): Target | null {
    if (!this.life || !this.critters) return null; const { me: m, mouth: q, reach } = this, stage = this.life.stage; let best: Target | null = null, d = Infinity; const look = (t: Target, more = 0, wide = 1.3) => { const k = seg(t.x, t.z, q.x, q.z), a = Math.abs(wrapAngle(face(m, t) - m.yaw)); if (k > reach + more || (a > wide && k > this.L * 0.25 && seg(t.x, t.z, m.x, m.z) > this.L * 0.4 + more) || k >= d) return; d = k; best = t; };
    for (const c of this.critters) if (!c.gone) look(c, c.kind === 'roach' ? 3 + this.luck : 2); for (const w of this.rows) if (w.up <= 0) for (const i of w.sit) if (!i.gone && stage > 0) look(i, 6 + this.luck); if (best || stage > 1 || this.critters.some((c) => !c.gone && seg(c.x, c.z, q.x, q.z) < reach + 30)) return best;
    for (const s of this.slabs) if (s.rest <= 0 && s.big === stage > 0 && Math.abs(s.x - q.x) < 60 && Math.abs(s.z - q.z) < 60) look({ x: s.x, y: height(s.x, s.z), z: s.z, size: s.size * 0.5, slab: s } as Turn, s.size * 0.35, 1.5); return best;
  }
  protected override get near(): boolean { const m = this.me, d = 10 + this.L * 0.8; return (this.life.stage < 2 && this.slabs.some((s) => s.rest <= 0 && s.big === this.life.stage > 0 && seg(s.x, s.z, m.x, m.z) < d + s.size * 0.5)) || this.critters.some((c) => c.kind === 'scorpion' && !c.gone && seg(c.x, c.z, m.x, m.z) < d + 22); }
  protected override get threshold(): boolean { return this.life.stage === 0 && super.threshold; }
  protected override take(t: Target): void {
    const q = this.mouth, { life } = this, full = (word: string) => { life.eat(1); this.fed = true; this.luck = Math.max(0, this.luck - 3); this.news.push('caught', word); if (life.ready) this.news.push('ready'); };
    if ('slab' in t) { const s = (t as Turn).slab; if (s.rest > 0) return; s.rest = 45; this.bent = 1; this.fed = true; const roach = !s.big; this.critters.push({ kind: roach ? 'roach' : 'scorpion', x: s.x, z: s.z, y: height(s.x, s.z), size: roach ? 2.6 + this.r() * 0.6 : 10.5, yaw: face(this.me, s) + (roach ? 0 : 3.14), speed: 0, to: null, wait: roach ? 0.5 + this.luck * 0.09 : 0.7, dash: 0.8, tail: 0.4, act: 'guard', t: 0, old: 0, gone: false }); this.news.push('turned'); return; }
    if ('row' in t) { const i = t as Sitter; if (i.gone || i.row.up > 0 || seg(i.x, i.z, q.x, q.z) > this.reach * 1.3 + 10) return; i.gone = true; i.row.flee = i.row.flee || 0.9; full('euchoroptera'); return; }
    const c = t as Critter; if (c.gone || seg(c.x, c.z, q.x, q.z) > this.reach * 1.35 + 5) return; if (!this.open(c)) { this.fed = true; this.sting(c); return; } c.gone = true; full(c.kind);
  }
  private sting(c: Critter): void { if (this.sore > 0) return; this.sore = 2.6; this.news.push('stung'); c.act = 'spent'; c.t = 1.4; }
  protected override missed(): void { this.luck = Math.min(9, this.luck + 2); this.news.push('missed'); }

  override update(dt: number, o: Order, playing: boolean): void {
    const m = this.me, held = (o.creep || o.show === true) && !m.stuck && !m.afloat && this.life.alive, h = held ? this.eyes : null; this.showing = o.show === true && held; if (this.life.alive) { this.sore = Math.max(0, this.sore - dt); this.bent = Math.max(0, this.bent - dt * 1.6); }
    super.update(dt, held ? { x: 0, z: 0, run: false, creep: false, snap: false } : o, playing);
    // Holding still, it turns its edge or its side to whoever matters.
    if (h && m.snap <= 0) { const a = face(m, h) + (o.show ? Math.PI / 2 : 0), b = wrapAngle(a - m.yaw), turn = Math.abs(b) > Math.PI / 2 ? wrapAngle(b + Math.PI) : b; m.yaw = wrapAngle(m.yaw + clamp(turn, -5.5 * dt, 5.5 * dt)); }
    const w = this.eyes, s = w ? this.side(w) : 0, far = w ? seg(w.x, w.z, m.x, m.z) : 1e4, still = held && m.speed < this.L * 0.35; this.veil = clamp(this.veil + (still && !o.show && s < 0.35 && far > SailWalker.NEAR ? dt / 0.6 : -3 * dt)); this.flare = clamp(this.flare + (still && o.show && s > 0.8 ? dt / 0.35 : -3 * dt)); this.litter(dt); this.warmers(dt); this.bare?.update(dt, this);
  }
  private litter(dt: number): void {
    const { me: m, mouth: q } = this, run = this.pace.run; for (const s of this.slabs) { if (s.rest > 0) { s.rest -= dt; if (s.rest < 1 && seg(s.x, s.z, m.x, m.z) < 260) s.rest = 6; } s.open = s.rest > 1 ? Math.min(1, s.open + dt * 4.5) : Math.max(0, s.open - dt * 1.2); }
    for (const c of this.critters) {
      if (c.gone) continue; c.old += dt; const d = seg(c.x, c.z, m.x, m.z); if (c.wait > 0) { c.wait -= dt; continue; }
      const next = (): Slab | null => this.slabs.filter((s) => s.rest <= 0 && s.big === (c.kind === 'scorpion')).map((s) => ({ s, d: seg(s.x, s.z, c.x, c.z) + 130 * Math.max(0, Math.cos(face(c, s) - face(c, m))) })).sort((a, b) => a.d - b.d)[0]?.s ?? null, step = (v: number, turn: number) => { const g = c.to; if (g) c.yaw = wrapAngle(c.yaw + clamp(wrapAngle(face(c, g) - c.yaw), -turn * dt, turn * dt)); c.speed = damp(c.speed, v, 14, dt); const p = { x: c.x + Math.sin(c.yaw) * c.speed * dt, z: c.z + Math.cos(c.yaw) * c.speed * dt }; keepOut(p, 1, true); c.x = p.x; c.z = p.z; c.y = height(c.x, c.z); if (g && seg(g.x, g.z, c.x, c.z) < 5) { c.gone = true; if (d < 160) { this.luck = Math.min(9, this.luck + 2); this.news.push('slipped'); } } };
      if (c.kind === 'roach') { c.to ??= next(); c.dash -= dt; const tame = 1 - this.luck * 0.045; /* who missed a few meets slower ones */ step((c.dash > 0 ? run * 0.8 : c.dash > -1.5 ? run * 0.22 : ((c.dash = 0.35), run * 0.65)) * tame, 16); if (c.old > 9) c.gone = true; continue; }
      const a = face(c, q), off = wrapAngle(a - c.yaw), k = seg(q.x, q.z, c.x, c.z); c.t -= dt; if (d > 95 + this.L || c.old > 22) { c.to ??= next(); c.tail = damp(c.tail, 0.2, 5, dt); step(26, 5); continue; } c.to = null; c.speed = 0;
      if (c.act === 'guard') { c.tail = damp(c.tail, 0.75, 6, dt); c.yaw = wrapAngle(c.yaw + clamp(off, -1.7 * dt, 1.7 * dt)); if (c.t <= 0 && k < this.reach + 16 && Math.abs(off) < 0.7) { c.act = 'warn'; c.t = 0.55 * mode.warn; } } else if (c.act === 'warn') { c.tail = damp(c.tail, 1, 14, dt); c.yaw = wrapAngle(c.yaw + clamp(off, -0.6 * dt, 0.6 * dt)); if (c.t <= 0) { c.act = 'strike'; c.t = 0.16; } }
      else if (c.act === 'strike') { c.tail = damp(c.tail, -0.4, 30, dt); if (c.t <= 0) { if (k < 11 && Math.abs(off) < 0.9 && this.life.alive) this.sting(c); else this.news.push('struck'); c.act = 'spent'; c.t = 1.7; } } else { c.tail = damp(c.tail, 0, 9, dt); if (c.t <= 0) { c.act = 'guard'; c.t = 0.9; } }
    } if (this.critters.length && this.critters.every((c) => c.gone)) this.critters = [];
  }
  private warmers(dt: number): void {
    const m = this.me, own = this.life.stage >= 1 && this.life.alive; for (const w of this.rows) {
      if (w.up > 0) { w.up -= dt; const k = clamp(1 - w.up / 2.6), e = smooth(0, 1, k); for (const i of w.sit) { const s = Math.sin(w.yaw) * i.i * APART, c = Math.cos(w.yaw) * i.i * APART, x = w.x + s, z = w.z + c; i.x = lerp(i.fx, x, e); i.z = lerp(i.fz, z, e); i.y = height(x, z) + 1.5 + Math.sin(Math.PI * k) ** 0.6 * (80 + 12 * i.i); i.yaw = k < 0.97 ? Math.atan2(x - i.fx, z - i.fz) : w.yaw + 1.57 + i.i * 0.25; } if (w.up <= 0) { w.up = 0; for (const i of w.sit) { i.alarm = 0; i.gone = false; } } continue; }
      // Each sees what is turned towards it: the more side, the sooner it goes, and the others go with it.
      let off = false; for (const i of w.sit) { if (i.gone) continue; const d = seg(i.x, i.z, m.x, m.z), s = Math.max(0, this.side(i) - 0.3) * this.sail, fast = m.speed > 2.6 * this.L ? 1 : 0; i.alarm = clamp(i.alarm + (own && d < 190 ? dt * (1.9 * s * smooth(190, 110, d) + 1.6 * fast * smooth(190, 120, d) + (d < 26 + this.L * 0.55 ? 0.25 : 0)) * (1 - this.luck / 14) : -dt * 0.4)); if (i.alarm >= 1) off = true; } if (w.flee > 0 && (w.flee -= dt) <= 0) off = true;
      if (off || w.sit.every((i) => i.gone)) { const seen = seg(w.x, w.z, m.x, m.z) < 200; if (seen && !w.sit.some((i) => i.gone)) { this.luck = Math.min(9, this.luck + 1.5); this.news.push('scared'); } const free = PERCHES.map((p, at) => ({ at, d: seg(p.x, p.z, m.x, m.z) })).filter((p) => p.d > 170 && !this.rows.some((o) => o.at === p.at)).sort((a, b) => a.d - b.d).slice(0, 4), to = free[Math.floor(this.r() * free.length)]?.at ?? w.at, old = w.sit.map((i) => ({ x: i.x, z: i.z, gone: i.gone })); this.seat(w, to); w.sit.forEach((i, n) => { i.fx = old[n].x; i.fz = old[n].z; i.x = i.fx; i.z = i.fz; i.gone = old[n].gone; }); w.up = 2.6; }
    }
  }

  /** Whether it holds its raised side towards somebody. */ showingTo(p: Flat): boolean { return this.showing && this.side(p) > 0.75; }

  // ---- Hunters
  protected override errand(h: Beast, dt: number, able: boolean): boolean {
    if (this.bare) return this.bare.hunter(h, dt, able, this); const m = this.me, d = seg(h.x, h.z, m.x, m.z); h.nerve = h.nerve ?? 0; if (h.prey !== 'me') h.tries = 0; else if (h.mood === 'rest' && h.timer > 1.25) h.tries = (h.tries ?? 0) + dt / 0.05; else if (h.mood === 'stalk' && h.tries! > (this.life.stage ? 2.5 : 1.5)) { h.tries = 0; this.leave(h, 'lost', this.life.stage ? 17 : 28); return false; } if (h.prey !== 'me' || h.mood !== 'stalk') { h.nerve = Math.max(0, h.nerve - dt); return false; }
    // A raised side stops one of the smaller hunters, once the sail is large enough. The large one does not care.
    if (able && this.flare > 0 && this.life.stage >= 2 && h.kind === 'haptodus' && d < SailWalker.WALL && this.side(h) > 0.7) { h.nerve += dt / (1.25 * mode.warn); h.speed = damp(h.speed, 46, 9, dt); this.drive(h, m, dt, h.length * 0.07, 4); if (h.nerve >= 1) this.cow(h); else if (d < h.length * 0.42 + this.L * 0.25) return false; return true; }
    h.nerve = Math.max(0, h.nerve - dt * 0.5); return false;
  }
  /** It has had enough, and backs off. */
  cow(h: Beast): void { const m = this.me, a = face(m, h); h.nerve = 0; this.leave(h, 'cowed', 20); const p = { x: h.x + Math.sin(a) * 380, z: h.z + Math.cos(a) * 380 }; if (Math.hypot(p.x, p.z) < LAND - 80) { keepOut(p, 9, false); h.goal = p; } }
  /** The last chapter begins, or begins again. */ cross(b: BareGround): void { this.bare = b; this.begin(); } /** And it is over. */ uncross(): void { this.bare?.end(); this.bare = null; this.setTide(Math.floor(this.tides) + 0.1); }
  protected override tide(dt: number): void { if (this.bare) { this.word = 'low'; return; } super.tide(dt); }
}
