import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { Walker, type Anatomy } from '../creature/walker.ts';
import { olenoides } from '../creature/olenoides.ts';
import { sidneyia } from '../creature/sidneyia.ts';
import { Pikaias } from '../creature/pikaia.ts';
import { Radiodont } from '../creature/anomalocaris.ts';
import { FAUNA, makeFlock } from '../creature/fauna.ts';
import { buildOttoia } from '../creature/ottoia.ts';
import { BURGESS_SHALE } from '../data/creatures.ts';
import { AnomalocarisLife } from '../game/anomalocaris-life.ts';
import { Ending } from '../game/ending.ts';
import { STAGES_OF } from '../game/free.ts';
import { CambrorasterFree, HallucigeniaFree, SidneyiaFree } from '../game/free-burgess.ts';
import { ANOMALOCARIS_STAGES, PIKAIA_STAGES, STAGES } from '../game/life.ts';
import { PikaiaLife } from '../game/pikaia-life.ts';
import { TrilobiteLife } from '../game/play.ts';
import { FossilScene } from '../ui/fossil.ts';
import { standing, type Model } from '../ui/studio.ts';
import { Community } from '../world/community.ts';
import { buildFlora, sponge } from '../world/flora.ts';
import { onShow } from '../world/garden.ts';
import { BIG, SMALL } from '../world/bounds.ts';
import { BURGESS } from '../world/terrain.ts';
import { DIM } from '../world/water.ts';
import { wormMaterial } from '../world/worms.ts';
import type { Period } from './period.ts';

const POSES: Record<string, [number, number, number, number]> = { marrella: [1.7, 1.3, 6, 1], opabinia: [1.8, 1.4, 4, 1], waptia: [1.8, 1.4, 6, 1], metaspriggina: [1.8, 1.4, 5, 0.8], nectocaris: [1.8, 1.4, 4, 1], hallucigenia: [1.62, 1.5, 1.6, 1], ovatiovermis: [2.14, 2.2, 1.5, 1], banffia: [0.8, 1.2, 1.4, 1], wiwaxia: [0, 1.7, 1.2, 1], haplophrentis: [0.75, 0.7, 2, 1], sanctacaris: [1.9, 1.5, 5, 1], canadaspis: [1.75, 1.4, 5, 1], cambroraster: [1.6, 1.2, 3, 0.8], burgessomedusa: [3.9, 2.4, 1.7, 1], liangshanella: [2.4, 1.9, 5, 1], elrathina: [0.65, 0.8, 4, 0.9] };

/** The animals of the database, each as it stands on the turntable. */
function models(texture: number): Record<string, () => Model> {
  const walker = (a: Anatomy) => () => standing(new Walker(a, { height: () => 0, dig: () => {} }, () => {}, texture));
  const all: Record<string, () => Model> = {
    dictyophycus: onShow('dictyophycus'), vauxia: sponge('vauxia', texture), hazelia: sponge('hazelia', texture), canadachoia: sponge('canadachoia', texture), marpolia: sponge('marpolia', texture), takakkawia: onShow('takakkawia'), chancelloria: onShow('chancelloria'),
    olenoides: walker(olenoides), sidneyia: walker(sidneyia),
    ottoia: () => { const m = new THREE.Mesh(buildOttoia(), wormMaterial(uniform(0.6), uniform(0.25))); m.scale.setScalar(8); m.position.y = 0.5; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return { group: m, size: 3.4 }; },
    pikaia: () => { const p = new Pikaias(1), at = { x: 0, y: 1.9, z: 0 }; let phase = 0; return { group: p.mesh, size: 3.7, mid: 1.5, live: (dt) => p.set(0, at, 7.5, 0, 0, (phase += dt * 3.2), 0.7) }; },
    anomalocaris: () => { const r = new Radiodont(texture), at = new THREE.Vector3(0, 3.6, 0); let t = 0; return { group: r.group, size: 8.2, mid: 2.4, live: (dt) => { t += dt; r.reach = 0.2 + 0.2 * Math.sin(t * 0.7); r.grab = Math.max(0, Math.sin(t * 0.9)) ** 14; r.pose(dt, { position: at, yaw: 0, pitch: 0, turn: Math.sin(t * 0.5) * 0.35, size: 0.36, phase: t * 3, effort: 0.45 }); } }; },
  };
  for (const id of FAUNA) all[id] = () => {
    // Shown at one size; [height of the body, height to look at, rate, effort, how the special movement goes].
    const f = makeFlock(id, 1), [y, mid, rate, effort] = POSES[id], at = { x: 0, y, z: 0 }; let t = 0;
    return { group: f.mesh, size: id === 'wiwaxia' ? 4.6 : id === 'burgessomedusa' ? 5.6 : 3.9, mid, live: (dt) => { t += dt; const now = Math.max(0, Math.sin(t * 0.8)) ** 6; f.set(0, at, 7, 0, id === 'burgessomedusa' ? Math.PI / 2 - 0.12 : 0, t * rate, effort, id === 'haplophrentis' || id === 'ovatiovermis' ? now * 0.9 : id === 'opabinia' ? now : id === 'sanctacaris' || id === 'cambroraster' || id === 'nectocaris' ? now * 0.6 : 0, Math.sin(t * 0.6) * (id === 'marrella' || id === 'waptia' || id === 'opabinia' || id === 'metaspriggina' || id === 'canadaspis' ? 0.12 : 0)); } };
  };
  return all;
}

/** The Burgess Shale, about 505 million years ago: dim, calm, muddy underfoot, and full of soft animals. */
export const cambrian: Period = {
  id: 'cambrian', place: 'burgess', where: 'The Burgess Shale sea floor in what is now Canada', sea: 'the Cambrian sea', growing: 'Growing sponges',
  floor: BURGESS, climate: DIM, silt: { count: 260, color: 0x6f624d }, near: { edge: SMALL, current: 16 }, far: { edge: BIG, current: 85 }, first: 'olenoides', creatures: BURGESS_SHALE, calm: true,
  kinds: {
    olenoides: { make: TrilobiteLife, stages: STAGES, name: 'Olenoides', blurb: 'A trilobite. Dig for worms, shed your shell, hide.', verb: 'walk' },
    pikaia: { make: PikaiaLife, stages: PIKAIA_STAGES, name: 'Pikaia', blurb: 'A relative of ours. Slow, soft and on the menu.', verb: 'swim' },
    anomalocaris: { make: AnomalocarisLife, stages: ANOMALOCARIS_STAGES, name: 'Anomalocaris', blurb: 'The big hunter. Fast, and always hungry.', verb: 'swim' },
  },
  sandbox: {
    cambroraster: { make: CambrorasterFree, stages: STAGES_OF.cambroraster, name: 'Cambroraster', blurb: 'Rake the mud with your front limbs, and sift out what hides in it.', verb: 'swim' },
    sidneyia: { make: SidneyiaFree, stages: STAGES_OF.sidneyia, name: 'Sidneyia', blurb: 'Run down small trilobites and crack them.', verb: 'walk' },
    hallucigenia: { make: HallucigeniaFree, stages: STAGES_OF.hallucigenia, name: 'Hallucigenia', blurb: 'Climb a sponge on seven pairs of clawed legs.', verb: 'walk' },
  },
  grow(terrain, silt, preset, quality) {
    const flora = buildFlora(terrain, preset.density, preset.texture), high = quality === 'high';
    return { ...flora, company: new Community(terrain, flora.obstacles, flora.solids, flora.stem, silt.puff, high ? 1 : 0.55, high ? 1 : 0.7) };
  },
  models,
  ending: (sea, scene, water, renderer, quality, texture, canvas) => { const ending: Ending = new Ending(sea, scene, water, quality === 'high' ? 1 : 0.6, () => new FossilScene(renderer, quality, texture, scene.environment, canvas, () => ending.inRock && !ending.aside)); return ending; },
};
