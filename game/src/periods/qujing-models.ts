import { onShow } from '../world/garden.ts';
import * as THREE from 'three/webgpu';
import { qujingFlock } from '../creature/qujing.ts';
import type { Form } from '../game/bay.ts';
import { coral, coralSkin } from '../world/coral.ts';
import type { Model } from '../ui/studio.ts';

interface How { y?: number; mid?: number; pitch?: number; effort?: number; act?: (t: number) => number; beat?: number; size?: number; long?: number; yaw?: number }
/** One animal on the turntable. All are shown at about one size: the real one is in the text beside them. */
const turning = (id: string, how: How = {}) => (): Model => { const f = qujingFlock(id, 1, 2), group = new THREE.Group(), y = how.y ?? 2.4; let t = 0; group.add(f.mesh); return { group, size: how.size ?? 4.4, mid: how.mid ?? y, live: (dt) => { t += dt; f.set(0, { x: 0, y, z: 0 }, how.long ?? 8, how.yaw ?? 0, how.pitch ?? 0.04, t * (how.beat ?? 4), how.effort ?? 0.6, how.act?.(t) ?? 0, 0, 0); } }; };
/** Mostly shut, and open for a moment now and then. */
const gape = (t: number) => Math.min(1, Math.max(0.03, Math.sin(t * 0.9) * 3 - 1.9));
const corals = (texture: number) => (): Model => { const group = new THREE.Group(), skin = coralSkin(texture, false); ([['bush', 3, -1.9, 0.2, 1.8, 4], ['fence', 5, 1.9, -0.8, 1.7, 3], ['dome', 7, 0.9, 2.4, 1.5, 1.5]] as [Form, number, number, number, number, number][]).forEach(([form, seed, x, z, r, h]) => { const m = new THREE.Mesh(coral(form, seed), skin); m.position.set(x, 0, z); m.scale.set(r, h, r); m.castShadow = m.receiveShadow = true; group.add(m); }); return { group, size: 4.2, mid: 1.7 }; };

export const qujingModels = (texture = 512): Record<string, () => Model> => ({
  entelognathus: turning('entelognathus', { act: gape }),  dunyu: turning('dunyu', { long: 7.4, pitch: 0.02, beat: 5 }), megamastax: turning('megamastax', { act: gape, beat: 3, long: 8.4 }), guiyu: turning('guiyu', { act: gape }), qilinyu: turning('qilinyu'), spinyfish: turning('spinyfish', { beat: 6 }),
  kuanticrinoid: onShow('kuanticrinoid'), kuantitrilobite: turning('kuantitrilobite', { y: 0.55, mid: 0.8, pitch: 0, long: 6.4, act: (t) => Math.min(1, Math.max(0, Math.sin(t * 0.55) * 4 - 2.8)) }), kuantibrachiopod: turning('kuantibrachiopod', { y: 1.9, mid: 2, long: 4.6, pitch: 0, effort: 0, act: (t) => 0.5 + 0.5 * Math.sin(t * 0.8) }), kuanticoral: corals(texture), seedshrimp: turning('seedshrimp', { long: 5, beat: 7, mid: 2.5 }),
});
