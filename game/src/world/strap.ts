import { clamp, lerp } from '../core/noise.ts';
import type { Kit, P3 } from '../creature/kit.ts';

const mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** A strap of a leaf along a curve. `over` is which way its flat side looks. */
export function strap(k: Kit, at: (t: number) => P3, side: P3, w: number, root: P3, tip: P3, n = 6, thin = 0.6): void { k.surface(n, 1, (t, v) => { const p = at(t), s = (v - 0.5) * w * Math.sin(Math.PI * clamp(0.14 + 0.84 * t)) ** 0.7; return [p[0] + side[0] * s, p[1] + side[1] * s + Math.abs(v - 0.5) * w * 0.25, p[2] + side[2] * s]; }, { color: (t) => mix3(root, tip, t), thin }); }
