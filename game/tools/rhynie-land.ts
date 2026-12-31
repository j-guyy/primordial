import * as THREE from 'three/webgpu';
import { PRESETS, View, type Quality } from '../src/core/view.ts';
import { layOut, RHYNIE_TIDE } from '../src/game/rhynie-land.ts';
import { Air } from '../src/world/air.ts';
import { RHYNIE_AIR } from '../src/world/rhynie-air.ts';
import { buildRhynieFlora } from '../src/world/rhynie-flora.ts';
import { Loose, RHYNIE_FLOOR } from '../src/world/rhynie-ground.ts';
import { sheet, Tide } from '../src/world/shore.ts';
import { Terrain } from '../src/world/terrain.ts';
import { texturesReady } from '../src/world/textures.ts';

/** The ground and plants of Rhynie without the game, for pictures. */
const ask = new URLSearchParams(location.search), num = (k: string, d: number) => Number(ask.get(k) ?? d), W = num('w', 960), H = num('h', 560), quality = (ask.get('q') ?? 'low') as Quality, P = PRESETS[quality];
(async () => {
  const canvas = document.getElementById('c') as HTMLCanvasElement, renderer = new THREE.WebGPURenderer({ canvas, antialias: false }); renderer.setSize(W, H); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.AgXToneMapping; await renderer.init();
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(num('fov', 46), W / H, 0.15, 3000), t0 = performance.now(), terrain = new Terrain(P.texture, RHYNIE_FLOOR), layout = layOut(num('seed', 7), P.density), t1 = performance.now(), flora = buildRhynieFlora(terrain, layout, P, P.texture), loose = new Loose(terrain, P.density), air = new Air(scene, renderer, P.shadow, RHYNIE_AIR, P.texture), water = sheet({ span: 2600, ripple: 30, deep: [0.02, 0.028, 0.018], rough: 0.3 }, P.texture), tide = new Tide(terrain, RHYNIE_TIDE, water);
  for (const m of flora.group.children) if (ask.get('hide')?.split(',').includes(m.name.replaceAll(' ', '_'))) m.position.y = -1e5, flora.group.remove(m);
  scene.add(terrain.mesh, flora.group, loose.group, water); const view = new View(renderer, scene, camera, quality); await texturesReady(); const made = [t1 - t0, performance.now() - t1].map(Math.round), focus = new THREE.Vector3();
  (window as any).shot = async (v: { at: number[]; to: number[]; /** Heights are above the ground there. */ scale?: number; focus?: number }) => {
    const g = (p: number[]) => new THREE.Vector3(p[0], Math.max(RHYNIE_TIDE, terrain.height(p[0], p[2])) + p[1], p[2]); terrain.follow(v.at[0], v.at[2]); camera.position.copy(g(v.at)); camera.lookAt(g(v.to)); camera.updateMatrixWorld(); const s = v.scale ?? 1; focus.copy(camera.position).add(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(12)); view.focus.value = v.focus ?? 14; view.scale.value = s;
    flora.update(camera.position, focus, camera); loose.update(camera.position); for (let i = 0; i < 2; i++) { air.update(1 / 60, focus, camera, s); tide.update(1 / 60); view.render(); await new Promise((r) => requestAnimationFrame(r)); }
    const c = flora.count(), T = terrain.floor, floor = 2 * (T.cells ** 2 + Math.round(T.span / T.coarse) ** 2), l = loose.group.children.reduce((a, m) => a + (m as THREE.InstancedMesh).count * ((m as THREE.Mesh).geometry.index?.count ?? (m as THREE.Mesh).geometry.attributes.position.count) / 3, 0);
    return { plants: Object.values(c).reduce((a, b) => a + b, 0), loose: l, floor, calls: Object.values(c).filter((n) => n).length, most: Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, n]) => `${k} ${Math.round(n / 1000)}k`).join(', ') };
  };
  (window as any).primordial = { view, renderer, scene, flora, terrain };
  document.title = `ready in ${made}`;
})().catch((e) => { console.error(e); document.title = `failed ${e.message}`; });
