import type { Vec } from './flight.ts';

/** How the ground moves, on a coarse net over the whole Earth. Made by tools/timeline.py; free of graphics so that it can be tested. */
export const NET = { w: 192, h: 96, across: 12, step: 5, fastest: 0.5 };

/** Reads one small map out of the sheet: for every point the turn of its block over a step, as an axis times an angle, on the globe's axes. */
export function unpack(sheet: { data: ArrayLike<number>; width: number }, i: number): Float32Array {
  const { w, h, across, fastest } = NET, out = new Float32Array(w * h * 3), x0 = (i % across) * w, y0 = Math.floor(i / across) * h;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) { const v = (sheet.data[((y0 + y) * sheet.width + x0 + x) * 4 + c] - 128) / 127; out[(y * w + x) * 3 + c] = v * Math.abs(v) * fastest; }
  return out;
}
/** The direction of a point of the net, with the first row in the north. */
export function direction(x: number, y: number): Vec { const a = Math.PI * (0.5 - (y + 0.5) / NET.h), o = Math.PI * 2 * ((x + 0.5) / NET.w - 0.5); return [Math.cos(a) * Math.sin(o), Math.sin(a), Math.cos(a) * Math.cos(o)]; }

/** Moves a point by a part of the turn that the net gives for where it is. Changes `p`. */
function push(net: Float32Array, p: Vec, part: number): void {
  const { w, h } = NET, fx = (Math.atan2(p[0], p[2]) / (Math.PI * 2) + 0.5) * w - 0.5, fy = Math.max(0, Math.min(h - 1.001, (0.5 - Math.asin(Math.max(-1, Math.min(1, p[1]))) / Math.PI) * h - 0.5)), x = Math.floor(fx), y = Math.floor(fy), u = fx - x, v = fy - y;
  const a = (y * w + (x + w) % w) * 3, b = (y * w + (x + 1 + w) % w) * 3, c = a + w * 3, d = b + w * 3, k = (i: number) => ((net[a + i] * (1 - u) + net[b + i] * u) * (1 - v) + (net[c + i] * (1 - u) + net[d + i] * u) * v) * part;
  const X = k(0), Y = k(1), Z = k(2), qx = p[0] + Y * p[2] - Z * p[1], qy = p[1] + Z * p[0] - X * p[2], qz = p[2] + X * p[1] - Y * p[0], l = Math.hypot(qx, qy, qz); p[0] = qx / l; p[1] = qy / l; p[2] = qz / l;
}

/** The movement between two maps that lie several steps apart, for the time until those between them have arrived. `net` gives the step that starts at a time. */
export function across(net: (from: number) => Float32Array, a: number, b: number): Float32Array {
  const { w, h, step } = NET; if (b - a <= step) return net(a);
  const out = new Float32Array(w * h * 3), middle = (a + b) / 2, down: [Float32Array, number][] = [], up: [Float32Array, number][] = [];
  for (let t = middle; t > a + 0.01;) { const from = Math.ceil(t / step - 1e-6) * step - step, to = Math.max(a, from); down.push([net(from), -(t - to) / step]); t = to; }
  for (let t = middle; t < b - 0.01;) { const from = Math.floor(t / step + 1e-6) * step, to = Math.min(b, from + step); up.push([net(from), (to - t) / step]); t = to; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = direction(x, y), q: Vec = [...p]; for (const [n, k] of down) push(n, p, k); for (const [n, k] of up) push(n, q, k);
    // The shortest turn from the one place to the other.
    const cx = p[1] * q[2] - p[2] * q[1], cy = p[2] * q[0] - p[0] * q[2], cz = p[0] * q[1] - p[1] * q[0], s = Math.hypot(cx, cy, cz), k = s > 1e-7 ? Math.atan2(s, p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) / s : 1, i = (y * w + x) * 3; out[i] = cx * k; out[i + 1] = cy * k; out[i + 2] = cz * k;
  }
  return out;
}
