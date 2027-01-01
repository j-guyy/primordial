import { clamp, lerp, smooth } from '../core/noise.ts';
import { unit } from '../world/footing.ts';
import { both, type P3 } from './kit.ts';
import { BoneKit, Bones, type Build } from './rig.ts';
import { bristles, claws, hair, joint, LENS, type Tone } from './rhynie-parts.ts';
import { bump, Crawler, curve, dice, limb, mix, TAU, type Gait, type Limb, type Plan } from './rhynie-walk.ts';

/**
 * A large trigonotarbid without a name, at least 14 mm long. It has only been seen where a slice of rock happens to cut through one (Dunlop and Garwood 2018, doi.org/10.1098/rstb.2016.0493, who
 * leave open whether it belongs with the small ones). Aberdeen gives 14 to 20 mm and thinks it a new species quite distinct from Palaeocharinus, perhaps of another family (abdn.ac.uk/rhynie/trig.htm).
 *
 * So all that can be seen here is a guess. What every trigonotarbid has is kept: a shield, a ringed rear with its plates split in three, fangs that fold like a clasp knife, short palps and eight
 * legs of seven joints. The rest is ours, and made unlike Palaeocharinus on purpose: a blunt, humped shield, a broad flat rear with a toothed edge and coarse knobs, as some later
 * trigonotarbids of the coal forests had, thick legs with spines under the first two pairs, and a dark skin.
 */
const C: Tone & { top: P3; mid: P3; rust: P3; belly: P3; skin: P3 } = { top: [0.115, 0.074, 0.058], mid: [0.17, 0.095, 0.064], rust: [0.47, 0.2, 0.075], belly: [0.33, 0.21, 0.14], skin: [0.5, 0.33, 0.22], limb: [0.15, 0.088, 0.062], pale: [0.38, 0.225, 0.135], dark: [0.115, 0.07, 0.055], horn: [0.055, 0.03, 0.024] };
const HAIR: P3 = [0.5, 0.29, 0.14], RIDE = 0.2;

// The shield. `t` runs from its back edge (0) to its blunt front (1), `x` from side to side.
const WAIST = 0.07, FRONT = 0.455, SHIELD = 0.198, outline = curve([0, 0.8], [0.12, 0.95], [0.32, 1], [0.52, 0.87], [0.7, 0.66], [0.85, 0.51], [0.95, 0.38], [1, 0.27]), crest = curve([0, 0.5], [0.13, 0.82], [0.3, 1], [0.48, 0.96], [0.64, 0.84], [0.8, 0.62], [0.93, 0.42], [1, 0.3]);
/** Deep furrows that part it into a head and three swollen lobes on each side. */
const furrow = (t: number, q: number) => bump(t - 0.27, 0.06) * bump(q, 0.09) + bump(t - (0.4 + 0.3 * q), 0.03) * smooth(0.03, 0.16, q) * smooth(1, 0.85, q) + 0.85 * bump(t - (0.25 + 0.14 * q), 0.026) * smooth(0.08, 0.28, q) * smooth(1, 0.85, q) + 0.7 * bump(t - (0.1 + 0.02 * q), 0.02) * smooth(0.97, 0.75, q);
const lobe = (t: number, q: number) => [0.17, 0.35, 0.56].reduce((a, c, i) => a + bump(t - c - 0.2 * (q - 0.5) * (i / 2 + 0.4), 0.055) * bump(q - 0.62, 0.22), 0);
const shield = (t: number, x: number): P3 => { const q = clamp(Math.abs(x)), nib = Math.sqrt(Math.max(0, 1 - clamp((t - 0.94) / 0.06) ** 2)), w = outline(t) * SHIELD * (0.35 + 0.65 * nib) + 0.0004; return [Math.sign(x) * q * w, -0.006 + (crest(t) * 0.142 * Math.pow(1 - Math.pow(q, 2.6), 0.6) - 0.014 * furrow(t, q) + 0.011 * lobe(t, q)) * (0.12 + 0.88 * nib), lerp(WAIST, FRONT, t)]; };

// The rear: broad and flat, with a tooth at the end of each side plate. `t` runs from front to end.
const LONG = 0.6, Z0 = WAIST + 0.03, RINGS = [0, 0.07, 0.31, 0.455, 0.59, 0.715, 0.825, 0.915, 0.985], N = 8;
const girth = (t: number) => 0.283 * Math.sqrt(Math.max(0.006, 1 - Math.pow(Math.abs((t - 0.5) / 0.525), 2.7))), roof = (t: number) => 0.118 * Math.sqrt(Math.max(0.01, 1 - Math.pow(Math.abs((t - 0.4) / 0.63), 2.5))), under = (t: number) => 0.098 * Math.sqrt(Math.max(0.01, 1 - Math.pow(Math.abs((t - 0.45) / 0.585), 2.4)));
const SPLIT = 0.46, back = (q: number) => (q < SPLIT ? 1 - 0.2 * (q / SPLIT) ** 2 : lerp(0.76, 0.12, Math.pow((q - SPLIT) / (1 - SPLIT), 1.3)));
const SHARE = [0.3, 0.15, 0.21, 0.15, 0.19], BEND = [0, 1.25, 0.5, 0.75, 0.42], THICK = [0.0425, 0.042, 0.0385, 0.0315, 0.0255, 0.0165];
const LEGS = [{ hip: [0.166, 0.325], way: 0.6, foot: [0.395, 0.69], free: 0.76, turn: 0 }, { hip: [0.178, 0.245], way: 1.2, foot: [0.52, 0.42], free: 0.69, turn: 0.5 }, { hip: [0.182, 0.155], way: 1.85, foot: [0.53, 0.02], free: 0.68, turn: 0 }, { hip: [0.17, 0.085], way: 2.25, foot: [0.51, -0.36], free: 0.82, turn: 0.5 }];
const JAW = [2, 4], FANG = [3, 5], REAR = 6;

const limbs: Limb[] = []; let last = 0;
const build: Build = (k, b, y) => {
  const fine = (n: number, m = 5) => k.fine(n, m), rich = clamp(k.detail * 0.85, 0.3, 1), eye = lerp(1, 1.3, y), st = lerp(1, 1.03, y), leg = lerp(1, 0.9, y), some = (n: number) => Math.max(1, Math.round(n * rich)); b.add(-1, [0, 0, 0]);
  const front = (k.bone = b.add(0, [0, 0, WAIST])), at = (p: P3): P3 => [p[0], p[1], p[2] - WAIST], on = (t: number, x: number) => at(shield(t, x)), ease = (u: number) => clamp(1 - (1 - u) ** 1.2, 0, 0.9995);
  k.guess(() => {
    k.surface(fine(58, 24), fine(70, 30), (u, v) => { const x = (v - 0.5) * 2; return on(ease(u), Math.sign(x) * Math.pow(Math.abs(x), 0.88)); }, { color: (u, v) => { const t = ease(u), q = Math.pow(Math.abs(v - 0.5) * 2, 0.88), f = furrow(t, q); let o = mix(C.top, C.mid, clamp(0.9 * lobe(t, q) + 0.4 * smooth(0.6, 1, t))); o = mix(o, C.dark, 0.8 * clamp(f)); o = mix(o, C.mid, 0.5 * Math.max(0, Math.sin(t * 47 + q * 11) * Math.sin(q * 29 + t * 9))); return mix(o, C.rust, 0.85 * smooth(0.89, 0.96, q) + 0.32 * bump(q, 0.05) * smooth(0.25, 0.32, t) * smooth(0.6, 0.5, t)); }, thin: 0.03 });
    k.surface(fine(24, 8), fine(30, 12), (u, v) => { const t = ease(u), x = (v - 0.5) * 2, p = shield(t, Math.sign(x)), w = Math.abs(x); return at([p[0] * w, p[1] - 0.02 * Math.sqrt(Math.max(0, 1 - w ** 6)) * smooth(1, 0.9, t), p[2] - 0.004 * smooth(0.8, 1, t)]); }, { color: C.belly, thin: 0.08 });
    k.ball(at([0, -0.035, WAIST + 0.17]), [SHIELD * 0.7, 0.045, 0.17], { color: mix(C.belly, C.mid, 0.4), thin: 0.05 }, 12, 16); k.ball(at([0, -0.078, WAIST + 0.15]), [0.046, 0.013, 0.09], { color: C.mid }, 8, 12);
    // Middle eyes on a low mound, and a small group at each side.
    const m = shield(0.74, 0); k.ball(at([0, m[1] - 0.006, m[2]]), [0.034 * eye, 0.021 * eye, 0.032 * eye], { color: C.top }, 12, 16); both((s) => { k.ball(at([s * 0.0165 * eye, m[1] + 0.006 * eye, m[2] + 0.013 * eye]), [0.0115 * eye, 0.0115 * eye, 0.0115 * eye], { color: LENS }, 10, 12); const c = shield(0.8, s * 0.86); k.ball(at([c[0], c[1] + 0.002, c[2]]), [0.018 * eye, 0.017 * eye, 0.024 * eye], { color: C.mid }, 9, 12); for (let i = 0; i < 5; i++) { const a = lerp(-0.5, 1.4, i / 4), up = i % 2 ? 0.75 : 0.15; k.ball(at([c[0] + s * 0.017 * eye * Math.cos(up) * Math.cos(a), c[1] + 0.002 + 0.016 * eye * Math.sin(up), c[2] + 0.023 * eye * Math.cos(up) * Math.sin(a)]), [0.0058 * eye, 0.0058 * eye, 0.0058 * eye], { color: LENS }, 6, 8); } });
    both((s) => {
      // Coarse knobs on the lobes, larger towards the middle, and blunt teeth along the edge.
      for (let i = 0; i < 26; i++) { const t = 0.06 + 0.78 * dice(i * 2 + 3), x = 0.12 + 0.72 * dice(i * 5 + 4), p = on(t, s * x), r = furrow(t, x) > 0.35 ? 0.001 : 0.0052 + 0.0052 * dice(i + 21) * smooth(0.95, 0.4, x); k.ball([p[0], p[1] + r * 0.2, p[2]], [r, r * 0.95, r], { color: mix(C.mid, C.rust, 0.35 + 0.4 * dice(i)) }, 6, 8); }
      for (let i = 0; i < 11; i++) { const t = 0.03 + i * 0.076, p = on(t, s * 0.99); k.ball([p[0] + s * 0.002, p[1], p[2]], [0.0095, 0.0062, 0.0115], { color: mix(C.rust, C.mid, 0.35) }, 6, 8); }
      for (let i = 0; i < some(22); i++) { const p = on(0.05 + 0.85 * dice(i * 3 + 2), s * (0.1 + 0.8 * dice(i * 7 + 3))); hair(k, p, [s * 0.4 * dice(i), 1, 0.7 - 1.2 * dice(i * 9)], 0.02 + 0.014 * dice(i + 9), HAIR, 0.0012); }
      LEGS.forEach((l) => k.surface(fine(11, 6), fine(16, 8), (u, v) => { const a = v * TAU, r = (0.046 - 0.004 * u) * Math.sqrt(Math.max(0.001, 1 - Math.abs(u * 2 - 1) ** 7)), dx = Math.sin(l.way), dz = Math.cos(l.way) * 0.55, n = Math.hypot(dx, dz), x = lerp(0.04, l.hip[0], u), z = lerp(0.13 + (l.hip[1] - 0.2) * 0.85, l.hip[1], u) - WAIST; return [s * (x + Math.sin(a) * r * (-dz / n)), -0.05 + Math.cos(a) * r * 0.84, z + Math.sin(a) * r * (dx / n)]; }, { color: (u, v) => mix(mix(C.limb, C.belly, 0.6 * smooth(0.3, -0.8, Math.cos(v * TAU))), C.dark, 0.5 * smooth(0.8, 1, u)), thin: 0.05 }));
    });
    // The jaws: larger for its size than those of the small one, and held further forwards. The fang folds back like a clasp knife.
    both((s) => {
      const J = 0.128, base = (k.bone = b.add(front, [s * 0.0405, -0.022, 0.408 - WAIST])), r = curve([0, 0.024], [0.22, 0.037], [0.55, 0.0395], [0.86, 0.033], [1, 0.02]);
      k.surface(fine(20, 9), fine(22, 11), (u, v) => { const a = v * TAU, w = r(u) * Math.sqrt(Math.max(0.0005, 1 - Math.abs(u * 2 - 1) ** 9)); return [Math.sin(a) * w, Math.cos(a) * w * 1.14, lerp(-0.016, J, u)]; }, { color: (u, v) => mix(mix(C.mid, C.rust, 0.3 + 0.25 * Math.sin(v * TAU * 2 + 1)), C.dark, 0.7 * smooth(0.5, 1, u)), thin: 0.03 });
      for (let n = 0; n < 5; n++) k.tube([[-s * 0.021 + n * s * 0.009, -0.026, J * (0.7 + 0.06 * n)], [-s * 0.021 + n * s * 0.009, -0.044, J * (0.72 + 0.06 * n)]], (t) => 0.0068 * (1 - 0.75 * t), { color: C.horn }, 4, 6); for (let n = 0; n < some(14); n++) hair(k, [((n % 3) - 1) * 0.018, -0.03, J * (0.35 + 0.04 * n)], [((n % 3) - 1) * 0.5, -1, 0.7], 0.026, HAIR, 0.0014);
      k.bone = b.add(base, [0, 0.003, J * 0.96]); k.ball([0, 0, 0], [0.022, 0.0225, 0.0225], { color: C.dark }, 9, 12); k.tube([[0, 0, 0], [0, 0.007, 0.037], [0, 0.003, 0.077], [0, -0.016, 0.111]], (t) => 0.0172 * Math.pow(1 - 0.94 * t, 0.78), { color: (t) => mix(C.dark, C.horn, smooth(0, 0.3, t)) }, 16, 11);
    });
    // ------------------------------------------------ the rear, one bone to a ring
    let from = 0, was = Z0; for (let i = 0; i < N; i++) {
      const a = RINGS[i], c = RINGS[i + 1], za = Z0 - a * LONG, end = i === N - 1, whole = i === 0 || end, zed = (t: number) => Z0 - t * LONG - za; from = k.bone = b.add(i ? from : 0, [0, i ? 0 : 0.002, i ? za - was : za]); was = za;
      k.surface(fine(i === 1 ? 20 : 12, 6), fine(54, 22), (u, v) => { const t = lerp(a - (i ? 0.018 : 0), c + (end ? 0.012 : 0.03), u), g = v * TAU, s = Math.sin(g), cs = Math.cos(g), shut = end ? Math.sqrt(Math.max(0.0004, 1 - Math.max(0, (u - 0.5) * 2) ** 4)) : 1, lap = smooth(a, a + 0.018, t) * smooth(c + 0.03, c - 0.002, t), edge = back(1) * roof(t) - 0.014, yy = cs >= 0 ? back(Math.abs(s)) * roof(t) - 0.014 : lerp(edge, -under(t), Math.pow(-cs, 0.7)) - 0.007 * lap * smooth(0, 0.35, -cs); return [s * girth(t) * 0.97 * shut * (i ? 1 : 0.86), yy * shut, zed(t)]; }, { color: (u, v) => { const cs = Math.cos(v * TAU), t = lerp(a - 0.018, c + 0.03, u), lap = smooth(a, a + 0.02, t) * smooth(c + 0.012, c - 0.012, t); if (end) return mix(C.mid, C.rust, 0.15); return cs > -0.05 ? mix(C.skin, C.mid, 0.4) : mix(C.skin, C.belly, 0.4 + 0.6 * lap); }, thin: 0.12 });
      const plate = (x0: number, x1: number, seed: number) => {
        const side = Math.min(Math.abs(x0), Math.abs(x1)) > 0.3, way = Math.sign(x0 + x1), warp = (q: number) => 0.5 - Math.sin((0.5 - q) * 2.75) / Math.sin(1.375) / 2, f = (u: number, v: number): P3 => {
          const uu = warp(u), vv = warp(v), t = lerp(a - (i ? 0.012 : 0), c + 0.011, uu), x = lerp(x0, x1, vv), q = Math.abs(x), du = Math.min(uu * 1.1, 1 - uu) * (c - a) * LONG, dv = Math.min(vv, 1 - vv) * Math.abs(x1 - x0) * girth(t), rim = Math.sqrt(clamp(1 - (1 - clamp(Math.min(du, dv) / 0.011)) ** 2, 0, 1));
          const tooth = side ? smooth(0.86, 1, q) * smooth(0.25, 0.86, uu) * smooth(1.02, 0.9, uu) : 0, hump = side ? 0.012 * bump(q - 0.72, 0.13) * bump(uu - 0.55, 0.26) : whole ? 0 : 0.008 * bump(q - 0.2, 0.1) * bump(uu - 0.6, 0.25), grown = i === 1 && !whole ? 0.007 * bump(t - 0.185, 0.011) : 0;
          return [x * girth(t) * (whole && !end ? 0.87 : 1) + way * tooth * 0.021, back(Math.min(1, q)) * roof(t) - 0.019 + rim * (0.017 + 0.011 * uu) + hump - grown - 0.004 * tooth, zed(t) - tooth * 0.018];
        };
        k.surface(fine(i === 1 ? 26 : 16, 8), fine(whole ? 40 : 28, 12), f, { color: (u, v) => { const uu = warp(u), x = lerp(x0, x1, warp(v)), q = Math.abs(x); let o = mix(C.top, C.mid, side ? 0.35 + 0.5 * bump(q - 0.72, 0.16) : 0.55 * bump(q - 0.2, 0.12)); o = mix(o, C.dark, 0.7 * smooth(0.28, 0.02, uu)); o = mix(o, C.mid, 0.45 * Math.max(0, Math.sin(x * 33 + i * 2) * Math.sin(uu * 14 + x * 9))); if (!side && !whole) o = mix(o, C.rust, 0.38 * bump(q, 0.035)); return mix(o, C.rust, clamp(0.55 * smooth(0.84, 0.96, uu) + (side ? 0.8 * smooth(0.9, 0.99, q) : 0))); }, thin: 0.03 });
        // Coarse knobs: a large one on the hump of each plate, others in a row before its hind edge.
        const ball = (u: number, v: number, r: number, red: number) => { const p = f(u, v); k.ball([p[0], p[1] + r * 0.25, p[2]], [r, r * 1.05, r], { color: mix(C.mid, C.rust, red) }, 7, 9); return p; }, small = i > 5 ? 0.7 : 1; if (!i) return;
        if (side) ball(0.55, way > 0 ? 0.48 : 0.52, 0.0135 * small, 0.55); else if (!whole) for (const v of [0.29, 0.71]) ball(0.58, v, 0.0145 * small, 0.6); const n = side ? 3 : whole ? 5 : 6; for (let m = 0; m < n; m++) { const p = ball(0.75, (m + 0.3 + 0.4 * dice(seed + m)) / n, (0.0062 + 0.0026 * dice(seed + m * 3)) * small, 0.45); if (m < some(n)) hair(k, p, [x0 + x1, 0.9, -1.1], 0.026, HAIR, 0.0014); } for (let m = 0; m < 5; m++) ball(0.25 + 0.4 * dice(seed + m * 3), 0.1 + 0.8 * dice(seed + m * 7), 0.0036 + 0.002 * dice(m + seed), 0.25);
      };
      if (whole) plate(-1, 1, i * 50); else { plate(-SPLIT + 0.013, SPLIT - 0.013, i * 50); plate(SPLIT + 0.013, 1, i * 50 + 17); plate(-1, -SPLIT - 0.013, i * 50 + 17); } if (end) k.ball([0, -0.03, zed(0.997)], [0.024, 0.02, 0.012], { color: mix(C.mid, C.belly, 0.4) }, 8, 12);
    }
    last = b.at.length - 1;
    // ------------------------------------------------ palps and legs
    both((s) => { const r = [0.0275, 0.026, 0.0245, 0.021, 0.0135].map((q) => q * st); limb(k, b, limbs, { side: s, row: -1, on: front, rest: 0, way: 0.36, turn: 0, out: 0.9, most: 1.15, share: [0, 1.2, 0.7, 0.5], arm: true, hip: [s * 0.09, -0.044, 0.39 - WAIST], hold: 0.026, lengths: [0.11, 0.068, 0.082, 0.096], home: [s * 0.15, -RIDE * 0.8, 0.66], youth: y }, (j, L) => { if (j < 0) { k.ball([0, 0, L * 0.4], [0.029 * st, 0.029 * st, 0.029], { color: C.limb }, 8, 10); return; } joint(k, C, L, r[j], r[j + 1], { band: 0.35, steps: 11, sides: 12 }); bristles(k, L, r[j], r[j + 1], some(8 + j * 5), 0.024, HAIR, 300 + j * 31, 0.0014); if (j === 3) claws(k, L, 0.012, C, 0.026); }); });
    LEGS.forEach((l, row) => both((s) => { const r = THICK.map((q) => q * st * [1.08, 1, 0.96, 1.02][row]);
      limb(k, b, limbs, { side: s, row, on: front, rest: 0, way: l.way, turn: (l.turn + (s > 0 ? 0 : 0.5)) % 1, out: row === 3 ? 1.15 : 0.8, most: 1.35, share: BEND, hip: [s * l.hip[0], -0.06, l.hip[1] - WAIST], hold: 0.04, lengths: SHARE.map((q) => q * l.free * leg), home: [s * l.foot[0], -RIDE - 0.07, l.foot[1] * lerp(1, 0.98, y)], youth: y }, (j, L) => {
        if (j < 0) { k.ball([0, 0, L * 0.35], [0.044 * st, 0.0435 * st, 0.043], { color: (u) => mix(C.limb, C.dark, 0.4 * u) }, 9, 13); k.ball([0, 0, L * 0.94], [0.0405 * st, 0.04 * st, 0.018], { color: mix(C.pale, C.limb, 0.5), thin: 0.1 }, 7, 13); return; }
        joint(k, C, L, r[j], r[j + 1], { tall: j ? 1.06 : 1.14, sides: 18, steps: 17, band: 0.6, edges: j === 0 || j === 2 ? 6 : 0, swell: 0.24 }); bristles(k, L, r[j], r[j + 1], some([14, 8, 22, 30, 46][j]), [0.028, 0.026, 0.03, 0.026, 0.02][j], HAIR, row * 90 + j * 37, 0.0015);
        if (row < 2 && (j === 2 || j === 3)) for (let n = 0; n < 3; n++) for (const q of [-1, 1]) { const t = 0.3 + 0.26 * n, w = lerp(r[j], r[j + 1], t); k.tube([[q * w * 0.6, -w * 0.75, L * t], [q * (w * 0.6 + 0.007), -w - 0.017, L * t + 0.01], [q * (w * 0.6 + 0.009), -w - 0.034, L * t + 0.028]], (d) => 0.0055 * (1 - 0.88 * d), { color: (d) => mix(C.mid, C.horn, d) }, 6, 6); } // spines that close on a catch
        if (j === 4) claws(k, L, r[5], C, 0.044);
      }); }));
  });
};
const made = (() => { build(new BoneKit(0.05), new Bones(), 0); build(new BoneKit(0.05), new Bones(), 1); return true; })();
export const giantPlan: Plan = { build, limbs, trunk: made ? last : 0, shell: [1, ...RINGS.slice(1).map((_, i) => REAR + i)] };

/**
 * Heavy and slow to start. `search` is its stalk: low, with the first legs held out and set down one after the other. `reach` rears it up high with two pairs of legs raised and the fangs open: its
 * warning. `grip` strikes: the whole body falls forwards and the spiny legs close. `grip` alone holds a catch, `feed` chews it. `crouch` presses it flat, `tuck` draws its legs in.
 */
export class Giant extends Crawler {
  readonly ride = RIDE; protected readonly walk: Gait = { swing: 0.4, stride: [0.3, 0.74], grow: 0.15, lift: 0.075, slack: 0.085, bow: 0.03 }; private sway = 0;
  protected override carry() { const n = this.now, s = clamp(this.speed), g = this.beat * TAU, still = 1 - n.tuck, up = n.reach * (1 - n.grip), hit = n.reach * n.grip; return { rise: (-0.08 * n.crouch - 0.045 * n.search * (1 - n.crouch) + 0.06 * up - 0.035 * hit + 0.004 * Math.sin(this.clock * 0.95) * (1 - s) + 0.009 * s * Math.sin(g * 2)) * still - 0.02 * n.tuck, on: 0.13 * hit - 0.07 * up + 0.012 * n.feed * Math.sin(this.clock * 1.6), rear: 0.44 * up - 0.13 * hit * (1 - n.feed) - 0.05 * n.feed + 0.03 * n.search, roll: 0.022 * s * Math.sin(g) * still }; }
  protected trunk(dt: number): void {
    const P = this.pose, n = this.now, c = this.clock, s = clamp(this.speed), up = n.reach * (1 - n.grip); this.sway += (clamp(this.turning * 0.04, -0.13, 0.13) - this.sway) * (1 - Math.exp(-5 * dt)); P.set(1, 0.025 * n.feed * Math.sin(c * 4.6), this.sway * 0.5 + 0.014 * s * Math.sin(this.beat * TAU));
    // The heavy rear drags a little behind each step, and is lowered as a counterweight when it rears up.
    for (let i = 0; i < N; i++) P.set(REAR + i, i ? 0.007 * Math.sin(c * 0.95 - i * 0.4) + 0.018 * n.tuck - 0.012 * up : -0.03 + 0.3 * up - 0.06 * n.reach * n.grip + 0.012 * s * Math.sin(this.beat * TAU * 2 - 0.9), -this.sway * (i ? 0.16 : 0.7) - (i ? 0.006 : 0.03) * s * Math.sin(this.beat * TAU - 0.8));
    [1, -1].forEach((q, i) => { const chew = n.feed * Math.sin(c * 5.2 + (i ? Math.PI : 0)), hold = n.grip * (1 - n.feed); P.set(JAW[i], 1.06 - 0.5 * up + 0.1 * hold - 0.2 * chew + 0.012 * Math.sin(c + i), q * (0.03 + 0.12 * up + 0.03 * chew)); P.set(FANG[i], 2.45 - 1.75 * up - 1.0 * hold - 0.6 * n.feed - 0.5 * chew + 0.02 * Math.sin(c * 0.8 + i), 0); });
  }
  protected override spread(): number { return 1 + 0.14 * this.now.crouch + 0.06 * this.now.search; }
  protected override hang(l: Limb, home: P3): P3 { const j = this.now.jump; return l.row < 0 ? home : [home[0] * lerp(0.9, 1.1, j), lerp(-0.21, l.row < 2 ? 0.02 : -0.13, j), home[2] * lerp(0.95, 1.04, j)]; }
  protected override knee(l: Limb) { const w = this.now.tuck, open = this.now.reach * (1 - this.now.grip); if (l.row < 0) return w > 0.01 ? { way: [l.side * 0.25, 1, 0] as P3, w } : null; if (w > 0.01) return { way: unit([l.side * [0.75, 0.7, 0.7, 0.9][l.row], 1, [0.6, 0.35, -0.3, -0.5][l.row]]) as P3, w }; return open > 0.01 && l.row < 2 ? { way: unit([l.side * [0.6, 0.9][l.row], 1, -0.2]) as P3, w: open } : null; }
  protected lead(l: Limb, i: number): { to: P3; w: number } | null {
    const n = this.now, c = this.clock, s = l.side, up = n.reach * (1 - n.grip);
    if (l.row < 0) { const q = c * 2.7 + (s > 0 ? 0 : 2.3), f = 0.5 + 0.5 * Math.sin(c * 4.2 + (s > 0 ? 0 : Math.PI)); let to: P3 = [s * (0.15 + 0.03 * Math.sin(c * 0.9 + s)), -RIDE * 0.84 + 0.045 * Math.max(0, Math.sin(q)) ** 2 + 0.07 * n.crouch + 0.04 * n.search, 0.66]; to = mix(to, [s * 0.2, 0.05, 0.68], up); to = mix(to, [s * 0.075, -0.13, 0.6], n.grip * (1 - n.feed)); to = mix(to, mix([s * 0.09, -0.16, 0.6], [s * 0.055, -0.12, 0.55], f), n.feed); return { to: mix(to, [s * 0.11, -0.12, 0.52], n.tuck), w: 1 }; }
    if (n.tuck > 0.01) return { to: ([[s * 0.13, -0.135, 0.46], [s * 0.27, -0.12, 0.38], [s * 0.35, -0.13, -0.04], [s * 0.36, -0.14, -0.3]] as P3[])[l.row], w: n.tuck };
    if (l.row < 2 && n.reach > 0.01) return { to: mix(l.row ? [s * 0.56, 0.12, 0.62] : [s * (0.32 + 0.02 * Math.sin(c * 5 + i)), 0.3, 0.86], l.row ? [s * 0.14, -0.17, 0.66] : [s * 0.09, -0.15, 0.76], n.grip), w: Math.max(up, n.grip * n.reach) };
    if (l.row === 0 && n.grip > 0.01) return { to: [s * 0.1, -0.165, 0.72 + 0.012 * Math.sin(c * 1.9 + s) * n.feed], w: n.grip };
    if (l.row === 0 && n.search > 0.01) { const q = c * 1.7 + (s > 0 ? 0 : Math.PI), high = Math.max(0, Math.sin(q)); return { to: [s * (0.3 + 0.09 * Math.cos(q)), -RIDE + 0.055 + 0.17 * high ** 1.5, 0.84 + 0.05 * Math.cos(q)], w: n.search }; }
    return null;
  }
}
