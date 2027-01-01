import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, float, instancedBufferAttribute, mix, mod, mx_noise_float, positionWorld, sin, smoothstep, uniform, uv, vec3, vec4 } from 'three/tsl';
import { rng, smooth } from '../core/noise.ts';

/**
 * Mud that a storm has stirred up and that comes down again: flakes sinking all around, and a soft layer that grows over the floor and whatever lies on it.
 * Storm mud buried trilobites in Ohio where they lived, within hours to weeks (Hunda and others, 2006). Here it takes seconds, and how it looked is our guess.
 */
export class Blanket {
  readonly group = new THREE.Group(); private layer: THREE.Mesh; private rows = 96; private at = new THREE.Vector3(Infinity, 0, 0); private wide = 0; private deep = 0;
  private centre = uniform(new THREE.Vector3()); private flow = uniform(new THREE.Vector3()); private size = uniform(1); private thick = uniform(0);

  constructor(detail: number, private ground: { height(x: number, z: number): number }, tone: [[number, number, number], [number, number, number]] = [[0.115, 0.1, 0.07], [0.25, 0.225, 0.165]]) {
    this.rows = Math.round(48 + 48 * detail); const g = new THREE.PlaneGeometry(2, 2, this.rows, this.rows).rotateX(-Math.PI / 2); g.setAttribute('bump', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95 }), p = (positionWorld as any).div(this.size), grain = (mx_noise_float(p.mul(2.4)) as any).mul(0.5).add((mx_noise_float(p.mul(9)) as any).mul(0.3)).add((mx_noise_float(p.mul(34)) as any).mul(0.2));
    m.colorNode = vec4(mix(vec3(...tone[0]), vec3(...tone[1]), smoothstep(-0.4, 0.5, grain.add((attribute('bump', 'float') as any).mul(0.5)))), 1);
    this.layer = new THREE.Mesh(g, m); this.layer.frustumCulled = false; this.layer.receiveShadow = true; this.group.add(this.layer);

    // Flakes and soft clots, wrapped around the camera like the specks that always drift there.
    const count = Math.round(4200 * detail), r = rng(53), seeds = new Float32Array(count * 4); for (let i = 0; i < seeds.length; i++) seeds[i] = r();
    const s = instancedBufferAttribute(new THREE.InstancedBufferAttribute(seeds, 4)) as any, span = this.size.mul(56), sway = (vec3 as any)(sin(this.flow.y.div(this.size).mul(0.35).add(s.w.mul(40))), 0, sin(this.flow.y.div(this.size).mul(0.3).add(s.x.mul(50)))).mul(this.size.mul(0.5));
    const q = (mod as any)(s.xyz.mul(span).add((vec3 as any)(this.flow.x, this.flow.y.mul(s.w.mul(0.7).add(0.65)), this.flow.z)).add(sway).sub(this.centre), span).sub(span.div(2)).toVar(), c = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false }), clot = s.w.pow(4);
    c.positionNode = q.add(this.centre); c.scaleNode = clot.mul(2.6).add(s.x.mul(0.14)).add(0.05).mul(this.size); const rag = mx_noise_float((vec3 as any)(uv().mul(2.6), s.x.mul(90))) as any, d = uv().sub(0.5).length().add(rag.mul(0.26)), near = positionWorld.sub(cameraPosition).length().div(this.size);
    c.colorNode = vec4(mix(vec3(0.34, 0.27, 0.17), vec3(0.06, 0.045, 0.026), s.z), 1);
    c.opacityNode = smoothstep(0.5, 0.05, d).mul(mix(float(0.9), float(0.45), clot.pow(0.4)).mul(smoothstep(0.5, 0.3, uv().sub(0.5).length()))).mul(smoothstep(1, 0.65, q.length().div(span.div(2)))).mul(smoothstep(2, 6, near)).mul(this.thick);
    const fall = new THREE.Sprite(c as any); fall.count = count; fall.frustumCulled = false; fall.renderOrder = 3; this.group.add(fall); this.group.visible = false;
  }

  /** Lays the mesh over the floor around the animal, a little higher in some spots than in others. */
  private lay(p: THREE.Vector3, scale: number): void {
    const g = this.layer.geometry, a = g.attributes.position as THREE.BufferAttribute, b = g.attributes.bump as THREE.BufferAttribute, n = this.rows + 1; this.at.copy(p); this.wide = 46 * scale;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = (i / this.rows) * 2 - 1, v = (j / this.rows) * 2 - 1, x = p.x + Math.sign(u) * Math.abs(u) ** 1.7 * this.wide, z = p.z + Math.sign(v) * Math.abs(v) ** 1.7 * this.wide, k = 0.5 * Math.sin(x / scale * 0.9 + 2) * Math.sin(z / scale * 0.7) + 0.5 * Math.sin((x + z) / scale * 0.37); a.setXYZ(j * n + i, x, this.ground.height(x, z) + (k * 0.22 - 0.35) * scale, z); b.setX(j * n + i, k); }
    a.needsUpdate = b.needsUpdate = true; g.computeVertexNormals();
  }
  /** The height of the mud at a point near the animal. */
  top(x: number, z: number): number { return this.ground.height(x, z) + this.deep; }
  /** `cover` runs from 0, nothing, to 1, the animal is gone. `thick` is how much mud is coming down, and `x, z` the way the water drags it. */
  set(dt: number, animal: THREE.Vector3, eye: THREE.Vector3, scale: number, cover: number, thick: number, x: number, z: number): void {
    if (!this.group.visible || Math.hypot(animal.x - this.at.x, animal.z - this.at.z) > 6 * scale) this.lay(animal, scale); this.group.visible = true;
    this.layer.visible = cover > 0; this.layer.position.y = this.deep = 4 * scale * smooth(0, 1, cover); this.size.value = scale; this.thick.value = thick; this.centre.value.copy(eye).lerp(animal, 0.6);
    const f = this.flow.value; f.y -= dt * 5 * scale; f.x += x * dt * 9 * scale; f.z += z * dt * 9 * scale;
  }
}
