import * as THREE from 'three/webgpu';
import { clamp, damp } from '../core/noise.ts';
import { ambonychiaFlock, carneyellaFlock, CLAM, graptoliteFlock } from '../creature/settlers.ts';
import type { Flock } from '../creature/kit.ts';
import type { Local } from './community.ts';
import type { News, Visitor } from './residents.ts';
import type { Storm } from './storm.ts';

/** A clam tied to a branch: where its foot is, and whether something small grows on its side. */
export interface Held { x: number; y: number; z: number; yaw: number; size: number; guest: number }
/** A small disc grown onto an empty shell. */
export interface Stuck { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; size: number }
/** A living shell that carries a disc about on its back. */
export interface Bearer { x: number; z: number; yaw: number; size: number; act: number; hop: number; high: number; deep: number }
/** How a living shell sits in the middle of a hop: how far it is off the mud, and how far it tips. It leaves the mud and comes back to it without a jolt. */
export const leap = (s: { hop: number; high: number }): { up: number; tip: number } => { const k = Math.sin(Math.min(1, s.hop) * Math.PI) * s.high; return { up: k * 1.1, tip: k * 0.3 }; };
interface Swarm { x: number; z: number; high: number; met: boolean; phase: number; list: { x: number; y: number; z: number; vx: number; vz: number; size: number; yaw: number; spin: number }[] }
export const DISC = 1.4;
const NEAR = 14, LOOSE = 8, RIDERS = 3;

/** Keeps the same few places for whatever is nearest, so that nothing changes its look while it is in sight. */
function choose<T extends { x: number; z: number }>(all: T[], slots: (T | null)[], x: number, z: number, far: number): void {
  const want = new Set(all.filter((o) => Math.abs(o.x - x) < far && Math.abs(o.z - z) < far).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, slots.length));
  for (let i = 0; i < slots.length; i++) if (slots[i] && want.has(slots[i]!)) want.delete(slots[i]!); else slots[i] = null;
  for (const o of want) { const i = slots.indexOf(null); if (i < 0) break; slots[i] = o; }
}

/** Ambonychia, Carneyella and the drifting graptolites. The first two never move, except that a disc may ride on a living shell. */
export class Settlers {
  readonly root = new THREE.Group(); readonly swarms: Swarm[] = []; readonly clams: (Held | null)[] = Array(NEAR).fill(null); readonly discs: (Stuck | null)[] = Array(LOOSE).fill(null);
  /** How far each clam and each disc has opened, 0 to 1, and how long it stays shut. */
  readonly open = new Map<object, { act: number; wait: number }>();
  private held: Held[]; private stuck: Stuck[]; private storm: Storm; private rand: () => number; private floor: (x: number, z: number) => number;
  private flocks: { clam: Flock; disc: Flock; colony: Flock }; private found = new Set<object>(); private ticks = 0; private time = 0; private started = false;

  constructor(held: Held[], stuck: Stuck[], floor: (x: number, z: number) => number, storm: Storm, density: number, rand: () => number) {
    this.held = held; this.stuck = stuck; this.floor = floor; this.storm = storm; this.rand = rand; const fine = density >= 1 ? 1 : 0.6, n = density >= 1 ? 16 : 10;
    for (let i = 0; i < 3; i++) this.swarms.push({ x: 0, z: 0, high: 10, met: false, phase: rand() * 9, list: Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, vx: 0, vz: 0, size: 0.8 + rand() * 0.5, yaw: rand() * 6.28, spin: (rand() - 0.5) * 0.5 })) });
    this.flocks = { clam: ambonychiaFlock(NEAR, fine), disc: carneyellaFlock(RIDERS + NEAR + LOOSE, fine), colony: graptoliteFlock(n * 3, fine * 0.8) }; for (const f of Object.values(this.flocks)) this.root.add(f.mesh);
    for (const [i, f] of [[NEAR, this.flocks.clam], [RIDERS + NEAR + LOOSE, this.flocks.disc]] as [number, Flock][]) for (let k = 0; k < i; k++) f.set(k, { x: 0, y: -999, z: 0 }, 0, 0, 0, 0, 0);
  }

  /** Lets a cloud of colonies drift in from ahead. */
  private swarm(s: Swarm, me: Visitor, near: number, far: number): void {
    const a = me.yaw + (this.started ? (this.rand() - 0.5) * 2.6 : this.rand() * 6.28), d = near + this.rand() * (far - near); Object.assign(s, { x: me.x + Math.sin(a) * d, z: me.z + Math.cos(a) * d, high: 5 + me.length * (0.2 + this.rand() * 0.5), met: false });
    // Closer together in the middle.
    for (const c of s.list) { const q = this.rand() * 6.28, r = (4 + me.length * 0.35) * this.rand() ** 0.7; Object.assign(c, { x: Math.cos(q) * r, z: Math.sin(q) * r, y: (this.rand() - 0.5) * (5 + me.length * 0.25), vx: 0, vz: 0 }); }
  }
  gather(me: Visitor): void { this.started = false; this.ticks = 0; this.swarms.forEach((s, i) => this.swarm(s, me, 18 + me.length * (i ? 2.5 : 1), 30 + me.length * (i ? 4 : 1.6))); this.started = true; }

  private state(o: object): { act: number; wait: number } { let s = this.open.get(o); if (!s) this.open.set(o, s = { act: 1, wait: 0 }); return s; }
  /** Opens slowly, and shuts at once when something comes close or the sea stirs. Returns true at the moment it shuts for the player. */
  private mind(dt: number, o: object, d: number, me: Visitor, alive: boolean, shy: number): boolean {
    const s = this.state(o), close = alive && (d < shy || (d < shy * 2 + me.length * 0.06 && me.speed > 2)), was = s.wait <= 0 && s.act > 0.5; if (close || this.storm.push > 0.25) s.wait = 4 + this.rand() * 2; else s.wait -= dt;
    s.act = s.wait > 0 ? damp(s.act, 0, 11, dt) : damp(s.act, 0.88 + 0.1 * Math.sin(this.time * 0.6), 0.8, dt); return close && was;
  }

  update(dt: number, me: Visitor, bearers: Bearer[], alive: boolean, gap: (x: number, z: number) => { d: number }, sees: (x: number, y: number, z: number) => boolean, locals: Local[], tell: (kind: News, at: { x: number; z: number }) => void): void {
    const F = this.flocks, far = 80 + me.length * 5; this.time += dt; if (!this.started) this.gather(me);
    if (this.ticks++ % 20 === 0) { choose(this.held, this.clams, me.x, me.z, far); choose(this.stuck, this.discs, me.x, me.z, far); for (const o of this.open.keys()) if (Math.abs((o as Held).x - me.x) > far * 2 || Math.abs((o as Held).z - me.z) > far * 2) this.open.delete(o); }
    const spot = (o: object, x: number, y: number, z: number, guest = false) => { if (!alive || this.found.has(o) || Math.hypot(x - me.x, z - me.z) > 12 + me.length * 0.7 || !sees(x, y, z)) return; this.found.add(o); tell('button', { x, z }); if (guest) tell('guest', { x, z }); };
    this.clams.forEach((c, i) => {
      if (!c) { F.clam.set(i, { x: 0, y: -999, z: 0 }, 0, 0, 0, 0, 0); F.disc.set(RIDERS + i, { x: 0, y: -999, z: 0 }, 0, 0, 0, 0, 0); return; }
      if (this.mind(dt, c, gap(c.x, c.z).d, me, alive, 3)) tell('shut', c); const a = this.state(c).act, S = c.size, y = c.y + S * 0.5; F.clam.set(i, c, S, c.yaw, 0, 0, 0, a); locals.push({ id: 'ambonychia', x: c.x, y, z: c.z, length: S * 0.7 });
      if (!c.guest) { F.disc.set(RIDERS + i, { x: 0, y: -999, z: 0 }, 0, 0, 0, 0, 0); return; }
      // Flat against the side of the clam, and out and in with it.
      const s = c.guest > 0 ? 1 : -1, w = s * S * (CLAM.thick * 0.95 + a * 0.075), m = CLAM.middle, x = c.x + Math.cos(c.yaw) * w + Math.sin(c.yaw) * m.z * S, z = c.z - Math.sin(c.yaw) * w + Math.cos(c.yaw) * m.z * S, h = c.y + m.y * S;
      F.disc.set(RIDERS + i, { x, y: h, z }, DISC * 0.95, c.yaw, 0, 0, 0, a, 0, -s * Math.PI / 2); locals.push({ id: 'carneyella', x, y: h, z, length: DISC }); spot(c, x, h, z, true);
    });
    this.discs.forEach((c, i) => {
      const n = RIDERS + NEAR + i; if (!c) { F.disc.set(n, { x: 0, y: -999, z: 0 }, 0, 0, 0, 0, 0); return; }
      this.mind(dt, c, gap(c.x, c.z).d, me, alive, 0.8); F.disc.set(n, c, c.size, c.yaw, c.pitch, 0, 0, this.state(c).act, 0, c.roll); locals.push({ id: 'carneyella', x: c.x, y: c.y, z: c.z, length: c.size }); spot(c, c.x, c.y, c.z);
    });
    for (let i = 0; i < RIDERS; i++) {
      const b = bearers[i]; if (!b) { F.disc.set(i, { x: 0, y: -999, z: 0 }, 0, 0, 0, 0, 0); continue; }
      // On the upper half of the shell, which swings up as the shell opens.
      const S = b.size, air = leap(b), t = 0.75 * b.act + air.tip, up = 0.205, on = 0.36, y = Math.cos(t) * up + Math.sin(t) * on, f = Math.cos(t) * on - Math.sin(t) * up - 0.38, yaw = b.yaw, x = b.x + Math.sin(yaw) * f * S, z = b.z + Math.cos(yaw) * f * S, h = this.floor(b.x, b.z) + (y + 0.02 - b.deep * 0.3) * S + air.up;
      this.mind(dt, b, gap(b.x, b.z).d, me, alive, 0.8); F.disc.set(i, { x, y: h, z }, DISC * 0.85, yaw, t, 0, 0, b.act > 0.3 ? this.state(b).act : 0); if (b.deep < 0.5) { locals.push({ id: 'carneyella', x, y: h, z, length: DISC }); spot(b, x, h, z); }
    }
    this.drift(dt, me, alive, far, sees, locals, tell);
  }

  private drift(dt: number, me: Visitor, alive: boolean, far: number, sees: (x: number, y: number, z: number) => boolean, locals: Local[], tell: (kind: News, at: { x: number; z: number }) => void): void {
    const push = this.storm.push, v = 1.1, reach = 3 + me.length * 0.35; let k = 0;
    for (const s of this.swarms) {
      if (Math.hypot(s.x - me.x, s.z - me.z) > far * 1.5) this.swarm(s, me, far * 0.8, far * 1.2); s.phase += dt; s.x += (v * 0.8 + this.storm.x * push * 16) * dt; s.z += (v * 0.5 + this.storm.z * push * 16) * dt;
      const base = this.floor(s.x, s.z) + s.high, d = Math.hypot(s.x - me.x, s.z - me.z); if (alive && !s.met && d < 14 + me.length * 0.9 && sees(s.x, base, s.z)) { s.met = true; tell('drift', s); } let best = 1e9, at = s.list[0];
      for (const c of s.list) {
        // Light as they are, they swirl aside in the water that a passing animal pushes along.
        const x = s.x + c.x, z = s.z + c.z, dx = x - me.x, dz = z - me.z, l = Math.hypot(dx, dz) || 1e-3; if (alive && l < reach && me.speed > 0.5) { const w = (1 - l / reach) * me.speed * 1.4 * dt * 3; c.vx += (dx / l) * w; c.vz += (dz / l) * w; c.spin = clamp(c.spin + (dx > 0 ? 1 : -1) * dt * 2, -2, 2); }
        const slow = Math.exp(-1.6 * dt); c.vx *= slow; c.vz *= slow; c.x += c.vx * dt; c.z += c.vz * dt; c.spin = damp(c.spin, Math.sign(c.spin || 1) * 0.25, 0.4, dt); c.yaw += c.spin * dt; if (l < best) { best = l; at = c; }
        const i = k++, q = s.phase * 0.5 + i, y = Math.max(this.floor(x, z) + 1, base + c.y + Math.sin(q) * 0.5); this.flocks.colony.set(i, { x: x + Math.sin(q * 0.7) * 0.4, y, z }, c.size, c.yaw, -1.45 + 0.2 * Math.sin(q * 0.9) + Math.min(0.7, push), q * 5, 1, 0, 0, 0.14 * Math.sin(q * 0.6));
      }
      locals.push({ id: 'graptolites', x: s.x + at.x, y: base + at.y, z: s.z + at.z, length: 1.2 });
    }
  }
}
