import test from 'node:test';
import assert from 'node:assert/strict';
import { Blind, GAP, type Told } from '../src/game/line.ts';

type Want = { x: number; z: number; hurry: boolean; still: boolean };
const at = (a: { x: number; z: number }, b: { x: number; z: number }, on = {}): Want => { const x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z) || 1; return { x: x / l, z: z / l, hurry: false, still: false, ...on }; };
function live(seed: number, think: (w: Blind) => Want, seconds = 180): { w: Blind; told: Record<string, number> } { const w = new Blind(seed), told: Record<string, number> = {}; w.onTell = (k: Told) => { told[k] = (told[k] ?? 0) + 1; }; for (let t = 0; t < seconds; t += 1 / 30) w.update(1 / 30, think(w)); return { w, told }; }
const none: Want = { x: 0, z: 0, hurry: false, still: false };
const joiner = (w: Blind): Want => { if (w.joined >= 0) return none; const m = w.line[w.line.length - 1]; return m ? at(w.me, { x: m.x - Math.sin(m.yaw) * GAP, z: m.z - Math.cos(m.yaw) * GAP }) : none; };
const careless = (w: Blind): Want => { const p = w.patches(w.me).filter((p) => p.left > 0.5).sort((a, b) => Math.hypot(a.x - w.me.x, a.z - w.me.z) - Math.hypot(b.x - w.me.x, b.z - w.me.z))[0]; return p ? at(w.me, p) : none; };
const careful = (w: Blind): Want => (w.hunter.mood === 'chase' || w.hunter.mood === 'search') && w.hunter.target === w.me ? { ...none, still: true } : careless(w);

const all = (think: (w: Blind) => Want) => [1, 2, 3, 4, 5, 6].map((s) => live(s, think));
test('walking on while it hunts gets you caught, and stopping dead does not', () => { const a = all(careless), b = all(careful), n = (l: typeof a) => l.reduce((s, v) => s + v.w.caught, 0); if (process.env.SHOW) for (const [k, l] of Object.entries({ a, b })) console.log(k, l.map((v) => `${v.w.food.toFixed(0)} ${JSON.stringify(v.told)}`).join('\n  ')); assert.ok(n(a) >= 6, `careless ${n(a)}`); assert.equal(n(b), 0); });
test('the line can be joined and stays together', () => { const l = all(joiner); if (process.env.SHOW) console.log(l.map((v) => `${v.w.food.toFixed(0)} in line ${v.w.inLine.toFixed(0)} ${JSON.stringify(v.told)}`).join('\n')); for (const v of l) assert.ok(v.w.inLine > 90, String(v.w.inLine)); });
test('the danger is asked about two or more times in a life', () => { for (const v of all(careful)) assert.ok((v.told.ask ?? 0) >= 2, JSON.stringify(v.told)); });
test('a leader who turns too sharply loses the end of the line, not all of it', () => { const w = new Blind(1); w.line.unshift(w.me); w.me.x = w.line[1].x + Math.sin(w.line[1].yaw) * GAP; w.me.z = w.line[1].z + Math.cos(w.line[1].yaw) * GAP; w.me.yaw = w.line[1].yaw; let broke = false; w.onTell = (k) => { broke ||= k === 'broke'; }; const go = (a: number, s: number) => { for (let t = 0; t < s; t += 1 / 30) w.update(1 / 30, { x: Math.sin(a), z: Math.cos(a), hurry: false, still: false }); }; const y = w.me.yaw; for (let i = 0; i < 6; i++) go(y + i * 0.2, 0.5); assert.equal(broke, false); const n = w.line.length; go(y + 1.2 + 2.4, 0.9); assert.equal(broke, true); assert.equal(w.joined, 0); assert.ok(w.line.length < n && w.line.length > n / 2, `${n} to ${w.line.length}`); });

test('lone ones fall in behind whoever passes close, and turn up from out of reach', () => {
  const w = new Blind(2, false); w.gathering = true; w.calm = true; let got = 0; w.onTell = (k) => { if (k === 'stray') got++; }; const known = new Set<object>();
  for (let t = 0; t < 120; t += 1 / 30) { const m = w.me, s = [...w.strays].sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0]; const d = s ? Math.atan2(Math.sin(Math.atan2(s.x - m.x, s.z - m.z) - m.yaw), Math.cos(Math.atan2(s.x - m.x, s.z - m.z) - m.yaw)) : 0, g = m.yaw + Math.max(-0.16, Math.min(0.16, d)); w.update(1 / 30, { x: Math.sin(g), z: Math.cos(g), hurry: false, still: false }); for (const q of w.strays) if (!known.has(q)) { known.add(q); assert.ok(w.time < 0.1 || Math.hypot(q.x - m.x, q.z - m.z) > 45 || q.clock > 0, 'one turned up in sight'); } }
  if (process.env.SHOW) console.log('gathered', got, 'line', w.line.length); assert.ok(got >= 3, String(got)); assert.equal(w.joined, 0); assert.ok(w.line.length >= 3);
});

test('a patch that is eaten feeds at an even pace, and then it is gone', () => {
  const w = new Blind(5, false); w.calm = true; const p = w.patches(w.me).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0], told: string[] = []; w.onTell = (t) => told.push(t); w.me.x = p.x; w.me.z = p.z; const still = { x: 0, z: 0, hurry: false, still: true };
  let was = 0; for (let s = 0; s < 40; s++) { for (let i = 0; i < 60; i++) w.update(1 / 60, still); assert.ok(w.food >= was, 'food never falls'); was = w.food; if (s === 10) assert.ok(w.eating); }
  assert.ok(!w.eating && told.includes('finished') && Math.abs(w.food - 24) < 0.5, `${w.food} ${told}`); assert.equal(w.patches(w.me).find((q) => q.key === p.key)!.left, 0);
});

test('a follower that leans out gets more than one that does not, and stays in the line', () => {
  const run = (seed: number, leans: boolean) => {
    const w = new Blind(seed); w.calm = true; w.line.push(w.me); const t = w.line[w.line.length - 2]; w.me.x = t.x - Math.sin(t.yaw) * GAP; w.me.z = t.z - Math.cos(t.yaw) * GAP; w.me.yaw = t.yaw; let left = 0, got = 0; w.onTell = (k) => { if (k === 'left') left++; if (k === 'crumb') got++; };
    for (let s = 0; s < 90; s += 1 / 30) { const m = w.me, c = w.crumbs.filter((c) => (c.x - m.x) * Math.sin(m.yaw) + (c.z - m.z) * Math.cos(m.yaw) > -0.3 && Math.hypot(c.x - m.x, c.z - m.z) < 4.5)[0], side = c ? Math.sign((c.x - m.x) * Math.cos(m.yaw) - (c.z - m.z) * Math.sin(m.yaw)) : 0; w.update(1 / 30, leans && side ? { x: Math.cos(m.yaw) * side, z: -Math.sin(m.yaw) * side, hurry: false, still: false } : none); }
    return { food: w.food, left, got };
  };
  let lean = 0, idle = 0; for (const seed of [1, 2, 3, 4]) { const a = run(seed, true), b = run(seed, false); if (process.env.SHOW) console.log(JSON.stringify({ a, b })); assert.equal(a.left, 0); assert.ok(a.got >= 12, `picked up ${a.got}`); lean += a.food; idle += b.food; } assert.ok(lean > idle * 1.4, `${lean} against ${idle}`);
});
