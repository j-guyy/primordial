import { clamp, lerp, smooth } from '../core/noise.ts';
import { both, Kit, type P3, type Part } from './kit.ts';

/** Shapes and paints that the animals of Herefordshire and Ludford Lane share. */
export const X: P3 = [1, 0, 0], Y: P3 = [0, 1, 0], Z: P3 = [0, 0, 1], TAU = Math.PI * 2;
export const mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const add = (a: P3, b: P3, k = 1): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const EYE: P3 = [0.028, 0.02, 0.03];
export const cut = (k: Kit, n: number, least = 5) => Math.max(least, Math.round(n * Math.max(0.5, k.detail)));
export const point = (r: number, tip = 0.15) => (t: number) => r * lerp(1, tip, t);
export const bump = (d: number, w: number) => Math.exp(-((d / w) ** 2));
/** An outline through a few points: share of the way along, and the size there. */
export const line = (...p: [number, number][]) => (t: number): number => { for (let i = 1; i < p.length; i++) if (t <= p[i][0] || i === p.length - 1) { const u = clamp((t - p[i - 1][0]) / (p[i][0] - p[i - 1][0])); return lerp(p[i - 1][1], p[i][1], u * u * (3 - 2 * u)); } return 0; };
/** How far below its middle the feet of each walking animal are, as a share of its length: put its middle this high above the mud. */
export const STAND = { haliestes: 0.6, aquilonifer: 0.155, sollasina: 0.3, offacolus: 0.21, tanazios: 0.084, kenostrychus: 0.046, carimersa: 0.16, xylokorys: 0.15, thanahita: 0.17, punk: 0.094, emo: 0.112, dalmanites: 0.085, bdellacoma: 0.085, protaster: 0.03, platyceras: 0.02 };
/** Drawn in at every joint, so that a limb looks like a chain of pieces. */
export const joints = (r: (t: number) => number, n: number, deep = 0.3) => (t: number) => r(t) * (1 - deep * Math.pow(Math.abs(Math.cos(t * n * Math.PI)), 8));
/** Paint for such a limb, darker at each joint. */
export const banded = (a: P3, b: P3, n: number, dark = 0.45) => (t: number): P3 => { const c = mix3(a, b, t), d = 1 - dark * Math.pow(Math.abs(Math.cos(t * n * Math.PI)), 8); return [c[0] * d, c[1] * d, c[2] * d]; };
/** A second joint at one of the points of a limb's path. */
export const knee = (path: P3[], i: number, rise: number, act = 0): Part['knee'] => { const at = i / (path.length - 1); return { at: path[i], bend: (u) => smooth(at - 0.07, at + 0.07, u), rise, act }; };

export interface Valve { top: number; deep: number; /** Half the width at a place along the hinge (-0.5 to 0.5) and a share of the way down. */ wide: (z: number, d: number) => number; /** How far the surface is drawn back and up there. */ pull?: (z: number, d: number) => [number, number]; gape: number; paint: (z: number, d: number) => P3; thin: number; tail?: number }
/** How the outline of a valve closes at its ends, below a long straight hinge. */
export const close = (z: number, n = 4.2) => Math.pow(Math.max(1e-4, 1 - Math.abs(2 * z) ** n), 0.44);
export function valves(k: Kit, V: Valve): void {
  const G = V.gape, c = Math.cos(G), n = Math.sin(G);
  both((s) => k.surface(cut(k, 30), cut(k, 46), (u, v) => {
    const z = (0.5 * Math.sin((v - 0.5) * 2.9)) / Math.sin(1.45), d = 0.5 - 0.5 * Math.cos(Math.PI * u), e = close(z), [back, up] = V.pull?.(z, d) ?? [0, 0], x = 0.002 + V.wide(z, d) * Math.pow(Math.sin(Math.PI * clamp(d ** 0.85, 0.0001, 0.9999)), 0.55) * Math.pow(e, 0.8) + 0.008 * bump(d - 0.955, 0.03) * e, h = V.deep * d * e;
    return [s * (x * c + h * n), V.top - h * c + x * n + up * e, z - back];
  }, { color: (u, v) => V.paint((0.5 * Math.sin((v - 0.5) * 2.9)) / Math.sin(1.45), 0.5 - 0.5 * Math.cos(Math.PI * u)), thin: V.thin, pivot: [0, V.top, 0], axis: Z, act: -s * (G - 0.02) }));
}
