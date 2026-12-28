import * as THREE from 'three/webgpu';
import './style.css';
import { Trilobite } from './creature/trilobite.ts';
import { Terrain, WORLD } from './world/terrain.ts';
import { buildFlora } from './world/flora.ts';
import { marineSnow, Silt, Water } from './world/water.ts';
import { PRESETS, View, type Quality } from './core/view.ts';
import { Controls } from './core/controls.ts';
import { Sound } from './core/audio.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const params = new URLSearchParams(location.search);
const phone = matchMedia('(pointer: coarse)').matches;

function chosenQuality(): Quality {
  let saved: string | null = null;
  try { saved = localStorage.getItem('primordial.quality'); } catch { /* storage can be blocked */ }
  const q = params.get('quality') ?? saved; return q === 'high' || q === 'low' ? q : phone ? 'low' : 'high';
}

const breathe = () => new Promise((r) => setTimeout(r, 0));
const progress = async (text: string, part: number) => { $('status').textContent = text; $('bar').style.width = `${part * 100}%`; await breathe(); await breathe(); };

async function main(): Promise<void> {
  const quality = chosenQuality(), preset = PRESETS[quality], canvas = $<HTMLCanvasElement>('view');
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, powerPreference: 'high-performance', forceWebGL: params.has('webgl') });
  await renderer.init();
  let ratio = Math.min(devicePixelRatio, preset.ratio);
  renderer.setPixelRatio(ratio); renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.35;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 0.3, 1300);
  await progress('Laying down mud', 0.15); const terrain = new Terrain(preset.texture); scene.add(terrain.mesh);
  await progress('Growing sponges', 0.45); const flora = buildFlora(terrain, preset.density, preset.texture); scene.add(flora.group);
  await progress('Building the trilobite', 0.65);
  const silt = new Silt(quality === 'high' ? 260 : 120, terrain); scene.add(silt.mesh);
  const animal = new Trilobite(terrain, silt.puff, preset.texture / 2); scene.add(animal.group); animal.place(0, 0, 0.5);
  const snow = marineSnow(preset.snow); scene.add(snow.mesh);
  const water = new Water(scene, renderer, preset.shadow), sound = new Sound();
  const view = new View(renderer, scene, camera, quality);

  const resize = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 50 : 36; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();

  const act: Record<string, () => void> = {
    KeyL: () => { water.lampOn = !water.lampOn; $('lamp').setAttribute('aria-pressed', String(water.lampOn)); },
    KeyM: () => { sound.toggle(); $('sound').setAttribute('aria-pressed', String(!sound.muted)); },
    KeyH: () => document.body.classList.toggle('clean'),
  };
  const controls = new Controls(canvas, $('stick'), (code) => act[code]?.());
  controls.hold($('swim'), 'swim'); controls.hold($('dig'), 'dig');
  $('lamp').onclick = act.KeyL; $('sound').onclick = act.KeyM;
  $('quality').textContent = quality === 'high' ? 'Graphics: high' : 'Graphics: light';
  $('quality').onclick = () => { const next = quality === 'high' ? 'low' : 'high'; try { localStorage.setItem('primordial.quality', next); location.reload(); } catch { location.search = `?quality=${next}`; } };

  const limit = (p: THREE.Vector3) => {
    const edge = WORLD / 2 - 9, d = Math.hypot(p.x, p.z); if (d > edge) { p.x *= edge / d; p.z *= edge / d; }
    for (const o of flora.obstacles) {
      if (p.y > terrain.height(o.x, o.z) + o.h) continue;
      const dx = p.x - o.x, dz = p.z - o.z, r = o.r + 1.9, l = Math.hypot(dx, dz);
      if (l < r && l > 1e-4) { p.x = o.x + (dx / l) * r; p.z = o.z + (dz / l) * r; }
    }
  };

  let steps = 0, slow = 0, frames = 0;
  const tick = (dt: number) => {
    const input = controls.read(); animal.update(dt, input, limit);
    const moving = Math.hypot(input.x, input.z) > 0.05;
    controls.update(dt, camera, animal.position, animal.yaw, moving, terrain, flora.obstacles);
    water.update(dt, animal.position, camera); snow.centre.value.copy(camera.position).lerp(animal.position, 0.6); silt.update(dt, camera); flora.update(camera.position);
    view.focus.value = Math.max(2, camera.position.distanceTo(animal.position) - 1);
    if (animal.steps !== steps) { sound.step(input.run ? 0.9 : 0.55); steps = animal.steps; }
    sound.update(animal.digging, animal.swimming); $('stamina').style.transform = `scaleX(${animal.stamina})`; $('effort').classList.toggle('show', animal.stamina < 0.98);
  };

  await progress('Adjusting the lights', 0.85);
  camera.position.set(8, 5, 8); tick(1 / 60);
  await renderer.compileAsync(scene, camera); view.render();
  await progress('', 1); document.body.classList.add('ready');
  $('start').onclick = () => { document.body.classList.add('playing'); controls.enabled = true; sound.start(); canvas.focus(); };

  let last = performance.now(); const manual = params.has('manual');
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000), real = now - last; last = now; tick(dt); view.render();
    // If the machine cannot keep up, lower the resolution in steps before anything else.
    if (++frames > 60 && document.visibilityState === 'visible') { slow = slow * 0.97 + real * 0.03; if (slow > 24 && ratio > 0.8) { ratio = Math.max(0.8, ratio * 0.85); renderer.setPixelRatio(ratio); resize(); slow = 12; frames = 0; } }
  };
  if (!manual) renderer.setAnimationLoop(frame);
  (window as any).primordial = { animal, terrain, controls, camera, water, renderer, backend: (renderer.backend as any).isWebGPUBackend ? 'webgpu' : 'webgl2', step: (dt: number, n = 1) => { for (let i = 0; i < n; i++) tick(dt); }, render: () => view.render() };
}

main().catch((e) => { console.error(e); document.body.classList.add('failed'); $('status').textContent = 'This browser could not start the 3D view. Try the latest Chrome, Edge or Safari.'; });
