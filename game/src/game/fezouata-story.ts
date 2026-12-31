import { fezouataFlock } from '../creature/fezouata.ts';
import { turning } from '../creature/known-body.ts';
import type { Flock } from '../creature/kit.ts';
import { FEZOUATA_NOTES, FEZOUATA_PLACE, FEZOUATA_REMAINS, FEZOUATA_SOURCE } from '../data/fezouata.ts';
import type { Rock } from '../ui/fossil.ts';
import type { Story } from './ending.ts';
import { dateText, epoch } from './fezouata.ts';

const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
/** The words of the ending in Morocco. */
export const FEZOUATA_STORY: Story = {
  heading: 0, storm: true, first: 'Another storm is coming, and this one is stronger.', firsts: { aegirocassis: 'You have grown old. Your flaps are slowing, and you sink towards the mud.', carcinosoma: 'You settle on the mud to shed your skin one last time. Far above, a storm is coming.', ampyx: 'The line is on its way out again. The floor is humming: another storm, and a stronger one.' }, flow: 'The silt lifts off the floor. There is no way out of this one.', under: 'It settles over you in the dark, finer than flour.', epoch, dateText, remains: FEZOUATA_REMAINS, notes: FEZOUATA_NOTES, place: FEZOUATA_PLACE, source: FEZOUATA_SOURCE,
  fine: 'Most animals left no fossil at all. Yours is made from the animal you played, so its place in the rock is our invention.',
  told: (r, life) => `You ${r.id === 'carcinosoma' ? `made ${n(life.eaten, 'catch', 'catches')}` : `took ${n(life.eaten, 'mouthful', 'mouthfuls')} of food`} and died ${n(life.deaths, 'time', 'times')} on the way here.${r.id === 'ampyx' ? (r.young ? ` ${r.young === 1 ? 'One other walked' : `${r.young} others walked`} behind you to the end.${r.young < 11 ? ' The gap is where one was lost.' : ''}` : ' You walked alone.') : r.id === 'carcinosoma' ? ' This is the skin you left behind, or what remains of it.' : ''}`,
};

/** Keeps only the parts of a model that lie where `keep` says, and drops the rest. */
function pieces(f: Flock, keep: (x: number, y: number, z: number) => boolean): Flock {
  const g = f.mesh.geometry, p = g.attributes.position, was = g.index, out: number[] = [], count = was ? was.count : p.count; for (let i = 0; i < count; i += 3) { const q = [0, 1, 2].map((k) => (was ? was.getX(i + k) : i + k)), mid = (of: (j: number) => number) => (of(q[0]) + of(q[1]) + of(q[2])) / 3; if (keep(mid((j) => p.getX(j)), mid((j) => p.getY(j)), mid((j) => p.getZ(j)))) out.push(...q); } g.setIndex(out); return f;
}
/** Siltstone from the desert south of the Atlas, with prints in the red and yellow of rust. */
export const ZAGORA: Rock = {
  drawn: { aegirocassis: 9.6, ampyx: 1.75, carcinosoma: 9 }, sideways: new Set(), soft: new Set(), relief: { aegirocassis: 0.75, ampyx: 0.5, carcinosoma: 0.34 },
  face: [[0.235, 0.21, 0.165], [0.42, 0.385, 0.3]], edge: [[0.16, 0.13, 0.095], [0.4, 0.33, 0.235]], stain: [0.46, 0.235, 0.075], film: [[0.17, 0.035, 0.012], [0.62, 0.27, 0.06]], films: { aegirocassis: [[0.13, 0.07, 0.035], [0.47, 0.33, 0.18]] }, shine: 0.08, turns: true, lean: { aegirocassis: 0.6, ampyx: 0.8, carcinosoma: 0.85 }, span: { aegirocassis: 8.4, ampyx: 2.7, carcinosoma: 7 }, known: turning, floor: [[0.2, 0.135, 0.08], [0.45, 0.33, 0.205]], hills: true, dry: true, rise: 0.4, halo: 0.3,
  press(scene, { id, young = 0 }, size) {
    const add = (f: Flock) => { scene.add(f.mesh); return f; };
    if (id === 'aegirocassis') { add(fezouataFlock(id, 1, 2.2)).set(0, { x: 0, y: 0.6, z: 0 }, size, 3.62, 0, 1.2, 0.4, 0.75, 0.05); const s = add(fezouataFlock('babinka', 3, 1.2)); [[4.9, 3, 1], [-4.8, 2.7, 3], [4.3, -4, 5]].forEach(([x, z, a], i) => s.set(i, { x, y: 0.3, z }, 0.3, a, 0, 0, 0, 0, 0, 1.4)); return; }
    if (id === 'carcinosoma') {
      // The limbs of one side, a few loose ones, and bits of the back, not where they were in life.
      const at = (keep: (x: number, y: number, z: number) => boolean, x: number, z: number, yaw: number, lay = 0) => pieces(add(fezouataFlock(id, 1, 2)), keep).set(0, { x, y: 0.4 + lay, z }, size, yaw, 0, 1.4, 0.3, 0.2);
      at((x, _, z) => x > 0.1 && z > 0.19, -2.2, 1.2, 3.5); at((x, _, z) => x < -0.085 && z > 0.14, 0.9, 2.6, 2.7); at((x, _, z) => Math.abs(x) < 0.12 && z > -0.12 && z < -0.03, 1.6, -1.8, 0.6); at((x, _, z) => x > -0.03 && x < 0.13 && z > -0.02 && z < 0.06, -1.6, -2.6, 2.2); return;
    }
    // The whole line as it walked, nose to tail along a bend, with a gap where one was lost.
    const f = add(fezouataFlock('ampyx', young + 1, 1.8)), gap = young > 1 && young < 11 ? Math.ceil(young * 0.55) : 99, step = Math.min(1.32, 10.4 / Math.max(1, young + (gap < 99 ? 1 : 0))), all = young + (gap < 99 ? 1 : 0); for (let i = 0; i <= young; i++) { const u = (i >= gap ? i + 1 : i) - all / 2, z = u * step, x = 1.5 * Math.sin(z * 0.42) + 0.5, turn = Math.atan2(-1.5 * 0.42 * Math.cos(z * 0.42), -1); f.set(i, { x, y: 0.4, z }, size * (i ? 0.88 + 0.12 * Math.sin(i * 2.7) : 1), turn + 0.09 * Math.sin(i * 1.9), 0, i, 0.4); }
    const t = add(fezouataFlock('asaphellus', 1, 1.6)); t.set(0, { x: -3.6, y: 0.3, z: 2.4 }, size * 2.1, 0.9, 0, 1, 0.3); const s = add(fezouataFlock('setapedites', 5, 1.2)); [[3.9, 1.2], [4.4, -2.3], [-3.1, -2.8], [-4.3, -0.4], [3.5, 3.6]].forEach(([x, z], i) => s.set(i, { x, y: 0.3, z }, size * 0.3, i * 1.7, 0, i, 0.4));
  },
};
