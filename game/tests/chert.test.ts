import test from 'node:test';
import assert from 'node:assert/strict';
import { palaeocharinusShape } from '../src/creature/rhynie-tarbid.ts';
import { AGE, BURIALS, burialOf, dateText, epoch, LIGHT, SHELTER, YEARS, type Buried } from '../src/data/rhynie-burial.ts';
import { RHYNIE_ANIMALS } from '../src/data/rhynie.ts';
import { between, flesh, folded, FROM, HALF, hull, INNER, laid, madeUp, OUTER, places, SPECIMENS, TO } from '../src/ui/chert-cuts.ts';

const ALL = Object.entries(BURIALS) as [Buried, (typeof BURIALS)[Buried]][];
test('the years in the stone run from the first month to the year of the find', () => {
  for (const [id, b] of ALL) {
    assert.equal(burialOf(id), b); const date = (p: number) => dateText(b, p); assert.equal(date(0), 'The first month'); assert.equal(date(0.3), 'The first year'); assert.equal(date(0.42), `${AGE} million years ago`); assert.equal(date(1), { palaeocharinus: '1912', rhyniella: '1926', crussolum: '1997' }[id]);
    let last = Infinity; for (let p = 0.4; p < 0.84; p += 0.01) { const n = Number(date(p).split(' ')[0]); assert.ok(n <= last && n > 0, `${p}: ${n}`); last = n; }
    b.epochs.forEach(([at, text], i) => { assert.ok(!i || at > b.epochs[i - 1][0]); assert.equal(epoch(b, at + 0.001), text); const next = b.epochs[i + 1]?.[0] ?? 1; assert.ok((next - at) * YEARS > text.length / 34, `too short to read: ${text}`); });
    for (const list of [b.rest, b.showing]) list.forEach(([at], i) => assert.ok(!i || at > list[i - 1][0])); assert.ok(b.rest.at(-1)![0] < SHELTER - 3); assert.ok(b.showing.at(-1)![0] <= LIGHT);
    for (const s of b.stops) { const said = b.showing.filter(([at]) => at <= s.there).pop()![1]; assert.match(said, new RegExp(s.what, 'i'), s.what); }
  }
});
test('nobody knows how they died, and the words say so', () => { for (const [, b] of ALL) { assert.ok(b.rest.some(([, t]) => /Nobody knows/.test(t) && /guess/.test(t))); assert.ok(b.truth.some((l) => l.evidence === 'guess' && /How you died/.test(l.text))); } });
test('what was real of each: evidence has a source', () => {
  for (const [id, b] of ALL) {
    for (const kind of ['fossil', 'inferred', 'guess']) assert.ok(b.truth.some((l) => l.evidence === kind)); assert.ok(b.truth.some((l) => l.about === id));
    for (const l of [...b.truth, ...b.notes]) { if (l.evidence !== 'guess') assert.match(l.source?.[1] ?? '', /^https:/, l.text); assert.doesNotMatch(l.text, /—|undefined/); } for (const l of b.truth) if (l.about) assert.ok(RHYNIE_ANIMALS.some((c) => c.id === l.about), l.about); assert.doesNotMatch([b.lies, b.fine, b.place, b.fades, ...b.epochs.flat(), ...b.showing.flat()].join(), /—|undefined/);
  }
});
test('each ending is its own', () => { for (const key of ['lies', 'fades', 'place', 'found'] as const) assert.equal(new Set(ALL.map(([, b]) => b[key])).size, 3, key); });
test('the models mark what is made up: a little of Palaeocharinus, the hairs of Rhyniella, nearly all of Crussolum', () => {
  const share = (id: Buried) => { const m = madeUp(id, 0.8); return m.filter(Boolean).length / m.length; }; assert.equal(madeUp('palaeocharinus', 0.8).length, palaeocharinusShape(0.8).geometry.attributes.position.count);
  assert.ok(share('palaeocharinus') > 0 && share('palaeocharinus') < 0.1); assert.ok(share('rhyniella') > 0.1 && share('rhyniella') < 0.5); assert.ok(share('crussolum') > 0.9 && share('crussolum') < 1);
});
/** Whether the slice at a place holds this kind of thing, close to where one looks. */
const near = (cut: ReturnType<typeof flesh>, what: string, q: number[], far = 0.16) => { for (let i = 0; i < cut.stuff.length; i++) { if (cut.stuff[i] !== what) continue; const c = between(cut.at, i * 9, q[2] - 0.05, q[2] + 0.05); for (let k = 0; k < c.length; k += 3) if (Math.hypot(c[k] - q[0], c[k + 1] - q[1]) < far) return true; } return false; };
test('the folded animal fits its stem, and the light meets a leg, a lung and an eye in that order', () => {
  const p = folded(0.6).pose, cut = flesh(p), at = places(p); assert.ok(OUTER * 2 <= 6, 'no thicker than the thickest stems of Aglaophyton');
  let far = 0, low = 9, high = -9; for (let i = 0; i < cut.at.length; i += 3) { far = Math.max(far, Math.hypot(cut.at[i], cut.at[i + 1])); low = Math.min(low, cut.at[i + 2]); high = Math.max(high, cut.at[i + 2]); }
  assert.ok(far < INNER, `${far}`); assert.ok(INNER < HALF); assert.ok(low > FROM && high < TO, `${low} ${high}`); assert.ok(at.leg[2] < at.lung[2] - 0.5 && at.lung[2] < at.eye[2] - 0.5);
  assert.ok(near(cut, 'skin', at.leg)); assert.ok(near(cut, 'lung', at.lung)); assert.ok(near(cut, 'lens', at.eye)); assert.equal(new Set(cut.lens.values()).size, 28, 'two middle eyes and thirteen lenses on each side');
});
test('the springtail and the pieces of the centipede lie within their pictures, and each stop shows something', () => {
  for (const id of ['rhyniella', 'crussolum'] as const) {
    const S = SPECIMENS[id], p = laid(id, 0.8).pose, cut = S.cut(p), at = S.places(p); for (let i = 0; i < cut.at.length; i += 3) { assert.ok(Math.abs(cut.at[i]) < S.half && Math.abs(cut.at[i + 1]) < S.half, `${id} ${cut.at[i]} ${cut.at[i + 1]}`); assert.ok(cut.at[i + 2] > S.from && cut.at[i + 2] < S.to, `${id} deep ${cut.at[i + 2]}`); }
    assert.deepEqual(Object.keys(at).sort(), BURIALS[id].stops.map((s) => s.what).sort()); for (const s of BURIALS[id].stops) assert.ok(near(cut, s.what === 'eye' ? 'lens' : 'skin', at[s.what], id === 'crussolum' ? 1 : 0.16), `${id} ${s.what}`);
    assert.equal(new Set(cut.lens.values()).size, id === 'rhyniella' ? 14 : 0);
  }
});
test('a triangle is cut down to one layer', () => { const t = [0, 0, 0, 1, 0, 1, 0, 1, 1]; assert.equal(between(t, 0, 2, 3).length, 0); assert.equal(between(t, 0, 0, 1).length, 9); const c = between(t, 0, 0.25, 0.5); assert.equal(c.length, 12); for (let k = 2; k < c.length; k += 3) assert.ok(c[k] >= 0.25 && c[k] <= 0.5); assert.equal(hull([[0, 0], [1, 0], [1, 1], [0, 1], [0.5, 0.5]]).length, 4); });
