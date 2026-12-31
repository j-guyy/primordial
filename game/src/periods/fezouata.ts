import { FEZOUATA } from '../data/fezouata.ts';
import { AegirocassisLife } from '../game/aegirocassis-life.ts';
import { AmpyxLife } from '../game/ampyx-life.ts';
import { CarcinosomaLife } from '../game/carcinosoma-life.ts';
import { Ending } from '../game/ending.ts';
import { AEGIROCASSIS_STAGES, AMPYX_STAGES, CARCINOSOMA_STAGES } from '../game/fezouata.ts';
import { FEZOUATA_STORY, ZAGORA } from '../game/fezouata-story.ts';
import { FossilScene } from '../ui/fossil.ts';
import { buildFezouata, COLD, SILT_FLOOR } from '../world/fezouata.ts';
import { fezouataModels } from './fezouata-models.ts';
import type { Period } from './period.ts';

/** Morocco, about 478 million years ago: a cold, storm-stirred sea floor near the South Pole, with giants overhead. */
export const fezouata: Period = {
  id: 'fezouata', place: 'fezouata', where: 'A cold sea near the South Pole, over what is now Morocco', sea: 'the Fezouata sea', growing: 'Setting out sponges and shells',
  floor: SILT_FLOOR, climate: COLD, silt: { count: 620, color: 0x7f7a60 }, near: { edge: 520, current: 60 }, far: { edge: 8200, current: 420 }, first: 'aegirocassis', creatures: FEZOUATA, calm: true, size: (l) => (l < 1 ? `${(l * 10).toFixed(0)} mm` : l < 100 ? `${l} cm` : `${l / 100} m`),
  kinds: {
    aegirocassis: { make: AegirocassisLife, stages: AEGIROCASSIS_STAGES, name: 'Aegirocassis', blurb: 'A gentle giant. Sweep drifting clouds of food with your net, hide in them while you are small, and grow past 2 m.', verb: 'swim' },
    ampyx: { make: AmpyxLife, stages: AMPYX_STAGES, name: 'Ampyx', blurb: 'A blind trilobite, 2 cm long. Follow the smell of food to grow, stand still for hunters, then lead a line of your own kind to its meeting place.', verb: 'walk' },
    carcinosoma: { make: CarcinosomaLife, stages: CARCINOSOMA_STAGES, name: '?Carcinosoma', blurb: 'The oldest sea scorpion known. Open your spiny limbs and strike from above, from under the mud, and in front of a storm.', verb: 'swim' },
  },
  grow: (terrain, _silt, preset) => buildFezouata(terrain, preset.density), models: fezouataModels,
  ending: (sea, scene, water, renderer, quality, texture, canvas) => { const ending: Ending = new Ending(sea, scene, water, quality === 'high' ? 1 : 0.6, () => new FossilScene(renderer, quality, texture, scene.environment, canvas, () => ending.inRock && !ending.aside, ZAGORA), FEZOUATA_STORY); return ending; },
};
