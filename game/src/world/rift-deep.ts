import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, float, mix, normalWorld, positionWorld, smoothstep, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { clamp, damp, lerp, rng, smooth } from '../core/noise.ts';
import { gulchFlock } from '../creature/bear-gulch.ts';
import { Herd } from '../creature/flesh.ts';
import { Kit, type Flock, type P3 } from '../creature/kit.ts';
import { Beast } from '../creature/redbed-beasts.ts';
import { RIFT_COAT, RiftHide } from '../creature/rift-beasts.ts';
import { BEDS, CLEAR, LINE, SHOALS, type Diver } from '../game/diver.ts';
import { rift } from '../game/rift.ts';
import type { Local } from './community.ts';
import type { Spot } from './orsten.ts';
import { maskTexture } from './textures.ts';
import { TIDE } from './tide.ts';

const TAU = Math.PI * 2, E = new THREE.Euler(0, 0, 0, 'YXZ');
/** A stonewort: a green alga with whorls of short branches on a thread-like stem. Such plants are far older than this lake, but none is known from it. One unit tall. */
export function stonewort(k: Kit, seed: number): Kit {
  const r = rng(seed * 31 + 5), low = k.detail < 0.6, stems = low ? 9 : 12; for (let i = 0; i < stems; i++) {
    const a = i * 2.4 + r(), d = 0.055 * Math.sqrt(i), H = 0.62 + 0.38 * r(), lean = 0.1 + 0.16 * r(), at = (t: number): P3 => [Math.sin(a) * (d + lean * t * t), H * t - 0.03, Math.cos(a) * (d + lean * t * t)], knots = low ? 9 : 12; k.tube([at(0), at(0.5), at(1)], (t) => 0.0036 * (1 - 0.6 * t), { color: [0.1, 0.15, 0.06] }, low ? 4 : 12, 3);
    for (let j = 1; j <= knots; j++) { const c = at(j / knots), L = 0.06 * (1.2 - 0.7 * (j / knots)), n = low ? 5 : 6; for (let q = 0; q < n; q++) { const b = (q / n) * TAU + j, tip: P3 = [c[0] + Math.sin(b) * L, c[1] + L * 0.55, c[2] + Math.cos(b) * L]; k.tube([c, [lerp(c[0], tip[0], 0.6), c[1] + L * 0.12, lerp(c[2], tip[2], 0.6)], tip], (t) => 0.0026 * (1 - 0.6 * t), { color: (t) => [lerp(0.13, 0.3, t), lerp(0.2, 0.38, t), lerp(0.06, 0.13, t)] }, low ? 1 : 2, 3); } }
  } return k;
}
/** Where the pebbles lie that a diver can swallow, and more of them scattered round about. */
export function pebbles(low: boolean): Spot[] { const r = rng(77), all: Spot[] = []; for (const b of BEDS) for (let i = 0; i < (low ? 460 : 1300); i++) { const a = r() * TAU, d = b.r * 1.3 * r() ** 0.72; all.push({ x: b.x + Math.sin(a) * d, z: b.z + Math.cos(a) * d, size: 0.7 + 2.3 * r() ** 2, yaw: r() * TAU, tilt: (r() - 0.5) * 0.7, sink: 0.2 }); } return all; }

/** Everybody under the surface of the lake: shrimps, shoals, others of the player's kind, the large amphibian, bubbles, and the last places with clean water. */
export class Deep {
  readonly root = new THREE.Group(); /** How far the lake has turned over, and how foul the water is right here, 0 to 1. */ foul = 0; private shrimps: Flock; private fish: Flock; private kin: { herd: Herd; art: Beast[] }; private drops: THREE.InstancedMesh; private airs: { x: number; y: number; z: number; r: number; age: number }[] = []; private shine: THREE.Mesh[] = []; private glow = uniform(0); private clock = 0; private due = 0; private back: { herd: Herd; art: Beast };
  constructor(low: boolean, back: { herd: Herd; art: Beast }) {
    this.back = back; this.shrimps = gulchFlock('shrimp', 16, low ? 0.5 : 1); this.fish = gulchFlock('kalops', SHOALS, low ? 0.35 : 0.8); const hide = new RiftHide('hovasaurus', low ? 0.45 : 0.9), herd = new Herd(hide, 5, RIFT_COAT.hovasaurus); herd.far = 2600; herd.room = 0.08; this.kin = { herd, art: [0, 1, 2, 3, 4].map((i) => new Beast(hide, i / 5)) };
    const wet = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), face = (positionWorld as any).sub(cameraPosition).normalize().dot((attribute('normal', 'vec3') as any)).abs() as any; wet.colorNode = vec4((mix as any)((vec3 as any)(0.75, 0.9, 0.85), (vec3 as any)(0.2, 0.32, 0.3), face), 1); wet.opacityNode = (mix as any)(float(0.75), float(0.14), face); this.drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), wet, 60); this.drops.frustumCulled = false; this.drops.count = 0;
    // A shaft of pale light stands in every place where the water is still clean.
    const ray = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }), q = uv() as any, streak = (texture(maskTexture(256), vec2(q.x.mul(3), q.y.mul(0.25)) as any) as any).r as any; ray.colorNode = vec4((vec3 as any)(0.35, 0.62, 0.5).mul(this.glow).mul(smoothstep(0.35, 0.75, streak).mul(0.7).add(0.3)).mul(smoothstep(0, 0.12, q.y).mul(smoothstep(1, 0.55, q.y))), 1); const away = (positionWorld as any).sub(cameraPosition), front = away.normalize().dot((normalWorld as any)).abs() as any; ray.opacityNode = smoothstep(0.12, 0.95, front).mul(smoothstep(1500, 260, away.length())).mul(0.2) as any;
    for (const c of CLEAR) { const foot = rift(c.x, c.z), tall = -foot + 10, m = new THREE.Mesh(new THREE.CylinderGeometry(c.r * 0.8, c.r, tall, 40, 1, true), ray); m.position.set(c.x, foot + tall / 2 - 8, c.z); m.visible = false; m.renderOrder = 2; this.shine.push(m); this.root.add(m); }
    this.root.add(this.shrimps.mesh, this.fish.mesh, herd.mesh, this.drops);
  }
  /** Clouds of mud that the flood has brought. */ puff: ((x: number, y: number, z: number, size: number) => void) | null = null; private mud = 0; /** Lightning, as it lights up the water from above. */ private flash = 0;
  /** One breath leaves the mouth as a few bubbles. */ breathe(x: number, y: number, z: number, n: number, r = 1): void { for (let i = 0; i < n && this.airs.length < 60; i++) this.airs.push({ x: x + (Math.random() - 0.5) * r * 4, y: y + Math.random() * r * 3, z: z + (Math.random() - 0.5) * r * 4, r: r * (0.35 + 0.65 * Math.random()), age: Math.random() * 6 }); }
  hide(): void { this.root.visible = false; }
  *all(G: Diver): Generator<Local> { for (const p of G.prey) if (p.gone <= 0) yield { id: p.kind === 'fish' ? 'atherstonia' : 'riftshrimp', x: p.x, y: p.y, z: p.z, length: p.L }; for (const o of G.others) yield { id: 'hovasaurus', x: o.x, y: o.y, z: o.z, length: o.L }; const q = G.hunter; if (!G.storm) yield { id: 'riftamphibian', x: q.x, y: q.y, z: q.z, length: q.L }; }
  update(dt: number, G: Diver, me: THREE.Vector3): void {
    this.root.visible = true; this.clock += dt; const t = this.clock, near = (p: { x: number; z: number }, far: number) => Math.hypot(p.x - me.x, p.z - me.z) < far, flat = (x: number, z: number) => rift(x, z) - 1e3;
    for (let i = 0; i < SHOALS; i++) { const p = G.prey[i], on = !!p && p.gone <= 0 && near(p, 1700), at = p ?? { x: 0, y: -1e4, z: 0 }; if (i < 16) { const s = on && p.kind === 'shrimp'; this.shrimps.set(i, at, s ? p.L : 0, p?.yaw ?? 0, 0, t * 2 + (p?.seed ?? 0) * 9, s && p.hop > 0 ? 1 : 0.25, s && p.hop > 0 ? 1 : 0); } const f = on && p.kind === 'fish'; this.fish.set(i, at, f ? p.L : 0, p?.yaw ?? 0, 0, t * (f ? 3 + p.speed * 0.03 : 0) + (p?.seed ?? 0) * 9, f ? clamp(0.25 + p.speed / 160) : 0); }
    this.shrimps.mesh.visible = !G.life.stage; this.fish.mesh.visible = G.life.stage > 0 && !G.storm;
    const { herd, art } = this.kin; G.others.forEach((o, i) => { if (!near(o, 2200)) return herd.hide(i); const A = art[i], walk = o.mood === 'walk'; A.stance.length = o.L; A.update(dt, { speed: o.speed / o.L, land: walk ? 1 : 0, jaw: o.jaw, crouch: walk && o.speed < 5 ? 0.7 : 0, at: { x: o.x, y: o.y, z: o.z, yaw: o.yaw } }, walk ? rift : flat); A.prints.length = 0; if (!walk) { A.stance.place.y = o.y; A.stance.aim.setFromEuler(E.set(-o.pitch, o.yaw, 0)); } herd.show(i, A.stance, 1); if (o.mood === 'sink' && Math.random() < dt * 1.2) this.breathe(o.x + Math.sin(o.yaw) * o.L * 0.45, o.y, o.z + Math.cos(o.yaw) * o.L * 0.45, 1, o.L * 0.012); });
    { const q = G.hunter, { herd: h, art: A } = this.back; if (G.storm || !near(q, 2600)) h.hide(0); else { A.stance.length = q.L; A.update(dt, { speed: q.speed / q.L, land: 0, jaw: q.jaw, at: { x: q.x, y: q.y, z: q.z, yaw: q.yaw } }, flat); A.stance.place.y = q.y; h.show(0, A.stance, 1); } }
    // Bubbles wobble up and are gone at the surface.
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(); let n = 0; this.airs = this.airs.filter((o) => (o.y += (26 + o.r * 9) * dt) < -o.r); for (const o of this.airs) { o.age += dt; this.drops.setMatrixAt(n++, M.compose(new THREE.Vector3(o.x + Math.sin(o.age * 7) * o.r, o.y, o.z + Math.cos(o.age * 6) * o.r), Q, new THREE.Vector3(o.r * 1.15, o.r * 0.85, o.r * 1.15))); } this.drops.count = n; this.drops.visible = n > 0; this.drops.instanceMatrix.needsUpdate = true;
    const m = G.me, L = m.L; if (G.life.alive && m.y < -L * 0.3 && (this.due -= dt * (0.5 + m.noise)) < 0) { this.due = 1.6 + Math.random() * 1.6; const q = G.mouth; this.breathe(q.x, q.y + L * 0.02, q.z, 2 + Math.floor(Math.random() * 3), L * 0.014); }
    // The lake turns over: brown and foul, except in the last clean places.
    const S = G.storm, clean = !!S && CLEAR.some((c) => Math.hypot(c.x - m.x, c.z - m.z) < c.r); this.foul = damp(this.foul, S ? (clean ? 0.25 : 1) : 0, 1.4, dt); TIDE.murk.value = 0.82 + 0.9 * this.foul; TIDE.brown.value = 0; TIDE.silty.value = S ? 0.12 + 0.88 * this.foul : 0; this.glow.value = damp(this.glow.value as number, S ? 1 : 0, 1, dt); for (const c of this.shine) c.visible = !!S; this.flash = Math.max(0, this.flash - dt * 2.2); if (!S) return; if (Math.random() < dt * 0.13 && this.flash <= 0) this.flash = 1;
    if ((this.mud -= dt) < 0) { this.mud = S.part === 'surge' ? 0.09 : 0.22; const a = Math.random() * TAU, d = (0.3 + Math.random()) * 330, x = m.x + Math.sin(a) * d, z = m.z + Math.cos(a) * d; if (!CLEAR.some((c) => Math.hypot(c.x - x, c.z - z) < c.r)) this.puff?.(x, rift(x, z) + 10 + 120 * Math.random(), z, 46); }
  }
  /** What the sky and the water do: dimmer with every metre down, and a storm over the last dive. */
  weather(G: Diver) { const S = G.storm, deep = smooth(-180, LINE - 120, G.me.y) * 0.4, blow = S ? (S.part === 'surge' ? 1 : S.part === 'warn' ? 0.5 : 0.2) : 0; return { murk: 0, dark: Math.max(0, Math.max(deep, S ? 0.56 : 0) - this.flash * 0.6), roar: S ? 0.25 + 0.6 * blow : 0, x: 0, z: S ? (S.part === 'surge' ? 190 : S.part === 'warn' ? -50 : 14) : 0, overcast: S ? 0.5 : 0, fall: S ? 9 : 0 }; }
}
