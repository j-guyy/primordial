import * as THREE from 'three';
import { rng, wrapAngle } from '../src/core/noise.ts';
import { Swimmer } from '../src/creature/swimmer.ts';
import { cover, nearest, Prowler } from '../src/game/bay.ts';
import { Cutter, CUTTER_FINS, type Order } from '../src/game/cutter.ts';
import { Life } from '../src/game/life.ts';
import { aside, bed, Coils, CTENACANTH, CUTTER_STAGES, EDGE, gape, layOut, ledge, SOFT, solid, START } from '../src/game/reef-edge.ts';
import { Solids } from '../src/world/solid.ts';

/** Plays Sinohelicoprion by the rules alone. `clumsy` reacts late and aims badly, `careless` ignores the shark and the open side, `hold` and `mash` only press keys. */
export type How = 'careful' | 'clumsy' | 'careless' | 'hold' | 'mash' | 'idle';
export const EDGE_MAP = layOut(), SOLIDS = new Solids(); for (const c of EDGE_MAP.colonies) if (!SOFT.has(c.form)) SOLIDS.add(c.x, c.z, solid(c));
const ground = { height: bed }, limit = (p: THREE.Vector3) => { const d = Math.hypot(p.x, p.z); if (d > EDGE) { p.x *= EDGE / d; p.z *= EDGE / d; } };
export function live(how: How, seed: number, max = 700, from = 0) {
  const r = rng(seed), life = new Life({ stage: from }, CUTTER_STAGES), coils = new Coils(rng(seed * 17 + 3)), body = new Swimmer(CUTTER_FINS, ground as any, SOLIDS), C = new Cutter(life, body, coils, ground), groves = EDGE_MAP.groves, shark = new Prowler(CTENACANTH, rng(seed * 5 + 1)), DT = 1 / 30, count: Record<string, number> = {}, grew: number[] = [], late: Order[] = []; let t = 0, off = 20, full = 15, onMe = false, err = 0, wind = 0, was = false, bites = 0, side = 1, runs: number[] = [], far = 0, hid = 0; const tally = (n: string) => { count[n] = (count[n] ?? 0) + 1; };
  const begin = () => { life.restart(); C.saw.reset(); body.size = life.length / 150; body.place(START.x, START.z, 1.57, 45); coils.gather(START, life.stage > 0, groves, t); shark.place(ledge(0, -200) ? 600 : 600, ledge(600, -200), bed(600, ledge(600, -200))); onMe = false; off = 20; }; begin();
  for (; t < max && !life.adult; t += DT) {
    life.update(DT); const p = body.position, m = C.mouth; let o: Order = { x: 0, z: 0, up: 0, dash: false, cut: false };
    if (how === 'hold') o = { x: 0, z: 1, up: 0, dash: true, cut: false }; else if (how === 'mash') o = { x: r() - 0.5, z: r() - 0.5, up: Math.floor(r() * 3) - 1, dash: r() < 0.5, cut: r() < 0.3 };
    else if (how !== 'idle') {
      if ((wind -= DT) < 0) { wind = 0.5 + r(); err = how === 'clumsy' ? (r() - 0.5) * 0.7 : 0; if (r() < 0.15) side = -side; } const go = (x: number, y: number, z: number, dash: boolean): Order => { const a = Math.atan2(x - p.x, z - p.z) + err, dy = y - p.y; return { x: Math.sin(a), z: Math.cos(a), up: Math.abs(dy) < 5 ? 0 : Math.max(-1, Math.min(1, dy / 20)), dash, cut: false }; };
      if (onMe && how !== 'careless') { const g = nearest(EDGE_MAP.bay, p)!, a = t * 0.9, R = 38, y = bed(g.x, g.z) + 50; o = go(g.x + Math.cos(a) * R, y, g.z + Math.sin(a) * R, Math.hypot(g.x - p.x, g.z - p.z) > g.r); }
      else {
        // The nearest one that is worth it, and a way round to its open side.
        let best = null as (typeof coils.list)[0] | null, d = 1e9; for (const c of coils.list) { if (c.state === 'gone') continue; const k = Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) + 60 * Math.abs(wrapAngle(Math.atan2(c.x - p.x, c.z - p.z) - body.yaw)); if (k < d) { d = k; best = c; } }
        if (best) { const a = aside(best, p), D = Math.hypot(best.x - m.x, best.y - m.y, best.z - m.z), ok = a < gape() - 0.1 || how === 'careless', s = wrapAngle(Math.atan2(p.x - best.x, p.z - best.z) - best.yaw) > 0 ? 1 : -1, w = best.yaw + s * 0.85, R = life.length * 1.1 + 20; o = ok ? go(best.x, best.y, best.z, best.state === 'jet' || D > 260 || life.stage > 0) : go(best.x + Math.sin(w) * R, best.y, best.z + Math.cos(w) * R, false); if (C.aim === best && ok && Math.abs(wrapAngle(Math.atan2(best.x - p.x, best.z - p.z) - body.yaw)) < 0.7 && (how !== 'clumsy' || r() < 0.25)) o.cut = !was; }
      }
    }
    if (how === 'clumsy') { late.push(o); o = late.length > 8 ? late.shift()! : { x: 0, z: 0, up: 0, dash: false, cut: false }; } const before = { x: p.x, z: p.z }, stage = life.stage; was = o.cut; const b = C.update(DT, o, limit as any, []); if (b) { tally(b.what); if (b.what === 'clean') runs.push(C.saw.run); } coils.update(DT, t, { x: p.x, y: p.y, z: p.z, length: life.length, speed: body.speed }, groves); far = Math.max(far, Math.hypot(p.x - before.x, p.z - before.z) / DT);
    if (life.grow()) { grew.push(Math.round(t)); coils.gather(p, life.stage > 0, groves, t); } void stage;
    // The shark: on its rounds, after the player until that one is between the sponges, then gone for a while.
    full -= DT; off -= DT; const cov = cover(EDGE_MAP.bay, p, bed(p.x, p.z)), target = { x: p.x, y: p.y, z: p.z, length: life.length, cover: cov }; if (cov > 0) hid += DT; if (!onMe && off <= 0 && life.grace <= 0 && Math.hypot(p.x - shark.x, p.z - shark.z) < CTENACANTH.sight && cov < CTENACANTH.reach) { onMe = true; tally('seen'); } if (!onMe && Math.hypot(p.x - shark.x, p.z - shark.z) > 700) shark.place(p.x + 420 * side, ledge(p.x + 420 * side, -200), bed(p.x + 420 * side, ledge(p.x + 420 * side, -200))); if (shark.mood === 'cruise') shark.goal = { x: p.x + 200 * Math.sin(t * 0.1), z: ledge(p.x, -200) };
    const e = shark.update(DT, onMe ? target : null, EDGE_MAP.bay, bed, 1); if (e && onMe) tally(`shark:${e}`); if (onMe && e === 'quit') { onMe = false; off = 24; } if (onMe && e === 'bite') { const q = life.bite(); if (q !== 'safe') { bites++; onMe = false; off = 20; shark.calm(); } if (!life.alive) { tally('death'); begin(); } }
  }
  return { t: Math.round(t), grew, stage: life.stage, food: life.food, deaths: life.deaths, bites, eaten: life.eaten, best: Math.max(0, ...runs), count, hid: Math.round(hid) };
}
if (process.argv[1]?.endsWith('cutter-player.ts')) for (const how of (process.argv[2] ? [process.argv[2]] : ['careful', 'clumsy', 'careless', 'hold', 'mash', 'idle']) as How[]) for (const s of [1, 2, 3, 4]) console.log(how, JSON.stringify(live(how, s, ['hold', 'mash', 'idle'].includes(how) ? 200 : 700)));
