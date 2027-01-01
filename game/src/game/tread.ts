import { lerp } from '../core/noise.ts';
import { type Footing, type V3 } from '../world/footing.ts';

/** How far a leg stays clear of a stem. */ const CLEAR = 0.3;
/**
 * Where a foot of a long, low animal comes down: on a fallen stem if one lies there, and never with a stem between it and its hip. The leg reaches past
 * the stem on the nearer side, and where that would be too far along the body it stops short of it.
 */
export function tread(on: Footing, body: { p: V3; ahead: V3 }, length: number, p: V3, hip: V3 = body.p, /** For a foot that is down already: it stays where it is if nothing is in its way. */ keep = false): V3 {
  const H = (x: number, z: number): number => on.ground.height(x, z), l = Math.hypot(body.ahead[0], body.ahead[2]) || 1, ax = body.ahead[0] / l, az = body.ahead[2] / l;
  const top = (x: number, z: number): V3 => { const g = H(x, z), most = length * 0.2; let y = g; const n = on.stems.near([x, g + most, z], most + 1, (s) => !!s.lies && s.kind !== 'prototaxites'); if (n) { const d = Math.hypot(x - n.middle[0], z - n.middle[2]); if (d < n.r) y = n.middle[1] + Math.sqrt(n.r * n.r - d * d); } return [x, y > g && y < g + most * 1.1 ? y : g, z]; };
  // Seen from above and from the hip: so far along the body, and so far out from it.
  const dx = p[0] - hip[0], dz = p[2] - hip[2], along = dx * ax + dz * az, out = -dx * az + dz * ax, side = Math.sign(out) || 1, far = Math.abs(out), y = H(hip[0], hip[2]) + 1; let to = along, reach = far;
  for (let turn = 0; turn < 4; turn++) {
    const x = hip[0] + ax * to - az * reach * side, z = hip[2] + az * to + ax * reach * side, long = Math.hypot(to, reach), n = Math.ceil(long / 0.8); let hit: ReturnType<typeof on.stems.near> = null, k = 1;
    for (; k <= n && !hit; k++) hit = on.stems.near([lerp(hip[0], x, k / n), y, lerp(hip[2], z, k / n)], CLEAR, (s) => !s.lies);
    if (!hit) break; const mx = hit.middle[0] - hip[0], mz = hit.middle[2] - hip[2], a = mx * ax + mz * az, o = (-mx * az + mz * ax) * side, d = Math.hypot(a, o), wide = Math.asin(Math.min(0.99, (hit.r + CLEAR * 1.2) / (d || 1))), now = Math.atan2(to, reach), its = Math.atan2(a, o);
    // Turned about its hip until it clears the stem, if it does not have to turn far.
    const next = its + (now < its ? -wide : wide); if (turn < 2 && Math.abs(next - Math.atan2(along, far)) < 0.75 && Math.abs(next) < 1.45) { const r = Math.hypot(along, far); to = Math.sin(next) * r; reach = Math.cos(next) * r; }
    else { const r = Math.hypot(along, far) || 1, short = Math.max(length * 0.04, d - hit.r - CLEAR); to = (along / r) * Math.min(r, short); reach = (far / r) * Math.min(r, short); }
  }
  if (keep && to === along && reach === far) return p; const x = hip[0] + ax * to - az * reach * side, z = hip[2] + az * to + ax * reach * side, q = top(x, z); return keep ? [x, Math.max(p[1], q[1]), z] : q;
}
