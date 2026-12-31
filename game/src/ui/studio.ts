import * as THREE from 'three/webgpu';
import { positionWorld, smoothstep, uniform, vec3, vec4, mix, screenUV } from 'three/tsl';
import { View, type Quality } from '../core/view.ts';
import type { Walker } from '../creature/walker.ts';
import { Flock } from '../creature/kit.ts';
import { clamp, damp } from '../core/noise.ts';

const STILL = { x: 0, z: 0, run: false, swim: false, dig: false };

/** One animal on the turntable: how big it is there, the height to look at, and what keeps it moving. */
export interface Model { group: THREE.Object3D; size: number; walker?: Walker; live?: (dt: number) => void; mid?: number }
export function standing(walker: Walker): Model { walker.place(0, 0, 0); return { group: walker.group, size: walker.anatomy.half, walker }; }

/** The turntable behind the creature database: one animal at a time, alive and breathing, drawn to the main canvas. */
export class Studio {
  private scene = new THREE.Scene(); private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200); private view: View | null = null;
  private models = new Map<string, Model>(); private make: Record<string, () => Model> = {}; private light = new Map<string, THREE.Texture | null>(); private shown = ''; private yaw = 0.7; private pitch = 0.38; private zoom = 1; private idle = 9;

  constructor(private renderer: THREE.WebGPURenderer, private quality: Quality, canvas: HTMLElement, private active: () => boolean) {
    const s = this.scene; s.environmentIntensity = 0.9;
    s.backgroundNode = vec4(mix(vec3(0.004, 0.011, 0.013), vec3(0.02, 0.06, 0.068), smoothstep(0.95, 0.1, screenUV.sub(0.5).length())), 1);
    const key = new THREE.DirectionalLight(0xffe6c8, 3.4), rim = new THREE.DirectionalLight(0x8fd8e6, 2.6);
    key.position.set(9, 14, 8); rim.position.set(-10, 7, -11); key.castShadow = true; key.shadow.mapSize.setScalar(1024); key.shadow.normalBias = 0.04; key.shadow.radius = 5;
    const c = key.shadow.camera; c.left = c.bottom = -13; c.right = c.top = 13; c.near = 1; c.far = 50; s.add(key, rim);
    const floor = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, transparent: true }), away = positionWorld.xz.length().div(uniform(13));
    floor.colorNode = vec4(vec3(0.075, 0.066, 0.052), 1); floor.opacityNode = smoothstep(1, 0.25, away);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(14, 64).rotateX(-Math.PI / 2), floor); disc.receiveShadow = true; s.add(disc);

    const at = new Map<number, [number, number]>();
    canvas.addEventListener('pointerdown', (e) => at.set(e.pointerId, [e.clientX, e.clientY]));
    canvas.addEventListener('pointermove', (e) => { const p = at.get(e.pointerId); if (!p || !this.active()) return; this.yaw -= (e.clientX - p[0]) * 0.008; this.pitch = clamp(this.pitch + (e.clientY - p[1]) * 0.006, 0.03, 1.4); this.idle = 0; at.set(e.pointerId, [e.clientX, e.clientY]); });
    for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => at.delete((e as PointerEvent).pointerId));
    canvas.addEventListener('wheel', (e) => { if (this.active()) this.zoom = clamp(this.zoom * Math.exp(e.deltaY * 0.001), 0.45, 1.6); }, { passive: true });
  }

  /** Adds the animals of a level, and the light of its water that they are shown in. */
  add(models: Record<string, () => Model>, light: THREE.Texture | null): void { Object.assign(this.make, models); for (const id of Object.keys(models)) this.light.set(id, light); }
  show(id: string): void {
    if (id === this.shown) return;
    if (!this.models.has(id)) { const m = this.make[id]?.(); if (!m) return; this.models.set(id, m); this.scene.add(m.group); }
    for (const [k, m] of this.models) m.group.visible = k === id; this.shown = id; this.scene.environment = this.light.get(id) ?? null; this.zoom = 1; this.yaw = 0.7; this.pitch = 0.38;
  }

  render(dt: number): void {
    const m = this.models.get(this.shown); if (!m) return;
    this.idle += dt; if (this.idle > 2) this.yaw += dt * 0.28 * clamp((this.idle - 2) / 1.5);
    m.walker?.update(dt, STILL, () => {}); Flock.eye.x = 1e6; m.live?.(dt); const mid = m.mid ?? 0.5;
    const w = innerWidth, h = innerHeight, wide = w > h, cam = this.camera; cam.aspect = w / h;
    const room = wide ? Math.min(1, ((w * 0.54) / h) * 0.95) : Math.min(1, w / (h * 0.42)) * 0.42, d = (m.size * 1.55 * this.zoom) / (Math.tan((cam.fov * Math.PI) / 360) * room);
    cam.position.set(Math.sin(this.yaw) * Math.cos(this.pitch) * d, mid + Math.sin(this.pitch) * d, Math.cos(this.yaw) * Math.cos(this.pitch) * d); cam.lookAt(0, mid, 0);
    // Keep the animal in the part of the screen the text leaves free.
    cam.setViewOffset(w, h, wide ? w * 0.22 : 0, wide ? 0 : h * 0.27, w, h);
    if (!this.view) { this.view = new View(this.renderer, this.scene, cam, this.quality); this.view.scale.value = 2; }
    this.view.focus.value = damp(this.view.focus.value, d - m.size * 0.2, 12, dt); this.view.render();
  }
}
