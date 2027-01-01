import * as THREE from 'three/webgpu';
import { cross, dFdx, dFdy, float, luminance, mix, mx_fractal_noise_float, normalLocal, normalWorldGeometry, positionLocal, positionView, positionWorld, smoothstep, fog, texture, transformNormalToView, uniform, vec2, vec3, vec4, cameraPosition, exp } from 'three/tsl';
import { View, type Quality } from '../core/view.ts';
import { clamp, damp, fbm, lerp, rng, smooth } from '../core/noise.ts';
import { Walker } from '../creature/walker.ts';
import { olenoides } from '../creature/olenoides.ts';
import { Pikaias } from '../creature/pikaia.ts';
import { Radiodont } from '../creature/anomalocaris.ts';
import { Flock } from '../creature/kit.ts';
import { makeFlock } from '../creature/fauna.ts';
import { ANOMALOCARIS } from '../data/swimmers.ts';
import { qujingFlock } from '../creature/qujing.ts';
import { Known } from '../creature/known.ts';
import { turning, type Turning } from '../creature/known-body.ts';
import { shaleTexture, texturesReady } from '../world/textures.ts';

export interface Remains { id: string; length: number; scar: number; /** Young beside it. */ young?: number }
type Tone = [number, number, number];
/** The rock of one place: how long each animal is drawn on it, its colours from dark to light, and who lies in it. */
export interface Rock {
  drawn: Record<string, number>; /** Animals that lie on their side, and those that left only a faint film. */ sideways: Set<string>; soft: Set<string>; relief: Record<string, number>;
  face: [Tone, Tone]; edge: [Tone, Tone]; stain: Tone; film: [Tone, Tone]; /** Its colours for one animal, where they differ. */ films?: Record<string, [Tone, Tone]>; /** How metallic the film is. */ shine: number; floor: [Tone, Tone]; /** Green hills, and not mountains with snow. */ hills: boolean; /** Bare, stony desert instead of green. */ dry?: boolean; /** How high those hills are, 1 for steep ones. */ rise?: number; /** How dark a stain the fluids of decay left, 0 to 1. */ halo?: number;
  /** The slab came out of the ground in two pieces, broken along this line; the right one arrives later. */ join?: number;
  /** The animal can be lifted out of the rock, to show what of it is known. */ turns?: boolean; /** A long, thin one only swings to and fro there: end-on there is nothing to see. */ sways?: boolean; /** Dark rock, which needs more light. */ dark?: boolean; /** More warm light on what the sun does not reach. */ warm?: number; /** Leans a flat one towards whoever looks at it. */ lean?: number | Record<string, number>; /** How long it is drawn then, where that is not the usual length. */ span?: Record<string, number>;
  /** What turns above the rock on the last screen, where it is not one of the fish of Qujing. */ known?(id: string, high: boolean, texture: number): Turning;
  /** Lays the animals out, to be pressed flat. */ press?(scene: THREE.Scene, remains: Remains, size: number, texture: number): void;
}
const SHALE: Rock = { drawn: { olenoides: 6.4, pikaia: 9, anomalocaris: 8.2 }, sideways: new Set(['pikaia']), soft: new Set(['pikaia']), relief: { olenoides: 0.42 }, face: [[0.05, 0.053, 0.058], [0.115, 0.118, 0.122]], edge: [[0.034, 0.035, 0.037], [0.14, 0.138, 0.132]], stain: [0.2, 0.125, 0.068], film: [[0.01, 0.0095, 0.01], [0.17, 0.15, 0.125]], shine: 0.55, floor: [[0.025, 0.026, 0.028], [0.105, 0.104, 0.1]], hills: false, turns: true, lean: { olenoides: 0.8, anomalocaris: 0.6 }, span: { olenoides: 6.6, anomalocaris: 7.4 }, known: turning };
/** Half the width of the square of rock that carries the imprint, in scene units. */
const REACH = 7;
const FLAT = { height: () => 0, dig: () => {} }, STILL = { x: 0, z: 0, run: false, swim: false, dig: false };
const tri = (x: any) => x.fract().sub(0.5).abs().mul(2);

/**
 * The end of a life: a slab of shale on a ledge in the mountains splits open, and the player's own animal is inside.
 * The imprint is made from the living model, pressed flat, so its size and its scars are the ones the player had.
 */
export class FossilScene {
  private scene = new THREE.Scene(); private camera = new THREE.PerspectiveCamera(32, 1, 0.1, 6000); private view: View | null = null;
  private look: THREE.RenderTarget; private form: THREE.RenderTarget; private lid = new THREE.Group(); private bar = new THREE.Group(); private relief = uniform(0.4); private low = uniform(0.12); private high = uniform(0.85); private tone = [uniform(new THREE.Vector3()), uniform(new THREE.Vector3())];
  private time = 0; private yaw = 0; private pitch = 1.02; private zoom = 1; private open = 0; private shown = '';

  /** The right-hand piece of a slab in two, and the animal that turns above the rock on the last screen. */ private mate = new THREE.Group(); private known: Turning | null = null; private who = ''; real = false; whole = false; private lit = 0; private bare = 0; private spin = 0;

  constructor(private renderer: THREE.WebGPURenderer, private quality: Quality, private texture: number, private environment: THREE.Texture | null, canvas: HTMLElement, private active: () => boolean, private rock: Rock = SHALE) {
    // WebGL makes the small copies of a picture before it has smoothed the edges, which leaves them empty, so it goes without smoothing.
    const smoothed = (renderer.backend as any).isWebGPUBackend ? 4 : 0, px = quality === 'high' ? 2048 : 1024, target = () => new THREE.RenderTarget(px, px, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, samples: smoothed, anisotropy: 8 });
    this.look = target(); this.form = target(); this.build();
    const at = new Map<number, [number, number]>();
    canvas.addEventListener('pointerdown', (e) => at.set(e.pointerId, [e.clientX, e.clientY]));
    canvas.addEventListener('pointermove', (e) => { const p = at.get(e.pointerId); if (!p || !this.active()) return; this.yaw = clamp(this.yaw - (e.clientX - p[0]) * 0.006, -1.3, 1.3); this.pitch = clamp(this.pitch + (e.clientY - p[1]) * 0.005, 0.3, 1.5); at.set(e.pointerId, [e.clientX, e.clientY]); });
    for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => at.delete((e as PointerEvent).pointerId));
    canvas.addEventListener('wheel', (e) => { if (this.active()) this.zoom = clamp(this.zoom * Math.exp(e.deltaY * 0.001), 0.4, 1.5); }, { passive: true });
  }

  /** Presses the animal into the rock and makes everything ready to draw. */
  async prepare(remains: Remains): Promise<void> {
    await texturesReady(); const key = JSON.stringify(remains); if (key !== this.shown) { this.press(remains); this.shown = key; (this.rock.films?.[remains.id] ?? this.rock.film).forEach((c, i) => this.tone[i].value.set(...c)); this.relief.value = this.rock.relief[remains.id] ?? 0.24; const soft = this.rock.soft.has(remains.id); this.low.value = soft ? 0.2 : 0.12; this.high.value = soft ? 0.44 : 0.85; }
    this.time = 0; this.open = 0; this.real = this.whole = false; this.lit = this.bare = 0; if (this.rock.turns && this.who !== remains.id) { this.forget(); this.who = remains.id; this.known = this.rock.known?.(remains.id, this.quality === 'high', this.texture) ?? new Known(qujingFlock(remains.id, 1, this.quality === 'high' ? 2.4 : 1.6)); this.scene.add(this.known.group); } this.yaw = 0; this.pitch = 1.02; this.zoom = 1; this.place(0);
    this.view ??= new View(this.renderer, this.scene, this.camera, this.quality);
    await this.renderer.compileAsync(this.scene, this.camera);
  }
  private get lean(): number { const l = this.rock.lean; return typeof l === 'number' ? l : l?.[this.who] ?? 0; }
  /** Makes room for another animal. */
  private forget(): void { const g = this.known?.group; if (!g) return; g.removeFromParent(); g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) for (const x of [m.material].flat()) x.dispose(); }); this.known = null; }
  /** Skips the opening shot, for a fossil that has been seen before. */
  settle(): void { this.time = Math.max(this.time, 20); this.open = 1; }
  /** Lifts the animal out of the rock, to turn in the light, or lays it back. */
  turn(real: boolean): void { if (real && !this.real) { this.whole = false; this.bare = -1.6; this.spin = 0.4; } this.real = real; }
  /** True once the two pieces of the slab lie together. */ get joined(): boolean { return this.time > 14.1; }

  private press(remains: Remains): void {
    const { id, length, scar } = remains;
    const s = new THREE.Scene(), size = this.rock.drawn[id], k = size / length, cam = new THREE.OrthographicCamera(-REACH, REACH, REACH, -REACH, 0.1, 60), side = this.rock.sideways.has(id), turn = { olenoides: 3.5, pikaia: 0, anomalocaris: 3.6 }[id] ?? 0;
    s.environment = this.environment; s.environmentIntensity = 0.7; const a = new THREE.DirectionalLight(0xffffff, 2.6); a.position.set(-6, 9, 5); s.add(a, new THREE.HemisphereLight(0xffffff, 0x888888, 1.2));
    Flock.eye.x = 1e6;
    if (this.rock.press) this.rock.press(s, remains, size, this.texture);
    else if (id === 'olenoides') { const w = new Walker(olenoides, FLAT, () => {}, this.texture); w.size = size / (olenoides.half * 2); w.scar.value = scar; w.place(0, 0, turn); for (let i = 0; i < 90; i++) w.update(1 / 60, STILL, () => {}); this.splay(w, turn); s.add(w.group); }
    else if (id === 'pikaia') { const p = new Pikaias(1); p.set(0, { x: 0, y: 0, z: 0 }, size, 0, 0.12, 2, 0.5); s.add(p.mesh); }
    else { const r = new Radiodont(this.texture); r.reach = 0.75; for (let i = 0; i < 40; i++) r.pose(1 / 30, { position: new THREE.Vector3(0.2, 2, 0.2), yaw: turn, pitch: 0, turn: 0.35, size: size / ANOMALOCARIS.length.value, phase: 1.5, effort: 0.25 }); s.add(r.group); }
    // Marrella, one of the commonest animals in this rock, buried in the same slurry.
    if (!this.rock.press) { const spots: [number, number, number][] = side ? [[-2.9, 1.6, 1.1], [3.6, -1.6, 2.6], [-3.6, -2.4, 4.4], [3.3, 2.9, 5.3]] : [[-4.6, 1.9, 1.1], [4.3, -2.7, 2.6], [3.1, 4.2, 4.4], [-3.9, -3.7, 5.3], [5.1, 1.7, 0.4]], f = makeFlock('marrella', spots.length, 0.7);
    spots.forEach(([x, z, yaw], i) => (side ? f.set(i, { x: -1, y: x, z }, 1.9 * k * (0.8 + i * 0.09), 0, yaw, i, 0.6, 0, 0.1, Math.PI / 2) : f.set(i, { x, y: 0.4, z }, 1.9 * k * (0.8 + i * 0.09), yaw, 0, i, 0.6, 0, 0.1))); s.add(f.mesh); }
    if (side) { cam.position.set(30, 0, 0); cam.up.set(0, 1, 0); } else { cam.position.set(0, 30, 0); cam.up.set(0, 0, -1); } cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);

    const shape = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), n = (cross(dFdx(positionView), dFdy(positionView)) as any).normalize();
    shape.colorNode = vec4(n.xy.mul(0.5).add(0.5), positionView.z.add(30).div(8).add(0.5), 1);
    const r = this.renderer, before = r.getClearColor(new THREE.Color()).clone(), alpha = r.getClearAlpha(), auto = r.shadowMap.enabled; r.setClearColor(0x000000, 0); r.shadowMap.enabled = false;
    r.setRenderTarget(this.look); r.clear(); r.render(s, cam); s.overrideMaterial = shape as any; r.setRenderTarget(this.form); r.clear(); r.render(s, cam);
    r.setRenderTarget(null); r.setClearColor(before, alpha); r.shadowMap.enabled = auto;
    s.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); for (const x of [m.material].flat()) x.dispose(); } });
    this.ruler(k);
  }

  /** Presses the legs out from under the shell, as in the fossils that show them. */
  private splay(w: Walker, yaw: number): void {
    const m = new THREE.Matrix4(), x = Math.cos(yaw), z = -Math.sin(yaw), r = rng(5), out = Array.from({ length: 80 }, () => 1 + r() * 0.35);
    w.group.traverse((o) => { const mesh = o as THREE.InstancedMesh; if (!mesh.isInstancedMesh) return; for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); const d = (i % 2 ? -1 : 1) * out[i] * w.size; m.elements[12] += x * d; m.elements[14] += z * d; mesh.setMatrixAt(i, m); } mesh.instanceMatrix.needsUpdate = true; });
  }

  /** A scale bar like the ones in museum photographs: each block is one centimetre, or ten beside the big hunter. */
  private ruler(k: number): void {
    this.bar.clear(); const cm = k * 10 > 6 ? 1 : 10, w = k * cm, count = cm === 1 ? Math.max(2, Math.min(5, Math.round(3.4 / w))) : 2;
    for (let i = 0; i < count * (cm === 10 ? 1 : 1); i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, 0.2), new THREE.MeshStandardNodeMaterial({ color: i % 2 ? 0x0b0b0b : 0xe9e6dc, roughness: 0.6 })); b.position.x = (i - (count - 1) / 2) * w; b.castShadow = b.receiveShadow = true; this.bar.add(b); }
    this.bar.userData.text = `Each block is ${cm} cm`;
  }
  get ruled(): string { return this.bar.userData.text ?? ''; }

  /** Shale: dark grey, in thin layers, with rusty stains. `printed` puts the imprint on the flat face. */
  private shale(grain: THREE.Texture, printed: boolean): THREE.MeshPhysicalNodeMaterial {
    const R = this.rock, m = new THREE.MeshPhysicalNodeMaterial(), p = positionLocal as any, n = normalLocal as any, flat = smoothstep(0.6, 0.9, n.y.abs());
    const g = texture(grain, p.xz.div(5.3)) as any, broad = texture(grain, p.xz.div(19).add(0.3)) as any, wall = texture(grain, (vec2 as any)(p.x.add(p.z).div(6), p.y.mul(0.9))) as any;
    const layers = tri(p.y.mul(5.5).add(wall.a.mul(0.9))).mul(0.5).add(tri(p.y.mul(17)).mul(0.25)).add(wall.a.mul(0.5));
    const face = mix(vec3(...R.face[0]), vec3(...R.face[1]), smoothstep(0.25, 0.8, g.a.mul(0.5).add(broad.a.mul(0.6)))), rust = smoothstep(0.58, 0.8, broad.a.add(g.a.sub(0.5).mul(0.35)));
    let tint: any = mix(mix(vec3(...R.edge[0]), vec3(...R.edge[1]), layers), face, flat); tint = mix(tint, vec3(...R.stain), rust.mul(mix(float(0.5), float(0.32), flat)));
    let rough: any = float(0.82), metal: any = float(0), bump: any = (vec3 as any)(g.x.sub(0.5).mul(0.55).add(broad.x.sub(0.5).mul(0.4)), 0, g.y.sub(0.5).mul(0.55).add(broad.y.sub(0.5).mul(0.4)));
    if (printed) {
      const at = p.xz.div(REACH * 2).add(0.5), spot = (vec2 as any)(at.x, at.y), look = texture(this.look.texture, spot) as any, form = texture(this.form.texture, spot) as any;
      // Decay and splitting never leave a perfect film: here and there it has flaked away.
      const flake = smoothstep(0.3, 0.46, broad.a.mul(0.45).add(g.a.mul(0.65))), film = look.a.clamp(0, 1).mul(mix(float(0.42), float(1), flake)).mul(flat).toVar();
      const shade = luminance(look.rgb.div(look.a.max(0.05))).pow(0.6), slope = form.xy.div(form.a.max(0.05)).mul(2).sub(1).mul(film);
      const carbon = mix(this.tone[0], this.tone[1], smoothstep(this.low, this.high, shade));
      // A halo stained by the fluids of decay, seen around many Burgess Shale fossils.
      const halo = (texture(this.look.texture, spot, float(5.5)) as any).a.clamp(0, 1).mul(flat).mul(R.halo ?? 0.42);
      tint = mix(tint.mul(halo.oneMinus()), carbon, film.mul(0.93)); rough = mix(rough, float(0.36).add(g.a.mul(0.2)), film); metal = film.mul(R.shine);
      bump = bump.mul(film.mul(0.55).oneMinus()).add((vec3 as any)(slope.x, 0, slope.y.negate()).mul(this.relief));
    }
    m.colorNode = vec4(tint, 1); m.roughnessNode = rough; m.metalnessNode = metal;
    m.normalNode = transformNormalToView(n.add(bump.mul(flat)).add((vec3 as any)(0, wall.y.sub(0.5).mul(1.6), 0).mul(flat.oneMinus())).normalize()); return m;
  }

  /** The broken outline of a slab: straight runs with small bites, the way shale breaks. */
  private outline(seed: number, r: number, wide = 1.12): THREE.Shape {
    const rand = rng(seed), n = 9 + Math.floor(rand() * 4), corner: [number, number][] = []; for (let i = 0; i < n; i++) { const a = ((i + (rand() - 0.5) * 0.6) / n) * Math.PI * 2, d = r * (0.86 + rand() * 0.24); corner.push([Math.cos(a) * d * wide, Math.sin(a) * d * 0.94]); }
    const s = new THREE.Shape(); corner.forEach((c, i) => { const e = corner[(i + 1) % n], steps = 9; for (let j = 0; j < steps; j++) { const t = j / steps, w = j ? (rand() - 0.5) * r * 0.035 : 0, x = lerp(c[0], e[0], t) + w, y = lerp(c[1], e[1], t) + w * (rand() - 0.5) * 2; if (i + j === 0) s.moveTo(x, y); else s.lineTo(x, y); } }); s.closePath(); return s;
  }
  /** One side of a slab that broke in two along `at`: 1 for the right-hand piece, -1 for the left. The break is ragged, and the same on both. */
  private broken(s: THREE.Shape, at: number, side: 1 | -1): THREE.Shape {
    const jag = (y: number) => at + (fbm(y * 0.9 + 40, 3, 4, 21) - 0.5) * 1.1 + 0.05 * Math.sin(y * 7), gap = 0.012 * side, over = (p: THREE.Vector2) => (p.x - jag(p.y)) * side, raw = s.getPoints(), out: THREE.Vector2[] = [];
    raw.forEach((p, i) => { const q = raw[(i + 1) % raw.length], a = over(p), b = over(q); if (a >= 0) out.push(p); if (a >= 0 === b >= 0) return; const cut = p.clone().lerp(q, a / (a - b)); cut.x = jag(cut.y) + gap; out.push(cut); if (a < 0) return; const end = (() => { for (let j = 1; j < raw.length; j++) { const m = raw[(i + j) % raw.length], n = raw[(i + j + 1) % raw.length], c = over(m), d = over(n); if (c < 0 && d >= 0) return m.clone().lerp(n, c / (c - d)).y; } return cut.y; })(); for (let k = 1; k < 60; k++) { const y = lerp(cut.y, end, k / 60); out.push(new THREE.Vector2(jag(y) + gap, y)); } });
    return new THREE.Shape(out);
  }
  private plate(seed: number, r: number, thick: number, side: 0 | 1 | -1 = 0): THREE.BufferGeometry { const whole = this.outline(seed, r); return new THREE.ExtrudeGeometry(side ? this.broken(whole, this.rock.join!, side) : whole, { depth: thick, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 1 }).rotateX(-Math.PI / 2); }

  private build(): void {
    const s = this.scene, high = this.quality === 'high', grain = shaleTexture(high ? 512 : 256), rock = this.shale(grain, false), printed = this.shale(grain, true), rand = rng(77);
    const add = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, y: number) => { const mesh = new THREE.Mesh(g, m); mesh.position.y = y; mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh; };
    // The lower half: thin sheets that step back towards the top. Its top face is at y = 0 and carries the fossil.
    const base = new THREE.Group(), half = this.rock.join === undefined ? 0 : -1; s.add(base); let y = 0;
    if (half) { let low = 0; for (let i = 0; i < 6; i++) { const h = [0.16, 0.1, 0.24, 0.14, 0.34, 0.3][i], g = this.plate(200 + i * 7, 6.15 + i * 0.17, h, 1); low -= h + 0.02; if (i === 0) { g.translate(0, low, 0); add(this.mate, g, printed, 0); } else add(this.mate, g, rock, low); } s.add(this.mate); }
    for (let i = 0; i < 6; i++) { const h = [0.16, 0.1, 0.24, 0.14, 0.34, 0.3][i], g = this.plate(200 + i * 7, 6.15 + i * 0.17, h, half); if (i === 0) { g.translate(0, -h - 0.02, 0); add(base, g, printed, 0); y = -h - 0.02; } else { y -= h + 0.02; add(base, g, rock, y); } }
    // The upper half holds the matching print. It hinges on its far edge and comes to rest leaning back.
    this.lid.position.set(0, 0.02, -5.6); const upper = new THREE.Group(); upper.position.z = 5.6; this.lid.add(upper); s.add(this.lid); let top = 0;
    for (let i = 0; i < 3; i++) { const h = [0.14, 0.2, 0.12][i], g = this.plate(i ? 230 + i * 5 : 200, 6.15 - i * 0.5, h, half); if (i === 0) { g.translate(0, 0.02, 0); add(upper, g, printed, 0); top = h + 0.03; } else { add(upper, g, rock, top); top += h + 0.02; } }
    this.bar.position.set(this.rock.join === undefined ? -2.6 : 0, 0.03, 4.75); this.bar.rotation.y = 0.06; s.add(this.bar);

    // The quarry floor: broken shale on a ledge, then the drop to the valley.
    const floor = -1.45, ledge = (x: number, z: number) => floor + (fbm(x / 9 + 50, z / 9 + 50, 4, 5) - 0.5) * 1.6 * smooth(4, 14, Math.hypot(x, z)) + 0.25 * (fbm(x + 90, z + 90, 2, 6) - 0.5) - smooth(-13, -30, z + 3 * Math.sin(x / 11)) * 26 - smooth(40, 90, Math.abs(x)) * 20 + smooth(26, 60, z) * 12;
    const N = high ? 150 : 90, g = new THREE.PlaneGeometry(150, 110, N, N).rotateX(-Math.PI / 2).translate(0, 0, 10), q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, ledge(q.getX(i), q.getZ(i))); g.computeVertexNormals();
    const scree = new THREE.MeshStandardNodeMaterial({ roughness: 0.95 }), P = positionWorld as any, c = texture(grain, P.xz.div(7)) as any, d = texture(grain, P.xz.div(2.3)) as any;
    scree.colorNode = vec4(mix(vec3(...this.rock.floor[0]), vec3(...this.rock.floor[1]), c.a.mul(0.6).add(d.a.mul(0.45)).clamp(0, 1)), 1); scree.normalNode = transformNormalToView((normalLocal as any).add((vec3 as any)(c.x.sub(0.5).add(d.x.sub(0.5)), 0, c.y.sub(0.5).add(d.y.sub(0.5))).mul(1.5)).normalize());
    add(s, g, scree, 0).castShadow = false;
    const m = new THREE.Matrix4(), e = new THREE.Euler(), t = new THREE.Quaternion(), v = new THREE.Vector3(), w = new THREE.Vector3();
    for (let kind = 0; kind < 4; kind++) {
      const count = high ? 230 : 110, chips = new THREE.InstancedMesh(this.plate(300 + kind, 1, 0.12 + kind * 0.05), rock, count); chips.castShadow = chips.receiveShadow = true; chips.frustumCulled = false;
      for (let i = 0; i < count; i++) { const a = rand() * 6.28, r = 6.4 + rand() ** 1.6 * 34, x = Math.cos(a) * r, z = Math.sin(a) * r + 1, big = (0.18 + rand() ** 3 * 1.5) * (r < 9 ? 0.55 : 1); chips.setMatrixAt(i, m.compose(v.set(x, ledge(x, z) + big * 0.08, z), t.setFromEuler(e.set((rand() - 0.5) * 0.7, rand() * 6.28, (rand() - 0.5) * 0.7)), w.set(big, 0.5 + big * 0.7, big * (0.6 + rand() * 0.4)))); }
      s.add(chips);
    }
    // Two blocks that the open half leans on.
    for (const [x, z, k, r] of [[-3.4, -9.6, 1.9, 0.3], [3, -9.9, 2.2, -0.4]]) for (let i = 0; i < 4; i++) { const b = add(s, this.plate(400 + i + x, k - i * 0.12, 0.42), rock, floor - 0.1 + i * 0.44); b.position.x = x; b.position.z = z; b.rotation.y = r + i * 0.1; }
    this.mountains(high); this.light(high);
  }

  private mountains(high: boolean): void {
    // Ranges across the valley, as fan-shaped terrain in front of the ledge.
    const green = this.rock.hills, nr = high ? 130 : 80, na = high ? 300 : 180, pos: number[] = [], idx: number[] = [];
    const ridge = (x: number, z: number, o: number) => { let v = 0, a = 0.5, f = 1, last = 1; for (let i = 0; i < o; i++) { const n = 1 - Math.abs(fbm(x * f + 31 * i + 80, z * f + 17 * i + 80, 1, 9 + i) * 2 - 1); v += n * n * a * last; last = n; a *= 0.5; f *= 2.1; } return v; };
    for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) {
      const r = lerp(240, 3400, (i / nr) ** 1.5), a = lerp(-1.25, 1.25, j / na), x = Math.sin(a) * r, z = -Math.cos(a) * r, up = smooth(500, 1500, r) * lerp(0.75, 1.12, fbm(a * 2.4 + 9, r / 1400 + 5, 2, 3));
      pos.push(x, -330 + ridge(x / 780, z / 780, green ? 4 : high ? 7 : 6) * (green ? 430 * (this.rock.rise ?? 1) : 760) * up + smooth(700, 240, r) * 120, z);
    }
    for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + 1, c = a + na + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.95 }), p = positionWorld as any, n = normalWorldGeometry as any, rough = mx_fractal_noise_float(p.div(55), 3) as any;
    const beds = tri(p.y.div(46).add(p.x.div(260)).add(rough.mul(0.5))), rock = mix(vec3(0.062, 0.06, 0.064), vec3(0.17, 0.158, 0.146), beds.mul(0.45).add(rough.mul(0.35)).clamp(0, 1));
    // Late summer, when Walcott came: snow only on the high ledges, bare rock below it, and forest at the foot.
    const snow = smoothstep(0.66, 0.84, n.y.add(rough.mul(0.22)).add(p.y.div(2400))).mul(smoothstep(150, 420, p.y.add(rough.mul(110)))), trees = smoothstep(130, -40, p.y.add(rough.mul(110))).mul(smoothstep(0.45, 0.7, n.y));
    m.colorNode = vec4(mix(mix(rock, vec3(0.022, 0.04, 0.026), trees), vec3(0.8, 0.85, 0.92), snow), 1); if (green) m.colorNode = vec4(mix(mix(vec3(0.035, 0.075, 0.026), vec3(0.12, 0.17, 0.055), smoothstep(-0.3, 0.6, rough)), vec3(0.3, 0.2, 0.11), smoothstep(0.62, 0.35, n.y.add(rough.mul(0.25))).mul(0.6)), 1); if (this.rock.dry) { const bed = tri(p.y.div(17).add(rough.mul(0.35))); m.colorNode = vec4(mix(mix(vec3(0.2, 0.125, 0.07), vec3(0.36, 0.25, 0.145), bed), vec3(0.42, 0.31, 0.19), smoothstep(0.72, 0.95, n.y).mul(0.8)), 1); } const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; this.scene.add(mesh);
  }

  private light(high: boolean): void {
    const s = this.scene, y = (normalWorldGeometry as any).y, dir = normalWorldGeometry as any;
    const air = (h: any) => mix(mix(vec3(0.62, 0.66, 0.68), vec3(0.24, 0.42, 0.66), smoothstep(0, 0.32, h)), vec3(0.09, 0.18, 0.36), smoothstep(0.25, 0.95, h));
    const cloud = smoothstep(0.02, 0.55, (mx_fractal_noise_float((vec3 as any)(dir.x.div(y.max(0.04).add(0.12)).mul(0.9), dir.z.div(y.max(0.04).add(0.12)).mul(1.6), 3), high ? 5 : 3) as any).add(0.06)).mul(smoothstep(0.02, 0.2, y));
    s.backgroundNode = vec4(mix(air(y.max(0)), vec3(0.95, 0.93, 0.9), cloud.mul(0.8)), 1);
    const dist = (positionWorld as any).sub(cameraPosition).length(); s.fogNode = fog(vec3(0.4, 0.5, 0.6), float(1).sub(exp(dist.mul(-0.00019))));
    const heaven = new THREE.Scene(), dome = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide }), up = y.negate(); dome.colorNode = vec4(mix(vec3(0.09, 0.085, 0.08), air(up.max(0)).mul(1.25), smoothstep(-0.05, 0.05, up)), 1); heaven.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), dome));
    s.environment = new THREE.PMREMGenerator(this.renderer).fromScene(heaven, 0.02).texture; const strong = this.rock === SHALE || this.rock.dark ? 1.4 : 1; s.environmentIntensity = 0.5 * strong; // dark shale needs more light, for the film on it to be read
    // Late sun, low across the slab, so that it rakes over the relief and glints off the film.
    const sun = new THREE.DirectionalLight(0xffeacb, 5.2 * strong); sun.position.set(-34, 19, 3); sun.castShadow = true; sun.shadow.mapSize.setScalar(high ? 2048 : 1024); sun.shadow.radius = 3; sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0004; const c = sun.shadow.camera; c.left = c.bottom = -17; c.right = c.top = 17; c.near = 5; c.far = 80; s.add(sun);
    // Light thrown back by the sunlit ledge, so that the half in the shade can be read.
    const back = new THREE.DirectionalLight(this.rock.warm ? 0xffd9ae : 0xffe6cc, 1.5 * strong * (this.rock.warm ?? 1)); back.position.set(5, 5, 20); s.add(back);
  }

  private place(dt: number): void {
    const t = this.time, crane = smooth(2.6, 8.5, t), w = innerWidth, h = innerHeight, wide = w > h, cam = this.camera;
    // It cracks loose with a jolt, then swings open.
    this.open = Math.max(this.open, 0.012 * smooth(1.7, 1.8, t) + 0.988 * smooth(2.2, 5.6, t)); this.lid.rotation.x = -this.open * lerp(2.02, 3.0, this.lit);
    cam.aspect = w / h; const room = wide ? Math.min(1, ((w * 0.56) / h) * 0.95) : Math.min(1, w / (h * 0.44)) * 0.44, near = (6.7 * this.zoom) / (Math.tan((cam.fov * Math.PI) / 360) * room);
    const pitch = lerp(0.13, this.pitch, crane), yaw = lerp(0.5, this.yaw, crane), d = lerp(near * (wide ? 0.85 : 0.7), near, crane), mid = lerp(3.2, 0, crane);
    cam.position.set(Math.sin(yaw) * Math.cos(pitch) * d, mid + Math.sin(pitch) * d, Math.cos(yaw) * Math.cos(pitch) * d); cam.lookAt(0, mid + lerp(0.9, 0, crane), lerp(-3, -0.3, crane));
    const shift = smooth(5, 8, t); cam.setViewOffset(w, h, wide ? w * 0.2 * shift : 0, wide ? 0 : h * 0.26 * shift, w, h);
    if (this.rock.join !== undefined) { const u = smooth(10.6, 14.1, t), far = 1 - u; this.mate.visible = t > 10.4; this.mate.position.set(far * 11, 0.02 + Math.sin(Math.min(1, u * 1.02) * Math.PI) * 1.5 + far * 1.2, far * 4); this.mate.rotation.set(far * 0.25, -far * 0.7, -far * 0.3); }
    if (this.known) {
      this.lit = damp(this.lit, this.real ? 1 : 0, 2.2, dt); const l = this.lit; this.known.group.visible = l > 0.01; this.spin += dt * 0.42 * l; this.bare = this.whole ? damp(this.bare, 0, 3, dt) : Math.min(1, this.bare + dt * 0.42);
      if (l > 0.01) { const up = (this.lean ? 4.7 : 3.4) * l; this.known.group.position.y = up; this.known.group.rotation.x = this.lean; this.known.set({ x: 0, y: 0, z: 0 }, (this.rock.span?.[this.who] ?? 8.6) * smooth(0, 0.35, l), Math.PI / 2 + (this.rock.sways ? 0.8 * Math.sin(this.spin) : this.spin), smooth(0, 1, this.bare)); const p2 = lerp(this.pitch, clamp(this.pitch - 0.82, 0.05, 1.2), l), D = near * 0.92; cam.position.lerp(new THREE.Vector3(Math.sin(this.yaw) * Math.cos(p2) * D, up + Math.sin(p2) * D, Math.cos(this.yaw) * Math.cos(p2) * D), l); cam.lookAt(0, lerp(0, up - 0.1, l), -0.3 * (1 - l)); }
    }
    if (this.view) { this.view.focus.value = damp(this.view.focus.value, d * 0.98, 6, dt); this.view.scale.value = lerp(2.4, 1.2, crane); }
  }
  render(dt: number): void { this.time += dt; this.place(dt); this.view?.render(); }
  /** True once, at the moment the rock cracks. */
  get cracking(): boolean { return this.time > 1.7 && this.time < 1.85; }
}
