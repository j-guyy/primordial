import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { HOWTO } from '../src/data/howto.ts';
import { Advice, AGAIN, Coach, fill, page, reading, STUCK, why, type Bars, type Names } from '../src/game/coach.ts';

const dir = new URL('../src/', import.meta.url), read = (p: string) => readFileSync(new URL(p, dir), 'utf8');
/** Every animal that can be played: its class, its buttons and how many sizes it grows through, read from the levels themselves. */
const files = readdirSync(new URL('game/', dir)).filter((f) => f.endsWith('.ts')).map((f) => read(`game/${f}`)), all = files.join('\n');
const levels = readdirSync(new URL('periods/', dir)).filter((f) => !/models|period/.test(f)).map((f) => read(`periods/${f}`)).join('\n');
const buttons = (id: string): Names => { const m = all.match(new RegExp(`readonly id = '${id}';[^\\n]*?readonly buttons = \\{ swim: '(.*?)', dig: '(.*?)', action: '(.*?)', dash: '(.*?)' \\}`)); assert.ok(m, `${id} has buttons`); return { swim: m[1], dig: m[2], action: m[3], dash: m[4] }; };
const lives = [...levels.matchAll(/^ {4}(\w+): \{ make: \w+, stages: (\w+),/gm)].map((m) => { const s = all.match(new RegExp(`const ${m[2]}: Stage\\[\\] = \\[([\\s\\S]*?)\\];`)); assert.ok(s, m[2]); return { id: m[1], sizes: [...s[1].matchAll(/name:/g)].length - 1 }; });

test('every life of every level says what to do at every size, with keys that the animal has', () => {
  assert.ok(lives.length >= 20, `${lives.length} lives found`);
  const codes: Record<string, keyof Names> = { swim: 'swim', dig: 'dig', act: 'action', dash: 'dash' };
  for (const { id, sizes } of lives) {
    const h = HOWTO[id], b = buttons(id); assert.ok(h, `${id} has an entry`); assert.equal(h.sizes.length, sizes, `${id}: one entry for each size that grows`);
    for (const t of [h.hide, h.grown, ...Object.values(h.bars ?? {}), ...h.sizes.flatMap((s) => { assert.ok(s.goal && s.eat && s.again, id); assert.notEqual(s.eat, s.again); return [s.goal, s.eat, s.again, s.danger]; })]) for (const [, k] of t.matchAll(/\{(\w+)\}/g)) assert.ok(k === 'go' || (codes[k] && (b[codes[k]])), `${id}: {${k}} in "${t}"`);
    for (const s of h.sizes) assert.ok(s.goal.replace(/<[^>]*>/g, '').length <= 52, `${id}: "${s.goal}" fits two lines`);
    for (let n = 0; n <= sizes; n++) for (const phone of [false, true]) { const p = page(id, id, n, b, phone, false); assert.ok(p.includes('<dt>') && !p.includes('undefined') && !/\{\w+\}/.test(p), `${id} ${n}`); }
  }
  for (const id of ['cambroraster', 'sidneyia', 'hallucigenia', 'omnidens', 'endocerid']) assert.ok(page(id, id, 0, buttons(id), true, false).length > 60, id);
});

test('every second bar that a life shows has words for why it falls', () => {
  for (const [id, h] of Object.entries(HOWTO)) for (const label of Object.keys(h.bars ?? {})) assert.ok(why(id, label), `${id} ${label}`);
});

test('keys on a keyboard, buttons on a phone', () => {
  const b = { swim: 'Rise', dig: 'Sink', action: 'Drop', dash: 'Jet' };
  assert.equal(fill('Press {act}, then {dash}. {go}', b, false), 'Press <b>F</b>, then <b>Shift</b>. <b>W</b>'); assert.equal(fill('Press {act}, then {dash}. {go}', b, true), 'Press <b>Drop</b>, then <b>Jet</b>. the stick');
});

test('advice stays long enough to read, and is not cut off by something less urgent', () => {
  const long = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen'; assert.ok(reading(long, 4) >= 7); assert.ok(reading(long, 2) <= 4);
  const a = new Advice(), run = (s: number) => { for (let t = 0; t < s; t += 0.05) a.update(0.05); };
  a.say(long, 5); run(2); a.say('A snail.', 4); assert.equal(a.html, long); run(6); assert.equal(a.html, 'A snail.', 'it comes after');
  a.clear(); a.say(long, 5); run(1); a.warn(); a.say('A hunter has seen you. Hide!', 5); assert.equal(a.html, 'A hunter has seen you. Hide!'); run(5.2); assert.equal(a.html, long, 'what nobody could read comes back');
  a.clear(); a.say(long, 5); run(2); a.say('Step aside!', 2); assert.equal(a.html, 'Step aside!'); a.clear(); assert.equal(a.busy, false);
  a.say(long, 5); a.say('About this size.', 5); run(1); a.say('About the next size.', 5); a.forget(); run(9); assert.equal(a.html, 'About the next size.'); a.clear();
  a.warn(); a.say('Its spines have cracked your shell. Hide until it has healed.', 5, 1); a.say(long, 5, 1); assert.match(a.html, /^Its spines/, 'a hunter close by does not make everything urgent');
});

const bars = (o: Partial<Bars> = {}): Bars => ({ stage: 0, food: 0, growth: 0, moulting: false, fuel: null, stamina: 1, ...o });
test('a bar that falls says why', () => {
  const c = new Coach(), go = (id: string, f: (t: number) => Partial<Bars>, s: number) => { for (let t = 0; t < s; t += 0.05) c.update(0.05, id, bars(f(t))); };
  go('ampyx', (t) => ({ fuel: { label: 'Oxygen', level: 1 - t / 9, low: false } }), 1); assert.match(c.fuel, /Black mud/); go('ampyx', () => ({ fuel: { label: 'Oxygen', level: 0.9, low: false } }), 6); assert.equal(c.fuel, '');
  go('ampyx', () => ({ stage: 1 }), 0.1); assert.match(c.growth, /New size/); go('ampyx', () => ({ stage: 1 }), 10); assert.equal(c.growth, ''); go('ampyx', () => ({ stage: 1, food: 4 }), 0.1); assert.equal(c.growth, ''); go('ampyx', () => ({ stage: 1, food: 2 }), 0.1); assert.match(c.growth, /died/);
  // Hunger falls all the time: explained at first, then only when it is low.
  go('anomalocaris', (t) => ({ fuel: { label: 'Energy', level: 1 - t / 100, low: false } }), 5); assert.match(c.fuel, /Every catch/); go('anomalocaris', (t) => ({ fuel: { label: 'Energy', level: 0.9 - t / 100, low: false } }), 25); assert.equal(c.fuel, ''); go('anomalocaris', () => ({ fuel: { label: 'Energy', level: 0.2, low: true } }), 0.2); assert.match(c.fuel, /Every catch/);
});

test('whoever finds nothing to eat is told again in other words, until it works', () => {
  const c = new Coach(), said: string[] = []; c.update(0.1, 'pikaia', bars()); const run = (s: number, gain: number, able = true) => { for (let t = 0; t < s; t += 0.1) { const h = c.stuck(0.1, 0, gain, able); if (h) said.push(h); } };
  run(STUCK - 2, 0); assert.equal(said.length, 0); run(4, 0); assert.deepEqual(said, [HOWTO.pikaia.sizes[0].again]); run(AGAIN + 1, 0); assert.equal(said[1], HOWTO.pikaia.sizes[0].eat);
  run(1, 1); run(STUCK - 2, 1); assert.equal(said.length, 2, 'a meal starts the count again'); run(200, 1, false); assert.equal(said.length, 2);
});

test('after a bite it is said how to hide, once for each and three times at most', () => {
  const c = new Coach(); c.update(0.1, 'pikaia', bars()); assert.equal(c.hide(true, false), '', 'not over other advice'); assert.equal(c.hide(true, true), HOWTO.pikaia.hide); assert.equal(c.hide(true, true), '');
  for (let n = 0; n < 4; n++) { c.hide(false, true); assert.equal(!!c.hide(true, true), n < 2); }
});
