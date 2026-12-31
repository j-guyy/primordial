import * as THREE from 'three/webgpu';
import { Chapter, type Sea } from './chapter.ts';
import { Rolling } from './legacy.ts';
import type { Life } from './life.ts';
import { Lesson } from './sizes.ts';
import { PEACE, Stalker } from './stalker.ts';
import { Air, HUNTERS, hunts, mm } from './tiny.ts';
import { Darter, type Oars, type Pull } from '../creature/darter.ts';
import type { Flock } from '../creature/kit.ts';
import { tinyFlock } from '../creature/orsten.ts';
import { PATIENCE } from './hunting.ts';
import type { Tiny } from '../world/tinies.ts';
import { FLUFF, type Shallows } from '../world/orsten.ts';
import { nimble } from '../core/motion.ts';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { CREATURES, type Note } from '../data/creatures.ts';
import { note } from '../ui/guide.ts';
import { $ } from '../ui/hud.ts';
import type { Body } from '../world/apart.ts';
import { darter, stalker } from '../world/bodies.ts';

const NAMES: Record<string, string> = { cambropachycope: '<i>Cambropachycope</i>', henningsmoenicaris: 'a larger <i>Henningsmoenicaris</i>', shadow: 'the long shadow' };
const CAUGHT: Record<string, [string, string]> = {
  cambropachycope: ['Caught by Cambropachycope', '<p>Its whole head is one eye, and that eye was on you before you saw it.</p><p>Such an eye, and limbs that could grasp, are why it is thought to have been a hunter. Nobody has found out what it ate, so this catch is our guess.</p>'],
  henningsmoenicaris: ['Caught by Henningsmoenicaris', '<p>It stared, it measured the distance, and it was on you in one dart.</p><p>Its two long-stalked eyes could judge how far away a thing was. That fits an animal that picks out its food, but no fossil shows what it took. This catch is our guess.</p>'],
  shadow: ['Taken by something unseen', '<p>You saw a long shape, and then nothing.</p><p>No fossil of a larger hunter has been found in these rocks, which only keep animals up to about two millimetres whole. Something probably did eat the small ones. An arrow worm is one suggestion, and it is our guess.</p>'],
};
/** Seconds that it takes over a catch. */
const EAT = 2.4;
interface Hunter { id: string; mind: Stalker; flock: Flock; local: { id: string; x: number; y: number; z: number; length: number }; /** The other animal it is after, and what it has caught. */ after: Tiny | null; meal: Tiny | null; eat: number; /** Where its catch was when it was grabbed, seen from the hunter, and how it lay. */ grab: { x: number; y: number; z: number; yaw: number; pitch: number }; /** Seconds until it is hungry again. */ full: number; /** Whether its mind is on the player. Not after the player has got away, until it has eaten somebody else. */ keen: boolean }

/** What the three animals of the Orsten sea share: thick water, little oxygen, the surges and the hunters. */
export abstract class TinyLife extends Chapter<Shallows> {
  abstract readonly life: Life; readonly player: Darter; readonly air = new Air(); readonly hunters: Hunter[]; override readonly roam = { near: 14, far: 200, edge: 1300 };
  /** Share of the loss of oxygen it is spared, and how hard bad water is on it. */ protected tough = 0; protected gasps = 1; /** What is new at this size. */ protected override readonly lesson: Lesson; protected closed = 0; protected hidden = false; protected inFluff = false; protected state = ''; protected done = false; private last = new THREE.Vector3(); private calmly = false; protected full: number; private finish = -1;

  constructor(sea: Sea<Shallows>, id: string, full: number, oars: Oars) {
    super(sea); this.lesson = new Lesson(id); this.full = full; this.player = new Darter(oars, sea.terrain, sea.solids); $('energy').firstChild!.nodeValue = 'Oxygen';
    this.hunters = Object.keys(HUNTERS).map((id) => { const flock = tinyFlock(id, 1); this.root.add(flock.mesh); return { id, mind: new Stalker(HUNTERS[id]), flock, local: { id, x: 0, y: 0, z: 0, length: HUNTERS[id].length }, after: null, meal: null, eat: 0, grab: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }, full: Math.random() * 10, keen: true }; });
  }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow(this.life.length / 7.6, 0.8), steps: 0, weight: 0, digging: 0, swimming: clamp(p.speed / 40) }; }
  *outlines(): Generator<Body> { const p = this.player; if (this.life.alive) yield darter(p, this.life.length, { player: true }); for (const h of this.hunters) yield stalker(h.id, h.mind, h.local.length, h.after ?? p.position); }
  get dangers() { const p = this.player; return [this.threat(p.position, p.speed + p.burst, 2 + this.life.length * (p.darting ? 1.5 : 0.55)), ...this.hunters.filter((h) => h.mind.mood !== 'roam').map((h) => ({ x: h.mind.x, y: h.mind.y, z: h.mind.z, speed: 60, reach: h.after && h.mind.mood === 'notice' ? h.local.length * 0.2 : h.local.length * 0.8 }))]; }
  /** How high above the mud a new life starts. */
  protected get start(): number { return 26 + this.life.length * 0.4; }

  begin(first = false): void {
    const { life, player, sea } = this; sea.community.small.friend = this.id; sea.community.small.bite = this.bite; life.restart(); this.air.level = 1; this.closed = 0; this.finish = -1; let x = -4, z = 6, yaw = 0.8;
    if (!first) for (let k = 0; k < 60; k++) { const a = Math.random() * 6.28, r = 40 + Math.random() * 900; x = Math.cos(a) * r; z = Math.sin(a) * r; yaw = Math.random() * 6.28; if (!sea.rocks.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + life.length)) break; }
    player.size = life.length / this.full; sea.terrain.follow(x, z); player.place(x, z, yaw, this.start); this.last.copy(player.position); sea.controls.reset(yaw); this.far(); const floor = (a: number, b: number) => sea.terrain.height(a, b);
    for (const h of this.hunters) { this.drop(h); h.mind.begin(x, z, this.roam.far * 0.85, floor); } sea.community.storm.end(); sea.community.stale.clear(); sea.community.gather(x, z, this.roam.near, this.roam.far); this.settle(x, z); this.face(); this.closeCard();
  }
  protected abstract settle(x: number, z: number): void;
  private far(): void { const s = this.view.scale; this.roam.far = 105 + s * 62; this.roam.near = 6 + this.life.length * 0.9; }

  /** The longest that it can catch, if it hunts. */ protected get bite(): number { return 0; }
  /** How deep it has its head in the mud, where there is no oxygen. */ protected digs = 0;
  /** What the keys ask of the body. */ protected abstract steer(dt: number, playing: boolean): Pull;
  /** Feeding, and the picture of the animal. */ protected abstract act(dt: number, playing: boolean): void;
  protected abstract advice(threat: number): string;

  update(dt: number): void {
    const { life, player, sea } = this, { controls, hud, community: C } = sea, playing = controls.enabled, alive = life.alive, S = C.storm, was = S.phase; if (playing) life.update(dt); this.far(); player.size = life.length / this.full;
    // In the last chapter one trouble comes at a time: no surge while a hunter is about, and no hunter while a surge is.
    const G = this.lastly; if (G && S.phase === 'calm' && (G.tense || this.hunters.some((h) => !h.after && h.mind.mood !== 'roam'))) S.wait = Math.max(S.wait, 14);
    S.update(dt, playing && alive && (life.eaten > 2 || life.stage > 0)); if (S.phase !== was) this.surge(S.phase);
    if (G instanceof Rolling) { S.angle = G.way; S.push = G.force * 0.85; S.dark = Math.max(S.dark, damp(S.dark, 0.3, 2, dt)); S.murk = Math.max(S.murk, damp(S.murk, 0.2, 2, dt)); S.lean = G.force; S.roar = 0.3 + Math.abs(G.force) * 0.55; }
    // A surge drags everything along, the small ones most.
    C.small.bite = this.bite; const flow = C.flow, light = 1 / (1 + life.length / 70), low = player.altitude < 48 + life.length * 0.3, tumble = S.push > 0.25 && low && this.closed < 0.5 && alive;
    if (alive) { const want = this.steer(dt, playing); player.update(dt, { ...want, flow: { x: flow.x * light, z: flow.z * light } }, sea.near); if (tumble) { player.yaw += Math.sin(S.clock * 2.7) * 3.2 * S.push * light * dt; player.pitch += Math.sin(S.clock * 3.9) * 1.6 * dt; } } else { player.position.y = Math.max(player.position.y - dt * 4, sea.terrain.height(player.position.x, player.position.z) + life.length * 0.1); player.velocity.set(0, 0, 0); }
    const p = player.position, floor = sea.terrain.height(p.x, p.z), stale = C.stale.at3(p), buried = clamp((floor - (p.y - life.length * 0.1)) / (2 + life.length * 0.06)); this.inFluff = p.y - floor < FLUFF + life.length * 0.05; const cover = C.covered(p, floor) && life.length < 30, still = player.speed + player.burst < player.oars.cruise * Math.sqrt(player.size) * 0.62;
    this.hidden = alive && still && ((this.inFluff && life.length < 34) || cover);
    if (playing && alive && !sea.calm && this.air.update(dt, { fluff: this.inFluff, stale: stale * this.gasps, mud: Math.max(buried, this.digs), tumbling: tumble }, this.tough)) this.suffocate(stale > 0.3, buried > 0.3); if (sea.calm) this.air.level = 1;
    if (playing && alive) {
      if (stale > 0.35 && this.once('stale')) hud.tip('This dark water came out of the mud and has no oxygen in it. Do not stay long: swim up or out of it.', 6);
      if (this.air.level < 0.45 && this.air.falling && this.once('air')) hud.tip('You are running out of oxygen. Rise into clear water to breathe.', 5); if (this.air.level > 0.95) this.told.delete('air');
      if (cover && life.eaten > 0 && this.once('cover')) hud.tip('Among these threads of bacteria a hunter loses sight of you, as long as you hardly move.', 5);
    }
    this.hunt(dt, playing, floor); this.act(dt, playing); this.last.copy(p); this.show(dt, playing, cover, stale, tumble);
    if (this.finish > 0 && (this.finish -= dt) <= 0 && life.alive) this.adult();
  }

  /** The last chapter, while it lasts. */ protected get lastly() { return this.life.legacy ? null : this.epilogue?.game ?? null; }
  private surge(phase: string): void {
    const { hud, sound, community: C, controls } = this.sea; if (phase === 'clearing') { const p = this.player.position; C.stale.spread(p.x, p.z, 70 + this.view.scale * 34); this.stirred(C.stale.pools); } if (!controls.enabled || !this.life.alive) return;
    if (phase === 'warning') { sound.cue('danger'); hud.tip(this.warning, 7); } if (phase === 'clearing') hud.tip('The surge has passed. It has thrown up food, and let bad water out of the mud. Look out for the dark patches.', 7);
  }
  protected warning = 'It is getting dark. A storm surge is about to tear at the bottom. Swim up, away from the mud, and ride it out.';
  /** Food is thickest where the surge passed, and so is the bad water. */ protected stirred(_pools: { x: number; z: number }[]): void { /* only for those that sieve */ }

  /** Who has seen the player, and what to do about it. */
  protected alarm(who: string, shadow: boolean): string { return `${who} ${shadow ? 'Get down into the fluff and lie still, or dart aside when it comes.' : 'It darts straight and cannot turn: dart sideways at the last moment, or lie still in the fluff.'}`; }
  /** The smallest and the largest of the small ones that each goes for. */
  private range(h: Hunter): [number, number] { const L = h.local.length; return h.id === 'shadow' ? [8, 45] : [1, L * 0.55]; }
  private drop(h: Hunter): void { if (h.meal) { h.meal.held = false; h.meal.fear = 1.5; } h.meal = h.after = null; }
  /** Somebody else than the player ends up in its limbs, and is eaten there. */
  private caught(h: Hunter, t: Tiny): void {
    const { sea, player } = this, m = h.mind; h.meal = t; h.after = null; t.held = true; h.eat = EAT; h.grab = { x: t.x - m.x, y: t.y - m.y, z: t.z - m.z, yaw: t.yaw, pitch: t.pitch }; if (!this.life.alive || !sea.controls.enabled || Math.hypot(m.x - player.position.x, m.z - player.position.z) > this.roam.far * 0.6 || !this.onScreen(new THREE.Vector3(m.x, m.y, m.z))) return;
    sea.journal.learn(h.id, 1); sea.sound.cue('eat'); if (!this.lastly && !this.hunters.some((o) => o !== h && !o.after && o.mind.mood !== 'roam') && this.once('feast' + h.id)) { const name = NAMES[h.id].replace(/^a larger/, 'A larger').replace(/^the/, 'The'); sea.hud.tip(`${name} has caught <i>${CREATURES.find((c) => c.id === t.id)!.name}</i>. While it eats, it leaves you alone.`, 5); }
  }
  private chew(dt: number, h: Hunter): void {
    const t = h.meal!, m = h.mind, c = Math.cos(m.pitch), r = h.local.length * 0.48 + t.length * 0.35; h.eat -= dt; if (!t.held) { h.meal = null; return; }
    if (h.eat <= 0) { this.sea.community.small.take(t); h.meal = null; h.full = 5 + Math.random() * 7; h.keen = true; return; } 
    // The limbs draw it in from where it was, and turn it round. It struggles less and less.
    const g = h.grab, k = smooth(0, 0.35, EAT - h.eat), left = clamp(h.eat / 1.4), yaw = g.yaw + wrapAngle(m.yaw + 1.3 - g.yaw) * k, at = (from: number, to: number) => lerp(from, to, k);
    this.sea.community.small.hold(t, { x: m.x + at(g.x, Math.sin(m.yaw) * c * r), y: m.y + at(g.y, Math.sin(m.pitch) * r - h.local.length * 0.16), z: m.z + at(g.z, Math.cos(m.yaw) * c * r) }, lerp(0.04, 1, left), yaw, at(g.pitch, 0.3), dt * lerp(5, 22, left), lerp(0.2, 1.4, left));
  }

  private hunt(dt: number, playing: boolean, _floor: number): void {
    const { life, sea, player } = this, { hud, journal, sound } = sea, p = player.position, v = { x: (p.x - this.last.x) / Math.max(dt, 1e-3), z: (p.z - this.last.z) / Math.max(dt, 1e-3) }, ground = (a: number, b: number) => sea.terrain.height(a, b); let level = 0, angle = 0;
    for (const h of this.hunters) {
      if (h.full < -30) h.keen = true; // nobody else about
      const G = this.lastly, spared = !!G && (G.solo || G.tense || sea.community.storm.phase !== 'calm' || sea.community.storm.wait < 9), wanted = !spared && h.keen && playing && !sea.calm && life.alive && life.grace <= 0 && hunts(h.id, life.length) && h.full <= 0 && !h.meal && this.closed < 0.6 && sea.community.storm.push < 0.3 && !this.hunters.some((o) => o !== h && !o.after && o.mind.mood !== 'roam'), m = h.mind, before = m.mood, gone = m.escaped; if (Math.hypot(m.x - p.x, m.z - p.z) > this.roam.far * 1.5 + h.local.length * 2) this.drop(h), h.flock.moved(0), m.begin(p.x, p.z, this.roam.far * 1.1 + h.local.length, ground); /* a long one needs more room to go out of sight, or it would jump about in the haze */
      // Hungry, it takes whoever is in reach. The player comes first, and somebody else once the player has hidden or got away.
      h.full -= dt; if (h.meal) this.chew(dt, h); if (m.mood === 'roam' && !(m.drawn > 0 && h.after && h.after.gone <= 0 && !h.after.held)) { h.after = null; const d = Math.hypot(m.x - p.x, m.y - p.y, m.z - p.z); if (m.ready && h.full <= (h.keen && wanted && !this.hidden ? -PATIENCE : 0) && !h.meal && sea.community.storm.push < 0.3 && (!h.keen || !wanted || this.hidden || d > m.how.sight)) h.after = sea.community.small.quarry(...this.range(h), m, m.how.sight * 0.8); }
      const t = h.after, got = m.update(dt, t ? { x: t.x, y: t.y, z: t.z, vx: Math.sin(t.yaw) * t.speed, vz: Math.cos(t.yaw) * t.speed, length: t.length, speed: 14, hidden: false, wanted: t.gone <= 0 && !t.held, other: true } : { x: p.x, y: p.y, z: p.z, vx: clamp(v.x, -60, 60), vz: clamp(v.z, -60, 60), length: life.length, speed: player.speed + player.burst, hidden: this.hidden, wanted }, ground, Math.min(this.roam.far * 0.6, HUNTERS[h.id].sight * 1.9));
      m.show(dt, { rate: h.id === 'shadow' ? 5.3 : h.id === 'henningsmoenicaris' ? 9 : 8, open: 0.6, holds: !!h.meal });  Object.assign(h.local, { x: m.x, y: m.y, z: m.z }); h.flock.set(0, m, h.local.length, m.yaw + m.turn / nimble(h.local.length), m.pitch, m.phase, m.effort, m.act, m.bend(h.id === 'shadow' ? 1 : 0.25), m.lean);
      if (t) { // the player has nothing to do with this one
        if (m.mood === 'notice') m.timer = Math.min(m.timer, 1); if (got) this.caught(h, t); if (m.escaped > gone) { m.escaped = gone; m.leave = Math.min(m.leave, 3 + Math.random() * 4); h.keen ||= Math.random() < 0.5; h.after = null; } continue;
      }
      if (m.level > level) { level = m.level; angle = Math.atan2(m.x - p.x, m.z - p.z); }
      // One hunt at a time, and a while to feed in between.
      if (m.escaped > gone) { h.keen = got; if (!got) h.full = 0; for (const o of this.hunters) o.mind.spare(got ? PEACE.tiny : PEACE.escape); } // it swims off, and looks for somebody else
      if (!playing) continue;
      if (before === 'roam' && m.mood === 'notice') { sound.cue('danger'); journal.learn(h.id, 1); hud.tip(this.alarm(h.id === 'shadow' ? 'A long shadow has stopped above you.' : `You are being watched by ${NAMES[h.id]}.`, h.id === 'shadow'), 5); }
      if (m.escaped > gone && !got && life.alive) journal.learn(h.id, 2);
      if (got && life.alive) { const bite = life.bite(); this.hit(); sound.cue('crack'); journal.learn(h.id, 1); journal.learn(h.id, 2); if (bite === 'hurt') { player.stamina = 1; player.shoot(); hud.tip('It had you for a moment, but you slipped away. Being caught again before you heal would be the end.', 6); } if (bite === 'dead') { this.onSave(); const [title, text] = CAUGHT[h.id]; this.over(title, `${text}<p class="proof"><b class="guess">Our guess</b></p>`); } }
    }
    sea.community.near = this.hunters.map((h) => h.local); this.compass(angle, life.alive ? level : 0);
  }
  private over(title: string, text: string): void { this.after(() => { if (!this.life.alive) this.card(title, text, this.life.stage ? 'Start again from your last size' : 'Start again'); }, 1.8); }
  private suffocate(stale: boolean, mud: boolean): void {
    this.life.die(); this.hit(); this.onSave(); this.over(mud ? 'Lost in the mud' : 'No oxygen left', `<p>${mud ? 'You sank into the black mud, where there is no oxygen at all.' : stale ? 'The bad water that the surge let out of the mud closed around you.' : 'You stayed in the fluff for too long, just above mud that has no oxygen in it.'}</p><p>This is how the fossils of this place may have begun: almost nothing could live in such mud, so almost nothing disturbed the dead. How long you can hold out is our guess.</p><p class="proof"><b class="inferred">Inferred</b><a href="https://doi.org/10.1016/j.palwor.2006.10.005" target="_blank" rel="noopener">Maas and others, 2006</a></p>`);
  }

  /** One mouthful more, or a bigger one. Grows when it is time. */
  protected fed(worth = 1): void {
    const { life, sea } = this; life.eat(worth); sea.journal.learn(this.id, 1); sea.journal.learn(this.id, 2);
    if (life.grow()) { sea.sound.cue('find'); sea.hud.toast(`<b>You have moulted and grown</b> You are now ${mm(life.now.length)} long.${this.news()}`, 6); if (life.adult && !this.done) { this.done = true; sea.journal.learn(this.id, 3); this.finish = 3; } } this.onSave();
  }
  /** What is new about the body at this size. */ protected news(): string { return ''; }
  protected abstract adult(): void;
  protected proof(n: Note): string { return `<ul>${note(n)}</ul>`; }

  private show(dt: number, playing: boolean, cover: boolean, stale: number, tumble: boolean): void {
    const { life, player, sea: { hud } } = this; hud.text('stage', `${life.now.name}, ${mm(life.length)}`); hud.bar('growth', life.adult ? life.goal : clamp((life.food + this.part) / life.now.food)); hud.flag('growbar', 'ready', false); hud.flag('moult', 'show', !!this.buttons.action);
    if (playing !== this.calmly) this.calmly = playing; hud.flag('energy', 'show', playing && this.air.level < 0.985); hud.flag('energy', 'low', this.air.level < 0.35); hud.bar('fuel', this.air.level);
    const bad = life.wound > 0 || stale > 0.35 || tumble, text = this.closed > 0.6 ? 'Shut tight' : tumble ? 'Tumbled by the surge' : stale > 0.35 ? 'In bad water' : this.lastly?.solo ? life.task : cover && this.hidden ? 'Hidden among the threads' : this.hidden ? 'Hidden in the fluff' : life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : this.state || (life.adult ? life.task : `Food ${life.food} of ${life.now.food}`);
    hud.text('state', text); hud.flag('state', 'bad', bad && this.closed <= 0.6); hud.flag('state', 'good', this.hidden || this.closed > 0.6); hud.bar('stamina', player.stamina); hud.flag('effort', 'show', player.stamina < 0.98);
    if (!playing) return; hud.tip(!life.alive ? '' : this.advice(hud.danger) || this.lesson.update(dt, life.stage, hud.danger > 0.05)); hud.update(dt);
  }
  /** Share of the next mouthful already taken. */ protected part = 0;
  /** Carried down into the mud, for the end of its life. */
  override swept(dt: number, x: number, z: number, speed: number, time: number): void { super.swept(dt, x, z, speed, time); const p = this.player.position; p.y = Math.max(p.y - dt * (3 + this.life.length * 0.12), this.sea.terrain.height(p.x, p.z) - this.life.length * 0.3); }
}
