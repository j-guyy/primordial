import test from 'node:test';
import assert from 'node:assert/strict';
import { Blind, GAP, type Told } from '../src/trials/blind-sim.ts';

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
test('a leader who turns too sharply breaks the line', () => { const w = new Blind(1); w.line.unshift(w.me); w.me.x = w.line[1].x + Math.sin(w.line[1].yaw) * GAP; w.me.z = w.line[1].z + Math.cos(w.line[1].yaw) * GAP; w.me.yaw = w.line[1].yaw; let broke = false; w.onTell = (k) => { broke ||= k === 'broke'; }; const go = (a: number, s: number) => { for (let t = 0; t < s; t += 1 / 30) w.update(1 / 30, { x: Math.sin(a), z: Math.cos(a), hurry: false, still: false }); }; const y = w.me.yaw; for (let i = 0; i < 6; i++) go(y + i * 0.2, 0.5); assert.equal(broke, false); go(y + 1.2 + 2.4, 1.5); assert.equal(broke, true); });
