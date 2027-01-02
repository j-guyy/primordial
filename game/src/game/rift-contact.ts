/** Three overlapping round sections along a lake animal, from the tail base
 * to the shoulders. Flexible tail tips and jaws remain free for propulsion
 * and bites. Only the passing animal yields. Never move a player's controls. */
interface Shape { x: number; y: number; z: number; L: number; yaw?: number; pitch?: number }
export function giveRoom(a: Shape, b: Shape, limit = Infinity): void {
  const reach = (a.L + b.L) * 0.43;
  if (a === b || Math.abs(a.x - b.x) > reach || Math.abs(a.z - b.z) > reach || Math.abs(a.y - b.y) > reach) return;
  const ax = Math.sin(a.yaw ?? 0), az = Math.cos(a.yaw ?? 0), bx = Math.sin(b.yaw ?? 0), bz = Math.cos(b.yaw ?? 0);
  const pa = a.pitch ?? 0, pb = b.pitch ?? 0;
  let deepest = 0, dx = 0, dz = 0;
  for (let i = -1; i <= 1; i++) {
    const u = i * a.L * 0.23, flat = u * Math.cos(pa);
    for (let j = -1; j <= 1; j++) {
      const v = j * b.L * 0.23, other = v * Math.cos(pb);
      const y = a.y - b.y + u * Math.sin(pa) - v * Math.sin(pb);
      const r = (i === 0 ? 0.155 : 0.125) * a.L + (j === 0 ? 0.155 : 0.125) * b.L;
      if (Math.abs(y) >= r) continue;
      const x = a.x - b.x + ax * flat - bx * other, z = a.z - b.z + az * flat - bz * other;
      const room = Math.sqrt(r * r - y * y), distance = Math.hypot(x, z);
      if (room - distance <= deepest) continue;
      deepest = room - distance;
      // If two centres coincide, slip sideways along the other body.
      dx = distance < 1e-6 ? bz : x / distance;
      dz = distance < 1e-6 ? -bx : z / distance;
    }
  }
  const move = Math.min(deepest, limit);
  a.x += dx * move; a.z += dz * move;
}
