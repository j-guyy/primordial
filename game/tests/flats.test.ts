import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creek, CURLS, flat, LAST, Lurk, Moist, Pods, PROSCORPIUS_STAGES, PUDDLES, Shoal, STINGS, Trek, TREK } from '../src/game/flats.ts';
import { rng } from '../src/core/noise.ts';

const DT = 1 / 60, usual = (x: number, z: number) => -flat(x, z), low = (by: number) => (x: number, z: number) => -flat(x, z) - by, far = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
test('the flat is dry, with pools and a creek in it, and at the end only one pool is left', () => {
  for (const p of [...PUDDLES, LAST]) assert.ok(usual(p.x, p.z) > 1.3, `the pool at ${p.x} ${p.z} holds water`); assert.ok(usual(creek(700), 700) > 3, 'the creek too'); assert.ok(usual(80, 700) < 0 && usual(60, 780) < 0, 'dry land between them');
  for (const p of PUDDLES) assert.ok(low(4.6)(p.x, p.z) < 0.25, `gone at the end: ${p.x} ${p.z}`); assert.ok(low(4.6)(LAST.x, LAST.z) > 0.6); for (const [x, z] of CURLS) assert.ok(usual(x, z) < 0, `the curled plate at ${x} ${z} is on dry mud`);
});
test('a scorpion dries out in the sun, slowly in the shade, and water puts it right at once', () => {
  const m = new Moist(), lasts = (sun: number, hard = 1) => { m.begin(); let t = 0; while (!m.update(DT, sun, 0, hard)) t += DT; return t; }; const sun = lasts(1), shade = lasts(0); assert.ok(sun > 18 && sun < 26 && shade > 50, `${sun} ${shade}`); lasts(1); for (let t = 0; t < 1.3; t += DT) m.update(DT, 1, 1); assert.equal(m.wet, 1); assert.equal(m.parched, 0);
});
test('a seed shrimp shuts itself in when it is grabbed, and gapes only on dry mud', () => {
  const P = new Pods(rng(3)), me = { x: 999, z: 999, length: 1.3, speed: 0 }; P.fill([1], 5, [0.4, 0.5]); for (let t = 0; t < 20; t += DT) P.update(DT, usual, me); for (const o of P.list) assert.ok(far(o, PUDDLES[1]) < PUDDLES[1].r && usual(o.x, o.z) > 0, 'stays in its pool');
  const o = P.near(P.list[0], 1)!; o.held = true; for (let t = 0; t < 6; t += DT) P.update(DT, usual, me); assert.ok(o.open < 0.05, 'shut in the water'); Object.assign(o, { x: 62, z: 780 }); for (let t = 0; t < 1; t += DT) P.update(DT, usual, me); assert.ok(o.open < 0.05, 'not at once'); for (let t = 0; t < 2.5; t += DT) P.update(DT, usual, me); assert.ok(o.open > 0.9, 'then it gapes');
});
test('the young sea scorpion catches whoever stays in the water, and cannot follow onto the mud', () => {
  const hunt = (act: (t: number, l: Lurk) => { x: number; z: number }) => { const l = new Lurk(1, 6, rng(5)), news: string[] = []; l.off = 0; for (let t = 0; t < 25; t += DT) { const at = act(t, l), e = l.update(DT, usual, { ...at, length: 1.3, depth: usual(at.x, at.z), open: true }); if (e) news.push(e); assert.ok(usual(l.x, l.z) > 0, 'it stays in the water'); } return news; };
  assert.ok(hunt(() => ({ x: PUDDLES[1].x + 5, z: PUDDLES[1].z })).includes('bite')); let out = false; const saved = hunt((_, l) => { out ||= l.mood === 'hunt'; return out ? { x: 62, z: 780 } : { x: PUDDLES[1].x + 8, z: PUDDLES[1].z }; }); assert.ok(!saved.includes('bite') && saved.includes('foiled') && saved.includes('left'), `${saved}`);
});
test('a stranded shrimp takes three stings, and warns before it lashes out', () => {
  const s = new Shoal(rng(2)); s.fill([1]); const o = s.list[0], news: string[] = []; for (let t = 0; t < 12; t += DT) { const e = s.update(DT, { x: o.x, z: o.z, length: 3 }); if (e) news.push(e.what); } assert.equal(news[0], 'trembles'); assert.ok(news.includes('hit')); for (let i = 1; i < news.length; i++) assert.ok(news[i] !== 'hit' || news[i - 1] === 'trembles', 'never without a warning'); for (let i = 1; i < STINGS; i++) assert.equal(s.sting(o), false); assert.equal(s.sting(o), true); assert.equal(o.mood, 'still');
});
test('the last walk is too long for one skin full of water, and the shade on the way makes it possible', () => {
  const pace = (5.8 + 2.35 * PROSCORPIUS_STAGES[3].length) * 0.82, walk = (shade: boolean) => { const T = new Trek(), m = new Moist(), p = { ...TREK.from }; let resting = false; for (let t = 0; t < 150; t += DT) { T.update(DT); const c = T.under(p); let damp = 0; if (resting && c && c.damp > 0 && m.wet < 0.97) { damp = 0.42; c.damp -= DT / 4.6; } else { resting = false; const goal = shade && m.wet < 0.6 && far(p, LAST) > 45 ? T.curls.filter((o) => o.damp > 0.3).sort((a, b) => far(a, p) + 0.4 * far(a, LAST) - far(b, p) - 0.4 * far(b, LAST))[0] : LAST, d = far(goal, p); if (goal !== LAST && d < 1) resting = true; p.x += ((goal.x - p.x) / d) * pace * DT; p.z += ((goal.z - p.z) / d) * pace * DT; } if (m.update(DT, T.sun, damp, c ? 1 : Trek.HARD) && !c) return 0; if (far(p, LAST) < 15) return t; } return -1; };
  assert.equal(walk(false), 0, 'straight on: dried out'); const t = walk(true); assert.ok(t > 25 && t < 90, `with rests in the shade: ${t}`); const T = new Trek(); for (let t = 0; t < 90; t += DT) T.update(DT); assert.ok(T.kin.every((k) => k.home), 'the others get there too');
});
