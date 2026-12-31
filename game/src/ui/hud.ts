import { clamp } from '../core/noise.ts';

export const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** Everything drawn over the picture while playing. Values are only written when they change. */
export class Hud {
  private last = new Map<string, string>(); private queue: { html: string; time: number }[] = []; private toastLeft = 0; private tipUntil = 0; private clock = 0;

  private set(id: string, key: string, value: string, apply: (el: HTMLElement) => void): void { if (this.last.get(id + key) !== value) { this.last.set(id + key, value); apply($(id)); } }
  text(id: string, value: string): void { this.set(id, 't', value, (e) => (e.textContent = value)); }
  bar(id: string, value: number): void { const v = clamp(value).toFixed(3); this.set(id, 'b', v, (e) => (e.style.transform = `scaleX(${v})`)); }
  flag(id: string, name: string, on: boolean): void { this.set(id, name, String(on), (e) => e.classList.toggle(name, on)); }

  /** The one line of advice, as trusted markup from this code, at the bottom. A tip with a time stays at least that long over a lesser one. */
  /** While true, only `say` gets through: the ending is no time for hints. */
  quiet = false;
  say(text: string, seconds: number): void { const q = this.quiet; this.quiet = false; this.tip(text, seconds); this.quiet = q; }
  /** What to do in the last chapter: shown whenever there is no other advice. */ lesson = '';
  tip(text: string, seconds = 0): void { if (!text && !this.quiet) text = this.lesson; if (this.quiet && text) return; if (seconds === 0 && this.clock < this.tipUntil) return; if (seconds) this.tipUntil = this.clock + seconds; this.set('tip', 'h', text, (e) => { if (text) e.innerHTML = text; }); this.flag('tip', 'show', !!text); }
  /** Whether a tip is still being read. */
  get busy(): boolean { return this.clock < this.tipUntil; }
  toast(html: string, time = 4.5): void { if (!this.quiet) this.queue.push({ html, time }); }

  /** An arc at the edge of the picture that points to a hunter. `angle` is clockwise from straight ahead. */
  /** How close to being caught, as last shown. */
  danger = 0;
  threat(angle: number, level: number): void { this.danger = level; const v = level.toFixed(2), a = angle.toFixed(2); this.set('threat', 'o', v, (e) => (e.style.opacity = v)); if (level > 0) this.set('threat', 'a', a, (e) => (e.style.transform = `rotate(${a}rad)`)); }

  /** Points to the nearest meal, for a player who is still finding out what to eat, to what the last chapter is about, or with `flee` the way out of water that harms it. Null hides it. */
  scent(angle: number | null, label = 'Food', flee = false): void { if (angle !== null) { this.text('scentof', label); this.flag('scent', 'flee', flee); } this.flag('scent', 'show', angle !== null); if (angle !== null) this.set('scent', 'a', angle.toFixed(2), (e) => { e.style.setProperty('--turn', `${angle.toFixed(2)}rad`); e.style.setProperty('--in', `${47 + Math.abs(Math.sin(angle)) * 16}px`); }); }
  /** The pointer in the corner: which way the river is, in a sea that has one, or another place to make for. */
  river(angle: number | null, label = 'River', flee = false): void { this.text('way', label); this.flag('river', 'flee', flee); this.set('river', 'h', String(angle === null), (e) => { e.hidden = angle === null; }); if (angle !== null) this.set('river', 'a', angle.toFixed(2), (e) => e.style.setProperty('--turn', `${angle.toFixed(2)}rad`)); }

  /** Drops messages that belonged to the animal played before. */
  clear(): void { this.queue.length = 0; this.lesson = ''; this.toastLeft = 0; this.tipUntil = 0; this.flag('toast', 'show', false); this.flag('tip', 'show', false); this.last.delete('tiph'); this.threat(0, 0); this.scent(null); }

  update(dt: number): void {
    this.clock += dt; this.toastLeft -= dt;
    if (this.toastLeft < 0.5) this.flag('toast', 'show', false);
    if (this.toastLeft <= 0 && this.queue.length) { const t = this.queue.shift()!; $('toast').innerHTML = t.html; this.toastLeft = t.time; this.flag('toast', 'show', true); }
  }
}
