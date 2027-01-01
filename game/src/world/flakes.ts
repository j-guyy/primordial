import * as THREE from 'three/webgpu';
import { cameraPosition, float, hash, instanceIndex, mix, mod, sin, smoothstep, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';

/** Flakes of ash that sink through the sea like snow, rocking as they go. They fill a box round the camera, so a few are enough. */
export class Flakes {
  readonly mesh: THREE.Sprite; private clock = uniform(0); private amount = uniform(0); private light = uniform(1);
  constructor(count: number) {
    const box = (vec3 as any)(620, 420, 620), k = (n: number) => hash((instanceIndex as any).add(n * 7919)) as any, own = k(4), t = this.clock as any, at = (vec3 as any)(k(1), k(2), k(3)).mul(box).add((vec3 as any)(sin(t.mul(0.8).add(own.mul(60))).mul(5), t.mul(own.mul(12).add(15)).negate(), sin(t.mul(0.66).add(own.mul(90))).mul(5)));
    const p = mod(at.sub(cameraPosition as any), box).sub(box.mul(0.5)), far = p.length(), here = k(7).lessThan(this.amount as any).select(float(1), float(0)), size = k(6).pow(3).mul(1.9).add(0.8).mul(far.mul(0.0035).add(1)), rock = sin(t.mul(1.7).add(own.mul(40))).mul(0.5).add(0.75);
    const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false }); m.fog = false; m.positionNode = p.add(cameraPosition as any); m.scaleNode = (vec2 as any)(size, size.mul(rock)).mul(here);
    const u = (uv() as any).sub(0.5), soft = smoothstep(0.5, 0.2, u.length().add(sin(u.x.mul(19).add(own.mul(50))).mul(u.y.mul(23).sin()).mul(0.06))) as any; m.colorNode = vec4((mix(vec3(0.27, 0.235, 0.195), vec3(0.6, 0.545, 0.47), k(8)) as any).mul(this.light as any), 1); m.opacityNode = soft.mul(smoothstep(60, 120, far)).mul(smoothstep(300, 150, far)).mul(0.82);
    this.mesh = new THREE.Sprite(m as any); this.mesh.count = count; this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false;
  }
  /** How many of the flakes fall (0 to 1), and how much light is left to see them by. */
  update(dt: number, amount: number, light: number): void { (this.clock.value as number) += dt; this.amount.value = amount; this.light.value = light; this.mesh.visible = amount > 0; }
}
