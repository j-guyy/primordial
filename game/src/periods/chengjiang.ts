import { onShow } from '../world/garden.ts';
import * as THREE from 'three/webgpu';
import { deltaFlock } from '../creature/delta.ts';
import { CHENGJIANG } from '../data/chengjiang.ts';
import { AmplectobeluaLife } from '../game/amplectobelua-life.ts';
import { AMPLECTOBELUA_STAGES, FUXIANHUIA_STAGES, HAIKOUICHTHYS_STAGES } from '../game/delta.ts';
import { Ending } from '../game/ending.ts';
import { STAGES_OF } from '../game/free.ts';
import { OmnidensFree } from '../game/free-omnidens.ts';
import { FuxianhuiaLife } from '../game/fuxianhuia-life.ts';
import { HaikouichthysLife } from '../game/haikouichthys-life.ts';
import { CHENGJIANG_STORY, YUNNAN } from '../game/chengjiang-story.ts';
import { FossilScene } from '../ui/fossil.ts';
import type { Model } from '../ui/studio.ts';
import { buildChengjiang, DELTA_FLOOR } from '../world/chengjiang.ts';
import type { Climate } from '../world/water.ts';
import type { Period } from './period.ts';

/** Bright, but thick with river mud and tiny algae. The colours are our guess. */
const HAZE: Climate = {
  below: [0.035, 0.04, 0.018], level: [0.13, 0.185, 0.085], above: [0.62, 0.86, 0.5], haze: 0.0125, absorb: [1.12, 0.88, 1.5], glow: 0.55, sun: 0xfff0c8, sunlight: 4.5, sky: 0xbfe0a8, bounce: 0x6b5230, skylight: 0.68, fill: 0.42,
  mirror: [[0.06, 0.05, 0.028], [0.2, 0.27, 0.14], [1.1, 1.35, 0.95]], exposure: 1.18, ripple: 0.7, shafts: 0.16, snow: [0.76, 0.74, 0.5], lamp: 0.5,
};
/** One animal on the turntable. All are shown at about one size: the real one is in the text beside them. */
const turning = (id: string, how: { y?: number; mid?: number; pitch?: number; effort?: number; act?: (t: number) => number; beat?: number; size?: number; long?: number } = {}) => (): Model => { const f = deltaFlock(id, 1, 2), group = new THREE.Group(), y = how.y ?? 2.4; let t = 0; group.add(f.mesh); return { group, size: how.size ?? 4.4, mid: how.mid ?? y, live: (dt) => { t += dt; f.set(0, { x: 0, y, z: 0 }, how.long ?? 8, 0, how.pitch ?? 0.04, t * (how.beat ?? 5), how.effort ?? 0.6, how.act?.(t) ?? 0, 0, 0); } }; };
const now = (t: number, pace: number) => Math.min(1, Math.max(0, Math.sin(t * pace) * 2.4 - 0.9));

/** China, about 518 million years ago: the muddy front of a river delta, rich near the river and still and dim farther out. */
export const chengjiang: Period = {
  id: 'chengjiang', place: 'chengjiang', where: 'A muddy river delta in what is now China', sea: 'the sea off the Chengjiang delta', growing: 'Planting sponges',
  floor: DELTA_FLOOR, climate: HAZE, silt: { count: 560, color: 0x7d6238, dim: 0x6b6853 }, near: { edge: 700, current: 60 }, far: { edge: 2200, current: 150 }, first: 'haikouichthys', creatures: CHENGJIANG, calm: true,
  kinds: {
    haikouichthys: { make: HaikouichthysLife, stages: HAIKOUICHTHYS_STAGES, name: 'Haikouichthys', blurb: 'One of the first fish, 2.5 cm long and perhaps with four eyes. Feed in the haze, and stay with the shoal.', verb: 'swim' },
    fuxianhuia: { make: FuxianhuiaLife, stages: FUXIANHUIA_STAGES, name: 'Fuxianhuia', blurb: 'A walker with a crowd of legs. Sweep the mud for food, dig in when the river floods, and raise four young.', verb: 'walk' },
    amplectobelua: { make: AmplectobeluaLife, stages: AMPLECTOBELUA_STAGES, name: 'Amplectobelua', blurb: 'A giant with pincers, up to 90 cm long. Start small, dash into swarms, and outgrow the shallows.', verb: 'swim' },
  },
  sandbox: { omnidens: { make: OmnidensFree, stages: STAGES_OF.omnidens, name: 'Omnidens', blurb: 'Sink into the mud, wait, and snap at what swims over you.', verb: 'walk' } },
  grow: (terrain, silt, preset) => buildChengjiang(terrain, preset.density, preset.texture, silt.puff),
  models: () => ({
    haikouichthys: turning('haikouichthys'), fuxianhuia: turning('fuxianhuia', { y: 0.62, mid: 0.9, pitch: 0, effort: 0.7, act: (t) => 0.3 + 0.3 * Math.sin(t * 2) }), amplectobelua: turning('amplectobelua', { act: (t) => now(t, 0.6), beat: 3, long: 6.4, size: 5 }), yunnanozoon: turning('yunnanozoon'), isoxys: turning('isoxys', { act: (t) => now(t, 0.5) }), leanchoilia: turning('leanchoilia', { act: (t) => now(t, 0.45) }),
    sinocylindra: onShow('sinocylindra'), allonnia: onShow('allonnia'), chinachoia: onShow('chinachoia'),
    eoredlichia: turning('eoredlichia', { y: 0.58, mid: 0.8, pitch: 0, long: 7 }), kunmingella: turning('kunmingella', { long: 5.4, y: 2.6 }), cricocosmia: turning('cricocosmia', { effort: 0.5, beat: 1.6 }), diandongia: turning('diandongia', { long: 6.4, y: 2.8, mid: 3, pitch: 0, act: (t) => 0.5 + 0.4 * Math.sin(t * 0.9) }), vetulicola: turning('vetulicola', { beat: 4 }), microdictyon: turning('microdictyon', { y: 1.0, mid: 1.1, pitch: 0, beat: 2.4, effort: 0.8 }), herpetogaster: turning('herpetogaster', { long: 5.4, y: 2.8, mid: 2.9, pitch: 0, beat: 1.4, effort: 1, act: (t) => now(t, 0.4) }), omnidens: turning('omnidens', { beat: 1.4, act: (t) => now(t, 0.5), effort: 0.3 }), leptomitus: turning('leptomitus', { long: 6, y: 0, mid: 3, pitch: 0, effort: 0 }),
  }),
  ending: (sea, scene, water, renderer, quality, texture, canvas) => { const ending: Ending = new Ending(sea, scene, water, quality === 'high' ? 1 : 0.6, () => new FossilScene(renderer, quality, texture, scene.environment, canvas, () => ending.inRock && !ending.aside, YUNNAN), CHENGJIANG_STORY); return ending; },
};
