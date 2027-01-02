/** Horizontal contact for animals walking on the same ground. A trunk, shoulders and
 * hips leave the jaws free to bite and the flexible tip of the tail free to bend. */
interface Footprint { x: number; z: number; yaw: number; L: number }
const along = [0, 0.217, -0.15], radius = [0.2, 0.11, 0.12];

/** Resolve the deepest overlap once, along its normal, without changing either heading.
 * A player yields to a charging animal instead of steering it by pushing against it. */
export function makeRoom(a: Footprint, b: Footprint, player = false): boolean {
  const x = a.x - b.x, z = a.z - b.z, size = a.L + b.L;
  if (x*x + z*z >= (size * 0.34) ** 2 || size <= 0) return false;
  const ax = Math.sin(a.yaw) * a.L, az = Math.cos(a.yaw) * a.L;
  const bx = Math.sin(b.yaw) * b.L, bz = Math.cos(b.yaw) * b.L;
  let depth = 0, nx = 0, nz = 0;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const dx = x + ax * along[i] - bx * along[j], dz = z + az * along[i] - bz * along[j];
    const gap = Math.sqrt(dx * dx + dz * dz);
    const overlap = (player && !i ? 0.135 : radius[i]) * a.L + (player && !j ? 0.15 : radius[j]) * b.L - gap;
    if (overlap <= depth) continue;
    depth = overlap;
    nx = gap > 1e-6 ? dx / gap : Math.cos(b.yaw);
    nz = gap > 1e-6 ? dz / gap : -Math.sin(b.yaw);
  }
  if (!depth) return false;
  const move = player ? depth : Math.min(depth * b.L / size, a.L * 0.12);
  a.x += nx * move; a.z += nz * move;
  if (!player) {
    const other = Math.min(depth * a.L / size, b.L * 0.12);
    b.x -= nx * other; b.z -= nz * other;
  }
  return true;
}
