import { clamp, fbm, lerp, noise2, rng, smooth } from '../core/noise.ts';
import { add, cross, dot, spin, sub, unit, type Stem, type V3 } from '../world/footing.ts';

/**
 * The lay of the land at the hot springs of Rhynie, with no graphics in it. One unit is a millimetre. A flat of damp sand and mud, with a hot spring and
 * its white apron in the west and a pool in the east that is wider than the map. What each plant looks like and which ground it liked follows the fossils
 * (Hetherington and Dolan 2018; Hetherington and others 2021; Powell and others 2000). Where each patch stands is ours.
 */
export const RHYNIE = 900, /** Plants go on for a while beyond the edge, so that nobody sees where the level ends. */ GROWN = 1130;
/** The height of all the water. */
export const RHYNIE_TIDE = 0;
export const VENT = { x: -690, z: -330 };
export interface Pool { x: number; z: number; r: number; deep: number }
/** The first one reaches out of the map. Real pools were about a metre across and 15 cm deep, so the others are no more than puddles. */
export const RHYNIE_POOLS: Pool[] = [{ x: 1080, z: 400, r: 590, deep: 120 }, { x: 128, z: -92, r: 56, deep: 8 }, { x: -170, z: 330, r: 105, deep: 15 }, { x: 330, z: -520, r: 135, deep: 19 }];

type P2 = [number, number];
/** A winding line through some points. */
const winding = (p: P2[], n = 7): P2[] => { const out: P2[] = []; for (let i = 0; i + 1 < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n, f = (q: 0 | 1) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3); out.push([f(0), f(1)]); } } out.push(p[p.length - 1]); return out; };
/** How far off a line is, and how far along it the nearest place lies, 0 to 1. */
const beside = (l: P2[], x: number, z: number): [number, number] => { let d = 1e9, s = 0; for (let i = 1; i < l.length; i++) { const [ax, az] = l[i - 1], bx = l[i][0] - ax, bz = l[i][1] - az, t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1)), k = Math.hypot(x - ax - bx * t, z - az - bz * t); if (k < d) { d = k; s = (i - 1 + t) / (l.length - 1); } } return [d, s]; };

/** Two warm streams run down from the spring, cool on their way, fill the puddles and go on to the pool. `hot` is their heat at the start and at the end. */
const STREAMS: { line: P2[]; wide: number; hot: [number, number] }[] = [
  { line: winding([[-690, -330], [-560, -270], [-455, -278], [-350, -190], [-262, -60], [-268, 110], [-205, 215], [-170, 300]]), wide: 15, hot: [1.15, -0.2] }, { line: winding([[-690, -330], [-540, -412], [-400, -400], [-240, -470], [-60, -432], [90, -500], [230, -510]]), wide: 18, hot: [1.15, -0.35] },
  { line: winding([[-140, 380], [30, 440], [190, 385], [330, 440], [560, 420]]), wide: 20, hot: [0, 0] }, { line: winding([[400, -430], [420, -300], [540, -190], [560, -20], [640, 120]]), wide: 22, hot: [0, 0] }, { line: winding([[165, -60], [250, 20], [370, 10], [470, 110], [560, 210]]), wide: 12, hot: [0, 0] },
];
// Asked many thousand times, so it is worked out once on a grid.
const CELL = 6, HALF = 1260, ACROSS = (2 * HALF) / CELL + 1; let bed: Float32Array | null = null, warmth: Float32Array | null = null;
function survey(): void {
  bed = new Float32Array(ACROSS * ACROSS); warmth = new Float32Array(ACROSS * ACROSS);
  for (const s of STREAMS) { const xs = s.line.map((p) => p[0]), zs = s.line.map((p) => p[1]), pad = s.wide * 3, i0 = Math.max(0, Math.floor((Math.min(...xs) - pad + HALF) / CELL)), i1 = Math.min(ACROSS - 1, Math.ceil((Math.max(...xs) + pad + HALF) / CELL)), j0 = Math.max(0, Math.floor((Math.min(...zs) - pad + HALF) / CELL)), j1 = Math.min(ACROSS - 1, Math.ceil((Math.max(...zs) + pad + HALF) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = i * CELL - HALF, z = j * CELL - HALF, [d, t] = beside(s.line, x + (fbm(x / 60 + 90, z / 60 + 90, 2, 61) - 0.5) * 34, z + (fbm(x / 60 + 90, z / 60 + 90, 2, 62) - 0.5) * 34), k = j * ACROSS + i, w = s.wide * (0.8 + 0.5 * fbm(x / 45 + 90, z / 45 + 90, 2, 63)); bed[k] = Math.max(bed[k], smooth(w * 1.5, w * 0.35, d)); warmth[k] = Math.max(warmth[k], clamp(lerp(s.hot[0], s.hot[1], t)) * smooth(w * 2.4, w * 0.5, d)); } }
}
function read(grid: 'bed' | 'warmth', x: number, z: number): number { if (!bed) survey(); const g = grid === 'bed' ? bed! : warmth!, a = clamp((x + HALF) / CELL, 0, ACROSS - 1.001), b = clamp((z + HALF) / CELL, 0, ACROSS - 1.001), i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, k = j * ACROSS + i; return lerp(lerp(g[k], g[k + 1], u), lerp(g[k + ACROSS], g[k + ACROSS + 1], u), v); }

const X0 = 4000;
/** How near the spring is: 0 at the foot of its apron and beyond, 1 at the vent. */
const apron = (x: number, z: number): number => { const d = Math.hypot(x - VENT.x, z - VENT.z); return d > 700 ? 0 : clamp(1 - (d + (fbm((x + X0) / 90, (z + X0) / 90, 3, 71) - 0.5) * 120) / 590); };
/** How much the ground is white stone laid down by the spring, 0 to 1. */
export const sinter = (x: number, z: number): number => { const a = apron(x, z); return a <= 0 ? 0 : smooth(0.05, 0.2, a + (noise2((x + X0) / 21, (z + X0) / 21, 73) - 0.5) * 0.09); };
/** How hot the ground is, 0 to 1. Nothing green lives above about 0.5. */
export const heat = (x: number, z: number): number => Math.max(smooth(0.26, 0.74, apron(x, z)), read('warmth', x, z));
/** Where peat and dead stems have piled up, 0 to 1. The rest is sand. */
export const peat = (x: number, z: number): number => smooth(0.44, 0.6, fbm((x + X0) / 150, (z + X0) / 150, 3, 81)) * (1 - 0.8 * sinter(x, z));

const STEP = 5.4;
/** The undisturbed ground. */
export function ground(x: number, z: number): number {
  const X = x + X0, Z = z + X0, a = apron(x, z), white = a > 0 ? smooth(0.03, 0.16, a) : 0;
  let y = 9.4 + (fbm(X / 230, Z / 230, 2, 2) - 0.5) * 15 + ((fbm(X / 41, Z / 41, 3, 12) - 0.5) * 7 + (fbm(X / 9.5, Z / 9.5, 2, 22) - 0.5) * 1.9) * (1 - 0.8 * white) + (noise2(X / 2.3, Z / 2.3, 31) - 0.5) * 0.24;
  if (a > 0) {
    // Low basins with raised rims, one above the other, as hot water builds them where it spreads out and cools.
    const up = (128 * a ** 1.9) / STEP + (fbm(X / 26, Z / 26, 2, 75) - 0.5) * 0.55 * white, k = Math.floor(up), f = up - k, rim = Math.exp(-((f / 0.07) ** 2)) + Math.exp(-(((1 - f) / 0.03) ** 2)); y += lerp(up, k + smooth(0.74, 1, f), white) * STEP + rim * 0.75 * white * smooth(0.6, 1.4, up);
    const d = Math.hypot(x - VENT.x, z - VENT.z); y -= 46 * smooth(62, 18, d + (noise2(X / 14, Z / 14, 77) - 0.5) * 16);
  }
  const s = read('bed', x, z); if (s > 0) y = lerp(y, Math.min(y, white > 0.2 ? y - 2.6 : 1.1 + (noise2(X / 30, Z / 30, 35) - 0.5) * 1.5), s * 0.9);
  for (const p of RHYNIE_POOLS) { const d = Math.hypot(x - p.x, z - p.z); if (d > p.r * 1.7) continue; const q = d / p.r + (fbm(X / (p.r * 0.32 + 14), Z / (p.r * 0.32 + 14), 3, 41) - 0.5) * 0.62 * (p.r > 300 ? 0.35 : 1), k = 1 - smooth(0.66, 1.2, q); if (k > 0) y = lerp(y, -p.deep * (1 - 0.55 * Math.min(1, q * q)) + (fbm(X / 24, Z / 24, 2, 43) - 0.5) * 2.4, k); }
  return y;
}
/** How wet the ground is, 0 to 1, whether or not water stands on it. */
export const damp = (x: number, z: number): number => { const y = ground(x, z) - RHYNIE_TIDE; return Math.max(smooth(8.5, 0.6, y + (fbm((x + X0) / 34, (z + X0) / 34, 2, 51) - 0.5) * 6), read('bed', x, z) * 0.9); };

export type RhynieSpecies = 'aglaophyton' | 'rhynia' | 'horneophyton' | 'asteroxylon' | 'nothia' | 'prototaxites';
export interface RhynieStem extends Stem { kind: RhynieSpecies; /** 0 fresh and green to 1 dead and brown. */ age: number; seed: number; /** Its end is a living, rounded tip. */ tip?: boolean; /** It comes out of the ground here. */ rooted?: boolean; /** Where the line would go on past its two ends, if it runs into another. */ before?: V3; after?: V3; /** An empty straw that one can creep into. */ hollow?: boolean; /** A flat way across the plane in which it bends, for whoever has to lay a skin round it. */ across: number }
export interface Sporangium { species: RhynieSpecies; at: V3; axis: V3; /** Its length. */ size: number; open: boolean; seed: number }
export interface Corm { at: V3; r: number; seed: number }
export interface RhynieLayout { stems: RhynieStem[]; sporangia: Sporangium[]; /** The swollen feet of Horneophyton, and the knobs where Aglaophyton takes root. */ corms: Corm[]; patches: { x: number; z: number; r: number; species: RhynieSpecies }[] }

/** Ways that are kept clear, from the start to every pool and up to the apron. */
const LANES: P2[][] = [winding([[0, 0], [40, -52], [92, -58]]), winding([[0, 0], [-30, 90], [-105, 170], [-120, 262]]), winding([[40, -52], [30, -170], [120, -290], [200, -420], [262, -470]]), winding([[0, 0], [110, 66], [250, 110], [390, 210], [560, 330]]), winding([[0, 0], [-90, -30], [-190, -120], [-330, -260], [-440, -330]]), winding([[-120, 262], [60, 330], [250, 300], [390, 210]])];
/** Where the broken piece of Prototaxites lies. */
const LOG: P2[] = [[-142, 33], [-34, 99]];
export const lane = (x: number, z: number): number => { let d = Math.hypot(x, z) - 16; for (const l of LANES) d = Math.min(d, beside(l, x, z)[0]); return d; };

const TAU = Math.PI * 2, flat = (a: number): V3 => [Math.cos(a), 0, Math.sin(a)], tilt = (v: V3, a: number, side: number): V3 => { const s = unit(cross(v, Math.abs(v[1]) > 0.94 ? [1, 0, 0] : [0, 1, 0])); return unit(spin(v, unit(spin(s, v, side)), a)); };
/** A line that starts off one way and bends to another, with a will of its own. */
function shoot(r: () => number, from: V3, way: V3, to: V3, long: number, o: { step?: number; soon?: number; wander?: number } = {}): V3[] {
  const n = Math.max(2, Math.round(long / (o.step ?? 10))), d = long / n, out: V3[] = [from], w = o.wander ?? 0.05, p = r() * TAU, q = r() * TAU; let at = from;
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, v = unit(add(add(way, sub(to, way), smooth(0, o.soon ?? 0.6, t)), [Math.sin(p + t * 7), 0, Math.cos(q + t * 6)], w)); at = add(at, v, d); out.push(at); } return out;
}
const long = (p: V3[]): number => p.reduce((s, v, i) => (i ? s + Math.hypot(...sub(v, p[i - 1])) : 0), 0);

/** Every plant and every fallen stem. Always the same for the same seed. */
export function layOut(seed: number, density: number): RhynieLayout {
  const r = rng(seed), stems: RhynieStem[] = [], sporangia: Sporangium[] = [], corms: Corm[] = [], patches: RhynieLayout['patches'] = [], thin = 1 / Math.sqrt(density);
  const put = (kind: RhynieSpecies, points: V3[], r0: number, r1: number, age: number, o: Partial<RhynieStem> = {}): number => { const e = sub(points[points.length - 1], points[0]), m = sub(points[points.length >> 1], points[0]), b = cross(e, m), l = Math.hypot(b[0], b[2]), a = l > 1e-3 && Math.abs(b[1]) < l * 2 ? Math.atan2(b[2], b[0]) : Math.atan2(e[0], -e[2]); stems.push({ kind, points, radii: points.map((_, i) => lerp(r0, r1, i / (points.length - 1))), age, seed: r(), across: a, ...o }); return stems.length - 1; };
  const tip = (id: number): V3 => { const p = stems[id].points; return p[p.length - 1]; }, heading = (id: number): V3 => { const p = stems[id].points; return unit(sub(p[p.length - 1], p[p.length - 2])); }, at = (x: number, z: number, y = 0): V3 => [x, ground(x, z) + y, z];
  const sporangium = (species: RhynieSpecies, p: V3, axis: V3, size: number, open: boolean) => { sporangia.push({ species, at: p, axis, size, open, seed: r() }); };
  /** Whether something can take root here. */
  const fits = (x: number, z: number, clear = 9): boolean => Math.hypot(x, z) < GROWN && ground(x, z) > RHYNIE_TIDE + 0.9 && heat(x, z) < 0.46 && lane(x, z) > clear && beside(LOG, x, z)[0] > 37;
  const aging = () => { const k = r(); return k < 0.13 ? 0.65 + 0.35 * r() : k < 0.4 ? 0.2 + 0.3 * r() : 0.14 * r(); };
  /** Forks again and again into two alike, and bears its spores at the tips. */
  const forks = (kind: RhynieSpecies, id: number, left: number, l: number, r0: number, spread: number, age: number, bears: number): void => {
    const p = tip(id), v = heading(id), side = r() * TAU, from = long(stems[id].points), ends: V3[][] = []; for (const s of [1, -1]) {
      const to = unit(add(tilt(v, spread * (0.75 + 0.5 * r()) * s, side), [0, 1, 0], 0.25)), L = l * (0.75 + 0.5 * r()), k = put(kind, shoot(r, p, unit(add(v, to, 0.45)), to, L, { step: left > 1 ? 10 : 7, soon: 0.5, wander: 0.06 }), r0, r0 * 0.86, clamp(age + (r() - 0.4) * 0.15), { parent: id, from, tip: left <= 1 });
      if (left > 1) forks(kind, k, left - 1, l * 0.72, r0 * 0.86, spread, age, bears); else ends.push([tip(k), heading(k)]);
    }
    if (ends.length && r() < bears) for (const [q, w] of ends) if (kind === 'aglaophyton') sporangium(kind, q, unit(add(w, [0, 1, 0], 0.4)), 9 + 3 * r(), age > 0.3 || r() < 0.3); else sporangium(kind, q, w, 5.2 + 2.3 * r(), false);
  };

  const grow: Record<Exclude<RhynieSpecies, 'prototaxites'>, (x: number, z: number, R: number) => void> = {
    // Smooth bare stems that arch over, touch the ground, take root and rise again.
    aglaophyton(cx, cz, R) {
      const n = Math.max(1, Math.round((R * R) / 620 * density)); for (let i = 0; i < n; i++) {
        let a = r() * TAU, q = Math.sqrt(r()) * R * 0.85, x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q; a = r() * TAU; const hops = 1 + Math.floor(r() * 2.4), age = aging();
        for (let h = 0; h < hops; h++) {
          const span = 34 + r() * 36, nx = x + Math.cos(a) * span, nz = z + Math.sin(a) * span; if (!fits(x, z) || !fits(nx, nz)) break; const p0 = at(x, z, -1.5), p1 = at(nx, nz, -1.5), high = span * (0.36 + 0.22 * r()), m = Math.max(4, Math.round(span / 9)), arch = (t: number): V3 => [lerp(x, nx, t) + Math.sin(a) * 5 * Math.sin(t * 5 + i), lerp(p0[1], p1[1], t) + high * Math.sin(Math.PI * t) ** 0.8, lerp(z, nz, t) - Math.cos(a) * 5 * Math.sin(t * 5 + i)], top = 0.42 + 0.16 * r(), rad = 2.35 + 0.6 * r();
          const one = Array.from({ length: m + 1 }, (_, k) => arch((k / m) * top)), two = Array.from({ length: m + 1 }, (_, k) => arch(1 - (k / m) * (1 - top))), id = put('aglaophyton', one, rad, rad * 0.95, age, { rooted: true, after: two[m - 1] }); put('aglaophyton', two, rad, rad * 0.95, age, { rooted: true, after: one[m - 1] }); corms.push({ at: at(x, z), r: 3.4 + r(), seed: r() }); if (h === hops - 1) corms.push({ at: at(nx, nz), r: 3.4 + r(), seed: r() });
          // From the crown of the arch it goes up, and forks two or three times.
          const v = heading(id), up = put('aglaophyton', shoot(r, tip(id), unit(add(v, [0, 1, 0], 0.5)), unit([(r() - 0.5) * 0.5, 1, (r() - 0.5) * 0.5]), 48 + r() * 34, { soon: 0.35 }), rad * 0.95, rad * 0.85, age, { parent: id, from: long(one) }); forks('aglaophyton', up, r() < 0.6 ? 2 : 1, 34, rad * 0.82, 0.38, age, 0.75); x = nx; z = nz; a += (r() - 0.5) * 1.5;
        }
      }
    },
    // Creeping stems, half sunk in the sand, with a crowd of straight ones on them.
    rhynia(cx, cz, R) {
      const runs = Math.max(2, Math.round((R * R) / 260 * Math.sqrt(density))), gap = 15 * thin ** 0.9; for (let i = 0; i < runs; i++) {
        let a = r() * TAU, q = Math.sqrt(r()) * R * 0.9; const x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q; a = r() * TAU; const L = 26 + r() * 40, n = Math.ceil(L / 6), bend = (r() - 0.5) * 1.6, line: V3[] = []; let px = x, pz = z; for (let k = 0; k <= n; k++) { line.push(at(px, pz, 0.35)); px += Math.cos(a + (bend * k) / n) * (L / n); pz += Math.sin(a + (bend * k) / n) * (L / n); } if (line.some((p) => !fits(p[0], p[2], 5))) continue; const id = put('rhynia', line, 1.45, 1.2, 0.35 + 0.4 * r(), { lies: true, tip: true });
        for (let d = r() * gap; d < L; d += gap * (0.6 + 0.8 * r())) { const k = Math.min(n, Math.round((d / L) * n)), p = line[k], age = aging(), h = (age > 0.6 ? 0.3 + 0.5 * r() : 0.62 + 0.38 * r()) * 200, rad = 1.1 + 0.4 * r(), lean = unit([(r() - 0.5) * 0.5, 1, (r() - 0.5) * 0.5]), s = put('rhynia', shoot(r, p, unit([(r() - 0.5) * 0.8, 1, (r() - 0.5) * 0.8]), lean, h, { soon: 0.3, wander: 0.045 }), rad, rad * 0.62, age, { parent: id, from: long(line.slice(0, k + 1)), tip: true, rooted: true });
          if (age < 0.6 && r() < 0.55) sporangium('rhynia', tip(s), heading(s), 3.6 + 1.5 * r(), r() < 0.35); const pts = stems[s].points; if (r() < 0.6 && pts.length > 6) for (let b = 0; b < 1 + Math.floor(r() * 2); b++) { const j = Math.floor(lerp(0.3, 0.8, r()) * pts.length), way = tilt(unit(sub(pts[j + 1], pts[j])), 0.7, r() * TAU), e = put('rhynia', shoot(r, pts[j], way, unit(add(way, [0, 1, 0], 1.4)), 26 + 40 * r(), { step: 8, soon: 0.7 }), rad * 0.72, rad * 0.5, age, { parent: s, from: long(pts.slice(0, j + 1)), tip: true }); if (r() < 0.45) sporangium('rhynia', tip(e), heading(e), 3.2 + 1.2 * r(), r() < 0.3); } }
      }
    },
    // One slim stem from each swollen foot, forked over and over. A stand of its own.
    horneophyton(cx, cz, R) {
      const n = Math.max(3, Math.round((R * R) / 150 * density)); for (let i = 0; i < n; i++) { const a = i * 2.39996 + r(), q = Math.sqrt((i + 0.5) / n) * R * (0.9 + 0.2 * r()), x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q; if (!fits(x, z)) continue; const age = aging(), foot = at(x, z, 1.5); corms.push({ at: at(x, z), r: 4.6 + 1.3 * r(), seed: r() }); const s = put('horneophyton', shoot(r, foot, [0, 1, 0], unit([Math.cos(a) * 0.25 * r(), 1, Math.sin(a) * 0.25 * r()]), 52 + 42 * r(), { step: 9 }), 1.0, 0.92, age, { rooted: true }); forks('horneophyton', s, r() < 0.7 ? 3 : 2, 36, 0.86, 0.3, age, 0.8); }
    },
    // The only one with leaves, and the tallest.
    asteroxylon(cx, cz, R) {
      const n = Math.max(1, Math.round((R * R) / 1000 * Math.sqrt(density))); for (let i = 0; i < n; i++) {
        const a = i * 2.39996 + r() * 0.8, q = Math.sqrt((i + 0.4) / n) * R * 0.85, x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q; if (!fits(x, z, 13)) continue; const age = aging() * 0.5, tall = 300 + 95 * r(), way = r() * TAU, creep = 30 + 40 * r(), line = Array.from({ length: 7 }, (_, k): V3 => { const d = (1 - k / 6) * creep; return at(x + Math.cos(way + d * 0.012) * d, z + Math.sin(way + d * 0.012) * d, 2.2); });
        const run = line.every((p) => fits(p[0], p[2], 8)) ? put('asteroxylon', line, 3.6, 5, 0.5 + 0.3 * r(), { lies: true, across: way + Math.PI / 2 }) : undefined, main = put('asteroxylon', shoot(r, at(x, z, -1), unit(add(flat(way + Math.PI), [0, 1, 0], 1.6)), unit([(r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.3]), tall, { step: 12, soon: 0.16, wander: 0.035 }), 6, 3.6, age, { rooted: true, tip: true, ...(run === undefined ? {} : { parent: run, from: long(line) }) });
        const pts = stems[main].points, m = 4 + Math.floor(r() * 4); let turn = r() * TAU; for (let b = 0; b < m; b++) { turn += 2.4 + (r() - 0.5) * 0.7; const t = lerp(0.1, 0.8, (b + r() * 0.7) / m), j = Math.floor(t * (pts.length - 1)), v = unit(sub(pts[j + 1], pts[j])), out = unit(add(flat(turn), v, 0.55)); put('asteroxylon', shoot(r, pts[j], out, unit(add(flat(turn), [0, 1, 0], 2 + r())), lerp(135, 55, t) * (0.7 + 0.6 * r()), { step: 11, soon: 0.75 }), 3.2, 2.5, clamp(age + (0.8 - t) * 0.3 * r()), { parent: main, from: long(pts.slice(0, j + 1)), tip: true }); }
        // Its spore cases sit among the leaves, on short stalks.
        for (let j = Math.floor(pts.length * 0.5); j < pts.length * 0.86; j++) for (let k = 0; k < 3; k++) if (r() < 0.62) { const u = r(), p = add(pts[j], sub(pts[j + 1], pts[j]), u), v = unit(sub(pts[j + 1], pts[j])), f = flat(r() * TAU), o = unit(add(f, v, -dot(f, v))); sporangium('asteroxylon', add(p, o, stems[main].radii[j] * 1.0), unit(add(o, v, 0.7)), 4.6 + 2.2 * r(), r() < 0.3); }
      }
    },
    // Its runners lie out of sight. A crowd of ribbed stems comes up from them.
    nothia(cx, cz, R) {
      const n = Math.max(4, Math.round((R * R) / 85 * density)); for (let i = 0; i < n; i++) { const a = i * 2.39996 + r(), q = Math.sqrt((i + 0.5) / n) * R * (0.85 + 0.3 * r()), x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q; if (!fits(x, z)) continue; const age = aging(), h = (age > 0.6 ? 0.35 + 0.4 * r() : 0.75 + 0.25 * r()) * 200, two = r() < 0.5 && age < 0.6, s = put('nothia', shoot(r, at(x, z, -1.5), unit(add(flat(a), [0, 1, 0], 2.2)), unit([Math.cos(a) * 0.3 * r(), 1, Math.sin(a) * 0.3 * r()]), two ? h * 0.55 : h, { soon: 0.25, wander: 0.06 }), 1.25, 0.95, age, { rooted: true, tip: !two });
        const fertile = (id: number, from: number) => { const p = stems[id].points; for (let j = Math.floor(p.length * from); j < p.length - 1; j++) for (let k = 0; k < 2; k++) if (r() < 0.62) { const v = unit(sub(p[j + 1], p[j])), f = flat(r() * TAU), o = unit(add(f, v, -dot(f, v))); sporangium('nothia', add(add(p[j], sub(p[j + 1], p[j]), r()), o, stems[id].radii[j] * 0.8), unit(add(o, v, 0.5)), 3.4 + 1.2 * r(), r() < 0.35); } };
        if (two) { const side = r() * TAU, v = heading(s), from = long(stems[s].points); for (const k of [1, -1]) fertile(put('nothia', shoot(r, tip(s), unit(add(v, tilt(v, 0.4 * k, side), 0.4)), unit(add(tilt(v, 0.35 * k, side), [0, 1, 0], 0.3)), h * 0.45, { step: 9 }), 0.95, 0.75, age, { parent: s, from, tip: true }), 0.35); } else if (age < 0.6) fertile(s, 0.6); }
    },
  };

  // Patches with bare ground between, about two fifths of it all. Which plant takes which ground follows the rock core.
  const G = 88; for (let j = -13; j <= 13; j++) for (let i = -13; i <= 13; i++) {
    const x = (i + 0.5 * (j & 1) + (r() - 0.5) * 0.7) * G, z = (j * 0.9 + (r() - 0.5) * 0.7) * G, R = 24 + 22 * r(), pick = r(), some = r(); if (some > 0.12 + 0.78 * smooth(0.42, 0.6, noise2((x + X0) / 190, (z + X0) / 190, 91)) || !fits(x, z, 4)) continue; const wet = damp(x, z), rich = peat(x, z), white = sinter(x, z);
    const species: Exclude<RhynieSpecies, 'prototaxites'> = white > 0.4 ? (pick < 0.7 ? 'horneophyton' : 'rhynia') : wet > 0.72 && pick < 0.75 ? 'horneophyton' : rich > 0.5 ? (pick < 0.36 ? 'asteroxylon' : pick < 0.78 ? 'aglaophyton' : 'nothia') : pick < 0.52 ? 'rhynia' : pick < 0.74 ? 'nothia' : pick < 0.88 ? 'aglaophyton' : 'horneophyton';
    patches.push({ x, z, r: R, species }); grow[species](x, z, R); if (rich > 0.4 && r() < 0.5 && species !== 'horneophyton') grow[species === 'asteroxylon' ? 'aglaophyton' : r() < 0.4 ? 'asteroxylon' : 'nothia'](x + (r() - 0.5) * R, z + (r() - 0.5) * R, R * 0.55);
  }
  // Fallen stems lie thickest under the plants. Some are empty straws.
  const girth = { aglaophyton: 2.8, rhynia: 1.35, horneophyton: 1, asteroxylon: 4.6, nothia: 1.2, prototaxites: 28 }, near = patches.filter((p) => Math.hypot(p.x, p.z) < GROWN); for (let i = 0; i < 2600 * density ** 0.7; i++) {
    const p = near[Math.floor(r() * near.length)], q = Math.sqrt(r()) * p.r * 1.5, a = r() * TAU, x = r() < 0.2 ? (r() - 0.5) * 1800 : p.x + Math.cos(a) * q, z = p.z + Math.sin(a) * q; if (ground(x, z) < -3 || heat(x, z) > 0.5 || Math.hypot(x, z) < 14 || beside(LOG, x, z)[0] < 34) continue;
    const kind = r() < 0.3 ? 'aglaophyton' : p.species, rad = girth[kind] * (0.75 + 0.3 * r()), hollow = r() < (rad > 2 ? 0.6 : 0.2), L = 14 + 75 * r() ** 1.6, way = r() * TAU, bend = (r() - 0.5) * 0.9, n = Math.max(3, Math.round(L / 9)), line: V3[] = []; let px = x, pz = z; for (let k = 0; k <= n; k++) { line.push([px, 0, pz]); px += Math.cos(way + (bend * k) / n) * (L / n); pz += Math.sin(way + (bend * k) / n) * (L / n); }
    // It lies on the high spots of the ground, not in its hollows.
    const y = line.map((v) => ground(v[0], v[2])); line.forEach((v, k) => { v[1] = Math.max(y[k], ((y[k - 1] ?? y[k]) + (y[k + 1] ?? y[k])) / 2) + rad * (hollow ? 0.72 : 0.45); }); if (lane(x, z) < 14 && rad > 2) continue; put(kind, line, rad, rad * 0.9, hollow ? 0.85 + 0.15 * r() : 0.55 + 0.45 * r(), { lies: true, hollow, across: way + bend / 2 + Math.PI / 2 });
  }
  // The broken piece of Prototaxites. How tall it stood here is not known, so ours lies on the ground.
  const log = Array.from({ length: 6 }, (_, k): V3 => { const t = k / 5; return [lerp(LOG[0][0], LOG[1][0], t), 0, lerp(LOG[0][1], LOG[1][1], t)]; }), base = Math.max(...log.map((p) => ground(p[0], p[2]))); for (const p of log) p[1] = base + 15; put('prototaxites', log, 28, 26.5, 1, { lies: true, across: Math.atan2(66, 108) + Math.PI / 2 });
  return { stems, sporangia, corms, patches };
}
