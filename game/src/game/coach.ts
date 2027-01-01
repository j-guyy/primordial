import { HOWTO, type HowTo, type Size } from '../data/howto.ts';

/**
 * What the screen explains by itself, for every animal of every level: what the bars mean and why one falls, the goal of the size, how long a
 * piece of advice stays, and when to say it again. Free of the page, so that it can be tested.
 */

/** Words without markup. */
const words = (html: string): number => html.replace(/<[^>]*>/g, ' ').split(/\s+/).filter(Boolean).length;
/** Seconds that a line of advice stays: at least as long as it takes to read. One that was meant for a moment (up to 3 s) is cut shorter, as it is about something that is happening now. */
export function reading(html: string, asked: number): number { const n = words(html); return Math.max(asked, asked <= 3 ? Math.min(4, 0.8 + n / 5) : Math.min(13, 1.6 + n / 3)); }

/** What comes first: a hunter, then how to live, then what there is to know. */
export type Rank = 'danger' | 'lesson' | 'news';
const RANK: Record<Rank, number> = { danger: 2, lesson: 1, news: 0 };
interface Waiting { html: string; time: number; until: number; at: number; rank: number }
/** Seconds that a warning keeps its place before the words for this very moment take over, and how long the sea must be calm before a warning is out of date. */
const HEARD = 2.5, OVER = 0.8;

/** Which piece of advice is on the screen. Danger goes first; anything else waits until it is over and the last one has been read. */
export class Advice {
  /** What is shown, with a time of its own, and until when. */ html = ''; until = 0; clock = 0; private since = 0; private rank = 0; private waiting: Waiting[] = []; /** How often a line has come back. */ private back = new Map<string, number>();
  /** Until when what is said counts as danger: right after the warning sound. */ private alarm = -1;
  /** What was said without a time while nothing was near, so it is no advice about a hunter. */ private idle = new Set<string>(); /** Until when words for this moment, with a hunter near, hold the place. */ private held = -1;
  /** Whether a hunter has been close since this warning, and for how long there has been none. */ private met = false; private calm = 0; /** Tells whether the reason for this warning is still there. */ private cause: (() => boolean) | null = null;
  warn(): void { this.alarm = this.clock + 0.25; }
  get busy(): boolean { return this.clock < this.until; }
  /** `asked` is in seconds. Without a rank, a warning sound just before or a very short time make it danger, and all else is a lesson. */
  say(html: string, asked: number, danger = 0, rank?: Rank, cause: (() => boolean) | null = null): void {
    const alarmed = this.clock <= this.alarm, r = RANK[rank ?? (alarmed || (asked <= 3 && danger > 0.3) ? 'danger' : 'lesson')], time = asked < 1 ? asked : reading(html, asked);
    if (this.busy && html === this.html) { this.until = Math.max(this.until, this.clock + Math.min(time, asked)); return; }
    if (r < 2 && this.clock < this.held) { this.wait(html, time, 9, r); return; }
    // Something short is about this moment, so it may push aside a lesson, but never a warning. News makes way for a lesson.
    if (this.busy && !(r === 2 || (r === this.rank && r < 2 && asked <= 3) || r > this.rank)) { this.wait(html, time, 9, r); return; }
    this.aside(); this.show(html, time, r); this.cause = cause; if (r === 2) this.alarm = -1;
  }
  /** What the life says at every moment, without a time. Returns the words to show. With a hunter near, words that belong to it go before everything but a warning that nobody could have read yet. */
  now(html: string, danger: number): string {
    if (danger <= 0.15 && html) { if (this.idle.size > 60) this.idle.clear(); this.idle.add(html); }
    const live = danger > 0.3 && !!html && !this.idle.has(html);
    if (live && this.busy && (this.rank < 2 || this.clock - this.since >= HEARD)) { this.aside(); this.until = this.clock; this.html = ''; }
    if (live) this.held = this.clock + 0.3; return this.busy ? this.html : html;
  }
  /** What is pushed aside before anyone could read it comes back, unless it was about a moment that is over. */
  private aside(): void { const again = this.back.get(this.html) ?? 0; if (this.busy && this.rank < 2 && again < 2 && this.clock - this.since < reading(this.html, 4) * 0.6) { this.back.set(this.html, again + 1); this.wait(this.html, reading(this.html, 4), 14, this.rank); } }
  private wait(html: string, time: number, patience: number, rank: number): void { if (this.waiting.some((w) => w.html === html)) return; this.waiting.push({ html, time, until: this.clock + patience, at: this.clock, rank }); this.waiting.sort((a, b) => b.rank - a.rank || a.at - b.at); if (this.waiting.length > 3) this.waiting.pop(); }
  private show(html: string, time: number, rank: number): void { this.html = html; this.since = this.clock; this.until = this.clock + time; this.rank = rank; this.met = false; this.calm = 0; this.cause = null; }
  update(dt: number, danger = 0): void {
    this.clock += dt; if (danger > 0.3) { this.met = true; this.calm = 0; } else if (danger < 0.1) this.calm += dt;
    // A warning goes once it has been read and what it warned of is over.
    if (this.busy && this.rank === 2) { const read = this.clock - this.since > 0.8 + words(this.html) / 5; if (read && (this.cause ? !this.cause() : this.met && this.calm > OVER)) this.until = this.clock; }
    if (this.busy) return; this.html = ''; if (this.clock < this.held) { for (const w of this.waiting) w.until += dt; return; }
    while (this.waiting.length) { const w = this.waiting.shift()!; if (w.until > this.clock) { this.show(w.html, w.time, w.rank); return; } }
  }
  /** A new size: what has been waiting is about the one before, unless it was said just now. */ forget(): void { this.waiting = this.waiting.filter((w) => w.at > this.clock - 0.2); this.back.clear(); }
  clear(): void { this.waiting.length = 0; this.back.clear(); this.html = ''; this.until = 0; this.alarm = this.held = -1; this.idle.clear(); }
}

/** Messages at the top about a new animal: they wait for a calm moment, and only the newest few are worth the wait. */
export class Finds {
  private list: string[] = []; private calm = 0;
  add(html: string): void { this.list.push(html); if (this.list.length > 2) this.list.shift(); }
  /** The next one to show, if now is the time. `free`: nothing else is on the screen that has to be read or done. */
  next(dt: number, danger: number, free: boolean): string { this.calm = danger > 0.1 || !free ? 0 : this.calm + dt; return this.calm > 1.5 && this.list.length ? this.list.shift()! : ''; }
  clear(): void { this.list.length = 0; }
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
  'Her hold': 'Dashes and sharp turns shake her loose.',
  Energy: 'Hunger: it falls all the time. Every catch fills it.', Food: 'Hunger: it falls all the time. Everything you eat fills it.', 'Stored food': 'Your body burns this all the time. Clouds fill it.', Noise: 'Your tail is loud. Hold still to be quiet.',
  Moist: 'You are drying out. Get wet again.', Water: 'The sea is running off. Get back to the deep.', 'Calm crowd': 'They feel you row. Glide in.', Cover: 'You are near the rim. Push into the middle.',
  Flashes: 'Every flash uses one. Every fourth meal gives one back.', Teeth: 'Fangs broken on something hard. They grow back.', Grip: 'Let go while it pulls.', Mouth: 'Swallowing: this becomes food.', Heat: 'The water is too warm. Climb out of it.', Shell: 'The shell is cracking. Keep biting.',
};
/** Where the same bar means different things. */
const OWN: Record<string, string> = {
  'kimberella Energy': 'Hunger: it falls all the time. Every fan fills it.', 'kimberella Strength': 'Your cape and hurrying tire you. Let go to rest.', 'ikaria Energy': 'Hunger: it falls all the time. Every mouthful fills it.', 'ikaria Oxygen': 'It falls in dark sand, and comes back under pale sand.',
  'dickinsonia Energy': 'Hunger: it falls all the time. Clean prints fill it.', 'dickinsonia Grip': 'Holding on and hurrying tire you. Let go between two pulls.',
  'sinohelicoprion Shark nears': 'Leave this cloud of shells before it is full.',
  'sinohelicoprion Run': 'The time left for the next clean cut in a row.',
  'thadeosaurus Warmth': 'Cold makes you slow. Lie in the sun for a moment.', 'hovasaurus Breath': 'One breath for each dive. Hold on for the surface to fill it.', 'hovasaurus Foul water': 'Poison from the deep. Rest where the water is clear.',
  'meganeurites Height': 'The giant sees you against the sky up here. Get lower than it.', 'coelurosauravus Height': 'You are getting low. Land on a stem and climb.', 'diplocaulus Air': 'No air while you dig. Let go and rest.', 'diplocaulus Depth': 'Not deep enough yet. Dig on when nobody is near.', 'diplocaulus Hold': 'You are pressing it into the mud. Do not let go.', 'diplocaulus Mud soaks': 'The rain is soaking down to you. Wait.', 'orthacanthus Breath': 'A dash or a bite costs breath. Glide to the deep middle.', 'orthacanthus River': 'The water between the pools. At the end nobody can cross.',
  'daptocephalus Water': 'How much water is left in you. Drink before it is empty.', 'daptocephalus Weight': 'How much weight is behind you. Hit when the bar is full.',
  'inostrancevia They notice': 'They notice you. Stop and lie flat.', 'inostrancevia Your grip': 'It is shaking you off. Steer towards the arrow.', 'inostrancevia Your kill': 'This is the meat that is left.', 'inostrancevia It notices': 'It heard you. Lie flat.', 'inostrancevia Its strength': 'Your bites are working. Wait for the next opening.',
  'lystrosaurus Heat': 'You are getting hot. Find shade, or go down into a gully.', 'lystrosaurus Flood': 'The river is up. Stay on the bank.', 'lystrosaurus The night': 'The door holds. Stay between it and the hunter.',
  'dimetrodon Coming out': 'It pulls itself back in. Let go, then pull again.', 'dimetrodon Scent': 'You are losing the scent. Go back to the tracks.', 'dimetrodon Its strength': 'Your bites are working. Follow it.', 'dimetrodon Sail': 'Turn your side to it and keep still.', 'dimetrodon Footing': 'Too deep: the flood lifts you. Step back.',
  'ichthyostega Skin': 'Your skin is drying out. Get into water.', 'eusthenodon Strength': 'Out of the water you weaken. Wriggle back in.', 'acanthostega Air': 'Little oxygen down here. Go up for a breath.', 'acanthostega Grip': 'Your hands tire. Let go when it is calm.',
  'sprout Water': 'The sun dries you out. Shade fills you up.', 'sprout Film': 'The water sinks until the rain is back. Stay where it is deep.', 'sprout Wind': 'The wind comes and goes. Wait until it is strong.',
  'lepidaster Pull': 'Hold while the swell runs, let go while the water rests.', 'lepidaster Grip': 'The swell shakes you. Hang on until it rests.', 'lepidaster Time to let go': 'Drop the arm now, or you lose more.',
  'phragmoceras They notice': 'You move against the water. Keep still until it runs.', 'phragmoceras Sand in your mouth': 'The running water is full of sand. Let go until it rests.', 'phragmoceras Together': 'Stay close, and sway with the other one.',
  'calymene Speed': 'Too slow to knock anyone over. Start higher up the slope.', 'calymene Ash on your back': 'Ash weighs you down. Roll up for a moment to shake it off.', 'calymene Sinking': 'You are sinking in. Roll, and keep your speed.',
  'rhyniella Leap': 'Wait: you can leap again when this is full.', 'crussolum Water': 'The open ground dries you out. Find dark, wet ground.',
  'ampyx Oxygen': 'Black mud has no oxygen. Get out of it.', Oxygen: 'No oxygen here. Rise into clear water.', 'eurypterus Strength': 'The salt wears you out. Go down into the deep.', 'entelognathus Strength': 'Each hit takes some. Eat to get over it.',
  Breath: 'No oxygen under the haze. Rise above it.', Threads: 'Let go for a moment to clean your limbs.', 'falcatus Breath': 'No oxygen in the milky water. Swim up through it.',  'typhloesus Breath': 'No oxygen in the milky water. Swim up, out of it.', 'cladoselache Breath': 'No oxygen in the black water. Swim up, out of it.', 'cladoselache On its tail': 'Fills while you stay right behind the fish.', 'cladoselache Packed': 'Fills while you swim round the school.', 'cladoselache The ball': 'How much of it is left.', 'dunkleosteus Breath': 'No oxygen in the black water. Swim up, out of it.', 'dunkleosteus The giant': 'It weakens with every deep bite.', 'dunkleosteus Tearing': 'Swing left and right in turn.', 'dunkleosteus What is left': 'Eat before it sinks or is stolen.', 'typhloesus Mouthpart': 'Every miss tires it. It recovers by itself.', 'thrinacodus Breath': 'No oxygen in the milky water. Swim up, out of it.', 'austroptyctodus Breath': 'No oxygen in the poison. Swim up out of it.', 'onychodus Breath': 'Gulping and poison both cost breath. Let go, or swim up.', 'eastmanosteus Breath': 'No oxygen in the poison. Swim up out of it.', 'pentecopterus Grip': 'Push the other way when it pulls.', 'megamastax Strength': 'Let go while it jerks, push while it rests.', Strength: 'This water harms you. Follow the blue arrow.',
};
export const why = (id: string, label: string): string => OWN[`${id} ${label}`] ?? OWN[label] ?? FALLS[label] ?? '';
/** Those that fall all the time, or many times a minute: explained at first, and then only when they are low. */
const STEADY = new Set(['Energy', 'Food', 'Shell', 'Stored food', 'Mouth', 'Moist', 'Noise', 'Grip', 'Water', 'Strength megamastax', 'Leap', 'Height']);
/** Explained only when it is low, as it falls all through the life and the words would never go. */
const LATE = new Set(['meganeurites Height', 'crussolum Water', 'sprout Water', 'sprout Film', 'sprout Wind']), /** At Rhynie lines take room that the small ground needs: the note about a new size goes sooner. */ BRIEF = new Set(['rhyniella', 'palaeocharinus', 'crussolum']);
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
    this.grow -= dt; if (b.stage > w.stage) { this.growth = 'New size: the bar starts again.'; this.grow = BRIEF.has(id) ? 5 : 9; } else if (b.stage === w.stage && b.food < w.food) { this.growth = 'You died, and lost some of your food.'; this.grow = 12; } else if (this.grow <= 0) this.growth = '';
    const f = b.fuel; if (!f || f.label !== w.fuel?.label) { this.fuel = ''; this.slope = this.down = 0; } else {
      this.slope += ((f.level - w.fuel.level) / Math.max(dt, 1e-3) - this.slope) * Math.min(1, dt * 2.5); this.down -= dt; const rises = f.label === 'Noise' || f.label === 'Foul water', bad = rises ? this.slope > 0.05 : this.slope < -0.004, name = `${id} ${f.label}`, steady = STEADY.has(f.label) || STEADY.has(`${f.label} ${id}`);
      if (f.low || (bad && !LATE.has(name) && (!steady || (this.told[name] ?? 0) < 10))) { if (bad) this.told[name] = (this.told[name] ?? 0) + dt; this.fuel = why(id, f.label); this.down = 2.5; } else if (this.down <= 0 || LATE.has(name)) this.fuel = '';
    }
    this.tired -= dt; if (b.stamina < 0.25) this.tired = 1.5; this.stamina = this.tired > 0 ? 'Tired: slow down for a moment' : 'Stamina';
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
export function page(id: string, name: string, stage: number, names: Names, touch: boolean, calm: boolean, /** What a grown animal is busy with, if that is not its usual end. */ todo?: string): string {
  const h: HowTo | undefined = HOWTO[id]; if (!h) return ''; const s = h.sizes[stage], say = (t: string) => fill(t, names, touch), row = (t: string, d: string) => `<dt>${t}</dt><dd>${say(d)}</dd>`;
  if (!s && !h.sizes.length) return `<h3>How to play <i>${name}</i></h3><p>${say(h.grown)}</p>`;
  const bars = Object.entries(h.bars ?? {}).map(([k, v]) => row(k, v)).join('');
  return `<h3>How to live as <i>${name}</i>${s ? '' : ', full grown'}</h3><dl>${s ? row(/You need no more food/.test(s.eat) ? 'To do' : 'To eat', s.eat) : row('To do', todo ?? h.grown)}${calm ? '' : (s?.danger ? row('Danger', s.danger) : '') + row('Hide', h.hide)}${s ? row('Growth', 'The amber bar. It fills as you eat, and starts again from empty at each new size. Dying costs you part of it.') : ''}${bars}</dl>`;
}
