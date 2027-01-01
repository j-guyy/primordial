import { clamp, damp, fbm, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import type { Stage } from './life.ts';
import { mode } from './mode.ts';

/**
 * The dark reef of England as rules, with nothing drawn. One unit is a millimetre. Whatever moves stirs the water, and stirred water shines for a moment. The
 * same list of lights is drawn on the screen and seen by the hunter, so what the player sees is what it sees. That the water here shone is our guess, and so is
 * every number that is not a body length.
 */
export const REEF = 640;
export const PAULINE_STAGES: Stage[] = [{ name: 'Young', length: 3, food: 16 }, { name: 'Half grown', length: 6.4, food: 11 }, { name: 'Large', length: 10.2, food: 14 }, { name: 'Fully grown', length: 10.2, food: 0 }];
/** The hunter grows with the player, or it would soon be harmless. The largest of the three fossils is 5.7 mm long; anything longer is our guess. */
export const HUNTER_LENGTH = [5.7, 7.4, 11.5, 11.5];

/** A place where the water shines. */
export interface Lit { x: number; y: number; z: number; /** How bright it is, and how bright it is drawn. */ power: number; shown: number; r: number; hue: number; who: unknown; /** A puff keeps its light far longer. */ puff: number; /** Which way it moves on, in millimetres a second. */ vx: number; vz: number; /** Where it last left a part of itself behind. */ fx: number; fz: number; /** Such a part, which stays where it is. */ left: boolean; /** How far it has been let in among the few lights that a weak graphics card draws, 0 to 1. */ kept: number }
/** Who a flash belongs to: nobody, so that its last glimmer is never taken for the one who threw it. */
export const FLASH = 'flash';
const FADE = 1.05;
export class Stir {
  readonly list: Lit[];
  constructor(count = 24) { this.list = Array.from({ length: count }, () => ({ x: 0, y: -999, z: 0, power: 0, shown: 0, r: 8, hue: 0, who: null, puff: 0, vx: 0, vz: 0, fx: 0, fz: 0, left: false, kept: 0 })); }
  /** Something moved here. Its light joins the last one that it left if that is close, and else starts a new one. As it is carried along, it leaves fainter ones behind, so that a trail hangs in the water. */
  add(x: number, y: number, z: number, power: number, r: number, who: unknown, hue = 0, puff = 0): Lit | null {
    if (power < 0.02) return null; let free: Lit | null = null;
    for (const l of this.list) { if (!puff && !l.puff && !l.left && l.who === who && l.shown + l.power > 0.01 && Math.hypot(l.x - x, l.y - y, l.z - z) < r * 0.55) { const k = 0.35, far = 60 * k; l.vx = lerp(l.vx, (x - l.x) * far, 0.08); l.vz = lerp(l.vz, (z - l.z) * far, 0.08); l.x = lerp(l.x, x, k); l.y = lerp(l.y, y, k); l.z = lerp(l.z, z, k); l.power = Math.max(l.power, power); l.r = damp(l.r, r, 6, 1 / 60); if (power > 0.4 && Math.hypot(l.x - l.fx, l.z - l.fz) > r) { l.fx = l.x; l.fz = l.z; this.leave(l); } return l; } const v = l.puff > 0 ? 9 : l.power + l.shown; if (!free || v < free.puff + free.power + free.shown) free = l; }
    if (!free || (free.power + free.shown > 0.06 && !puff && free.power + free.shown > power * 0.25)) return null;
    return Object.assign(free, { x, y, z, power, r, who, hue, puff, shown: 0, vx: 0, vz: 0, fx: x, fz: z, left: false, kept: 0 });
  }
  private leave(l: Lit): void { let o = this.list[0]; for (const q of this.list) if (q.power + q.shown + q.puff * 9 < o.power + o.shown + o.puff * 9) o = q; if (o === l || o.power + o.shown > 0.15) return; Object.assign(o, l, { power: l.power * 0.55, shown: l.shown * 0.55, r: l.r * 0.9, vx: 0, vz: 0, left: true }); l.power *= 0.92; l.shown *= 0.9; }
  update(dt: number): void { for (const l of this.list) { if (l.puff > 0) l.puff = Math.max(0, l.puff - dt); else l.power *= Math.exp(-dt / FADE); l.vx *= Math.exp(-dt * 4); l.vz *= Math.exp(-dt * 4); if (l.power < 0.004) l.power = 0; l.shown = damp(l.shown, l.power, l.shown < l.power ? 9 : 5, dt); if (l.shown < 0.003 && !l.power) { l.shown = 0; l.who = null; } } }
  clear(): void { for (const l of this.list) l.power = l.shown = l.puff = 0; }
  /** How brightly a place is lit, 0 to about 1. */
  at(x: number, y: number, z: number): number { let s = 0; for (const l of this.list) if (l.power > 0) { const d = Math.hypot(l.x - x, l.y - y, l.z - z) / l.r; s += l.power / (1 + d * d * 1.6); } return s; }
}

/** The player as the hunter may find it. */
export interface Game { x: number; y: number; z: number; length: number; /** Deep among the sponges, where long legs do not reach. */ safe: boolean; open: boolean }
/** Somebody else that it can catch. */
export interface Other { x: number; y: number; z: number; length: number }
export type Mood = 'hang' | 'wake' | 'come' | 'aim' | 'lunge' | 'search' | 'go' | 'eat';
export type Told = 'seen' | 'bite' | 'miss' | 'lost' | 'blocked' | 'fooled' | 'caught' | null;

/** How long it holds its claws open before it strikes. */
export const AIM = 0.62; const WAKE = 1.25, LUNGE = 0.42, OFF = 17, /** How far ahead of a moving light it strikes, in seconds. */ LEAD = 0.3;

/**
 * The mind of the sea spider. It hangs dark in the water until something shines. Then its legs begin to glow as it wakes, it comes for the light, and strikes at
 * the place where it saw it last. Whoever goes dark in time is lost to it, and a brighter light draws it away. After that it goes for somebody else.
 */
export class Hanger {
  x = 0; y = 0; z = 0; yaw = 0; pitch = 0; speed = 0; phase = 0; claw = 0; /** How much its own legs shine, 0 to 1. */ glow = 0; length = HUNTER_LENGTH[0]; mood: Mood = 'hang'; timer = 0; /** Whether the light it is after is the player's. */ mine = false; /** Seconds for which it takes no notice of the player. */ off = 0; full = 0; wakes = 0;
  /** Where it last saw the light, and how sure it is of it: the sum of the way it still had to go in the dark. */ readonly aim = { x: 0, y: 0, z: 0 }; readonly goal = { x: 0, y: 0, z: 0 }; private vy = 0; private from = { x: 0, y: 0, z: 0 }; private blind = 0; private slip = { x: 0, z: 0 }; private tries = 0; private lure: Lit | null = null; private spin = 0; /** A flash has drawn it away from the player. */ private duped = false; private rand: () => number;
  constructor(rand: () => number = Math.random) { this.rand = rand; }
  get span(): number { return this.length * 1.8; }
  /** How far it makes out a light as bright as a small swimmer in a hurry. */
  get sight(): number { return 78 + this.length * 6; }
  get speedy(): number { return 26 + this.length * 2.1; }
  get after(): boolean { return this.mood === 'wake' || this.mood === 'come' || this.mood === 'aim' || this.mood === 'lunge'; }
  /** How close it is to biting the player, 0 to 1. */
  get level(): number { return !this.mine ? 0 : this.mood === 'lunge' ? 1 : this.mood === 'aim' ? 0.92 : this.mood === 'come' ? 0.65 : this.mood === 'wake' ? 0.45 : this.mood === 'search' ? 0.4 : 0; }
  place(x: number, y: number, z: number): void { Object.assign(this, { x, y, z, speed: 0, vy: 0, spin: 0, glow: 0, claw: 0, yaw: this.rand() * 6.283 }); this.rest(3); }
  rest(seconds: number): void { this.mood = 'hang'; this.timer = seconds; this.mine = false; this.lure = null; this.tries = 0; }
  /** It comes up out of the dark for the light of a crowd, and passes close to `at`. */
  summon(x: number, y: number, z: number, at: { x: number; y: number; z: number }): void { this.place(x, y, z); this.yaw = Math.atan2(at.x - x, at.z - z); this.mood = 'come'; this.timer = 9; this.off = this.full = this.blind = 0; this.duped = false; this.slip.x = this.slip.z = 0; Object.assign(this.aim, at); }
  /** It turns away from the player and goes for a place further off. */
  leave(to: { x: number; y: number; z: number }, off = OFF): void { this.mood = 'go'; this.timer = 7; this.mine = false; this.lure = null; this.tries = 0; this.off = off * mode.peace; this.duped = false; Object.assign(this.goal, to); }

  /** How strongly a light draws it. */
  private pull(l: Lit): number { const d = Math.hypot(l.x - this.x, l.y - this.y, l.z - this.z), own = l.hue === 1; return own || l.power < 0.05 ? 0 : l.power * (l.who === 'player' ? mode.sight : 1) * Math.exp(-((d / this.sight) ** 2)); }
  private best(stir: Stir, open: boolean): Lit | null { let best: Lit | null = null, most = 0.3; for (const l of stir.list) { if (l.who === 'player' && (this.off > 0 || !open) || l.who === FLASH && this.off > 0) continue; const p = this.pull(l) * (l === this.lure ? 1.15 : 1) * (l.who === 'player' ? 1.25 : 1); if (p > most) { most = p; best = l; } } return best; }

  /** `over` is the lowest height at which it clears the corals at a place. `prey` finds somebody else near the point where it strikes. */
  update(dt: number, stir: Stir, me: Game, over: (x: number, z: number) => number, prey: (x: number, y: number, z: number, r: number) => Other | null): Told {
    this.timer -= dt; this.off = Math.max(0, this.off - dt); this.full = Math.max(0, this.full - dt); let told: Told = null, pace = 0, shine = 0, claw = 0, to: { x: number; y: number; z: number } | null = null, rate = 1.6, quick = 2.2;
    if (this.mine && !me.open && this.mood !== 'lunge') { this.rest(4); this.off = 6; }
    // It always goes for the brightest light. The trail of whoever it is after leads it on, and a puff draws it away.
    if (this.mood === 'hang' ? this.timer <= 0 && this.full <= 0 : this.mood === 'wake' || this.mood === 'come' || this.mood === 'aim' || this.mood === 'search') {
      const l = this.best(stir, me.open); const near = Math.hypot(this.aim.x - this.x, this.aim.z - this.z);
      if (l) {
        const mine = l.who === 'player', was = this.mine; if (l.who === FLASH && was) { told = 'fooled'; this.duped = true; }
        if (this.mood !== 'aim' || l.puff || l === this.lure) { this.lure = l; this.mine = mine; const lead = mine ? (this.mood === 'aim' ? LEAD : LEAD * 0.5) : 0; Object.assign(this.aim, { x: l.x + l.vx * lead, y: l.y, z: l.z + l.vz * lead }); this.blind = 0; this.slip.x = this.slip.z = 0; }
        if (this.mood === 'hang') { this.mood = 'wake'; this.timer = WAKE * mode.warn * (mine && !this.wakes ? 2 : 1); if (mine) { this.wakes++; told = 'seen'; } }
        else if (this.mood === 'search') this.mood = 'come'; else if (mine && !was && this.mood === 'come') { told ??= 'seen'; this.mood = 'wake'; this.timer = 0.7 * mode.warn; }
      } else if (this.mood !== 'search') {
        // In the dark it only remembers. The further it still has to go, the more it misses by.
        if (!this.blind) { const a = this.rand() * 6.283, d = clamp((near - 14) * 0.42, 0, 26); this.slip = { x: Math.cos(a) * d, z: Math.sin(a) * d }; Object.assign(this.from, this.aim); } this.blind += dt; const k = smooth(0.15, 1.4, this.blind); this.aim.x = this.from.x + this.slip.x * k; this.aim.z = this.from.z + this.slip.z * k;
      }
    }
    const A = this.aim, flat = Math.hypot(A.x - this.x, A.z - this.z), reach = this.length * 0.95 + 2.5, deep = this.mine && me.safe && Math.hypot(me.x - A.x, me.z - A.z) < 16;
    switch (this.mood) {
      case 'hang': shine = 0; pace = this.timer > 0 ? 0 : 3; if (this.timer < -4 && this.full <= 0) { // nothing shines here, so it moves on to where others are
        const w = this.rand() * 6.283, d = 48 + this.rand() * 22, x = me.open ? me.x : this.x, z = me.open ? me.z : this.z; Object.assign(this.goal, { x: x + Math.sin(w) * d, z: z + Math.cos(w) * d }); this.goal.y = over(this.goal.x, this.goal.z) + 8 + this.rand() * 10; this.mood = 'go'; this.timer = 9; } break;
      case 'go': to = this.goal; pace = this.speedy * 0.5; shine = 0.16; if (this.timer <= 0 || Math.hypot(this.goal.x - this.x, this.goal.z - this.z) < 12) this.rest(1.5 + this.rand() * 2); break;
      case 'wake': to = A; pace = 1.5; shine = 0.55 + 0.45 * clamp(1 - this.timer / WAKE); rate = 1.8; if (this.timer <= 0) this.mood = 'come'; break;
      case 'come': {
        to = A; pace = this.speedy * (flat < 26 ? 0.8 : 1); shine = 1; rate = 2.8; claw = 0.15; if (deep && flat < reach + 13) { this.mood = 'search'; this.timer = 4.2; told = 'blocked'; break; }
        if (flat < reach * 1.5 && Math.abs(A.y - this.y) < reach + 3 && Math.abs(wrapAngle(Math.atan2(A.x - this.x, A.z - this.z) - this.yaw)) < 0.6) { this.mood = 'aim'; this.timer = AIM * mode.warn; } break;
      }
      case 'aim': to = A; pace = 2; shine = 1; claw = 1; rate = 4; if (this.timer <= 0) { this.mood = 'lunge'; this.timer = LUNGE; Object.assign(this.from, A); } break;
      case 'lunge': {
        to = this.from; pace = this.speedy * 2.3; quick = 14; rate = 7; shine = 1; claw = this.timer < 0.12 ? 0 : 1; const F = this.from, m = this.mouth, hit = (p: { x: number; y: number; z: number; length: number }) => Math.hypot(p.x - m.x, (p.y - m.y) * 0.8, p.z - m.z) < this.length * 0.5 + p.length * 0.42 + 0.8;
        if (this.mine && me.open && !me.safe && hit(me)) { told = 'bite'; this.mood = 'search'; this.timer = 0.6; break; }
        if (!this.mine) { const o = prey(m.x, m.y, m.z, this.length * 0.7 + 1.5); if (o) { told = 'caught'; this.mood = 'eat'; this.timer = 5.5; this.full = 7 + this.rand() * 4; this.lure = null; break; } }
        if (this.timer <= 0) { this.tries++; told = this.mine ? 'miss' : null; this.mood = 'search'; this.timer = this.mine ? 1.5 : 1; } void F; break;
      }
      case 'search': { // it feels about where the light was
        shine = 0.7; const a = this.phase * 0.5; to = { x: A.x + Math.cos(a) * reach, y: A.y + 1.5, z: A.z + Math.sin(a) * reach }; if (deep) { const w = Math.atan2(this.x - me.x, this.z - me.z); to = { x: me.x + Math.sin(w) * (reach + 12), y: Math.max(me.y + 6, this.y), z: me.z + Math.cos(w) * (reach + 12) }; } pace = this.speedy * 0.4; rate = 2;
        if (this.timer <= 0 || this.tries >= 2) { const was = this.mine; told = was ? 'lost' : null; const w = Math.atan2(this.x - me.x, this.z - me.z) + (this.rand() - 0.5) * 1.4, d = 95 + this.rand() * 60, x = me.x + Math.sin(w) * d, z = me.z + Math.cos(w) * d; this.leave({ x, y: over(x, z) + 6 + this.rand() * 12, z }, was ? OFF : this.duped ? OFF * 0.5 : 0); } break;
      }
      case 'eat': shine = 0.3; claw = 0.5 + 0.5 * Math.sin(this.phase * 3); pace = 1; if (this.timer <= 0) this.rest(3); break;
    }
    const seen = to ? wrapAngle(Math.atan2(to.x - this.x, to.z - this.z) - this.yaw) : 0; this.spin = damp(this.spin, clamp(seen * 3.2, -rate, rate), 7, dt); this.yaw += this.spin * dt; if (to && this.mood !== 'lunge') pace *= Math.max(0.12, Math.cos(seen)); if (this.mood === 'come') pace = Math.min(pace, flat * 1.6 + 4);
    this.speed = damp(this.speed, pace, quick, dt); this.x += Math.sin(this.yaw) * this.speed * dt; this.z += Math.cos(this.yaw) * this.speed * dt; const low = over(this.x + Math.sin(this.yaw) * 6, this.z + Math.cos(this.yaw) * 6), near = this.after || this.mood === 'search', want = to ? Math.max(to.y + (this.mood === 'come' ? smooth(12, 60, flat) * 9 : 0.4), low + (near && flat < 20 ? 0.36 : 0.75) * this.length) : Math.max(low + this.length, this.y);
    this.vy = damp(this.vy, clamp((want - this.y) * (this.mood === 'lunge' ? 9 : 2.2), -40, 40), 6, dt); this.y += this.vy * dt; this.pitch = damp(this.pitch, clamp(Math.atan2(this.vy, Math.max(12, this.speed)), -0.6, 0.6), 4, dt); this.glow = damp(this.glow, shine, shine > this.glow ? 3.2 : 1.6, dt); this.claw = damp(this.claw, claw, 12, dt); this.phase += dt * (0.7 + this.speed * 0.13);
    return told;
  }
  get turning(): number { return this.spin; }
  /** Between its claws. */
  get mouth(): { x: number; y: number; z: number } { const c = Math.cos(this.pitch), L = this.length * 0.75; return { x: this.x + Math.sin(this.yaw) * c * L, y: this.y + Math.sin(this.pitch) * L, z: this.z + Math.cos(this.yaw) * c * L }; }
}

/** The puffs of light that Pauline has left. Every meal makes a part of a new one. */
export class Puffs {
  count = 2; part = 0; static readonly most = 3; static readonly meals = 4;
  /** Whether it had one to throw. */
  spend(): boolean { if (this.count < 1) return false; this.count--; return true; }
  fed(worth = 1): boolean { if (this.count >= Puffs.most) { this.part = 0; return false; } this.part += worth / Puffs.meals; if (this.part < 0.999) return false; this.part -= 1; this.count++; return true; }
  get share(): number { return (this.count + this.part) / Puffs.most; }
}

export type Form = 'bush' | 'fence' | 'dome';
export interface Colony { x: number; z: number; r: number; h: number; form: Form; yaw: number; tone: number; thicket: number }
/** A patch of sponges. Small animals can slip in between them. */
export interface Patch { x: number; z: number; r: number; top: number }
export interface Reef { colonies: Colony[]; patches: Patch[] }
export const MOUND = { x: 0, z: 0, r: 190, high: 46 };
/** How much of a place is hard, dead reef, 0 to 1, rather than mud. */
export const hard = (x: number, z: number): number => { const a = Math.atan2(z, x), d = Math.hypot(x, z) / (MOUND.r * (1 + 0.1 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 7))); return smooth(1.04, 0.78, d + (fbm(x / 40 + 90, z / 40 + 90, 2, 5) - 0.5) * 0.5); };
/** A low mound of dead reef that rises out of the mud, in steps, and a gap across its top where the current runs. */
export function bed(x: number, z: number): number {
  const X = x + 20000, Z = z + 20000, a = Math.atan2(z, x), d = Math.hypot(x, z) / (MOUND.r * (1 + 0.1 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 7))), h = hard(x, z), rise = smooth(1.12, 0.12, d), step = Math.floor(rise * 5) + smooth(0.55, 0.95, (rise * 5) % 1), gap = smooth(26, 8, Math.abs(z * 0.8 + x * 0.6 - 18 * Math.sin(x / 60))) * smooth(0.95, 0.5, d);
  return MOUND.high * lerp(rise, step / 5, 0.7) - gap * 15 + (fbm(X / 260, Z / 260, 2, 3) - 0.5) * 20 + (fbm(X / 42, Z / 42, 2, 13) - 0.5) * lerp(3.2, 7, h) + (fbm(X / 9, Z / 9, 2, 23) - 0.5) * lerp(0.7, 2.1, h) + (fbm(X / 2.3, Z / 2.3, 2, 33) - 0.5) * lerp(0.16, 0.5, h);
}
/** Where a new life begins, at the foot of the mound. */
export const START = { x: 30, z: 257 };

/** Sets out the dead corals and the sponges: thick on the mound, and in small heaps on the mud around it. */
export function layOut(seed = 430): Reef {
  const rand = rng(seed), colonies: Colony[] = [], patches: Patch[] = [], heap: [number, number][] = [[-70, 285], [96, 262], [190, 300], [-215, 215], [300, 120], [-330, 40], [-265, -190], [60, -330], [250, -245], [20, 420], [-180, 400], [410, -60], [-420, 230], [380, 330], [-90, -450], [-440, -170]];
  const far = (x: number, z: number, r: number, gap: number) => colonies.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + r + gap) && patches.every((p) => Math.hypot(p.x - x, p.z - z) > p.r * 0.8 + r);
  const patch = (x: number, z: number, r: number) => { if (patches.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + r + 14)) return; patches.push({ x, z, r, top: 13 }); };
  // The first patch stands beside the place where a life begins.
  patch(40, 214, 15); patch(4, 192, 13); patch(-46, 206, 15); patch(92, 186, 14); for (const [x, z] of heap) patch(x + 14, z - 8, 12 + rand() * 5);
  for (let i = 0; i < 700 && patches.length < 40; i++) { const a = rand() * 6.283, d = Math.sqrt(rand()) * MOUND.r * 1.02; patch(Math.cos(a) * d, Math.sin(a) * d, 11 + rand() * 7); }
  const put = (x: number, z: number, big: number): void => { const f = rand(), form: Form = f < 0.5 ? 'bush' : f < 0.76 ? 'fence' : 'dome', r = form === 'dome' ? lerp(9, 24, rand() ** 1.6) * big : form === 'fence' ? lerp(8, 15, rand()) * big : lerp(7, 16, rand()) * big, h = r * (form === 'dome' ? lerp(0.5, 0.8, rand()) : lerp(1.05, 1.7, rand())); if (Math.hypot(x - START.x, z - START.z) < r + 26 || !far(x, z, r, 5.5)) return; colonies.push({ x, z, r, h, form, yaw: rand() * 6.283, tone: rand(), thicket: 0 }); };
  for (let i = 0; i < 1500; i++) { const a = rand() * 6.283, d = Math.sqrt(rand()) * MOUND.r * 1.05; put(Math.cos(a) * d, Math.sin(a) * d, i < 90 ? 1.15 : 0.8); }
  for (const [x, z] of heap) for (let i = 0; i < 26; i++) { const a = rand() * 6.283, d = Math.sqrt(rand()) * 46; put(x + Math.cos(a) * d, z + Math.sin(a) * d, i < 5 ? 1 : 0.62); }
  for (let i = 0; i < 500; i++) { const a = rand() * 6.283, d = Math.sqrt(rand()) * REEF; if (d > MOUND.r + 20) put(Math.cos(a) * d, Math.sin(a) * d, 0.5); if (colonies.length > 420) break; }
  return { colonies, patches };
}
/** How deep inside a patch of sponges a place is, or 0. */
export const among = (reef: Reef, p: { x: number; y: number; z: number }, floor: number): number => { let best = 0; for (const s of reef.patches) if (p.y - floor < s.top) best = Math.max(best, s.r - Math.hypot(p.x - s.x, p.z - s.z)); return best; };
export const closestPatch = (reef: Reef, p: { x: number; z: number }): Patch => reef.patches.reduce((a, b) => (Math.hypot(b.x - p.x, b.z - p.z) - b.r < Math.hypot(a.x - p.x, a.z - p.z) - a.r ? b : a));
