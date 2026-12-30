import * as THREE from 'three/webgpu';
import './style.css';
import { TrilobiteLife } from './game/play.ts';
import { PikaiaLife } from './game/pikaia-life.ts';
import { AnomalocarisLife } from './game/anomalocaris-life.ts';
import type { Chapter, Sea } from './game/chapter.ts';
import { ANOMALOCARIS_STAGES, PIKAIA_STAGES, STAGES } from './game/life.ts';
import { Journal, LEVELS } from './game/journal.ts';
import { Guide } from './ui/guide.ts';
import { Studio } from './ui/studio.ts';
import { $, Hud } from './ui/hud.ts';
import { CREATURES } from './data/creatures.ts';
import { Terrain, WORLD } from './world/terrain.ts';
import { texturesReady } from './world/textures.ts';
import { buildFlora } from './world/flora.ts';
import { marineSnow, Silt, Water } from './world/water.ts';
import { Flock } from './creature/kit.ts';
import { Community } from './world/community.ts';
import { Ending } from './game/ending.ts';
import { FossilScene } from './ui/fossil.ts';
import { Descent } from './ui/descent.ts';
import { Naturalist } from './game/naturalist.ts';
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
const load = (): { life?: any; lives?: any; journal?: any; animal?: string; fossils?: any; calm?: boolean } => { try { const v = JSON.parse(localStorage.getItem(SAVE) ?? '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };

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

  // Sponges stop each animal by its own shape (see Solids); this only keeps it inside the level.
  const within = (edge: number) => (p: THREE.Vector3) => { const d = Math.hypot(p.x, p.z); if (d > edge) { p.x *= edge / d; p.z *= edge / d; } };

  const act: Record<string, () => void> = {
    KeyL: () => { water.lampOn = !water.lampOn; $('lamp').setAttribute('aria-pressed', String(water.lampOn)); },
    KeyM: () => { sound.toggle(); $('sound').setAttribute('aria-pressed', String(!sound.muted)); },
    KeyC: () => guide.toggle(true, fresh()),
    KeyH: () => document.body.classList.toggle('clean'),
  };
  const controls = new Controls(canvas, $('stick'), (code) => { if (!ending.running || code === 'KeyM') act[code]?.(); });
  controls.hold($('swim'), 'swim'); controls.hold($('dig'), 'dig'); controls.hold($('moult'), 'moult'); controls.hold($('dash'), 'dash');

  const saved = load(), journal = new Journal(saved.journal), hud = new Hud();
  // Saves from the first build held only the trilobite's life.
  const lives: Record<string, any> = saved.lives && typeof saved.lives === 'object' ? { ...saved.lives } : saved.life ? { olenoides: saved.life } : {};
  const community = new Community(terrain, flora.obstacles, flora.solids, flora.stem, silt.puff, quality === 'high' ? 1 : 0.55, quality === 'high' ? 1 : 0.7); scene.add(community.root);
  const sea: Sea = { community, terrain, silt, rocks: flora.obstacles, near: within(WORLD / 2 - 9), far: within(400), solids: flora.solids, controls, hud, sound, journal, texture: preset.texture / 2, calm: saved.calm === true,
    clear: (b) => { const A = b.anatomy, S = b.size, p = b.position; for (let i = 0; i < 20; i++) { const r = flora.solids.brace(p, b.yaw, A.half * S, A.width * S, p.y - 0.6 * S, p.y + 1.1 * S); if (r.fits) { b.yaw = r.yaw; b.place(p.x, p.z, b.yaw); return true; } b.yaw = r.yaw; } return false; } };
  const KINDS = { olenoides: { make: TrilobiteLife, stages: STAGES }, pikaia: { make: PikaiaLife, stages: PIKAIA_STAGES }, anomalocaris: { make: AnomalocarisLife, stages: ANOMALOCARIS_STAGES } }; type Kind = keyof typeof KINDS;
  const made = new Map<Kind, Chapter>(); let play!: Chapter, steps = 0;
  const guide = new Guide(journal), studio = new Studio(renderer, quality, preset.texture / 2, scene.environment, canvas, () => guide.open);
  const fossils: Record<string, { id: string; length: number; scar: number }> = saved.fossils && typeof saved.fossils === 'object' ? Object.fromEntries(Object.entries(saved.fossils as Record<string, any>).filter(([k, v]) => k in KINDS && v?.length > 0).map(([k, v]) => [k, { id: k, length: Number(v.length), scar: k === 'olenoides' ? Number(v.scar) || 0 : 0 }])) : {};
  const store = () => { for (const [id, c] of made) lives[id] = c.life.save(); try { localStorage.setItem(SAVE, JSON.stringify({ lives, journal: journal.save(), fossils, calm: sea.calm, animal: play.id })); } catch { /* playing without saving still works */ } };
  const probe = new THREE.Vector3(), onScreen = (p: THREE.Vector3) => { probe.copy(p).project(camera); return Math.abs(probe.x) < 0.95 && Math.abs(probe.y) < 0.95 && probe.z < 1; };
  const naturalist = new Naturalist(journal, community, onScreen);
  const describe = () => { for (const b of document.querySelectorAll<HTMLButtonElement>('#choose button')) { const id = b.dataset.id as Kind, l = lives[id], n = KINDS[id].stages, at = n[l?.stage] ? l.stage : 0; b.querySelector('small')!.textContent = at === n.length - 1 ? 'Fully grown' : l && (at > 0 || l.eaten > 0) ? `${n[at].name}, ${n[at].length} cm` : 'New life'; b.setAttribute('aria-pressed', String(id === play.id)); } $('start').textContent = lives[play.id]?.stage > 0 || lives[play.id]?.eaten > 0 ? 'Continue' : 'Start'; };

  /** Puts one animal in the water and hides the others. Each is built the first time it is chosen. */
  const choose = (id: Kind) => {
    if (play) play.leave();
    let c = made.get(id); if (!c) { c = new KINDS[id].make(sea, lives[id] ?? null); c.onScreen = onScreen; c.onSave = store; c.onEnd = () => ending.begin(c!); made.set(id, c); scene.add(c.root); }
    else if (!c.life.alive) c.begin(); else { controls.reset(c.view.yaw); community.gather(c.view.position.x, c.view.position.z, c.roam.near, c.roam.far, c.roam.edge); }
    play = c; steps = c.view.steps; for (const x of made.values()) x.root.visible = x === c; document.body.classList.remove('card'); hud.clear();
    hud.flag('energy', 'show', false); hud.flag('moult', 'show', false);
    const word = { KeyW: id === 'olenoides' ? 'walk' : 'swim' }.KeyW;
    $('help').innerHTML = [`W-A-S-D ${word}`, ...c.keys.split(', '), 'C creatures', 'Drag look', 'Scroll zoom', 'H hide this'].map((k) => { const i = k.indexOf(' '); return `<span><b>${k.slice(0, i).replace(/-/g, ' ')}</b> ${k.slice(i + 1)}</span>`; }).join('');
    for (const [el, label] of [['swim', c.buttons.swim], ['dig', c.buttons.dig], ['moult', c.buttons.action], ['dash', c.buttons.dash]]) { $(el).textContent = label; $(el).hidden = !label; }
    canvas.setAttribute('aria-label', `${CREATURES.find((x) => x.id === id)!.name} in the Cambrian sea`); describe();
  };
  const first = (saved.animal && saved.animal in KINDS ? saved.animal : 'olenoides') as Kind; choose(first);
  $('choose').onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (b && b.dataset.id !== play.id) choose(b.dataset.id as Kind); };
  const ending = new Ending(sea, scene, water, quality === 'high' ? 1 : 0.6, () => new FossilScene(renderer, quality, preset.texture / 2, scene.environment, canvas, () => ending.inRock));
  ending.onFound = (r) => { fossils[r.id] = r; store(); };
  ending.onBack = () => { if (guide.open) { $('closebook').focus(); return; } play.begin(); canvas.focus(); };
  ending.onOver = () => { const l = play.life; l.stage = l.eaten = l.deaths = l.scar = 0; play.leave(); lives[play.id] = null; made.get(play.id as Kind)?.root.removeFromParent(); made.delete(play.id as Kind); controls.enabled = false; document.body.classList.remove('playing', 'card'); const id = play.id as Kind; choose(id); store(); $('start').focus(); };
  guide.hasFossil = (id) => !!fossils[id]; guide.onFossil = (id) => { if (fossils[id]) ending.show(fossils[id]); }; $('end').onclick = () => play.onEnd();
  const calmly = () => { $('calm').setAttribute('aria-pressed', String(sea.calm)); $('calm').querySelector('span')!.textContent = sea.calm ? 'On. Nothing hunts you, and you never starve.' : 'Off. Hunters will chase you.'; }; calmly();
  $('calm').onclick = () => { sea.calm = !sea.calm; calmly(); store(); };
  let latest = '';
  journal.onNew = (id, level) => { const c = CREATURES.find((x) => x.id === id)!; latest = id; guide.count(); sound.cue('find'); hud.toast(`<b>${LEVELS[level]}: <i>${c.name}</i></b> ${phone ? 'Tap Creatures to read more.' : 'Press C to read more.'}`); store(); };
  guide.onToggle = (open) => { controls.paused = open; if (open) latest = ''; };
  const fresh = () => latest || undefined; // open at whatever was just discovered
  $('book').onclick = () => guide.toggle(true, fresh());
  guide.onShow = (id) => studio.show(id);
  if (journal.met > 0) $('fresh').hidden = false;
  let sure = false; $('fresh').onclick = () => { if (!sure) { sure = true; $('fresh').textContent = 'Erase every life and the database?'; return; } try { localStorage.removeItem(SAVE); } catch { /* nothing was stored */ } location.reload(); };

  $('lamp').onclick = act.KeyL; $('sound').onclick = act.KeyM;
  $('quality').textContent = quality === 'high' ? 'Graphics: high' : 'Graphics: light';
  $('quality').onclick = () => { const next = quality === 'high' ? 'low' : 'high'; try { localStorage.setItem('primordial.quality', next); location.reload(); } catch { location.search = `?quality=${next}`; } };

  // The zoom from the ancient Earth down to this sea. It opens every new life once a visit, and can be asked for again.
  const PLACE = 'burgess', descent = new Descent(renderer, quality); let flown = false;
  descent.onHeight = (km) => sound.wind(km > 60 ? 0.02 : 0.9 / (1 + km / 9));
  let slow = 0, frames = 0;
  const tick = (dt: number) => {
    if (descent.running) { descent.update(dt); return; }
    if (guide.open || ending.inDark || ending.inRock) { ending.update(dt, camera); if (ending.running) sound.update(dt, { digging: 0, swimming: 0, threat: 0, size: 1 }); return; } // reading pauses the sea
    const input = controls.read(); play.eye.copy(camera.position); play.tick(dt);
    // Everything about the camera follows the size of the animal, so that a young one sees a bigger world.
    const at = play.view, scale = at.scale; Object.assign(Flock.eye, { x: camera.position.x, y: camera.position.y, z: camera.position.z }); community.update(dt, at.position, [...play.dangers, ...ending.danger, { ...Flock.eye, speed: 0, reach: 3 + scale * 3 }], play.roam.near, play.roam.far, play.roam.edge); if (controls.enabled && play.life.alive && !ending.running) naturalist.update(dt, at.position, scale, play.id); controls.scale = view.scale.value = snow.scale.value = scale;
    controls.update(dt, camera, at.position, at.yaw, Math.hypot(input.x, input.z) > 0.05, terrain, flora.obstacles);
    water.update(dt, at.position, camera, scale); snow.centre.value.copy(camera.position).lerp(at.position, 0.6); silt.update(dt, camera); flora.update(camera.position);
    ending.update(dt, camera); hud.flag('end', 'show', play.life.adult && play.life.alive && !ending.running);
    view.focus.value = Math.max(1.2, camera.position.distanceTo(at.position) - scale);
    if (at.steps !== steps) { sound.step((input.run ? 0.9 : 0.55) * at.weight); steps = at.steps; }
    sound.update(dt, { digging: at.digging, swimming: at.swimming, threat: hud.danger, size: scale });
  };

  await progress('Painting mud and shell', 0.78); await texturesReady();
  await progress('Adjusting the lights', 0.85);
  camera.position.set(3, 2, 3); tick(1 / 60);
  await renderer.compileAsync(scene, camera); view.render();
  await progress('', 1); document.body.classList.add('ready');
  const dive = async () => { sound.start(); await descent.play(PLACE); flown = true; sound.wind(0); controls.sink = 1; };
  const enter = () => { document.body.classList.add('playing'); controls.enabled = true; journal.learn(play.id, 1); store(); sound.start(); canvas.focus(); };
  $('start').onclick = async () => { if (descent.busy) return; const l = play.life; if (!flown && !(l.stage > 0 || l.eaten > 0)) await dive(); enter(); };
  $('journey').onclick = async () => { if (!descent.busy) { await dive(); $('journey').focus(); } };
  void descent.prepare(PLACE).catch(() => { /* Start tries again */ });
  $('change').onclick = () => { store(); play.leave(); controls.enabled = false; document.body.classList.remove('playing', 'card'); if (!play.life.alive) play.begin(); $('fresh').hidden = false; describe(); $('start').focus(); };

  const draw = (dt: number) => { if (descent.running) descent.render(); else if (ending.inRock) ending.render(dt); else if (ending.inDark) return; else if (guide.open) studio.render(dt); else view.render(); };
  let last = performance.now(); const manual = params.has('manual');
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000), real = now - last; last = now; tick(dt); draw(dt);
    // If the machine cannot keep up, lower the resolution in steps before anything else.
    if (++frames > 60 && document.visibilityState === 'visible') { slow = slow * 0.97 + real * 0.03; if (slow > 24 && ratio > 0.8) { ratio = Math.max(0.8, ratio * 0.85); renderer.setPixelRatio(ratio); resize(); slow = 12; frames = 0; } }
  };
  if (!manual) renderer.setAnimationLoop(frame);
  (window as any).primordial = { get play() { return play; }, get animal() { return (play as any).player; }, choose, ending, descent, community, guide, studio, journal, terrain, controls, camera, water, renderer, backend: (renderer.backend as any).isWebGPUBackend ? 'webgpu' : 'webgl2', view, step: (dt: number, n = 1) => { for (let i = 0; i < n; i++) tick(dt); }, render: () => draw(1 / 60) };
}

main().catch((e) => { console.error(e); document.body.classList.add('failed'); $('status').textContent = 'This browser could not start the 3D view. Try the latest Chrome, Edge or Safari.'; });
