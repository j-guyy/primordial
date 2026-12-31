import { lerp, smooth } from '../core/noise.ts';
import { both, Flock, Kit, type P3 } from '../creature/kit.ts';

/** Rough models for the tests only, 1 unit long, head towards +z. All colours are guesses. */
const mix3 = (a: P3, b: P3, t: number): P3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], X: P3 = [1, 0, 0];

/** The two combs that work together as a net, made larger than life so that a phone shows whether they are spread. `act` 1 spreads them, 0 folds them under the belly. */
export function netFlock(): Flock {
  const k = new Kit(1), base: P3 = [0.5, 0.24, 0.12], tip: P3 = [0.98, 0.78, 0.46];
  both((s) => { for (let i = 0; i < 5; i++) { const root: P3 = [s * 0.03, -0.05, 0.45 - i * 0.022], out = 0.02 + i * 0.03; k.surface(9, 20, (u, v) => { const q = v - 0.5; return [root[0] + s * (out * u + 0.05 * q * u + 0.012), root[1] - 0.012 * Math.sin(u * 3) + 0.004 * i, root[2] - 0.2 * u * (1 - 0.35 * q * q) + q * 0.02]; }, { color: (u, v) => mix3(base, tip, u * (0.35 + 0.65 * Math.abs(Math.sin(v * 62)))), thin: (u) => 0.25 + 0.6 * u, pivot: root, axis: X, act: -1.55 - i * 0.07, lag: i * 0.35 }); } });
  return new Flock(1, k, { wave: 3, roughness: 0.4, coat: 0.4 });
}

/** Ampyx: no eyes, a swollen middle to the head, six body segments, and three long spines, one straight ahead and two swept back past the tail. */
export function ampyxFlock(count: number): Flock {
  const k = new Kit(1), shell: P3 = [0.42, 0.24, 0.13], pale: P3 = [0.78, 0.55, 0.32], dark: P3 = [0.12, 0.06, 0.04], HEAD = 0.08, TAIL = -0.24;
  const wide = (z: number) => (z > HEAD ? 0.36 * Math.pow(Math.max(0, 1 - ((z - HEAD) / (0.5 - HEAD)) ** 1.6), 0.62) : z > TAIL ? lerp(0.3, 0.33, smooth(TAIL, HEAD, z)) : 0.3 * Math.pow(Math.max(0, 1 - ((TAIL - z) / 0.26) ** 1.5), 0.75));
  const back = (z: number, x: number) => { const w = Math.max(1e-4, wide(z)), u = Math.min(1, Math.abs(x) / w); let y = 0.03 + 0.07 * Math.pow(w / 0.36, 0.8) * Math.pow(1 - u ** 2.2, 0.8), d = 0; if (z > HEAD) { const g = Math.hypot(x / 0.1, (z - 0.27) / 0.2); y += 0.12 * Math.sqrt(Math.max(0, 1 - g * g)); d = 0.6 * Math.exp(-(((g - 1) / 0.12) ** 2)); } else { const t = ((HEAD - z) / (z > TAIL ? 0.0534 : 0.045)) % 1, r = Math.sin(Math.PI * t); y += 0.05 * Math.sqrt(Math.max(0, 1 - (x / 0.085) ** 2)) + 0.018 * r ** 0.7; d = 0.7 * Math.exp(-((Math.min(t, 1 - t) / 0.14) ** 2)); } return { y, d }; };
  k.surface(80, 28, (u, v) => { const z = 0.5 - u, x = (2 * v - 1) * wide(z); return [x, back(z, x).y, z]; }, { color: (u, v) => { const z = 0.5 - u, x = (2 * v - 1) * wide(z), b = back(z, x); return mix3(mix3(shell, pale, Math.min(1, b.y * 3.6)), dark, b.d * 0.8); } });
  const horn = (t: number) => 0.021 * (1 - 0.85 * t); k.tube([[0, 0.12, 0.44], [0, 0.13, 0.8], [0, 0.12, 1.2], [0, 0.1, 1.58]], horn, { color: (t) => mix3(pale, shell, t) }, 14, 7);
  both((s) => { k.tube([[s * 0.31, 0.035, 0.12], [s * 0.46, 0.04, -0.12], [s * 0.5, 0.05, -0.8], [s * 0.42, 0.06, -1.9]], horn, { color: (t) => mix3(pale, shell, t) }, 22, 7);
    for (let i = 0; i < 9; i++) { const z = 0.24 - i * 0.065, hip: P3 = [s * 0.07, 0.05, z]; k.tube([hip, [s * 0.24, 0.07, z - 0.01], [s * 0.37, 0.03, z - 0.02], [s * 0.42, 0, z - 0.03]], (t) => 0.013 * (1 - 0.6 * t), { color: shell, thin: 0.4, pivot: hip, axis: [0, 1, 0], swing: s * 0.3, lag: i * 0.7 }, 6, 5); } });
  return new Flock(count, k, { gait: 'walk', roughness: 0.45, coat: 0.5 });
}
