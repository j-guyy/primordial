import * as THREE from 'three/webgpu';
import { cos, float, instancedBufferAttribute, mix, normalView, positionLocal, positionViewDirection, sin, smoothstep, time, uniform, uv, vec3, vec4, vertexColor } from 'three/tsl';
import { buildOttoia } from '../creature/ottoia.ts';
import { clamp, damp, rng } from '../core/noise.ts';
import type { Terrain } from './terrain.ts';
import { HOME } from './bounds.ts';
import { SOFT } from './wet.ts';

export interface Worm { x: number; z: number; yaw: number; length: number; state: 'buried' | 'out' | 'gone'; dug: number; timer: number; left: number; wriggle: number }

const MOTES = 7, SMELL = 34, RANGE = 104;

/** The curled, writhing skin of a worm. `phase` and `effort` can be plain numbers or per-worm values. */
export function wormMaterial(phase: any, effort: any): THREE.Material {
  const m = new THREE.MeshPhysicalNodeMaterial({ vertexColors: true, roughness: 0.32, ior: SOFT });
  const s = positionLocal.z, curl = sin(time.mul(1.3).add(phase)).mul(0.5).add(2.1).add(effort.mul(sin(time.mul(5).add(phase)).mul(0.9)));
  // Bend the straight body into an arc, the U shape most fossils lie in, with a travelling wave on top.
  const a = s.mul(curl), side = float(1).sub(cos(a)).div(curl).sub(0.12), along = sin(a).div(curl), wave = sin(s.mul(9).sub(time.mul(effort.mul(5).add(1.5))).add(phase)).mul(effort.mul(0.03).add(0.012));
  m.positionNode = (vec3 as any)(positionLocal.x.mul(cos(a)).add(side).add(wave), positionLocal.y.add(wave.abs().mul(0.6)), along.sub(positionLocal.x.mul(sin(a))));
  const rim = float(1).sub(normalView.dot(positionViewDirection).abs()).pow(2);
  m.colorNode = vec4(vertexColor().rgb, 1); m.emissiveNode = vertexColor().rgb.mul(rim.mul(0.4).add(0.03));
  return m;
}

/** Young Ottoia in shallow burrows: food for a digging trilobite. Amber specks stand in for their scent. */
export class Worms {
  readonly group = new THREE.Group(); readonly list: Worm[] = [];
  /** Only a few worms are ever above ground, so a small pool of bodies serves them all. */
  private bodies: { mesh: THREE.Mesh; phase: any; effort: any }[] = []; private mounds: THREE.InstancedMesh; private motes: THREE.Sprite;
  private mote: THREE.InstancedBufferAttribute; private rand = rng(77);

  constructor(private terrain: Terrain, count: number, private blocked: { x: number; z: number; r: number }[]) {
    const shape = buildOttoia();
    for (let i = 0; i < 4; i++) { const phase = uniform(0), effort = uniform(0), mesh = new THREE.Mesh(shape, wormMaterial(phase, effort)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.visible = false; this.bodies.push({ mesh, phase, effort }); this.group.add(mesh); }
    // A burrow mouth: a low ring of pushed-up mud around a dark hole.
    const ring = new THREE.LatheGeometry([[0.0, -0.1], [0.16, -0.06], [0.24, 0.1], [0.34, 0.17], [0.5, 0.1], [0.8, -0.06]].map(([x, y]) => new THREE.Vector2(x, y)), 26);
    const p = ring.attributes.position as THREE.BufferAttribute, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)), k = r < 0.2 ? 0.12 : 1, a = Math.atan2(p.getZ(i), p.getX(i)); p.setXYZ(i, p.getX(i) * (1 + 0.12 * Math.sin(a * 3)), p.getY(i) * (1 + 0.35 * Math.sin(a * 4 + 1) * Math.sin(a * 7)), p.getZ(i)); col.set([0.17 * k, 0.145 * k, 0.11 * k], i * 3); }
    ring.setAttribute('color', new THREE.BufferAttribute(col, 3)); ring.computeVertexNormals();
    this.mounds = new THREE.InstancedMesh(ring, new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), count);
    this.mounds.receiveShadow = true; this.mounds.frustumCulled = false;

    this.mote = new THREE.InstancedBufferAttribute(new Float32Array(count * MOTES * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    const at = instancedBufferAttribute(this.mote) as any, sm = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    sm.positionNode = at.xyz; sm.scaleNode = float(0.13); const d = uv().sub(0.5).length();
    sm.colorNode = vec4(mix(vec3(0.95, 0.5, 0.14), vec3(1, 0.8, 0.45), smoothstep(0.2, 0, d)), 1); sm.opacityNode = smoothstep(0.5, 0, d).mul(at.w);
    this.motes = new THREE.Sprite(sm as any); this.motes.count = count * MOTES; this.motes.frustumCulled = false;
    this.group.add(this.mounds, this.motes);
    for (let i = 0; i < count; i++) { this.list.push({ x: 0, z: 0, yaw: 0, length: 1.4, state: 'buried', dug: 0, timer: 0, left: 1, wriggle: 0 }); this.bury(this.list[i], 0, 0, 14, RANGE); }
  }

  /** Digs a worm in somewhere new, away from a point: anywhere around it, or roughly in the direction `way`. */
  bury(w: Worm, x: number, z: number, near: number, far: number, way = NaN): void {
    for (let k = 0; k < 60; k++) {
      const a = Number.isNaN(way) ? this.rand() * 6.2832 : Math.PI / 2 - way + (this.rand() - 0.5) * (0.3 + k * 0.1), r = near + this.rand() * (far - near), X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r;
      if (Math.hypot(X, Z) > HOME || this.blocked.some((o) => Math.hypot(o.x - X, o.z - Z) < o.r + 1.8)) continue;
      this.put(w, X, Z); return;
    }
    this.put(w, x + near, z);
  }
  put(w: Worm, x: number, z: number): void { Object.assign(w, { x, z, yaw: this.rand() * 6.2832, state: 'buried', dug: 0, timer: 0, left: 1, wriggle: 0 }); }

  /** Spreads the worms around a new start, and makes sure something to eat is close, in the direction `way`. */
  offer(x: number, z: number, count: number, way: number): void { for (const w of this.list) this.bury(w, x, z, 14, RANGE); for (let i = 0; i < count; i++) this.bury(this.list[i], x, z, i === 0 ? 7 : 11, i === 0 ? 9 : 26, i ? NaN : way); }

  /** A worm raked out of the mud by something else. It takes one that is out of sight, so nothing vanishes in front of the player. */
  unearth(x: number, z: number, player: { x: number; z: number }): Worm | null {
    if (Math.hypot(x, z) > HOME || this.blocked.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.8)) return null;
    const w = this.list.find((w) => w.state === 'buried' && w.dug === 0 && Math.hypot(w.x - player.x, w.z - player.z) > SMELL * 1.2); if (!w) return null;
    this.put(w, x, z); w.state = 'out'; w.timer = 20; w.wriggle = 1; return w;
  }

  /** The nearest worm that can be eaten now. */
  within(x: number, z: number, r: number): Worm | null {
    let best: Worm | null = null, d = r; for (const w of this.list) if (w.state === 'out') { const k = Math.hypot(w.x - x, w.z - z); if (k < d) { d = k; best = w; } } return best;
  }

  /** `size` is the length of the player, so that the worms on offer are always a sensible mouthful. Returns a worm that was just dug out. */
  update(dt: number, player: { x: number; z: number; yaw: number; length: number; digging: boolean }, eating: Worm | null, eye: THREE.Vector3): Worm | null {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(); let used = 0; const now = performance.now() / 1000; let found: Worm | null = null;
    const hx = player.x + Math.sin(player.yaw) * player.length * 0.15, hz = player.z + Math.cos(player.yaw) * player.length * 0.15;
    this.list.forEach((w, i) => {
      const d = Math.hypot(w.x - player.x, w.z - player.z);
      if (d > RANGE * 1.15 && w !== eating) this.bury(w, player.x, player.z, RANGE * 0.65, RANGE * 1.05); // left behind: it turns up out of sight on the way ahead
      if (w.state === 'buried') {
        w.length = clamp(0.9 + player.length * 0.3, 1.2, 3.2) * (0.85 + ((i * 37) % 30) / 100);
        if (player.digging && Math.hypot(w.x - hx, w.z - hz) < player.length * 0.35 + 0.9) { w.dug += dt; if (w.dug > 0.8) { w.state = 'out'; w.timer = 16; w.wriggle = 1; found = w; } }
      } else if (w.state === 'out') {
        w.timer -= dt; w.wriggle = damp(w.wriggle, w === eating ? 1 : 0.25, 1.5, dt);
        if (w !== eating) { // crawls off slowly and digs back in if it is left alone
          w.x += Math.sin(w.yaw) * dt * 0.35; w.z += Math.cos(w.yaw) * dt * 0.35;
          if (w.timer <= 0) { w.state = 'buried'; w.dug = 0; }
        }
      } else if ((w.timer -= dt) <= 0) this.bury(w, player.x, player.z, 24, 60);

      const y = this.terrain.height(w.x, w.z), shown = w.state === 'out' ? 1 : w.state === 'buried' ? clamp((w.dug - 0.2) * 1.4) * 0.7 : 0, L = w.length * (w.state === 'out' ? 0.35 + 0.65 * w.left : 1);
      q.setFromAxisAngle(up, w.yaw);
      if (shown > 0 && used < this.bodies.length) { const b = this.bodies[used++]; b.mesh.visible = true; b.mesh.position.set(w.x, y + L * 0.055 - (1 - shown) * 0.3, w.z); b.mesh.quaternion.copy(q); b.mesh.scale.setScalar(L); b.phase.value = i * 1.7; b.effort.value = w.wriggle; }
      p.set(w.x, y - 0.02, w.z); this.mounds.setMatrixAt(i, m.compose(p, q, s.setScalar(w.state === 'buried' && w.dug < 0.15 ? 0.7 + w.length * 0.22 : 0)));
      const smell = w.state === 'buried' ? clamp(1.25 - d / SMELL) * clamp((p.distanceTo(eye) - 1) / 3) : 0;
      for (let k = 0; k < MOTES; k++) { const t = (now * 0.13 + k / MOTES + i * 0.37) % 1, a = k * 2.4 + i + t * 2; this.mote.setXYZW(i * MOTES + k, w.x + Math.cos(a) * (0.15 + t * 0.7), y + 0.15 + t * 3.4, w.z + Math.sin(a) * (0.15 + t * 0.7), smell * Math.sin(Math.PI * t) * 0.85); }
    });
    for (let i = used; i < this.bodies.length; i++) this.bodies[i].mesh.visible = false;
    this.mounds.instanceMatrix.needsUpdate = true; this.mote.needsUpdate = true;
    return found;
  }

  eaten(w: Worm): void { w.state = 'gone'; w.timer = 14; w.left = 1; }
}
