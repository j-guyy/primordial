import type * as THREE from 'three/webgpu';
import type { Quality } from '../core/view.ts';
import { clamp, smooth } from '../core/noise.ts';
import { date, DYING, epoch, GRAVES, PEEL, POUR, READY, SPLIT, STRIKES, workshop, YEARS } from '../data/rift-burial.ts';
import type { Rift } from '../data/rift-skeleton.ts';
import type { Finale } from '../periods/period.ts';
import { Cast } from '../ui/cast.ts';
import type { Remains } from '../ui/fossil.ts';
import { note } from '../ui/guide.ts';
import { $ } from '../ui/hud.ts';
import { flipAlive, hearTruth, tellTruth } from '../ui/truth.ts';
import type { RiftCompany } from '../world/rift.ts';
import type { Danger } from '../world/shoal.ts';
import type { Water } from '../world/water.ts';
import type { Chapter, Sea } from './chapter.ts';

type Act = 'none' | 'dying' | 'years' | 'reveal';
/** How long the picture is black while the years in between pass. */ const GAP = 0.9;
/** The end of a life at the Sakamena lake: a storm, the mud at the bottom, a lump of lime, and the print in it that is cast in rubber today. */
export class RiftEnding implements Finale {
  act: Act = 'none'; time = 0; ready = false; private cast: Cast | null = null; private album = false; private chapter: Chapter<any> | null = null; private said = ''; private last: Remains | null = null; private left = 0;
  knows: (id: string) => boolean = () => false; onCard: (id: string) => void = () => {}; aside = false; onOver: () => void = () => {}; onBack: () => void = () => {}; onFound: (r: Remains) => void = () => {};
  constructor(private sea: Sea<RiftCompany>, private water: Water, private renderer: THREE.WebGPURenderer, private quality: Quality, private canvas: HTMLElement, private scene: THREE.Scene) {
    $('skip').onclick = () => { if (this.act === 'dying') this.time = Math.max(this.time, DYING); else if (this.act === 'years' && this.ready) { this.go('reveal'); this.cast!.start(); } else if (this.act === 'reveal') { this.cast?.settle(); this.time = Math.max(this.time, READY + 1.6); } }; $('again2').onclick = () => { this.close(); this.onOver(); }; $('stay').onclick = () => { this.close(); this.onBack(); };
    $('real').onclick = () => this.turn(!this.cast?.real); hearTruth((id) => this.onCard(id), () => flipAlive(this.cast!));
  }
  get running(): boolean { return this.act !== 'none'; }
  get inRock(): boolean { return this.act === 'reveal' || this.act === 'years' && this.ready; }
  get inDark(): boolean { return this.act === 'years' && !this.ready; }
  get danger(): Danger[] { return []; }
  private go(act: Act): void { this.act = act; this.time = 0; }

  begin(chapter: Chapter<any>): void { if (this.running) return; this.chapter = chapter; this.album = this.ready = false; this.said = ''; const { hud, controls } = this.sea; hud.clear(); hud.quiet = true; controls.paused = true; document.body.classList.add('ending'); this.go('dying'); }
  show(r: Remains): void { if (this.running || !GRAVES[r.id as Rift]) return; this.album = true; this.chapter = null; document.body.classList.add('ending'); this.go('years'); this.time = YEARS; this.build(r); }
  private build(r: Remains): void {
    this.ready = false; // A short wait first, so that the dark screen is drawn before the heavy work starts.
    setTimeout(() => { (async () => { if (this.cast?.id !== r.id) this.cast = new Cast(this.renderer, this.quality, r.id as Rift, this.canvas, () => this.act === 'reveal' && !this.aside, () => this.scene.environment); await this.cast.prepare(); if (this.album) this.cast.settle(); this.write(r); this.ready = true; })().catch((e) => { console.error(e); this.close(); this.onBack(); }); }, 120);
  }
  private write(r: Remains): void {
    this.last = r; const S = GRAVES[r.id as Rift]; $('real').hidden = false; $('real').textContent = 'What was real?'; const l = this.chapter?.life, n = (c: number, one: string, many: string) => `${c} ${c === 1 ? one : many}`, story = l ? `<p>You had ${n(l.eaten, 'meal', 'meals')} and died ${n(l.deaths, 'time', 'times')} on the way here.</p>` : '';
    $('foundtext').innerHTML = `<h2 tabindex="-1">Your fossil</h2><p class="when"><i>${S.name}</i>. ${S.measure(r.length)}. Turn it by dragging.</p>${story}<ul>${[S.note, ...S.notes].map(note).join('')}</ul><p>${S.place} <a href="${S.proof[1]}" target="_blank" rel="noopener">${S.proof[0]}</a></p><p class="fine">The print and its cast are drawn for the game, after the shape of the animal you played. They are not a scan of a real fossil.</p>`;
    $('again2').hidden = this.album; $('stay').textContent = this.album ? 'Close' : 'Back to the lake';
  }
  private turn(real: boolean): void { const S = GRAVES[this.last!.id as Rift]; this.cast!.turn(real); if (!real) this.write(this.last!); else tellTruth(S.fades, S.truth, (id) => !this.album && this.knows(id)); $('found').scrollTop = 0; $('foundtext').querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }); }

  update(dt: number): void {
    if (!this.running) return; const before = this.time; this.time += dt; const body = document.body.classList, c = this.chapter, { hud, sound, community: C } = this.sea, t = this.time, past = (at: number) => t > at && before <= at;
    if (this.act === 'dying' && t > DYING) { const l = c!.life, r: Remains = { id: c!.id, length: l.now.length, scar: 0 }; C.gloom = 0; sound.rumble(0); this.go('years'); this.onFound(r); this.build(r); }
    else if (this.act === 'years' && t > YEARS && this.ready) { this.go('reveal'); this.cast!.start(); }
    const showing = this.act === 'reveal', told = showing && (this.album || t > READY + 1.5); if (showing) this.cast?.update(dt);
    body.toggle('held', this.act === 'dying'); body.toggle('buried', this.act === 'years' || this.act === 'dying' && t > DYING - 1); body.toggle('years', this.act === 'years' && !this.album); body.toggle('ashen', this.act !== 'dying'); body.toggle('found', showing); body.toggle('resting', this.act === 'dying' || showing && !told); if (told && !body.contains('told')) setTimeout(() => $('foundtext').querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }), 50); body.toggle('told', told);
    $('veil').style.opacity = String(this.act === 'dying' ? Math.max(smooth(0, GAP * 0.7, t) * (1 - smooth(GAP * 1.2, GAP * 2.6, t)), smooth(DYING - 1.6, DYING - 0.2, t)) : this.act === 'years' ? (this.ready ? Math.max(clamp(1 - (t - this.left) / 1.2), smooth(YEARS - 0.7, YEARS, t)) : 1) : clamp(1 - t / 1.1)); if (!this.ready) this.left = t;
    if (this.act === 'years') { if (this.album) return; const part = clamp(t / YEARS), id = c!.id as Rift, text = epoch(id, part); if (text !== this.said) { this.said = text; $('epoch').textContent = text; } $('ago').textContent = date(id, part); this.cast?.age(part); return; }
    if (showing) { const text = told ? '' : workshop(this.cast!.id).filter(([at]) => at <= t).pop()![1]; if (text !== this.said) { this.said = text; $('piece').innerHTML = text; } $('piece').classList.toggle('show', !!text); if (!this.album) { for (const h of STRIKES) if (past(h)) sound.cue(h === SPLIT ? 'split' : 'crack'); if (past(POUR + 0.8)) sound.step(0.5, 0.5); if (past(PEEL + 0.5)) sound.step(0.7, 0.7); if (past(PEEL + 2.4)) sound.cue('find'); } return; }
    if (!c || t < GAP) return; const part = clamp((t - GAP) / (DYING - GAP)), words = GRAVES[c.id as Rift].dying.filter(([at]) => at <= part).pop()![1]; if (words !== this.said) { this.said = words; hud.clear(); hud.say(words, 6); }
    const k = (C.gloom = Math.max(0.01, smooth(0.12, 0.36, part))), lit = C.flash; c.lie(part); c.life.grace = 5; const under = clamp(-c.view.position.y / 260); this.water.cloud(under * k * 0.36, (0.26 - 0.24 * lit) * k + 0.25 * under * smooth(0.5, 1, part), under * 0.5, 0.55 * k * (1 - under), (0.55 - 0.45 * lit) * k * (1 - under)); sound.rumble((0.2 + 0.4 * smooth(0.25, 0.6, part)) * k);
  }
  render(): void { this.cast?.render(); }
  close(): void { this.cast?.turn(false); this.go('none'); this.sea.community.gloom = 0; this.chapter?.lie(-1); $('piece').classList.remove('show'); this.water.cloud(0, 0); this.sea.sound.rumble(0); this.sea.controls.paused = false; document.body.classList.remove('ending', 'held', 'buried', 'years', 'ashen', 'found', 'told', 'resting'); $('veil').style.opacity = '0'; this.sea.hud.quiet = false; this.sea.hud.clear(); }
}
