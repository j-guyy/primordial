import * as THREE from 'three/webgpu';
import { attribute, cameraViewMatrix, float, mix, normalWorldGeometry, positionWorld, smoothstep, texture, time, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { clamp, damp, lerp, rng, wrapAngle } from '../core/noise.ts';
import { Flock, Kit } from '../creature/kit.ts';
import { kimberella, parvancorina, Prints, Quilts, spriggina, uncus, type Pose } from '../creature/nilpena.ts';
import type { Company } from '../game/chapter.ts';
import { FALLS, feetBy, height, LANE, matAt, PADS } from '../game/mat.ts';
import type { Quilted } from '../game/quilted.ts';
import type { Body } from './apart.ts';
import type { Local } from './community.ts';
import type { Obstacle } from './flora.ts';
import type { Garden } from './garden.ts';
import { FLOW, LYING, plantNilpena } from './nilpena-growth.ts';
import { Solids } from './solid.ts';
import type { Floor, Terrain } from './terrain.ts';
import { maskTexture, mudTexture, rippleTexture } from './textures.ts';
import type { Climate } from './water.ts';
import { hollow } from './wet.ts';

/** A shallow, sunlit sea near the equator, with no shell, no fish and no burrow in it: clear water over pale sand, and a living skin of microbes. */
export const MATLIGHT: Climate = {
  below: [0.016, 0.06, 0.056], level: [0.04, 0.2, 0.19], above: [0.3, 0.74, 0.62], haze: 0.0062, absorb: [1.6, 0.8, 1.0], glow: 0.7, sun: 0xffefc8, sunlight: 4.5, sky: 0xa2d6c2, bounce: 0x6e5a38, skylight: 0.72, fill: 0.62,
  mirror: [[0.06, 0.055, 0.035], [0.09, 0.24, 0.2], [0.95, 1.25, 1.0]], exposure: 1.02, ripple: 0.9, shafts: 0.34, snow: [0.68, 0.7, 0.5], lamp: 0.25,
};
/** Three kinds of ground: bare sand with the ripples of old storms, sand under a thin brown film, and thick mat, wrinkled like the hide of an elephant. */
function ground(size: number): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial(), grain = mudTexture(size), mask = maskTexture(size), w = positionWorld as any, p = w.xz as any, a = texture(grain, p.div(8.9)) as any, b = texture(grain, p.yx.div(41).add(0.37)) as any, big = texture(mask, p.div(330)) as any, mid = texture(mask, p.yx.div(61).add(0.31).add(b.xy.sub(0.5).mul(0.06))) as any, small = texture(mask, p.div(13.7).add(0.6)) as any, wave = texture(rippleTexture(size), p.div(47).add(big.rg.sub(0.5).mul(0.12))) as any, cover = attribute('cover', 'float') as any;
  const rough = mid.g.sub(0.5).mul(0.34).add(small.r.sub(0.5).mul(0.24)) as any, film = smoothstep(0.12, 0.34, cover.add(rough.mul(0.9))) as any, pad = smoothstep(0.46, 0.64, cover.add(rough.mul(0.95))) as any, tone = a.a.mul(0.45).add(b.a.mul(0.4)).add(big.g.mul(0.26)) as any;
  const sand = mix(vec3(0.27, 0.175, 0.09), vec3(0.74, 0.55, 0.335), smoothstep(0.28, 0.92, tone)).mul(wave.b.mul(0.9).add(0.52)) as any;
  // The skin folds where the water has dragged at it, and every fold is a pale crest over a dark crease.
  const line = (n: any, at: number, wide: number) => smoothstep(wide, 0, n.sub(at).abs()) as any, fold = line(small.g.add(mid.b.sub(0.5).mul(0.7)).add(a.a.sub(0.5).mul(0.16)), 0.5, 0.075).max(line(small.b.add(b.b.sub(0.5).mul(0.5)), 0.52, 0.055).mul(0.8)) as any, crease = line(small.g.add(mid.b.sub(0.5).mul(0.7)).add(a.a.sub(0.5).mul(0.16)), 0.57, 0.07) as any, bead = smoothstep(0.6, 0.78, a.b.mul(0.6).add(small.a.mul(0.45))) as any;
  const thin = mix(vec3(0.17, 0.115, 0.045), vec3(0.37, 0.262, 0.105), smoothstep(0.3, 0.85, tone)) as any, old = mix(vec3(0.018, 0.034, 0.012), vec3(0.085, 0.11, 0.026), smoothstep(0.3, 0.8, b.a.mul(0.6).add(a.a.mul(0.45)))) as any, rust = mix(vec3(0.06, 0.024, 0.01), vec3(0.17, 0.075, 0.024), a.a) as any, lush = (mix as any)(old, rust, smoothstep(0.52, 0.7, big.b.mul(0.5).add(mid.a.mul(0.5))).mul(0.65)) as any;
  let c = mix(sand, thin.mul(fold.mul(0.3).add(0.9)), film.mul(smoothstep(0.2, 0.55, mid.r.mul(0.6).add(small.r.mul(0.5))).mul(0.5).add(0.45))) as any; c = mix(c, lush, pad.mul(0.96)); c = mix(c, vec3(0.2, 0.235, 0.065), fold.mul(pad).mul(0.55)); c = c.mul(crease.mul(pad).mul(0.65).oneMinus()); c = mix(c, vec3(0.36, 0.36, 0.1), bead.mul(pad).mul(0.3)); const lip = pad.mul(pad.oneMinus()).mul(4) as any; c = c.mul(lip.mul(0.35).oneMinus()).mul(hollow(a.b.max(0.42), 0.6)).mul(hollow(b.b.max(0.45), 0.5));
  m.colorNode = vec4(c, 1); m.metalness = 0; m.roughnessNode = float(0.94).sub(pad.mul(bead.mul(0.2).add(0.2))); const e = 0.55, hill = (q: any) => { const t = texture(mask, q.div(13.7).add(0.6)) as any, u = texture(mask, q.yx.div(6.1).add(0.2)) as any; return t.g.add(u.b.mul(0.45)); }, h0 = hill(p), wx = h0.sub(hill(p.add(vec2(e, 0)))), wz = h0.sub(hill(p.add(vec2(0, e)))), wrinkle = (vec2 as any)(wx, wz).mul(mix(float(0.5), float(4.2), pad)) as any; const bump = a.xy.sub(0.5).mul(mix(float(0.9), float(0.75), pad)).add(b.xy.sub(0.5).yx.mul(mix(float(0.7), float(1.25), pad))).add(wrinkle) as any; m.normalNode = (cameraViewMatrix as any).mul(vec4((normalWorldGeometry as any).add(vec3(bump.x, 0, bump.y)).normalize(), 0)).xyz.normalize(); return m;
}
export const NILPENA_FLOOR: Floor = { size: 420, cells: 480, deep: 0.4, heap: 0.2, height, cover: matAt, material: ground, span: 6900, coarse: 23 };

interface Walker { kind: number; x: number; z: number; yaw: number; length: number; speed: number; goal: { x: number; z: number } | null; rest: number; phase: number; bend: number; low: number }
/** The small animals: how large, how many, how fast, how long they stay in one place, and how far from a pad. Sizes in cm. */
const SMALL = [{ id: 'kimberella', long: [5, 11], most: 15, pace: 1.3, stays: 7 }, { id: 'spriggina', long: [2.6, 4.8], most: 26, pace: 2.6, stays: 3 }, { id: 'parvancorina', long: [1.2, 2.6], most: 44, pace: 1.1, stays: 6 }, { id: 'uncus', long: [1.4, 3], most: 22, pace: 1.5, stays: 2 }] as const;

/** Everybody else at Nilpena. The other Dickinsonia follow the rules of the life, and the small ones go about their own business on the mat. */
export class MatCompany implements Company {
  readonly root = new THREE.Group(); rules: Quilted | null = null; private kin: Quilts; readonly prints: Prints; private flocks: Flock[]; readonly folk: Walker[] = []; private r = rng(401); private terrain: Terrain; private eye = new THREE.Vector3(); private pose: Pose[] = []; /** How far the others are drawn. */ private reach = 420;
  constructor(terrain: Terrain, low: boolean, size: number) {
    this.terrain = terrain; this.kin = new Quilts(11, low ? 26 : 44, low ? 10 : 14, size); this.prints = new Prints(420, size); const d = low ? 0.55 : 1; this.flocks = [new Flock(SMALL[0].most, kimberella(new Kit(d)), { grain: 0.5, roughness: 0.4, wave: 3 }), new Flock(SMALL[1].most, spriggina(new Kit(d)), { grain: 0.6, roughness: 0.45, wave: 5 }), new Flock(SMALL[2].most, parvancorina(new Kit(d)), { grain: 0.6, roughness: 0.45 }), new Flock(SMALL[3].most, uncus(new Kit(d)), { grain: 0.4, roughness: 0.35, wave: 7 })]; this.root.add(this.kin.mesh, this.prints.mesh, ...this.flocks.map((f) => f.mesh)); if (low) for (const f of this.flocks) f.mesh.castShadow = false;
    SMALL.forEach((s, kind) => { for (let i = 0; i < s.most; i++) { const p = PADS[(i * 3 + kind * 2) % (PADS.length - 1)], a = this.r() * 6.283, q = p.r * (0.3 + this.r()); this.folk.push({ kind, x: p.x + Math.sin(a) * q, z: p.z + Math.cos(a) * q, yaw: this.r() * 6.283, length: lerp(s.long[0], s.long[1], this.r() ** 1.4), speed: 0, goal: null, rest: this.r() * s.stays, phase: this.r() * 6, bend: 0, low: 0 }); } });
  }
  height = (x: number, z: number): number => this.terrain.height(x, z);
  *all(): Generator<Local> { const g = this.height; for (const o of this.rules?.rivals ?? []) yield { id: 'dickinsonia', x: o.x, y: g(o.x, o.z), z: o.z, length: o.length }; for (const w of this.folk) yield { id: SMALL[w.kind].id, x: w.x, y: g(w.x, w.z), z: w.z, length: w.length }; }
  gather(): void { /* they live where they live */ } stinging() { return null; } *outlines(): Generator<Body> { /* the rules keep everybody apart */ }
  look(eye: THREE.Vector3): void { this.eye.copy(eye); }
  update(dt: number): void {
    const R = this.rules; if (!R) return; const e = this.eye, S = R.sky, g = this.height, close = (x: number, z: number, d: number) => Math.abs(x - e.x) < d && Math.abs(z - e.z) < d; this.prints.update(R.mat.prints, R.mat.changed, R.clock, g);
    R.rivals.forEach((o, i) => { if (!close(o.x, o.z, this.reach + R.L * 8)) { this.kin.hide(i); return; } const p = (this.pose[i] ??= { x: 0, z: 0, yaw: 0, length: 1, bend: 0, phase: 0, effort: 0, press: 0, flat: 0, stretch: 0, air: 0, y: 0, roll: 0, nose: 0, hue: o.hue, pale: 0, torn: 0 }); p.x = o.x; p.z = o.z; p.yaw = o.yaw; p.length = o.length; p.bend = o.bend; p.phase = o.phase; p.effort = clamp(o.speed / (o.length * 0.5)); p.press = damp(p.press, o.press > 0 ? 1 : 0, 6, dt); p.flat = o.flat; this.kin.show(i, p, g); }); this.kin.send();
    const blow = S.g > 0 || S.mode === 'blow', me = R.me, lift = R.glide && R.glide.phase !== 'row'; const n = [0, 0, 0, 0]; for (const w of this.folk) {
      const s = SMALL[w.kind], i = n[w.kind]++; w.low = damp(w.low, blow ? 1 : 0, 6, dt); w.rest -= dt; /* A shield animal swings round to face the water, as its fossils lie (Paterson and others, 2017). */ if (w.kind === 2 && (blow || S.mode === 'warn')) { w.goal = null; w.rest = Math.max(w.rest, 1); w.yaw = wrapAngle(w.yaw + clamp(wrapAngle(S.way + Math.PI - w.yaw) * 1.8, -1.6, 1.6) * dt); } if (!w.goal && w.rest <= 0 && !blow) { const p = PADS[Math.floor(this.r() * (PADS.length - 1))], far = Math.hypot(p.x - w.x, p.z - w.z) < 170, a = this.r() * 6.283, d = far ? p.r * this.r() : 8 + this.r() * 26; w.goal = far ? { x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d } : { x: w.x + Math.sin(a) * d, z: w.z + Math.cos(a) * d }; }
      let want = 0; if (w.goal && !blow) { const dx = w.goal.x - w.x, dz = w.goal.z - w.z, off = wrapAngle(Math.atan2(dx, dz) - w.yaw); if (Math.hypot(dx, dz) < w.length * 0.4) { w.goal = null; w.rest = s.stays * (0.5 + this.r()); } else { w.yaw = wrapAngle(w.yaw + clamp(off * 2, -1.1, 1.1) * dt); w.bend = damp(w.bend, clamp(off, -0.7, 0.7), 3, dt); want = s.pace * (0.7 + w.length * 0.08) * Math.max(0.1, Math.cos(Math.min(1.5, Math.abs(off)))); } } else w.bend = damp(w.bend, w.kind === 0 ? 0.3 * Math.sin(w.phase * 0.35) : 0, 2, dt);
      w.speed = damp(w.speed, want, 3, dt); w.phase += dt * (0.8 + w.speed * 3.4 / Math.sqrt(w.length)); w.x += Math.sin(w.yaw) * w.speed * dt; w.z += Math.cos(w.yaw) * w.speed * dt; const shove = S.g * 9 * dt; w.x += Math.sin(S.way) * shove; w.z += Math.cos(S.way) * shove;
      for (const f of feetBy(w.x, w.z)) { const dx = w.x - f.x, dz = w.z - f.z, d = Math.hypot(dx, dz) || 0.01, r = f.foot + w.length * 0.4; if (d < r) { w.x += (dx / d) * (r - d); w.z += (dz / d) * (r - d); w.goal = null; } } const bodies = lift ? R.rivals : [...R.rivals, { ...me, length: R.L }]; for (const o of bodies) { const dx = w.x - o.x, dz = w.z - o.z, d = Math.hypot(dx, dz) || 0.01, r = o.length * 0.42 + w.length * 0.4; if (d < r) { const k = Math.min(r - d, dt * 30); w.x += (dx / d) * k; w.z += (dz / d) * k; w.goal = null; w.rest = 1; } }
      const f = this.flocks[w.kind]; if (!close(w.x, w.z, 300)) { f.set(i, w as never, 0, 0, 0, 0, 0); continue; } const h = w.length * 0.5, sx = Math.sin(w.yaw), cz = Math.cos(w.yaw), front = g(w.x + sx * h, w.z + cz * h), back = g(w.x - sx * h, w.z - cz * h); f.set(i, { x: w.x, y: (front + back) / 2 + 0.05 - w.low * w.length * 0.02, z: w.z }, w.length, w.yaw, Math.atan2(front - back, w.length), w.phase, clamp(0.25 + w.speed * 0.3), 0, w.bend);
    }
  }
}

/** A sheet of sand raining down through the water. */
function curtains(size: number): THREE.Group {
  const group = new THREE.Group(), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }), q = uv() as any, mask = maskTexture(size), a = texture(mask, vec2(q.x.mul(1.7).add((positionWorld as any).x.mul(0.013)), q.y.mul(0.5).add(time.mul(0.34)))) as any, b = texture(mask, vec2(q.x.mul(4.3).add(0.3), q.y.mul(1.1).add(time.mul(0.55)))) as any, ragged = a.r.sub(0.5).mul(0.3) as any, edge = smoothstep(0.04, 0.4, q.x.add(ragged)).mul(smoothstep(0.96, 0.6, q.x.add(ragged))).mul(smoothstep(1, 0.5, q.y)).mul(smoothstep(0.06, 0.4, q.y)) as any; m.colorNode = (vec4 as any)((mix as any)(vec3(0.5, 0.4, 0.25), vec3(0.86, 0.72, 0.48), b.g), smoothstep(0.42, 0.95, a.g.mul(0.6).add(b.r.mul(0.5))).mul(edge).mul(0.5).mul(STORMY as any));
  for (const f of FALLS) for (let i = 0; i < 6; i++) { const wide = LANE.half + 90, s = new THREE.Mesh(new THREE.PlaneGeometry(wide, 190), m), x = f.x + ((i + 0.5) / 6 - 0.5) * 2 * f.long * 0.9; s.position.set(x, 80, f.side * (wide / 2 - 8)); s.rotation.y = Math.PI / 2 + (i % 2 ? 0.16 : -0.13); s.renderOrder = 4; group.add(s); } return group;
}
/** How far the last storm is under way, 0 to 1. */ const STORMY = uniform(0);

export function buildNilpena(terrain: Terrain, density: number, size: number): { group: THREE.Group; obstacles: Obstacle[]; solids: Solids; company: MatCompany; garden: Garden; update(eye: THREE.Vector3, me: { scale: number; position: THREE.Vector3 }): void; weather(): { murk: number; dark: number; roar: number; x: number; z: number; overcast: number; fall: number } } {
  const group = new THREE.Group(), low = density < 1, company = new MatCompany(terrain, low, size), garden = plantNilpena(terrain, low), falls = curtains(size); group.add(garden.group, falls); const now = { murk: 0, dark: 0, roar: 0, x: 0, z: 0, overcast: 0, fall: 0 };
  return { group, obstacles: [], solids: new Solids(), company, garden,
    update(eye, me) { company.look(eye); garden.update(eye, me, (low ? 170 : 250) * clamp(me.scale ** 0.35, 1, 2)); const R = company.rules; falls.visible = (STORMY.value as number) > 0.01; if (!R) return; (LYING.value as THREE.Vector3).set(R.me.x, R.me.z, R.glide && R.glide.y > 4 ? 0 : R.L * 0.46); const S = R.sky, G = R.glide && R.glide.phase !== 'over' && R.glide.phase !== 'row' ? 1 : 0, k = 0.06, to = (key: keyof typeof now, v: number, rate = k) => { now[key] += (v - now[key]) * rate; }, soon = S.mode === 'warn' ? 1 : 0, C = R.current;
      STORMY.value = (STORMY.value as number) + (G - (STORMY.value as number)) * 0.05; to('murk', G ? 0.3 : S.mode === 'blow' ? 0.34 : soon * 0.1, 0.04); to('dark', G ? 0.16 : S.mode === 'blow' ? 0.2 : soon * 0.12, 0.05); to('roar', G ? 0.62 : S.g > 0 ? 0.35 + 0.5 * S.g : soon * 0.34 + (S.mode === 'blow' ? 0.3 : 0), 0.1); to('overcast', G ? 0.5 : S.mode === 'blow' ? 0.5 : soon * 0.3, 0.04); to('x', G ? 118 : C.x, 0.16); to('z', G ? 0 : C.z, 0.16); to('fall', G ? 5 : 0);
      // Before a gust the water draws everything the other way first, and then it comes.
      const t = S.mode === 'warn' ? -0.3 * clamp(1.4 - S.t / 3) : S.g, x = G ? 0.85 : Math.sin(S.way) * t, z = G ? 0.1 : Math.cos(S.way) * t, f = FLOW.value as THREE.Vector2; f.x += (x - f.x) * 0.09; f.y += (z - f.y) * 0.09; },
    weather: () => now };
}
