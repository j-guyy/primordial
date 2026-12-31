import * as THREE from 'three/webgpu';
import { attribute, cameraViewMatrix, float, mix, normalWorldGeometry, positionWorld, smoothstep, texture, vec2, vec3, vec4 } from 'three/tsl';
import { clamp, lerp, rng, smooth } from '../core/noise.ts';
import { bed, type Mound } from '../game/lagoon.ts';
import { crackTexture } from './flats.ts';
import { maskTexture, mudTexture } from './textures.ts';

const KINDS = 4, TAU = Math.PI * 2;
/** One mound of a unit high and wide, grown from several heads that lean on each other. Every head is covered with round clots, which swell out on all sides, with seams between them. `seam` says how deep in a seam a point lies, how high up, and how far round. */
function heap(seed: number, rings: number, round: number): THREE.BufferGeometry {
  const rand = rng(seed), heads: [number, number, number, number][] = [[0, 0, 0.7, 1]], TALL = 0.68; let turn = rand() * TAU;
  for (let i = 0; i < 6; i++) { turn += TAU / 6 + (rand() - 0.5) * 0.5; const d = lerp(0.42, 0.62, rand()); heads.push([Math.sin(turn) * d, Math.cos(turn) * d, 0.98 - d, lerp(0.45, 0.78, rand())]); }
  // The heads melt into each other a little, or the line between two would be as sharp as a cut.
  const high = (x: number, z: number): number => { let sum = 0; for (const [cx, cz, r, t] of heads) { const d = Math.hypot(x - cx, z - cz) / r; if (d < 1) sum += (t * Math.pow(1 - d ** 2.6, 0.55)) ** 9; } return sum ** (1 / 9); };
  const clots: [number, number, number, number][] = []; for (let k = 0; k < 6000 && clots.length < 230; k++) { const a = rand() * TAU, d = Math.sqrt(rand()), x = Math.sin(a) * d, z = Math.cos(a) * d, y = high(x, z) * TALL, size = lerp(0.09, 0.17, rand() ** 1.6); if (clots.every((c) => Math.hypot(c[0] - x, c[1] - y, c[2] - z) > (c[3] + size) * 0.52)) clots.push([x, y, z, size]); }
  const pos: number[] = [], seams: number[] = [], idx: number[] = [], e = 0.012; for (let i = 0; i <= rings; i++) for (let j = 0; j <= round; j++) {
    const u = Math.pow(i / rings, 0.66), a = ((j % round) / round) * TAU, r = u * (1 + 0.05 * Math.sin(a * 5 + seed) + 0.035 * Math.sin(a * 9)) * 0.96, x = Math.sin(a) * r, z = Math.cos(a) * r, h = high(x, z), n = new THREE.Vector3((high(x - e, z) - high(x + e, z)) * TALL, 2 * e, (high(x, z - e) - high(x, z + e)) * TALL).normalize();
    let first = 9, second = 9; for (const c of clots) { const d = Math.hypot(x - c[0], h * TALL - c[1], z - c[2]) / c[3]; if (d < first) { second = first; first = d; } else if (d < second) second = d; }
    const gap = smooth(0.3, 0, second - first), on = smooth(0.0, 0.14, h), out = on * 0.062 * (Math.sqrt(clamp(1.15 - first * first)) - 0.45 - 0.35 * gap);
    pos.push(x + n.x * out, h + (n.y * out) / TALL - 0.4 * smooth(0.9, 1, u), z + n.z * out); seams.push(gap * on, clamp(h), j / round); if (i < rings && j < round) { const k = i * (round + 1) + j; idx.push(k, k + round + 1, k + 1, k + 1, k + round + 1, k + round + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('seam', new THREE.Float32BufferAttribute(seams, 3)); g.setIndex(idx); g.computeVertexNormals();
  // The seam where the ring closes would show as a line.
  const n = g.attributes.normal; for (let i = 0; i <= rings; i++) { const p = i * (round + 1), q = p + round, v = new THREE.Vector3(n.getX(p) + n.getX(q), n.getY(p) + n.getY(q), n.getZ(p) + n.getZ(q)).normalize(); n.setXYZ(p, v.x, v.y, v.z); n.setXYZ(q, v.x, v.y, v.z); } return g;
}
/** Lime laid down by microbes: a dark, slippery film on whatever faces the light, bare pale rock on the flanks, mud in the seams, and salt on top when the lagoon dries. */
function rock(size: number, crust: any, light: boolean): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial(), p = positionWorld, n = normalWorldGeometry as any, seam = attribute('seam', 'vec3') as any, grain = mudTexture(size), mask = maskTexture(size), side = smoothstep(0.72, 0.52, n.y);
  // From above it is painted straight down, and round the flanks as on a barrel.
  const both = (t: THREE.Texture, wide: number, times: number) => mix(texture(t, p.xz.div(wide)) as any, texture(t, vec2(seam.z.mul(times), p.y.div(wide))) as any, side);
  const knobs = both(crackTexture(), 19, 5) as any, fine = both(grain, 6.1, 16) as any, buds = both(crackTexture(), 5.3, 18) as any, grit = light ? fine : (both(grain, 1.6, 60) as any), wide = texture(mask, p.xz.div(47)) as any, pit = smoothstep(0.42, 0.04, knobs.r.add(fine.a.sub(0.5).mul(0.35))), dent = smoothstep(0.3, 0.02, buds.r.add(grit.a.sub(0.5).mul(0.3))), deep = seam.x.max(pit.mul(0.4)).max(dent.mul(0.42));
  const film = smoothstep(0.2, 0.5, n.y.mul(0.62).add(seam.y.mul(0.28)).add(wide.r.sub(0.5).mul(0.55)).add(knobs.a.sub(0.5).mul(0.4)).sub(deep.mul(0.3))), lime = mix(vec3(0.3, 0.255, 0.175), vec3(0.6, 0.53, 0.4), fine.a.mul(0.5).add(knobs.a.mul(0.35)).add(buds.a.mul(0.25)).add(grit.a.mul(0.3)).sub(0.2)), mat = mix(vec3(0.035, 0.058, 0.03), vec3(0.14, 0.17, 0.06), knobs.a.mul(0.4).add(buds.a.mul(0.35)).add(grit.a.mul(0.45)).sub(0.1));
  // The film is thin and lighter at its edge, where it is still growing.
  const edge = smoothstep(0.02, 0.4, film).mul(smoothstep(0.95, 0.5, film)), mud = smoothstep(0.2, 0.01, seam.y).mul(0.6).max(deep.mul(smoothstep(0.5, 0.9, n.y)).mul(0.4));
  const salt = smoothstep(float(1.1).sub(crust.mul(0.85)), float(1.35).sub(crust.mul(0.85)), fine.a.mul(0.5).add(n.y.mul(0.45)).add(wide.g.mul(0.35))).mul(crust.mul(5).min(1)), skin = mix(mix(lime, mat, film.mul(0.92)), vec3(0.42, 0.34, 0.15), edge.mul(0.35)), shade = float(1).sub(deep.mul(0.68)).mul(smoothstep(-0.05, 0.3, seam.y).mul(0.35).add(0.65));
  m.colorNode = vec4(mix(mix(skin, vec3(0.44, 0.42, 0.33), mud).mul(shade), vec3(0.62, 0.62, 0.59), salt.mul(0.85)), 1); m.roughnessNode = mix(mix(float(0.92), float(0.52), film.mul(deep.oneMinus())), float(0.45), salt); m.metalness = 0;
  const push = knobs.gb.sub(0.5).mul(smoothstep(0.75, 0.1, knobs.r)).mul(0.7).add(buds.gb.sub(0.5).mul(smoothstep(0.7, 0.05, buds.r)).mul(0.75)).add(fine.xy.sub(0.5).mul(0.6)).add(grit.xy.sub(0.5).mul(0.6)) as any, bump = mix(vec3(push.x, 0, push.y), vec3(push.x.mul(0.7), push.y, push.x.mul(0.7)), side); m.normalNode = cameraViewMatrix.mul(vec4((n as any).add(bump).normalize(), 0)).xyz.normalize(); return m;
}

/** All the mounds of the lagoon. Those near the lens are drawn finely, the rest plainly. */
export class Mounds {
  readonly root = new THREE.Group(); private near: THREE.InstancedMesh[]; private far: THREE.InstancedMesh[]; private set: { m: THREE.Matrix4; x: number; z: number; kind: number }[]; private last = new THREE.Vector3(1e9, 0, 0); private reach: number;
  constructor(list: readonly Mound[], size: number, crust: any, light: boolean) {
    const skin = rock(size, crust, light), make = (rings: number, round: number, shade: boolean) => Array.from({ length: KINDS }, (_, k) => { const o = new THREE.InstancedMesh(heap(11 + k * 7, rings, round), skin, Math.ceil(list.length / KINDS)); o.frustumCulled = false; o.receiveShadow = true; o.castShadow = shade; o.count = 0; this.root.add(o); return o; });
    this.reach = light ? 170 : 300; this.near = light ? make(30, 72, true) : make(60, 144, true); this.far = make(14, 34, false);
    this.set = list.map((o, i) => ({ x: o.x, z: o.z, kind: i % KINDS, m: new THREE.Matrix4().compose(new THREE.Vector3(o.x, bed(o.x, o.z) - 0.6, o.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), o.yaw), new THREE.Vector3(o.r * 1.04, o.h * 1.02, o.r * 1.04)) }));
  }
  update(eye: THREE.Vector3): void {
    if (this.last.distanceToSquared(eye) < 100) return; this.last.copy(eye); const n = [0, 0, 0, 0], f = [0, 0, 0, 0];
    for (const o of this.set) { const by = Math.hypot(o.x - eye.x, o.z - eye.z) < this.reach; if (by) this.near[o.kind].setMatrixAt(n[o.kind]++, o.m); else this.far[o.kind].setMatrixAt(f[o.kind]++, o.m); }
    this.near.forEach((o, k) => { o.count = n[k]; o.instanceMatrix.needsUpdate = true; }); this.far.forEach((o, k) => { o.count = f[k]; o.instanceMatrix.needsUpdate = true; });
  }
}
