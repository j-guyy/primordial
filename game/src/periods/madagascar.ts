import { RIFT_ANIMALS } from '../data/madagascar.ts';
import { HOVASAURUS_STAGES } from '../game/diver.ts';
import { DiverLife } from '../game/diver-life.ts';
import { COELUROSAURAVUS_STAGES } from '../game/glider.ts';
import { GliderLife } from '../game/glider-life.ts';
import { RiftEnding } from '../game/rift-ending.ts';
import { RunnerLife } from '../game/runner-life.ts';
import { THADEOSAURUS_STAGES } from '../game/runner.ts';
import { buildRift, RIFT_AIR, RIFT_FLOOR } from '../world/rift.ts';
import { madagascarModels } from './madagascar-models.ts';
import type { Period } from './period.ts';

/** The lake of the Sakamena valley in Madagascar, about 256 million years ago: deep water in a rift, with woods of Glossopteris along it. The rules are in `game/rift.ts` and `game/glider.ts`. */
export const madagascar: Period = {
  id: 'madagascar', place: 'madagascar', rough: true, where: 'A deep lake in a rift valley, in what is now Madagascar', sea: 'the woods by the lake', growing: 'Letting the trees grow',
  floor: RIFT_FLOOR, climate: RIFT_AIR, silt: { count: 220, color: 0x7a6a48 }, near: { edge: 20000, current: 260 }, far: { edge: 20000, current: 260 }, first: 'coelurosauravus', creatures: RIFT_ANIMALS, calm: true,
  kinds: { coelurosauravus: { make: GliderLife, stages: COELUROSAURAVUS_STAGES, name: 'Coelurosauravus', blurb: 'The glider. Hop from stem to stem, take insects out of the air on wings of skin, and cross the open water of a cove.', verb: 'climb' },
    hovasaurus: { make: DiverLife, stages: HOVASAURUS_STAGES, name: 'Hovasaurus', blurb: 'The diver. Every dive is one held breath. Swallow pebbles to sink without a sound, drop into shoals, and walk out of a lake that turns over.', verb: 'swim' },
    thadeosaurus: { make: RunnerLife, stages: THADEOSAURUS_STAGES, name: 'Thadeosaurus', blurb: 'The thief of the shore. Warm up in the sun, snatch what the waves leave behind, and lose the hunters of each side in the world of the other.', verb: 'walk' } },
  grow: (terrain, silt, preset) => buildRift(terrain, silt, preset.density, preset.texture), models: () => madagascarModels(),
  ending: (sea, scene, water, renderer, quality, _texture, canvas) => new RiftEnding(sea, water, renderer, quality, canvas, scene),
};
