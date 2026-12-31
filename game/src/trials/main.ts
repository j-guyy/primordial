import * as THREE from 'three/webgpu';
import './trials.css';
import { Controls } from '../core/controls.ts';
import { Sound } from '../core/audio.ts';
import { texturesReady } from '../world/textures.ts';
import { blind } from './blind.ts';
import { feeding } from './feeding.ts';
import { $, Panel, Tones, type Stage, type Trial } from './stage.ts';

/** Two rough tests for the Ordovician sea of Morocco. They stand apart from the game and save nothing. */
async function main(): Promise<void> {
  const params = new URLSearchParams(location.search), canvas = $<HTMLCanvasElement>('view'), renderer = new THREE.WebGPURenderer({ canvas, antialias: false, powerPreference: 'high-performance', forceWebGL: params.has('webgl') }); await renderer.init();
  renderer.toneMapping = THREE.AgXToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  let ratio = Math.min(devicePixelRatio, 1.25), trial: Trial | null = null, kind = '', slow = 0, frames = 0;
  const resize = () => { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); if (trial) { const c = trial.camera; c.aspect = innerWidth / innerHeight; c.fov = innerWidth < innerHeight ? 58 : 40; c.updateProjectionMatrix(); } }; addEventListener('resize', resize); resize();
  const sound = new Sound(), tones = new Tones(), hud = new Panel(), controls = new Controls(canvas, $('stick'), (code) => { trial?.key?.(code); }); controls.hold($('up'), 'swim'); controls.hold($('down'), 'dig'); controls.hold($('still'), 'swim'); controls.hold($('hurry'), 'dash');
  const show = (name: string) => { document.body.className = name; };
  const stage: Stage = { renderer, canvas, controls, sound, tones, hud, finish: (html) => { $('result').innerHTML = html; controls.enabled = false; hud.clear(); setTimeout(() => { show(`${kind} over`); $('again').focus(); }, 500); } };
  const begin = async (what: string) => {
    kind = what.startsWith('feed') ? 'feed' : 'blind'; $('again').onclick = () => void begin(what); show('loading'); sound.start(); tones.start(); trial = null; controls.paused = false; $('ask').hidden = true; await new Promise((r) => setTimeout(r, 40));
    const next = what === 'feed-small' ? feeding(stage, 20) : what === 'feed-big' ? feeding(stage, 200) : blind(stage); await texturesReady(); trial = next; resize(); (window as any).trials = { trial, controls, stage }; frames = slow = 0; show(kind);
  };
  for (const b of document.querySelectorAll<HTMLElement>('[data-test]')) b.onclick = () => void begin(b.dataset.test!).catch(fail); $('others').onclick = $('leave').onclick = () => { trial = null; controls.enabled = false; tones.flow(0, 0); show('menu'); };
  $('mute').onclick = () => { sound.toggle(); tones.mute(sound.muted); hud.text('mute', sound.muted ? 'Sound on' : 'Sound off'); };
  let then = performance.now(); const tick = (now: number) => { const real = now - then; then = now; if (!trial) return; const dt = Math.min(0.05, real / 1000); hud.update(dt); trial.update(dt); if (++frames > 50 && document.visibilityState === 'visible') { slow = slow * 0.96 + real * 0.04; if (slow > 26 && ratio > 0.75) { ratio = Math.max(0.75, ratio * 0.85); resize(); slow = 14; frames = 0; } } };
  if (params.has('manual')) (window as any).step = (dt = 1 / 30, n = 1) => { for (let i = 0; i < n; i++) { hud.update(dt); trial?.update(dt); } }; else renderer.setAnimationLoop(tick); show('menu');
}
const fail = (e: unknown) => { console.error(e); document.body.className = 'failed'; $('why').textContent = 'The 3D picture could not start here. Try the page in Chrome, or close other tabs and load it again.'; };
main().catch(fail);
