import { clamp } from '../core/noise.ts';
import { Advice, Finds, type Rank } from '../game/coach.ts';

export const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** Everything drawn over the picture while playing. Values are only written when they change. */
export class Hud {
  private last = new Map<string, string>(); private queue: { html: string; time: number; find?: boolean }[] = []; private toastLeft = 0; private advice = new Advice(); private finds = new Finds(); private shown = new Map<string, number>();

  private set(id: string, key: string, value: string, apply: (el: HTMLElement) => void): void { if (this.last.get(id + key) !== value) { this.last.set(id + key, value); apply($(id)); } }
  text(id: string, value: string): void { this.set(id, 't', value, (e) => (e.textContent = value)); }
  /** Trusted markup from this code. */ html(id: string, value: string): void { this.set(id, 't', value, (e) => (e.innerHTML = value)); }
  bar(id: string, value: number): void { const v = clamp(value).toFixed(3); this.shown.set(id, clamp(value)); this.set(id, 'b', v, (e) => (e.style.transform = `scaleX(${v})`)); }
  flag(id: string, name: string, on: boolean): void { this.set(id, name, String(on), (e) => e.classList.toggle(name, on)); }

  /** What a bar shows now, and whether something has been switched on. */
  level(id: string): number { return this.shown.get(id) ?? 0; } on(id: string, name: string): boolean { return this.last.get(id + name) === 'true'; }

  /** The one line of advice, as trusted markup from this code, at the bottom. A tip with a time stays at least that long over a lesser one. */
  /** While true, only `say` gets through: the ending is no time for hints. */
  quiet = false;
  say(text: string, seconds: number): void { const q = this.quiet; this.quiet = false; this.tip(text, seconds); this.quiet = q; }
  /** What to do in the last chapter: shown whenever there is no other advice. */ lesson = '';
  /** What it warns of, for a warning that names the second bar: that bar has not filled up again. */
  private about(text: string): (() => boolean) | null { const name = document.getElementById('energy')?.firstChild?.nodeValue?.trim().toLowerCase(); return name && text.toLowerCase().includes(name) && this.level('fuel') < 0.98 ? () => this.level('fuel') < 0.985 : null; }
  /** `rank` is only needed where the moment does not tell: danger goes before a lesson, and a lesson before news. */
  tip(text: string, seconds = 0, rank?: Rank): void {
    if (!text && !this.quiet) text = this.lesson; if (this.quiet && text) return; const a = this.advice; if (seconds) { a.say(text, seconds, this.danger, rank, this.about(text)); if (a.busy) text = a.html; else return; } else text = a.now(text, this.danger);
    this.set('tip', 'h', text, (e) => { if (text) e.innerHTML = text; }); this.flag('tip', 'show', !!text);
  }
  /** The next tip is a warning, and goes before what is being read. */ warn(): void { this.advice.warn(); }
  /** Advice for the size before is out of date. */ forget(): void { this.advice.forget(); }
  /** Nothing more to say for now: there is something to look at. A warning stays. */ hush(): void { if (this.danger < 0.3) { this.advice.clear(); this.tip(''); } }
  /** Whether a tip is still being read. */
  get busy(): boolean { return this.advice.busy; }
  toast(html: string, time = 4.5): void { if (!this.quiet) this.queue.push({ html, time }); }

  /** A new animal in the database: told in a calm moment, and not in the last chapter. */ found(html: string): void { if (!this.quiet) this.finds.add(html); }

  /** An arc at the edge of the picture that points to a hunter. `angle` is clockwise from straight ahead. */
  /** How close to being caught, as last shown. */
  danger = 0;
  threat(angle: number, level: number): void { this.danger = level; const v = level.toFixed(2), a = angle.toFixed(2); this.set('threat', 'o', v, (e) => (e.style.opacity = v)); if (level > 0) this.set('threat', 'a', a, (e) => (e.style.transform = `rotate(${a}rad)`)); }

  /** Points to food, to what the last chapter is about, or with `flee` the way out of water that harms it. Null hides it. `lift` says whether that is above (1) or below (-1), and `sheer` that it is straight up or down, where a way round would mean nothing. */
  scent(angle: number | null, label = 'Food', flee = false, lift = 0, sheer = false, plain = false): void {
    this.flag('scent', 'show', angle !== null); if (angle === null) return; const turn = sheer ? (lift > 0 ? 0 : Math.PI) : angle, back = !plain && !sheer && Math.abs(angle) > 2.36;
    this.text('scentof', label); this.flag('scent', 'flee', flee); this.flag('scent', 'above', lift > 0); this.flag('scent', 'below', lift < 0);
    this.text('scentway', lift ? `${sheer ? 'right ' : back ? 'behind, ' : ''}${lift > 0 ? 'above' : 'below'} you` : back ? 'behind you' : '');
    const tag = `${label}${lift}${sheer}${back}${flee}`; if (tag !== this.tag) { this.tag = tag; const b = $('scenttag'); this.wide = b.offsetWidth / 2; this.high = b.offsetHeight / 2; } // measured only when the words change
    this.set('scent', 'a', `${turn.toFixed(2)} ${tag}`, (e) => { e.style.setProperty('--turn', `${turn.toFixed(2)}rad`); e.style.setProperty('--out', `${((Math.cos(turn) > 0 ? Math.abs(Math.sin(turn)) ** 10 : Math.abs(Math.sin(turn))) * (this.wide + 18)).toFixed(1)}px`); /* to the sides there is room, so the words keep clear of the animal; above are the messages */ e.style.setProperty('--in', `${((flee ? 58 : 50) + Math.abs(Math.sin(turn)) * this.wide + Math.abs(Math.cos(turn)) * this.high).toFixed(1)}px`); });
  }
  private tag = ''; private wide = 0; private high = 0;
  /** The pointer in the corner: which way the river is, in a sea that has one, or another place to make for. */
  river(angle: number | null, label = 'River', flee = false): void { this.text('way', label); this.flag('river', 'flee', flee); this.set('river', 'h', String(angle === null), (e) => { e.hidden = angle === null; }); if (angle !== null) this.set('river', 'a', angle.toFixed(2), (e) => e.style.setProperty('--turn', `${angle.toFixed(2)}rad`)); }

  /** Drops messages that belonged to the animal played before. */
  clear(): void { this.queue.length = 0; this.lesson = ''; this.toastLeft = 0; this.advice.clear(); this.finds.clear(); this.flag('toast', 'show', false); this.flag('tip', 'show', false); this.last.delete('tiph'); this.threat(0, 0); this.scent(null); }

  update(dt: number): void {
    this.advice.update(dt, this.danger); this.toastLeft -= dt; const find = this.finds.next(dt, this.danger, !this.lesson && !this.quiet && this.toastLeft <= 0 && !this.queue.length);
    if (this.toastLeft < 0.5) this.flag('toast', 'show', false);
    if (find) this.queue.push({ html: find, time: 4.5, find: true });
    if (this.toastLeft <= 0 && this.queue.length) { const t = this.queue.shift()!; this.flag('toast', 'find', !!t.find); $('toast').innerHTML = t.html; this.toastLeft = t.time; this.flag('toast', 'show', true); }
  }
}
