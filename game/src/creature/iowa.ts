import { clamp, lerp, smooth } from '../core/noise.ts';
import { both, Flock, Kit, type Habit, type P3, type Part } from './kit.ts';

/**
 * The animals of the flooded crater at Decorah, Iowa, about 464 million years ago, each one unit long with its head towards +z. Beside each is what the
 * fossils show and what is borrowed or guessed. No fossil there keeps its colour, so every colour is ours. `youth` is 1 for the youngest and 0 when grown.
 */
const TAU = Math.PI * 2, X: P3 = [1, 0, 0], EYE: P3 = [0.03, 0.028, 0.03];
const mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const cut = (k: Kit, n: number) => Math.max(5, Math.round(n * Math.max(0.45, k.detail)));
const taper = (r: number, tip = 0.12) => (t: number) => r * lerp(1, tip, t);
const line = (...p: [number, number][]) => (t: number): number => { for (let i = 1; i < p.length; i++) if (t <= p[i][0] || i === p.length - 1) { const u = clamp((t - p[i - 1][0]) / (p[i][0] - p[i - 1][0])); return lerp(p[i - 1][1], p[i][1], u * u * (3 - 2 * u)); } return 0; };
const ridge = (d: number, w: number) => Math.exp(-((d / w) ** 2));
/** How much of the finest pattern shows: a coarse model, seen from far off, leaves it out, as it would only flicker. */
const crisp = (k: Kit) => smooth(0.55, 1.2, k.detail);

// ---- The giant conodonts -------------------------------------------------------------------------------------------------------------------------

interface Eel {
  wide: (t: number) => number; tall: (t: number) => number; blocks: number; /** How far each muscle block bends back at its top and bottom. */ vee: number;
  paint: (t: number, up: number, seam: number) => P3; eye: { x: number; y: number; z: number; r: number; iris: P3 }; sway: (t: number) => number; lip: P3;
}
const LONG = 0.95, zAt = (t: number) => 0.5 - t * LONG;
/** The body of an eel-shaped swimmer in one skin: out of the throat, over the lips and back to the tail, with a shallow groove between one muscle block and the next. */
function eel(k: Kit, o: Eel): void {
  const IN = 0.07, share = (u: number) => clamp((u - IN) / (1 - IN)) ** 1.25, grooves = (t: number, up: number) => Math.pow(Math.abs(Math.cos((t + o.vee * Math.abs(up - 0.08)) * Math.PI * o.blocks)), 10) * smooth(0.13, 0.19, t) * smooth(1, 0.9, t);
  const keen = crisp(k); k.surface(cut(k, 190), cut(k, 36), (u, v) => {
    const a = v * TAU, s = Math.sin(a), c = Math.cos(a);
    // The upper lip reaches a little further forwards than the lower one, and both are rolled inwards.
    const lipZ = (t: number) => (0.012 * c - 0.004) * smooth(0.06, 0, t), low = -0.0035;
    if (u < IN) { const q = u / IN, r = lerp(0.34, 0.62, Math.sqrt(q)); return [s * o.wide(0) * r, low + c * o.tall(0) * r * 0.86, zAt(0) - 0.05 * (1 - q) ** 1.5 + lipZ(0) * q]; }
    const t = share(u), r = 1 - 0.03 * keen * grooves(t, c), n = Math.sqrt(clamp(t / 0.022)), round = lerp(0.62, 1, Math.sqrt(1 - (1 - n) ** 2)); return [s * o.wide(t) * r * round, low * (1 - n) + c * o.tall(t) * r * round * lerp(0.86, 1, n), zAt(t) + lipZ(t) + 0.006 * ridge(t, 0.005)];
  }, { color: (u, v) => { if (u < IN) return mix3([0.1, 0.03, 0.035], o.lip, smooth(0.5, 1, u / IN)); const t = share(u), up = Math.cos(v * TAU); return mix3(o.lip, o.paint(t, up, lerp(0.25, grooves(t, up), keen)), smooth(0, 0.022, t)); }, thin: (u) => (u < IN ? 0.1 : lerp(0.18, 0.55, share(u))), side: (u) => o.sway(share(u)) });
  const e = o.eye, at = o.sway(0.5 - e.z);
  both((s) => {
    k.ball([s * e.x, e.y, e.z], [e.r * 0.62, e.r, e.r * 1.06], { color: (u, v) => { const q = Math.hypot(Math.cos(u * Math.PI), Math.sin(u * Math.PI) * Math.sin(v * TAU)); return mix3(EYE, e.iris, smooth(0.5, 0.58, q) * (0.75 + 0.25 * Math.sin(v * TAU * 9))); }, side: at }, 14, 20);
    k.surface(4, cut(k, 22), (u, v) => { const a = v * TAU, R = e.r * lerp(0.95, 1.3, u); return [s * (e.x + e.r * (0.3 - 1.05 * u ** 1.6)), e.y + Math.sin(a) * R, e.z + Math.cos(a) * R * 1.06]; }, { color: (u) => mix3(o.lip, o.paint(0.05, 0.4, 0), 0.4 + 0.6 * u), side: at });
  });
}
/** A thin fin along the middle of the back (1) or the belly (-1), held out by fine rays, from share `a` to share `b` of the way back. */
function web(k: Kit, o: Eel, d: 1 | -1, a: number, b: number, high: number, peak: number, tint: P3): void {
  k.surface(cut(k, 70), cut(k, 6), (u, v) => { const t = lerp(a, b, u), h = high * Math.pow(clamp(u / peak), 0.8) ** (u < peak ? 1 : 0) * (u > peak ? Math.sqrt(Math.max(0, 1 - ((u - peak) / (1 - peak)) ** 2.4)) : 1) * (1 + 0.03 * Math.cos(u * 210)); return [0, d * (o.tall(Math.min(1, t)) * 0.88 * smooth(1.02, 0.96, t) + v * h), zAt(t) - v * h * 0.7]; },
    { color: (u, v) => mix3(mix3(tint, mix3(tint, [0.05, 0.04, 0.045], 0.6), Math.pow(Math.abs(Math.cos(u * 105)), 6)), mix3(tint, [0.95, 0.9, 0.85], 0.35), 0.6 * v), thin: (_, v) => 0.55 + 0.4 * v, side: (u, v) => o.sway(lerp(a, b, u) + v * high * 0.5) });
}
/** One toothed bar in the mouth: it is rooted in the throat, and swings out as the mouth reaches for food. `a` is the way it lies from the middle of the mouth, from straight up. */
function comb(k: Kit, a: number, from: number, r: P3, long: number, teeth: number, tooth: number, act: number, lag: number): void {
  const x = Math.sin(a), y = Math.cos(a), root: P3 = [x * r[0], y * r[1], from], o: Partial<Part> = { pivot: root, axis: [-y, x, 0], act: -act, swing: 0.05, lag }, horn: P3 = [0.93, 0.66, 0.3], pale: P3 = [1, 0.9, 0.68];
  const at = (t: number): P3 => [root[0] + x * r[2] * Math.sin(t * Math.PI) - x * r[0] * 0.25 * t, root[1] + y * r[2] * Math.sin(t * Math.PI) - y * r[1] * 0.25 * t, from + t * long];
  k.tube([0, 0.35, 0.7, 1].map(at), taper(long * 0.075, 0.5), { color: horn, ...o }, 9, 6);
  for (let i = 0; i < teeth; i++) { const t = lerp(0.16, 1, i / (teeth - 1)), p = at(t), L = tooth * (i === teeth - 1 ? 1.9 : i % 2 ? 0.7 : 1); k.tube([p, [p[0] - x * L * 0.6, p[1] - y * L * 0.6, p[2] - L * 0.12], [p[0] - x * L, p[1] - y * L, p[2] - L * 0.5]], taper(long * 0.052, 0.08), { color: (u) => mix3(horn, pale, u), ...o }, 5, 5); }
}

/**
 * Iowagnathus grandis. Known: its set of 15 toothed parts, up to about 3 cm long together, in pairs that face each other with one in the middle
 * (doi.org/10.1017/jpa.2016.155). Its body is not known: the shape follows the conodont animals from Scotland, with their large eyes, V-shaped muscle
 * blocks and rayed tail fin, and its length, perhaps over half a metre, is scaled up from theirs. How the teeth moved is a guess.
 */
export function iowagnathus(k: Kit, youth = 0): Kit {
  const back: P3 = mix3([0.075, 0.1, 0.17], [0.3, 0.33, 0.4], youth), flank: P3 = mix3([0.52, 0.33, 0.2], [0.72, 0.6, 0.5], youth), belly: P3 = [0.88, 0.76, 0.6], dark: P3 = mix3([0.05, 0.055, 0.09], [0.28, 0.2, 0.2], youth), f = lerp(1, 0.8, youth);
  const o: Eel = {
    tall: line([0, 0.021], [0.05, 0.034 * lerp(1, 1.06, youth)], [0.13, 0.039 * f], [0.34, 0.047 * f], [0.75, 0.031 * f], [1, 0.004]), wide: line([0, 0.0185], [0.05, 0.0275], [0.13, 0.027 * f], [0.34, 0.03 * f], [0.75, 0.015 * f], [1, 0.002]), blocks: 44, vee: 0.026, lip: mix3([0.42, 0.2, 0.17], [0.7, 0.45, 0.4], youth), sway: (t) => 0.007 + 0.062 * clamp(t) ** 1.5,
    eye: { x: lerp(0.0225, 0.0215, youth), y: 0.0085, z: 0.45, r: lerp(0.0165, 0.0215, youth), iris: [0.86, 0.58, 0.16] },
    paint: (t, up, seam) => {
      let c = mix3(mix3(belly, flank, smooth(-0.95, -0.25, up)), back, smooth(-0.05, 0.6, up)); // dark above and pale below
      const spot = smooth(0.2, 0.75, Math.sin(t * 118 + 2 * Math.sin(t * 9)) * ridge(up - 0.3 - 0.1 * Math.sin(t * 23), 0.17) * 1.3) * smooth(0.12, 0.2, t) * (1 - youth); c = mix3(c, [0.9, 0.68, 0.36], 0.75 * spot);
      c = mix3(c, belly, 0.3 * ridge(up - 0.08, 0.1) * smooth(0.12, 0.25, t)); return mix3(c, dark, 0.62 * seam + 0.35 * smooth(0.4, 0.9, up) * smooth(0.13, 0.02, t)); },
  }; eel(k, o);
  web(k, o, 1, 0.66, 1.035, 0.046, 0.62, mix3(back, flank, 0.45)); web(k, o, -1, 0.8, 1.03, 0.03, 0.6, mix3(back, flank, 0.6));
  // Nine slim bars in a fan, one of them in the middle, and a stouter pair above. Two pairs of cutting blades lie deeper in the throat.
  const r: P3 = [0.0082, 0.0095, 0.002]; comb(k, Math.PI, 0.47, r, 0.033, 5, 0.0045, 0.24, 0);
  both((s) => { for (let i = 0; i < 4; i++) comb(k, s * (Math.PI - 0.5 - i * 0.42), 0.47, r, 0.033 - i * 0.001, 6, 0.0048, 0.28, 0.2 + i * 0.25); comb(k, s * 0.62, 0.476, r, 0.03, 4, 0.006, 0.36, 1.4); for (let i = 0; i < 2; i++) comb(k, s * Math.PI * 0.5, 0.452 - i * 0.008, [0.009, 0.01, 0.002], 0.016, 4, 0.006, 0.12, 2); }); return k;
}

/**
 * Archeognathus primus, the crater's other giant conodont. Known: three pairs of heavy toothed parts, over 13 mm long together (same study). Its body
 * is a guess after Promissum, a stout conodont from South Africa; its length has not been estimated by anyone we found.
 */
export function archeognathus(k: Kit): Kit {
  const back: P3 = [0.2, 0.09, 0.075], flank: P3 = [0.55, 0.27, 0.17], belly: P3 = [0.82, 0.62, 0.45];
  const o: Eel = {
    tall: line([0, 0.034], [0.06, 0.056], [0.18, 0.066], [0.4, 0.074], [0.78, 0.042], [1, 0.006]), wide: line([0, 0.032], [0.06, 0.047], [0.18, 0.047], [0.4, 0.046], [0.78, 0.021], [1, 0.003]), blocks: 30, vee: 0.03, lip: [0.48, 0.2, 0.16], sway: (t) => 0.006 + 0.068 * clamp(t) ** 1.9,
    eye: { x: 0.041, y: 0.016, z: 0.435, r: 0.0185, iris: [0.6, 0.72, 0.62] },
    paint: (t, up, seam) => { let c = mix3(mix3(belly, flank, smooth(-0.9, -0.1, up)), back, smooth(0.1, 0.8, up)); const band = smooth(0.15, 0.7, Math.sin(t * 36 + up * 0.9)) * smooth(-0.55, 0.1, up) * smooth(0.13, 0.22, t); c = mix3(c, back, 0.7 * band); return mix3(c, [0.1, 0.045, 0.045], 0.5 * seam); },
  }; eel(k, o); web(k, o, 1, 0.58, 1.045, 0.062, 0.66, [0.42, 0.2, 0.13]); web(k, o, -1, 0.76, 1.04, 0.045, 0.62, [0.5, 0.26, 0.16]);
  both((s) => { comb(k, s * 2.0, 0.462, [0.0145, 0.0155, 0.003], 0.044, 7, 0.0085, 0.3, 0); comb(k, s * 1.1, 0.46, [0.0145, 0.0155, 0.002], 0.034, 5, 0.008, 0.26, 0.8); comb(k, s * 0.55, 0.452, [0.012, 0.013, 0.002], 0.028, 5, 0.009, 0.25, 1.2); }); return k;
}

// ---- Arthropods in two-sided shells ----------------------------------------------------------------------------------------------------------------

interface Valve { z: [number, number]; top: (t: number) => number; low: (t: number) => number; bulge: number; gape: number; /** How far the two sides stand apart in front, where eyes and feelers look out. */ open?: number; /** How blunt its ends are in thickness. */ full?: number; lump?: (t: number, d: number) => number; paint: (t: number, d: number) => P3; thin?: number; fine?: number }
/** One side of a folded shield, from the fold on the back (d = 0) to its free edge (1), front (t = 0) to back (1). */
function valve(k: Kit, s: 1 | -1, o: Valve): void {
  const f = o.fine ?? 1; k.surface(cut(k, 22 * f), cut(k, 48 * f), (u, v) => {
    const t = 0.5 - 0.5 * Math.cos(Math.PI * lerp(0.004, 0.996, v)), d = u, full = Math.pow(Math.max(0, 1 - Math.abs(2 * t - 1) ** (o.full ?? 2.4)), 0.55), x = o.bulge * full * Math.pow(Math.sin(Math.PI * clamp(0.0001 + d * 0.93)), 0.66) + o.gape * full * d + (o.open ?? 0) * smooth(0.3, 0, t) * smooth(0, 0.3, d) + (o.lump?.(t, d) ?? 0) * full;
    return [s * (0.0015 + x), lerp(o.top(t), o.low(t), Math.pow(d, 1.15)), lerp(o.z[0], o.z[1], t)];
  }, { color: (u, v) => { const t = 0.5 - 0.5 * Math.cos(Math.PI * v); return o.paint(t, u); }, thin: o.thin ?? 0.2 });
}
/** A row of small swimming limbs, each with two feathery branches, under the body. */
function paddles(k: Kit, n: number, z: [number, number], y: (t: number) => number, x: number, long: (t: number) => number, tint: P3, swing = 0.5, lag = 0.75): void {
  both((s) => { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0, L = long(t), at: P3 = [s * x, y(t), lerp(z[0], z[1], t)], o: Partial<Part> = { pivot: at, axis: X, swing, lag: i * lag }; k.tube([at, [at[0] * 1.15, at[1] - L * 0.42, at[2]]], taper(L * 0.1, 0.8), { color: tint, thin: 0.3, ...o }, 4, 5); both((q) => k.blade([[at[0] * 1.1 + q * 0.002, at[1] - L * 0.38, at[2] + L * 0.07], [at[0] * 1.1 + q * 0.002, at[1] - L * 0.38, at[2] - L * 0.07]], [[at[0] * 1.2 + q * L * 0.16, at[1] - L, at[2] + L * 0.1], [at[0] * 1.2 + q * L * 0.16, at[1] - L, at[2] - L * 0.12]], { color: (u) => mix3(tint, [0.95, 0.88, 0.78], 0.6 * u), thin: 0.8, ...o }, 0, 5, 4)); } });
}

/**
 * Decoracaris hildebrandi. Known: only its shield, up to about 9 cm, two and a half times as long as high, with a rounded horn in front above a shallow notch
 * (Briggs and others 2015, doi.org/10.1017/jpa.2015.76). It may be the oldest thylacocephalan, so the great eyes, the grasping limbs and the rows of
 * swimming limbs are borrowed from younger members of that group.
 */
export function decoracaris(k: Kit): Kit {
  const shell: P3 = [0.62, 0.3, 0.16], pale: P3 = [0.9, 0.68, 0.44], dark: P3 = [0.2, 0.07, 0.05], limb: P3 = [0.78, 0.44, 0.28];
  const top = line([0, 0.075], [0.03, 0.1], [0.4, 0.15], [0.75, 0.125], [0.97, 0.03], [1, 0.0]), low = line([0, 0.062], [0.045, 0.042], [0.085, 0.035], [0.13, -0.045], [0.3, -0.165], [0.52, -0.195], [0.8, -0.13], [0.97, -0.03], [1, 0]);
  both((s) => valve(k, s, { z: [0.5, -0.42], top, low, bulge: 0.088, gape: 0.026, full: 4, fine: 1.3, thin: 0.3, lump: (t, d) => 0.006 * ridge(d - 0.42 - 0.1 * Math.sin(t * 3), 0.05) + 0.005 * ridge(d - 0.95, 0.03),
    paint: (t, d) => { const web = Math.max(0, Math.sin(t * 34 + d * 9) * Math.sin(d * 27 - t * 13)); let c = mix3(shell, pale, smooth(0.35, 1, d) * 0.75); c = mix3(c, dark, 0.65 * smooth(0.3, 0, d) + 0.4 * smooth(0.45, 0.9, web) * smooth(1, 0.5, d)); c = mix3(c, pale, 0.6 * ridge(d - 0.42 - 0.1 * Math.sin(t * 3), 0.035)); return mix3(c, dark, 0.5 * smooth(0.965, 1, d)); } }));
  k.body(0.36, -0.33, (t) => lerp(0.052, 0.02, t), (t) => lerp(0.085, 0.026, t), (t) => lerp(-0.015, -0.03, t), { color: mix3(limb, pale, 0.4), thin: 0.2 }, cut(k, 14), cut(k, 12));
  both((s) => {
    k.ball([s * 0.03, -0.004, 0.425], [0.04, 0.046, 0.05], { color: (u, v) => mix3(EYE, [0.3, 0.1, 0.06], 0.35 * Math.max(0, Math.sin(u * 60) * Math.sin(v * 80))) }, 16, 20); k.tube([[s * 0.022, -0.02, 0.35], [s * 0.028, -0.01, 0.41]], taper(0.03, 0.9), { color: limb }, 4, 8);
    // Three pairs of folded, grasping limbs. They shoot forwards together when it strikes.
    for (let i = 0; i < 3; i++) { const L = [0.13, 0.2, 0.28][i], z = 0.3 - i * 0.075, x = s * (0.03 + i * 0.008), y = -0.085 - i * 0.012, at: P3 = [x, y, z], o: Partial<Part> = { pivot: at, axis: X, act: -0.95 + i * 0.08, swing: 0.07, lag: i * 0.8 }, r = 0.0125 - i * 0.0004; const knee: P3 = [x * 1.25, y - L * 0.52, z - L * 0.1], wrist: P3 = [x * 1.1, y - L * 0.42, z + L * 0.42], tip: P3 = [x * 0.9, y - L * 0.72, z + L * 0.52];
      k.tube([at, [x * 1.2, y - L * 0.28, z - L * 0.09], knee], taper(r, 0.85), { color: limb, thin: 0.12, ...o }, 8, 8); k.tube([knee, [x * 1.2, y - L * 0.5, z + L * 0.17], wrist], taper(r * 0.95, 0.7), { color: (t) => mix3(limb, dark, 0.2 + 0.4 * t), thin: 0.1, ...o }, 8, 8); k.tube([wrist, [x, y - L * 0.55, z + L * 0.52], tip], taper(r * 0.72, 0.1), { color: (t) => mix3(limb, dark, 0.4 + 0.5 * t), ...o }, 8, 7);
      for (let j = 0; j < 5; j++) { const t = 0.2 + j * 0.17, a: P3 = [lerp(knee[0], wrist[0], t), lerp(knee[1], wrist[1], t) - r * 0.4, lerp(knee[2], wrist[2], t)]; k.tube([a, [a[0] - s * 0.003, a[1] - L * 0.075, a[2] + L * 0.05]], taper(r * 0.3, 0.1), { color: dark, ...o }, 4, 4); } }
  }); paddles(k, 9, [0.05, -0.37], (t) => lerp(-0.11, -0.03, t), 0.024, (t) => lerp(0.17, 0.075, t), limb); return k;
}

/**
 * Ceratiocaris winneshiekensis, the commonest larger fossil of the crater. Known: a smooth, lemon-shaped shield of 2.5 to 10 mm with a horn in front and a sharp spine behind, a
 * tail of seven rings, the last twice as long, a long tail spine with two short ones beside it, and paired limbs under the first six rings (same study). Eyes and feelers are a guess.
 */
export function ceratiocaris(k: Kit): Kit {
  const glass: P3 = [0.86, 0.62, 0.42], red: P3 = [0.62, 0.18, 0.12], pale: P3 = [0.95, 0.85, 0.7], Z0 = 0.4, Z1 = -0.08, oval = (h: number, lean: number) => (t: number) => h * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(clamp(t), lean))), 0.8);
  both((s) => valve(k, s, { z: [Z0, Z1], top: (t) => 0.02 + oval(0.052, 0.9)(t), low: (t) => 0.02 - oval(0.105, 0.82)(t), bulge: 0.047, gape: 0.014, open: 0.036, full: 2, thin: 0.55, paint: (t, d) => { const f = Math.max(0, Math.sin(t * 60) * Math.sin(d * 34 + t * 20)); return mix3(mix3(glass, pale, 0.5 * d), red, 0.7 * smooth(0.22, 0, d) + 0.45 * f * f * smooth(0.9, 0.5, d) + 0.5 * smooth(0.96, 1, d)); } }));
  k.tube([[0, 0.022, Z0 - 0.03], [0, 0.026, Z0 + 0.02], [0, 0.031, Z0 + 0.07]], taper(0.0075, 0.1), { color: red }, 7, 6); both((s) => k.tube([[s * 0.004, 0.02, Z1 + 0.03], [s * 0.006, 0.021, Z1 - 0.012], [s * 0.007, 0.024, Z1 - 0.045]], taper(0.006, 0.1), { color: red }, 6, 5));
  k.body(0.34, 0.02, (t) => lerp(0.02, 0.026, t), (t) => lerp(0.03, 0.036, t), () => 0.005, { color: mix3(pale, glass, 0.5), thin: 0.4 }, cut(k, 10), cut(k, 10));
  // The tail snaps down and forwards for a leap backwards.
  const hinge: P3 = [0, -0.004, -0.17], flick = (z: number) => -1.15 * smooth(-0.158, -0.185, z), rings = [0.045, 0.043, 0.042, 0.041, 0.04, 0.04, 0.08]; let z = 0.05;
  rings.forEach((L, i) => { const a = z, r = lerp(0.032, 0.0165, i / 6); k.surface(cut(k, 7), cut(k, 14), (u, v) => { const t = lerp(-0.14, 1.03, u), q = v * TAU, w = r * (0.92 + 0.08 * smooth(-0.1, 0.4, t)) * lerp(1, 0.9, clamp(t)); return [Math.sin(q) * w * 0.84, 0.004 + Math.cos(q) * w, a - t * L]; }, { color: (u, v) => mix3(mix3(pale, glass, smooth(-0.6, 0.5, Math.cos(v * TAU))), red, 0.75 * smooth(0.82, 0.96, u) + 0.3 * smooth(0.6, 1, Math.cos(v * TAU))), thin: 0.4, pivot: hinge, axis: X, act: (u) => flick(a - u * L) }); z -= L; });
  k.tube([[0, 0.006, z + 0.01], [0, 0.005, z - 0.07], [0, 0.002, -0.5]], taper(0.012, 0.06), { color: (t) => mix3(glass, red, t), thin: 0.2, pivot: hinge, axis: X, act: flick(z) }, 10, 8); both((s) => k.tube([[s * 0.008, 0.002, z + 0.004], [s * 0.017, 0.001, z - 0.03], [s * 0.02, 0, z - 0.075]], taper(0.0062, 0.1), { color: (t) => mix3(glass, red, t), pivot: hinge, axis: X, act: flick(z) }, 7, 6));
  both((s) => { k.tube([[s * 0.01, 0.0, 0.36], [s * 0.026, 0.006, 0.395]], taper(0.006, 0.9), { color: glass }, 4, 6); k.ball([s * 0.029, 0.007, 0.402], [0.015, 0.015, 0.015], { color: EYE }, 10, 12); for (const [x, y, L] of [[0.012, -0.012, 0.13], [0.018, -0.022, 0.2]]) k.tube([[s * x, y, 0.36], [s * (x + L * 0.3), y + 0.012, 0.36 + L * 0.55], [s * (x + L * 0.62), y - 0.012, 0.36 + L * 0.8]], taper(0.0032, 0.15), { color: red, thin: 0.4, pivot: [s * x, y, 0.36], axis: [0, 1, 0], swing: 0.09 }, 12, 4); });
  paddles(k, 8, [0.31, 0.09], () => -0.02, 0.014, () => 0.078, mix3(glass, pale, 0.4), 0.35, 0.55); paddles(k, 6, [0.035, -0.17], (t) => lerp(-0.024, -0.012, t), 0.014, (t) => lerp(0.075, 0.05, t), glass, 0.62, 0.7); return k;
}

/** Iosuperstes collisionis. Known: two oval valves of 1 to 3 cm with a nearly straight fold and a pitted surface; what kind of arthropod it was is not known (same study). Its eyes and limbs are a guess. */
export function iosuperstes(k: Kit): Kit {
  const olive: P3 = [0.34, 0.36, 0.2], pale: P3 = [0.78, 0.74, 0.5], dark: P3 = [0.12, 0.13, 0.08], limb: P3 = [0.7, 0.56, 0.36], end = (t: number, n: number) => Math.pow(Math.max(0, 1 - Math.abs(2 * t - 1) ** n), 1 / n), pit = (t: number, d: number) => Math.max(0, Math.sin(t * 95 + (Math.floor(d * 13) % 2) * Math.PI) * Math.sin(d * 13 * Math.PI)) ** 2 * crisp(k);
  both((s) => valve(k, s, { z: [0.42, -0.44], top: (t) => -0.02 + 0.17 * end(t, 2.9), low: (t) => -0.02 - 0.32 * end(t, 2.1) * lerp(1.04, 0.96, t), bulge: 0.13, gape: 0.05, open: 0.075, full: 2, fine: 1.6, thin: 0.15, lump: (t, d) => -0.0055 * pit(t, d) * smooth(0, 0.1, d) * smooth(1, 0.9, d), paint: (t, d) => mix3(mix3(mix3(olive, dark, 0.6 * smooth(0.35, 0, d)), pale, 0.7 * smooth(0.55, 1, d) + 0.25 * Math.max(0, Math.sin(t * 17 + d * 6))), dark, 0.55 * pit(t, d)) }));
  k.body(0.34, -0.28, (t) => lerp(0.05, 0.03, t), (t) => lerp(0.09, 0.05, t), () => -0.02, { color: mix3(limb, pale, 0.4), thin: 0.2 }, cut(k, 10), cut(k, 10)); both((s) => { k.tube([[s * 0.03, -0.02, 0.33], [s * 0.045, -0.02, 0.43]], taper(0.014, 0.9), { color: limb }, 4, 6); k.ball([s * 0.054, -0.02, 0.445], [0.03, 0.03, 0.03], { color: EYE }, 10, 12); k.tube([[s * 0.03, -0.06, 0.32], [s * 0.09, -0.05, 0.46], [s * 0.15, -0.09, 0.53]], taper(0.012, 0.15), { color: limb, thin: 0.3, pivot: [s * 0.03, -0.06, 0.32], axis: [0, 1, 0], swing: 0.12 }, 9, 5); });
  paddles(k, 10, [0.26, -0.27], (t) => -0.09 + 0.02 * t, 0.018, (t) => lerp(0.31, 0.24, t), limb, 0.5, 0.65); return k;
}

/** A leperditicopid. Known: bean-shaped valves of 8 to 18 mm, deepest towards the back, often found spread open like a butterfly (same study). The eye spot follows its relatives; the legs are a guess. */
export function leperditicopid(k: Kit): Kit {
  const horn: P3 = [0.5, 0.36, 0.22], pale: P3 = [0.82, 0.7, 0.5], dark: P3 = [0.2, 0.13, 0.08], end = (t: number, n: number) => Math.pow(Math.max(0, 1 - Math.abs(2 * t - 1) ** n), 1 / n);
  both((s) => valve(k, s, { z: [0.48, -0.5], top: (t) => 0.02 + 0.2 * end(t, 3), low: (t) => 0.02 - 0.32 * end(t, 2.1) * lerp(0.78, 1.06, t), bulge: 0.19, gape: 0.035, open: 0.075, full: 2, thin: 0.05, lump: (t, d) => 0.02 * ridge(Math.hypot(t - 0.24, (d - 0.24) * 0.7), 0.035) - 0.01 * ridge(d - 0.93, 0.03), paint: (t, d) => mix3(mix3(mix3(horn, pale, 0.5 * smooth(0.2, 0.9, d)), dark, 0.5 * smooth(0.3, 0.9, Math.sin(t * 21 + 3 * d) * Math.sin(d * 15 - t * 8)) + 0.5 * smooth(0.12, 0, d)), EYE, 0.9 * ridge(Math.hypot(t - 0.24, (d - 0.24) * 0.7), 0.026)) }));
  k.body(0.4, -0.34, (t) => lerp(0.05, 0.035, t), (t) => lerp(0.09, 0.06, t), () => -0.1, { color: [0.8, 0.62, 0.44], thin: 0.2 }, cut(k, 10), cut(k, 10));
  both((s) => { for (let i = 0; i < 6; i++) { const z = 0.24 - i * 0.1, L = 0.17, at: P3 = [s * 0.022, -0.18, z], o: Partial<Part> = { pivot: at, axis: X, swing: 0.3, lag: i * 1.05 + (s > 0 ? 0 : Math.PI) }; k.tube([at, [s * 0.026, -0.25, z + 0.01], [s * 0.045, -0.3, z + 0.015], [s * 0.11, -0.2 - L, z + 0.03]], taper(0.016, 0.3), { color: [0.72, 0.52, 0.34], thin: 0.3, ...o }, 7, 6); } for (const q of [0.05, 0.09]) k.tube([[s * 0.04, -0.1, 0.4], [s * (0.06 + q), -0.1, 0.52], [s * (0.1 + q), -0.17, 0.6]], taper(0.012, 0.15), { color: [0.72, 0.52, 0.34], thin: 0.3, pivot: [s * 0.04, -0.1, 0.4], axis: X, swing: 0.25, lag: q * 20 }, 8, 5); }); return k;
}

/**
 * Winneshiekia youngae, about 6 cm, a relative of horseshoe crabs and sea scorpions known from four fossils. Known: crescent eyes with two simple eyes between them, a wide body whose
 * rings end in points, a narrow rear without them, and a skin covered in fine knobs (en.wikipedia.org/wiki/Winneshiekia). Its shield is incomplete, and its limbs and tail spine are a guess.
 */
export function winneshiekia(k: Kit): Kit {
  const top: P3 = [0.36, 0.3, 0.2], edge: P3 = [0.66, 0.53, 0.32], dark: P3 = [0.12, 0.09, 0.06], limb: P3 = [0.62, 0.42, 0.25], knob = (x: number, z: number) => Math.max(0, Math.sin(x * 150 + Math.sin(z * 90) * 1.5) * Math.sin(z * 140)) ** 3 * crisp(k), W = 0.235, Z = 0.17;
  // One half circle of a shield, pulled out into corners behind, with its rim turned down.
  k.surface(cut(k, 34), cut(k, 60), (u, v) => { const a = (v - 0.5) * Math.PI, r = Math.sin(u * Math.PI * 0.5), x = Math.sin(a) * W * r, zf = Math.cos(a), z = Z + zf * (0.5 - Z) * r - Math.abs(Math.sin(a)) ** 4 * 0.075 * r ** 3, h = 0.088 * Math.pow(Math.max(0, 1 - r ** 2.3), 0.8) - 0.012 * smooth(0.93, 1, r), eye = 0.017 * ridge(Math.hypot((Math.abs(x) - 0.115) / 0.022, (z - 0.29) / 0.042), 1), lens = 0.007 * ridge(Math.hypot((Math.abs(x) - 0.012) / 0.009, (z - 0.31) / 0.009), 1); return [x, h + eye + lens + 0.0035 * knob(x, z) + 0.012 * ridge(x, 0.035) * (1 - r), z]; },
    { color: (u, v) => { const a = (v - 0.5) * Math.PI, r = Math.sin(u * Math.PI * 0.5), x = Math.sin(a) * W * r, z = Z + Math.cos(a) * (0.5 - Z) * r - Math.abs(Math.sin(a)) ** 4 * 0.075 * r ** 3; let c = mix3(top, edge, smooth(0.6, 0.97, r)); c = mix3(c, [0.88, 0.76, 0.52], 0.6 * knob(x, z)); c = mix3(c, dark, 0.5 * ridge(Math.abs(x) - 0.06 - 0.12 * (0.5 - z), 0.008) + 0.6 * smooth(0.985, 1, r)); const q = Math.abs(x) - 0.112 - 0.012 * Math.cos((z - 0.29) * 30); return mix3(c, EYE, smooth(0.9, 0.5, Math.hypot((q - 0.006) / 0.013, (z - 0.29) / 0.036)) + smooth(0.8, 0.4, Math.hypot((Math.abs(x) - 0.012) / 0.007, (z - 0.31) / 0.007))); }, thin: 0.04 });
  k.surface(cut(k, 8), cut(k, 40), (u, v) => { const a = (v - 0.5) * Math.PI, r = lerp(1, 0.3, u); return [Math.sin(a) * W * r, -0.012 - 0.026 * u, Z + Math.cos(a) * (0.5 - Z) * r - Math.abs(Math.sin(a)) ** 4 * 0.075 * r ** 3]; }, { color: (u) => mix3(edge, limb, u), thin: 0.1 });
  const long = [0.03, 0.045, 0.046, 0.046, 0.045, 0.043, 0.04, 0.036, 0.034, 0.032, 0.03], wide = [0.18, 0.2, 0.2, 0.193, 0.18, 0.162, 0.138, 0.076, 0.064, 0.054, 0.045]; let z = Z + 0.012;
  long.forEach((L, i) => { const a = z, w = wide[i], broad = i < 7, h = broad ? lerp(0.082, 0.056, i / 6) : w * 0.55, lift = 0.012 * smooth(0.2, -0.4, a), side = 0.016 * smooth(0.05, -0.35, a);
    k.surface(cut(k, 7), cut(k, broad ? 44 : 22), (u, v) => { const t = lerp(-0.18, 1.06, u), q = v * TAU, s = Math.sin(q), c = Math.cos(q), corner = broad ? smooth(0.86, 1, Math.abs(s)) * smooth(0.2, 1, t) : 0, x = s * w * (0.96 + 0.04 * smooth(-0.1, 0.4, t)) * (1 + 0.1 * corner), y = c > 0 ? h * Math.pow(c, broad ? 1.25 : 0.9) * (1 + 0.07 * t) + 0.0035 * knob(x, a - t * L) : c * h * 0.5; return [x, y, a - t * L - corner * 0.034]; },
      { color: (u, v) => { const t = lerp(-0.18, 1.06, u), q = v * TAU, s = Math.sin(q), c = Math.cos(q); if (c < -0.03) return mix3(edge, limb, 0.5); let o = mix3(top, edge, smooth(0.55, 1, Math.abs(s))); o = mix3(o, [0.88, 0.76, 0.52], 0.6 * knob(s * w, a - t * L)); o = mix3(o, dark, 0.4 * ridge(Math.abs(s) * w - 0.055, 0.008)); return mix3(mix3(o, edge, 0.6 * smooth(0.74, 0.9, t)), dark, 0.75 * smooth(0.95, 1.03, t) + 0.5 * smooth(0.1, -0.1, t)); }, lift, side }); z -= L; });
  k.tube([[0, 0, z + 0.01], [0, 0.002, z - 0.05], [0, 0.004, -0.5]], taper(0.019, 0.06), { color: (t) => mix3(edge, dark, t), lift: 0.012, side: 0.016 }, 9, 8);
  both((s) => { for (let i = 0; i < 5; i++) { const zz = 0.36 - i * 0.055, a = lerp(0.65, 2.0, i / 4), L = lerp(0.19, 0.25, i / 4), at: P3 = [s * 0.05, -0.028, zz], o: Partial<Part> = { pivot: at, axis: [0.35, s * 1, 0], swing: 0.24, lag: i * 1.9 + (s > 0 ? 0 : Math.PI) }, p = (d: number, y: number): P3 => [at[0] + s * Math.sin(a) * L * d, y, zz + Math.cos(a) * L * d]; k.tube([at, p(0.45, -0.034), p(0.8, -0.05), p(1.02, -0.095)], taper(0.012, 0.28), { color: (t) => mix3(limb, dark, 0.65 * smooth(0.7, 1, t) + 0.3 * ridge((t * 5) % 1 - 0.5, 0.16)), ...o }, 14, 7); } k.tube([[s * 0.014, -0.03, 0.4], [s * 0.02, -0.036, 0.44], [s * 0.01, -0.04, 0.462]], taper(0.008, 0.3), { color: limb, pivot: [s * 0.014, -0.03, 0.4], axis: [0, 1, 0], swing: 0.2, lag: s }, 7, 6); }); return k;
}

// ---- An early fish, and a shell in a burrow ----------------------------------------------------------------------------------------------------------

/**
 * Astraspis. Known here from pieces of head shield, and from nearly whole fish elsewhere in North America: about 20 cm, no jaws and no paired fins, large eyes on the sides, eight gill openings
 * in a row on each side, a head cased in small plates with star-shaped knobs, and a tail in fine scales (en.wikipedia.org/wiki/Astraspis). The tail fin is a guess.
 */
export function astraspis(k: Kit): Kit {
  const top: P3 = [0.25, 0.29, 0.3], side: P3 = [0.6, 0.57, 0.46], belly: P3 = [0.86, 0.8, 0.66], dark: P3 = [0.09, 0.1, 0.11], HEAD = 0.47, sway = (t: number) => 0.1 * smooth(0.4, 1.05, t) ** 1.5, tall = line([0, 0.022], [0.07, 0.062], [0.28, 0.096], [0.47, 0.088], [0.78, 0.04], [1, 0.016]), wide = line([0, 0.045], [0.08, 0.088], [0.28, 0.118], [0.47, 0.092], [0.78, 0.03], [1, 0.007]), zOf = (t: number) => 0.5 - t * 0.88;
  const gill = (t: number, up: number) => { let g = 0; for (let i = 0; i < 8; i++) g = Math.max(g, ridge(Math.hypot((t - 0.185 - i * 0.027) / 0.0085, (up + 0.02 + i * 0.012) / 0.085), 1)); return g; };
  const star = (t: number, a: number) => { const x = t * 46, y = a * 34, i = Math.floor(x), j = Math.floor(y + (i % 2) * 0.5), fx = x - i - 0.5, fy = y + (i % 2) * 0.5 - j - 0.5, r = Math.hypot(fx, fy), q = Math.atan2(fy, fx); return lerp(0.3, smooth(0.4 + 0.1 * Math.cos(q * 6), 0.05, r), crisp(k)); };
  const keel = (a: number) => Math.max(ridge(a, 0.018), ridge(Math.abs(a) - 0.085, 0.013), ridge(Math.abs(a) - 0.165, 0.012));
  k.surface(cut(k, 150), cut(k, 88), (u, v) => { const t = u ** 1.15, a = v - Math.round(v), up = Math.cos(v * TAU), r = Math.sqrt(clamp(t / 0.03)), plate = smooth(HEAD + 0.02, HEAD - 0.01, t) * smooth(0.03, 0.13, t), out = 1 + plate * (0.03 * keel(a) * smooth(0.1, 0.2, t) + 0.028 * star(t, v)) - 0.1 * gill(t, up) + 0.018 * ridge(t - HEAD, 0.012); return [Math.sin(v * TAU) * wide(t) * r * out, 0.01 + (up < 0 ? up * 0.8 : up) * tall(t) * r * out, zOf(t)]; },
    { color: (u, v) => {
      const t = u ** 1.15, a = v - Math.round(v), up = Math.cos(v * TAU), plate = smooth(HEAD + 0.004, HEAD - 0.004, t); let c = mix3(mix3(belly, side, smooth(-0.8, -0.1, up)), top, smooth(0.1, 0.75, up)); c = mix3(c, dark, 0.4 * smooth(0.2, 0.7, Math.sin(t * 29 + 4 * a) * Math.sin(a * 21 + t * 8)) * smooth(-0.1, 0.4, up));
      if (plate > 0.5) { const on = star(t, v), near = smooth(0.03, 0.12, t); c = mix3(mix3(c, dark, 0.35 * (1 - on) * near), [0.95, 0.92, 0.8], (0.45 * on + 0.25 * keel(a)) * near); } else { const p = Math.pow(Math.abs(Math.cos((t * 62 + Math.abs(a) * 26) * Math.PI)), 6) * crisp(k), q = Math.pow(Math.abs(Math.cos((t * 62 - Math.abs(a) * 26) * Math.PI)), 6) * crisp(k); c = mix3(c, dark, 0.42 * Math.max(p, q)); }
      return mix3(mix3(mix3(c, dark, 0.7 * ridge(t - HEAD - 0.012, 0.006)), [0.1, 0.03, 0.035], 0.95 * smooth(0.35, 0.8, gill(t, up))), [0.24, 0.09, 0.08], smooth(0.03, 0.022, t) * ridge(up * tall(t) * Math.sqrt(clamp(t / 0.03)) + 0.006 + 6 * (Math.sin(v * TAU) * wide(t) * Math.sqrt(clamp(t / 0.03))) ** 2, 0.004)); }, thin: (u) => 0.04 + 0.2 * smooth(0.5, 1, u), side: (u) => sway(u ** 1.15) });
  both((s) => { k.ball([s * 0.081, 0.026, 0.418], [0.013, 0.0195, 0.0195], { color: (u, v) => mix3(EYE, [0.72, 0.62, 0.4], smooth(0.62, 0.72, Math.hypot(Math.cos(u * Math.PI), Math.sin(u * Math.PI) * Math.sin(v * TAU)))) }, 12, 16); k.surface(4, cut(k, 20), (u, v) => { const a = v * TAU, R = 0.0195 * lerp(0.95, 1.4, u); return [s * (0.0875 - 0.022 * u ** 1.4), 0.026 + Math.sin(a) * R, 0.418 + Math.cos(a) * R]; }, { color: (u) => mix3([0.8, 0.76, 0.62], side, u) }); });
  k.surface(cut(k, 34), cut(k, 8), (u, v) => { const a = lerp(1.05, -1.05, u), L = lerp(0.115, 0.135, smooth(0.3, 0.9, u)) * (1 - 0.22 * ridge(u - 0.5, 0.2)); return [0, 0.01 + (0.5 - u) * 0.03 * (1 - v) + Math.sin(a) * L * v * 0.85, zOf(0.965) - Math.cos(a) * L * v * 0.95]; }, { color: (u, v) => mix3(mix3(side, dark, 0.6 * Math.pow(Math.abs(Math.cos(u * 58)), 5)), belly, 0.35 * v), thin: (_, v) => 0.35 + 0.5 * v, side: (_, v) => sway(0.97 + 0.12 * v) }); return k;
}

/** A linguloid lampshell. Known: its shell. It stands head up in a burrow, as living Lingula does, on a fleshy stalk that pulls it down (`act`); the stalk and the fringe of bristles are borrowed from Lingula. Here its opening is towards +z. */
export function linguloid(k: Kit): Kit {
  const green: P3 = [0.2, 0.36, 0.27], pale: P3 = [0.72, 0.74, 0.5], dark: P3 = [0.07, 0.12, 0.09]; const W = (t: number) => 0.125 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(clamp(0.015 + t * 0.9), 0.8))), 0.5);
  both((s) => k.surface(cut(k, 34), cut(k, 22), (u, v) => { const t = u, x = (v - 0.5) * 2, w = W(t), h = 0.034 * Math.sqrt(Math.max(0, 1 - Math.abs(x) ** 2.2)) * Math.pow(Math.max(0, Math.sin(Math.PI * clamp(0.02 + t * 0.94))), 0.5); return [x * w, s * (h + 0.003 + 0.013 * t), 0.02 + t * 0.42]; }, { color: (u, v) => { const x = Math.abs(v - 0.5) * 2, g = Math.pow(Math.abs(Math.cos((u + 0.24 * x * x) * 44)), 8); return mix3(mix3(green, pale, 0.65 * smooth(0.55, 1, u) + 0.25 * x), dark, 0.55 * g); }, thin: 0.25, pivot: [0, 0, 0.03], axis: X, act: -s * 0.04 }));
  k.surface(cut(k, 40), 3, (u, v) => { const x = (u - 0.5) * 2, L = 0.055 * (0.7 + 0.3 * Math.cos(u * 190)) * (1 - 0.35 * x * x); return [x * 0.092 * (1 + 0.2 * v), 0.005 * Math.sin(u * 90) * v, 0.43 - 0.022 * x * x + v * L]; }, { color: [0.9, 0.76, 0.46], thin: 0.75, lift: (_, v) => 0.004 * v }); k.body(0.41, 0.06, () => 0.06, () => 0.016, () => 0, { color: [0.8, 0.5, 0.4], thin: 0.5 }, 8, 10);
  k.tube([[0, 0, 0.04], [0.012, 0, -0.1], [-0.016, 0.01, -0.26], [0.01, 0, -0.4], [0, 0, -0.5]], (t) => lerp(0.021, 0.013, t) * (1 + 0.06 * Math.cos(t * 150)) + 0.012 * ridge(t - 1, 0.07), { color: (t) => mix3([0.86, 0.6, 0.5], [0.94, 0.8, 0.7], t), thin: 0.45, side: (t) => 0.01 * Math.sin(t * Math.PI) }, 34, 9); return k;
}

const SWIM: Habit = { wave: 8.2, roughness: 0.2, coat: 1, grain: 0.12 }, ROW: Habit = { gait: 'row', wave: 4, roughness: 0.28, coat: 0.9, grain: 0.45 };
export const crater: Record<string, { build: (k: Kit) => Kit; habit: Habit }> = {
  iowagnathus: { build: iowagnathus, habit: SWIM }, younggiant: { build: (k) => iowagnathus(k, 1), habit: { ...SWIM, wave: 9.5 } }, archeognathus: { build: archeognathus, habit: { ...SWIM, wave: 6.4 } },
  decoracaris: { build: decoracaris, habit: ROW }, ceratiocaris: { build: ceratiocaris, habit: { ...ROW, grain: 0.25 } }, iosuperstes: { build: iosuperstes, habit: ROW }, leperditicopid: { build: leperditicopid, habit: { gait: 'walk', roughness: 0.34, grain: 0.35 } }, winneshiekia: { build: winneshiekia, habit: { gait: 'walk', wave: 4, roughness: 0.42, grain: 0.6 } },
  astraspis: { build: astraspis, habit: { wave: 5.4, roughness: 0.36, coat: 0.8, grain: 0.35 } }, linguloid: { build: linguloid, habit: { wave: 5, roughness: 0.25, grain: 0.3 } },
};
export const craterFlock = (id: string, count: number, detail: number): Flock => { const c = crater[id]; return new Flock(count, c.build(new Kit(detail)), c.habit); };
