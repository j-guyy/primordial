import { PLAIN_ANIMALS } from '../data/greenland-plain.ts';
import { GREENLAND_HUNTS } from '../data/greenland-bones.ts';
import { Ending } from '../game/ending.ts';
import { GREENLAND_STORY, SILTSTONE } from '../game/greenland-story.ts';
import { FossilScene } from '../ui/fossil.ts';
import { ICHTHYOSTEGA_STAGES, PLAIN } from '../game/flood.ts';
import { EUSTHENODON_STAGES } from '../game/eusthenodon.ts';
import { EusthenodonLife } from '../game/eusthenodon-life.ts';
import { ACANTHOSTEGA_STAGES } from '../game/acanthostega.ts';
import { AcanthostegaLife } from '../game/acanthostega-life.ts';
import { IchthyostegaLife } from '../game/ichthyostega-life.ts';
import { buildGreenland, GREENLAND_FLOOR, RIVER_AIR } from '../world/greenland.ts';
import { greenlandModels } from './greenland-models.ts';
import type { Period } from './period.ts';

/**
 * East Greenland, about 360 million years ago: a river plain near the equator that flooded and dried out by turns.
 * Everything the lives share is in `game/flood.ts` and `world/greenland.ts`, and how they end is in `game/greenland-story.ts` and `world/last-rest.ts`.
 */
export const greenland: Period = {
  id: 'greenland', place: 'greenland', where: 'A river plain that floods and dries, over what is now East Greenland', sea: 'the river plain', growing: 'Letting the river sink',
  floor: GREENLAND_FLOOR, climate: RIVER_AIR, silt: { count: 420, color: 0x74603f }, near: { edge: PLAIN, current: 260 }, far: { edge: PLAIN, current: 260 }, first: 'ichthyostega', hunts: GREENLAND_HUNTS, creatures: PLAIN_ANIMALS, calm: true, size: (l) => (l >= 100 ? `${(l / 100).toFixed(1).replace(/\.0$/, '')} m` : `${l} cm`),
  kinds: { ichthyostega: { make: IchthyostegaLife, stages: ICHTHYOSTEGA_STAGES, name: 'Ichthyostega', blurb: 'One of the first animals with legs. The river is sinking, and fish are cut off in the hollows. Haul yourself over the mud to reach them, before your skin dries.', verb: 'move' },
    acanthostega: { make: AcanthostegaLife, stages: ACANTHOSTEGA_STAGES, name: 'Acanthostega', blurb: 'It has hands, but no use for land. Hold on to stems in the current, breathe with your school, climb a river in flood from root to root, and hide the others behind a curtain of mud.', verb: 'swim' },
    eusthenodon: { make: EusthenodonLife, stages: EUSTHENODON_STAGES, name: 'Eusthenodon', blurb: 'The big hunter of the river. Every size strikes in its own way: a dart out of the weed, a rush up from the dark floor, a blind strike in a brown flood, and at last a throw onto the bank.', verb: 'swim' } },
  grow: (terrain, silt, preset) => buildGreenland(terrain, silt, preset.density, preset.texture), models: () => greenlandModels(),
  ending: (sea, scene, water, renderer, quality, texture, canvas) => { const ending: Ending = new Ending(sea, scene, water, quality === 'high' ? 1 : 0.6, () => new FossilScene(renderer, quality, texture, scene.environment, canvas, () => ending.inRock && !ending.aside, SILTSTONE), GREENLAND_STORY); return ending; },
};
