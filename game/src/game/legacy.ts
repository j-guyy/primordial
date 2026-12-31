import { swing } from '../core/motion.ts';
import { clamp, damp, wrapAngle } from '../core/noise.ts';
import { lenient, mode } from './mode.ts';

/**
 * The last chapter of a grown animal, free of graphics so that it can be tested. There are nine kinds: bury eggs with a mate and guard
 * them, gather a school and lead it to a feeding ground, win a feeding ground from a rival, moult and slip away from the empty skin, roll through a storm, swim up a strong current, leave marks under the storm sand, dance up into the light, or herd a shoal. None of them can end a life: whatever goes
 * wrong only takes longer. Distances follow from how long the animal is and how fast it goes, so that each takes about as long.
 */
export interface Me { x: number; y: number; z: number; yaw: number; length: number; /** Close to the bottom, and holding the key to dig or sink. */ low: boolean; hold: boolean; /** How tightly it is rolled up, 0 to 1. */ shut?: number }
export interface Sea { /** How far west the player can swim, if that is not the edge. */ west?: number; height(x: number, z: number): number; /** Whether nothing solid stands within `r`. */ free(x: number, z: number, r: number): boolean; /** How far out its animals go. */ edge: number; /** Nobody attacks anybody. */ calm: boolean; /** A storm is on its way or passing. */ stormy?: boolean; /** The nearest hiding place about this far from a point, where there are any. */ shelter?(x: number, z: number, far: number): { x: number; z: number } | null; rand: () => number }
/** Another animal of this chapter, on its way to a goal. */
export interface Kin { x: number; y: number; z: number; yaw: number; pitch: number; length: number; phase: number; speed: number; /** Where it goes, and how fast at most, in cm/s. */ gx: number; gy: number; gz: number; pace: number; /** 0 to 1: how far it spreads or closes its limbs. */ act: number; /** Not in the picture. */ gone: boolean; /** Its place in the school. */ dx: number; dy: number; dz: number; joined: boolean; /** Which way round it goes, past something solid, and for how much longer. */ side: number; round: number; /** How fast it turns, rises and beats, which follow what it wants. */ turn: number; rise: number; beat: number; /** Which way it swerves just now, and until when. */ veer: number; peek: number; /** It has got to where it was going. */ there: boolean; /** Looks at something while it hangs still or drifts: the heading, and how fast it turns to it at most. */ look: number; quick: number }
export type News = 'met' | 'laid' | 'coming' | 'chased' | 'robbed' | 'joined' | 'ground' | 'watched' | 'saved' | 'taken' | 'rear' | 'dodged' | 'struck' | 'beaten' | 'won' | 'full' | 'split' | 'missed' | 'pulled' | 'free' | 'looks' | 'seen' | 'away' | 'wave' | 'back' | 'torn' | 'hollow' | 'caught' | 'ready' | 'stops' | 'tight' | 'burst' | 'done';
export interface Mark { x: number; z: number; label: string; /** How high it is, if it is not at the player's own height. */ y?: number }

const kin = (length: number, x = 0, y = 0, z = 0, yaw = 0): Kin => ({ x, y, z, yaw, pitch: 0, length, phase: x + z, speed: 0, gx: x, gy: y, gz: z, pace: 0, act: 0, gone: false, dx: 0, dy: 0, dz: 0, joined: false, side: 1, round: 0, turn: 0, rise: 0, beat: 0.2, veer: 0, peek: 0, there: false, look: NaN, quick: 0 });
const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const send = (k: Kin, x: number, y: number, z: number, pace: number) => { k.gx = x; k.gy = y; k.gz = z; k.pace = pace; };

/** How hard it swims, 0 to 1. One that has just stopped wanting to go anywhere still drifts on, and must not beat any faster for it. */
export const stroke = (k: Kin): number => clamp(k.speed / Math.max(1, k.pace, k.length * 0.4));

/** Has it look towards a heading for this moment, turning at up to `quick` radians per second. */
const face = (k: Kin, to: number, quick: number): void => { k.look = to; k.quick = quick; };
/** Turns one that looks at something. False if it does not. */
export function gaze(k: Kin, dt: number): boolean { if (!Number.isFinite(k.look)) return false; k.turn = swing(k.turn, wrapAngle(k.look - k.yaw), k.quick, k.quick * 4, dt); k.yaw += k.turn * dt; k.look = NaN; return true; }
/** Angles at which it looks for a way past something solid. */
const PAST = [0, 0.4, 0.8, 1.2, 1.7, 2.3];

/** One moment of an animal that swims to its goal. Those that walk have legs of their own. It gathers speed and coasts, swings into its turns in an arc and starts to swerve before it gets to whatever stands in its way. */
export function glide(k: Kin, dt: number, sea: Sea): void {
  const x = k.gx - k.x, z = k.gz - k.z, d = Math.hypot(x, z), near = k.length * 0.3, r = k.length * 0.25, way = Math.atan2(x, z), looks = gaze(k, dt); let vx: number, vz: number;
  if (looks) { // it only drifts to where it wants to be
    const v = Math.min(k.pace, k.length * 0.24) * clamp(d / k.length); k.speed = damp(k.speed, 0, 4, dt); vx = Math.sin(k.yaw) * k.speed + (x / (d || 1)) * v; vz = Math.cos(k.yaw) * k.speed + (z / (d || 1)) * v;
  } else {
    k.there = d < near * (k.there ? 1.4 : 0.5); const idle = k.there || k.pace <= 0;
    if ((k.peek -= dt) <= 0) { // several times a second it looks ahead, and it stays on the side on which it began to pass something
      k.peek = 0.12; k.round -= 0.12; const far = Math.min(d, k.length * 0.9 + k.speed * 0.8), clear = (a: number) => sea.free(k.x + Math.sin(way + a) * far, k.z + Math.cos(way + a) * far, r) && sea.free(k.x + Math.sin(way + a) * far * 0.5, k.z + Math.cos(way + a) * far * 0.5, r);
      if (idle || k.act >= 1 || !sea.free(k.x, k.z, r)) k.veer = 0; /* a charge goes straight */ else if (clear(0)) k.veer = Math.abs(k.veer) < 0.1 ? 0 : k.veer * 0.65; /* back on its way bit by bit, or it would swerve again at once */ else { const other = k.round <= 0; const a = PAST.find((q) => clear(q * k.side)), b = other ? PAST.find((q) => clear(-q * k.side)) : undefined; if (b !== undefined && (a === undefined || b < a)) { k.side = -k.side; k.veer = b * k.side; } else k.veer = (a ?? 2.7) * k.side; k.round = 1.2; }
    }
    const off = idle ? 0 : wrapAngle(way + k.veer - k.yaw), /* from a standstill it has to get going before it can swing round */ most = clamp(4.4 / (1 + k.length / 40), 2, 4) * clamp(0.35 + k.speed / k.length, 0, 1), want = idle && k.pace <= 0 ? 0 : k.pace * clamp(d / (near + k.pace * 0.25)) * Math.max(d < near * 2 ? 0.15 : 0.45, Math.cos(off));
    k.turn = swing(k.turn, off, most, 6 + 100 / (k.length + 10), dt); k.yaw += k.turn * dt; k.speed = damp(k.speed, want, want > k.speed ? 5 : 4, dt); vx = Math.sin(k.yaw) * k.speed; vz = Math.cos(k.yaw) * k.speed;
  }
  const nx = k.x + vx * dt, nz = k.z + vz * dt; if (sea.free(nx, nz, r) || !sea.free(k.x, k.z, r)) { k.x = nx; k.z = nz; } else if (k.act >= 1) k.speed = damp(k.speed, 0, 6, dt); /* a charge that runs up against something is over */
  else { // it touches after all, and slides along
    const v = Math.max(Math.hypot(vx, vz), looks ? 0 : k.pace * 0.5) * dt, side = [0.5, 1, 1.5, 2.1, 2.7].map((a) => k.yaw + a * k.side).find((a) => sea.free(k.x + Math.sin(a) * v, k.z + Math.cos(a) * v, r));
    if (side === undefined) k.side = -k.side; else { k.x += Math.sin(side) * v; k.z += Math.cos(side) * v; k.round = 1.2; if (!looks) k.turn = damp(k.turn, k.side * 3, 9, dt); k.speed = damp(k.speed, k.pace * 0.5, 4, dt); }
  }
  const y = Math.max(k.gy, sea.height(k.x, k.z) + k.length * 0.2); k.rise = damp(k.rise, clamp((y - k.y) * 2, -k.pace * 0.7 - 1, k.pace * 0.7 + 1), 7, dt); k.y += k.rise * dt; k.pitch = damp(k.pitch, clamp(Math.atan2(k.rise, Math.max(k.speed, k.pace * 0.4, 1)), -0.6, 0.6), 5, dt);
  k.beat = damp(k.beat, stroke(k), 6, dt); k.phase += dt * (1.5 + k.beat * 5);
}

export abstract class Legacy {
  /** Its own kind, and the one that causes trouble. */ readonly kin: Kin[] = []; raider: Kin | null = null; readonly news: News[] = [];
  /** 0 to 1, for the bar. */ progress = 0; /** A few words on where it stands. */ task = ''; /** What to do now. */ hint = ''; mark: Mark | null = null; done = false; /** Danger to the others, 0 to 1. */ alarm = 0; /** Rings on the mud. */ /** Lying on the mud, or at height `y`. */ rings: { x: number; z: number; r: number; full: number; y?: number }[] = []; /** Where there is food and how much of it is left; without a word on it, food lies in the first ring. */ feast?: { x: number; z: number; left: number } | null; /** No hunter of the open sea joins in. */ readonly solo: boolean = false; /** Not a good moment for a storm. */ get tense(): boolean { return !!this.raider && !this.raider.gone; } /** What the water does to the player, in cm/s. */ carry: { x: number; z: number } | null = null; /** A shove for the player, for one frame. */ shove: { x: number; z: number } | null = null;
  protected sea: Sea; /** Speed of the player at a cruise, in cm/s. */ protected pace: number;
  constructor(sea: Sea, pace: number) { this.sea = sea; this.pace = pace; }
  /** `busy`: a hunter is after the player, who has enough to do. */
  abstract update(dt: number, me: Me, busy: boolean): void;
  /** After a death the player wakes up somewhere else. */ abstract restart(me: Me): void;
  protected finish(): void { if (this.done) return; this.done = true; this.progress = 1; this.mark = null; this.alarm = 0; this.rings = []; this.news.push('done'); }
  /** Free ground this many seconds of travel away, roughly in a direction. */
  protected spot(me: { x: number; z: number; length: number }, seconds: number, way = this.sea.rand() * 6.283, wide = 1, open = false): { x: number; z: number; way: number } {
    const S = this.sea, r = Math.max(seconds * this.pace, me.length * 2.5); let best = { x: me.x, z: me.z, way }, least = Infinity;
    for (let i = 0; i < 40; i++) { const a = way + (S.rand() - 0.5) * 2 * (wide + i * 0.08), x = me.x + Math.sin(a) * r, z = me.z + Math.cos(a) * r, out = Math.hypot(x, z) - S.edge * 0.8, bad = Math.max(0, out) + (S.free(x, z, me.length * 0.9) ? 0 : S.edge) + (open ? this.barred(me, x, z) : 0); if (bad < least) { least = bad; best = { x, z, way: a }; } if (bad <= 0) return best; }
    if (S.free(best.x, best.z, me.length * 0.9) && Math.hypot(best.x, best.z) < S.edge * 0.95) return best; /* a little far out, but it can be reached */
    return this.nearest(me, best, me.length * 0.9) ?? { x: me.x, z: me.z, way };
  }
  /** Free ground as close as possible to a place that is not, or nothing if there is none at all: better too near than inside something solid or beyond the edge. */
  private nearest(me: { x: number; z: number }, at: { x: number; z: number }, room: number): { x: number; z: number; way: number } | null {
    const S = this.sea, most = S.edge * 0.8, far = Math.hypot(at.x, at.z), k = far > most ? most / far : 1, x0 = at.x * k, z0 = at.z * k;
    for (const [need, reach] of [[room, room * 5], [room * 0.4, room * 5], [room * 0.1, room * 5], [room, most * 2], [room * 0.1, most * 2]]) for (let i = 0; i < 400; i++) { const r = reach * (i / 400) ** 1.5, a = i * 2.4, x = x0 + Math.sin(a) * r, z = z0 + Math.cos(a) * r; if (Math.hypot(x, z) <= most + 1e-6 && S.free(x, z, need)) return { x, z, way: Math.atan2(x - me.x, z - me.z) }; }
    return null;
  }
  /** How much stands in the straight way there, for an animal that walks and could get wedged between two stems. */
  private barred(me: { x: number; z: number; length: number }, x: number, z: number): number { let n = 0; for (let k = 1; k < 10; k++) if (!this.sea.free(me.x + (x - me.x) * k / 10, me.z + (z - me.z) * k / 10, me.length * 0.6)) n++; return n; }
  /** Sends the one that causes trouble away, and out of the picture once it is far enough. */
  protected away(me: Me, far: number): boolean { const r = this.raider!, d = Math.max(1, flat(r, me)), k = (far * 1.5) / d; send(r, r.x + (r.x - me.x) * k, r.y, r.z + (r.z - me.z) * k, this.pace * 1.5); r.act = 0; this.going += this.step; if (d < far && !(this.going > 9 && d > far * 0.5) && this.going < 18) return false; this.going = 0; r.gone = true; return true; }
  private going = 0; protected step = 0;
}

export const NESTS = 3, LAYING = 3.5, ROBBING = 10;
/** Find a mate, bury eggs in three places, and drive off whatever comes to dig them up. */
export class Nesting extends Legacy {
  readonly nests: { x: number; z: number; laid: number; eaten: number }[] = []; private next: { x: number; z: number } | null = null; private laying = 0; private met = false; private wait = 0; private mood: 'none' | 'comes' | 'digs' | 'leaves' = 'none'; private target: Nesting['nests'][number] | null = null; private last = false; private lost = 0; private robber: number; /** Nests there were when the last thief set out. */ private tempted = 0; private stroll: number;
  constructor(sea: Sea, pace: number, me: Me, robber: number) { super(sea, pace); this.robber = robber; const at = this.spot(me, 20, undefined, 1, true); this.kin.push(kin(me.length * 0.94, at.x, sea.height(at.x, at.z), at.z, at.way + 2)); this.stroll = at.way + 2; this.raider = kin(robber); this.raider.gone = true; }
  restart(me: Me): void { const at = this.spot(me, 10, undefined, 1, true), m = this.kin[0]; Object.assign(m, { x: at.x, y: this.sea.height(at.x, at.z), z: at.z }); this.met = false; this.next = null; this.raider!.gone = true; this.mood = 'none'; this.wait = 8; }
  get safe(): number { return this.nests.length; }

  update(dt: number, me: Me, busy: boolean): void {
    if (this.done) return; this.step = dt; const m = this.kin[0], L = me.length, S = this.sea, r = this.raider!; this.rings = []; this.alarm = 0;
    if (!this.met) {
      this.mark = { x: m.x, z: m.z, label: 'Your kind' }; this.task = 'Find your kind'; this.hint = 'Another of your kind is near. Follow the arrow to it.'; this.stroll += dt * Math.min(0.35, this.pace / L * 0.4); /* it strolls round in a wide curve: a goal beside its own head would have it spin */ send(m, m.x + Math.sin(this.stroll) * L, me.y, m.z + Math.cos(this.stroll) * L, this.pace * 0.12);
      if (flat(m, me) < L * 2.2) { this.met = true; this.news.push('met'); }
    } else {
      const side = me.yaw + 2.2, d = flat(m, me); send(m, me.x + Math.sin(side) * L * 1.15, me.y, me.z + Math.cos(side) * L * 1.15, this.pace * (d > L * 3 ? 1.5 : 1.1));
      this.lost = d > L * 9 ? this.lost + dt : 0; if (this.lost > 5) { this.lost = 0; m.x = me.x - Math.sin(me.yaw) * L * 6; m.z = me.z - Math.cos(me.yaw) * L * 6; }
      if (this.nests.length < NESTS) {
        if (!this.next) { this.next = this.spot(me, this.nests.length ? 9 : 7, me.yaw, 1.1, true); this.laying = 0; } const at = this.next, on = flat(at, me) < L * 0.75, both = d < L * 4;
        if (on && both && me.low && me.hold) { this.laying += dt / LAYING; if (this.laying >= 1) { this.nests.push({ ...at, laid: 1, eaten: 0 }); this.next = null; this.news.push('laid'); if (this.mood === 'none') this.wait = 5; } } else this.laying = Math.max(0, this.laying - dt * 0.15);
        this.rings.push({ x: at.x, z: at.z, r: L * 0.75, full: this.laying }); this.mark = { x: at.x, z: at.z, label: 'Quiet spot' }; this.task = `Eggs: ${this.nests.length} of ${NESTS} nests`; this.hint = on ? (both ? 'lay' : 'Wait for your mate.') : 'Go to the quiet spot. Your mate follows you.';
      } else { this.mark = null; this.task = 'Guard the eggs'; this.hint = 'All three nests are buried. Stay close, something may still come for them.'; }
    }
    this.rob(dt, me, busy); this.progress = clamp((this.met ? 0.1 : 0) + (this.nests.length + (this.next ? this.laying : 0)) * 0.27);
    if (this.nests.length === NESTS && this.mood === 'none' && (S.calm || this.last)) this.finish();
    if (r.gone) this.alarm = 0;
  }
  private rob(dt: number, me: Me, busy: boolean): void {
    const r = this.raider!, S = this.sea, L = me.length, t = this.target; if (S.calm) { r.gone = true; this.mood = 'none'; return; }
    if (this.mood === 'none') {
      if (!this.nests.length || this.last || (!busy && (this.wait -= dt) > 0) || busy) return; const n = this.nests[Math.floor(S.rand() * this.nests.length)], at = this.spot({ x: n.x, z: n.z, length: L }, 9, Math.atan2(n.x - me.x, n.z - me.z), 1.2);
      Object.assign(r, kin(this.robber, at.x, S.height(at.x, at.z), at.z, at.way + Math.PI)); this.target = n; this.tempted = this.nests.length; this.mood = 'comes'; this.news.push('coming'); return;
    }
    if (this.mood === 'leaves') { if (this.away(me, Math.max(this.pace * 11, L * 5))) { this.mood = 'none'; this.wait = this.nests.length > this.tempted ? 9 : Math.max(45, (L / this.pace) * 24); /* time to lay the next eggs: a slow animal would otherwise do nothing but chase */ if (this.nests.length === NESTS) this.last = true; } return; }
    this.alarm = this.mood === 'digs' ? 0.8 : 0.4; this.mark = { x: r.x, z: r.z, label: 'Egg thief' }; this.hint = 'Something is after your eggs. Go straight at it to drive it off.';
    if (flat(r, me) < L * 0.9 + r.length * 0.6) { this.mood = 'leaves'; this.news.push('chased'); return; }
    send(r, t!.x, S.height(t!.x, t!.z), t!.z, this.pace * 0.75); if (this.mood === 'comes') { if (flat(r, t!) < r.length * 0.6) this.mood = 'digs'; return; }
    r.act = 1; r.pace = 0; t!.eaten += dt / (ROBBING * mode.warn); if (t!.eaten < 1) return; this.nests.splice(this.nests.indexOf(t!), 1); this.news.push('robbed'); this.mood = 'leaves';
  }
}

export const GROUPS = 4, TRIO = 3, RAIDS = 3;
/** Gather others of its kind, lead them to a feeding ground, and keep a hunter off them. */
export class Schooling extends Legacy {
  private next: { x: number; z: number; way: number }; private phase: 'gather' | 'lead' | 'stay' = 'gather'; private way: number; private groups = 0; private raids = 0; private mood: 'none' | 'comes' | 'aims' | 'darts' | 'leaves' = 'none'; private wait = 7; private timer = 0; private prey: Kin | null = null; private stayed = 0; private size: [number, number]; private hunter: number; private high: number; private clock = 0;
  /** `size`: how long the others are, as shares of the player; `high`: how far above the mud they wait. */
  constructor(sea: Sea, pace: number, me: Me, hunter: number, size: [number, number], high: number) { super(sea, pace); this.hunter = hunter; this.size = size; this.high = high; this.next = this.spot(me, 13); this.way = this.next.way; this.raider = kin(hunter); this.raider.gone = true; this.group(me.length); }
  get joined(): Kin[] { return this.kin.filter((k) => k.joined && !k.gone); }
  /** Three more, waiting at the next place. */
  private group(L: number): void { const S = this.sea; for (let i = 0; i < TRIO; i++) { const a = i * 2.1 + S.rand(), r = L * (0.5 + S.rand() * 0.6), x = this.next.x + Math.sin(a) * r, z = this.next.z + Math.cos(a) * r, old = this.kin.find((k) => k.gone), k = Object.assign(old ?? kin(1), kin(L * (this.size[0] + (this.size[1] - this.size[0]) * S.rand()), x, S.height(x, z) + this.high * (0.8 + S.rand() * 0.4), z, S.rand() * 6)); const b = S.rand() * 6.283, q = 0.9 + S.rand() * 1.7; k.dx = Math.cos(b) * q; k.dz = -Math.abs(Math.sin(b)) * q - 0.4; k.dy = (S.rand() - 0.4) * 0.5; if (!old) this.kin.push(k); } }
  restart(me: Me): void { this.raider!.gone = true; this.mood = 'none'; this.wait = 8; for (const k of this.joined) { k.x = me.x - Math.sin(me.yaw) * me.length * 3; k.z = me.z - Math.cos(me.yaw) * me.length * 3; k.y = me.y; } this.next = this.spot(me, 12); for (const k of this.kin) if (!k.joined && !k.gone) { k.x = this.next.x + k.dx * me.length * 0.4; k.z = this.next.z + k.dz * me.length * 0.4; } }

  update(dt: number, me: Me, busy: boolean): void {
    if (this.done) return; this.step = dt; const L = me.length, S = this.sea, at = this.next, s = Math.sin(me.yaw), c = Math.cos(me.yaw), stay = this.phase === 'stay'; this.clock += dt; this.rings = []; this.alarm = 0;
    this.kin.forEach((k, i) => {
      if (k.gone) return; if (!k.joined) { const a = this.clock * 0.4 + i * 2.1; send(k, at.x + Math.sin(a) * L * 0.8, S.height(k.x, k.z) + this.high, at.z + Math.cos(a) * L * 0.8, this.pace * 0.3); return; }
      // At the feeding ground they spread out to feed, and only there does the school come apart.
      if (stay) { const a = i * 2.4 + this.clock * 0.13, r = L * (1.6 + (i % 4) * 1.1); send(k, at.x + Math.sin(a) * r, S.height(k.x, k.z) + this.high * (0.6 + 0.2 * (i % 3)), at.z + Math.cos(a) * r, this.pace * 0.45); return; }
      const q = L * 0.95; send(k, me.x + (c * k.dx + s * k.dz) * q, me.y + k.dy * q, me.z + (-s * k.dx + c * k.dz) * q, this.pace * 1.2);
    });
    const have = this.joined.length;
    if (this.phase === 'gather') {
      this.mark = { x: at.x, z: at.z, label: 'Your kind' }; this.task = have ? `Your school: ${have}` : 'Find your kind'; this.hint = have ? 'More of your kind are near. Lead your school to them, and do not swim too fast for it.' : 'Others of your kind are near. Follow the arrow and swim up to them.';
      if (flat(at, me) < L * 1.6 + (this.high > L ? L : 0)) { for (const k of this.kin) if (!k.gone) k.joined = true; this.groups++; this.news.push('joined'); const n = this.joined.length; if (this.groups >= GROUPS && n >= 6 || this.groups > GROUPS + 3) { this.phase = 'lead'; this.next = this.spot(me, 16, this.way, 0.9); } else { this.next = this.spot(me, 11, this.way, 0.9); this.group(L); } }
    } else if (this.phase === 'lead') {
      this.mark = { x: at.x, z: at.z, label: 'Feeding ground' }; this.task = `Your school: ${have}`; this.hint = 'Lead your school to the feeding ground. Go slowly enough for it to keep up.'; this.rings.push({ x: at.x, z: at.z, r: L * 2.4, full: 0 });
      if (flat(at, me) < L * 2.4) { this.phase = 'stay'; this.news.push('ground'); this.raids = 0; this.wait = 6; }
    } else {
      this.stayed += dt; this.mark = flat(at, me) > L * 7 ? { x: at.x, z: at.z, label: 'Your school' } : null; this.task = `Watch over your school: ${have}`; this.hint = 'Your school is feeding. Keep an eye out: when a hunter takes aim, swim straight at it.'; this.rings.push({ x: at.x, z: at.z, r: L * 2.4, full: S.calm ? clamp(this.stayed / 12) : this.raids / RAIDS });
      if (S.calm ? this.stayed > 12 : this.raids >= RAIDS && this.mood === 'none') { this.finish(); return; }
    }
    this.raid(dt, me, busy); this.progress = clamp(this.phase === 'gather' ? (this.groups / GROUPS) * 0.5 : this.phase === 'lead' ? 0.55 : 0.65 + (S.calm ? this.stayed / 12 : this.raids / RAIDS) * 0.35);
  }
  private raid(dt: number, me: Me, busy: boolean): void {
    const r = this.raider!, S = this.sea, L = me.length, R = r.length, stay = this.phase === 'stay', list = this.joined; if (S.calm) { r.gone = true; return; }
    const straggler = () => list.reduce<Kin | null>((a, k) => (!a || flat(k, me) > flat(a, me) ? k : a), null);
    if (this.mood === 'none') {
      if (this.groups < 2 || busy || (stay && this.raids >= RAIDS) || !list.length || (this.wait -= dt) > 0) return; const t = straggler()!, at = this.spot({ x: t.x, z: t.z, length: L }, 7, Math.atan2(t.x - me.x, t.z - me.z), 0.8);
      Object.assign(r, kin(this.hunter, at.x, t.y + L * 0.6, at.z, at.way + Math.PI)); this.mood = 'comes'; this.timer = 0; return;
    }
    if (this.mood === 'leaves') { if (this.away(me, Math.max(this.pace * 9, R * 4))) { this.mood = 'none'; this.wait = stay ? 4 : 13; } return; }
    this.timer += dt; const t = this.prey && !this.prey.gone ? this.prey : straggler(); if (!t) { this.mood = 'leaves'; return; }
    const end = (n: News) => { this.news.push(n); this.mood = 'leaves'; this.prey = null; if (stay) this.raids++; }, d = Math.hypot(r.x - t.x, (r.y - t.y) * 0.7, r.z - t.z), off = Math.hypot(r.x - me.x, (r.y - me.y) * 0.5, r.z - me.z) < L * 1.3 + R * 0.7, lie = Math.max(this.pace * 2.6, R * 1.6);
    if (this.mood === 'comes') { this.alarm = 0.3; send(r, t.x, t.y + L * 0.3, t.z, this.pace * 1.25); if (d < lie || this.timer > 14) { this.mood = 'aims'; this.timer = 0; this.prey = t; this.news.push('watched'); } return; }
    this.mark = { x: r.x, z: r.z, label: 'Hunter' }; this.hint = 'A hunter is choosing one of your school. Swim straight at it, and it loses its aim.'; if (off) { end('saved'); return; }
    if (this.mood === 'aims') { this.alarm = 0.75; r.act = 0.5; /* a big swimmer never quite stops */ send(r, t.x, r.y, t.z, R * 0.1); face(r, Math.atan2(t.x - r.x, t.z - r.z), 2.4); if (this.timer > (2.2 + clamp(L * 3 / this.pace, 0, 2.5)) * mode.warn) { this.mood = 'darts'; this.timer = 0; } return; }
    this.alarm = 1; r.act = 1; send(r, t.x + (t.x - r.x) * 0.5, t.y, t.z + (t.z - r.z) * 0.5, Math.max(this.pace * 2.8, R * 2)); if (d < R * 0.4 + t.length * 0.5) { t.gone = true; t.joined = false; end('taken'); } else if (this.timer > 2.6) end('saved');
  }
}

export const HITS = 3;
/** Another of its size holds the feeding ground. It rears up and charges: get out of the way, then strike while it is out of breath. */
export class Duel extends Legacy {
  readonly ground: { x: number; z: number }; hits = 0; mood: 'waits' | 'circles' | 'rears' | 'charges' | 'spent' | 'reels' | 'leaves' = 'waits'; private timer = 0; private turn = 1; private ring: number; private aim = { x: 0, y: 0, z: 0 }; private met = false; private long = 1; private from = { x: 0, z: 0 };
  constructor(sea: Sea, pace: number, me: Me) { super(sea, pace); this.ground = this.spot(me, 18); this.ring = clamp(pace * 5, me.length * 1.7, me.length * 3.2); const g = this.ground; this.raider = kin(me.length, g.x, me.y, g.z, this.sea.rand() * 6); }
  restart(me: Me): void { Object.assign(this.ground, this.spot(me, 12)); Object.assign(this.raider!, { x: this.ground.x, y: me.y, z: this.ground.z }); this.to('waits'); }
  private to(m: Duel['mood']): void { this.mood = m; this.timer = 0; this.raider!.act = 0; }
  /** How long a charge takes, long enough to get out of its way at a cruise. */ get rush(): number { return Math.max(1.4, (0.9 * this.raider!.length) / this.pace); }
  get rest(): number { return Math.max(4.4 - this.hits * 0.4, (1.3 * this.raider!.length) / this.pace) * mode.warn; }

  update(dt: number, me: Me, _busy: boolean): void {
    if (this.done) return; this.step = dt; const r = this.raider!, L = me.length, g = this.ground, S = this.sea, d = Math.hypot(r.x - me.x, (r.y - me.y) * 0.8, r.z - me.z), way = Math.atan2(me.x - r.x, me.z - r.z); this.timer += dt; this.shove = null; this.alarm = 0;
    const far = flat(me, g) > this.ring * 4.5; this.mark = this.mood === 'waits' || far ? { x: g.x, z: g.z, label: 'Feeding ground' } : { x: r.x, z: r.z, label: 'Rival' }; this.rings = [{ x: g.x, z: g.z, r: this.ring, full: this.hits / HITS }]; this.task = this.met ? `Rival struck: ${this.hits} of ${HITS}` : 'Find a feeding ground'; this.progress = clamp((this.met ? 0.1 : 0) + this.hits * 0.3);
    if (this.mood !== 'waits' && this.mood !== 'leaves' && far) this.to('waits');
    if (this.mood === 'waits') { this.hint = 'There is a rich feeding ground near. Follow the arrow, but it is not empty.'; const a = this.timer * 0.5; send(r, g.x + Math.sin(a) * L * 0.8, me.y, g.z + Math.cos(a) * L * 0.8, this.pace * 0.4); if (flat(me, r) < this.ring * 1.25) { if (!this.met) { this.met = true; this.news.push('met'); } this.turn = S.rand() < 0.5 ? 1 : -1; this.to('circles'); } return; }
    if (this.mood === 'circles') { this.hint = 'It is as big as you are, and sizing you up. Get ready to move aside.'; const a = Math.atan2(r.x - me.x, r.z - me.z) + this.turn * 0.6; send(r, me.x + Math.sin(a) * this.ring, me.y, me.z + Math.cos(a) * this.ring, this.pace * 1.15); if (this.timer > 2.4 && (Math.abs(d - this.ring) < this.ring * 0.35 || this.timer > 6)) { this.to('rears'); this.news.push('rear'); } return; }
    if (this.mood === 'rears') { this.alarm = 0.7; this.hint = 'It is about to charge. Move sideways!'; r.pace = 0; r.act = 0.55; face(r, way, 2.6); if (this.timer > Math.max(1.15, (0.3 * L) / this.pace) * mode.warn) { this.to('charges'); this.long = Math.max(d, L) * 1.45; const p = clamp((me.y - r.y) / Math.max(d, 1), -0.6, 0.6), s = Math.sin(way), c = Math.cos(way); this.from = { x: r.x, z: r.z }; this.aim = { x: r.x + s * this.long * 1.6, y: r.y + p * d, z: r.z + c * this.long * 1.6 }; } return; }
    if (this.mood === 'charges') {
      this.alarm = 1; r.act = 1; this.hint = 'Move sideways!'; send(r, this.aim.x, this.aim.y, this.aim.z, this.long / (this.rush - 0.1)); r.speed = damp(r.speed, r.pace, 12, dt); /* a burst, but one that builds up */
      if (d < L * 0.38) { const v = Math.max(this.pace * 1.6, L * 0.8), s = Math.sin(r.yaw), c = Math.cos(r.yaw), side = (me.x - r.x) * c - (me.z - r.z) * s < 0 ? -1 : 1; this.shove = { x: (s * 0.6 + c * side) * v, z: (c * 0.6 - s * side) * v }; this.news.push('beaten'); this.to('reels'); } else if (this.timer > this.rush || flat(r, this.from) > this.long) { this.to('spent'); this.news.push('dodged'); } return;
    }
    if (this.mood === 'spent') { this.hint = 'Now! It is out of breath. Go into it before it recovers.'; r.pace = 0; r.act = 0.15; if (d < L * 0.95) { this.hits++; this.news.push(this.hits >= HITS ? 'won' : 'struck'); this.to(this.hits >= HITS ? 'leaves' : 'reels'); } else if (this.timer > this.rest) { this.turn = -this.turn; this.to('circles'); } return; }
    if (this.mood === 'reels') { this.hint = 'It backs off. It will try again.'; send(r, r.x + (r.x - me.x), me.y, r.z + (r.z - me.z), this.pace * 1.5); if (d > this.ring || this.timer > 2.6) this.to('circles'); return; }
    this.hint = ''; this.mark = null; if (this.away(me, this.ring * 2.2) || this.timer > 6) { r.gone = true; this.finish(); }
  }
}

export const MOULTS = 3, PULLS = 3, HELPING = 5;
/**
 * Moult three more times. Each time it eats its fill from a cloud that drifts, finds shelter, and pulls itself out of its old skin with the
 * beat of a closing ring. Then a hunter with one huge eye comes for the empty skin: the soft animal gets away while that eye is busy, and
 * keeps still while it looks round.
 */
export class Moulting extends Legacy {
  override readonly solo = true; moults = 0; pulls = 0; phase: 'feed' | 'shelter' | 'shed' | 'slip' = 'feed'; mood: 'none' | 'comes' | 'picks' | 'turns' | 'looks' | 'darts' | 'leaves' = 'none';
  private cloud: { x: number; z: number; way: number }; private home: { x: number; z: number } = { x: 0, z: 0 }; private full = 0; private still = 0; private timer = 0; private beat = 0; private tried = false; private held = true; private was: { x: number; y: number; z: number } | null = null; /** How fast the player goes, in cm/s. */ private swim = 0; private hunter: number; private moved = 0; private clock = 0;
  constructor(sea: Sea, pace: number, me: Me, hunter: number) { super(sea, pace); this.hunter = hunter; this.cloud = this.spot(me, 5, me.yaw, 1); this.raider = kin(hunter); this.raider.gone = true; const skin = kin(me.length); skin.gone = true; this.kin.push(skin); }
  /** No surge comes meanwhile: rising out of one and waiting would only hold it up. */ override get tense(): boolean { return true; }
  restart(me: Me): void { this.raider!.gone = true; this.mood = 'none'; this.phase = 'feed'; this.full = 0; this.was = null; this.cloud = this.spot(me, 7); }
  /** Seconds that the ring takes to close. */ get period(): number { return 2.1 - this.moults * 0.25; }
  /** How far the ring has closed, 0 to 1, and whether this is the moment to pull. */ get closing(): number { return this.beat / this.period; } get now(): boolean { return Math.abs(this.closing - 0.72) < 0.17 * mode.warn + Math.min(4, this.misses) * 0.03; } /** Tries that failed in a row; each makes the next one a little easier. */ private misses = 0; /** Share of its speed it has while its skin is soft. */ get drag(): number { return this.phase === 'slip' && this.mood !== 'leaves' ? 0.55 : 1; }
  private begin(me: Me): void { this.phase = 'feed'; this.full = 0; this.cloud = this.spot(me, 5, this.raider!.gone ? undefined : Math.atan2(me.x - this.raider!.x, me.z - this.raider!.z), 0.8); }

  update(dt: number, me: Me, _busy: boolean): void {
    if (this.done) return; this.step = dt; this.clock += dt; const L = me.length, S = this.sea, c = this.cloud, skin = this.kin[0], floor = S.height(me.x, me.z), w = this.was, v = w ? Math.hypot(me.x - w.x, me.y - w.y, me.z - w.z) / Math.max(dt, 1e-3) : 0; this.was = { x: me.x, y: me.y, z: me.z }; if (v < this.pace * 12) this.swim = damp(this.swim, v, 10, dt); const slow = this.swim < this.pace * 0.5;
    this.rings = []; this.shove = null; this.alarm = 0; this.mark = null; this.feast = null; if (!skin.gone && this.phase !== 'shed') { skin.y = Math.max(skin.y - dt * L * 0.12, S.height(skin.x, skin.z) + L * 0.12); if (this.mood === 'none' && flat(skin, me) > L * 12) skin.gone = true; }
    if (this.phase === 'feed') {
      const R = L * 2.2, d = flat(c, me), high = me.y - floor > L * 2.6, inside = d < R && !high; this.feast = { x: c.x, z: c.z, left: 1 - this.full * 0.75 }; this.rings.push({ x: c.x, z: c.z, r: R, full: this.full }); this.mark = d > R * 0.8 ? { x: c.x, z: c.z, label: 'Food' } : null; this.task = `Moults: ${this.moults} of ${MOULTS}`;
      // The first cloud hangs still. The next ones drift, faster each time, once the player is in them.
      if (d < R * 1.6 && this.moults) { const go = this.pace * (0.08 + this.moults * 0.07) * dt; c.way += Math.sin(this.clock * 0.35) * 0.4 * dt; const x = c.x + Math.sin(c.way) * go, z = c.z + Math.cos(c.way) * go; if (S.free(x, z, L * 0.5) && Math.hypot(x, z) < S.edge * 0.85) { c.x = x; c.z = z; } else c.way += 2.2 * dt; }
      if (inside && slow) this.full = Math.min(S.stormy ? 0.97 : 1, this.full + dt / HELPING); this.progress = (this.moults + this.full * 0.4) / MOULTS;
      this.hint = S.stormy ? 'A surge is coming through. Rise away from the mud until it has passed.' : high && d < R * 1.5 ? 'Sink down into the cloud of food.' : !inside ? 'You need a full stomach before you can moult. Follow the arrow to a thick cloud.' : this.moults ? 'This cloud is drifting. Hang still to sieve, and follow it with a short stroke now and then.' : 'Hold still in the cloud and let your legs sieve.';
      if (this.full >= 1) { const far = this.pace * 4, a = S.shelter?.(me.x, me.z, far) ?? this.spot(me, 4); this.home = { x: a.x, z: a.z }; this.phase = 'shelter'; this.still = 0; this.news.push('full'); }
    } else if (this.phase === 'shelter') {
      const h = this.home, R = L * 1.4, on = flat(h, me) < R; this.rings.push({ ...h, r: R, full: clamp(this.still / 0.7) }); this.mark = on ? null : { ...h, label: 'Shelter' }; this.hint = on ? 'Good. Now hold still.' : 'Your skin is getting tight. Hide among the threads before you shed it.'; this.still = on && slow ? this.still + dt : 0; this.task = 'Find shelter';
      if (this.still > 0.7) { this.phase = 'shed'; this.pulls = 0; this.beat = 0; this.tried = false; this.held = true; Object.assign(skin, kin(L * (1 + 0.07 * this.moults), me.x, me.y, me.z, me.yaw)); this.news.push('split'); }
    } else if (this.phase === 'shed') this.shed(dt, me, skin); else this.slip(dt, me, skin);
  }
  private shed(dt: number, me: Me, skin: Kin): void {
    const L = me.length; if (!this.pulls) Object.assign(skin, { x: me.x, y: me.y, z: me.z, yaw: me.yaw }); this.task = `Pulled free: ${this.pulls} of ${PULLS}`; this.hint = 'pull'; this.progress = (this.moults + 0.4 + (this.pulls / PULLS) * 0.3) / MOULTS;
    this.rings.push({ x: me.x, y: me.y, z: me.z, r: L * 0.85, full: this.now && !this.tried ? 1 : 0 }, { x: me.x, y: me.y, z: me.z, r: L * (2.3 - 2.0 * this.closing), full: this.now && !this.tried ? 1 : 0.2 });
    const press = me.hold && !this.held; this.held = me.hold; // one try for each time it closes, so that hammering the key does not help
    if (press && !this.tried) { this.tried = true; if (this.now) { this.pulls++; this.misses = 0; this.news.push('pulled'); this.shove = { x: Math.sin(me.yaw) * L * 0.9, z: Math.cos(me.yaw) * L * 0.9 }; } else { this.misses++; this.news.push('missed'); } }
    if ((this.beat += dt) >= this.period) { this.beat = 0; this.tried = false; if (this.pulls >= PULLS) this.free(me, skin); }
  }
  private free(me: Me, skin: Kin): void {
    this.moults++; this.news.push('free'); if (this.moults === 1 || this.sea.calm) { if (this.moults >= MOULTS) this.finish(); else this.begin(me); return; }
    const at = this.spot(skin, 5, Math.atan2(skin.x - me.x, skin.z - me.z), 0.6); Object.assign(this.raider!, kin(this.hunter, at.x, skin.y + this.hunter * 1.5, at.z, at.way + Math.PI)); this.phase = 'slip'; this.to('comes'); this.moved = 0;
  }
  private to(m: Moulting['mood']): void { this.mood = m; this.timer = 0; }
  /** How far away from the skin it is safe. */ get clear(): number { return this.pace * 5; }
  private slip(dt: number, me: Me, skin: Kin): void {
    const r = this.raider!, S = this.sea, L = me.length, way = Math.atan2(me.x - r.x, me.z - r.z), out = flat(me, skin), look = (rate: number, to = way) => { send(r, r.x + Math.sin(to) * 99, r.y, r.z + Math.cos(to) * 99, 0); face(r, to, rate); }; this.timer += dt; this.task = 'Slip away, soft and slow'; this.progress = (this.moults - 0.3 + clamp(out / this.clear) * 0.3) / MOULTS; r.act = 0;
    if (this.mood !== 'leaves' && this.mood !== 'darts') { this.mark = { x: me.x * 2 - skin.x + 0.01, z: me.z * 2 - skin.z, label: 'Away' }; if (out < L * 0.6 || this.mood === 'turns' || this.mood === 'looks') this.mark = null; /* no arrow while it must hold still */ this.rings.push({ x: skin.x, z: skin.z, r: this.clear, full: 0 }); if (out > this.clear && this.mood !== 'looks') { this.news.push('away'); this.to('leaves'); return; } }
    if (this.mood === 'comes') { this.alarm = 0.35; this.hint = 'You are soft and cannot defend yourself. Something is coming for your empty skin. Get away from it.'; send(r, skin.x, skin.y + r.length * 0.25, skin.z, this.pace * 2.2); if (flat(r, skin) < r.length * 0.7 || this.timer > 6) this.to('picks'); return; }
    if (this.mood === 'picks') { this.alarm = 0.3; r.act = 1; look(4, Math.atan2(skin.x - r.x, skin.z - r.z)); this.hint = 'It is busy with your old skin. Go now!'; if (this.timer > (this.moults > 2 ? 2 : 2.5)) { this.to('turns'); this.news.push('looks'); } return; }
    if (this.mood === 'turns') { this.alarm = 0.65; r.act = 0.3; look(3.5); this.hint = 'It is looking up. Hold still!'; if (this.timer > 1.1) { this.to('looks'); this.moved = 0; } return; }
    if (this.mood === 'looks') { this.alarm = 0.85; r.act = 0.3; look(5); this.hint = 'Hold still. Its one eye sees whatever moves.'; this.moved = this.swim > this.pace * 0.3 ? this.moved + dt : Math.max(0, this.moved - dt); if (this.moved > 0.3 * mode.warn) { this.to('darts'); this.news.push('seen'); } else if (this.timer > (this.moults > 2 ? 2 : 1.6)) this.to('picks'); return; }
    if (this.mood === 'darts') {
      this.alarm = 1; r.act = 1; this.hint = 'It saw you move!'; send(r, me.x, me.y, me.z, this.pace * 4.5); if (Math.hypot(r.x - me.x, r.y - me.y, r.z - me.z) < L * 0.5 + r.length * 0.4) { const d = Math.max(1, out), k = L * 7; this.shove = { x: ((skin.x - me.x) / d) * k, z: ((skin.z - me.z) / d) * k }; this.news.push('beaten'); this.to('comes'); } else if (this.timer > 1.6) this.to('comes'); return;
    }
    this.hint = 'You got away.'; if (!this.away(me, this.pace * 8)) return; this.to('none'); skin.gone = true; if (this.moults >= MOULTS) this.finish(); else this.begin(me); void S;
  }
}

export const HOLLOWS = 3, LEG = 22;
/**
 * Roll through a great storm. Waves run along the bottom towards the next hollow and back again. Rolled up in time, it is carried along;
 * then it has to open and dig in, or the water takes it back just as far. In between it breathes and walks on.
 */
export class Rolling extends Legacy {
  override readonly solo = true; reached = 0; phase: 'lull' | 'swell' | 'wave' | 'turn' | 'back' = 'lull'; hollow: { x: number; z: number; way: number }; /** Which way the waves run. */ way: number; /** -1 to 1: how hard the water runs, and which way. */ force = 0; /** How far it has turned over while rolling. */ spin = 0; /** Share of its own speed it has: none while the water has hold of it. */ get drag(): number { return this.phase === 'wave' || this.phase === 'back' ? 0 : 1; } private timer = 0; private from = 1; private torn = false; private speed = { x: 0, z: 0 };
  constructor(sea: Sea, pace: number, me: Me, size: [number, number]) { super(sea, pace); this.hollow = this.spot(me, LEG); this.way = this.hollow.way; this.from = flat(this.hollow, me); this.raider = kin(1); this.raider.gone = true; for (let i = 0; i < 10; i++) { const a = sea.rand() * 6.283, r = me.length * (1.2 + sea.rand() * 2.6), k = kin(me.length * (size[0] + (size[1] - size[0]) * sea.rand()), me.x + Math.sin(a) * r, me.y, me.z + Math.cos(a) * r, this.way); k.dx = Math.sin(a) * r; k.dz = Math.cos(a) * r; this.kin.push(k); } }
  override get tense(): boolean { return true; }
  restart(me: Me): void { this.hollow = this.spot(me, LEG * 0.7); this.from = flat(this.hollow, me); this.to('lull'); this.force = 0; for (const k of this.kin) { k.x = me.x + k.dx; k.z = me.z + k.dz; } }
  private to(p: Rolling['phase']): void { this.phase = p; this.timer = 0; }
  /** Seconds that each part of a wave takes; the warning gets shorter. */ get lasts(): Record<Rolling['phase'], number> { return { lull: 3.6, swell: (2.5 - this.reached * 0.25) * mode.warn, wave: 2.4 + this.reached * 0.4, turn: 1.2, back: 2.6 }; }
  /** Holding on to the bottom. */ private dug(me: Me): boolean { return me.hold && (me.shut ?? 0) < 0.4 && me.y - this.sea.height(me.x, me.z) < me.length * 0.35; }

  update(dt: number, me: Me, _busy: boolean): void {
    if (this.done) return; const L = me.length, S = this.sea, h = this.hollow, shut = (me.shut ?? 0) > 0.6, d = flat(h, me); this.timer += dt; this.shove = null;
    if (d < L * 1.5) { this.reached++; this.news.push('hollow'); if (this.reached >= HOLLOWS) { this.carry = null; this.force = 0; this.finish(); return; } this.hollow = this.spot(me, LEG, this.way, 1.2); this.from = flat(this.hollow, me); this.to('lull'); }
    this.rings = [{ x: this.hollow.x, z: this.hollow.z, r: L * 1.5, full: 0 }]; this.mark = { x: this.hollow.x, z: this.hollow.z, label: 'Hollow' }; this.task = `Hollows reached: ${this.reached} of ${HOLLOWS}`; this.progress = clamp((this.reached + clamp(1 - d / this.from) * 0.9) / HOLLOWS);
    if (this.timer > this.lasts[this.phase] && !(this.phase === 'lull' && S.stormy)) {
      if (this.phase === 'lull') { this.way = Math.atan2(this.hollow.x - me.x, this.hollow.z - me.z); this.to('swell'); this.news.push('wave'); } else if (this.phase === 'swell') { this.torn = false; this.to('wave'); } else if (this.phase === 'wave') { this.to('turn'); this.news.push('back'); } else this.to(this.phase === 'turn' ? 'back' : 'lull');
    }
    const p = this.phase; this.force = damp(this.force, p === 'wave' ? 1 : p === 'back' ? -0.9 : p === 'swell' ? 0.12 : 0, 5, dt); let go = 0, turn = 0;
    if (p === 'wave') { if (shut) { go = 2.4; turn = clamp(wrapAngle(me.yaw - this.way), -0.7, 0.7) * 0.6; } else { go = 0.3; if (!this.torn && this.timer > 0.35) { this.torn = true; this.news.push('torn'); } } }
    // A ball rolls back as easily as it came. Legs in the mud hold.
    if (p === 'back') go = this.dug(me) ? 0 : shut ? -2.4 : -3.6;
    const k = this.pace * go, x = Math.sin(this.way + turn) * k, z = Math.cos(this.way + turn) * k; this.speed.x = damp(this.speed.x, x, go ? 5 : 9, dt); this.speed.z = damp(this.speed.z, z, go ? 5 : 9, dt); this.carry = this.speed; if (shut) this.spin += ((Math.hypot(this.speed.x, this.speed.z) * Math.sign(go || 1) * Math.cos(me.yaw - this.way)) / (L * 0.28)) * dt; else this.spin = damp(wrapAngle(this.spin), 0, 6, dt);
    this.hint = S.stormy && p === 'lull' ? 'The first surge is only the beginning. Wait until it has passed.' : p === 'lull' ? 'Walk on towards the hollow while the water is quiet.' : p === 'swell' ? 'A wave is coming. Hold {shut} and stay shut!' : p === 'wave' ? (shut ? 'Stay shut, and let the wave roll you along.' : 'Too late! Shut before the wave gets here.') : this.dug(me) ? 'Hold on until the water has run back.' : 'The water is about to run back. Open up, and hold {sink} to dig in!';
    // The others do the same, each a little early or late.
    this.kin.forEach((q, i) => { const late = (i % 5) * 0.12, roll = (p === 'swell' && this.timer > 1 + late) || p === 'wave' || (p === 'turn' && this.timer < 0.25 + late), tx = me.x + q.dx, tz = me.z + q.dz, far = Math.hypot(tx - q.x, tz - q.z), v = roll && p !== 'wave' ? 0 : Math.min(far * 3, this.pace * (p === 'wave' ? 2.6 : p === 'lull' || p === 'swell' ? 0.7 : 0)); q.act = damp(q.act, roll ? 1 : 0, 9, dt); q.speed = damp(q.speed, v, 5, dt); const step = Math.min(far, q.speed * dt);
      if (far > 0.01 && step) { const nx = q.x + ((tx - q.x) / far) * step, nz = q.z + ((tz - q.z) / far) * step; if (S.free(nx, nz, q.length * 0.2)) { q.x = nx; q.z = nz; } } if (far > L * 9) { q.x = tx; q.z = tz; } q.turn = swing(q.turn, wrapAngle(this.way - q.yaw), 2, 8, dt); q.yaw += q.turn * dt;
      // When it stops rolling it settles on its feet, the shorter way round.
      const full = Math.PI * 2, stand = Math.round(q.pitch / full) * full; q.pitch = roll && p === 'wave' ? q.pitch + q.speed / (q.length * 0.28) * dt : damp(q.pitch, stand, 5, dt); q.y = S.height(q.x, q.z) + q.length * (0.14 + q.act * 0.1); q.phase += dt * (1 + 3 * (1 - q.act)); });
  }
}

export const RESTS = 9, GAP = 4.6, CROWD = 60;
/**
 * Swim up a strong current to where the others gather. It comes in pulses, too strong to swim against; behind a clump of sponges it is calm,
 * and only there does a fish get its breath back. So it goes from clump to clump while the water runs slowly, with a burst when that is not enough.
 */
export class Upstream extends Legacy {
  override readonly solo = true; /** The clumps, from the first to the one where they all gather. */ readonly rests: { x: number; z: number; way: number }[] = []; at = 0; /** In calm water. */ lee = false; strong = false; /** Speed of the water in cm/s, and where it comes from. */ flow = 0; way: number; /** How far the water has run, for what drifts in it. */ readonly run = { x: 0, z: 0 }; private timer = 0; private swept = 0; private push = { x: 0, z: 0 }; private clock = 0;
  constructor(sea: Sea, pace: number, me: Me, from: number) {
    super(sea, pace); this.raider = kin(1); this.raider.gone = true; let p: { x: number; z: number; length: number } = me, way = this.spot(me, GAP * RESTS, from, 0.3).way;
    for (let i = 0; i < RESTS; i++) { const q = this.spot(p, GAP * (i < 3 ? 0.85 : 1), way + (i % 2 ? 0.28 : -0.28), 0.12); this.rests.push({ x: q.x, z: q.z, way: Math.atan2(q.x - p.x, q.z - p.z) }); p = { x: q.x, z: q.z, length: me.length }; if (Math.hypot(q.x, q.z) > sea.edge * 0.75) way = Math.atan2(-q.x, -q.z); } this.way = this.rests[0].way;
    for (let i = 0; i < CROWD; i++) { const k = kin(me.length * (0.7 + sea.rand() * 0.35), 0, 0, 0, this.way); k.dx = sea.rand() * 6.283; k.dz = 0.5 + sea.rand(); k.dy = sea.rand(); k.gone = i > 9; k.side = i > 9 ? RESTS : Math.floor(i / 4); if (!k.gone) this.put(k, me.length); this.kin.push(k); }
  }
  override get tense(): boolean { return true; }
  /** The calm water behind a clump. */ calm(i: number, L: number): { x: number; z: number; r: number } { const o = this.rests[i], b = i ? this.rests[i].way : o.way; return { x: o.x - Math.sin(b) * L * 3.4, z: o.z - Math.cos(b) * L * 3.4, r: L * 3.4 }; }
  private put(k: Kin, L: number): void { const c = this.calm(Math.min(k.side, RESTS - 1), L); k.x = c.x + Math.sin(k.dx) * c.r * 0.6; k.z = c.z + Math.cos(k.dx) * c.r * 0.6; k.y = this.sea.height(k.x, k.z) + L * (0.8 + k.dy * 2); }
  restart(me: Me): void { let best = 0, d = Infinity; this.rests.forEach((r, i) => { const e = flat(r, me); if (e < d) { d = e; best = i; } }); this.at = Math.min(this.at, best); }
  /** Seconds of slow and of strong water. */ get slack(): number { return (4.6 - this.at * 0.08) * lenient(); } static readonly PULSE = 3;

  update(dt: number, me: Me, _busy: boolean): void {
    if (this.done) return; const L = me.length, S = this.sea, i = this.at, low = me.y - S.height(me.x, me.z) < L * 4.5; this.clock += dt; this.timer += dt; this.shove = null; this.raider!.gone = true;
    if (this.timer > (this.strong ? Upstream.PULSE : this.slack)) { this.strong = !this.strong; this.timer = 0; if (this.strong) this.swept = 0; }
    this.lee = false; let hub = this.calm(0, L); for (let j = Math.max(0, i - 2); j <= i; j++) { const c = this.calm(j, L); if (flat(c, me) < c.r && low) { this.lee = true; hub = c; if (j === i) { this.at++; this.news.push('joined'); if (this.at >= RESTS) { this.carry = null; this.finish(); return; } } break; } }
    // Blown far back, it aims for the clump before again.
    if (this.at && flat(this.rests[this.at], me) > this.pace * GAP * 1.9 && !this.lee) this.at--; const to = this.calm(this.at, L), T = this.rests[this.at]; this.way += clamp(wrapAngle(T.way - this.way), -dt, dt);
    this.flow = damp(this.flow, this.pace * (this.strong ? 2.7 : 0.22), this.strong ? 3 : 4, dt); const s = Math.sin(this.way), c = Math.cos(this.way); this.run.x -= s * this.flow * dt; this.run.z -= c * this.flow * dt; const pull = this.lee ? 0 : this.flow; this.push.x = damp(this.push.x, -s * pull, 7, dt); this.push.z = damp(this.push.z, -c * pull, 7, dt); this.carry = this.push;
    // The water turns round behind the sponges, and gently keeps the fish there.
    if (this.lee) { const k = this.strong ? 2.2 : 0.5; this.push.x = damp(this.push.x, (hub.x - me.x) * k, 7, dt); this.push.z = damp(this.push.z, (hub.z - me.z) * k, 7, dt); }
    if (this.strong && !this.lee) { const was = this.swept; this.swept += dt; if (was < 0.7 && this.swept >= 0.7) this.news.push('torn'); }
    this.rings = [{ ...to, full: 0 }]; const back = this.at ? this.calm(this.at - 1, L) : null; if (back && this.lee) this.rings.push({ ...back, full: 1 }); this.mark = { x: to.x, z: to.z, label: this.at === RESTS - 1 ? 'Your kind' : 'Calm water' }; this.task = `Up the current: ${this.at} of ${RESTS}`; this.progress = this.at / RESTS;
    const soon = this.strong ? Upstream.PULSE - this.timer : 0; this.hint = !low ? 'Stay low. The calm water behind the sponges does not reach this high.' : this.lee ? (this.strong ? (soon < 0.7 ? 'Get ready.' : 'Too strong to swim against. Wait here, and get your breath back.') : 'The current is easing. Go now!') : this.strong ? 'It is carrying you back! Get behind some sponges.' : 'Swim up to the next clump of sponges before the current picks up. {dart} for a burst of speed.';
    // The others go from clump to clump as well. Many more circle where they all gather.
    this.kin.forEach((k, n) => {
      if (n > 9) { if (k.gone) { if (this.at < RESTS - 2) return; k.gone = false; const q = this.rests[RESTS - 1]; k.x = q.x + Math.sin(k.dx) * L * 5; k.z = q.z + Math.cos(k.dx) * L * 5; k.y = S.height(q.x, q.z) + L * 2; } const q = this.calm(RESTS - 1, L), a = k.dx + this.clock * (0.5 + k.dz * 0.3), r = L * (2 + k.dz * 2.6); send(k, q.x + Math.sin(a) * r, S.height(k.x, k.z) + L * (0.8 + k.dy * 5), q.z + Math.cos(a) * r, this.pace * 0.9); return; }
      const goal = Math.min(RESTS - 1, this.at + (n % 4 === 3 ? -1 : n % 4 === 0 ? 1 : 0)); if (!this.strong && this.timer < 1 && this.timer > 0.15 * (n % 5) && k.side < goal) k.side = goal; if (k.side > goal + 1 || k.side < goal - 1) { k.side = Math.max(0, goal); if (flat(k, me) > L * 30) this.put(k, L); } const q = this.calm(Math.max(0, k.side), L), a = k.dx + Math.sin(this.clock * 0.7 + n) * 0.5; send(k, q.x + Math.sin(a) * q.r * 0.6, S.height(k.x, k.z) + L * (0.7 + k.dy * 1.8), q.z + Math.cos(a) * q.r * 0.6, flat(k, q) > q.r ? this.pace * 1.7 : this.pace * 0.35);
      /* in the calm water it hangs with its head into the current */ k.joined = flat(k, q) < q.r * (k.joined ? 1 : 0.8); if (k.joined) face(k, this.way, 2);
    });
  }
}

export const TRACES = 3, CHASE = 9, SETTLED = 1.1;
/**
 * Leave three marks in the mud. A worm flees along a winding line, and only an animal that ploughs right behind it tires it out. Then a surge
 * comes with a load of sand: dug in and still, the big animal leaves its own shape under that sand; on the move, it is swept off and has to try again.
 */
export class Tracking extends Legacy {
  override readonly solo = true; traces = 0; phase: 'seek' | 'plough' | 'warning' | 'surge' = 'seek'; /** Where the worm has been, oldest first. */ readonly trail: { x: number; z: number }[] = []; /** From here on nobody has ploughed the line up yet. */ fresh = 0; readonly worm: { x: number; z: number; yaw: number }; tired = 0; /** On the line and ploughing. */ on = false;
  /** Speed of the water in cm/s, where it comes from, and how far it has run. */ flow = 0; way: number; readonly run = { x: 0, z: 0 }; settled = 0; private timer = 0; private clock = 0; private was: { x: number; z: number } | null = null; private swim = 0; private swing: number; private held = true; private lost = 0; private push = { x: 0, z: 0 };
  constructor(sea: Sea, pace: number, me: Me) { super(sea, pace); const at = this.spot(me, 9); this.worm = { x: at.x, z: at.z, yaw: at.way }; this.way = at.way + 1.8; this.swing = sea.rand() * 6; this.raider = kin(1); this.raider.gone = true; this.lay(me.length); }
  override get tense(): boolean { return true; }
  restart(me: Me): void { if (this.phase === 'seek' || this.phase === 'plough') this.next(me, 7); }
  private lay(L: number): void { const w = this.worm; this.trail.length = 0; this.fresh = 0; for (let i = 14; i >= 0; i--) this.trail.push({ x: w.x - Math.sin(w.yaw) * i * L * 0.1, z: w.z - Math.cos(w.yaw) * i * L * 0.1 }); }
  private next(me: Me, far: number): void { const at = this.spot(me, far, me.yaw, 1.4); Object.assign(this.worm, { x: at.x, z: at.z, yaw: at.way }); this.tired = 0; this.lay(me.length); this.to('seek'); }
  private to(p: Tracking['phase']): void { this.phase = p; this.timer = 0; }

  update(dt: number, me: Me, _busy: boolean): void {
    if (this.done) return; const L = me.length, w = this.worm, S = this.sea, was = this.was, v = was ? Math.hypot(me.x - was.x, me.z - was.z) / Math.max(dt, 1e-3) : 0; this.was = { x: me.x, z: me.z }; if (v < this.pace * 12) this.swim = damp(this.swim, v, 10, dt); this.clock += dt; this.timer += dt; this.shove = null; this.alarm = 0; this.rings = []; this.mark = null; this.task = `Marks left: ${this.traces} of ${TRACES}`;
    const s = Math.sin(me.yaw), c = Math.cos(me.yaw), head = { x: me.x + s * L * 0.3, z: me.z + c * L * 0.3 }, surge = this.phase === 'surge'; this.flow = damp(this.flow, surge ? this.pace * 3 : this.phase === 'warning' ? this.pace * 0.5 : 0, surge ? 4 : 1.6, dt); this.run.x -= Math.sin(this.way) * this.flow * dt; this.run.z -= Math.cos(this.way) * this.flow * dt; this.carry = null;
    if (this.phase === 'seek') {
      this.mark = { x: w.x, z: w.z, label: 'Worm' }; this.rings.push({ x: w.x, z: w.z, r: L * 0.3, full: 0 }); this.hint = 'A big worm is digging along just under the mud. Follow the arrow to its line.'; if (flat(w, me) < L * 0.8) { this.to('plough'); this.lost = 0; } else if (this.timer > 30) this.next(me, 6); /* cannot get there */ this.progress = this.traces / TRACES; return;
    }
    if (this.phase === 'plough') {
      let best = Infinity, at = 0; for (let i = 0; i < this.trail.length; i++) { const d = flat(this.trail[i], head); if (d < best) { best = d; at = i; } } const d = flat(w, head); this.on = me.low && me.hold && best < L * 0.24 && this.swim > this.pace * 0.15; if (this.on) this.fresh = Math.max(this.fresh, at);
      // It winds from side to side, wider and quicker with every worm, and keeps just ahead of whoever is behind it.
      const n = this.traces, turn = Math.sin(this.clock * (0.7 + n * 0.12) + this.swing) * (0.5 + n * 0.12) + Math.sin(this.clock * 0.31 + this.swing * 2) * 0.25, go = this.pace * clamp(1.15 - (d / L) * 0.62, 0.06, 0.95) * (1 - this.tired * 0.3); w.yaw += turn * clamp(go / this.pace * 2) * dt;
      let x = w.x + Math.sin(w.yaw) * go * dt, z = w.z + Math.cos(w.yaw) * go * dt; const ahead = L * 0.5; if (!S.free(w.x + Math.sin(w.yaw) * ahead, w.z + Math.cos(w.yaw) * ahead, L * 0.22) || Math.hypot(x, z) > S.edge * 0.85) { const side = [0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3].find((a) => S.free(w.x + Math.sin(w.yaw + a) * ahead, w.z + Math.cos(w.yaw + a) * ahead, L * 0.22) && Math.hypot(w.x + Math.sin(w.yaw + a) * ahead, w.z + Math.cos(w.yaw + a) * ahead) < S.edge * 0.85) ?? 3; w.yaw += side * 3 * dt; x = w.x + Math.sin(w.yaw) * go * dt; z = w.z + Math.cos(w.yaw) * go * dt; }
      w.x = x; w.z = z; const last = this.trail[this.trail.length - 1]; if (flat(last, w) > L * 0.1) { this.trail.push({ x, z }); if (this.trail.length > 70) { this.trail.shift(); this.fresh = Math.max(0, this.fresh - 1); } }
      this.tired = clamp(this.tired + (this.on ? dt / CHASE : -dt * 0.03)); this.rings.push({ x, z, r: L * 0.2, full: Math.max(0.05, this.tired) }); this.mark = d > L * 1.4 ? { x, z, label: 'Worm' } : null; this.progress = (this.traces + this.tired * 0.6) / TRACES;
      this.hint = this.on ? 'You are right behind it. Keep steering along its line until it tires.' : !me.hold || !me.low ? 'plough' : best > L * 0.24 ? 'You have lost the line. Steer back onto it.' : 'Keep going.'; this.lost = d > L * 5 ? this.lost + dt : 0; if (this.lost > 4) { this.next(me, 6); return; }
      if (this.tired >= 1 && d < L * 0.9) { this.news.push('caught'); this.to('warning'); this.settled = 0; this.held = true; this.way += (S.rand() - 0.5) * 1.6; } return;
    }
    // Dug in: on the bottom, holding on, and not going anywhere.
    const lies = me.low && me.hold && this.swim < this.pace * 0.15; this.settled = lies ? Math.min(SETTLED, this.settled + dt) : 0; const safe = this.settled >= SETTLED; this.rings.push({ x: me.x, z: me.z, r: L * 0.62, full: clamp(this.settled / SETTLED) }); this.progress = (this.traces + 0.6 + (surge && this.held ? this.timer / 3 : 0) * 0.4) / TRACES;
    if (this.phase === 'warning') { this.alarm = 0; this.hint = safe ? 'You are dug in. Keep holding, and keep still.' : 'settle'; if (this.timer < 0.1) this.news.push('wave'); if (this.timer > (4.4 - this.traces * 0.5) * mode.warn) { this.to('surge'); this.held = true; } return; }
    if (!safe) { if (this.held) { this.held = false; this.news.push('torn'); } } this.push.x = -Math.sin(this.way) * this.flow * 0.6; this.push.z = -Math.cos(this.way) * this.flow * 0.6; if (!safe) this.carry = this.push; this.hint = this.held ? 'Sand is pouring over you. Hold on!' : 'The surge has got hold of you.';
    if (this.timer < 3) return; if (!this.held) { this.news.push('missed'); this.to('warning'); this.timer = -2; this.settled = 0; return; }
    this.traces++; this.flow *= 0.5; if (this.traces >= TRACES) { this.carry = null; this.finish(); return; } this.news.push('laid'); this.next(me, 7);
  }
}

export const FIGURES = 3, STEPS = 9;
/**
 * A dance, up into the light. The partner swims a figure, and the player has to stay in the ring beside it: round and round, then with stops
 * and turns and higher, and at last with leaps. The partner waits for one that falls behind.
 */
export class Dancing extends Legacy {
  override readonly solo = true; figure = 0; phase: 'meet' | 'dance' = 'meet'; /** How far this figure has got, 0 to 1. */ full = 0; /** In the ring. */ close = false; /** About to leap, or leaping. */ leap: 'none' | 'crouch' | 'leaps' = 'none'; still = false; private a = 0; private turn = 1; private hub = { x: 0, z: 0 }; private timer = 0; private clock = 0; private out = 0; private base = 0; private mid: number;
  constructor(sea: Sea, pace: number, me: Me, others: number) {
    super(sea, pace); this.mid = me.length * 1.6; const at = this.spot(me, 9), p = kin(me.length * 0.95, at.x, sea.height(at.x, at.z) + this.mid, at.z, at.way + 2); this.kin.push(p); this.hub = { x: at.x, z: at.z }; this.raider = kin(1); this.raider.gone = true;
    for (let i = 0; i < others; i++) { const k = kin(me.length * (0.8 + sea.rand() * 0.2)); k.gone = true; k.dx = (Math.floor(i / 2) / (others / 2)) * 6.283; k.dz = 5 + (Math.floor(i / 2) % 3) * 1.8; k.dy = sea.rand(); k.side = i % 2 ? 1 : -1; this.kin.push(k); }
  }
  override get tense(): boolean { return true; }
  restart(me: Me): void { const at = this.spot(me, 7), p = this.kin[0]; Object.assign(p, { x: at.x, y: this.sea.height(at.x, at.z) + this.mid, z: at.z }); this.hub = { x: at.x, z: at.z }; this.phase = 'meet'; this.leap = 'none'; }
  /** How wide the ring round the partner is. */ get room(): number { return this.kin[0].length * (2.5 - this.figure * 0.15) * lenient(); }
  /** How high the partner swims now, above the mud. */ get high(): number { return this.mid + this.kin[0].length * 1.5 * (this.base + (this.phase === 'dance' && this.figure ? this.full : 0)); }

  update(dt: number, me: Me, _busy: boolean): void {
    if (this.done) return; this.step = dt; const p = this.kin[0], L = me.length, S = this.sea, d = Math.hypot(p.x - me.x, (p.y - me.y) * 0.8, p.z - me.z), R = this.room; this.clock += dt; this.timer += dt; this.shove = null; this.rings = [{ x: p.x, y: p.y, z: p.z, r: R, full: this.phase === 'dance' ? Math.max(0.02, this.close ? 0.3 + this.full * 0.7 : 0) : 0 }]; this.mark = { x: p.x, z: p.z, label: 'Your kind' }; this.crowd(dt, L); const floor = S.height(p.x, p.z);
    if (this.phase === 'meet') { this.task = 'Find your kind'; this.hint = 'Another of your kind hangs in the clear water. Swim up to it.'; send(p, this.hub.x + Math.sin(this.clock * 0.4) * L * 0.6, floor + this.mid, this.hub.z + Math.cos(this.clock * 0.4) * L * 0.6, this.pace * 0.25); this.progress = 0; if (d < R) { this.phase = 'dance'; this.timer = 0; this.full = 0; this.a = Math.atan2(p.x - this.hub.x, p.z - this.hub.z); this.news.push('met'); } return; }
    this.close = d < R; this.out = this.close ? 0 : this.out + dt; if (this.close) this.full += dt / (STEPS + this.figure * 2); else this.full = Math.max(0, this.full - dt * 0.03); if (d < R * 1.4) this.mark = null; const f = this.figure, wide = L * (2.6 + f * 0.5), lag = clamp(2 - d / (R * 1.5), 0.25, 1);
    this.task = `Dance: ${f + 1} of ${FIGURES}`; this.progress = (f + Math.min(1, this.full)) / FIGURES;
    // It goes round, now and then the other way. From the second figure on it also stops short, and in the third it leaps.
    const beat = [5.5, 4.2, 4.4][f]; if (this.leap === 'leaps') { if (flat(p, { x: p.gx, z: p.gz }) < L * 0.7 || this.timer > 1.6) { this.leap = 'none'; this.timer = 0; this.hub = { x: p.x - Math.sin(this.a) * wide, z: p.z - Math.cos(this.a) * wide }; } p.act = 1; }
    else if (this.leap === 'crouch') { send(p, p.x, floor + this.high, p.z, this.pace * 0.1); p.act = 0.6; if (this.timer > 1) { const far = L * 5; let way = this.a + this.turn * 1.4; for (let i = 0; i < 8 && !(S.free(p.x + Math.sin(way) * far, p.z + Math.cos(way) * far, L) && Math.hypot(p.x + Math.sin(way) * far, p.z + Math.cos(way) * far) < S.edge * 0.85); i++) way += 0.8; this.a = way; send(p, p.x + Math.sin(way) * far, floor + this.high, p.z + Math.cos(way) * far, this.pace * 2.6); this.leap = 'leaps'; this.timer = 0; } }
    else {
      p.act = 0; if (this.timer > beat) { this.timer = 0; if (f === 2 && this.close) { this.leap = 'crouch'; this.news.push('ready'); } else if (f === 1 && !this.still) { this.still = true; this.news.push('stops'); } else { this.turn = -this.turn; this.still = false; } } if (this.still && this.timer > 1.7) { this.still = false; this.turn = -this.turn; this.timer = 0; }
      const go = this.still ? 0 : this.pace * (0.62 + f * 0.06) * lag; this.a += (this.turn * go * dt) / wide; send(p, this.hub.x + Math.sin(this.a + this.turn * 0.35) * wide, floor + this.high, this.hub.z + Math.cos(this.a + this.turn * 0.35) * wide, this.still ? 0 : go * 1.25);
    }
    this.hint = this.leap === 'crouch' ? 'It is drawing in its legs. Get ready to leap with it.' : this.leap === 'leaps' ? 'leap' : !this.close ? (Math.abs(p.y - me.y) > R * 0.7 ? (p.y > me.y ? 'It is above you. Rise to it.' : 'It is below you. Sink to it.') : 'Stay close to it. The ring shows how close.') : this.still ? 'It has stopped. Stop beside it.' : f ? 'Stay in its ring. It is leading you higher, towards the light.' : 'Stay in its ring as it goes round.';
    if (this.full >= 1 && this.leap === 'none') { this.figure++; if (f) this.base++; this.full = 0; this.still = false; this.timer = 0; if (this.figure >= FIGURES) { this.figure = FIGURES - 1; this.finish(); } else this.news.push('joined'); }
  }
  /** Other pairs come to dance as well, once the light is near. */
  private crowd(_dt: number, L: number): void {
    const p = this.kin[0], S = this.sea; for (let i = 1; i < this.kin.length; i++) { const k = this.kin[i]; if (k.gone) { if (this.figure < 1 || (i > this.kin.length / 2 && this.figure < 2)) continue; k.gone = false; k.x = p.x + Math.sin(k.dx) * L * (k.dz + 9); k.z = p.z + Math.cos(k.dx) * L * (k.dz + 9); k.y = S.height(k.x, k.z) + this.high; }
      const cx = this.hub.x + Math.sin(k.dx) * L * k.dz * 1.3, cz = this.hub.z + Math.cos(k.dx) * L * k.dz * 1.3, a = this.clock * (0.8 + k.dy * 0.3) + (k.side > 0 ? Math.PI : 0) + k.dx; send(k, cx + Math.sin(a) * L * 1.1, S.height(k.x, k.z) + this.high + L * (k.dy * 2 - 0.6), cz + Math.cos(a) * L * 1.1, this.pace * 0.55); }
  }
}

export const PASSES = 3, SHOAL = 44;
/**
 * Herd a shoal. It shies away from the player, so only swimming round it draws it together. Once it is packed tight, a dash straight through
 * the middle fills the claws. A dash that comes too early only scatters it.
 */
export class Herding extends Legacy {
  override readonly solo = true; passes = 0; caught = 0; /** How closely the shoal is packed, 0 to 1. */ tight = 0; phase: 'find' | 'herd' | 'flees' = 'find'; hub: { x: number; z: number }; private y = 0; private timer = 0; private clock = 0; private was: { x: number; z: number } | null = null; private swim = 0; private round = 0; private ripe = false; private through = false; private got = 0; private drift = { x: 0, z: 0 }; /** How far the shoal has gone round. */ private whirl = 0;
  constructor(sea: Sea, pace: number, me: Me, size: number) { super(sea, pace); const at = this.where(me, 8); this.hub = { x: at.x, z: at.z }; this.y = me.length * 0.42; this.raider = kin(1); this.raider.gone = true; for (let i = 0; i < SHOAL; i++) { const a = i * 2.4, r = Math.sqrt((i + 0.5) / SHOAL), k = kin(size * (0.8 + sea.rand() * 0.4), at.x, sea.height(at.x, at.z) + this.y, at.z, a); k.dx = Math.sin(a) * r; k.dz = Math.cos(a) * r; k.dy = sea.rand() * 2 - 1; k.x += k.dx * this.wide(me.length); k.z += k.dz * this.wide(me.length); k.y += k.dy * me.length * 0.15; this.kin.push(k); } }
  /** Everybody here swims far above whatever stands on the mud, so if there is no free ground on the right side, the shoal passes there all the same. */
  private where(me: Me, seconds: number): { x: number; z: number } { const at = this.spot(me, seconds); return { x: Math.max(at.x, this.sea.west ?? -Infinity), z: at.z }; }
  override get tense(): boolean { return true; }
  restart(me: Me): void { const at = this.where(me, 6); for (const k of this.kin) { k.x += at.x - this.hub.x; k.z += at.z - this.hub.z; } this.hub = { x: at.x, z: at.z }; this.phase = 'find'; this.tight = 0; }
  /** How far the shoal reaches when nobody bothers it. */ private wide(L: number): number { return L * 1.15; }
  /** How far out to swim round it. */ reach(L: number): number { return L * 1.75; }

  update(dt: number, me: Me, _busy: boolean): void {
    if (this.done) return; const L = me.length, S = this.sea, west = S.west ?? -Infinity, h = this.hub, was = this.was, vx = was ? (me.x - was.x) / Math.max(dt, 1e-3) : 0, vz = was ? (me.z - was.z) / Math.max(dt, 1e-3) : 0, v = Math.hypot(vx, vz); this.was = { x: me.x, z: me.z }; if (v < this.pace * 12) this.swim = damp(this.swim, v, 10, dt); this.clock += dt; this.timer += dt; this.shove = null; this.rings = []; this.mark = null; this.alarm = 0;
    const x = me.x - h.x, z = me.z - h.z, d = Math.max(1, Math.hypot(x, z)), R = this.reach(L), spin = (vx * z - vz * x) / d; if (v < this.pace * 12) this.round = damp(this.round, spin, 4, dt); this.task = `Shoal struck: ${this.passes} of ${PASSES}`;
    const span = this.wide(L) * (1 - this.tight * 0.62) * (this.phase === 'flees' ? 1.7 : 1); this.whirl += dt * (0.5 + this.tight * 0.9); this.fish(L, span);
    if (this.phase === 'find') { this.hint = 'A big shoal is near. Swim up to it, but not into it.'; this.mark = { ...h, label: 'Shoal' }; this.progress = this.passes / PASSES; if (d < R * 1.7) { this.phase = 'herd'; this.timer = 0; this.ripe = this.through = false; this.news.push('ground'); } return; }
    if (this.phase === 'flees') { this.hint = 'What is left of the shoal is getting away. Follow it.'; const k = Math.min(1, this.timer / 0.6) * this.pace * 1.5 * dt, nx = h.x + this.drift.x * k, nz = h.z + this.drift.z * k; if (nx < west && this.drift.x < 0) this.drift.x = -this.drift.x; else if (Math.hypot(nx, nz) < S.edge * 0.8) { h.x = nx; h.z = nz; } else { this.drift = { x: -this.drift.z, z: this.drift.x }; } if (this.timer > 3) { this.phase = 'find'; } this.mark = { ...h, label: 'Shoal' }; return; }
    // Swimming round it packs it; a hunter that stays on one side only drives it off.
    const circling = d < R * 1.6 && d > span * 0.8 && Math.abs(this.round) > this.pace * 0.45, dashes = this.swim > this.pace * 1.5; if (!this.through) this.tight = clamp(this.tight + (circling ? dt / (6.5 + this.passes) : d > R * 2 ? (-dt * 0.12) / mode.warn : (-dt * 0.05) / mode.warn)); const shy = circling ? 0 : clamp(1.6 - d / R) * this.pace * 0.5 * (1 - this.tight * 0.6); const nx = h.x - (x / d) * shy * dt, nz = h.z - (z / d) * shy * dt; if (Math.hypot(nx, nz) < S.edge * 0.85) { h.x = Math.max(nx, Math.min(h.x, west)); h.z = nz; }
    if (this.tight >= 0.98 && !this.ripe) { this.ripe = true; this.tight = 1; this.news.push('tight'); } if (this.ripe && this.tight < 0.6) this.ripe = false; this.rings.push({ x: h.x, z: h.z, r: R, full: this.ripe ? 1 : this.tight * 0.6 }); if (d > R * 2) this.mark = { ...h, label: 'Shoal' }; this.progress = (this.passes + this.tight * 0.7) / PASSES;
    this.hint = this.through ? 'Snatch what you can!' : this.ripe ? 'pounce' : circling ? 'That is it. Keep going round, and they pack closer.' : d > R * 1.6 ? 'Swim round the shoal, along the ring.' : 'It shies away from you. Swim round it, not at it.';
    if (d < span * 0.75) {
      if (!this.through) { if (this.ripe && dashes) { this.through = true; this.got = 0; this.timer = 0; } else if (this.timer > 0.6) { this.tight = 0; this.ripe = false; this.news.push('burst'); this.timer = -1.5; } }
      if (this.through) for (const k of this.kin) if (!k.gone && this.got < 9 && Math.hypot(k.x - me.x, (k.y - me.y) * 0.5, k.z - me.z) < L * 0.55) { k.gone = true; this.got++; this.caught++; }
    }
    if (this.through && (this.timer > 1.3 || (d >= span * 0.75 && this.timer > 0.35))) { this.passes++; this.through = this.ripe = false; this.tight = 0; this.timer = 0; if (this.passes >= PASSES) { this.finish(); return; } this.news.push('struck'); this.phase = 'flees'; this.drift = { x: vx / Math.max(v, 1), z: vz / Math.max(v, 1) }; const q = Math.atan2(this.drift.x, this.drift.z) + (S.rand() < 0.5 ? 1 : -1) * 0.9; this.drift = { x: Math.sin(q), z: Math.cos(q) }; }
  }
  private fish(L: number, span: number): void { const S = this.sea, h = this.hub, dash = this.phase === 'flees' ? 2.4 : 1.1 + this.tight * 0.5; for (const k of this.kin) { if (k.gone) continue; const a = Math.atan2(k.dx, k.dz) + this.whirl, r = Math.hypot(k.dx, k.dz) * span; send(k, h.x + Math.sin(a) * r, S.height(k.x, k.z) + this.y + k.dy * L * (0.16 + this.tight * 0.12), h.z + Math.cos(a) * r, this.pace * dash); } }
}
