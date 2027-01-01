/** The path that a long body follows: where its head has been, in steps, so that every segment goes round a trunk where the head went round it. */
export class Path {
  readonly points: { x: number; z: number }[] = []; private step = 1;
  lay(x: number, z: number, yaw: number, length: number): void { this.step = length / 46; this.points.length = 0; for (let i = 0; i < 56; i++) this.points.push({ x: x - Math.sin(yaw) * i * this.step, z: z - Math.cos(yaw) * i * this.step }); }
  /** Brings the front to a new place. True if it was so far that the body was laid anew. */
  move(x: number, z: number, length: number): void { const P = this.points; this.step = length / 46; if (!P.length) return; for (let n = 0; n < 60; n++) { const a = P[1] ?? P[0], dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz); if (d < this.step * 2) { P[0].x = x; P[0].z = z; return; } const k = this.step / d; P[0].x = a.x + dx * k; P[0].z = a.z + dz * k; P.unshift({ x, z }); if (P.length > 56) P.pop(); } P[0].x = x; P[0].z = z; }
  /** The place and the heading at a distance behind the front. */
  at(d: number): { x: number; z: number; yaw: number } { const P = this.points; let left = d; for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], l = Math.hypot(a.x - b.x, a.z - b.z); if (left <= l || i === P.length - 2) { const t = l > 1e-5 ? left / l : 0; return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, yaw: Math.atan2(a.x - b.x, a.z - b.z) }; } left -= l; } return { ...P[0], yaw: 0 }; }
  /** Turns the whole body round a point of it. */
  turn(angle: number, pivot: { x: number; z: number }): void { const s = Math.sin(angle), c = Math.cos(angle); for (const p of this.points) { const x = p.x - pivot.x, z = p.z - pivot.z; p.x = pivot.x + x * c + z * s; p.z = pivot.z + z * c - x * s; } }
  /** Pushes the body back along the way it came. */
  back(d: number): void { const P = this.points, n = P.length; let left = d; while (left > 0 && P.length > 3) { const l = Math.hypot(P[0].x - P[1].x, P[0].z - P[1].z); if (l > left) { const t = left / l; P[0].x += (P[1].x - P[0].x) * t; P[0].z += (P[1].z - P[0].z) * t; break; } left -= l; P.shift(); } while (P.length < n) { const a = P[P.length - 1], b = P[P.length - 2], l = Math.hypot(a.x - b.x, a.z - b.z) || 1; P.push({ x: a.x + ((a.x - b.x) / l) * this.step, z: a.z + ((a.z - b.z) / l) * this.step }); } }
  /** Carries the whole body along. */
  shift(x: number, z: number): void { for (const p of this.points) { p.x += x; p.z += z; } }
}
