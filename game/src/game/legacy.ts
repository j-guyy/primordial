import { clamp, damp, wrapAngle } from '../core/noise.ts';

/**
 * The last chapter of a grown animal, free of graphics so that it can be tested. There are six kinds: bury eggs with a mate and guard
 * them, gather a school and lead it to a feeding ground, win a feeding ground from a rival, moult and slip away from the empty skin, roll through a storm, or swim up a strong current. None of them can end a life: whatever goes
 * wrong only takes longer. Distances follow from how long the animal is and how fast it goes, so that each takes about as long.
 */
export interface Me { x: number; y: number; z: number; yaw: number; length: number; /** Close to the bottom, and holding the key to dig or sink. */ low: boolean; hold: boolean; /** How tightly it is rolled up, 0 to 1. */ shut?: number }
export interface Sea { height(x: number, z: number): number; /** Whether nothing solid stands within `r`. */ free(x: number, z: number, r: number): boolean; /** How far out its animals go. */ edge: number; /** Nobody attacks anybody. */ calm: boolean; /** A storm is on its way or passing. */ stormy?: boolean; /** The nearest hiding place about this far from a point, where there are any. */ shelter?(x: number, z: number, far: number): { x: number; z: number } | null; rand: () => number }
/** Another animal of this chapter, on its way to a goal. */
export interface Kin { x: number; y: number; z: number; yaw: number; pitch: number; length: number; phase: number; speed: number; /** Where it goes, and how fast at most, in cm/s. */ gx: number; gy: number; gz: number; pace: number; /** 0 to 1: how far it spreads or closes its limbs. */ act: number; /** Not in the picture. */ gone: boolean; /** Its place in the school. */ dx: number; dy: number; dz: number; joined: boolean; /** Which way round it goes, past something solid, and for how much longer. */ side: number; round: number }
export type News = 'met' | 'laid' | 'coming' | 'chased' | 'robbed' | 'joined' | 'ground' | 'watched' | 'saved' | 'taken' | 'rear' | 'dodged' | 'struck' | 'beaten' | 'won' | 'full' | 'split' | 'missed' | 'pulled' | 'free' | 'looks' | 'seen' | 'away' | 'wave' | 'back' | 'torn' | 'hollow' | 'done';
export interface Mark { x: number; z: number; label: string }

const kin = (length: number, x = 0, y = 0, z = 0, yaw = 0): Kin => ({ x, y, z, yaw, pitch: 0, length, phase: x + z, speed: 0, gx: x, gy: y, gz: z, pace: 0, act: 0, gone: false, dx: 0, dy: 0, dz: 0, joined: false, side: 1, round: 0 });
const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const send = (k: Kin, x: number, y: number, z: number, pace: number) => { k.gx = x; k.gy = y; k.gz = z; k.pace = pace; };

/** How hard it swims, 0 to 1. One that has just stopped wanting to go anywhere still drifts on, and must not beat any faster for it. */
export const stroke = (k: Kin): number => clamp(k.speed / Math.max(1, k.pace, k.length * 0.4));

/** One moment of an animal that swims to its goal. Those that walk have legs of their own. */
export function glide(k: Kin, dt: number, sea: Sea): void {
  const x = k.gx - k.x, z = k.gz - k.z, d = Math.hypot(x, z), near = k.length * 0.3, turn = d > near * 0.5 ? wrapAngle(Math.atan2(x, z) - k.yaw) : 0;
  k.yaw += clamp(turn * 5, -4, 4) * dt; k.speed = damp(k.speed, k.pace * clamp(d / (near + k.pace * 0.25)) * Math.max(0.15, Math.cos(turn)), 5, dt);
  const nx = k.x + Math.sin(k.yaw) * k.speed * dt, nz = k.z + Math.cos(k.yaw) * k.speed * dt, r = k.length * 0.25;
  // It swims round whatever stands in its way.
  k.round -= dt; if (sea.free(nx, nz, r) || !sea.free(k.x, k.z, r)) { k.x = nx; k.z = nz; } else {
    if (k.round <= 0) k.side = turn < 0 ? -1 : 1; k.round = 1.2; const v = Math.max(k.speed, k.pace * 0.6) * dt, way = [0.5, 1, 1.5, 2.1, 2.7].map((a) => k.yaw + a * k.side).find((a) => sea.free(k.x + Math.sin(a) * v, k.z + Math.cos(a) * v, r));
    if (way === undefined) k.side = -k.side; else { k.x += Math.sin(way) * v; k.z += Math.cos(way) * v; k.yaw += k.side * 5 * dt; }
  }
  const y = Math.max(k.gy, sea.height(k.x, k.z) + k.length * 0.2), was = k.y; k.y += clamp((y - k.y) * 2, -k.pace * 0.7 - 1, k.pace * 0.7 + 1) * dt; k.pitch = damp(k.pitch, clamp(Math.atan2((k.y - was) / Math.max(dt, 1e-3), Math.max(k.speed, k.pace * 0.4, 1)), -0.6, 0.6), 5, dt);
  k.phase += dt * (1.5 + stroke(k) * 5);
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
  protected spot(me: { x: number; z: number; length: number }, seconds: number, way = this.sea.rand() * 6.283, wide = 1): { x: number; z: number; way: number } {
    const S = this.sea, r = Math.max(seconds * this.pace, me.length * 2.5); let best = { x: me.x, z: me.z, way }, least = Infinity;
    for (let i = 0; i < 40; i++) { const a = way + (S.rand() - 0.5) * 2 * (wide + i * 0.08), x = me.x + Math.sin(a) * r, z = me.z + Math.cos(a) * r, out = Math.hypot(x, z) - S.edge * 0.8, bad = Math.max(0, out) + (S.free(x, z, me.length * 0.9) ? 0 : S.edge); if (bad < least) { least = bad; best = { x, z, way: a }; } if (bad <= 0) break; }
    return best;
  }
  /** Sends the one that causes trouble away, and out of the picture once it is far enough. */
  protected away(me: Me, far: number): boolean { const r = this.raider!, d = Math.max(1, flat(r, me)), k = (far * 1.5) / d; send(r, r.x + (r.x - me.x) * k, r.y, r.z + (r.z - me.z) * k, this.pace * 1.5); r.act = 0; this.going += this.step; if (d < far && !(this.going > 9 && d > far * 0.5) && this.going < 18) return false; this.going = 0; r.gone = true; return true; }
  private going = 0; protected step = 0;
}

export const NESTS = 3, LAYING = 3.5, ROBBING = 10;
/** Find a mate, bury eggs in three places, and drive off whatever comes to dig them up. */
export class Nesting extends Legacy {
  readonly nests: { x: number; z: number; laid: number; eaten: number }[] = []; private next: { x: number; z: number } | null = null; private laying = 0; private met = false; private wait = 0; private mood: 'none' | 'comes' | 'digs' | 'leaves' = 'none'; private target: Nesting['nests'][number] | null = null; private last = false; private lost = 0; private robber: number; /** Nests there were when the last thief set out. */ private tempted = 0;
  constructor(sea: Sea, pace: number, me: Me, robber: number) { super(sea, pace); this.robber = robber; const at = this.spot(me, 20); this.kin.push(kin(me.length * 0.94, at.x, sea.height(at.x, at.z), at.z, at.way + 2)); this.raider = kin(robber); this.raider.gone = true; }
  restart(me: Me): void { const at = this.spot(me, 10), m = this.kin[0]; Object.assign(m, { x: at.x, y: this.sea.height(at.x, at.z), z: at.z }); this.met = false; this.next = null; this.raider!.gone = true; this.mood = 'none'; this.wait = 8; }
  get safe(): number { return this.nests.length; }

  update(dt: number, me: Me, busy: boolean): void {
    if (this.done) return; this.step = dt; const m = this.kin[0], L = me.length, S = this.sea, r = this.raider!; this.rings = []; this.alarm = 0;
    if (!this.met) {
      this.mark = { x: m.x, z: m.z, label: 'Your kind' }; this.task = 'Find your kind'; this.hint = 'Another of your kind is near. Follow the arrow to it.'; send(m, m.x + Math.sin(m.yaw + 0.4) * L, me.y, m.z + Math.cos(m.yaw + 0.4) * L, this.pace * 0.12);
      if (flat(m, me) < L * 2.2) { this.met = true; this.news.push('met'); }
    } else {
      const side = me.yaw + 2.2, d = flat(m, me); send(m, me.x + Math.sin(side) * L * 1.15, me.y, me.z + Math.cos(side) * L * 1.15, this.pace * (d > L * 3 ? 1.5 : 1.1));
      this.lost = d > L * 9 ? this.lost + dt : 0; if (this.lost > 5) { this.lost = 0; m.x = me.x - Math.sin(me.yaw) * L * 6; m.z = me.z - Math.cos(me.yaw) * L * 6; }
      if (this.nests.length < NESTS) {
        if (!this.next) { this.next = this.spot(me, this.nests.length ? 9 : 7, me.yaw, 1.1); this.laying = 0; } const at = this.next, on = flat(at, me) < L * 0.75, both = d < L * 4;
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
    r.act = 1; r.pace = 0; t!.eaten += dt / ROBBING; if (t!.eaten < 1) return; this.nests.splice(this.nests.indexOf(t!), 1); this.news.push('robbed'); this.mood = 'leaves';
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
    if (this.mood === 'aims') { this.alarm = 0.75; r.act = 0.5; r.pace = 0; r.yaw += clamp(wrapAngle(Math.atan2(t.x - r.x, t.z - r.z) - r.yaw), -3 * dt, 3 * dt); if (this.timer > 2.2 + clamp(L * 3 / this.pace, 0, 2.5)) { this.mood = 'darts'; this.timer = 0; } return; }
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
  get rest(): number { return Math.max(4.4 - this.hits * 0.4, (1.3 * this.raider!.length) / this.pace); }

  update(dt: number, me: Me, _busy: boolean): void {
    if (this.done) return; this.step = dt; const r = this.raider!, L = me.length, g = this.ground, S = this.sea, d = Math.hypot(r.x - me.x, (r.y - me.y) * 0.8, r.z - me.z), way = Math.atan2(me.x - r.x, me.z - r.z), face = (rate: number) => { r.yaw += clamp(wrapAngle(way - r.yaw), -rate * dt, rate * dt); }; this.timer += dt; this.shove = null; this.alarm = 0;
    const far = flat(me, g) > this.ring * 4.5; this.mark = this.mood === 'waits' || far ? { x: g.x, z: g.z, label: 'Feeding ground' } : { x: r.x, z: r.z, label: 'Rival' }; this.rings = [{ x: g.x, z: g.z, r: this.ring, full: this.hits / HITS }]; this.task = this.met ? `Rival struck: ${this.hits} of ${HITS}` : 'Find a feeding ground'; this.progress = clamp((this.met ? 0.1 : 0) + this.hits * 0.3);
    if (this.mood !== 'waits' && this.mood !== 'leaves' && far) this.to('waits');
    if (this.mood === 'waits') { this.hint = 'There is a rich feeding ground near. Follow the arrow, but it is not empty.'; const a = this.timer * 0.5; send(r, g.x + Math.sin(a) * L * 0.8, me.y, g.z + Math.cos(a) * L * 0.8, this.pace * 0.4); if (flat(me, r) < this.ring * 1.25) { if (!this.met) { this.met = true; this.news.push('met'); } this.turn = S.rand() < 0.5 ? 1 : -1; this.to('circles'); } return; }
    if (this.mood === 'circles') { this.hint = 'It is as big as you are, and sizing you up. Get ready to move aside.'; const a = Math.atan2(r.x - me.x, r.z - me.z) + this.turn * 0.6; send(r, me.x + Math.sin(a) * this.ring, me.y, me.z + Math.cos(a) * this.ring, this.pace * 1.15); if (this.timer > 2.4 && (Math.abs(d - this.ring) < this.ring * 0.35 || this.timer > 6)) { this.to('rears'); this.news.push('rear'); } return; }
    if (this.mood === 'rears') { this.alarm = 0.7; this.hint = 'It is about to charge. Move sideways!'; r.pace = 0; r.act = 0.55; face(5); if (this.timer > Math.max(1.15, (0.3 * L) / this.pace)) { this.to('charges'); this.long = Math.max(d, L) * 1.45; const p = clamp((me.y - r.y) / Math.max(d, 1), -0.6, 0.6), s = Math.sin(way), c = Math.cos(way); r.yaw = way; this.from = { x: r.x, z: r.z }; this.aim = { x: r.x + s * this.long * 1.6, y: r.y + p * d, z: r.z + c * this.long * 1.6 }; } return; }
    if (this.mood === 'charges') {
      this.alarm = 1; r.act = 1; this.hint = 'Move sideways!'; send(r, this.aim.x, this.aim.y, this.aim.z, this.long / this.rush); r.speed = Math.max(r.speed, r.pace * 0.9);
      if (d < L * 0.38) { const v = Math.max(this.pace * 1.6, L * 0.8), s = Math.sin(r.yaw), c = Math.cos(r.yaw), side = (me.x - r.x) * c - (me.z - r.z) * s < 0 ? -1 : 1; this.shove = { x: (s * 0.6 + c * side) * v, z: (c * 0.6 - s * side) * v }; this.news.push('beaten'); this.to('reels'); } else if (this.timer > this.rush || flat(r, this.from) > this.long) { this.to('spent'); this.news.push('dodged'); } return;
    }
    if (this.mood === 'spent') { this.hint = 'Now! It is out of breath. Go into it before it recovers.'; r.pace = 0; r.act = 0.15; if (d < L * 0.95) { this.hits++; this.news.push(this.hits >= HITS ? 'won' : 'struck'); this.to(this.hits >= HITS ? 'leaves' : 'reels'); } else if (this.timer > this.rest) { this.turn = -this.turn; this.to('circles'); } return; }
    if (this.mood === 'reels') { this.hint = 'It backs off. It will try again.'; send(r, r.x + (r.x - me.x), me.y, r.z + (r.z - me.z), this.pace * 1.5); if (d > this.ring || this.timer > 2.6) this.to('circles'); return; }
    this.hint = ''; this.mark = null; if (this.away(me, this.ring * 2.2) || this.timer > 6) { r.gone = true; this.finish(); }
  }
}

export const MOULTS = 3, PULLS = 4, HELPING = 8;
/**
 * Moult three more times. Each time it eats its fill from a cloud that drifts, finds shelter, and pulls itself out of its old skin with the
 * beat of a closing ring. Then a hunter with one huge eye comes for the empty skin: the soft animal gets away while that eye is busy, and
 * keeps still while it looks round.
 */
export class Moulting extends Legacy {
  override readonly solo = true; moults = 0; pulls = 0; phase: 'feed' | 'shelter' | 'shed' | 'slip' = 'feed'; mood: 'none' | 'comes' | 'picks' | 'turns' | 'looks' | 'darts' | 'leaves' = 'none';
  private cloud: { x: number; z: number; way: number }; private home: { x: number; z: number } = { x: 0, z: 0 }; private full = 0; private still = 0; private timer = 0; private beat = 0; private tried = false; private held = true; private was: { x: number; y: number; z: number } | null = null; /** How fast the player goes, in cm/s. */ private swim = 0; private hunter: number; private moved = 0; private clock = 0;
  constructor(sea: Sea, pace: number, me: Me, hunter: number) { super(sea, pace); this.hunter = hunter; this.cloud = this.spot(me, 8, me.yaw, 1); this.raider = kin(hunter); this.raider.gone = true; const skin = kin(me.length); skin.gone = true; this.kin.push(skin); }
  /** While it is out of its skin or about to be, a storm would only be one trouble too many. */ override get tense(): boolean { return this.phase !== 'feed' || !this.raider!.gone; }
  restart(me: Me): void { this.raider!.gone = true; this.mood = 'none'; this.phase = 'feed'; this.full = 0; this.was = null; this.cloud = this.spot(me, 7); }
  /** Seconds that the ring takes to close. */ get period(): number { return 2.1 - this.moults * 0.25; }
  /** How far the ring has closed, 0 to 1, and whether this is the moment to pull. */ get closing(): number { return this.beat / this.period; } get now(): boolean { return Math.abs(this.closing - 0.72) < 0.17 + Math.min(4, this.misses) * 0.03; } /** Tries that failed in a row; each makes the next one a little easier. */ private misses = 0; /** Share of its speed it has while its skin is soft. */ get drag(): number { return this.phase === 'slip' && this.mood !== 'leaves' ? 0.55 : 1; }
  private begin(me: Me): void { this.phase = 'feed'; this.full = 0; this.cloud = this.spot(me, 9, this.raider!.gone ? undefined : Math.atan2(me.x - this.raider!.x, me.z - this.raider!.z), 0.8); }

  update(dt: number, me: Me, _busy: boolean): void {
    if (this.done) return; this.step = dt; this.clock += dt; const L = me.length, S = this.sea, c = this.cloud, skin = this.kin[0], floor = S.height(me.x, me.z), w = this.was, v = w ? Math.hypot(me.x - w.x, me.y - w.y, me.z - w.z) / Math.max(dt, 1e-3) : 0; this.was = { x: me.x, y: me.y, z: me.z }; if (v < this.pace * 12) this.swim = damp(this.swim, v, 10, dt); const slow = this.swim < this.pace * 0.5;
    this.rings = []; this.shove = null; this.alarm = 0; this.mark = null; this.feast = null; if (!skin.gone && this.phase !== 'shed') { skin.y = Math.max(skin.y - dt * L * 0.12, S.height(skin.x, skin.z) + L * 0.12); if (this.mood === 'none' && flat(skin, me) > L * 12) skin.gone = true; }
    if (this.phase === 'feed') {
      const R = L * 2.2, d = flat(c, me), high = me.y - floor > L * 2.6, inside = d < R && !high; this.feast = { x: c.x, z: c.z, left: 1 - this.full * 0.75 }; this.rings.push({ x: c.x, z: c.z, r: R, full: this.full }); this.mark = d > R * 0.8 ? { x: c.x, z: c.z, label: 'Food' } : null; this.task = `Moults: ${this.moults} of ${MOULTS}`;
      // The first cloud hangs still. The next ones drift, faster each time, once the player is in them.
      if (d < R * 1.6 && this.moults) { const go = this.pace * (0.08 + this.moults * 0.07) * dt; c.way += Math.sin(this.clock * 0.35) * 0.4 * dt; const x = c.x + Math.sin(c.way) * go, z = c.z + Math.cos(c.way) * go; if (S.free(x, z, L * 0.5) && Math.hypot(x, z) < S.edge * 0.85) { c.x = x; c.z = z; } else c.way += 2.2 * dt; }
      if (inside && slow) this.full = Math.min(S.stormy ? 0.97 : 1, this.full + dt / HELPING); this.progress = (this.moults + this.full * 0.4) / MOULTS;
      this.hint = S.stormy ? 'A surge is coming through. Rise away from the mud until it has passed.' : high && d < R * 1.5 ? 'Sink down into the cloud of food.' : !inside ? 'You need a full stomach before you can moult. Follow the arrow to a thick cloud.' : this.moults ? 'This cloud is drifting. Hang still to sieve, and follow it with a short stroke now and then.' : 'Hold still in the cloud and let your legs sieve.';
      if (this.full >= 1) { const far = this.pace * 7, a = S.shelter?.(me.x, me.z, far) ?? this.spot(me, 7); this.home = { x: a.x, z: a.z }; this.phase = 'shelter'; this.still = 0; this.news.push('full'); }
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
    const r = this.raider!, S = this.sea, L = me.length, way = Math.atan2(me.x - r.x, me.z - r.z), out = flat(me, skin), look = (rate: number, to = way) => { send(r, r.x + Math.sin(to) * 99, r.y, r.z + Math.cos(to) * 99, 0); r.yaw += clamp(wrapAngle(to - r.yaw), -rate * dt, rate * dt); }; this.timer += dt; this.task = 'Slip away, soft and slow'; this.progress = (this.moults - 0.3 + clamp(out / this.clear) * 0.3) / MOULTS; r.act = 0;
    if (this.mood !== 'leaves' && this.mood !== 'darts') { this.mark = { x: me.x * 2 - skin.x + 0.01, z: me.z * 2 - skin.z, label: 'Away' }; if (out < L * 0.6) this.mark = null; this.rings.push({ x: skin.x, z: skin.z, r: this.clear, full: 0 }); if (out > this.clear && this.mood !== 'looks') { this.news.push('away'); this.to('leaves'); return; } }
    if (this.mood === 'comes') { this.alarm = 0.35; this.hint = 'You are soft and cannot defend yourself. Something is coming for your empty skin. Get away from it.'; send(r, skin.x, skin.y + r.length * 0.25, skin.z, this.pace * 2.2); if (flat(r, skin) < r.length * 0.7 || this.timer > 6) this.to('picks'); return; }
    if (this.mood === 'picks') { this.alarm = 0.3; r.act = 1; look(4, Math.atan2(skin.x - r.x, skin.z - r.z)); this.hint = 'It is busy with your old skin. Go now!'; if (this.timer > (this.moults > 2 ? 2 : 2.5)) { this.to('turns'); this.news.push('looks'); } return; }
    if (this.mood === 'turns') { this.alarm = 0.65; r.act = 0.3; look(3.5); this.hint = 'It is looking up. Hold still!'; if (this.timer > 1.1) { this.to('looks'); this.moved = 0; } return; }
    if (this.mood === 'looks') { this.alarm = 0.85; r.act = 0.3; look(5); this.hint = 'Hold still. Its one eye sees whatever moves.'; this.moved = this.swim > this.pace * 0.3 ? this.moved + dt : Math.max(0, this.moved - dt); if (this.moved > 0.3) { this.to('darts'); this.news.push('seen'); } else if (this.timer > (this.moults > 2 ? 2 : 1.6)) this.to('picks'); return; }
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
  /** Seconds that each part of a wave takes; the warning gets shorter. */ get lasts(): Record<Rolling['phase'], number> { return { lull: 3.6, swell: 2.5 - this.reached * 0.25, wave: 2.4 + this.reached * 0.4, turn: 1.2, back: 2.6 }; }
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
    this.kin.forEach((q, i) => { const late = (i % 5) * 0.12, roll = (p === 'swell' && this.timer > 1 + late) || p === 'wave' || (p === 'turn' && this.timer < 0.25 + late), tx = me.x + q.dx, tz = me.z + q.dz, far = Math.hypot(tx - q.x, tz - q.z), v = p === 'wave' ? 2.6 : p === 'lull' || p === 'swell' ? 0.7 : 0, step = roll && p !== 'wave' ? 0 : Math.min(far, this.pace * v * dt); q.act = damp(q.act, roll ? 1 : 0, 9, dt); if (far > 0.01 && step) { const nx = q.x + ((tx - q.x) / far) * step, nz = q.z + ((tz - q.z) / far) * step; if (S.free(nx, nz, q.length * 0.2)) { q.x = nx; q.z = nz; } } if (far > L * 9) { q.x = tx; q.z = tz; } q.speed = step / Math.max(dt, 1e-3); q.yaw += clamp(wrapAngle(this.way - q.yaw), -2 * dt, 2 * dt); q.pitch = roll && p === 'wave' ? q.pitch + q.speed / (q.length * 0.28) * dt : damp(wrapAngle(q.pitch), 0, 6, dt); q.y = S.height(q.x, q.z) + q.length * (0.14 + q.act * 0.1); q.phase += dt * (1 + 3 * (1 - q.act)); });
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
  /** Seconds of slow and of strong water. */ get slack(): number { return 4.6 - this.at * 0.08; } static readonly PULSE = 3;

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
      if (flat(k, q) < q.r) k.yaw += clamp(wrapAngle(this.way - k.yaw), -2 * dt, 2 * dt);
    });
  }
}
