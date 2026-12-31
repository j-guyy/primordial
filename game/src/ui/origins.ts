import type * as THREE from 'three/webgpu';
import type { Sound } from '../core/audio.ts';
import type { Quality } from '../core/view.ts';
import { smooth } from '../core/noise.ts';
import { FILM, FILM_WORDS, FIRST, LOOKS, REAL, said, STEPS, yearAt, YEARS, YEARS_WORDS } from '../data/origins.ts';
import { FirstCells, type Happening } from '../game/first-cells.ts';
import { CellView } from './cells.ts';
import { Genesis } from './genesis.ts';
import { Glimpse } from './glimpse.ts';
import { $ } from './hud.ts';

type Act = 'film' | 'cells' | 'years' | 'real' | 'over';
const MOVE: Record<string, [number, number]> = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const TOLD: Partial<Record<Happening, string>> = {
  lost: 'That bubble is gone. You go on as another.', learn: 'You lived through it, and you remember that virus. All your daughters will too.', burst: '', open: 'One line of cells becomes many. Lead them out into the sea.',
};

/** The opening of the game: the Earth and the Moon are born, you play as the first cells, and the years run on to the Cambrian. Every part can be skipped. */
export class Origins {
  private genesis: Genesis; private cells: CellView | null = null; private glimpse: Glimpse | null = null; /** What the years show from close by now, if anything. */ private look: 'mats' | 'pair' | 'garden' | null = null; private ready: Promise<void> = Promise.resolve(); readonly game = new FirstCells(); act: Act = 'film'; private time = 0; private said = ''; private keys = new Set<string>(); private hand: [number, number] | null = null; private pressing = false; private wait = 0; private next = -1; private done: () => void = () => {}; private off = new AbortController(); private told = 0; private split = false;
  constructor(private renderer: THREE.WebGPURenderer, private quality: Quality, private canvas: HTMLElement, private sound: Sound) { this.genesis = new Genesis(renderer, quality); }

  /** Makes everything ready, then plays, and resolves when the title page may come. */
  async play(): Promise<void> {
    document.body.classList.add('origins'); this.listen(); this.say('', ''); await this.genesis.warm(); document.body.classList.add('begun'); this.canvas.focus({ preventScroll: true }); // not a button, or the first press of Space would skip it all
    const end = new Promise<void>((r) => { this.done = r; }); this.go('film'); this.ready = this.build().catch((e) => { console.warn('The first cells could not be shown.', e); this.finish(); }); await end;
  }
  /** The level is made while the film runs. */
  private async build(): Promise<void> { const c = await CellView.make(this.renderer, this.quality); if (this.act === 'over') { c.dispose(); return; } await c.warm(this.game); this.cells = c; }
  /** The looks from close by come much later, so they are made in the dark moment between two steps of the level and while the second is played, where a hitch does no harm. Without them the years are seen from space. */
  private asked = false; private async later(): Promise<void> { if (this.asked) return; this.asked = true; try { const g = await Glimpse.make(this.renderer, this.quality); if ((this.act as Act) === 'over') g.dispose(); else this.glimpse = g; } catch (e) { console.warn('The looks from close by could not be made.', e); } }
  private listen(): void {
    const o = { signal: this.off.signal }; $('oskip').onclick = () => this.skip(); $('oall').onclick = () => this.finish(); $('onext').onclick = () => this.finish(); $('osound').onclick = () => { if (this.heard) this.sound.toggle(); this.hear(); $('osound').setAttribute('aria-pressed', String(!this.sound.muted)); if (this.act === 'cells') this.canvas.focus(); };
    addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; const button = (e.target as HTMLElement).tagName === 'BUTTON'; this.hear(); if (e.code === 'KeyM') { $('osound').click(); return; } if (e.code === 'Escape' && !e.repeat) { if (this.act !== 'cells') this.skip(); return; } if (this.act !== 'cells') return; if (MOVE[e.code]) { e.preventDefault(); this.keys.add(e.code); this.hand = null; } if (e.code === 'Space' && !button) { e.preventDefault(); this.keys.add('Space'); } }, o);
    addEventListener('keyup', (e) => this.keys.delete(e.code), o); addEventListener('blur', () => { this.keys.clear(); this.hand = null; this.pressing = false; }, o);
    const c = this.canvas; c.addEventListener('pointerdown', (e) => { this.hear(); if (this.act === 'cells') this.hand = [e.clientX, e.clientY]; }, o); c.addEventListener('pointermove', (e) => { if (this.hand && (e.buttons || e.pointerType !== 'mouse')) this.hand = [e.clientX, e.clientY]; }, o); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { this.hand = null; }, o);
    $('osplit').addEventListener('pointerdown', () => { this.pressing = true; }, o); $('osplit').addEventListener('click', () => { this.canvas.focus(); }, o); addEventListener('pointerdown', () => this.hear(), { ...o, capture: true });
  }
  /** Browsers allow sound only after the first key or click. */
  private hear(): void { if (this.heard) return; this.heard = true; this.sound.start(); $('osound').setAttribute('aria-pressed', String(!this.sound.muted)); } private heard = false;

  private go(act: Act): void {
    this.act = act; this.time = 0; this.said = ''; const b = document.body.classList; b.remove('ofilm', 'ocells', 'oyears', 'oreal'); b.add(`o${act}`); this.say('', ''); $('oskip').textContent = act === 'film' ? 'Skip to the cells' : 'Skip'; $('oall').hidden = act !== 'film'; $('osplit').hidden = true; this.sound.rumble(0);
    if (act === 'film') this.genesis.set('film', 0); if (act === 'cells') { if (this.cells) this.enter(0); else { this.veil(1, 0); this.say('One moment', ''); void this.ready.then(() => { if (this.act === 'cells') this.enter(0); }); } this.canvas.focus({ preventScroll: true }); } if (act === 'years') { $('ofirst').innerHTML = FIRST.map(([, id]) => `<img src="${import.meta.env.BASE_URL}animals/${id}.webp" alt="">`).join(''); this.canvas.focus({ preventScroll: true }); this.genesis.set('years', 0); this.veil(1, 0); this.veil(0, 1.6); }
    if (act === 'real') { $('ofacts').innerHTML = REAL.map(([sure, tag, text]) => `<li>${text}<span class="proof ${sure}"><b>${tag}</b></span></li>`).join(''); $('oskip').hidden = true; $('onext').focus({ preventScroll: true }); }
  }
  /** On to the next part. */
  skip(): void { if (this.act === 'film') { this.veil(1, 0); this.go('cells'); } else if (this.act === 'cells') this.finish(); else if (this.act === 'years') this.go('real'); else this.finish(); }
  finish(): void { if (this.act === 'over') return; this.act = 'over'; this.off.abort(); this.sound.rumble(0); this.sound.wind(0); $('oskip').hidden = false; document.body.classList.remove('origins', 'begun', 'ofilm', 'ocells', 'oyears', 'oreal'); this.done(); }
  dispose(): void { this.genesis.dispose(); this.cells?.dispose(); this.glimpse?.dispose(); }

  private say(when: string, text: string): void { if (text === this.said && $('owhen').textContent === when) return; $('owhen').textContent = when; if (text === this.said) return; this.said = text; const e = $('owords'); e.classList.remove('on'); void e.offsetWidth; e.textContent = text; e.classList.toggle('on', !!text); }
  private veil(to: number, seconds: number): void { const s = $('oveil').style; s.transition = seconds ? `opacity ${seconds}s` : 'none'; s.opacity = String(to); void $('oveil').offsetWidth; }
  private tip(text: string, long = 5): void { $('otip').textContent = text; $('otip').classList.toggle('show', !!text); this.told = long; }

  private enter(step: number): void { if (step) { this.game.enter(step); void this.later(); } this.cells!.jump(this.game); const s = STEPS[step]; $('ostep').textContent = s.name; $('ocount').textContent = ''; this.say(s.when, s.text); this.wait = 5.2; this.next = -1; this.split = false; this.veil(0, 1.8); }
  private steer(): { x: number; y: number; act: boolean } {
    let x = 0, y = 0; for (const k of this.keys) if (MOVE[k]) { x += MOVE[k][0]; y += MOVE[k][1]; } if (this.hand) { const [a, b] = this.cells!.toward(...this.hand, this.game), l = Math.hypot(a, b); if (l > 0.8) { const k = Math.min(1, l / 4) / l; x = a * k; y = b * k; } }
    const act = this.keys.has('Space') || this.pressing; this.pressing = false; return { x, y, act };
  }

  update(dt: number): void {
    this.time += dt; const t = this.time;
    if (this.act === 'film') {
      this.genesis.set('film', t); const w = FILM_WORDS.filter(([at]) => at <= t).pop(); this.say(w?.[1] ?? '', w?.[2] ?? ''); this.sound.rumble(this.genesis.roar); if (t < FILM - 1.4) this.veil(0, 0); else this.veil(smooth(FILM - 1.4, FILM - 0.1, t), 0); if (t >= FILM) this.go('cells');
    } else if (this.act === 'years') {
      this.genesis.set('years', t); this.closeup(t, dt); const w = YEARS_WORDS.filter(([at]) => at <= t).pop(); this.say(said(yearAt(t)), w?.[1] ?? ''); [...$('ofirst').children].forEach((e, i) => e.classList.toggle('on', t >= FIRST[i][0])); if (t >= YEARS) this.go('real');
    } else if (this.act === 'real') this.genesis.set('years', YEARS + t);
    else if (this.act === 'cells') this.live(dt);
    this.sound.update(dt, { digging: 0, swimming: this.act === 'cells' ? Math.min(0.6, Math.hypot(this.game.me.vx, this.game.me.vy) / 20) : 0, threat: 0, size: 1 });
  }
  private live(dt: number): void {
    if (!this.cells) return; const g = this.game, s = this.steer();
    if (this.next >= 0) { this.wait -= dt; if (this.wait <= 0) { if (this.next > 2) { this.go('years'); return; } this.enter(this.next); } }
    else if (this.wait > 0 && (this.wait -= dt) <= 0) this.say('', '');
    g.update(dt, s);
    for (const h of g.happened.splice(0)) {
      if (h === 'eat') this.sound.step(1.4, 1.8); else if (h === 'chain') { this.sound.cue('eat'); if (g.me.chains === 1) this.tip('A chain that can be copied: a message. Scientists think it was something like RNA.'); } else if (h === 'steal') this.sound.step(0.9, 1.2); else if (h === 'split') { this.sound.cue('find'); this.cells!.swell(); if (g.step === 0 && g.splits === 1) this.tip('One became two, and both hold some of what was inside. Do it once more.'); if (g.step === 1 && g.splits === 1) this.tip('Both halves have a copy of the message. Once more.'); } else if (h === 'hurt') this.sound.thud(0.5, 0, 80); else if (h === 'full') this.sound.cue('find'); else if (h === 'burst') this.sound.cue('crack');
      if (h === 'hurt' && g.step === 1) this.tip('A bubble with more chains is pulling fat out of you. Get away!', 3); if (TOLD[h]) this.tip(TOLD[h]!, 6);
      if (h === 'step') { this.next = g.step + 1; this.wait = 3; this.veil(1, 2.8); } if (h === 'out') { this.next = 3; this.wait = 1.8; this.veil(1, 1.7); }
    }
    if (this.told > 0 && (this.told -= dt) <= 0) this.tip('', 0);
    const k = g.task; $('otask').textContent = k.text; $('ocount').textContent = k.count; $('opart').style.transform = `scaleX(${k.part})`; $('olevel').classList.toggle('ready', k.ready); const ask = g.step === 2 && k.ready; if (ask !== this.split) { this.split = ask; $('osplit').hidden = !ask; } this.cells.update(dt, g, s);
  }
  /** Goes down to the sea floor, or into the water, and back out to space. A short dark moment lies between. */
  private closeup(t: number, dt: number): void {
    const l = LOOKS.find(([from, to]) => t >= from && t < to), what = l && (l[2] === 'pair' ? this.cells : this.glimpse) ? l[2] : null; this.look = what;
    if (t > 1.6) { const near = Math.min(...LOOKS.filter(([, , w]) => w === 'pair' ? this.cells : this.glimpse).flatMap(([a, b]) => [Math.abs(t - a), Math.abs(t - b)]), 9); this.veil(1 - smooth(0.05, 0.45, near), 0); }
    if (what === 'pair') this.cells!.pair(t - l![0], dt); else if (what) this.glimpse!.set(what, t - l![0], dt);
  }
  render(): void { if (this.act === 'cells') this.cells?.render(); else if (this.act === 'years' && this.look) { if (this.look === 'pair') this.cells!.render(); else this.glimpse!.render(); } else this.genesis.render(); }
}
