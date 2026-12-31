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
