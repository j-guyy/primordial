import * as THREE from 'three/webgpu';
import './style.css';
import { Play } from './game/play.ts';
import { Journal, LEVELS } from './game/journal.ts';
import { Guide } from './ui/guide.ts';
import { Studio } from './ui/studio.ts';
import { $, Hud } from './ui/hud.ts';
import { CREATURES } from './data/creatures.ts';
import { Terrain, WORLD } from './world/terrain.ts';
import { buildFlora } from './world/flora.ts';
import { marineSnow, Silt, Water } from './world/water.ts';
import { PRESETS, View, type Quality } from './core/view.ts';
import { Controls } from './core/controls.ts';
import { Sound } from './core/audio.ts';

const params = new URLSearchParams(location.search);
const phone = matchMedia('(pointer: coarse)').matches;

function chosenQuality(): Quality {
  let saved: string | null = null;
  try { saved = localStorage.getItem('primordial.quality'); } catch { /* storage can be blocked */ }
  const q = params.get('quality') ?? saved; return q === 'high' || q === 'low' ? q : phone ? 'low' : 'high';
}

const SAVE = 'primordial.life';
const load = (): { life?: any; journal?: any } => { try { const v = JSON.parse(localStorage.getItem(SAVE) ?? '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };

const breathe = () => new Promise((r) => setTimeout(r, 0));
const progress = async (text: string, part: number) => { $('status').textContent = text; $('bar').style.width = `${part * 100}%`; await breathe(); await breathe(); };

async function main(): Promise<void> {
  const quality = chosenQuality(), preset = PRESETS[quality], canvas = $<HTMLCanvasElement>('view');
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, powerPreference: 'high-performance', forceWebGL: params.has('webgl') });
  await renderer.init();
  let ratio = Math.min(devicePixelRatio, preset.ratio);
  renderer.setPixelRatio(ratio); renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.35;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 0.08, 1300);
  await progress('Laying down mud', 0.15); const terrain = new Terrain(preset.texture); scene.add(terrain.mesh);
  await progress('Growing sponges', 0.45); const flora = buildFlora(terrain, preset.density, preset.texture); scene.add(flora.group);
  await progress('Building the animals', 0.65);
  const silt = new Silt(quality === 'high' ? 260 : 120, terrain); scene.add(silt.mesh);
  const snow = marineSnow(preset.snow); scene.add(snow.mesh);
  const water = new Water(scene, renderer, preset.shadow), sound = new Sound();
  const view = new View(renderer, scene, camera, quality);

  const resize = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 50 : 36; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();

  const limit = (p: THREE.Vector3, radius: number) => {
    const edge = WORLD / 2 - 9, d = Math.hypot(p.x, p.z); if (d > edge) { p.x *= edge / d; p.z *= edge / d; }
    for (const o of flora.obstacles) {
      if (p.y > terrain.height(o.x, o.z) + o.h) continue;
      const dx = p.x - o.x, dz = p.z - o.z, r = o.r + radius, l = Math.hypot(dx, dz);
      if (l < r && l > 1e-4) { p.x = o.x + (dx / l) * r; p.z = o.z + (dz / l) * r; }
    }
  };

  const act: Record<string, () => void> = {
    KeyL: () => { water.lampOn = !water.lampOn; $('lamp').setAttribute('aria-pressed', String(water.lampOn)); },
    KeyM: () => { sound.toggle(); $('sound').setAttribute('aria-pressed', String(!sound.muted)); },
    KeyC: () => guide.toggle(true, fresh()),
    KeyH: () => document.body.classList.toggle('clean'),
  };
  const controls = new Controls(canvas, $('stick'), (code) => act[code]?.());
  controls.hold($('swim'), 'swim'); controls.hold($('dig'), 'dig'); controls.hold($('moult'), 'moult');

  const saved = load(), journal = new Journal(saved.journal), hud = new Hud();
  const play = new Play(scene, terrain, silt, flora.obstacles, limit, controls, hud, sound, journal, preset.texture / 2, saved.life ?? null), animal = play.player;
  const guide = new Guide(journal), studio = new Studio(renderer, quality, preset.texture / 2, scene.environment, canvas, () => guide.open);
  const store = () => { try { localStorage.setItem(SAVE, JSON.stringify({ life: play.life.save(), journal: journal.save() })); } catch { /* playing without saving still works */ } };
  play.onSave = store; let latest = '';
  journal.onNew = (id, level) => { const c = CREATURES.find((x) => x.id === id)!; latest = id; guide.count(); sound.cue('find'); hud.toast(`<b>${LEVELS[level]}: <i>${c.name}</i></b> ${phone ? 'Tap Creatures to read more.' : 'Press C to read more.'}`); store(); };
  guide.onToggle = (open) => { controls.paused = open; if (open) latest = ''; };
  const fresh = () => latest || undefined; // open at whatever was just discovered
  $('book').onclick = () => guide.toggle(true, fresh());
  guide.onShow = (id) => studio.show(id);
  if (saved.life?.stage > 0 || journal.met > 0) { $('start').textContent = 'Continue'; $('fresh').hidden = false; }
  $('fresh').onclick = () => { try { localStorage.removeItem(SAVE); } catch { /* nothing was stored */ } location.reload(); };

  $('lamp').onclick = act.KeyL; $('sound').onclick = act.KeyM;
  $('quality').textContent = quality === 'high' ? 'Graphics: high' : 'Graphics: light';
  $('quality').onclick = () => { const next = quality === 'high' ? 'low' : 'high'; try { localStorage.setItem('primordial.quality', next); location.reload(); } catch { location.search = `?quality=${next}`; } };

  let steps = 0, slow = 0, frames = 0; const probe = new THREE.Vector3();
  play.onScreen = (p) => { probe.copy(p).project(camera); return Math.abs(probe.x) < 0.95 && Math.abs(probe.y) < 0.95 && probe.z < 1; };
  const tick = (dt: number) => {
    if (guide.open) return; // reading pauses the sea
    const input = controls.read(); play.eye.copy(camera.position); play.update(dt);
    // Everything about the camera follows the size of the animal, so that a young one sees a bigger world.
    const scale = Math.pow(animal.size, 0.8); controls.scale = view.scale.value = snow.scale.value = scale;
    controls.update(dt, camera, animal.position, animal.yaw, Math.hypot(input.x, input.z) > 0.05, terrain, flora.obstacles);
    water.update(dt, animal.position, camera, scale); snow.centre.value.copy(camera.position).lerp(animal.position, 0.6); silt.update(dt, camera); flora.update(camera.position);
    view.focus.value = Math.max(1.2, camera.position.distanceTo(animal.position) - scale);
    if (animal.steps !== steps) { sound.step((input.run ? 0.9 : 0.55) * Math.sqrt(animal.size)); steps = animal.steps; }
    sound.update(animal.digging, animal.swimming);
  };

  await progress('Adjusting the lights', 0.85);
  camera.position.set(3, 2, 3); tick(1 / 60);
  await renderer.compileAsync(scene, camera); view.render();
  await progress('', 1); document.body.classList.add('ready');
  $('start').onclick = () => { document.body.classList.add('playing'); controls.enabled = true; journal.learn('olenoides', 1); sound.start(); canvas.focus(); };

  let last = performance.now(); const manual = params.has('manual');
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000), real = now - last; last = now; tick(dt); if (guide.open) studio.render(dt); else view.render();
    // If the machine cannot keep up, lower the resolution in steps before anything else.
    if (++frames > 60 && document.visibilityState === 'visible') { slow = slow * 0.97 + real * 0.03; if (slow > 24 && ratio > 0.8) { ratio = Math.max(0.8, ratio * 0.85); renderer.setPixelRatio(ratio); resize(); slow = 12; frames = 0; } }
  };
  if (!manual) renderer.setAnimationLoop(frame);
  (window as any).primordial = { animal, play, guide, studio, journal, terrain, controls, camera, water, renderer, backend: (renderer.backend as any).isWebGPUBackend ? 'webgpu' : 'webgl2', step: (dt: number, n = 1) => { for (let i = 0; i < n; i++) tick(dt); }, render: () => view.render() };
}

main().catch((e) => { console.error(e); document.body.classList.add('failed'); $('status').textContent = 'This browser could not start the 3D view. Try the latest Chrome, Edge or Safari.'; });
