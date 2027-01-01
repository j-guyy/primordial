import { clamp, damp, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import type { Life, Stage } from './life.ts';
import { locked, mode } from './mode.ts';
import { armZ, brink, FULL, HOLLOWS, LEDGE, LOW, plain, type Bed } from './river-plain.ts';
import { Arm, Swimmer, weedAt, WEED } from './shallows.ts';

/**
 * The rules of a river plain that floods and dries: how the water stands, how a limbed animal hauls itself over mud, how fish are cut off in hollows, and how a
 * big fish strikes at the water's edge. Lengths are cm and times are seconds. No graphics here, so that whole lives can be played in tests.
 */
export { ARM_END, armAt, armZ, brink, edge, FULL, HOLLOWS, inside, LEDGE, LOW, PLAIN, plain, type Bed, type Hollow } from './river-plain.ts';
export const ICHTHYOSTEGA_STAGES: Stage[] = [{ name: 'Young', length: 15, food: 7 }, { name: 'Half grown', length: 45, food: 6 }, { name: 'Nearly grown', length: 75, food: 5 }, { name: 'Grown', length: 100, food: 0 }];

/** What the player asks for in one moment. `push` and `snap` are true only when the key goes down. */
export interface Hands { x: number; z: number; push: boolean; snap: boolean; dash: boolean; rise?: boolean; sink?: boolean }
export const IDLE: Hands = { x: 0, z: 0, push: false, snap: false, dash: false };
/** Seconds that one haul takes, and the part of it in which a push takes hold: the hands are planted, and the body has not gone over them yet. */
export const BEAT = 0.92, BITE: [number, number] = [0.33, 0.66], TRUE: [number, number] = [0.38, 0.57];
/** Pushes in a row that still make it go farther. */ export const STREAK = 4;
export const planted = (u: number): number => smooth(0.4, 0.93, u);
export type Felt = 'planted' | 'push' | 'true' | 'slip';

/** A limbed animal that swims, and hauls itself over land with both arms at once. */
export class Hauler {
  x = 0; y = 0; z = 0; yaw = 0; speed = 0; /** Length of the body. */ L = 45; /** Whole hauls so far; the fraction is the moment within this one. */ beat = 0; /** How far one haul carries it, in lengths. */ stride = 0.15;
  /** Speed left over from a push, in lengths a second. */ slide = 0; streak = 0; slip = 0; /** 1 lying on land, 0 afloat. */ land = 0; /** Its belly has touched the ground, and it has to haul until the water lifts it again. */ ashore = false; depth = 0; back = false; stamina = 1; dashing = false; snap = 0; turn = 0; climb = 0; hauling = false; /** 1 for a moment after a push that took hold. */ surge = 0; private pushed = -1; private ground: Bed;
  constructor(ground: Bed) { this.ground = ground; }
  put(x: number, z: number, yaw: number, L: number): void { Object.assign(this, { x, z, yaw, L, speed: 0, slide: 0, streak: 0, slip: 0, stamina: 1, dashing: false, snap: 0, turn: 0, surge: 0, back: false, ashore: false, land: 0, y: this.ground(x, z) + 0.07 * L }); }
  /** How high its back is above its belly. */ get tall(): number { return this.L * 0.15; }
  get u(): number { return ((this.beat % 1) + 1) % 1; }
  update(dt: number, h: Hands, level: number): Felt | null {
    const L = this.L, D = (this.depth = level - this.ground(this.x, this.z)); if (this.ashore ? D > this.tall * 1.1 : D < this.tall * 0.62) this.ashore = !this.ashore; this.land = damp(this.land, this.ashore ? 1 : 0, 9, dt); const land = this.ashore, hard = Math.min(1, Math.hypot(h.x, h.z)), want = hard > 0.1 ? Math.atan2(h.x, h.z) : this.yaw; let felt: Felt | null = null, need = wrapAngle(want - this.yaw);
    this.surge = Math.max(0, this.surge - dt * 2.4); this.slip = Math.max(0, this.slip - dt); this.snap = Math.max(0, this.snap - dt); let ahead = 0;
    if (land) {
      // Asked to go the other way, it shoves itself backwards rather than turn on the spot.
      this.dashing = false; if (hard <= 0.1) this.back = false; else if (Math.abs(need) > 2.05) this.back = true; else if (Math.abs(need) < 1.35) this.back = false; if (this.back) need = wrapAngle(need + Math.PI);
      const go = hard > 0.1, was = this.u; if (go && !this.hauling) { this.beat = Math.ceil(this.beat) + 0.17; this.pushed = -1; } else if (this.hauling && !go && this.slide < 0.05) this.streak = 0; this.hauling = go; const from = go ? Math.max(this.u, 0) : was;
      if (go && this.slip <= 0) { this.beat += dt / BEAT; const u = this.u, turned = u < from; if (turned && Math.floor(this.beat) - this.pushed > 1) this.streak = 0; ahead = (planted(u) - (turned ? planted(from) - 1 : planted(from))) * this.stride; if (from < BITE[0] && u >= BITE[0]) felt = 'planted'; }
      if (h.push && go) {
        const u = this.u, n = Math.floor(this.beat), wide = 0.03 * (mode.warn - 1) / 0.3; if (this.pushed !== n) {
          if (u >= BITE[0] - wide && u <= BITE[1] + wide) { const dead = u >= TRUE[0] - wide && u <= TRUE[1] + wide; if (dead) this.streak = Math.min(STREAK, this.streak + 1); this.pushed = n; const far = (0.1 + (dead ? 0.05 : 0) + 0.052 * this.streak) * (this.back ? 0.85 : 1); this.slide += far * 3; this.surge = 1; felt = dead ? 'true' : 'push'; }
          else if (u > 0.06) { this.pushed = n; this.slip = 0.34; this.streak = 0; this.slide *= 0.4; felt = 'slip'; } }
      }
      const s = Math.sin(this.yaw), c = Math.cos(this.yaw), q = this.back ? -1 : 1, rise = ((this.ground(this.x + s * L * 0.3 * q, this.z + c * L * 0.3 * q) - this.ground(this.x - s * L * 0.3 * q, this.z - c * L * 0.3 * q)) / (L * 0.6)); this.slide *= Math.exp(-(3 + 3 * clamp(rise, -0.5, 1)) * dt);
      this.turn = damp(this.turn, go ? clamp(need * 4, -1.7, 1.7) * (0.55 + 0.45 * (1 - Math.abs(this.u - 0.5) * 2)) : 0, 8, dt); this.yaw += this.turn * dt; const step = (ahead * (1 - 0.45 * clamp(rise)) + this.slide * dt) * L * q; this.x += Math.sin(this.yaw) * step; this.z += Math.cos(this.yaw) * step; this.speed = damp(this.speed, Math.abs(step) / Math.max(dt, 1e-4), 6, dt);
    } else {
      this.back = false; this.hauling = false; this.streak = 0; this.slide *= Math.exp(-5 * dt); const free = smooth(this.tall * 0.9, this.tall * 2, D); this.dashing = h.dash && hard > 0.1 && this.stamina > (this.dashing ? 0 : 0.25); this.stamina = clamp(this.stamina + dt * (this.dashing ? -1 / 1.7 : 1 / 3.4));
      const full = L * lerp(0.62, 1.12, free) * (this.dashing ? 1.95 : 1); this.turn = damp(this.turn, clamp(need * 6, -3.6, 3.6), 9, dt); this.yaw += this.turn * dt; this.speed = damp(this.speed, full * hard * (Math.abs(need) > 1.4 ? 0.35 : 1), this.dashing ? 5 : 3, dt);
      const v = this.speed + this.slide * L + (this.snap > 0.42 ? L * 1.5 : 0); this.x += Math.sin(this.yaw) * v * dt; this.z += Math.cos(this.yaw) * v * dt;
    }
    if (h.snap && this.snap <= 0) this.snap = 0.62; this.yaw = wrapAngle(this.yaw); this.float(dt, h, level); return felt;
  }
  /** How high it is held: on its belly, or anywhere between the bed and the surface. */
  private float(dt: number, h: Hands, level: number): void { const g = this.ground(this.x, this.z), low = g + 0.075 * this.L, top = Math.max(low, level - 0.05 * this.L), was = this.y, goal = this.ashore ? low : clamp(h.rise ? this.y + this.L * 1.2 * dt : h.sink ? this.y - this.L * 1.2 * dt : Math.min(this.y, top) + Math.max(0, low - this.y), low, top); this.y = this.ashore ? damp(this.y, goal, 14, dt) : clamp(damp(this.y, goal, 20, dt), low - 2, top); this.climb = damp(this.climb, (this.y - was) / Math.max(dt, 1e-4) / this.L, 6, dt); }
  /** Where its mouth is. */ mouth(): { x: number; z: number } { return { x: this.x + Math.sin(this.yaw) * this.L * 0.45, z: this.z + Math.cos(this.yaw) * this.L * 0.45 }; }
}

/** How long a skin stays damp in the open: a larger body dries more slowly. */
export const drying = (L: number): number => 22 + L * 0.34;

export type PreyKind = 'remigolepis' | 'oervigia';
/** A fish in a hollow, or on the ledge along the river where `pool` is -1. */
export interface Prey { kind: PreyKind; pool: number; x: number; y: number; z: number; yaw: number; length: number; speed: number; turn: number; /** Seconds that it lies stranded, thrashing. */ aground: number; gone: number; goal: { x: number; z: number }; wait: number; fear: number; walk: number }
/** How deep the water has to be for it to swim. */ export const floats = (p: { length: number }): number => p.length * 0.24;

/** The big fish of the river. It can only come where the water carries it, and a little way beyond on its belly. */
export class Striker {
  x = 900; y = -60; z = 0; yaw = 0; length = 220; speed = 0; turn = 0; mood: 'cruise' | 'stalk' | 'aim' | 'lunge' | 'back' | 'stuck' = 'cruise'; timer = 4; jaw = 0; /** How long it leaves the player alone. */ off = 0; /** Whom it is after, if not the player. */ prey: Prey | null = null; /** How far beyond the water its jaws get, and how many times it has tried in vain. */ reach = 70; tries = 0; bold = false;
  aim = { x: 0, z: 0 }; /** Where the last strike ended. */ mark: { x: number; z: number; yaw: number; far: number } | null = null; private left = 0; private lane = 1; private bitten = false; waited = 0; thrash = 0;
  get mouth(): { x: number; z: number } { return { x: this.x + Math.sin(this.yaw) * this.length * 0.47, z: this.z + Math.cos(this.yaw) * this.length * 0.47 }; }
  get after(): boolean { return !this.prey && (this.mood === 'stalk' || this.mood === 'aim' || this.mood === 'lunge'); }
  /** The point nearest to somebody from which it can strike. */
  private post(q: { x: number; z: number }): { x: number; z: number } { const e = brink(q.z); return { x: e + LEDGE + 45, z: q.z }; }
  update(dt: number, me: { x: number; z: number; L: number; seen: boolean; speed: number }, prey: readonly Prey[], bed: Bed, level: number): 'aims' | 'lunges' | 'bite' | 'miss' | 'ate' | 'stuck' | 'left' | 'seen' | null {
    const L = this.length, ashore = brink(me.z) - me.x, target = this.prey ?? me; this.timer -= dt; this.off = Math.max(0, this.off - dt); this.jaw = Math.max(0, this.jaw - dt * 2); this.thrash = Math.max(0, this.thrash - dt); let out: ReturnType<Striker['update']> = null, go = 0, want = this.yaw, rate = 1.6;
    // It may be hunted: in the river, or on the mud within reach of the jaws. A calm animal is found from less far.
    const sight = (this.bold ? 1200 : 620 * mode.sight * (me.speed > me.L * 0.4 ? 1 : 0.62)), open = me.seen && ashore < this.reach * (this.bold ? 0.985 : 0.9) && Math.hypot(me.x - this.x, me.z - this.z) < sight;
    if (this.mood === 'cruise') {
      const e = brink(this.z), line = e + LEDGE + 130 + 60 * Math.sin(this.z / 230); if (this.z > 820) this.lane = -1; if (this.z < -820) this.lane = 1; if (this.bold && Math.abs(me.z - this.z) > 160) this.lane = Math.sign(me.z - this.z); const slow = this.bold && Math.abs(me.z - this.z) < 220; want = Math.atan2(clamp(line - this.x, -160, 160), this.lane * 170); go = slow ? 45 : this.bold ? 150 : 95;
      if (open && this.off <= 0) { this.prey = null; this.mood = 'stalk'; this.waited = 0; out = 'seen'; } else if (!this.bold && this.timer <= 0) { this.timer = 9; const p = prey.filter((q) => q.pool < 0 && q.gone <= 0).sort((a, b) => Math.hypot(a.x - this.x, a.z - this.z) - Math.hypot(b.x - this.x, b.z - this.z))[0]; if (p && Math.hypot(p.x - this.x, p.z - this.z) < 520) { this.prey = p; this.mood = 'stalk'; this.waited = 0; } }
    } else if (this.mood === 'stalk') {
      if (this.prey && (this.prey.gone > 0 || (open && this.off <= 0))) this.prey = null; const p = this.post(target), d = Math.hypot(p.x - this.x, p.z - this.z), face = Math.atan2(target.x - this.x, target.z - this.z); this.waited += dt; if (d > 70) { want = Math.atan2(p.x - this.x, p.z - this.z); go = Math.min(this.prey ? 130 : 215, d * 1.6 + 30); rate = 2.4; } else { want = face; go = 14; rate = 2.6; }
      if (!this.prey && !open) { if (this.waited > 2.5) { this.mood = 'cruise'; this.timer = 5; this.off = this.bold ? 0.6 : 5 * mode.peace; out = 'left'; } }
      else if (d < 90 && Math.abs(wrapAngle(face - this.yaw)) < 0.3) { this.mood = 'aim'; this.timer = this.prey ? 0.8 : this.whole; this.aim = { x: target.x, z: target.z }; if (!this.prey) out = 'aims'; }
    } else if (this.mood === 'aim') {
      const fixed = locked(0.5, this.whole); if (this.timer > fixed || this.prey) { this.aim.x = target.x; this.aim.z = target.z; } want = Math.atan2(this.aim.x - this.x, this.aim.z - this.z); rate = 3; go = -8; this.jaw = Math.max(this.jaw, 0.25);
      if (this.timer <= 0) { this.mood = 'lunge'; this.bitten = false; this.yaw = want; const e = brink(this.aim.z), shore = Math.max(0, this.x - e) / Math.max(0.35, -Math.sin(want)), most = shore + this.reach / Math.max(0.35, -Math.sin(want)); this.left = this.prey ? Math.min(most, Math.hypot(this.aim.x - this.x, this.aim.z - this.z)) - L * 0.44 : this.bold ? most - L * 0.47 : Math.min(most, Math.hypot(this.aim.x - this.x, this.aim.z - this.z) + 45) - L * 0.47; this.left = Math.max(30, this.left); if (!this.prey) out = 'lunges'; }
    } else if (this.mood === 'lunge') {
      const v = 260 + Math.min(420, this.left * 3), step = Math.min(this.left, v * dt), s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.x += s * step; this.z += c * step; this.left -= step; this.jaw = 1; this.speed = v; const m = this.mouth;
      if (this.prey) { if (Math.hypot(this.prey.x - m.x, this.prey.z - m.z) < 32 + this.prey.length * 0.4) { this.prey.gone = 24; this.prey = null; this.bitten = true; out = 'ate'; this.off = Math.max(this.off, 9 * mode.peace); } }
      else if (!this.bitten && me.seen && Math.hypot(me.x - m.x, me.z - m.z) < 20 + me.L * 0.19) { this.bitten = true; out = 'bite'; }
      if (this.left <= 0.5 && !out) { const was = this.prey; this.prey = null; this.timer = 1; this.mark = { x: m.x, z: m.z, yaw: this.yaw, far: brink(m.z) - m.x }; const beached = this.mark.far > 40; this.thrash = beached ? 2.2 : 0; this.mood = 'back'; if (!was && !this.bitten) { out = 'miss'; if (this.bold && beached) { this.tries++; if (this.tries >= TRIES) { this.mood = 'stuck'; out = 'stuck'; } else this.reach = REACH[this.tries]; } } this.off = this.bold ? 1.4 : this.bitten ? 22 * mode.peace : was ? this.off : 13 * mode.peace; }
      this.y = damp(this.y, Math.max(bed(this.x, this.z) + L * 0.1, level - L * 0.07), 8, dt); return out;
    } else if (this.mood === 'back') { // wriggles back, tail first, until the water carries it again
      const s = Math.sin(this.yaw), c = Math.cos(this.yaw), k = this.timer > 0.4 ? 25 : 120; const out_ = Math.max(0.55, -s), z = -c * (this.timer > 0.4 ? 1 : 0.4); this.x += out_ * k * dt; this.z += z * k * dt; this.speed = k; if (this.x > brink(this.z) + LEDGE + 80) { this.mood = 'cruise'; this.timer = 6; } this.y = damp(this.y, Math.max(bed(this.x, this.z) + L * 0.1, level - L * 0.1), 4, dt); return out;
    } else { this.speed = 0; this.y = damp(this.y, bed(this.x, this.z) + L * 0.066, 6, dt); this.jaw = 0.25 + 0.25 * Math.sin(this.timer * 2.1); return null; }
    this.turn = damp(this.turn, clamp(wrapAngle(want - this.yaw) * 2.4, -rate, rate), 5, dt); this.yaw = wrapAngle(this.yaw + this.turn * dt); this.speed = damp(this.speed, go, 2.2, dt); this.x += Math.sin(this.yaw) * this.speed * dt; this.z += Math.cos(this.yaw) * this.speed * dt; const e = brink(this.z) + LEDGE + 20; if (this.x < e) this.x = damp(this.x, e, 6, dt); this.x = Math.min(this.x, brink(this.z) + 820);
    const deep = bed(this.x, this.z) + L * 0.12, near = this.mood === 'aim' || this.mood === 'stalk'; this.y = damp(this.y, Math.max(deep, level - (near ? L * 0.1 : L * 0.24)), 1.6, dt); return out;
  }
  get whole(): number { return (this.bold ? 2.1 : 1.15) * mode.warn; }
}
/** How far up the bank each strike of the last chapter carries it, and how many it takes until it cannot get back. */ export const REACH = [105, 150, 195], TRIES = 3;

export type News = 'spotted' | 'opens' | 'bites' | 'lost' | 'dodged' | Felt | 'caught' | 'nothing' | 'grown' | 'dry' | 'dried' | 'wet' | 'flood' | 'ebb' | 'parted' | 'hurt' | 'dead' | 'seen' | 'aims' | 'lunges' | 'miss' | 'left' | 'ate' | 'stuck' | 'aground' | 'splash' | 'kin';
/** Everything on the plain that the rules are about. `life` keeps the sizes, the meals and the wounds. */
export class Flood {
  readonly me: Hauler; readonly kin: Hauler; readonly hunter = new Striker(); /** The side arm and all that lives there. */ readonly arm: Arm; /** How the youngest swims there. */ readonly small: Swimmer; hidden = false; prey: Prey[] = []; readonly news: News[] = []; level = FULL; goal = FULL; /** 1 for a wet skin, 0 for one that has dried out. */ skin = 1; parched = 0; calm = false; clock = 0; private rain = 0; private readonly life: Life; readonly bed: Bed; private rand: () => number; private dozing = 6; private aims = 0; private kinFed = 14; /** Seconds since the last meal or flood. */ private lean = 0; private low = false;
  constructor(life: Life, bed: Bed = plain, seed = 360) { this.life = life; this.bed = bed; this.me = new Hauler(bed); this.kin = new Hauler(bed); this.arm = new Arm(bed, seed); this.small = new Swimmer(bed); this.rand = rng(seed); }
  /** Where the river begins, at this place along it. */ shore(z: number): number { return brink(z); }
  /** 0, 1 and 2 for the sizes that haul themselves over land, and -1 for the youngest. */ private get size(): number { return this.life.stage - 1; }
  get armZ(): number { return armZ(Math.max(-470, Math.min(470, this.me.x))); }
  depth(x: number, z: number): number { return this.level - this.bed(x, z); }
  begin(): void {
    const { life, me, hunter: h, kin } = this, S = this.size; life.restart(); this.skin = 1; this.parched = 0; this.lean = 0; this.rain = 0; this.low = false; this.news.length = 0; const start = S < 0 ? { x: WEED[5].x + 46, z: WEED[5].z + (armZ(WEED[5].x) > WEED[5].z ? 34 : -34), yaw: 1.2 } : S === 0 ? { x: brink(0) + 40, z: 40, yaw: -1.62 } : S === 1 ? { x: 120, z: 10, yaw: 1.5 } : { x: 100, z: 20, yaw: 1.57 };
    me.put(start.x, start.z, start.yaw, life.now.length); kin.put(-560, 560, 2.2, 88); this.level = S === 2 ? 4 : FULL - 5; this.goal = LOW; Object.assign(h, { x: brink(-600) + LEDGE + 180, z: S === 2 ? -340 : -600, yaw: 0.2, mood: 'cruise', timer: 6, off: S === 0 ? 14 : S === 1 ? 8 : 3, prey: null, tries: S === 2 ? h.tries : 0, bold: S === 2, reach: S === 2 ? REACH[Math.min(h.tries, TRIES - 1)] : S === 0 ? 55 : 75, length: S === 0 ? 200 : 235, mark: null, thrash: 0, jaw: 0 }); if (S < 0) { this.small.put(start.x, start.z, start.yaw, life.now.length, LOW); this.level = LOW; this.arm.lurker.place(1); this.arm.lurker.off = 14; h.off = 1e9; } this.stock();
  }
  /** Fish that the flood has left behind, for this size. */
  private stock(): void {
    this.prey = []; const S = Math.max(0, this.size), add = (kind: PreyKind, pool: number, length: number) => { const p: Prey = { kind, pool, x: 0, y: 0, z: 0, yaw: this.rand() * 6.28, length, speed: 0, turn: 0, aground: 0, gone: 0, goal: { x: 0, z: 0 }, wait: 0, fear: 0, walk: 0 }; this.settle(p); this.prey.push(p); };
    HOLLOWS.forEach((_, i) => { const n = S === 0 ? [2, 3, 3, 4, 3, 3][i] : S === 1 ? [0, 0, 0, 1, 1, 1][i] : 0; for (let k = 0; k < n; k++) add(k % 3 === 2 || S ? 'oervigia' : 'remigolepis', i, S ? 27 + this.rand() * 8 : 13 + this.rand() * 5); }); for (let k = 0; k < (S === 2 ? 3 : 5); k++) add('oervigia', -1, S ? 36 + this.rand() * 9 : 30);
  }
  private spot(p: Prey): { x: number; z: number } { for (let k = 0; k < 30; k++) { let x: number, z: number; if (p.pool < 0) { z = (this.rand() - 0.5) * 1500; x = brink(z) + 55 + this.rand() * 130; } else { const o = HOLLOWS[p.pool], a = this.rand() * 6.283, d = Math.sqrt(this.rand()) * o.r * 0.8; x = o.x + Math.sin(a) * d; z = o.z + Math.cos(a) * d; } if (LOW - 2 - this.bed(x, z) > floats(p) * 1.15) return { x, z }; } const o = HOLLOWS[Math.max(0, p.pool)]; return { x: o.x, z: o.z }; }
  private settle(p: Prey): void { const s = this.spot(p); p.x = s.x; p.z = s.z; p.goal = this.spot(p); p.y = this.bed(p.x, p.z) + p.length * 0.2; }
  /** Food for the player: the nearest fish, and for a half-grown one only those cut off from the river. */
  food(): Prey | null { let best: Prey | null = null, d = 1e9; const { me } = this; for (const p of this.prey) { if (p.gone > 0 || (this.size <= 0 && p.pool < 0)) continue; const k = Math.hypot(p.x - me.x, p.z - me.z) - (p.aground > 0 ? 40 : 0); if (k < d) { d = k; best = p; } } return best; }
  /** The nearest water that is deep enough to lie in, leaving out the river. */
  water(): { x: number; z: number } | null { const { me } = this; let best: { x: number; z: number } | null = null, d = 1e9; for (const o of HOLLOWS) { const k = Math.hypot(o.x - me.x, o.z - me.z) - o.r * 0.6; if (this.depth(o.x, o.z) > me.tall && k < d) { d = k; best = o; } } const e = brink(me.z) + 50; if (this.size < 2 || !best || d > 260) if (Math.abs(e - me.x) < d * (this.size ? 0.8 : 0.55)) best = { x: e, z: me.z }; return best; }

  update(dt: number, h: Hands, playing = true): void {
    const { me, life, hunter } = this; this.clock += dt; me.L = life.length; const alive = life.alive; if (playing) life.update(dt);
    if (alive && playing && this.size < 0) { this.nursery(dt, h); return; }
    if (this.rain > 0 && (this.rain -= dt) <= 0) { this.goal = LOW; this.news.push('ebb'); } const was = this.level; this.level += clamp(this.goal - this.level, -dt * (this.level > 8 ? 2.1 : 0.9), dt * 5); if (was > 6 && this.level <= 6 && !this.low) { this.low = true; this.news.push('parted'); } if (this.level > 10) this.low = false;
    const swam = me.ashore, felt = me.update(dt, alive && playing ? h : IDLE, this.level); if (felt) this.news.push(felt); if (swam && !me.ashore) this.news.push('splash'); this.edge(me);
    if (alive && playing) { this.dry(dt); if (h.snap && me.snap > 0.6) this.aims = 0.3; if (this.aims > 0) { this.aims -= dt; if (this.bite()) this.aims = 0; else if (this.aims <= 0) this.news.push('nothing'); } if (this.size >= 0 && !life.adult && life.grow()) { this.news.push('grown', 'flood'); this.goal = life.adult ? 5 : FULL; this.rain = 7; if (life.adult) this.goal = 6; hunter.off = 12; hunter.length = 235; hunter.reach = 75; if (life.adult) { hunter.bold = true; hunter.reach = REACH[0]; hunter.tries = 0; } this.stock(); } }
    // When the hollows are nearly fished out, or the player has gone hungry for long, the river comes over the plain again and leaves new fish behind.
    if (alive && playing && !life.adult && this.goal === LOW && this.low) { this.lean += dt; const few = this.size === 0 && this.prey.filter((p) => p.pool >= 0 && p.gone <= 0).length < 4; if ((few && this.lean > 6) || this.lean > 100) { this.lean = 0; this.goal = FULL; this.rain = 9; this.news.push('flood'); for (const p of this.prey) if (p.gone > 0) p.gone = 5; } }
    for (const p of this.prey) this.swim(p, dt); this.other(dt); this.arm.update(dt, this.level, { x: me.x, y: me.y, z: me.z, L: me.L, speed: me.speed, seen: false, hidden: true, safe: true });
    const told = hunter.update(dt, { x: me.x, z: me.z, L: me.L, seen: life.alive && life.grace <= 0 && !this.calm && playing, speed: me.speed }, this.prey, this.bed, this.level); if (told === 'bite') { const b = life.bite(); if (b !== 'safe') { this.news.push(b); const a = hunter.yaw + 0.9; me.x += Math.sin(a) * 24; me.z += Math.cos(a) * 24; if (life.alive && this.size === 0) { life.die(); this.news.push('dead'); } } } else if (told) this.news.push(told);
  }
  /**
   * The same river for a player who is another animal. `me` is then only a mark for where the player is, so that everything here keeps clear of it.
   * The water, the fish, the hunter, the other Ichthyostega and the side arm live on by the same rules. Set `goal` to move the water.
   */
  /** The hollow that the other Ichthyostega rests in. */ den = 3;
  welcome(level = LOW): void { const { hunter: h } = this; this.life.stage = 2; this.life.length = this.life.now.length; this.begin(); this.level = this.goal = level; h.off = 1e9; h.bold = false; h.reach = 75; this.arm.lurker.off = 12; this.news.length = 0; }
  /** Returns what the Holoptychius of the side arm does about the player. */
  host(dt: number, g: { x: number; y: number; z: number; L: number; yaw: number; speed: number }, arm: Partial<{ seen: boolean; soft: boolean; hidden: boolean; safe: boolean }> = {}): ReturnType<Arm['update']> {
    const { me, hunter } = this; this.clock += dt; this.level += clamp(this.goal - this.level, -dt * (this.level > 8 ? 2.1 : 0.9), dt * 5); Object.assign(me, { x: g.x, y: g.y, z: g.z, yaw: g.yaw, L: g.L, speed: g.speed, depth: this.depth(g.x, g.z), ashore: false, land: 0 });
    for (const p of this.prey) this.swim(p, dt); this.other(dt); hunter.update(dt, { x: g.x, z: g.z, L: g.L, seen: false, speed: g.speed }, this.prey, this.bed, this.level); this.news.length = 0;
    return this.arm.update(dt, this.level, { x: g.x, y: g.y, z: g.z, L: g.L, speed: g.speed, seen: false, soft: false, hidden: true, safe: true, ...arm });
  }
  /** The first weeks: among the weed of the side arm, too small and too soft for the land. It creeps up on young fish, and keeps out of sight of the hunter there. */
  private nursery(dt: number, h: Hands): void {
    const { me, life, small: s, arm } = this; s.L = life.length; const creep = h.sink === true; s.pace = 1.5; s.update(dt, { ...h, rise: h.rise, dash: h.dash && !creep }, this.level, creep ? 0.55 : 1); s.z = clamp(s.z, armZ(clamp(s.x, -470, 470)) - 190, armZ(clamp(s.x, -470, 470)) + 190); s.x = Math.min(s.x, brink(s.z) + 60);
    this.hidden = !!weedAt(s.x, s.z) && s.speed < s.L * 0.75 && s.y < this.bed(s.x, s.z) + 26; Object.assign(me, { x: s.x, y: s.y, z: s.z, yaw: s.yaw, L: s.L, speed: s.speed, turn: s.turn, climb: s.climb, snap: s.snap, ashore: false, land: 0, depth: s.depth, stamina: s.stamina, dashing: s.dashing }); this.skin = 1;
    if (h.snap && s.snap > 0.58) this.aims = 0.24; if (this.aims > 0) { this.aims -= dt; const m = s.mouth; if (arm.fry.take(m, s.L * 0.27)) { this.aims = 0; life.eat(); this.news.push('caught'); } else if (this.aims <= 0) this.news.push('nothing'); }
    const told = arm.update(dt, this.level, { x: s.x, y: s.y, z: s.z, L: s.L, speed: s.speed, seen: life.grace <= 0 && !this.calm, soft: creep || this.hidden, hidden: this.hidden, safe: false });
    if (told === 'bite') { const b = life.bite(); if (b !== 'safe') { this.news.push(b === 'dead' ? 'bites' : 'hurt'); s.rush = s.L * 6; s.yaw = arm.lurker.yaw + 1.5; } } else if (told) this.news.push(told === 'seen' ? 'spotted' : told === 'aims' ? 'opens' : told === 'miss' ? 'dodged' : 'lost');
    if (life.grow()) { this.news.push('grown', 'flood'); this.goal = FULL; this.rain = 15; this.lean = 0; Object.assign(this.hunter, { off: 14, reach: 55, length: 200 }); this.stock(); me.put(s.x, s.z, s.yaw, life.length); me.y = s.y; }
    for (const p of this.prey) this.swim(p, dt); this.other(dt); const f = this.hunter; f.update(dt, { x: me.x, z: me.z, L: me.L, seen: false, speed: 0 }, this.prey, this.bed, this.level);
  }
  /** Nobody leaves the plain, and nobody gets under the big fish. */
  private edge(o: Hauler): void { o.x = clamp(o.x, -1350, brink(o.z) + 560); o.z = clamp(o.z, -1150, 1310); const h = this.hunter, s = Math.sin(h.yaw), c = Math.cos(h.yaw), a = clamp((o.x - h.x) * s + (o.z - h.z) * c, -h.length * 0.45, h.length * 0.45), dx = o.x - h.x - s * a, dz = o.z - h.z - c * a, d = Math.hypot(dx, dz) || 1, room = h.length * 0.1 + o.L * 0.12; if (d < room) { o.x += (dx / d) * (room - d); o.z += (dz / d) * (room - d); } }
  private dry(dt: number): void {
    const { me, life } = this, D = me.depth; if (D > me.tall * 0.5) { if (this.skin < 0.5 && this.skin + dt / 2.6 >= 0.5) this.news.push('wet'); this.skin = Math.min(1, this.skin + dt / 2.6); this.parched = 0; return; }
    if (this.calm) return; const was = this.skin; this.skin = Math.max(0, this.skin - (dt * mode.air * (D > -1.5 ? 0.35 : 1) * (life.adult ? 0.5 : 1)) / drying(life.length)); if (was >= 0.35 && this.skin < 0.35) this.news.push('dry'); if (this.skin <= 0 && (this.parched += dt) > 5) { life.die(); this.news.push('dried'); }
  }
  /** Its jaws close on whatever fish is in front of them. */
  private bite(): boolean { const { me, life } = this, m = me.mouth(); for (const p of this.prey) { if (p.gone > 0 || Math.hypot(p.x - m.x, p.z - m.z) > me.L * 0.17 + p.length * 0.42) continue; p.gone = p.pool < 0 ? 22 : 1e9; life.eat(); this.lean = 0; this.news.push('caught'); return true; } return false; }

  private swim(p: Prey, dt: number): void {
    if (p.gone > 0) { if ((p.gone -= dt) <= 0) { this.settle(p); if (Math.hypot(p.x - this.me.x, p.z - this.me.z) < 260) p.gone = 3; } return; }
    const { me } = this, L = p.length, need = floats(p), D = this.depth(p.x, p.z), dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz), wet = me.depth > 2, near = d < me.L * 0.75 + 26 || (d < me.L * 1.3 + 45 && me.speed > me.L * 0.55), h = this.hunter, hd = Math.hypot(p.x - h.x, p.z - h.z), threat = p.pool < 0 && hd < h.length * 0.75 && h.mood === 'lunge'; p.fear = Math.max(0, p.fear - dt); p.walk = 0;
    if (p.aground > 0) { p.aground -= dt; p.speed = damp(p.speed, 0, 5, dt); p.yaw += Math.sin(this.clock * 19 + L) * dt * 5; if (p.aground <= 0) { const o = p.pool < 0 ? { x: brink(p.z) + 150, z: p.z } : HOLLOWS[p.pool]; p.yaw = Math.atan2(o.x - p.x, o.z - p.z); p.speed = L * 2; p.fear = 0.8; p.goal = this.spot(p); } this.sit(p, dt); return; }
    if ((near && wet && me.land < 0.9) || threat) p.fear = Math.max(p.fear, 0.55); let want: number, fast: number;
    if (p.fear > 0) { want = threat ? Math.atan2(p.x - h.x, p.z - h.z) : Math.atan2(dx, dz); fast = L * (p.pool < 0 ? 2.5 : 3.3) + 12; } else { p.wait -= dt; if (Math.hypot(p.goal.x - p.x, p.goal.z - p.z) < L * 0.8 || p.wait < -14) { p.goal = this.spot(p); p.wait = 1 + this.rand() * 3; } want = Math.atan2(p.goal.x - p.x, p.goal.z - p.z); fast = p.wait > 0 ? L * 0.1 : L * 0.55; }
    // It feels the bottom come up and turns along it, unless it is rushed: then it shoots out into water that no longer carries it.
    const look = Math.max(L * 0.9, p.speed * 0.32), at = (a: number) => this.depth(p.x + Math.sin(a) * look, p.z + Math.cos(a) * look), rushed = p.fear > 0 && d < me.L * 1.1 + 30 && me.speed > me.L * 1.3;
    if (at(want) < need * 1.1 && !(rushed && !threat)) { let best = want, deep = -1e9; for (const k of [0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, 3.1]) { const v = Math.min(need * 2.2, at(want + k)) * 2 - Math.abs(k) * 1.4 - Math.abs(wrapAngle(want + k - p.yaw)) * 1.2; if (v > deep) { deep = v; best = want + k; } } want = best; }
    p.turn = damp(p.turn, clamp(wrapAngle(want - p.yaw) * 7, -5, 5), 10, dt); p.yaw = wrapAngle(p.yaw + p.turn * dt); p.speed = damp(p.speed, fast * (Math.abs(wrapAngle(want - p.yaw)) > 1.4 ? 0.5 : 1), 5, dt); p.x += Math.sin(p.yaw) * p.speed * dt; p.z += Math.cos(p.yaw) * p.speed * dt;
    if (D < need * 0.72) { p.aground = 2.4; this.news.push('aground'); } else if (D < need) p.speed *= Math.exp(-3 * dt); if (p.pool < 0) p.x = Math.min(p.x, brink(p.z) + 230); this.sit(p, dt);
  }
  private sit(p: Prey, dt: number): void { const g = this.bed(p.x, p.z), top = this.level - p.length * 0.1; p.y = damp(p.y, Math.max(g + p.length * 0.13, Math.min(top, g + p.length * (p.fear > 0 ? 0.3 : 0.18))), 9, dt); }

  /** Another of its kind that lives by its own needs: it hauls from hollow to hollow and takes a fish now and then. */
  private other(dt: number): void {
    const k = this.kin; this.kinFed -= dt; const p = this.prey.filter((q) => q.gone <= 0 && q.pool >= 2 && (q.pool === this.den || this.den === 3)).sort((a, b) => Math.hypot(a.x - k.x, a.z - k.z) - Math.hypot(b.x - k.x, b.z - k.z))[0], rest = this.kinFed > 0, o = p ?? HOLLOWS[this.den], d = Math.hypot(o.x - k.x, o.z - k.z), wetHere = k.depth > k.tall, still = rest && wetHere, dx = o.x - k.x, dz = o.z - k.z, meD = Math.hypot(this.me.x - k.x, this.me.z - k.z);
    this.dozing -= dt; const h: Hands = still || d < 6 ? IDLE : { x: dx / d, z: dz / d, push: k.ashore && k.u > 0.42 && k.u < 0.5 && Math.floor(k.beat) % 2 === 0, snap: false, dash: false }; k.update(dt, h, this.level); if (meD < 60 && meD > 0) { k.x -= ((this.me.x - k.x) / meD) * dt * 30; k.z -= ((this.me.z - k.z) / meD) * dt * 30; } this.edge(k);
    if (p && !rest && d < k.L * 0.62 && k.snap <= 0) { k.snap = 0.62; p.gone = 1e9; this.kinFed = 38; if (Math.hypot(k.x - this.me.x, k.z - this.me.z) < 420) this.news.push('kin'); }
  }
}
