import * as THREE from 'three/webgpu';
import { Kit, type P3 } from '../creature/kit.ts';
import { plain } from '../world/orsten.ts';
import { knownCrater } from '../creature/known-crater.ts';
import { pentecopterusTroupe, type PentecopterusBody } from '../creature/pentecopterus.ts';
import { lerp, rng } from '../core/noise.ts';
import { DROPPED, IOWA_NOTES, IOWA_PLACE, IOWA_REMAINS, IOWA_SOURCE, IOWA_TRUTH, iowaDate, iowaEpoch, SKIN_NOTES, SKIN_TRUTH, skinEpoch, SUNK } from '../data/iowa-burial.ts';
import type { Rock } from '../ui/fossil.ts';
import type { Story } from './ending.ts';

/** Seconds that the way down into the dark takes. */
export const DOWN = 19;
const died = (n: number) => `died ${n} ${n === 1 ? 'time' : 'times'} on the way here`;
/** The words of the ending in the crater: both animals end on its black floor, but only one of them died. */
export const IOWA_STORY: Story = {
  heading: 2.2, storm: true, first: 'Far above, a storm is stirring up the shallows.', flow: 'Fine mud pours over the edge of the crater like smoke.', under: 'It settles on you without a sound.', epoch: iowaEpoch, dateText: iowaDate, remains: IOWA_REMAINS, notes: IOWA_NOTES, place: IOWA_PLACE, source: IOWA_SOURCE, resting: { long: DOWN, words: SUNK }, truth: IOWA_TRUTH,
  fine: 'Most animals left no fossil at all. This one is made for the animal you played, so its place in the rock is our invention.', measure: (cm) => `The toothed parts of an animal perhaps ${cm} cm long`,
  told: (_, life) => `You had ${life.eaten} meals, ${died(life.deaths)}, and led a giant three times your length into the dark.`,
  each: { pentecopterus: { epoch: skinEpoch, notes: SKIN_NOTES, truth: SKIN_TRUTH, resting: { long: DOWN, words: DROPPED }, under: 'It settles on what is left of your skin.', measure: (cm) => `Pieces of a skin about ${cm} cm long`, told: (_, life) => `You had ${life.eaten} meals, ${died(life.deaths)}, and pulled a giant conodont up into the light.` } },
};

/** The 15 toothed parts of Iowagnathus as they came to rest, one unit across: nine slim bars and a pair of stouter ones, side by side, with two pairs of blades behind them. */
export function toothset(k: Kit): Kit {
  const rand = rng(14), horn: P3 = [0.42, 0.22, 0.08], tip: P3 = [0.8, 0.55, 0.26], bar = (x: number, z: number, turn: number, long: number, thick: number, teeth: number, tooth: number, bend: number, side: number, up: number) => {
    const c = Math.cos(turn), s = Math.sin(turn), put = (u: number, v: number, y: number): P3 => [x + u * c + v * s, y, z - u * s + v * c], at = (t: number): P3 => put((t - 0.5) * long, bend * Math.sin(t * Math.PI), up); k.tube([0, 0.25, 0.5, 0.75, 1].map(at), (t) => thick * lerp(1, 0.45, t), { color: horn }, 18, 8);
    for (let i = 0; i < teeth; i++) { const t = lerp(0.05, 0.98, i / (teeth - 1)), u = (t - 0.5) * long, v = bend * Math.sin(t * Math.PI), L = tooth * (i % 4 === 2 ? 1.5 : i % 2 ? 0.75 : 1) * (t > 0.9 ? 1.5 : 1) * (0.9 + rand() * 0.2); k.tube([put(u, v, up), put(u - L * 0.12, v + side * L * 0.6, up), put(u - L * 0.42, v + side * L, up)], (q) => thick * 0.55 * (1.05 - q), { color: (q) => [lerp(horn[0], tip[0], q), lerp(horn[1], tip[1], q), lerp(horn[2], tip[2], q)] }, 7, 6); }
  };
  for (let i = 0; i < 9; i++) bar(0.1 + (rand() - 0.5) * 0.05, -0.2 + i * 0.05, 0.05 + (i - 4) * 0.035, 0.62 - 0.02 * Math.abs(i - 4), 0.0085, 15, 0.05, 0.05 * (i < 4 ? -1 : 1), i < 4 ? 1 : -1, 0.01 * i);
  bar(0.2, -0.32, 0.32, 0.42, 0.013, 9, 0.07, -0.05, 1, 0.02); bar(0.24, 0.3, -0.26, 0.42, 0.013, 9, 0.07, 0.05, -1, 0.05);
  bar(-0.36, -0.12, 1.25, 0.24, 0.02, 9, 0.06, 0.02, 1, 0.03); bar(-0.3, 0.08, 1.45, 0.24, 0.02, 9, 0.06, -0.02, -1, 0.06); bar(-0.44, 0.05, 1.8, 0.19, 0.022, 8, 0.05, 0.02, 1, 0.02); bar(-0.42, 0.24, 1.15, 0.19, 0.022, 8, 0.05, -0.02, -1, 0.05); return k;
}
/** How much of its body length the toothed set of Iowagnathus takes up: about 3 cm in an animal of about 56 cm. */
const SET = 3 / 56;
/** Dark grey, thinly layered shale. The teeth lie in it whole; of a skin there are only pieces. */
export const WINNESHIEK: Rock = {
  drawn: { iowagnathus: 9.2 / SET, pentecopterus: 15 }, sideways: new Set(), soft: new Set(), relief: { iowagnathus: 0.75, pentecopterus: 0.3 }, face: [[0.105, 0.108, 0.1], [0.215, 0.215, 0.195]], edge: [[0.06, 0.062, 0.06], [0.24, 0.235, 0.21]], stain: [0.3, 0.19, 0.09], film: [[0.03, 0.018, 0.01], [0.34, 0.19, 0.085]], films: { iowagnathus: [[0.1, 0.045, 0.014], [0.72, 0.44, 0.17]] }, shine: 0.12, floor: [[0.07, 0.07, 0.06], [0.27, 0.25, 0.2]], hills: true, rise: 0.4, halo: 0.12, turns: true, lean: { iowagnathus: 0, pentecopterus: 0.75 }, span: { iowagnathus: 9, pentecopterus: 8.4 }, known: (id, high) => knownCrater(id, high),
  press(scene, { id }, size) {
    const rand = rng(29);
    if (id === 'iowagnathus') { const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.4, side: THREE.DoubleSide, vertexColors: true }), g = plain(toothset(new Kit(1.4))); g.setAttribute('color', g.getAttribute('tint')); const o = new THREE.Mesh(g, m); o.scale.setScalar(size * SET); o.rotation.y = 0.35; scene.add(o); return; }
    // Plates and limbs, not where they were in life.
    const lay = (keep: (b: PentecopterusBody, bone: number, x: number, y: number, z: number) => boolean, x: number, z: number, yaw: number) => {
      const one = pentecopterusTroupe(1, 2), b = one.animal(), g = one.troupe.mesh.geometry, p = g.attributes.position, bone = g.attributes.aBone, was = g.index!, out: number[] = []; one.troupe.room = 0; for (let i = 0; i < was.count; i += 3) { const q = was.getX(i); if (keep(b, Math.round(bone.getX(q)), p.getX(q), p.getY(q), p.getZ(q))) out.push(was.getX(i), was.getX(i + 1), was.getX(i + 2)); } g.setIndex(out); Object.assign(b, { length: size, dead: true }); b.place(0, 0.4, 0, yaw); b.update(1 / 60);
      // Put the middle of the piece where it should lie.
      let mx = 0, mz = 0, n = 0; for (const q of out) if (rand() < 0.05) { const w = b.pose.out(Math.round(bone.getX(q)), [p.getX(q), p.getY(q), p.getZ(q)]); mx += w[0]; mz += w[2]; n++; } b.place(x - mx / Math.max(1, n), 0.4, z - mz / Math.max(1, n), yaw); b.update(1 / 60); one.troupe.show(0, b.pose); scene.add(one.troupe.mesh);
    };
    const arm = (side: number, pair: number) => (b: PentecopterusBody, i: number) => b.arms.some((a) => a.side === side && a.pair === pair && i >= a.first && i <= a.first + a.joints), rings = (from: number, to: number) => (b: PentecopterusBody, i: number) => b.places.rings.slice(from, to).includes(i);
    lay(arm(1, 1), -3.4, -2.6, 3.7); lay(arm(-1, 0), 2.9, 3.4, 0.7); lay(rings(1, 5), 0.8, -0.3, 2.75); lay(rings(8, 11), -3.2, 3, 2.1); lay(arm(-1, 1), 4.2, -3.2, 5.3); lay((b, i) => b.places.oars[0].first <= i && i <= b.places.oars[0].first + 3, -4.4, 0.3, 1.2);
  },
};
