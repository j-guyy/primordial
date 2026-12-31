import * as THREE from 'three/webgpu';
import { attribute, cameraViewMatrix, float, mix, normalWorldGeometry, positionGeometry, positionWorld, sin, smoothstep, texture, varying, vec2, vec3, vec4 } from 'three/tsl';
import { clamp, fbm, lerp, rng, smooth } from '../core/noise.ts';
import { damp, ground, heat, peat, sinter } from '../game/rhynie-land.ts';
import { maskTexture, mudTexture } from './textures.ts';
import type { Floor } from './terrain.ts';
import { TIDE } from './tide.ts';

type N = any; const TAU = Math.PI * 2;
const sands = new Map<number, THREE.DataTexture>(), CELLS = 34;
/** Packed grains of sand, each with a tone of its own: slope in red and green, tone in blue, height in alpha. Drawn once for each size. */
function sandTexture(size: number): THREE.DataTexture {
  const old = sands.get(size); if (old) return old; const h = new Float32Array(size * size), out = new Uint8Array(size * size * 4), r = (i: number, j: number, k: number) => { const s = Math.sin((((i % CELLS) + CELLS) % CELLS) * 127.1 + (((j % CELLS) + CELLS) % CELLS) * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
  // Grains of three sizes lie over one another: whichever stands highest at a point is seen.
  const seeds = Array.from({ length: CELLS * CELLS }, (_, n) => { const i = n % CELLS, j = Math.floor(n / CELLS), big = r(i, j, 5) ** 2.2; return [r(i, j, 1), r(i, j, 2), 0.42 + 0.52 * big, r(i, j, 3) * Math.PI, 0.62 + 0.38 * r(i, j, 4), r(i, j, 6), 0.25 + 0.5 * big + 0.25 * r(i, j, 7)]; });
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x / size) * CELLS, v = (y / size) * CELLS, a = Math.floor(u), b = Math.floor(v); let top = 0, tone = 0.12;
    for (let j = b - 1; j <= b + 1; j++) for (let i = a - 1; i <= a + 1; i++) { const s = seeds[(((j % CELLS) + CELLS) % CELLS) * CELLS + (((i % CELLS) + CELLS) % CELLS)], dx = u - i - s[0], dy = v - j - s[1], c = Math.cos(s[3]), q = Math.sin(s[3]), p = (dx * c + dy * q) / s[2], w = (dy * c - dx * q) / (s[2] * s[4]), d = (Math.abs(p) ** 2.6 + Math.abs(w) ** 2.6) ** (1 / 2.6); if (d >= 1) continue; const e = s[6] + 0.5 * s[2] * (1 - d * d) ** 0.8 - 0.2; if (e > top) { top = e; tone = 0.15 + 0.85 * s[5]; } }
    h[y * size + x] = clamp(top); out[(y * size + x) * 4 + 2] = tone * 255;
  }
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)], k = size / 90; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const nx = (at(x - 1, y) - at(x + 1, y)) * k, ny = (at(x, y - 1) - at(x, y + 1)) * k, l = Math.hypot(nx, ny, 1), i = (y * size + x) * 4; out[i] = (nx / l * 0.5 + 0.5) * 255; out[i + 1] = (ny / l * 0.5 + 0.5) * 255; out[i + 3] = h[y * size + x] * 255; }
  const t = tiled(out, size); sands.set(size, t); return t;
}
const litters = new Map<number, THREE.DataTexture>();
/** Shreds of dead stem, lying over one another every which way, among crumbs. Channels as for the sand. */
function litterTexture(size: number): THREE.DataTexture {
  const old = litters.get(size); if (old) return old; const h = new Float32Array(size * size), tone = new Float32Array(size * size), out = new Uint8Array(size * size * 4), r = rng(77);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const f = fbm((x / size) * 44, (y / size) * 44, 3, 3, 44); h[y * size + x] = 0.3 * f; tone[y * size + x] = 0.05 + 0.3 * fbm((x / size) * 90, (y / size) * 90, 2, 9, 90); }
  // Long shreds first, then ever smaller ones on top.
  for (let n = 0; n < 3400; n++) {
    const k = n / 3400, L = lerp(0.075, 0.008, k ** 0.55) * (0.6 + 0.8 * r()), W = Math.min(L * 0.4, lerp(0.009, 0.0045, k) * (0.5 + r())), x = r(), y = r(), a = r() * TAU, bend = (r() - 0.5) * 0.5, base = 0.16 + 0.42 * r(), t = 0.12 + 0.88 * r() ** 2.2, c = Math.cos(a), s = Math.sin(a), e = Math.ceil((L + W) * size);
    for (let j = -e; j <= e; j++) for (let i = -e; i <= e; i++) { const u = (i * c + j * s) / size / L, v = ((j * c - i * s) / size - bend * L * u * u) / W; if (Math.abs(u) > 1 - 0.18 * Math.abs(Math.sin(v * 5 + n)) || Math.abs(v) > 1) continue; const q = ((Math.round(y * size) + j + size) % size) * size + ((Math.round(x * size) + i + size) % size), z = base + 0.3 * Math.sqrt(1 - v * v) + 0.04 * Math.sin(v * 9); if (z > h[q]) { h[q] = z; tone[q] = t * (0.78 + 0.22 * Math.sin(v * 7 + n)); } }
  }
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)], k = size / 120; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const nx = (at(x - 1, y) - at(x + 1, y)) * k, ny = (at(x, y - 1) - at(x, y + 1)) * k, l = Math.hypot(nx, ny, 1), i = (y * size + x) * 4; out[i] = (nx / l * 0.5 + 0.5) * 255; out[i + 1] = (ny / l * 0.5 + 0.5) * 255; out[i + 2] = clamp(tone[y * size + x]) * 255; out[i + 3] = clamp(h[y * size + x]) * 255; }
  const t = tiled(out, size); litters.set(size, t); return t;
}
const tiled = (out: Uint8Array<ArrayBuffer>, size: number): THREE.DataTexture => { const t = new THREE.DataTexture(out, size, size, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
let plan: THREE.DataTexture | null = null; const WIDE = 2400, PLAN = 256;
/** The whole land from above: heat, damp, sinter and peat, so that one look tells the ground what it is made of. */
function landPlan(): THREE.DataTexture {
  if (plan) return plan; const d = new Uint8Array(PLAN * PLAN * 4); for (let j = 0; j < PLAN; j++) for (let i = 0; i < PLAN; i++) { const x = ((i + 0.5) / PLAN - 0.5) * WIDE, z = ((j + 0.5) / PLAN - 0.5) * WIDE; d.set([heat(x, z), damp(x, z), sinter(x, z), peat(x, z)].map((v) => clamp(v) * 255), (j * PLAN + i) * 4); }
  plan = new THREE.DataTexture(d, PLAN, PLAN, THREE.RGBAFormat); plan.magFilter = THREE.LinearFilter; plan.minFilter = THREE.LinearFilter; plan.needsUpdate = true; return plan;
}

/**
 * Wet sand and peat, films of slime, and white stone with orange and brown mats where the water is hot. Six looks at a texture, as many as lime mud needs.
 * The colours of the mats are those of living springs (Channing 2018), so at Rhynie they are a guess.
 */
function hotGround(size: number): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0 }), p = positionWorld.xz as N, map = texture(landPlan(), p.div(WIDE).add(0.5)) as N, big = texture(maskTexture(size), p.div(137)) as N, mid = texture(maskTexture(size), p.yx.mul(vec2(1, -1)).div(37).add(0.31)) as N;
  const sand = texture(sandTexture(size), p.div(17.3).add(big.rg.mul(0.08))) as N, chaff = texture(litterTexture(size), vec2(p.x.mul(0.83).sub(p.y.mul(0.56)), p.x.mul(0.56).add(p.y.mul(0.83))).div(31)) as N, clod = texture(mudTexture(size), p.div(12.7)) as N;
  const hot = map.r as N, white = smoothstep(0.35, 0.65, map.b.add(big.r.sub(0.5).mul(0.5)).add(clod.a.sub(0.5).mul(0.25))) as N, above = (positionWorld.y as N).sub(TIDE.level), dug = smoothstep(0.05, 0.4, attribute('dug', 'float')) as N;
  // Peat lies in heaps and as crumbs in the hollows between the grains.
  const rich = smoothstep(0.42, 0.62, map.a.mul(0.5).add(big.g.mul(0.42)).add(mid.r.mul(0.24)).add(clod.a.sub(0.5).mul(0.22))).mul(white.oneMinus()) as N, crumbs = smoothstep(0.5, 0.66, clod.a.add(mid.a.sub(0.5).mul(0.3)).add(rich.mul(0.25))) as N;
  const wet = smoothstep(float(0.35), float(0.95), map.g.add(mid.g.sub(0.5).mul(0.35))).max(smoothstep(3.4, 0.4, above)).max(smoothstep(0.2, 0.6, hot).mul(0.8)) as N;
  const quartz = mix(mix(vec3(0.12, 0.066, 0.03), vec3(0.37, 0.25, 0.13), smoothstep(0.1, 0.6, sand.b)), vec3(0.58, 0.49, 0.36), smoothstep(0.6, 1.05, sand.b)).mul(smoothstep(0.02, 0.8, sand.a).mul(1.25).add(0.12)).mul(big.g.mul(0.35).add(0.8))as N, earth = mix(mix(vec3(0.018, 0.011, 0.007), vec3(0.105, 0.052, 0.022), smoothstep(0.02, 0.35, chaff.b)), vec3(0.36, 0.225, 0.1), smoothstep(0.4, 0.95, chaff.b)).mul(smoothstep(0.02, 0.62, chaff.a).mul(0.95).add(0.18)).mul(clod.a.mul(0.7).add(0.62)) as N;
  const peaty = smoothstep(-0.12, 0.12, rich.mul(1.25).max(crumbs.mul(0.35)).sub(sand.a.mul(0.62)).sub(sand.b.mul(0.42)).sub(0.04)) as N; let c: N = mix(quartz, earth, peaty), relief: N = sand.xy.sub(0.5).mul(1.5).mul(peaty.oneMinus()).add(clod.xy.sub(0.5).mul(0.4)).add(chaff.xy.sub(0.5).mul(peaty).mul(1.7));
  // White stone: thin layers one over the other, stained where water has stood on them.
  const layers = sin((positionWorld.y as N).mul(4.4).add(big.r.mul(16)).add(mid.r.mul(9)).add(clod.a.mul(3))).mul(smoothstep(0.3, 0.6, mid.g)) as N, steep = (normalWorldGeometry as N).xz as N, stone = mix(vec3(0.36, 0.34, 0.3), vec3(0.8, 0.78, 0.73), clod.a.mul(0.7).add(layers.mul(steep.length()).mul(0.3)).add(big.g.mul(0.35)).sub(0.05).clamp(0, 1)).mul(clod.b.sub(0.5).mul(1.5).add(1).clamp(0.45, 1.3)).mul(sand.a.mul(0.5).add(0.72)) as N;
  c = mix(c, stone, white); relief = mix(relief, clod.xy.sub(0.5).mul(1.1).add(steep.mul(layers).mul(0.55)).add(sand.xy.sub(0.5).mul(0.6)), white);
  // Films of living slime: black green where it is cool, beige, then orange and brown towards the heat, and bare stone where nothing lives.
  const film = smoothstep(0.5, 0.6, mid.r.mul(0.6).add(big.b.mul(0.12)).add(clod.a.mul(0.22)).add(wet.mul(0.24)).sub(0.16)).mul(smoothstep(0.4, 0.8, wet)).mul(mix(float(1), float(0.35), white)) as N, glow = smoothstep(0.16, 0.34, hot).mul(smoothstep(0.98, 0.72, hot)).mul(smoothstep(0.28, 0.5, mid.r.mul(0.6).add(big.r.mul(0.35)).add(clod.a.mul(0.25)).sub(0.06))) as N;
  const slime = mix(vec3(0.006, 0.017, 0.011), vec3(0.03, 0.062, 0.02), clod.a.mul(0.7).add(mid.g.mul(0.4))) as N, warm = mix(mix(vec3(0.33, 0.24, 0.11), vec3(0.5, 0.17, 0.022), smoothstep(0.22, 0.46, hot.add(mid.g.sub(0.5).mul(0.16)))), vec3(0.13, 0.042, 0.014), smoothstep(0.52, 0.8, hot.add(clod.a.sub(0.5).mul(0.3)))).mul(clod.a.mul(0.9).add(0.45)) as N;
  c = mix(c, slime, film.mul(glow.oneMinus()).mul(0.92)); c = mix(c, warm, glow.mul(0.9)); const skin = film.max(glow) as N; relief = mix(relief, clod.xy.sub(0.5).mul(0.8).add(mid.a.sub(0.5).mul(0.2)), skin.mul(0.8));
  // Water darkens the ground and stands in the lowest gaps between the grains, where it shines.
  c = c.mul(mix(float(1), mix(float(0.42), float(0.82), white), wet)); c = mix(c, c.mul(0.5), dug.mul(0.7)); const low = mix(sand.a, clod.a, rich.max(white)) as N, pond = smoothstep(float(0.02), float(0.4), wet.mul(0.78).sub(low.mul(0.62)).add(big.g.sub(0.5).mul(0.3))) as N; relief = relief.mul(mix(float(1), float(0.12), pond));
  m.colorNode = vec4(c.mul(mix(float(1), float(0.72), pond)), 1); m.roughnessNode = mix(mix(float(0.92), float(0.5), wet.mul(0.8).max(skin.mul(0.7))), float(0.07), pond.mul(0.95)); m.normalNode = (cameraViewMatrix as N).mul(vec4((normalWorldGeometry as N).add((vec3 as N)(relief.x, 0, relief.y)).normalize(), 0)).xyz.normalize(); return m;
}
export const RHYNIE_FLOOR: Floor = { size: 160, cells: 400, deep: 0.8, heap: 0.4, height: ground, material: hotGround, span: 2600, coarse: 13 };

/** What lies loose on the ground round the eye: grains of sand, crumbs of peat and shreds of stem. It always lies in the same places. */
export class Loose {
  readonly group = new THREE.Group(); private rows: { mesh: THREE.InstancedMesh; tone: THREE.InstancedBufferAttribute }[]; private terrain: { height(x: number, z: number): number }; private last = new THREE.Vector3(1e9, 0, 0); private reach: number; private gap: number;
  constructor(terrain: { height(x: number, z: number): number }, density: number) {
    this.terrain = terrain; this.reach = density < 0.7 ? 34 : 52; this.gap = density < 0.7 ? 1.9 : 1.5; const most = Math.ceil((2 * this.reach / this.gap + 2) ** 2);
    const grit = (seed: number): THREE.BufferGeometry => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position as THREE.BufferAttribute, r = rng(seed), at = new Map<string, number>(); for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(2)} ${p.getY(i).toFixed(2)} ${p.getZ(i).toFixed(2)}`, f = at.get(k) ?? at.set(k, 0.8 + 0.34 * r()).get(k)!; p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.85, p.getZ(i) * f); } g.computeVertexNormals(); return g; };
    // A shred of stem: a short split tube, frayed at its ends.
    const shred = (): THREE.BufferGeometry => { const g = new THREE.PlaneGeometry(1, 2, 3, 6), p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const a = p.getX(i) * 2.6, y = p.getY(i); p.setXYZ(i, Math.sin(a) * 0.09 * (1.15 - 0.4 * y * y) + 0.12 * Math.sin(y * 1.7), Math.cos(a) * 0.08 + 0.06 * Math.sin(y * 2.3), y + (Math.abs(y) > 0.9 ? 0.2 * Math.sin(a * 5) : 0)); } g.computeVertexNormals(); return g; };
    this.rows = [[grit(3), false], [shred(), true]].map(([g, plant]) => { const geo = g as THREE.BufferGeometry, tone = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute; geo.setAttribute('tone', tone); const m = new THREE.MeshStandardNodeMaterial({ side: plant ? THREE.DoubleSide : THREE.FrontSide }), t = varying(attribute('tone', 'vec4')) as N, g3 = positionGeometry as N; m.colorNode = vec4(t.rgb.mul(plant ? sin(g3.x.mul(60)).mul(0.18).add(0.9) : g3.y.mul(0.3).add(0.85)), 1); m.roughnessNode = t.w; const mesh = new THREE.InstancedMesh(geo, m, most); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.count = 0; mesh.name = plant ? 'shreds' : 'grains'; this.group.add(mesh); return { mesh, tone }; });
  }
  update(eye: THREE.Vector3): void {
    if (Math.hypot(eye.x - this.last.x, eye.z - this.last.z) < 4) return; this.last.copy(eye); const { reach: R, gap: G } = this, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), n = [0, 0], a = new THREE.Vector3(), s = new THREE.Vector3();
    for (let j = Math.floor((eye.z - R) / G); j <= (eye.z + R) / G; j++) for (let i = Math.floor((eye.x - R) / G); i <= (eye.x + R) / G; i++) {
      const h = (k: number) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); }, x = (i + h(1)) * G, z = (j + h(2)) * G, d = Math.hypot(x - eye.x, z - eye.z); if (d > R) continue; const drift = fbm(x / 9 + 700, z / 9 + 700, 2, 5), pick = h(3); if (pick > smooth(0.3, 0.7, drift) * 1.05) continue;
      const white = sinter(x, z), rich = peat(x, z), kind = h(4) < 0.1 + 0.3 * rich * (1 - white) ? 1 : 0, row = this.rows[kind], size = kind ? 0.5 + 1.7 * h(5) ** 2 : 0.15 + 0.36 * h(5) ** 2.5, fade = smooth(R, R * 0.72, d), y = this.terrain.height(x, z); if (n[kind] >= row.mesh.instanceMatrix.count) continue;
      q.setFromEuler(e.set(h(6) * (kind ? 0.5 : 6), h(7) * 6.28, h(8) * (kind ? 0.5 : 6))); m.compose(a.set(x, y + size * (kind ? 0.08 : 0.25), z), q, s.set(size * fade, size * fade * (kind ? 1 : 0.6 + 0.4 * h(11)), size * fade * (kind ? 1 : 0.65 + 0.5 * h(12)))); row.mesh.setMatrixAt(n[kind], m); const wet = y < 2.5 ? 0.68 : 0.88, crumb = h(9) < 0.04 + 0.34 * rich, k = h(10), c = kind ? [lerp(0.06, 0.3, k), lerp(0.034, 0.19, k), lerp(0.016, 0.085, k)] : crumb && white < 0.5 ? [0.07 + 0.09 * k, 0.038 + 0.055 * k, 0.02 + 0.022 * k] : white > 0.5 ? [0.6 + 0.15 * k, 0.57 + 0.15 * k, 0.5 + 0.15 * k] : k > 0.6 ? [0.5, 0.42, 0.3] : [0.17 + 0.3 * k, 0.1 + 0.24 * k, 0.045 + 0.15 * k]; row.tone.setXYZW(n[kind], c[0] * wet, c[1] * wet, c[2] * wet, kind || crumb ? 0.85 : 0.5); n[kind]++;
    }
    this.rows.forEach((r, k) => { r.mesh.count = n[k]; r.mesh.instanceMatrix.needsUpdate = true; r.tone.needsUpdate = true; });
  }
}
