import { clamp, damp, noise2, rng, smooth } from '../core/noise.ts';

/**
 * The first cells: a short level in the pores of a vent, free of graphics so that it can be tested. One unit is about a thousandth of a millimetre.
 * It has three steps, each in a pair of pores of its own with warm water going round between them. What is known about each step is in data/origins.ts.
 */
export interface Pore { x: number; y: number; r: number }
/** Fast water, from one point to another. */
export interface Stream { x: number; y: number; tx: number; ty: number; w: number; speed: number }
export interface Room { pores: Pore[]; streams: Stream[]; start: [number, number] }
const loop = (a: Pore, b: Pore, speed: number): Stream[] => {
  // Two passages side by side, one up and one down, so that the water goes round.
  const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l, off = Math.min(a.r, b.r) * 0.66, cut = 0.72, s = (k: number, p: Pore, q: Pore): Stream => { const ex = (q.x - p.x) / l, ey = (q.y - p.y) / l; return { x: p.x + nx * off * k + ex * p.r * cut, y: p.y + ny * off * k + ey * p.r * cut, tx: q.x + nx * off * k - ex * q.r * cut, ty: q.y + ny * off * k - ey * q.r * cut, w: 4.6, speed }; };
  return [s(1, a, b), s(-1, b, a)];
};
const room = (a: Pore, b: Pore, speed: number, start: [number, number]): Room => ({ pores: [a, b], streams: loop(a, b, speed), start });
export const ROOMS: Room[] = [
  room({ x: 0, y: 0, r: 17 }, { x: 27, y: 33, r: 15 }, 9, [-4, -4]),
  room({ x: -8, y: 78, r: 18 }, { x: 22, y: 112, r: 16 }, 9, [-12, 76]),
  { pores: [{ x: -4, y: 158, r: 21 }, { x: 8, y: 190, r: 14 }], streams: [], start: [-4, 152] },
];
/** Where the chimney ends and the open sea begins. */
export const MOUTH = 208;
const NECK: [number, number, number, number, number] = [-4, 158, 8, 190, 8.5], THROAT: [number, number, number, number, number] = [8, 190, 6, 232, 9];

const segment = (x: number, y: number, [ax, ay, bx, by, w]: [number, number, number, number, number]) => { const dx = bx - ax, dy = by - ay, k = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)); return Math.hypot(x - ax - dx * k, y - ay - dy * k) - w; };
const blend = (a: number, b: number, k: number) => { const h = clamp(0.5 + (b - a) / (2 * k)); return b + (a - b) * h - k * h * (1 - h); };
/** How far a point lies inside the rock (above 0) or the water (below 0). */
export function rock(x: number, y: number): number {
  let d = 60; for (const r of ROOMS) { for (const p of r.pores) d = blend(d, Math.hypot(x - p.x, y - p.y) - p.r, 2.5); for (const s of r.streams) d = blend(d, segment(x, y, [s.x, s.y, s.tx, s.ty, s.w]), 2.5); }
  d = blend(d, segment(x, y, NECK), 2.5); d = blend(d, segment(x, y, THROAT) - smooth(MOUTH - 6, MOUTH + 16, y) * 60, 2.5);
  return d + (noise2(x * 0.22 + 90, y * 0.22 + 90, 5) - 0.5) * 3.2 + (noise2(x * 0.7 + 90, y * 0.7 + 90, 6) - 0.5) * 0.9;
}
/** The way out of the rock. */
function outward(x: number, y: number): [number, number] { const e = 0.35, a = rock(x + e, y) - rock(x - e, y), b = rock(x, y + e) - rock(x, y - e), l = Math.hypot(a, b) || 1; return [-a / l, -b / l]; }
/** How the water moves here, in units a second, and how strongly it pulls, 0 to 1. */
export function flow(x: number, y: number): { x: number; y: number; pull: number } {
  const f = { x: 0, y: 0, pull: 0 };
  for (const r of ROOMS) {
    for (const s of r.streams) { const l = Math.hypot(s.tx - s.x, s.ty - s.y), d = segment(x, y, [s.x, s.y, s.tx, s.ty, 0]), k = smooth(s.w * 1.25, s.w * 0.2, d); if (!k) continue; f.x += (s.tx - s.x) / l * s.speed * k; f.y += (s.ty - s.y) / l * s.speed * k; f.pull = Math.max(f.pull, k); }
    // The pores themselves turn slowly along with it.
    if (r.streams.length) for (const [i, p] of r.pores.entries()) { const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) / p.r; if (d > 1.1) continue; const k = 1.5 * d * (1 - f.pull) * (i ? -1 : -1); f.x += -dy / p.r / (d || 1) * k; f.y += dx / p.r / (d || 1) * k; }
  }
  return f;
}

/** `skin` is how much more fat it has than a round bubble needs: 0 is round, 1 is a long thread. */
export interface Cell { id: number; x: number; y: number; vx: number; vy: number; r: number; skin: number; long: number; turn: number; chains: number; tint: number; fuel: number; ill: number; mine: boolean; gone: number; born: number; way: number; living: boolean }
export interface Bit { kind: 'fat' | 'chain'; x: number; y: number; vx: number; vy: number; size: number; turn: number; tint: number; wait: number }
export interface Seep { x: number; y: number; nx: number; ny: number; rich: number }
export interface Virus { x: number; y: number; vx: number; vy: number; tint: number; turn: number; dead: number }
export type Happening = 'eat' | 'chain' | 'split' | 'steal' | 'hurt' | 'lost' | 'learn' | 'burst' | 'full' | 'step' | 'open' | 'out';
export interface Steer { x: number; y: number; act: boolean }

const SPEED = [7.5, 8.5, 11.5], SPLITS = [2, 2, 3];
/** Chains needed before a bubble of the second step may count. */ export const CHAINS = 3;
export const THREAD = 0.95;

export class FirstCells {
  step = 0; splits = 0; born = 1; time = 0; over = false; me!: Cell; cells: Cell[] = []; bits: Bit[] = []; seeps: Seep[] = []; viruses: Virus[] = []; /** Kinds of virus this line has met and knows. */ known = new Set<number>(); happened: Happening[] = [];
  /** True once the last step is done and the way up is open. */ free = false;
  private rand: () => number; private ids = 0; private calm = 0; private asked = false;
  constructor(seed = 42) { this.rand = rng(seed); this.enter(0); }

  /** Starts one of the three steps. */
  enter(step: number): void {
    this.step = step; this.splits = 0; this.free = false; this.cells = []; this.bits = []; this.seeps = []; this.viruses = []; const [x, y] = ROOMS[step].start;
    this.me = this.cell(x, y); this.me.mine = true; if (step === 2) this.me.living = true;
    if (step === 0) { for (let i = 0; i < 8; i++) this.stray(); for (let i = 0; i < 34; i++) this.bits.push(this.bit('fat')); }
    if (step === 1) { for (let i = 0; i < 9; i++) this.stray(); for (let i = 0; i < 3; i++) { const c = this.stray(); c.chains = 2 + i * 2; c.skin = 0.3; } for (let i = 0; i < 13; i++) this.bits.push(this.bit('chain')); for (let i = 0; i < 8; i++) this.bits.push(this.bit('fat')); }
    if (step === 2) { this.me.chains = 6; this.me.fuel = 0.3; for (const [px, py, i] of [[-4, 158, 2.9], [-4, 158, 4.4], [-4, 158, 5.9], [8, 190, 0.2], [8, 190, 2.8]]) this.seeps.push(this.seep(px, py, i)); for (let i = 0; i < 7; i++) { const c = this.stray(); c.living = true; c.chains = 6; c.fuel = this.rand() * 0.6; } for (let i = 0; i < 7; i++) this.viruses.push(this.virus(i % 2)); }
  }
  private seep(px: number, py: number, way: number): Seep { let d = 4; while (rock(px + Math.cos(way) * d, py + Math.sin(way) * d) < -0.4 && d < 40) d += 0.25; const x = px + Math.cos(way) * d, y = py + Math.sin(way) * d, [nx, ny] = outward(x, y); return { x, y, nx, ny, rich: 1 }; }
  private cell(x: number, y: number): Cell { return { id: this.ids++, x, y, vx: 0, vy: 0, r: 1.6, skin: 0, long: 0, turn: this.rand() * 6.28, chains: 0, tint: this.rand(), fuel: 0, ill: 0, mine: false, gone: 0, born: 0, way: this.rand() * 6.28, living: false }; }
  /** A free spot in the water of this step, out of the player's sight if there is one. */
  private spot(clear = 9): [number, number] {
    const pores = ROOMS[this.step].pores; let best: [number, number] = [pores[0].x, pores[0].y], far = -1;
    for (let i = 0; i < 24; i++) { const p = pores[this.rand() * 2 | 0], a = this.rand() * 6.283, d = Math.sqrt(this.rand()) * p.r, x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d; if (rock(x, y) > -1.6 || flow(x, y).pull > 0.2) continue; const m = this.me ? Math.hypot(x - this.me.x, y - this.me.y) : 99; if (m > far) { far = m; best = [x, y]; } if (m > clear && i > 1) return [x, y]; }
    return best;
  }
  private stray(): Cell { const c = this.cell(...this.spot(6)); c.r = 1.1 + this.rand() * 0.7; c.skin = this.rand() * 0.3; this.cells.push(c); return c; }
  private bit(kind: Bit['kind']): Bit { const [x, y] = this.spot(4); return { kind, x, y, vx: 0, vy: 0, size: kind === 'fat' ? 0.34 + this.rand() * 0.22 : 0.7, turn: this.rand() * 6.28, tint: this.rand(), wait: 0 }; }
  private virus(tint: number): Virus { const [x, y] = this.spot(15); return { x, y, vx: 0, vy: 0, tint, turn: this.rand() * 6.28, dead: 0 }; }

  /** What to do now, how far along it is, and whether the thread or the store is full. */
  get task(): { text: string; part: number; count: string; ready: boolean } {
    const m = this.me, n = `${this.splits} of ${SPLITS[this.step]}`;
    if (this.step === 0) { const ready = m.skin >= THREAD; return { text: ready ? 'You are a long thread now. Let the fast water tear you in two.' : 'Touch the golden drops of fat to grow.', part: clamp(m.skin / THREAD), count: `Divided ${n}`, ready }; }
    if (this.step === 1) { const ready = m.skin >= THREAD && m.chains >= CHAINS; return { text: m.chains < CHAINS ? `Catch the coloured chains: ${m.chains} of ${CHAINS}.` : ready ? 'Now the fast water. Each half keeps a copy of the chains.' : 'Press against golden bubbles and take their fat. Keep off red ones: they have more chains.', part: m.chains < CHAINS ? m.chains / CHAINS : clamp(m.skin / THREAD), count: `Divided ${n}`, ready }; }
    const ready = !this.free && m.fuel >= 1; return { text: this.free ? 'The way up is open. Leave the vent.' : ready ? 'You are full. Divide!' : 'Stay in the glow where hydrogen seeps in. Keep off the spiky viruses.', part: this.free ? 1 : clamp(m.fuel), count: this.free ? 'A living line' : `Divided ${n}`, ready };
  }
  /** The nearest thing worth going to. */
  get aim(): { x: number; y: number } | null {
    const m = this.me, near = <T extends { x: number; y: number }>(list: T[]) => list.reduce<T | null>((b, c) => !b || Math.hypot(c.x - m.x, c.y - m.y) < Math.hypot(b.x - m.x, b.y - m.y) ? c : b, null);
    if (this.step === 2) return this.free ? { x: m.y < 184 ? 8 : 6, y: m.y < 184 ? 190 : MOUTH + 14 } : m.fuel >= 1 ? null : near(this.seeps.filter((s) => s.rich > 0.35)) ?? near(this.seeps);
    if (this.task.ready) return near(ROOMS[this.step].streams.map((s) => ({ x: s.x, y: s.y })));
    if (this.step === 0) return near(this.bits.filter((b) => !b.wait));
    return m.chains < CHAINS ? near(this.bits.filter((b) => !b.wait && b.kind === 'chain')) : near(this.cells.filter((c) => !c.gone && c.chains < m.chains && c.r > 0.7)) ?? near(this.bits.filter((b) => !b.wait));
  }

  update(dt: number, steer: Steer): void {
    if (this.over) return; this.time += dt; const m = this.me, l = Math.max(1, Math.hypot(steer.x, steer.y)), slow = m.ill > 0 ? 0.55 : 1, v = SPEED[this.step] * slow;
    m.vx = damp(m.vx, steer.x / l * v, 3.2, dt); m.vy = damp(m.vy, steer.y / l * v, 3.2, dt); this.calm = Math.max(0, this.calm - dt);
    const pressed = steer.act && !this.asked; this.asked = steer.act;
    for (const c of this.cells) this.live(c, dt);
    for (const c of [m, ...this.cells]) this.drift(c, dt);
    this.touch(dt); this.feed(dt); if (this.step === 2) { this.breathe(dt); this.infect(dt); if (pressed && m.fuel >= 1 && !this.free) this.divide(m); }
    // A long thread in fast water comes apart.
    if (this.step < 2) for (const c of [m, ...this.cells]) if (c.skin >= THREAD && !c.gone && flow(c.x, c.y).pull > 0.55 && c.born > 1 && (c === m ? this.task.ready : this.cells.length < 20)) this.divide(c);
    this.cells = this.cells.filter((c) => c.gone < 1); while (this.cells.length < (this.step === 1 ? 10 : 6)) { const c = this.stray(); c.r = 1; if (this.step === 2) { c.living = true; c.chains = 6; } }
    if (this.free && m.y > MOUTH) { this.over = true; this.happened.push('out'); }
  }
  /** What the others do: bubbles only drift, and living cells look for fuel. */
  private live(c: Cell, dt: number): void {
    c.way += (this.rand() - 0.5) * 5 * dt; let x = Math.cos(c.way) * 0.8, y = Math.sin(c.way) * 0.8;
    if (c.living) {
      const seep = this.seeps.reduce((b, s) => Math.hypot(s.x - c.x, s.y - c.y) / (0.3 + s.rich) < Math.hypot(b.x - c.x, b.y - c.y) / (0.3 + b.rich) ? s : b), after = this.free && c.mine, to = after ? { x: this.me.x, y: this.me.y - 3 } : { x: seep.x + seep.nx * 3, y: seep.y + seep.ny * 3 }, d = Math.hypot(to.x - c.x, to.y - c.y) || 1, k = after ? Math.min(9, d) : c.fuel < 0.9 ? 3.4 : 0;
      if (d > 2.5) { x += (to.x - c.x) / d * k; y += (to.y - c.y) / d * k; }
      for (const v of this.viruses) { const f = Math.hypot(c.x - v.x, c.y - v.y); if (!v.dead && f < 6) { x += (c.x - v.x) / f * 3; y += (c.y - v.y) / f * 3; } }
      if (c.fuel >= 1 && this.cells.length < 14) this.divide(c);
    }
    c.vx = damp(c.vx, x, 2, dt); c.vy = damp(c.vy, y, 2, dt);
  }
  private drift(c: Cell, dt: number): void {
    const f = flow(c.x, c.y); c.x += (c.vx + f.x) * dt; c.y += (c.vy + f.y) * dt; c.born += dt; c.ill = Math.max(0, c.ill - dt); if (c.gone) c.gone += dt * 1.4;
    const vx = c.vx + f.x, vy = c.vy + f.y, go = Math.hypot(vx, vy); if (go > 0.4) { const want = Math.atan2(vy, vx); let d = Math.atan2(Math.sin(want - c.turn), Math.cos(want - c.turn)); if (!c.living && Math.abs(d) > Math.PI / 2) d -= Math.sign(d) * Math.PI; c.turn += d * (1 - Math.exp(-(c.living ? 5 : 2.2) * dt)); }
    c.long = damp(c.long, c.living ? 0.16 + 0.34 * c.fuel : clamp(c.skin, 0, 1.15), 4, dt);
    // The middle and both ends keep out of the rock; an end that touches also turns the thread.
    const half = c.r * (0.75 + c.long * 2.1), ux = Math.cos(c.turn), uy = Math.sin(c.turn);
    for (const k of [0, 1, -1]) { const x = c.x + ux * half * k * 0.8, y = c.y + uy * half * k * 0.8, d = rock(x, y) + c.r * (k ? 0.55 : 0.95); if (d <= 0) continue; const [nx, ny] = outward(x, y), s = k ? 0.5 : 1; c.x += nx * d * s; c.y += ny * d * s; const into = c.vx * nx + c.vy * ny; if (into < 0) { c.vx -= nx * into * 0.8; c.vy -= ny * into * 0.8; } if (k) c.turn += clamp((ux * ny - uy * nx) * k * d * 0.35, -0.12, 0.12); else if (!c.mine) c.way = Math.atan2(ny, nx); }
  }
  /** Cells push each other apart, and fat goes over to the one with more chains. */
  private touch(dt: number): void {
    const all = [this.me, ...this.cells], reach = (c: Cell, x: number, y: number) => { const h = c.r * c.long * 2.1, ux = Math.cos(c.turn), uy = Math.sin(c.turn), k = clamp(x * ux + y * uy, -h, h); return [ux * k, uy * k]; };
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j]; if (a.gone || b.gone) continue; const [ax, ay] = reach(a, b.x - a.x, b.y - a.y), [bx, by] = reach(b, a.x - b.x, a.y - b.y), dx = b.x + bx - a.x - ax, dy = b.y + by - a.y - ay, d = Math.hypot(dx, dy) || 0.01, gap = d - (a.r + b.r) * 0.92; if (gap > 0.35) continue;
      if (gap < 0) { const k = Math.min(0.3, -gap * 0.5); a.x -= dx / d * k * 0.6; a.y -= dy / d * k * 0.6; b.x += dx / d * k; b.y += dy / d * k; }
      if (this.step !== 1 || a.chains === b.chains) continue; const [w, l] = a.chains > b.chains ? [a, b] : [b, a], safe = l === this.me && this.calm > 0; if (safe) continue;
      const give = Math.min(0.5, 0.2 + (w.chains - l.chains) * 0.08) * dt; if (w.skin < 1.1) { w.skin += give; if (w === this.me && Math.floor(w.skin * 6) !== Math.floor((w.skin - give) * 6)) this.happened.push('steal'); } this.lose(l, give);
    }
  }
  private lose(c: Cell, fat: number): void {
    if (c.skin > 0) { c.skin = Math.max(0, c.skin - fat); if (c === this.me && Math.floor(c.skin * 4) !== Math.floor((c.skin + fat) * 4)) this.happened.push('hurt'); return; } c.r -= fat * 1.5; if (c.r > 0.62) return;
    if (c === this.me) this.lost(); else if (!c.gone) c.gone = 0.01;
  }
  /** The player goes on as a sister: nothing is lost but a little time. */
  private lost(): void {
    const kin = this.cells.filter((c) => c.mine && !c.gone), next = kin[0]; this.happened.push('lost'); this.calm = 5;
    if (next) { this.cells = this.cells.filter((c) => c !== next); this.me = next; } else { const [x, y] = this.spot(5); const c = this.cell(x, y); c.mine = true; c.living = this.step === 2; this.me = c; }
    const m = this.me; m.r = 1.6; m.skin = Math.max(0.2, m.skin); m.ill = 0; m.chains = Math.max(m.chains, this.step === 2 ? 6 : this.step ? 1 : 0); m.fuel = Math.max(0.25, m.fuel);
  }
  private feed(dt: number): void {
    for (const b of this.bits) {
      if (b.wait > 0) { b.wait -= dt; if (b.wait <= 0) Object.assign(b, this.bit(b.kind)); continue; }
      const f = flow(b.x, b.y); b.vx = damp(b.vx, f.x, 2, dt); b.vy = damp(b.vy, f.y, 2, dt); b.x += b.vx * dt; b.y += b.vy * dt; b.turn += dt * 0.4; const d = rock(b.x, b.y) + b.size; if (d > 0) { const [nx, ny] = outward(b.x, b.y); b.x += nx * d; b.y += ny * d; }
      for (const c of [this.me, ...this.cells]) {
        if (c.gone || c.living || (c.skin >= 1.05 && b.kind === 'fat')) continue; const h = c.r * c.long * 2.1, ux = Math.cos(c.turn), uy = Math.sin(c.turn), k = clamp((b.x - c.x) * ux + (b.y - c.y) * uy, -h, h), dx = c.x + ux * k - b.x, dy = c.y + uy * k - b.y, q = Math.hypot(dx, dy), mine = c === this.me;
        // Fat is drawn to fat over the last stretch.
        if (q < c.r + b.size + (mine ? 1.6 : 0.4)) { b.x += dx / q * dt * 5; b.y += dy / q * dt * 5; } if (q > c.r + b.size * 0.6) continue;
        if (b.kind === 'fat') { c.skin += mine ? 0.14 : 0.1; if (mine) this.happened.push('eat'); } else { if (!mine) { if (c.chains >= 2) continue; } c.chains++; if (mine) this.happened.push('chain'); }
        b.wait = mine ? 5 : 3; break;
      }
    }
    if (this.step === 0 && this.me.skin >= THREAD && !this.me.ill) { this.me.ill = 0; }
  }
  /** Hydrogen seeps out of the rock. A seep that feeds many runs low, and fills up again. */
  private breathe(dt: number): void {
    for (const s of this.seeps) {
      s.rich = Math.min(1, s.rich + dt * 0.06);
      for (const c of [this.me, ...this.cells]) { const q = this.glow(s, c.x, c.y); if (q < 0.15 || c.fuel >= 1) continue; const was = c.fuel; c.fuel = Math.min(1, c.fuel + dt * q * (c === this.me ? 0.17 : 0.05) * (0.35 + s.rich)); s.rich = Math.max(0.12, s.rich - dt * (c === this.me ? 0.13 : 0.02)); if (c === this.me && c.fuel >= 1 && was < 1) this.happened.push('full'); }
    }
  }
  /** How strong the hydrogen of a seep is at a point, 0 to 1. */
  glow(s: Seep, x: number, y: number): number { return smooth(7.5, 2.5, Math.hypot(x - s.x - s.nx * 2.4, y - s.y - s.ny * 2.4)); }
  private infect(dt: number): void {
    const m = this.me;
    for (const v of this.viruses) {
      if (v.dead) { v.dead += dt; if (v.dead > 9) Object.assign(v, this.virus(v.tint)); continue; }
      const d = Math.hypot(m.x - v.x, m.y - v.y), hunts = d < 10 && !m.ill && this.calm <= 0 && !this.free, k = hunts ? 5.6 : 0; v.turn += dt * (0.5 + k * 0.2);
      v.vx = damp(v.vx, hunts ? (m.x - v.x) / d * k : Math.cos(v.turn) * 1.1, 1.4, dt); v.vy = damp(v.vy, hunts ? (m.y - v.y) / d * k : Math.sin(v.turn * 0.7) * 1.1, 1.4, dt); v.x += v.vx * dt; v.y += v.vy * dt; const r = rock(v.x, v.y) + 0.6; if (r > 0) { const [nx, ny] = outward(v.x, v.y); v.x += nx * r; v.y += ny * r; }
      if (d > m.r * (1 + m.long) + 0.55 || m.ill) continue; v.dead = 0.01;
      // Whoever lives through it remembers, and so do all daughters.
      if (this.known.has(v.tint)) { this.happened.push('burst'); m.fuel = Math.min(1, m.fuel + 0.06); continue; }
      m.fuel -= 0.4; m.ill = 2.6; this.happened.push('hurt'); if (m.fuel < 0) this.lost(); this.known.add(v.tint); this.happened.push('learn');
    }
  }
  private divide(c: Cell): void {
    const ux = Math.cos(c.turn), uy = Math.sin(c.turn), d = this.cell(c.x - ux * 2.2, c.y - uy * 2.2); d.r = c.r = Math.max(1.35, Math.min(1.6, c.r)); d.turn = c.turn; d.vx = c.vx - ux * 3; d.vy = c.vy - uy * 3; d.chains = c.chains; d.tint = c.tint; d.living = c.living; d.mine = c.mine; d.skin = c.skin = 0.06; d.fuel = c.fuel = c.living ? 0.15 : 0; c.x += ux * 1.6; c.y += uy * 1.6; c.born = d.born = 0; this.cells.push(d);
    if (c !== this.me) return; this.splits++; this.born++; this.happened.push('split'); this.calm = Math.max(this.calm, 2);
    if (this.splits < SPLITS[this.step]) return; if (this.step < 2) this.happened.push('step'); else { this.free = true; this.happened.push('open'); }
  }
}
