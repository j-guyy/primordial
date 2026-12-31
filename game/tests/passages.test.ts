import test from 'node:test';
import assert from 'node:assert/strict';
import { longOf, PASSAGES, passageTo } from '../src/data/passages.ts';
import { CHAPTERS, after, OPEN_AT_FIRST, periodOf, Progress } from '../src/game/progress.ts';
import { SHELVES } from '../src/data/record.ts';

const shelf = () => { const kept = new Map<string, string>(); return { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }; };
const livesOf = (period: string) => SHELVES.filter((s) => periodOf(s.place) === period).flatMap((s) => s.players);

test('there is a film before every period but the first', () => { for (const p of CHAPTERS.slice(1)) assert.ok(passageTo(p), p); assert.equal(PASSAGES.length, CHAPTERS.length - 1); });
test('time runs forward without gaps through each film, and ice and sea level join up', () => {
  for (const film of PASSAGES) {
    const spans = film.parts.flatMap((p) => ('earth' in p ? p.earth.map((l) => l.age) : [p.age])); for (let i = 0; i < spans.length; i++) { assert.ok(spans[i][1] < spans[i][0]); if (i) assert.equal(spans[i][0], spans[i - 1][1], film.name); }
    for (const p of film.parts) if ('earth' in p) for (let i = 1; i < p.earth.length; i++) { const a = p.earth[i - 1], b = p.earth[i]; if (a.ice && b.ice) assert.equal(b.ice[0], a.ice[1]); assert.equal(b.fall?.[0] ?? 0, a.fall?.[1] ?? 0); }
    assert.ok(film.parts.reduce((s, p) => s + longOf(p), 0) < 110, film.name);
  }
});
test('every line of a film stays long enough to read, and its last screen says what is a guess', () => {
  for (const film of PASSAGES) {
    for (const p of film.parts) for (const l of 'earth' in p ? p.earth : [p]) l.words.forEach(([at, text], i) => { const till = l.words[i + 1]?.[0] ?? l.long; assert.ok(till - at >= text.length / 24, `${(till - at).toFixed(1)} s for: ${text}`); });
    assert.deepEqual(film.facts.map(([h]) => h), ['Lost', 'New', 'Still debated', 'Our guess']);
  }
});
test('while the game is being built everything is open, and the switch is remembered', () => {
  assert.equal(OPEN_AT_FIRST, true); const store = shelf(), p = new Progress(() => false, store); assert.ok(CHAPTERS.every((c) => p.open(c))); p.everything = false; assert.deepEqual(CHAPTERS.filter((c) => p.open(c)), [CHAPTERS[0]]); assert.equal(new Progress(() => false, store).everything, false);
});
test('periods open one at a time, once every earlier life is finished', () => {
  const done = new Set<string>(), p = new Progress((id) => done.has(id), shelf()); p.everything = false;
  CHAPTERS.forEach((c, i) => {
    assert.deepEqual(CHAPTERS.filter((x) => p.open(x)), CHAPTERS.slice(0, i + 1)); const next = after(c), lives = livesOf(c); assert.ok(lives.length); if (!next) return;
    lives.forEach((id, k) => { assert.equal(p.open(next), false); done.add(id); assert.equal(p.check(), k === lives.length - 1 ? next : null); }); assert.equal(p.missing(next).left.length, 0);
  });
});
test('a period that was earned stays open when a life is added to an earlier one, and closes on starting over', () => {
  const store = shelf(), lives = new Set(livesOf(CHAPTERS[0])), p = new Progress((id) => lives.has(id), store); p.everything = false; assert.ok(p.open(CHAPTERS[1])); p.watch(CHAPTERS[1]);
  const later = new Progress(() => false, store); assert.ok(later.open(CHAPTERS[1]) && later.watched(CHAPTERS[1])); Progress.forget(store); const again = new Progress(() => false, store); assert.ok(!again.open(CHAPTERS[1]) && !again.watched(CHAPTERS[1]));
});
test('broken or blocked storage does not stop the game', () => {
  assert.ok(new Progress(() => false, { getItem: () => '{oops', setItem: () => { throw new Error('full'); }, removeItem: () => {} }).open(CHAPTERS[0])); const p = new Progress(() => false, { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => {} }); p.everything = false; assert.equal(p.open(CHAPTERS[1]), false);
});
