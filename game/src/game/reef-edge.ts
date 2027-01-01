import { clamp, damp, fbm, lerp, rng, smooth, wrapAngle } from '../core/noise.ts';
import type { Bay, Build, Thicket } from './bay.ts';
import type { Stage } from './life.ts';
import { mode } from './mode.ts';
import type { Builder } from './tide.ts';
import { sink, type Fall } from './sky-fall.ts';

/**
 * The edge of a reef in South China, about 252 million years ago, as rules, with nothing drawn. One unit is a centimetre. That sponges built reefs there in the last clear, warm sea of the Permian is known. The
 * lanes that run down its face, the groves, and every number here are our guess.
 */
export const EDGE = 1200;
/** Only its teeth were ever found, so its length is a guess from relatives that are known whole. At full size it has to live through the day that ash fell. */
export const CUTTER_FULL = 150, PUP = 0, HALF = 1, NEARLY = 2, GREAT = 3;
export const CUTTER_STAGES: Stage[] = [{ name: 'Pup', length: 30, food: 15 }, { name: 'Half grown', length: 65, food: 9 }, { name: 'Nearly grown', length: 110, food: 20 }, { name: 'Full grown', length: 150, food: 40 }, { name: 'Full grown', length: 150, food: 0 }];

type P2 = { x: number; z: number }; type P3 = P2 & { y: number };
const TOP = -230, RUN = 640, DROP = 430, LEDGES = 4;
/** The middle lines of the lanes of sand that cut through the rim, every 400 cm or so, and how far inside one a place is, 0 to 1. */
export const lane = (x: number, z: number): number => { const u = (x + 46 * Math.sin(z / 150) + 1000) / 410, e = Math.abs(u - Math.round(u)) * 410; return smooth(74, 24, e); };
/** Where a place lies between the rim of the reef, 0, and the foot of the slope, 1. */
export const down = (x: number, z: number): number => (z - TOP - 46 * Math.sin(x / 170 + 0.4) - 22 * Math.sin(x / 63) - (fbm(x / 110 + 40, z / 110 + 40, 2, 9) - 0.5) * 70) / RUN;
/** A bright flat of sand, a wall in ledges with lanes of sand between its spurs, and a slope of mud at its foot. */
export function bed(x: number, z: number): number {
  const X = x + 20000, Z = z + 20000, t = down(x, z), c = clamp(t), q = (c + 0.06 * Math.sin(x / 130)) * LEDGES, f = Math.floor(q), step = clamp((f + smooth(0.3, 0.95, q - f)) / LEDGES), wall = smooth(-0.1, 0.06, t) * smooth(1.05, 0.85, t), cut = lane(x, z) * smooth(-0.3, 0.05, t) * smooth(0.95, 0.6, t), rough = wall * (1 - 0.85 * cut);
  return -DROP * lerp(c, step, 0.55 * rough) - cut * 58 - smooth(0, -0.5, t) * 12 - Math.max(0, t - 1) * 120 + (fbm(X / 76, Z / 76, 2, 13) - 0.5) * lerp(10, 30, rough) + (fbm(X / 16, Z / 16, 2, 23) - 0.5) * lerp(1.6, 6.5, rough) + (fbm(X / 4.2, Z / 4.2, 2, 33) - 0.5) * lerp(0.35, 1.4, rough);
}
/** The place on the wall at this height, straight down from x. */
export function ledge(x: number, y: number): number { let a = TOP - 110, b = a; while (b < TOP + RUN + 200 && bed(x, b) > y) { a = b; b += 14; } for (let i = 0; i < 5; i++) { const m = (a + b) / 2; if (bed(x, m) > y) a = m; else b = m; } return (a + b) / 2; }

/** The large shark with fin spines. Its length is ours; teeth and spines of this family are known from the time. */
export const CTENACANTH: Build = { length: 205, cruise: 46, stalk: 74, charge: 205, sight: 400, reach: 16, wind: 0.95, tries: 2, high: [40, 110], lurks: [3, 5] };
/** A full-grown one of its own kind. */
export const RIVAL: Build = { length: 150, cruise: 52, stalk: 82, charge: 215, sight: 340, reach: 14, wind: 0.85, tries: 2, high: [34, 90], lurks: [2.5, 4] };

// ---- Ammonoids -----------------------------------------------------------------------------------------------------------------------------------

/** One ammonoid. `yaw` is the way its opening looks. `drift` hangs there, `start` has seen you, `jet` shoots off shell first, `tired` has no jet left, `spun` was knocked round, `fall` sinks under its load of ash, and `lying` has reached the mud. */
export interface Coil extends P3 { yaw: number; size: number; state: 'drift' | 'start' | 'jet' | 'tired' | 'spun' | 'fall' | 'lying' | 'gone'; left: number; vx: number; vy: number; vz: number; turn: number; tilt: number; seed: number; /** The string it drifts in, or -1, and its place there. */ band: number; slot: number; /** The falling cloud that it belongs to. */ fall: Fall | null }
/** A long string of them, drifting along the edge of the reef. */
export interface Band { x: number; z: number; way: number; seed: number; y: number }
/** How near you have to come, seen from its opening, before it takes fright, and how far to each side it looks out. */
export const SEES = 105, LOOK = 0.95, JET = 185, STRING = 8, APART = 135, STRINGS = 2, SINGLES = 11, SPARE = 26;
/** How far from straight in front of its opening a bite still gets in under the shell. One that sinks is stunned and hangs half out of it. */
export const gape = (c?: Pick<Coil, 'state'>): number => (c?.state === 'fall' ? 0.45 : 0) + (mode.id === 'easy' ? 1.45 : mode.id === 'hard' ? 1.05 : 1.25);
/** How far round from its opening a place is, from 0 in front of it to π behind it. */
export const aside = (c: Pick<Coil, 'x' | 'z' | 'yaw'>, p: P2): number => Math.abs(wrapAngle(Math.atan2(p.x - c.x, p.z - c.z) - c.yaw));
export type Hit = 'clean' | 'bump';

/**
 * The ammonoids of the reef edge. Work on Helicoprion, a relative, suggests that such a row of teeth could pull the soft body of a cephalopod out of its shell if it was bitten head-on, and that hard shell slipped
 * out of the jaws. So here the side they are bitten from decides. That they fled shell first, by a jet of water, is borrowed from living nautilus and squid.
 */
export class Coils {
  readonly list: Coil[] = []; readonly bands: Band[] = []; private rand: () => number;
  /** Whether single ones turn up again. */ private lone = true; /** Ash is falling, and nobody floats any more. */ private raining = false;
  constructor(rand: () => number = Math.random) { this.rand = rand; for (let i = 0; i < STRINGS * STRING + SINGLES + SPARE; i++) this.list.push({ x: 0, y: -60, z: 0, yaw: 0, size: 9 + rand() * 4, state: 'gone', left: 0, vx: 0, vy: 0, vz: 0, turn: 0, tilt: 0, seed: rand() * 9, band: -1, slot: 0, fall: null }); }
  /** A single one, somewhere on the wall round here. */
  private put(c: Coil, me: P2, near: number, far: number, groves: readonly Thicket[]): void {
    for (let k = 0; k < 30; k++) { const a = this.rand() * 6.283, d = lerp(near, far, this.rand()), x = me.x + Math.cos(a) * d, z = me.z + Math.sin(a) * d, t = down(x, z); if (Math.hypot(x, z) > EDGE * 0.8 || t < -0.1 || t > 0.95 || groves.some((g) => Math.hypot(g.x - x, g.z - z) < g.r + 40) || this.list.some((o) => o !== c && o.state !== 'gone' && Math.hypot(o.x - x, o.z - z) < 90)) continue; Object.assign(c, { x, z, y: bed(x, z) + 42 + this.rand() * 40, yaw: this.rand() * 6.283, state: 'drift', left: 0, vx: 0, vy: 0, vz: 0, turn: (this.rand() < 0.5 ? -1 : 1) * (0.1 + this.rand() * 0.16), tilt: 0, band: -1 }); return; }
    c.state = 'gone'; c.left = 1;
  }
  /** Where the member of a string belongs: in a loose zigzag, each looking out to the other side than the one before. */
  private place(b: Band, slot: number, t: number): P3 & { yaw: number } { const x = b.x + b.way * (slot - (STRING - 1) / 2) * APART, side = slot % 2 ? 1 : -1, z = b.z + side * 16 + 34 * Math.sin(x / 190 + b.seed), y = Math.max(bed(x, z) + 46, b.y + 16 * Math.sin(x / 150 + b.seed * 2)) + 3 * Math.sin(t * 0.8 + slot * 2); return { x, y, z, yaw: (side > 0 ? 0 : Math.PI) + 0.45 * Math.sin(slot * 2.3 + b.seed) }; }
  private string(n: number, x: number, t: number): void { const b = this.bands[n]; b.x = clamp(x, -EDGE * 0.45, EDGE * 0.45); b.y = -35 - this.rand() * 120; b.z = ledge(b.x, b.y - 55) + 40; b.way = this.rand() < 0.5 ? -1 : 1; b.seed = this.rand() * 6; for (const c of this.list) if (c.band === n) Object.assign(c, this.place(b, c.slot, t), { state: 'drift', vx: 0, vy: 0, vz: 0, turn: 0, tilt: 0 }); }
  /** Single ones for a half-grown hunter, strings for a larger one. */
  gather(me: P2, strings: boolean, groves: readonly Thicket[], t = 0): void {
    this.bands.length = 0; for (const c of this.list) { c.state = 'gone'; c.left = 0; c.band = -1; } this.lone = !strings; this.raining = false; for (const c of this.list) c.fall = null; if (strings) this.thread(me, t); else this.list.slice(STRINGS * STRING, STRINGS * STRING + SINGLES).forEach((c, i) => this.put(c, me, i < 2 ? 130 : 200, i < 2 ? 190 : 520, groves));
  }
  /** From here on they come in strings. The single ones stay until nobody sees them go. */
  thread(me: P2, t: number): void { this.lone = false; for (let n = 0; n < STRINGS; n++) { this.bands.push({ x: 0, y: -80, z: 0, way: 1, seed: 0 }); for (let s = 0; s < STRING; s++) { const c = this.list[n * STRING + s]; c.band = n; c.slot = s; } this.string(n, me.x + (n ? -1 : 1) * 620, t); } }
  /** Ash weighs them down: from here on they only sink. Those that still float go first. */
  rain(): void { this.raining = true; this.lone = false; this.bands.length = 0; for (const c of this.list) { c.band = -1; if (c.state !== 'gone') { c.state = 'fall'; c.fall = null; c.vx = c.vz = 0; c.vy = -36 - this.rand() * 14; c.turn = (this.rand() < 0.5 ? -1 : 1) * 0.5; } } }
  /** One more comes down in this cloud, if there is one left for it. */
  drop(f: Fall, y: number): boolean { const c = this.list.find((o) => o.state === 'gone' && o.left <= 0) ?? this.list.filter((o) => o.state === 'lying').sort((a, b) => a.left - b.left)[0]; if (!c) return false; sink(c, f, y, this.rand); return true; }
  /** `me` is whoever swims here and can be seen. `seen` says whether a place is in the picture, so that nobody turns up there. */
  update(dt: number, t: number, me: (P3 & { length: number; speed: number }) | null, groves: readonly Thicket[], seen: (p: P3) => boolean = () => false): void {
    this.bands.forEach((b, n) => { b.x += b.way * 5 * dt; const own = this.list.filter((c) => c.band === n), left = own.filter((c) => c.state !== 'gone' && c.state !== 'tired').length; if (me && (left < 2 || Math.abs(b.x - me.x) > 1150) && own.every((c) => c.state === 'gone' || (!seen(c) && Math.hypot(c.x - me.x, c.z - me.z) > 320))) this.string(n, me.x + (me.x > 0 ? -1 : 1) * (560 + this.rand() * 120), t); });
    const first = STRINGS * STRING; for (const [i, c] of this.list.entries()) {
      if (c.state === 'gone') { c.left -= dt; if (i >= first && i < first + SINGLES && this.lone && me && c.left <= 0) this.put(c, me, 330, 620, groves); continue; } c.left -= dt; const far = me ? Math.hypot(c.x - me.x, c.z - me.z) : 1e9; if (this.raining) { if (c.state === 'lying') { c.tilt = damp(c.tilt, 1.45, 3, dt); if (c.left < 0 && !seen(c)) c.state = 'gone'; continue; } } else if (i >= first && me && !this.lone && far > 260 && !seen(c)) { c.state = 'gone'; continue; } if (!this.raining && i >= first && me && far > 720) { this.put(c, me, 330, 600, groves); continue; }
      const k = Math.exp(-1.5 * dt), d = me ? Math.hypot(far, c.y - me.y) : 1e9;
      switch (c.state) {
        case 'drift': {
          if (c.band >= 0) { const h = this.place(this.bands[c.band], c.slot, t); c.x = damp(c.x, h.x, 1.2, dt); c.y = damp(c.y, h.y, 1.2, dt); c.z = damp(c.z, h.z, 1.2, dt); c.yaw += clamp(wrapAngle(h.yaw - c.yaw), -0.8 * dt, 0.8 * dt); }
          else { c.yaw += c.turn * dt; c.y = damp(c.y, Math.max(bed(c.x, c.z) + 36, c.y + 5 * Math.sin(t * 0.6 + c.seed)), 0.8, dt); }
          // In a string only the single ones at the rim of the picture would ever get away in time, so they do not take fright.
          if (c.band < 0 && me && d < SEES && aside(c, me) < LOOK * mode.sight ** 0.5) { c.state = 'start'; c.left = 0.55 * mode.warn; } break;
        }
        case 'fall': c.yaw += c.turn * dt; c.tilt = damp(c.tilt, 0.35 + 0.25 * Math.sin(t * 1.1 + c.seed * 3), 2, dt); if (c.y < bed(c.x, c.z) + c.size * 0.75) { c.state = 'lying'; c.left = 9; c.vx = c.vy = c.vz = 0; } break;
        case 'start': if (me) c.yaw += clamp(wrapAngle(Math.atan2(me.x - c.x, me.z - c.z) - c.yaw), -2 * dt, 2 * dt); if (c.left <= 0) { c.state = 'jet'; c.left = 1.3; c.vx = -Math.sin(c.yaw) * JET; c.vz = -Math.cos(c.yaw) * JET; c.vy = 14; } break;
        case 'jet': c.vx *= k; c.vz *= k; c.vy *= k; if (c.left <= 0) { c.state = 'tired'; c.left = 5; } break;
        case 'spun': c.turn *= Math.exp(-1.9 * dt); c.yaw += c.turn * dt; c.vx *= k; c.vz *= k; c.vy *= k; c.tilt = damp(c.tilt, 0.5, 5, dt); if (c.left <= 0) { c.state = 'tired'; c.left = 3; } break;
        case 'tired': c.vx *= k; c.vz *= k; c.vy = c.vy * k - 1.5 * dt; c.tilt = damp(c.tilt, 0.12, 2, dt); if (this.raining && c.left < 2) { c.state = 'fall'; c.vy = -18; c.turn = 0.5; } else if (c.left <= 0) { c.state = 'drift'; c.turn = (c.turn < 0 ? -1 : 1) * (0.1 + 0.16 * this.rand()); if (c.band >= 0) c.turn = 0; } break;
      }
      if (c.state === 'drift') c.tilt = damp(c.tilt, 0, 1, dt); else { c.x += c.vx * dt; c.y = Math.max(bed(c.x, c.z) + c.size * 0.6, c.y + c.vy * dt); c.z += c.vz * dt; }
    }
  }
  /** The jaws close on it. `from` is where the body of the hunter is. A blow from behind knocks it round until its open side looks the way the hunter was going, as one that cannot stop is past it by then and has to turn round. */
  strike(c: Coil, from: P2): Hit {
    if (aside(c, from) < gape(c)) { c.state = 'gone'; c.left = 10 + this.rand() * 8; return 'clean'; }
    const back = Math.atan2(from.x - c.x, from.z - c.z), way = this.rand() < 0.5 ? -1 : 1, whole = wrapAngle(back + Math.PI - c.yaw) + way * 12.566; c.state = 'spun'; c.left = 1.5; c.turn = (whole * 1.9) / (1 - Math.exp(-1.9 * 1.5)); c.vx = -Math.sin(back) * 70; c.vz = -Math.cos(back) * 70; c.vy = 12; return 'bump';
  }
  get ready(): Coil[] { return this.list.filter((c) => c.state !== 'gone'); }
}

// ---- The bite in passing -------------------------------------------------------------------------------------------------------------------------

/** Seconds that the jaws stay open after the key, and until they can be used again. */
export const SNAP = 0.34, RELOAD = 0.55, CHAIN = 6.5, RICHEST = 3;
/** Whatever a bite can go for. */ export type Prey = P3 & { state: string; size: number };
/**
 * It never stops, so it feeds in passing. The key opens the jaws for a moment; whatever they meet decides the rest. Clean cuts that follow each other closely are worth more each time and carry it faster, and one
 * bump against hard shell ends the run.
 */
export class Saw {
  open = 0; wait = 0; /** Clean cuts in a row, and seconds left to go on. */ run = 0; left = 0; at: Prey | null = null; best = 0;
  press(target: Prey | null): boolean { if (this.wait > 0) return false; this.open = SNAP; this.wait = SNAP + RELOAD; this.at = target; return true; }
  /** How much faster it is for its run. */ get flow(): number { return 1 + 0.09 * Math.min(4, this.run); }
  update(dt: number): boolean { this.open = Math.max(0, this.open - dt); this.wait = Math.max(0, this.wait - dt); if (this.open <= 0) this.at = null; if (this.run && (this.left -= dt) <= 0) { const lost = this.run > 1; this.run = 0; return lost; } return false; }
  /** What the bite was worth. A half-grown one has no runs yet. */
  clean(chains: boolean, raining = false): number { this.open = 0; this.at = null; this.wait = 0.16; if (!chains) return 1; this.run++; this.best = Math.max(this.best, this.run); this.left = CHAIN; return raining ? (this.run > 1 ? 2.5 : 1.5) : Math.min(RICHEST, this.run); }
  bump(): void { this.open = 0; this.at = null; this.run = 0; this.wait = RELOAD; }
  reset(): void { this.open = this.wait = this.run = this.left = this.best = 0; this.at = null; }
}
/** The one that a bite would go for: ahead, near and best in line. */
export function mark<T extends P3 & { state: string }>(list: readonly T[], m: P3, yaw: number, far: number): T | null { let best: T | null = null, d = 1e9; for (const c of list) { if (c.state === 'gone' || c.state === 'lying') continue; const dx = c.x - m.x, dz = c.z - m.z, k = Math.hypot(dx, c.y - m.y, dz), a = Math.abs(wrapAngle(Math.atan2(dx, dz) - yaw)); if (k > far || a > 1.05) continue; const e = k * (1 + a); if (e < d) { d = e; best = c; } } return best; }
/** How far ahead of its snout a bite of an animal this long carries. */
export const reach = (length: number): number => length * 0.5 + 16;

// ---- The reef ------------------------------------------------------------------------------------------------------------------------------------

export interface Edge { colonies: Builder[]; bay: Bay; /** Groves of tall sponges: room enough for a slim swimmer, and none for the big ones. */ groves: Thicket[] }
/** Where a life begins: on the upper wall, with a grove beside it. */
export const START = { x: 0, z: ledge(0, -130) };
/** Sets out the reef: sand and low mounds on the crest, tubes, strings of beads and shelves down the wall, groves of tall sponges, and gardens of sea lilies on the ledges. */
export function layOut(seed = 252): Edge {
  const r = rng(seed), colonies: Builder[] = [], groves: Thicket[] = [], grid = new Map<string, Builder[]>(), cellOf = (v: number) => Math.floor(v / 70), add = (c: Builder) => { colonies.push(c); const k = `${cellOf(c.x)},${cellOf(c.z)}`; (grid.get(k) ?? grid.set(k, []).get(k)!).push(c); };
  const free = (x: number, z: number, q: number, gap: number): boolean => { const i = cellOf(x), j = cellOf(z); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (const c of grid.get(`${i + a},${j + b}`) ?? []) if (Math.hypot(c.x - x, c.z - z) < c.r + q + gap) return false; return true; }, clear = (x: number, z: number, q: number) => Math.hypot(x - START.x, z - START.z) > q + 60 && groves.every((g) => Math.hypot(g.x - x, g.z - z) > g.r + q + 12);
  const grove = (x: number, y: number) => { const z = ledge(x, y), R = 108 + r() * 26; if (Math.hypot(x - START.x, z - START.z) < R + 70 || groves.some((g) => Math.hypot(g.x - x, g.z - z) < g.r + R + 120)) return; const n = groves.length; groves.push({ x, z, r: R, top: 118, ways: 'wide' }); for (let i = 0, k = 0; i < 700 && k < 24; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * (R - 12), q = 10 + r() ** 1.3 * 8, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (!free(X, Z, q, 29)) continue; add({ x: X, z: Z, r: q, h: (100 + r() * 52) * lerp(0.86, 1.08, (q - 10) / 8), form: 'trunk', yaw: r() * 6.283, tone: r(), thicket: n }); k++; } };
  grove(190, -190); grove(-230, -140); for (let i = 0; i < 300 && groves.length < 15; i++) grove((r() - 0.5) * EDGE * 1.7, lerp(-330, -50, r()));
  const put = (x: number, z: number, form: string, q: number, tall: number, gap = 4): void => { if (Math.hypot(x, z) > EDGE || !clear(x, z, q) || !free(x, z, q, gap)) return; add({ x, z, r: q, h: q * tall, form, yaw: r() * 6.283, tone: r(), thicket: -1 }); };
  // Most of the smaller ones stand close round a bigger one of their own kind and colour, and other spots stay bare.
  const young = (): void => { const p = colonies[Math.floor(r() * colonies.length)]; if (p.thicket >= 0) return; const q = Math.max(6, p.r * (0.36 + r() * 0.42)), a = r() * 6.283, d = p.r + q + 0.5 + r() ** 2 * p.r * 0.8, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (Math.hypot(x, z) > EDGE || !clear(x, z, q) || !free(x, z, q, 0.4) || lane(x, z) > 0.55) return; add({ x, z, r: q, h: q * (p.h / p.r) * (0.85 + r() * 0.3), form: p.form, yaw: r() * 6.283, tone: clamp(p.tone + (r() - 0.5) * 0.12), thicket: -1 }); };
  for (let i = 0; i < 26000 && colonies.length < 3800; i++) {
    if (i > 620 && r() < 0.74) { young(); continue; } const x = (r() - 0.5) * EDGE * 1.9, z = TOP - 330 + r() * (RUN + 420), t = down(x, z), k = r(), big = i < 620 ? 1.6 : i < 3000 ? 1.1 : 0.75, s = r() ** 1.5; if (lane(x, z) > 0.45 && t > -0.35) continue;
    if (t < -0.1) { if (k < 0.5) put(x, z, 'mound', (10 + s * 20) * big, 0.55); else if (k < 0.72) put(x, z, 'beads', 8 + s * 9, 1.3); else if (k < 0.8) put(x, z, 'shelf', (14 + s * 12) * big, 0.7); }
    else if (t < 0.3) { if (k < 0.24) put(x, z, 'mound', (12 + s * 20) * big, 0.7); else if (k < 0.5) put(x, z, 'tubes', (11 + s * 15) * big, 1.5); else if (k < 0.7) put(x, z, 'beads', (9 + s * 12) * big, 1.45); else if (k < 0.88) put(x, z, 'shelf', (15 + s * 21) * big, 0.72); else put(x, z, 'lace', 9 + s * 12, 1.15, 2); }
    else if (t < 0.9) { if (k < 0.2) put(x, z, 'tubes', (11 + s * 17) * big, 1.6); else if (k < 0.4) put(x, z, 'shelf', (14 + s * 23) * big, 0.75); else if (k < 0.55) put(x, z, 'beads', (9 + s * 11) * big, 1.4); else if (k < 0.7) put(x, z, 'mound', (10 + s * 16) * big, 0.7); else if (k < 0.84) put(x, z, 'lily', 9 + s * 7, 3.6 + r(), 2); else put(x, z, 'lace', 10 + s * 13, 1.15, 2); }
    else if (k < 0.16) put(x, z, k < 0.09 ? 'mound' : 'lily', 8 + s * 7, k < 0.09 ? 0.6 : 3.4);
  }
  return { colonies, groves, bay: { thickets: groves, colonies: [] } };
}
/** Colonies that bend out of the way instead of stopping anybody. */
export const SOFT = new Set(['lily', 'lace']);
/** The round lumps that stand for a colony where somebody runs into it. */
export function solid(c: Builder): number[] {
  const y = bed(c.x, c.z), l: number[] = []; if (c.h < c.r * 1.05) { l.push(c.x, y + c.h * 0.35, c.z, Math.min(c.h * 0.62, c.r * 0.9)); for (let k = 0; k < 6; k++) l.push(c.x + Math.cos(k * 1.047) * c.r * 0.55, y + c.h * 0.36, c.z + Math.sin(k * 1.047) * c.r * 0.55, Math.min(c.h * 0.5, c.r * 0.42)); return l; }
  for (let h = c.r * 0.5; ; h += c.r * 0.8) { const top = Math.min(h, c.h - c.r * 0.7); l.push(c.x, y + top, c.z, c.r * (top < h ? 0.84 : 0.9)); if (top < h) return l; }
}
