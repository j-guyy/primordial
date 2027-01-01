import test from 'node:test';
import assert from 'node:assert/strict';
import { TRUTHS } from '../src/data/truths.ts';
import { CREATURES } from '../src/data/creatures.ts';
import { SHELVES } from '../src/data/record.ts';
import { Kit } from '../src/creature/kit.ts';
import { buildDelta } from '../src/creature/delta.ts';
import { buildTiny } from '../src/creature/orsten.ts';
import { aegirocassis } from '../src/creature/faraway.ts';
import { treptoceras } from '../src/creature/treptoceras.ts';

const OLDER = SHELVES.filter((s) => !['nilpena', 'zapla', 'iowa', 'herefordshire', 'qujing', 'bertie', 'rhynie', 'gogo', 'cairo', 'cleveland', 'greenland', 'beargulch', 'joggins', 'garnett', 'texas', 'madagascar', 'karoo'].includes(s.place)).flatMap((s) => s.players);

test('every animal you can play in the older levels has its "What was real?"', () => {
  assert.equal(OLDER.length, 15); assert.deepEqual(Object.keys(TRUTHS).sort(), [...OLDER].sort());
  for (const [id, t] of Object.entries(TRUTHS)) {
    assert.ok(t.fades && t.lines.length >= 6, id); for (const kind of ['fossil', 'guess']) assert.ok(t.lines.some((l) => l.evidence === kind), `${id} has no ${kind}`);
    assert.ok(t.lines.some((l) => l.about === id), `${id} does not open its own card`);
    for (const l of t.lines) { if (l.evidence !== 'guess') assert.match(l.source?.[1] ?? '', /^https:/, `${id}: ${l.text}`); if (l.about) assert.ok(CREATURES.some((c) => c.id === l.about), `${id}: ${l.about}`); assert.doesNotMatch(l.text, /—|undefined/); }
  }
});
test('the models mark what was borrowed or made up, and some of each stays', () => {
  const part = (k: Kit) => { const m = k.geometry().userData.made as number[]; return m.filter(Boolean).length / m.length; };
  for (const [id, k] of [['haikouichthys', buildDelta('haikouichthys')], ['amplectobelua', buildDelta('amplectobelua')], ['henningsmoenicaris', buildTiny('henningsmoenicaris')], ['agnostus', buildTiny('agnostus')], ['aegirocassis', aegirocassis(new Kit(1))], ['treptoceras', treptoceras(new Kit(1))]] as [string, Kit][]) { const p = part(k); assert.ok(p > 0 && p < 1, `${id}: ${p}`); }
  for (const k of [buildDelta('fuxianhuia'), buildTiny('rehbachiella5')]) assert.equal(part(k), 0);
});
