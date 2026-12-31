import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Teaching } from '../src/game/lesson.ts';
import { HOWTO } from '../src/data/howto.ts';
import { Advice, AGAIN, Coach, fill, Finds, page, reading, STUCK, why, type Bars, type Names } from '../src/game/coach.ts';

const dir = new URL('../src/', import.meta.url), read = (p: string) => readFileSync(new URL(p, dir), 'utf8');
/** Every animal that can be played: its class, its buttons and how many sizes it grows through, read from the levels themselves. */
const files = readdirSync(new URL('game/', dir)).filter((f) => f.endsWith('.ts')).map((f) => read(`game/${f}`)), all = files.join('\n');
const buttons = (id: string): Names => { const m = all.match(new RegExp(`readonly id = '${id}';[^\\n]*?readonly buttons = \\{ swim: '(.*?)', dig: '(.*?)', action: '(.*?)', dash: '(.*?)' \\}`)); assert.ok(m, `${id} has buttons`); return { swim: m[1], dig: m[2], action: m[3], dash: m[4] }; };
/** Every period that the title can load, and every life in it, however the level is written: one that cannot be read here fails, so that no new level goes without its words. */
const names = [...read('periods/period.ts').matchAll(/^ {2}(\w+): \{.*?load: async \(\) => \(await import\('\.\/([\w-]+)\.ts'\)\)/gm)].map((m) => ({ id: m[1], text: read(`periods/${m[2]}.ts`) }));
/** What stands between the brace after `from` and its partner. */
const inside = (text: string, from: number): string => { const a = text.indexOf('{', from); let depth = 0, quote = ''; for (let i = a; i < text.length; i++) { const c = text[i]; if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; } else if (`'"\``.includes(c)) quote = c; else if (c === '{') depth++; else if (c === '}' && !--depth) return text.slice(a + 1, i); } throw new Error('no end'); };
const lives = names.flatMap(({ id, text }) => {
  const at = text.search(/\bkinds: \{/); assert.ok(at > 0, `${id} has kinds`); const block = inside(text, at), made = [...block.matchAll(/(\w+): \{ make: \w+, stages: (\w+),/g)];
  assert.ok(made.length > 0 && made.length === [...block.matchAll(/\bmake: /g)].length, `every life of ${id} can be read`);
  return made.map((m) => { const s = all.match(new RegExp(`const ${m[2]}: Stage\\[\\] = \\[([\\s\\S]*?)\\];`)); assert.ok(s, m[2]); return { id: m[1], sizes: [...s[1].matchAll(/name:/g)].length - 1 }; });
});

test('every life of every level says what to do at every size, with keys that the animal has', () => {
  assert.equal(names.length, [...read('periods/period.ts').matchAll(/\bload: /g)].length, 'every period was read'); assert.ok(lives.length >= 22, `${lives.length} lives found`); assert.ok(lives.some((l) => l.id === 'pauline'));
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

test('danger goes before a lesson, and a lesson before news', () => {
  const a = new Advice(), run = (s: number, danger = 0) => { for (let t = 0; t < s - 1e-6; t += 0.05) a.update(0.05, danger); }, stop = 'Stop dead.', eaten = 'You have eaten this patch up, so go on to the next one.';
  // With a hunter near, what the life says about it stays, and the rest comes afterwards.
  a.now('Follow the arc.', 0); a.now('Follow the arc.', 0.8); a.say(eaten, 7, 0.8); assert.equal(a.now('Follow the arc.', 0.8), eaten, 'words from before the hunter came are no warning');
  assert.equal(a.now(stop, 0.8), stop); a.say('A snail.', 5, 0.8); for (let i = 0; i < 40; i++) { run(0.05, 0.8); assert.equal(a.now(stop, 0.8), stop); } run(0.6); assert.equal(a.html, eaten);
  // A warning is read first, and then makes way for what to do right now.
  a.clear(); a.warn(); a.say('A long shadow has stopped above you. Get down.', 5, 0.5); run(1, 0.5); assert.match(a.now('Hold F to shut.', 0.5), /shadow/); run(2, 0.5); assert.equal(a.now('Hold F to shut.', 0.5), 'Hold F to shut.');
  // News makes way for a lesson, and comes back.
  a.clear(); a.say('You felt a snail.', 5, 0, 'news'); run(0.5); a.say('You are in the line.', 7); assert.match(a.html, /line/); run(9); assert.match(a.html, /snail/); a.say(eaten, 3, 0.9, 'lesson'); a.warn(); a.say(stop, 5, 0.9); a.say('Eaten.', 3, 0.9, 'lesson'); assert.equal(a.html, stop);
});

test('a warning goes when what it warned of is over', () => {
  const a = new Advice(), run = (s: number, danger = 0) => { for (let t = 0; t < s - 1e-6; t += 0.05) a.update(0.05, danger); }, long = 'It has seen you and is coming, so get in among the sponges, or lie still on the mud until it has gone away again.';
  a.warn(); a.say(long, 9, 0.5); run(2, 0.6); run(1); assert.ok(a.busy, 'not before it could be read'); run(4); assert.ok(!a.busy);
  a.clear(); a.warn(); a.say(long, 9, 0); run(6); assert.ok(a.busy, 'nothing has come yet'); let low = true; a.clear(); a.warn(); a.say('You are running out of oxygen. Rise.', 7, 0, undefined, () => low); run(3); assert.ok(a.busy); low = false; run(0.1); assert.ok(!a.busy);
});

test('news about animals waits for a calm moment', () => {
  const f = new Finds(), run = (s: number, danger: number, free = true) => { let out = ''; for (let t = 0; t < s; t += 0.05) out ||= f.next(0.05, danger, free); return out; };
  f.add('a'); f.add('b'); f.add('c'); assert.equal(run(5, 0.5), ''); assert.equal(run(5, 0, false), ''); assert.equal(run(1, 0), ''); assert.equal(run(1, 0), 'b', 'the oldest is dropped, as the database has it too');
});

test('a new size is taught until it works, whatever else there was to say', () => {
  const l = new Teaching((n) => (n ? `Trick ${n}` : '')); l.at(0); assert.equal(l.open, false); l.at(1); assert.ok(l.open && l.telling, 'noticed without being asked for its words'); for (let t = 0; t < 60; t++) l.update(1, 1, false);
  assert.equal(l.update(1, 1, false), ''); assert.ok(l.open && !l.telling, 'the arrow still leads to it'); l.used(); assert.equal(l.open, false); l.at(1); assert.equal(l.open, false); l.at(2); assert.ok(l.open);
});

test('every F button is on the screen of a phone, unless the life hides it for a reason', () => {
  // A life of Orsten once had buttons that no phone ever showed.
  assert.match(read('game/tiny-life.ts'), /'moult', 'show', !!this\.buttons\.action/);
  for (const { id } of lives) if (buttons(id).action) { const own = files.find((f) => f.includes(`readonly id = '${id}'`))!; assert.ok(!/flag\('moult', 'show', false\)/.test(own), id); }
});
