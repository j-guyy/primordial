import { rng, smooth } from '../core/noise.ts';

/** An imagined morning at Joggins. Fine plant debris settles in the still air,
 * then lifts briefly in small gusts. All distances are in centimetres. */
const radius = 170, gold = [1.1, 0.94, 0.64] as const;
type Spot = { x: number; y: number; z: number };
interface Cloud {
  add(x: number, y: number, z: number, size: number, color: readonly number[], opacity: number): void;
  send(): void;
}
const wrap = (x: number) => x - 2 * radius * Math.floor((x + radius) / (2 * radius));

export const MOTES = 420;
export class JogginsMotes {
  private seeds = (() => {
    const r = rng(3187), offset = () => (2 * r() - 1) * radius;
    return Array.from({ length: MOTES }, () => ({
      x: offset(), y: offset(), z: offset(), phase: r() * 6.28, speed: 1.2 + 4 * r(), size: 0.16 + 0.38 * r() ** 2,
    }));
  })();

  draw(cloud: Cloud, eye: Spot, t: number, light: number): void {
    const visible = light * smooth(0, 6, eye.y);
    if (visible > 0) for (const s of this.seeds) {
      // Wrap beyond the fade distance. Looking around or moving the camera never carries the debris with it.
      const x = wrap(s.x + 3 * t + 8 * Math.sin(t * 0.48 + s.phase) - eye.x);
      const y = wrap(s.y - t * s.speed + 5 * Math.sin(t * 0.61 + s.phase) - eye.y);
      const z = wrap(s.z + 5 * Math.cos(t * 0.4 + s.phase) - eye.z);
      const d2 = x * x + y * y + z * z;
      if (d2 >= radius * radius) continue;
      const h = eye.y + y;
      const fade = smooth(radius * radius, 104 * 104, d2) * smooth(2, 15, h);
      cloud.add(eye.x + x, h, eye.z + z, s.size, gold, 0.57 * fade * visible);
    }
    cloud.send();
  }
}
