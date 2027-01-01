import { fbm, lerp, smooth } from '../core/noise.ts';
import { coat, crescent, slits, twoTone } from './bear-gulch.ts';
import { fins, fork } from './gogo-armoured.ts';
import { add, arms, bump, eye, flow, hinge, keel, leaf, many, matt, mix3, put, rudder, sail, taper, TAU, teeth, times, tip, trunk, X, zAt, type Fish, type Web } from './gogo-fish.ts';
import { squid } from './gogo-shells.ts';
import type { Make } from './gogo.ts';
import { both, Flock, Kit, type P3, type Part } from './kit.ts';

/**
 * The animals of a sponge reef in South China, about 252 million years ago, in the last clear sea before the end of the Permian. What is known, borrowed or guessed stands beside each. No colour is
 * known for any of them, so every colour is ours.
 */
const ENAMEL: P3 = [0.93, 0.89, 0.78], ROOT: P3 = [0.5, 0.4, 0.3], SPINE: P3 = [0.5, 0.45, 0.37];

/**
 * Sinohelicoprion, "the cutter". Known: only teeth, from Changxing and its neighbours: a curved row of them, each edge cut like a saw. Everything else is borrowed from relatives whose bodies are known, such as
 * Fadenia and Caseodus: a body built like a tuna's, a tail with two lobes of nearly the same size, one large back fin without a spine, and no fins on the belly (en.wikipedia.org/wiki/Helicoprion). Whether the row
 * stood in the lower or the upper jaw is not certain (doi.org/10.1002/ar.24046); we put it in the lower one. `act` opens the jaws.
 */
function sinohelicoprion(k: Kit): Kit {
  const g = slits(0.2, 0.25), f: Fish = {
    top: flow([0, 0.011], [0.03, 0.026], [0.08, 0.046], [0.18, 0.073], [0.32, 0.087], [0.5, 0.074], [0.7, 0.041], [0.88, 0.016], [1, 0.009]), bot: flow([0, 0.009], [0.03, 0.02], [0.09, 0.041], [0.2, 0.067], [0.34, 0.08], [0.52, 0.066], [0.72, 0.034], [0.89, 0.014], [1, 0.008]),
    wide: flow([0, 0.011], [0.03, 0.022], [0.08, 0.038], [0.18, 0.057], [0.32, 0.066], [0.5, 0.054], [0.72, 0.027], [0.88, 0.0145], [1, 0.007]), mid: flow([0, -0.006], [0.12, -0.012], [0.32, 0], [0.7, 0.002], [1, 0.006]),
    long: 0.86, blunt: 0.035, jaw: 0.108, gill: 0.196, open: 0.6, raise: 0.13, roof: 0.44, over: 0.026, rows: 52, round: 20, edge: 0, bare: true, sleek: true, sway: (t) => 0.003 + 0.075 * smooth(0.35, 1.12, t) ** 1.9,
    skin: coat({ back: [0.07, 0.14, 0.25], side: [0.36, 0.49, 0.58], belly: [0.93, 0.93, 0.9], mark: [0.05, 0.1, 0.19], pattern: (t, x, a) => 0.9 * smooth(0.1, 0.62, Math.sin(t * 64 - Math.abs(a) * 34 + 1.6 * fbm(t * 9, a * 6, 2, 7))) * smooth(0.54, 0.3, x) * smooth(0.2, 0.3, t) * smooth(0.98, 0.86, t) }, g), carve: (t, a) => -0.05 * g(t, Math.abs(a) * 2),
  };
  // The root of the tail is as dark as the tail itself.
  { const own = f.skin; f.skin = (t, a) => { const c = own(t, a); return t < 0.82 ? c : Object.assign([...c], mix3(c as unknown as P3, [0.1, 0.18, 0.29], smooth(0.82, 0.95, t))) as typeof c; }; }
  trunk(k, f, 40); eye(k, f, 0.083, 0.19, 0.0112, [0.34, 0.36, 0.3], 0.1, 0.52);
  const fin = twoTone([0.1, 0.18, 0.29], [0.3, 0.42, 0.52]); sail(k, f, 0.33, 0.52, 1, leaf(0.175, 0.26, 0.2), [0.42, 1.18], 28, fin); fins(k, f, 0.275, 0.38, { long: 0.19, wide: 0.07, rays: 26, tint: fin, droop: 0.34, rear: 0.28, swing: 0.1 }); crescent(k, f, 0.93, 0.215, 0.2, 0.026, 38, fin);
  // A flat ridge on each side of the root of the tail, as all lasting fast swimmers have.
  both((s) => put(k, f, many(k, 12, 6), 5, (u, v) => { const t = lerp(0.84, 0.99, u), h = 0.011 * Math.sin(u * Math.PI); return [s * (f.wide(t) * 0.95 + h * Math.sin(v * Math.PI)), f.mid(t) + (v - 0.5) * 0.007, zAt(f, t)]; }, { color: [0.09, 0.15, 0.24] }));
  // The cutter: an arc of teeth on edge along the middle of the lower jaw. The newest and largest stand at the back, and older ones are pushed forwards and down over the chin.
  const H = hinge(f), zc = zAt(f, 0.072), yc = f.mid(0.066) - 0.013, R = 0.026, n = k.detail >= 0.6 ? 13 : 7, o: Partial<Part> = { pivot: H, axis: X, act: f.open }, at = (q: number, r: number): [number, number] => [yc + Math.sin(q) * r, zc + Math.cos(q) * r];
  k.surface(many(k, 26, 10), many(k, 9, 6), (u, v) => { const q = lerp(2.5, -0.3, u), a = v * TAU, r = R * lerp(0.9, 0.72, u), [y, z] = at(q, r + Math.cos(a) * 0.006); return [Math.sin(a) * 0.0055, y, z]; }, { color: (u) => mix3(ROOT, [0.4, 0.2, 0.17], 0.5 + 0.3 * Math.sin(u * 60)), ...o });
  for (let i = 0; i < n; i++) { const e = i / (n - 1), q = lerp(2.3, -0.2, e), size = lerp(1.18, 0.5, e ** 1.3) * (13 / n) ** 0.5, half = 0.13 * size, h = 0.021 * size, r0 = R * lerp(0.92, 0.74, e) + 0.003;
    k.surface(many(k, 12, 5), many(k, 14, 8), (u, v) => { const a = v * TAU, w = Math.cos(a), saw = 1 + 0.14 * Math.sin(u * 30) * smooth(0.5, 0.95, Math.abs(w)) * (1 - u), L = half * (1 - u ** 1.15) * saw, [y, z] = at(q + w * L + 0.1 * u * u, r0 + u * h); return [Math.sin(a) * 0.0042 * size * (1 - u * 0.85) * Math.sqrt(Math.max(0.05, 1 - w * w * 0.9)), y, z]; }, { color: (u, v) => mix3(mix3(ROOT, ENAMEL, smooth(0.02, 0.22, u)), [0.72, 0.64, 0.5], 0.4 * smooth(0.6, 1, Math.abs(Math.cos(v * TAU)))), ...o }); }
  // Small flat teeth along the sides held what the cutter cut.
  if (k.detail >= 0.6) both((s) => { for (let i = 0; i < 9; i++) { const t = lerp(0.04, 0.104, i / 8), x = s * f.wide(t) * tip(f, t) * 0.86; for (const low of [0, 1]) k.ball([x, f.mid(t) + (low ? 0.001 : -0.002), zAt(f, t)], [0.003, 0.0026, 0.0038], { color: ENAMEL, pivot: H, axis: X, act: low ? f.open : -f.raise }, 5, 6); } });
  return k;
}

/**
 * A large shark with fin spines. Known from South China near this time: teeth and spines of ctenacanth-like sharks. Its body follows whole fossils of older relatives: two back fins, each behind a ribbed spine, and a
 * tail with a longer upper lobe. That such a one hunted here, and its size, is our guess.
 */
function ctenacanth(k: Kit): Kit {
  const g = slits(0.17, 0.226), f: Fish = {
    top: flow([0, 0.022], [0.03, 0.042], [0.09, 0.06], [0.2, 0.079], [0.32, 0.085], [0.52, 0.066], [0.72, 0.038], [0.88, 0.02], [1, 0.006]), bot: flow([0, 0.016], [0.03, 0.03], [0.1, 0.052], [0.22, 0.072], [0.36, 0.076], [0.54, 0.056], [0.74, 0.03], [0.88, 0.016], [1, 0.005]),
    wide: flow([0, 0.03], [0.03, 0.052], [0.09, 0.07], [0.19, 0.078], [0.32, 0.072], [0.52, 0.049], [0.74, 0.025], [0.9, 0.012], [1, 0.004]), mid: flow([0, -0.014], [0.1, -0.014], [0.3, 0], [0.74, 0.006], [0.88, 0.022], [1, 0.07]),
    long: 0.97, blunt: 0.045, jaw: 0.14, gill: 0.236, open: 0.66, raise: 0.14, roof: 0.42, over: 0.014, rows: 52, round: 20, edge: 0, bare: true, sleek: true, sway: (t) => 0.006 + 0.09 * smooth(0.25, 1.1, t) ** 1.6,
    skin: coat({ back: [0.2, 0.16, 0.12], side: [0.45, 0.38, 0.28], belly: [0.88, 0.84, 0.74], mark: [0.11, 0.085, 0.07], pattern: (t, x) => 0.85 * smooth(0.25, 0.7, Math.sin(t * 38 + 0.8 + 1.1 * Math.sin(x * 4))) * smooth(0.66, 0.36, x) * smooth(0.16, 0.26, t) }, g), carve: (t, a) => -0.05 * g(t, Math.abs(a) * 2),
  };
  trunk(k, f, 38); eye(k, f, 0.08, 0.17, 0.0125, [0.7, 0.62, 0.3], 0.12, 0.45); teeth(k, f, 14, 0.011, 0.01);
  const fin = twoTone([0.2, 0.16, 0.12], [0.5, 0.42, 0.3]); for (const [a, b, h] of [[0.285, 0.42, 0.13], [0.6, 0.71, 0.1]]) { sail(k, f, a, b, 1, leaf(h, 0.24, 0.3), [0.5, 1.15], 18, fin); const z = zAt(f, a - 0.008), y = f.mid(a) + f.top(a), p: P3 = [0, y - 0.016, z + 0.006]; k.tube([p, add(p, [0, h * 0.5, -h * 0.28]), add(p, [0, h * 1.04, -h * 0.74])], (t) => 0.0085 * (1.05 - t) * (1 + 0.1 * Math.sin(t * 50)), { color: (t, v) => mix3(mix3(SPINE, ENAMEL, 0.4 * t), [0.25, 0.2, 0.16], 0.4 * Math.abs(Math.sin(v * 22))), side: f.sway(a) }, 12, 9, 0.7); }
  fins(k, f, 0.25, 0.38, { long: 0.185, wide: 0.09, rays: 26, tint: fin, droop: 0.34, rear: 0.45, swing: 0.13 }); fins(k, f, 0.54, 0.43, { long: 0.085, wide: 0.055, rays: 14, tint: fin, droop: 0.6, rear: 0.5, swing: 0.1, lag: 1.6 }); sail(k, f, 0.73, 0.8, -1, leaf(0.055, 0.35, 0.4), [0.6, 1.1], 10, fin); fork(k, f, 0.83, 0.15, 34, fin, 0.03); return k;
}

/** Changxingia, a coelacanth named after Changxing, known since 1981. Its outline follows that description at second hand and its living relative; about 40 cm is our guess. The white flecks are borrowed from the living one. */
function changxingia(k: Kit): Kit {
  const deep: P3 = [0.13, 0.17, 0.3], side: P3 = [0.3, 0.36, 0.5], pale: P3 = [0.9, 0.88, 0.82], f: Fish = {
    top: flow([0, 0.03], [0.04, 0.056], [0.12, 0.085], [0.28, 0.115], [0.48, 0.108], [0.7, 0.068], [0.88, 0.034], [1, 0.006]), bot: flow([0, 0.018], [0.04, 0.036], [0.13, 0.066], [0.28, 0.096], [0.48, 0.09], [0.7, 0.054], [0.88, 0.028], [1, 0.005]), wide: flow([0, 0.026], [0.05, 0.05], [0.14, 0.068], [0.3, 0.07], [0.5, 0.054], [0.75, 0.028], [1, 0.004]), mid: flow([0, -0.022], [0.16, -0.018], [0.45, 0], [1, 0.002]),
    long: 0.97, blunt: 0.04, jaw: 0.12, gill: 0.255, open: 0.5, raise: 0.14, roof: 0.38, rows: 30, round: 17, edge: 0.0034, sway: (t) => 0.003 + 0.055 * smooth(0.45, 1.1, t) ** 1.6,
    skin: (t, a) => { const x = Math.abs(a) * 2, n = fbm(t * 14, a * 9 * taper(t), 3, 51); let c = mix3(mix3(deep, side, smooth(0.12, 0.6, x + 0.3 * (n - 0.5))), pale, 0.5 * smooth(0.72, 1, x)); c = mix3(c, pale, 0.5 * smooth(0.55, 0.85, fbm(t * 44 + 3, a * 33, 2, 29))); return matt(times(c, 0.84 + 0.32 * n)); },
    skull: (t, a, c) => times(c, 1 - 0.45 * Math.max(bump(t - 0.15 - 0.06 * Math.abs(a), 0.005), bump(Math.abs(a) * 2 - 0.4, 0.013) * smooth(0.06, 0.1, t))), carve: (t, a) => -0.04 * bump(t - 0.15 - 0.06 * Math.abs(a), 0.007),
  };
  trunk(k, f, 28); eye(k, f, 0.086, 0.18, 0.018, [0.5, 0.72, 0.55], 0.1, 0.45); const fin: Web['tint'] = (s, v) => mix3(mix3([0.15, 0.19, 0.32], [0.45, 0.5, 0.6], smooth(0.3, 0.95, v)), deep, 0.3 * smooth(0.4, 0.8, Math.sin(s * 38)));
  sail(k, f, 0.31, 0.39, 1, leaf(0.13, 0.35, 0.5), [0.3, 1.0], 9, fin); keel(k, f, 0.57, 1, { long: 0.06, wide: 0.02, thick: 0.012, rays: 16, reach: 0.075, lean: 0.7, fan: [-0.5, 1.2], tint: fin }); keel(k, f, 0.64, -1, { long: 0.055, wide: 0.019, thick: 0.011, rays: 15, reach: 0.07, lean: 0.8, fan: [-0.5, 1.2], tint: fin });
  arms(k, f, 0.27, 0.35, { long: 0.075, wide: 0.022, thick: 0.013, rays: 18, reach: 0.078, out: [0.75, -0.35, -0.6], tint: fin, fan: [-0.55, 1.15], swing: 0.4 }); arms(k, f, 0.48, 0.44, { long: 0.055, wide: 0.018, thick: 0.011, rays: 14, reach: 0.06, out: [0.5, -0.65, -0.6], tint: fin, fan: [-0.55, 1.15], swing: 0.3, lag: 3.1 }); rudder(k, f, 0.73, 0.13, 0.13, 1.0, 44, fin, 0.07, 0.3); return k;
}

/** Sinoplatysomus, a ray-finned fish with a tall, flat body, named from Meishan. Long fins above and below and a forked tail are usual in its family. Its silver, and the bars across it, are ours. */
function sinoplatysomus(k: Kit): Kit {
  const f: Fish = {
    top: flow([0, 0.03], [0.04, 0.07], [0.14, 0.15], [0.34, 0.255], [0.5, 0.235], [0.72, 0.115], [0.88, 0.042], [1, 0.006]), bot: flow([0, 0.02], [0.05, 0.05], [0.16, 0.115], [0.36, 0.2], [0.52, 0.19], [0.73, 0.09], [0.88, 0.034], [1, 0.005]), wide: flow([0, 0.018], [0.05, 0.034], [0.16, 0.054], [0.34, 0.058], [0.55, 0.042], [0.8, 0.018], [1, 0.003]), mid: flow([0, -0.07], [0.2, -0.045], [0.5, 0], [0.86, 0.01], [1, 0.045]),
    long: 0.88, blunt: 0.035, jaw: 0.085, gill: 0.24, open: 0.4, raise: 0.08, roof: 0.35, rows: 26, round: 22, edge: 0.0018, diamond: true, sway: (t) => 0.003 + 0.07 * smooth(0.45, 1.1, t) ** 1.6,
    skin: (t, a) => { const x = Math.abs(a) * 2, n = fbm(t * 14, a * 9, 2, 33), bar = smooth(0.15, 0.55, Math.sin(t * 20 + 0.4)) * smooth(0.95, 0.7, x); return matt(times(mix3(mix3(mix3([0.25, 0.3, 0.27], [0.9, 0.84, 0.55], smooth(0.1, 0.4, x + 0.2 * (n - 0.5))), [0.95, 0.94, 0.88], smooth(0.55, 0.9, x)), [0.2, 0.22, 0.26], 0.72 * bar), 0.86 + 0.28 * n)); }, skull: (t, a, c) => mix3(c, [0.75, 0.55, 0.2], 0.35),
  };
  trunk(k, f, 20); eye(k, f, 0.1, 0.17, 0.026, [0.9, 0.72, 0.3], 0.1, 0.5); const fin = twoTone([0.72, 0.56, 0.24], [0.95, 0.8, 0.4]); sail(k, f, 0.42, 0.86, 1, leaf(0.13, 0.14, 0.25), [0.4, 1.15], 34, fin); sail(k, f, 0.46, 0.86, -1, leaf(0.11, 0.14, 0.25), [0.4, 1.15], 30, fin);
  fins(k, f, 0.27, 0.34, { long: 0.12, wide: 0.035, rays: 12, tint: fin, droop: 0.4, rear: 0.45, swing: 0.5 }); fork(k, f, 0.86, 0.19, 24, fin, 0.03); return k;
}

const SEA: P3 = [0.13, 0.06, 0.05];
interface Coiled { /** How much wider the coil gets in one turn, and how many turns. */ grow: number; turns: number; /** Middle line, half height and half width of a turn, as shares of the radius there. */ line: number; tall: number; wide: number; ribs?: number; keel?: number; paint: (th: number, q: number, rib: number) => P3; arms: number; skin: P3; light: P3; hood?: P3; face: [number, number] }
/** A shell rolled up in one plane, its opening towards +z and a little down, with an animal that looks out. */
function coiled(k: Kit, o: Coiled): Kit {
  const R0 = 0.4, A0 = -0.95, C: P3 = [0, 0.03, -0.12], LAST = TAU * o.turns, r = (th: number) => R0 * Math.pow(o.grow, -th / TAU), turns = many(k, 54 * o.turns, 30), N: P3 = [0, Math.sin(A0), Math.cos(A0)], T: P3 = [0, Math.cos(A0), -Math.sin(A0)];
  // `q` runs round the tube: 0 on the outer edge, 0.5 on the inner. Ribs swell towards the edge into low knobs, and stop before it.
  const rib = (th: number, q: number): number => { if (!o.ribs) return 0; const c = Math.cos(q * TAU), w = 0.5 + 0.5 * Math.cos(th * o.ribs + 0.5 * c); return w ** 2.2 * smooth(-0.75, 0.1, c) * smooth(0.97, 0.7, c) * (1 + 0.9 * bump(c - 0.55, 0.22)); };
  k.surface(turns, many(k, 26, 12), (u, v) => { const th = u * LAST, R = r(th), c = Math.cos(v * TAU), s = Math.sin(v * TAU), b = 0.05 * rib(th, v) * smooth(0, 0.12, th), edge = (o.keel ?? 0) * bump(s, 0.16) * (c > 0 ? 1 : 0), lip = 1 + 0.03 * bump(th, 0.05), a = A0 - th + 0.05 * (1 - c), d = o.line + c * o.tall * lip * (1 + b * 0.5) + edge; return [Math.sign(s) * Math.abs(s) ** 0.85 * o.wide * R * (1 + b * 2.4) * lip, C[1] + Math.sin(a) * R * d, C[2] + Math.cos(a) * R * d]; },
    { color: (u, v) => { const th = u * LAST; return mix3(mix3(o.paint(th, v, rib(th, v)), SEA, 0.5 * bump(Math.cos(v * TAU) + 1, 0.22)), SEA, 0.7 * bump(th, 0.03)); }, thin: 0.03 });
  const at = add(add(C, N, R0 * o.line), T, 0.02), [x, n] = o.face; if (o.arms) k.guess(() => squid(k, at, T, N, { x, n }, o.arms, o.hood ? 0.22 : 0.34, o.skin, o.light, SEA, 0.3));
  // The leathery hood with which a living nautilus shuts its door. It lies over the head, on the side of the earlier turns.
  if (o.hood) k.guess(() => k.surface(many(k, 12, 6), many(k, 16, 8), (u, v) => { const a = (v - 0.5) * 2.5, t = lerp(-0.05, 0.16, u), w = 1 - 0.45 * u ** 2, p = add(add(at, N, -Math.cos(a) * n * 1.28 * w), T, t); return [Math.sin(a) * x * 1.28 * w, p[1], p[2]]; }, { color: (u, v) => mix3(o.hood!, [0.92, 0.82, 0.66], 0.7 * smooth(0.62, 0.7, fbm(u * 7, v * 9, 1, 3))), thin: 0.1 })); return k;
}
/**
 * Pseudotirolites, one of the last ammonoids of the Permian. Known: a flat coil whose older turns stay in view, strong ribs with knobs, and a low keel on its outer edge; it lived beside nautiloids in the sea of South China.
 * How large it grew is our guess, and the soft body with its ten arms is borrowed from living squid.
 */
const pseudotirolites = (k: Kit, arms = 10): Kit => coiled(k, { grow: 1.95, turns: 3.3, line: 0.76, tall: 0.245, wide: 0.2, ribs: 15, keel: 0.03, arms, skin: [0.84, 0.35, 0.24], light: [1, 0.78, 0.58], face: [0.07, 0.085],
  paint: (th, v, rib) => { const c = Math.cos(v * TAU), n = fbm(th * 3, v * 7, 2, 61); return mix3(mix3(mix3([0.92, 0.5, 0.2], [0.44, 0.14, 0.07], 0.85 * smooth(0.35, 0.75, n + 0.25 * c)), [1, 0.93, 0.74], 0.85 * rib), [0.3, 0.12, 0.07], 0.55 * bump(c - 1, 0.12)); } });
/** A coiled nautiloid after Liroceras and its neighbours: a smooth, swollen shell. The stripes and the hood over its door are borrowed from the living nautilus. */
const nautilid = (k: Kit): Kit => coiled(k, { grow: 2.9, turns: 1.5, line: 0.64, tall: 0.36, wide: 0.36, arms: 14, skin: [0.72, 0.5, 0.34], light: [0.96, 0.85, 0.68], hood: [0.5, 0.2, 0.1], face: [0.125, 0.12],
  paint: (th, v) => { const c = Math.cos(v * TAU), s = Math.sin(th * 10 + 1.5 * c + 1.1 * Math.sin(th * 3)); return mix3(mix3([0.93, 0.84, 0.68], [0.7, 0.5, 0.33], 0.7 * smooth(-0.2, 1, c)), [0.55, 0.2, 0.1], 0.9 * smooth(0.1, 0.5, s) * smooth(-0.9, -0.2, c) * smooth(0.1, 0.5, th)); } });

const hide = { roughness: 0.27, coat: 0.85, grain: 0.35 }, shell = { wave: 0, roughness: 0.3, coat: 0.6 };
export const REEF_FOLK: Record<string, Make> = {
  sinohelicoprion: { build: sinohelicoprion, habit: { wave: 4.4, ...hide }, beat: 4 }, ctenacanth: { build: ctenacanth, habit: { wave: 4.6, ...hide, roughness: 0.42 }, beat: 3 }, changxingia: { build: changxingia, habit: { wave: 4, ...hide, roughness: 0.4 }, beat: 2.4 },
  sinoplatysomus: { build: sinoplatysomus, habit: { wave: 5, roughness: 0.26, coat: 0.8, grain: 0.2 }, beat: 6 }, pseudotirolites: { build: (k) => pseudotirolites(k), habit: shell, beat: 1.6, pitch: 0 }, nautilid: { build: nautilid, habit: { ...shell, roughness: 0.22 }, beat: 1.4, pitch: 0 },
};
export const reefFlock = (id: string, count: number, detail = 1): Flock => { const m = REEF_FOLK[id]; return new Flock(count, m.build(new Kit(detail)), m.habit); };

/** Shells of Pseudotirolites with nobody left in them. */
export const emptyShells = (count: number, detail = 1): Flock => new Flock(count, pseudotirolites(new Kit(detail), 0), shell);
