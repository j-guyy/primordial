import * as THREE from 'three/webgpu';
import { attribute, float, mix, smoothstep, uv, vec3, vec4 } from 'three/tsl';
import type { Echo } from '../game/listener.ts';
import { clamp } from '../core/noise.ts';

/** What Dendrerpeton hears, as the player sees it: a soft ring that spreads over the ground from every step. It shows through whatever stands in front of it, as sound does. */
const MOST = 26, TINT: Record<Echo['kind'], [number, number, number]> = { prey: [1, 0.86, 0.5], foe: [1, 0.3, 0.18], kin: [0.62, 0.85, 0.8], call: [0.75, 1, 0.9], answer: [0.5, 1, 0.75] };
export class Echoes {
  readonly mesh: THREE.InstancedMesh; private paint = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); private M = new THREE.Matrix4();
  constructor() {
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false }); g.setAttribute('heard', this.paint);
    const p = uv().sub(0.5).mul(2), d = p.length() as any, own = attribute('heard', 'vec4') as any, edge = smoothstep(0.78, 0.93, d).mul(smoothstep(1, 0.95, d)), glow = smoothstep(0, 0.9, d).mul(smoothstep(1, 0.9, d)).mul(0.16) as any; m.colorNode = vec4(mix(own.xyz, vec3(1, 1, 1), edge.mul(0.25)), 1); m.opacityNode = (edge.add(glow) as any).mul(own.w).clamp(0, 1).mul(float(1)) as any;
    this.mesh = new THREE.InstancedMesh(g, m, MOST); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.count = 0; this.mesh.visible = false;
  }
  draw(list: Echo[], ground: (x: number, z: number) => number, night: boolean): void {
    let n = 0; for (const e of list) { if (n >= MOST) break; const loud = e.kind === 'call' || e.kind === 'answer', life = loud ? 2.4 : 1.05, t = clamp(e.age / life), r = e.size * (0.2 + 0.8 * (1 - (1 - t) ** 2)), c = TINT[e.kind]; this.M.makeScale(r, 1, r).setPosition(e.x, ground(e.x, e.z) + Math.min(1.2, e.size * 0.12), e.z); this.mesh.setMatrixAt(n, this.M); this.paint.setXYZW(n++, c[0], c[1], c[2], (1 - t) ** 1.3 * (night ? 0.85 : 0.75)); }
    this.mesh.count = n; this.mesh.visible = n > 0; this.mesh.instanceMatrix.needsUpdate = true; this.paint.needsUpdate = true;
  }
}
