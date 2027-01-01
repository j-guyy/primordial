import { BURIALS, dateText, epoch, PLACE, PLACE_SOURCE, REST, TOLD, YEARS } from '../data/garnett-burial.ts';
import { JointedBones } from '../creature/jointed-bones.ts';
import type { Rock } from '../ui/fossil.ts';
import { TideYears } from '../ui/tide-years.ts';
import { KnownWalker } from './joggins-rock.ts';
import type { Story } from './stump-ending.ts';

/** Mud that quiet tides laid down in thin sheets, as stone: brown-grey shale, with a whole skeleton on it. */
export const SHALE: Rock = {
  drawn: { petrolacosaurus: 9.8, haptodus: 9.6 }, sideways: new Set(), soft: new Set(), relief: { petrolacosaurus: 0.6, haptodus: 0.75 }, face: [[0.1, 0.092, 0.078], [0.235, 0.215, 0.18]], edge: [[0.065, 0.06, 0.05], [0.26, 0.235, 0.19]], stain: [0.27, 0.17, 0.085], film: [[0.014, 0.011, 0.009], [0.6, 0.45, 0.27]], shine: 0.03, floor: [[0.1, 0.09, 0.07], [0.27, 0.24, 0.19]], hills: true, rise: 0.12, turns: true, halo: 0.25, span: { petrolacosaurus: 10, haptodus: 9 },
  press(scene, remains, size) { const own = remains.id === 'haptodus', o = new JointedBones(size, true, own ? 'haptodus' : 'petrolacosaurus').group; o.rotation.y = own ? 1.2 : 2.05; o.position.set(own ? 0 : 0.5, 0, 0); scene.add(o); },
  known: (id, high) => new KnownWalker(id === 'haptodus' ? 'haptodus' : 'petrolacosaurus', high),
};
export const GARNETT: Story = { burials: BURIALS, dateText, epoch, place: PLACE, source: PLACE_SOURCE, rest: REST, years: YEARS, told: TOLD, rock: SHALE, back: 'Back to the shore', film: (renderer, quality, environment, id) => new TideYears(renderer, quality, environment, id === 'haptodus') };
