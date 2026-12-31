import * as THREE from 'three/webgpu';
import { cameraPosition, cameraViewMatrix, instancedBufferAttribute, normalWorldGeometry, positionWorld, smoothstep, texture, uv, vec3, vec4 } from 'three/tsl';
import { Controls } from '../core/controls.ts';
import { Sound } from '../core/audio.ts';
import { clamp } from '../core/noise.ts';
import { mudTexture } from '../world/textures.ts';

export const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
/** What a test gets to work with, and what it hands back. */
export interface Stage { renderer: THREE.WebGPURenderer; canvas: HTMLCanvasElement; controls: Controls; sound: Sound; tones: Tones; hud: Panel; finish(html: string): void }
export interface Trial { scene: THREE.Scene; camera: THREE.PerspectiveCamera; /** How wide the lens is in portrait and in landscape. */ update(dt: number): void; key?(code: string): void }

/** The few words and bars over the picture. They are only written when they change. */
export class Panel {
  private last: Record<string, string> = {}; private until = 0; private clock = 0;
  text(id: string, v: string): void { if (this.last[id] !== v) { this.last[id] = v; $(id).textContent = v; } }
  bar(id: string, v: number): void { const s = clamp(v).toFixed(2); if (this.last['b' + id] !== s) { this.last['b' + id] = s; $(id).style.transform = `scaleX(${s})`; } }
  on(id: string, name: string, v: boolean): void { const k = id + name; if (this.last[k] !== String(v)) { this.last[k] = String(v); $(id).classList.toggle(name, v); } }
  /** A line of advice. It stays for its seconds unless something more pressing is said. */
  say(text: string, seconds = 5): void { this.text('tip', text); this.on('tip', 'show', true); this.until = this.clock + seconds; }
  get busy(): boolean { return this.clock < this.until; }
  update(dt: number): void { this.clock += dt; if (this.clock > this.until) this.on('tip', 'show', false); }
  clear(): void { this.until = 0; this.on('tip', 'show', false); }
}

/** Sounds only these tests need: a tone that swells while food flows in, and thuds that come from one side. */
export class Tones {
  private c: AudioContext | null = null; private out!: GainNode; private hum!: { g: GainNode; o: OscillatorNode[] }; muted = false;
  start(): void {
    if (this.c) { void this.c.resume(); return; }
    try { const c = this.c = new AudioContext(); this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.6; this.out.connect(c.destination); const g = c.createGain(); g.gain.value = 0; g.connect(this.out); this.hum = { g, o: [1, 1.5, 2.005].map((k) => { const o = c.createOscillator(); o.frequency.value = 196 * k; o.connect(g); o.start(); return o; }) }; } catch { this.c = null; }
  }
  mute(on: boolean): void { this.muted = on; if (this.c) this.out.gain.setTargetAtTime(on ? 0 : 0.6, this.c.currentTime, 0.1); }
  /** `level` is how loud, and `rise` lifts it by up to an octave. */
  flow(level: number, rise: number): void { if (!this.c) return; const t = this.c.currentTime; this.hum.g.gain.setTargetAtTime(level * 0.07, t, 0.12); this.hum.o.forEach((o, i) => o.frequency.setTargetAtTime(196 * [1, 1.5, 2.005][i] * 2 ** (rise * 0.8), t, 0.25)); }
  /** A thud. `side` runs from -1 (left) to 1 (right). */
  thud(level: number, side: number, hz = 62): void { const c = this.c; if (!c || level < 0.02) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(); o.frequency.setValueAtTime(hz * 1.7, t); o.frequency.exponentialRampToValueAtTime(hz, t + 0.09); g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.3); p.pan.value = clamp(side, -1, 1); o.connect(g).connect(p).connect(this.out); o.start(t); o.stop(t + 0.32); }
}

/** Soft round specks that are moved one by one: food, silt and smells. */
export class Dust {
  readonly mesh: THREE.Sprite; private a: THREE.InstancedBufferAttribute; private b: THREE.InstancedBufferAttribute; readonly count: number;
  /** `near` is how close to the lens one fades away, and `soft` how blurred its edge is. */
  constructor(count: number, o: { near: number; soft?: number; fog?: boolean; tall?: number }) {
    this.count = count; const make = () => new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute; this.a = make(); this.b = make();
    const a = instancedBufferAttribute(this.a) as any, b = instancedBufferAttribute(this.b) as any, m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false }); m.fog = o.fog ?? true;
    m.positionNode = a.xyz; m.scaleNode = (o.tall ? vec3(a.w, a.w.mul(o.tall), 1) : a.w) as any; m.colorNode = vec4(b.xyz, 1); m.opacityNode = smoothstep(0.5, o.soft ?? 0.08, uv().sub(0.5).length()).mul(b.w).mul(smoothstep(o.near * 0.4, o.near, a.xyz.sub(cameraPosition).length()));
    this.mesh = new THREE.Sprite(m as any); this.mesh.count = count; this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
  }
  set(i: number, x: number, y: number, z: number, size: number, c: readonly number[], alpha: number): void { const A = this.a.array as Float32Array, B = this.b.array as Float32Array, k = i * 4; A[k] = x; A[k + 1] = y; A[k + 2] = z; A[k + 3] = alpha > 0.004 ? size : 0; B[k] = c[0]; B[k + 1] = c[1]; B[k + 2] = c[2]; B[k + 3] = alpha; }
  send(): void { this.a.needsUpdate = this.b.needsUpdate = true; }
}

/** A sea floor without end: a square of ground that jumps along under the player, always in the same place in the world. */
export class Plain {
  readonly mesh: THREE.Mesh; private g: THREE.PlaneGeometry; private ox = NaN; private oz = NaN; private step: number; height: (x: number, z: number) => number;
  constructor(size: number, cells: number, height: (x: number, z: number) => number, material: THREE.Material) { this.height = height; this.step = size / cells; this.g = new THREE.PlaneGeometry(size, size, cells, cells).rotateX(-Math.PI / 2) as THREE.PlaneGeometry; this.mesh = new THREE.Mesh(this.g, material); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.follow(0, 0); }
  /** Nothing digs here. */ dig(): void {}
  follow(x: number, z: number): void {
    const s = this.step, a = Math.round(x / s / 8) * 8 * s, b = Math.round(z / s / 8) * 8 * s; if (a === this.ox && b === this.oz) return; this.ox = a; this.oz = b; this.mesh.position.set(a, 0, b);
    const p = this.g.attributes.position as THREE.BufferAttribute, n = this.g.attributes.normal as THREE.BufferAttribute, w = Math.round(Math.sqrt(p.count)); for (let i = 0; i < p.count; i++) p.setY(i, this.height(p.getX(i) + a, p.getZ(i) + b));
    for (let i = 0; i < p.count; i++) { const c = i % w, r = Math.floor(i / w), y = (q: number, k: number) => p.getY(clamp(k, 0, w - 1) * w + clamp(q, 0, w - 1)), nx = y(c - 1, r) - y(c + 1, r), nz = y(c, r - 1) - y(c, r + 1), l = Math.hypot(nx, 2 * s, nz); n.setXYZ(i, nx / l, 2 * s / l, nz / l); }
    p.needsUpdate = n.needsUpdate = true;
  }
}
/** The small unevenness of mud, for a material: its shade (0 to 1) and which way it faces. */
export function mudGrain(tile: number, depth: number): { shade: any; normal: any } {
  const t = mudTexture(512), p = positionWorld.xz, a = texture(t, p.div(tile)), b = texture(t, p.yx.div(tile * 4.3).add(0.37)), n = a.xy.sub(0.5).add(b.xy.sub(0.5).yx).mul(depth);
  return { shade: a.a.mul(0.5).add(b.a.mul(0.5)), normal: cameraViewMatrix.mul(vec4(normalWorldGeometry.add(vec3(n.x, 0, n.y)).normalize(), 0)).xyz.normalize() };
}
