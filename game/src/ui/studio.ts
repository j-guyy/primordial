import * as THREE from 'three/webgpu';
import { positionWorld, smoothstep, uniform, vec3, vec4, mix, screenUV } from 'three/tsl';
import { View, type Quality } from '../core/view.ts';
import { Walker, type Anatomy } from '../creature/walker.ts';
import { olenoides } from '../creature/olenoides.ts';
import { sidneyia } from '../creature/sidneyia.ts';
import { Pikaias } from '../creature/pikaia.ts';
import { Radiodont } from '../creature/anomalocaris.ts';
import { Flock } from '../creature/kit.ts';
import { FAUNA, makeFlock } from '../creature/fauna.ts';
import { buildOttoia } from '../creature/ottoia.ts';
import { wormMaterial } from '../world/worms.ts';
import { clamp, damp } from '../core/noise.ts';

const FLAT = { height: () => 0, dig: () => {} }, STILL = { x: 0, z: 0, run: false, swim: false, dig: false };

const POSES: Record<string, [number, number, number, number]> = { marrella: [1.7, 1.3, 6, 1], opabinia: [1.8, 1.4, 4, 1], waptia: [1.8, 1.4, 6, 1], metaspriggina: [1.8, 1.4, 5, 0.8], hallucigenia: [1.62, 1.5, 1.6, 1], wiwaxia: [0, 1.7, 1.2, 1], haplophrentis: [0.75, 0.7, 2, 1], sanctacaris: [1.9, 1.5, 5, 1], canadaspis: [1.75, 1.4, 5, 1], cambroraster: [1.6, 1.2, 3, 0.8], burgessomedusa: [3.9, 2.4, 1.7, 1] };

/** The turntable behind the creature database: one animal at a time, alive and breathing, drawn to the main canvas. */
export class Studio {
  private scene = new THREE.Scene(); private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200); private view: View | null = null;
  private models = new Map<string, { group: THREE.Object3D; size: number; walker?: Walker; live?: (dt: number) => void; mid?: number }>(); private shown = ''; private yaw = 0.7; private pitch = 0.38; private zoom = 1; private idle = 9;

  constructor(private renderer: THREE.WebGPURenderer, private quality: Quality, private texture: number, environment: THREE.Texture | null, canvas: HTMLElement, private active: () => boolean) {
    const s = this.scene; s.environment = environment; s.environmentIntensity = 0.9;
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

  show(id: string): void {
    if (id === this.shown) return;
    if (!this.models.has(id)) {
      const animals: Record<string, Anatomy> = { olenoides, sidneyia };
      if (animals[id]) { const w = new Walker(animals[id], FLAT, () => {}, this.texture); w.place(0, 0, 0); this.models.set(id, { group: w.group, size: animals[id].half, walker: w }); }
      else if (id === 'ottoia') { const m = new THREE.Mesh(buildOttoia(), wormMaterial(uniform(0.6), uniform(0.25))); m.scale.setScalar(8); m.position.y = 0.5; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.models.set(id, { group: m, size: 3.4 }); }
      else if (id === 'pikaia') { const p = new Pikaias(1), at = { x: 0, y: 1.9, z: 0 }; let phase = 0; this.models.set(id, { group: p.mesh, size: 3.7, live: (dt) => p.set(0, at, 7.5, 0, 0, (phase += dt * 3.2), 0.7) }); }
      else if (id === 'anomalocaris') { const r = new Radiodont(this.texture), at = new THREE.Vector3(0, 3.6, 0); let t = 0; this.models.set(id, { group: r.group, size: 8.2, live: (dt) => { t += dt; r.reach = 0.2 + 0.2 * Math.sin(t * 0.7); r.grab = Math.max(0, Math.sin(t * 0.9)) ** 14; r.pose(dt, { position: at, yaw: 0, pitch: 0, turn: Math.sin(t * 0.5) * 0.35, size: 0.36, phase: t * 3, effort: 0.45 }); } }); }
      else if (FAUNA.includes(id)) {
        // Shown at one size; [height of the body, height to look at, rate, effort, how the special movement goes].
        const f = makeFlock(id, 1), [y, mid, rate, effort] = POSES[id], at = { x: 0, y, z: 0 }; let t = 0;
        this.models.set(id, { group: f.mesh, size: id === 'wiwaxia' ? 4.6 : id === 'burgessomedusa' ? 5.6 : 3.9, mid, live: (dt) => { t += dt; const now = Math.max(0, Math.sin(t * 0.8)) ** 6; f.set(0, at, 7, 0, id === 'burgessomedusa' ? Math.PI / 2 - 0.12 : 0, t * rate, effort, id === 'haplophrentis' ? now * 0.9 : id === 'opabinia' ? now : id === 'sanctacaris' || id === 'cambroraster' ? now * 0.6 : 0, Math.sin(t * 0.6) * (id === 'marrella' || id === 'waptia' || id === 'opabinia' || id === 'metaspriggina' || id === 'canadaspis' ? 0.12 : 0)); } });
      }
      else return;
      this.scene.add(this.models.get(id)!.group);
    }
    for (const [k, m] of this.models) m.group.visible = k === id; this.shown = id; this.zoom = 1; this.yaw = 0.7; this.pitch = 0.38;
  }

  render(dt: number): void {
    const m = this.models.get(this.shown); if (!m) return;
    this.idle += dt; if (this.idle > 2) this.yaw += dt * 0.28 * clamp((this.idle - 2) / 1.5);
    m.walker?.update(dt, STILL, () => {}); Flock.eye.x = 1e6; m.live?.(dt); const mid = m.mid ?? (this.shown === 'anomalocaris' ? 2.4 : this.shown === 'pikaia' ? 1.5 : 0.5);
    const w = innerWidth, h = innerHeight, wide = w > h, cam = this.camera; cam.aspect = w / h;
    const room = wide ? Math.min(1, ((w * 0.54) / h) * 0.95) : Math.min(1, w / (h * 0.42)) * 0.42, d = (m.size * 1.55 * this.zoom) / (Math.tan((cam.fov * Math.PI) / 360) * room);
    cam.position.set(Math.sin(this.yaw) * Math.cos(this.pitch) * d, mid + Math.sin(this.pitch) * d, Math.cos(this.yaw) * Math.cos(this.pitch) * d); cam.lookAt(0, mid, 0);
    // Keep the animal in the part of the screen the text leaves free.
    cam.setViewOffset(w, h, wide ? w * 0.22 : 0, wide ? 0 : h * 0.27, w, h);
    if (!this.view) { this.view = new View(this.renderer, this.scene, cam, this.quality); this.view.scale.value = 2; }
    this.view.focus.value = damp(this.view.focus.value, d - m.size * 0.2, 12, dt); this.view.render();
  }
}
