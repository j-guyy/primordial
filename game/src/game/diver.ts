import { giveRoom } from './rift-contact.ts';
import { clamp, damp, lerp, rng, wrapAngle } from '../core/noise.ts';
import type { Life, Stage } from './life.ts';
import { mode } from './mode.ts';
import { COVE, inland, LAND, rift, shore } from './rift.ts';
import { BEDS, roundTrunks } from './rift-logs.ts';

/**
 * The life of Hovasaurus, the diver of Madagascar: every dive is one held breath, and the pebbles in its belly decide how it sinks and how hard it is to come up again.
 * Lengths are cm and times are seconds. Belly stones are in the fossils, and ballast is the best reading of them. That they cannot be spat out, its prey, how long it held its breath and how deep the lake was are ours.
 */
export const HOVASAURUS_STAGES: Stage[] = [{ name: 'Hatchling', length: 20, food: 8 }, { name: 'Half grown', length: 44, food: 6 }, { name: 'Nearly grown', length: 68, food: 6 }, { name: 'Grown', length: 90, food: 0 }];
/** Below this line the lake is cold, dark and without air for anything with gills. */ export const LINE = -620;
/** How many fish there are in the four shoals. */ export const SHOALS = 120;
/** The most stones that fit. */ export const FULL = 11;
/** Places on the lake bed where pebbles lie. */
export { BEDS };
/** In the last dive: where the water is still clear, from the deep into the shelter of the cove. */
export const CLEAR = Array.from({ length: 7 }, (_, i) => ({ x: COVE.x + [0, 150, -130, 120, -160, 90, 0][i], z: 1500 - i * 560, r: 190 }));

export interface Stroke { /** Which way to swim, in the world, up to 1 long. */ x: number; z: number; up: boolean; down: boolean; run: boolean; bite: boolean }
export type Word = 'ate' | 'missed' | 'scared' | 'stone' | 'full' | 'small' | 'breath' | 'low' | 'drowned' | 'seen' | 'aims' | 'lost' | 'bitten' | 'dead' | 'grown' | 'dark' | 'warn' | 'surge' | 'thrown' | 'held' | 'battered' | 'foul' | 'stung' | 'clear' | 'done' | 'light';
/** A shrimp on the lake bed, or one fish in a shoal. */
export interface Prey { kind: 'shrimp' | 'fish'; x: number; y: number; z: number; yaw: number; L: number; gone: number; seed: number; speed: number; shoal: number; hop: number }
export interface Shoal { x: number; y: number; z: number; yaw: number; deep: number; /** Seconds of flight left. */ flee: number; fx: number; fz: number; wide: number }
export interface Hunter { x: number; y: number; z: number; yaw: number; speed: number; L: number; mood: 'roam' | 'chase' | 'aim' | 'rush' | 'away'; timer: number; off: number; goal: { x: number; z: number }; jaw: number }

/** Another Hovasaurus. They make up nearly all the animals found here, so the lake is theirs: each breathes, sinks, hunts and comes up again. */
export interface Other { x: number; y: number; z: number; yaw: number; pitch: number; speed: number; L: number; mood: 'air' | 'sink' | 'hunt' | 'rise' | 'flee' | 'walk'; timer: number; gx: number; gz: number; gy: number; jaw: number; seed: number }

export class Diver {
  readonly life: Life; readonly rand = rng(Math.floor(Math.random() * 1e9)); calm = false; clock = 0; news: Word[] = [];
  readonly me = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, speed: 0, turn: 0, L: 20, /** How much of its breath is left. */ breath: 1, /** How loud its strokes are, from 0 to 1. */ noise: 0, vx: 0, vy: 0, vz: 0, /** Feet on the lake bed. */ floor: false, hold: 0 };
  /** What it has swallowed. */ stones = 0; private gulp = 0; prey: Prey[] = []; shoals: Shoal[] = []; hunter!: Hunter; others: Other[] = []; /** Whom the amphibian goes after once it has lost the player. */ private prize: Other | null = null; /** Foul water in its body, from 0 to 1. */ sting = 0; /** The storm of the last dive, or null before it. */ storm: { time: number; part: 'still' | 'warn' | 'surge'; left: number; thrown: boolean } | null = null; private warned = false; private wait = 0;
  /** The lie of the lake, for whoever steers it. */ readonly lie = { rift, shore, BEDS, CLEAR };
  constructor(life: Life) { this.life = life; this.begin(); }
  get stage(): number { return this.life.stage; }
  /** How many seconds one breath lasts. Alligators that carry stones dive longer too. */ get lung(): number { return (26 + this.stage * 2 + this.stones * 1.5) * mode.warn; }
  /** How fast it rises by itself, and sinks below 0. Air in the chest is pressed together with depth, so it carries less down there. */
  drift(y: number, stones = this.stones): number { return this.me.L * (0.9 / (1 + Math.max(0, -y) / 600) - 0.28 * stones); }
  get mouth(): { x: number; y: number; z: number } { const m = this.me, c = Math.cos(m.pitch) * m.L * 0.42; return { x: m.x + Math.sin(m.yaw) * c, y: m.y + Math.sin(m.pitch) * m.L * 0.42, z: m.z + Math.cos(m.yaw) * c }; }
  get span(): number { return this.me.L * 0.3 + 5; } get hidden(): boolean { return this.me.y < LINE || rift(this.me.x, this.me.z) > -48; }
  reach(p: { x: number; y: number; z: number }): number { const q = this.mouth; return Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z); }
  /** The bed of pebbles that it lies on. */ get bed() { const m = this.me; return BEDS.find((b) => Math.hypot(b.x - m.x, b.z - m.z) < b.r) ?? null; }

  begin(): void {
    const { life, me: m } = this, S = life.stage; life.restart(); m.L = life.length; m.breath = 1; m.noise = m.speed = m.vx = m.vy = m.vz = m.turn = m.pitch = m.hold = 0; m.floor = false; this.news.length = 0; this.sting = this.gulp = 0; this.warned = false; this.storm = null; this.stones = Math.max([0, 0, 4, 9][S], Math.min(this.stones, 6)); // whoever starts again keeps most of them
    const [x, off] = ([[-1200, 190], [-500, 420], [300, 1500], [COVE.x, 0]] as const)[S]; m.x = x; m.z = S === 3 ? CLEAR[0].z : shore(x) + off; m.y = S === 3 ? rift(m.x, m.z) + m.L * 0.1 : -m.L * 0.1; m.yaw = S === 3 ? Math.PI : 0.4; if (S === 3) this.storm = { time: 0, part: 'still', left: 7, thrown: false };
    this.hunter = { x: x + 1500, y: -140, z: shore(x + 1500) + 900, yaw: -1, speed: 40, L: 165, mood: 'roam', timer: 5, off: 14 * mode.warn, goal: { x: x + 300, z: shore(x) + 900 }, jaw: 0 };
    this.people(); this.prize = null; this.others = [0, 1, 2, 3, 4].map((k) => { const o: Other = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, speed: 0, L: [84, 70, 88, 56, 78][k], mood: 'air', timer: 2 + 3 * k, gx: 0, gz: 0, gy: -300, jaw: 0, seed: this.rand() }; if (S === 3) { o.mood = 'walk'; o.x = CLEAR[0].x + [-130, 120, -60, 190, -210][k]; o.z = CLEAR[0].z - [-60, 90, 330, 420, 520][k]; o.y = rift(o.x, o.z) + o.L * 0.07; o.yaw = Math.PI; } else this.place(o, k < 2 ? 420 : 900); return o; });
  }
  private place(o: Other, far: number): void { const a = this.rand() * 6.28; o.x = clamp(this.me.x + Math.sin(a) * far, LAND.west + 200, LAND.east - 200); o.z = Math.max(shore(o.x) + 420, this.me.z + Math.cos(a) * far); o.y = -o.L * 0.1; o.yaw = this.rand() * 6.28; }
  /** The lives of the others. */
  private company(dt: number): void {
    const r = this.rand, m = this.me; for (const o of this.others) {
      o.timer -= dt; o.jaw = Math.max(0, o.jaw - dt * 3); const aim = (x: number, z: number, t: number) => { o.yaw = wrapAngle(o.yaw + clamp(wrapAngle(Math.atan2(x - o.x, z - o.z) - o.yaw) * 2, -t, t) * dt); }, go = (v: number, pitch: number) => { o.speed = damp(o.speed, v * o.L, 2.2, dt); o.pitch = damp(o.pitch, pitch, 2, dt); };
      if (o.mood === 'walk') { // In the storm they crawl for the shallows too, and hold on in every surge.
        const S = this.storm, held = !S || S.part !== 'still', end = o.z < shore(COVE.x) + 260; aim(COVE.x + 260 * (o.seed - 0.5), shore(COVE.x), 1); go(held || end ? 0 : 0.5 + 0.2 * o.seed, 0); o.x += Math.sin(o.yaw) * o.speed * dt; o.z += Math.cos(o.yaw) * o.speed * dt; for (const neighbour of this.others) giveRoom(o, neighbour, o.L * dt * 2);
        giveRoom(o, m); o.y = rift(o.x, o.z) + o.L * 0.07; continue; }
      if (Math.hypot(o.x - m.x, o.z - m.z) > 2300) { this.place(o, 1500); o.mood = 'air'; o.timer = 2; }
      const deep = rift(o.x, o.z) + o.L * 0.1; if (o.mood === 'air') { go(0.12, 0); if (o.timer < 0) { const s = this.shoals[Math.floor(r() * 4)]; o.mood = 'sink'; o.gx = s ? s.x : o.x + (r() - 0.5) * 700; o.gz = s ? s.z : Math.max(shore(o.x) + 350, o.z + (r() - 0.5) * 500); o.gy = s ? s.y + 20 : -240 - 200 * r(); o.timer = 26; } }
      else if (o.mood === 'sink' || o.mood === 'flee') { aim(o.gx, o.gz, 1.4); go(o.mood === 'flee' ? 2.1 : 1.15, o.y > Math.max(o.gy, deep) ? -0.6 : 0); if (o.timer < 0 || Math.hypot(o.gx - o.x, o.gz - o.z) < 90 + o.L) { o.mood = 'hunt'; o.timer = 7 + 5 * r(); } }
      else if (o.mood === 'hunt') { o.gx += Math.sin(this.clock * 0.9 + o.seed * 9) * 70 * dt; aim(o.gx, o.gz, 1.9); go(0.9 + 0.5 * Math.sin(this.clock * 1.7 + o.seed * 7), 0.25 * Math.sin(this.clock * 0.8 + o.seed * 5)); const f = o.jaw <= 0 && this.prey.find((p) => p.kind === 'fish' && p.gone <= 0 && Math.hypot(p.x - o.x, p.y - o.y, p.z - o.z) < o.L * 0.5); if (f && r() < dt * 0.8) { o.jaw = 1; f.gone = 14; } if (o.timer < 0) o.mood = 'rise'; }
      else { go(1.2, 0.85); if (o.y > -o.L * 0.14) { o.mood = 'air'; o.timer = 3 + 3 * r(); } }
      const flat = Math.cos(o.pitch) * o.speed * dt; o.x += Math.sin(o.yaw) * flat; o.z += Math.cos(o.yaw) * flat; o.y += Math.sin(o.pitch) * o.speed * dt; for (const neighbour of this.others) giveRoom(o, neighbour, o.L * dt * 2);
      giveRoom(o, this.hunter); giveRoom(o, m);
      if (inland(o.x, o.z) > -140) { o.z = damp(o.z, shore(o.x) + 150, 3, dt); o.gz = Math.max(o.gz, shore(o.x) + 500); } o.y = clamp(o.y, rift(o.x, o.z) + o.L * 0.1, -o.L * 0.1);
      // Nobody swims through the player.
      const dx = o.x - m.x, dz = o.z - m.z, dy = o.y - m.y, d = Math.hypot(dx, dy, dz), room = (o.L + m.L) * 0.34; if (d < room && d > 0.1) { const k = (1 - Math.exp(-4 * dt)) * (room - d) / d; o.x += dx * k; o.y += dy * k * 0.5; o.z += dz * k; }
    }
  }
  /** What there is to eat at its size. */
  private people(): void {
    const S = this.stage, r = this.rand; this.prey = []; this.shoals = []; if (S === 0) for (let i = 0; i < 16; i++) this.sow(i); else if (S < 3) { for (let k = 0; k < 4; k++) this.shoals.push(this.gather(k)); for (let i = 0; i < SHOALS; i++) { const s = this.shoals[i % 4]; this.prey.push({ kind: 'fish', x: s.x + (r() - 0.5) * 120, y: s.y + (r() - 0.5) * 60, z: s.z + (r() - 0.5) * 120, yaw: r() * 6.28, L: (S === 1 ? 7 : 12) * (0.85 + 0.3 * r()), gone: 0, seed: r(), speed: 20, shoal: i % 4, hop: 0 }); } }
  }
  private sow(i: number): void { const { rand: r, me: m } = this; let x = 0, z = 0; for (let k = 0; k < 30; k++) { x = clamp(m.x + (r() - 0.5) * 1500, LAND.west + 200, LAND.east - 200); z = shore(x) + 70 + r() * 380; if (rift(x, z) < -22 && rift(x, z) > -95 && Math.hypot(x - m.x, z - m.z) > 90) break; } this.prey[i] = { kind: 'shrimp', x, y: rift(x, z) + 1, z, yaw: r() * 6.28, L: 2.6 + 1.4 * r(), gone: 0, seed: r(), speed: 0, shoal: -1, hop: 0 }; }
  private gather(k: number): Shoal { const { rand: r, me: m, stage: S } = this, deep = S === 1 ? lerp(170, 330, r()) : lerp(330, 540, r()), x = clamp(m.x + [-650, 350, 1000, -150][k] + 300 * (r() - 0.5), LAND.west + 300, LAND.east - 300); let z = shore(x) + 300; while (rift(x, z) > -deep - 130) z += 30; return { x, y: -deep, z, yaw: r() * 6.28, deep, flee: 0, fx: 0, fz: 0, wide: S === 1 ? 70 : 100 }; }
  /** The nearest food, or a shoal that it can hunt. */
  target(): Prey | null { let best: Prey | null = null, d = Infinity; for (const p of this.prey) if (p.gone <= 0) { const q = this.reach(p); if (q < d) { d = q; best = p; } } return best; }

  update(dt: number, s: Stroke, playing: boolean): void { const go = playing && this.life.alive, still: Stroke = { x: 0, z: 0, up: false, down: false, run: false, bite: false }; this.clock += dt; this.life.update(dt); if (this.life.ready) { this.life.grow(); this.life.soft = 0; this.news.push('grown'); if (this.life.adult) { const l = this.life; this.begin(); l.soft = 0; this.news.push('grown'); } else this.people(); } this.me.L = this.life.length; this.wait -= dt; this.move(dt, go ? s : still, go); this.feed(dt, go && s.bite); this.company(dt); this.stalk(dt, go); if (this.storm) { this.blow(dt, go && s.down, go); const m = this.me; m.y = Math.max(m.y, rift(m.x, m.z) + m.L * 0.07); } }
  private move(dt: number, s: Stroke, go: boolean): void {
    const m = this.me, L = m.L, n = Math.min(1, Math.hypot(s.x, s.z)), ground = rift(m.x, m.z) + L * 0.07, low = m.y < ground + L * 0.06, grip = low && s.down, walk = low && (this.stones >= 5 || grip) && !s.up, cruise = L * (walk ? 0.85 : 1.55) * (s.run ? 1.65 : 1); m.floor = low;
    if (n > 0.1) { const w = Math.atan2(s.x, s.z), d = wrapAngle(w - m.yaw), v = clamp(d * 4, -3, 3); m.turn = damp(m.turn, v, 9, dt); } else m.turn = damp(m.turn, 0, 7, dt); m.yaw = wrapAngle(m.yaw + m.turn * dt); m.speed = damp(m.speed, n * cruise * (this.gulp > 0 ? 0 : 1), 3.2, dt);
    m.vx = damp(m.vx, Math.sin(m.yaw) * m.speed, 6, dt); m.vz = damp(m.vz, Math.cos(m.yaw) * m.speed, 6, dt); m.vy = damp(m.vy, s.down && low ? -L * 0.25 /* it holds on to the bed */ : this.drift(m.y) + (s.up ? L * 3.1 : 0) - (s.down ? L * 1.75 : 0), low && s.down ? 9 : 2.6, dt);
    m.x = clamp(m.x + m.vx * dt, LAND.west, LAND.east); m.z += m.vz * dt; const in_ = inland(m.x, m.z); if (in_ > -14) m.z = shore(m.x) + 14; m.z = Math.min(m.z, shore(m.x) + 6500); m.y += m.vy * dt; roundTrunks(m, L * 0.05); const bed = rift(m.x, m.z) + L * 0.07, top = -L * 0.08; if (m.y < bed) { m.y = bed; m.vy = Math.max(0, m.vy); } if (m.y > top) { m.y = Math.max(bed, top); m.vy = Math.min(0, m.vy); }
    m.pitch = damp(m.pitch, low && m.vy <= 0 ? 0 : clamp(Math.atan2(m.vy, Math.max(m.speed, L * 0.5)), -1.15, 1.15), 4, dt); m.noise = damp(m.noise, go ? clamp((walk || this.drift(m.y) < -L * 0.25 ? 0.12 : 0.3) * n + (s.run ? 0.5 * n : 0) + (s.up || (s.down && !low) ? 0.45 : 0)) : 0, 7, dt);
    // Breath.
    const up = m.y > -L * 0.16; if (up) { if (this.warned) this.news.push('breath'); m.breath = Math.min(1, m.breath + dt / 1.1); this.warned = false; } else if (go) { m.breath -= (dt / this.lung) * (0.7 + 0.6 * m.noise); if (m.breath < 0.34 && !this.warned) { this.warned = true; this.news.push('low'); } if (m.breath <= 0) { m.breath = 0; this.life.die(); this.news.push('drowned'); } }
    if (!this.storm && m.y < LINE && m.vy < 0 && m.y - m.vy * dt >= LINE) this.news.push('dark');
    // A pebble goes down in one gulp, and stays.
    if (s.down && low && this.bed && !this.storm && go) { if (this.stage === 0) { if (this.wait < 0) { this.wait = 6; this.news.push('small'); } } else if (this.stones >= FULL) { if (this.wait < 0) { this.wait = 6; this.news.push('full'); } } else if ((this.gulp += dt) > 0.75) { this.gulp = 0; this.stones++; this.news.push('stone'); } } else this.gulp = 0;
  }
  private feed(dt: number, bite: boolean): void {
    const { me: m, life, rand: r } = this, near = this.target(); for (const s of this.shoals) {
      const d = Math.hypot(s.x - m.x, s.y - m.y, s.z - m.z), hear = (this.stage === 1 ? 140 : 300) * m.noise * mode.sight; if (s.flee > 0) { s.flee -= dt; s.x += s.fx * 190 * dt; s.z += s.fz * 190 * dt; } else { s.yaw += Math.sin(this.clock * 0.3 + s.deep) * 0.25 * dt; s.x += Math.sin(s.yaw) * 20 * dt; s.z += Math.cos(s.yaw) * 20 * dt; if (d < hear + 40 && hear > 60 && life.alive) { const a = Math.atan2(s.x - m.x, s.z - m.z) + (r() - 0.5); s.flee = 1.3; s.fx = Math.sin(a); s.fz = Math.cos(a); s.yaw = a; this.news.push('scared'); } }
      s.x = clamp(s.x, LAND.west + 200, LAND.east - 200); if (rift(s.x, s.z) > -s.deep - 90) { s.z += 120 * dt; s.yaw = damp(s.yaw, 0, 2, dt); } else if (s.z > shore(s.x) + 4200) { s.z -= 120 * dt; s.yaw = Math.PI; } s.y = damp(s.y, -s.deep + 12 * Math.sin(this.clock * 0.5 + s.deep), 1, dt);
    }
    this.prey.forEach((p, i) => {
      if (p.gone > 0) { if ((p.gone -= dt) <= 0) { if (p.kind === 'shrimp') this.sow(i); else { const s = this.shoals[p.shoal]; p.x = s.x - s.fx * 50; p.y = s.y; p.z = s.z - s.fz * 50; p.gone = 0; } } return; }
      if (p.kind === 'shrimp') { const d = Math.hypot(p.x - m.x, p.y - m.y, p.z - m.z); if (p.hop > 0) { p.hop -= dt; p.x -= Math.sin(p.yaw) * 46 * dt; p.z -= Math.cos(p.yaw) * 46 * dt; if (inland(p.x, p.z) > -40) p.z = shore(p.x) + 40; } else if (d < 46 && m.noise > 0.82) { p.yaw = Math.atan2(m.x - p.x, m.z - p.z) + (r() - 0.5); p.hop = 0.6; this.news.push('scared'); } p.y = damp(p.y, rift(p.x, p.z) + 1 + (p.hop > 0 ? 7 : 0), 8, dt); return; }
      const s = this.shoals[p.shoal], a = p.seed * 6.283 + this.clock * (0.25 + 0.2 * p.seed), R = s.wide * (0.35 + 0.65 * ((p.seed * 7.7) % 1)), tx = s.x + Math.sin(a) * R, tz = s.z + Math.cos(a) * R, ty = s.y + (((p.seed * 13.3) % 1) - 0.5) * s.wide * 0.8, dx = tx - p.x, dz = tz - p.z, v = s.flee > 0 ? 210 : clamp(Math.hypot(dx, dz) * 0.8, 8, 55), dart = this.reach(p) < m.L * 0.2 && m.noise > 0.4 ? 1.6 : 1; p.speed = damp(p.speed, v * dart, 5, dt); p.yaw = wrapAngle(p.yaw + clamp(wrapAngle(Math.atan2(dx, dz) - p.yaw) * 5, -6, 6) * dt); p.x += Math.sin(p.yaw) * p.speed * dt; p.z += Math.cos(p.yaw) * p.speed * dt; p.y = damp(p.y, ty, 1.4, dt);
    });
    if (!bite || life.adult) return; if (near && this.reach(near) < this.span) { near.gone = near.kind === 'shrimp' ? 9 : 22; this.news.push('ate'); life.eat(); } else this.news.push('missed');
  }
  private stalk(dt: number, go: boolean): void {
    const q = this.hunter, m = this.me, d = Math.hypot(q.x - m.x, q.y - m.y, q.z - m.z); q.off -= dt; q.timer -= dt; q.jaw = Math.max(0, q.jaw - dt * 2); const aim = (x: number, z: number, v: number, t = 1.6) => { q.yaw = wrapAngle(q.yaw + clamp(wrapAngle(Math.atan2(x - q.x, z - q.z) - q.yaw) * 2.4, -t, t) * dt); q.speed = damp(q.speed, v, 2.5, dt); }, leave = () => { q.mood = 'away'; q.timer = 9; q.off = 16 * mode.warn; this.prize = this.others.filter((o) => o.mood !== 'walk').sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z))[0] ?? null; const a = Math.atan2(q.x - m.x, q.z - m.z); q.goal = { x: q.x + Math.sin(a) * 1500, z: shore(q.x + Math.sin(a) * 1500) + 900 }; };
    if (this.storm) { q.speed = 0; q.x = 1e5; return; }
    if (q.mood === 'roam' || q.mood === 'away') { const o = q.mood === 'away' ? this.prize : null; if (o) { q.goal = { x: o.x, z: o.z }; if (o.mood !== 'flee' && Math.hypot(o.x - q.x, o.z - q.z) < 420) { o.mood = 'flee'; o.timer = 7; const a = Math.atan2(o.x - q.x, o.z - q.z); o.gx = o.x + Math.sin(a) * 900; o.gz = Math.max(shore(o.gx) + 1900, o.z + Math.cos(a) * 900); o.gy = LINE - 60; } } aim(q.goal.x, q.goal.z, o ? 130 : 46); if (q.timer < 0 || Math.hypot(q.goal.x - q.x, q.goal.z - q.z) < 150) { q.mood = 'roam'; q.timer = 14; const x = clamp(m.x + (this.rand() - 0.5) * 2200, LAND.west + 300, LAND.east - 300); q.goal = { x, z: shore(x) + 500 + 900 * this.rand() }; } if (go && !this.calm && q.off < 0 && !this.hidden && d < (200 + 420 * m.noise) * mode.sight) { q.mood = 'chase'; q.timer = 12; this.news.push('seen'); } q.y = damp(q.y, -130, 0.6, dt); }
    else if (q.mood === 'chase') { aim(m.x, m.z, Math.min(165, 95 + m.L * 0.9), 2); q.y += clamp(m.y - q.y, -70, 70) * dt; if (this.hidden || !go || q.timer < 0 || q.y < LINE) { this.news.push('lost'); leave(); } else if (d < m.L * 0.5 + q.L * 0.62) { q.mood = 'aim'; q.timer = 0.75 * mode.warn; this.news.push('aims'); } }
    else if (q.mood === 'aim') { aim(m.x, m.z, 60, 3); q.jaw = 0.8; q.y += clamp(m.y - q.y, -70, 70) * dt; if (q.timer < 0) { q.mood = 'rush'; q.timer = 0.45; } }
    else { q.jaw = 1; q.speed = damp(q.speed, 330, 9, dt); const h = { x: q.x + Math.sin(q.yaw) * q.L * 0.45, z: q.z + Math.cos(q.yaw) * q.L * 0.45 }; if (go && Math.hypot(h.x - m.x, h.z - m.z, q.y - m.y) < q.L * 0.15 + m.L * 0.22) { q.timer = -1; const hit = this.stage ? this.life.bite() : (this.life.die(), 'dead'); if (hit !== 'safe') this.news.push(hit === 'dead' ? 'dead' : 'bitten'); leave(); } else if (q.timer < 0) leave(); }
    q.x += Math.sin(q.yaw) * q.speed * dt; q.z += Math.cos(q.yaw) * q.speed * dt; giveRoom(q, m); q.y = clamp(q.y, rift(q.x, q.z) + 24, -14); if (rift(q.x, q.z) > -60) { q.z = shore(q.x) + Math.max(-inland(q.x, q.z), 0) + 60 * dt; }
  }
  /** The last dive. Cold, muddy water has come down in the storm and turns the lake over: foul water rises, and the surf runs through the cove again and again. */
  private blow(dt: number, grip: boolean, go: boolean): void {
    const S = this.storm!, m = this.me; S.time += dt; S.left -= dt; if (S.left < 0) { if (S.part === 'still') { S.part = 'warn'; S.left = 1.3 * mode.warn; this.news.push('warn'); } else if (S.part === 'warn') { S.part = 'surge'; S.left = 1.9; S.thrown = false; this.news.push('surge'); } else { S.part = 'still'; S.left = 5 + this.rand(); if (!S.thrown && go) this.news.push('held'); } }
    if (!go) return; if (S.part === 'surge') { if (m.y > -m.L * 0.5) { if (!S.thrown) { S.thrown = true; if (this.life.wound > 0) { this.life.die(); this.news.push('dead'); } else { this.life.wound = 1; this.news.push('battered'); } } } else if (!(m.floor && grip)) { if (!S.thrown) { S.thrown = true; m.breath = Math.max(0.05, m.breath - 0.08); this.news.push('thrown'); } } if (S.thrown) { m.z = Math.min(m.z + 210 * dt * Math.min(1, S.left), CLEAR[0].z + 250); } }
    const clear = CLEAR.some((c) => Math.hypot(c.x - m.x, c.z - m.z) < c.r) || m.y > -60, was = this.sting; this.sting = clamp(this.sting + (clear ? -dt / 2.6 : dt / (17 * mode.warn))); if (was < 0.5 && this.sting >= 0.5) this.news.push('foul'); if (clear && was > 0.25 && this.sting <= 0.25) this.news.push('clear'); if (this.sting >= 1) { this.life.die(); this.news.push('stung'); }
    if (rift(m.x, m.z) > -75 && !this.life.legacy) { this.life.legacy = 1; this.news.push('done'); }
  }
}
