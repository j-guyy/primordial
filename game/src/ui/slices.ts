import * as THREE from 'three/webgpu';
import { attribute, float, instancedBufferAttribute, mix, mx_fractal_noise_float, mx_noise_float, mx_worley_noise_float, positionGeometry, positionLocal, positionWorld, smoothstep, texture, uniform, uv, varying, vec2, vec3, vec4 } from 'three/tsl';
import type { Quality } from '../core/view.ts';
import { clamp, damp, lerp, rng, smooth } from '../core/noise.ts';
import { herefordshireFlock } from '../creature/herefordshire.ts';
import { Flock } from '../creature/kit.ts';
import { GRIND } from '../data/herefordshire-burial.ts';

/** How many of the slices are drawn, in how many columns and rows of one picture, and how many dots wide each is. */
const COUNT = 48, COLS = 8, ROWS = 6, DOTS = 256;
/** How long the animal is drawn, the radius of its stone, where the stone and the finished animal are, and how far the animal reaches from its middle, in lengths. */
const LONG = 6.4, STONE = 5.6, AWAY = 6.6, RISE = 5.6, FROM = -0.58, TO = 0.9, HALF = 0.62, /** When the first cut is made. */ FIRST = 1.6;
/** Where slice `i` lies along the body. The head is ground away first. */
const at = (i: number): number => lerp(TO, FROM, (i + 0.5) / COUNT);

/**
 * How the animals of Herefordshire are really studied: the ash sets round a body, a hollow is left and fills with crystal, a stone grows round it, and
 * 430 million years later the stone is ground away layer by layer, with a photograph of each. The pictures, stacked up, are the animal.
 * Its outlines are cut from the model that was played.
 */
export class Slices {
  private bed = new THREE.Scene(); private bench = new THREE.Scene(); private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 400); private animal: Flock; private dust: THREE.InstancedMesh; private photos: THREE.InstancedMesh; private stone = new THREE.Group(); private halo: THREE.Sprite; private lamp = new THREE.DirectionalLight(0xfff2de, 2.6);
  private hollow = uniform(0); private away = uniform(0); private crystal = uniform(-1); private pale = uniform(0); private built = uniform(-1); private lines = uniform(0); private shine = uniform(0); private sheets = uniform(1); private ball = uniform(0); private cut = uniform(STONE); private cell = uniform(0);
  private time = 0; private part = 0; private grinding = false; private yaw = 0; private pitch = 0.22; private zoom = 1; private turned = 0; private idle = 9; real = false; /** It is shown as it was played. */ whole = false; private lost = 0;

  constructor(id: string, private renderer: THREE.WebGPURenderer, quality: Quality, canvas: HTMLElement, active: () => boolean, environment: () => THREE.Texture | null) {
    const high = quality === 'high'; this.animal = herefordshireFlock(id, 1, high ? 2.2 : 1.4); this.animal.room = 0; this.paint(); const atlas = this.atlas = this.outlines(); this.bed.background = new THREE.Color(0x0b0a09); this.bench.background = new THREE.Color(0x0a0c10);
    for (const s of [this.bed, this.bench]) { s.environment = environment(); s.environmentIntensity = 0.55; } this.lamp.position.set(-6, 9, 9); const side = new THREE.DirectionalLight(0xfff0dc, 2.4); side.position.set(-7, 8, 7); this.bed.add(side, new THREE.HemisphereLight(0xfff4e4, 0x40382c, 0.9)); const back = new THREE.DirectionalLight(0x9cc4ff, 1.5); back.position.set(8, 4, -7); this.bench.add(this.lamp, back, new THREE.HemisphereLight(0xdfe8f4, 0x2c2822, 0.8));
    this.bed.add(this.ash()); this.photos = this.stack(atlas); this.dust = this.grit(high ? 260 : 130); this.block(atlas); this.halo = this.glimmer(high ? 220 : 120); this.bench.add(this.stone, this.photos, this.dust, this.halo);
    const signal = this.gone.signal, held = new Map<number, [number, number]>(); canvas.addEventListener('pointerdown', (e) => held.set(e.pointerId, [e.clientX, e.clientY]), { signal });
    canvas.addEventListener('pointermove', (e) => { const p = held.get(e.pointerId); if (!p || !active()) return; this.yaw -= (e.clientX - p[0]) * 0.008; this.pitch = clamp(this.pitch + (e.clientY - p[1]) * 0.006, -1.2, 1.3); this.idle = 0; held.set(e.pointerId, [e.clientX, e.clientY]); }, { signal });
    for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => held.delete((e as PointerEvent).pointerId), { signal }); canvas.addEventListener('wheel', (e) => { if (active()) this.zoom = clamp(this.zoom * Math.exp(e.deltaY * 0.001), 0.4, 1.6); }, { passive: true, signal });
  }

  private gone = new AbortController();
  /** Another animal is cut up next. */
  dispose(): void { this.gone.abort(); for (const s of [this.bed, this.bench]) s.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); this.atlas?.dispose(); }
  private atlas: THREE.Texture | null = null;

  /** The animal can turn into an empty hollow, into crystal, and into the plain model that is built from the slices. */
  private paint(): void {
    const m = this.animal.mesh.material as THREE.MeshPhysicalNodeMaterial, p = varying(positionGeometry) as any, col = varying(attribute('aColor', 'vec4') as any) as any, own = (m.colorNode as any).xyz, lit = ((m.emissiveNode ?? vec3(0)) as any), clear = (m.opacityNode ?? float(1)) as any, wide = (mx_noise_float(p.mul(34)) as any), full = smoothstep(-0.03, 0.03, (this.crystal as any).sub(p.z).add(wide.mul(0.05))), grain = wide.mul(0.12).add(0.9);
    const crystal = (vec3 as any)(0.86, 0.8, 0.68).mul(grain), steps = p.z.mul(COUNT / (TO - FROM)).fract().sub(0.5).abs().mul(2), model = (vec3 as any)(0.7, 0.62, 0.48).mul(col.xyz.dot(vec3(0.3, 0.5, 0.2)).mul(1.15).add(0.42)).mul(mix(float(1), steps.mul(0.38).add(0.72), this.lines as any)), empty = mix(own, vec3(0.012, 0.01, 0.008), this.hollow as any);
    const cast = mix(empty, crystal, full); m.colorNode = vec4(mix(cast, model, this.pale as any), 1); m.emissiveNode = mix(lit.mul((this.hollow as any).oneMinus()).mul(full.oneMinus()).mul((this.pale as any).oneMinus()), model.mul(0.1), this.pale as any).add((vec3 as any)(0.05, 0.2, 0.36).mul(this.shine as any).mul(col.w.mul(0.6).add(0.06)));
    for (const n of ['clearcoat', 'sheen', 'iridescence']) if ((m as any)[n + 'Node'] ?? (m as any)[n]) (m as any)[n + 'Node'] = float((m as any)[n + 'Node'] ?? (m as any)[n]).mul((this.hollow as any).max(this.pale as any).oneMinus()); m.roughnessNode = mix(float((m as any).roughnessNode ?? m.roughness), float(0.6), (this.hollow as any).max(this.pale as any)); m.opacityNode = mix(clear, float(1), (this.hollow as any).max(full)); m.opacityNode = mix(m.opacityNode as any, clear.mul(0.75).add(0.3).min(1), this.pale as any); (m as any).maskNode = p.z.greaterThan(this.built as any); this.animal.mesh.renderOrder = 2;
  }

  /** Cuts the model at every depth, and draws the outlines side by side into one picture. */
  private outlines(): THREE.CanvasTexture {
    const g = this.animal.mesh.geometry, pos = g.attributes.position, idx = g.index!, c = document.createElement('canvas'); c.width = COLS * DOTS; c.height = ROWS * DOTS; const x = c.getContext('2d')!; x.lineCap = 'round'; x.strokeStyle = '#fff'; const paths = Array.from({ length: COUNT }, () => new Path2D()), k = DOTS / (HALF * 2), step = (TO - FROM) / COUNT;
    for (let i = 0; i < idx.count; i += 3) {
      const v = [0, 1, 2].map((n) => idx.getX(i + n)), z = v.map((n) => pos.getZ(n)), lo = Math.min(...z), hi = Math.max(...z); for (let s = Math.max(0, Math.ceil((TO - hi) / step - 0.5)); s < COUNT && at(s) >= lo; s++) {
        const h = at(s), hits: [number, number][] = []; for (let e = 0; e < 3; e++) { const a = e, b = (e + 1) % 3; if (z[a] < h === z[b] < h) continue; const t = (h - z[a]) / (z[b] - z[a]); hits.push([lerp(pos.getX(v[a]), pos.getX(v[b]), t), lerp(pos.getY(v[a]), pos.getY(v[b]), t)]); }
        if (hits.length === 2) { const ox = (s % COLS) * DOTS + DOTS / 2, oy = Math.floor(s / COLS) * DOTS + DOTS / 2; paths[s].moveTo(ox + hits[0][0] * k, oy - hits[0][1] * k); paths[s].lineTo(ox + hits[1][0] * k, oy - hits[1][1] * k); }
      }
    }
    for (const p of paths) { x.globalAlpha = 0.35; x.lineWidth = 5; x.stroke(p); x.globalAlpha = 1; x.lineWidth = 2; x.stroke(p); } const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.flipY = false; return t;
  }
  /** One picture out of the big one. `i` is its number and `at` runs from 0 to 1 across it, from the lower left corner. */
  private picture(atlas: THREE.Texture, i: any, p: any): any { const col = i.mod(COLS), row = i.div(COLS).floor(); return (texture(atlas, (vec2 as any)(col.add(p.x).div(COLS), row.add(float(1).sub(p.y)).div(ROWS))) as any).a; }

  /** The ash bed as a cut through it: soft ash, with a stone that grows in it, seen from close by and then from afar with the rocks above and below. */
  private ash(): THREE.Mesh {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95 }), p = positionWorld as any, fine = mx_noise_float(p.mul(9)) as any, mid = mx_fractal_noise_float(p.mul(1.3), 3) as any, wide = mx_noise_float((vec3 as any)(p.x.mul(0.035), p.y.mul(0.2), 3)) as any, r = p.xy.length().add((mx_noise_float(p.mul(0.5)) as any).mul(0.35)), R = (this.ball as any).mul(STONE);
    const cell = (mx_worley_noise_float(p.mul(3.2)) as any), fleck = smoothstep(0.17, 0.08, cell).mul(smoothstep(0.1, 0.35, mx_noise_float(p.mul(1.9)) as any)), glass = smoothstep(0.13, 0.06, mx_worley_noise_float(p.mul(5.1).add(9)) as any).mul(0.35), bands = (mx_noise_float((vec3 as any)(p.x.mul(0.12), p.y.mul(1.5), 7)) as any).mul(0.14).add(1);
    const ash = mix(vec3(0.24, 0.21, 0.165), vec3(0.6, 0.54, 0.42), mid.mul((this.away as any).mul(-0.55).add(0.75)).add(0.55).clamp(0, 1)).mul(fine.mul((this.away as any).mul(-0.24).add(0.32)).add(0.92)).mul(bands).mul(fleck.mul(0.75).oneMinus()).add(glass.mul(0.25)), inside = smoothstep(0.12, -0.12, r.sub(R)).mul(smoothstep(0.02, 0.06, this.ball as any)), rim = smoothstep(0.45, 0, r.sub(R).abs()).mul(smoothstep(0.02, 0.2, this.ball as any)), stone = mix(vec3(0.22, 0.21, 0.19), vec3(0.4, 0.38, 0.33), mid.mul((this.away as any).mul(-0.4).add(0.6)).add(0.4)).mul(fine.mul(0.12).add(1));
    // Other stones in the same bed, limestone in thick beds below, and dark, thin layers of shale above.
    let bed: any = mix(ash, stone, inside).mul(rim.mul(0.35).oneMinus()); for (const [x, y, s] of [[-19, 3, 3.2], [17, -4, 4.4], [31, 5, 2.4], [-34, -5, 5], [-46, 4, 3], [48, -2, 3.6], [8, 9, 1.8], [-10, -9, 2.2]]) { const d = p.xy.sub(vec2(x, y)).length().sub(mx_noise_float(p.mul(0.6)).mul(0.4)); bed = mix(bed, stone, smoothstep(s + 0.1, s - 0.1, d).mul(smoothstep(0.3, 1, this.ball as any))).mul(smoothstep(0.4, 0, d.sub(s).abs()).mul(0.3).mul(this.ball as any).oneMinus()); }
    const layer = p.y.add(wide.mul(2)), shale = mix(vec3(0.075, 0.08, 0.085), vec3(0.17, 0.17, 0.165), layer.mul(1.7).fract().sub(0.5).abs().mul(2).mul(0.6).add(mid.mul(0.4))), lime = mix(vec3(0.3, 0.29, 0.26), vec3(0.5, 0.48, 0.43), smoothstep(0.06, 0.2, layer.mul(0.16).fract()).mul(0.7).add(mid.mul(0.3)));
    m.colorNode = vec4(mix(mix(bed, shale, smoothstep(13.6, 14, layer)), lime, smoothstep(-13.6, -14, layer)), 1); const o = new THREE.Mesh(new THREE.PlaneGeometry(220, 130), m); o.position.z = -0.02; return o;
  }
  /** Half a stone, cut open further and further. The cut face shows the slice that lies there. */
  private block(atlas: THREE.Texture): void {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, side: THREE.DoubleSide }), p = positionLocal as any, mottled = (mx_fractal_noise_float(p.mul(1.1), 4) as any), fine = mx_noise_float(p.mul(11)) as any, tone = mix(vec3(0.26, 0.23, 0.18), vec3(0.6, 0.53, 0.41), mottled.mul(0.6).add(0.45)).mul(fine.mul(0.16).add(1));
    m.colorNode = vec4(tone, 1); (m as any).maskNode = p.z.lessThan(this.cut as any); const lump = new THREE.SphereGeometry(STONE, 96, 64), q = lump.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), k = 1 + 0.03 * Math.sin(x * 1.1 + 2) * Math.sin(y * 0.9) + 0.02 * Math.sin(z * 1.7 + x); q.setXYZ(i, x * k, y * k, z * k); } lump.computeVertexNormals(); this.stone.add(new THREE.Mesh(lump, m));
    const f = new THREE.MeshStandardNodeMaterial({ roughness: 0.5 }), u = uv() as any, s = positionLocal as any, face = mix(vec3(0.2, 0.19, 0.17), vec3(0.33, 0.31, 0.27), (mx_fractal_noise_float((vec3 as any)(s.xy.mul(0.7), (this.cut as any).mul(0.5)), 4) as any).mul(0.6).add(0.45)).mul((mx_noise_float((vec3 as any)(s.xy.mul(9), this.cut as any)) as any).mul(0.1).add(1));
    const k = (STONE * 1.04) / (HALF * LONG), spot = u.sub(0.5).mul(k).add(0.5), ink = this.picture(atlas, this.cell as any, spot.clamp(0.002, 0.998)).mul(spot.x.sub(0.5).abs().lessThan(0.49).and(spot.y.sub(0.5).abs().lessThan(0.49)).select(float(1), float(0))), scratch = (mx_noise_float((vec3 as any)(s.x.mul(0.6).add(s.y.mul(24)), s.y.mul(0.8), this.cut as any)) as any).mul(0.05);
    f.colorNode = vec4(mix(face.add(scratch), vec3(0.95, 0.89, 0.76), ink), 1); const wideNow = float(STONE * STONE).sub((this.cut as any).mul(this.cut as any)).max(0).sqrt(); (f as any).maskNode = s.xy.length().lessThan(wideNow.mul(1.0)); f.emissiveNode = vec3(0.95, 0.85, 0.68).mul(ink).mul(0.25) as any; const cap = new THREE.Mesh(new THREE.CircleGeometry(STONE * 1.04, 72), f); cap.name = 'face'; this.stone.add(cap);
  }
  /** The photographs: clear sheets with only the outlines on them. */
  private stack(atlas: THREE.Texture): THREE.InstancedMesh {
    const g = new THREE.PlaneGeometry(HALF * 2 * LONG, HALF * 2 * LONG), n = new Float32Array(COUNT).map((_, i) => i), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), u = uv() as any, i = varying(attribute('nr', 'float') as any) as any, ink = this.picture(atlas, i.add(0.5).floor(), u), e = u.sub(0.5).abs(), rim = smoothstep(0.488, 0.497, e.x.max(e.y));
    g.setAttribute('nr', new THREE.InstancedBufferAttribute(n, 1)); m.colorNode = vec4(1, 0.86, 0.62, 1); m.opacityNode = ink.mul(0.8).add(rim.mul(0.05)).add(0.002).mul(this.sheets as any); const o = new THREE.InstancedMesh(g, m, COUNT); o.frustumCulled = false; o.renderOrder = 3; return o;
  }
  private bits: { x: number; y: number; vx: number; vy: number; vz: number; at: number; size: number }[] = [];
  /** Grit that comes off the stone. */
  private grit(count: number): THREE.InstancedMesh { const r = rng(12); for (let i = 0; i < count; i++) { const a = r() * 6.283, d = Math.sqrt(r()); this.bits.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, vx: (r() - 0.5) * 2.4, vy: r() * 1.4, vz: 1 + r() * 2.6, at: r(), size: 0.02 + r() ** 3 * 0.09 }); } const o = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1), new THREE.MeshStandardNodeMaterial({ color: 0x9b8c6e, roughness: 1 }), count); o.frustumCulled = false; return o; }
  /** The light it had in the sea, as sparks round it. They go out with everything else that was made up. */
  private glimmer(count: number): THREE.Sprite {
    const r = rng(5), a = new Float32Array(count * 4); for (let i = 0; i < count; i++) { const u = r() * 2 - 1, w = r() * 6.283, q = Math.sqrt(1 - u * u), d = 0.62 + 0.5 * Math.sqrt(r()); a.set([Math.cos(w) * q * d * LONG * 0.62, u * d * LONG * 0.5, Math.sin(w) * q * d * LONG, r()], i * 4); } const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), g = new THREE.InstancedBufferAttribute(a, 4);
    const o = new THREE.Sprite(m as any), n = (instancedBufferAttribute(g) as any); m.positionNode = n.xyz; m.scaleNode = n.w.mul(0.16).add(0.07); const d = uv().sub(0.5).length().mul(2); m.colorNode = vec4(0.25, 0.68, 1, 1); m.opacityNode = smoothstep(0.35, 0, d).add(smoothstep(1, 0.1, d).pow(2).mul(0.3)).mul(this.shine as any).mul(0.8); o.count = count; o.frustumCulled = false; o.renderOrder = 4; return o;
  }

  async prepare(): Promise<void> { this.time = this.part = 0; this.grinding = this.real = this.whole = false; this.lost = 0; this.zoom = 1; this.yaw = this.turned = 0; this.pitch = 0.22; this.age(0); this.poseBed(); await this.renderer.compileAsync(this.bed, this.camera); this.poseBench(0); await this.renderer.compileAsync(this.bench, this.camera); this.poseBed(); }
  /** How far the years have run, 0 to 1. */
  age(part: number): void { this.part = part; this.grinding = false; this.time = 0; }
  /** Straight to the finished animal. */
  settle(): void { this.grinding = true; this.time = Math.max(this.time, GRIND + 5.2); }
  /** Between the model from the slices and the animal as it was played, which then loses its colour and its light. */
  turn(real: boolean): void { if (real && !this.real) { this.whole = false; this.lost = -1.4; this.zoom = 1; this.pitch = 0.22; } this.real = real; }

  private poseBed(): void {
    const q = this.part; this.animal.mesh.visible = true; if (this.animal.mesh.parent !== this.bed) this.bed.add(this.animal.mesh); this.hollow.value = smooth(0.2, 0.34, q); this.crystal.value = lerp(-0.75, 1.15, smooth(0.37, 0.52, q)); this.pale.value = this.lines.value = this.shine.value = 0; this.built.value = -9; this.ball.value = smooth(0.52, 0.7, q);
    this.animal.set(0, { x: -0.7, y: 0, z: 0 }, LONG, Math.PI / 2 - 0.12, 0, 0.6, 0.02, 0.35); const back = smooth(0.62, 0.84, q), d = lerp(15 - q * 5, 74, back); this.away.value = back; this.look(d * (innerHeight > innerWidth ? 2.1 : 1), 0, 0.1 + 0.08 * Math.sin(q * 5), 0, lerp(-1.2, -4, back), 0);
  }
  private poseBench(dt: number): void {
    const t = this.time, mesh = this.animal.mesh, tall = innerHeight > innerWidth, sx = tall ? 0 : -AWAY, sy = tall ? -RISE : 0, px = -sx, py = -sy; mesh.visible = true; if (mesh.parent !== this.bench) this.bench.add(mesh); const cuts = clamp((t - FIRST) / (GRIND - FIRST - 1)) * COUNT, done = Math.floor(cuts), gone = smooth(GRIND - 0.7, GRIND + 0.4, t);
    // The stone sinks away as its last layers go.
    this.stone.visible = gone < 1; this.stone.position.set(sx, sy, 0); const z = cuts <= 0 ? STONE * 1.1 : lerp(TO, FROM, cuts / COUNT) * LONG - 0.12 * LONG; this.cut.value = lerp(z, -STONE * 1.1, gone); const face = this.stone.getObjectByName('face')!; face.position.z = this.cut.value;  face.visible = cuts > 0 && gone < 0.9; this.cell.value = Math.min(COUNT - 1, done);
    const M = new THREE.Matrix4(), v = new THREE.Vector3(), s = new THREE.Vector3(), no = new THREE.Quaternion(), rate = (GRIND - FIRST - 1) / COUNT, spin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.turned);
    for (let i = 0; i < COUNT; i++) { const age = t - FIRST - (i + 1) * rate, k = smooth(0, 1.1, age), along = at(i) * LONG; v.set(0, 0, along - 0.12 * LONG).applyQuaternion(spin); const arc = Math.sin(k * Math.PI) * 2.4; v.set(lerp(sx, px + v.x, k) + (tall ? arc : 0), lerp(sy, py, k) + (tall ? 0 : arc), lerp(along - 0.12 * LONG + 0.05, v.z, k)); this.photos.setMatrixAt(i, M.compose(v, no.copy(spin), s.setScalar(age > 0 ? 1 : 0.0001))); } this.photos.instanceMatrix.needsUpdate = true; this.sheets.value = smooth(GRIND + 4, GRIND + 2.2, t); this.photos.visible = this.sheets.value > 0;
    const at0 = cuts > 0 && cuts < COUNT ? 1 : 0; this.bits.forEach((b, i) => { const u = (t * 0.9 + b.at) % 1, r = STONE * 0.8; v.set(sx + b.x * r + b.vx * u, sy + b.y * r + b.vy * u - 9 * u * u, this.cut.value + b.vz * u); this.dust.setMatrixAt(i, M.compose(v, no.setFromAxisAngle(s.set(b.x, b.y, 0.4).normalize(), u * 9), s.setScalar(b.size * at0))); }); this.dust.instanceMatrix.needsUpdate = true; this.dust.visible = !!at0;
    // From the last slice on, the animal fills the outlines, from the tail to the head.
    const grown = smooth(GRIND + 0.6, GRIND + 3.4, t), up = smooth(GRIND + 0.2, GRIND + 3.8, t); mesh.visible = t > GRIND + 0.4; this.built.value = lerp(TO + 0.05, FROM - 0.1, grown); this.hollow.value = 0; this.crystal.value = -9; const shown = this.real ? (this.whole ? 0 : smooth(0, 1, this.lost)) : 1; this.pale.value = this.real ? damp(this.pale.value, shown, this.whole ? 4 : 9, dt || 1) : t < GRIND + 0.5 ? 0 : damp(this.pale.value, grown > 0.98 ? 1 : 0.85, 3, dt || 1); this.lines.value = damp(this.lines.value, this.real ? 0 : 1, 3, dt || 1); this.shine.value = damp(this.shine.value, this.real ? 1 - shown : 0, 4, dt || 1);
    this.animal.set(0, new THREE.Vector3(0, 0, -0.12 * LONG).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.turned).add(v.set(px, py, 0)), LONG, this.turned, 0, this.real ? t * 2 : 0, this.real ? 0.22 : 0, 0); this.halo.position.set(px, py, 0); this.halo.visible = this.shine.value > 0.01;
    // While the stone is ground, the words stand below it. After that the animal has the room beside its story to itself.
    const told = up, d = lerp(tall ? 55 : 40, 21.5, told) * lerp(1, this.zoom, told); this.look(d, 0.62 + this.yaw * told, lerp(0.16, this.pitch, told), px * told, lerp(tall ? -4.6 : -3.9, py - 0.2, told), told);
  }
  /** Points the camera at a height, leaving `room` for the words beside the picture. */
  private look(d: number, yaw: number, pitch: number, x: number, y: number, room: number): void {
    const w = innerWidth, h = innerHeight, wide = w > h, cam = this.camera, full = wide ? 1 : clamp((w / h) * 1.7, 0.3, 1), part = wide ? Math.min(1, (w * 0.56) / h) : Math.min(1, w / (h * 0.46)) * 0.46, D = d / lerp(full, part, room); cam.aspect = w / h; cam.near = D * 0.02; cam.far = D * 6; cam.position.set(x + Math.sin(yaw) * Math.cos(pitch) * D, y + Math.sin(pitch) * D, Math.cos(yaw) * Math.cos(pitch) * D); cam.lookAt(x, y, 0); cam.setViewOffset(w, h, wide ? w * 0.2 * room : 0, wide ? 0 : h * 0.26 * room, w, h); cam.updateMatrixWorld();
  }
  /** Moves the grinding, the stack and the turning animal on. */
  update(dt: number): void {
    if (!this.grinding) return; this.time += dt; this.idle += dt; if (this.time > GRIND + 1) this.turned += dt * 0.32 * clamp((this.time - GRIND - 1) / 2) * clamp((this.idle - 1.5) / 1.5); if (this.real) this.lost = this.whole ? 0 : Math.min(1, this.lost + dt * 0.55); this.poseBench(dt);
  }
  render(): void { Flock.eye.x = 1e6; this.renderer.setRenderTarget(null); if (!this.grinding) this.poseBed(); this.renderer.render(this.grinding ? this.bench : this.bed, this.camera); }
  /** The years are over, and the grinding begins. */
  start(): void { this.grinding = true; this.poseBench(0); }
}
