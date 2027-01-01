import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import { near, Roamer, Stalker, type Me, type Spot } from './basin.ts';
import { bounded, half, hides, karoo, LOW, middle, smells, solid, STANDS, windward, sunken, type Bed } from './karoo.ts';
import { mode } from './mode.ts';

/**
 * Everybody in the drying valley besides the player: groups of Lystrosaurus that graze, drink and keep watch, the few big plant eaters that are left, and the hunters. Each goes after its
 * own needs. Lengths are cm and times are seconds. No graphics here, so that whole lives can be played in tests.
 */
export type ValeId = 'lystrosaurus' | 'daptocephalus' | 'moschorhinus' | 'inostrancevia' | 'dicynodontoides' | 'ictidosuchoides' | 'olivierosuchus' | 'karoocynodont';
/** What the others can notice of the player. `smell` is whether it smells of danger to them. */
export interface Scent extends Me { crouch: number; tall: number }

/** One that walks by itself here: round trees, and only through water that it can wade. */
export class Walker extends Roamer {
  /** How sure it is that somebody is hunting it: 0 to 1. */ wary = 0; group = 0; /** How it stands out from the others of its group. */ lame = 0; private side = 1; private stuck = 0; private was: Spot = { x: 0, z: 0 };
  constructor(id: ValeId, L: number, home: Spot, seed: number) { super(id, L, home, seed); this.was = { ...home }; }
  override go(dt: number, bed: Bed, level: number, want: number, fast: number, rate = 1.7): void {
    const L = this.L, D = (a: number, d: number) => level - bed(this.x + Math.sin(a) * d, this.z + Math.cos(a) * d), most = L * 0.17, deep = sunken(this.x, this.z), bad = (a: number) => D(a, L * 0.55) > most || (L > 90 && sunken(this.x + Math.sin(a) * L * 0.7, this.z + Math.cos(a) * L * 0.7) > Math.max(24, deep + 3)); this.stuck = Math.max(0, this.stuck - dt);
    if (fast > 4 && !this.back) { const moved = Math.hypot(this.x - this.was.x, this.z - this.was.z) / Math.max(dt, 1e-4); if (this.speed > L * 0.2 && moved < this.speed * 0.45) { if (this.stuck <= 0) this.side = -this.side; this.stuck = 1.1; } if (this.stuck > 0) want += this.side * 1.1; if (bad(want)) for (let i = 1; i < 7; i++) { if (!bad(want + this.side * i * 0.45)) { want += this.side * i * 0.45; break; } if (!bad(want - this.side * i * 0.45)) { want -= this.side * i * 0.45; break; } } } this.was = { x: this.x, z: this.z };
    const need = wrapAngle(want - this.yaw); this.turn = damp(this.turn, clamp(need * 2.8, -rate, rate), 6, dt); this.yaw = wrapAngle(this.yaw + this.turn * dt); this.speed = damp(this.speed, fast * (Math.abs(need) > 1.3 && !this.back ? 0.3 : 1), 3.5, dt); const v = this.speed * dt * (this.back ? -1 : 1); this.x += Math.sin(this.yaw) * v; this.z += Math.cos(this.yaw) * v; solid(this, L * 0.15); bounded(this); this.y = bed(this.x, this.z);
  }
}
/** A group that stays together: where it is now, and where it goes next. */
export interface Group { at: Spot; goal: Spot; timer: number; alarm: number; from: Spot }
export type News = 'alarm' | 'stare' | 'mosch:seen' | 'mosch:aims' | 'mosch:bite' | 'mosch:miss' | 'mosch:lost' | 'giant:seen' | 'giant:aims' | 'giant:bite' | 'giant:miss' | 'giant:lost';

export class Valley {
  level: number = LOW; clock = 0; readonly bed: Bed; readonly rand: () => number; readonly herd: Walker[] = []; readonly groups: Group[] = []; readonly mosch: Stalker; readonly giant: Stalker; readonly dapto: Walker; readonly told: News[] = []; /** The giant is led by the rules of the smallest size. */ led = false; calm = false; /** Those that nobody replaces any more. */ counted = false; /** The small hunter is led by the rules of the nearly grown size. */ rival = false; /** How thick the dust in the air is: 0 to 1. */ dust = 0; /** Set when the wind blows one way for a reason. */ blow: number | null = null;
  constructor(bed: Bed = karoo, seed = 1) {
    this.bed = bed; const r = (this.rand = rng(4000 + seed)), on = (z: number, side: 1 | -1, off: number): Spot => ({ x: middle(z) + side * (half(z) + off), z });
    [[-1900, 1, 520], [700, 1, 900], [-500, -1, 700], [2300, -1, 560]].forEach(([z, s, off], g) => { const at = on(z, s as 1, off); this.groups.push({ at, goal: at, timer: 8 + g * 7, alarm: 0, from: at }); const n = [4, 3, 4, 3][g]; for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + g, w = new Walker('lystrosaurus', i === n - 1 ? 74 + 12 * r() : 112 + 30 * r(), { x: at.x + Math.sin(a) * 170, z: at.z + Math.cos(a) * 170 }, g * 0.31 + i * 0.17); w.group = g; this.herd.push(w); } });
    this.mosch = new Stalker(new Walker('moschorhinus', 138, on(-900, 1, 520), 0.2)); this.mosch.way = [on(-900, 1, 420), on(-1900, 1, 700), on(-2900, 1, 380), on(-1500, 1, 1200), on(200, 1, 700)];
    this.giant = new Stalker(new Walker('inostrancevia', 278, on(1500, -1, 500), 0.6)); this.giant.way = [on(1500, -1, 420), on(300, -1, 560), on(-1300, -1, 420), on(-2600, -1, 800), on(-600, -1, 1500)];
    this.dapto = new Walker('daptocephalus', 232, on(3000, 1, 500), 0.8);
  }
  depth(x: number, z: number): number { return this.level - this.bed(x, z); }
  /** Which way the wind blows now. */ get wind(): number { return this.blow ?? windward(this.clock); }
  reset(): void { for (const w of this.herd) { const g = this.groups[w.group]; if (w.harm >= 1 && this.counted) continue; w.harm = w.down = w.gone = w.wary = 0; w.mood = 'graze'; w.prey = null; const a = w.seed * 20; w.x = g.at.x + Math.sin(a) * 180; w.z = g.at.z + Math.cos(a) * 180; w.goal = { x: w.x, z: w.z }; solid(w, w.L * 0.16); w.y = this.bed(w.x, w.z); } for (const g of this.groups) g.alarm = 0; for (const s of [this.mosch, this.giant]) { s.mood = 'roam'; s.off = 9 * mode.peace; s.body.x = s.way[1].x; s.body.z = s.way[1].z; s.body.y = this.bed(s.body.x, s.body.z); s.body.prey = null; } this.told.length = 0; }
  /** Somewhere to graze next: a stand of plants that is not close by, now and then the river. */
  private next(g: Group): Spot { if (!this.counted && this.rand() < 0.3) { const z = clamp(g.at.z + (this.rand() - 0.5) * 1400, -3600, 3600), s = Math.sign(g.at.x - middle(z)) || 1; return { x: middle(z) + s * (half(z) + 20), z }; } const s = Math.sign(g.at.x - middle(g.at.z)) || 1, far = STANDS.filter((c) => { if (this.counted !== (c.kind === 'dry')) { if (this.counted) return false; } const d = near(c, g.at); return d > 500 && d < 1700 && s * (c.x - middle(c.z)) > 0 && this.groups.every((o) => o === g || near(o.at, c) > 800); }), c = far[Math.floor(this.rand() * far.length)]; return c ? { x: c.x + (this.rand() - 0.5) * 200, z: c.z + (this.rand() - 0.5) * 200 } : g.at; }

  update(dt: number, me: Scent, hunts: { mosch?: boolean; giant?: number; prey?: boolean; swift?: number } = {}): void {
    this.clock += dt; this.told.length = 0; const blind: Me = { ...me, safe: true }, { bed, level } = this;
    for (const [who, s, on, fast] of [['mosch', this.mosch, hunts.mosch, hunts.swift ?? 205], ['giant', this.giant, !!hunts.giant, hunts.giant ?? 200]] as const) { if ((who === 'giant' && this.led) || (who === 'mosch' && this.rival) || s.body.gone > 0) continue; if (this.raid(s, dt)) continue; const t = s.update(dt, bed, level, on && !this.calm ? me : blind, fast); if (t) this.told.push(`${who}:${t}` as News); }
    this.groups.forEach((g) => { g.timer -= dt; g.alarm = Math.max(0, g.alarm - dt); if (g.timer <= 0 && !g.alarm) { g.goal = this.next(g); g.timer = 26 + 20 * this.rand(); } const d = near(g.at, g.goal); if (d > 20 && !g.alarm) { g.at = { x: g.at.x + ((g.goal.x - g.at.x) / d) * 42 * dt, z: g.at.z + ((g.goal.z - g.at.z) / d) * 42 * dt }; } });
    for (const w of this.herd) this.graze(w, dt, me, !!hunts.prey); this.browse(dt, me);
    const all: Roamer[] = [...this.herd.filter((w) => w.harm < 1 && w.gone <= 0 && w.mood !== 'held'), this.dapto, this.mosch.body, this.giant.body].filter((o) => o.gone <= 0); for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], b = all[j], d = near(a, b), room = (a.L + b.L) * 0.2; if (d < room && d > 0.1) { const k = (room - d) / d / (a.L + b.L), x = a.x - b.x, z = a.z - b.z; a.x += x * k * b.L; a.z += z * k * b.L; b.x -= x * k * a.L; b.z -= z * k * a.L; } }
  }
  /** Spreads an alarm through a group: all run the same way, away from where it came from. */
  scare(group: number, from: Spot, long = 5.5): void { const g = this.groups[group]; if (g.alarm > 0.5) return; g.alarm = long + 1.5 * this.rand(); g.from = { x: from.x, z: from.z }; for (const w of this.herd) if (w.group === group && w.harm < 1 && w.mood !== 'held') { w.mood = 'flee'; w.timer = 0.12 + 0.5 * this.rand(); } }
  /** A hunter goes after the smallest of the herd when it is hungry and the player is none of its business. */
  private raid(s: Stalker, dt: number): boolean {
    const b = s.body; b.fed = Math.max(0, b.fed - dt); if (s.after) { b.prey = null; return false; } if (!b.prey) { if (b.fed > 0 || s.mood !== 'roam') return false; const q = this.herd.filter((w) => w.harm < 1 && w.gone <= 0 && w.mood !== 'held' && w.L < b.L * 0.72 && near(w, b) < 1100).sort((x, y) => near(x, b) - near(y, b))[0]; if (!q) { b.fed = 6; return false; } b.prey = q; b.timer = 16; b.mood = 'stalk'; }
    const q = b.prey as Walker, d = near(q, b), to = Math.atan2(q.x - b.x, q.z - b.z); b.ease(dt); b.timer -= dt;
    if (b.mood === 'eat') { b.go(dt, this.bed, this.level, to, 0); b.nod = -0.75 + 0.2 * Math.sin(b.timer * 5); b.jaw = 0.4 + 0.3 * Math.sin(b.timer * 7); if (b.timer <= 0) { b.prey = null; b.mood = 'rest'; b.fed = 50 + 30 * this.rand(); } return true; }
    if (b.mood === 'stalk') { b.go(dt, this.bed, this.level, to, b.L * 0.3); b.crouch = 1; if (d < 330 || this.groups[q.group].alarm > 0) { b.mood = 'rush'; b.timer = 5; this.scare(q.group, b); } } else { b.go(dt, this.bed, this.level, to, 250, 2.6); if (d < (b.L + q.L) * 0.34) { if (q.L < 92 && !this.counted && this.rand() < 0.6) { b.jaw = 1; this.fell(q); b.mood = 'eat'; b.timer = 11; return true; } b.timer = 0; } } if (b.timer <= 0 || q.harm >= 1) { b.prey = null; b.mood = 'rest'; b.fed = 24 + 20 * this.rand(); } return true;
  }
  /** The river fails: only so many are left, out on the plain, and nobody takes their place. */
  thin(left: number): void {
    this.counted = true; const spots = STANDS.filter((c) => c.kind === 'dry'); let n = 0; this.groups.forEach((g, i) => { const s = i % 2 ? -1 : 1, want = { x: middle([-1300, -400, 900, 1700][i]) + s * 1900, z: [-1300, -400, 900, 1700][i] }, at = [...spots].sort((a, b) => near(a, want) - near(b, want))[0] ?? want; g.at = { x: at.x + 130, z: at.z }; g.goal = g.at; g.timer = 30 + 9 * i; g.alarm = 0; });
    const order = [...this.herd].sort((a, b) => b.L - a.L), each = Math.ceil(left / 3); for (const w of order) { if (n < left) { w.group = Math.floor(n / each); w.harm = w.down = w.gone = 0; w.mood = 'graze'; n++; } else { w.harm = 1; w.gone = 1e9; } }
  }
  /** How many of the herd are alive. */ get alive(): number { return this.herd.filter((w) => w.harm < 1 && w.gone <= 0).length; }
  /** Somebody of the herd is dead. It lies there until the player is far away, and only then another takes its place. */
  fell(w: Walker): void { w.harm = 1; w.down = 1; w.speed = 0; w.mood = 'dead'; w.timer = 26; }
  /** What one of them notices of the player now, per second. */
  notice(w: Walker, me: Scent): number {
    const d = near(w, me), off = Math.abs(wrapAngle(Math.atan2(me.x - w.x, me.z - w.z) - w.yaw)), quick = me.speed / me.L, heard = d < lerp(60, 620, clamp(quick / 1.9)) * lerp(1, 0.7, me.crouch) ? 0.55 + 0.9 * smooth(1.1, 1.9, quick) : 0, seen = !me.hidden && off < 2.1 && d < lerp(780, 430, me.crouch) * (quick < 0.05 ? 0.6 : 1) * (w.nod < -0.3 ? 0.75 : 1) ? lerp(0.9, 0.22, smooth(150, 780, d)) * lerp(1, 0.55, me.crouch) : 0; if (this.counted) { // On the open plain it sees anybody that moves, unless the air is full of dust.
      const murk = smooth(0.25, 0.7, this.dust), flat = me.crouch > 0.6 && quick < 0.12, plain = !me.hidden && d < 1250 && off < 2.5 && !flat ? 0.75 * lerp(1, 0.5, me.crouch) * (1 - smooth(900, 1250, d) * 0.5) : 0; return (0.8 * smells(w, me, this.wind, 600) * (1 - 0.6 * murk) + heard * (1 - 0.75 * murk) + Math.max(plain, flat ? seen * 0.25 : seen) * (1 - murk)) * mode.sight; }
    return (1.1 * smells(w, me, this.wind, 950) + heard + seen) * mode.sight;
  }
  private graze(w: Walker, dt: number, me: Scent, prey: boolean): void {
    const g = this.groups[w.group]; if (w.mood === 'held') return; w.ease(dt); w.timer -= dt; if (w.harm >= 1) { w.down = 1; w.speed = 0; w.y = this.bed(w.x, w.z); if (w.timer <= 0 && !this.counted && near(w, me) > 1500 && near(g.at, me) > 1300) { const a = this.rand() * 6.28; w.x = g.at.x + Math.sin(a) * 200; w.z = g.at.z + Math.cos(a) * 200; w.harm = w.down = w.gone = 0; w.mood = 'graze'; w.timer = 3; } return; }
    const foe = [this.mosch, this.giant].map((s) => s.body).find((b) => near(b, w) < (b.mood === 'rush' ? 420 : 250) && b.L > w.L * 0.9); if (foe && g.alarm <= 0) this.scare(w.group, foe, 4);
    if (w.mood === 'flee') { if (w.timer > 0) { w.nod = 0.3; return w.go(dt, this.bed, this.level, w.yaw, w.speed); } const away = Math.atan2(w.x - g.from.x, w.z - g.from.z), m = middle(w.z), edge = smooth(2300, 3100, Math.abs(w.x - m)), want = Math.atan2(Math.sin(away) * (1 - edge) - Math.sign(w.x - m) * edge, Math.cos(away)) + 0.35 * Math.sin(w.seed * 30 + this.clock * 0.7); w.go(dt, this.bed, this.level, want, (w.L < 92 ? 176 : 205) * (1 - 0.3 * w.lame), 2.4); w.nod = 0.25; if (g.alarm <= 0) { w.mood = 'graze'; w.wary = 0.2; w.timer = 2; g.at = { x: damp(g.at.x, w.x, 0.5, 1), z: damp(g.at.z, w.z, 0.5, 1) }; g.goal = g.at; } return; }
    const n = prey && !me.safe ? this.notice(w, me) : 0; w.wary = clamp(w.wary + dt * (n > 0.05 ? n * 0.95 : -0.22)); if (w.wary >= 1) { this.told.push('alarm'); this.scare(w.group, me); return; }
    if (w.wary > 0.36) { if (w.mood !== 'stare') { w.mood = 'stare'; this.told.push('stare'); } w.go(dt, this.bed, this.level, w.yaw + clamp(wrapAngle(Math.atan2(me.x - w.x, me.z - w.z) - w.yaw), -0.5, 0.5) * 0.3, 0); w.nod = 0.5; w.look = clamp(wrapAngle(Math.atan2(me.x - w.x, me.z - w.z) - w.yaw), -1, 1); return; } if (w.mood === 'stare') { w.mood = 'graze'; w.timer = 2; }
    if (near(w, g.at) > 330) w.goal = { x: g.at.x + 120 * Math.sin(w.seed * 20), z: g.at.z + 120 * Math.cos(w.seed * 20) }; const d = near(w, w.goal); if (d > 34) { w.go(dt, this.bed, this.level, Math.atan2(w.goal.x - w.x, w.goal.z - w.z), near(w, g.at) > 420 ? 78 : 40); w.timer = Math.max(w.timer, 3); if (w.seed % 0.3 < 0.1) w.nod = -0.2; } else { w.go(dt, this.bed, this.level, w.yaw, 0); const up = Math.sin(this.clock * 0.5 + w.seed * 40) > 0.72; w.nod = up ? 0.3 : -0.72 + 0.12 * Math.sin(this.clock * 2.1 + w.seed * 9); w.jaw = up ? 0.15 : 0.25 + 0.25 * Math.sin(this.clock * 5 + w.seed * 7); if (up) w.look = 0.7 * Math.sin(this.clock * 0.9 + w.seed * 12); if (w.timer <= 0) { const a = this.rand() * 6.28, r = 60 + 170 * this.rand(); w.goal = { x: g.at.x + Math.sin(a) * r, z: g.at.z + Math.cos(a) * r }; w.timer = 5 + 7 * this.rand(); } }
  }
  /** The big plant eater: from stand to stand, and it fears nobody but a grown hunter. */
  private browse(dt: number, me: Scent): void {
    const w = this.dapto; if (w.mood === 'led') return; w.ease(dt); w.timer -= dt; if (w.gone > 0) return; const foe = near(this.giant.body, w) < 420 && this.giant.body.gone <= 0 ? this.giant.body : me.L > 200 && near(me, w) < 420 && !me.hidden ? me : null; if (foe) { w.go(dt, this.bed, this.level, Math.atan2(w.x - foe.x, w.z - foe.z), 120); w.goal = { x: w.x, z: w.z }; w.timer = 4; return; }
    if (near(w, w.goal) < 120) { w.go(dt, this.bed, this.level, w.yaw, 0); w.nod = -0.6 + 0.15 * Math.sin(this.clock * 1.4); w.jaw = 0.3 + 0.3 * Math.sin(this.clock * 4); if (w.timer <= 0) { const c = STANDS.filter((c) => near(c, w) > 250 && near(c, w) < 1300 && (c.x - middle(c.z)) * (w.x - middle(w.z)) > 0), q = c[Math.floor(this.rand() * c.length)]; if (q) w.goal = { x: q.x, z: q.z }; w.timer = 12 + 8 * this.rand(); } } else { w.go(dt, this.bed, this.level, Math.atan2(w.goal.x - w.x, w.goal.z - w.z), 54); w.timer = Math.max(w.timer, 8); }
  }
}
export { hides };
