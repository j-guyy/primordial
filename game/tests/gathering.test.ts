import test from 'node:test';
import assert from 'node:assert/strict';
import { clamp, rng, wrapAngle } from '../src/core/noise.ts';
import { Gathering, STRINGS, type News } from '../src/game/gathering.ts';

const DT = 1 / 30, FLAT = () => 0;
/** A swimmer with Pauline's own pace and turning. `aim` says how far off it steers and `late` how long it takes to react, in seconds. */
function live(seed: number, o: { aim?: number; late?: number; calls?: boolean; follow?: boolean; hunters?: boolean } = {}): { g: Gathering; news: News[]; time: number } {
  const rand = rng(seed), g = new Gathering({ x: 0, y: 8, z: 200 }, FLAT, 9, rand), me = { x: 0, y: 8, z: 200, yaw: 0 }, news: News[] = []; let t = 0, speed = 0, off = 0; const seen: ({ x: number; y: number; z: number } | null)[] = [];
  for (; t < 400 && g.part !== 'done'; t += DT) {
    if (o.calls !== false && g.calling && g.time > 0.6 + (o.late ?? 0)) g.call(me, me.yaw); if (Math.floor(t / 0.7) !== Math.floor((t - DT) / 0.7)) off = (rand() - 0.5) * 2 * (o.aim ?? 0); seen.push(o.follow === false && g.part !== 'rise' ? null : g.mark); if (seen.length > (o.late ?? 0) / DT + 1) seen.shift(); const to = seen[0];
    if (to) { me.yaw += clamp(wrapAngle(Math.atan2(to.x - me.x, to.z - me.z) + off - me.yaw), -3.6 * DT, 3.6 * DT); me.y += clamp(to.y - me.y, -30 * DT, 30 * DT); } speed += ((to ? 47 : 0) - speed) * 3 * DT; me.x += Math.sin(me.yaw) * speed * DT; me.z += Math.cos(me.yaw) * speed * DT;
    if (g.part === 'dark' && g.time > 5) g.passed(); g.update(DT, me, o.hunters !== false); news.push(...g.news.splice(0));
  } return { g, news, time: t };
}
test('whoever calls and follows the strings is joined by four, with a pause in the dark after each of the first three', () => { for (let s = 1; s < 9; s++) { const { g, news, time } = live(s); assert.equal(g.part, 'done', `${s}: ${g.task}`); assert.equal(news.filter((n) => n === 'joined').length, STRINGS.length); assert.equal(news.filter((n) => n === 'hunter').length, 3); assert.ok(time > 35 && time < 110, `${time}`); } });
test('a clumsy swimmer gets there too, and loses a string now and then', () => { let lost = 0; for (let s = 1; s < 9; s++) { const { g, news, time } = live(s, { aim: 0.95, late: 0.6 }); assert.equal(g.part, 'done', `${s}: ${g.task} after ${time}`); assert.ok(time < 260, `${time}`); lost += news.filter((n) => n === 'gone').length; } assert.ok(lost > 0, `${lost}`); });
test('without calling, or without following, nobody joins', () => { assert.equal(live(3, { calls: false }).g.joined, 0); assert.equal(live(3, { follow: false }).g.joined, 0); });
test('in a calm sea nobody has to hide', () => { const { g, news } = live(4, { hunters: false }); assert.equal(g.part, 'done'); assert.ok(!news.includes('hunter')); });
test('everybody goes dark when a hunter comes, and those who joined stay after a death', () => {
  const { g } = live(5, { calls: false }), me = { ...g.middle, yaw: 0 }; g.part = 'dark'; g.time = 0; g.joined = 2; for (let i = 0; i < 60; i++) g.update(DT, me, true); assert.ok(g.kin.every((k) => k.light < 0.05)); g.restart(me); assert.equal(g.part, 'rise'); assert.equal(g.joined, 2); assert.ok(Math.hypot(g.middle.x - me.x, g.middle.z - me.z) < 90);
});
