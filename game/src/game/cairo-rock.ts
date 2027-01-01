import { cairoFlock } from '../creature/cairo-fish.ts';
import { bony, Known, only } from '../creature/known.ts';
import { BURIALS, dateText, epoch, PLACE, PLACE_SOURCE, REST, TOLD, YEARS } from '../data/cairo-burial.ts';
import type { Rock } from '../ui/fossil.ts';
import { FloorYears } from '../ui/floor-years.ts';
import type { Story } from './stump-ending.ts';

/** The silt that the flood left on the floor of the wood at Cairo, as stone: green-grey and plain, with the dark armour of a fish in it. */
export const SILTSTONE: Rock = {
  drawn: { groenlandaspis: 10.5 }, sideways: new Set(), soft: new Set(), relief: { groenlandaspis: 0.85 }, face: [[0.12, 0.137, 0.112], [0.25, 0.277, 0.232]], edge: [[0.08, 0.088, 0.07], [0.27, 0.285, 0.23]], stain: [0.2, 0.125, 0.06], film: [[0.02, 0.014, 0.01], [0.33, 0.235, 0.15]], shine: 0.06, floor: [[0.1, 0.1, 0.078], [0.26, 0.26, 0.2]], hills: true, rise: 0.3, turns: true, halo: 0.3, span: { groenlandaspis: 9 },
  // It lies on its side, so that the tall plate on its back shows. Behind the armour, only patches of the tail are left.
  press(scene, { id }, size) { const f = only(bony(cairoFlock(id, 1, 2.6)), (c, g) => { const p = g.attributes.position, z = p.getZ(c[0]), y = p.getY(c[0]); return z > 0.03 + 0.012 * Math.sin(y * 130) || Math.sin(z * 74 + 1) + 0.9 * Math.sin(y * 150 + z * 40) > -0.1 - 2.2 * (z + 0.3); }), yaw = 2.2; f.room = 0; f.exact.add(0); f.set(0, { x: 0.2, y: 0.1, z: 0.1 }, size, yaw, 0, 0, 0, 0.2, 0.25, 1.2); scene.add(f.mesh); },
  known: (id, high) => new Known(cairoFlock(id, 1, high ? 2.4 : 1.5), { lost: (p) => p.z < 0.035 + 0.02 * Math.sin(p.y * 40), step: 0.019 }),
};
export const CAIRO_STORY: Story = { burials: BURIALS, dateText, epoch, place: PLACE, source: PLACE_SOURCE, rest: REST, years: YEARS, told: TOLD, rock: SILTSTONE, back: 'Back to the forest', film: (renderer, quality, environment) => new FloorYears(renderer, quality, environment) };
