import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import { near, type Spot } from './basin.ts';
import { running, STILL, walking, type Wish } from './dimetrodon.ts';
import { bounded, half, inland, karoo, LOW, middle, solid, STANDS, sunken, TREES, TRUNK, type Bed } from './karoo.ts';
import type { Life, Stage } from './life.ts';
import { mode } from './mode.ts';
import { Ford, Siege, Standoff } from './lystrosaurus-foes.ts';
import { Valley, type Scent, type Walker } from './valley.ts';

/**
 * The life of Lystrosaurus, which goes on where the others end: three of a line, thousands of years apart, and a last night. The first is small and never far from a hole. The second digs for roots in the heat of a bare plain,
 * and stands its ground. The third lives beside the wide, sandy river that came after, and has to cross it for every meal. No graphics here.
 */
export const LYSTROSAURUS_STAGES: Stage[] = [{ name: 'Young', length: 52, food: 10 }, { name: 'Its descendant', length: 98, food: 5 }, { name: 'Long after', length: 78, food: 5 }, { name: 'The one that goes on', length: 84, food: 0 }];
/** How high the water stands in the wide river of the third one, and how far a flood lifts it. */ export const BROAD = -9, SPATE = 46;
/** Something to eat: a green shoot, a root under the ground, or a cushion of low plants beside the river. `dug` is how far it is laid bare, `left` how much is there. */
export interface Bite extends Spot { dug: number; left: number; rest: number; yaw: number; size: number }
/** A way into the ground. Each leads to one other. */ export interface Hole extends Spot { to: number; yaw: number }
export type Word = 'watch' | 'hole' | 'sniffs' | 'through' | 'eats' | 'caught' | 'seen' | 'aims' | 'miss' | 'lost' | 'hurt' | 'dead' | 'grown' | 'hot' | 'cool' | 'bare' | 'comes' | 'circles' | 'lunges' | 'struck' | 'gone' | 'flood' | 'falls' | 'swept' | 'lurks' | 'surge' | 'snapped' | 'busy' | 'feints' | 'dash' | 'taken' | 'held' | 'night' | 'over';

const open = (x: number, z: number, r: number): boolean => sunken(x, z) < 4 && Math.hypot(x - TRUNK.x, z - TRUNK.z) > 420 && TREES.every((t) => Math.hypot(t.x - x, t.z - z) > r + 30) && STANDS.every((s) => Math.hypot(s.x - x, s.z - z) > s.r + r * 0.5);
/** The place in the strip of trees where the small one lives. */ export const HAMLET: Spot = { x: middle(1500) + half(1500) + 430, z: 1500 };
/** The holes round it, in pairs: 0 leads to 1, 2 to 3, and 4 to 5. */
export const HOLES: Hole[] = (() => {
  const out: Hole[] = []; for (let i = 0; i < 6; i++) { const a = [0.3, 1.5, 2.6, 3.7, 4.6, 5.7][i], d = [300, 330, 290, 340, 300, 320][i]; let best: Spot = HAMLET, least = 1e9; for (let k = 0; k < 120; k++) { const b = k * 2.4, e = 15 * Math.sqrt(k), x = HAMLET.x + Math.sin(a) * d + Math.sin(b) * e, z = HAMLET.z + Math.cos(a) * d + Math.cos(b) * e; if (!open(x, z, 46) || out.some((h) => near(h, { x, z }) < 200)) continue; if (e < least) { least = e; best = { x, z }; } } out.push({ ...best, to: i ^ 1, yaw: Math.atan2(HAMLET.x - best.x, HAMLET.z - best.z) }); } return out;
})();
/** The burrow of the last night: on a rise of the plain, with its mouth towards the river. */
export const HOME: Spot & { yaw: number } = (() => { let best = { x: middle(-1900) + half(-1900) + 1000, z: -1900 }, least = 1e9; for (let i = 0; i < 400; i++) { const a = i * 2.4, d = 24 * Math.sqrt(i), x = middle(-1900) + half(-1900) + 900 + Math.sin(a) * d, z = -1900 + Math.cos(a) * d; if (!open(x, z, 200)) continue; let lo = 1e9, hi = -1e9; for (let k = 0; k < 16; k++) { const y = karoo(x + Math.sin(k * 1.9) * (k * 18), z + Math.cos(k * 1.9) * (k * 18)); lo = Math.min(lo, y); hi = Math.max(hi, y); } const bad = hi - lo + d * 0.02; if (bad < least) { least = bad; best = { x, z }; } } return { ...best, yaw: -Math.PI / 2 }; })();

export class Lystrosaurus {
  readonly kind = 'lystrosaurus'; readonly valley: Valley; readonly life: Life; readonly bed: Bed; readonly news: Word[] = []; readonly me = { x: 0, y: 0, z: 0, yaw: 0, L: 52, speed: 0, turn: 0, stamina: 1, running: false, snap: 0, low: 0, back: false, depth: 0 }; hidden = false; calm = false;
  readonly sky = { dust: 0, dusk: 0, dark: 0, moon: 0 }; /** What there is to eat now. */ food: Bite[] = []; /** The hole that the player is in, and how far it has gone on to the other one: 0 to 1. */ hole = -1; passage = 0; /** How hot it is: 0 to 1. */ heat = 0; /** Shade, mud or a gully cools it. */ shaded = false; digging = 0; readonly duel: Standoff; readonly ford: Ford; readonly siege: Siege; private rand: () => number; private watch = 0; private air = 0; private beat = 0; private hot = false; private duelled = 0; private sniffed = false; /** How long the herd is in the time before. Nearly all that is found from later is smaller. */ private sizes: number[] | null = null;
  constructor(life: Life, bed: Bed = karoo, seed = 1) { this.life = life; this.bed = bed; this.valley = new Valley(bed, seed + 40); this.rand = rng(177 + seed); this.duel = new Standoff(this.valley, bed, this.rand); this.ford = new Ford(this.valley, bed, this.rand); this.siege = new Siege(this.valley, bed, this.rand); }
  get stage(): number { return this.life.stage; }
  get mouth(): Spot { const m = this.me; return { x: m.x + Math.sin(m.yaw) * m.L * 0.46, z: m.z + Math.cos(m.yaw) * m.L * 0.46 }; }
  get tall(): number { return this.me.L * lerp(0.34, 0.24, this.me.low); }

  begin(): void { this.life.restart(); this.news.length = 0; this.settle(); }
  /** Sets the valley up for the time in which this one lives. */
  private settle(): void {
    const V = this.valley, S = this.stage, { me } = this; this.hole = -1; this.passage = this.heat = this.digging = this.watch = 0; this.hot = false; this.food = []; this.duel.end(); this.ford.end(); this.siege.end(); this.sizes ??= V.herd.map((w) => w.L); V.herd.forEach((w, i) => { w.L = this.sizes![i] * (S > 1 ? 0.62 : 1); }); V.led = V.rival = V.counted = false; V.blow = null; V.reset(); V.level = S < 2 ? LOW : S === 2 ? BROAD : LOW; V.giant.body.gone = V.dapto.gone = S ? 1e9 : 0; V.mosch.body.gone = S === 2 ? 1e9 : 0; V.mosch.brisk = S ? 0.34 : 0.8; V.mosch.keen = S ? 1 : 1.6; let at: Spot & { yaw: number };
    const pin = (i: number, p: Spot, apart = 190) => { const g = V.groups[i]; g.at = { ...p }; g.goal = { ...p }; g.timer = 1e9; g.alarm = 0; for (const w of V.herd) if (w.group === i) { const a = w.seed * 20; w.x = p.x + Math.sin(a) * apart; w.z = p.z + Math.cos(a) * apart; w.goal = { x: w.x, z: w.z }; solid(w, w.L * 0.16); w.y = this.bed(w.x, w.z); } }; V.groups.forEach((g, i) => { g.timer = 8 + 7 * i; });
    if (S === 0) {
      pin(1, HAMLET); V.mosch.way = [[560, -420], [60, -60], [-120, 420], [-60, 1500], [760, 1300], [330, 300], [-40, -80], [180, -560], [500, -1600], [1400, -900]].map(([x, z]) => ({ x: HAMLET.x + x, z: HAMLET.z + z })); Object.assign(V.mosch.body, { x: HAMLET.x + 1350, z: HAMLET.z - 800 }); V.mosch.off = 7 * mode.peace; for (let i = 0; i < 9; i++) this.sprout(true); const h = HOLES[0]; const out = { x: h.x + Math.sin(h.yaw) * 60, z: h.z + Math.cos(h.yaw) * 60 }, first = [...this.food].sort((a, b) => near(a, out) - near(b, out))[0]; /* It starts facing its first meal. */ at = { ...out, yaw: first ? Math.atan2(first.x - out.x, first.z - out.z) : h.yaw };
    } else if (S === 1) { const z = -700, x = middle(z) - half(z) - 1150; at = { x, z, yaw: -1.2 }; pin(2, { x: x - 620, z: z + 300 }, 210); for (let i = 0; i < 6; i++) this.root(at, i); this.duelled = 22 * mode.peace; V.mosch.off = 1e9; } else if (S === 2) { const z = -300, s = 1; at = { x: middle(z) + s * (half(z) + 150), z, yaw: -s * 1.5 }; this.ford.begin(at); pin(1, { x: middle(z + 420) + (half(z + 420) + 190), z: z + 420 }, 150); this.cushion(at); }
    else { this.siege.begin(HOME); at = this.siege.post; V.groups.forEach((g, i) => { if (near(g.at, HOME) < 900) pin(i, { x: HOME.x + 200, z: HOME.z + 1900 }); }); }
    Object.assign(me, { ...at, y: this.bed(at.x, at.z), L: this.life.now.length, speed: 0, turn: 0, stamina: 1, running: false, snap: 0, low: 0, back: false });
  }
  /** A green shoot comes up, a run away from any hole. */
  private sprout(now = false): void { for (let i = 0; i < 40; i++) { const a = this.rand() * 6.28, d = 90 + 430 * Math.sqrt(this.rand()), x = HAMLET.x + Math.sin(a) * d, z = HAMLET.z + Math.cos(a) * d; if (!open(x, z, 24) || inland(x, z) < 30 || HOLES.some((h) => near(h, { x, z }) < 95) || this.food.some((f) => near(f, { x, z }) < 110)) continue; this.food.push({ x, z, dug: 1, left: 1, rest: now ? 1 : 0, yaw: a * 3, size: 20 + 9 * this.rand() }); return; } }
  /** A root under a dry tuft on the plain, the next one not far from the last. */
  private root(from: Spot, i = 0): void { for (let k = 0; k < 60; k++) { const a = i * 1.05 + this.rand() * 0.8 + k, d = 260 + 420 * this.rand(), x = from.x + Math.sin(a) * d, z = from.z + Math.cos(a) * d, off = inland(x, z); if (off < 700 || off > 2100 || sunken(x, z) > 2 || Math.abs(z) > 3600 || this.food.some((f) => near(f, { x, z }) < 300)) continue; this.food.push({ x, z, dug: 0, left: 1, rest: 1, yaw: a, size: 44 + 14 * this.rand() }); return; } }
  /** Green cushions on the other side of the water. */
  private cushion(from: Spot): void { const s = -(Math.sign(from.x - middle(from.z)) || 1); this.food = this.food.filter((f) => f.left > 0 && near(f, from) < 1500 && s * (f.x - middle(f.z)) > 0); let n = this.food.length; for (let k = 0; k < 400 && n < 2; k++) { const wide = 1150 + k * 8, z = clamp(from.z + (this.rand() - 0.5) * wide, -3300, 3300), x = middle(z) + s * (half(z) + 40 + (130 + k) * this.rand()); if (this.bed(x, z) < 42 || sunken(x, z) > 3 || STANDS.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 70) || this.food.some((f) => near(f, { x, z }) < 260) || (n && near(this.food[this.food.length - 1], { x, z }) > 620)) continue; n++; this.food.push({ x, z, dug: 1, left: 1, rest: 1, yaw: this.rand() * 6, size: 34 + 10 * this.rand() }); } }

  update(dt: number, h: Wish, playing = true): void {
    const { me, life, valley: V } = this, S = this.stage; V.calm = this.calm; me.L = life.length; if (playing) life.update(dt); const alive = life.alive && playing, k = alive ? h : STILL; this.walk(dt, k); this.hidden = this.hole >= 0;
    const seen: Scent = { x: me.x, y: me.y, z: me.z, yaw: me.yaw, L: me.L, speed: me.speed, hidden: this.hidden, safe: !life.alive || life.grace > 0 || !playing, crouch: me.low, tall: this.tall }; V.update(dt, seen, S === 0 ? { mosch: true, swift: 245 } : {}); this.weather(dt); if (!alive) return;
    if (S === 0) this.village(dt); for (const t of V.told) { const [who, what] = t.split(':'); if (who !== 'mosch' || S !== 0) continue; if (what === 'bite') this.wound(); else this.news.push(what as Word); }
    if (S < 3) this.eat(dt, k); if (S === 1) this.plain(dt, k, seen); if (S === 2) { const w = this.ford.update(dt, seen, life.grace > 0 || this.calm); for (const n of this.ford.news.splice(0)) this.news.push(n); if (w) this.wound(); }
    if (S === 3 && !life.legacy) { const r = this.siege.update(dt, seen, this.calm); for (const n of this.siege.news.splice(0)) this.news.push(n); if (r === 'bite') this.wound(); if (r === 'lost') { life.die(); this.news.push('dead'); } if (r === 'won') { life.eat(); life.legacy = 1; this.news.push('over'); } }
    if (!life.adult && life.grow()) { this.news.push('grown'); this.settle(); life.grace = Math.max(life.grace, 5); life.wound = 0; }
  }
  private wound(): void { const b = this.life.bite(); if (b === 'safe') return; this.news.push(b as Word); this.me.speed = 0; }

  private walk(dt: number, h: Wish): void {
    const { me } = this, L = me.L, D = (me.depth = this.valley.depth(me.x, me.z)), hard = Math.min(1, Math.hypot(h.x, h.z)); me.snap = Math.max(0, me.snap - dt); me.back = false;
    if (this.hole >= 0) return this.below(dt, h, hard);
    if (this.stage === 0 && h.hold) { const i = HOLES.findIndex((o) => near(o, me) < L * 1.15); if (i >= 0) { this.hole = i; this.passage = 0; this.beat = 0.45; me.speed = 0; this.news.push('hole'); return; } }
    const S = this.stage, brace = h.hold && (S === 1 ? this.duel.on : S === 3), dig = S === 1 && h.hold && !brace && !!this.under, want = hard > 0.1 ? Math.atan2(h.x, h.z) : me.yaw, need = wrapAngle(want - me.yaw); this.digging = damp(this.digging, dig ? 1 : 0, 8, dt); me.low = damp(me.low, brace ? 0.6 : 0, 8, dt);
    const run = (me.running = h.run && hard > 0.1 && !brace && !dig && me.stamina > (me.running ? 0 : 0.25)); me.stamina = clamp(me.stamina + dt * (run ? -1 / (S ? 4.6 : 5.2) : 1 / (S ? 5.5 : 3.6))); const wade = lerp(1, 0.55, smooth(L * 0.06, L * 0.26, D)), slow = this.heat > 0.8 ? 0.7 : 1, full = brace || dig ? 0 : L * (run ? running(L) * 1.16 : walking(L)) * wade * slow, rate = brace ? 4.6 : lerp(4.6, 3.2, smooth(50, 110, L));
    me.turn = damp(me.turn, hard > 0.1 && !dig ? clamp(need * (brace ? 8 : 5), -rate, rate) : 0, 11, dt); me.yaw = wrapAngle(me.yaw + me.turn * dt); me.speed = damp(me.speed, full * hard * (Math.abs(need) > 1.5 ? 0.4 : 1), run ? 5 : 8, dt); me.x += Math.sin(me.yaw) * me.speed * dt; me.z += Math.cos(me.yaw) * me.speed * dt;
    solid(me, L * 0.13); for (const o of [this.valley.giant.body, this.valley.mosch.body, this.valley.dapto, ...this.valley.herd]) { if (o.gone > 0) continue; const d = near(me, o), room = o.L * (o.harm >= 1 ? 0.08 : 0.14) + L * 0.13; if (d < room && d > 1) { me.x += ((me.x - o.x) / d) * (room - d); me.z += ((me.z - o.z) / d) * (room - d); } } if (S === 3 && !this.life.legacy) this.siege.keep(me); bounded(me); me.y = this.bed(me.x, me.z);
  }
  /** Under the ground: it waits, or goes on to the other way out. */
  private below(dt: number, h: Wish, hard: number): void {
    const { me } = this, a = HOLES[this.hole], b = HOLES[a.to], along_ = hard > 0.3 ? Math.cos(Math.atan2(h.x, h.z) - Math.atan2(b.x - a.x, b.z - a.z)) * hard : 0; this.beat = Math.max(0, this.beat - dt); const was = this.passage; if (this.beat <= 0) this.passage = clamp(this.passage + (along_ > 0.25 ? 1 : along_ < -0.25 ? -1 : 0) * dt / 1.5); if (was < 1 && this.passage >= 1) { this.hole = a.to; this.passage = 0; this.beat = 0.4; this.news.push('through'); }
    const c = HOLES[this.hole], d = HOLES[c.to]; me.x = lerp(c.x, d.x, this.passage); me.z = lerp(c.z, d.z, this.passage); me.y = this.bed(me.x, me.z); me.speed = 0; me.turn = 0; if (hard > 0.3) me.yaw = Math.atan2(h.x, h.z); me.stamina = Math.min(1, me.stamina + dt / 2.5); if (h.bite && this.beat <= 0) { const c = this.passage > 0.5 ? d : HOLES[this.hole]; this.hole = -1; me.snap = 0.4; me.yaw = c.yaw; me.x = c.x + Math.sin(c.yaw) * 48; me.z = c.z + Math.cos(c.yaw) * 48; }
  }
  /** What it would dig at: a root that is still covered, right under its forefeet. */
  get under(): Bite | null { const m = this.mouth; return this.food.find((f) => f.left > 0 && f.dug < 1 && (near(f, m) < this.me.L * 0.5 || near(f, this.me) < this.me.L * 0.45)) ?? null; }
  /** What it would bite. */ get at(): Bite | null { const m = this.mouth; return this.food.filter((f) => f.left > 0 && f.dug >= 1 && f.rest > 0.6 && near(f, m) < this.me.L * 0.42 + 8).sort((a, b) => near(a, m) - near(b, m))[0] ?? null; }
  private eat(dt: number, h: Wish): void {
    const { me, life } = this; for (const f of this.food) f.rest = Math.min(1, f.rest + dt / 6); if (!h.bite || me.snap > 0 || this.hole >= 0) return; me.snap = 0.42; const f = this.at; if (!f || me.speed > me.L * 0.9) return; f.left -= this.stage === 2 ? 0.34 : 0.26; this.news.push('eats'); if (f.left > 0) return; life.eat(); this.news.push('caught'); this.food = this.food.filter((o) => o !== f); if (this.stage === 0) this.sprout(); else if (this.stage === 1) this.root(me, this.rand() * 6); else if (!this.food.length) this.cushion(me);
  }
  /** The small one and its neighbours. The grown ones see a hunter long before it does. */
  private village(dt: number): void {
    if (!this.valley.mosch.after) this.sniffed = false;
    const V = this.valley, b = V.mosch.body, d = near(b, HAMLET); this.watch = Math.max(0, this.watch - dt); while (this.food.length < 8) this.sprout(); if (d < 980 && this.watch <= 0 && b.mood !== 'eat' && V.mosch.off < 3) { this.watch = 16; this.news.push('watch'); for (const w of V.herd) if (w.group === 1 && w.harm < 1) { w.mood = 'stare'; w.wary = 0.9; w.look = clamp(wrapAngle(Math.atan2(b.x - w.x, b.z - w.z) - w.yaw), -1, 1); } }
    const g = V.groups[1]; if (near(g.at, HAMLET) > 60 && !g.alarm) { g.goal = { ...HAMLET }; g.timer = 30; } if (this.hole >= 0 && V.mosch.after) { const q = HOLES[this.hole]; if (near(b, q) < 260 && V.mosch.mood === 'search' && this.beat <= 0) { this.beat = 0; if (V.mosch.timer < 1.2 && !this.sniffed) { V.mosch.timer += 3; this.sniffed = true; this.news.push('sniffs'); } } }
  }
  /** Heat, roots and a hunter on the bare plain. */
  private plain(dt: number, h: Wish, seen: Scent): void {
    const { me, duel: U, life } = this, tree = TREES.some((t) => t.kind !== 'young' && Math.hypot(t.x - me.x, t.z - me.z) < 130), cool = (this.shaded = tree || sunken(me.x, me.z) > 30 || me.depth > 3 || (near(me, TRUNK) < 260)), f = this.under; if (this.digging > 0.5 && f) { f.dug = Math.min(1, f.dug + dt / 3.4); if (f.dug >= 1) this.news.push('bare'); }
    this.heat = clamp(this.heat + dt * (cool ? -0.16 : 0.0125 + 0.034 * this.digging + 0.014 * (me.running ? 1 : 0)) * (cool ? 1 : 2 - mode.peace * 0.9)); if (this.heat > 0.72 && !this.hot) { this.hot = true; this.news.push('hot'); } if (this.heat < 0.3 && this.hot) { this.hot = false; this.news.push('cool'); } if (this.heat >= 1) { this.heat = 0.62; this.wound(); }
    if (!U.on) { this.duelled -= dt; if (this.duelled <= 0 && !this.calm && life.grace <= 0) { U.begin(seen); this.news.push('comes'); } } else { const r = U.update(dt, seen, h.hold); for (const n of U.news.splice(0)) this.news.push(n); if (r === 'bite') this.wound(); if (!U.on) this.duelled = (38 + 14 * this.rand()) * mode.peace; }
  }
  private weather(dt: number): void { const s = this.sky, S = this.stage; this.air += dt; const D = S === 1 ? 0.12 + 0.1 * Math.sin(this.air / 5) : S === 3 ? 0.16 + 0.3 * this.siege.part : 0; s.dust = damp(s.dust, D, 0.8, dt); this.valley.dust = s.dust; const n = S === 3 ? (this.life.legacy ? 1 : this.siege.part) : 0; s.dusk = S === 3 ? Math.max(smooth(0.4, 0, n) * 0.9, smooth(0.85, 1, n) * 0.85) : S === 2 ? 0.28 : 0; s.dark = S === 3 ? smooth(0, 0.35, n) * smooth(1, 0.85, n) * 0.1 : 0; s.moon = S === 3 ? smooth(0.15, 0.4, n) * smooth(1, 0.85, n) * 0.84 : 0; }
  /** What the arrow points to. */
  target(): Spot | null {
    const { me, life } = this; if (life.adult || this.hole >= 0) return null; if (this.stage === 0 && this.valley.mosch.after) return [...HOLES].sort((a, b) => near(a, me) - near(b, me))[0]; if (this.stage === 1 && this.hot) { const t = TREES.filter((q) => q.kind !== 'young').sort((a, b) => near(a, me) - near(b, me))[0]; let best: Spot = t, least = near(t, me); for (let i = 0; i < 90; i++) { const a = i * 2.4, d = 90 * Math.sqrt(i), q = { x: me.x + Math.sin(a) * d, z: me.z + Math.cos(a) * d }; if (d < least && sunken(q.x, q.z) > 34) { least = d; best = q; } } return best; }
    return this.food.filter((f) => f.left > 0 && f.rest > 0.5).sort((a, b) => near(a, me) * (a.left < 1 || a.dug > 0.3 && this.stage === 1 ? 0.5 : 1) - near(b, me) * (b.left < 1 || b.dug > 0.3 && this.stage === 1 ? 0.5 : 1))[0] ?? null;
  }
}
export type { Walker };
