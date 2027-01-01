import * as THREE from 'three/webgpu';
import { cameraPosition, exp, float, Fn, hash, instancedBufferAttribute, instanceIndex, Loop, normalWorld, output, positionWorld, sin, smoothstep, time, uniform, uniformArray, uv, vec3, vec4 } from 'three/tsl';
import type { Lit } from '../game/stir.ts';

/** Water that shines where something moves, as it does today when tiny living things in it are stirred. That it did so here is our guess. */
export const LIGHTS = 24;
const none = (): THREE.Vector4[] => Array.from({ length: LIGHTS }, () => new THREE.Vector4(0, -999, 0, 1)), at = uniformArray(none(), 'vec4'), how = uniformArray(none(), 'vec4'), many = uniform(0, 'int');
/** A little light round the player that nobody in the sea can see, so that its own shape and whatever is close by never get lost. */
const near = { at: uniform(new THREE.Vector3()), r: uniform(10), power: uniform(0) };
/** Stirred water, the hunter's own legs, food, small animals. */
/** What falls on a surface is paler than the shine itself, so that mud, stone and animals keep their own colours. */
const PALE = 0.55;
export const HUES: [number, number, number][] = [[0.16, 0.62, 1], [1, 0.3, 0.1], [1, 0.72, 0.2], [0.3, 1, 0.62]];

/** What the lens sees of a surface in this sea: how it is lit by all that shines, what is left of that after the way through the water, and the shining water in between. */
export function shining(left: any, water: any, gain: number): any {
  return Fn(() => {
    const p = positionWorld as any, eye = cameraPosition as any, to = p.sub(eye).toVar(), long = to.length().toVar(), way = to.div(long).toVar(), n = normalWorld as any, light = vec3(0).toVar(), halo = vec3(0).toVar();
    const o = near.at.sub(p) as any, od = o.length(); light.addAssign(vec3(0.34, 0.55, 0.78).mul((near.power as any).mul(exp(od.div(near.r).pow(2).negate())).mul(n.dot(o.div(od.max(0.01))).mul(0.4).add(0.6))));
    Loop({ start: 0, end: many, type: 'int', condition: '<' } as any, ({ i }: any) => {
      const s = at.element(i) as any, c = how.element(i) as any, d = s.xyz.sub(p), far = d.length().toVar(), q = far.div(s.w), fall = float(1).div(q.mul(q).mul(1.7).add(1)).mul(float(1.375).sub(q.mul(0.3125)).clamp(0, 1));
      light.addAssign(c.xyz.mul(1 - PALE).add(c.x.max(c.y).max(c.z).mul(PALE)).mul(c.w.mul(fall).mul(n.dot(d.div(far.max(0.01))).mul(0.5).add(0.5))));
      halo.addAssign(glare(eye, way, long, s, c));
    });
    // Close to a light nothing burns out to white: twice the light is less than twice as bright.
    const lit = light.mul(gain).toVar(), top = lit.x.max(lit.y).max(lit.z); lit.divAssign(top.mul(0.075).add(1));
    return (output as any).rgb.mul(lit.add(1)).mul(left).add(water).add(halo);
  })();
}
/** The shine of the water itself along one line of sight: brightest where that passes the middle of a light. */
const glare = (eye: any, way: any, long: any, s: any, c: any): any => { const v = s.xyz.sub(eye), along = v.dot(way), off2 = v.dot(v).sub(along.mul(along)).max(0), r = s.w.mul(0.62), thin = float(1).sub(off2.div(r.mul(r).mul(2.6))).max(0); return c.xyz.mul(c.w.mul(0.022).mul(thin.mul(thin)).mul(long.sub(along).div(r).mul(0.5).add(0.5).clamp(0, 1)).mul(along.div(r).add(0.3).clamp(0, 1))); };
/** The same where nothing stands behind the water. */
export const aglow = (way: any): any => Fn(() => { const halo = vec3(0).toVar(); Loop({ start: 0, end: many, type: 'int', condition: '<' } as any, ({ i }: any) => { halo.addAssign(glare(cameraPosition as any, way, float(1e5), at.element(i) as any, how.element(i) as any)); }); return halo; })();

/** Tells the graphics card of every light, those that would not be seen left out. */
export function shine(lights: Lit[], eye: THREE.Vector3, me: THREE.Vector3, r: number, power: number, /** How many at most, the brightest and closest first. */ most = LIGHTS): void {
  let n = 0; const A = at.array as THREE.Vector4[], H = how.array as THREE.Vector4[], worth = (l: Lit) => (l.shown * l.r * (1 + l.kept * 0.35)) / (30 + Math.hypot(l.x - me.x, l.y - me.y, l.z - me.z)), list = lights.filter((l) => l.shown > 0.006 && Math.hypot(l.x - eye.x, l.y - eye.y, l.z - eye.z) < 420); if (list.length > most) list.sort((a, b) => worth(b) - worth(a));
  // Where only a few are drawn, each eases in and out, so that none goes on or off at once.
  list.forEach((l, i) => { l.kept = Math.min(1, Math.max(0, l.kept + (i < most ? 0.14 : -0.14))); if (l.kept <= 0 || n >= Math.min(LIGHTS, most + 2)) { l.kept = 0; return; } const c = HUES[l.hue] ?? HUES[0]; A[n].set(l.x, l.y, l.z, l.r); H[n++].set(c[0], c[1], c[2], l.shown * l.kept); });
  many.value = n; near.at.value.copy(me); near.r.value = r; near.power.value = power;
}

/** Sparks in the water: each flares up where something passed, hangs there and dies away. They are set off one by one and then run by themselves. */
export class Sparks {
  readonly mesh: THREE.Sprite; private a: THREE.InstancedBufferAttribute; private b: THREE.InstancedBufferAttribute; private c: THREE.InstancedBufferAttribute; private next = 0; private clock = uniform(0); private count: number; /** How close to the lens a spark fades away. */ readonly lens = uniform(1) as any; private fresh = false;
  constructor(count: number) {
    this.count = count; const make = () => new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute; this.a = make(); this.b = make(); this.c = make(); for (let i = 0; i < count; i++) this.b.setXYZW(i, 0, 0, 0, -99);
    const a = instancedBufferAttribute(this.a) as any, b = instancedBufferAttribute(this.b) as any, c = instancedBufferAttribute(this.c) as any, k = hash(instanceIndex) as any, age = (this.clock as any).sub(b.w), t = age.div(c.w).clamp(0, 1), m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); m.fog = false;
    const p = a.xyz.add(b.xyz.mul(float(1).sub(exp(age.mul(-1.4))).div(1.4))).add((vec3 as any)(sin(time.mul(0.9).add(k.mul(50))), sin(time.mul(0.7).add(k.mul(80))), sin(time.mul(0.8).add(k.mul(33)))).mul(a.w.mul(1.6)).mul(t)); m.positionNode = p;
    m.scaleNode = a.w.mul(t.lessThan(1).select(float(1), float(0))); const d = uv().sub(0.5).length().mul(2), core = smoothstep(0.34, 0.05, d).mul(1.5).add(smoothstep(1, 0.1, d).pow(2).mul(0.32)), flicker = sin(time.mul(k.mul(9).add(5)).add(k.mul(90))).mul(0.25).add(0.8);
    m.colorNode = vec4(c.xyz, 1); m.opacityNode = core.mul(smoothstep(0, 0.05, t)).mul(t.oneMinus().pow(1.8)).mul(flicker).mul(exp(p.sub(cameraPosition).length().mul(-0.0055))).mul(smoothstep(this.lens.mul(0.8), this.lens.mul(2.6), p.sub(cameraPosition).length()));
    this.mesh = new THREE.Sprite(m as any); this.mesh.count = count; this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
  }
  /** One spark: where, how it drifts, how large it is and for how long. */
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, hue: number, bright: number, life: number): void {
    const i = this.next; this.next = (i + 1) % this.count; const c = HUES[hue]; this.a.setXYZW(i, x, y, z, size); this.b.setXYZW(i, vx, vy, vz, this.clock.value as number); this.c.setXYZW(i, c[0] * bright, c[1] * bright, c[2] * bright, life); this.fresh = true;
  }
  update(dt: number): void { (this.clock.value as number) += dt; if (!this.fresh) return; this.fresh = false; this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true; }
}
