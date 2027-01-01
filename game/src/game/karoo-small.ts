import { clamp, damp, rng, smooth, wrapAngle } from '../core/noise.ts';
import { near, type Me, type Spot } from './basin.ts';
import { bounded, half, inland, middle, STANDS } from './karoo.ts';
import { Walker, type ValeId, type Valley } from './valley.ts';

/** Which of the small ones are about: before the great dying, when the plain is nearly empty, and after it. */
export type Time = 'before' | 'empty' | 'after';
/** An insect that sits, is startled, and flies a short way to sit down again. `up` is 0 on the ground and 1 in the middle of its flight. */
export interface Bug { x: number; z: number; yaw: number; up: number; from: Spot; to: Spot; air: number; long: number; rest: number; seed: number; gone: number }
const WHO: Record<Time, [ValeId, number, number][]> = { before: [['dicynodontoides', 64, 3], ['ictidosuchoides', 70, 2], ['karoocynodont', 104, 1]], empty: [['ictidosuchoides', 70, 1]], after: [['olivierosuchus', 54, 2]] };
const BUGS = 12, FLIGHT = 1.1;

/**
 * The small neighbours of the valley. They belong to nobody's hunt and change none of the rules: plant eaters that go from stand to stand, slim hunters that snap up insects along the river, and a
 * cynodont that digs and now and then chases one of them. All keep away from whatever is much larger. Lengths are cm and times are seconds. No graphics here.
 */
export class Smalls {
  readonly all: Walker[] = []; readonly bugs: Bug[] = []; time: Time | null = null; private readonly rand = rng(2611); private was: Spot = { x: 1e9, z: 0 }; private clock = 0; private tired = 20;
  /** `first` puts them where they begin: near enough to be met, and too far to be seen appearing. */
  private place(me: Me): void {
    this.all.length = this.bugs.length = 0; let n = 0; for (const [id, L, many] of WHO[this.time!]) { const at = this.spot(me, id, 900, 1700); for (let i = 0; i < many; i++) { const a = i * 2.3 + n, w = new Walker(id, L * (1 - 0.14 * i), { x: at.x + Math.sin(a) * 90 * i, z: at.z + Math.cos(a) * 90 * i }, n * 0.31 + 0.1); w.group = i; w.timer = 2 + 3 * i; this.all.push(w); n++; } }
    for (let i = 0; i < (this.time === 'empty' ? 4 : BUGS); i++) { const p = this.perch(me, 200, 900); this.bugs.push({ ...p, yaw: this.rand() * 6.28, up: 0, from: p, to: p, air: -1, long: 2.6 + 1.1 * this.rand(), rest: 3 + 9 * this.rand(), seed: this.rand() * 9, gone: 0 }); }
  }
  /** A place on land for one of this kind, between these distances from the player. */
  private spot(me: Me, id: ValeId, from: number, to: number): Spot {
    const by = (c: Spot) => { const d = near(c, me); return d > from && d < to; }; if (id !== 'ictidosuchoides' && id !== 'olivierosuchus') { const all = STANDS.filter((c) => (id === 'karoocynodont' || c.kind !== 'dry') && by(c)); if (all.length) { const c = all[Math.floor(this.rand() * all.length)], a = this.rand() * 6.28; const x = c.x + Math.sin(a) * (c.r + 30), z = c.z + Math.cos(a) * (c.r + 30), dry = 30 - inland(x, z); return { x: x + Math.max(0, dry) * (Math.sign(x - middle(z)) || 1), z }; } }
    for (let i = 0; i < 30; i++) { const z = clamp(me.z + (this.rand() - 0.5) * 2 * to, -4200, 4200), s = Math.sign(me.x - middle(z)) || 1, c = { x: middle(z) + s * (half(z) + 30 + 260 * this.rand()), z }; if (by(c)) return c; } const z = clamp(me.z + (me.z > 0 ? -1 : 1) * from, -4200, 4200); return { x: middle(z) + (half(z) + 120), z };
  }
  private perch(me: Me, from: number, to: number): Spot { for (let i = 0; i < 20; i++) { const a = this.rand() * 6.28, d = from + (to - from) * this.rand(), x = me.x + Math.sin(a) * d, z = me.z + Math.cos(a) * d; if (inland(x, z) > 10) return { x, z }; } return { x: middle(me.z) + half(me.z) + 120, z: me.z + from }; }

  update(dt: number, V: Valley, me: Me, hunter: boolean, time: Time): void {
    if (this.time !== time || near(me, this.was) > 500) { this.time = time; this.place(me); } this.was = { x: me.x, z: me.z }; if (dt <= 0) return; this.clock += dt; this.tired -= dt; const big = [V.giant.body, V.mosch.body, V.dapto].filter((b) => b.gone <= 0), bold = this.all.find((w) => w.id === 'karoocynodont');
    const stood = this.all.map((w) => ({ x: w.x, z: w.z }));
    for (const w of this.all) {
      w.ease(dt); w.timer -= dt; const go = (want: number, fast: number, rate?: number) => w.go(dt, V.bed, V.level, want, fast, rate), from = (o: Spot) => Math.atan2(w.x - o.x, w.z - o.z), to = (o: Spot) => Math.atan2(o.x - w.x, o.z - w.z);
      // Whoever is larger and close by is a reason to run. A plant eater has to come much closer than a hunter.
      const wide = (o: { L: number }, hunts: boolean) => (o.L > w.L * 1.15 ? (hunts ? 150 + o.L * 1.1 : 60 + o.L * 0.45) : o.L > w.L * 0.6 ? 90 : 0), scares: [Spot & { L: number }, number][] = [[me, me.hidden ? 0 : wide(me, hunter) * (me.speed < me.L * 0.25 ? 0.6 : 1)], ...big.map((b): [Spot & { L: number }, number] => [b, wide(b, b.id !== 'daptocephalus')])]; if (bold && bold.prey === w) scares.push([bold, 330]);
      const foe = scares.filter(([o, r]) => near(o, w) < r).sort((a, b) => near(a[0], w) - near(b[0], w))[0]; if (foe) { w.home = { x: foe[0].x, z: foe[0].z }; if (w.mood !== 'flee') { w.mood = 'flee'; w.prey = null; } w.timer = 1.6 + 0.7 * this.rand(); }
      if (w.mood === 'flee') { const m = middle(w.z), edge = smooth(2000, 2900, Math.abs(w.x - m)), end = smooth(3700, 4300, Math.abs(w.z)), a = from(w.home), want = Math.atan2(Math.sin(a) * (1 - edge) - Math.sign(w.x - m) * edge, Math.cos(a) * (1 - end) - Math.sign(w.z) * end) + 0.3 * Math.sin(w.seed * 30 + this.clock * 1.3); go(want, w.L * 4.1, 3.6); w.nod = 0.25; if (w.timer <= 0) { w.mood = 'look'; w.timer = 1.2 + this.rand(); } continue; }
      // It stops and looks back before it goes on.
      if (w.mood === 'look') { go(w.yaw + clamp(wrapAngle(to(w.home) - w.yaw), -0.6, 0.6) * 0.4, 0); w.nod = 0.45; w.look = clamp(wrapAngle(to(w.home) - w.yaw), -1, 1); if (w.timer <= 0) { w.mood = 'go'; w.goal = this.spot(me, w.id as ValeId, 450, 1300); } continue; }
      if (w.id === 'karoocynodont') {
        if (w.prey) { const p = w.prey, d = near(w, p); go(to(p), w.L * 2.7, 3); w.jaw = d < 130 ? 0.8 : 0; if (w.timer <= 0 || d < w.L * 0.5 || d > 900) { w.prey = null; w.timer = 4; w.mood = 'eat'; w.goal = { x: w.x, z: w.z }; } continue; }
        if (this.tired <= 0) { const p = this.all.find((o) => o.id === 'ictidosuchoides' && o.mood !== 'flee' && near(o, w) < 620); this.tired = p ? 45 : 3; if (p) { w.prey = p; w.timer = 4.5; continue; } }
      }
      const snaps = w.id === 'ictidosuchoides' || w.id === 'olivierosuchus'; if (snaps) { const b = this.bugs.filter((o) => o.gone <= 0 && near(o, w) < 300).sort((p, q) => near(p, w) - near(q, w))[0]; if (b && w.fed <= 0) { const d = near(b, w.mouth), quick = b.air >= 0; go(to(b), d < 110 ? w.L * (quick ? 3.2 : 2.2) : w.L * 0.5, 4); w.nod = d < 60 ? -0.5 : -0.15; w.jaw = d < 30 ? 1 : 0; if (d < 11 && b.up < 0.5) { b.gone = 12 + 10 * this.rand(); w.fed = 7 + 8 * this.rand(); w.jaw = 1; w.mood = 'eat'; w.timer = 2; w.goal = { x: w.x, z: w.z }; } continue; } w.fed -= dt; }
      const lead = this.all.find((o) => o.id === w.id && o.group === 0)!, goal = w === lead || snaps ? w.goal : near(w, lead) > 190 ? lead : w.goal, d = near(w, goal);
      if (w.mood !== 'eat' && d > 30 + (goal === lead ? 120 : 0)) { go(to(goal), w.L * (near(w, me) > 2400 ? 1.6 : snaps ? 1.05 : 0.62)); if (snaps && Math.sin(this.clock * 0.9 + w.seed * 20) > 0.72) { go(w.yaw, 0); w.look = 0.8 * Math.sin(this.clock * 1.7 + w.seed * 9); w.nod = 0.3; } continue; }
      if (w.mood !== 'eat') { w.mood = 'eat'; w.timer = (snaps ? 2 : 9) + (snaps ? 3 : 8) * this.rand(); } go(w.yaw + 0.15 * Math.sin(this.clock * 0.4 + w.seed * 7), 0); const up = Math.sin(this.clock * 0.6 + w.seed * 31) > (snaps ? 0.1 : 0.66); w.nod = damp(w.nod, up ? 0.35 : -0.7 + 0.12 * Math.sin(this.clock * 2.6 + w.seed * 9), 5, dt); if (up) w.look = 0.8 * Math.sin(this.clock * 1.1 + w.seed * 12); else w.jaw = snaps ? 0 : 0.25 + 0.25 * Math.sin(this.clock * 6 + w.seed * 5);
      if (w.timer <= 0) { w.mood = 'go'; w.goal = w === lead || snaps ? this.spot(me, w.id as ValeId, 300, 1300) : { x: lead.goal.x + 80 * Math.sin(w.seed * 20), z: lead.goal.z + 80 * Math.cos(w.seed * 20) }; }
    }
    // Nobody walks through anybody.
    const rest = [...this.all]; for (let i = 0; i < rest.length; i++) for (const o of [...rest.slice(i + 1), ...big, ...V.herd.filter((h) => h.gone <= 0 && h.harm < 1), { x: me.x, z: me.z, L: me.L } as Walker]) { const a = rest[i], d = near(a, o), room = (a.L + o.L) * 0.2; if (d < room && d > 0.1) { a.x += ((a.x - o.x) / d) * (room - d); a.z += ((a.z - o.z) / d) * (room - d); bounded(a); a.y = V.bed(a.x, a.z); } }
    // Water deeper than its legs stops it, and it turns back to the bank.
    this.all.forEach((w, i) => { const deep = (x: number, z: number) => V.level - V.bed(x, z); if (deep(w.x, w.z) > w.L * 0.24 && deep(w.x, w.z) > deep(stood[i].x, stood[i].z)) { w.x = stood[i].x; w.z = stood[i].z; w.y = V.bed(w.x, w.z); w.speed *= 0.5; w.goal = { x: middle(w.z) + Math.sign(w.x - middle(w.z)) * (half(w.z) + 160), z: w.z }; if (w.mood === 'flee') w.home = { x: middle(w.z), z: w.z }; } });
    for (const b of this.bugs) {
      if (b.gone > 0) { b.gone -= dt; if (b.gone <= 0) { const p = this.perch(me, 500, 900); Object.assign(b, p, { from: p, to: p, air: -1, up: 0 }); } continue; } b.rest -= dt; if (near(b, me) > 1300) { const p = this.perch(me, 600, 1000); Object.assign(b, p, { from: p, to: p, air: -1, up: 0 }); }
      if (b.air < 0) { const close = [me, ...this.all].find((o) => near(o, b) < 34 + o.L * 0.3 && o.speed > o.L * 0.3 && this.rand() < dt * 5); if (close || b.rest <= 0) { const a = close ? Math.atan2(b.x - close.x, b.z - close.z) + (this.rand() - 0.5) : this.rand() * 6.28, r = 90 + 150 * this.rand(), q = { x: b.x + Math.sin(a) * r, z: b.z + Math.cos(a) * r }; if (inland(q.x, q.z) > 8) { b.from = { x: b.x, z: b.z }; b.to = q; b.air = 0; b.yaw = a; } b.rest = 6 + 14 * this.rand(); } } else { b.air += dt / FLIGHT; const t = Math.min(1, b.air); b.x = b.from.x + (b.to.x - b.from.x) * t; b.z = b.from.z + (b.to.z - b.from.z) * t; b.up = Math.sin(Math.PI * t); if (t >= 1) { b.air = -1; b.up = 0; } }
    }
  }
}
