import * as THREE from 'three/webgpu';
import { CarcinosomaBody } from '../creature/carcinosoma.ts';
import { fezouataFlock } from '../creature/fezouata.ts';
import { leptomitus } from '../creature/delta.ts';
import { Kit } from '../creature/kit.ts';
import { attribute } from 'three/tsl';
import { plain } from '../world/orsten.ts';
import type { Model } from '../ui/studio.ts';

interface How { y?: number; mid?: number; pitch?: number; effort?: number; act?: (t: number) => number; beat?: number; size?: number; long?: number; yaw?: number }
/** One animal on the turntable. All are shown at about one size: the real one is in the text beside them. */
const turning = (id: string, how: How = {}) => (): Model => { const f = fezouataFlock(id, 1, 2), group = new THREE.Group(), y = how.y ?? 2.4; let t = 0; group.add(f.mesh); return { group, size: how.size ?? 4.4, mid: how.mid ?? y, live: (dt) => { t += dt; f.set(0, { x: 0, y, z: 0 }, how.long ?? 8, how.yaw ?? 0, how.pitch ?? 0.04, t * (how.beat ?? 5), how.effort ?? 0.6, how.act?.(t) ?? 0, 0, 0); } }; };
/** The sea scorpion rows on the spot, and now and then throws its limbs open and shuts them. */
const rowing = (): Model => { const b = new CarcinosomaBody(), group = new THREE.Group(); let t = 0; group.add(b.root); return { group, size: 4.6, mid: 2.4, live: (dt) => { t += dt; const u = t % 9, m = { x: 0, y: 2.4, z: 0, length: 7.6, yaw: 0, pitch: 0.04, speed: u < 5.6 ? 0.9 : 0.1, turn: 0.5 * Math.sin(t * 0.5), open: u > 6 && u < 7.2 ? 1 : 0, grip: u >= 7.2 && u < 8.6 ? 1 : 0 }; b.place(m); b.update(dt, m); } }; };
const now = (t: number, pace: number) => Math.min(1, Math.max(0, Math.sin(t * pace) * 2.4 - 0.9)), on = { y: 0.5, mid: 0.8, pitch: 0 };

/** Two of the tube sponges, side by side. */
const tubes = (): Model => { const group = new THREE.Group(), skin = new THREE.MeshStandardNodeMaterial({ roughness: 0.66, side: THREE.DoubleSide }); skin.colorNode = attribute('tint', 'vec4'); for (const [x, z, s, bend] of [[0, 0, 6, -0.05], [1, -0.7, 4.4, 0.1]]) { const m = new THREE.Mesh(plain(leptomitus(new Kit(1.8), bend)), skin); m.position.set(x, 0, z); m.scale.setScalar(s); m.castShadow = m.receiveShadow = true; group.add(m); } return { group, size: 4, mid: 3 }; };

export const fezouataModels = (): Record<string, () => Model> => ({
  aegirocassis: turning('aegirocassis', { beat: 2.4, act: (t) => 0.5 + 0.5 * Math.sin(t * 0.5) }), ampyx: turning('ampyx', { ...on, long: 3.6, size: 5 }), carcinosoma: rowing,
  falciscaris: turning('falciscaris', { beat: 2.6, act: (t) => now(t, 0.5), long: 7.4 }), pseudoangustidontus: turning('pseudoangustidontus', { beat: 2.6, act: (t) => 0.5 + 0.5 * Math.sin(t * 0.5) }), megistaspis: turning('megistaspis', { ...on, y: 0.4, long: 6.6, size: 4.8 }),
  asaphellus: turning('asaphellus', { ...on, y: 0.4, long: 6.8 }), anacheirurus: turning('anacheirurus', { ...on, y: 0.4, long: 6.8 }), sagenograptus: turning('sagenograptus', { effort: 0.3, beat: 2 }), cephalopod: turning('cephalopod', { effort: 0.4, act: (t) => now(t, 1.1) }), marrellid: turning('marrellid', { long: 6.6 }),
  drepanoistodus: turning('drepanoistodus', { beat: 5.5, effort: 0.8, long: 8 }), setapedites: turning('setapedites', { ...on, long: 6 }), babinka: turning('babinka', { y: 1.8, mid: 1.9, long: 5, effort: 0, act: (t) => 0.5 + 0.5 * Math.sin(t * 0.8) }), rhopalocystis: turning('rhopalocystis', { y: 2.9, mid: 3.1, long: 6, pitch: 0, effort: 0.4, act: (t) => 0.4 + 0.4 * Math.sin(t * 0.7) }),
  choia: turning('choia', { y: 1.6, mid: 1.9, long: 7, pitch: 0.35, effort: 0 }), pirania: turning('pirania', { y: 2.9, mid: 2.9, long: 6, pitch: 0, effort: 0 }),
  villebrunaster: turning('villebrunaster', { y: 0.2, mid: 0.5, pitch: 0, long: 6, effort: 0 }), selkirkia: turning('selkirkia', { effort: 0.5, beat: 1.6 }), calvapilosa: turning('calvapilosa', { ...on, y: 0, effort: 0.3, beat: 1.5 }), fezouatatube: tubes, plumulites: turning('plumulites', { ...on, y: 0.2, beat: 3 }),
});
