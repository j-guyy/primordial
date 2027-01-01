/** A visual reconstruction of the two wet patches left by a haul. Lengths are centimetres.
 * The river takes each patch away as it floods that part of the bank. */
export const HANDS = 24;
interface Print { x: number; z: number; y: number; dx: number; dz: number; yaw: number; radius: number; age: number }
type Ground = (x: number, z: number) => number;

export class GreenlandTracks {
  readonly marks: Print[] = [];
  plant(x: number, z: number, yaw: number, length: number, level: number, ground: Ground): void {
    const s = Math.sin(yaw), c = Math.cos(yaw);
    for (const side of [-1, 1]) {
      const X = x + length * (0.27 * s + 0.13 * c * side), Z = z + length * (0.27 * c - 0.13 * s * side);
      const y = ground(X, Z);
      if (y <= level) continue;
      if (this.marks.length >= HANDS) this.marks.shift();
      const radius = length * 0.048;
      const dx = (ground(X + radius, Z) - ground(X - radius, Z)) / (2 * radius);
      const dz = (ground(X, Z + radius) - ground(X, Z - radius)) / (2 * radius);
      this.marks.push({ x: X, z: Z, y, dx, dz, yaw: yaw + side * 0.32, radius, age: 0 });
    }
  }
  update(dt: number, level: number): void {
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const m = this.marks[i];
      m.age += dt;
      if (m.age >= 24 || m.y <= level) this.marks.splice(i, 1);
    }
  }
}
