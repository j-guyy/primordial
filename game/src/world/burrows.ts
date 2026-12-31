import * as THREE from 'three/webgpu';
import { attribute, cameraViewMatrix, float, instancedBufferAttribute, mix, normalWorldGeometry, positionWorld, smoothstep, texture, uniform, uv, vec3, vec4 } from 'three/tsl';
import { clamp, damp, rng, smooth } from '../core/noise.ts';
import type { Flock } from '../creature/kit.ts';
import { jawedWorms } from '../creature/treptoceras.ts';
import type { Obstacle } from './flora.ts';
import { shellCover } from './ohio-floor.ts';
import type { Terrain } from './terrain.ts';
import { mudTexture } from './textures.ts';

/** A worm and its burrow. The burrow starts at x, z and runs for `long` cm, turning by `bend` on the way. `tip` is how far along the worm is. */
export interface Burrow { x: number; z: number; yaw: number; bend: number; long: number; wide: number; tip: number; state: 'in' | 'out' | 'gone'; dug: number; timer: number; left: number; length: number; wx: number; wz: number; wyaw: number; phase: number; act: number; stale: boolean; /** How far it has come out of the mud, 0 to 1. */ up: number }
export interface Digger { x: number; z: number; yaw: number; length: number; digging: boolean; speed: number }
const LINKS = 26, ACROSS = 6, MOTES = 9;

/** Where the burrow is after `s` cm, and which way it runs there. */
export function along(b: { x: number; z: number; yaw: number; bend: number; long: number }, s: number): { x: number; z: number; yaw: number } {
  const k = b.bend / b.long, a = b.yaw + k * s; if (Math.abs(k) < 1e-5) return { x: b.x + Math.sin(b.yaw) * s, z: b.z + Math.cos(b.yaw) * s, yaw: a };
  return { x: b.x + (Math.cos(b.yaw) - Math.cos(a)) / k, z: b.z + (Math.sin(a) - Math.sin(b.yaw)) / k, yaw: a };
}
/** How long a worm is worth the trouble for an Isotelus of this length. */
export const wormFor = (length: number) => 1.1 + length * 0.21;

/**
 * Worm burrows: raised lines that wind through the mud. The worm sits near the end. Dig along the line and it flees ahead of you to
 * where the burrow stops, and there it has to come out.
 */
export class Burrows {
  readonly group = new THREE.Group(); readonly list: Burrow[] = []; private worms: Flock; private mesh: THREE.Mesh; private pos: THREE.BufferAttribute; private nor: THREE.BufferAttribute; private mote: THREE.InstancedBufferAttribute; private rand = rng(311); private clock = 0; /** Which worm lies in which place of the flock. It keeps that place until it is gone, or the others would jump into its body. */ private slots: (Burrow | null)[] = Array(6).fill(null);
  private terrain: Terrain; private rocks: Obstacle[]; private edge: number;

  constructor(terrain: Terrain, rocks: Obstacle[], count: number, edge: number, texSize: number, detail = 1) {
    this.terrain = terrain; this.rocks = rocks; this.edge = edge; const n = count * (LINKS + 1) * (ACROSS + 1), idx: number[] = [];
    for (let b = 0; b < count; b++) for (let i = 0; i < LINKS; i++) for (let k = 0; k < ACROSS; k++) { const a = (b * (LINKS + 1) + i) * (ACROSS + 1) + k, c = a + ACROSS + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
    const g = new THREE.BufferGeometry(), live = (k: number) => new THREE.BufferAttribute(new Float32Array(n * k), k).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pos = live(3)); g.setAttribute('normal', this.nor = live(3)); g.setIndex(idx);
    const edgeOf = new Float32Array(n); for (let i = 0; i < n; i++) edgeOf[i] = Math.abs(((i % (ACROSS + 1)) / ACROSS) * 2 - 1); g.setAttribute('rim', new THREE.BufferAttribute(edgeOf, 1));
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, side: THREE.DoubleSide }), mud = mudTexture(texSize), p = positionWorld.xz, a = texture(mud, p.div(9)), c = texture(mud, p.yx.div(3.1).add(0.3)), rim = attribute('rim', 'float') as any;
    // Fresh mud from below is greyer than the floor. Its ragged edge melts into the ground.
    m.colorNode = vec4(mix(vec3(0.12, 0.118, 0.1), vec3(0.27, 0.255, 0.205), smoothstep(0.25, 0.85, a.a.mul(0.6).add(c.a.mul(0.4)))), 1); m.maskNode = rim.add(a.a.sub(0.5).mul(0.7)).lessThan(float(0.93));
    m.normalNode = cameraViewMatrix.mul(vec4(normalWorldGeometry.add(vec3(a.x.sub(0.5).mul(1.1).add(c.x.sub(0.5)), 0, a.y.sub(0.5).mul(1.1).add(c.y.sub(0.5)))).normalize(), 0)).xyz.normalize();
    this.mesh = new THREE.Mesh(g, m); this.mesh.receiveShadow = this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.worms = jawedWorms(this.slots.length, detail);
    this.mote = new THREE.InstancedBufferAttribute(new Float32Array(count * MOTES * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    const at = instancedBufferAttribute(this.mote) as any, sm = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), d = uv().sub(0.5).length(); this.speck = new THREE.Sprite(sm as any); this.speck.count = count * MOTES; this.speck.frustumCulled = false;
    sm.positionNode = at.xyz; sm.scaleNode = this.grain; sm.colorNode = vec4(mix(vec3(0.95, 0.5, 0.14), vec3(1, 0.8, 0.45), smoothstep(0.2, 0, d)), 1); sm.opacityNode = smoothstep(0.5, 0, d).mul(at.w);
    this.group.add(this.mesh, this.worms.mesh, this.speck);
    for (let i = 0; i < count; i++) this.list.push({ x: 0, z: 0, yaw: 0, bend: 0, long: 10, wide: 1, tip: 0, state: 'gone', dug: 0, timer: 1e9, left: 1, length: 2, wx: 0, wz: 0, wyaw: 0, phase: i * 1.7, act: 0, stale: true, up: 0 });
  }
  /** For a player who cannot dig: nothing marks where the worms are down in the mud. */ quiet = false;
  private speck: THREE.Sprite; private grain = uniform(0.2) as any;

  /** Is this place clear of everything solid, with `room` to spare? */
  private open(x: number, z: number, room: number): boolean { return Math.hypot(x, z) < this.edge && !this.rocks.some((o) => Math.abs(o.x - x) < o.wide + room && Math.hypot(o.x - x, o.z - z) < o.wide + room); }

  /** Digs one in between two distances from the player, or roughly in the direction `way`. */
  bury(b: Burrow, me: { x: number; z: number; length: number }, near: number, far: number, way = NaN): void {
    const L = me.length;
    for (let k = 0; k < 40; k++) {
      const a = Number.isNaN(way) ? this.rand() * 6.2832 : way + (this.rand() - 0.5) * (0.5 + k * 0.1), r = near + this.rand() * (far - near); Object.assign(b, { x: me.x + Math.sin(a) * r, z: me.z + Math.cos(a) * r, yaw: this.rand() * 6.2832, bend: (this.rand() - 0.5) * 2.6, long: L * (1.9 + this.rand() * 0.8) + 2.5, wide: 0.42 + L * 0.05 });
      if (k < 28 && shellCover(b.x, b.z) > 0.45) continue; const mid = along(b, b.long / 2), end = along(b, b.long); if ([b, mid, end].every((p) => this.open(p.x, p.z, L * 0.55 + 2)) && !this.list.some((o) => o !== b && o.state === 'in' && Math.hypot(o.x - b.x, o.z - b.z) < (o.long + b.long) * 0.6)) break;
    }
    Object.assign(b, { state: 'in', tip: b.long * (0.42 + this.rand() * 0.12), dug: 0, left: 1, act: 0, length: wormFor(L) * (0.85 + this.rand() * 0.3), stale: true });
  }
  near(length: number): number { return 9 + length * 1.3; }
  far(length: number): number { return 70 + length * 5; }
  /** Fresh burrows all round, with one close by and ahead. */
  offer(me: { x: number; z: number; length: number }, way: number): void { this.list.forEach((b) => { b.state = 'gone'; }); this.list.forEach((b, i) => this.bury(b, me, i ? this.near(me.length) * 1.3 : this.near(me.length) * 0.8, i ? i < 4 ? this.near(me.length) * 3.5 : this.far(me.length) : this.near(me.length) * 1.1, i ? NaN : way)); }
  /** After a storm: worms washed out of the mud all round. */
  bare(me: { x: number; z: number; length: number }, count: number): void {
    const free = this.list.filter((b) => b.state !== 'out').sort((a, b) => Math.hypot(b.x - me.x, b.z - me.z) - Math.hypot(a.x - me.x, a.z - me.z)).slice(0, count);
    free.forEach((b, i) => { this.bury(b, me, 3 + me.length * (0.9 + i * 0.3), 6 + me.length * (1.6 + i * 0.6)); this.surface(b, along(b, 0)); b.timer = 45; });
  }
  private surface(b: Burrow, at: { x: number; z: number; yaw: number }): void { b.state = 'out'; b.up = 0; b.timer = 16; b.act = 1; b.wx = at.x; b.wz = at.z; b.wyaw = at.yaw; b.stale = true; }
  /** Combing the mud with spines: any worm whose burrow runs under them is pulled out after a moment. Returns it. */
  comb(dt: number, x: number, z: number, r: number): Burrow | null { for (const b of this.list) { if (b.state !== 'in') continue; const t = along(b, b.tip), m = along(b, b.tip * 0.6); if (Math.min(Math.hypot(t.x - x, t.z - z), Math.hypot(m.x - x, m.z - z)) < r + 1 && (b.dug += dt) > 0.7) { this.surface(b, Math.hypot(t.x - x, t.z - z) < r * 1.5 + 1 ? t : m); return b; } } return null; }
  within(x: number, z: number, r: number): Burrow | null { let best: Burrow | null = null, d = r; for (const b of this.list) if (b.state === 'out') { const k = Math.hypot(b.wx - x, b.wz - z) - b.length * 0.3; if (k < d) { d = k; best = b; } } return best; }
  eaten(b: Burrow): void { b.state = 'gone'; b.timer = 8; b.stale = true; }

  /** Returns a worm that has just been driven out, and whether one is being chased. */
  update(dt: number, me: Digger, eating: Burrow | null, eye: { x: number; y: number; z: number }): { out: Burrow | null; chase: Burrow | null } {
    this.clock += dt; const L = me.length, near = this.near(L), far = this.far(L), hx = me.x + Math.sin(me.yaw) * L * 0.3, hz = me.z + Math.cos(me.yaw) * L * 0.3; let out: Burrow | null = null, chase: Burrow | null = null; (this.grain as any).value = 0.1 + L * 0.013;
    this.list.forEach((b, i) => {
      if (b.state === 'gone') { if ((b.timer -= dt) <= 0) this.bury(b, me, near * 2, far); }
      else if (Math.hypot(b.x - me.x, b.z - me.z) > far * 1.2 && b !== eating) this.bury(b, me, far * 0.7, far * 1.1);
      const tip = along(b, b.tip), d = Math.hypot(tip.x - hx, tip.z - hz);
      if (b.state === 'in') {
        if (me.digging && d < L * 0.75 + 2) {
          chase = b;
          if (b.tip < b.long) { b.tip = Math.min(b.long, b.tip + Math.max(me.speed * 1.06, L * 0.2) * clamp(1.5 - d / (L * 0.7 + 2)) * 1.6 * dt); b.stale = true; }
          else if (d < L * 0.45 + 1 && (b.dug += dt) > 0.45) { this.surface(b, tip); out = b; }
        }
      } else if (b.state === 'out') {
        b.timer -= dt; b.up = b === eating || b.timer > 0.7 ? Math.min(1, b.up + dt / 0.6) : Math.max(0, b.timer / 0.7); /* it winds itself out of the mud, and back into it */ b.act = damp(b.act, b === eating ? 1 : 0.35, 1.5, dt);
        if (b !== eating) { const go = dt * b.length * 0.16 * b.up; b.wx += Math.sin(b.wyaw) * go; b.wz += Math.cos(b.wyaw) * go; b.wyaw += Math.sin(this.clock * 0.7 + i) * 0.4 * dt; if (b.timer <= 0) { b.x = b.wx; b.z = b.wz; this.bury(b, me, Math.max(near * 2, 30), far); } }
      }
      if (b.stale || (me.digging && Math.hypot(b.x - me.x, b.z - me.z) < b.long + L * 1.5)) { this.ridge(i, b); b.stale = false; }
      const e = Math.hypot(tip.x - eye.x, tip.z - eye.z), smell = b.state === 'in' && !this.quiet ? clamp(1.35 - Math.hypot(tip.x - me.x, tip.z - me.z) / (30 + L * 5)) * clamp((e - 1) / 3) : 0, y = this.terrain.height(tip.x, tip.z), up = 1.6 + L * 0.42;
      for (let k = 0; k < MOTES; k++) { const t = (this.clock * 0.13 + k / MOTES + i * 0.37) % 1, a = k * 2.4 + i + t * 2, r = (0.05 + t * 0.16) * up; this.mote.setXYZW(i * MOTES + k, tip.x + Math.cos(a) * r, y + 0.15 + t * up, tip.z + Math.sin(a) * r, smell * Math.sin(Math.PI * t) * 0.85); }
      let slot = this.slots.indexOf(b); if (b.state !== 'out') { if (slot >= 0) this.slots[slot] = null; } else if (slot < 0 && (slot = this.slots.indexOf(null)) >= 0) { this.slots[slot] = b; this.worms.moved(slot); }
      if (b.state === 'out' && slot >= 0) { const out = smooth(0, 1, b.up), k = b.length * (0.35 + 0.65 * b.left) * (0.15 + 0.85 * out), h = this.terrain.height(b.wx, b.wz); b.phase += dt * (3 + b.act * 9); this.worms.set(slot, { x: b.wx, y: h + k * 0.03 - (1 - out) * b.length * 0.05, z: b.wz }, k, b.wyaw, this.slope(b, k), b.phase, 0.7 + b.act * 0.6, 0, Math.sin(this.clock * 1.1 + i) * 0.5); }
    });
    this.slots.forEach((b, i) => { if (!b) this.worms.set(i, { x: 0, y: -99, z: 0 }, 0, 0, 0, 0, 0); }); this.mote.needsUpdate = true; return { out, chase };
  }
  private slope(b: Burrow, k: number): number { const s = Math.sin(b.wyaw) * k * 0.4, c = Math.cos(b.wyaw) * k * 0.4; return Math.atan2(this.terrain.height(b.wx + s, b.wz + c) - this.terrain.height(b.wx - s, b.wz - c), k * 0.8); }

  /** Lays the raised line over the ground as it is now. Where the mud has been dug away, so has the burrow. */
  private ridge(i: number, b: Burrow): void {
    const P = this.pos.array as Float32Array, N = this.nor.array as Float32Array, row = ACROSS + 1, first = i * (LINKS + 1) * row, shown = b.state === 'in' ? b.tip : b.state === 'out' ? b.long : 0, T = this.terrain;
    for (let j = 0; j <= LINKS; j++) {
      const s = (j / LINKS) * shown, q = along(b, s), c = Math.cos(q.yaw), n = Math.sin(q.yaw), end = smooth(0, b.wide * 1.2, s) * (0.15 + 0.85 * smooth(0, b.wide * 0.9, shown - s)), lump = 0.8 + 0.3 * Math.sin(s * 2.1 / b.wide + b.phase) * Math.sin(s * 0.9 / b.wide), w = b.wide * (shown ? 0.25 + 0.75 * end : 0) * lump;
      for (let k = 0; k <= ACROSS; k++) { const u = (k / ACROSS) * 2 - 1, x = q.x + c * u * w, z = q.z - n * u * w, gone = clamp(1 - T.depth(x, z) / 0.25), rise = b.wide * 0.9 * end * lump * (1 - u * u) * gone, o = (first + j * row + k) * 3, lean = u * 1.6 * end * gone; P[o] = x; P[o + 1] = T.height(x, z) + rise - 0.05 - (1 - gone) * 0.4; P[o + 2] = z; const l = Math.hypot(1, lean); N[o] = (c * lean) / l; N[o + 1] = 1 / l; N[o + 2] = (-n * lean) / l; }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
  }
}
