import * as THREE from 'three/webgpu';
import type { Terrain } from '../world/terrain.ts';

/** A thin glowing ring that lies on the mud and shows where a grab would land. */
export class Ring {
  readonly mesh: THREE.Mesh; private glow = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  constructor() { this.mesh = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 56, 1), this.glow); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; }
  hide(): void { this.mesh.visible = false; }
  lay(T: Pick<Terrain, 'height'>, x: number, z: number, R: number, lift: number, color: number, opacity: number, inner = 0.91): void {
    const p = this.mesh.geometry.attributes.position as THREE.BufferAttribute, n = p.count / 2, y = T.height(x, z); this.mesh.visible = true;
    for (let i = 0; i < p.count; i++) { const a = ((i % n) / (n - 1)) * Math.PI * 2, r = R * (i < n ? inner : 1), X = Math.cos(a) * r, Z = Math.sin(a) * r; p.setXYZ(i, X, T.height(x + X, z + Z) - y + lift, Z); } p.needsUpdate = true;
    this.mesh.position.set(x, y, z); this.glow.color.setHex(color); this.glow.opacity = opacity;
  }
}

/** How far a traced ring may stand above or below its middle, as a share of its radius, and how often its heights are evened out with their neighbours. */
const STEP = 0.35, EVEN = 9, N = 72;
/**
 * A ring for rough ground, where litter and fallen stems would fold the plain one up. It follows the slope, but no step in it. What stands before it covers it, apart from a faint
 * trace that shows through litter and stems, and that leaves out the body of the player.
 */
export class Trace {
  readonly mesh: THREE.Mesh; private ghost: THREE.Mesh; private at = new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3); private clear = new THREE.BufferAttribute(new Float32Array((N + 1) * 8).fill(1), 4); private full: THREE.MeshBasicMaterial; private faint: THREE.MeshBasicMaterial; private h = new Float32Array(N); private g = new Float32Array(N); private v = new THREE.Vector3();
  /** The player's body, as a ball in its middle, and the lens. */ static readonly body = { middle: new THREE.Vector3(), r: 0, eye: new THREE.Vector3() };
  constructor() {
    const index: number[] = []; for (let i = 0; i < N; i++) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); const shape = (clear: boolean) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', this.at); if (clear) g.setAttribute('color', this.clear); g.setIndex(index); return g; }, paint = (o: object) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, ...o });
    this.full = paint({}); this.faint = paint({ depthTest: false, vertexColors: true }); this.mesh = new THREE.Mesh(shape(false), this.full); this.ghost = new THREE.Mesh(shape(true), this.faint); this.mesh.add(this.ghost); for (const m of [this.mesh, this.ghost]) { m.frustumCulled = false; m.renderOrder = 2; } this.hide();
  }
  hide(): void { this.mesh.visible = false; }
  lay(T: Pick<Terrain, 'height'>, x: number, z: number, R: number, lift: number, color: number, opacity: number, inner = 0.91): void {
    const mid = R * (1 + inner) / 2, y = T.height(x, z), most = R * STEP, { h, g, at, clear, v } = this, { middle: M, r, eye: E } = Trace.body; for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, d = T.height(x + Math.cos(a) * mid, z + Math.sin(a) * mid) - y; h[i] = d > most ? most : d < -most ? -most : d; }
    for (let k = 0; k < EVEN; k++) { for (let i = 0; i < N; i++) g[i] = (h[(i + N - 1) % N] + 2 * h[i] + h[(i + 1) % N]) / 4; h.set(g); }
    for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), up = h[i % N] + lift; at.setXYZ(i * 2, c * R * inner, up, s * R * inner); at.setXYZ(i * 2 + 1, c * R, up, s * R);
      // How near the line from the lens to this point passes to the player's body, if it lies behind that.
      v.set(x + c * mid - E.x, y + up - E.y, z + s * mid - E.z); const l = v.length() || 1; v.divideScalar(l); const k = (M.x - E.x) * v.x + (M.y - E.y) * v.y + (M.z - E.z) * v.z, off = Math.hypot(E.x + v.x * k - M.x, E.y + v.y * k - M.y, E.z + v.z * k - M.z), w = r && k > 0 ? Math.min(1, Math.max(0, (off - r * 0.8) / (r * 0.4))) : 1; clear.setXYZW(i * 2, 1, 1, 1, w); clear.setXYZW(i * 2 + 1, 1, 1, 1, w); }
    at.needsUpdate = clear.needsUpdate = true; this.mesh.position.set(x, y, z); this.full.color.setHex(color); this.faint.color.setHex(color); this.full.opacity = opacity; this.faint.opacity = opacity * 0.4; this.mesh.visible = true;
  }
}
