import * as THREE from 'three/webgpu';
import { CAIRO, cairoFlock } from '../creature/cairo-fish.ts';
import type { Model } from '../ui/studio.ts';
import { fish } from './greenland-models.ts';

const gape = (t: number) => Math.min(1, Math.max(0.03, Math.sin(t * 0.9) * 3 - 1.9));
/** The animals of the flooded wood on the turntable. `open` holds the jaws at one place. */
export const cairoModels = (_texture = 512, open?: number): Record<string, () => Model> => ({ 'cairo-lobefin': fish('eusthenodon', open === undefined ? () => ({ speed: 0.4 }) : () => ({ speed: 0.4, jaw: open })), ...Object.fromEntries(Object.entries(CAIRO).map(([id, m]) => [id, (): Model => {
  const f = cairoFlock(id, 1, 2), group = new THREE.Group(), y = 2.4; let t = 0; group.add(f.mesh);
  return { group, size: 4.4, mid: y, live: (dt) => { t += dt; f.set(0, { x: 0, y, z: 0 }, m.long ?? 8, 0, m.pitch ?? 0.04, t * (m.beat ?? 4), m.effort ?? 0.6, open ?? (m.act === 'still' ? 0 : gape(t)), 0, 0); } };
}])) });
