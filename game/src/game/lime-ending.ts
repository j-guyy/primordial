import * as THREE from 'three/webgpu';
import type { Quality } from '../core/view.ts';
import { clamp, lerp, smooth } from '../core/noise.ts';
import { bench, dateText, epoch, FREED, NOTES, PLACE, PLACE_SOURCE, SINK, SPLIT, STONES, STRIKES, YEARS } from '../data/gogo-burial.ts';
import type { Finale } from '../periods/period.ts';
import type { Remains } from '../ui/fossil.ts';
import { note } from '../ui/guide.ts';
import { $ } from '../ui/hud.ts';
import { Nodule } from '../ui/nodule.ts';
import { flipAlive, hearTruth, tellTruth } from '../ui/truth.ts';
import type { WallCompany } from '../world/gogo.ts';
import type { Danger } from '../world/shoal.ts';
import type { Water } from '../world/water.ts';
import type { Chapter, Sea } from './chapter.ts';

type Act = 'none' | 'sink' | 'years' | 'reveal';
/** The end of a life at Gogo: a body sinks into black mud, a ball of lime closes round it, and a hammer and weak acid bring the bones out again, whole. */
export class LimeEnding implements Finale {
  act: Act = 'none'; time = 0; ready = false; private nodule: Nodule | null = null; private album = false; private chapter: Chapter<any> | null = null; private said = ''; private last: Remains | null = null; private left = 0; private from = 0;
  knows: (id: string) => boolean = () => false; onCard: (id: string) => void = () => {}; aside = false; onOver: () => void = () => {}; onBack: () => void = () => {}; onFound: (r: Remains) => void = () => {};
  constructor(private sea: Sea<WallCompany>, private water: Water, private renderer: THREE.WebGPURenderer, private quality: Quality, private canvas: HTMLElement, private scene: THREE.Scene) {
    $('skip').onclick = () => { if (this.act === 'years' && this.ready) { this.go('reveal'); this.nodule!.start(); } else if (this.act === 'reveal') { this.nodule?.settle(); this.time = Math.max(this.time, FREED + 2.7); } }; $('again2').onclick = () => { this.close(); this.onOver(); }; $('stay').onclick = () => { this.close(); this.onBack(); };
    $('real').onclick = () => this.turn(!this.nodule?.real); hearTruth((id) => this.onCard(id), () => flipAlive(this.nodule!));
  }
  get running(): boolean { return this.act !== 'none'; }
  get inRock(): boolean { return this.act === 'reveal' || this.act === 'years' && this.ready; }
  get inDark(): boolean { return this.act === 'years' && !this.ready; }
  get danger(): Danger[] { return []; }
  private go(act: Act): void { this.act = act; this.time = 0; }

  begin(chapter: Chapter<any>): void {
    if (this.running) return; this.chapter = chapter; this.album = this.ready = false; this.said = ''; const { hud, controls, community: C } = this.sea; hud.clear(); hud.quiet = true; hud.say(STONES[chapter.id].first, 5.5); controls.paused = true; C.quarry = null; C.running = false; C.dismiss(); this.from = C.tide.level; document.body.classList.add('ending'); this.go('sink');
  }
  show(r: Remains): void { if (this.running || !STONES[r.id]) return; this.album = true; this.chapter = null; document.body.classList.add('ending'); this.go('years'); this.time = YEARS; this.build(r); }
  private build(r: Remains): void {
    this.ready = false; // A short wait first, so that the dark screen is drawn before the heavy work starts.
    setTimeout(() => { (async () => { if (this.nodule?.id !== r.id) this.nodule = new Nodule(this.renderer, this.quality, r.id, STONES[r.id], this.canvas, () => this.act === 'reveal' && !this.aside, () => this.scene.environment); await this.nodule.prepare(); if (this.album) this.nodule.settle(); this.write(r); this.ready = true; })().catch((e) => { console.error(e); this.close(); this.onBack(); }); }, 120);
  }
  private write(r: Remains): void {
    this.last = r; const S = STONES[r.id]; $('real').hidden = false; $('real').textContent = 'What was real?'; const l = this.chapter?.life, n = (c: number, one: string, many: string) => `${c} ${c === 1 ? one : many}`, story = l ? `<p>You had ${n(l.eaten, 'meal', 'meals')} and died ${n(l.deaths, 'time', 'times')} on the way here.</p>` : '';
    $('foundtext').innerHTML = `<h2 tabindex="-1">Your fossil</h2><p class="when"><i>${S.name}</i>, ${r.length} cm long. Turn it by dragging.</p>${story}<ul>${[S.note, ...NOTES].map(note).join('')}</ul><p>${PLACE} <a href="${PLACE_SOURCE[1]}" target="_blank" rel="noopener">${PLACE_SOURCE[0]}</a></p><p class="fine">The bones are cut from the game’s own model. They are not a scan of a real fossil.</p>`;
    $('again2').hidden = this.album; $('stay').textContent = this.album ? 'Close' : 'Back to the sea';
  }
  private turn(real: boolean): void { const S = STONES[this.last!.id]; this.nodule!.turn(real); if (!real) this.write(this.last!); else tellTruth(S.fades, S.truth, (id) => !this.album && this.knows(id)); $('found').scrollTop = 0; $('foundtext').querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }); }

  update(dt: number): void {
    if (!this.running) return; this.time += dt; const body = document.body.classList, c = this.chapter, { hud, sound, community: C } = this.sea, t = this.time;
    if (this.act === 'sink' && t > SINK) { const l = c!.life, r: Remains = { id: c!.id, length: l.now.length, scar: 0 }; this.go('years'); this.onFound(r); this.build(r); }
    else if (this.act === 'years' && t > YEARS && this.ready) { this.go('reveal'); this.nodule!.start(); sound.rumble(0); }
    const showing = this.act === 'reveal', told = showing && (this.album || t > FREED + 2.6); if (showing) this.nodule?.update(dt);
    body.toggle('buried', this.act === 'years' || this.act === 'sink' && t > SINK - 1); body.toggle('years', this.act === 'years' && !this.album); body.toggle('ashen', this.act !== 'sink'); body.toggle('found', showing); body.toggle('resting', showing && !told); if (told && !body.contains('told')) setTimeout(() => $('foundtext').querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }), 50); body.toggle('told', told);
    $('veil').style.opacity = String(this.act === 'sink' ? smooth(SINK - 2.2, SINK - 0.3, t) : this.act === 'years' ? (this.ready ? Math.max(clamp(1 - (t - this.left) / 1.2), smooth(YEARS - 0.7, YEARS, t)) : 1) : clamp(1 - t / 1.1)); if (!this.ready) this.left = t;
    if (this.act === 'years') { const part = clamp(t / YEARS); if (this.album) return; const id = this.chapter!.id, text = epoch(STONES[id], part); if (text !== this.said) { this.said = text; $('epoch').textContent = text; } $('ago').textContent = dateText(part); if (this.nodule) this.nodule.age(part); return; }
    if (showing) { const text = told ? '' : bench(this.nodule!.stone).filter(([at]) => at <= t).pop()![1]; if (text !== this.said) { this.said = text; $('piece').innerHTML = text; } $('piece').classList.toggle('show', !!text); if (!this.album) { if (STRIKES.some((h) => t > h && t - dt <= h)) sound.cue(t > SPLIT - 0.05 ? 'split' : 'crack'); if (t > FREED - 3.6 && t - dt <= FREED - 3.6) sound.cue('find'); } return; }
    if (!c) return; const part = t / SINK, y = c.view.position.y; c.lie(part); C.tide.level = Math.max(C.tide.level, lerp(this.from, Math.min(-8, y + 90), smooth(0.02, 0.34, part))); sound.rumble(0.5 * smooth(0, 0.3, part) * smooth(1, 0.8, part)); this.water.cloud(0, 0.5 * smooth(0.4, 1, part)); if (part > 0.48 && part - dt / SINK <= 0.48) hud.say(STONES[c.id].then, 5);
  }
  render(): void { this.nodule?.render(); }
  close(): void { const C = this.sea.community; this.nodule?.turn(false); this.go('none'); C.running = true; C.tide.begin('fall', 12); this.chapter?.lie(-1); $('piece').classList.remove('show'); this.water.cloud(0, 0); this.sea.sound.rumble(0); this.sea.controls.paused = false; document.body.classList.remove('ending', 'buried', 'years', 'ashen', 'found', 'told', 'resting'); $('veil').style.opacity = '0'; this.sea.hud.quiet = false; this.sea.hud.clear(); }
}
