import { clamp, damp } from '../core/noise.ts';
import { add, cross, dot, unit, type V3 } from '../world/footing.ts';
import { mode } from './mode.ts';
import type { Tail, Thicket } from './thicket.ts';

/** The other hunters and the harvestmen of the thicket, with nothing drawn. What they do here is our guess: no fossil shows it. One unit is a millimetre. */
const TAU = Math.PI * 2;
const turn = (from: number, to: number, most: number): number => { const d = Math.atan2(Math.sin(to - from), Math.cos(to - from)); return from + clamp(d, -most, most); };

/** A grown one of the player's own kind. It waits on a stem and drops on whoever walks below, as the player will do later. */
export interface Kin { stem: number; x: number; y: number; z: number; ahead: V3; up: V3; length: number; mood: 'wait' | 'aim' | 'drop' | 'run' | 'eat' | 'back' | 'held'; t: number; along: number; aim: { x: number; z: number }; prey: Tail | null; v: V3; peace: number }
export const KIN = { near: 13, high: 17, hit: 2.3, warn: 1.25, lock: 0.5 };
export class Perched {
  readonly list: Kin[] = []; private readonly T: Thicket; private readonly r: () => number;
  constructor(T: Thicket, r: () => number) { this.T = T; this.r = r; for (let i = 0; i < 3; i++) this.list.push({ stem: -1, x: 0, y: -99, z: 0, ahead: [0, -1, 0], up: [0, 0, 1], length: 3.9, mood: 'wait', t: 0, along: 0, aim: { x: 0, z: 0 }, prey: null, v: [0, 0, 0], peace: 6 }); }
  seat(k: Kin): void { const h = this.T.footing.stems.hold(k.stem, k.along), flat = add(k.up, h.way, -dot(k.up, h.way)); k.up = unit(flat); const p = add(h.middle, k.up, h.r + k.length * 0.185); [k.x, k.y, k.z] = p; k.ahead = [-h.way[0], -h.way[1], -h.way[2]]; }
  /** Whether the player could see it on that stem. */ private shown(i: number): boolean { const f = this.T.footing.stems.list[i].points[0]; return this.T.seen(f[0], f[1] + KIN.high, f[2], 6) || this.T.seen(f[0], f[1] + 6, f[2], 6); }
  /** Finds it a strong stem near here. It neither leaves nor arrives where the player could see it. */
  settle(k: Kin, near: number, far: number): void { const { T } = this, p = T.body.p; if (k.stem >= 0 && T.seen(k.x, k.y, k.z, k.length)) return; const S = T.footing.stems.list, fit = T.strongs.filter((i) => { const q = S[i].points[0], d = Math.hypot(q[0] - p[0], q[2] - p[2]); return d > near && d < far && !this.list.some((o) => o !== k && o.stem === i) && i !== T.stem && !this.shown(i); }); if (!fit.length) { k.stem = -1; k.y = -99; k.t = 2; return; } const i = fit[Math.floor(this.r() * fit.length)], a = this.r() * TAU; Object.assign(k, { stem: i, along: KIN.high, up: [Math.cos(a), 0, Math.sin(a)], mood: 'wait', t: 2 + this.r() * 3, prey: null, peace: 2 }); this.seat(k); }
  begin(): void { for (const k of this.list) k.stem = -1; for (const k of this.list) this.settle(k, 32, 110); }
  /** One of them takes a stem above a crowd of mites, as whoever comes to eat there is food as well. Not where the player could see it arrive. */
  watch(c: { x: number; z: number }): void { const { T } = this, p = T.body.p, S = T.footing.stems.list, k = this.list.filter((o) => o.mood === 'wait' || o.stem < 0).sort((a, b) => Math.hypot(b.x - p[0], b.z - p[2]) - Math.hypot(a.x - p[0], a.z - p[2]))[0]; if (!k || (k.stem >= 0 && (Math.hypot(k.x - p[0], k.z - p[2]) < 30 || T.seen(k.x, k.y, k.z, k.length)))) return; let best = -1, d = 11; for (const i of T.strongs) { const f = S[i].points[0], q = Math.hypot(f[0] - c.x, f[2] - c.z); if (q < d && i !== T.stem && Math.hypot(f[0] - p[0], f[2] - p[2]) > 18 && !this.shown(i) && !this.list.some((o) => o !== k && o.stem === i)) { d = q; best = i; } } if (best < 0) return; const a = this.r() * TAU; Object.assign(k, { stem: best, along: KIN.high, up: [Math.cos(a), 0, Math.sin(a)], mood: 'wait', t: 2 + this.r() * 3, prey: null, peace: 0 }); this.seat(k); }
  /** How much the player has to fear one of them, 0 to 1, and from where. */
  threat = 0; from: { x: number; z: number } = { x: 0, z: 0 }; /** Where one is about to come down, and how soon, 1 to 0. */ mark: { x: number; z: number; left: number } | null = null;
  update(dt: number, playing: boolean): void {
    const { T } = this, me = T.body.p, small = T.perils.kin, open = playing && T.life.alive && !T.calm && small && T.body.stem === null && !T.hidden && T.life.grace <= 0 && !T.catch; this.threat = 0; this.mark = null;
    for (const k of this.list) {
      if (T.owns(k)) continue; if (k.stem < 0) { if ((k.t -= dt) < 0) { k.t = 2; this.settle(k, 50, 110); } continue; } k.t -= dt; k.peace -= dt; const f = T.footing.stems.hold(k.stem, 0).middle, d = Math.hypot(me[0] - f[0], me[2] - f[2]), warn = KIN.warn * mode.warn;
      if (k.mood === 'wait') {
        if (Math.hypot(me[0] - k.x, me[2] - k.z) > 150 || T.stem === k.stem) this.settle(k, 45, 110); if (k.stem < 0) continue; /* It climbs out of the way of the water, and of whoever comes up its stem. */ k.along = damp(k.along, clamp(Math.max(T.level - f[1] + 9, T.stem === k.stem ? T.body.along + 9 : 0), KIN.high, T.footing.stems.list[k.stem].long - 3), 1.2, dt); if (T.level > f[1] + 1) k.t = Math.max(k.t, 2); const h = T.footing.stems.hold(k.stem, k.along), away = Math.atan2((open ? me[0] : k.x) - h.middle[0], (open ? me[2] : k.z) - h.middle[2]), now = Math.atan2(k.up[0], k.up[2]), a = turn(now, away, 1.6 * dt); k.up = [Math.sin(a), k.up[1], Math.cos(a)]; this.seat(k);
        if (open && d < KIN.near * mode.sight && T.loud && k.peace <= 0 && !this.list.some((o) => o.mood === 'aim' && !o.prey)) { k.mood = 'aim'; k.t = warn; k.prey = null; T.news.push('watched'); } else if (k.t <= 0) { k.t = 1.5 + this.r() * 3; const t = T.tails.find((q) => q.mood === 'graze' && Math.hypot(q.x - f[0], q.z - f[2]) < 11); if (t && k.peace <= 0 && this.r() < 0.4) { k.mood = 'aim'; k.t = 1; k.prey = t; } }
      } else if (k.mood === 'aim') {
        const at = k.prey ?? { x: me[0], z: me[2], mood: open ? 'graze' : 'gone' }; if (at.mood !== 'graze' || Math.hypot(at.x - f[0], at.z - f[2]) > 21) { k.mood = 'wait'; k.t = 3; k.peace = 2; continue; } if (k.prey || k.t > KIN.lock * Math.min(1, mode.warn * 1.1)) k.aim = { x: at.x, z: at.z };
        if (!k.prey) { this.threat = 0.7; this.from = f && { x: k.x, z: k.z }; this.mark = { ...k.aim, left: clamp(k.t / warn) }; } if (k.t <= 0) { const fall = Math.max(4, k.y - T.floor(k.aim.x, k.aim.z)), s = fall / 60; k.v = [(k.aim.x - k.x) / s, -60, (k.aim.z - k.z) / s]; k.mood = 'drop'; }
      } else if (k.mood === 'drop') {
        if (!k.prey) { this.threat = 1; this.from = k.aim; this.mark = { ...k.aim, left: 0 }; } k.x += k.v[0] * dt; k.y += k.v[1] * dt; k.z += k.v[2] * dt; k.up = unit([k.up[0] * 0.8, k.up[1] * 0.8 + 0.2, k.up[2] * 0.8]); const y = T.floor(k.x, k.z) + k.length * 0.185; if (k.y > y) continue; k.y = y; k.up = [0, 1, 0]; k.ahead = unit([k.v[0] || 0.1, 0, k.v[2]]);
        if (k.prey) { const t = k.prey; if (t.mood === 'graze' && Math.hypot(t.x - k.x, t.z - k.z) < 2.6) { t.mood = 'held'; k.mood = 'eat'; k.t = 4; T.news.push('kinfeast'); } else { k.mood = 'back'; } continue; }
        T.news.push('pounced'); if (open && Math.hypot(me[0] - k.x, me[2] - k.z) < KIN.hit) this.bite(k); else { k.mood = 'run'; k.t = 2.2; }
      } else if (k.mood === 'run') { if (!open || k.t <= 0) { k.mood = 'back'; T.news.push('kinleft'); continue; } this.threat = 0.8; this.from = k; this.walk(k, me[0], me[2], 7.6, dt); if (Math.hypot(me[0] - k.x, me[2] - k.z) < 1.9) this.bite(k); }
      else if (k.mood === 'eat') { if (k.prey) { k.prey.x = k.x + k.ahead[0] * k.length * 0.5; k.prey.z = k.z + k.ahead[2] * k.length * 0.5; k.prey.y = k.y; } if (k.t <= 0) { if (k.prey) { k.prey.mood = 'gone'; k.prey.t = 5; k.prey = null; } k.mood = 'back'; } }
      else { // back up its stem
        const q = Math.hypot(k.x - f[0], k.z - f[2]), r = T.footing.stems.list[k.stem].radii[0]; if (q > r + k.length * 0.4 && k.up[1] > 0.6) { this.walk(k, f[0], f[2], 9, dt); k.along = 0; } else { if (k.along <= 0) { k.along = 1; k.up = unit([k.x - f[0], 0, k.z - f[2]]); } k.along += 11 * dt; this.seat(k); k.ahead = [-k.ahead[0], -k.ahead[1], -k.ahead[2]]; if (k.along >= KIN.high) { k.mood = 'wait'; k.t = 3; k.peace = 9 * mode.peace; } }
      }
    }
  }
  private walk(k: Kin, x: number, z: number, speed: number, dt: number): void { const a = turn(Math.atan2(k.ahead[0], k.ahead[2]), Math.atan2(x - k.x, z - k.z), 5 * dt); k.ahead = [Math.sin(a), 0, Math.cos(a)]; k.up = [0, 1, 0]; k.x += k.ahead[0] * speed * dt; k.z += k.ahead[2] * speed * dt; k.y = damp(k.y, this.T.floor(k.x, k.z) + k.length * 0.185, 14, dt); }
  private bite(k: Kin): void { const { T } = this, b = T.life.bite(); if (b === 'safe') return; T.news.push(b === 'dead' ? 'deadkin' : 'hurtkin'); k.mood = b === 'dead' ? 'eat' : 'back'; k.t = 4; k.prey = null; for (const o of this.list) o.peace = Math.max(o.peace, 14 * mode.peace); }
}

/** A young harvestman on a stem. It feels steps on its own plant, but not on another. */
export interface Reaper { x: number; y: number; z: number; length: number; mood: 'graze' | 'fall' | 'run' | 'held' | 'gone'; t: number; stem: number; along: number; home: number; go: number; up: V3; ahead: V3; yaw: number; speed: number; alarm: number; /** The stem of another plant close by. */ beside: number }
/** What the player is holding on to in the air: how far the two have rolled, and what has been done about it. */
export interface Grip { on: Reaper; roll: number; done: '' | 'top' | 'under'; t: number; side: V3 }
/** How fast two of them sink, held up by long legs, how fast they roll over, and how far from upright still counts as on top. */
export const SINK = 13.5, ROLL = TAU / 1.15, UPPER = (): number => 1.05 * (0.55 + 0.45 * mode.warn);
export class Reapers {
  readonly list: Reaper[] = []; private readonly T: Thicket; private readonly r: () => number; private sites: { stem: number; along: number; beside: number }[] | null = null;
  constructor(T: Thicket, r: () => number) { this.T = T; this.r = r; for (let i = 0; i < 5; i++) this.list.push({ x: 0, y: -99, z: 0, length: 1.9 + 0.5 * r(), mood: 'gone', t: 0, stem: -1, along: 0, home: 0, go: 0, up: [1, 0, 0], ahead: [0, 1, 0], yaw: 0, speed: 0, alarm: 0, beside: -1 }); }
  /** Places on a stem with a stem of another plant close beside them, high enough for a fall. */
  private survey(): { stem: number; along: number; beside: number }[] {
    if (this.sites) return this.sites; const { T } = this, F = T.footing.stems, out: { stem: number; along: number; beside: number }[] = []; F.list.forEach((s, i) => { if (s.lies || s.radii[0] < 0.6) return; for (let a = 2; a < s.long - 3; a += 6) { const h = F.hold(i, a), up = h.middle[1] - T.floor(h.middle[0], h.middle[2]); if (up < 17 || up > 27 || Math.hypot(h.middle[0], h.middle[2]) > 600 || Math.abs(h.way[1]) < 0.5) continue; const n = F.near(h.middle, 13, (o) => !o.lies && o.radii[0] > 0.55 && T.plantOf(F.list.indexOf(o as typeof F.list[number])) !== T.plantOf(i)); if (n && n.gap > 3.5) out.push({ stem: i, along: a, beside: n.stem }); } }); return (this.sites = out);
  }
  begin(): void { for (const h of this.list) h.mood = 'gone'; for (const h of this.list) this.settle(h, 16, 90); }
  /** Those that are far off come nearer, out of sight, once the player is after them. */ closer(): void { const p = this.T.body.p; for (const h of this.list) if (h.mood === 'gone' || (h.mood === 'graze' && Math.hypot(h.x - p[0], h.z - p[2]) > 90 && !this.T.seen(h.x, h.y, h.z, h.length * 2))) { h.mood = 'gone'; this.settle(h, 30, 90); } }
  settle(h: Reaper, near: number, far: number): void {
    const { T } = this, p = T.body.p, F = T.footing.stems; let best = null, score = 1e9; const all = this.survey(); for (let k = 0; k < all.length; k++) { const s = all[k], q = F.list[s.stem].points[0], d = Math.hypot(q[0] - p[0], q[2] - p[2]); if (d < near || d > far * 2.5 || T.seen(q[0], q[1] + s.along, q[2], h.length * 2) || this.list.some((o) => o !== h && o.mood !== 'gone' && Math.hypot(o.x - q[0], o.z - q[2]) < 14)) continue; const v = Math.abs(d - (near + far) / 2 + (this.r() - 0.5) * (far - near)); if (v < score) { score = v; best = s; } }
    if (!best) { h.mood = 'gone'; h.t = 2; return; } /* On the side that faces the stem beside it: whoever climbs that one could not reach across otherwise. */ const S = this.T.footing.stems, at = S.hold(best.stem, best.along).middle, by = S.near(at, 20, (o) => o === S.list[best.beside])?.middle ?? at, a = Math.atan2(by[2] - at[2], by[0] - at[0]) + (this.r() - 0.5) * 1.8; Object.assign(h, { stem: best.stem, along: best.along, home: best.along, go: best.along, beside: best.beside, up: [Math.cos(a), 0, Math.sin(a)], mood: 'graze', t: 2, alarm: 0, speed: 0 }); this.seat(h);
  }
  private seat(h: Reaper): void { const o = this.T.footing.stems.hold(h.stem, h.along); h.up = unit(add(h.up, o.way, -dot(h.up, o.way))); [h.x, h.y, h.z] = add(o.middle, h.up, o.r + h.length * 0.55); h.ahead = h.go >= h.along ? o.way : [-o.way[0], -o.way[1], -o.way[2]]; }
  update(dt: number): void {
    const { T } = this, p = T.body.p, b = T.body; for (const h of this.list) {
      if (h.mood === 'held' || T.drives(h, dt)) continue; h.t -= dt; if (h.mood === 'gone') { if (h.t <= 0) this.settle(h, 45, 100); continue; } const d = Math.hypot(h.x - p[0], h.z - p[2]);
      if (h.mood === 'graze') {
        if (d > 230) { this.settle(h, 60, 110); continue; } const near = b.stem !== null && T.plantOf(b.stem) === T.plantOf(h.stem) && d < 26; h.alarm = clamp(h.alarm + (near && b.pace > 0.8 ? (b.pace / T.life.length / 3.2) * 0.75 * mode.sight : -0.45) * dt); if (h.alarm >= 1) { h.mood = 'fall'; T.news.push('startled'); continue; }
        if (h.t <= 0) { h.t = 3 + this.r() * 5; h.go = clamp(h.home + (this.r() - 0.5) * 12, 1, T.footing.stems.list[h.stem].long - 1); } const v = h.alarm > 0.3 ? 0 : clamp((h.go - h.along) * 1.5, -3, 3); h.speed = damp(h.speed, v, 5, dt); h.along += h.speed * dt; const q = T.footing.stems.hold(h.beside, 0).middle; void q; this.seat(h);
      } else if (h.mood === 'fall') { h.y -= 24 * dt; h.up = unit([h.up[0] * 0.9, h.up[1] * 0.9 + 0.1, h.up[2] * 0.9]); const y = T.floor(h.x, h.z) + h.length * 0.55; if (h.y <= y) { h.y = y; this.flee(h); } }
      else { const s = 24; const off = !T.seen(h.x, h.y, h.z, h.length * 2); if (T.level > T.lowest + 3 && off) { this.settle(h, 50, 110); continue; } h.x += Math.sin(h.yaw) * s * dt; h.z += Math.cos(h.yaw) * s * dt; h.speed = s; h.y = damp(h.y, T.floor(h.x, h.z) + h.length * 0.55, 14, dt); h.up = [0, 1, 0]; h.ahead = [Math.sin(h.yaw), 0, Math.cos(h.yaw)]; if (h.t <= 0) { if (d > 34 && off) this.settle(h, 50, 110); else h.t = 0.3; } }
    }
  }
  flee(h: Reaper): void { const p = this.T.body.p; h.mood = 'run'; h.t = 2.4; h.yaw = Math.atan2(h.x - p[0] || 0.1, h.z - p[2]) + (this.r() - 0.5); }
  /** The one that the player looks at and can leap to. */
  sight(look: V3): Reaper | null { const { T } = this; if (T.life.stage !== 2) return null; const p = T.body.p, l = unit(look); let best = null, score = 0.5; for (const h of this.list) { if (h.mood !== 'graze') continue; const to: V3 = [h.x - p[0], h.y - p[1], h.z - p[2]], d = Math.hypot(...to); if (d > 19 || d < 1.5) continue; const flat = Math.hypot(l[0], l[2]) || 1, c = (to[0] * l[0] + to[2] * l[2]) / (flat * (Math.hypot(to[0], to[2]) || 1)), v = c - d * 0.01; if (v > score) { score = v; best = h; } } return best; }
  /** The nearest one that hangs on a stem. */ nearest(): Reaper | null { const p = this.T.body.p; let best = null, d = 1e9; for (const h of this.list) if (h.mood === 'graze') { const k = Math.hypot(h.x - p[0], h.z - p[2]); if (k < d) { d = k; best = h; } } return best; }
}

/** The nameless giant. Stems are its web as well: it comes to the foot of a plant on which somebody moves, listens, and rears up at the next step. */
export interface Giant { x: number; y: number; z: number; yaw: number; length: number; speed: number; mood: 'roam' | 'come' | 'listen' | 'lunge' | 'down' | 'eat'; t: number; to: { x: number; z: number }; peace: number; noise: number; /** How far up the stem it has climbed. */ climb: number; stem: number; up: V3; /** How far it is down a hole, 0 to 1. */ sunk: number }
export const GIANT = { reach: 30, listens: 4.2, feels: 80 };
export class Stalking {
  readonly it: Giant; private readonly T: Thicket; private readonly r: () => number;
  constructor(T: Thicket, r: () => number) { this.T = T; this.r = r; this.it = { x: 300, y: 0, z: 300, yaw: 0, length: 14.5, speed: 0, mood: 'roam', t: 0, to: { x: 0, z: 0 }, peace: 16, noise: 0, climb: 0, stem: -1, up: [1, 0, 0], sunk: 0 }; }
  begin(): void { const p = this.T.body.p, q = this.T.unseen(95, 115, 14.5) ?? { x: p[0] + 170, z: p[2] }; Object.assign(this.it, { ...q, mood: 'roam', t: 0, peace: 16 * mode.peace, noise: 0, climb: 0, speed: 0, sunk: 0 }); this.it.to = { x: this.it.x, z: this.it.z }; this.it.y = this.T.floor(this.it.x, this.it.z); }
  get active(): boolean { return this.T.perils.giant; }
  get threat(): number { const m = this.it.mood; return m === 'lunge' ? 1 : m === 'listen' ? 0.75 : m === 'come' ? 0.6 : 0; }
  /** Whether it listens for steps now. */ get listening(): boolean { return this.it.mood === 'come' || this.it.mood === 'listen'; }
  update(dt: number, playing: boolean): void {
    const { T, it: g } = this, p = T.body.p, b = T.body, d = Math.hypot(p[0] - g.x, p[2] - g.z); g.t -= dt; g.peace -= dt; const open = playing && T.life.alive && !T.calm && !T.hidden && this.active && T.life.grace <= 0 && T.level < T.lowest + 2, moves = b.pace > 0.9 || b.loose; let go = g.to, fast = 9;
    if (g.mood === 'roam') { g.climb = 0; if (open && g.peace <= 0 && T.threat < 0.5 && d < GIANT.feels * mode.sight) { g.noise = clamp(g.noise + (moves ? dt / 1.6 : -dt / 4)); if (g.noise >= 1 && !T.catch && !T.grip) { g.mood = 'come'; g.t = 14; T.news.push('stalked'); } } if (d > 200) this.begin(); if (Math.hypot(g.to.x - g.x, g.to.z - g.z) < 9 || g.t < -9) { g.t = 0; for (let k = 0; k < 14; k++) { const a = this.r() * TAU, q = 40 + this.r() * 60, x = p[0] + Math.cos(a) * q, z = p[2] + Math.sin(a) * q; if (T.floor(x, z) > T.level && T.room(x, z, 3)) { g.to = { x, z }; break; } } go = g.to; } }
    else if (g.mood === 'eat') { g.speed = 0; if (g.t <= 0) g.mood = 'down'; return; }
    else if (g.mood === 'come' || g.mood === 'listen') {
      if (!open || g.t <= -8 || d > 130) { this.leave(); return; } g.stem = b.stem ?? -1; const f = b.stem !== null ? T.footAt(b.stem, g) : p; go = { x: f[0], z: f[2] }; fast = 12.5; const q = Math.hypot(go.x - g.x, go.z - g.z);
      if (b.stem === null) { if (g.mood === 'listen') g.mood = 'come'; if (q < g.length * 0.62) { if (!T.catch || true) this.strike(); return; } }
      else if (g.mood === 'come' && q < g.length * 0.55) { g.mood = 'listen'; g.t = GIANT.listens; g.noise = 0; T.news.push('listens'); }
      if (g.mood === 'listen') { g.speed = damp(g.speed, 0, 6, dt); g.yaw = turn(g.yaw, Math.atan2(go.x - g.x, go.z - g.z), 3 * dt); g.y = damp(g.y, T.floor(g.x, g.z), 10, dt); if (q > g.length) { g.mood = 'come'; g.t = 8; return; } g.noise += moves ? dt : -dt * 0.5; g.noise = Math.max(0, g.noise); if (g.noise > 0.32 * mode.warn) { g.mood = 'lunge'; g.t = 0.95 * mode.warn; g.up = unit([g.x - f[0], 0, g.z - f[2]]); T.news.push('lunges'); } else if (g.t <= 0) { T.news.push('passed'); this.leave(); } return; }
    } else if (g.mood === 'lunge') { g.climb = clamp(g.climb + dt / (0.95 * mode.warn)); if (g.t <= 0) { const same = b.stem !== null && T.plantOf(b.stem) === (g.stem >= 0 ? T.plantOf(g.stem) : -2); if (open && same && T.high < GIANT.reach) this.strike(); else { T.news.push('dodged'); g.mood = 'down'; } } return; }
    else if (g.mood === 'down') { g.climb = clamp(g.climb - dt / 0.9); if (g.climb <= 0) this.leave(); return; }
    const half = g.length * 0.4, want = Math.atan2(go.x - g.x, go.z - g.z); let way = want, best = -1e9; for (let k = -5; k <= 5; k++) { const a = want + k * 0.32; let room = 22; for (const q of [half, half + 5, half + 12]) if (!T.room(g.x + Math.sin(a) * q, g.z + Math.cos(a) * q, 1.6)) { room = q; break; } const s = room * 0.09 - Math.abs(k) * 0.26 - Math.abs(Math.atan2(Math.sin(a - g.yaw), Math.cos(a - g.yaw))) * 0.2; if (s > best) { best = s; way = a; } }
    g.yaw = turn(g.yaw, way, 2.4 * dt); g.speed = damp(g.speed, fast * clamp(1.1 - Math.abs(Math.atan2(Math.sin(way - g.yaw), Math.cos(way - g.yaw))) * 0.5, 0.25, 1), 3, dt); g.x += Math.sin(g.yaw) * g.speed * dt; g.z += Math.cos(g.yaw) * g.speed * dt; g.y = damp(g.y, T.floor(g.x, g.z), 10, dt);
  }
  private leave(): void { const g = this.it, p = this.T.body.p, a = Math.atan2(g.x - p[0], g.z - p[2]); g.mood = 'roam'; g.peace = 26 * mode.peace; g.noise = g.climb = 0; g.t = 0; g.to = { x: g.x + Math.sin(a) * 70, z: g.z + Math.cos(a) * 70 }; }
  private strike(): void { const { T, it: g } = this, b = T.life.bite(); if (b === 'safe') { g.mood = 'down'; return; } T.news.push(b === 'dead' ? 'deadgiant' : 'hurtgiant'); if (T.body.stem !== null) T.body.leap([0, 4, 0]); g.mood = b === 'dead' ? 'eat' : 'down'; g.t = 5; g.peace = 30 * mode.peace; }
}
export const roll = (v: V3, side: V3, a: number): V3 => { const w = cross(side, v), c = Math.cos(a), s = Math.sin(a); return [v[0] * c + w[0] * s, v[1] * c + w[1] * s, v[2] * c + w[2] * s]; };
