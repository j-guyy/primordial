import { fbm, lerp, smooth } from '../core/noise.ts';
import { TAU, X, add, arms, bump, eye, flank, flow, hinge, keel, leaf, many, mix3, pore, put, rudder, sail, taper, teeth, times, tooth, trunk, unit, web, zAt, type Fish } from './gogo-fish.ts';
import type { Make } from './gogo.ts';
import { both, Kit, type P3 } from './kit.ts';

/** The lobe-finned and ray-finned fish of the Gogo reef. No fossil here keeps its colour, so every colour is ours. */

/**
 * Onychodus jandemarrai. Known: one fish of 47 cm with a head of 10 cm, another of at least 60 cm; an oval body, loosely joined skull bones, thin round overlapping scales, a tail fin almost the same
 * above and below, a long second back fin that reaches along half of it, a large anal fin (Andrews, Long, Ahlberg, Barwick and Campbell, Transactions of the Royal Society of Edinburgh: Earth Sciences 96, 197-307, as told on Wikipedia; we have not read the paper itself), and two whorls of tusks at the
 * front of the lower jaw that fit into pits in the snout. Not preserved whole: the first back fin, the paired fins and the rear edge of the tail, which follow relatives. How far the jaws and tusks turn is our guess.
 */
function onychodus(k: Kit): Kit {
  const ochre: P3 = [0.5, 0.37, 0.17], rust: P3 = [0.33, 0.16, 0.085], dark: P3 = [0.115, 0.085, 0.065], pale: P3 = [0.7, 0.6, 0.42], moss: P3 = [0.3, 0.29, 0.17];
  const f: Fish = {
    top: flow([0, 0.026], [0.03, 0.04], [0.1, 0.061], [0.21, 0.079], [0.4, 0.083], [0.6, 0.069], [0.8, 0.041], [1, 0.004]), bot: flow([0, 0.022], [0.04, 0.034], [0.14, 0.05], [0.23, 0.066], [0.4, 0.078], [0.6, 0.064], [0.8, 0.036], [1, 0.004]), wide: flow([0, 0.034], [0.04, 0.043], [0.12, 0.058], [0.22, 0.064], [0.4, 0.06], [0.6, 0.044], [0.8, 0.022], [1, 0.003]), mid: flow([0, -0.012], [0.17, -0.018], [0.35, -0.004], [1, 0.004]),
    long: 0.955, blunt: 0.04, jaw: 0.172, gill: 0.228, open: 0.86, raise: 0.2, roof: 0.42, rows: 35, round: 16, edge: 0.0024, mesh: 3, sway: (t) => 0.014 + 0.085 * smooth(0.12, 1.1, t) ** 1.35,
    skin: (t, a) => {
      const x = Math.abs(a) * 2; a *= taper(t); const big = fbm(t * 9 + 3, a * 5 + 9, 3, 5), small = fbm(t * 38, a * 24 + 4, 2, 8), sad = Math.sin(t * 25 + 2.4 * fbm(t * 5, a * 4, 2, 40) - 1.2 * x) * 0.5 + 0.5;
      let c = mix3(ochre, moss, 0.75 * smooth(0.4, 0.68, fbm(t * 6, a * 4 + 20, 2, 12))); c = mix3(c, rust, 0.8 * smooth(0.42, 0.68, big)); c = mix3(c, dark, 0.85 * smooth(0.42, 0.85, sad * 0.6 + big * 0.55 - 0.1) * smooth(0.95, 0.55, x)); c = mix3(c, pale, 0.6 * smooth(0.6, 0.74, small));
      return mix3(times(c, lerp(0.62, 1.02, smooth(0, 0.5, x))), mix3(pale, c, 0.2), 0.85 * smooth(0.62, 0.9, x));
    },
    skull: (t, a, c) => { const x = Math.abs(a) * 2, b = a * taper(t), line = Math.max(bump(t - 0.105 - 0.02 * x, 0.0035) * smooth(0.45, 0.4, x), bump(x - 0.33 + 0.5 * (t - 0.1), 0.011) * smooth(0.075, 0.1, t), bump(t - 0.165 + 0.06 * (x - 0.3), 0.0035) * smooth(0.3, 0.33, x) * smooth(0.52, 0.48, x), bump(x - 0.72, 0.01) * smooth(0.04, 0.08, t), bump(x - 0.93, 0.02) * smooth(0.02, 0.06, t)), pit = smooth(0.66, 0.8, fbm(t * 190, b * 95, 1, 31)); return times(c, 1 - 0.5 * line - 0.42 * pit); },
    carve: (t, a) => { const x = Math.abs(a) * 2; return 0.09 * bump(x - 0.33, 0.1) * bump(t - 0.05, 0.03) - 0.045 * bump(t - 0.105 - 0.02 * x, 0.006) * smooth(0.45, 0.35, x) - 0.05 * bump(x - 0.33 + 0.5 * (t - 0.1), 0.02) * smooth(0.075, 0.1, t) + 0.018 * (fbm(t * 60, a * 40, 2, 4) - 0.5); },
  };
  trunk(k, f, 38); eye(k, f, 0.062, 0.165, 0.0125, [0.55, 0.36, 0.1], 0.2, 0.46); teeth(k, f, 15, 0.0085, 0.006); both((s) => { pore(k, f, 0.022, s * 0.115, 0.0022, 0.003, 0.0008); pore(k, f, 0.04, s * 0.155, 0.0026, 0.0019, 0.0005); });
  // The tusks: three on each whorl. With the mouth shut they lie back in the pits of the snout; as it opens the whorl turns them up and forwards.
  const H = hinge(f), y = f.mid(0.018), W: P3 = [0, y - 0.0115, zAt(f, 0.019)];
  both((s) => {
    const x = s * 0.0072, hub: P3 = [x, W[1], W[2]], o = { pivot: H, axis: X, act: f.open, knee: { at: hub, bend: () => 1, act: -1.5 } }, on = (g: number, r: number): P3 => [x + s * r * 0.12, hub[1] + Math.cos(g) * r, hub[2] - Math.sin(g) * r];
    put(k, f, many(k, 14, 6), many(k, 9, 5), (u, v) => { const g = lerp(-1.5, 1.9, u), q = v * TAU, r = 0.0078 * Math.sqrt(Math.max(0.02, 1 - Math.abs(u * 2 - 1) ** 3)); return add(on(g, 0.0062 + Math.cos(q) * r * 0.75), X, Math.sin(q) * r * 0.62); }, { color: (u) => mix3([0.55, 0.28, 0.24], [0.68, 0.48, 0.34], 0.5 + 0.5 * Math.sin(u * 20)), ...o });
    for (const [g, long] of [[-0.62, 0.019], [0.28, 0.0265], [1.12, 0.018]]) tooth(k, f, [on(g, 0.006), on(g + 0.2, 0.006 + long * 0.4), on(g + 0.5, 0.006 + long * 0.75), on(g + 0.95, 0.006 + long * 0.98)], 0.0042, o, 9, 7);
  });
  const fin = (s: number, v: number): P3 => { const b = fbm(s * 5 + 2, v * 3.2, 2, 21), c = mix3(mix3([0.5, 0.36, 0.18], rust, smooth(0.42, 0.55, b)), dark, 0.8 * smooth(0.56, 0.66, b)); return mix3(c, pale, 0.45 * smooth(0.86, 1, v)); };
  sail(k, f, 0.645, 0.86, 1, leaf(0.072, 0.35, 0.8), [0.75, 1.15], 22, fin); sail(k, f, 0.655, 0.83, -1, leaf(0.07, 0.35, 0.75), [0.75, 1.15], 19, fin);
  k.guess(() => {
    sail(k, f, 0.45, 0.545, 1, leaf(0.056, 0.4, 0.6), [0.7, 1.2], 12, fin);
    rudder(k, f, 0.83, 0.085, 0.085, 1.02, 46, fin); // the outline of its rear edge
    arms(k, f, 0.262, 0.335, { long: 0.078, wide: 0.021, thick: 0.0125, rays: 22, reach: 0.074, out: [0.72, -0.42, -0.55], back: [-0.5, -0.12, -0.85], tint: fin, swing: 0.2 });
    arms(k, f, 0.6, 0.4, { long: 0.045, wide: 0.0125, thick: 0.0075, rays: 16, reach: 0.045, out: [0.5, -0.55, -0.67], back: [-0.35, 0.05, -0.93], tint: fin, swing: 0.16, lag: 1.4, cup: 0.05 });
  }); return k;
}

/**
 * Griphognathus whitei. Known: a flattened head with a long, duck-like snout and the lower jaw tucked under it, a body that narrows from front to back, thick overlapping scales, the second back fin opposite the anal fin,
 * which sits close under the body (Campbell and Barwick 2002, museum.wa.gov.au). Pores and nerves of an electric sense filled the snout (overview of 2022, doi.org/10.1144/jgs2021-105). No length has been given in what we read, and the nearly whole body lacks its tail fin:
 * that, the first back fin and the outlines of the paired fins follow other early lungfish. The number and places of the pores drawn here are ours.
 */
function griphognathus(k: Kit): Kit {
  const slate: P3 = [0.3, 0.33, 0.31], sand: P3 = [0.55, 0.47, 0.33], ink: P3 = [0.13, 0.14, 0.14], pale: P3 = [0.78, 0.71, 0.56], O = 0.012;
  const f: Fish = {
    top: flow([0, 0.011], [0.04, 0.015], [0.1, 0.022], [0.16, 0.042], [0.24, 0.063], [0.38, 0.076], [0.6, 0.06], [0.8, 0.032], [1, 0.004]), bot: flow([0, 0.01], [0.04, 0.013], [0.1, 0.019], [0.16, 0.034], [0.25, 0.056], [0.4, 0.07], [0.6, 0.054], [0.8, 0.028], [1, 0.004]), wide: flow([0, 0.026], [0.035, 0.0385], [0.08, 0.036], [0.12, 0.04], [0.18, 0.055], [0.26, 0.061], [0.4, 0.056], [0.6, 0.04], [0.8, 0.02], [1, 0.003]), mid: flow([0, -0.022], [0.06, -0.019], [0.16, -0.02], [0.35, 0], [0.7, 0.004], [1, 0.034]),
    long: 0.95, blunt: 0.03, jaw: 0.163, gill: 0.248, open: 0.42, raise: 0, roof: 0.4, over: O, rows: 30, round: 14, edge: 0.0026, sway: (t) => 0.01 + 0.09 * smooth(0.2, 1.1, t) ** 1.4,
    skin: (t, a) => { const x = Math.abs(a) * 2; a *= taper(t); const net = fbm(t * 20 + 5, a * 12 + 2, 3, 51); let c = mix3(slate, sand, 0.85 * smooth(0.3, 0.62, x + 0.5 * (net - 0.5))); c = mix3(c, ink, 0.7 * smooth(0.52, 0.66, net) * smooth(0.85, 0.5, x)); c = mix3(c, [0.62, 0.53, 0.36], 0.5 * smooth(0.6, 0.72, fbm(t * 46, a * 26, 2, 55)) * smooth(0.2, 0.4, x)); return mix3(times(c, lerp(0.8, 1.04, smooth(0, 0.45, x))), pale, 0.85 * smooth(0.6, 0.85, x)); },
    skull: (t, a, c) => { const x = Math.abs(a) * 2, bone = 0.5 + 0.5 * Math.sin(t * 160 + 3 * Math.sin(a * 40)); return times(c, 1 - 0.05 * bone - 0.45 * Math.max(bump(t - 0.205 - 0.03 * x, 0.004) * smooth(0.6, 0.5, x), bump(x - 0.2, 0.012) * smooth(0.13, 0.16, t), bump(x - 0.4 + 0.6 * (t - 0.17), 0.012) * smooth(0.165, 0.18, t))); },
    carve: (t, a) => { const x = Math.abs(a) * 2; return 0.1 * bump(x - 0.36, 0.12) * bump(t - 0.15, 0.03) - 0.12 * bump(x, 0.18) * bump(t - 0.13, 0.04) - 0.05 * bump(t - 0.205 - 0.03 * x, 0.007) * smooth(0.6, 0.5, x); },
  };
  trunk(k, f, 26); eye(k, f, 0.153, 0.16, 0.0115, [0.5, 0.42, 0.22], 0.1, 0.42);
  both((s) => { for (let i = 0; i < 22; i++) { const row = i % 4, t = 0.007 + 0.006 * i + 0.001 * Math.sin(i * 5), a = 0.028 + row * 0.052 + 0.012 * Math.sin(i * 2.7), r = 0.0011 + 0.0006 * ((i * 5) % 3) / 2; if (t < 0.135) pore(k, f, t, s * a, r, r, 0.0003, [0.09, 0.075, 0.065], 2, 6); } });
  const fin = (s: number, v: number): P3 => { const b = fbm(s * 6 + 1, v * 3, 2, 61); return mix3(mix3([0.42, 0.37, 0.26], [0.17, 0.17, 0.15], 0.8 * smooth(0.45, 0.62, b + 0.12 * v)), pale, 0.35 * smooth(0.88, 1, v)); };
  keel(k, f, 0.67, 1, { long: 0.034, wide: 0.02, thick: 0.007, rays: 14, reach: 0.062, lean: 0.85, tint: fin }); keel(k, f, 0.68, -1, { long: 0.045, wide: 0.017, thick: 0.0075, rays: 14, reach: 0.058, lean: 0.95, fan: [-0.25, 0.9], tint: fin });
  k.guess(() => {
    sail(k, f, 0.47, 0.56, 1, leaf(0.045, 0.4, 0.6), [0.75, 1.2], 9, fin); rudder(k, f, 0.76, 0.05, 0.078, 0.85, 28, fin, 0.015, 0, 0.1);
    arms(k, f, 0.29, 0.345, { long: 0.115, wide: 0.0165, thick: 0.0095, rays: 20, reach: 0.036, out: [0.62, -0.42, -0.62], tint: fin, fan: [-0.75, 1.05] }); arms(k, f, 0.62, 0.4, { long: 0.085, wide: 0.0125, thick: 0.0075, rays: 16, reach: 0.03, out: [0.45, -0.5, -0.74], tint: fin, lag: 1.4, fan: [-0.75, 1.05] });
  }); return k;
}
/**
 * Gogonasus andrewsae, about 30 to 40 cm (Wikipedia). Known: several fairly complete fish, one nearly to the tip of the tail; large, deep breathing holes on top of the head; strong bones in the front fins (doi.org/10.1038/nature05243,
 * doi.org/10.1002/jmor.20078); a shiny coat over skull and scales. The front fins stand as known for their bones, but their outline, like every other fin and the tail, follows Osteolepis and its kin.
 */
function gogonasus(k: Kit): Kit {
  const bronze: P3 = [0.38, 0.27, 0.12], teal: P3 = [0.12, 0.2, 0.19], gold: P3 = [0.68, 0.52, 0.25], pale: P3 = [0.82, 0.74, 0.54];
  const f: Fish = {
    top: flow([0, 0.016], [0.04, 0.032], [0.1, 0.044], [0.2, 0.063], [0.36, 0.074], [0.6, 0.06], [0.82, 0.034], [1, 0.005]), bot: flow([0, 0.016], [0.04, 0.026], [0.14, 0.043], [0.24, 0.06], [0.4, 0.069], [0.6, 0.056], [0.82, 0.03], [1, 0.005]), wide: flow([0, 0.03], [0.04, 0.046], [0.12, 0.062], [0.21, 0.066], [0.4, 0.058], [0.6, 0.043], [0.82, 0.022], [1, 0.003]), mid: flow([0, -0.012], [0.15, -0.014], [0.35, 0], [0.75, 0.004], [1, 0.05]),
    long: 0.96, blunt: 0.04, jaw: 0.152, gill: 0.212, open: 0.6, raise: 0.1, roof: 0.4, rows: 29, round: 12, slant: 0.5, diamond: true, edge: 0.0016, sway: (t) => 0.01 + 0.088 * smooth(0.25, 1.1, t) ** 1.45,
    skin: (t, a) => { const x = Math.abs(a) * 2; a *= taper(t); const n = fbm(t * 12, a * 8 + 7, 3, 71), bar = Math.sin(t * 38 + 3 * n - 1.6 * x) * 0.5 + 0.5; let c = mix3(teal, bronze, smooth(0.12, 0.42, x + 0.3 * (n - 0.5))); c = mix3(c, gold, 0.8 * smooth(0.4, 0.62, x)); c = mix3(c, [0.12, 0.12, 0.09], 0.6 * smooth(0.55, 0.95, bar) * smooth(0.72, 0.45, x) * smooth(0.12, 0.25, t)); return mix3(c, pale, 0.85 * smooth(0.62, 0.86, x)); },
    skull: (t, a, c) => { const x = Math.abs(a) * 2, b = a * taper(t); return times(c, 1 - 0.5 * Math.max(bump(t - 0.098, 0.003) * smooth(0.3, 0.26, x), bump(x - 0.3, 0.01) * smooth(0.1, 0.12, t), bump(t - 0.155 - 0.03 * x, 0.003) * smooth(0.3, 0.33, x) * smooth(0.56, 0.5, x), bump(x, 0.008) * smooth(0.1, 0.105, t), bump(t - 0.178, 0.003) * smooth(0.3, 0.26, x)) - 0.22 * smooth(0.6, 0.75, fbm(t * 230, b * 110, 1, 73))); },
    carve: (t, a) => { const x = Math.abs(a) * 2; return 0.07 * bump(x - 0.34, 0.1) * bump(t - 0.055, 0.025) - 0.03 * bump(t - 0.098, 0.005) * smooth(0.3, 0.26, x); },
  };
  trunk(k, f, 26); eye(k, f, 0.06, 0.158, 0.0125, [0.6, 0.46, 0.16], 0.18, 0.4); teeth(k, f, 9, 0.0072, 0.006);
  both((s) => { pore(k, f, 0.117, s * 0.082, 0.0145, 0.0068, 0.0028, [0.13, 0.055, 0.05], 7, 16); pore(k, f, 0.017, s * 0.14, 0.0018, 0.0018, 0.0006); });
  const fin = (s: number, v: number): P3 => { const b = fbm(s * 5, v * 3, 2, 81); return mix3(mix3([0.52, 0.38, 0.18], [0.16, 0.16, 0.13], 0.75 * smooth(0.45, 0.6, b)), pale, 0.4 * smooth(0.88, 1, v)); };
  arms(k, f, 0.25, 0.33, { long: 0.075, wide: 0.0205, thick: 0.013, rays: 20, reach: 0.062, out: [0.7, -0.45, -0.55], tint: fin, swing: 0.22 });
  k.guess(() => {
    keel(k, f, 0.555, 1, { long: 0.026, wide: 0.014, thick: 0.007, rays: 12, reach: 0.058, lean: 0.8, tint: fin }); keel(k, f, 0.715, 1, { long: 0.028, wide: 0.015, thick: 0.007, rays: 12, reach: 0.062, lean: 0.8, tint: fin }); keel(k, f, 0.7, -1, { long: 0.028, wide: 0.014, thick: 0.007, rays: 12, reach: 0.058, lean: 0.8, tint: fin });
    arms(k, f, 0.55, 0.4, { long: 0.04, wide: 0.013, thick: 0.008, rays: 14, reach: 0.045, out: [0.5, -0.55, -0.67], tint: fin, lag: 1.4 }); rudder(k, f, 0.83, 0.06, 0.115, 1.0, 28, fin, 0.02, 0.1, -0.05);
  }); return k;
}
/**
 * Ngamugawi wirngarri, a coelacanth with a skull just over 2 cm long (doi.org/10.1038/s41467-024-51238-4). Known: the skull, the shoulder and the front of the body, scales like teardrops with spiny ridges, and large sensory pores.
 * The rear of the body, every fin and the tail have not been described: they are borrowed from other Devonian coelacanths. Its blue with pale spots nods to the living ones and is only a guess.
 */
function ngamugawi(k: Kit): Kit {
  const blue: P3 = [0.12, 0.17, 0.25], steel: P3 = [0.25, 0.32, 0.38], cream: P3 = [0.76, 0.74, 0.64], ink: P3 = [0.08, 0.1, 0.15];
  const f: Fish = {
    top: flow([0, 0.022], [0.04, 0.042], [0.11, 0.066], [0.22, 0.093], [0.38, 0.1], [0.6, 0.074], [0.8, 0.043], [1, 0.006]), bot: flow([0, 0.018], [0.04, 0.032], [0.13, 0.056], [0.24, 0.078], [0.4, 0.09], [0.6, 0.068], [0.8, 0.04], [1, 0.006]), wide: flow([0, 0.026], [0.04, 0.041], [0.13, 0.059], [0.23, 0.066], [0.4, 0.06], [0.6, 0.043], [0.8, 0.023], [1, 0.004]), mid: flow([0, -0.014], [0.14, -0.022], [0.38, 0], [1, 0.002]),
    long: 0.93, blunt: 0.045, jaw: 0.138, gill: 0.232, open: 0.5, raise: 0.14, roof: 0.4, rows: 26, round: 14, edge: 0.0026, sway: (t) => 0.008 + 0.08 * smooth(0.35, 1.1, t) ** 1.5,
    skin: (t, a) => { const x = Math.abs(a) * 2; a *= taper(t); const n = fbm(t * 14, a * 9 + 3, 3, 91), spot = fbm(t * 26 + 8, a * 17 + 1, 2, 93); let c = mix3(blue, steel, smooth(0.15, 0.6, x + 0.5 * (n - 0.5))); c = mix3(c, ink, 0.6 * smooth(0.52, 0.66, n)); c = mix3(c, cream, 0.85 * smooth(0.61, 0.68, spot)); return mix3(c, [0.5, 0.54, 0.54], 0.7 * smooth(0.7, 0.92, x)); },
    skull: (t, a, c) => { const x = Math.abs(a) * 2; return times(c, 1 - 0.45 * Math.max(bump(t - 0.108, 0.0035) * smooth(0.36, 0.3, x), bump(x - 0.34 + 0.3 * (t - 0.12), 0.01) * smooth(0.09, 0.11, t), bump(t - 0.165 + 0.05 * x, 0.0035) * smooth(0.34, 0.37, x)) - 0.12 * Math.abs(Math.sin(t * 260 + Math.sin(a * 60) * 2))); },
    carve: (t, a) => { const x = Math.abs(a) * 2; return -0.045 * bump(t - 0.108, 0.006) * smooth(0.36, 0.3, x) - 0.03 * bump(t - 0.165 + 0.05 * x, 0.006) * smooth(0.34, 0.37, x); },
  };
  trunk(k, f, 25); eye(k, f, 0.077, 0.16, 0.0172, [0.42, 0.5, 0.36], 0.12, 0.45); teeth(k, f, 9, 0.0055, 0.008);
  both((s) => { for (const [t, a] of [[0.02, 0.07], [0.034, 0.1], [0.052, 0.095], [0.075, 0.085], [0.1, 0.09], [0.128, 0.12], [0.15, 0.15], [0.03, 0.17], [0.05, 0.215], [0.08, 0.228], [0.108, 0.215], [0.13, 0.19]]) pore(k, f, t, s * a, 0.0026, 0.002, 0.0006, [0.09, 0.08, 0.085], 2, 6); });
  const fin = (s: number, v: number): P3 => mix3(mix3([0.2, 0.25, 0.31], ink, 0.6 * smooth(0.45, 0.62, fbm(s * 6, v * 3, 2, 95))), cream, 0.45 * smooth(0.62, 0.7, fbm(s * 9 + 4, v * 4, 2, 97)) + 0.25 * smooth(0.9, 1, v));
  k.guess(() => {
    sail(k, f, 0.4, 0.5, 1, leaf(0.1, 0.35, 0.5), [0.35, 1.15], 10, fin); keel(k, f, 0.645, 1, { long: 0.05, wide: 0.018, thick: 0.009, rays: 15, reach: 0.058, lean: 0.75, fan: [-0.55, 1.2], tint: fin }); keel(k, f, 0.68, -1, { long: 0.05, wide: 0.018, thick: 0.009, rays: 15, reach: 0.056, lean: 0.8, fan: [-0.55, 1.2], tint: fin });
    arms(k, f, 0.28, 0.32, { long: 0.075, wide: 0.0185, thick: 0.012, rays: 18, reach: 0.06, out: [0.75, -0.35, -0.55], tint: fin, fan: [-0.55, 1.15], swing: 0.24 }); arms(k, f, 0.53, 0.42, { long: 0.055, wide: 0.0155, thick: 0.0095, rays: 14, reach: 0.05, out: [0.45, -0.6, -0.65], tint: fin, fan: [-0.55, 1.15], lag: 1.6 });
    rudder(k, f, 0.8, 0.1, 0.1, 1.0, 30, fin, 0.055, 0.45);
  }); return k;
}
/**
 * Moythomasia durgaringa, about 9 cm (Wikipedia, for the genus). Known from many superb fossils with heavy, enamel-like scales in slanted rows (doi.org/10.1002/jmor.70120), large eyes far forward, a long jaw, one fin on the back and
 * an uneven tail. The exact outlines of its fins, and that it kept in schools, are our reading. It is drawn by the hundred, so it stays light.
 */
function moythomasia(k: Kit): Kit {
  const back: P3 = [0.16, 0.2, 0.15], gold: P3 = [0.74, 0.6, 0.31], silver: P3 = [0.84, 0.82, 0.7], bar: P3 = [0.2, 0.17, 0.1];
  const f: Fish = {
    top: flow([0, 0.026], [0.04, 0.046], [0.12, 0.062], [0.25, 0.076], [0.42, 0.078], [0.65, 0.054], [0.82, 0.03], [1, 0.004]), bot: flow([0, 0.018], [0.04, 0.03], [0.14, 0.047], [0.25, 0.06], [0.42, 0.065], [0.65, 0.046], [0.82, 0.026], [1, 0.004]), wide: flow([0, 0.022], [0.04, 0.035], [0.14, 0.047], [0.3, 0.052], [0.5, 0.043], [0.8, 0.017], [1, 0.003]), mid: flow([0, -0.012], [0.16, -0.022], [0.38, -0.002], [0.78, 0.004], [1, 0.105]),
    long: 0.985, blunt: 0.045, jaw: 0.15, gill: 0.2, open: 0.62, raise: 0.05, roof: 0.4, rows: 32, round: 12, slant: 0.5, diamond: true, edge: 0.0017, sway: (t) => 0.006 + 0.085 * smooth(0.32, 1.1, t) ** 1.5,
    skin: (t, a) => { const x = Math.abs(a) * 2; let c = mix3(back, gold, smooth(0.2, 0.46, x)); c = mix3(c, silver, smooth(0.45, 0.72, x)); return mix3(c, bar, 0.65 * bump(x - 0.33 - 0.015 * Math.sin(t * 60), 0.07) * smooth(0.03, 0.12, t) + 0.25 * smooth(0.6, 0.75, fbm(t * 30, a * 18, 2, 101)) * smooth(0.5, 0.2, x)); },
    skull: (t, a, c) => { const x = Math.abs(a) * 2; return times(c, 1 - 0.4 * Math.max(bump(t - 0.15 + 0.06 * (x - 0.3), 0.004) * smooth(0.3, 0.34, x), bump(x - 0.31, 0.014) * smooth(0.08, 0.1, t))); },
  };
  trunk(k, f, 24); eye(k, f, 0.064, 0.158, 0.0172, [0.78, 0.66, 0.34], 0.1, 0.5); teeth(k, f, 6, 0.004, 0.01);
  const fin = (_: number, v: number): P3 => mix3([0.6, 0.5, 0.28], [0.82, 0.76, 0.56], v);
  sail(k, f, 0.6, 0.73, 1, leaf(0.095, 0.3, 0.3), [0.65, 1.1], 14, fin); sail(k, f, 0.63, 0.78, -1, leaf(0.09, 0.3, 0.28), [0.6, 1.1], 14, fin);
  both((s) => { for (const [t, a, long, wide, rays, lag] of [[0.225, 0.36, 0.1, 0.028, 9, 0], [0.47, 0.42, 0.055, 0.045, 8, 1.5]]) { const p = flank(f, t, s * a), at: P3 = [p[0] * 0.88, p[1], p[2]]; web(k, f, { rays, rows: 4, tint: fin, across: [s * 0.4, 0.9, 0], root: (q) => add(at, [-s * 0.004 * q, 0.003 * q, -wide * q]), way: (q) => unit([s * lerp(0.72, 0.35, q), -0.45, -lerp(0.62, 1, q)]), reach: (q) => long * lerp(1, 0.35, q ** 0.8), o: { pivot: at, axis: [0.3, s, 0], swing: 0.16, lag: lag + (s > 0 ? 0 : 0.5) } }); } });
  // The body runs on into the upper lobe of the tail; most of the fin hangs below it.
  web(k, f, { rays: 26, rows: 5, tint: fin, root: (s) => { const t = lerp(0.835, 1, s ** 0.9); return [0, f.mid(t) - f.bot(t) * 0.85, zAt(f, t)]; }, way: (s) => { const g = lerp(-0.92, 0.42, s ** 0.8); return [0, Math.sin(g), -Math.cos(g)]; }, reach: (s) => 0.03 + 0.125 * bump(s - 0.13, 0.17) * smooth(-0.04, 0.12, s) + 0.02 * smooth(0.5, 1, s) }); return k;
}

export const lobefins: Record<string, Make> = {
  onychodus: { build: onychodus, habit: { wave: 6.2, roughness: 0.4, coat: 0.55, grain: 0.35 }, beat: 3 },
  griphognathus: { build: griphognathus, habit: { wave: 5.4, roughness: 0.46, coat: 0.45, grain: 0.35 }, beat: 2.6 },
  gogonasus: { build: gogonasus, habit: { wave: 5, roughness: 0.28, coat: 0.85, grain: 0.25 }, beat: 3.6 },
  ngamugawi: { build: ngamugawi, habit: { wave: 4.4, roughness: 0.38, coat: 0.6, grain: 0.3 }, beat: 3.6 },
  moythomasia: { build: moythomasia, habit: { wave: 4.8, roughness: 0.22, coat: 0.95, grain: 0.2 }, beat: 5 },
};
