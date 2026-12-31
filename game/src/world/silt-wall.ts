import { uniform } from 'three/tsl';
import type { Front } from '../game/pounce.ts';
import { clamp } from '../core/noise.ts';
import { Dust } from './dust.ts';

const DARK = [0.075, 0.058, 0.04], PALE = [0.27, 0.215, 0.15], FAR = [0.045, 0.2, 0.24];
/** Draws a wall of silt that rolls over the floor: puffs that boil up at its foot, lean over at the top and fall back. */
export class SiltWall {
  private dust: Dust; private count: number; private clock = 0;
  constructor(low: boolean) { this.count = low ? 190 : 330; this.dust = new Dust(this.count, { near: uniform(16), soft: 0.05, fog: false }); }
  get mesh() { return this.dust.mesh; }
  update(dt: number, f: Front | null, me: { x: number; z: number }, ground: (x: number, z: number) => number): void {
    this.clock += dt; if (!f) { this.dust.send(); return; } const s = Math.sin(f.angle), c = Math.cos(f.angle), mid = Math.round(f.across(me) / 26), rows = 30, start = clamp(f.clock / 3);
    for (let i = 0; i < this.count; i++) {
      const col = i % rows, layer = Math.floor(i / rows), seed = Math.sin((mid + col - rows / 2) * 12.9 + layer * 78.2) * 43758.5, r = seed - Math.floor(seed), side = (mid + col - rows / 2 + r) * 26, life = (this.clock * (0.16 + 0.1 * r) + r * 7 + layer * 0.13) % 1;
      const up = Math.sin(life * Math.PI * 0.62) * f.top * (0.5 + 0.5 * r), back = -10 - life * (24 + layer * 9) + 16 * Math.sin(life * 3.1), a = f.at + back, x = a * s + side * c, z = a * c - side * s, shade = clamp(up / f.top) * 0.75 + 0.25 * r, haze = clamp((Math.hypot(x - me.x, z - me.z) - 60) / 420) * 0.85;
      this.dust.add(x, ground(x, z) + up * start, z, 34 + 34 * life + 14 * r, [0, 1, 2].map((k) => { const v = DARK[k] + (PALE[k] - DARK[k]) * shade; return v + (FAR[k] - v) * haze; }), 0.86 * start * Math.min(1, life * 7) * Math.min(1, (1 - life) * 4));
    }
    this.dust.send();
  }
}
