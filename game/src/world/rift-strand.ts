import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, color, normalWorld, positionWorld, smoothstep, texture, time, uv, vec2, vec3, vec4 } from 'three/tsl';
import { lerp, rng, smooth } from '../core/noise.ts';
import { gulchFlock } from '../creature/bear-gulch.ts';
import { Herd } from '../creature/flesh.ts';
import { Kit, type Flock } from '../creature/kit.ts';
import { Beast } from '../creature/redbed-beasts.ts';
import { RIFT_COAT, RiftHide } from '../creature/rift-beasts.ts';
import { inland, rift, shore } from '../game/rift.ts';
import { footing } from '../game/rift-logs.ts';
import { LOG, RUNS, SUNS, SWELL, type Runner } from '../game/runner.ts';
import { SUNLIT } from './air.ts';
import type { Local } from './community.ts';
import { shaped } from './garden.ts';
import type { Spot } from './orsten.ts';
import { sitter } from './rift-plants.ts';
import { maskTexture } from './textures.ts';
import { TIDE } from './tide.ts';

const TAU = Math.PI * 2, FOOD = 18, DEAD = 130;
/** What the waves have left along the shore: leaves and twigs in an uneven line. */
export function driftline(low: boolean, west: number, east: number): Spot[] { const r = rng(63), all: Spot[] = []; for (let i = 0; i < (low ? 700 : 4200); i++) { const x = lerp(west, east, r()), d = 44 + 16 * Math.sin(x / 130) + 9 * Math.sin(x / 41) + (r() + r() - 1) * (i % 4 ? 9 : 34); all.push({ x, z: shore(x) - d, size: 5 + 13 * r() ** 1.5, yaw: r() * TAU, tilt: (r() - 0.5) * 0.3, sink: -0.3 }); } return all; }

/** Everybody on the shore in the life of Thadeosaurus: others of its kind, what the lake leaves behind, the hunters of both sides, patches of sun under the trees, and the morning after the storm. */
export class Strand {
  readonly root = new THREE.Group(); private kin: { herd: Herd; art: Beast[] }; private fish: Flock; private bugs: THREE.InstancedMesh; private sun = new THREE.Group(); private foes: { land: { herd: Herd; art: Beast }[]; lake: { herd: Herd; art: Beast }[] }; private lost: { herd: Herd; art: Beast[] } | null = null; private dead: { x: number; z: number; L: number; yaw: number }[] = []; private low: boolean; private wash = 0;
  /** Seconds since the last wave came in, for its sound. */ ripple: ((x: number, z: number, wide: number, life?: number) => void) | null = null;
  constructor(low: boolean, hunter: { herd: Herd; art: Beast }, back: { herd: Herd; art: Beast }) {
    this.low = low; const hide = new RiftHide('thadeosaurus', low ? 0.45 : 0.9), herd = new Herd(hide, 4, RIFT_COAT.thadeosaurus); herd.far = 2400; herd.room = 0.06; this.kin = { herd, art: [0, 1, 2, 3].map((i) => new Beast(hide, i / 4)) };
    const second = (o: { herd: Herd; art: Beast }) => ({ herd: o.herd, art: new Beast(o.art.hide, 0.5) }); this.foes = { land: [hunter, second(hunter)], lake: [back, second(back)] };
    this.fish = gulchFlock('kalops', FOOD + DEAD, low ? 0.3 : 0.7); this.bugs = new THREE.InstancedMesh(shaped(sitter(new Kit(low ? 0.6 : 1.1))), new THREE.MeshStandardNodeMaterial({ roughness: 0.45, side: THREE.DoubleSide, colorNode: (attribute('tint', 'vec4') as any).mul(0.8) }), 14); this.bugs.frustumCulled = false; this.bugs.castShadow = true;
    // Where the roof of leaves has a gap, warm light lies on the ground, and a faint beam stands in the mist.
    const pool = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), q = uv() as any, mask = texture(maskTexture(256), (positionWorld as any).xz.div(210).add(time.mul(0.004))) as any; /* It multiplies what lies under it, so that leaves and moss keep their own colours. */ const k = smoothstep(1, 0.5, q.x.add(mask.r.sub(0.5).mul(0.55))).mul(mask.g.mul(0.8).add(0.6)) as any; pool.colorNode = vec4(vec3(2.9, 2.2, 1.2).mul(k), 1);
    const beam = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }), away = (positionWorld as any).sub(cameraPosition), face = away.normalize().dot(normalWorld as any).abs() as any, streak = (texture(maskTexture(256), vec2(q.x.mul(2), q.y.mul(0.2).add(time.mul(0.003))) as any) as any).r as any; beam.colorNode = color(0xffdfa4) as any; beam.opacityNode = smoothstep(0.1, 0.95, face).mul(smoothstep(0, 0.06, q.y)).mul(smoothstep(1, 0.35, q.y)).mul(streak.mul(0.7).add(0.3)).mul(smoothstep(1700, 500, away.length())).mul(smoothstep(30, 130, away.length())).mul(0.1) as any;
    const discs: number[] = [], uvs: number[] = [], index: number[] = [], N = 26, R = 7, way = (SUNLIT.way as any).value as THREE.Vector3; for (const s of SUNS) { const base = discs.length / 3; for (let j = 0; j <= R; j++) for (let i = 0; i <= N; i++) { const a = (i / N) * TAU, d = (j / R) * s.r * 1.25, x = s.x + Math.sin(a) * d, z = s.z + Math.cos(a) * d; discs.push(x, rift(x, z) + 0.5, z); uvs.push((j / R) * 1.25, i / N); } for (let j = 0; j < R; j++) for (let i = 0; i < N; i++) { const a = base + j * (N + 1) + i; index.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(discs, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(index); const lit = new THREE.Mesh(g, pool); lit.frustumCulled = false; lit.renderOrder = 1; this.sun.add(lit);
    const up = new THREE.Vector3(0, 1, 0), dir = way && way.lengthSq() > 0.1 ? way.clone().normalize() : new THREE.Vector3(0.3, 0.8, 0.5).normalize(); dir.y = Math.max(dir.y, 0.75); dir.normalize(); for (const s of SUNS) { const H = 620, m = new THREE.Mesh(new THREE.CylinderGeometry(s.r * 0.7, s.r * 0.95, H, 28, 1, true), beam); m.quaternion.setFromUnitVectors(up, dir); m.position.set(s.x, rift(s.x, s.z) - 6, s.z).addScaledVector(dir, H / 2); m.renderOrder = 2; this.sun.add(m); }
    const r = rng(88); for (let i = 0; i < DEAD; i++) { const x = LOG.x + (r() - 0.5) * 2 * (i < 60 ? 800 : 2300), z = shore(x) - 24 - 30 * (r() + r() - 1); if (RUNS.some((q) => Math.abs(LOG.x + q - x) < 46)) continue; this.dead.push({ x, z, L: 9 + 17 * r() ** 2, yaw: r() * TAU }); }
    this.root.add(herd.mesh, this.fish.mesh, this.bugs, this.sun); this.root.visible = false;
  }
  hide(): void { this.root.visible = false; }
  *all(G: Runner): Generator<Local> { for (const k of G.kin) yield { id: 'thadeosaurus', x: k.x, y: k.y, z: k.z, length: k.L }; for (const f of G.food) if (f.gone <= 0) yield { id: f.kind === 'bug' ? 'riftbug' : 'atherstonia', x: f.x, y: f.y, z: f.z, length: f.L }; for (const o of G.foes) yield { id: o.wet ? 'riftamphibian' : 'theriodont', x: o.x, y: o.y + (o.wet ? 0 : 28), z: o.z, length: o.L }; if (G.stage === 3 && !G.years && this.lost) for (const a of this.lost.art) yield { id: 'hovasaurus', x: a.x, y: a.y, z: a.z, length: 80 }; }
  update(dt: number, G: Runner, me: THREE.Vector3): void {
    this.root.visible = true; const last = G.stage === 3 && !G.years, near = (p: { x: number; z: number }, far: number) => Math.hypot(p.x - me.x, p.z - me.z) < far, flat = (x: number, z: number) => rift(x, z) - 1e3, lvl = G.level; this.sun.visible = !last && inland(me.x, me.z) < 1600; TIDE.murk.value = last ? 1.7 : 1; TIDE.brown.value = 0; TIDE.silty.value = last ? 0.7 : 0;
    const { herd, art } = this.kin; for (let i = 0; i < 4; i++) { const k = G.kin[i]; if (!k || !near(k, 2200)) { herd.hide(i); continue; } const A = art[i], swims = lvl - rift(k.x, k.z) > k.L * 0.16 + 1; A.stance.length = k.L; A.update(dt, { speed: k.speed / k.L, land: swims ? 0 : 1, jaw: k.food && k.food.by === i + 1 ? 0.4 : k.jaw, crouch: k.mood === 'bask' ? 0.75 : 0, look: k.mood === 'bask' ? Math.sin(G.clock * 0.5 + k.seed * 9) * 0.8 : 0, at: { x: k.x, y: k.y, z: k.z, yaw: k.yaw } }, swims ? flat : footing); A.prints.length = 0; if (swims) A.stance.place.y = k.y; herd.show(i, A.stance, 1.4); }
    const seat = { land: 0, lake: 0 }; for (const f of G.foes) { const s = f.wet ? 'lake' : 'land', n = seat[s]++, { herd: h, art: A } = this.foes[s][n]; if (G.years || !near(f, h.far)) { h.hide(n); continue; } A.stance.length = f.L; A.update(dt, { speed: f.speed / f.L, land: f.wet ? 0 : 1, turn: f.turn, jaw: f.jaw, nod: f.nod, look: f.mood === 'sniff' ? Math.sin(G.clock * 3) : 0, at: { x: f.x, y: f.y, z: f.z, yaw: f.yaw } }, f.wet ? flat : footing); A.prints.length = 0; if (f.wet) { A.stance.place.y = f.y; if (Math.random() < dt * 1.5) this.ripple?.(f.x + Math.sin(f.yaw) * f.L * 0.35, f.z + Math.cos(f.yaw) * f.L * 0.35, f.L * 0.5, 2); } h.show(n, A.stance, 1.9); } for (const s of ['land', 'lake'] as const) for (let n = seat[s]; n < 2; n++) this.foes[s][n].herd.hide(n);
    // Dead fish lie on their sides, and rock a little where the swell still reaches them.
    for (let i = 0; i < FOOD; i++) { const f = G.food[i], on = !!f && !G.years && f.kind !== 'bug' && f.gone <= 0 && near(f, 1700), lies = on && f.by < 0, wet = on ? smooth(-1, 3, lvl - rift(f.x, f.z)) : 0; this.fish.set(i, on ? { x: f.x, y: f.y + f.L * (lies ? 0.055 : 0), z: f.z } : { x: 0, y: -1e4, z: 0 }, on ? f.L * (f.kind === 'carcass' ? 0.8 + 0.05 * f.bites : 1) : 0, f?.yaw ?? 0, 0, (f?.seed ?? 0) * 9, 0, 0, 0, lies ? 1.45 + 0.16 * wet * Math.sin(G.clock * 2.4 + f.seed * 9) : 0.2); }
    for (let i = 0; i < DEAD; i++) { const d = this.dead[i], on = last && !!d && near(d, 1500), y = on ? Math.max(rift(d.x, d.z), lvl - 2) : 0; this.fish.set(FOOD + i, on ? { x: d.x, y: y + d.L * 0.055, z: d.z } : { x: 0, y: -1e4, z: 0 }, on ? d.L : 0, d?.yaw ?? 0, 0, i, 0, 0, 0, i % 2 ? 1.5 : -1.5); }
    if (last && !this.lost) { const hide = new RiftHide('hovasaurus', this.low ? 0.4 : 0.8), h = new Herd(hide, 4, RIFT_COAT.hovasaurus), places = [[260, 50, 1.3], [-420, 62, 4.4], [780, 46, 1.9], [-1060, 56, 5.0]]; h.far = 2000; this.root.add(h.mesh); this.lost = { herd: h, art: places.map(([d, up, yaw], i) => { const a = new Beast(hide, i / 4), x = LOG.x + d, z = shore(x) - up; a.stance.length = 62 + 9 * i; for (let k = 0; k < 40; k++) a.update(0.1, { speed: 0, land: 1, down: 1, at: { x, y: rift(x, z), z, yaw } }, rift); return a; }) }; }
    this.lost?.art.forEach((a, i) => (last && near(a, 1900) ? this.lost!.herd.show(i, a.stance, 1.2) : this.lost!.herd.hide(i)));
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), U = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(); let n = 0; for (const b of G.food) if (b.kind === 'bug' && b.gone <= 0 && n < 14 && near(b, 1200)) this.bugs.setMatrixAt(n++, M.compose(new THREE.Vector3(b.x, b.y + 0.15 + (b.speed > 8 ? 0.25 * Math.abs(Math.sin(G.clock * 40 + b.seed)) : 0), b.z), Q.setFromAxisAngle(U, b.yaw + (b.speed > 8 ? 0.12 * Math.sin(G.clock * 33) : 0)), one.setScalar(b.L))); this.bugs.count = n; this.bugs.visible = n > 0; this.bugs.instanceMatrix.needsUpdate = true;
    // Each wave leaves a few rings where it meets the shore.
    if ((this.wash -= dt) < 0) { this.wash = 0.5; if (lvl > SWELL * 0.3) { const x = me.x + (Math.random() - 0.5) * 700; this.ripple?.(x, shore(x) + 24, 26 + 20 * Math.random(), 1.5); } }
  }
  /** A clear morning, or the grey one after the storm, with its last thunder far away. */
  weather(G: Runner) { return G.stage === 3 ? { murk: 0, dark: 0.2, roar: 0.07, x: 0, z: 0, overcast: 0.45, fall: 0 } : { murk: 0, dark: 0, roar: 0, x: 0, z: 0 }; }
}
