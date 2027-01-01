import { Known } from '../creature/known.ts';
import { emptyShells, reefFlock, ROW, toothRow } from '../creature/south-china.ts';
import { BURIALS, dateText, epoch, PLACE, PLACE_SOURCE, REST, TOLD, YEARS } from '../data/south-china-burial.ts';
import type { Rock } from '../ui/fossil.ts';
import { ClockYears } from '../ui/clock-years.ts';
import type { Story } from './stump-ending.ts';

/** How long the whole animal would be on the slab, if more than its teeth were left: the row, about a fifteenth of it, then fills half the picture. */
const WHOLE = 118;
/** Dark limestone from between two bands of ash, with the one row of teeth in it, and ammonoids that sank on the same day. */
export const ASH_LIMESTONE: Rock = {
  drawn: { sinohelicoprion: WHOLE }, sideways: new Set(['sinohelicoprion']), soft: new Set(), relief: { sinohelicoprion: 1.05 }, face: [[0.07, 0.073, 0.078], [0.19, 0.192, 0.194]], edge: [[0.05, 0.052, 0.055], [0.25, 0.25, 0.245]], stain: [0.3, 0.235, 0.15], film: [[0.03, 0.021, 0.014], [0.62, 0.45, 0.25]], shine: 0.06, floor: [[0.09, 0.092, 0.094], [0.28, 0.275, 0.26]], hills: true, rise: 0.35, halo: 0.1, dark: true, turns: true, span: { sinohelicoprion: 8.4 },
  press(scene, _remains, size) {
    const row = toothRow(reefFlock('sinohelicoprion', 1, 2.6)); row.room = 0; row.exact.add(0); row.set(0, { x: 0, y: -ROW.y * size + 0.3, z: -ROW.z * size }, size, 0, 0, 0, 0, 0); scene.add(row.mesh);
    const spots: [number, number, number, number][] = [[3.5, -3.4, 2.7, 0.4], [-3.9, 2.9, 2.2, 2.2], [-4.5, -3.6, 1.5, 4], [4.6, 2.6, 1.2, 1.3]], f = emptyShells(spots.length, 1.6); f.room = 0; spots.forEach(([y, z, l, roll], i) => { f.exact.add(i); f.set(i, { x: -1, y, z }, l, 0, roll, 0, 0, 0); }); scene.add(f.mesh);
  },
  known: (_id, high) => new Known(reefFlock('sinohelicoprion', 1, high ? 2.4 : 1.6), { step: 0.02 }),
};
export const ASH_STORY: Story = { burials: BURIALS, dateText, epoch, place: PLACE, source: PLACE_SOURCE, rest: REST, years: YEARS, told: TOLD, rock: ASH_LIMESTONE, back: 'Back to the reef', mud: 0.9, air: [0.66, 0.34, 0.3], film: (renderer, quality, environment) => new ClockYears(renderer, quality, environment) };
