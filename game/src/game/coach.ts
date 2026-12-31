import { HOWTO, type HowTo, type Size } from '../data/howto.ts';

/**
 * What the screen explains by itself, for every animal of every level: what the bars mean and why one falls, the goal of the size, how long a
 * piece of advice stays, and when to say it again. Free of the page, so that it can be tested.
 */

/** Words without markup. */
const words = (html: string): number => html.replace(/<[^>]*>/g, ' ').split(/\s+/).filter(Boolean).length;
/** Seconds that a line of advice stays: at least as long as it takes to read. One that was meant for a moment (up to 3 s) is cut shorter, as it is about something that is happening now. */
export function reading(html: string, asked: number): number { const n = words(html); return Math.max(asked, asked <= 3 ? Math.min(4, 0.8 + n / 5) : Math.min(13, 1.6 + n / 3)); }

interface Waiting { html: string; time: number; until: number; at: number }
/** Which piece of advice is on the screen. Something urgent goes first; anything else waits until the last one has been read. */
export class Advice {
  /** What is shown, with a time of its own, and until when. */ html = ''; until = 0; clock = 0; private since = 0; private pressing = false; private waiting: Waiting[] = []; /** How often a line has come back. */ private back = new Map<string, number>();
  /** Until when what is said counts as urgent: right after the warning sound, or while a hunter is close. */ private alarm = -1;
  warn(): void { this.alarm = this.clock + 0.25; }
  get busy(): boolean { return this.clock < this.until; }
  say(html: string, asked: number, danger = 0): void {
    const urgent = asked <= 3 || this.clock <= this.alarm || (danger > 0.3 && !this.pressing), time = asked < 1 ? asked : reading(html, asked);
    if (this.busy && html === this.html) { this.until = Math.max(this.until, this.clock + Math.min(time, asked)); return; }
    if (this.busy && !urgent) { this.wait(html, time, 9); return; }
    // What is pushed aside before anyone could read it comes back, unless it was about a moment that is over.
    const again = this.back.get(this.html) ?? 0; if (this.busy && !this.pressing && again < 2 && this.clock - this.since < reading(this.html, 4) * 0.6) { this.back.set(this.html, again + 1); this.wait(this.html, reading(this.html, 4), 14); }
    this.show(html, time, urgent);
  }
  private wait(html: string, time: number, patience: number): void { if (this.waiting.some((w) => w.html === html)) return; this.waiting.push({ html, time, until: this.clock + patience, at: this.clock }); if (this.waiting.length > 2) this.waiting.shift(); }
  private show(html: string, time: number, urgent: boolean): void { this.alarm = -1; this.html = html; this.since = this.clock; this.until = this.clock + time; this.pressing = urgent; }
  update(dt: number): void {
    this.clock += dt; if (this.busy) return; this.html = '';
    while (this.waiting.length) { const w = this.waiting.shift()!; if (w.until > this.clock) { this.show(w.html, w.time, false); return; } }
  }
  /** A new size: what has been waiting is about the one before, unless it was said just now. */ forget(): void { this.waiting = this.waiting.filter((w) => w.at > this.clock - 0.2); this.back.clear(); }
  clear(): void { this.waiting.length = 0; this.back.clear(); this.html = ''; this.until = 0; this.alarm = -1; }
}

/** The words of an entry with the keys, or the touch buttons, of this animal. */
export type Names = { swim: string; dig: string; action: string; dash: string };
export function fill(text: string, names: Names, touch: boolean): string {
  const keys: Record<string, [string, string]> = { dash: ['Shift', names.dash], swim: ['Space', names.swim], dig: ['E', names.dig], act: ['F', names.action], go: ['W', 'the stick'] };
  return text.replace(/\{(\w+)\}/g, (_, k: string) => { const [code, button] = keys[k]; return k === 'go' && touch ? button : `<b>${touch && button ? button : code}</b>`; });
}

/** The entry for a size, or null once it is full grown. */
export const sizeOf = (id: string, stage: number): Size | null => HOWTO[id]?.sizes[stage] ?? null;

/** What a bar shows, and what it is doing. */
export interface Bars { stage: number; food: number; growth: number; moulting: boolean; /** The second bar, if it is on the screen. */ fuel: { label: string; level: number; low: boolean } | null; stamina: number }
/** Why the second bar falls, in a few words, by its name. */
const FALLS: Record<string, string> = {
  Energy: 'Hunger: it falls all the time. Every catch fills it.', 'Stored food': 'Your body burns this all the time. Clouds fill it.', Noise: 'Your tail is loud. Hold still to be quiet.',
  Moist: 'You are drying out. Get wet again.', Water: 'The sea is running off. Get back to the deep.', 'Calm crowd': 'They feel you row. Glide in.', Cover: 'You are near the rim. Push into the middle.',
  Teeth: 'Fangs broken on something hard. They grow back.', Grip: 'Let go while it pulls.', Mouth: 'Swallowing: this becomes food.',
};
/** Where the same bar means different things. */
const OWN: Record<string, string> = {
  'ampyx Oxygen': 'Black mud has no oxygen. Get out of it.', Oxygen: 'No oxygen here. Rise into clear water.', 'eurypterus Strength': 'The salt wears you out. Go down into the deep.', 'entelognathus Strength': 'Each hit takes some. Eat to get over it.',
  'megamastax Strength': 'Let go while it jerks, push while it rests.', Strength: 'This water harms you. Follow the blue arrow.',
};
export const why = (id: string, label: string): string => OWN[`${id} ${label}`] ?? OWN[label] ?? FALLS[label] ?? '';
/** Those that fall all the time, or many times a minute: explained at first, and then only when they are low. */
const STEADY = new Set(['Energy', 'Stored food', 'Mouth', 'Moist', 'Noise', 'Grip', 'Water', 'Strength megamastax']);
/** Seconds without a meal before it is said again how to get one, and how long until the next time. */
export const STUCK = 35, AGAIN = 40;

/** Watches one animal and finds the words for what changes. */
export class Coach {
  /** Under the bar for growing, under the second bar, and at the one for a sprint. */ growth = ''; fuel = ''; stamina = '';
  private id = ''; private was: Bars | null = null; private grow = 0; private down = 0; private told: Record<string, number> = {}; private slope = 0; private tired = 0;
  private dry = 0; private times = 0; private best = -1;
  update(dt: number, id: string, b: Bars): void {
    if (id !== this.id) { this.id = id; this.was = null; this.growth = this.fuel = this.stamina = ''; this.grow = this.down = this.dry = this.times = this.slope = 0; this.best = -1; this.hints = 0; this.hurt = false; }
    const w = this.was; this.was = { ...b, fuel: b.fuel && { ...b.fuel } }; if (!w) return;
    this.grow -= dt; if (b.stage > w.stage) { this.growth = 'New size: the bar starts again.'; this.grow = 9; } else if (b.stage === w.stage && b.food < w.food) { this.growth = 'You died, and lost some of your food.'; this.grow = 12; } else if (this.grow <= 0) this.growth = '';
    const f = b.fuel; if (!f || f.label !== w.fuel?.label) { this.fuel = ''; this.slope = this.down = 0; } else {
      this.slope += ((f.level - w.fuel.level) / Math.max(dt, 1e-3) - this.slope) * Math.min(1, dt * 2.5); this.down -= dt; const rises = f.label === 'Noise', bad = rises ? this.slope > 0.05 : this.slope < -0.004, name = `${id} ${f.label}`, steady = STEADY.has(f.label) || STEADY.has(`${f.label} ${id}`);
      if (f.low || (bad && (!steady || (this.told[name] ?? 0) < 10))) { if (bad) this.told[name] = (this.told[name] ?? 0) + dt; this.fuel = why(id, f.label); this.down = 2.5; } else if (this.down <= 0) this.fuel = '';
    }
    this.tired -= dt; if (b.stamina < 0.25) this.tired = 1.5; this.stamina = this.tired > 0 ? 'Out of breath: slow down to get it back' : 'Breath';
  }
  private hurt = false; private hints = 0;
  /** How to hide, said once after a bite as soon as there is time to read it, and no more after the third. */
  hide(wounded: boolean, able: boolean): string { if (!wounded) { this.hurt = false; return ''; } if (this.hurt || !able) return ''; this.hurt = true; return this.hints++ < 3 ? HOWTO[this.id]?.hide ?? '' : ''; }
  /** What to say to a player who has not eaten for a long time, or nothing. `able` is false while eating is not what matters. `gain` is everything it has eaten, in any way. */
  stuck(dt: number, stage: number, gain: number, able: boolean): string {
    if (gain > this.best + 1e-3 || gain < this.best - 0.02) { this.best = gain; this.dry = this.times = 0; return ''; }
    if (!able) return ''; this.dry += dt; if (this.dry < STUCK + this.times * AGAIN) return ''; const s = sizeOf(this.id, stage); this.times++; return !s ? '' : this.times % 2 ? s.again : s.eat;
  }
}

/** The page in the pause menu. */
export function page(id: string, name: string, stage: number, names: Names, touch: boolean, calm: boolean): string {
  const h: HowTo | undefined = HOWTO[id]; if (!h) return ''; const s = h.sizes[stage], say = (t: string) => fill(t, names, touch), row = (t: string, d: string) => `<dt>${t}</dt><dd>${say(d)}</dd>`;
  if (!s && !h.sizes.length) return `<h3>How to play <i>${name}</i></h3><p>${say(h.grown)}</p>`;
  const bars = Object.entries(h.bars ?? {}).map(([k, v]) => row(k, v)).join('');
  return `<h3>How to live as <i>${name}</i>${s ? '' : ', full grown'}</h3><dl>${s ? row(/You need no more food/.test(s.eat) ? 'To do' : 'To eat', s.eat) : row('To do', h.grown)}${calm ? '' : (s?.danger ? row('Danger', s.danger) : '') + row('Hide', h.hide)}${s ? row('Growth', 'The amber bar. It fills as you eat, and starts again from empty at each new size. Dying costs you part of it.') : ''}${bars}</dl>`;
}
