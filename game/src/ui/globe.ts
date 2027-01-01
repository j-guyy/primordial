import * as THREE from 'three/webgpu';
import { fwidth, Fn, If, abs, asin, atan, cos, cross, dot, exp, float, floor, fract, hash, length, max, min, mix, normalize, pow, rand, reflect, screenUV, select, sin, smoothstep, sqrt, texture, time, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { CLOUDS, EARTH, type Vec } from '../core/flight.ts';
import { fbm } from '../core/noise.ts';

/** Two fields of soft noise and the slope of the first, tiling, for coast detail, clouds and waves. */
function noiseTexture(n: number): THREE.DataTexture {
  const a = new Float32Array(n * n), d = new Uint8Array(n * n * 4), at = (x: number, y: number) => a[((y + n) % n) * n + (x + n) % n];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { a[y * n + x] = fbm(x / n * 8, y / n * 8, 5, 3, 8); d[(y * n + x) * 4 + 1] = 255 * fbm(x / n * 8, y / n * 8, 5, 71, 8); }
  const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; d[i] = byte(at(x, y)); d[i + 2] = byte(0.5 + (at(x + 1, y) - at(x - 1, y)) * n / 60); d[i + 3] = byte(0.5 + (at(x, y + 1) - at(x, y - 1)) * n / 60); }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/** Made once, and shared by the title and the way down. */
let shared: THREE.DataTexture | null = null;
/** Soft noise that tiles: two fields, and the slope of the first. */
export const softNoise = (): THREE.DataTexture => shared ??= noiseTexture(512);
const blank = () => { const t = new THREE.DataTexture(new Uint8Array([100, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; };

/** Hot springs near the spot, in km east and south of it, and how wide each pool is. */
const VENTS: [number, number, number][] = [[-0.034, -0.05, 0.0062], [0.05, -0.118, 0.01], [-0.105, -0.225, 0.014], [0.17, -0.33, 0.012], [0.03, -0.56, 0.018]];
/**
 * The valley that a fall on to dry land ends over: a river flowing north, pale crusts round hot pools, and low plants in patches with bare sand and mud between, among hills.
 * That much is known of Rhynie (Wellman 2018, doi.org/10.1098/rstb.2016.0491). Where each thing lay is our guess, and the colours round the pools are borrowed from Yellowstone.
 */
function hotSprings(n2: (p: any) => any) {
  const V = (x: number, y: number, z: number): any => vec3(x, y, z);
  /** The colour of the ground at g, in km from the spot. */
  const valley = (g: any, d: any, sun: any, light: any, above: any, near: any): any => {
    const broad = n2(g.div(5.3)).toVar(), mid = n2(g.div(0.43)).toVar(), small = n2(g.div(0.061)).toVar(), fine = n2(g.div(0.0083)).toVar(), dot1 = n2(g.div(0.0013)).toVar();
    const wind = (k: any): any => sin(k.mul(1.7)).mul(0.5).add(sin(k.mul(4.3).add(1)).mul(0.19)), off = abs(g.x.add(0.62).add(wind(g.y))).add(mid.r.sub(0.5).mul(0.05)), river = smoothstep(0.032, 0.026, off), bank = smoothstep(0.17, 0.03, off.add(small.g.sub(0.5).mul(0.08)));
    // How near the closest hot pool is, in widths of that pool.
    let r: any = float(99); for (const [x, z, w] of VENTS) r = min(r, length(g.sub(vec2(x, z))).div(w)); r = r.mul(small.r.sub(0.5).mul(0.75).add(fine.g.sub(0.5).mul(0.25)).add(1)).toVar();
    const thick = broad.g.mul(0.2).add(mid.r.mul(0.26)).add(small.g.mul(0.34)).add(fine.r.mul(0.2)), plants = smoothstep(0.495, 0.535, thick).mul(smoothstep(3.2, 5.5, r)).mul(bank.mul(0.75).oneMinus()).toVar();
    const soil = mix(mix(V(0.3, 0.215, 0.135), V(0.155, 0.115, 0.08), smoothstep(0.4, 0.62, mid.g.mul(0.5).add(small.r.mul(0.5)))), V(0.42, 0.34, 0.24), bank.mul(0.8)).mul(fine.g.mul(0.5).add(dot1.r.mul(0.5)).add(0.5));
    const leaf = mix(V(0.045, 0.075, 0.02), V(0.17, 0.19, 0.055), fine.g.mul(0.45).add(dot1.g.mul(0.55)).sub(0.25).mul(1.9).clamp(0, 1)), crust = mix(V(0.58, 0.54, 0.46), V(0.4, 0.33, 0.25), smoothstep(0.42, 0.62, fine.r.mul(0.6).add(small.g.mul(0.4))));
    const mats = mix(V(0.5, 0.2, 0.045), V(0.24, 0.13, 0.05), smoothstep(1.3, 2.5, r)), rings = mix(crust, mats, smoothstep(2.9, 1.9, r).mul(smoothstep(0.35, 0.55, fine.g.add(small.r.sub(0.5))).mul(0.5).add(0.5)));
    const dry = mix(mix(soil, leaf, plants), rings, smoothstep(6.2, 3.6, r)), pool = smoothstep(1.06, 0.94, r), wet = max(max(river, pool), smoothstep(0.585, 0.605, mid.g.mul(0.35).add(small.r.mul(0.55)).add(fine.g.mul(0.1))).mul(plants.oneMinus()).mul(smoothstep(4.4, 6, r)).mul(0.8)).toVar();
    const lean = broad.ba.sub(0.5).mul(1.1).add(small.ba.sub(0.5).mul(0.5)).add(fine.ba.sub(0.5).mul(plants.mul(1.2).add(0.4))).add(dot1.ba.sub(0.5).mul(plants.add(0.3)).mul(near)), up = normalize(vec3(lean.x.negate(), 1, lean.y.negate()));
    const ground = dry.mul(max(dot(up, sun), 0).mul(1.7).add(0.1)).mul(light), flat = normalize(vec3(fine.b.sub(0.5).mul(0.06), 1, fine.a.sub(0.5).mul(0.06))), back = reflect(d, flat), shine = pow(float(1).sub(max(dot(flat, d.negate()), 0)), 5).mul(0.94).add(0.03);
    const deep = mix(V(0.07, 0.06, 0.035), mix(V(0.05, 0.2, 0.2), V(0.02, 0.09, 0.12), smoothstep(0.8, 0.2, r)), pool), water = deep.mul(light).mul(0.75).add(above.mul(shine)).add(light.mul(pow(max(dot(back, sun), 0), 420).mul(0.9)));
    return mix(ground, water, wet);
  };
  /** What stands up from the ground: two rows of old hills round the valley, and steam over the pools. */
  const around = (out: any, at: any, d: any, high: any, reach: any, hit: any): any => {
    const level = max(length(d.xz), 1e-3), turn = atan(d.x, d.z.negate()); let c: any = out;
    for (const [far, tall, seed] of [[14, 2.3, 0.13], [7, 0.95, 0.61]]) {
      const y = high.add(d.y.mul(float(far).div(level))), ridge = n2(vec2(turn.mul(0.24).add(seed), seed)).r.mul(1.7).add(n2(vec2(turn.mul(1.1).add(seed), seed)).g.mul(0.3)).add(n2(vec2(turn.mul(4.7), seed)).r.mul(0.07)).sub(0.62).mul(tall).mul(smoothstep(0.05, 0.9, abs(turn.add(seed - 0.35))).mul(0.65).add(0.35));
      const face = smoothstep(0.3, 0.7, n2(vec2(turn.mul(1.6).add(y.mul(0.35)), y.mul(0.45).add(seed))).b.mul(0.6).add(n2(vec2(turn.mul(5.3).sub(y.mul(0.6)), y.mul(0.9))).b.mul(0.4))), tone = mix(mix(V(0.05, 0.055, 0.035), V(0.2, 0.15, 0.09), face), V(0.33, 0.43, 0.53), far / 21);
      c = mix(c, tone, smoothstep(0, 0.012, ridge.sub(y)).mul(smoothstep(-0.01, 0.16, y)).mul(smoothstep(3, 0.9, high)));
    }
    for (const [x, z, w] of VENTS) {
      const k = dot(vec2(x, z).sub(at.xz), d.xz).div(level.mul(level)).max(0), p = at.add(d.mul(k)), y = max(p.y, 0), side = p.xz.sub(vec2(x, z)).sub(vec2(0.35, 0.12).mul(y)), wide = y.mul(0.3).add(w * 1.1), puff = n2(vec2(p.x.add(p.z), y.sub(time.mul(0.0035))).div(0.21).add(x * 90)).r.mul(0.72).add(n2(vec2(p.x.sub(p.z), y.sub(time.mul(0.005))).div(0.06)).g.mul(0.28));
      const there = select(hit.and(k.greaterThan(reach.add(w))), float(0), float(1)), thick = exp(length(side).div(wide).pow(2).negate()).mul(smoothstep(w * 14, w * 2, y)).mul(smoothstep(0, w * 1.6, y)).mul(smoothstep(0.3, 0.72, puff)).mul(there).mul(smoothstep(2.5, 0.6, high));
      c = mix(c, V(0.74, 0.75, 0.72), thick.mul(0.85));
    }
    return c;
  };
  return { valley, around };
}
/** Pools left in the dry river near the spot, in km down its course, and how long and how wide each is. */
const POOLS: [number, number, number][] = [[-0.02, 0.062, 0.02], [-0.26, 0.04, 0.012], [-0.47, 0.075, 0.018], [-0.83, 0.05, 0.016], [0.2, 0.05, 0.014]];
/**
 * The red plain that the fall into the early Permian of Texas ends over: a river that has run dry but for a few pools, a belt of plants along it, and bare red mud beyond.
 * That rivers there dried out to pools is read from the rocks. How this one lay, where its pools were and how thick the plants stood are our guess.
 */
function redPlain(n2: (p: any) => any) {
  const V = (x: number, y: number, z: number): any => vec3(x, y, z), wind = (k: any): any => sin(k.mul(2.1)).mul(0.34).add(sin(k.mul(5.7).add(1)).mul(0.085)), course = (k: any): any => wind(k).sub(wind(float(0)));
  const valley = (g: any, d: any, sun: any, light: any, above: any, near: any): any => {
    const broad = n2(g.div(6.1)).toVar(), mid = n2(g.div(0.47)).toVar(), small = n2(g.div(0.067)).toVar(), fine = n2(g.div(0.0091)).toVar(), dot1 = n2(g.div(0.0014)).toVar(), side = g.x.sub(course(g.y)).toVar(), off = abs(side).add(mid.r.sub(0.5).mul(0.03)).add(small.r.sub(0.5).mul(0.014)).toVar();
    const bed = smoothstep(0.05, 0.04, off), belt = smoothstep(0.5, 0.08, off.add(mid.g.sub(0.5).mul(0.3)));
    let r: any = float(99); for (const [y, long, wide] of POOLS) r = min(r, length(vec2(side.div(wide), g.y.sub(y).div(long)))); r = r.mul(small.g.sub(0.5).mul(0.5).add(fine.g.sub(0.5).mul(0.22)).add(1)).toVar();
    const side2 = abs(g.y.add(1.3).sub(sin(g.x.mul(2.6)).mul(0.21)).add(mid.b.sub(0.5).mul(0.16))), creek = smoothstep(0.016, 0.006, side2).mul(smoothstep(0.02, 0.12, off));
    const mud = mix(mix(V(0.4, 0.155, 0.08), V(0.245, 0.095, 0.055), smoothstep(0.38, 0.64, mid.g.mul(0.5).add(small.r.mul(0.5)))), V(0.47, 0.25, 0.145), smoothstep(0.5, 0.72, broad.g.mul(0.6).add(small.b.mul(0.4)))).mul(fine.g.mul(0.5).add(dot1.r.mul(0.5)).add(0.5)), sand = mix(V(0.53, 0.32, 0.2), V(0.4, 0.21, 0.125), smoothstep(0.4, 0.6, fine.r.mul(0.5).add(small.r.mul(0.5))));
    const thick = broad.g.mul(0.16).add(mid.r.mul(0.24)).add(small.g.mul(0.34)).add(fine.r.mul(0.26)).add(belt.mul(0.085)), plants = smoothstep(0.545, 0.585, thick).mul(bed.oneMinus()).mul(creek.oneMinus()).toVar(), leaf = mix(V(0.045, 0.07, 0.022), V(0.17, 0.18, 0.06), fine.g.mul(0.45).add(dot1.g.mul(0.55)).sub(0.25).mul(1.9).clamp(0, 1));
    const damp = smoothstep(2.1, 1.05, r), dry = mix(mix(mix(mud, leaf, plants), sand, max(bed, creek.mul(0.6))), V(0.17, 0.075, 0.045), damp.mul(0.8)), wet = smoothstep(1.04, 0.96, r).toVar();
    const lean = broad.ba.sub(0.5).mul(0.5).add(small.ba.sub(0.5).mul(0.4)).add(fine.ba.sub(0.5).mul(plants.mul(1.2).add(0.35))).add(dot1.ba.sub(0.5).mul(plants.add(0.3)).mul(near)), up = normalize(vec3(lean.x.negate(), 1, lean.y.negate()));
    const ground = dry.mul(max(dot(up, sun), 0).mul(1.7).add(0.1)).mul(light), flat = normalize(vec3(fine.b.sub(0.5).mul(0.04), 1, fine.a.sub(0.5).mul(0.04))), back = reflect(d, flat), shine = pow(float(1).sub(max(dot(flat, d.negate()), 0)), 5).mul(0.94).add(0.03);
    return mix(ground, V(0.13, 0.07, 0.035).mul(light).mul(0.8).add(above.mul(shine)).add(light.mul(pow(max(dot(back, sun), 0), 420).mul(0.9))), wet);
  };
  /** One row of low hills far off, and dust in the air over the plain. */
  const around = (out: any, _at: any, d: any, high: any, _reach: any, _hit: any): any => {
    const level = max(length(d.xz), 1e-3), turn = atan(d.x, d.z.negate()), far = 19, y = high.add(d.y.mul(float(far).div(level))), ridge = n2(vec2(turn.mul(0.31).add(0.3), 0.3)).r.mul(1.2).add(n2(vec2(turn.mul(1.4), 0.7)).g.mul(0.35)).sub(0.5).mul(0.9), hill = mix(out, V(0.38, 0.33, 0.36), smoothstep(0, 0.02, ridge.sub(y)).mul(smoothstep(-0.01, 0.16, y)).mul(smoothstep(3, 0.9, high)).mul(0.8));
    return mix(hill, V(0.66, 0.47, 0.33), exp(abs(d.y).mul(-16)).mul(smoothstep(2.5, 0.3, high)).mul(0.6));
  };
  return { valley, around };
}

/** Crowns on a grid that is shaken out of step: how high this place of a crown stands, 0 in the gaps, which way it lies from the middle, and a number of its own. Long leaves hang out from the middle all round, so the rim is a ragged star. With `frill` below 1 the rim is rounder, and the crowns are wider and closer together. */
const crowns = (g: any, wide: number, seed: number, frill = 1): any => {
  const q = g.div(wide).add(seed), k = floor(q) as any, f = (fract(q) as any).sub(0.5), a = hash(k.x.add(k.y.mul(157)).add(5000)), b = hash(k.x.mul(113).add(k.y).add(9000)), off = f.sub(vec2(a, b).sub(0.5).mul(0.5 - 0.38 * (1 - frill))).toVar(), size = b.mul(7.3).fract().mul(0.2).add(0.28 + 0.07 * (1 - frill)), turn = atan(off.x, off.y.add(1e-5)).add(a.mul(40)), far = length(off).div(size);
  const leaves = sin(turn.mul(frill < 1 ? 7 : 23)).mul(0.5).add(sin(turn.mul(frill < 1 ? 16 : 37).add(b.mul(9))).mul(0.5)).mul(0.5).add(0.5); return vec4(smoothstep(1, 0.1, far.mul(leaves.mul(0.55 * frill).add(0.75 + 0.2 * (1 - frill)))).mul(leaves.mul(far).mul(0.55 * frill).oneMinus()), off.div(size), b);
};

/** Plates of dried mud: how far this place is from the nearest crack, 0 in it, which way it lies from the middle of its plate, and a number of its own. Plates have all shapes, as their middles are shaken far out of step. */
const mudPlates = (g: any, wide: number, seed: number): any => {
  const q = g.div(wide).add(seed).toVar(), k = (floor(q) as any).toVar(), f = (fract(q) as any).toVar(); let best: any = vec4(9, 0, 0, 0), second: any = float(9);
  for (let i = 0; i < 9; i++) { const o = vec2((i % 3) - 1, Math.floor(i / 3) - 1), c = k.add(o), a = hash(c.x.add(c.y.mul(157)).add(5000)), b = hash(c.x.mul(113).add(c.y).add(9000)), off = o.add(vec2(a, b).mul(0.86)).sub(f) as any, far = length(off), win = far.lessThan(best.x); second = (min(second, win.select(best.x, far)) as any).toVar(); best = (win.select(vec4(far, off.negate(), b), best) as any).toVar(); }
  return vec4(second.sub(best.x), best.yzw);
};

/** Black pools among the trees near the spot, in km, and how wide each is. */
const TARNS: [number, number, number][] = [[-0.03, -0.045, 0.016], [0.07, -0.13, 0.024], [-0.13, -0.21, 0.03], [0.1, -0.36, 0.026], [-0.06, -0.55, 0.045]];
/**
 * The swamp forest that the fall into Joggins ends over: crowns of scale trees with gaps and black pools between them, and a muddy river with pale banks.
 * A wet plain with rivers and standing forests is read from the rocks. Where each thing lay and how close the crowns stood is our guess.
 */
function coalForest(n2: (p: any) => any, flood = false) {
  const V = (x: number, y: number, z: number): any => vec3(x, y, z);
  const valley = (g: any, d: any, sun: any, light: any, above: any, near: any): any => {
    const broad = n2(g.div(5.7)).toVar(), mid = n2(g.div(0.51)).toVar(), small = n2(g.div(0.071)).toVar(), fine = n2(g.div(0.0087)).toVar(), dot1 = n2(g.div(0.0013)).toVar();
    const wind = (k: any): any => sin(k.mul(1.9)).mul(0.4).add(sin(k.mul(4.9).add(1)).mul(0.13)), off = abs(g.x.sub(0.42).add(wind(g.y))).add(mid.r.sub(0.5).mul(0.05)).add(small.r.sub(0.5).mul(0.012)).toVar(), river = flood ? smoothstep(0.14, 0.128, off) : smoothstep(0.085, 0.079, off), bank = flood ? smoothstep(0.155, 0.125, off.add(small.g.sub(0.5).mul(0.05))) : smoothstep(0.125, 0.09, off.add(small.g.sub(0.5).mul(0.05)));
    let r: any = float(99); for (const [x, z, w] of TARNS) r = min(r, length(g.sub(vec2(x, z)).mul(vec2(1, 1.5))).div(w)); r = r.mul(small.r.sub(0.5).mul(0.9).add(fine.g.sub(0.5).mul(0.3)).add(1)).toVar();
    const turned = vec2(g.x.mul(0.83).add(g.y.mul(0.56)), g.y.mul(0.83).sub(g.x.mul(0.56))), patch = n2(turned.div(0.83)).toVar(), loose = n2(turned.div(0.193)).toVar(), marsh = smoothstep(0.6, 0.66, patch.g.mul(0.5).add(broad.r.mul(0.25)).add(loose.r.mul(0.25))), bent = turned.add(sin(turned.yx.mul(37)).mul(0.006)).add(sin(turned.yx.mul(91).add(2)).mul(0.0022)), big = crowns(bent, 0.0125, 0.3).toVar(), less = crowns(vec2(bent.x.mul(0.6).sub(bent.y.mul(0.8)), bent.x.mul(0.8).add(bent.y.mul(0.6))), 0.0085, 7.7).toVar(), low = crowns(bent.yx.add(3), 0.0062, 2.1).toVar(), open = max(max(bank, smoothstep(1.7, 1.1, r)), marsh.mul(0.9)).toVar();
    const under = (select(less.x.greaterThan(low.x.mul(0.7)), less, low.mul(vec4(0.7, 1, 1, 1))) as any).toVar(), top = (select(big.x.greaterThan(under.x.mul(0.8)), big, under.mul(vec4(0.8, 1, 1, 1))) as any).toVar(), crown = smoothstep(0.08, 0.2, top.x).mul(smoothstep(0.35, 0.65, open.add(top.w.sub(0.5).mul(0.3))).oneMinus()).toVar();
    const floor1 = mix(V(0.05, 0.042, 0.022), V(0.085, 0.1, 0.03), smoothstep(0.42, 0.6, fine.r.mul(0.5).add(small.g.mul(0.5)))), reeds = mix(V(0.1, 0.13, 0.035), V(0.19, 0.2, 0.07), fine.g.mul(0.5).add(dot1.r.mul(0.5))), sand = V(0.34, 0.265, 0.17).mul(fine.g.mul(0.5).add(dot1.r.mul(0.3)).add(0.55));
    const leaf = mix(mix(V(0.028, 0.056, 0.014), V(0.095, 0.135, 0.032), top.w), V(0.15, 0.18, 0.055), dot1.g.mul(0.6).add(fine.g.mul(0.4)).sub(0.35).mul(1.6).clamp(0, 1).mul(0.6)).mul(top.x.mul(0.75).add(0.42)), ground0 = mix(mix(floor1, reeds, marsh), sand, bank.mul(0.9));
    const dry = mix(ground0, leaf, crown), pool = smoothstep(1.05, 0.95, r), wet = (flood ? max(river, /* the water stands between the trees, but for a few low rises */ smoothstep(0.66, 0.6, broad.g.mul(0.5).add(mid.g.mul(0.3)).add(small.r.mul(0.2)))).mul(crown.oneMinus()) : max(river, max(pool, smoothstep(0.62, 0.64, loose.b.mul(0.5).add(patch.g.mul(0.5))).mul(marsh).mul(0.85))).mul(crown.oneMinus())).toVar();
    const lean = broad.ba.sub(0.5).mul(0.4).add(small.ba.sub(0.5).mul(0.3)).sub(top.yz.mul(crown).mul(0.55)).add(dot1.ba.sub(0.5).mul(crown.add(0.3)).mul(near)), up = normalize(vec3(lean.x.negate(), 1, lean.y.negate()));
    const ground = dry.mul(max(dot(up, sun), 0).mul(1.75).add(0.14)).mul(light), flat = normalize(vec3(fine.b.sub(0.5).mul(0.04), 1, fine.a.sub(0.5).mul(0.04))), back = reflect(d, flat), shine = pow(float(1).sub(max(dot(flat, d.negate()), 0)), 5).mul(0.94).add(0.03);
    const deep = mix(V(0.018, 0.013, 0.008), V(0.16, 0.115, 0.06), flood ? float(0.8).add(river.mul(0.2)) : river); return mix(ground, deep.mul(light).mul(0.8).add(above.mul(shine)).add(light.mul(pow(max(dot(back, sun), 0), 420).mul(0.7))), wet);
  };
  /** Mountains far off, and mist that hangs over the trees. */
  const around = (out: any, _at: any, d: any, high: any, _reach: any, _hit: any): any => {
    const level = max(length(d.xz), 1e-3), turn = atan(d.x, d.z.negate()), far = 24, y = high.add(d.y.mul(float(far).div(level))), ridge = n2(vec2(turn.mul(0.3).add(0.6), 0.2)).r.mul(2.2).add(n2(vec2(turn.mul(1.3), 0.4)).g.mul(0.6)).sub(0.75).mul(1.6), hill = mix(out, V(0.36, 0.44, 0.48), smoothstep(0, 0.03, ridge.sub(y)).mul(smoothstep(-0.01, 0.2, y)).mul(smoothstep(3, 0.9, high)).mul(0.85));
    return mix(hill, V(0.62, 0.68, 0.64), exp(abs(d.y).mul(-13)).mul(smoothstep(2.5, 0.3, high)).mul(0.7));
  };
  return { valley, around };
}

/**
 * The shore that the fall into Garnett ends over: a dark conifer wood, a strip of pale sand, a wide flat of wet mud with winding creeks, and a channel of the sea.
 * Mud that the tide covered, next to ground where conifers stood, is the usual reading of the rocks. Where each strip lay and how wide it was is our guess.
 */
function tideShore(n2: (p: any) => any) {
  const V = (x: number, y: number, z: number): any => vec3(x, y, z);
  const valley = (g: any, d: any, sun: any, light: any, above: any, near: any): any => {
    const broad = n2(g.div(6.3)).toVar(), mid = n2(g.div(0.47)).toVar(), small = n2(g.div(0.067)).toVar(), fine = n2(g.div(0.0091)).toVar(), dot1 = n2(g.div(0.0013)).toVar();
    const bays = (k: any, by: number): any => sin(k.mul(2.1).add(by)).mul(0.15).add(sin(k.mul(5.3).add(by * 2.3)).mul(0.05)).add(sin(k.mul(13.7).add(by)).mul(0.013)), rough = mid.r.sub(0.5).mul(0.03).add(small.r.sub(0.5).mul(0.01)), out = g.x.add(0.008).sub(bays(g.y, 0.7).sub(bays(float(0), 0.7))).add(rough).toVar(), over = g.x.negate().add(1.5).add(bays(g.y.mul(0.7), 2.6).mul(1.8)).add(rough), shore = min(out, over).toVar();
    // Creeks wind out over the mud and grow wider on their way to the channel.
    const flatness = smoothstep(0.018, 0.034, shore), channel = smoothstep(0.43, 0.46, shore.add(small.g.sub(0.5).mul(0.05))), lane = g.y.div(0.37).add(sin(g.x.mul(17).add(g.y.mul(1.3))).mul(0.1)).add(sin(g.x.mul(41)).mul(0.035)), at = abs(fract(lane).sub(0.5)).mul(0.37), creek = smoothstep(shore.mul(0.05).add(0.0015), shore.mul(0.035), at).mul(smoothstep(0.06, 0.13, shore)), side = abs(fract(g.x.div(0.083).add(sin(g.y.mul(53)).mul(0.11)).add(mid.g.mul(0.9))).sub(0.5)).mul(0.083), rill = smoothstep(0.0028, 0.0008, side).mul(smoothstep(0.075, 0.02, at)).mul(smoothstep(0.1, 0.16, shore));
    const pools = smoothstep(0.58, 0.63, small.b.mul(0.5).add(mid.b.mul(0.35)).add(fine.r.mul(0.15))).mul(flatness), wet = max(channel, max(creek, max(rill.mul(0.8), pools.mul(0.75)))).toVar();
    const bent = g.add(sin(g.yx.mul(37)).mul(0.006)).add(sin(g.yx.mul(91).add(2)).mul(0.0022)), big = crowns(bent, 0.0092, 0.3, 0.5).toVar(), less = crowns(vec2(bent.x.mul(0.6).sub(bent.y.mul(0.8)), bent.x.mul(0.8).add(bent.y.mul(0.6))), 0.0066, 7.7, 0.5).toVar(), low = crowns(bent.yx.add(3), 0.0047, 2.1, 0.5).toVar();
    const under = (select(less.x.greaterThan(low.x.mul(0.7)), less, low.mul(vec4(0.7, 1, 1, 1))) as any).toVar(), top = (select(big.x.greaterThan(under.x.mul(0.8)), big, under.mul(vec4(0.8, 1, 1, 1))) as any).toVar(), bare = smoothstep(0.57, 0.7, mid.g.mul(0.5).add(small.b.mul(0.5))).max(smoothstep(-0.01, -0.002, shore)), crown = smoothstep(0.08, 0.2, top.x).mul(smoothstep(0.35, 0.65, bare.add(top.w.sub(0.5).mul(0.3))).oneMinus()).toVar();
    const leaf = mix(mix(V(0.02, 0.046, 0.021), V(0.06, 0.1, 0.036), top.w), V(0.13, 0.15, 0.05), smoothstep(0.86, 0.94, top.w)).mul(dot1.g.mul(0.5).add(fine.g.mul(0.4)).add(0.55)).mul(top.x.mul(0.75).add(0.42)), litter = mix(V(0.15, 0.085, 0.045), V(0.29, 0.18, 0.1), fine.r.mul(0.5).add(small.g.mul(0.5)));
    const sand = V(0.5, 0.4, 0.27).mul(fine.g.mul(0.4).add(dot1.r.mul(0.3)).add(0.62)), film = smoothstep(0.5, 0.64, mid.g.mul(0.5).add(small.g.mul(0.5))), mud = mix(mix(V(0.19, 0.15, 0.1), V(0.36, 0.295, 0.2), smoothstep(0.35, 0.65, mid.r.mul(0.45).add(small.r.mul(0.4)).add(fine.b.mul(0.15)))), V(0.15, 0.16, 0.06), film.mul(0.5)).mul(dot1.r.mul(0.35).add(0.8)), dry = mix(mix(mix(litter, sand, smoothstep(-0.006, 0.002, shore)), mud, flatness), leaf, crown);
    const lean = broad.ba.sub(0.5).mul(0.3).add(small.ba.sub(0.5).mul(0.2)).sub(top.yz.mul(crown).mul(0.55)).add(dot1.ba.sub(0.5).mul(crown.add(0.2)).mul(near)), up = normalize(vec3(lean.x.negate(), 1, lean.y.negate()));
    const ground = dry.mul(max(dot(up, sun), 0).mul(1.75).add(0.14)).mul(light), flat = normalize(vec3(fine.b.sub(0.5).mul(0.05), 1, fine.a.sub(0.5).mul(0.05))), back = reflect(d, flat), shine = pow(float(1).sub(max(dot(flat, d.negate()), 0)), 5).mul(0.94).add(0.03);
    const deep = mix(V(0.17, 0.135, 0.085), V(0.045, 0.085, 0.075), smoothstep(0.45, 0.58, shore)); return mix(ground, deep.mul(light).mul(0.9).add(above.mul(shine)).add(light.mul(pow(max(dot(back, sun), 0), 600).mul(0.5))), wet.mul(crown.oneMinus()));
  };
  /** No hills: only haze where the sea and the low land end. */
  const around = (out: any, _at: any, d: any, high: any, _reach: any, _hit: any): any => mix(out, V(0.63, 0.69, 0.68), exp(abs(d.y).mul(-15)).mul(smoothstep(2.5, 0.3, high)).mul(0.65));
  return { valley, around };
}

/**
 * The lake that the fall into Madagascar ends over: deep water in a long, narrow valley between steep walls, with woods down to its edge.
 * A deep lake in a valley where the land was pulling apart, with such woods along it, is read from the rocks. The line of its shore, its width and how the trees stood are our guess.
 */
function riftLake(n2: (p: any) => any) {
  const V = (x: number, y: number, z: number): any => vec3(x, y, z);
  const valley = (g: any, d: any, sun: any, light: any, above: any, near: any): any => {
    const broad = n2(g.div(5.9)).toVar(), mid = n2(g.div(0.49)).toVar(), small = n2(g.div(0.069)).toVar(), fine = n2(g.div(0.0089)).toVar(), dot1 = n2(g.div(0.0013)).toVar();
    // How far out from the near shore a place lies, and how far from the other one, with coves in both.
    const coves = (k: any, by: number): any => sin(k.mul(2.3).add(by)).mul(0.16).add(sin(k.mul(6.1).add(by * 2.7)).mul(0.055)).add(sin(k.mul(14.3).add(by * 1.3)).mul(0.016)), rough = mid.r.sub(0.5).mul(0.04).add(small.r.sub(0.5).mul(0.014)), out = g.x.sub(0.03).sub(coves(g.y, 0.4).sub(coves(float(0), 0.4))).add(rough).toVar(), over = g.x.negate().add(2.9).add(coves(g.y.mul(0.8), 3.1).mul(2.2)).add(rough), lake = min(out, over).toVar(), wet = smoothstep(-0.001, 0.002, lake).toVar();
    const bent = g.add(sin(g.yx.mul(37)).mul(0.006)).add(sin(g.yx.mul(91).add(2)).mul(0.0022)), big = crowns(bent, 0.0105, 0.3, 0.25).toVar(), less = crowns(vec2(bent.x.mul(0.6).sub(bent.y.mul(0.8)), bent.x.mul(0.8).add(bent.y.mul(0.6))), 0.0074, 7.7, 0.25).toVar(), low = crowns(bent.yx.add(3), 0.0052, 2.1, 0.25).toVar();
    const under = (select(less.x.greaterThan(low.x.mul(0.7)), less, low.mul(vec4(0.7, 1, 1, 1))) as any).toVar(), top = (select(big.x.greaterThan(under.x.mul(0.8)), big, under.mul(vec4(0.8, 1, 1, 1))) as any).toVar(), bare = smoothstep(0.66, 0.78, mid.g.mul(0.5).add(small.b.mul(0.5))).max(smoothstep(-0.012, -0.004, lake)), crown = smoothstep(0.08, 0.2, top.x).mul(smoothstep(0.35, 0.65, bare.add(top.w.sub(0.5).mul(0.3))).oneMinus()).toVar();
    // Two kinds of trees: pale, broad leaves of Glossopteris, yellow here and there, and dark conifers in patches.
    const dark = smoothstep(0.46, 0.56, mid.b.mul(0.55).add(broad.g.mul(0.45)).add(top.w.sub(0.5).mul(0.25))), leaf = mix(mix(mix(V(0.06, 0.1, 0.022), V(0.16, 0.2, 0.045), top.w), V(0.33, 0.25, 0.06), smoothstep(0.9, 0.95, top.w)), mix(V(0.018, 0.042, 0.02), V(0.045, 0.082, 0.032), top.w), dark).mul(dot1.g.mul(0.5).add(fine.g.mul(0.4)).add(0.55)).mul(top.x.mul(0.75).add(0.42));
    const litter = mix(V(0.17, 0.095, 0.042), V(0.28, 0.18, 0.08), fine.r.mul(0.5).add(small.g.mul(0.5))), moss = mix(litter, V(0.085, 0.12, 0.03), smoothstep(0.48, 0.62, small.r.mul(0.5).add(fine.b.mul(0.5)))), dry = mix(mix(moss, V(0.2, 0.165, 0.11), smoothstep(-0.008, -0.002, lake)), leaf, crown);
    const lean = broad.ba.sub(0.5).mul(0.5).add(small.ba.sub(0.5).mul(0.3)).sub(top.yz.mul(crown).mul(0.55)).add(dot1.ba.sub(0.5).mul(crown.add(0.3)).mul(near)), up = normalize(vec3(lean.x.negate(), 1, lean.y.negate()));
    const ground = dry.mul(max(dot(up, sun), 0).mul(1.75).add(0.14)).mul(light), flat = normalize(vec3(fine.b.sub(0.5).mul(0.05).add(small.b.sub(0.5).mul(0.03)), 1, fine.a.sub(0.5).mul(0.05).add(small.a.sub(0.5).mul(0.03)))), back = reflect(d, flat), shine = pow(float(1).sub(max(dot(flat, d.negate()), 0)), 5).mul(0.94).add(0.03);
    const shallow = smoothstep(0.11, 0, lake.add(small.g.sub(0.5).mul(0.03))), deep = mix(V(0.008, 0.04, 0.05), mix(V(0.03, 0.13, 0.09), V(0.12, 0.17, 0.085), smoothstep(0.55, 1, shallow)), shallow);
    return mix(ground, deep.mul(light).mul(0.9).add(above.mul(shine)).add(light.mul(pow(max(dot(back, sun), 0), 1100).mul(0.45))), wet.mul(crown.mul(smoothstep(0.012, 0.004, lake)).oneMinus()));
  };
  /** The walls of the valley, high on both sides and open along it, and haze over the water. */
  const around = (out: any, _at: any, d: any, high: any, _reach: any, _hit: any): any => {
    const level = max(length(d.xz), 1e-3), turn = atan(d.x, d.z.negate()), sides = sin(turn).abs().pow(0.7).mul(0.85).add(0.15), wall = (far: number, tall: number, at: number, col: any, much: number, from: any): any => { const y = high.add(d.y.mul(float(far).div(level))), ridge = n2(vec2(turn.mul(0.42).add(at), at)).r.mul(1.1).add(n2(vec2(turn.mul(1.9), at + 0.3)).g.mul(0.45)).add(n2(vec2(turn.mul(7), at + 0.6)).b.mul(0.13)).sub(0.28).mul(tall).mul(sides); return mix(from, col, smoothstep(0, 0.02, ridge.sub(y)).mul(smoothstep(-0.01, 0.12, y)).mul(smoothstep(3, 0.9, high)).mul(much)); };
    const hill = wall(8, 1.15, 0.2, V(0.16, 0.22, 0.19), 0.9, wall(17, 2.3, 0.7, V(0.34, 0.43, 0.48), 0.85, out));
    return mix(hill, V(0.62, 0.7, 0.72), exp(abs(d.y).mul(-15)).mul(smoothstep(2.5, 0.3, high)).mul(0.6));
  };
  return { valley, around };
}

/**
 * The flat that the fall into the Sierra de Zapla ends over: red mud without a single plant, cracked where it has dried, with pale crusts of salt, and creeks that wind out to the sea.
 * Mud that dried out between tides is read from the rocks. Where the creeks ran, and how wide the flat was, is our guess. The cracks that can be seen from high up are drawn much larger than real ones.
 */
function bareFlat(n2: (p: any) => any) {
  const V = (x: number, y: number, z: number): any => vec3(x, y, z);
  const valley = (g: any, d: any, sun: any, light: any, above: any, near: any): any => {
    const broad = n2(g.div(5.7)).toVar(), mid = n2(g.div(0.43)).toVar(), small = n2(g.div(0.061)).toVar(), fine = n2(g.div(0.0083)).toVar(), dot1 = n2(g.div(0.0013)).toVar(), shore = g.x.add(0.55).add(sin(g.y.mul(1.9)).mul(0.22)).add(sin(g.y.mul(5.1).add(1)).mul(0.06)).add(mid.r.sub(0.5).mul(0.05)).toVar();
    // The sea lies where `shore` is above 1. Creeks get wider towards it.
    const sea = smoothstep(0.98, 1.03, shore.add(small.g.sub(0.5).mul(0.06))), run = smoothstep(-1.4, 1, shore), bow = g.y.add(0.17).add(sin(g.x.mul(3.1).add(g.y.mul(2.3))).mul(0.16)).add(sin(g.x.mul(11).add(g.y.mul(4.7))).mul(0.055)).add(sin(g.x.mul(31).add(g.y.mul(9))).mul(0.014)).add(broad.a.sub(0.5).mul(0.25)).add(small.b.sub(0.5).mul(0.012)), away = abs(fract(bow.div(0.83).add(0.5)).sub(0.5)).mul(0.83), girth = run.mul(mid.b.mul(0.9).add(0.35)), creek = smoothstep(girth.mul(0.036).add(0.003), girth.mul(0.024), away).mul(smoothstep(0, 0.25, run)), arm = abs(fract(g.x.div(0.11).add(sin(g.y.mul(39)).mul(0.13)).add(mid.g.mul(0.9))).sub(0.5)).mul(0.11), rill = smoothstep(0.0034, 0.0008, arm).mul(smoothstep(0.13, 0.03, away)).mul(smoothstep(0.15, 0.3, run));
    const wet = max(sea, max(creek, rill.mul(0.85))).toVar(), damp = max(smoothstep(0.1, 0.01, away).mul(run), smoothstep(0.72, 1, shore)).toVar(), plates = mudPlates(g.add(fine.rg.sub(0.5).mul(0.004)), 0.016, 0.3).toVar(), chips = mudPlates(g.yx.add(dot1.rg.sub(0.5).mul(0.0008)), 0.0042, 4.1).toVar(), dried = damp.oneMinus().mul(smoothstep(0.3, 0.5, mid.r.mul(0.5).add(small.b.mul(0.5)))), pixel = length(fwidth(g)) as any, crack = smoothstep(0.17, 0.03, plates.x).mul(smoothstep(0.0055, 0.002, pixel)).max(smoothstep(0.2, 0.03, chips.x).mul(0.6).mul(smoothstep(0.003, 0.0008, pixel))).mul(dried);
    const red = mix(mix(V(0.4, 0.19, 0.125), V(0.225, 0.095, 0.068), smoothstep(0.36, 0.64, mid.g.mul(0.5).add(small.r.mul(0.5)))), V(0.29, 0.155, 0.15), smoothstep(0.45, 0.65, broad.g.mul(0.5).add(mid.b.mul(0.5)))).mul(fine.g.mul(0.45).add(dot1.r.mul(0.35)).add(0.62)), pale = mix(red, V(0.42, 0.37, 0.27), smoothstep(0.56, 0.7, broad.r.mul(0.5).add(mid.r.mul(0.5))).mul(0.6)), salt = smoothstep(0.64, 0.72, mid.g.mul(0.55).add(small.b.mul(0.45))).mul(damp.oneMinus()).mul(0.75);
    const mats = smoothstep(0.5, 0.64, small.g.mul(0.5).add(mid.b.mul(0.5))).mul(damp), dry = mix(mix(mix(pale, V(0.6, 0.55, 0.49), salt), V(0.105, 0.062, 0.05), damp.mul(0.62)), V(0.05, 0.04, 0.028), mats.mul(0.6)).mul(crack.mul(0.72).oneMinus()).mul(plates.w.mul(0.16).add(0.92));
    const lean = broad.ba.sub(0.5).mul(0.25).add(small.ba.sub(0.5).mul(0.3)).add(fine.ba.sub(0.5).mul(0.25)).sub(plates.yz.mul(0.13).mul(dried).mul(smoothstep(0.0055, 0.002, pixel))).add(dot1.ba.sub(0.5).mul(0.3).mul(near)), up = normalize(vec3(lean.x.negate(), 1, lean.y.negate())), ground = dry.mul(max(dot(up, sun), 0).mul(1.7).add(0.13)).mul(light), flat = normalize(vec3(fine.b.sub(0.5).mul(0.05), 1, fine.a.sub(0.5).mul(0.05))), back = reflect(d, flat), shine = pow(float(1).sub(max(dot(flat, d.negate()), 0)), 5).mul(0.94).add(0.03);
    const deep = mix(V(0.19, 0.095, 0.062), V(0.05, 0.1, 0.09), smoothstep(1.02, 1.5, shore)); return mix(ground, deep.mul(light).mul(0.9).add(above.mul(shine)).add(light.mul(pow(max(dot(back, sun), 0), 600).mul(0.5))), wet);
  };
  /** Nothing stands on this land: only haze where it ends. */
  const around = (out: any, _at: any, d: any, high: any, _reach: any, _hit: any): any => mix(out, V(0.66, 0.66, 0.63), exp(abs(d.y).mul(-15)).mul(smoothstep(2.5, 0.3, high)).mul(0.65));
  return { valley, around };
}

/**
 * The valley that the fall into South Africa ends over: a wide, sandy river bed with a few threads of water left in it, woods along its banks where many crowns are bare already, and a red and olive plain with nothing on it.
 * A river with several channels, woods near it and bare ground further out are read from the rocks. How the channels ran, how many trees had died and how bare the plain was are our guess.
 */
function dyingValley(n2: (p: any) => any) {
  const V = (x: number, y: number, z: number): any => vec3(x, y, z), wind = (k: any): any => sin(k.mul(1.7).add(0.6)).mul(0.42).add(sin(k.mul(4.3)).mul(0.1)), course = (k: any): any => wind(k).sub(wind(float(0)));
  const valley = (g: any, d: any, sun: any, light: any, above: any, near: any): any => {
    const broad = n2(g.div(5.3)).toVar(), mid = n2(g.div(0.43)).toVar(), small = n2(g.div(0.063)).toVar(), fine = n2(g.div(0.0087)).toVar(), dot1 = n2(g.div(0.0013)).toVar(), side = g.x.sub(course(g.y)).add(0.06).toVar(), off = abs(side).add(mid.r.sub(0.5).mul(0.06)).add(small.r.sub(0.5).mul(0.018)).toVar(), bed = smoothstep(0.15, 0.135, off).toVar();
    // Threads of water that part and meet again between bars of sand. Some have run dry and are only darker.
    const thread = (by: number, wide: number, a: number, b: number): any => abs(side.sub(sin(g.y.mul(a).add(by)).mul(0.07)).sub(sin(g.y.mul(b).add(by * 2.3)).mul(0.022)).add(small.g.sub(0.5).mul(0.012))).div(wide), one = thread(0.4, 0.011, 4.1, 13).toVar(), two = thread(3.3, 0.008, 5.3, 17), old = min(two, thread(1.9, 0.014, 3.1, 11)).toVar(), wet = smoothstep(1.06, 0.9, one.add(smoothstep(0.52, 0.66, mid.b).mul(0.7))).mul(bed).toVar(), damp = smoothstep(2.6, 0.9, min(one, old)).mul(bed);
    const bent = g.add(sin(g.yx.mul(41)).mul(0.005)), big = crowns(bent, 0.0112, 0.3, 0.3).toVar(), less = crowns(vec2(bent.x.mul(0.6).sub(bent.y.mul(0.8)), bent.x.mul(0.8).add(bent.y.mul(0.6))), 0.0083, 7.7, 0.3).toVar(), top = (select(big.x.greaterThan(less.x.mul(0.8)), big, less.mul(vec4(0.8, 1, 1, 1))) as any).toVar();
    const belt = smoothstep(0.5, 0.17, off.add(mid.g.sub(0.5).mul(0.55))).mul(smoothstep(0.145, 0.165, off)), crown = smoothstep(0.08, 0.2, top.x).mul(smoothstep(0.38, 0.62, belt.sub(top.w.sub(0.5).mul(0.55)))).toVar(), dead = smoothstep(0.43, 0.5, top.w.mul(0.75).add(mid.r.mul(0.25)).add(smoothstep(0.2, 0.42, off).mul(0.16))).toVar();
    const leaf = mix(mix(V(0.085, 0.115, 0.03), V(0.3, 0.235, 0.06), smoothstep(0.25, 0.6, top.w)), mix(V(0.2, 0.17, 0.14), V(0.33, 0.29, 0.24), dot1.r), dead).mul(dot1.g.mul(0.5).add(fine.g.mul(0.4)).add(0.55)).mul(top.x.mul(0.75).add(0.42)), held = crown.mul(mix(float(1), smoothstep(0.42, 0.58, dot1.b.mul(0.5).add(fine.b.mul(0.5))).mul(0.8), dead)).toVar();
    const clay = mix(mix(V(0.34, 0.15, 0.085), V(0.235, 0.105, 0.065), smoothstep(0.38, 0.62, mid.g.mul(0.5).add(small.r.mul(0.5)))), V(0.27, 0.245, 0.15), smoothstep(0.47, 0.6, broad.g.mul(0.45).add(mid.r.mul(0.35)).add(small.b.mul(0.2)))).mul(fine.g.mul(0.5).add(dot1.r.mul(0.5)).add(0.5)), sand = mix(V(0.6, 0.47, 0.32), V(0.44, 0.33, 0.225), smoothstep(0.38, 0.62, fine.r.mul(0.4).add(small.r.mul(0.6)))), scrub = smoothstep(0.6, 0.65, small.g.mul(0.35).add(fine.r.mul(0.4)).add(mid.b.mul(0.25)).add(belt.mul(0.12))).mul(bed.oneMinus()).toVar();
    const dry = mix(mix(mix(mix(clay, mix(V(0.19, 0.11, 0.06), V(0.3, 0.19, 0.1), fine.r), belt.mul(0.7)), V(0.13, 0.14, 0.05), scrub.mul(0.8)), mix(sand, V(0.24, 0.155, 0.095), damp.mul(0.75)), bed), leaf, held);
    const lean = broad.ba.sub(0.5).mul(0.45).add(small.ba.sub(0.5).mul(0.35)).sub(top.yz.mul(held).mul(0.55)).add(fine.ba.sub(0.5).mul(0.35)).add(dot1.ba.sub(0.5).mul(held.add(0.3)).mul(near)), up = normalize(vec3(lean.x.negate(), 1, lean.y.negate()));
    const ground = dry.mul(max(dot(up, sun), 0).mul(1.7).add(0.12)).mul(light), flat = normalize(vec3(fine.b.sub(0.5).mul(0.04), 1, fine.a.sub(0.5).mul(0.04))), back = reflect(d, flat), shine = pow(float(1).sub(max(dot(flat, d.negate()), 0)), 5).mul(0.94).add(0.03);
    return mix(ground, V(0.085, 0.075, 0.045).mul(light).mul(0.8).add(above.mul(shine)).add(light.mul(pow(max(dot(back, sun), 0), 420).mul(0.9))), wet);
  };
  /** Low, far rises and dust over the plain: no mountains stood near by. */
  const around = (out: any, _at: any, d: any, high: any, _reach: any, _hit: any): any => {
    const level = max(length(d.xz), 1e-3), turn = atan(d.x, d.z.negate()), y = high.add(d.y.mul(float(23).div(level))), ridge = n2(vec2(turn.mul(0.27).add(0.6), 0.1)).r.mul(0.8).add(n2(vec2(turn.mul(1.2), 0.5)).g.mul(0.2)).sub(0.4).mul(0.7), hill = mix(out, V(0.42, 0.37, 0.34), smoothstep(0, 0.02, ridge.sub(y)).mul(smoothstep(-0.01, 0.16, y)).mul(smoothstep(3, 0.9, high)).mul(0.7));
    return mix(hill, V(0.7, 0.57, 0.42), exp(abs(d.y).mul(-13)).mul(smoothstep(2.5, 0.3, high)).mul(0.68));
  };
  return { valley, around };
}

/**
 * The Earth seen from space down to a few metres above the waves, worked out for each pixel in one pass.
 * Everything is measured from the spot the flight ends at, because distances from the centre of the Earth are
 * too large for a graphics card to tell one wave from the next.
 *
 * The map holds the height of the land and the depth of the sea in red, and in green the distance to
 * the coast of today's North America, carried back with its old plate. Blue says how much grows on the land.
 *
 * Where the way down ends on dry land, `springs` draws the valley there, for 'red' the plain with the dry river, for 'wood' the swamp forest, for 'flood' a forest under the water of a river, for 'shore' the mud and the wood by the sea, for 'lake' the deep lake between its walls, for 'dust' the valley that is drying out, and for 'mud' the bare flat by the sea.
 *
 * A `wide` globe is the one on the title. It is only seen from space, but from every side, and it can stand between two maps.
 * There, every point is looked up where its block of the Earth lay on either map, so that the lands slide instead of fading.
 */
export class Globe {
  readonly scene = new THREE.Scene(); private lens = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private at = uniform(new THREE.Vector3()); private high = uniform(20000); private right = uniform(new THREE.Vector3()); private up = uniform(new THREE.Vector3()); private ahead = uniform(new THREE.Vector3());
  private east = uniform(new THREE.Vector3()); private zenith = uniform(new THREE.Vector3()); private south = uniform(new THREE.Vector3());
  readonly sun = uniform(new THREE.Vector3(0.5, 0.7, 0.4).normalize()); /** How strongly today's coastline is drawn, 0 to 1. */ readonly trace = uniform(0); /** Depth of the water around the spot, in metres, or 0 to follow the map. */ readonly depth = uniform(0);
  /** The poleward latitude, in degrees, from which land is under ice in the south and in the north; 95 for none. */ readonly ice = uniform(new THREE.Vector2(95, 95)); /** How much of the cloud is drawn, 0 to 1. */ readonly cover = uniform(1); /** How many metres the sea has fallen below the map. */ readonly fall = uniform(0); /** How far `depth` is trusted, 0 to 1. */ readonly sure = uniform(1);
  /** For a wide globe, a ring of rubble over the equator: how far it has spread round the Earth, and how much of it is drawn, 0 to 1. */ readonly ring = uniform(0); readonly haze = uniform(1);
  readonly map: any; /** For a wide globe, the next map in time, and how far towards it we are. */ readonly later: any; readonly blend = uniform(0); /** For a wide globe, the turn of every block from the first map to the next, and how far the fine shape of the ground is the one that the way down has, 0 to 1. */ readonly drift: any; readonly near = uniform(0);
  private bake: { scene: THREE.Scene; target: THREE.RenderTarget } | null = null; private mesh: THREE.Mesh; private look = new THREE.Vector3(); private shift: [number, number] = [0, 0];

  constructor(private renderer: THREE.WebGPURenderer, detail: 'high' | 'low', wide = false, springs: boolean | 'red' | 'wood' | 'flood' | 'lake' | 'shore' | 'dust' | 'mud' = false) {
    const map = this.map = texture(blank()), later = this.later = texture(blank()), still = new THREE.DataTexture(new Uint16Array(4), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType), noise = softNoise(), R = EARTH, layers = detail === 'high' ? 5 : 3;
    const { at, high, sun, trace } = this; still.needsUpdate = true; this.drift = texture(still);
    // Where two of these hold the same map while the shader is made, three would make them one for good, and the globe would leap from map to map.
    for (const t of [this.map, this.later, this.drift]) t.mergeable = false;
    const n2 = (p: any) => texture(noise, p);
    const metres = (v: any) => { const s = v.sub(0.50196).mul(2); return s.mul(abs(s)).mul(10000); };

    // Flat coordinates in km, spreading out from the spot, exact close to it.
    const flat = (v: any) => { const l = length(v.xz).max(1e-6); return v.xz.div(l).mul(atan(l, v.y.add(R))).mul(R); };
    // Those coordinates tear on the far side of the Earth, so a wide globe has a second set there, and fades between the two.
    const behind = (v: any) => { const l = length(v.xz).max(1e-6); return v.xz.div(l).mul(atan(l, v.y.add(R).negate())).mul(R).add(5300); };
    const both = (v: any, f: (c: any) => any): any => wide ? mix(f(flat(v)), f(behind(v)), smoothstep(0.12, -0.3, v.y.add(R).div(length(v.add(vec3(0, R, 0)))))) : f(flat(v));
    // The detail that the maps lack: how rough the coasts are, how the colour of the soil varies, and the slopes of small hills.
    const grain = (g: any) => vec4(n2(g.div(1500)).r.sub(0.5).add(n2(g.div(330)).g.sub(0.5).mul(0.6)).add(n2(g.div(70)).r.sub(0.5).mul(0.35)).add(wide ? float(0) : n2(g.div(13)).g.sub(0.5).mul(0.2)), n2(g.div(2600)).g.mul(0.6).add(n2(g.div(520)).r.mul(0.28)).add(n2(g.div(90)).g.mul(0.12)), n2(g.div(330)).ba.sub(0.5).add(n2(g.div(70)).ba.sub(0.5)));
    const valley = springs === 'red' ? redPlain(n2) : springs === 'wood' ? coalForest(n2) : springs === 'flood' ? coalForest(n2, true) : springs === 'lake' ? riftLake(n2) : springs === 'shore' ? tideShore(n2) : springs === 'dust' ? dyingValley(n2) : springs === 'mud' ? bareFlat(n2) : hotSprings(n2);
    const sheets = wide ? this.prepare(grain, (n) => both(n.mul(R).sub(vec3(0, R, 0)), grain)) : null;

    const shade = Fn(() => {
      const q = screenUV.mul(2).sub(1), d = normalize(this.ahead.add(this.right.mul(q.x)).sub(this.up.mul(q.y))).toVar();
      const oc = at.add(vec3(0, R, 0)), b = dot(oc, d).toVar();
      /** Distance to a shell this many km above the sea, seen from outside it; negative if the ray misses. */
      const shell = (k: any) => { const h = high.sub(k), c = h.mul(float(2 * R).add(high).add(k)), w = b.mul(b).sub(c); return select(w.greaterThan(0).and(b.lessThan(0)), c.div(b.negate().add(sqrt(max(w, 0)))), float(-1)); };
      const t = shell(float(0)).toVar(), hit = t.greaterThan(0);
      const reach = max(t, 0), p = at.add(d.mul(reach)).toVar(), n = normalize(p.add(vec3(0, R, 0))).toVar();
      const g = flat(p).toVar(), pixel = reach.mul(0.0008);

      // --- the ground
      const w = normalize(this.east.mul(n.x).add(this.zenith.mul(n.y)).add(this.south.mul(n.z))), lat = asin(w.y.clamp(-1, 1)).toVar(), lon = atan(w.x, w.z);
      const place = (v: any) => vec2(atan(v.x, v.z).div(Math.PI * 2).add(0.5), asin(v.y.clamp(-1, 1)).div(Math.PI).add(0.5)), st: any = vec2(lon.div(Math.PI * 2).add(0.5), lat.div(Math.PI).add(0.5)).toVar();
      // Where this ground lay when the first map was drawn, and where it will lie on the next.
      const move = this.drift.sample(st).level(float(0)).xyz.toVar(), pace = length(move).max(1e-6).toVar(), axis = move.div(pace), turned = (k: any) => { const a = pace.mul(k); return w.mul(cos(a)).add(cross(axis, w).mul(sin(a))).add(axis.mul(dot(axis, w)).mul(float(1).sub(cos(a)))); };
      const was = wide ? place(turned(this.blend.negate())).toVar() : st, willBe = wide ? place(turned(float(1).sub(this.blend))).toVar() : st;
      const read = (o: any): any => wide ? mix(map.sample(was.add(o)).level(float(0)), later.sample(willBe.add(o)).level(float(0)), this.blend) : map.sample(st.add(o)).level(float(0));
      const seen = read(vec2(0, 0)).toVar();
      // Seen from everywhere, the detail is drawn once for the whole Earth and then moves with the ground. It dims where two copies mix, so it is raised a little there.
      const mixed = (this.blend as any).mul(this.blend).add(float(1).sub(this.blend).mul(float(1).sub(this.blend))), lift = mix(float(1), float(1).div(sqrt(mixed)), smoothstep(0.004, 0.03, pace)), spread = (v: any) => v.sub(vec4(0, 0.5, 0, 0)).mul(lift).add(vec4(0, 0.5, 0, 0));
      const detailed: any = (sheets ? mix(spread(mix(sheets.all.sample(was).level(float(0)), sheets.all.sample(willBe).level(float(0)), this.blend)), sheets.here.sample(st).level(float(0)), this.near) : grain(g)).toVar(), rough = detailed.x;
      const calm = wide ? mix(float(1), smoothstep(40, 420, length(g)), this.near) : smoothstep(40, 420, length(g)), known = smoothstep(1000, 80, length(g).add(n2(g.div(1300)).g.sub(0.5).mul(900))).mul(this.depth.notEqual(0).select(this.sure, float(0))), base = mix(metres(seen.r), this.depth.negate(), known).toVar();
      const h = base.add(rough.mul(min(abs(base).mul(0.75).add(60), 900)).mul(calm)).add(this.fall).toVar();
      const dx = vec2(1 / 2048, 0), dy = vec2(0, 1 / 1024), slope = vec2(read(dx).r.sub(read(dx.negate()).r), read(dy).r.sub(read(dy.negate()).r));
      const fine = detailed.zw;
      const land = smoothstep(-4, 6, h).toVar();
      const tilt = vec2(slope.x.negate().mul(9).sub(fine.x.mul(0.5)), slope.y.mul(9).sub(fine.y.mul(0.5)));
      // Near the spot, east and south are x and z. Seen from every side, they have to be worked out for each place.
      const eastward = normalize(vec3(w.z, 0, w.x.negate())), southward = cross(eastward, w), local = (v: any) => vec3(dot(v, this.east), dot(v, this.zenith), dot(v, this.south));
      const bump = normalize(n.add((wide ? local(eastward).mul(tilt.x).add(local(southward).mul(tilt.y)) : vec3(tilt.x, 0, tilt.y)).mul(land)));
      const day = dot(n, sun).toVar(), dusk = smoothstep(-0.12, 0.25, day);
      const light = vec3(1, 0.96, 0.9).mul(exp(vec3(0.0058, 0.0135, 0.0331).mul(-6).div(max(day, 0).add(0.06)))).mul(smoothstep(-0.08, 0.1, day)).toVar();

      // Bare ground: sand near the sea, darker rock inland, pale heights. Before there were plants, that was all.
      const dirt = detailed.y, ground = mix(mix(vec3(0.36, 0.21, 0.115), vec3(0.17, 0.1, 0.07), smoothstep(0.42, 0.66, dirt)), vec3(0.46, 0.34, 0.22), smoothstep(0.5, 0.32, dirt).mul(smoothstep(900, 100, h)));
      const rock = mix(mix(vec3(0.4, 0.33, 0.24), ground, smoothstep(0, 130, h)), vec3(0.3, 0.27, 0.25), smoothstep(1200, 3500, h));
      const grown = smoothstep(0.05, 0.36, seen.b.add(dirt.sub(0.5).mul(0.35)).mul(smoothstep(0, 0.12, seen.b))), leaf = mix(vec3(0.17, 0.17, 0.06), vec3(0.028, 0.075, 0.022), smoothstep(0.25, 0.75, seen.b.add(dirt.sub(0.5).mul(0.3))));
      const cold = abs(lat).mul(180 / Math.PI).add(max(h, 0).div(125)).add(rough.mul(7)), frozen = select(lat.lessThan(0), smoothstep(this.ice.x, this.ice.x.add(3), cold), smoothstep(this.ice.y, this.ice.y.add(3), cold)).toVar();
      const earth = mix(mix(rock, leaf, grown.mul(0.92)), vec3(0.72, 0.77, 0.82), frozen).mul(max(dot(bump, sun), 0).mul(1.45).add(0.04)).mul(light);

      const depth = max(h.negate(), 0), sea = mix(mix(vec3(0.055, 0.25, 0.25), vec3(0.018, 0.11, 0.16), smoothstep(5, 130, depth)), vec3(0.004, 0.022, 0.06), smoothstep(90, 1900, depth));
      const near = smoothstep(120, 6, reach), wind = vec2(time.mul(0.004), time.mul(0.0025));
      const swell = n2(g.div(3.1).add(wind.mul(0.6))).ba.sub(0.5).mul(0.6).add(n2(g.div(0.61).sub(wind.yx.mul(1.6))).ba.sub(0.5)).add(n2(g.div(0.093).add(wind.mul(5))).ba.sub(0.5).mul(0.9)).add(n2(g.div(0.017).sub(wind.yx.mul(14))).ba.sub(0.5).mul(0.7)).mul(near).mul(0.42);
      const face = normalize(n.sub(vec3(swell.x, 0, swell.y))), r = reflect(d, face), fres = pow(float(1).sub(max(dot(face, d.negate()), 0)), 5).mul(0.94).add(0.02);
      const above = mix(vec3(0.5, 0.62, 0.72), vec3(0.09, 0.22, 0.46), pow(max(r.y, 0), 0.55));
      const spark = max(dot(r, sun), 0), glint = pow(spark, 900).mul(26).mul(near).add(pow(spark, mix(float(22), float(260), near)).mul(mix(mix(float(0.16), float(0.035), smoothstep(100, 3000, high)), float(1.6), near)));
      const water = sea.mul(max(day, 0).mul(1.1).add(0.03)).mul(light).add(above.mul(fres).mul(dusk).mul(near.mul(0.85).add(0.15))).add(light.mul(glint));
      const colour = mix(water, earth, land).toVar();
      if (springs) If(high.lessThan(60), () => { const v = valley.valley(g, d, sun, light, above, near); colour.assign(mix(colour, v, smoothstep(26, 7, length(g)).mul(smoothstep(60, 22, high)))); });

      // Today's coast, as a fine glowing line of the same width at any height.
      const broad = max(pixel.mul(1.6), 9), drawn = (v: any) => { const line = abs(v.sub(0.50196)).mul(2 * 640); return smoothstep(broad.mul(1.7), broad.mul(0.5), line).mul(0.85).add(smoothstep(broad.mul(9), 0, line).mul(0.13)).mul(select(v.greaterThan(0.004), float(1), float(0))); };
      // Between two maps the lines themselves are faded: the mean of two distances would draw a coast where there is none.
      const coastline = wide ? mix(drawn(map.sample(was).level(float(0)).g), drawn(later.sample(willBe).level(float(0)).g), this.blend) : drawn(seen.g);
      colour.addAssign(vec3(1, 0.72, 0.32).mul(coastline).mul(trace));

      // --- clouds, as a few thin sheets one above the other
      const cloud = (v: any, lift: any, soft: any) => both(v, (c) => {
        const up = normalize(v.add(vec3(0, R, 0))), y = dot(vec3(this.east.y, this.zenith.y, this.south.y), up);
        const soft1 = n2(c.div(7400)), soft2 = n2(c.div(2300).add(0.21)), bend = soft1.rg.sub(0.5).mul(3800).add(soft2.rg.sub(0.5).mul(560)), e = c.add(bend).add(time.mul(2));
        const big = n2(e.div(vec2(9800, 6100)).add(0.37)).g, mid = n2(e.div(vec2(2300, 1500))).r, small = n2(e.div(330)).g, tiny = wide ? float(0.5) : n2(c.div(37)).r, wisp = wide ? float(0.5) : n2(c.div(6.3)).g, puff = wide ? float(0.5) : n2(c.div(1.1)).r;
        // Wet belts at the equator and the middle latitudes, drier ones between, as on any turning globe with this much sun.
        const belt = exp(y.mul(y).mul(-60)).mul(0.07).add(smoothstep(0.55, 0.85, abs(y)).mul(0.09)).sub(exp(abs(y).sub(0.4).pow(2).mul(-50)).mul(0.05));
        const open = smoothstep(900, 60, length(c)).mul(0.045);
        const m = big.mul(0.44).add(mid.mul(0.31)).add(small.mul(0.12)).add(tiny.mul(0.07)).add(wisp.mul(0.04)).add(puff.mul(0.03)).add(belt).sub(open);
        return smoothstep(float(0.52).add(lift), float(0.52).add(lift).add(soft), m).pow(1.25).mul(this.cover);
      });
      const shadow = cloud(p.add(sun.mul(float(CLOUDS + 6).div(max(sun.y, 0.3)))), float(0.012), float(0.2)).mul(0.55);
      colour.mulAssign(float(1).sub(shadow.mul(smoothstep(0, 0.3, day))));
      colour.assign(select(hit, colour, vec3(0)));

      // --- the air: how much of it the ray goes through, and what it scatters
      const H = 8.5, thin = exp(high.div(-H)), low = b.div(length(oc)), chap = (mu: any) => float(1).div(mu.add(0.025));
      const skim = max(sqrt(max(dot(oc, oc).sub(b.mul(b)), 0)).sub(R), 0);
      const through = select(hit, min(chap(max(dot(n, d).negate(), 0)).sub(thin.mul(chap(max(low.negate(), 0)))).mul(H), reach), select(b.greaterThan(0), thin.mul(chap(max(low, 0))).mul(H), max(exp(skim.div(-H)).mul(80).sub(thin.mul(chap(max(low.negate(), 0)))), 0).mul(H))).max(0);
      const tau = vec3(0.0058, 0.0135, 0.0331).mul(through), pass = exp(tau.negate());
      const mid = normalize(select(hit, p, at.add(d.mul(max(b.negate(), 0)))).add(vec3(0, R, 0))), sunny = dot(mid, sun);
      // From space the blue veil is held back a little, as a photographer would, so that the lands keep their colour.
      const glow = vec3(0.62, 0.74, 0.92).mul(select(hit, mix(float(1), float(0.27), smoothstep(30, 2500, high).mul(smoothstep(0.12, 0.6, dot(n, d).negate()))), float(1))).mul(smoothstep(-0.22, 0.35, sunny)).mul(mix(vec3(1.25, 0.72, 0.4), vec3(1), smoothstep(-0.05, 0.3, sunny)));
      const halo = pow(max(dot(d, sun), 0), 24).mul(0.6).mul(thin);
      // Stars only show where there is no air in front of them.
      const cell = d.mul(170), id = floor(cell).add(200), seed = hash(floor(hash(id.x.add(id.y.mul(401))).mul(30000)).add(id.z.mul(401))), star = smoothstep(0.32, 0.04, length(fract(cell).sub(0.5))).mul(smoothstep(0.985, 1, seed)).mul(1.4);
      const veil = (from: any) => from.mul(pass).add(glow.mul(vec3(1).sub(pass)).mul(halo.add(0.72)));
      const out = veil(select(hit, colour, vec3(star))).toVar();
      if (springs) If(high.lessThan(4), () => { out.assign(valley.around(out, at, d, high, reach, hit)); });
      // The sheets go over the air below them; from up here nearly all of it is.
      const overcast = () => { for (let i = 0; i < layers; i++) {
        const lift = i / Math.max(1, layers - 1), k = CLOUDS - 1.6 + lift * 3.2, tc = shell(float(k)).toVar(), v = at.add(d.mul(max(tc, 0)));
        const seenFrom = smoothstep(0, 0.5, high.sub(k)), a = cloud(v, float(lift * 0.055 - 0.012), float(0.235)).mul(detail === 'high' ? 0.5 : 0.72).mul(select(tc.greaterThan(0), seenFrom, float(0)));
        const nc = normalize(v.add(vec3(0, R, 0))), lit = max(dot(nc, sun), 0), sunlight = exp(vec3(0.0058, 0.0135, 0.0331).mul(-5).div(lit.add(0.06))).mul(smoothstep(-0.06, 0.12, dot(nc, sun)));
        const edge = smoothstep(0, 0.12, dot(nc, d).negate());
        out.assign(mix(out, sunlight.mul(lit.mul(0.75).add(0.2)).mul(0.62 + lift * 0.5).add(vec3(0.02, 0.03, 0.05).mul(lit)), a.mul(edge)));
      } };
      // Below the clouds they cannot be seen, and the time goes to the valley.
      if (springs) If(high.greaterThan(4), overcast); else overcast();
      if (wide) If(this.ring.greaterThan(0), () => {
        // The ring lies flat over the equator. Its shape is made up; its edge is about as far out as the Earth can tear a loose asteroid apart.
        const pole = vec3(this.east.y, this.zenith.y, this.south.y), dense = (k: any) => { const band = n2(vec2(k.mul(0.83), 0.37)).r.mul(0.65).add(n2(vec2(k.mul(4.1), 0.71)).g.mul(0.35)); return smoothstep(1.38, 1.46, k).mul(smoothstep(2.3, 2.16, k)).mul(smoothstep(0.3, 0.62, band).mul(0.8).add(0.12)); };
        const far = dot(oc, pole).negate().div(dot(d, pole)).toVar(), q = oc.add(d.mul(far)).toVar(), k = length(q).div(R).toVar(), front = far.greaterThan(0).and(hit.not().or(far.lessThan(t)));
        // It begins as a streak on the near side. The inner pieces go round faster, so the streak is sheared as it grows.
        const c0 = normalize(oc.sub(pole.mul(dot(oc, pole)))), s0 = cross(pole, c0), turn = atan(dot(q, s0), dot(q, c0)).sub(k.sub(1.8).mul(-1.1).mul(float(1).sub(this.ring))), round = smoothstep(0, 0.28, this.ring.mul(3.6).sub(abs(turn))).mul(smoothstep(0, 0.12, this.ring));
        const back = dot(q, sun), shade2 = select(back.lessThan(0), smoothstep(0.97, 1.03, length(q.sub(sun.mul(back))).div(R)), float(1));
        const speck = n2(vec2(turn.mul(1.9), k.mul(7))).r.mul(0.5).add(0.75), dust = vec3(0.62, 0.55, 0.47).mul(speck).mul(shade2.mul(0.96).add(0.04));
        // The shadow it throws on the ground, seen where the light comes through it.
        const up2 = dot(n, pole).negate().div(dot(sun, pole)), cast = select(hit.and(up2.greaterThan(0)), dense(length(n.add(sun.mul(up2)))), float(0)).mul(this.ring).mul(this.haze); out.mulAssign(float(1).sub(cast.mul(0.5)));
        out.assign(mix(out, dust, select(front, dense(k).mul(round), float(0)).mul(this.haze).mul(0.92)));
      });
      // Falling through the cloud itself.
      const inside2 = exp(high.sub(CLOUDS).div(1.5).pow(2).negate()).mul(0.97);
      out.assign(mix(out, vec3(0.72, 0.78, 0.84).mul(d.y.mul(0.25).add(0.9)), inside2));
      return vec4(out.add(rand(screenUV.add(fract(time))).sub(0.5).mul(0.006)).max(0), 1);
    });
    const m = new THREE.MeshBasicNodeMaterial({ depthTest: false, depthWrite: false }); m.colorNode = shade();
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); this.mesh.frustumCulled = false; this.mesh.position.z = -0.5;
    this.scene.add(this.mesh);
  }

  /** Draws the detail of the ground on two sheets: one for the whole Earth, without any seam, and one that settle() draws around a spot. */
  private prepare(grain: (g: any) => any, around: (n: any) => any): { all: any; here: any } {
    const at = () => { const a = uv().y.sub(0.5).mul(Math.PI), o = uv().x.sub(0.5).mul(Math.PI * 2); return vec3(cos(a).mul(sin(o)), sin(a), cos(a).mul(cos(o))); };
    const sheet = (shade: () => any) => {
      const m = new THREE.MeshBasicNodeMaterial({ depthTest: false, depthWrite: false }); m.fragmentNode = Fn(shade)(); const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), scene = new THREE.Scene(); mesh.frustumCulled = false; mesh.position.z = -0.5; scene.add(mesh);
      const target = new THREE.RenderTarget(2048, 1024, { type: THREE.HalfFloatType, depthBuffer: false }); target.texture.wrapS = THREE.RepeatWrapping; return { scene, target };
    };
    // Looked at from three sides and mixed, so that nothing is stretched anywhere.
    const all = sheet(() => { const w = at().toVar(), k = pow(abs(w), vec3(5)).toVar(), q = w.mul(EARTH); return grain(q.yz.add(900)).mul(k.x).add(grain(q.xz.add(4100)).mul(k.y)).add(grain(q.xy.add(7700)).mul(k.z)).div(k.x.add(k.y).add(k.z)); });
    const here = this.bake = sheet(() => { const w = at(); return around(vec3(dot(w, this.east), dot(w, this.zenith), dot(w, this.south))); });
    const kept = this.renderer.getRenderTarget(); this.renderer.setRenderTarget(all.target); this.renderer.render(all.scene, this.lens); this.renderer.setRenderTarget(kept);
    return { all: texture(all.target.texture), here: texture(here.target.texture) };
  }
  /** Draws the fine shape of the ground around the present spot, as the way down will have it. */
  settle(): void { if (!this.bake) return; const { scene, target } = this.bake, kept = this.renderer.getRenderTarget(); this.renderer.setRenderTarget(target); this.renderer.render(scene, this.lens); this.renderer.setRenderTarget(kept); }

  /** Points the camera. `half` is the tangent of half the vertical angle of view, `aside` moves the picture right and up in half-screens, to leave room for the words. */
  face(frame: { east: number[]; up: number[]; south: number[] }): void { this.east.value.fromArray(frame.east); this.zenith.value.fromArray(frame.up); this.south.value.fromArray(frame.south); }
  aim(frame: { east: number[]; up: number[]; south: number[] }, at: number[], height: number, ahead: THREE.Vector3, up: THREE.Vector3, half: number, aspect: number, aside: [number, number]): void {
    // The frame's vectors are given in globe coordinates.
    this.face(frame);
    this.at.value.fromArray(at); this.high.value = height; const right = new THREE.Vector3().crossVectors(ahead, up).normalize();
    this.right.value.copy(right).multiplyScalar(half * aspect); this.up.value.crossVectors(right, ahead).normalize().multiplyScalar(half);
    this.look.copy(ahead); this.shift = aside; this.ahead.value.copy(ahead).addScaledVector(this.right.value, -aside[0]).addScaledVector(this.up.value, -aside[1]);
  }
  /** Where a point of the globe falls in the picture, from -1 to 1 to the right and up, and how squarely it faces the camera (0 or less: over the horizon). */
  screen(q: Vec): { x: number; y: number; facing: number } {
    const n = new THREE.Vector3(...q), v = new THREE.Vector3(n.dot(this.east.value), n.dot(this.zenith.value), n.dot(this.south.value)), up = v.clone();
    v.multiplyScalar(EARTH); v.y -= EARTH; v.sub(this.at.value); const z = v.dot(this.look), r = this.right.value, u = this.up.value;
    return { x: v.dot(r) / r.lengthSq() / z + this.shift[0], y: v.dot(u) / u.lengthSq() / z + this.shift[1], facing: -v.normalize().dot(up) };
  }
  async warm(): Promise<void> { await this.renderer.compileAsync(this.scene, this.lens); }
  render(): void { this.renderer.render(this.scene, this.lens); }
}
