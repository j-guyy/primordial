import { deltaFlock } from '../creature/delta.ts';
import { turning } from '../creature/known-body.ts';
import { CHENGJIANG_NOTES, CHENGJIANG_PLACE, CHENGJIANG_REMAINS, CHENGJIANG_SOURCE } from '../data/chengjiang.ts';
import type { Rock } from '../ui/fossil.ts';
import { dateText, epoch } from './delta.ts';
import type { Story } from './ending.ts';

const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
/** The words of the ending in China. */
export const CHENGJIANG_STORY: Story = {
  heading: 1.5, first: 'The sea is shaking. Another flood is coming down the river, the biggest yet.', flow: 'A wall of mud. It will carry you down the slope.', epoch, dateText, remains: CHENGJIANG_REMAINS, notes: CHENGJIANG_NOTES, place: CHENGJIANG_PLACE, source: CHENGJIANG_SOURCE,
  fine: 'Most animals left no fossil at all. Yours is made from the animal you played, so its place in the rock is our invention.',
  told: (r, life) => `You ${r.id === 'amplectobelua' ? `made ${n(life.eaten, 'catch', 'catches')}` : `took ${n(life.eaten, 'mouthful', 'mouthfuls')} of food`} and died ${n(life.deaths, 'time', 'times')} on the way here.${r.young ? ` ${r.young === 1 ? 'One of your young lies' : `${['', '', 'Two', 'Three', 'Four'][r.young]} of your young lie`} beside you. That they stayed with you is our guess.` : ''}`,
};
/** Yellow mudstone in a quarry in the green hills of Yunnan, with prints the colour of rust. */
export const YUNNAN: Rock = {
  drawn: { haikouichthys: 8.4, fuxianhuia: 7, amplectobelua: 6.2 }, sideways: new Set(['haikouichthys']), soft: new Set(['haikouichthys']), relief: { fuxianhuia: 0.36 },
  face: [[0.27, 0.215, 0.125], [0.47, 0.39, 0.245]], edge: [[0.17, 0.125, 0.068], [0.43, 0.345, 0.2]], stain: [0.42, 0.21, 0.075], film: [[0.105, 0.024, 0.008], [0.4, 0.145, 0.045]], shine: 0.1, turns: true, lean: { fuxianhuia: 0.85, amplectobelua: 0.75 }, span: { fuxianhuia: 6.8, amplectobelua: 5.6 }, known: turning, floor: [[0.12, 0.085, 0.045], [0.33, 0.255, 0.145]], hills: true,
  press(scene, { id, young = 0 }, size) {
    const side = id === 'haikouichthys', one = deltaFlock(id, 1, 2.4), put = (f: ReturnType<typeof deltaFlock>, i: number, x: number, z: number, long: number, turn: number, act = 0, bend = 0, phase = 1.5) => (side ? f.set(i, { x: 0, y: x, z }, long, 0, turn, phase, 0.5, act, bend) : f.set(i, { x, y: 0.4, z }, long, turn, 0, phase, 0.5, act, bend));
    put(one, 0, side ? 0.2 : 0.1, 0, size, side ? 0.13 : 3.55, id === 'fuxianhuia' ? 0.2 : 0.1, side ? 0.05 : 0.1); scene.add(one.mesh);
    if (young) { const f = deltaFlock('fuxianhuia', young, 1.4); [[-3.1, 1.2, 3.1], [-3.7, -1.3, 3.9], [2.9, 2.2, 3.3], [3.3, -0.9, 2.7]].slice(0, young).forEach(([x, z, a], i) => put(f, i, x, z, size * 0.24, a, 0, 0.1, i)); scene.add(f.mesh); }
    // Small neighbours that the same mud buried.
    const shells = deltaFlock('kunmingella', 6, 1.2); [[4.7, -3.2, 0.6], [-4.9, -3.3, 2], [4.5, 3.7, 4], [-4.6, 3.9, 5.2], [1.9, -4.9, 1.2], [-1.6, 5, 3]].forEach(([x, z, a], i) => (side ? shells.set(i, { x: -0.8, y: x * 0.62, z: z * 1.15 }, 0.62, 0, a, i, 0.5, 0.6) : shells.set(i, { x, y: 0.2, z }, 0.55, a, 0, i, 0.5, 0.6, 0, 1.4))); scene.add(shells.mesh);
    const worm = deltaFlock('cricocosmia', 1, 1.6); if (side) worm.set(0, { x: -0.8, y: -2.9, z: 1.2 }, 3.6, 0, 0.5, 1, 1, 0, 0.6); else worm.set(0, { x: 3.9, y: 0.2, z: young ? -3.8 : 1.2 }, 3.4, 0.7, 0, 1, 1, 0, 0.7); scene.add(worm.mesh);
  },
};
