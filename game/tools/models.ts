import * as THREE from 'three/webgpu';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Flock } from '../src/creature/kit.ts';
import type { Model } from '../src/ui/studio.ts';
import { texturesReady } from '../src/world/textures.ts';

/** A contact sheet of the animals for checking their design: each row is one animal, seen from several sides or over one beat. For development only: see models.cjs. */
const q = new URLSearchParams(location.search), W = Number(q.get('w') ?? 420), H = Number(q.get('h') ?? 300), canvas = document.querySelector('canvas')!;
const load: Record<string, () => Promise<{ models(t: number): Record<string, () => Model> }>> = {
  cambrian: async () => (await import('../src/periods/cambrian.ts')).cambrian, chengjiang: async () => (await import('../src/periods/chengjiang.ts')).chengjiang,
  orsten: async () => (await import('../src/periods/orsten.ts')).orsten, ordovician: async () => (await import('../src/periods/ordovician.ts')).ordovician,
  fezouata: async () => ({ models: (await import('../src/periods/fezouata-models.ts')).fezouataModels }),
};
const SIDES: [number, number, number][] = [[0.75, 0.35, 1], [Math.PI / 2, 0.06, 1], [0.12, 0.16, 0.8], [0.02, 1.45, 1], [2.5, 0.4, 1]];
(async () => {
  const all = (await load[q.get('period') ?? 'cambrian']()).models(512), ids = q.get('ids')?.split(',') ?? Object.keys(all), beat = Number(q.get('beat') ?? 0), from = Number(q.get('at') ?? 0.6);
  const views = beat ? Array.from({ length: 6 }, (_, i) => i) : SIDES, one = SIDES[Number(q.get('side') ?? 0)], zoom = Number(q.get('zoom') ?? 1);
  canvas.width = W * views.length; canvas.height = H * ids.length;
  const r = new THREE.WebGPURenderer({ antialias: true, forceWebGL: true }); r.setPixelRatio(1); r.setSize(W, H, true); await r.init(); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1d2f33); const sheet = canvas.getContext('2d')!; scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.25;
  const key = new THREE.DirectionalLight(0xffe6c8, 3.2), rim = new THREE.DirectionalLight(0x8fd8e6, 2.2); key.position.set(9, 14, 8); rim.position.set(-10, 7, -11); key.castShadow = true; key.shadow.mapSize.setScalar(1024); key.shadow.normalBias = 0.04; const c = key.shadow.camera; c.left = c.bottom = -13; c.right = c.top = 13; c.far = 50; scene.add(key, rim);
  Flock.eye.x = 1e6;  const cam = new THREE.PerspectiveCamera(28, W / H, 0.1, 200), sizes: Record<string, number> = {};
  for (const [row, id] of ids.entries()) {
    const m = all[id](); scene.add(m.group); await texturesReady();
    const go = (t: number) => { for (let n = Math.round(t * 60); n > 0; n--) { m.walker?.update(1 / 60, { x: 0, z: 0, run: false, swim: q.has('swim'), dig: false }, () => {}); m.live?.(1 / 60); } };
    go(from); let count = 0; m.group.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g) count += (g.index?.count ?? g.attributes.position.count) / 3 * ((o as THREE.InstancedMesh).count ?? 1); }); sizes[id] = Math.round(count);
    for (let i = 0; i < views.length; i++) {
      if (beat && i) go(beat / views.length); const [yaw, pitch, far] = beat ? one : SIDES[i], d = m.size * 1.55 * far * zoom / Math.tan(14 * Math.PI / 180) * 0.55, mid = m.mid ?? 0.5;
      cam.position.set(Math.sin(yaw) * Math.cos(pitch) * d, mid + Math.sin(pitch) * d, Math.cos(yaw) * Math.cos(pitch) * d); cam.lookAt(0, mid, 0);
      r.render(scene, cam); sheet.drawImage(r.domElement, i * W, row * H, W, H);
    }
    scene.remove(m.group);
  }
  document.title = 'ready ' + JSON.stringify(sizes);
})().catch((e) => { document.title = 'failed ' + (e.stack ?? e); });
