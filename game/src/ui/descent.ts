import * as THREE from 'three/webgpu';
import { Globe } from './globe.ts';
import { $ } from './hud.ts';
import { ASIDE, camera, FALL, FLIGHT, frame, LOOK, onGlobe, outside, type Vec } from '../core/flight.ts';
import { smooth } from '../core/noise.ts';
import { iceAt } from '../data/ages.ts';
import { PLACES, SOON, type Place } from '../data/places.ts';

/** How long the light takes to change from the splash to the sea. */
const SPLASH = 1.1, STEADY = matchMedia('(prefers-reduced-motion: reduce)').matches;
const SUN: Vec[] = [[0.75, 0.75, 0.35], [0.22, 0.42, -0.88]], LATER = new THREE.Vector3(...SUN[1]), FLAT = new THREE.Vector3(0, -0.13, -1).normalize();
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The opening of a level: the whole Earth as it was, then a fall through the clouds to the very spot. It knows nothing about the animals. */
export class Descent {
  private globe: Globe | null = null; private place: Place | null = null; private loaded = ''; private warming: Promise<void> = Promise.resolve(); private time = 0; private done: (() => void) | null = null; private axes = frame(0, 0); private said = -1; private tags: { el: HTMLElement; at: Vec }[] = [];
  /** Told how high the camera is, in km, for the sound. */
  onHeight: (km: number) => void = () => {};

  constructor(private renderer: THREE.WebGPURenderer, private detail: 'high' | 'low') { $('dive').onclick = () => this.skip(); addEventListener('keydown', (e) => { if (this.running && e.code === 'Escape') this.skip(); }); }
  get running(): boolean { return !!this.done; }
  /** From the click until the sea is on the screen. */
  get busy(): boolean { return document.body.classList.contains('descent'); }

  /** Fetches the map and builds the globe ahead of time, so that Start does not wait. */
  async prepare(id: string): Promise<void> {
    const place = PLACES[id] ?? SOON[id]; if (this.loaded === id) return this.warming; /* somebody else may have asked first, and it has to be ready */
    const map = await new THREE.TextureLoader().loadAsync(`${import.meta.env.BASE_URL}earth/${place.map}`);
    map.colorSpace = THREE.NoColorSpace; map.generateMipmaps = false; map.minFilter = map.magFilter = THREE.LinearFilter; map.wrapS = THREE.RepeatWrapping;
    this.globe ??= new Globe(this.renderer, this.detail, false, place.ground); this.globe.map.value = map; this.globe.depth.value = place.depth; this.globe.ice.value.set(...iceAt(place.million)); this.axes = frame(place.lat, place.lon); this.place = place; this.loaded = id; this.set(0); await (this.warming = this.globe.warm());
  }

  /** Plays the opening, and resolves at the moment the sea should appear. If the map cannot be had, the level simply begins. */
  async play(id: string): Promise<void> {
    if (this.busy) return; document.body.classList.add('descent');
    try { await this.prepare(id); } catch (e) { console.warn('The opening could not be shown.', e); document.body.classList.remove('descent'); return; }
    const p = this.place!; this.time = 0; this.said = -1; $('era').textContent = p.age; $('spot').querySelector('b')!.textContent = p.name; $('spot').querySelector('span')!.textContent = p.today; $('telling').textContent = ''; if (p.ground) $('source').textContent = `Map: Scotese and Wright 2018, CC BY 4.0, with coasts roughened. Colours, clouds and the lie of the ${p.ground === 'red' ? 'plain' : p.ground === 'wood' || p.ground === 'flood' ? 'forest' : p.ground === 'shore' ? 'shore' : p.ground === 'mud' ? 'mudflat' : 'valley'} are a guess.`; $('splash').style.background = `linear-gradient(${p.water.join(', ')})`;
    for (const t of this.tags) t.el.remove(); this.tags = p.lands.map((l) => { const el = document.createElement('span'); el.className = 'land'; el.textContent = l.name; $('sky').append(el); return { el, at: onGlobe(l.lat, l.lon) }; });
    document.body.classList.add('falling'); $('dive').focus({ preventScroll: true });
    await new Promise<void>((r) => { this.done = r; });
  }
  /** Goes from the globe to the sea without the fall, through a moment of water. */
  async wash(id: string): Promise<void> {
    if (this.busy) return; const s = $('splash'); document.body.classList.add('descent'); s.style.background = `linear-gradient(${(PLACES[id] ?? SOON[id]).water.join(', ')})`; s.style.transition = 'none'; s.style.opacity = '0'; void s.offsetWidth; s.style.transition = 'opacity .45s'; s.style.opacity = '1';
    await new Promise((r) => setTimeout(r, 470)); this.surface();
  }
  skip(): void { if (this.running) this.finish(); }
  private finish(): void {
    const done = this.done!; this.done = null; $('splash').style.opacity = '1'; document.body.classList.remove('falling'); this.surface(); done();
  }
  private surface(): void {
    // The veil is already the colour of the water, so the sea can take over behind it.
    requestAnimationFrame(() => { $('splash').style.transition = `opacity ${SPLASH}s`; $('splash').style.opacity = '0'; });
    setTimeout(() => { document.body.classList.remove('descent'); $('splash').style.transition = ''; }, SPLASH * 1000);
  }

  /** Puts everything where it belongs at this moment of the flight. */
  set(time: number): void {
    const p = this.place!, g = this.globe!, w = innerWidth, h = innerHeight, half = Math.tan((w < h ? 50 : 36) * Math.PI / 360), aspect = w / h;
    this.time = time; const eye = camera(time, outside(Math.atan(half * Math.min(1, aspect))), p.side), at = new THREE.Vector3(...eye.at);
    // Looks at the middle of the Earth from afar, at the spot on the way down, and a little ahead of it at the end.
    const near = smooth(9000, 900, eye.height), ahead = new THREE.Vector3(0, -6371 * (1 - near), 0).sub(at).normalize(), up = new THREE.Vector3(0, near, -1).normalize();
    const off = smooth(3000, 14000, eye.height), aside = ASIDE(aspect).map((v) => v * off) as [number, number];
    // Under the clouds it levels out over the water, and at the last moment it tips over and goes in.
    const level = smooth(60, 1.5, eye.height) * (1 - 0.8 * smooth(0.11, 0.018, eye.height)); ahead.lerp(FLAT, level * 0.8).normalize();
    // The sun moves round from behind the lens to in front of it, so the lands are lit from the side first and the sea glitters at the end.
    g.sun.value.set(...SUN[0]).lerp(LATER, smooth(LOOK, LOOK + FALL * 0.6, time)).normalize();
    g.aim(this.axes, eye.at, eye.height, ahead, up, half, aspect, aside);
    g.trace.value = smooth(3.2, 5, time) * (1 - smooth(LOOK + FALL * 0.24, LOOK + FALL * 0.4, time));

    const right = new THREE.Vector3().crossVectors(ahead, up).normalize(), top = new THREE.Vector3().crossVectors(right, ahead), v = new THREE.Vector3();
    /** Where a point of the frame falls in the picture, or null if it is behind the camera. */
    const screen = (q: THREE.Vector3): [number, number] | null => { v.copy(q).sub(at); const z = v.dot(ahead); return z <= 0 ? null : [w * (0.5 + (v.dot(right) / z / half / aspect + aside[0]) / 2), h * (0.5 - (v.dot(top) / z / half + aside[1]) / 2)]; };
    for (const t of this.tags) {
      const n = new THREE.Vector3(dot(t.at, this.axes.east), dot(t.at, this.axes.up), dot(t.at, this.axes.south)), q = n.clone().multiplyScalar(6371); q.y -= 6371;
      const s = screen(q), facing = v.copy(at).sub(q).normalize().dot(n); t.el.style.opacity = String(s ? smooth(0.12, 0.35, facing) * smooth(0.8, 2, time) * (1 - smooth(LOOK + 0.8, LOOK + 2.6, time)) : 0); if (s) t.el.style.transform = `translate(-50%, -50%) translate(${s[0].toFixed(1)}px, ${s[1].toFixed(1)}px)`;
    }
    const s = screen(new THREE.Vector3()), pin = $('spot'); pin.style.opacity = String(s ? smooth(LOOK - 2.4, LOOK - 1.4, time) * (1 - smooth(LOOK + FALL * 0.62, LOOK + FALL * 0.74, time)) : 0); if (s) pin.style.transform = `translate(${s[0].toFixed(1)}px, ${s[1].toFixed(1)}px)`;
    $('splash').style.opacity = String(smooth(FLIGHT - 0.45, FLIGHT, time)); this.onHeight(eye.height);
  }

  update(dt: number): void {
    if (!this.running) return; const p = this.place!, t = this.time + dt;
    // For people who asked for less motion, the Earth stands still and then gives way to the sea.
    if (STEADY) { this.set(LOOK - 1); this.time = t; } else this.set(t);
    const now = p.words.filter(([at]) => at <= (STEADY ? t * 1.6 : t)).length - 1; if (now !== this.said) { this.said = now; const el = $('telling'); el.classList.remove('on'); void el.offsetWidth; el.textContent = now < 0 ? '' : p.words[now][1]; el.classList.add('on'); }
    if (t >= (STEADY ? 10 : FLIGHT)) this.finish();
  }
  render(): void { this.globe!.render(); }
}
