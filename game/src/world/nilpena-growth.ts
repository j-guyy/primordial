import * as THREE from 'three/webgpu';
import { attribute, positionGeometry, positionLocal, sin, time, uniform, vec3 } from 'three/tsl';
import { lerp, rng } from '../core/noise.ts';
import { Kit } from '../creature/kit.ts';
import { arborea, coronacollina, flabellophyton, funisia, obamus, tribrachidium } from '../creature/nilpena.ts';
import { FRONDS, HOME, LANE, LAST, matAt, PADS, SPINES, THICKETS } from '../game/mat.ts';
import { Garden, rooted, shaped } from './garden.ts';
import type { Spot } from './orsten.ts';
import type { Terrain } from './terrain.ts';

/** What stands on the sea floor of Nilpena. Everything soft bows before a surge comes, and lies over while it blows. */
export const FLOW = uniform(new THREE.Vector2());
/** Where somebody lies on the ground, and how wide: whatever grows there is pressed flat under them. */ export const LYING = uniform(new THREE.Vector3(0, 0, 0));
/** Lets the water bend it: `give` is how far over the top goes, as a share of its height. */
function swaying(m: THREE.MeshStandardNodeMaterial, give: number): THREE.MeshStandardNodeMaterial { const h = (positionGeometry as any).y.clamp(0, 1), tall = attribute('grow', 'float') as any, p = positionLocal as any, shake = sin(time.mul(9).add(p.x.mul(0.07)).add(p.z.mul(0.05))).mul(0.14).add(1), k = h.mul(h).mul(tall).mul(give), f = FLOW as any, at = LYING as any, under = p.xz.sub(at.xy).length().div(at.z.max(0.01)).oneMinus().mul(3).clamp(0, 1).mul(at.z.greaterThan(0.5).select(1, 0)) as any, stand = m.positionNode as any, low = (vec3 as any)(stand.x, stand.y.sub(h.mul(tall).mul(0.97).mul(under)), stand.z); m.positionNode = low.add((vec3 as any)(f.x.mul(k).mul(shake), f.length().mul(k).mul(-0.42), f.y.mul(k).mul(shake))); return m; }
const SAND: [number, number, number] = [0.42, 0.33, 0.21];

export function plantNilpena(terrain: Terrain, low: boolean): Garden {
  const garden = new Garden(terrain), fine = low ? 0.55 : 1, r = rng(811), spot = (x: number, z: number, size: number, tilt = 0.1): Spot => ({ x, z, size, yaw: r() * 6.283, tilt: (r() - 0.5) * tilt, sink: 0 }), fits = (x: number, z: number, room: number) => FRONDS.every((f) => Math.hypot(f.x - x, f.z - z) > f.foot + room) && SPINES.every((s) => Math.hypot(s.x - x, s.z - z) > s.r * 0.6 + room);
  // Thickets: crowds of tubes, tall in the middle. Every thicket is of one age, so its tubes are of one size.
  const tubes: Spot[] = []; for (const t of THICKETS) { const size = 9 + r() * 8, n = Math.round((t.r * t.r * 3.14) / 7.4); for (let i = 0; i < n; i++) { const d = t.r * Math.sqrt((i + 0.5) / n), a = i * 2.39996, e = d / t.r; tubes.push(spot(t.x + Math.cos(a) * d + (r() - 0.5), t.z + Math.sin(a) * d + (r() - 0.5), size * lerp(1.1, 0.72, e * e) * (0.9 + r() * 0.2), 0.16)); } }
  garden.add([1, 2, 3].map((s) => shaped(funisia(new Kit(fine), s))), swaying(rooted(SAND, 0.75, 8), 0.5), low ? 420 : 900, tubes, { id: 'funisia', shadow: !low, far: 0.9 });
  // Loose ones that stand alone let the water through.
  const loose: Spot[] = []; for (let i = 0; i < 2600 && loose.length < 620; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * (HOME + 60), x = Math.cos(a) * d, z = Math.sin(a) * d, m = matAt(x, z); if (m < 0.2 || m > 0.7 || !fits(x, z, 3)) continue; const n = 1 + Math.floor(r() * 4); for (let k = 0; k < n; k++) loose.push(spot(x + (r() - 0.5) * 9, z + (r() - 0.5) * 9, 5 + r() * 8, 0.3)); }
  garden.add([5, 6].map((s) => shaped(funisia(new Kit(fine * 0.8), s))), swaying(rooted(SAND, 1, 8), 0.6), low ? 70 : 180, loose, { shadow: !low, far: 0.75 });
  // Fronds: solid only at the foot. Their leaves stand across the usual way of the water.
  garden.add([1, 2, 3].map((s) => shaped(arborea(new Kit(low ? 0.6 : 1.1), s))), swaying(rooted(SAND, 0.2, 24), 0.62), low ? 46 : 84, FRONDS.map((f) => ({ x: f.x, z: f.z, size: f.tall, yaw: 1.571 + Math.sin(f.seed * 7.3) * 0.6, tilt: Math.sin(f.seed * 3.1) * 0.05, sink: 0 })), { id: 'arborea', far: 3.2 });
  garden.add([1, 2].map((s) => shaped(coronacollina(new Kit(fine), s))), rooted(SAND, 0, 7), low ? 26 : 44, SPINES.map((s) => spot(s.x, s.z, s.r, 0.02)), { id: 'coronacollina', shadow: !low, far: 2 });
  const weed: Spot[] = [], discs: Spot[] = [], lane = () => ({ x: lerp(LANE.from, LANE.to, r()), z: (r() - 0.5) * 2 * (LANE.half + 90) }), home = () => { const a = r() * 6.283, d = Math.sqrt(r()) * (HOME + 120); return { x: Math.cos(a) * d, z: Math.sin(a) * d }; };
  for (let i = 0; i < 9000 && weed.length < 2500; i++) { const c = i % 3 ? home() : lane(), m = matAt(c.x, c.z), thick = Math.sin(c.x / 47 + 1.3 * Math.sin(c.z / 61)) * Math.sin(c.z / 43 + Math.sin(c.x / 58)); if (m > 0.65 || Math.hypot(c.x - LAST.x, c.z - LAST.z) < LAST.r || thick < 0.1 + 0.5 * r() || !fits(c.x, c.z, 2)) continue; const n = 2 + Math.floor(r() * 6); for (let k = 0; k < n; k++) { const x = c.x + (r() - 0.5) * 17, z = c.z + (r() - 0.5) * 17; if (matAt(x, z) < 0.65) weed.push(spot(x, z, 4 + r() ** 1.6 * 15, 0.35)); } }
  garden.add([1, 2, 3].map((s) => shaped(flabellophyton(new Kit(fine), s))), swaying(rooted(SAND, 1, 8, false, true), 0.85), low ? 150 : 420, weed, { id: 'flabellophyton', shadow: !low });
  for (const p of PADS) { const n = Math.round(p.r / 7) + 1; for (let k = 0; k < n; k++) { const a = r() * 6.283, d = p.r * (0.95 + r() * 0.5); discs.push(spot(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, 1.4 + r() * 2.4, 0.2)); } } for (let i = 0; i < 800; i++) { const c = home(); discs.push(spot(c.x, c.z, 1.2 + r() * 2, 0.2)); }
  garden.add([shaped(tribrachidium(new Kit(fine)))], swaying(rooted(SAND, 0, 5), 0), low ? 70 : 180, discs, { id: 'tribrachidium', shadow: !low, far: 0.7 });
  // Obamus sat only where the mat was thick, and close to others of its kind (UC Riverside, 2023).
  GROUPS.length = 0; const rings: Spot[] = []; for (const p of PADS) for (let c = 0; c < 2; c++) { const a = r() * 6.283, d = p.r * (0.35 + r() * 0.5), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; GROUPS.push({ x, z }); for (let k = 0; k < 7; k++) { const q = { x: x + (r() - 0.5) * 16, z: z + (r() - 0.5) * 16 }; if (matAt(q.x, q.z) > 0.55) rings.push(spot(q.x, q.z, 0.8 + r() * 1.2, 0.2)); } } garden.add([shaped(obamus(new Kit(fine)))], swaying(rooted(SAND, 0, 5), 0), low ? 60 : 140, rings, { id: 'obamus', shadow: !low, far: 0.6 });
  // Blisters: in sunlight a living mat makes oxygen, which lifts it into small, shiny domes.
  const domes: Spot[] = []; for (const p of PADS) { const n = Math.round(p.r / 2.2); for (let k = 0; k < n; k++) { const a = r() * 6.283, d = p.r * Math.sqrt(r()) * 1.1, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (matAt(x, z) > 0.5) domes.push(spot(x, z, 0.7 + r() ** 2 * 3.2, 0.3)); } } garden.add([1, 2].map((s) => shaped(blister(new Kit(fine), s))), swaying(rooted([0.06, 0.08, 0.02], 0, 4), 0), low ? 110 : 320, domes, { shadow: false, far: 0.6 }); return garden;
}
/** Where the groups of ring animals stand, for those that walk. */ export const GROUPS: { x: number; z: number }[] = [];
/** A dome of mat with gas under it, and a few beads of oxygen on top. */
function blister(k: Kit, seed: number): Kit { const r = rng(seed + 40), few = k.detail < 0.7; k.surface(few ? 9 : 14, few ? 24 : 40, (u, v) => { const a = v * 6.2832, w = 1 + 0.16 * Math.sin(a * 3 + seed * 2) * u + 0.05 * Math.sin(a * 7); return [Math.sin(a) * u * 0.5 * w, 0.3 * (1 - u * u) ** 0.8 * (1 + 0.12 * Math.sin(a * 2 + u * 7)) - 0.015, Math.cos(a) * u * 0.5 * w]; }, { color: (u, v) => { const t = 0.5 + 0.5 * Math.sin(v * 40 + u * 22); return [lerp(0.1, 0.2, t) * (1.35 - u), lerp(0.14, 0.24, t) * (1.35 - u), 0.045]; } }); for (let i = 0; i < 4; i++) { const a = r() * 6.28, d = r() * 0.25, R = 0.022 + r() * 0.03, x = Math.sin(a) * d, z = Math.cos(a) * d, y = 0.3 * (1 - 4 * d * d) ** 0.8 + R * 0.6; k.surface(5, 8, (u, v) => [x + Math.sin(v * 6.2832) * Math.sin(u * Math.PI) * R, y + Math.cos(u * Math.PI) * R, z + Math.cos(v * 6.2832) * Math.sin(u * Math.PI) * R], { color: [0.75, 0.9, 0.85] }); } return k; }
