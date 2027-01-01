import test from 'node:test';
import assert from 'node:assert/strict';
import { palaeocharinusMade, palaeocharinusShape } from '../src/creature/rhynie-tarbid.ts';
import { AGE, dateText, epoch, EPOCHS, LIGHT, NOTES, REMAINS, REST, SHELTER, SHOWING, STOPS, TARBID_TRUTH, YEARS } from '../src/data/rhynie-burial.ts';
import { RHYNIE_ANIMALS } from '../src/data/rhynie.ts';
import { between, flesh, folded, FROM, HALF, hull, INNER, OUTER, places, TO } from '../src/ui/chert-cuts.ts';

test('the years in the stem run from the first month to 1912', () => {
  assert.equal(dateText(0), 'The first month'); assert.equal(dateText(0.3), 'The first year'); assert.equal(dateText(0.42), `${AGE} million years ago`); assert.equal(dateText(1), '1912');
  let last = Infinity; for (let p = 0.4; p < 0.84; p += 0.01) { const n = Number(dateText(p).split(' ')[0]); assert.ok(n <= last && n > 0, `${p}: ${n}`); last = n; }
  EPOCHS.forEach(([at, text], i) => { assert.ok(!i || at > EPOCHS[i - 1][0]); assert.equal(epoch(at + 0.001), text); const next = EPOCHS[i + 1]?.[0] ?? 1; assert.ok((next - at) * YEARS > text.length / 34, `too short to read: ${text}`); });
  for (const list of [REST, SHOWING]) list.forEach(([at], i) => assert.ok(!i || at > list[i - 1][0])); assert.ok(REST.at(-1)![0] < SHELTER - 3); assert.ok(SHOWING.at(-1)![0] <= LIGHT);
  for (const s of STOPS) { const said = SHOWING.filter(([at]) => at <= s.there).pop()![1]; assert.match(said, { leg: /leg/, lung: /lung/, eye: /eye/ }[s.what], s.what); }
});
test('nobody knows how it died, and the words say so', () => { assert.ok(REST.some(([, t]) => /Nobody knows/.test(t) && /guess/.test(t))); assert.ok(TARBID_TRUTH.some((l) => l.evidence === 'guess' && /How you died/.test(l.text))); });
test('what was real of Palaeocharinus: evidence has a source', () => {
  for (const kind of ['fossil', 'inferred', 'guess']) assert.ok(TARBID_TRUTH.some((l) => l.evidence === kind)); assert.ok(TARBID_TRUTH.some((l) => l.about === 'palaeocharinus'));
  for (const l of [...TARBID_TRUTH, ...NOTES, REMAINS.note]) { if (l.evidence !== 'guess') assert.match(l.source?.[1] ?? '', /^https:/, l.text); assert.doesNotMatch(l.text, /—|undefined/); } for (const l of TARBID_TRUTH) if (l.about) assert.ok(RHYNIE_ANIMALS.some((c) => c.id === l.about), l.about);
});
test('the model marks what is made up, and most of it stays', () => { const m = palaeocharinusMade(0.8), part = m.filter(Boolean).length / m.length; assert.equal(m.length, palaeocharinusShape(0.8).geometry.attributes.position.count); assert.ok(part > 0 && part < 0.1, `${part}`); });
test('the folded animal fits its stem, and the light meets a leg, a lung and an eye in that order', () => {
  const p = folded(0.6).pose, cut = flesh(p), at = places(p); assert.ok(OUTER * 2 <= 6, 'no thicker than the thickest stems of Aglaophyton');
  let far = 0, low = 9, high = -9; for (let i = 0; i < cut.at.length; i += 3) { far = Math.max(far, Math.hypot(cut.at[i], cut.at[i + 1])); low = Math.min(low, cut.at[i + 2]); high = Math.max(high, cut.at[i + 2]); }
  assert.ok(far < INNER, `${far}`); assert.ok(INNER < HALF); assert.ok(low > FROM && high < TO, `${low} ${high}`); assert.ok(at.leg[2] < at.lung[2] - 0.5 && at.lung[2] < at.eye[2] - 0.5);
  // At each stop the thing itself is in the slice, close to where one looks.
  const near = (what: string, q: number[]) => { for (let i = 0; i < cut.stuff.length; i++) { if (cut.stuff[i] !== what) continue; const c = between(cut.at, i * 9, q[2] - 0.05, q[2] + 0.05); for (let k = 0; k < c.length; k += 3) if (Math.hypot(c[k] - q[0], c[k + 1] - q[1]) < 0.16) return true; } return false; };
  assert.ok(near('skin', at.leg)); assert.ok(near('lung', at.lung)); assert.ok(near('lens', at.eye)); assert.equal(new Set(cut.lens.values()).size, 28, 'two middle eyes and thirteen lenses on each side');
});
test('a triangle is cut down to one layer', () => { const t = [0, 0, 0, 1, 0, 1, 0, 1, 1]; assert.equal(between(t, 0, 2, 3).length, 0); assert.equal(between(t, 0, 0, 1).length, 9); const c = between(t, 0, 0.25, 0.5); assert.equal(c.length, 12); for (let k = 2; k < c.length; k += 3) assert.ok(c[k] >= 0.25 && c[k] <= 0.5); assert.equal(hull([[0, 0], [1, 0], [1, 1], [0, 1], [0.5, 0.5]]).length, 4); });
