import * as THREE from 'three/webgpu';
import { float, mix, mx_fractal_noise_float, mx_noise_float, positionLocal, positionWorld, smoothstep, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import type { Quality } from '../core/view.ts';
import { clamp, damp, lerp, rng, smooth } from '../core/noise.ts';
import { gogoFlock } from '../creature/gogo.ts';
import { Flock } from '../creature/kit.ts';
import { Known } from '../creature/known.ts';
import { hammer } from './tools.ts';
import { BATH, FREED, SPLIT, STRIKES, type Stone } from '../data/gogo-burial.ts';

/** How long the animal is drawn, and the stone's radius across, upright and along. */
const LONG = 6.4, RX = 2.5, RY = 2.1, RZ = 3.9;

/**
 * How the fish of Gogo are really freed: a ball of lime forms round the bones in black mud, a hammer splits it, and weak acid eats the lime away until the skeleton stands free, uncrushed.
 * Every shape is that of the model that was played.
 */
export class Nodule {
  private bed = new THREE.Scene(); private bench = new THREE.Scene(); private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 500); private body: Known; private cargo: { k: Known; at: THREE.Vector3; yaw: number; long: number }[] = []; private halves: THREE.Group[] = []; private hammer = new THREE.Group(); private chips: THREE.InstancedMesh; private bubbles: THREE.InstancedMesh; private bath: THREE.Mesh; private lid: THREE.Mesh;
  private ball = uniform(0); private away = uniform(0); private worn = uniform(0); private eaten = uniform(0); private cover = uniform(0);
  private time = 0; private part = 0; private working = false; private yaw = 0; private pitch = 0.3; private zoom = 1; private turned = 0; private idle = 9; private bare = 1; private bits: number[][] = []; real = false; whole = false;

  constructor(private renderer: THREE.WebGPURenderer, quality: Quality, readonly id: string, readonly stone: Stone, canvas: HTMLElement, active: () => boolean, environment: () => THREE.Texture | null) {
    const high = quality === 'high', flesh = stone.flesh; this.body = new Known(gogoFlock(id, 1, high ? 2.2 : 1.4), { lost: flesh === undefined ? undefined : (p) => p.z < flesh + 0.02 * Math.cos(p.y * 40), cut: stone.cut ? (p) => p.x < 0.012 && p.z > stone.cut![0] + 0.012 * Math.sin(p.y * 60) && p.z < stone.cut![1] + 0.01 * Math.sin(p.y * 70 + 1) : undefined, step: 0.021 });
    for (const c of stone.cargo) this.cargo.push({ k: new Known(gogoFlock(c.id, 1, high ? 1 : 0.6), { step: 9 }), at: new THREE.Vector3(...c.at), yaw: c.yaw, long: c.long }); for (const c of this.cargo) c.k.traced = false;
    this.bed.background = new THREE.Color(0x07080a); this.bench.background = new THREE.Color(0x0b0d10); for (const s of [this.bed, this.bench]) { s.environment = environment(); s.environmentIntensity = 0.5; const key = new THREE.DirectionalLight(0xfff0dc, 2.7), rim = new THREE.DirectionalLight(0x9cc4ff, 1.4); key.position.set(-6, 9, 8); rim.position.set(8, 4, -7); s.add(key, rim, new THREE.HemisphereLight(0xe6ecf4, 0x3a3026, 0.85)); }
    this.bed.add(this.mud()); this.lid = this.shell(); this.bed.add(this.lid); this.split(); this.hammer.add(hammer()); this.bath = this.tank(); this.chips = this.grit(high ? 200 : 110, 0xa69a80, false); this.bubbles = this.grit(high ? 260 : 130, 0xdcefe8, true); this.bench.add(...this.halves, this.hammer, this.bath, this.chips, this.bubbles);
    const held = new Map<number, [number, number]>(); canvas.addEventListener('pointerdown', (e) => held.set(e.pointerId, [e.clientX, e.clientY]));
    canvas.addEventListener('pointermove', (e) => { const p = held.get(e.pointerId); if (!p || !active()) return; this.yaw -= (e.clientX - p[0]) * 0.008; this.pitch = clamp(this.pitch + (e.clientY - p[1]) * 0.006, -1.2, 1.3); this.idle = 0; held.set(e.pointerId, [e.clientX, e.clientY]); });
    for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => held.delete((e as PointerEvent).pointerId)); canvas.addEventListener('wheel', (e) => { if (active()) this.zoom = clamp(this.zoom * Math.exp(e.deltaY * 0.001), 0.35, 1.6); }, { passive: true });
  }

  private lime(p: any): any { const cloud = mx_fractal_noise_float(p.mul(1.1), 4) as any, fine = mx_noise_float(p.mul(10)) as any; return mix(vec3(0.25, 0.22, 0.175), vec3(0.6, 0.54, 0.42), cloud.mul(0.6).add(0.5).clamp(0, 1)).mul(fine.mul(0.16).add(1)); }
  /** A cut through black, finely layered mud, with other stones in it, and later the worn red land above. */
  private mud(): THREE.Mesh {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95 }), p = positionWorld as any, wide = mx_noise_float((vec3 as any)(p.x.mul(0.04), p.y.mul(0.1), 3)) as any, mid = mx_fractal_noise_float(p.mul(1.1), 3) as any, fine = mx_noise_float(p.mul(8)) as any, near = (this.away as any).oneMinus();
    const bow = p.y.mul(0.9).sub(p.y.sign().mul(smoothstep(9, 0, p.xy.length())).mul(1.5).mul(this.ball as any)), band = bow.add(wide.mul(1.4)).mul(2.3).fract().sub(0.5).abs().mul(2); let bed: any = mix(vec3(0.022, 0.022, 0.026), vec3(0.085, 0.078, 0.07), band.mul(0.45).add(mid.mul(0.4)).clamp(0, 1)).mul(fine.mul(near.mul(0.3)).add(1));
    bed = mix(bed, mix(vec3(0.24, 0.12, 0.07), vec3(0.44, 0.24, 0.13), band.mul(0.5).add(mid.mul(0.4)).clamp(0, 1)), (this.worn as any).mul(0.85)); const stone = this.lime(p.mul(0.6)).mul(mix(float(0.85), float(1.05), this.worn as any)).mul(mix(vec3(1, 1, 1), vec3(1, 0.8, 0.62), this.worn as any)) as any;
    for (const [x, y, s] of [[-19, 2, 2.6], [16, -5, 3.4], [29, 3, 2.2], [-33, -4, 3.6], [-47, 3, 2.4], [45, -3, 3], [9, 8, 1.7], [-10, -10, 2], [60, 4, 3.3], [-62, -6, 2.8]]) { const d = p.xy.sub(vec2(x, y)).mul(vec2(0.75, 1)).length().sub(mx_noise_float(p.mul(0.5)).mul(0.5)); bed = mix(bed, stone, smoothstep(s + 0.12, s - 0.12, d).mul(smoothstep(0.3, 1, this.ball as any))); }
    const top = mix(float(70), float(1.2), this.worn as any).add((mx_noise_float((vec3 as any)(p.x.mul(0.05), 1, 9)) as any).mul(1.6)).add((mx_noise_float((vec3 as any)(p.x.mul(0.6), 4, 2)) as any).mul(0.35)), sky = mix(vec3(0.78, 0.8, 0.78), vec3(0.22, 0.45, 0.75), smoothstep(0, 60, p.y)), hills = top.add(6).add((mx_noise_float((vec3 as any)(p.x.mul(0.03), 7, 1)) as any).mul(5)).add((mx_noise_float((vec3 as any)(p.x.mul(0.2), 3, 5)) as any).mul(1)), far = mix(vec3(0.5, 0.36, 0.3), vec3(0.62, 0.5, 0.42), mid.mul(0.5).add(0.5)), up = mix(far, sky, smoothstep(-0.15, 0.15, p.y.sub(hills))), air = smoothstep(-0.08, 0.08, p.y.sub(top));
    m.colorNode = vec4(mix(bed, vec3(0, 0, 0), air), 1); m.emissiveNode = up.mul(air).mul(0.75) as any; const o = new THREE.Mesh(new THREE.PlaneGeometry(260, 160), m); o.position.z = -0.9; return o;
  }
  /** The stone as it closes round the animal. */
  private shell(): THREE.Mesh { const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, transparent: true }); m.colorNode = vec4(this.lime(positionLocal as any), 1); m.opacityNode = this.cover as any; const o = new THREE.Mesh(this.lump(0, Math.PI * 2), m); o.rotation.y = Math.PI / 2; o.renderOrder = 5; return o; }
  private lump(from: number, arc: number): THREE.SphereGeometry { const g = new THREE.SphereGeometry(1, 120, 80, from, arc), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), k = 1 + 0.035 * Math.sin(x * 4 + 2) * Math.sin(y * 3.4) + 0.025 * Math.sin(z * 6 + x * 2); q.setXYZ(i, x * k * RX, y * k * RY, z * k * RZ); } g.computeVertexNormals(); return g; }
  /** Where the split runs through the model, drawn as bone on the face of each half. */
  private section(): THREE.CanvasTexture {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d')!; x.lineCap = 'round'; const draw = (g: THREE.BufferGeometry, long: number, at: THREE.Vector3, yaw: number, h: number, wide: number, limit = -9) => { const p = g.attributes.position, idx = g.index!, s = Math.sin(yaw), co = Math.cos(yaw), v = [0, 1, 2].map(() => new THREE.Vector3()); x.lineWidth = wide; x.beginPath(); for (let i = 0; i < idx.count; i += 3) { v.forEach((q, k) => { q.fromBufferAttribute(p, idx.getX(i + k)); }); if (Math.min(v[0].z, v[1].z, v[2].z) < limit) continue; const hits: [number, number][] = []; for (let e = 0; e < 3; e++) { const a = v[e], b = v[(e + 1) % 3]; if (a.x < h === b.x < h) continue; const t = (h - a.x) / (b.x - a.x), y = lerp(a.y, b.y, t), z = lerp(a.z, b.z, t); hits.push([z * co * long + at.z, (y + at.y / long) * long - s * 0]); } if (hits.length === 2) { x.moveTo(512 + hits[0][0] * 1024 * 0.8, 512 - hits[0][1] * 1024 * 0.8); x.lineTo(512 + hits[1][0] * 1024 * 0.8, 512 - hits[1][1] * 1024 * 0.8); } } x.stroke(); };
    x.strokeStyle = 'rgba(255,255,255,.35)'; draw((this.body.group.children[0] as THREE.Mesh).geometry, 1, new THREE.Vector3(), 0, 0.006, 15, this.stone.flesh); x.strokeStyle = '#fff'; draw((this.body.group.children[0] as THREE.Mesh).geometry, 1, new THREE.Vector3(), 0, 0.006, 6, this.stone.flesh); for (const k of this.cargo) draw((k.k.group.children[0] as THREE.Mesh).geometry, k.long, k.at, k.yaw, 0.002, 5);
    const t = new THREE.CanvasTexture(c); t.flipY = true; t.anisotropy = 4; return t;
  }
  /** Two halves that fit together along the length of the animal. In the bath their surface draws back towards the bones. */
  private split(): void {
    const ink = this.section(), noise = (p: any) => (mx_fractal_noise_float(p.mul(0.45), 2) as any).add((mx_noise_float(p.mul(1.3)) as any).mul(0.35));
    for (const side of [0, 1]) {
      const g = this.lump(side ? Math.PI / 2 : -Math.PI / 2, Math.PI), m = new THREE.MeshStandardNodeMaterial({ roughness: 0.88, side: THREE.DoubleSide }), p = positionLocal as any, wet = smoothstep(0, 0.1, this.eaten as any) as any, left = (this.eaten as any).mul(1.5).add(noise(p).mul(0.3).mul(smoothstep(0, 0.15, this.eaten as any))).oneMinus().clamp(0, 1); m.positionNode = p.mul((vec3 as any)(left, left, left.mul(0.72).add(0.28)).mul(smoothstep(0, 0.05, left)));
      m.colorNode = vec4(this.lime(p).mul(wet.mul(-0.3).add(1)), 1); m.roughnessNode = mix(float(0.9), float(0.35), wet); const group = new THREE.Group(); group.add(new THREE.Mesh(g, m));
      const f = new THREE.MeshStandardNodeMaterial({ roughness: 0.7, side: THREE.DoubleSide }), u = uv() as any, s = positionLocal as any, mark = (texture(ink, u) as any).a; f.colorNode = vec4(mix(this.lime(s.mul(0.9)).mul(0.62), vec3(0.95, 0.84, 0.62), mark), 1); f.emissiveNode = vec3(0.9, 0.7, 0.42).mul(mark).mul(0.22) as any; const q = s.div((vec3 as any)(RZ, RY, 1)), face = new THREE.Mesh(new THREE.PlaneGeometry(LONG / 0.8, LONG / 0.8), f); (f as any).maskNode = q.xy.length().lessThan(0.985).and((this.eaten as any).lessThan(0.02)); face.rotation.y = -Math.PI / 2; face.name = 'face'; group.add(face); this.halves.push(group);
    }
  }
  /** The bath: clear liquid in a glass tank. */
  private tank(): THREE.Mesh { const m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, roughness: 0.1, side: THREE.DoubleSide }); m.colorNode = vec4(0.5, 0.75, 0.68, 1); const u = uv() as any, e = u.sub(0.5).abs(), rim = smoothstep(0.485, 0.497, e.x.max(e.y)); m.opacityNode = rim.mul(0.5).add(0.075); const o = new THREE.Mesh(new THREE.BoxGeometry(7.4, 6.2, 10.4), m); o.renderOrder = 6; return o; }
  private grit(count: number, color: number, round: boolean): THREE.InstancedMesh { const r = rng(round ? 7 : 12), m = new THREE.MeshStandardNodeMaterial({ color, roughness: round ? 0.15 : 1, transparent: round, opacity: round ? 0.55 : 1 }); const o = new THREE.InstancedMesh(round ? new THREE.SphereGeometry(1, 8, 6) : new THREE.TetrahedronGeometry(1), m, count); this.bits.push(Array.from({ length: count * 5 }, () => r())); o.frustumCulled = false; return o; }

  private put(scene: THREE.Scene): void { for (const g of [this.body.group, ...this.cargo.map((c) => c.k.group)]) if (g.parent !== scene) scene.add(g); }
  /** The animal and what is inside it, turned together. */
  private pose(x: number, y: number, z: number, yaw: number, bare: number, inner: number): void { this.body.set({ x, y, z }, LONG, yaw, bare); const s = Math.sin(yaw), c = Math.cos(yaw); for (const o of this.cargo) { const a = o.at; o.k.group.visible = inner > 0.02; o.k.set({ x: x + (a.x * c + a.z * s) * LONG, y: y + a.y * LONG, z: z + (a.z * c - a.x * s) * LONG }, o.long * LONG, yaw + o.yaw, inner); } }
  async prepare(): Promise<void> { this.time = this.part = 0; this.working = this.real = this.whole = false; this.zoom = 1; this.yaw = this.turned = 0; this.pitch = 0.3; this.bare = 1; this.poseBed(); await this.renderer.compileAsync(this.bed, this.camera); this.poseBench(0); await this.renderer.compileAsync(this.bench, this.camera); this.poseBed(); }
  age(part: number): void { this.part = part; this.working = false; this.time = 0; }
  settle(): void { this.working = true; this.time = Math.max(this.time, FREED + 2.7); }
  start(): void { this.working = true; this.poseBench(0); }
  turn(real: boolean): void { if (real && !this.real) { this.whole = false; this.bare = -0.5; this.zoom = 1; this.pitch = 0.2; } if (!real) this.bare = 1; this.real = real; }

  private poseBed(): void {
    const q = this.part; this.put(this.bed); this.body.traced = false; const rot = smooth(0.1, 0.34, q); this.pose(-0.4, 0, 0, Math.PI / 2 - 0.1, rot, rot); this.ball.value = smooth(0.3, 0.55, q); this.cover.value = smooth(0.4, 0.56, q); this.lid.visible = this.cover.value > 0.01; this.lid.scale.setScalar(lerp(0.9, 1, this.ball.value)); this.worn.value = smooth(0.64, 0.84, q); const back = smooth(0.54, 0.72, q) * (1 - 0.62 * smooth(0.82, 1, q)); this.away.value = back;
    for (const g of [this.body.group, ...this.cargo.map((c) => c.k.group)]) g.visible = this.cover.value < 0.99; this.look(lerp(14 - q * 5, 84, back) * (innerHeight > innerWidth ? 2 : 1), 0, 0.05 + 0.03 * Math.sin(q * 5), 0, lerp(-1.1, lerp(-4, 4, this.worn.value), back), 0);
  }
  private poseBench(dt: number): void {
    const t = this.time, M = new THREE.Matrix4(), v = new THREE.Vector3(), no = new THREE.Quaternion(), s = new THREE.Vector3(), open = smooth(SPLIT, SPLIT + 1, t) * (1 - smooth(BATH - 1.6, BATH - 0.4, t)), eat = clamp((t - BATH) / (FREED - BATH - 1)), told = smooth(FREED - 2.5, FREED + 2, t); this.put(this.bench); this.eaten.value = eat; const jolt = STRIKES.reduce((k, h) => k + (t > h ? Math.exp(-(t - h) * 9) : 0), 0);
    // The halves part like a book, lie open for a moment, and go back together for the bath.
    this.halves.forEach((h, i) => { const way = i ? 1 : -1; h.visible = eat < 1; h.position.set(way * open * 2.9, -jolt * 0.08, 0); h.rotation.set(0, way * open * 1.05, 0); });
    const next = STRIKES.find((h) => t < h + 0.25), swing = next === undefined ? 1 : t < next ? smooth(next - 0.14, next, t) : 1 - (t - next) * 1.6, out = smooth(SPLIT + 0.1, SPLIT + 0.9, t); this.hammer.visible = out < 1 && t < SPLIT + 1; this.hammer.position.set(0.2 + out * 9, RY + 0.95 + (1 - swing) * 2.6 + out * 5, 0.4); this.hammer.rotation.set((1 - swing) * -0.36, 0.35, 0);
    const last = STRIKES.filter((h) => h <= t).pop(), B = this.bits[0]; this.chips.visible = last !== undefined && t - last < 1.2; if (this.chips.visible) { const u = t - last!; for (let i = 0; i < this.chips.count; i++) { const [a, b, c, d, e] = B.slice(i * 5, i * 5 + 5), w = a * 6.283; v.set(Math.cos(w) * (0.4 + b * 5 * u), RY + 0.3 + c * 5 * u - 9 * u * u, Math.sin(w) * (0.4 + b * 5 * u)); this.chips.setMatrixAt(i, M.compose(v, no.setFromAxisAngle(s.set(a, b, 0.4).normalize(), u * 12), s.setScalar((0.02 + e * d * 0.09) * clamp(1.4 - u * 1.2)))); } this.chips.instanceMatrix.needsUpdate = true; }
    const tub = smooth(BATH - 1.4, BATH - 0.3, t) * (1 - smooth(FREED - 2, FREED - 0.9, t)); this.bath.visible = tub > 0.01; this.bath.position.y = (1 - tub) * -9; this.bubbles.visible = eat > 0 && eat < 1 && tub > 0.5; if (this.bubbles.visible) { const C = this.bits[1], r = 1 - eat * 0.7; for (let i = 0; i < this.bubbles.count; i++) { const [a, b, c, d, e] = C.slice(i * 5, i * 5 + 5), u = (t * (0.35 + d * 0.3) + c) % 1, w = a * 6.283; v.set(Math.cos(w) * RX * r * (0.5 + b * 0.5), lerp(-1.4, 3, u), Math.sin(w) * RZ * r * (0.3 + b * 0.7)); this.bubbles.setMatrixAt(i, M.compose(v, no.identity(), s.setScalar((0.025 + 0.06 * e * e) * smooth(0, 0.15, u) * smooth(1, 0.94, u)))); } this.bubbles.instanceMatrix.needsUpdate = true; }
    // Only the bones come out of the lime. Shown as it was played, the rest comes back.
    if (this.real) this.bare = this.whole ? damp(this.bare, 0, 4, dt || 1) : Math.min(1, this.bare + dt * 0.55); this.body.traced = this.real && !this.whole; const bare = this.real ? smooth(0, 1, this.bare) : 1, shown = eat > 0.04; for (const g of [this.body.group, ...this.cargo.map((c) => c.k.group)]) g.visible = shown; if (shown) this.pose(0, 0, 0, this.turned, bare, bare); if (shown && bare < 0.03) for (const c of this.cargo) c.k.group.visible = false;
    const tall = innerHeight > innerWidth, side = lerp(0.95, Math.PI / 2, smooth(SPLIT + 0.2, SPLIT + 1.2, t) * 0), d = lerp(lerp(lerp(tall ? 44 : 29, tall ? 52 : 31, open), tall ? 40 : 25, smooth(BATH, BATH + 3, t)), 13.5, told) * lerp(1, this.zoom, told); this.look(d, lerp(lerp(side, 0, smooth(SPLIT, SPLIT + 1, t) * (1 - smooth(BATH - 1.2, BATH + 0.6, t))), 1.1, smooth(BATH, BATH + 2, t)) + this.yaw * told, lerp(lerp(0.3, 0.16, open), this.pitch, told), 0, lerp(lerp(0.3, -1.5, smooth(SPLIT, SPLIT + 1, t)), 0, told), told);
  }
  /** Points the camera at a height, leaving `room` for the words beside the picture. */
  private look(d: number, yaw: number, pitch: number, x: number, y: number, room: number): void {
    const w = innerWidth, h = innerHeight, wide = w > h, cam = this.camera, full = wide ? 1 : clamp((w / h) * 1.7, 0.3, 1), part = wide ? Math.min(1, (w * 0.56) / h) : Math.min(1, w / (h * 0.46)) * 0.46, D = d / lerp(full, part, room); cam.aspect = w / h; cam.near = D * 0.02; cam.far = D * 6; cam.position.set(x + Math.sin(yaw) * Math.cos(pitch) * D, y + Math.sin(pitch) * D, Math.cos(yaw) * Math.cos(pitch) * D); cam.lookAt(x, y, 0); cam.setViewOffset(w, h, wide ? w * 0.2 * room : 0, wide ? 0 : h * 0.26 * room, w, h); cam.updateMatrixWorld();
  }
  update(dt: number): void { if (!this.working) return; this.time += dt; this.idle += dt; if (this.time > FREED) this.turned += dt * 0.3 * clamp((this.time - FREED) / 2) * clamp((this.idle - 1.5) / 1.5); this.poseBench(dt); }
  render(): void { Flock.eye.x = 1e6; this.renderer.setRenderTarget(null); if (!this.working) this.poseBed(); this.renderer.render(this.working ? this.bench : this.bed, this.camera); }
}
