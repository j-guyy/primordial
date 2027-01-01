import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, cameraViewMatrix, float, mix, normalView, normalWorld, normalWorldGeometry, positionGeometry, positionLocal, positionWorld, sin, smoothstep, texture, uniform, varying, vec2, vec3, vec4 } from 'three/tsl';
import { clamp, fbm, lerp, noise2, rng, smooth } from '../core/noise.ts';
import { damp, ground, heat, peat, sinter } from '../game/rhynie-land.ts';
import { SUNLIT } from './air.ts';
import { sub, unit, type V3 } from './footing.ts';
import { maskTexture, mudTexture } from './textures.ts';
import type { Floor } from './terrain.ts';
import { TIDE } from './tide.ts';

type N = any; const TAU = Math.PI * 2;
const sands = new Map<number, THREE.DataTexture>(), CELLS = 34;
/** Packed grains of sand, each with a tone of its own: slope in red and green, tone in blue, height in alpha. Drawn once for each size. */
export function sandTexture(size: number): THREE.DataTexture {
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
 * Wet sand, bare mud, peat, films of slime, and white stone with orange and brown mats where the water is hot. Seven looks at a texture, and an eighth on
 * the high setting. The colours of the mats are those of living springs (Channing 2018), so at Rhynie they are a guess, as is where each patch of mud, film and crust lies.
 */
function hotGround(size: number): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0 }), p = positionWorld.xz as N, map = texture(landPlan(), p.div(WIDE).add(0.5)) as N, big = texture(maskTexture(size), p.div(137)) as N, mid = texture(maskTexture(size), p.yx.mul(vec2(1, -1)).div(37).add(0.31)) as N;
  // Close to the eye the grains stand up: what is seen of them shifts with their height and the way one looks. A blurred height will do, and with a sharp one their rims would show twice. The light setting goes without, as it costs one more look.
  const off = (cameraPosition as N).sub(positionWorld) as N, far = off.length() as N, close = smoothstep(16, 4, far) as N, lie = p.div(17.3).add(big.rg.mul(0.08)) as N, lean = off.xz.div(off.y.max(far.mul(0.5)).max(0.01)) as N;
  const sand = texture(sandTexture(size), size > 512 ? lie.add(lean.mul((texture(sandTexture(size), lie).level(float(Math.log2(size) - 6)) as N).a.sub(0.4)).mul(close).mul(0.13 / 17.3)) : lie) as N, chaff = texture(litterTexture(size), vec2(p.x.mul(0.83).sub(p.y.mul(0.56)), p.x.mul(0.56).add(p.y.mul(0.83))).div(31)) as N, clod = texture(mudTexture(size), p.div(12.7)) as N;
  // Silt: the same packed grains, twenty times smaller and turned. They show only from so near that a millimetre fills the picture, as the smallest animals here are half a millimetre long.
  const silt = texture(sandTexture(size), vec2(p.y.mul(0.94).add(p.x.mul(0.34)), p.y.mul(0.34).sub(p.x.mul(0.94))).div(size > 512 ? 0.83 : 2.1)) as N, dust = mix(float(0.5), silt.a, close) as N;
  const hot = map.r as N, crust = smoothstep(0.67, 0.75, mid.g.oneMinus().mul(0.55).add(big.g.mul(0.42)).add(clod.a.sub(0.44).mul(0.5))).mul(0.3) as N, white = smoothstep(0.35, 0.65, map.b.add(big.r.sub(0.5).mul(0.5)).add(clod.a.sub(0.5).mul(0.25))).max(crust) as N, above = (positionWorld.y as N).sub(TIDE.level), dug = smoothstep(0.05, 0.4, attribute('dug', 'float')) as N;
  // Peat lies in heaps and as crumbs in the hollows between the grains. Bare mud drowns the sand in wide patches, and only the largest grains look out of it.
  const rich = smoothstep(0.42, 0.62, map.a.mul(0.5).add(big.g.mul(0.42)).add(mid.r.mul(0.24)).add(clod.a.sub(0.5).mul(0.22))).mul(white.oneMinus()) as N, bare = smoothstep(0.43, 0.6, big.r.mul(0.5).add(mid.g.mul(0.42)).add(clod.a.sub(0.44).mul(0.5))) as N, crumbs = smoothstep(0.5, 0.66, clod.a.add(mid.a.sub(0.5).mul(0.3)).add(rich.mul(0.25))) as N;
  const wet = smoothstep(float(0.35), float(0.95), map.g.add(mid.g.sub(0.5).mul(0.35))).max(smoothstep(3.4, 0.4, above)).max(smoothstep(0.2, 0.6, hot).mul(0.8)) as N;
  // Quartz is grey where it is wet, and a few grains are stained by iron. Between them it is dark.
  const quartz = mix(mix(vec3(0.03, 0.028, 0.025), vec3(0.15, 0.13, 0.102), smoothstep(0.1, 0.55, sand.b)), vec3(0.36, 0.34, 0.295), smoothstep(0.66, 1.02, sand.b)).mul(mix(vec3(1), vec3(1.18, 0.94, 0.72), smoothstep(0.36, 0.42, sand.b).mul(smoothstep(0.56, 0.5, sand.b)))).mul(smoothstep(0.08, 0.72, sand.a).mul(1.2).add(0.07)).mul(big.g.mul(0.5).add(0.72)).mul(dust.mul(0.24).add(0.88)) as N;
  const shreds = mix(mix(vec3(0.012, 0.009, 0.007), vec3(0.046, 0.036, 0.029), smoothstep(0.02, 0.35, chaff.b)), vec3(0.17, 0.145, 0.113), smoothstep(0.4, 0.95, chaff.b)).mul(smoothstep(0.02, 0.62, chaff.a).mul(0.95).add(0.18)) as N, mud = mix(vec3(0.016, 0.0155, 0.014), vec3(0.066, 0.058, 0.046), clod.a.sub(0.44).mul(1.7).add(mid.a.sub(0.5).mul(0.5)).add(0.4).clamp(0, 1)) as N, earth = mix(mud, shreds, rich.mul(0.9).add(0.05)).mul(clod.a.mul(0.7).add(0.62)).mul(mix(float(1), silt.a.mul(0.55).add(silt.b.mul(0.3)).add(0.55), close)) as N;
  const peaty = smoothstep(-0.12, 0.12, rich.mul(1.25).max(bare.mul(1.02)).max(crumbs.mul(0.35)).sub(sand.a.mul(0.62)).sub(sand.b.mul(0.42)).sub(0.04)) as N; let c: N = mix(quartz, earth, peaty), relief: N = sand.xy.sub(0.5).mul(mix(float(1.5), float(2.1), close)).mul(peaty.oneMinus()).add(clod.xy.sub(0.5).mul(0.4)).add(chaff.xy.sub(0.5).mul(peaty).mul(rich.mul(1.3).add(0.3)));
  // White stone: thin layers one over the other, stained where water has stood on them. Away from the spring it is no more than a thin, dull crust.
  const layers = sin((positionWorld.y as N).mul(4.4).add(big.r.mul(16)).add(mid.r.mul(9)).add(clod.a.mul(3))).mul(smoothstep(0.3, 0.6, mid.g)) as N, steep = (normalWorldGeometry as N).xz as N, stone = mix(vec3(0.33, 0.33, 0.31), vec3(0.78, 0.78, 0.75), clod.a.mul(0.7).add(layers.mul(steep.length()).mul(0.3)).add(big.g.mul(0.35)).sub(0.05).clamp(0, 1)).mul(clod.b.sub(0.5).mul(1.5).add(1).clamp(0.45, 1.3)).mul(sand.a.mul(0.5).add(0.72)).mul(mix(float(1), silt.a.mul(1.25).add(silt.b.mul(0.35)).sub(0.12).max(0.1), close)) as N;
  c = mix(c, stone.mul(close.mul(-0.5).add(1)), white); /* From so near, folds a centimetre long are only smears: there it is fine grains that show. */ relief = mix(relief, clod.xy.sub(0.5).mul(close.mul(-0.85).add(1.1)).add(steep.mul(layers).mul(0.55).mul(close.oneMinus())).add(sand.xy.sub(0.5).mul(close.mul(0.5).add(0.6))), white);
  // Films of living slime: black green where it is cool, beige, then orange and brown towards the heat, and bare stone where nothing lives. They also creep over the mud, which never dries out.
  const film = smoothstep(0.5, 0.6, mid.r.mul(0.6).add(big.b.mul(0.12)).add(clod.a.mul(0.22)).add(wet.mul(0.24)).sub(0.16)).mul(smoothstep(0.4, 0.8, wet).max(bare.mul(peaty).mul(0.75))).mul(mix(float(1), float(0.35), white)) as N, glow = smoothstep(0.16, 0.34, hot).mul(smoothstep(0.98, 0.72, hot)).mul(smoothstep(0.28, 0.5, mid.r.mul(0.6).add(big.r.mul(0.35)).add(clod.a.mul(0.25)).sub(0.06))) as N;
  const slime = mix(vec3(0.008, 0.02, 0.012), vec3(0.036, 0.07, 0.024), clod.a.mul(0.7).add(mid.g.mul(0.4))).mul(dust.mul(0.6).add(0.7)) as N, warm = mix(mix(vec3(0.33, 0.24, 0.11), vec3(0.5, 0.17, 0.022), smoothstep(0.22, 0.46, hot.add(mid.g.sub(0.5).mul(0.16)))), vec3(0.13, 0.042, 0.014), smoothstep(0.52, 0.8, hot.add(clod.a.sub(0.5).mul(0.3)))).mul(clod.a.mul(0.9).add(0.45)) as N;
  c = mix(c, slime, film.mul(glow.oneMinus()).mul(0.92)); c = mix(c, warm, glow.mul(0.9)); const skin = film.max(glow) as N; relief = mix(relief, clod.xy.sub(0.5).mul(0.8).add(mid.a.sub(0.5).mul(0.2)), skin.mul(0.8));
  // The grains of silt stand out in mud, and are no more than small pits on the quartz.
  relief = relief.add(silt.xy.sub(0.5).mul(close).mul(mix(float(0.08), float(0.27), peaty.max(white))).mul(skin.mul(-0.6).add(1)));
  // Water darkens the ground and stands in the lowest gaps between the grains, where it shines.
  c = c.mul(mix(float(1), mix(float(0.5), float(0.82), white), wet)); c = mix(c, c.mul(0.5), dug.mul(0.7)); const low = mix(sand.a, clod.a, rich.max(white).max(bare)) as N, pond = smoothstep(float(0.02), float(0.4), wet.mul(0.78).sub(low.mul(0.62)).add(big.g.sub(0.5).mul(0.3))) as N; relief = relief.mul(mix(float(1), float(0.12), pond));
  m.colorNode = vec4(c.mul(mix(float(1), float(0.72), pond)), 1); /* Seen by half a millimetre, wet mud would be one white glare. */ m.roughnessNode = mix(float(0), float(0.8), close).max(mix(mix(mix(float(0.74), float(0.6), peaty), float(0.45), wet.mul(0.8).max(skin.mul(0.7))), float(0.07), pond.mul(0.95))); m.normalNode = (cameraViewMatrix as N).mul(vec4((normalWorldGeometry as N).add((vec3 as N)(relief.x, 0, relief.y)).normalize(), 0)).xyz.normalize(); return m;
}
export const RHYNIE_FLOOR: Floor = { size: 160, cells: 400, deep: 0.8, heap: 0.4, height: ground, material: hotGround, span: 2600, coarse: 13 };

interface Heights { height(x: number, z: number): number }
/** A closed lump: how far out its skin lies each way. Its light comes from that shape and not from its flat faces, so that a few faces are enough. */
function lump(detail: number, r: (d: V3) => number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position as THREE.BufferAttribute, n = g.attributes.normal as THREE.BufferAttribute, at = (d: V3): V3 => { const u = unit(d), k = r(u); return [u[0] * k, u[1] * k, u[2] * k]; };
  for (let i = 0; i < p.count; i++) { const d = unit([p.getX(i), p.getY(i), p.getZ(i)]), a = unit(Math.abs(d[1]) > 0.8 ? [0, d[2], -d[1]] : [d[2], 0, -d[0]]), b: V3 = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]], e = 0.05, off = (v: V3, k: number): V3 => at([d[0] + v[0] * k, d[1] + v[1] * k, d[2] + v[2] * k]), u = sub(off(a, e), off(a, -e)), w = sub(off(b, e), off(b, -e)); let m = unit([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]); if (m[0] * d[0] + m[1] * d[1] + m[2] * d[2] < 0) m = [-m[0], -m[1], -m[2]]; p.setXYZ(i, ...at(d)); n.setXYZ(i, ...m); }
  g.deleteAttribute('uv'); return g;
}
/** A grain of quartz: a ball worn flat on a dozen sides, with rounded edges between them. */
const quartzShape = (seed: number) => { const r = rng(seed), flats = Array.from({ length: 12 }, () => [...unit([r() - 0.5, r() - 0.5, r() - 0.5]), 0.7 + 0.28 * r()]); return (d: V3): number => { let s = 0.5; for (const f of flats) s += Math.max(0, (d[0] * f[0] + d[1] * f[1] + d[2] * f[2]) / f[3]) ** 8; return s ** (-1 / 8); }; };
/** A crumb of peat: rotted scraps stuck together. */
const crumbShape = (d: V3): number => 0.66 + 0.2 * Math.sin(d[0] * 5.1 + 2 * Math.sin(d[1] * 4 + 1)) * Math.sin(d[2] * 4.6 + d[1] * 3) + 0.13 * Math.sin(d[1] * 11 + d[0] * 6) * Math.sin(d[2] * 12 + 2) + 0.12 * Math.abs(d[0]);

/** Where the player is, and how long. */
const walker = uniform(new THREE.Vector4(1e6, 0, 0, 1));
/** Round about a very small player a loose bit is never much bigger than its head, or it would stand between it and the eye. Further off they grow to their full size. */
const humble = (): N => { const at = attribute('spot', 'vec4') as N, w = walker as N, d = (vec3 as N)(at.x, at.y, at.z).sub(w.xyz).length(), most = mix(w.w.mul(0.13), float(4), smoothstep(w.w.mul(1.5).add(1), w.w.mul(6).add(5), d)), k = most.div(at.w).min(1); return mix((vec3 as N)(at.x, at.y.sub(at.w.mul(k.oneMinus()).mul(0.2)), at.z), positionLocal, k); };

/**
 * How a loose bit takes the light. Quartz lets it through: it glows on the side away from the sun, and its middle shows the dark ground behind it.
 * Peat drinks it. Both are dark and shiny where they stand in the damp.
 */
function loosely(kind: 'quartz' | 'crumb' | 'shred'): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ positionNode: humble(), side: kind === 'shred' ? THREE.DoubleSide : THREE.FrontSide }), t = varying(attribute('tone', 'vec4')) as N, sit = varying(attribute('sit', 'vec4')) as N, g = positionGeometry as N, seed = sit.z.mul(40) as N, up = (positionWorld.y as N).sub(sit.x), foot = smoothstep(sit.y.mul(0.5).add(0.05), float(0), up).mul(sit.w.mul(0.6).add(0.4)) as N, see = (positionWorld as N).sub(cameraPosition).normalize() as N, sun = SUNLIT.way as N, n = (normalWorld as N).normalize() as N;
  if (kind === 'shred') {
    // Threads run along it, and it is torn where it ends.
    const thread = sin(g.x.mul(95).add(seed)).mul(0.5).add(0.5).mul(sin(g.x.mul(41).add(g.z.mul(2.2)).add(seed.mul(1.7))).mul(0.5).add(0.5)) as N, rot = sin(g.z.mul(5.3).add(seed)).mul(sin(g.x.mul(16).add(g.z.mul(2.1)).add(seed.mul(2)))).mul(0.5).add(0.5) as N, end = sin(g.x.mul(67).add(seed)).mul(0.11).add(sin(g.x.mul(23).sub(seed)).mul(0.09)).add(0.8) as N;
    m.colorNode = vec4(t.rgb.mul(thread.mul(0.75).add(0.55)).mul(mix(float(0.5), float(1.15), rot)).mul(mix(float(1), float(0.45), foot)), smoothstep(end.add(0.02), end.sub(0.02), g.z.abs())); m.alphaTest = 0.5; m.roughnessNode = mix(float(0.88), float(0.4), foot); m.normalNode = (normalView as N).add((vec3 as N)(thread.sub(0.4).mul(0.5), rot.sub(0.5).mul(0.3), 0)).normalize(); m.emissiveNode = t.rgb.mul(vec3(1.3, 1, 0.55)).mul(see.dot(sun).max(0).pow(2).mul(0.5).add(0.06)).mul(SUNLIT.on).mul(thread.mul(0.6).add(0.3)); return m;
  }
  const a = (sin as N)(g.yzx.mul(7.3).add(seed)) as N, b = (sin as N)(g.zxy.mul(15.7).add(a.mul(1.6)).add(seed.mul(1.3))) as N;
  if (kind === 'crumb') { const c = (sin as N)(g.xyz.mul(37).add(b.mul(2))) as N, pit = a.x.mul(b.y).add(b.z.mul(c.x).mul(0.6)).mul(0.5).add(0.5) as N; m.colorNode = vec4(t.rgb.mul(smoothstep(0.1, 0.95, pit).mul(1.35).add(0.25)).mul(mix(float(1), float(0.45), foot)), 1); m.roughnessNode = mix(float(0.95), float(0.45), foot); m.normalNode = (normalView as N).add(b.mul(0.26)).add(c.mul(0.2)).normalize(); return m; }
  // Little clouds and cracks inside, a stain of iron in its hollows, and shallow chips in its skin.
  const cloud = a.x.mul(a.y).add(b.z.mul(0.5)).mul(0.5).add(0.5).clamp(0, 1) as N, core = n.dot(see).abs() as N, stain = smoothstep(0.72, 0.95, b.x.mul(0.5).add(0.5)) as N, clear = t.w as N;
  const skin = mix(t.rgb.mul(1.12), t.rgb.mul(vec3(0.85, 0.55, 0.3)), stain.mul(0.4).mul(clear)).mul(cloud.mul(0.2).add(0.87)) as N, deep = t.rgb.mul(vec3(0.62, 0.45, 0.27)).mul(cloud.mul(0.5).add(0.45)) as N;
  m.colorNode = vec4((mix(skin, deep, core.mul(core).mul(clear)) as N).mul(mix(float(1), float(0.4), foot)), 1); m.roughnessNode = mix(mix(float(0.5), float(0.3), clear), float(0.1), foot); m.normalNode = (normalView as N).add(a.mul(0.05)).add(b.mul(0.06)).normalize();
  m.emissiveNode = t.rgb.mul(vec3(1.15, 0.95, 0.65)).mul(see.dot(sun).max(0).pow(2).mul(core.oneMinus().mul(0.5).add(0.12)).add(n.dot(sun).mul(-0.5).add(0.5).mul(0.13))).mul(cloud.mul(0.6).add(0.5)).mul(clear.mul(0.7).add(0.3)).mul(SUNLIT.on); return m;
}

/** What lies loose on the ground round the eye: grains of sand, crumbs of peat and shreds of stem. It always lies in the same places. */
export class Loose {
  readonly group = new THREE.Group(); private rows: { mesh: THREE.InstancedMesh; tone: THREE.InstancedBufferAttribute; sit: THREE.InstancedBufferAttribute; spot: THREE.InstancedBufferAttribute }[]; private terrain: Heights; private last = new THREE.Vector3(1e9, 0, 0); private reach: number; private gap: number; private close: number;
  constructor(terrain: Heights, density: number) {
    const low = density < 0.7; this.terrain = terrain; this.reach = low ? 34 : 52; this.gap = low ? 1.9 : 1.5; this.close = low ? 11 : 20; const most = Math.ceil((2 * this.reach / this.gap + 2) ** 2), worn = quartzShape(3);
    // A shred of stem: a short split tube.
    const shred = (): THREE.BufferGeometry => { const g = new THREE.PlaneGeometry(1, 2, 4, 7), p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const a = p.getX(i) * 2.6, y = p.getY(i); p.setXYZ(i, Math.sin(a) * 0.1 * (1.1 - 0.35 * y * y + 0.12 * Math.sin(y * 6)) + 0.12 * Math.sin(y * 1.7), Math.cos(a) * 0.08 + 0.05 * Math.sin(y * 2.3) + 0.02 * Math.sin(y * 9 + a), y); } g.computeVertexNormals(); g.deleteAttribute('uv'); return g; };
    // The same grain with many faces and with few, for near the eye and further off.
    this.rows = ([['grains', lump(low ? 3 : 4, worn), 'quartz'], ['grains, further off', lump(1, worn), 'quartz'], ['crumbs', lump(low ? 2 : 4, crumbShape), 'crumb'], ['shreds', shred(), 'shred']] as const).map(([name, geo, kind]) => { const live = () => new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute, tone = live(), sit = live(), spot = live(); geo.setAttribute('tone', tone); geo.setAttribute('sit', sit); geo.setAttribute('spot', spot); const mesh = new THREE.InstancedMesh(geo, loosely(kind), most); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.count = 0; mesh.name = name; this.group.add(mesh); return { mesh, tone, sit, spot }; });
  }
  /** `long` is the length of the player. */
  update(eye: THREE.Vector3, me?: THREE.Vector3, long = 1e3): void {
    if (me) (walker.value as THREE.Vector4).set(me.x, me.y, me.z, long); if (Math.hypot(eye.x - this.last.x, eye.z - this.last.z) < 3) return; this.last.copy(eye); const { reach: R, gap: G } = this, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), n = this.rows.map(() => 0), a = new THREE.Vector3(), s = new THREE.Vector3();
    for (let j = Math.floor((eye.z - R) / G); j <= (eye.z + R) / G; j++) for (let i = Math.floor((eye.x - R) / G); i <= (eye.x + R) / G; i++) {
      const h = (k: number) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v); }, x = (i + h(1)) * G, z = (j + h(2)) * G, d = Math.hypot(x - eye.x, z - eye.z); if (d > R) continue; const drift = fbm(x / 9 + 700, z / 9 + 700, 2, 5), pick = h(3); if (pick > smooth(0.3, 0.7, drift) * 1.05) continue;
      const white = sinter(x, z), rich = peat(x, z), plant = h(4) < 0.1 + 0.3 * rich * (1 - white), crumb = !plant && h(9) < 0.04 + 0.34 * rich && white < 0.5, y = this.terrain.height(x, z), kind = plant ? 3 : crumb ? 2 : Math.hypot(d, eye.y - y) < this.close ? 0 : 1, row = this.rows[kind], size = plant ? 0.5 + 1.7 * h(5) ** 2 : (crumb ? 1.15 : 1) * (0.15 + 0.36 * h(5) ** 2.5), fade = smooth(R, R * 0.72, d); if (n[kind] >= row.mesh.instanceMatrix.count) continue;
      q.setFromEuler(e.set(h(6) * (plant ? 0.3 : 6), h(7) * 6.28, h(8) * (plant ? 0.5 : 6))); m.compose(a.set(x, y + size * (plant ? 0.06 : 0.22), z), q, s.set(size * fade, size * fade * (plant ? 1 : 0.64 + 0.4 * h(11)), size * fade * (plant ? 1 : 0.7 + 0.45 * h(12)))); row.mesh.setMatrixAt(n[kind], m); row.spot.setXYZW(n[kind], a.x, a.y, a.z, Math.max(0.01, size * fade));
      const k = h(10), wet = damp(x, z), c = plant ? [lerp(0.04, 0.27, k), lerp(0.026, 0.185, k), lerp(0.015, 0.095, k)] : crumb ? [0.05 + 0.08 * k, 0.027 + 0.048 * k, 0.014 + 0.02 * k] : white > 0.5 ? [0.5 + 0.12 * k, 0.48 + 0.12 * k, 0.43 + 0.11 * k] : k > 0.55 ? [0.4, 0.385, 0.34] : k > 0.42 ? [0.36, 0.22, 0.1] : [0.11 + 0.4 * k, 0.1 + 0.36 * k, 0.085 + 0.3 * k], dim = 1 - 0.25 * wet;
      // Glassy and clear, or milky.
      row.tone.setXYZW(n[kind], c[0] * dim, c[1] * dim, c[2] * dim, white > 0.5 ? 0.15 : 0.25 + 0.75 * h(13)); row.sit.setXYZW(n[kind], y, size * fade, h(14), wet); n[kind]++;
    }
    this.rows.forEach((r, k) => { r.mesh.count = n[k]; r.mesh.visible = n[k] > 0; r.mesh.instanceMatrix.needsUpdate = r.tone.needsUpdate = r.sit.needsUpdate = r.spot.needsUpdate = true; });
  }
}

/** Something that the soil lies up against: the line it follows over the ground, and how far out its skin is at a given height there. One point stands for something upright. */
export interface Rest { line: V3[]; radii: number[]; high: number; wide: number; seed: number }
/**
 * Soil that wind, rain and small feet have heaped up against whatever lies or stands on the ground, so that nothing ends in a straight cut. It is made of the
 * ground's own stuff, which only asks where it is, so no seam shows. Worked out for what is near the eye, and kept.
 */
export class Banks {
  readonly mesh: THREE.Mesh; private cells = new Map<string, Rest[]>(); private kept = new Map<Rest, { at: number[]; out: number[]; idx: number[] }>(); private terrain: Heights; private last = new THREE.Vector3(1e9, 0, 0); private pos: THREE.BufferAttribute; private nor: THREE.BufferAttribute; private index: THREE.BufferAttribute; private static readonly CELL = 30; private static readonly REACH = 62;
  constructor(terrain: Heights, size: number, rests: Rest[], room = 14000) {
    this.terrain = terrain; for (const r of rests) { const m = r.line[r.line.length >> 1], k = `${Math.floor(m[0] / Banks.CELL)} ${Math.floor(m[2] / Banks.CELL)}`, l = this.cells.get(k); if (l) l.push(r); else this.cells.set(k, [r]); }
    const g = new THREE.BufferGeometry(), live = (n: number) => new THREE.BufferAttribute(new Float32Array(room * n), n).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.pos = live(3)); g.setAttribute('normal', this.nor = live(3)); /* Darkest in the corner, where little light comes in: four points to a row, from the plant outwards. */ g.setAttribute('dug', new THREE.BufferAttribute(Float32Array.from({ length: room }, (_, i) => [0.4, 0.3, 0.14, 0][i % 4]), 1)); g.setIndex(this.index = new THREE.BufferAttribute(new Uint16Array(room * 6), 1).setUsage(THREE.DynamicDrawUsage)); g.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(g, hotGround(size)); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.name = 'banks'; this.mesh.visible = false;
  }
  /** One heap: rows of four points each, from inside the plant down to just under the ground. */
  private heap(r: Rest): { at: number[]; out: number[]; idx: number[] } {
    const at: number[] = [], out: number[] = [], idx: number[] = [], H = (x: number, z: number) => this.terrain.height(x, z), row = (x: number, z: number, y: number, R: number, ox: number, oz: number, share: number, k: number): void => {
      const g0 = H(x, z), c = Math.max(0, y - g0), n = noise2(k * 0.37 + r.seed * 90, r.seed * 50), n2 = noise2(k * 0.9 + 40, r.seed * 70 + 9), /* Where the stem lies hollow, the heap fills the gap below it. */ h = share * smooth(R * 2.4, R * 1.6, c) * (r.high * (0.3 + 1.3 * n) + Math.max(0, c - R * 0.9)), w = r.wide * (0.35 + 0.9 * n2) + h * 0.8, foot = Math.sqrt(Math.max(0, R * R - (c - h) ** 2)), ring = (d: number, up: number) => { const px = x + ox * d, pz = z + oz * d; at.push(px, H(px, pz) + up, pz); };
      ring(Math.max(0, foot - 0.25 * R), h * 1.15 + 0.05); ring(foot + 0.12 * w, h * 0.72); ring(foot + 0.45 * w, h * 0.24); ring(foot + w, -0.12); };
    if (r.line.length === 1) { const [x, y, z] = r.line[0], n = 13; for (let i = 0; i <= n; i++) { const a = ((i % n) / n) * TAU; row(x, z, y, r.radii[0], Math.cos(a), Math.sin(a), 1, 20 * noise2(Math.cos(a) + 5, Math.sin(a) + 5 + r.seed)); } strip(n, 0); }
    else for (const s of [1, -1]) { const first = at.length / 3, pts: [V3, number, number, number][] = []; let far = 0; for (let i = 0; i + 1 < r.line.length; i++) { const a = r.line[i], b = r.line[i + 1], d = sub(b, a), l = Math.hypot(...d), q = Math.max(1, Math.round(l / Math.max(1.6, r.radii[i] * 0.5))), f = Math.hypot(d[0], d[2]) || 1; for (let k = 0; k < q + (i + 2 === r.line.length ? 1 : 0); k++) { const t = k / q; pts.push([[a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t], lerp(r.radii[i], r.radii[i + 1], t), Math.atan2(d[2] / f, d[0] / f) + (s * Math.PI) / 2, far + l * t]); } far += l; } for (const [p, R, a, v] of pts) row(p[0], p[2], p[1], R, Math.cos(a), Math.sin(a), smooth(0, R * 1.6, Math.min(v, far - v)), v + s * 500 + 600); strip(pts.length - 1, first); }
    function strip(n: number, first: number): void { for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const a = first + i * 4 + j, b = a + 1, c = a + 4, d = c + 1; idx.push(a, c, b, b, c, d); } }
    // Light from the heap's own slope, which runs out into that of the ground.
    for (let i = 0; i < at.length; i += 3) out.push(0, 0, 0); for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], u = [at[b] - at[a], at[b + 1] - at[a + 1], at[b + 2] - at[a + 2]], v = [at[c] - at[a], at[c + 1] - at[a + 1], at[c + 2] - at[a + 2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], k = n[1] < 0 ? -1 : 1; if (k < 0) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; for (const q of [a, b, c]) for (let j = 0; j < 3; j++) out[q + j] += n[j] * k; }
    for (let i = 0; i < at.length; i += 3) { const x = at[i], z = at[i + 2], e = 0.5, g = unit([H(x - e, z) - H(x + e, z), 2 * e, H(x, z - e) - H(x, z + e)]), n = unit([out[i], out[i + 1], out[i + 2]]), k = [0.1, 0.3, 0.75, 1][(i / 3) % 4]; const f = unit([lerp(n[0], g[0], k), lerp(n[1], g[1], k), lerp(n[2], g[2], k)]); out[i] = f[0]; out[i + 1] = f[1]; out[i + 2] = f[2]; } return { at, out, idx };
  }
  update(eye: THREE.Vector3): void {
    if (Math.hypot(eye.x - this.last.x, eye.z - this.last.z) < 5) return; this.last.copy(eye); const C = Banks.CELL, R = Banks.REACH, P = this.pos.array as Float32Array, N = this.nor.array as Float32Array, I = this.index.array as Uint16Array, near: [number, Rest][] = []; let v = 0, k = 0;
    for (let j = Math.floor((eye.z - R - 40) / C); j <= (eye.z + R + 40) / C; j++) for (let i = Math.floor((eye.x - R - 40) / C); i <= (eye.x + R + 40) / C; i++) for (const r of this.cells.get(`${i} ${j}`) ?? []) { const d = Math.min(...r.line.map((p) => Math.hypot(p[0] - eye.x, p[2] - eye.z))); if (d < R) near.push([d, r]); }
    // Further off a heap sinks away into the ground, so none ever comes or goes in view.
    near.sort((a, b) => a[0] - b[0]); for (const [d, r] of near) { let h = this.kept.get(r); if (!h) this.kept.set(r, h = this.heap(r)); const n = h.at.length / 3; if (v + n > this.pos.count) break; const sink = (1 - smooth(R, R * 0.7, d)) * (r.high * 1.6 + 0.1); for (let i = 0; i < h.at.length; i++) { P[v * 3 + i] = h.at[i] - (i % 3 === 1 ? sink : 0); N[v * 3 + i] = h.out[i]; } for (const q of h.idx) I[k++] = q + v; v += n; }
    this.mesh.geometry.setDrawRange(0, k); this.mesh.visible = k > 0; for (const [a, n] of [[this.pos, v * 3], [this.nor, v * 3], [this.index, k]] as const) { a.clearUpdateRanges(); a.addUpdateRange(0, n); a.needsUpdate = true; }
  }
}
