import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { bounded, PANS, plain, type Bed, type Spot } from './ischigualasto.ts';
import type { Life, Stage } from './life.ts';
import { mode } from './mode.ts';
import { near, Plain, type Bug, type Hunter, type Me, type Walker } from './open-plain.ts';

/** One life as Herrerasaurus on the open plain: no chapters, only needs. Hunger and thirst never stop, and where there is food and water changes with the rain. No graphics here. */
export const HERRERASAURUS_STAGES: Stage[] = [{ name: 'Hatchling', length: 62, food: 12 }, { name: 'Half grown', length: 190, food: 11 }, { name: 'Nearly grown', length: 320, food: 0 }];
export const FULL_GROWN = 450;
/** What the player wants: which way, whether to run, to crouch, to bite now, and to keep its mouth where it is, to eat or drink. */
export interface Wish extends Spot { run: boolean; low: boolean; bite: boolean; hold: boolean }
export const STILL: Wish = { x: 0, z: 0, run: false, low: false, bite: false, hold: false };
/** How fast it trots and runs, in its own lengths a second. */ const TROT = [3, 2.1, 1.65], DASH = [5.6, 4.5, 3.7];
/** Seconds that a full stomach and a full drink last. */ export const FED = [170, 265, 240], DRUNK = [115, 125, 135];
export type Say = 'caught' | 'missed' | 'bitten' | 'fell' | 'meal' | 'full' | 'drinks' | 'parried' | 'beaked' | 'alarm' | 'winded' | 'seen' | 'aims' | 'miss' | 'lost' | 'smells' | 'hurt' | 'dead' | 'grown' | 'thirsty' | 'hungry' | 'parched' | 'starved' | 'rain' | 'night' | 'dawn' | 'drying' | 'among' | 'chased';
export class Herrerasaurus {
  readonly life: Life; readonly plain: Plain; readonly me: Me & { turn: number; stamina: number; snap: number; depth: number; tired: boolean } = { x: 0, y: 0, z: 0, yaw: 0, L: 62, speed: 0, low: 0, hidden: false, safe: true, guarded: false, turn: 0, stamina: 1, snap: 0, depth: 0, tired: false }; readonly news: Say[] = []; /** 1 when it has just drunk. */ water = 1; /** Eating or drinking at this moment. */ busy: 'eats' | 'drinks' | null = null; private chew = 0; /** Seconds that its jaws still close on whatever comes between them. */ private open = 0; private was = { night: false, holds: true, rain: 0, food: 1, water: 1 }; /** What took it. */ cause: 'thirst' | 'hunger' | 'saurosuchus' | 'herrerasaurus' = 'hunger'; /** How long it has lived since it hatched. */ age = 0; private bed: Bed; calm = false; home = 0;
  constructor(life: Life, bed: Bed = plain, seed = 230) { this.life = life; this.bed = bed; this.plain = new Plain(seed); }
  get stage(): number { return this.life.stage; } get mouth(): Spot { const m = this.me; return { x: m.x + Math.sin(m.yaw) * m.L * 0.42, z: m.z + Math.cos(m.yaw) * m.L * 0.42 }; }
  /** Hunters that are after the player. */ get hunters(): Hunter[] { return this.plain.hunters.filter((h) => h.onMe); }
  /** Starts a life, or goes on after a death: close to water, on a plain that has gone its own way meanwhile. */
  begin(first: boolean): void {
    const P = this.plain, m = this.me, L = this.life; P.calm = this.calm; let n = 0; if (!first) { const wet = PANS.map((_, i) => i).filter((i) => P.holds(i)).sort((a, b) => near(m, PANS[a]) - near(m, PANS[b])); n = wet[0] ?? 0; } this.home = n; P.fresh(n); const p = PANS[n], a = 2.4, d = p.r * 1.25; m.x = p.x + Math.sin(a) * d; m.z = p.z + Math.cos(a) * d; m.y = this.bed(m.x, m.z); m.yaw = a + Math.PI * 0.75; if (L.stage === 0) m.yaw = P.serve(m); m.L = L.now.length; m.speed = m.low = m.turn = m.snap = 0; m.stamina = 1; m.tired = false; this.water = 0.8; L.energy = 0.75; L.grace = Math.max(L.grace, 10); m.safe = true; this.busy = null; this.open = 0; this.news.length = 0; this.was = { night: P.night > 0.5, holds: true, rain: 0, food: 1, water: 1 };
  }
  /** How close its mouth has to come. */ reach(w: { L?: number; long?: number }): number { return this.me.L * [0.36, 0.31, 0.25][this.stage] + (w.L ?? w.long ?? 0) * 0.3; }
  bug(): Bug | null { const q = this.mouth; let best: Bug | null = null, d = 1e9; for (const b of this.plain.bugs) if (!b.gone) { const k = near(b, q); if (k < d) { d = k; best = b; } } return best; }
  /** The live animal that it would go for: the closest to its jaws that it can handle. */
  mark(far = 1e9): Walker | null { const q = this.mouth; let best: Walker | null = null, s = far; for (const w of this.plain.walkers) { if (!w.alive || w.id === 'ischigualastia') continue; const d = near(w, q) * (w.young ? 0.8 : this.stage > 1 ? 1 : 1.5); if (d < s) { s = d; best = w; } } return best; }
  /** Whether it would bite into a beak: a grown one that faces it. */ faced(w: Walker): boolean { return !w.young && Math.abs(wrapAngle(Math.atan2(this.me.x - w.x, this.me.z - w.z) - w.yaw)) < 0.85; }
  /** A dead animal within reach, or the closest one. */ carcass(far = 1e9): Walker | null { const q = this.mouth; let best: Walker | null = null, s = far; for (const w of this.plain.dead) if (w.meat > 0) { const d = near(w, q); if (d < s) { s = d; best = w; } } return best; }
  get feeding(): Walker | null { const c = this.carcass(this.me.L * 0.4 + 110); return c && near(c, this.mouth) < this.me.L * 0.35 + c.L * 0.5 ? c : null; }
  get drinking(): boolean { const q = this.mouth, m = this.me; return this.plain.depth(q.x, q.z) > 1 || m.depth > 1; }

  update(dt: number, w: Wish, playing = true): void {
    const { life: L, plain: P, me: m, stage } = this; L.update(dt); m.L = L.length; this.calm ||= false; P.calm = this.calm || !playing; m.safe = !L.alive || L.grace > 0 || !playing; m.snap = Math.max(0, m.snap - dt * 2.4); if (playing && L.alive) this.age += dt;
    // Needs: the heat of noon dries it out, and rain and night hold that off.
    if (L.alive && playing && !this.calm) { const wet = P.wetness(m), shade = P.cover(m.x, m.z, m.L * 0.25) ? 0.5 : 1; this.water = Math.max(0, this.water - (dt / DRUNK[stage]) * mode.hunger * (0.65 + 0.85 * P.heat * shade - 0.25 * P.night) * (1 - 0.9 * wet)); if (wet > 0.5) this.water = Math.min(1, this.water + dt * 0.02); L.energy = Math.max(0, L.energy - (dt / FED[stage]) * mode.hunger); }
    const q = Math.hypot(w.x, w.z), busy = L.alive && w.hold && m.snap < 0.6 && (!!this.feeding || (this.drinking && this.water < 0.995)), go = L.alive && !busy ? clamp(q) : 0, c = busy ? this.feeding : null, sips = busy && !c && this.drinking && this.water < 0.995; this.busy = c ? 'eats' : sips ? 'drinks' : null;
    if (c) { this.chew += dt; if (this.chew > 0.75) { this.chew = 0; c.meat -= 1; L.energy = Math.min(1, L.energy + 0.2); L.eat(stage === 0 ? 1 : 1); this.news.push(c.meat <= 0 ? 'full' : 'meal'); } } else if (sips) { this.water = Math.min(1, this.water + dt / 2.6); this.chew += dt; if (this.chew > 0.8) { this.chew = 0; this.news.push('drinks'); } } else this.chew = 0.3;
    // A body balanced on two legs: quick, but a fast one cannot turn on the spot.
    if (m.tired && m.stamina > 0.35) m.tired = false; const weak = this.water < 0.12 || L.energy < 0.1 ? 0.8 : 1, run = w.run && !m.tired && !w.low && go > 0.3, top = m.L * (run ? DASH[stage] : w.low ? 0.9 : TROT[stage]) * weak * (L.wound > 0 ? 0.92 : 1) * lerp(1, 0.55, smooth(0.04, 0.16, m.depth / m.L)); m.low = damp(m.low, w.low ? 1 : 0, 6, dt); m.stamina = clamp(m.stamina + dt * (run && m.speed > m.L ? -1 / [5, 5.5, 6][stage] : (go < 0.2 ? 0.3 : 0.17) * weak)); if (m.stamina <= 0 && !m.tired) { m.tired = true; this.news.push('winded'); }
    const prey = this.open > 0 ? (stage ? this.mark(m.L * 0.9) : this.bug()) : null, lunge = prey && near(prey, m) < m.L * 1.3 ? wrapAngle(Math.atan2(prey.x - m.x, prey.z - m.z) - m.yaw) : 9, wish = go > 0.05 ? wrapAngle(Math.atan2(w.x, w.z) - m.yaw) : 0, /* Running at something, it keeps its head on it. */ drawn = stage && run && go > 0.3 ? this.mark(m.L * 2.6) : null, pull = drawn ? wrapAngle(Math.atan2(drawn.x - m.x, drawn.z - m.z) - m.yaw) : 9, need = Math.abs(lunge) < 0.9 ? lunge : Math.abs(pull) < 0.9 && Math.abs(wrapAngle(pull - wish)) < 0.6 ? wish + wrapAngle(pull - wish) * 0.65 : wish, rate = lerp(5.5, [4.6, 3, 2.4][stage], clamp(m.speed / (m.L * 3))); m.turn = damp(m.turn, clamp(need * 7, -rate, rate), 12, dt); m.yaw = wrapAngle(m.yaw + m.turn * dt); m.speed = damp(m.speed, top * go * (Math.abs(need) > 1.6 ? 0.35 : 1), run ? 3.2 : 5, dt); const ox = m.x, oz = m.z; m.x += Math.sin(m.yaw) * m.speed * dt; m.z += Math.cos(m.yaw) * m.speed * dt; bounded(m); m.depth = Math.max(0, P.depth(m.x, m.z)); if (m.depth > m.L * 0.17 && P.depth(m.x, m.z) > P.depth(ox, oz)) { m.x = ox; m.z = oz; m.speed *= 0.6; m.depth = Math.max(0, P.depth(ox, oz)); } m.y = this.bed(m.x, m.z);
    for (const b of [...P.walkers, ...P.hunters.map((h) => h.body)]) { if (b.gone || b.harm >= 1) continue; const d = near(b, m), room = b.L * 0.2 + m.L * 0.11; if (d < room && d > 0.1) { const k = (room - d) / d; m.x += (m.x - b.x) * k; m.z += (m.z - b.z) * k; } }
    m.hidden = m.low > 0.5 || m.speed < m.L * 0.5 ? !!P.cover(m.x, m.z, m.L * 0.25 * (1 - 0.35 * m.low)) : !!P.cover(m.x, m.z, m.L * 0.5); const among = P.walkers.some((o) => o.id === 'ischigualastia' && o.alive && near(o, m) < 420 + o.L * 0.3); if (among && !m.guarded && this.hunters.length) this.news.push('among'); m.guarded = among && stage < 2;
    if (L.alive && w.bite && m.snap <= 0.05 && !this.busy) { m.snap = 1; this.open = 0.3; } if (this.open > 0) { this.open -= dt; this.strike(this.open <= 0); } P.update(dt, m, m.L * DASH[stage]); this.hear(); this.tell();
    if (L.alive && playing) { if (this.water <= 0) this.fall('thirst', 'parched'); else if (L.energy <= 0) this.fall('hunger', 'starved'); } if (L.ready && L.grow()) { this.news.push('grown'); L.grace = 7; L.energy = Math.max(L.energy, 0.8); this.water = Math.max(this.water, 0.6); }
  }
  private fall(cause: Herrerasaurus['cause'], say: Say): void { this.cause = cause; this.life.die(); this.news.push(say); }
  /** Snaps at whatever its jaws can reach. They stay open for a moment, so a bite that comes a little early still meets what runs into it. `last`: they close on nothing. */
  private strike(last: boolean): void {
    const { life: L, plain: P, me: m, stage } = this, q = this.mouth, done = (say: Say) => { this.open = 0; this.news.push(say); }, none = () => { if (last && !this.feeding) done('missed'); };
    if (stage === 0) { const b = this.bug(); if (b && near(b, q) < this.reach(b) && b.up < 0.7) { b.gone = true; L.eat(); L.energy = Math.min(1, L.energy + 0.13); done('caught'); } else none(); return; }
    const foe = P.hunters.find((h) => h.body.id === 'herrerasaurus' && near(h.body, q) < this.reach(h.body) + 20); if (foe && stage > 1) { foe.mood = 'flee'; foe.timer = 7; foe.food = foe.prey = null; foe.body.shake = 1; done('chased'); return; }
    const w = this.mark(m.L * 2); if (!w || near(w, q) > this.reach(w)) return none(); if (this.faced(w)) { w.shake = 0.6; done('parried'); this.peck(w); return; }
    w.harm += w.young ? (stage === 1 ? 0.55 : 1) : w.id === 'exaeretodon' ? (stage === 1 ? 0.2 : 0.34) : stage === 1 ? 0.26 : 0.4; w.shake = 1; w.speed *= 0.5; w.wind = Math.min(w.wind, 0.5); if (w.harm >= 0.999) { P.fell(w); done('fell'); } else done('bitten');
  }
  private peck(w: Walker): void { const L = this.life, m = this.me, d = near(w, m) || 1; m.x += ((m.x - w.x) / d) * m.L * 0.3; m.z += ((m.z - w.z) / d) * m.L * 0.3; m.speed = 0; if (L.grace > 0) return; L.wound = 1; L.grace = 1.5; L.energy = Math.max(0.03, L.energy - 0.05); this.news.push('beaked'); }
  private sniffed = new WeakSet<Walker>();
  /** What the others did to it. */
  private hear(): void {
    const { plain: P, life: L, news } = this; if (P.beaked) { const w = P.beaked; P.beaked = null; if (L.alive && L.grace <= 0) this.peck(w); } if (P.alarm) news.push('alarm');
    for (const t of P.told) { if (t.what === 'bite') { const r = L.bite(); if (r === 'hurt') news.push('hurt'); if (r === 'dead') { this.cause = t.who.body.id as 'saurosuchus'; news.push('dead'); } } else if (t.what === 'smells') { const f = t.who.food; if (f && !this.sniffed.has(f) && near(f, this.me) < 1500) { this.sniffed.add(f); news.push('smells'); } } else news.push(t.what); }
  }
  /** What changes on the plain, told once each time. */
  private tell(): void {
    const P = this.plain, w = this.was, s = P.storm, n = P.night > 0.5; if (n !== w.night) { w.night = n; this.news.push(n ? 'night' : 'dawn'); } if (s.mood === 'comes' && s.left < 14 && w.rain !== s.pan + 1) { w.rain = s.pan + 1; this.news.push('rain'); } if (s.mood === 'none') w.rain = 0; const holds = P.holds(this.home); if (!holds && w.holds) this.news.push('drying'); w.holds = holds; if (this.water < 0.35 && w.water >= 0.35) this.news.push('thirsty'); if (this.life.energy < 0.35 && w.food >= 0.35) this.news.push('hungry'); w.water = this.water; w.food = this.life.energy;
    let d = 3200; for (let i = 0; i < 9; i++) { const k = near(this.me, PANS[i]); if (k < d) { d = k; if (this.home !== i) { this.home = i; w.holds = P.holds(i); } } }
  }
}
