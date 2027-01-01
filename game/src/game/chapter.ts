import type { Lesson } from './sizes.ts';
import { Seeker, type Hunts } from './seeker.ts';
import * as THREE from 'three/webgpu';
import type { Limit, Walker } from '../creature/walker.ts';
import type { Terrain } from '../world/terrain.ts';
import type { Silt } from '../world/water.ts';
import type { Solids } from '../world/solid.ts';
import type { Community, Local } from '../world/community.ts';
import type { Danger } from '../world/shoal.ts';
import type { Obstacle } from '../world/flora.ts';
import type { Body, Place } from '../world/apart.ts';
import type { Controls } from '../core/controls.ts';
import type { Sound } from '../core/audio.ts';
import type { Life } from './life.ts';
import type { Journal } from './journal.ts';
import { HOME } from '../world/bounds.ts';
import { wrapAngle } from '../core/noise.ts';
import { $, type Hud } from '../ui/hud.ts';
import { LEAN } from '../core/controls.ts';
import type { Mark, Me } from './legacy.ts';
import { hasLast, Last } from './last.ts';
import { LEGACIES } from '../data/legacies.ts';
import { note } from '../ui/guide.ts';

/** The animals that share a sea with the player, as far as every level needs to know them. */
export interface Company {
  root: THREE.Object3D; all(): Iterable<Local>;
  gather(x: number, z: number, near: number, far: number, edge: number): void;
  update(dt: number, me: THREE.Vector3, dangers: Danger[], near: number, far: number, edge: number): void;
  stinging(p: THREE.Vector3, half: number): unknown;
  /** The space each of them takes up, so that nobody swims through anybody. */ outlines(height: (x: number, z: number) => number): Iterable<Body>;
}
/** The place and the machinery that every playable animal shares. */
export interface Sea<C extends Company = Community> { terrain: Terrain; silt: Silt; rocks: Obstacle[]; near: Limit; far: Limit; solids: Solids; controls: Controls; hud: Hud; sound: Sound; journal: Journal; texture: number; community: C;
  /** A calm sea: the hunters are there to watch, but none of them hunts the player, and nobody goes hungry. */
  calm: boolean;
  /** Where a finished life leads to the bones of the next animal. */ hunts?: Hunts;
  /** Moves an animal that was just put down out of any sponge it landed in. False if there is no room there at all. */
  clear(body: Walker): boolean }
/** What the camera, the lights and the sound need to know about the player each frame. `scale` is 1 for a full-size trilobite. */
export interface Seen { position: THREE.Vector3; yaw: number; scale: number; steps: number; weight: number; digging: number; swimming: number; /** How big its feet are, on the same scale, if that is not its size: what it can step over, and what it flattens. */ foot?: number }

export interface Spot { x: number; y: number; z: number }
/** The closest of these places to a point. One far above or below counts as farther, as it is harder to see and to reach. */
export function closest(p: { x: number; y: number; z: number }, spots: Iterable<Spot>): Spot | null { let best: Spot | null = null, d = Infinity; for (const s of spots) { const k = Math.hypot(s.x - p.x, (s.y - p.y) * 3, s.z - p.z); if (k < d) { d = k; best = { x: s.x, y: s.y, z: s.z }; } } return best; }

/** How long a jellyfish sting lasts, in seconds, and how much of its speed the animal keeps. */
export const STING = 5, NUMB = 0.55;

export const touch = matchMedia('(pointer: coarse)').matches;
export const key = (code: string, button: string) => (touch ? `<b>${button}</b>` : `<b>${code}</b>`);

/** One playable animal's life. Each has its own scene branch, so that switching animals only hides one and shows another. */
export abstract class Chapter<C extends Company = Community> {
  readonly root = new THREE.Group(); abstract readonly id: string; abstract readonly life: Life;
  /** Labels for the touch buttons; an empty one is not shown. */
  abstract readonly buttons: { swim: string; dig: string; action: string; dash: string };
  abstract readonly keys: string;
  /** Set by the main loop: where the camera is, and whether a point is in the picture. */
  eye = new THREE.Vector3(); /** Which way the camera looks, and the tangents of half its angles to the side and up. */ readonly picture = { way: new THREE.Vector3(0, 0, 1), wide: 1, tall: 0.5 }; onScreen: (p: THREE.Vector3) => boolean = () => true; onSave: () => void = () => {};
  /** How much wider than usual this animal sees, for one with eyes on more sides. */ readonly sweep: number = 1;
  /** Young that are still with it, for its fossil. */ get young(): number { return 0; }
  /** What the player can see from there, for rules that keep everybody from coming or going in plain sight. */ protected get lens() { const { eye: e, picture: g } = this; return { x: e.x, y: e.y, z: e.z, way: [g.way.x, g.way.y, g.way.z] as [number, number, number], wide: g.wide, tall: g.tall }; }
  protected told = new Set<string>();

  constructor(protected sea: Sea<C>) {}
  /** The nearest thing it could eat now, to point a beginner to it, or null if food lies everywhere or nowhere. */
  forage(): Spot | null { return null; }
  /** What the bar for a sprint shows just now, if it shows something else. */ get strain(): string { return ''; }
  /** What the arrow of a beginner points to. */ goal: string = 'Food';
  /** Whether this is no time to look for food, such as a night in hiding. */ get resting(): boolean { return false; }
  /** An animal of the sandbox: nothing about it is saved, and it neither grows nor ends. */ readonly free: boolean = false;
  /** What is new at this size, and the way to it until the player has tried it. */ protected readonly lesson: Lesson | null = null; newFood(): Spot | null { return !this.free && this.lesson?.open ? this.freshest() : null; } /** Whether it is still being told what is new. */ get telling(): boolean { return !!this.lesson?.telling; } protected freshest(): Spot | null { return this.forage(); }
  /** Which way the river is, if there is one. */ readonly river: number | null = null;
  /** Another place far off that it is making for, and what to call it. */ aim: { way: number; label: string } | null = null;
  /** The way out of water that harms it, or is about to. It comes before every other arrow. */ haven: { way: number; label: string; /** The label says where the danger is, so nothing is added about where the way out lies. */ plain?: boolean } | null = null;
  /** Where somebody is, as the player sees it. */
  protected where(o: { x: number; z: number }, above = false): string { if (above) return 'Danger above you'; const p = this.player.position, a = -wrapAngle(Math.atan2(o.x - p.x, o.z - p.z) - this.sea.controls.yaw - Math.PI), f = Math.abs(a); return f < 0.8 ? 'Danger ahead' : f > 2.3 ? 'Danger behind you' : `Danger on the ${a > 0 ? 'right' : 'left'}`; }
  /** Whether it can see. The database of one that cannot is filled by touch, which its own life looks after. */ readonly sees: boolean = true;
  /** Turns a new start towards its nearest meal, so that the first hint is about something in the picture. */
  protected face(m: { x: number; z: number } | null = this.forage()): void { const p = this.player; if (!m) return; p.yaw = Math.atan2(m.x - p.position.x, m.z - p.position.z) + LEAN; this.sea.controls.reset(p.yaw); }
  /** Turns only the camera that way, where the body and the hunters behind it are already placed. */
  protected glance(): void { const m = this.forage(), p = this.player.position, c = this.sea.controls, pitch = c.pitch; if (m) { c.reset(Math.atan2(m.x - p.x, m.z - p.z) + LEAN); c.pitch = pitch; } }
  /** What the smaller animals flee from, and how near and far they gather around the player. */
  get dangers(): Danger[] { return []; } readonly roam = { near: 16, far: 90, edge: HOME };
  /** Everything small steps aside for the player, or races away if it is hunting. */
  protected threat(p: THREE.Vector3, speed: number, reach: number): Danger { return { x: p.x, y: p.y, z: p.z, speed, reach }; }
  /** The space taken up by the player, and by those that belong to this life alone, such as its hunters. */ abstract outlines(): Iterable<Body>;
  /** Those that are held in somebody's claws, and go wherever those go. */ get clasped(): (Place | null | undefined)[] { return []; }
  abstract readonly player: { position: THREE.Vector3; yaw: number; altitude: number };
  abstract get view(): Seen; abstract begin(first?: boolean): void; abstract update(dt: number): void;

  /** Opens the last chapter of this life, set by the main loop. */
  onEnd: () => void = () => {};
  /** Tumbled along inside the mudflow. */
  swept(dt: number, x: number, z: number, speed: number, time: number): void { const p = this.player; p.position.x += x * speed * dt; p.position.z += z * speed * dt; p.yaw += Math.sin(time * 2.3) * 3.4 * dt; }
  /** True while general hints, on hiding or the edge of the sea, would only confuse. */ get hushed(): boolean { return false; }
  /** Dead on the mud, and by how much it has come apart: 0 to 1. Below 0 it is alive again. */ lie(_part: number): void { /* only where a level tells that story */ }
  /** Shown once an animal is fully grown: the player decides when the story moves on. */
  protected grown(html: string, stay: string): void {
    const pass = () => { this.closeCard(); this.onEnd(); }, more = hasLast(this.id) && !this.life.legacy; this.card('Fully grown', more ? `${html}<p>${LEGACIES[this.id].about}</p>` : `${html}<p>When you are ready, let time pass and see what becomes of you.</p>`, more ? LEGACIES[this.id].button : 'Let time pass'); this.wait = 0.5;
    this.second(more ? 'Let time pass' : stay, more ? pass : () => this.closeCard()); $('again').onclick = more ? () => this.closeCard() : pass;
  }
  protected second(text: string, act: () => void): void { $('stayon').textContent = text; $('stayon').hidden = false; $('stayon').onclick = act; }

  /** The last chapter of a grown animal, while it lasts and after. */ epilogue: Last | null = null; /** Seconds until it starts; a life that was saved fully grown gets a moment to look round. */ private wait = NaN;
  /** In a last chapter that this life runs by itself. */ get concluding(): boolean { return false; }
  /** Where to go now, in the last chapter. */ get errand(): Mark | null { return this.life.alive && !this.life.legacy ? this.epilogue?.game.mark ?? null : null; }
  /** What the last chapter needs to know about the player. */
  protected me(): Me { const p = this.player, q = p.position; return { x: q.x, y: q.y, z: q.z, yaw: p.yaw, length: this.life.now.length, low: p.altitude < 0.4, hold: this.sea.controls.holding('KeyE', 'dig') }; }
  /** How far west its sea goes. */ protected readonly west: number = -Infinity;
  /** Moves the player when something knocks it aside. */ protected get anchor(): { x: number; z: number } { return this.player.position; }
  private finale(dt: number): void {
    const { life, sea } = this, { hud, controls } = sea; if (!life.adult || !hasLast(this.id) || (life.legacy && !this.epilogue)) { life.goal = 1; life.task = 'Fully grown'; return; }
    const reading = document.body.classList.contains('card'); if (!this.epilogue) { life.goal = 0; if (!controls.enabled || !life.alive || reading) return; if (Number.isNaN(this.wait)) this.wait = 5; if (life.moulting > 0 || life.soft > 0 || (this.wait -= dt) > 0) return; this.epilogue = new Last(sea, this.id, this.me(), this.roam.edge, this.west); this.root.add(this.epilogue.root); hud.toast(`<b>Your last chapter</b> ${LEGACIES[this.id].button}`, 5); sea.sound.cue('find'); }
    const L = this.epilogue, G = L.game, T = L.tale; if (life.alive && !hud.quiet && !reading) L.update(dt, this.me(), !controls.enabled || hud.danger > 0.3, this.anchor); if (life.legacy) { hud.lesson = ''; return; }
    life.energy = Math.max(life.energy, 0.36); /* nobody starves in the middle of it */ life.goal = G.progress; life.task = G.task; hud.lesson = !life.alive ? '' : G.hint === 'lay' ? `Hold ${key('E', this.buttons.dig)} to leave your eggs here.` : G.hint === 'plough' ? `Hold ${key('E', this.buttons.dig)} and steer along the line, right behind the worm.` : G.hint === 'settle' ? `A surge is coming, full of sand. Stay where you are, hold ${key('E', this.buttons.dig)} and dig in!` : G.hint === 'leap' ? `It is leaping. ${touch ? 'Use' : 'Press'} ${key('Shift', this.buttons.dash)} and leap after it!` : G.hint === 'pounce' ? `They are packed tight. Hold ${key('Shift', this.buttons.dash)} and dash straight through the middle!` : G.hint === 'pull' ? `Your old skin has split. Press ${key('E', this.buttons.dig)} each time the closing ring meets the still one, to pull yourself out.` : G.hint.replace('{shut}', key('F', this.buttons.action)).replace('{dart}', touch ? `Use ${key('', this.buttons.dash)}` : `Hold ${key('Shift', '')}`).replace('{sink}', key('E', this.buttons.dig));
    if (G.alarm > hud.danger && life.alive && G.raider) { const q = this.player.position; this.compass(Math.atan2(G.raider.x - q.x, G.raider.z - q.z), G.alarm); }
    for (const n of G.news.splice(0)) {
      if (n === 'done') { life.legacy = 1; life.goal = 1; life.task = 'Fully grown'; hud.lesson = ''; sea.sound.cue('find'); this.onSave(); this.after(() => { if (life.alive) this.farewell(T.title, T.done, G.kin.filter((k) => k.joined && !k.gone).length); }, 2.5); break; }
      if (['coming', 'watched', 'rear', 'seen', 'wave'].includes(n)) sea.sound.cue('danger'); if (['laid', 'joined', 'ground', 'won', 'full', 'free', 'away', 'hollow', 'caught', 'tight'].includes(n)) sea.sound.cue('find'); if (['robbed', 'taken', 'beaten', 'struck', 'pulled', 'torn', 'burst'].includes(n)) sea.sound.cue('crack'); if (n === 'beaten' || n === 'taken' || n === 'torn') this.hit(); if (T.news[n]) hud.tip(T.news[n], n === 'rear' || n === 'dodged' || n === 'looks' || n === 'missed' || n === 'torn' || n === 'ready' || n === 'stops' || n === 'tight' ? 1.4 : 3.5);
    }
  }
  private farewell(title: string, html: string, count: number): void { const T = LEGACIES[this.id]; this.card(title, `${html.replace('{n}', String(count))}<ul>${T.proof.map(note).join('')}</ul><p>When you are ready, let time pass and see what becomes of you.</p>`, 'Let time pass'); this.second('Keep exploring', () => this.closeCard()); $('again').onclick = () => { this.closeCard(); this.onEnd(); }; }

  /** The search for the bones of the next animal, once this life is finished. */ seek: Seeker | null = null; private resigned = false;
  /** Called when a life begins: takes the search up, goes on with it, or drops it. */
  protected search(): Seeker | null {
    const H = this.sea.hunts, next = this.life.adult && this.life.legacy && !this.resigned ? H?.after(this.id) ?? null : null; if (this.seek && this.seek.hunt !== next) { this.seek.dispose(); this.seek = null; }
    if (next && H && !this.seek) { this.seek = new Seeker(H, next, this.sea.texture <= 512); this.root.add(this.seek.view.root); } return this.seek;
  }
  /** Ends the search for now, before time passes. */
  endSearch(): void { if (!this.seek) return; this.resigned = true; this.begin(); this.resigned = false; }
  protected seeking(dt: number, me: { x: number; y: number; z: number; yaw: number; L: number }, water: number, puff: (x: number, y: number, z: number, r: number) => void): void {
    const { sea } = this, { controls } = sea; if (this.seek) { if (this.seek.game.done) this.life.grace = Math.max(this.life.grace, 1); /* nobody bites while the finished animal is on show */ const v = this.seek.view; if (v.shown) controls.tilt(me.y < water - me.L * 0.25 ? 0.16 : 0.13, dt * 1.6); else if (v.fading) controls.tilt(0.3, dt); } const height = (x: number, z: number) => sea.terrain.height(x, z); this.seek?.update(dt, me, controls.holding('KeyF', 'moult'), controls.enabled && this.life.alive, { hud: sea.hud, sound: sea.sound, height, water, puff, eye: this.eye, key: key('F', this.buttons.action), card: (title, html, go, stay, act) => { this.card(title, html, go); this.second(stay, () => this.closeCard()); $('again').onclick = () => { this.closeCard(); act(); }; } });
  }

  private waiting: { left: number; act: () => void }[] = [];
  /** Does something later in game time, so that reading the database pauses it too. */
  protected after(act: () => void, seconds: number): void { this.waiting.push({ left: seconds, act }); }
  tick(dt: number): void { const due = this.waiting.filter((w) => (w.left -= dt) <= 0); this.waiting = this.waiting.filter((w) => w.left > 0); due.forEach((w) => w.act()); this.lesson?.at(this.life.stage); this.update(dt); this.finale(dt); }
  /** Forgets anything still to come, when the player moves to another animal. */
  leave(): void { this.waiting = []; }

  protected once(name: string): boolean { if (this.told.has(name)) return false; this.told.add(name); return true; }
  /** Seconds left of a jellyfish sting, which makes a small animal slow and clumsy. */
  protected stung = 0;
  /** Lets the sting wear off, or starts one if the tentacles touch a body this wide. Returns true at the moment of a new sting. */
  protected brush(dt: number, half: number, able: boolean): boolean {
    this.stung = Math.max(0, this.stung - dt); if (!able || this.stung > STING - 1.5 || !this.sea.community.stinging(this.player.position, half)) return false;
    const fresh = this.stung <= 0; this.stung = STING; if (fresh) { this.hit(); this.sea.journal.learn('burgessomedusa', 1); } return fresh;
  }
  protected closeCard(): void { document.body.classList.remove('card'); $('view').focus(); }
  protected card(title: string, html: string, button: string): void {
    if (!this.root.visible) return; // the player has gone to another animal meanwhile
    $('cardtitle').textContent = title; $('cardtext').innerHTML = html;
    const l = this.life; if (!l.alive && l.kept > 0) $('cardtext').insertAdjacentHTML('beforeend', `<p>You keep half of what you had eaten: ${l.kept} of ${l.now.food}.</p>`);
    $('again').textContent = button; $('stayon').hidden = true; document.body.classList.add('card');
    $('again').onclick = () => { if (!this.life.alive) this.begin(); else this.closeCard(); };
  }
  protected hit(): void { document.body.classList.remove('hit'); void document.body.offsetWidth; document.body.classList.add('hit'); }
  /** Points the warning arc at a world direction. */
  protected compass(angle: number, level: number): void { this.sea.hud.threat(-wrapAngle(angle - (this.sea.controls.yaw + Math.PI)), level); }
}
