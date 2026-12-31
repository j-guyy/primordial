import * as THREE from 'three/webgpu';
import { abs, attribute, cameraPosition, cameraViewMatrix, cos, dot, exp, float, fract, hash, instanceIndex, instancedDynamicBufferAttribute, length, max, mix, normalGeometry, normalize, positionGeometry, positionWorld, pow, reflect, screenUV, sin, smoothstep, texture, time, uniform, uniformArray, uv, vec3, vec4 } from 'three/tsl';
import { View, type Quality } from '../core/view.ts';
import { clamp, damp, fbm, lerp, noise2, rng, smooth } from '../core/noise.ts';
import { CHAINS, FirstCells, MOUTH, rock, ROOMS, type Cell } from '../game/first-cells.ts';
import { softNoise } from './globe.ts';

const CELLS = 24, BITS = 44, SEEPS = 5, GERMS = 8, LINKS = 26;
const dynamic = (n: number, k: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
const still = (mesh: THREE.InstancedMesh) => { const o = new THREE.Matrix4(); for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, o); mesh.frustumCulled = false; return mesh; };

/** Draws the first-cells level: the pores of a vent, and what lives and drifts in them. All of it lies close to one plane, seen from the front. */
export class CellView {
  /** Works out the shape of the rock a little at a time, so that the film before it does not stutter. */
  static async make(renderer: THREE.WebGPURenderer, quality: Quality): Promise<CellView> {
    const w = 120, h = 290, step = quality === 'high' ? 0.42 : 0.62, nx = Math.round(w / step), ny = Math.round(h / step), g = new THREE.PlaneGeometry(w, h, nx, ny).translate(6, 108, 0), p = g.attributes.position as THREE.BufferAttribute, deep = new Float32Array(p.count); let since = performance.now();
    for (let i = 0; i < p.count; i++) {
      if (i % 64 === 0 && performance.now() - since > 5) { await new Promise((r) => setTimeout(r, 8)); since = performance.now(); }
      const x = p.getX(i), y = p.getY(i), d = rock(x, y), up = smooth(-3.2, 2.6, d), foam = 1 - Math.abs(2 * fbm(x * 0.16 + 60, y * 0.16 + 60, 4, 31) - 1), lump = fbm(x * 0.5 + 70, y * 0.5 + 70, 3, 44), away = smooth(MOUTH - 30, MOUTH + 6, y) * smooth(0, 6, -d);
      p.setZ(i, -13 + 18 * up ** 1.15 + (foam - 0.6) * 4 * (0.35 + up) + (lump - 0.5) * 3.2 - away * 60 - smooth(4, 26, d) * 3 * noise2(x * 0.09 + 50, y * 0.09 + 50, 3)); deep[i] = d;
    }
    g.computeVertexNormals(); g.setAttribute('deep', new THREE.BufferAttribute(deep, 1)); return new CellView(renderer, quality, g);
  }
  private scene = new THREE.Scene(); private camera = new THREE.PerspectiveCamera(34, 1, 0.5, 260); private view: View; private eye = new THREE.Vector3(0, 0, 40); private wide = 34; private lamp = new THREE.PointLight(0xffd9a8, 620, 60, 1.6); private pulse = 0;
  private skin = dynamic(CELLS, 4); private shape = dynamic(CELLS, 4); private look = dynamic(CELLS, 4); private bit = dynamic(BITS, 4); private hue = dynamic(BITS, 4); private link = dynamic(CELLS * LINKS, 4); private germ = dynamic(GERMS, 4); private germHue = dynamic(GERMS, 2); private seeps = uniformArray(Array.from({ length: SEEPS }, () => new THREE.Vector4(0, -999, 0, 0))); private lean = uniformArray(Array.from({ length: SEEPS }, () => new THREE.Vector4())); private open = uniform(0); private needle: THREE.Mesh; private halo: THREE.Mesh; private aimed = 0; private lit = uniform(0);

  private constructor(private renderer: THREE.WebGPURenderer, quality: Quality, shape: THREE.BufferGeometry) {
    const s = this.scene, high = quality === 'high'; s.backgroundNode = vec4(mix(vec3(0.004, 0.022, 0.03), vec3(0.014, 0.07, 0.075), smoothstep(1, 0, screenUV.y)).mul(this.open.mul(1.6).add(0.4)), 1);
    s.add(new THREE.HemisphereLight(0x8fc8c0, 0x3a2412, 0.75), this.lamp); const key = new THREE.DirectionalLight(0xbfe6e0, 1.1); key.position.set(-14, 26, 20); s.add(key);
    s.add(this.rock = this.walls(shape), this.stream(high ? 420 : 200), this.plumes(high ? 260 : 130), this.motes(high ? 1500 : 600)); this.membranes(high); this.food(); s.add(this.chains(), this.germs()); this.needle = this.arrow(); s.add(this.needle); { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }); m.colorNode = vec4(vec3(1, 0.62, 0.26).mul(pow(smoothstep(1, 0, length(uv().sub(0.5)).mul(2)), 1.8)).mul(0.34), 1); this.halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); this.halo.renderOrder = 1; s.add(this.halo); } this.view = new View(renderer, s, this.camera, quality);
  }

  /** The mineral of the chimney: a relief that comes towards the eye where there is rock, and falls away where there is water. */
  private walls(g: THREE.BufferGeometry): THREE.Mesh {
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.62, metalness: 0 }), q = positionWorld as any, n1 = texture(softNoise(), q.xy.mul(0.021)) as any, side = (pow as any)(abs(normalGeometry), 3) as any, part = side.div(side.x.add(side.y).add(side.z)), three = (f: number): any => texture(softNoise(), q.xy.mul(f)).mul(part.z).add(texture(softNoise(), q.yz.mul(f)).mul(part.x)).add(texture(softNoise(), q.zx.mul(f)).mul(part.y)), n2 = three(0.083).toVar(), n3 = three(0.31).toVar();
    // The pattern comes from three sides, so that it does not smear on steep rock.
    // Black iron sulphide, green rust and pale carbonate, with crystals of fool's gold.
    const height = smoothstep(-15, 4, q.z), dark = vec3(0.035, 0.04, 0.038), green = vec3(0.028, 0.085, 0.072), pale = vec3(0.135, 0.125, 0.1), rust = vec3(0.105, 0.05, 0.028), vein = smoothstep(0.52, 0.66, n1.r.mul(0.5).add(n2.g.mul(0.5))), gold = smoothstep(0.69, 0.74, n3.r).mul(smoothstep(0.45, 0.6, n2.r));
    const base = mix(mix(dark, green, smoothstep(0.38, 0.62, n1.g)), pale, vein.mul(smoothstep(0.15, 0.75, height))).toVar(), stained = mix(base, rust, smoothstep(0.55, 0.7, n2.g).mul(0.55)); m.colorNode = vec4(mix(stained, vec3(0.75, 0.52, 0.2), gold).mul(n3.g.mul(0.6).add(0.6)).mul(height.mul(0.86).add(0.14)).mul(smoothstep(9, 0.5, attribute('deep', 'float')).mul(0.8).add(0.2)), 1);
    m.roughnessNode = mix(float(0.7), float(0.2), gold); m.metalnessNode = gold.mul(0.9); m.normalNode = (cameraViewMatrix as any).mul(vec4(normalize(normalGeometry.add(vec3(n2.b.sub(0.5).add(n3.b.sub(0.5)).mul(-1), n2.a.sub(0.5).add(n3.a.sub(0.5)).mul(-1), 0) as any)), 0)).xyz.normalize();
    // Where hydrogen seeps in, the rock itself glows.
    let glow: any = float(0); for (let i = 0; i < SEEPS; i++) { const e = this.seeps.element(i) as any; glow = glow.add(exp(length(q.xy.sub(e.xy)).mul(-0.42)).mul(e.z)); } m.emissiveNode = vec3(1, 0.42, 0.12).mul(glow).mul(n2.r.mul(1.2).add(0.1)).mul(sin(time.mul(1.7)).mul(0.25).add(1.7));
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh;
  }

  /** The skins of all the bubbles and cells: one ball each, drawn out along its length and bent like a thread. */
  private membranes(high: boolean): void {
    const a = instancedDynamicBufferAttribute(this.skin) as any, b = instancedDynamicBufferAttribute(this.shape) as any, c = instancedDynamicBufferAttribute(this.look) as any; // place + radius; turn, length, sway, time; warmth, firm, ill, shown
    const u = positionGeometry as any, L = b.y, thin = float(1).sub(L.mul(0.42).min(0.5)), wob = sin(u.y.mul(3).add(u.x.mul(2)).add(b.w.mul(1.7))).mul(0.05).add(sin(u.z.mul(4).add(b.w.mul(2.3))).mul(0.035)).mul(c.y.oneMinus()).add(1);
    // A thread bulges a little here and there, as fed bubbles do.
    const bead = sin(u.x.mul(L).mul(5.5).add(b.w.mul(0.8))).mul(0.12).mul(L.min(1)).mul(c.y.oneMinus()).add(1), along = u.x.mul(L.mul(2.1).add(1)), bent = sin(u.x.mul(2.6).add(b.w.mul(1.3))).mul(L).mul(b.z), lx = along.mul(wob), ly = u.y.mul(thin).mul(wob).mul(bead).add(bent), lz = u.z.mul(thin).mul(wob).mul(bead), cs = cos(b.x), sn = sin(b.x);
    const place = vec3(lx.mul(cs).sub(ly.mul(sn)), lx.mul(sn).add(ly.mul(cs)), lz).mul(a.w).add(vec3(a.xy, a.z)), nl = normalize(vec3(u.x.div(L.mul(2.1).add(1)), u.y.div(thin), u.z.div(thin))), n = vec3(nl.x.mul(cs).sub(nl.y.mul(sn)), nl.x.mul(sn).add(nl.y.mul(cs)), nl.z);
    const wn = normalize((n as any).toVarying('v_skin')), P = positionWorld as any, d = normalize(P.sub(cameraPosition)), face = max(dot(wn, d.negate()), 0), rim = pow(float(1).sub(face), 2.4), warm = (c.x as any).toVarying('v_warm'), firm = (c.y as any).toVarying('v_firm'), ill = (c.z as any).toVarying('v_ill'), shown = (c.w as any).toVarying('v_shown'), r = reflect(d, wn);
    const film = vec3(sin(face.mul(9).add(0.5)), sin(face.mul(9).add(2.4)), sin(face.mul(9).add(4.4))).mul(0.5).add(0.5), cool = vec3(0.32, 0.72, 0.78), gold = vec3(1, 0.7, 0.34), alive = vec3(0.45, 0.95, 0.62), tone = mix(mix(cool, gold, warm), mix(alive, vec3(1, 0.82, 0.4), warm), firm), sick = mix(tone, vec3(1, 0.25, 0.18), ill);
    const shine = pow(max(dot(r, normalize(vec3(-0.45, 0.75, 0.6))), 0), 60).mul(1.5).add(pow(max(dot(r, normalize(vec3(0.6, -0.4, 0.7))), 0), 24).mul(0.22)), noise = texture(softNoise(), u.xy.mul(0.35).add(b.z)).g, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    m.positionNode = place; m.colorNode = vec4(sick.mul(rim.mul(1.9).add(0.2).add(warm.mul(0.16))).add(film.mul(rim).mul(0.22)).add(shine).add(sick.mul(noise.mul(0.22)).mul(firm.mul(1.2).add(0.4))), 1); m.opacityNode = rim.mul(0.9).add(0.2).add(firm.mul(0.12)).add(shine).min(1).mul(shown);
    const mesh = still(new THREE.InstancedMesh(new THREE.SphereGeometry(1, high ? 56 : 36, high ? 32 : 20).rotateZ(Math.PI / 2), m, CELLS)); mesh.renderOrder = 4; this.scene.add(mesh);
  }

  /** Drops of fat, and the coloured chains. */
  private food(): void {
    const a = instancedDynamicBufferAttribute(this.bit) as any, h = instancedDynamicBufferAttribute(this.hue) as any, u = positionGeometry as any, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), n = (normalGeometry as any).toVarying('v_drop'), P = positionWorld as any, d = normalize(P.sub(cameraPosition)), rim = pow(float(1).sub(max(dot(normalize(n), d.negate()), 0)), 1.6), shine = pow(max(dot(reflect(d, normalize(n)), normalize(vec3(-0.45, 0.75, 0.6))), 0), 30);
    m.positionNode = u.mul(a.w).mul(sin(time.mul(2).add(h.w.mul(20))).mul(0.06).add(1)).add(a.xyz); m.colorNode = vec4(vec3(1, 0.62, 0.16).mul(rim.mul(0.9).add(0.42)).add(shine.mul(1.4)), 1); m.opacityNode = rim.mul(0.4).add(0.6);
    const drops = still(new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), m, BITS)); drops.renderOrder = 3; this.scene.add(drops);
  }
  /** Links of the chains, free or inside a cell: small beads in four colours. */
  private chains(): THREE.InstancedMesh {
    const a = instancedDynamicBufferAttribute(this.link) as any, kind = fract(hash(instanceIndex).mul(7.3)), tone = mix(mix(vec3(1, 0.3, 0.38), vec3(0.32, 0.66, 1), smoothstep(0.24, 0.26, kind)), mix(vec3(1, 0.85, 0.3), vec3(0.5, 1, 0.5), smoothstep(0.74, 0.76, kind)), smoothstep(0.49, 0.51, kind)), n = (normalGeometry as any).toVarying('v_link'), m = new THREE.MeshBasicNodeMaterial();
    m.positionNode = (positionGeometry as any).mul(a.w).add(a.xyz); m.colorNode = vec4((tone as any).toVarying('v_tone').mul(max(dot(normalize(n), normalize(vec3(-0.4, 0.7, 0.6))), 0).mul(0.9).add(0.5)), 1); return still(new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), m, CELLS * LINKS));
  }
  private germs(): THREE.InstancedMesh {
    // A ball with twenty short spikes. Nobody knows what the first viruses looked like.
    const g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position as THREE.BufferAttribute, v = new THREE.Vector3(), axes: THREE.Vector3[] = []; for (let i = 0; i < 20; i++) { const y = 1 - (i + 0.5) / 10, r = Math.sqrt(1 - y * y), a = i * 2.39996; axes.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r)); }
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const near = Math.max(...axes.map((x) => x.dot(v))); v.multiplyScalar(0.62 + 0.55 * smooth(0.955, 0.998, near)); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals();
    const a = instancedDynamicBufferAttribute(this.germ) as any, h = instancedDynamicBufferAttribute(this.germHue) as any, c = cos(h.y), s = sin(h.y), spin = (q: any) => vec3(q.x.mul(c).sub(q.y.mul(s)), q.x.mul(s).add(q.y.mul(c)), q.z), n = (spin(normalGeometry) as any).toVarying('v_germ'), kind = (h.x as any).toVarying('v_kind'), tone = mix(vec3(0.95, 0.16, 0.3), vec3(0.62, 0.24, 1), kind), m = new THREE.MeshBasicNodeMaterial();
    m.positionNode = spin(positionGeometry).mul(a.w).add(a.xyz); const N: any = normalize(n); m.colorNode = vec4(tone.mul(max(dot(N, normalize(vec3(-0.4, 0.7, 0.6))), 0).mul(1.1).add(0.2)).add(tone.mul(pow(float(1).sub(abs(N.z)), 2)).mul(0.7)), 1); return still(new THREE.InstancedMesh(g, m, GERMS));
  }

  /** Streaks that run with the fast water. */
  private stream(count: number): THREE.InstancedMesh {
    const list = ROOMS.flatMap((r) => r.streams), rand = rng(8), from = new Float32Array(count * 4), way = new Float32Array(count * 4); for (let i = 0; i < count; i++) { const s = list[i % list.length], l = Math.hypot(s.tx - s.x, s.ty - s.y), ux = (s.tx - s.x) / l, uy = (s.ty - s.y) / l, k = (rand() + rand() - 1) * s.w * 0.95; from.set([s.x - uy * k - ux * 3, s.y + ux * k - uy * 3, -6 + rand() * 9, rand()], i * 4); way.set([ux, uy, l + 6, 0.6 + 0.6 * rand()], i * 4); }
    const a = instancedDynamicBufferAttribute(new THREE.InstancedBufferAttribute(from, 4)) as any, w = instancedDynamicBufferAttribute(new THREE.InstancedBufferAttribute(way, 4)) as any, part = fract(time.mul(w.w).mul(0.42).add(a.w)), u = positionGeometry as any, lx = u.x.mul(3.4), ly = u.y.mul(0.13).add(sin(part.mul(9).add(a.w.mul(30))).mul(0.35)), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    m.positionNode = vec3(a.x.add(w.x.mul(part.mul(w.z).add(lx))).sub(w.y.mul(ly)), a.y.add(w.y.mul(part.mul(w.z).add(lx))).add(w.x.mul(ly)), a.z); const fade = (smoothstep(0, 0.16, part).mul(smoothstep(1, 0.84, part)) as any).toVarying('v_fade'); m.colorNode = vec4(mix(vec3(0.4, 0.85, 0.9), vec3(1, 0.8, 0.4), this.lit).mul(fade).mul(smoothstep(0, 0.5, uv().x).mul(smoothstep(1, 0.6, uv().x))).mul(smoothstep(0, 0.5, uv().y).mul(smoothstep(1, 0.5, uv().y))).mul(this.lit.mul(0.9).add(0.42)), 1);
    const mesh = still(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m, count)); mesh.renderOrder = 2; return mesh;
  }
  /** Hydrogen, as beads of light that rise out of the rock. */
  private plumes(count: number): THREE.InstancedMesh {
    const id = instanceIndex.toFloat(), which = (instanceIndex as any).mod(SEEPS), e = (this.seeps as any).element(which), l = (this.lean as any).element(which), k = hash(id), k2 = hash(id.add(500)), part = fract(time.mul(k.mul(0.12).add(0.13)).add(k2)), side = k2.sub(0.5).mul(part.mul(7).add(1.6)), far = part.mul(7.5), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), size = k.mul(0.26).add(0.13).mul(smoothstep(0, 0.1, part)).mul(smoothstep(1, 0.6, part)).mul(e.z.mul(0.9).add(0.1));
    m.positionNode = (positionGeometry as any).mul(size).add(vec3(e.x.add(l.x.mul(far)).sub(l.y.mul(side)).add(sin(part.mul(8).add(k.mul(20))).mul(0.3)), e.y.add(l.y.mul(far)).add(l.x.mul(side)), k.mul(5).sub(2.5))); const r = length(uv().sub(0.5)).mul(2); m.colorNode = vec4(vec3(1, 0.66, 0.28).mul(smoothstep(1, 0.1, r)).mul(1.5), 1);
    const mesh = still(new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), m, count)); mesh.renderOrder = 2; return mesh;
  }
  private motes(count: number): THREE.InstancedMesh {
    const id = instanceIndex.toFloat(), a = hash(id), b = hash(id.add(3000)), c = hash(id.add(7000)), span = vec3(74, 60, 26), mid = this.middle, p = vec3(a, b, c).mul(span).add(vec3(sin(time.mul(0.3).add(a.mul(40))), time.mul(0.35).add(cos(time.mul(0.2).add(b.mul(40)))), 0)), wrap = p.sub(vec3(mid, 0)).div(span), at = fract(wrap).sub(0.5).mul(span).add(vec3(mid, -1)), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    m.positionNode = (positionGeometry as any).mul(c.mul(0.055).add(0.025)).add(at); m.colorNode = vec4(vec3(0.42, 0.62, 0.58).mul(smoothstep(1, 0, length(uv().sub(0.5)).mul(2))).mul(0.5), 1); const mesh = still(new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), m, count)); mesh.renderOrder = 5; return mesh;
  }
  private middle: any = uniform(new THREE.Vector2());
  /** Points from the player to the next thing to go to, while that is out of the picture. */
  private arrow(): THREE.Mesh {
    const s = new THREE.Shape(); s.moveTo(1.5, 0); s.lineTo(-0.5, 0.95); s.lineTo(-0.05, 0); s.lineTo(-0.5, -0.95); s.closePath(); const m = new THREE.MeshBasicNodeMaterial({ color: 0xffd58c, transparent: true, depthTest: false }), mesh = new THREE.Mesh(new THREE.ShapeGeometry(s), m); mesh.renderOrder = 9; return mesh;
  }

  /** Copies the state of the level into the picture. */
  update(dt: number, g: FirstCells, steer: { x: number; y: number }): void {
    const m = g.me, S = this.skin.array as Float32Array, F = this.shape.array as Float32Array, C = this.look.array as Float32Array, K = this.link.array as Float32Array, all: (Cell | null)[] = [m, ...g.cells]; let links = 0; const link = (x: number, y: number, z: number, r: number) => { if (links < CELLS * LINKS) K.set([x, y, z, r], links++ * 4); };
    for (let i = 0; i < CELLS; i++) {
      const c = all[i]; if (!c) { C[i * 4 + 3] = 0; S.set([0, -999, 0, 0], i * 4); continue; } const me = c === m, pop = c.gone ? 1 + c.gone * 0.5 : lerp(0.75, 1, smooth(0, 0.7, c.born)), z = me ? 0.4 : (c.id % 5 - 2) * 0.5, t = g.time + c.id * 3.7; S.set([c.x, c.y, z, c.r * pop], i * 4); F.set([c.turn, c.long, 0.34 + (c.id % 7) * 0.02, t], i * 4); const sort = !me && g.step === 1 && m.chains >= CHAINS ? Math.sign(c.chains - m.chains) : 0; /* who can be drained, and who drains you */ C.set([me ? 1 : g.step === 1 ? sort < 0 ? 0.8 : 0 : c.mine ? 0.55 : 0, c.living ? 1 : 0, Math.max(clamp(c.ill), sort > 0 ? 0.8 : 0), (1 - clamp(c.gone)) * (me ? 1 : 0.8)], i * 4); if (c.gone) continue;
      // Its chains lie coiled inside: a loop for each of the first few, one great ring in a living cell.
      const n = Math.min(LINKS - 2, c.living ? 24 : c.chains * 4), cs = Math.cos(c.turn), sn = Math.sin(c.turn); for (let k = 0; k < n; k++) { const a = c.living ? k / n * 6.283 : k * 0.75, w = c.living ? 0.42 + 0.1 * Math.sin(a * 5 + t) : 0.2 + 0.32 * Math.abs(Math.sin(k * 1.7)), x = (Math.cos(a + t * 0.25) * w) * (1 + c.long * 1.9), y = Math.sin(a + t * 0.25) * w * 0.85 + Math.sin(x * 1.1 + t * 1.3) * c.long * 0.34; link(c.x + (x * cs - y * sn) * c.r, c.y + (x * sn + y * cs) * c.r, z + Math.sin(a * 3 + c.id) * 0.3 * c.r, c.living ? 0.13 : 0.16); }
    }
    const B = this.bit.array as Float32Array, H = this.hue.array as Float32Array; for (let i = 0; i < BITS; i++) { const b = g.bits[i]; H[i * 4 + 3] = i / BITS; if (!b || b.wait > 0 || b.kind === 'chain') { B.set([0, -999, 0, 0], i * 4); if (b && b.wait <= 0) for (let k = 0; k < 6; k++) { const u = (k - 2.5) * 0.3, y = Math.sin(k * 1.1 + g.time * 1.6 + i) * 0.2, c = Math.cos(b.turn), s = Math.sin(b.turn); link(b.x + u * c - y * s, b.y + u * s + y * c, Math.cos(k + i) * 0.2, 0.2); } } else B.set([b.x, b.y, (i % 5 - 2) * 0.4, b.size], i * 4); }
    for (let i = links; i < CELLS * LINKS; i++) K.set([0, -999, 0, 0], i * 4);
    const G = this.germ.array as Float32Array, Q = this.germHue.array as Float32Array; for (let i = 0; i < GERMS; i++) { const v = g.viruses[i]; if (!v || v.dead > 0.35) { G.set([0, -999, 0, 0], i * 4); continue; } G.set([v.x, v.y, 0.3, (g.known.has(v.tint) ? 0.55 : 0.85) * (1 - v.dead / 0.35)], i * 4); Q.set([v.tint, v.turn], i * 2); }
    for (let i = 0; i < SEEPS; i++) { const s = g.seeps[i], e = this.seeps.array![i] as THREE.Vector4, l = this.lean.array![i] as THREE.Vector4; if (s) { e.set(s.x, s.y, s.rich, 0); l.set(s.nx, s.ny, 0, 0); } else e.set(0, -999, 0, 0); }
    for (const a of [this.skin, this.shape, this.look, this.bit, this.link, this.germ, this.germHue]) a.needsUpdate = true;
    this.lit.value = damp(this.lit.value, g.step < 2 && g.task.ready ? 1 : 0, 3, dt); this.open.value = g.step === 2 ? smooth(168, MOUTH, m.y) : 0;
    // The picture shows the same height of water on any screen, and a little more to the front.
    const w = innerWidth, h = innerHeight, tall = w < h, c = this.camera; this.wide = damp(this.wide, (g.step === 2 ? 40 : 35) * this.close * (tall ? 1.22 : 1) + this.pulse, 2, dt); this.pulse = damp(this.pulse, 0, 1.5, dt); c.aspect = w / h; c.updateProjectionMatrix(); const back = this.wide / 2 / Math.tan(c.fov * Math.PI / 360), k = 1 - Math.exp(-2.6 * dt);
    this.eye.x += (m.x + steer.x * 2.5 - this.eye.x) * k; this.eye.y += (m.y + steer.y * 2.5 - this.eye.y) * k; this.eye.z = back; c.position.set(this.eye.x + Math.sin(g.time * 0.2) * 1.4, this.eye.y - 3 + Math.cos(g.time * 0.17), back); c.lookAt(this.eye.x, this.eye.y, 0); c.updateMatrixWorld(); this.middle.value.set(this.eye.x, this.eye.y); this.halo.position.set(m.x, m.y, -1); this.halo.rotation.z = m.turn; this.halo.scale.set(m.r * (3.2 + m.long * 2.6), m.r * 3.1, 1); this.lamp.position.set(m.x - 4, m.y + 5, 11); this.view.focus.value = back; this.view.scale.value = 2.6;
    const a: any = g.aim, high = this.wide / 2, dx = a ? a.x - m.x : 0, dy = a ? a.y - m.y : 0, far = Math.hypot(dx, dy), seen = !!a && Math.abs(a.x - this.eye.x) < high * c.aspect * 0.86 && Math.abs(a.y - this.eye.y) < high * 0.82, want = a && (((!seen || g.task.ready || g.free) && far > 5) || (this.fresh > 0 && far > 3)) ? 1 : 0; this.fresh -= dt; this.aimed = damp(this.aimed, want, 5, dt); this.needle.visible = this.aimed > 0.03; if (a) { const q = Math.atan2(dy, dx), r = 5.2 + m.r * m.long * 1.6 + Math.sin(g.time * 4) * 0.25; this.needle.position.set(m.x + Math.cos(q) * r, m.y + Math.sin(q) * r, 2); this.needle.rotation.z = q; } (this.needle.material as THREE.MeshBasicNodeMaterial).opacity = this.aimed * 0.9; this.needle.scale.setScalar(0.85);
  }
  private rock!: THREE.Mesh; private stage: FirstCells | null = null; private close = 1;
  /** Another time, another cell: a large one takes in a small one, which lives on inside it and divides. `t` is in seconds. */
  pair(t: number, dt: number): void {
    if (!this.stage) { const g = this.stage = new FirstCells(5); g.enter(2); g.bits = []; g.viruses = []; g.seeps = []; const kin = g.cells; g.cells = kin.slice(0, 7); g.cells.forEach((c, i) => { c.living = true; c.mine = false; c.r = i < 2 ? 1.25 : 1.3; c.born = 9; c.gone = 0; }); Object.assign(g.me, { r: 5.4, living: true, long: 0.12, turn: 0.35, born: 9, x: 6, y: MOUTH + 26 }); this.jump(g); this.fresh = 0; this.wide = 20; }
    const g = this.stage, m = g.me, [a, b, ...far] = g.cells, k = smooth(0.2, 2.7, t), two = smooth(3, 4.6, t); g.time += dt; m.turn = 0.35 + Math.sin(t * 0.5) * 0.08; m.long = 0.12 + 0.1 * Math.exp(-(((t - 1.7) / 0.7) ** 2));
    // It slides in through the skin, and is one and then two.
    const x = lerp(13.5, 2.6, k), y = lerp(4.2, 0.4, k) + Math.sin(t * 1.3) * 0.25; a.x = m.x + x; a.y = m.y + y; a.turn = 2.7 + t * 0.12; a.long = 0.3 + 0.35 * smooth(2.4, 3.2, t) * (1 - two); b.x = a.x - Math.cos(a.turn) * 2.6 * two; b.y = a.y - Math.sin(a.turn) * 2.6 * two; b.turn = a.turn; b.long = 0.3; b.gone = t < 3 ? 1 : 0;
    far.forEach((c, i) => { const w = i * 1.35 + 2.2; c.x = m.x + Math.cos(w) * (12 + i * 1.6) + t * 0.25; c.y = m.y + Math.sin(w) * (6.4 + i * 0.5); c.turn = w * 2 + t * 0.1; c.long = 0.35; });
    this.close = innerWidth < innerHeight ? 0.76 : 0.52; this.update(dt, g, { x: 0, y: 0 }); this.halo.visible = this.rock.visible = false; this.open.value = 0.55;
  }
  /** Jumps to where the player is now, for the start of a step. */
  jump(g: FirstCells): void { this.eye.x = g.me.x; this.eye.y = g.me.y; this.wide = 24; this.fresh = 12; }
  /** Time left in which the arrow shows even what is in the picture, at the start of a step. */ private fresh = 0;
  /** Steps back for a moment, when something good happens. */
  swell(): void { this.pulse = 7; }
  /** The point of the water under a point of the screen, seen from the player. */
  toward(x: number, y: number, g: FirstCells): [number, number] { const s = this.wide / innerHeight; return [this.eye.x + (x - innerWidth / 2) * s - g.me.x, this.eye.y - (y - innerHeight / 2) * s - g.me.y]; }
  async warm(g: FirstCells): Promise<void> { this.update(0.01, g, { x: 0, y: 0 }); await this.renderer.compileAsync(this.scene, this.camera); }
  render(): void { this.view.render(); }
  dispose(): void { this.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); }
}
