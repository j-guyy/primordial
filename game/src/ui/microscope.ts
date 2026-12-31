import * as THREE from 'three/webgpu';
import { positionLocal, mx_fractal_noise_float, vec3, vec4, smoothstep, mix } from 'three/tsl';
import { Flock } from '../creature/kit.ts';
import { brokenShield, tinyFlock } from '../creature/orsten.ts';
import { turning, type Turning } from '../creature/known-body.ts';
import { clamp, damp, smooth } from '../core/noise.ts';
import { $ } from './hud.ts';

export interface Remains { id: string; length: number; scar: number }
/** What lies on the stub: which model, its length in tenths of a millimetre, where, and how it is turned. */
interface Piece { flock: Flock; length: number; x: number; y: number; z: number; yaw: number; pitch: number; roll: number; act: number }

/** The end of a life here: what is left when the limestone is dissolved, in the grey light of an electron microscope. It can be turned by hand. */
export class Microscope {
  private scene = new THREE.Scene(); private camera = new THREE.PerspectiveCamera(24, 1, 0.1, 4000); private pieces: Piece[] = []; private turned = new THREE.Group(); private yaw = 0.6; private pitch = 0.35; private zoom = 1; private idle = 9; private span = 10; private time = 0;
  constructor(private renderer: THREE.WebGPURenderer, canvas: HTMLElement, private active: () => boolean) {
    this.scene.background = new THREE.Color(0x050505); const at = new Map<number, [number, number]>();
    canvas.addEventListener('pointerdown', (e) => at.set(e.pointerId, [e.clientX, e.clientY]));
    canvas.addEventListener('pointermove', (e) => { const p = at.get(e.pointerId); if (!p || !this.active()) return; this.yaw -= (e.clientX - p[0]) * 0.008; this.pitch = clamp(this.pitch + (e.clientY - p[1]) * 0.006, -1.4, 1.4); this.idle = 0; at.set(e.pointerId, [e.clientX, e.clientY]); });
    for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => at.delete((e as PointerEvent).pointerId));
    canvas.addEventListener('wheel', (e) => { if (this.active()) this.zoom = clamp(this.zoom * Math.exp(e.deltaY * 0.001), 0.35, 1.6); }, { passive: true });
    // The animal in colour, on the last screen, has a scene and lights of its own.
    this.lit.background = new THREE.Color(0x0b100c); const sun = new THREE.DirectionalLight(0xfff0d8, 3.4), back = new THREE.DirectionalLight(0xbfd8e8, 1.6); sun.position.set(-5, 7, 6); back.position.set(6, 2, -5); this.lit.add(sun, back, new THREE.HemisphereLight(0xe4eee0, 0x4a4438, 2.2));
    this.scene.add(this.turned); this.turned.add(this.crumbs());
  }
  private lit = new THREE.Scene(); private known: Turning | null = null; private who = ''; private bare = 0; private spin = 0; /** The animal in colour is on the screen, and not the picture of the microscope. */ real = false; /** It is shown as it was played. */ whole = false;
  /** Between the picture and the animal in colour, which then loses what is made up. */
  turn(real: boolean): void { if (real && !this.real) { this.whole = false; this.bare = -0.9; this.spin = 0.4; this.pitch = 0.35; this.zoom = 1; this.yaw = 0; } this.real = real; }
  /** Bits of undissolved rock that lie about on the glue. */
  private crumbs(): THREE.Mesh {
    const g = new THREE.SphereGeometry(1, 96, 64), m = new THREE.MeshBasicNodeMaterial(), p = positionLocal as any, n = mx_fractal_noise_float(p.mul(5), 4) as any; m.colorNode = vec4(mix(vec3(0.035), vec3(0.1), smoothstep(-0.4, 0.7, n)).mul(smoothstep(1.02, 0.2, p.xz.length())), 1); const o = new THREE.Mesh(g, m); o.name = 'stub'; return o;
  }
  async prepare({ id, length }: Remains, stage: number): Promise<void> {
    for (const p of this.pieces) { p.flock.mesh.removeFromParent(); p.flock.mesh.geometry.dispose(); (p.flock.mesh.material as THREE.Material).dispose(); } this.pieces = []; const add = (flock: Flock, l: number, x: number, y: number, z: number, yaw: number, pitch: number, roll: number, act = 0) => { this.pieces.push({ flock, length: l, x, y, z, yaw, pitch, roll, act }); this.turned.add(flock.mesh); }, scan = { scan: true };
    if (id === 'rehbachiella') { add(tinyFlock(`rehbachiella${stage}`, 1, 2.4, scan), length, 0, length * 0.18, 0, 0.5, 0.08, 0.5); this.span = length * 1.15; }
    else { const young = id === 'agnostus' ? 19 : 8, L = length; // Only the young one is whole.
      add(new Flock(1, brokenShield(id as 'agnostus'), scan), L, id === 'agnostus' ? -L * 0.12 : -L * 0.16, L * 0.03, -L * 0.1, 0.4, 0.05, 0.12); add(tinyFlock(id, 1, 2.4, scan), young, L * 0.3, young * 0.3, L * 0.25, -0.7, 0.1, 0.5, 0.05); this.span = L * 0.94; }
    const stub = this.turned.getObjectByName('stub')!; stub.scale.set(this.span * 1.5, this.span * 0.1, this.span * 1.5); stub.position.y = -this.span * 0.1; this.yaw = 0.6; this.pitch = 0.55; this.zoom = 1.6; this.time = 0; this.goal = 1; Flock.eye.x = 1e6; this.pose(); this.frame(); await this.renderer.compileAsync(this.scene, this.camera);
    this.real = this.whole = false; const who = `${id}${stage}`; if (who !== this.who) { this.known?.group.removeFromParent(); this.known = turning(id, true, 512, stage); this.who = who; this.lit.add(this.known.group); } this.known!.set({ x: 0, y: 0, z: 0 }, 9, 0, 0); await this.renderer.compileAsync(this.lit, this.camera);
  }
  private goal = 1;
  settle(): void { this.zoom = 1; }
  private pose(): void { for (const p of this.pieces) p.flock.set(0, p, p.length, p.yaw, p.pitch, 1.3, 0.35, p.act, 0.03, p.roll); }
  private frame(): void {
    const w = innerWidth, h = innerHeight, wide = w > h, cam = this.camera; cam.aspect = w / h; const room = wide ? Math.min(1, (w * 0.56) / h) : Math.min(1, w / (h * 0.46)) * 0.46, half = Math.tan((cam.fov * Math.PI) / 360), d = (this.span * 0.62 * this.zoom) / (half * room), mid = this.span * 0.1;
    cam.near = d * 0.02; cam.far = d * 6; cam.position.set(Math.sin(this.yaw) * Math.cos(this.pitch) * d, mid + Math.sin(this.pitch) * d, Math.cos(this.yaw) * Math.cos(this.pitch) * d); cam.lookAt(0, mid, 0); cam.setViewOffset(w, h, wide ? w * 0.2 : 0, wide ? 0 : h * 0.26, w, h);
    // The bar is always a round number, as on the photographs. One unit is a tenth of a millimetre.
    const unit = h / (2 * half * d), want = w * (wide ? 0.13 : 0.25) / unit, step = [0.2, 0.5, 1, 2, 5, 10, 20, 50].filter((s) => s <= want).pop() ?? 0.2; const bar = $('micron'); bar.style.width = `${step * unit}px`; bar.textContent = step >= 10 ? `${step / 10} mm` : `${step / 10} mm`;
  }
  /** The animal in colour, 9 long whatever its real size. */
  private present(dt: number): void {
    this.spin += dt * 0.42; this.bare = this.whole ? damp(this.bare, 0, 3, dt) : Math.min(1, this.bare + dt * 0.42); Flock.eye.x = 1e6; this.known!.group.rotation.x = 0.35; this.known!.set({ x: 0, y: 0, z: 0 }, 9, this.spin, smooth(0, 1, this.bare));
    const w = innerWidth, h = innerHeight, wide = w > h, cam = this.camera, room = wide ? Math.min(1, (w * 0.56) / h) : Math.min(1, w / (h * 0.46)) * 0.46, d = (6.4 * this.zoom) / (Math.tan((cam.fov * Math.PI) / 360) * room);
    cam.aspect = w / h; cam.near = d * 0.02; cam.far = d * 6; cam.position.set(Math.sin(this.yaw) * Math.cos(this.pitch) * d, Math.sin(this.pitch) * d, Math.cos(this.yaw) * Math.cos(this.pitch) * d); cam.lookAt(0, 0, 0); cam.setViewOffset(w, h, wide ? w * 0.2 : 0, wide ? 0 : h * 0.26, w, h); this.renderer.setRenderTarget(null); this.renderer.render(this.lit, cam);
  }
  render(dt: number): void {
    if (this.real && this.known) { this.present(dt); return; }
    this.time += dt; this.idle += dt; if (this.idle > 2) this.yaw += dt * 0.16 * clamp((this.idle - 2) / 1.5); if (this.time < 3) this.zoom = damp(this.zoom, this.goal, 1.7, dt); this.turned.getObjectByName('stub')!.visible = this.pitch > 0; Flock.eye.x = 1e6; this.pose(); this.frame(); this.renderer.setRenderTarget(null); this.renderer.render(this.scene, this.camera);
  }
}
