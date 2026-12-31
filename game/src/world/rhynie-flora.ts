import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, cameraViewMatrix, float, mix, normalWorld, positionGeometry, positionWorld, sin, smoothstep, texture, varying, vec2, vec3, vec4 } from 'three/tsl';
import { clamp, fbm, lerp, noise2, rng, smooth } from '../core/noise.ts';
import type { Preset } from '../core/view.ts';
import type { RhynieLayout, RhynieSpecies } from '../game/rhynie-land.ts';
import { heaven, SUNLIT } from './air.ts';
import { Stems, sub, unit, type V3 } from './footing.ts';
import { cuticleTexture, maskTexture, mudTexture } from './textures.ts';

/**
 * The plants of the hot springs, from as close as a four millimetre animal sees them. Every stem of the layout is drawn as a row of short bent pieces, and
 * all pieces share a few shapes that the graphics card bends along the stem, so no two plants are alike, thousands cost a handful of calls, and what is
 * drawn is what is climbed. Outlines, bumps, ribs, leaves and spore cases follow the fossils (Kerp 2018; Hetherington 2018 and 2021). That they were green
 * follows from their breathing pores; which green, the bloom of wax and the dew are our guess.
 */
type N = any; const TAU = Math.PI * 2, KIND: Record<RhynieSpecies, number> = { aglaophyton: 0, rhynia: 1, horneophyton: 2, nothia: 3, asteroxylon: 4, prototaxites: 5 };

// ---- shapes of a piece of stem: angle round it, how far along it, how far out in half widths, and how old or shaded that spot is
class Piece {
  private at: number[] = []; private out: number[] = []; private idx: number[] = [];
  vertex(a: number, t: number, r: number, shade: number, n: V3): number { this.at.push(a, t, r, shade); this.out.push(...n); return this.at.length / 4 - 1; }
  /** A sheet over two numbers from 0 to 1. Its light comes from its own bends, for a stem of this half width and pieces this long. */
  sheet(nu: number, nv: number, f: (u: number, v: number) => [number, number, number, number], R: number, L: number, flip = false): this {
    const P = (u: number, v: number): V3 => { const [a, t, r] = f(u, v); return [Math.cos(a) * r * R, Math.sin(a) * r * R, t * L]; }, first = this.at.length / 4, e = 0.004;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv, q = f(u, v), du = sub(P(u + e, v), P(u - e, v)), dv = sub(P(u, v + e), P(u, v - e)); let n: V3 = unit([du[1] * dv[2] - du[2] * dv[1], du[2] * dv[0] - du[0] * dv[2], du[0] * dv[1] - du[1] * dv[0]]); if (flip) n = [-n[0], -n[1], -n[2]]; const c = Math.cos(q[0]), s = Math.sin(q[0]); this.vertex(...q, [n[1] * c - n[0] * s, n[2], n[0] * c + n[1] * s]); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = first + i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1; if (flip) this.idx.push(a, b, c, b, d, c); else this.idx.push(a, c, b, b, c, d); } return this;
  }
  get geometry(): THREE.InstancedBufferGeometry { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.at.flatMap((_, i) => (i % 4 ? [] : [this.at[i], this.at[i + 1], this.at[i + 2]])), 3)); g.setAttribute('shade', new THREE.Float32BufferAttribute(this.at.filter((_, i) => i % 4 === 3), 1)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.out, 3)); g.setIndex(this.idx); return g; }
}
const tube = (p: Piece, along: number, round: number, r = 1): Piece => p.sheet(round, along, (u, v) => [u * TAU, v, r, 1], 1, 4);
/** Raised spots on a tube: half domes for Rhynia, long lens-shaped ribs for Nothia. Sizes in millimetres. */
function spots(p: Piece, n: number, R: number, L: number, wide: number, tall: number, high: number, seed: number, fine: number): Piece {
  const r = rng(seed); for (let i = 0; i < n; i++) { const a0 = i * 2.39996 + r() * 0.5, t0 = (i + 0.2 + 0.6 * r()) / n, w = (wide / R) * (0.7 + 0.5 * r()), h = (tall / L) * (0.75 + 0.5 * r()), up = (high / R) * (0.7 + 0.5 * r()); p.sheet(fine, fine + 1, (u, v) => { const b = v * TAU, q = 1 - u, d = Math.sqrt(Math.max(0, 1 - q * q)); return [a0 + Math.cos(b) * w * q, t0 + Math.sin(b) * h * q, 0.985 + up * d, 1 + 0.5 * d]; }, R, L); } return p;
}
/** The leaves of Asteroxylon: small flaps without a vein, close together, that start along the stem and bend away from it. */
function leaves(p: Piece, rows: number, each: number, nu: number, nv: number, wide: number, long: number, R: number, L: number): Piece {
  const r = rng(5); for (let i = 0; i < rows; i++) for (let k = 0; k < each; k++) {
    const a0 = ((k + (i % 2) * 0.5 + (r() - 0.5) * 0.35) / each) * TAU, t0 = (i + 0.3 * r()) / rows, size = 0.75 + 0.45 * r(), away = 0.24 + 0.34 * r(), curl = 0.1 + 0.3 * r(), side = (r() - 0.5) * 0.35, w = (wide * size) / R / 2;
    p.sheet(nu, nv, (u, v) => { const s = clamp(u, 0, 1), q = (v - 0.5) * 2, b = Math.min(1, (0.62 + 1.5 * s) * (1 - s) ** 0.62 * 1.12); return [a0 + side * s * s * 0.5 + (w * b * q) / (1 + 0.3 * s), t0 + ((long * size) / L) * (s - curl * s * s * 0.5), 0.77 + 0.05 * Math.sin(Math.min(1, s * 4) * 1.57) + away * s ** 1.35 - 0.07 * q * q * b, 0.18 + 0.82 * s]; }, R, L);
  } return p;
}
/** An empty straw: outside, broken rim and inside. */
function straw(p: Piece, along: number, round: number): Piece { const rag = (a: number, t: number) => t + (t < 0.5 ? 1 : -1) * 0.03 * (1 + Math.sin(a * 3 + t * 9)); p.sheet(round, along, (u, v) => [u * TAU, rag(u * TAU, v), 1, 1], 1, 4); return p.sheet(round, along, (u, v) => [u * TAU, rag(u * TAU, v), 0.8, 0.25], 1, 4, true); }

/** Vertex work shared by all pieces of stem: bends the shape along a smooth line through the points of the layout. */
function bent(m: THREE.MeshStandardNodeMaterial, card = false): { a: N; v: N; near: N; kind: N; age: N; seed: N; foot: N; shade: N; side: N; way: N; out: N; r: N } {
  const A = attribute('iA', 'vec4') as N, B = attribute('iB', 'vec4') as N, C = attribute('iC', 'vec4') as N, D = attribute('iD', 'vec4') as N, E = attribute('iE', 'vec4') as N, g = positionGeometry as N, last = D.w.lessThan(0), L = D.w.abs(), t = last.select(g.y.oneMinus().mul(g.y.oneMinus()).oneMinus(), g.y) as N, t2 = t.mul(t), t3 = t2.mul(t);
  const mid = A.xyz.mul(t3.mul(2).sub(t2.mul(3)).add(1)).add(C.xyz.mul(t3.sub(t2.mul(2)).add(t))).add(B.xyz.mul(t2.mul(3).sub(t3.mul(2)))).add(D.xyz.mul(t3.sub(t2))), way = A.xyz.mul(t2.sub(t).mul(6)).add(C.xyz.mul(t2.mul(3).sub(t.mul(4)).add(1))).add(B.xyz.mul(t.sub(t2).mul(6))).add(D.xyz.mul(t2.mul(3).sub(t.mul(2)))).normalize() as N;
  const ref = (vec3 as N)(E.z.cos(), 0, E.z.sin()), x = ref.sub(way.mul(way.dot(ref))).normalize() as N, y = way.cross(x) as N, R0 = mix(A.w, B.w, t) as N, end = L.mul(t.oneMinus()).div(R0).clamp(0, 1), cap = last.select(end.mul((float(2) as N).sub(end)).sqrt(), float(1)) as N, R = R0.mul(cap) as N;
  let out: N, side: N, n: N, at: N; if (card) { const off = (cameraPosition as N).sub(mid).normalize(); side = way.cross(off).normalize(); out = side.cross(way).normalize(); at = mid.add(side.mul(g.x).mul(R)); n = side.mul(g.x).add(out.mul(g.x.mul(g.x).mul(0.9).oneMinus().sqrt())); } else { const c = g.x.cos(), s = g.x.sin(), q = attribute('normal', 'vec3') as N; out = x.mul(c).add(y.mul(s)); side = y.mul(c).sub(x.mul(s)); at = mid.add(out.mul(R.mul(g.z))); n = side.mul(q.x).add(way.mul(q.y.add(cap.oneMinus()))).add(out.mul(q.z)).normalize(); }
  m.positionNode = at; const V = (q: N) => varying(q) as N, kind = V(E.w.floor()); return { a: V(g.x), v: V(C.w.add(L.mul(t))), near: V(at.sub(cameraPosition).length()), kind, age: V(E.y), seed: V(E.x), foot: V(E.w.fract().greaterThan(0.25).select(smoothstep(float(7), float(0), C.w.add(L.mul(t))), float(0))), shade: V(attribute('shade', 'float')), side: V(side), way: V(way), out: V(n), r: V(R) };
}

const is = (k: N, n: number): N => k.sub(n).abs().lessThan(0.5);
/** Living green of each plant. */
const TONES: [number, number, number][] = [[0.105, 0.2, 0.034], [0.15, 0.215, 0.03], [0.185, 0.27, 0.05], [0.115, 0.17, 0.045], [0.065, 0.145, 0.026]];
const tone = (k: N): N => { let c: N = vec3(...TONES[4]); for (let i = 3; i >= 0; i--) c = is(k, i).select(vec3(...TONES[i]), c); return c; };
/** Light that comes through the plant from behind, strongest at its edges and where it is thin. */
const through = (colour: N, normal: N, thin: N): N => { const see = (positionWorld as N).sub(cameraPosition).normalize(), rim = normal.dot(see).abs().oneMinus(), sun = SUNLIT.way as N; return colour.mul(vec3(1.5, 1.35, 0.42)).mul(see.dot(sun).max(0).pow(3).mul(rim.mul(rim).mul(1.6).add(0.16)).add(normal.dot(sun).mul(-0.6).add(0.4).clamp(0, 1).mul(0.1))).mul(thin).mul(SUNLIT.on); };

/** The skin of a stem from close by: long cells, breathing pores, a bloom of wax that is rubbed off in places, and brown where it has died. */
function tissue(size: number, fine: boolean, dead = false): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), { a, v, near, kind, age, seed, foot, shade, side, way, out, r } = bent(m), turn = a.div(TAU), tiles = is(kind, 0).select(float(3), is(kind, 4).select(float(5), is(kind, 2).select(float(1), float(2)))) as N;
  const broad = texture(maskTexture(size), vec2(turn.add(seed), v.div(64).add(seed.mul(7.3)))) as N, cell = texture(cuticleTexture(size), vec2(turn.mul(tiles).add(seed), v.div(19).add(seed.mul(3.1)))) as N, close = fine ? smoothstep(60, 14, near) as N : float(0);
  // The oldest parts go first, from the tip down and in blotches.
  const blotch = broad.r.mul(0.65).add(broad.b.oneMinus().mul(0.3)).add(cell.a.sub(0.5).mul(0.25)), brown = dead ? float(1) as N : smoothstep(float(0.98).sub(age.mul(1.05)), float(1.16).sub(age.mul(0.95)), blotch) as N;
  const green = tone(kind).mul(seed.mul(0.45).add(0.78)).mul(broad.g.mul(0.55).add(0.72)).mul(mix(vec3(1), vec3(1.4, 1.02, 0.7), smoothstep(0.45, 0.8, broad.r).mul(0.45))) as N, straw = mix(vec3(0.105, 0.056, 0.026), vec3(0.3, 0.19, 0.088), broad.g.mul(0.6).add(cell.a.mul(0.5)).add(seed.mul(0.25)).sub(0.12).clamp(0, 1)).mul(mix(float(1), broad.a.mul(1.2).add(0.4), 0.6)) as N;
  let c: N = mix(green.mul(cell.a.mul(0.5).add(0.76)), straw, brown); const bloom = smoothstep(0.28, 0.62, broad.r.oneMinus().mul(0.75).add(broad.a.mul(0.3))).mul(brown.oneMinus()).mul(is(kind, 4).select(float(0.12), float(0.3))) as N; c = mix(c, vec3(0.34, 0.43, 0.36), bloom.mul(cell.a.mul(0.6).add(0.62)));
  let pore: N = float(0); if (fine && !dead) {
    // One pore to a field of the skin, set a little out of line, with two pale lips and a dark slit.
    const many = is(kind, 0).select(float(15), is(kind, 4).select(float(26), float(8))) as N, q = vec2(turn.mul(many), v.div(1.55)) as N, row = q.y.floor(), p = vec2(q.x.add(row.mul(0.5)), q.y) as N, id = p.floor(), h = (n: number) => id.x.mod(many).mul(12.99 + n).add(id.y.mul(78.23)).add(seed.mul(91)).sin().mul(43758.5).fract() as N, wide = r.mul(TAU).div(many) as N, d = vec2(p.x.fract().sub(h(0).mul(0.5).add(0.25)).mul(wide), p.y.fract().sub(h(3).mul(0.5).add(0.25)).mul(1.55)) as N, o = vec2(d.x.div(0.12), d.y.div(0.24)).length() as N, some = h(7).lessThan(0.62).select(float(1), float(0)).mul(close).mul(brown.oneMinus()).mul(is(kind, 4).select(float(0), float(1)));
    const lip = smoothstep(1.15, 0.8, o).mul(some), slit = smoothstep(1, 0.55, vec2(d.x.div(0.026), d.y.div(0.15)).length()).mul(some); c = mix(c, green.mul(1.5).add(vec3(0.05, 0.06, 0.02)), lip.mul(0.6)); c = mix(c, vec3(0.012, 0.02, 0.006), slit.mul(0.85)); pore = lip;
  }
  // Tips of leaves and of bumps, and soil that has splashed up.
  const leafy = is(kind, 4).select(float(1), float(0)) as N; c = c.mul(mix(float(1), shade.mul(1.15).add(0.12).min(1.25), mix(float(0.55), float(0.95), leafy))); c = mix(c, vec3(0.27, 0.2, 0.06), leafy.mul(smoothstep(0.9, 1.02, shade)).mul(0.7)); c = mix(c, vec3(0.075, 0.055, 0.034), foot.mul(broad.a.mul(0.8).add(0.4)).clamp(0, 0.9));
  const wrinkle = brown.mul(1.5).add(0.5) as N, b = cell.xy.sub(0.5).mul(fine ? wrinkle : wrinkle.mul(0.5)) as N, n = out.normalize().add(side.mul(b.x.mul(1.1))).add(way.mul(b.y.mul(0.35))).normalize() as N, view = (cameraViewMatrix as N).mul(vec4(n, 0)).xyz.normalize();
  m.colorNode = vec4(c, 1); m.roughnessNode = mix(mix(float(0.36), float(0.6), bloom.mul(2.4).min(1)), float(0.82), brown).sub(pore.mul(0.1)).add(leafy.mul(0.12)); m.normalNode = view; m.emissiveNode = through(c, n, mix(mix(float(1), float(1.5), leafy.mul(shade)), float(0.25), brown)); return m;
}
/** Far stems: flat strips that face the eye and are lit as if they were round. */
function strip(): THREE.MeshStandardNodeMaterial {
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.62 }), { kind, age, seed, out, v } = bent(m, true), patch = sin(v.mul(0.13).add(seed.mul(60))).mul(0.5).add(0.5) as N, c = mix(tone(kind).mul(seed.mul(0.45).add(0.8)).mul(patch.mul(0.3).add(0.85)).add(vec3(0.035, 0.045, 0.04)), vec3(0.18, 0.112, 0.052), smoothstep(0.35, 0.8, age.add(patch.mul(0.25)))) as N;
  const n = out.normalize(); m.colorNode = vec4(c, 1); m.normalNode = (cameraViewMatrix as N).mul(vec4(n, 0)).xyz.normalize(); m.emissiveNode = through(c, n, float(0.8)); return m;
}
const card = (steps: number): THREE.InstancedBufferGeometry => { const p = new Piece(), at: number[][] = []; for (let i = 0; i <= steps; i++) at.push([-1, 0, 1].map((x) => p.vertex(x, i / steps, 0, 1, [0, 0, 1]))); const g = p.geometry, idx: number[] = []; for (let i = 0; i < steps; i++) for (let j = 0; j < 2; j++) idx.push(at[i][j], at[i][j + 1], at[i + 1][j], at[i][j + 1], at[i + 1][j + 1], at[i + 1][j]); g.setIndex(idx); return g; };

// ---- things that sit on the stems: spore cases, corms and dew
type Tint = V3; interface Skin { at: number[]; tint: number[]; idx: number[] }
const mix3 = (a: Tint, b: Tint, t: number): Tint => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
function skin(s: Skin, nu: number, nv: number, f: (u: number, v: number) => V3, tint: (u: number, v: number) => Tint): Skin { const o = s.at.length / 3; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { s.at.push(...f(i / nu, j / nv)); s.tint.push(...tint(i / nu, j / nv)); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = o + i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1; s.idx.push(a, b, c, b, d, c); } return s; }
/** Points shared by the two ends of a closed ring get one light, so that no seam shows. */
function shaped(s: Skin): THREE.InstancedBufferGeometry { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(s.at, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(s.tint, 3)); g.setIndex(s.idx); g.computeVertexNormals(); const n = g.attributes.normal as THREE.BufferAttribute, seen = new Map<string, number[]>(); for (let i = 0; i < n.count; i++) { const k = `${s.at[i * 3].toFixed(4)} ${s.at[i * 3 + 1].toFixed(4)} ${s.at[i * 3 + 2].toFixed(4)}`; (seen.get(k) ?? seen.set(k, []).get(k)!).push(i); } for (const l of seen.values()) if (l.length > 1) { const v = unit(l.reduce((q, i): V3 => [q[0] + n.getX(i), q[1] + n.getY(i), q[2] + n.getZ(i)], [0, 0, 0] as V3)); for (const i of l) n.setXYZ(i, ...v); } return g; }
const none = (): Skin => ({ at: [], tint: [], idx: [] }), RIPE: Tint = [0.32, 0.235, 0.06], FRESH: Tint = [0.2, 0.25, 0.055], RUST: Tint = [0.25, 0.115, 0.038], DARK: Tint = [0.028, 0.016, 0.009];
/** A spindle, one long, with a twisted ridge. If it is open, a slit runs round it in a loose spiral, and it is empty. */
function spindle(wide: number, open: boolean, fine: number): Skin {
  const s = none(), R = (u: number) => wide * (0.24 * (1 - u) ** 3 + Math.sin(Math.PI * clamp(u) ** 0.86) ** 0.72 * 0.5) + 0.002, nu = Math.round(16 * fine), nv = Math.round(16 * fine), slit = (u: number) => (open ? 0.95 * Math.sin(Math.PI * clamp((u - 0.1) / 0.88)) ** 0.7 : 0), ring = (u: number, v: number, k: number): V3 => { const w = slit(u), a = u * 2.4 + w / 2 + v * (TAU - w), lip = open ? 1 + 0.12 * Math.exp(-(Math.min(v, 1 - v) / 0.05) * 1) * w : 1, r = R(u) * k * lip * (1 + 0.035 * Math.sin(a * 5 - u * 9)); return [Math.cos(a) * r, u, Math.sin(a) * r]; };
  skin(s, nu, nv, (u, v) => ring(u, v, 1), (u, v) => { const n = 0.5 + 0.5 * Math.sin(v * TAU * 7 - u * 14); return open ? mix3(RUST, RIPE, 0.35 * n + 0.3 * u) : mix3(mix3(FRESH, RIPE, smooth(0.1, 0.8, u)), RUST, 0.22 * n + 0.4 * smooth(0.86, 1, u)); }); if (open) skin(s, nu, nv, (u, v) => ring(u, 1 - v, 0.88), () => DARK); return s;
}
/** Horneophyton: a tube that splits into lobes with flat ends. */
function lobed(lobes: number, fine: number): Skin {
  const s = none(); for (let i = 0; i < lobes; i++) { const a = (i / lobes) * TAU + 0.3, k = lobes > 1 ? 0.2 + 0.05 * i : 0, f = (u: number, v: number): V3 => { const t = Math.min(1, u / 0.84), top = clamp((u - 0.84) / 0.16), r = (lerp(0.075, 0.2, smooth(0, 0.65, t)) * (1 - top * 0.999)) * (1 + 0.05 * Math.sin(v * TAU * 3 + i)), b = v * TAU, y = t * (1 - 0.1 * i) - 0.045 * top * top + 0.035 * Math.sin(top * Math.PI), q = k * smooth(0.15, 1, t); return [Math.cos(a) * q + Math.cos(b) * r, y, Math.sin(a) * q + Math.sin(b) * r]; }; skin(s, Math.round(14 * fine), Math.round(12 * fine), f, (u, v) => (u > 0.85 ? mix3(RUST, RIPE, 0.4 * u) : mix3(FRESH, RIPE, 0.75 * u + 0.12 * Math.sin(v * TAU * 6)))); } return s;
}
/** A flat kidney on a stalk, which opens round its rim into two valves. */
function kidney(wide: number, tall: number, stalk: number, open: boolean, fine: number): Skin {
  const s = none(), nu = Math.round(9 * fine), nv = Math.round(18 * fine), face = (z: number) => (u: number, v: number): V3 => { const a = v * TAU, q = Math.sin((u * Math.PI) / 2), x = Math.cos(a) * wide * 0.5 * q, y0 = Math.sin(a), y = stalk + tall * (0.5 + 0.5 * y0 * q) - 0.16 * tall * Math.exp(-((x / (wide * 0.16)) ** 2)) * (y0 < 0 ? 1 : 0) * q, gape = open ? 0.11 * smooth(0, 1, (y - stalk) / tall) : 0; return [x, y, z * (Math.cos((u * Math.PI) / 2) * 0.17 + gape + 0.004)]; };
  for (const z of [1, -1]) { const f = face(z); skin(s, nu, nv, (u, v) => f(u, z > 0 ? v : 1 - v), (u, v) => mix3(open ? RUST : FRESH, RIPE, clamp(u * 0.7 + 0.15 * Math.sin(v * 40)))); if (open) skin(s, nu, nv, (u, v) => { const p = f(u, z > 0 ? 1 - v : v); return [p[0] * 0.94, p[1] * 0.97 + 0.02, p[2] - z * 0.035]; }, () => DARK); }
  return skin(s, 4, Math.round(6 * fine), (u, v) => { const r = 0.055 + 0.03 * u; return [Math.cos(v * TAU) * r, u * (stalk + tall * 0.12) - 0.04, Math.sin(v * TAU) * r]; }, () => FRESH);
}
/** The swollen foot of Horneophyton, lobed, half in the ground, with a beard of root hairs. Also the knob where Aglaophyton takes root. */
function corm(fine: number): Skin {
  const s = none(); skin(s, Math.round(10 * fine), Math.round(18 * fine), (u, v) => { const e = u * Math.PI * 0.62, a = v * TAU, r = Math.sin(e) * (1 + 0.17 * Math.sin(a * 4 + 1) * Math.sin(e) + 0.07 * Math.sin(a * 9)); return [Math.cos(a) * r, Math.cos(e) * 0.62 + 0.16 * Math.exp(-u * 9), Math.sin(a) * r]; }, (u, v) => mix3([0.2, 0.17, 0.075], [0.075, 0.05, 0.028], clamp(u * 1.1 + 0.2 * Math.sin(v * TAU * 9))));
  const r = rng(3); for (let i = 0; i < Math.round(26 * fine); i++) { const a = r() * TAU, b = a + (r() - 0.5) * 0.9, l = 0.5 + r() * 0.8, w = 0.022; skin(s, 3, 1, (u, v) => { const q = 0.92 + l * u, c = a + (b - a) * u; return [Math.cos(c) * q - Math.sin(c) * w * (v - 0.5) * (1.3 - u), 0.12 + 0.16 * Math.sin(u * 2.6) - 0.22 * u, Math.sin(c) * q + Math.cos(c) * w * (v - 0.5) * (1.3 - u)]; }, () => [0.3, 0.24, 0.15]); } return s;
}
/** Puts such a shape at its place: a point, a size, the way it grows and a turn about that. */
function seated(m: THREE.MeshStandardNodeMaterial): { seed: N; n: N; local: N } { const A = attribute('iA', 'vec4') as N, B = attribute('iB', 'vec4') as N, g = positionGeometry as N, y = B.xyz.normalize(), ref = y.y.abs().greaterThan(0.95).select(vec3(1, 0, 0), vec3(0, 1, 0)) as N, x0 = ref.cross(y).normalize(), z0 = x0.cross(y), a = B.w.mul(TAU * 7), x = x0.mul(a.cos()).add(z0.mul(a.sin())) as N, z = z0.mul(a.cos()).sub(x0.mul(a.sin())) as N, q = attribute('normal', 'vec3') as N, put = (p: N) => x.mul(p.x).add(y.mul(p.y)).add(z.mul(p.z)); m.positionNode = A.xyz.add(put(g).mul(A.w)); return { seed: varying(B.w), n: varying(put(q)), local: varying(g) }; }
function husk(size: number): THREE.MeshStandardNodeMaterial { const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), { seed, n: n0, local } = seated(m), t = texture(cuticleTexture(size), vec2(local.x.add(local.z).mul(0.7).add(seed), local.y.mul(0.35).add(seed.mul(3)))) as N, c = (attribute('tint', 'vec3') as N).mul(t.a.mul(0.7).add(0.62)).mul(seed.mul(0.5).add(0.78)), n = n0.normalize().add(vec3(t.x.sub(0.5), 0, t.y.sub(0.5)).mul(0.7)).normalize(); m.colorNode = vec4(c, 1); m.roughnessNode = float(0.5).add(t.a.mul(0.2)); m.normalNode = (cameraViewMatrix as N).mul(vec4(n, 0)).xyz.normalize(); m.emissiveNode = through(c, n, float(0.7)); return m; }
/** A drop of dew: a small lens that shows the sky upside down, with the sun as a spark in it. */
function dew(): THREE.MeshBasicNodeMaterial { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), { n: n0 } = seated(m as unknown as THREE.MeshStandardNodeMaterial), n = n0.normalize() as N, see = (positionWorld as N).sub(cameraPosition).normalize() as N, face = n.dot(see).negate().clamp(0, 1) as N, back = see.sub(n.mul(see.dot(n).mul(2))) as N, bent = see.sub(n.mul(0.75)).normalize() as N, sun = SUNLIT.way as N, spark = back.dot(sun).max(0).pow(420).mul(26).add(bent.dot(sun).max(0).pow(24).mul(1.6)) as N, rim = face.oneMinus().pow(4) as N; m.colorNode = vec4(mix(heaven((vec3 as N)(bent.x, bent.y.negate(), bent.z)).mul(0.5), heaven((vec3 as N)(back.x, back.y.abs(), back.z)), rim.mul(0.9).add(0.06)).add(vec3(1, 0.93, 0.8).mul(spark).mul(SUNLIT.on)), 1); m.opacityNode = rim.mul(0.75).add(0.2).add(spark).min(1); return m; }

/** The broken piece of Prototaxites: dull outside, and light brown with dark round spots where it broke, as in the largest piece found here (Loron 2026). */
function trunk(line: V3[], size: number, detail: number): THREE.Mesh {
  const s = none(), a = line[0], b = line[line.length - 1], L = Math.hypot(...sub(b, a)), R = 28, nu = Math.round(26 * detail), nv = Math.round(56 * detail), lump = (x: number, q: number) => 1 + 0.07 * (fbm(x / 21 + 30, Math.cos(q) * 1.6 + 30, 3, 4) - 0.5) * 2 + 0.05 * (noise2(x / 60 + 9, Math.sin(q) * 7 + Math.cos(q) * 5 + 40, 8) - 0.5) * 2;
  const end = (q: number, side: number) => side * (L / 2 + 7 * (noise2(Math.cos(q) * 2 + 20, Math.sin(q) * 2 + 20 + side, 6) - 0.5) * 2 + 9 * Math.cos(q + side)); skin(s, nu, nv, (u, v) => { const q = v * TAU, x = lerp(end(q, -1), end(q, 1), u), r = R * lump(x, q) * (0.975 + 0.025 * Math.cos(u * 3)); return [x, Math.sin(q) * r * 0.86, Math.cos(q) * r]; }, () => [0, 0, 0]);
  for (const k of [-1, 1]) skin(s, Math.round(16 * detail), nv, (u, v) => { const q = (k < 0 ? 1 - v : v) * TAU, x = end(q, k), r = R * lump(x, q) * (1 - u) * 0.99, dip = 5 * (fbm(Math.cos(q) * (1 - u) * 3 + 20, Math.sin(q) * (1 - u) * 3 + 20, 3, 11) - 0.5) * smooth(0, 0.15, u); return [lerp(x, k * (L / 2 - 3), smooth(0, 0.9, u)) + dip * 1.6, Math.sin(q) * r * 0.86, Math.cos(q) * r]; }, () => [1, 0, 0]);
  const g = new THREE.BufferGeometry().copy(shaped(s) as THREE.BufferGeometry); const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), p = positionGeometry as N, inside = (attribute('tint', 'vec3') as N).x, q = p.z.atan(p.y).div(TAU) as N, bark = texture(mudTexture(size), vec2(p.x.div(58), q.mul(3))) as N, grain = texture(cuticleTexture(size), vec2(p.x.div(70), q.mul(11))) as N, cut = texture(mudTexture(size), p.zy.div(17)) as N, wide = texture(maskTexture(size), vec2(p.x.div(130), q.add(0.2))) as N;
  const f = p.zy.div(1.25) as N, id = f.floor(), h = (n: number) => id.x.mul(12.99 + n).add(id.y.mul(78.23)).sin().mul(43758.5).fract() as N, spot = smoothstep(0.24, 0.17, f.fract().sub(vec2(h(0), h(3)).mul(0.5).add(0.25)).length().sub(h(5).mul(0.06))).mul(h(9).lessThan(0.7).select(float(1), float(0))), rings = sin(p.zy.length().mul(1.15).add(cut.a.mul(5))).mul(0.5).add(0.5) as N;
  const skinny = mix(vec3(0.06, 0.05, 0.036), vec3(0.23, 0.19, 0.13), bark.a.mul(0.6).add(grain.a.mul(0.55)).sub(0.1).clamp(0, 1)).mul(bark.b.sub(0.5).mul(1.5).add(1).clamp(0.3, 1.4)) as N, mossy = mix(skinny, vec3(0.035, 0.06, 0.022), smoothstep(0.5, 0.75, wide.r).mul(0.75).mul(smoothstep(-0.2, 0.7, (normalWorld as N).y))) as N; m.colorNode = vec4(mix(mossy, mix(mix(vec3(0.19, 0.115, 0.05), vec3(0.34, 0.22, 0.105), rings.mul(0.45).add(cut.a.mul(0.6))), vec3(0.045, 0.022, 0.01), spot.mul(0.85)), inside), 1); m.roughnessNode = float(0.86).sub(bark.a.mul(0.12));
  const mesh = new THREE.Mesh(g, m); mesh.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(...unit(sub(b, a)))); mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'prototaxites'; return mesh;
}

// ---- which of it all is drawn
const CELL = 44, STRIDE = 20;
/** One shape and all the places where it may be drawn, sorted by cell. */
class Row {
  readonly mesh: THREE.Mesh; count = 0; private data: Float32Array; private buffer: THREE.InstancedInterleavedBuffer; private cells = new Map<string, number[] | Float32Array>(); private g: THREE.InstancedBufferGeometry; readonly from: number; readonly to: number; private stride: number;
  constructor(name: string, g: THREE.InstancedBufferGeometry, m: THREE.Material, from: number, to: number, shadow: boolean, stride = STRIDE) { this.g = g; this.from = from; this.to = to; this.stride = stride; this.data = new Float32Array(stride); this.buffer = new THREE.InstancedInterleavedBuffer(this.data, stride, 1); this.mesh = new THREE.Mesh(g, m); this.mesh.name = name; this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.mesh.receiveShadow = true; }
  put(x: number, z: number, v: number[]): void { const k = `${Math.floor(x / CELL)} ${Math.floor(z / CELL)}`, l = this.cells.get(k) as number[] | undefined; if (l) for (const q of v) l.push(q); else this.cells.set(k, [...v]); }
  /** Makes room for as much as can ever be seen from one place. */
  settle(): void { let all = 0; for (const [k, l] of this.cells) { const f = new Float32Array(l); this.cells.set(k, f); all += f.length; } this.data = new Float32Array(Math.max(this.stride, all)); this.buffer = new THREE.InstancedInterleavedBuffer(this.data, this.stride, 1).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedInterleavedBuffer; for (let i = 0; i < this.stride / 4; i++) this.g.setAttribute('i' + 'ABCDE'[i], new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4)); this.g.instanceCount = 0; }
  /** Takes the cells between its two distances. Those behind the eye are left out, unless they are near enough to throw a shadow into the picture. */
  draw(eye: THREE.Vector3, look: THREE.Vector3 | null, wide: number, keep: number): void {
    let n = 0; const R = Math.ceil(this.to / CELL) + 1, cx = Math.floor(eye.x / CELL), cz = Math.floor(eye.z / CELL), l = look ? Math.hypot(look.x, look.z) : 0;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const f = this.cells.get(`${cx + i} ${cz + j}`) as Float32Array | undefined; if (!f) continue; const dx = (cx + i + 0.5) * CELL - eye.x, dz = (cz + j + 0.5) * CELL - eye.z, d = Math.hypot(dx, dz); if (d < this.from || d >= this.to) continue; if (l > 0.25 && d > keep) { const c = (dx * look!.x + dz * look!.z) / (d * l); if (Math.acos(clamp(c, -1, 1)) > wide + Math.asin(Math.min(1, 75 / d))) continue; } this.data.set(f, n); n += f.length; }
    this.count = this.g.instanceCount = n / this.stride; this.mesh.visible = n > 0; if (n) { this.buffer.clearUpdateRanges(); this.buffer.addUpdateRange(0, n); this.buffer.needsUpdate = true; }
  }
  get triangles(): number { return (this.count * (this.g.index?.count ?? 0)) / 3; }
}

export interface RhynieFlora { group: THREE.Group; /** Every stem, with the same numbers as in the layout. */ stems: Stems; /** `camera` lets it leave out what is behind the eye; without one everything round about is drawn. */ update(eye: THREE.Vector3, player: THREE.Vector3, camera?: THREE.PerspectiveCamera): void; /** Triangles that were sent last, by shape. */ count(): Record<string, number> }
/** Draws a layout and registers its stems. `terrain` is only asked for heights. */
export function buildRhynieFlora(terrain: { height(x: number, z: number): number }, layout: RhynieLayout, preset: Pick<Preset, 'density'>, texSize: number): RhynieFlora {
  const group = new THREE.Group(), stems = new Stems(), low = preset.density < 0.7, d = low ? 0.75 : 1, NEAR = low ? 74 : 104, MID = low ? 170 : 260, FAR = low ? 760 : 1000, rand = rng(11), rows: Row[] = [];
  const add = (name: string, g: THREE.InstancedBufferGeometry, m: THREE.Material, from: number, to: number, shadow = true, stride = STRIDE): Row => { const r = new Row(name, g, m, from, to, shadow, stride); rows.push(r); group.add(r.mesh); return r; };
  const skinNear = tissue(texSize, true), skinMid = tissue(texSize, false), dead = tissue(texSize, true, true), flat = strip(), n = (v: number) => Math.round(v * d), leafy = (rowsOf: number, each: number, nu: number, nv: number, round: number, along: number, wide: number) => leaves(tube(new Piece(), along, round, 0.79), rowsOf, each, nu, nv, wide, 5.2, 5, 12).geometry;
  const smoothNear = add('smooth', tube(new Piece(), n(6), n(20)).geometry, skinNear, 0, NEAR), bumpy = add('bumpy', spots(tube(new Piece(), n(6), n(16)), 9, 1.2, 10, 0.42, 0.5, 0.36, 4, low ? 3 : 4).geometry, skinNear, 0, NEAR), ribbed = add('ribbed', spots(tube(new Piece(), n(6), n(14)), 14, 1.1, 10, 0.34, 1.25, 0.3, 8, 3).geometry, skinNear, 0, NEAR), leaf = add('leafy', leafy(6, low ? 10 : 12, low ? 3 : 4, 2, 10, 3, 2.5), skinNear, 0, NEAR), hollow = add('straws', straw(new Piece(), n(8), n(16)).geometry, dead, 0, NEAR * 1.3), solid = add('fallen', tube(new Piece(), n(4), n(10)).geometry, dead, 0, NEAR * 1.3);
  const smoothMid = add('smooth, further off', tube(new Piece(), 3, 7).geometry, skinMid, NEAR, MID), leafMid = add('leafy, further off', leafy(4, 7, 2, 1, 5, 2, 3.6), skinMid, NEAR, MID * 1.15), strips = add('strips', card(2), flat, MID, FAR, false), fallenFar = add('fallen, far off', card(1), flat, NEAR * 1.3, FAR * 0.55, false), leafFar = add('leafy, far off', card(2), flat, MID * 1.15, FAR, false);
  // Pieces of stem. Close by there is one to each step of the layout, further off one to two or four of them.
  for (const s of layout.stems) {
    stems.add(s); if (s.kind === 'prototaxites') { group.add(trunk(s.points, texSize, low ? 0.7 : 1)); continue; } const P = s.points, last = P.length - 1, kind = KIND[s.kind], leafed = kind === 4 && !(s.lies && s.age > 0.86);
    const pieces = (step: number, row: Row, whole = false) => { let along = 0; const at: number[] = []; for (let i = 0; i < last; i += step) at.push(i); at.push(last); const Q = at.map((i) => P[i]), slope = (i: number): V3 => (i === 0 ? (Q.length > 2 ? [0, 1, 2].map((k) => 2 * (Q[1][k] - Q[0][k]) - (Q[2][k] - Q[0][k]) / 2) as V3 : sub(Q[1], Q[0])) : i === Q.length - 1 ? (Q.length > 2 ? [0, 1, 2].map((k) => 2 * (Q[i][k] - Q[i - 1][k]) - (Q[i][k] - Q[i - 2][k]) / 2) as V3 : sub(Q[i], Q[i - 1])) : [0, 1, 2].map((k) => (Q[i + 1][k] - Q[i - 1][k]) / 2) as V3);
      for (let i = 0; i + 1 < Q.length; i++) { const a = Q[i], b = Q[i + 1], l = Math.hypot(...sub(b, a)), u = slope(i), v = slope(i + 1), end = s.tip && i + 2 === Q.length; row.put((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, [...a, s.radii[at[i]] * (whole ? 1.08 : 1), ...b, s.radii[at[i + 1]] * (whole ? 1.08 : 1), ...u, along, ...v, end ? -l : l, s.seed, s.age, s.across, kind + (s.rooted ? 0.5 : 0)]); along += l; } };
    if (s.lies && s.hollow) pieces(last, hollow); else if (s.lies && s.age > 0.54) pieces(2, solid); else pieces(1, leafed ? leaf : kind === 1 ? bumpy : kind === 3 ? ribbed : smoothNear); if (s.lies && s.age > 0.54) pieces(last, fallenFar); else { pieces(leafed ? 1 : 2, leafed ? leafMid : smoothMid); pieces(4, leafed ? leafFar : strips, true); }
  }
  const cases = husk(texSize), F = low ? 0.7 : 1, shapes: Record<string, [Skin, Skin, number]> = { aglaophyton: [spindle(0.3, false, F), spindle(0.33, true, F), 1], rhynia: [spindle(0.52, false, F), spindle(0.52, true, F), 1], horneophyton: [lobed(2, F), lobed(3, F), 1], asteroxylon: [kidney(1.05, 0.6, 0.3, false, F), kidney(1.05, 0.6, 0.3, true, F), 1], nothia: [kidney(0.85, 0.5, 0.55, false, F), kidney(0.85, 0.5, 0.55, true, F), 1] };
  const sit: Record<string, Row> = {}; for (const [k, [shut, open]] of Object.entries(shapes)) { sit[k] = add(`${k}, spores`, shaped(shut), cases, 0, NEAR, true, 8); sit[`${k} open`] = add(`${k}, open`, shaped(open), cases, 0, NEAR, true, 8); } const bean = add('spores, further off', shaped(spindle(0.42, false, 0.42)), cases, NEAR, MID * 1.5, false, 8), feet = add('corms', shaped(corm(F)), cases, 0, NEAR * 1.2, true, 8);
  for (const s of layout.sporangia) { const open = s.species === 'horneophyton' ? s.seed < 0.3 : s.open, v = [...s.at, s.size, ...s.axis, s.seed]; sit[s.species + (open ? ' open' : '')].put(s.at[0], s.at[2], v); bean.put(s.at[0], s.at[2], v); }
  for (const c of layout.corms) feet.put(c.at[0], c.at[2], [c.at[0], terrain.height(c.at[0], c.at[2]) + c.r * 0.08, c.at[2], c.r, (c.seed - 0.5) * 0.3, 1, 0.1, c.seed]);
  // Dew hangs on some stems, below them where they lean and near their tips.
  const ball = new THREE.IcosahedronGeometry(1, low ? 1 : 2), drops = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal']) drops.setAttribute(k, ball.attributes[k]); drops.setIndex(Array.from({ length: ball.attributes.position.count }, (_, i) => i)); const wet = add('dew', drops, dew(), 0, low ? 46 : 74, false, 8); wet.mesh.renderOrder = 2;
  for (const [i, s] of layout.stems.entries()) { if (s.lies || s.seed > (low ? 0.4 : 0.55) || s.age > 0.6) continue; const L = stems.list[i].long; for (let k = 0; k < 1 + L / 34; k++) { const h = stems.hold(i, rand() * L), a = rand() * TAU, side = unit([Math.cos(a), -0.25, Math.sin(a)]), q = side[0] * h.way[0] + side[1] * h.way[1] + side[2] * h.way[2], o = unit([side[0] - h.way[0] * q, side[1] - h.way[1] * q, side[2] - h.way[2] * q]), r = 0.16 + 0.5 * rand() ** 3, e = h.r * 0.98 + r * 0.45; wet.put(h.middle[0], h.middle[2], [h.middle[0] + o[0] * e, h.middle[1] + o[1] * e, h.middle[2] + o[2] * e, r, 0, 1, 0, rand()]); } }
  rows.forEach((r) => r.settle());
  const was = new THREE.Vector3(1e9, 0, 0), faced = new THREE.Vector3(), look = new THREE.Vector3(); let once = false;
  return { group, stems, count: () => Object.fromEntries(rows.map((r) => [r.mesh.name, r.triangles])), update(eye, _player, camera) {
    if (camera) camera.getWorldDirection(look); if (once && Math.hypot(eye.x - was.x, eye.z - was.z) < 7 && (!camera || look.dot(faced) > 0.985)) return; once = true; was.copy(eye); faced.copy(look);
    // Half the width of the picture, and some more for turning before the next time.
    const half = camera ? Math.atan(Math.tan((camera.fov * Math.PI) / 360) * Math.max(1, camera.aspect)) * (1 + 0.5 * Math.abs(look.y)) + 0.22 : Math.PI; for (const r of rows) r.draw(eye, camera ? look : null, half, r.mesh.castShadow ? 100 : 40);
  } };
}
