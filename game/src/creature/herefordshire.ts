import { clamp, lerp, smooth } from '../core/noise.ts';
import { both, Flock, Kit, type Habit, type P3, type Part } from './kit.ts';

/**
 * The animals of the Silurian ash of Herefordshire that Pauline would meet, each one unit long with its head towards +z unless it says otherwise.
 * What is known of each body, where that comes from and what is made up is in data/herefordshire.ts. No colour is known: all of them are ours.
 * This level is not built yet, and nothing in the game loads this file. See them with `node tools/models.cjs sheet.png period=herefordshire`.
 */
export const X: P3 = [1, 0, 0], Y: P3 = [0, 1, 0], Z: P3 = [0, 0, 1], TAU = Math.PI * 2;
export const mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const add = (a: P3, b: P3, k = 1): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], EYE: P3 = [0.028, 0.02, 0.03];
export const cut = (k: Kit, n: number, least = 5) => Math.max(least, Math.round(n * Math.max(0.5, k.detail)));
export const point = (r: number, tip = 0.15) => (t: number) => r * lerp(1, tip, t);
export const bump = (d: number, w: number) => Math.exp(-((d / w) ** 2));
/** An outline through a few points: share of the way along, and the size there. */
export const line = (...p: [number, number][]) => (t: number): number => { for (let i = 1; i < p.length; i++) if (t <= p[i][0] || i === p.length - 1) { const u = clamp((t - p[i - 1][0]) / (p[i][0] - p[i - 1][0])); return lerp(p[i - 1][1], p[i][1], u * u * (3 - 2 * u)); } return 0; };
/** How far below its middle the feet of each walking animal are, as a share of its length: put its middle this high above the mud. */
export const STAND = { haliestes: 0.6, aquilonifer: 0.155, sollasina: 0.3, offacolus: 0.21, tanazios: 0.084, kenostrychus: 0.046 };
/** Drawn in at every joint, so that a limb looks like a chain of pieces. */
export const joints = (r: (t: number) => number, n: number, deep = 0.3) => (t: number) => r(t) * (1 - deep * Math.pow(Math.abs(Math.cos(t * n * Math.PI)), 8));
/** Paint for such a limb, darker at each joint. */
export const banded = (a: P3, b: P3, n: number, dark = 0.45) => (t: number): P3 => { const c = mix3(a, b, t), d = 1 - dark * Math.pow(Math.abs(Math.cos(t * n * Math.PI)), 8); return [c[0] * d, c[1] * d, c[2] * d]; };
/** A second joint at one of the points of a limb's path. */
export const knee = (path: P3[], i: number, rise: number, act = 0): Part['knee'] => { const at = i / (path.length - 1); return { at: path[i], bend: (u) => smooth(at - 0.07, at + 0.07, u), rise, act }; };

// ---------------------------------------------------------------- seed shrimps
interface Valve { top: number; deep: number; /** Half the width at a place along the hinge (-0.5 to 0.5) and a share of the way down. */ wide: (z: number, d: number) => number; /** How far the surface is drawn back and up there. */ pull?: (z: number, d: number) => [number, number]; gape: number; paint: (z: number, d: number) => P3; thin: number; tail?: number }
/** How the outline of a valve closes at its ends, below a long straight hinge. */
const close = (z: number, n = 4.2) => Math.pow(Math.max(1e-4, 1 - Math.abs(2 * z) ** n), 0.44);
function valves(k: Kit, V: Valve): void {
  const G = V.gape, c = Math.cos(G), n = Math.sin(G);
  both((s) => k.surface(cut(k, 30), cut(k, 46), (u, v) => {
    const z = (0.5 * Math.sin((v - 0.5) * 2.9)) / Math.sin(1.45), d = 0.5 - 0.5 * Math.cos(Math.PI * u), e = close(z), [back, up] = V.pull?.(z, d) ?? [0, 0], x = 0.002 + V.wide(z, d) * Math.pow(Math.sin(Math.PI * clamp(d ** 0.85, 0.0001, 0.9999)), 0.55) * Math.pow(e, 0.8) + 0.008 * bump(d - 0.955, 0.03) * e, h = V.deep * d * e;
    return [s * (x * c + h * n), V.top - h * c + x * n + up * e, z - back];
  }, { color: (u, v) => V.paint((0.5 * Math.sin((v - 0.5) * 2.9)) / Math.sin(1.45), 0.5 - 0.5 * Math.cos(Math.PI * u)), thin: V.thin, pivot: [0, V.top, 0], axis: Z, act: -s * (G - 0.02) }));
}
/** A lamella with curved claws, which sticks out behind and kicks. */
function fork(k: Kit, root: P3, claws: number, long: number, tint: P3): void {
  both((s) => {
    const r: P3 = [s * 0.016, root[1], root[2]], o = { pivot: r, axis: X, swing: 0.34, lag: 2.6 }, end: P3 = [s * 0.02, r[1] - long * 0.62, r[2] - long * 0.34];
    k.tube([r, [s * 0.02, r[1] - long * 0.3, r[2] - long * 0.13], end], (t) => long * lerp(0.17, 0.11, t), { color: tint, thin: 0.4, ...o }, 7, 8, 0.45);
    for (let i = 0; i < claws; i++) { const t = i / Math.max(1, claws - 1), a: P3 = [s * 0.021, lerp(end[1], r[1] - long * 0.25, t), lerp(end[2] - long * 0.03, r[2] - long * 0.2, t)], L = long * lerp(0.85, 0.35, t); k.tube([a, [a[0] + s * 0.004, a[1] - L * 0.42, a[2] - L * 0.42], [a[0] + s * 0.006, a[1] - L * 0.5, a[2] - L * 0.88]], point(long * lerp(0.055, 0.035, t), 0.12), { color: mix3(tint, [0.3, 0.13, 0.06], 0.6), ...o }, 6, 5); }
  });
}
/** What all the seed shrimps here share inside the shell, from the feelers back to the last, worm-like pair of limbs. */
function crew(k: Kit, o: { y: number; big: number; oar: number; setae: number; eye: number; eyeAt: P3; flesh: P3; pale: P3; gut: P3 }): void {
  const { y, big, flesh, pale } = o;
  k.tube([[0, y + 0.06, 0.4], [0, y + 0.1, 0.2], [0, y + 0.12, 0], [0, y + 0.06, -0.2], [0, y - 0.03, -0.27]], line([0, 0.03], [0.25, 0.068 * big], [0.6, 0.06 * big], [1, 0.025]), { color: (t, v) => mix3(flesh, o.gut, 0.75 * smooth(0.12, 0.3, t) * smooth(0.85, 0.6, t) * bump(v - 0.25, 0.2)), thin: 0.25 }, 18, 12, 1.35);
  both((s) => {
    k.ball([s * o.eyeAt[0], o.eyeAt[1], o.eyeAt[2]], [o.eye * 0.75, o.eye, o.eye * 1.1], { color: (u, v) => mix3(EYE, [0.42, 0.13, 0.05], 0.6 * Math.pow(Math.abs(Math.sin(u * 24) * Math.sin(v * 34)), 0.6)) }, 14, 16);
    k.tube([[s * 0.02, o.eyeAt[1] - 0.012, o.eyeAt[2] - 0.045], [s * o.eyeAt[0] * 0.6, o.eyeAt[1] - 0.004, o.eyeAt[2] - 0.02], [s * o.eyeAt[0], o.eyeAt[1], o.eyeAt[2]]], point(o.eye * 0.5, 0.8), { color: pale, thin: 0.4 }, 5, 6);
    // The first feelers bend in the middle and end in long bristles.
    const f: P3 = [s * 0.018, y + 0.02, 0.43], fo = { pivot: f, axis: X, swing: 0.16, lag: 1 }, bend: P3 = [s * 0.03, y + 0.055, 0.54], end: P3 = [s * 0.042, y + 0.0, 0.64], fk = { ...fo, knee: knee([f, bend, end], 1, 0.25) };
    k.tube([f, bend, end], joints(point(0.0135, 0.4), 4), { color: flesh, thin: 0.4, ...fk }, 14, 7);
    for (let i = 0; i < 6; i++) { const t = i < 2 ? 0.45 + i * 0.25 : 1, a = mix3(bend, end, t), w = (i - 2) / 3; k.tube([a, [a[0] + s * 0.02 * w, a[1] - 0.02 - 0.03 * (1 - w), a[2] + 0.07], [a[0] + s * 0.05 * w, a[1] - 0.075 + 0.05 * w, a[2] + (i < 2 ? 0.08 : 0.16)]], point(0.0028, 0.3), { color: pale, thin: 0.9, ...fo, knee: { at: bend, bend: () => 1, rise: 0.25 } }, 5, 3); }
    // The oars: a big almond of muscle at the root, and a long, curved outer branch with a fan of bristles. They come out at the front and pull back.
    const hip: P3 = [s * 0.026, y - 0.045, 0.455], L = o.oar, path: P3[] = [hip, [s * (0.026 + L * 0.34), y - 0.04, 0.455 + L * 0.34], [s * (0.026 + L * 0.7), y - 0.055, 0.455 + L * 0.52], [s * (0.026 + L), y - 0.09, 0.455 + L * 0.55]], oar = { pivot: hip, axis: [0.12, s, 0] as P3, swing: 0.68 }, kn = knee(path, 2, -0.5);
    k.ball([s * 0.034, y - 0.02, 0.37], [0.03, 0.055 * big, 0.085], { color: mix3(flesh, pale, 0.3), thin: 0.2 }, 10, 12);
    k.tube(path, joints((t) => lerp(0.019, 0.0085, t), 7, 0.22), { color: banded(flesh, pale, 7), thin: 0.35, ...oar, knee: kn }, 24, 8);
    for (let i = 0; i < o.setae; i++) {
      const t = 0.3 + (0.7 * i) / (o.setae - 1), n = Math.min(2, Math.floor(t * 3)), a = mix3(path[n], path[n + 1], t * 3 - n), l = 0.21 * lerp(0.75, 1, Math.sin(t * 2.4)), fan = lerp(-0.25, 0.75, t), out: P3 = [s * Math.sin(fan) * l, -0.13 * l * (i % 2 ? 1 : -0.35), -Math.cos(fan) * l];
      k.tube([a, [a[0] + out[0] * 0.5, a[1] + out[1] * 0.35, a[2] + out[2] * 0.5], add(a, out)], point(0.0026, 0.35), { color: pale, thin: 1, ...oar, knee: { at: path[2], bend: () => smooth(0.6, 0.73, t), rise: -0.5 } }, 4, 3);
    }
    const inner: P3[] = [hip, [s * (0.026 + L * 0.16), y - 0.09, 0.5], [s * (0.03 + L * 0.2), y - 0.135, 0.58]]; k.tube(inner, joints(point(0.012, 0.5), 3), { color: flesh, thin: 0.4, ...oar }, 9, 6); k.tube([inner[2], add(inner[2], [s * 0.02, -0.05, 0.07]), add(inner[2], [s * 0.03, -0.11, 0.1])], point(0.0028, 0.3), { color: pale, thin: 0.9, ...oar }, 5, 3);
    // Below, limbs that handle food reach out between the valves, one after the other.
    const paws: [number, number, number, number][] = [[0.29, 0.17, 0.0125, 0.5], [0.2, 0.145, 0.011, 0.42], [0.11, 0.13, 0.0105, 0.4], [0.02, 0.12, 0.0105, 0.36]];
    paws.forEach(([z, l, r, swing], i) => {
      const a: P3 = [s * 0.026, y - 0.03, z], p: P3[] = [a, [s * 0.036, y - 0.03 - l * 0.55, z + l * (i ? 0.1 : 0.32)], [s * 0.026, y - 0.03 - l * 1.05, z + l * (i ? 0.38 : 0.62)]], w = { pivot: a, axis: X, swing, lag: 0.7 + i * 0.75 }, kp = knee(p, 1, 0.45);
      k.tube(p, joints(point(r, 0.45), 4), { color: banded(flesh, pale, 4), thin: 0.35, ...w, knee: kp }, 13, 6);
      for (let b = 0; b < 4; b++) { const t = 0.35 + b * 0.21, q = mix3(p[1], p[2], t); k.tube([q, add(q, [-s * 0.008, -0.018, 0.012]), add(q, [-s * 0.014, -0.034, 0.034])], point(0.0025, 0.3), { color: pale, thin: 0.9, ...w, knee: { ...kp!, bend: () => 1 } }, 4, 3); }
      // A broad thin plate on the limb keeps water moving over the body.
      if (i === 2) k.blade([[s * 0.036, y - 0.03, z - 0.02], [s * 0.036, y - 0.03, z + 0.035]], [[s * 0.052, y - 0.135, z - 0.085], [s * 0.052, y - 0.15, z - 0.01]], { color: pale, thin: 0.85, ...w }, 0.0, 6, 5);
    });
    // The worm-like last pair reaches up behind the body and cleans the inside of the shell.
    const c: P3 = [s * 0.03, y - 0.0, -0.1]; k.tube([c, [s * 0.05, y + 0.08, -0.17], [s * 0.05, y + 0.18, -0.12], [s * 0.045, y + 0.2, -0.01], [s * 0.042, y + 0.15, 0.05]], joints(point(0.0095, 0.8), 14, 0.2), { color: pale, thin: 0.6, pivot: c, axis: X, loose: 0.07 }, 30, 6);
  });
}

/** Pauline at the three sizes that are planned: how grown its shell looks, its pairs of gills, and how large its eyes and oars are for its size. */
export const PAULINE: { cm: number; wing: number; gills: number; eye: number; oar: number; setae: number }[] = [{ cm: 0.3, wing: 0.35, gills: 1, eye: 0.042, oar: 0.36, setae: 12 }, { cm: 0.64, wing: 0.75, gills: 3, eye: 0.036, oar: 0.34, setae: 17 }, { cm: 1.02, wing: 1, gills: 4, eye: 0.032, oar: 0.33, setae: 20 }];
/** Pauline avibella: a long shell with a straight back, a round swelling in front, a groove across the middle, and at the back of each side a lobe drawn out like a wing. */
function pauline(k: Kit, size: number): Kit {
  const S = PAULINE[size], amber: P3 = [0.6, 0.3, 0.13], deep: P3 = [0.26, 0.085, 0.07], pale: P3 = [0.86, 0.66, 0.42], flesh: P3 = [0.78, 0.4, 0.26], glass: P3 = [0.9, 0.74, 0.55];
  crew(k, { y: -0.03, big: 1, oar: S.oar, setae: S.setae, eye: S.eye, eyeAt: [0.075, 0.055, 0.345], flesh, pale: glass, gut: [0.2, 0.24, 0.08] });
  // Thin leaves in a row on the back of the body: its gills.
  both((s) => { for (let i = 0; i < S.gills; i++) { const z = -0.12 - i * 0.045, r: P3 = [s * (0.03 + i * 0.004), 0.13 - i * 0.014, z]; k.blade([[r[0], r[1], z + 0.02], [r[0], r[1], z - 0.02]], [[s * (0.085 + i * 0.004), -0.01 - i * 0.01, z - 0.02], [s * (0.08 + i * 0.004), -0.02 - i * 0.01, z - 0.1]], { color: (u) => mix3([0.85, 0.3, 0.25], glass, u), thin: 0.85, pivot: r, axis: X, loose: 0.05 }, 0.01, 7, 6); } });
  fork(k, [0, -0.14, -0.2], 4, 0.17, flesh);
  const wing = (z: number, d: number) => S.wing * bump(z + 0.33, 0.13) * bump(d - 0.4, 0.2), top = (z: number, d: number) => S.wing * bump(z + 0.36, 0.12) * bump(d - 0.16, 0.11);
  // The groove runs down as a weak Z and is widest at the top.
  const groove = (z: number, d: number) => bump(z - 0.005 - 0.03 * Math.sin((d - 0.35) * 7), lerp(0.036, 0.016, clamp(d * 1.4))) * smooth(0.86, 0.5, d), lobe = (z: number, d: number) => bump(z - 0.2, 0.125) * bump(d - 0.42, 0.3);
  valves(k, {
    top: 0.25, deep: 0.52, gape: 0.2, thin: 0.5,
    wide: (z, d) => 0.112 + 0.062 * lobe(z, d) - 0.05 * groove(z, d) + 0.012 * bump(z - 0.1, 0.025) * bump(d - 0.18, 0.08) + 0.022 * bump(z + 0.17, 0.12) * smooth(0.35, 0.7, d) + 0.125 * wing(z, d) + 0.05 * top(z, d),
    pull: (z, d) => [0.115 * wing(z, d) + 0.075 * top(z, d), 0.09 * wing(z, d) + 0.05 * top(z, d)],
    paint: (z, d) => {
      let c = mix3(mix3(amber, pale, smooth(0.35, 1, d) * 0.75), deep, clamp(0.75 * groove(z, d) + 0.55 * wing(z, d) * (0.6 + 0.4 * Math.sin(z * 90 + d * 14)) + 0.35 * bump(d, 0.1)));
      const net = Math.pow(Math.abs(Math.sin((z * 58 + d * 6) * 1.1) * Math.sin((d * 26 - z * 7) * 1.1)), 0.35); c = mix3(mix3(c, deep, 0.3), c, lerp(1, net, 0.55 * smooth(0.05, 0.4, z))); // a fine net on the front half
      c = mix3(c, EYE, 0.85 * smooth(1.25, 0.75, Math.hypot((z - 0.345) / (S.eye * 1.25), (d - 0.4) / (S.eye * 2.5)))); return mix3(c, deep, 0.55 * bump(d - 0.955, 0.02)); // the eye shows through
    },
  }); return k;
}
/** Nymphatelina gravida: a rounder shell, narrow in front, with a slim spine at the upper back corner, and about twenty eggs in a pouch behind. */
function nymphatelina(k: Kit): Kit {
  const flesh: P3 = [0.62, 0.42, 0.5], glass: P3 = [0.84, 0.76, 0.86], shell: P3 = [0.5, 0.4, 0.62], dark: P3 = [0.2, 0.12, 0.28];
  crew(k, { y: -0.03, big: 0.95, oar: 0.25, setae: 9, eye: 0.024, eyeAt: [0.055, 0.02, 0.35], flesh, pale: glass, gut: [0.32, 0.22, 0.1] });
  for (let i = 0; i < 20; i++) { const a = i * 2.4, r = 0.024 + 0.085 * Math.sqrt((i % 10) / 10), z = -0.27 + (i < 10 ? 0 : 0.082) + 0.018 * Math.sin(i * 5); k.ball([Math.sin(a) * r * 0.95, 0.085 + Math.cos(a) * r, z], [0.034, 0.034, 0.045], { color: mix3([1, 0.66, 0.24], [1, 0.84, 0.5], (i % 3) / 2), thin: 0.12 }, 6, 8); }
  fork(k, [0, -0.13, -0.2], 9, 0.15, flesh); const wide = line([0, 0.1], [0.28, 0.158], [0.62, 0.115], [1, 0.07]);
  const spur = (z: number, d: number) => bump(z + 0.47, 0.035) * bump(d - 0.12, 0.07);
  valves(k, { top: 0.25, deep: 0.53, gape: 0.13, thin: 0.72, wide: (z, d) => wide(z + 0.5) - 0.025 * bump(z - 0.06, 0.03) * smooth(0.7, 0.15, d) + 0.03 * spur(z, d), pull: (z, d) => [0.16 * spur(z, d), 0.07 * spur(z, d)], paint: (z, d) => mix3(mix3(shell, glass, 0.6 * smooth(0.2, 1, d)), dark, clamp(0.6 * bump(d - 0.955, 0.02) + 0.5 * bump(d, 0.06) + 0.7 * smooth(1.3, 0.7, Math.hypot((z - 0.35) / 0.03, (d - 0.42) / 0.06)) + 0.16 * Math.sin(z * 34 + 4 * Math.sin(d * 9)))) });
  for (const z of [0.485, -0.485]) k.tube([[0, 0.245, z * 0.985], [0, 0.262, z * 1.03], [0, 0.285, z * 1.08]], point(0.008, 0.1), { color: dark }, 4, 5); return k;
}

// ---------------------------------------------------------------- the hunter
/** Haliestes dasos: a sea spider with great pincers, a beak below, and eight legs more than twice as long as its body, flat and fringed like paddles. `act` strikes: the pincers thrust and shut, and the front legs open like a basket. */
function haliestes(k: Kit): Kit {
  const skin: P3 = [0.5, 0.12, 0.09], dark: P3 = [0.2, 0.035, 0.045], pale: P3 = [0.86, 0.5, 0.34], horn: P3 = [0.13, 0.05, 0.045];
  k.tube([[0, 0.0, 0.5], [0, 0.015, 0.4], [0, 0.0, 0.26], [0, 0, 0.05], [0, 0, -0.15], [0, 0.005, -0.34]], line([0, 0.05], [0.16, 0.078], [0.33, 0.052], [1, 0.04]), { color: (t) => mix3(skin, dark, 0.75 * Math.pow(Math.abs(Math.cos((t * 5 + 0.2) * Math.PI)), 10)), thin: 0.1 }, 40, 14, 0.9);
  for (let i = 0; i < 3; i++) k.ball([0, 0.012 + i * 0.012, -0.36 - i * 0.042], [0.026 - i * 0.005, 0.024 - i * 0.004, 0.026], { color: mix3(skin, dark, i * 0.2) }, 7, 9);
  k.tube([[0, 0.05, 0.385], [0, 0.1, 0.395], [0, 0.125, 0.4]], point(0.034, 0.35), { color: mix3(skin, pale, 0.25) }, 6, 9); // a small hill on the head, where living sea spiders have eyes
  k.tube([[0, -0.03, 0.42], [0, -0.12, 0.485], [0, -0.23, 0.5]], line([0, 0.035], [0.55, 0.052], [1, 0.03]), { color: (t) => mix3(skin, horn, smooth(0.8, 1, t)), thin: 0.1, pivot: [0, -0.03, 0.42], axis: X, swing: 0.05 }, 12, 12);
  const grip = (s: number): P3 => [s * 0.1, 0.13, 0.86];
  both((s) => {
    // Pincers on a stout arm of two pieces. The upper finger moves.
    const root: P3 = [s * 0.035, 0.02, 0.46], g = grip(s), arm = { pivot: root, axis: [1, -s * 0.25, 0] as P3, swing: 0.05, act: 0.42 }; k.tube([root, [s * 0.085, 0.09, 0.6], [s * 0.1, 0.12, 0.72], [s * 0.1, 0.125, 0.79]], joints(() => 0.032, 2, 0.3), { color: banded(skin, skin, 2), ...arm }, 18, 10);
    k.ball([s * 0.1, 0.13, 0.83], [0.046, 0.05, 0.075], { color: mix3(skin, dark, 0.25), ...arm }, 12, 14);
    const claw = (up: number): P3[] => [[g[0], g[1] + up * 0.022, g[2] + 0.02], [g[0] - s * 0.008, g[1] + up * 0.055, g[2] + 0.1], [g[0] - s * 0.014, g[1] + up * 0.022, g[2] + 0.175]];
    k.tube(claw(-1), line([0, 0.026], [1, 0.005]), { color: (t) => mix3(skin, horn, smooth(0.25, 0.7, t)), ...arm }, 12, 8); k.tube(claw(1), line([0, 0.024], [1, 0.005]), { color: (t) => mix3(skin, horn, smooth(0.25, 0.7, t)), ...arm, knee: { at: [g[0], g[1] + 0.02, g[2] + 0.02], bend: () => 1, rise: 0.12, act: -0.42 } }, 12, 8);
    // Two pairs of slim limbs of nine pieces each, with a hook at the end: feelers and, in living kinds, egg carriers.
    const slim = (path: P3[], lag: number): void => { const o = { pivot: path[0], axis: Y, swing: s * 0.14, lag, knee: knee(path, 2, 0.2, 0.3) }; k.tube(path, joints(point(0.0165, 0.55), 9, 0.32), { color: banded(skin, pale, 9), thin: 0.15, ...o }, 40, 7); const e = path[path.length - 1]; k.tube([e, add(e, [0, -0.03, 0.022]), add(e, [-s * 0.004, -0.05, 0.004])], point(0.008, 0.1), { color: horn, ...o, knee: { ...o.knee!, bend: () => 1 } }, 5, 5); };
    slim([[s * 0.05, -0.01, 0.43], [s * 0.15, 0.03, 0.58], [s * 0.2, -0.05, 0.74], [s * 0.19, -0.2, 0.83], [s * 0.16, -0.32, 0.85]], 0.8); slim([[s * 0.045, -0.03, 0.36], [s * 0.13, -0.11, 0.42], [s * 0.17, -0.24, 0.5], [s * 0.13, -0.36, 0.55], [s * 0.08, -0.42, 0.5]], 2.1);
    [0.27, 0.08, -0.11, -0.29].forEach((z, i) => {
      const a = [0.62, 0.2, -0.22, -0.66][i], c = Math.cos(a), q = Math.sin(a), L = i ? 1 : 0.92, go = (r: number, y: number): P3 => [s * (0.05 + c * r * L), y, z + q * r * L], hip = go(0.05, 0), lift = i < 2 ? 0.34 : 0;
      k.tube([[0, 0, z], go(0.04, 0), go(0.09, 0.004)], () => 0.036, { color: skin }, 5, 9); // the side branch of the trunk that carries the leg
      const path = [hip, go(0.3, 0.1), go(0.78, 0.42), go(1.24, 0.22), go(1.62, -0.16), go(1.84, -0.5)], axis: P3 = [-q, 0, s * c], o = { pivot: hip, axis, swing: -0.44, act: lift, lag: i * 0.95, knee: knee(path, 2, -0.62, i < 2 ? -0.5 : 0) };
      const r = line([0, 0.036], [0.1, 0.034], [0.4, 0.043], [0.56, 0.05], [0.8, 0.046], [0.97, 0.018], [1, 0.012]), n = i ? 9 : 8, ringed = (t: number) => (t < 0.13 ? 1 - 0.14 * Math.pow(Math.abs(Math.cos(t * (i ? 38 : 23) * Math.PI)), 4) : 1);
      k.tube(path, (t) => joints(r, n, 0.26)(t) * ringed(t), { color: (t) => mix3(banded(skin, pale, n, 0.6)(t * 0.75), dark, t < 0.13 ? 0.3 * Math.pow(Math.abs(Math.cos(t * 38 * Math.PI)), 4) : 0), thin: (t) => 0.1 + 0.35 * smooth(0.4, 0.8, t), ...o }, 64, 10, 0.55);
      const tip = path[5]; k.tube([tip, add(tip, [s * c * 0.035, -0.05, q * 0.035]), add(tip, [s * c * 0.02, -0.1, q * 0.02])], point(0.013, 0.08), { color: horn, ...o, knee: { ...o.knee!, bend: () => 1 } }, 6, 6);
      // Long bristles on both edges turn the outer half into a paddle.
      const curve = (t: number): P3 => { const x = t * 5, m = Math.min(4, Math.floor(x)), f = x - m, [p0, p1, p2, p3] = [path[Math.max(0, m - 1)], path[m], path[m + 1], path[Math.min(5, m + 2)]]; return [0, 1, 2].map((j) => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * f + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * f * f + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * f * f * f)) as P3; };
      const many = cut(k, 11, 7); for (let b = 0; b < many * 2; b++) { const t = 0.45 + (0.48 * Math.floor(b / 2)) / (many - 1), w = b % 2 ? 1 : -1, f = curve(t), e = curve(Math.min(1, t + 0.05)), out: P3 = [-q * s * w * 0.13, 0, c * w * 0.13], l = 0.75 + 0.35 * Math.sin(b * 2.7), on = (e[0] - f[0]) * 0.9, up = (e[1] - f[1]) * 0.9, ahead = (e[2] - f[2]) * 0.9; k.tube([f, [f[0] + (out[0] + on) * 0.5 * l, f[1] + up * 0.4 * l, f[2] + (out[2] + ahead) * 0.5 * l], [f[0] + (out[0] + on) * l, f[1] + up * l, f[2] + (out[2] + ahead) * l]], point(0.0042, 0.25), { color: pale, thin: 0.9, ...o, knee: { ...o.knee!, bend: () => 1 } }, 3, 3); }
    });
  }); return k;
}

// ---------------------------------------------------------------- the one with ten young on threads
/** Where each thread is tied: ring of the trunk, side, length, size of the capsule, and which way it streams. */
const KITES: [number, 1 | -1, number, number, number][] = [[1, 1, 0.24, 0.15, 0.2], [2, -1, 0.31, 0.19, -0.15], [3, 1, 0.34, 0.21, 0.35], [4, -1, 0.2, 0.11, 0.3], [5, 1, 0.17, 0.085, -0.2], [6, -1, 0.33, 0.2, 0.1], [7, 1, 0.29, 0.17, 0.1], [8, -1, 0.18, 0.07, 0.35], [9, 1, 0.22, 0.12, 0.3], [9, -1, 0.27, 0.16, -0.1]];
/** Aquilonifer spinosus: blind, slender and spiny, with stout feelers as long as itself and two long parallel tails. `young` is how many still hang on their threads. */
function aquilonifer(k: Kit, young: number): Kit {
  const shell: P3 = [0.34, 0.4, 0.36], dark: P3 = [0.09, 0.13, 0.13], pale: P3 = [0.8, 0.78, 0.6], horn: P3 = [0.5, 0.52, 0.42], RINGS = 11, ring = (i: number) => lerp(0.125, -0.41, i / (RINGS - 1)), half = (i: number) => lerp(0.078, 0.042, (i / (RINGS - 1)) ** 1.3);
  // The head shield, drawn out in front into a narrow flat beak.
  const wide = (z: number) => (z > 0.36 ? lerp(0.013, 0.066, smooth(0.5, 0.36, z) ** 1.6) : lerp(0.066, 0.088, smooth(0.36, 0.17, z)));
  k.surface(cut(k, 26), cut(k, 16), (u, v) => { const z = lerp(0.5, 0.15, u), w = wide(z), a = (v - 0.5) * 2; return [a * w, 0.012 + (0.062 * Math.sqrt(Math.max(0, 1 - Math.abs(a) ** 2.4)) * smooth(0.52, 0.3, z) + 0.004) * smooth(0.505, 0.47, z), z]; }, { color: (u, v) => mix3(mix3(shell, pale, 0.3 * smooth(0.3, 0, u)), dark, 0.55 * bump(Math.abs(v - 0.5) * 2 - 0.5, 0.09) * smooth(0.2, 0.5, u) + 0.4 * smooth(0.9, 1, u)) });
  k.body(0.44, -0.46, line([0, 0.03], [0.3, 0.05], [1, 0.024]), line([0, 0.02], [0.3, 0.036], [1, 0.02]), () => 0.012, { color: mix3(shell, pale, 0.4), thin: 0.2 }, 24, 10);
  for (let i = 0; i < RINGS; i++) { const z = ring(i), w = half(i); k.surface(5, cut(k, 14), (u, v) => { const a = (v - 0.5) * 2; return [a * w * (1 + 0.05 * u), 0.012 + (0.046 + 0.008 * Math.sin(u * Math.PI)) * (w / 0.078) * Math.sqrt(Math.max(0, 1 - Math.abs(a) ** 2.6)) - 0.006 * u, z + 0.029 - 0.062 * u]; }, { color: (u, v) => mix3(mix3(shell, pale, 0.25 * bump(v - 0.5, 0.12)), dark, 0.65 * smooth(0.72, 1, u)) }); }
  k.ball([0, 0.012, -0.465], [0.03, 0.022, 0.035], { color: shell }, 7, 9);
  const spine = (s: number, z: number, w: number, L: number, back: number, up: number, r = 0.0075) => k.tube([[s * w * 0.9, 0.022, z], [s * (w + L * 0.5), 0.03 + up * 0.6, z + 0.004 - back * 0.25], [s * (w + L * 0.85), 0.026 + up, z - back * 0.65], [s * (w + L), 0.02 + up * 0.9, z - back]], point(r, 0.08), { color: (t) => mix3(shell, horn, t), thin: 0.1 }, 12, 6);
  both((s) => {
    for (let i = 0; i < 4; i++) spine(s, 0.345 - i * 0.055, wide(0.345 - i * 0.055), 0.2 + i * 0.02, 0.05 + i * 0.03, 0.03, 0.009);
    for (let i = 0; i < 10; i++) { const w = half(i), L = lerp(0.24, 0.13, i / 9); spine(s, ring(i) + 0.012, w, L, 0.07 + i * 0.008, 0.045); spine(s, ring(i) - 0.016, w, L * 0.86, 0.1 + i * 0.008, 0.012); } spine(s, ring(10), half(10), 0.035, 0.07, 0.004);
    const f: P3 = [s * 0.036, 0.004, 0.4], way: P3[] = [f, [s * 0.12, 0.05, 0.66], [s * 0.21, 0.045, 0.98], [s * 0.25, -0.035, 1.3]]; k.tube(way, joints(point(0.0185, 0.28), 22, 0.16), { color: banded(shell, pale, 22, 0.3), thin: 0.2, pivot: f, axis: [0.35, s, 0], swing: 0.2, lag: s > 0 ? 0 : 1.9, loose: 0.06 }, 66, 8);
    const t: P3 = [s * 0.018, 0.008, -0.485]; k.tube([t, [s * 0.026, 0.02, -0.75], [s * 0.03, 0.012, -1.02], [s * 0.034, -0.01, -1.25]], joints(point(0.0095, 0.25), 18, 0.15), { color: banded(shell, pale, 18, 0.3), thin: 0.2, pivot: t, axis: X, loose: 0.05 }, 40, 6);
    // A small pincer under the head.
    const g: P3 = [s * 0.028, -0.01, 0.35], arm: P3[] = [g, [s * 0.055, -0.06, 0.41], [s * 0.04, -0.085, 0.47]], o = { pivot: g, axis: X, swing: 0.22, lag: 1.2 }; k.tube(arm, joints(() => 0.0115, 3), { color: banded(shell, pale, 3), ...o }, 10, 7); for (const m of [-1, 1]) k.tube([arm[2], add(arm[2], [0, m * 0.014, 0.022]), add(arm[2], [-s * 0.004, m * 0.004, 0.05])], point(0.0065, 0.15), { color: horn, ...o }, 5, 5);
    for (let i = -2; i < RINGS; i++) {
      const z = i < 0 ? 0.24 + (i + 1) * -0.052 : ring(i), w = i < 0 ? 0.045 : half(i) * 0.62, L = i < 0 ? 0.9 : lerp(1, 0.62, Math.max(0, i) / (RINGS - 1)), hip: P3 = [s * w, -0.008, z], foot = STAND.aquilonifer, path: P3[] = [hip, [s * (w + 0.075 * L), 0.0, z + 0.012], [s * (w + 0.13 * L), -0.055, z + 0.016], [s * (w + 0.15 * L), -foot, z + 0.022]], o = { pivot: hip, axis: Y, swing: s * 0.3, lag: i * 0.62 + (s > 0 ? 0 : Math.PI), knee: knee(path, 1, 0.42) };
      k.tube(path, joints(point(0.0118, 0.3), 6), { color: banded(mix3(shell, pale, 0.35), pale, 6), thin: 0.2, ...o }, 20, 6); k.tube([path[3], add(path[3], [s * 0.006, 0.002, 0.014])], () => 0.0025, { color: horn, ...o, knee: { ...o.knee!, bend: () => 1 } }, 3, 4);
      if (i < 10) k.tube([[s * w, -0.012, z], [s * (w + 0.05), -0.035, z + 0.05], [s * (w + 0.075), -0.05, z + 0.14]], point(0.0042, 0.25), { color: pale, thin: 0.8, pivot: hip, axis: X, swing: 0.2, lag: i * 0.62 }, 9, 4);
    }
  });
  for (let n = 0; n < young; n++) {
    const [i, s, L, size, aim] = KITES[n], at: P3 = [s * (half(i) + 0.05), 0.045, ring(i) + 0.006], dir: P3 = [s * (0.3 + aim), 0.82, -0.55 - aim * 0.4], l = Math.hypot(...dir), d: P3 = [dir[0] / l, dir[1] / l, dir[2] / l], o = { pivot: at, axis: [1, 0.15, -s * 0.6 + aim] as P3, swing: 0.05, loose: 0.3, lag: n * 1.7 }, hang = (t: number): P3 => { const p = add(at, d, t); return [p[0], p[1] - 0.12 * t * t, p[2] - 0.35 * t * t]; };
    k.tube([at, hang(L * 0.33), hang(L * 0.68), hang(L)], () => 0.0026, { color: pale, thin: 0.7, ...o }, 14, 4);
    // A capsule like a lemon, open along one side, where small limbs look out.
    const a = hang(L - 0.01), b = hang(L + size), e = [0, 1, 2].map((j) => b[j] - a[j]) as P3, side: P3 = [e[2], 0, -e[0]], sl = Math.hypot(...side) || 1, r = size * 0.31;
    k.surface(cut(k, 14), cut(k, 12), (u, v) => { const q = v * TAU, w = r * Math.pow(Math.sin(Math.PI * clamp(u, 0.02, 0.98)), 0.8), x: P3 = [side[0] / sl, 0, side[2] / sl], m = Math.hypot(...e), y: P3 = [(e[1] * x[2]) / m, (e[2] * x[0] - e[0] * x[2]) / m, (-e[1] * x[0]) / m], p = mix3(a, b, u); return [p[0] + (x[0] * Math.cos(q) + y[0] * Math.sin(q)) * w, p[1] + y[1] * Math.sin(q) * w, p[2] + (x[2] * Math.cos(q) + y[2] * Math.sin(q)) * w]; }, { color: (u, v) => mix3(mix3([0.98, 0.66, 0.3], [1, 0.86, 0.56], u), [0.4, 0.14, 0.08], 0.75 * bump(Math.abs(v - 0.25) - 0.045, 0.02) * Math.sin(u * Math.PI)), thin: 0.55, ...o });
    if (size > 0.1) for (let j = 0; j < 4; j++) for (const m of [-1, 1]) { const p = mix3(a, b, 0.32 + j * 0.13); k.tube([p, add(p, [m * r * 0.5 * side[0] / sl, -r * 0.9, m * r * 0.5 * side[2] / sl - r * 0.4]), add(p, [m * r * side[0] / sl, -r * 1.5, m * r * side[2] / sl - r * 0.5])], point(size * 0.03, 0.4), { color: pale, thin: 0.6, ...o }, 4, 4); }
  }
  return k;
}

// ---------------------------------------------------------------- the climber
/** One of the nine feet of a sector of Sollasina: how far out it starts, sideways, its length, its thickness, and what it does. */
const FEET: { at: number; side: number; long: number; thick: number; kind: 'mouth' | 'walk' | 'top' }[] = [...[-1, 1].map((q) => ({ at: 0.12, side: q * 0.045, long: 0.2, thick: 0.027, kind: 'mouth' as const })), ...[-1, 1].map((q, i) => ({ at: 0.25 + i * 0.025, side: q * 0.075, long: 0.55, thick: 0.05, kind: 'walk' as const })), ...[-1, 1].map((q, i) => ({ at: 0.35 + i * 0.03, side: q * 0.11, long: 0.74, thick: 0.058, kind: 'walk' as const })), ...[-1, 1].map((q, i) => ({ at: 0.43 + i * 0.02, side: q * 0.15, long: 0.93, thick: 0.065, kind: 'walk' as const })), { at: 0.45, side: 0, long: 0.46, thick: 0.042, kind: 'top' }];
/** Sollasina cthulhu: a flat five-cornered shell of thin plates on 45 armoured feet, nine to a sector. It is one unit across the shell, with no front: `bend` is the way it goes, and `act` clamps it down. */
function sollasina(k: Kit): Kit {
  const plate: P3 = [0.62, 0.26, 0.2], seam: P3 = [0.17, 0.05, 0.07], pale: P3 = [0.92, 0.64, 0.44], foot: P3 = [0.78, 0.36, 0.24], G = -STAND.sollasina;
  const R = (a: number) => 0.485 * (1 + 0.055 * Math.cos(a * 5) + 0.012 * Math.cos(a * 10)), scale = (r: number, a: number) => { const row = r * 7.5, n = 5 * (2 + Math.floor(row) * 1.4), c = Math.abs(Math.sin(((a / TAU) * n + (Math.floor(row) % 2) * 0.5) * Math.PI)), e = 1 - (row - Math.floor(row)); return Math.min(1, Math.min(c * 2.2, e * 4)); };
  const shape = (a: number, r: number, up: boolean): P3 => { const w = R(a) * r, y = up ? 0.17 * Math.pow(Math.max(0, 1 - r ** 2.6), 0.62) + 0.006 * scale(r, a) : -0.075 * Math.pow(Math.max(0, 1 - r ** 6), 0.5) + 0.03 * (1 - r * r); return [Math.sin(a) * w, y, Math.cos(a) * w]; };
  for (const up of [true, false]) k.surface(cut(k, 34), cut(k, 110), (u, v) => shape(v * TAU, 0.004 + 0.996 * Math.sin((u * Math.PI) / 2), up), { color: (u, v) => { const r = Math.sin((u * Math.PI) / 2), a = v * TAU, c = mix3(mix3(plate, pale, 0.45 * Math.max(0, Math.cos(a * 5)) + (up ? 0 : 0.2)), seam, 0.8 * (1 - scale(r, a))); return mix3(c, seam, up ? 0 : 0.7 * smooth(0.36, 0.3, r)); } });
  for (let i = 0; i < 5; i++) { const a = ((i + 0.5) / 5) * TAU, e: P3 = [Math.sin(a), 0, Math.cos(a)]; k.tube([[e[0] * 0.17, -0.05, e[2] * 0.17], [e[0] * 0.09, -0.085, e[2] * 0.09], [e[0] * 0.02, -0.075, e[2] * 0.02]], line([0, 0.045], [0.6, 0.04], [1, 0.012]), { color: [0.9, 0.84, 0.7], pivot: [e[0] * 0.17, -0.05, e[2] * 0.17], axis: e, loose: 0.03, lag: i }, 7, 8); } // five jaws
  // The sieve plate and the small cone of plates where waste comes out, both in one gap between two sectors.
  { const a = 0.5 / 5 * TAU, at = (r: number, y: number): P3 => { const p = shape(a, r, true); return [p[0], p[1] + y, p[2]]; }; k.ball(at(0.56, 0.0), [0.037, 0.022, 0.037], { color: (u, v) => mix3(pale, seam, 0.5 * Math.pow(Math.abs(Math.sin(u * 14) * Math.sin(v * 25)), 2)) }, 9, 12); k.tube([at(0.8, -0.01), at(0.84, 0.03), at(0.88, 0.055)], point(0.055, 0.12), { color: (t, v) => mix3(pale, seam, 0.8 * Math.pow(Math.abs(Math.cos(v * 6 * Math.PI)), 6) + 0.2 * t) }, 7, 18); }
  for (let n = 0; n < 5; n++) FEET.forEach((f, j) => {
    const c = (n / 5) * TAU, lean = f.side / f.at, a = c + Math.atan(lean) * 0.9, aim = c + lean * (f.kind === 'walk' ? 1.5 : 0.8), e: P3 = [Math.sin(aim), 0, Math.cos(aim)], b: P3 = [Math.sin(a) * f.at, 0, Math.cos(a) * f.at], y = -0.055 + (f.at > 0.4 ? 0.03 : 0), L = f.long;
    const go = (r: number, h: number): P3 => [b[0] + e[0] * r, h, b[2] + e[2] * r];
    const path: P3[] = f.kind === 'top' ? [go(0, 0.05), go(L * 0.4, 0.13), go(L * 0.62, 0.24), go(L * 0.7, 0.4)] : f.kind === 'mouth' ? [go(0, -0.055), go(-0.01, -0.12), go(-0.03, -0.18), go(-0.05, -0.23)] : [go(0, y), go(L * 0.3, y + 0.075 * L), go(L * 0.6, y - 0.02 * L), go(L * 0.8, G + 0.09), go(L * 0.87, G)];
    const rows = Math.round(lerp(13, 28, (L - 0.2) / 0.73)), scales = (t: number, v: number) => { const q = t * rows, m = Math.floor(q); return Math.min(1, Math.min((1 - (q - m)) * 3.2, Math.abs(Math.sin((v * 8 + (m % 2) * 0.5) * Math.PI)) * 2.4)); }, walk = f.kind === 'walk';
    const o: Part = { color: (t, v) => mix3(mix3(mix3(foot, pale, 0.25 + 0.6 * t), seam, 0.62 * (1 - scales(t, v))), [0.98, 0.82, 0.66], smooth(0.93, 1, t)), pivot: path[0], ...(walk ? { axis: e, swing: 0.4, lag: ((n * 2) % 5) * (TAU / 5) + (j % 2) * Math.PI + (j >> 1) * 0.6, knee: knee(path, 1, 0.42) } : { axis: e, loose: f.kind === 'top' ? 0.3 : 0.14, lag: n * 1.3 + j }) };
    // A thin crossways hinge for the ones that only wave about.
    if (!walk) o.axis = [-e[2], 0, e[0]];
    k.tube(path, (t) => f.thick * lerp(1, 0.5, t) * (0.94 + 0.09 * (1 - (t * rows - Math.floor(t * rows)))) * (t > 0.95 ? Math.sqrt(Math.max(0.05, 1 - ((t - 0.95) / 0.055) ** 2)) : 1), o, walk ? 40 : 18, 10);
  }); return k;
}

// ---------------------------------------------------------------- crowds, scavengers and drifters
/** Offacolus kingi: an arched shield open in front, where four pairs of bristly arms reach out like a basket; walking legs below, and a stout spine that points up and back. `act` closes the basket. */
function offacolus(k: Kit): Kit {
  const shell: P3 = [0.58, 0.44, 0.24], dark: P3 = [0.21, 0.12, 0.08], pale: P3 = [0.92, 0.78, 0.52], back = -0.02, front = 0.4;
  k.surface(cut(k, 22), cut(k, 30), (u, v) => { const a = (v - 0.5) * Math.PI * 1.06, t = 0.004 + 0.996 * u, z = lerp(front, back, u), w = 0.29 * Math.pow(Math.sin((0.32 + 0.68 * t) * Math.PI * 0.5), 0.9), h = 0.26 * Math.pow(Math.sin((0.36 + 0.6 * t) * Math.PI * 0.56), 0.8); return [Math.sin(a) * w, -0.02 + Math.cos(a) * h, z - 0.05 * (1 - Math.cos(a)) * (1 - u) * 1.4]; }, { color: (u, v) => mix3(mix3(shell, pale, 0.5 * bump(v - 0.5, 0.05) + 0.5 * smooth(0.08, 0, Math.min(v, 1 - v))), dark, 0.55 * smooth(0.93, 1, u) + 0.35 * smooth(0.06, 0, u) + 0.22 * Math.max(0, Math.sin(u * 13 + Math.abs(v - 0.5) * 17))) });
  for (let i = 0; i < 8; i++) { const free = i < 3, z = free ? 0.0 - i * 0.075 : -0.215 - (i - 3) * 0.042, w = free ? 0.27 - i * 0.03 : lerp(0.19, 0.06, (i - 3) / 4.5), h = w * 0.82; k.surface(4, cut(k, 18), (u, v) => { const a = (v - 0.5) * Math.PI, q = 1 - 0.07 * u; return [Math.sin(a) * w * q, -0.02 + Math.cos(a) * h * q, z - (free ? 0.085 : 0.052) * u - 0.03 * (1 - Math.cos(a)) * (free ? 1 : 0.4)]; }, { color: (u, v) => mix3(mix3(shell, pale, 0.4 * bump(v - 0.5, 0.05)), dark, 0.75 * smooth(0.65, 1, u)) }); }
  k.tube([[0, 0.02, -0.37], [0, 0.11, -0.45], [0, 0.27, -0.56]], point(0.03, 0.06), { color: (t) => mix3(shell, dark, t) }, 10, 9);
  k.ball([0, -0.01, 0.16], [0.13, 0.09, 0.2], { color: mix3(shell, dark, 0.5) }, 9, 12); k.body(0, -0.36, line([0, 0.12], [1, 0.03]), line([0, 0.06], [1, 0.02]), () => 0, { color: mix3(shell, dark, 0.35) }, 9, 9);
  both((s) => {
    const m: P3 = [s * 0.025, -0.05, 0.26]; k.tube([m, [s * 0.04, -0.09, 0.36], [s * 0.03, -0.12, 0.42]], point(0.015, 0.3), { color: pale, pivot: m, axis: X, swing: 0.2 }, 7, 6);
    for (let i = 0; i < 4; i++) {
      const z = 0.22 - i * 0.06, a: P3 = [s * 0.07, -0.02, z], out = 0.07 + i * 0.035, arm: P3[] = [a, [s * (0.13 + i * 0.024), 0.06 + i * 0.012, 0.32 - i * 0.01], [s * (0.1 + out), 0.075 - i * 0.03, 0.47], [s * (0.07 + out), 0.0 - i * 0.05, 0.6 - i * 0.02]], o = { pivot: a, axis: [0.7, s * 0.7, 0] as P3, swing: 0.13, lag: i * 0.7, act: -0.05 }, kn = knee(arm, 2, 0.35, -0.75);
      k.tube(arm, joints(line([0, 0.02], [0.6, 0.025], [1, 0.011]), 6), { color: banded(shell, pale, 6), thin: 0.15, ...o, knee: kn }, 24, 8);
      for (let b = 0; b < 9; b++) { const t = b / 8, q = mix3(arm[2], arm[3], t), side = b % 2 ? 1 : -1; k.tube([q, add(q, [-s * 0.02 * (1 - t) + side * 0.016, -0.035, 0.03]), add(q, [-s * 0.045 * (1 - t) + side * 0.03, -0.085, 0.065])], point(0.0042, 0.25), { color: pale, thin: 0.7, ...o, knee: { ...kn!, bend: () => 1 } }, 4, 3); }
      const hip: P3 = [s * 0.075, -0.04, z - 0.03], leg: P3[] = [hip, [s * (0.16 + i * 0.012), -0.055, z], [s * (0.2 + i * 0.012), -0.13, z + 0.01], [s * (0.2 + i * 0.014), -STAND.offacolus, z + 0.03]]; k.tube(leg, joints(point(0.0165, 0.35), 5), { color: banded(shell, pale, 5), ...{ pivot: hip, axis: Y, swing: s * 0.32, lag: i * 1.3 + (s > 0 ? 0 : Math.PI), knee: knee(leg, 1, 0.45) } }, 17, 6);
    }
    for (let i = 0; i < 6; i++) { const z = 0.03 - i * 0.058, w = lerp(0.15, 0.06, i / 5), r: P3 = [s * w * 0.35, -0.035, z]; k.blade([[s * w * 0.15, -0.035, z], [s * w * 0.95, -0.03, z]], [[s * w * 0.2, -0.085, z - 0.07], [s * w * 0.85, -0.075, z - 0.075]], { color: [0.85, 0.45, 0.34], thin: 0.8, pivot: r, axis: X, swing: 0.36, lag: 2 + i * 0.6 }, 0.004, 5, 5, 0.5); }
  }); return k;
}
/** Tanazios dokeron: a short head with six pairs of horns, and some 64 rings with a pair of limbs under nearly every one. Blind. */
function tanazios(k: Kit): Kit {
  const shell: P3 = [0.52, 0.2, 0.13], dark: P3 = [0.17, 0.045, 0.05], pale: P3 = [0.92, 0.6, 0.4], N = 64, from = 0.385, to = -0.47, wide = line([0, 0.066], [0.2, 0.078], [0.6, 0.062], [1, 0.018]), wag = (t: number) => 0.004 + 0.03 * t * t, zed = (t: number) => lerp(from, to, t);
  k.body(from, to, (t) => wide(t) * (1 - 0.13 * Math.pow(Math.abs(Math.cos(t * N * Math.PI)), 5)), (t) => wide(t) * 0.5 * (1 - 0.1 * Math.pow(Math.abs(Math.cos(t * N * Math.PI)), 5)), () => 0, { color: (t, v) => mix3(mix3(shell, pale, 0.65 * smooth(0.22, 0.45, Math.abs(v - 0.5) < 0.25 ? 0.5 : 0)), dark, 0.6 * Math.pow(Math.abs(Math.cos(t * N * Math.PI)), 8) + 0.45 * bump(Math.min(v, 1 - v), 0.035)), side: wag }, Math.round(N * (k.detail > 0.8 ? 5 : 3)), cut(k, 14, 8));
  k.surface(cut(k, 16), cut(k, 26), (u, v) => { const a = (v - 0.5) * 2, z = lerp(0.5, 0.365, u), w = 0.108 * Math.pow(Math.max(0, 1 - ((z - 0.365) / 0.136) ** 2.2), 0.5) + 0.002; return [a * w, 0.004 + 0.05 * Math.sqrt(Math.max(0, 1 - Math.abs(a) ** 2.4)) * Math.sqrt(clamp((0.502 - z) / 0.06)) - 0.01 * bump(a, 0.18), z]; }, { color: (u, v) => mix3(mix3(shell, pale, 0.3 * smooth(0.72, 1, Math.abs(v - 0.5) * 2)), dark, 0.5 * bump(v - 0.5, 0.05) + 0.5 * smooth(0.9, 1, u)) });
  k.ball([0, -0.03, 0.43], [0.04, 0.024, 0.045], { color: mix3(shell, dark, 0.4) }, 7, 9); k.tube([[0, -0.03, 0.43], [0, -0.055, 0.42], [0, -0.075, 0.405]], point(0.018, 0.2), { color: shell }, 5, 7);
  both((s) => {
    // Three horns rise from each side of the front, two stand out at the side, and the back corner is drawn out behind.
    const horn = (a: P3, b: P3, c: P3, r = 0.011) => k.tube([[s * a[0], a[1], a[2]], [s * b[0], b[1], b[2]], [s * c[0], c[1], c[2]]], point(r, 0.08), { color: (t) => mix3(shell, pale, t) }, 9, 7);
    horn([0.03, 0.04, 0.485], [0.04, 0.07, 0.52], [0.045, 0.085, 0.565]); horn([0.06, 0.035, 0.47], [0.085, 0.065, 0.5], [0.115, 0.08, 0.53]); horn([0.085, 0.022, 0.45], [0.125, 0.04, 0.465], [0.165, 0.045, 0.475]); horn([0.1, 0.014, 0.42], [0.145, 0.026, 0.42], [0.185, 0.026, 0.405]); horn([0.105, 0.01, 0.39], [0.15, 0.016, 0.37], [0.185, 0.012, 0.33]); horn([0.1, 0.006, 0.37], [0.125, 0.008, 0.31], [0.13, 0.004, 0.23], 0.013);
    k.tube([[s * 0.025, -0.02, 0.48], [s * 0.035, -0.03, 0.51], [s * 0.04, -0.04, 0.53]], point(0.006, 0.4), { color: pale }, 5, 5); const f: P3 = [s * 0.045, -0.022, 0.465], way: P3[] = [f, [s * 0.09, -0.03, 0.55], [s * 0.12, -0.06, 0.64]]; k.tube(way, joints(point(0.0105, 0.35), 5), { color: banded(shell, pale, 5), thin: 0.2, pivot: f, axis: [0.3, s, 0], swing: 0.3, lag: s, knee: knee(way, 1, 0.2) }, 14, 6);
    const least = k.detail < 0.8 ? 3 : 4; for (let i = 0; i < 62; i++) {
      const t = (i + 0.5) / N, z = i < 2 ? 0.425 - i * 0.026 : zed(t), w = wide(t), L = (i < 2 ? 0.8 : 1) * lerp(1, 0.32, smooth(0.35, 1, t)) * smooth(-0.1, 0.05, t), hip: P3 = [s * w * 0.55, -0.02, z], out: P3[] = [hip, [s * (w * 0.6 + 0.032 * L), -0.03, z + 0.006], [s * (w * 0.55 + 0.045 * L), -0.022 - 0.062 * L, z + 0.012]], o = { pivot: hip, axis: X, swing: 0.42, lag: i * 0.42, side: wag(t) };
      k.tube(out, point(0.0062, 0.4), { color: pale, thin: 0.35, ...o }, least, least); k.blade([[s * (w * 0.62), -0.016, z + 0.005], [s * (w * 0.62), -0.016, z - 0.005]], [[s * (w * 0.75 + 0.05 * L), -0.03 - 0.012 * L, z - 0.006], [s * (w * 0.72 + 0.045 * L), -0.034 - 0.012 * L, z - 0.026]], { color: [0.95, 0.72, 0.55], thin: 0.8, ...o }, 0.002, 2, 2, 0);
      if (i > 20) k.tube([[s * w * 0.92, 0.004, z], [s * (w + 0.008), 0.004, z - 0.006], [s * (w + 0.014), 0.003, z - 0.014]], point(0.0032, 0.15), { color: pale, side: wag(t) }, 3, 3);
    }
    k.blade([[s * 0.004, 0, -0.47], [s * 0.016, 0, -0.465]], [[s * 0.012, 0, -0.56], [s * 0.05, 0, -0.55]], { color: pale, thin: 0.6, side: wag(1) }, 0.003, 6, 5);
  }); return k;
}
/** Kenostrychus clementsi: a bristle worm. Each ring has a big foot on each side, split in two, with a bundle of bristles on both halves and a small gill under the upper one. */
function kenostrychus(k: Kit): Kit {
  const skin: P3 = [0.72, 0.3, 0.28], dark: P3 = [0.3, 0.07, 0.12], gold: P3 = [0.95, 0.8, 0.45], N = 30, wide = line([0, 0.026], [0.12, 0.05], [0.55, 0.048], [1, 0.014]), sway = (t: number) => 0.035 + 0.025 * Math.abs(t - 0.3), zed = (t: number) => lerp(0.46, -0.48, t);
  k.body(0.46, -0.48, (t) => wide(t) * (1 - 0.15 * Math.pow(Math.abs(Math.cos(t * N * Math.PI)), 4)), (t) => wide(t) * 0.8 * (1 - 0.12 * Math.pow(Math.abs(Math.cos(t * N * Math.PI)), 4)), () => 0, { color: (t, v) => mix3(mix3(skin, [0.95, 0.55, 0.45], 0.4 * bump(v - 0.5, 0.2)), dark, 0.5 * Math.pow(Math.abs(Math.cos(t * N * Math.PI)), 6) + 0.6 * bump(Math.min(v, 1 - v), 0.05)), thin: 0.3, side: sway }, N * (k.detail > 0.8 ? 6 : 4), cut(k, 14, 8));
  const head = sway(0); k.ball([0, 0.012, 0.475], [0.022, 0.016, 0.026], { color: mix3(skin, dark, 0.2), side: head }, 7, 9); k.tube([[0, 0.02, 0.48], [0, 0.035, 0.51], [0, 0.04, 0.545]], point(0.005, 0.4), { color: gold, side: head, pivot: [0, 0.02, 0.48], axis: Y, loose: 0.2 }, 5, 5);
  both((s) => {
    k.tube([[s * 0.016, 0.018, 0.485], [s * 0.035, 0.03, 0.515], [s * 0.05, 0.028, 0.545]], point(0.0048, 0.4), { color: gold, side: head, pivot: [s * 0.016, 0.018, 0.485], axis: Y, loose: 0.2, lag: s }, 5, 5); k.tube([[s * 0.012, -0.002, 0.485], [s * 0.026, -0.014, 0.52], [s * 0.028, -0.034, 0.54]], point(0.0085, 0.5), { color: skin, side: head, pivot: [s * 0.012, 0, 0.485], axis: X, loose: 0.22, lag: 1 }, 6, 6);
    for (let i = 1; i < N; i++) {
      const t = (i + 0.5) / N, z = zed(t), w = wide(t), L = Math.pow(Math.sin(Math.PI * clamp(0.13 + t * 0.8)), 0.6), a: P3 = [s * w * 0.75, 0.0, z], o = { pivot: a, axis: Y, swing: s * 0.42, lag: -i * 0.66 + (s > 0 ? 0 : Math.PI), side: sway(t) }, few = k.detail < 0.8 ? 3 : 5;
      for (const [up, out] of [[1, 0.9], [-1, 1]]) {
        const lobe: P3 = [s * (w + 0.032 * L * out), up > 0 ? 0.02 : -0.02, z]; k.tube([a, [(a[0] + lobe[0]) / 2, lobe[1] * 0.8, z], lobe], (q) => lerp(0.016, 0.0095, q) * L, { color: (q) => mix3(skin, gold, 0.4 * q), thin: 0.4, ...o }, 4, 6);
        for (let b = 0; b < few; b++) { const f = b / (few - 1) - 0.5, l = 0.07 * L * (1 - 0.5 * Math.abs(f)); k.tube([lobe, add(lobe, [s * l * 0.6, up * 0.01 + f * 0.012, f * 0.03 - 0.006]), add(lobe, [s * l, up * 0.014 + f * 0.024 - (up < 0 ? 0.008 : 0), f * 0.055 - 0.02])], point(0.0024, 0.3), { color: gold, thin: 0.7, ...o }, 3, 3); }
      }
      k.tube([[s * (w + 0.014 * L), 0.004, z], [s * (w + 0.026 * L), -0.002, z - 0.008], [s * (w + 0.026 * L), 0.004, z - 0.018]], point(0.0055 * L, 0.4), { color: [0.95, 0.25, 0.2], thin: 0.7, ...o }, 4, 4);
    }
    k.tube([[s * 0.006, 0, -0.485], [s * 0.016, 0.004, -0.53], [s * 0.022, -0.002, -0.58]], point(0.004, 0.3), { color: gold, side: sway(1), pivot: [s * 0.006, 0, -0.485], axis: Y, loose: 0.2 }, 5, 4);
  }); return k;
}
/** A graptolite of the Silurian kind: one row of cups on a gently curved thread, its oldest end at +z. Which kinds drifted here is not known. */
function monograptid(k: Kit): Kit {
  const skin: P3 = [0.24, 0.13, 0.07], light: P3 = [0.62, 0.4, 0.18], N = 17, arc = (t: number): P3 => [0.16 * Math.sin((t - 0.12) * 2.1) ** 2 - 0.05, 0, lerp(0.48, -0.42, t)], way = Array.from({ length: 12 }, (_, i) => arc(i / 11));
  k.tube(way, line([0, 0.007], [0.5, 0.017], [1, 0.015]), { color: (t) => mix3(light, skin, t), thin: 0.4 }, 60, 8); k.tube([arc(0.99), add(arc(1), [0.01, 0, -0.06]), add(arc(1), [0.03, 0, -0.13])], point(0.0055, 0.4), { color: skin }, 6, 4); k.tube([arc(0), add(arc(0), [-0.006, 0, 0.03]), add(arc(0), [-0.01, 0, 0.055])], point(0.006, 0.1), { color: skin }, 4, 4);
  for (let i = 0; i < N; i++) {
    const t = (i + 0.4) / N, a = arc(t), g = lerp(0.45, 1, smooth(0, 0.5, t)), hook: P3[] = [a, add(a, [-0.035 * g, 0, -0.014]), add(a, [-0.066 * g, 0, -0.026]), add(a, [-0.078 * g, 0, -0.006])]; k.tube(hook, line([0, 0.013 * g], [0.6, 0.015 * g], [1, 0.0085 * g]), { color: (q) => mix3(skin, light, 0.3 + 0.7 * q), thin: 0.45 }, 9, 7);
    for (let b = 0; b < 6; b++) { const m = b < 3 ? 1 : -1, r = hook[3], e = (b % 3) - 1; k.tube([r, add(r, [-0.024 - 0.006 * e, m * 0.018, 0.012 + e * 0.012]), add(r, [-0.04 - 0.008 * e, m * 0.042, 0.02 + e * 0.028])], point(0.0025, 0.3), { color: [0.98, 0.82, 0.56], thin: 1, pivot: r, axis: Z, loose: m * 0.3, lag: i * 0.7 }, 4, 3); }
  } return k;
}
/** Carduispongia pedicula: a small sponge like a thistle, one unit high, standing on y = 0. A square net of spicules, long rays that curve upwards, and a tuft round the opening. */
function carduispongia(k: Kit): Kit {
  const flesh: P3 = [0.72, 0.68, 0.44], pale: P3 = [0.98, 0.95, 0.78], dark: P3 = [0.3, 0.28, 0.17], half = line([0, 0.05], [0.12, 0.15], [0.52, 0.3], [0.85, 0.2], [1, 0.12]), COLS = 40, ROWS = 21, at = (t: number, a: number, r = 1): P3 => [Math.sin(a) * half(t) * r, 0.02 + t * 0.94, Math.cos(a) * half(t) * r * 0.84];
  const net = (u: number, v: number) => Math.max(Math.pow(Math.abs(Math.cos(v * COLS * Math.PI)), 6), Math.pow(Math.abs(Math.cos(u * ROWS * Math.PI)), 6));
  k.surface(cut(k, ROWS * 3), cut(k, COLS * 3), (u, v) => at(u, v * TAU, 1 + 0.035 * net(u, v)), { color: (u, v) => mix3(mix3(dark, flesh, 0.55 + 0.3 * Math.sin(v * 19 + u * 7)), pale, 0.85 * net(u, v)), thin: 0.45 });
  k.surface(cut(k, 9), cut(k, 30), (u, v) => { const a = v * TAU, r = lerp(1, 0.55, Math.min(1, u * 1.6)), p = at(1, a, r); p[1] -= u > 0.4 ? 0.14 * smooth(0.4, 1, u) : 0; return [p[0] * (u > 0.8 ? 0.3 : 1), p[1], p[2] * (u > 0.8 ? 0.3 : 1)]; }, { color: (u) => mix3(flesh, [0.1, 0.09, 0.06], smooth(0.3, 0.8, u)), thin: 0.2 });
  for (let i = 0; i < 54; i++) { const t = 0.1 + 0.8 * ((i * 0.7548777) % 1), a = ((i * 0.5698403) % 1) * TAU, p = at(t, a, 1), e: P3 = [Math.sin(a), 0, Math.cos(a)], L = 0.13 + 0.1 * Math.sin(i * 3.1) ** 2; k.tube([p, add(p, [e[0] * L * 0.55, L * 0.12, e[2] * L * 0.55]), add(p, [e[0] * L * 0.85, L * 0.75, e[2] * L * 0.85])], point(0.0058, 0.15), { color: pale, thin: 0.5 }, 6, 4); }
  for (let i = 0; i < 46; i++) { const a = i * 2.39996, r = 0.75 + 0.35 * ((i * 0.618) % 1), p = at(0.97, a, r), L = 0.09 + 0.05 * Math.sin(i * 2.2) ** 2; k.tube([p, add(p, [Math.sin(a) * L * 0.15, L * 0.6, Math.cos(a) * L * 0.15]), add(p, [Math.sin(a) * L * 0.4, L, Math.cos(a) * L * 0.4])], point(0.0045, 0.15), { color: pale, thin: 0.5 }, 4, 3); }
  for (let i = 0; i < 16; i++) { const a = i * 2.39996; k.tube([at(0.03, a, 0.8), [Math.sin(a) * 0.07, -0.05, Math.cos(a) * 0.07], [Math.sin(a) * 0.1, -0.14, Math.cos(a) * 0.1]], point(0.005, 0.2), { color: pale }, 4, 3); } return k;
}

const MAKE: Record<string, { build: (k: Kit) => Kit; habit: Habit; /** Its sides are seen through from both sides at once. */ glassy?: boolean }> = {
  ...Object.fromEntries(PAULINE.map((_, i) => [`pauline${i}`, { build: (k: Kit) => pauline(k, i), habit: { roughness: 0.2, coat: 1, grain: 0.35, clear: true, tuck: 0.9 }, glassy: true }])),
  nymphatelina: { build: nymphatelina, habit: { roughness: 0.22, coat: 1, grain: 0.3, clear: true, tuck: 0.9 }, glassy: true },
  haliestes: { build: haliestes, habit: { roughness: 0.34, coat: 0.7, grain: 0.5 } },
  aquilonifer: { build: (k) => aquilonifer(k, 10), habit: { gait: 'walk', roughness: 0.36, coat: 0.7 } }, aquilonifer0: { build: (k) => aquilonifer(k, 0), habit: { gait: 'walk', roughness: 0.36, coat: 0.7 } },
  sollasina: { build: sollasina, habit: { gait: 'walk', roughness: 0.55, coat: 0.3, crawl: true, tuck: 0.4 } },
  offacolus: { build: offacolus, habit: { gait: 'walk', roughness: 0.34, coat: 0.7 } }, tanazios: { build: tanazios, habit: { gait: 'walk', wave: 5, roughness: 0.34, coat: 0.7 } }, kenostrychus: { build: kenostrychus, habit: { gait: 'walk', wave: 8, roughness: 0.3, coat: 0.9, grain: 0.4 } },
  graptolite: { build: monograptid, habit: { roughness: 0.4, coat: 0.6 } }, carduispongia: { build: carduispongia, habit: { roughness: 0.7, coat: 0.2 } },
};
export const HEREFORDSHIRE_IDS = Object.keys(MAKE);
export const herefordshireKit = (id: string, detail = 1): Kit => MAKE[id].build(new Kit(detail));
export const herefordshireHabit = (id: string): Habit => MAKE[id].habit;
export function herefordshireFlock(id: string, count: number, detail = 1): Flock {
  const m = MAKE[id], f = new Flock(count, m.build(new Kit(detail)), m.habit);
  if (m.glassy) { const skin = f.mesh.material as unknown as { forceSinglePass: boolean }; skin.forceSinglePass = true; } // the inside comes first in the mesh, so one pass draws it right
  return f;
}
