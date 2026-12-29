import * as THREE from 'three/webgpu';
import { Burial, dateText, epoch, YEARS } from './burial.ts';
import type { Chapter, Sea } from './chapter.ts';
import type { Danger } from '../world/shoal.ts';
import type { Water } from '../world/water.ts';
import { Mudflow } from '../world/mudflow.ts';
import { FossilScene, type Remains } from '../ui/fossil.ts';
import { $ } from '../ui/hud.ts';
import { BURIAL_NOTES, PLACE, PLACE_SOURCE, REMAINS } from '../data/burial.ts';
import { note } from '../ui/guide.ts';
import { clamp } from '../core/noise.ts';

/** The way down the slope, from the foot of the escarpment towards the open basin. */
const HEADING = 2.2, STEADY = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Runs the end of a life: the mudflow in the sea, the years in the dark, and the fossil in the rock. */
export class Ending {
  readonly burial = new Burial(); private flow: Mudflow | null = null; private fossil: FossilScene | null = null; private ready = false; private from = new THREE.Vector3(); private album = false; private chapter: Chapter | null = null; private clock = 0; private said = ''; private cracked = false;
  /** `over`: the player wants a new life. `back`: they go on with this one. */
  onOver: () => void = () => {}; onBack: () => void = () => {}; onFound: (r: Remains) => void = () => {};

  constructor(private sea: Sea, private scene: THREE.Scene, private water: Water, private detail: number, private make: () => FossilScene) {
    $('skip').onclick = () => { if (this.ready || this.burial.act !== 'years') this.burial.skip(); };
    $('again2').onclick = () => { this.close(); this.onOver(); }; $('stay').onclick = () => { this.close(); this.onBack(); };
  }
  get running(): boolean { return this.burial.act !== 'none'; }
  /** True while the rock, and not the sea, is on the screen. */
  get inRock(): boolean { return this.burial.act === 'reveal'; }
  get inDark(): boolean { return this.burial.act === 'years'; }

  begin(chapter: Chapter): void {
    if (this.running) return; this.chapter = chapter; this.album = false; this.ready = false; this.burial.begin(chapter.view.scale); this.from.copy(chapter.view.position); this.clock = 0; this.said = ''; this.cracked = false;
    if (!this.flow) { this.flow = new Mudflow(this.detail); this.scene.add(this.flow.group); }
    this.sea.hud.clear(); this.sea.hud.quiet = true; this.sea.hud.say('The mud is trembling. High on the slope behind you, something has given way.', 5); this.sea.sound.rumble(0.3); document.body.classList.add('ending');
  }
  /** Looks at a fossil again from the database. */
  show(remains: Remains): void { if (this.running) return; this.album = true; this.chapter = null; this.clock = 0; this.cracked = true; document.body.classList.add('ending'); this.burial.skip(); this.burial.act = 'years'; this.burial.time = YEARS; this.build(remains, true); }

  private build(remains: Remains, settled = false): void {
    this.ready = false; const go = async () => { this.fossil ??= this.make(); await this.fossil.prepare(remains); if (settled) this.fossil.settle(); this.write(remains); this.ready = true; };
    // A short wait first, so that the dark screen is drawn before the heavy work starts.
    setTimeout(() => go().catch((e) => { console.error(e); this.close(); this.onBack(); }), 120);
  }
  private write(r: Remains): void {
    const it = REMAINS[r.id], life = this.chapter?.life, n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
    const story = life ? `<p>${r.id === 'olenoides' ? `You ate ${n(life.eaten, 'worm', 'worms')}` : r.id === 'pikaia' ? `You took ${n(life.eaten, 'mouthful', 'mouthfuls')} of food` : `You made ${n(life.eaten, 'catch', 'catches')}`} and died ${n(life.deaths, 'time', 'times')} on the way here.${r.id === 'olenoides' && r.scar > 0 ? ' The gap in your shell is still there, where <i>Sidneyia</i> bit you.' : ''}</p>` : '';
    $('foundtext').innerHTML = `<h2 tabindex="-1">Your fossil</h2><p class="when"><i>${it.name}</i>, ${r.length} cm long. ${this.fossil!.ruled}.</p>${story}<ul>${[it.note, ...BURIAL_NOTES].map(note).join('')}</ul><p>${PLACE} <a href="${PLACE_SOURCE[1]}" target="_blank" rel="noopener">${PLACE_SOURCE[0]}</a></p><p class="fine">Most animals left no fossil at all. Yours is made from the animal you played, so its place in the rock is our invention.</p>`;
    $('again2').hidden = this.album; $('stay').textContent = this.album ? 'Close' : 'Back to the sea';
  }

  /** The front, as something for every small animal to flee from. */
  get danger(): Danger[] { const b = this.burial; if (b.act !== 'rumble' && b.act !== 'flow') return []; const p = this.chapter!.view.position; return [{ x: p.x - Math.sin(HEADING) * b.gap, y: p.y, z: p.z - Math.cos(HEADING) * b.gap, speed: 50, reach: 90 * b.scale }]; }

  update(dt: number, camera: THREE.PerspectiveCamera): void {
    const b = this.burial, before = b.act; if (!this.running) return; b.update(dt, this.ready); this.clock += dt; const c = this.chapter, body = document.body.classList, hud = this.sea.hud;
    if (b.act !== before) {
      if (b.act === 'flow') hud.say('A mudflow. You cannot outrun it.', 5);
      if (b.act === 'under') { this.sea.controls.paused = true; hud.clear(); }
      if (b.act === 'years') { const l = c!.life, r = { id: c!.id, length: l.now.length, scar: l.scar }; this.onFound(r); this.build(r); }
      if (b.act === 'reveal') { this.sea.sound.rumble(0); this.sea.sound.wind(1); this.flow && (this.flow.group.visible = false); setTimeout(() => $('foundtext').querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }), 50); }
    }
    body.toggle('buried', b.act === 'under' && b.time > 0.6 || b.act === 'years'); body.toggle('years', b.act === 'years' && !this.album); body.toggle('found', b.act === 'reveal'); body.toggle('told', b.act === 'reveal' && this.fossilTime > (this.album ? 0 : 6.5));
    $('veil').style.opacity = b.act === 'reveal' ? String(1 - clamp(b.time / 1.4)) : b.act === 'years' ? '1' : String(b.dark);
    if (b.act === 'years' && !this.album) { const part = clamp(b.time / YEARS), text = epoch(part); if (text !== this.said) { this.said = text; $('epoch').textContent = text; } $('ago').textContent = dateText(part); }
    if (b.act === 'reveal') { this.fossilTime += dt; if (!this.cracked && this.fossilTime > 1.7) { this.cracked = true; this.sea.sound.cue('split'); } return; }
    this.fossilTime = 0; if (!c || b.act === 'years') return;

    // In the sea: move the wall, thicken the water, shake the ground, and carry the animal off.
    const p = c.view.position, sx = Math.sin(HEADING), cz = Math.cos(HEADING), back = (camera.position.x - p.x) * sx + (camera.position.z - p.z) * cz, passed = b.act === 'under' ? -b.time * 46 * b.scale : b.gap;
    if (b.act !== 'under') this.from.copy(p); const floor = this.sea.terrain.height(this.from.x, this.from.z);
    this.flow!.set(dt, this.from.x - sx * passed, floor - 3 * b.scale, this.from.z - cz * passed, HEADING, 52 * b.scale); this.water.cloud(b.murk(back), b.dark);
    this.sea.sound.rumble(0.25 + 0.75 * b.shake * (b.act === 'under' ? 0.6 + 0.4 * (1 - b.dark) : 1));
    if (b.act !== 'under') for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28, r = (4 + Math.random() * 26) * b.scale, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (Math.random() < b.shake * 0.7) this.sea.silt.puff(x, this.sea.terrain.height(x, z) + 0.1, z, 0.3 + b.shake * 0.6); }
    else c.swept(dt, sx, cz, 30 * b.scale * Math.max(0, 1 - b.time / 3), b.time);
    c.life.grace = Math.max(c.life.grace, 5); c.life.energy = Math.max(c.life.energy, 0.5);
    if (!STEADY) { const s = b.shake * 0.14 * b.scale, t = this.clock; camera.position.x += Math.sin(t * 41) * s; camera.position.y += Math.sin(t * 53 + 1) * s; camera.position.z += Math.sin(t * 47 + 2) * s; camera.rotateZ(Math.sin(t * 37) * b.shake * 0.006); }
  }
  private fossilTime = 0;
  render(dt: number): void { this.fossil?.render(dt); }

  /** Everything back as it was. */
  close(): void { this.burial.stop(); this.water.cloud(0, 0); if (this.flow) this.flow.group.visible = false; this.sea.sound.rumble(0); this.sea.sound.wind(0); this.sea.controls.paused = false; document.body.classList.remove('ending', 'buried', 'years', 'found', 'told'); $('veil').style.opacity = '0'; this.sea.hud.quiet = false; this.sea.hud.clear(); }
}
