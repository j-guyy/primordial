import { giveRoom } from './rift-contact.ts';
import { makeRoom } from './ground-contact.ts';
import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import { locked, mode } from './mode.ts';
import { bounded, CLUMPS, cover, FLOODED, half, JOINED, LAST, middle, PARTED, POOLS, redbed, THICKET, within, type Bed } from './redbed.ts';

/**
 * Everybody at the last pool besides the player, and the water that they all depend on. Each goes after its own needs. Lengths are cm and times are seconds.
 * No graphics here, so that whole lives can be played in tests.
 */
export const LEVELS = [JOINED, PARTED, LAST, LAST] as const;
export interface Spot { x: number; z: number }
/** What the others know of the player. */
export interface Me { x: number; y: number; z: number; yaw: number; L: number; speed: number; /** Out of sight, under plants or in the mud. */ hidden: boolean; /** Nobody hunts it just now. */ safe: boolean; afloat?: boolean }
export const near = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.z - b.z);
export type BeastId = 'lystrosaurus' | 'daptocephalus' | 'moschorhinus' | 'inostrancevia' | 'dimetrodon' | 'eryops' | 'edaphosaurus' | 'varanosaurus' | 'trimerorhachis' | 'diplocaulus' | 'dicynodontoides' | 'ictidosuchoides' | 'olivierosuchus' | 'karoocynodont';

/** One that walks or swims by itself. */
export class Roamer {
  x = 0; y = 0; z = 0; yaw = 0; speed = 0; turn = 0; jaw = 0; look = 0; nod = 0; crouch = 0; dig = 0; shake = 0; down = 0; back = false; afloat = false; gone = 0;
  mood = 'rest'; timer = 0; goal: Spot; /** Hurt: 0 for not at all, 1 for dead. */ harm = 0; readonly id: BeastId; L: number; home: Spot; seed: number; /** Whom it is after. */ prey: Roamer | null = null; fed = 0;
  constructor(id: BeastId, L: number, home: Spot, seed: number) { this.id = id; this.L = L; this.home = home; this.goal = { ...home }; this.seed = seed; this.x = home.x; this.z = home.z; this.yaw = seed * 2.1; this.timer = 2 + (seed % 1) * 6; }
  get swimmer(): boolean { return this.id === 'trimerorhachis' || this.id === 'diplocaulus'; }
  get mouth(): Spot { return { x: this.x + Math.sin(this.yaw) * this.L * 0.46, z: this.z + Math.cos(this.yaw) * this.L * 0.46 }; }
  /** Turns towards `want` and goes `fast`, in cm a second, without walking into deep water or, for a swimmer, out of it. */
  go(dt: number, bed: Bed, level: number, want: number, fast: number, rate = 1.5): void {
    const L = this.L, s = Math.sin(this.yaw), c = Math.cos(this.yaw), ahead = this.swimmer ? L * 0.55 : L * 0.5, D = (a: number, d: number) => level - bed(this.x + Math.sin(a) * d, this.z + Math.cos(a) * d), most = this.id === 'eryops' ? 1e9 : L * 0.1, bad = (d: number) => (this.swimmer ? d < L * 0.07 : d > most);
    if (!this.back && fast > 1 && bad(D(want, ahead)) && !bad(D(want, 0))) { let best = want; for (let i = 1; i < 7; i++) { const q = i * 0.45; if (!bad(D(want + q, ahead))) { best = want + q; break; } if (!bad(D(want - q, ahead))) { best = want - q; break; } } want = best; if (bad(D(this.yaw, ahead * 0.7))) fast *= 0.35; }
    const need = wrapAngle(want - this.yaw); this.turn = damp(this.turn, clamp(need * 2.6, -rate, rate), 6, dt); this.yaw = wrapAngle(this.yaw + this.turn * dt); this.speed = damp(this.speed, fast * (Math.abs(need) > 1.3 && !this.back ? 0.3 : 1), 3.5, dt); const v = this.speed * dt * (this.back ? -1 : 1); this.x += s * v; this.z += c * v; bounded(this);
    this.support(bed, level, dt);
  }
  /** Follow the new bed after a step or a sideways contact. Contacts take no
   * extra time, so they must not apply another frame of vertical motion. */
  support(bed: Bed, level: number, dt: number): void {
    const L = this.L, g = bed(this.x, this.z), depth = level - g;
    const wasAfloat = this.afloat;
    const threshold = this.swimmer ? 0.03 : this.id === 'eryops' && wasAfloat ? 0.11 : 0.13;
    this.afloat = depth > L * threshold;
    if (!this.afloat) { this.y = g; return; }
    const rest = this.swimmer ? g + clamp(depth * 0.4, L * 0.05, L * 0.3) : level - L * 0.05;
    // Where the water is shallower than the body, keep the belly clear of the mud.
    const low = g + L * 0.045, high = Math.max(low, level - L * 0.03);
    this.y = clamp(wasAfloat ? damp(this.y, rest, 3, dt) : rest, low, high);
  }
  ease(dt: number): void { this.jaw = Math.max(0, this.jaw - dt * 2.6); this.shake = Math.max(0, this.shake - dt * 1.4); this.look = damp(this.look, 0, 2, dt); this.nod = damp(this.nod, 0, 2, dt); this.dig = damp(this.dig, 0, 3, dt); this.crouch = damp(this.crouch, 0, 2, dt); }
}
/** A river shark: cruises the deep water, and goes up into the shallows for whatever moves there. */
export interface Shark { x: number; y: number; z: number; yaw: number; L: number; speed: number; turn: number; jaw: number; mood: 'cruise' | 'hunt' | 'aim' | 'rush' | 'away'; timer: number; off: number; pool: number; lane: number; aim: Spot; prey: Roamer | null; bit: boolean; /** The mark of a finished finale: carried off by somebody. */ gone: number; /** Seconds since it could last get at the player. */ lain?: number }
export type Told = { who: 'dimetrodon' | 'orthacanthus' | 'varanosaurus'; what: 'seen' | 'aims' | 'bite' | 'miss' | 'lost' };

/** A hunter on land that looks for the player, runs it down, and loses it again when it hides or gets away. */
export class Stalker {
  mood: 'roam' | 'chase' | 'aim' | 'snap' | 'search' | 'feed' = 'roam'; timer = 3; /** How long it leaves the player alone. */ off = 6; readonly body: Roamer; aim: Spot = { x: 0, z: 0 }; /** Seconds of this chase. */ ran = 0; private hid = 0; way: Spot[] = []; private step = 0; /** Where it last knew somebody to be. */ private last: Spot = { x: 0, z: 0 }; /** Steps that shake the ground since they were last taken. */ beat = 0; private pace = 0; /** How fast it goes about its round, in its own lengths a second, and how much farther than usual it sees. */ brisk = 0.34; keen = 1;
  constructor(body: Roamer) { this.body = body; }
  get after(): boolean { return this.mood === 'chase' || this.mood === 'aim' || this.mood === 'snap' || this.mood === 'search'; }
  sees(me: Me): boolean { const b = this.body, d = near(b, me), a = Math.abs(wrapAngle(Math.atan2(me.x - b.x, me.z - b.z) - b.yaw)), far = clamp(b.L * 2.1 + me.L * 1.6, 0, 1100) * this.keen * mode.sight * (me.speed > me.L * 0.9 ? 1.15 : 0.8); return !me.hidden && !me.safe && !me.afloat && (d < far && a < 1.25 || d < b.L * 0.75 && a < 2.2); }
  /** `fast`: how fast it runs, in cm a second. */
  update(dt: number, bed: Bed, level: number, me: Me, fast: number): Told['what'] | null {
    const b = this.body, L = b.L, d = near(b, me), to = Math.atan2(me.x - b.x, me.z - b.z); let out: Told['what'] | null = null; this.timer -= dt; this.off = Math.max(0, this.off - dt); b.ease(dt); this.pace += (b.speed * dt) / (L * 0.125); if (this.pace >= 1) { this.pace -= 1; this.beat = 1; } else this.beat = 0;
    const walk = L * this.brisk;
    if (this.mood === 'roam') {
      if (!this.way.length) this.way = [b.home]; const w = this.way[this.step % this.way.length]; if (near(b, w) < L * 0.7) { if (this.timer < 0) { this.step++; this.timer = this.brisk > 0.5 ? 1.2 : 9 + 5 * Math.sin(this.step * 7); } b.go(dt, bed, level, b.yaw + 0.3 * Math.sin(this.timer), 0); b.look = 0.7 * Math.sin(this.timer * 0.9); b.nod = -0.35 + 0.3 * Math.sin(this.timer * 0.5); } else { b.go(dt, bed, level, Math.atan2(w.x - b.x, w.z - b.z), walk); this.timer = Math.min(this.timer, 4); b.look = 0.25 * Math.sin(this.timer * 1.3); }
      if (this.off <= 0 && this.sees(me)) { this.mood = 'chase'; this.ran = this.hid = 0; this.last = { x: me.x, z: me.z }; out = 'seen'; }
    } else if (this.mood === 'chase') {
      this.ran += dt; if (me.hidden || me.safe || me.afloat) this.hid += dt; else { this.hid = Math.max(0, this.hid - dt * 2); this.last = { x: me.x, z: me.z }; } const q = this.last; b.go(dt, bed, level, Math.atan2(q.x - b.x, q.z - b.z), fast * smooth(0, 0.7, this.ran) * lerp(1, 0.55, smooth(9, 15, this.ran)) * (this.brisk > 0.5 && d < L * 1.3 && Math.abs(wrapAngle(to - b.yaw)) > 0.5 ? 0.2 : 1), this.brisk > 0.5 ? 3.6 : 2.1); b.nod = -0.2;
      if (this.hid > 0.45 || this.ran > 15 || d > 1500) { this.mood = 'search'; this.timer = 2.6; } else if (d < L * 0.5 + me.L * 0.45 && Math.abs(wrapAngle(to - b.yaw)) < 0.5) { this.mood = 'aim'; this.timer = this.whole; this.aim = { x: me.x, z: me.z }; out = 'aims'; }
    } else if (this.mood === 'aim') {
      if (this.timer > locked(this.brisk > 0.5 ? 0.12 : 0.3, this.whole)) this.aim = { x: me.x, z: me.z }; b.go(dt, bed, level, Math.atan2(this.aim.x - b.x, this.aim.z - b.z), fast * (this.brisk > 0.5 ? 0.12 : 0.5), this.brisk > 0.5 ? 5.5 : 3); b.jaw = 1; b.nod = 0.35; if (this.timer <= 0) { this.mood = 'snap'; this.timer = 0.24; }
    } else if (this.mood === 'snap') {
      b.nod = -0.9; b.jaw = this.timer > 0.1 ? 1 : 0; b.go(dt, bed, level, Math.atan2(this.aim.x - b.x, this.aim.z - b.z), fast * (this.brisk > 0.5 ? 1.35 : 1.7), this.brisk > 0.5 ? 7 : 4); const m = b.mouth; if (!me.safe && (Math.hypot(me.x - m.x, me.z - m.z) < L * 0.085 + me.L * (this.brisk > 0.5 ? 0.45 : 0.3) || (this.brisk > 0.5 && d < L * 0.46 && Math.abs(wrapAngle(to - b.yaw)) < 0.6)) && this.timer < 0.14) { this.mood = 'search'; this.timer = 2; this.off = 14 * mode.peace; return 'bite'; }
      if (this.timer <= -0.05) { out = 'miss'; this.mood = this.ran > 11 || me.hidden ? 'search' : 'chase'; this.timer = 2; b.speed *= 0.2; this.ran += 2.5; }
    } else if (this.mood === 'search') {
      b.go(dt, bed, level, b.yaw + 0.5 * Math.sin(this.timer * 2), L * 0.05); b.look = Math.sin(this.timer * 2.6); b.nod = -0.5; if (!me.hidden && !me.safe && !me.afloat && this.sees(me) && this.ran < 8 && d < L * 1.6 && this.off <= 0) { this.mood = 'chase'; this.hid = 0; } else if (this.timer <= 0) { this.mood = 'roam'; this.step++; this.off = Math.max(this.off, 9 * mode.peace); this.timer = 4; out = 'lost'; }
    } return out;
  }
  get whole(): number { return 0.62 * mode.warn; }
}

/** The channel with everyone in it. */
export class Basin {
  level: number = JOINED; goal: number = JOINED; /** How fast the water moves, in cm a second. */ rate = 1.6; clock = 0; readonly bed: Bed; readonly rand: () => number; readonly adults: Stalker[]; readonly eryops: Roamer[]; readonly grazer: Roamer; readonly lizard: Stalker; readonly swimmers: Roamer[]; readonly sharks: Shark[]; /** What was said about the player in this moment. */ readonly told: Told[] = []; /** Carcasses that somebody feeds on. */ readonly carrion: Roamer[] = []; /** Everybody small keeps clear of this. */ calm = false;
  constructor(bed: Bed = redbed, seed = 280) {
    this.bed = bed; const r = (this.rand = rng(seed)), on = (z: number, side: 1 | -1, off: number): Spot => ({ x: middle(z) + side * (half(z) + off), z });
    this.adults = [new Stalker(new Roamer('dimetrodon', 305, on(-560, -1, 260), 0.3)), new Stalker(new Roamer('dimetrodon', 285, on(900, 1, 300), 0.7))];
    this.adults[0].way = [{ x: THICKET.x + 560, z: THICKET.z - 420 }, { x: THICKET.x + 90, z: THICKET.z - 610 }, { x: THICKET.x - 560, z: THICKET.z - 120 }, { x: THICKET.x - 20, z: THICKET.z + 60 }, { x: THICKET.x + 470, z: THICKET.z + 330 }]; this.adults[1].way = [on(900, 1, 240), on(300, 1, 300), on(-500, 1, 260), on(-1300, 1, 300), on(-400, 1, 480), on(1500, 1, 300)];
    this.eryops = [[420, 1, 148], [-1420, 1, 132], [1500, -1, 160], [180, -1, 140]].map(([z, s, L], i) => new Roamer('eryops', L, on(z, s as 1, -150), i * 0.37 + 0.2)); this.grazer = new Roamer('edaphosaurus', 290, on(-1900, 1, 700), 0.55); this.lizard = new Stalker(new Roamer('varanosaurus', 92, { x: THICKET.x - 240, z: THICKET.z + 300 }, 0.15)); this.lizard.way = [0, 1, 2, 3, 4].map((i) => ({ x: THICKET.x + Math.sin(i * 1.26) * 330, z: THICKET.z + Math.cos(i * 1.26) * 330 }));
    this.swimmers = Array.from({ length: 9 }, (_, i) => { const p = POOLS[i % 3], a = r() * 6.28, d = p.r * 0.5 * Math.sqrt(r()); return new Roamer(i % 4 === 3 ? 'diplocaulus' : 'trimerorhachis', i % 4 === 3 ? 95 + r() * 25 : 62 + r() * 34, { x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d }, i * 0.29 + 0.1); });
    this.sharks = [0, 1, 2, 0].map((pool, i) => { const p = POOLS[pool]; return { x: p.x, y: p.low + 40, z: p.z + i * 60, yaw: i, L: [188, 150, 165, 128][i], speed: 60, turn: 0, jaw: 0, mood: 'cruise', timer: 3 + i * 2, off: 5, pool, lane: i % 2 ? 1 : -1, aim: { x: 0, z: 0 }, prey: null, bit: false, gone: 0 }; });
  }
  depth(x: number, z: number): number { return this.level - this.bed(x, z); }
  /** Sets the month: what stands where when a life, or a size, begins. */
  season(stage: number): void { this.level = this.goal = LEVELS[stage]; for (const s of this.sharks) this.settle(s); for (const s of this.swimmers) this.place(s); for (const e of this.eryops) { e.harm = e.down = e.gone = 0; e.mood = 'rest'; this.place(e); } for (const a of [...this.adults, this.lizard]) { a.mood = 'roam'; a.off = 8 * mode.peace; a.body.x = a.way[1].x; a.body.z = a.way[1].z; a.body.y = this.bed(a.body.x, a.body.z); } this.carrion.length = 0; this.told.length = 0; }
  /** Pools that still hold water deep enough for somebody of this length. */ open(L: number): number[] { return [0, 1, 2].filter((i) => this.goal - POOLS[i].low > L * 0.3); }
  private settle(s: Shark): void { if (this.goal - POOLS[s.pool].low < s.L * 0.3) s.pool = 0; const p = POOLS[s.pool], a = this.rand() * 6.28; s.x = p.x + Math.sin(a) * p.r * 0.2; s.z = p.z + Math.cos(a) * p.r * 0.2; s.y = Math.max(this.bed(s.x, s.z) + s.L * 0.12, this.level - 60); s.mood = 'cruise'; s.off = 8 * mode.peace; s.prey = null; s.gone = 0; }
  private place(b: Roamer): void {
    if (b.swimmer) { const at = POOLS.indexOf(POOLS.find((p) => within(p, b.home.x, b.home.z) < 1) ?? POOLS[0]); if (this.goal - POOLS[at].low < b.L * 0.4) { const a = this.rand() * 6.28, d = POOLS[0].r * 0.4 * this.rand(); b.home = { x: POOLS[0].x + Math.sin(a) * d, z: POOLS[0].z + Math.cos(a) * d }; } }
    b.x = b.home.x; b.z = b.home.z; if (b.id === 'eryops' && this.goal < -40) { // they are stranded at pools that have dried out, a long walk from the last one
      const i = this.eryops.indexOf(b), q = POOLS[1 + (i % 3)], a = i * 2.4 + 0.6; b.x = q.x + Math.sin(a) * q.r * 0.55; b.z = q.z + Math.cos(a) * q.r * 0.55 + (i === 3 ? -260 : 0); b.home = { x: b.x, z: b.z }; } else if (b.id === 'eryops') { const m = Math.sign(b.x - middle(b.z)) || 1; for (let i = 0; i < 60; i++) { const D = this.level - this.bed(b.x, b.z); if (D > -14) break; b.x -= m * 30; b.z = damp(b.z, POOLS[0].z, 0.05, 1); } b.x += m * 40; b.home = { x: b.x, z: b.z }; } b.goal = { x: b.x, z: b.z };
    b.afloat = false;
    b.support(this.bed, this.level, 0);
  }
  /** One moment for everybody. `hunts` says who may go after the player now, and how fast an adult runs. */
  update(dt: number, me: Me, hunts: { adults?: number; sharks?: boolean; lizard?: boolean } = {}): void {
    this.clock += dt; this.level += clamp(this.goal - this.level, -this.rate * dt, this.rate * 1.3 * dt); this.told.length = 0; const L = this.level, bed = this.bed, blind: Me = { ...me, safe: true };
    this.adults.forEach((a) => { const t = a.update(dt, bed, L, hunts.adults && !this.calm ? me : blind, hunts.adults ?? 200); if (t) this.told.push({ who: 'dimetrodon', what: t }); });
    { const t = this.lizard.update(dt, bed, L, hunts.lizard && !this.calm ? me : blind, 88); if (t) this.told.push({ who: 'varanosaurus', what: t }); }
    for (const e of this.eryops) this.bask(e, dt, me); this.graze(dt, me); for (const s of this.swimmers) this.swim(s, dt, me); for (const s of this.sharks) this.cruise(s, dt, hunts.sharks && !this.calm ? me : blind);
    // Two bodies never share one place.
    const all = [...this.adults.map((a) => a.body), ...this.eryops.filter((e) => e.harm < 1), this.grazer, this.lizard.body].filter(o => o.gone <= 0);
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j];
      if (makeRoom(a, b)) { a.support(bed, L, 0); b.support(bed, L, 0); }
    }
    // Keep the pool animals in water. Scripted flood runners follow their own paths.
    const pool = [...this.sharks.filter(s => s.mood !== 'away'), ...this.swimmers].filter(s => s.gone <= 0);
    const inWater = !me.hidden && this.depth(me.x, me.z) > 0;
    for (const a of pool) {
      const { x, z } = a;
      for (const b of pool) giveRoom(a, b, a.L * dt * 2);
      for (const e of all) {
        if (e.afloat || (e.id === 'eryops' && e.y < L)) giveRoom(a, e, a.L * dt * 2);
      }
      if (inWater) giveRoom(a, me, a.L * dt * 3);
      if (x === a.x && z === a.z) continue;
      if (this.depth(a.x, a.z) < a.L * 0.07) {
        a.x = x; a.z = z;
      } else if (a instanceof Roamer) {
        a.support(bed, L, 0);
      } else {
        a.y = Math.max(a.y, bed(a.x, a.z) + a.L * 0.075);
      }
    }
  }
  /** Eryops: lies at the water's edge, slips in to fish, and gets out of the way of an adult Dimetrodon. */
  private bask(e: Roamer, dt: number, me: Me): void {
    if (e.gone > 0 || e.mood === 'led') return; e.ease(dt); if (e.harm >= 1) { e.down = 1; e.speed = 0; e.y = this.bed(e.x, e.z); return; } e.timer -= dt; const foe = this.adults.map((a) => a.body).find((b) => near(b, e) < 430 && b.speed > 60), D = this.depth(e.x, e.z);
    if (foe && e.mood !== 'flee') { e.mood = 'flee'; e.timer = 5; } if (e.mood === 'flee') { const p = this.nearPool(e); e.go(dt, this.bed, this.level, Math.atan2(p.x - e.x, p.z - e.z), D > 20 ? 110 : 125, 2.2); if (e.timer <= 0 && near(e, this.nearPool(e)) > 900) e.timer = 9; else if (e.timer <= 0) { e.mood = 'fish'; e.timer = 9; } return; }
    if (e.mood === 'rest') { e.go(dt, this.bed, this.level, e.yaw, 0); e.crouch = 1; if (near(e, me) < e.L + me.L * 0.5 && me.speed > 20) e.look = clamp(wrapAngle(Math.atan2(me.x - e.x, me.z - e.z) - e.yaw), -1, 1); if (e.timer <= 0 && near(e, this.nearPool(e)) > 900) e.timer = 9; else if (e.timer <= 0) { e.mood = 'fish'; e.timer = 16 + 8 * this.rand(); const p = this.nearPool(e); e.goal = { x: lerp(e.x, p.x, 0.5), z: lerp(e.z, p.z, 0.5) }; } }
    else if (e.mood === 'fish') { const p = this.swimmers.filter((s) => s.gone <= 0 && near(s, e) < 420 && s.L < e.L * 0.75).sort((a, b) => near(a, e) - near(b, e))[0], q = p ?? e.goal; e.go(dt, this.bed, this.level, Math.atan2(q.x - e.x, q.z - e.z), near(e, q) < 40 ? 20 : p && near(p, e) < 150 ? 130 : 60, 1.8); if (p && near(p, e.mouth) < 26) { e.jaw = 1; e.fed = 20; p.gone = 30 + 20 * this.rand(); e.timer = 0; } if (e.timer <= 0) { e.mood = 'home'; e.timer = 14; } }
    else { e.go(dt, this.bed, this.level, Math.atan2(e.home.x - e.x, e.home.z - e.z), 52); if (near(e, e.home) < 50 || e.timer <= 0) { e.mood = 'rest'; e.timer = 9 + 12 * this.rand(); e.home = { x: e.x, z: e.z }; if (this.depth(e.x, e.z) > 12) { e.mood = 'home'; e.home = this.shore(e); } } }
  }
  /** The closest dry spot, straight out from the pool. */ shore(e: Spot): Spot { const p = this.nearPool(e), a = Math.atan2(e.x - p.x, e.z - p.z); for (let d = 40; d < 1400; d += 30) { const x = e.x + Math.sin(a) * d, z = e.z + Math.cos(a) * d; if (this.depth(x, z) < 0) return { x: x + Math.sin(a) * 50, z: z + Math.cos(a) * 50 }; } return { x: e.x, z: e.z }; }
  nearPool(e: Spot): Spot { return this.open(150).map((i) => POOLS[i]).sort((a, b) => near(a, e) - near(b, e))[0] ?? POOLS[0]; }
  /** Edaphosaurus: from one stand of plants to the next, and away from hunters. */
  private graze(dt: number, me: Me): void {
    const g = this.grazer; g.ease(dt); g.timer -= dt; const foe = [...this.adults.map((a) => a.body), { ...me, L: me.L } as Spot & { L: number }].find((b) => b.L > 180 && near(b, g) < 420); if (foe) { g.go(dt, this.bed, this.level, Math.atan2(g.x - foe.x, g.z - foe.z), 120, 1.6); g.goal = { x: g.x, z: g.z }; g.timer = 4; return; }
    if (near(g, g.goal) < 150) { g.go(dt, this.bed, this.level, Math.atan2(g.goal.x - g.x, g.goal.z - g.z), 0); g.nod = -0.5 + 0.2 * Math.sin(this.clock * 1.6); g.jaw = 0.3 + 0.3 * Math.sin(this.clock * 5); if (g.timer <= 0) { const c = CLUMPS.filter((c) => c.r > 60 && near(c, g) > 200 && near(c, g) < 1100), n = c[Math.floor(this.rand() * c.length)]; if (n) g.goal = { x: n.x, z: n.z }; g.timer = 14 + 8 * this.rand(); } } else { g.go(dt, this.bed, this.level, Math.atan2(g.goal.x - g.x, g.goal.z - g.z), 62); g.timer = Math.max(g.timer, 9); }
  }
  /** Trimerorhachis and Diplocaulus: along the bed of their pool, off at once when something large comes near. */
  private swim(s: Roamer, dt: number, me: Me): void {
    if (s.gone > 0) { if ((s.gone -= dt) <= 0) this.place(s); return; } s.ease(dt); s.timer -= dt; const D = this.depth(s.x, s.z), foe = [...this.sharks, ...this.eryops, ...(me.L > s.L * 1.2 && !me.safe ? [me as unknown as Shark] : [])].filter((f) => near(f, s) < f.L * 0.5 + 60).sort((a, b) => near(a, s) - near(b, s))[0];
    if (D < s.L * 0.09 || near(s, s.home) > 620) { const p = this.nearPool(s); s.go(dt, this.bed, this.level, Math.atan2(p.x - s.x, p.z - s.z), s.L * 0.8, 2); s.home = { x: p.x + 80 * Math.sin(s.seed * 20), z: p.z + 80 * Math.cos(s.seed * 20) }; return; }
    if (foe) { s.go(dt, this.bed, this.level, Math.atan2(s.x - foe.x, s.z - foe.z), s.L * 1.7, 4); s.timer = 1; } else if (s.timer > 0) s.go(dt, this.bed, this.level, Math.atan2(s.goal.x - s.x, s.goal.z - s.z), near(s, s.goal) < s.L * 0.5 ? 0 : s.L * 0.45, 1.6); else { const a = this.rand() * 6.28, d = 90 + 240 * this.rand(); s.goal = { x: s.home.x + Math.sin(a) * d, z: s.home.z + Math.cos(a) * d }; s.timer = 5 + 7 * this.rand(); }
  }
  private cruise(s: Shark, dt: number, me: Me): void {
    if (s.gone > 0 || s.mood === 'away') return; s.timer -= dt; s.off = Math.max(0, s.off - dt); s.jaw = Math.max(0, s.jaw - dt * 2.4); const p = POOLS[s.pool], L = s.L, D = (a: number, d: number) => this.depth(s.x + Math.sin(a) * d, s.z + Math.cos(a) * d), need = L * 0.17; let want = s.yaw, fast = L * 0.4, rate = 1.6;
    const deep = this.depth(me.x, me.z), open = !me.safe && !me.hidden && deep > Math.max(5, me.L * 0.045) && s.off <= 0 && near(s, me) < 620 * mode.sight && me.L < L * 1.15;
    if (this.goal - p.low < L * 0.28) s.pool = 0;
    if (s.mood === 'cruise') {
      const a = Math.atan2(s.x - p.x, s.z - p.z), ring = p.r * (0.42 + 0.1 * Math.sin(this.clock * 0.2 + s.L)) * (this.level < -40 && !s.pool ? 0.72 : 1), to = a + s.lane * 0.55; want = Math.atan2(p.x + Math.sin(to) * ring - s.x, p.z + Math.cos(to) * ring * p.long - s.z);
      if (open) { s.mood = 'hunt'; s.prey = null; s.timer = 9; this.told.push({ who: 'orthacanthus', what: 'seen' }); } else if (s.timer <= 0) { s.timer = 12 + 8 * this.rand(); const q = this.swimmers.filter((w) => w.gone <= 0 && near(w, s) < 420 && !(w.id === 'diplocaulus' && w.L > 90)).sort((x, y) => near(x, s) - near(y, s))[0]; if (q) { s.prey = q; s.mood = 'hunt'; s.timer = 7; } }
    } else if (s.mood === 'hunt') {
      const q = s.prey ?? me; if (s.prey ? s.prey.gone > 0 : !open) { s.mood = 'cruise'; s.timer = 8; if (!s.prey) { s.off = 7 * mode.peace; this.told.push({ who: 'orthacanthus', what: 'lost' }); } s.prey = null; } else { const d = near(s, q); want = Math.atan2(q.x - s.x, q.z - s.z); fast = L * (d < L * 1.6 ? 0.7 : 1.25); rate = 2.6; if (d < L * 1.25 && Math.abs(wrapAngle(want - s.yaw)) < 0.35) { s.mood = 'aim'; s.timer = s.prey ? 0.3 : 0.7 * mode.warn; s.aim = { x: q.x, z: q.z }; if (!s.prey) this.told.push({ who: 'orthacanthus', what: 'aims' }); } if (s.timer <= 0) { s.mood = 'cruise'; s.timer = 9; s.off = 5; s.prey = null; } }
    } else if (s.mood === 'aim') { const q = s.prey ?? me; if (s.prey || s.timer > locked(0.3, 0.7 * mode.warn)) s.aim = { x: q.x, z: q.z }; want = Math.atan2(s.aim.x - s.x, s.aim.z - s.z); fast = L * 0.1; rate = 4; s.jaw = Math.max(s.jaw, 0.4); if (s.timer <= 0) { s.mood = 'rush'; s.bit = false; s.timer = 0.62; s.yaw = want; } }
    else { const q = s.prey ?? me; fast = L * 3.1; rate = 0.6; s.jaw = 1; const m = { x: s.x + Math.sin(s.yaw) * L * 0.47, z: s.z + Math.cos(s.yaw) * L * 0.47 }; if (!s.bit && near(m, q) < L * 0.06 + q.L * 0.26 && (s.prey || !me.safe)) { s.bit = true; if (s.prey) { s.prey.gone = 28 + 20 * this.rand(); } else this.told.push({ who: 'orthacanthus', what: 'bite' }); s.timer = Math.min(s.timer, 0.15); } if (s.timer <= 0) { if (!s.bit && !s.prey) this.told.push({ who: 'orthacanthus', what: 'miss' }); s.mood = 'cruise'; s.timer = 10; s.off = (s.bit ? 16 : 8) * mode.peace; s.prey = null; } }
    // It can go only where there is water enough to carry it.
    const floor = s.mood === 'rush' || s.mood === 'aim' ? need * 0.62 : need; if (D(want, L * 0.5) < floor) { let free = want; for (let i = 1; i < 8; i++) { if (D(want + i * 0.4, L * 0.55) > need) { free = want + i * 0.4; break; } if (D(want - i * 0.4, L * 0.55) > need) { free = want - i * 0.4; break; } } want = free; rate = 3; if (D(s.yaw, L * 0.42) < floor) fast = Math.min(fast, L * 0.15); }
    s.turn = damp(s.turn, clamp(wrapAngle(want - s.yaw) * 2.6, -rate, rate), 6, dt); s.yaw = wrapAngle(s.yaw + s.turn * dt); s.speed = damp(s.speed, fast, s.mood === 'rush' ? 12 : 3, dt); s.x += Math.sin(s.yaw) * s.speed * dt; s.z += Math.cos(s.yaw) * s.speed * dt; const d = this.depth(s.x, s.z); if (d < need * 0.5) { const q = POOLS[s.pool], k = 1 - Math.exp(-1.4 * dt), m = near(s, q) || 1; s.x += ((q.x - s.x) / m) * L * k; s.z += ((q.z - s.z) / m) * L * k; } const g = this.bed(s.x, s.z); s.y = damp(s.y, Math.max(g + L * 0.075, this.level - (s.mood === 'cruise' ? Math.max(L * 0.13, d * 0.42) : L * 0.075)), 2.2, dt);
  }
}
export { cover, FLOODED, LAST, PARTED, JOINED, lerp };
