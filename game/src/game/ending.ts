import { legacyLine } from '../data/legacies.ts';
import * as THREE from 'three/webgpu';
import { Burial, dateText, epoch, YEARS } from './burial.ts';
import type { Chapter, Sea } from './chapter.ts';
import type { Danger } from '../world/shoal.ts';
import type { Water } from '../world/water.ts';
import { Mudflow } from '../world/mudflow.ts';
import { Blanket } from '../world/blanket.ts';
import { FossilScene, type Remains } from '../ui/fossil.ts';
import { $ } from '../ui/hud.ts';
import { BURIAL_NOTES, PLACE, PLACE_SOURCE, REMAINS } from '../data/burial.ts';
import type { Note } from '../data/creatures.ts';
import type { Life } from './life.ts';
import { note } from '../ui/guide.ts';
import { TRUTHS } from '../data/truths.ts';
import { flipAlive, hearTruth, tellTruth } from '../ui/truth.ts';
import type { Storm } from '../world/storm.ts';
import { clamp, damp, lerp, smooth } from '../core/noise.ts';
import type { Truth } from '../data/qujing-burial.ts';

type Fossil = Remains;
/** What is said and shown at the end of a life, which differs from place to place. */
export interface Story {
  /** The way down the slope. */ heading: number; first: string; /** The same for one animal, where it differs. */ firsts?: Record<string, string>; flow: string; epoch(part: number): string; dateText(part: number): string;
  remains: Record<string, { name: string; note: Note }>; notes: Note[]; place: string; source: [string, string]; fine: string; /** Said while mud settles over the animal. */ under?: string;
  /** It lies in a hole under the ground, where its own rest shows how the mud comes in: none comes down from above. */ below?: boolean;
  /** The mud comes out of a storm: it darkens the sea and then settles from above, instead of flowing down a slope. */ storm?: boolean; /** The colours of that mud, from dark to light, where it is not the usual. */ mud?: [[number, number, number], [number, number, number]];
  /** The animal dies first, and lies on the mud this long; what is said meanwhile, by the share of that time that has passed. */ resting?: { long: number; words: [number, string][] };
  /** The rock comes in two pieces: what is said while they are put together, by the second at which it appears. */ joining?: [number, string][];
  /** What was real and what was not, on a last screen where the animal turns in the light. */ truth?: Truth[]; told(r: Fossil, life: Life): string;
  /** How large it is, where not all of it is there. */ measure?(cm: number): string;
  /** What is different for single animals. Each of them gets a rock of its own. */ each?: Record<string, Partial<Story>>;
}
const many = (count: number, one: string, more: string) => `${count} ${count === 1 ? one : more}`;
/** From the foot of the escarpment towards the open basin. */
const BURGESS_STORY: Story = {
  heading: 2.2, first: 'The mud is trembling. High on the slope behind you, something has given way.', flow: 'A mudflow. You cannot outrun it.', epoch, dateText, remains: REMAINS, notes: BURIAL_NOTES, place: PLACE, source: PLACE_SOURCE,
  fine: 'Most animals left no fossil at all. Yours is made from the animal you played, so its place in the rock is our invention.',
  told: (r, life) => `${r.id === 'olenoides' ? `You ate ${many(life.eaten, 'worm', 'worms')}` : r.id === 'pikaia' ? `You took ${many(life.eaten, 'mouthful', 'mouthfuls')} of food` : `You made ${many(life.eaten, 'catch', 'catches')}`} and died ${many(life.deaths, 'time', 'times')} on the way here.${r.id === 'olenoides' && r.scar > 0 ? ' The gap in your shell is still there, where <i>Sidneyia</i> bit you.' : ''}`,
};
/** The mud behind the years: brown layers that are pressed thin, turn to grey shale, and are tilted up with the mountains. Kept dark, so that the words stand out. */
function layers(part: number): string {
  const seen = smooth(0, 0.08, part) * (1 - 0.25 * smooth(0.9, 1, part)), press = smooth(0.1, 0.5, part), stone = smooth(0.38, 0.58, part), tilt = 13 * smooth(0.62, 0.84, part), deep = 34 - 25 * press;
  const tone = (l: number) => `rgb(${[lerp(74, 54, stone), lerp(56, 57, stone), lerp(38, 63, stone)].map((c) => Math.round(5 + c * l * seen)).join(' ')})`, at = (f: number) => `${(deep * f).toFixed(2)}vmax`;
  return `repeating-linear-gradient(${(180 - tilt).toFixed(2)}deg, ${tone(0.5)} 0, ${tone(0.62)} ${at(0.3)}, ${tone(0.34)} ${at(0.32)}, ${tone(0.44)} ${at(0.58)}, ${tone(0.7)} ${at(0.6)}, ${tone(0.56)} ${at(0.86)}, ${tone(0.26)} ${at(0.88)}, ${tone(0.4)} ${at(1)})`;
}
/** How long the last storm gathers before the mud comes down, and how long the mud takes to cover the animal. */ const GATHER = 8.5, SETTLE = 5;
const STEADY = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Runs the end of a life: the mudflow in the sea, the years in the dark, and the fossil in the rock. */
export class Ending {
  readonly burial = new Burial(); private flow: Mudflow | null = null; private blanket: Blanket | null = null; private fossil: FossilScene | null = null; private ready = false; private from = new THREE.Vector3(); private album = false; private chapter: Chapter<any> | null = null; private clock = 0; private said = ''; private cracked = false; private heading = 0;
  /** `over`: the player wants a new life. `back`: they go on with this one. */
  onOver: () => void = () => {}; onBack: () => void = () => {}; onFound: (r: Remains) => void = () => {};

  /** Which animals of the database can be opened from the last screen, and how. */ knows: (id: string) => boolean = () => false; onCard: (id: string) => void = () => {};

  constructor(private sea: Sea<any>, private scene: THREE.Scene, private water: Water, private detail: number, private make: (id: string) => FossilScene, private base: Story = BURGESS_STORY) {
    this.story = base;
    $('skip').onclick = () => { if (this.inRock) { this.fossil?.settle(); this.fossilTime = 99; return; } if (this.ready || this.burial.act !== 'years') this.burial.skip(); };
    $('again2').onclick = () => { this.close(); this.onOver(); }; $('stay').onclick = () => { this.close(); this.onBack(); };
    $('real').onclick = () => this.turn(!this.fossil?.real); hearTruth((id) => this.onCard(id), () => flipAlive(this.fossil!));
  }
  /** The words for the animal whose life ends, and the rocks made so far. */ private story: Story; private rocks = new Map<string, FossilScene>();
  private tell(id: string): void { const own = this.base.each?.[id]; this.story = own ? { ...this.base, ...own } : this.base; }
  get running(): boolean { return this.burial.act !== 'none'; }
  /** True while the rock, and not the sea, is on the screen. */
  get inRock(): boolean { return this.burial.act === 'reveal'; }
  /** A card of the database lies over the rock. */ aside = false;
  get inDark(): boolean { return this.burial.act === 'years'; }

  begin(chapter: Chapter<any>): void {
    if (this.running) return; this.tell(chapter.id); this.chapter = chapter; this.album = false; this.ready = false; const s = this.story.storm ? (this.sea.community.storm as Storm) : null; if (s) { s.end(); s.start(); s.clock = 4; if (this.story.resting) { s.end(); s.wait = 1e9; } } this.heading = s ? s.angle : this.story.heading; this.burial.begin(chapter.view.scale, s ? GATHER : undefined, s ? SETTLE : 0, this.story.resting?.long); this.from.copy(chapter.view.position); this.clock = 0; this.said = ''; this.cracked = false;
    if (s) { if (!this.blanket) { this.blanket = new Blanket(this.detail, this.sea.terrain, this.base.mud); this.scene.add(this.blanket.group); } } else if (!this.flow) { this.flow = new Mudflow(this.detail, this.base === BURGESS_STORY ? 0.0062 : undefined); this.scene.add(this.flow.group); }
    this.sea.hud.clear(); this.sea.hud.quiet = true; if (!this.story.resting) { this.sea.hud.say(this.story.firsts?.[chapter.id] ?? this.story.first, 6); this.sea.sound.rumble(0.3); } document.body.classList.add('ending');
    // The lens swings round to look up the slope, so that the wall is seen coming. Whoever drags it takes over.
    if (this.base === BURGESS_STORY) { this.sea.controls.turnTo(this.heading + Math.PI); this.tip = this.sea.controls.pitch; }
  }
  /** What the button says that leads back to the living animal. */ staying: (id: string) => string = () => 'Back to the sea';
  /** Looks at a fossil again from the database. */
  show(remains: Remains): void { if (this.running) return; this.tell(remains.id); this.album = true; this.chapter = null; this.clock = 0; this.cracked = true; document.body.classList.add('ending'); this.burial.skip(); this.burial.act = 'years'; this.burial.time = YEARS; this.build(remains, true); }

  private build(remains: Remains, settled = false): void {
    this.ready = false; const go = async () => { const key = this.base.each?.[remains.id] ? remains.id : ''; if (!this.rocks.has(key)) this.rocks.set(key, this.make(remains.id)); this.fossil = this.rocks.get(key)!; await this.fossil.prepare(remains); if (settled) this.fossil.settle(); this.write(remains); this.ready = true; };
    // A short wait first, so that the dark screen is drawn before the heavy work starts.
    setTimeout(() => go().catch((e) => { console.error(e); this.close(); this.onBack(); }), 120);
  }
  private write(r: Remains): void {
    this.last = r; const S = this.story, it = S.remains[r.id], life = this.chapter?.life, story = life ? `<p>${S.told(r, life)}${legacyLine(r.id, life)}</p>` : '';
    $('foundtext').innerHTML = `<h2 tabindex="-1">Your fossil</h2><p class="when"><i>${it.name}</i>. ${S.measure?.(r.length) ?? `${r.length} cm long`}. ${this.fossil!.ruled}.</p>${story}<ul>${[it.note, ...S.notes].map(note).join('')}</ul><p>${S.place} <a href="${S.source[1]}" target="_blank" rel="noopener">${S.source[0]}</a></p><p class="fine">${S.fine}</p>`;
    $('real').hidden = !this.truth; $('real').textContent = 'What was real?'; $('again2').hidden = this.album; $('stay').textContent = this.album ? 'Close' : this.staying(r.id); document.body.classList.toggle('bones', !this.album && $('stay').textContent !== 'Back to the sea');
  }

  /** Between the fossil in the rock and the animal that turns above it. */
  private turn(real: boolean): void {
    this.fossil!.turn(real); const T = this.truth; if (!real) this.write({ ...this.last! }); else tellTruth(T!.fades, T!.lines, (id) => !this.album && this.knows(id));
    $('foundtext').scrollTop = 0; $('foundtext').querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }
  /** What was real of this animal, and what falls away from its model. */
  private get truth(): { fades: string; lines: Truth[] } | undefined { return this.story.truth ? { fades: 'What fossils show stays solid. What we borrowed or made up fades, and leaves a dotted line.', lines: this.story.truth } : TRUTHS[this.last?.id ?? '']; }
  private last: Remains | null = null;

  /** The front, as something for every small animal to flee from. */
  get danger(): Danger[] { const b = this.burial; if (this.story.storm || b.act !== 'rumble' && b.act !== 'flow') return []; const p = this.chapter!.view.position; return [{ x: p.x - Math.sin(this.heading) * b.gap, y: p.y, z: p.z - Math.cos(this.heading) * b.gap, speed: 50, reach: 90 * b.scale }]; }

  update(dt: number, camera: THREE.PerspectiveCamera): void {
    const b = this.burial, before = b.act; if (!this.running) return; b.update(dt, this.ready); this.clock += dt; const c = this.chapter, body = document.body.classList, hud = this.sea.hud;
    if (b.act !== before) {
      if (b.act === 'rumble') { c!.lie(1); hud.say(this.story.first, 6); this.water.cloud(0, 0); if (this.story.storm && this.story.resting) { const s = this.sea.community.storm as Storm; s.start(); s.clock = 4; this.heading = s.angle; } }
      if (b.act === 'flow') hud.say(this.story.flow, 5);
      if (b.act === 'under') { this.sea.controls.paused = true; hud.clear(); if (this.story.under) hud.say(this.story.under, 5); }
      if (b.act === 'years') { const l = c!.life, r = { id: c!.id, length: l.now.length, scar: l.scar, ...(c!.young ? { young: c!.young } : {}) }; this.onFound(r); this.build(r); }
      if (b.act === 'reveal') { this.sea.sound.rumble(0); this.sea.sound.wind(1); this.clear(); setTimeout(() => $('foundtext').querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }), 50); }
    }
    body.toggle('held', b.act === 'under' || b.act === 'rest'); body.toggle('resting', b.act === 'rest' || b.act === 'reveal' && !!this.story.joining && this.fossilTime < 15.5); body.toggle('buried', b.act === 'under' && b.time > 0.6 + b.linger || b.act === 'years'); body.toggle('years', b.act === 'years' && !this.album); body.toggle('found', b.act === 'reveal'); body.toggle('told', b.act === 'reveal' && this.fossilTime > (this.album ? 0 : this.story.joining ? 15.5 : 6.5));
    $('veil').style.opacity = b.act === 'reveal' ? String(1 - clamp(b.time / 1.4)) : b.act === 'years' ? '1' : String(b.dark);
    if (b.act === 'years' && !this.album) { const part = clamp(b.time / YEARS), text = this.story.epoch(part); if (text !== this.said) { this.said = text; $('epoch').textContent = text; } $('ago').textContent = this.story.dateText(part); if (this.base === BURGESS_STORY) $('veil').style.background = layers(part); }
    if (b.act === 'reveal') { this.fossilTime += dt; if (!this.cracked && this.fossilTime > 1.7) { this.cracked = true; this.sea.sound.cue('split'); } const J = this.story.joining, text = J && !this.album ? J.filter(([at]) => at <= this.fossilTime).pop()?.[1] ?? '' : ''; if (text !== this.said || !J) { this.said = text; $('piece').innerHTML = text; } $('piece').classList.toggle('show', !!text); if (J && !this.joined && this.fossil?.joined) { this.joined = true; if (!this.album) this.sea.sound.cue('crack'); } return; }
    this.fossilTime = 0; this.joined = false;
    if (this.tip !== null && (b.act === 'rumble' || b.act === 'flow')) { const k = this.sea.controls; if (k.pitch !== this.tip) this.tip = null; else this.tip = k.pitch = damp(k.pitch, 0.1, 1.6, dt); }
    if (b.act === 'rest') { const part = b.time / b.long, words = this.story.resting!.words.filter(([at]) => at <= part).pop()![1], night = 0.5 * Math.max(0, Math.sin((clamp((part - 0.16) / 0.68)) * Math.PI * 4 - 0.4)); if (words !== this.said) { this.said = words; hud.say(words, 5); } c!.lie(part); this.water.cloud(0, night * smooth(0, 0.05, part)); c!.life.grace = 5; return; }
    if (!c || b.act === 'years') return;

    // In the sea: move the wall, or let the mud of a storm come down, thicken the water, shake the ground, and carry the animal off.
    const p = c.view.position, sx = Math.sin(this.heading), cz = Math.cos(this.heading), back = (camera.position.x - p.x) * sx + (camera.position.z - p.z) * cz, passed = b.act === 'under' ? -b.time * 46 * b.scale : b.gap;
    if (b.act !== 'under') this.from.copy(p); const floor = this.sea.terrain.height(this.from.x, this.from.z);
    const storm = this.story.storm ? (this.sea.community.storm as Storm) : null; if (storm && this.story.below) { this.blanket!.group.visible = false; this.water.cloud(0.5 * b.stirred, b.dark); } else if (storm) { this.blanket!.set(dt, p, camera.position, b.scale, b.cover, clamp(b.stirred / 0.6), storm.x * storm.push, storm.z * storm.push); this.water.cloud(Math.max(b.stirred, storm.murk), Math.max(b.dark, storm.dark), 0.75 * clamp(b.stirred / 0.6), b.act === 'rumble' ? clamp(b.time / 6) : 1); }
    else { this.flow!.set(dt, this.from.x - sx * passed, floor - 3 * b.scale, this.from.z - cz * passed, this.heading, 52 * b.scale, b.murk(back)); this.water.cloud(b.murk(back), b.dark); }
    this.sea.sound.rumble(0.25 + 0.75 * b.shake * (b.act === 'under' ? 0.6 + 0.4 * (1 - b.dark) : 1));
    if (b.act !== 'under') for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28, r = (4 + Math.random() * 26) * b.scale, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (Math.random() < b.shake * 0.7) this.sea.silt.puff(x, this.sea.terrain.height(x, z) + 0.1, z, 0.3 + b.shake * 0.6); }
    else c.swept(dt, sx, cz, (storm ? 5 : 30) * b.scale * Math.max(0, 1 - b.time / 3), b.time);
    c.life.grace = Math.max(c.life.grace, 5); c.life.energy = Math.max(c.life.energy, 0.5);
    if (storm && !this.story.below) camera.position.y = Math.max(camera.position.y, this.blanket!.top(camera.position.x, camera.position.z) + 1.6 * b.scale); // never under the mud itself
    if (!STEADY) { const s = b.shake * (storm ? 0.05 : 0.14) * b.scale, t = this.clock; camera.position.x += Math.sin(t * 41) * s; camera.position.y += Math.sin(t * 53 + 1) * s; camera.position.z += Math.sin(t * 47 + 2) * s; camera.rotateZ(Math.sin(t * 37) * b.shake * 0.006); }
  }
  /** How far the lens has been tipped up towards the wall, or null once the player looks round alone. */ private tip: number | null = null;
  private fossilTime = 0; private joined = false;
  render(dt: number): void { this.fossil?.render(dt); }

  private clear(): void { for (const x of [this.flow, this.blanket]) if (x) x.group.visible = false; }
  /** Everything back as it was. */
  close(): void { this.fossil?.turn(false); $('piece').classList.remove('show'); this.chapter?.lie(-1); if (this.story.storm) (this.sea.community.storm as Storm).end(); this.burial.stop(); this.water.cloud(0, 0); this.clear(); this.sea.sound.rumble(0); this.sea.sound.wind(0); this.sea.controls.paused = false; document.body.classList.remove('ending', 'resting', 'held', 'buried', 'years', 'found', 'told'); $('veil').style.opacity = '0'; $('veil').style.background = ''; this.sea.hud.quiet = false; this.sea.hud.clear(); }
}
