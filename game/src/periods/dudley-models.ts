import * as THREE from 'three/webgpu';
import { bertie } from '../creature/bertie.ts';
import { clamp } from '../core/noise.ts';
import { rolled } from '../creature/calymene.ts';
import { dudleyFlock } from '../creature/dudley.ts';
import { Star } from '../creature/star.ts';
import type { Form } from '../game/dudley.ts';
import type { Model } from '../ui/studio.ts';
import { builder } from '../world/dudley-reef.ts';
import { reefSkin } from '../world/gogo-reef.ts';

/** The animals of the reef at Dudley on the turntable, all at about one size. */
const plain = (id: string, long = 6): (() => Model) => () => { const f = dudleyFlock(id, 1, 2), group = new THREE.Group(); let t = 0; group.add(f.mesh); return { group, size: 4.4, mid: long * 0.2, live: (dt) => { t += dt; f.set(0, { x: 0, y: 0.1, z: 0 }, long, 0, 0, t * 3, 0.5, id === 'lampshell' ? 0.8 : 0, 0, 0); } }; };
const stone = (form: Form): (() => Model) => () => { const group = new THREE.Group(), g = builder(form, 3, 1); g.setAttribute('hue', new THREE.InstancedBufferAttribute(new Float32Array([0.4]), 1)); const m = new THREE.InstancedMesh(g, reefSkin(512, true), 1); m.setMatrixAt(0, new THREE.Matrix4().makeScale(2.6, form === 'crust' ? 1 : 2.6, 2.6)); m.frustumCulled = false; group.add(m); return { group, size: 4.4, mid: 1.2, live: () => {} }; };
export const dudleyModels = (): Record<string, () => Model> => ({
  lepidaster: () => { const s = new Star(1.3, true); let t = 0; const share = new Array(13).fill(1); return { group: s.root, size: 4.6, mid: 0.4, live: (dt) => { t += dt; s.pose(Math.max(dt, 1e-3), { x: 0, y: 0, z: 0 }, 7, { count: 13, share }, { ground: () => 0 }, { way: 0.6, pace: 0.35, hump: 0.3 + 0.3 * Math.sin(t * 0.7), flat: 0 }); } }; },
  dawsonoceras: () => { const big = bertie('dawsonoceras', 1, 2), b = big.animal(), group = new THREE.Group(); big.troupe.room = 1; group.add(big.troupe.mesh); b.length = 8; b.place(0, 2, 0, 0); return { group, size: 4.4, mid: 2, live: (dt) => { b.swim = 0.5; b.update(dt); big.troupe.show(0, b.pose); } }; },
  phragmoceras: plain('phragmoceras'), phragyoung: plain('phragyoung'), calymene: () => { const f = dudleyFlock('calymene', 1, 2), group = new THREE.Group(); let t = 0; group.add(f.mesh); return { group, size: 4.4, mid: 1.2, live: (dt) => { t += dt; const ball = clamp(Math.sin(t * 0.55) * 2.4 - 0.9), q = rolled({ x: 0, y: 0.1, z: 0 }, 6, 0, ball, 0, 0); f.set(0, q, 6, 0, q.pitch, t * 3, 0.5 * (1 - ball), ball, 0, 0); } }; }, caudatus: plain('caudatus'), poleumita: plain('poleumita'), dudleysnail: plain('snail', 5), seedshrimp: plain('ostracod', 5), atrypa: plain('lampshell', 5), crownsnail: plain('platyceras', 5),
  favosites: stone('honeycomb'), halysites: stone('chain'), heliolites: stone('sun'), ketophyllum: stone('horn'), fenestella: stone('lace'), stromatoporoid: stone('dome'),
});
