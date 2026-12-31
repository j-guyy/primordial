import * as THREE from 'three/webgpu';
import { cameraPosition, exp, float, hash, instanceIndex, mix, mod, sin, smoothstep, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';

/** Ash that sinks through dark water. Most grains drag a thread of light behind them, the others are only grey. They fill a box round the camera, so a few are enough. */
export class AshFall {
  readonly mesh: THREE.Sprite; private clock = uniform(0); private amount = uniform(0); private light = uniform(0);
  constructor(count: number) {
    const box = (vec3 as any)(110, 74, 110), k = (n: number) => hash((instanceIndex as any).add(n * 7919)) as any, own = k(4), t = this.clock as any, speed = own.mul(9).add(11), at = (vec3 as any)(k(1), k(2), k(3)).mul(box).add((vec3 as any)(sin(t.mul(0.7).add(own.mul(60))).mul(1.4), t.mul(speed).negate(), sin(t.mul(0.6).add(own.mul(90))).mul(1.4)));
    const p = mod(at.sub(cameraPosition as any), box).sub(box.mul(0.5)), far = p.length(), shines = smoothstep(0.42, 0.4, k(5)), big = k(6).pow(3).mul(0.55).add(0.26).mul(far.mul(0.016).add(1)), here = k(7).lessThan(this.amount as any).select(float(1), float(0));
    const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); m.fog = false; m.positionNode = p.add(cameraPosition as any); m.scaleNode = (vec2 as any)(big, mix(big, big.mul(own.mul(10).add(14)), shines)).mul(here);
    // The grain is the bright point at the foot of the picture, and its thread stands above it.
    const u = uv() as any, x = u.x.sub(0.5).abs().mul(2), head = smoothstep(1, 0.1, (vec2 as any)(u.x.sub(0.5), u.y.sub(0.03).mul(18)).length().mul(2)), thread = smoothstep(0.55, 0, x).mul(exp(u.y.mul(-3.2))).mul(smoothstep(0.02, 0.06, u.y)), grey = smoothstep(1, 0.3, u.sub(0.5).length().mul(2)), near = smoothstep(7, 16, far).mul(smoothstep(56, 34, far));
    m.colorNode = vec4(mix(vec3(0.4, 0.42, 0.42), mix(vec3(0.3, 0.75, 1), vec3(0.75, 0.95, 1), k(8)), shines) as any, 1); m.opacityNode = mix(grey.mul(0.3), head.mul(1.2).add(thread.mul(0.6)), shines).mul(near).mul(this.light as any).min(1);
    this.mesh = new THREE.Sprite(m as any); this.mesh.count = count; this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false;
  }
  /** How many of the grains fall (0 to 1), and how bright they are. */
  update(dt: number, amount: number, light: number): void { (this.clock.value as number) += dt; this.amount.value = amount; this.light.value = light; this.mesh.visible = amount > 0 && light > 0; }
}
