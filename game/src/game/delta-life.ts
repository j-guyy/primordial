import * as THREE from 'three/webgpu';
import { Chapter, key, type Sea } from './chapter.ts';
import { Breath, dimness, prowls, PROWLERS, staleness, type Wave } from './delta.ts';
import type { Life } from './life.ts';
import { Stalker } from './stalker.ts';
import type { Note } from '../data/creatures.ts';
import { deltaFlock } from '../creature/delta.ts';
import type { Flock } from '../creature/kit.ts';
import { Swimmer, type Fins, type Steer } from '../creature/swimmer.ts';
import type { DeltaCompany } from '../world/chengjiang.ts';
import { clamp } from '../core/noise.ts';
import { note } from '../ui/guide.ts';
import { $ } from '../ui/hud.ts';

const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>';
const NAMES: Record<string, string> = { isoxys: '<i>Isoxys</i>', amplectobelua: 'a big <i>Amplectobelua</i>' };
const CAUGHT: Record<string, [string, string]> = {
  isoxys: ['Caught by Isoxys', `<p>Two huge round eyes had picked you out, and it shot forward.</p><p>A relative of this animal had limbs made for seizing prey. Nobody has found out what it ate, so this catch is our guess.</p>${GUESS}`],
  amplectobelua: ['Caught by Amplectobelua', `<p>One long spine closed against the tip of its claw, with you in between.</p><p>Its claws could clearly pinch and hold. What they held is not known, so this catch is our guess.</p>${GUESS}`],
  omnidens: ['Swallowed by Omnidens', `<p>What looked like a ring in the mud was a mouth.</p><p>Only the teeth and front limbs of this giant have ever been found. That it lay buried and waited is our guess.</p>${GUESS}`],
};
interface Hunter { id: string; mind: Stalker; flock: Flock; local: { id: string; x: number; y: number; z: number; length: number }; beat: number }

/** What the three animals of Chengjiang share: the river's floods, water that is too fresh or has no oxygen, and the hunters. */
export abstract class DeltaLife extends Chapter<DeltaCompany> {
  abstract readonly life: Life; readonly player: Swimmer; readonly breath = new Breath(); readonly hunters: Hunter[]; override readonly roam = { near: 9, far: 120, edge: 700 };
  protected readonly art: Flock; protected full: number; protected act = 0; protected part = 0; protected state = ''; protected hidden = false; protected sheltered = 0; protected done = false; private finish = -1; private last = new THREE.Vector3(); private jaws = 0;
  /** Whether water that is too fresh, or without oxygen, can end it. */ protected readonly frail: boolean = true;
  /** How much farther than others it notices a hunter that is not yet after it. */ protected readonly wary: number = 0;

  constructor(sea: Sea<DeltaCompany>, id: string, full: number, fins: Fins, detail = 1.7) {
    super(sea); this.full = full; this.player = new Swimmer(fins, sea.terrain, sea.solids); this.art = deltaFlock(id, 1, detail); this.root.add(this.art.mesh);
    this.hunters = Object.keys(PROWLERS).map((h) => { const flock = deltaFlock(h, 1, 1.2); this.root.add(flock.mesh); return { id: h, mind: new Stalker(PROWLERS[h]), flock, local: { id: h, x: 0, y: 0, z: 0, length: PROWLERS[h].length }, beat: 0 }; });
  }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow((this.life.length / 7.2) * 0.86, 0.86), steps: 0, weight: 0, digging: 0, swimming: clamp(p.speed / 40) }; }
  get dangers() { const p = this.player; return [this.threat(p.position, p.speed, 1.2 + this.life.length * (p.dashing ? 1.3 : 0.6)), ...this.hunters.filter((h) => h.mind.mood !== 'roam').map((h) => ({ x: h.mind.x, y: h.mind.y, z: h.mind.z, speed: 40, reach: 4 + h.local.length * 0.6 }))]; }
  /** Where a new life starts, and how high above the mud. */ protected readonly home = { x: -170, z: 0, wide: 200 }; protected get start(): number { return 5; }
  protected far(): void { const s = this.view.scale; this.roam.far = 92 + 46 * s; this.roam.near = 7 + this.life.length * 1.1; }

  begin(first = false): void {
    const { life, player, sea } = this; life.restart(); this.breath.level = 1; this.finish = -1; this.act = this.jaws = 0; let x = this.home.x, z = this.home.z, yaw = 1.1;
    if (!first) for (let k = 0; k < 60; k++) { x = this.home.x + (Math.random() - 0.5) * this.home.wide; z = (Math.random() - 0.5) * this.home.wide * 3; yaw = Math.random() * 6.28; if (!sea.rocks.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + life.length)) break; }
    player.size = life.length / this.full; sea.terrain.follow(x, z); player.place(x, z, yaw, this.start); this.last.copy(player.position); sea.controls.reset(yaw); this.far(); const floor = (a: number, b: number) => sea.terrain.height(a, b);
    for (const h of this.hunters) h.mind.begin(x, z, this.roam.far * 0.9, floor); sea.community.flood.end(); sea.community.gather(x, z, this.roam.near, this.roam.far, this.roam.edge); this.settle(x, z); this.closeCard();
  }
  protected abstract settle(x: number, z: number): void;
  /** What the keys ask of the body. */ protected abstract steer(dt: number, playing: boolean): Steer;
  /** Feeding, and whatever is special about it. */ protected abstract live(dt: number, playing: boolean): void;
  protected abstract advice(threat: number): string;
  protected abstract adult(): void;
  protected roll = 0; protected effort(): number { const p = this.player; return p.dashing ? 1.2 : 0.4 + clamp(p.speed / (p.fins.cruise * Math.sqrt(p.size))) * 0.5; }

  update(dt: number): void {
    const { life, player, sea } = this, { controls, hud, community: C } = sea, F = C.flood, playing = controls.enabled, was = F.phase; if (playing) life.update(dt); this.far(); player.size = life.length / this.full;
    F.update(dt, playing && life.alive && (life.eaten > 3 || life.stage > 0)); if (F.phase !== was) this.flooded(F.phase);
    const p = player.position; if (life.alive) { const want = this.steer(dt, playing); player.update(dt, want, sea.near); p.x += F.murk * (1 - dimness(p.x)) * 1.6 * dt; } else p.y = Math.max(p.y - dt * 3, sea.terrain.height(p.x, p.z) + life.length * 0.06);
    const floor = sea.terrain.height(p.x, p.z), above = p.y - floor, fresh = F.at(p.x, above), stale = staleness(p.x, above);
    if (playing && life.alive && this.frail && !sea.calm && this.breath.update(dt, fresh, stale, this.sheltered)) this.choke(fresh > stale); if (sea.calm) this.breath.level = 1;
    if (playing && life.alive && this.frail) { if (this.breath.level < 0.5 && this.breath.falling && this.once('weak')) hud.tip(fresh > stale ? this.refuge : 'There is little oxygen near the mud out here. Go back towards the river.', 6); if (this.breath.level > 0.95) this.told.delete('weak'); }
    this.live(dt, playing); this.hunt(dt, playing); this.last.copy(p); this.draw(); this.show(dt, playing, fresh, stale);
    if (this.finish > 0 && (this.finish -= dt) <= 0 && life.alive) this.adult();
  }
  protected draw(): void { const { life, player: q } = this; this.art.set(0, q.position, life.length, q.yaw, q.pitch, q.phase, life.alive ? this.effort() : 0.03, this.act, clamp(q.turn * 0.06, -0.3, 0.3), this.roll - clamp(q.turn * 0.07, -0.35, 0.35)); }

  protected refuge = 'The river water is too fresh for you. Swim away from the river, to the dim side, or stay right down on the mud.';
  /** Told at each step of a flood. */
  private flooded(phase: Wave): void {
    const { hud, sound, community: C, controls, terrain } = this.sea; if (phase === 'clearing') { C.swept.clear(); terrain.bury(0.15); this.renewed(); } if (!controls.enabled || !this.life.alive) return;
    if (phase === 'ceiling') { sound.cue('danger'); hud.tip(this.warning, 8); } if (phase === 'rain') hud.tip(this.raining, 6); if (phase === 'clearing') hud.tip(this.after_, 7);
  }
  protected warning = 'The light is turning brown. The river is in flood, and its water is spreading overhead. It will be too fresh for you near the river.';
  protected raining = 'Now the mud comes down. Fresh water harms you near the river, and most of all higher up.';
  protected after_ = 'The flood is over. It has brought new food.';
  /** New mud and new food lie everywhere. */ protected renewed(): void { /* for those that feed on it */ }

  private hunt(dt: number, playing: boolean): void {
    const { life, sea, player } = this, { hud, journal, sound, community: C } = sea, p = player.position, V = player.velocity, ground = (a: number, b: number) => sea.terrain.height(a, b); let level = 0, angle = 0; const open = playing && !sea.calm && life.alive && life.grace <= 0;
    for (const h of this.hunters) {
      const m = h.mind, before = m.mood, gone = m.escaped, wanted = open && prowls(h.id, life.length) && C.flood.murk < 0.5 && !this.hunters.some((o) => o !== h && o.mind.mood !== 'roam'); if (Math.hypot(m.x - p.x, m.z - p.z) > this.roam.far * 1.6) m.begin(p.x, p.z, this.roam.far * 1.1, ground);
      const got = m.update(dt, { x: p.x, y: p.y, z: p.z, vx: V.x, vz: V.z, length: life.length, speed: player.speed, hidden: this.hidden, wanted }, ground, Math.min(this.roam.far * 0.7, PROWLERS[h.id].sight * 1.7));
      const seen = this.present(h.id); h.beat += dt * (h.id === 'isoxys' ? 11 : 3) * (0.5 + m.speed / 14); Object.assign(h.local, { x: m.x, y: seen ? m.y : -999, z: m.z }); h.flock.set(0, m, seen ? h.local.length : 0, m.yaw, m.pitch, h.beat, m.mood === 'dart' ? 1.4 : 0.7, m.mood === 'dart' ? 1 : m.mood === 'notice' ? 0.35 : 0);
      if (m.level > level) { level = m.level; angle = Math.atan2(m.x - p.x, m.z - p.z); }
      if (wanted && this.wary && m.mood === 'roam') { const d = Math.hypot(m.x - p.x, m.y - p.y, m.z - p.z), k = 0.3 * clamp((h.mind.how.sight * this.wary - d) / (h.mind.how.sight * 0.4)); if (k > level) { level = k; angle = Math.atan2(m.x - p.x, m.z - p.z); } }
      if (m.escaped > gone) for (const o of this.hunters) o.mind.spare(got ? 45 : 26); if (!playing) continue;
      if (before === 'roam' && m.mood === 'notice') { sound.cue('danger'); journal.learn(h.id, 1); hud.tip(`You are being watched by ${NAMES[h.id]}. ${this.hide}`, 5); } if (m.escaped > gone && !got && life.alive) journal.learn(h.id, 2);
      if (got && life.alive) { journal.learn(h.id, 1); journal.learn(h.id, 2); this.bitten(h.id); }
    }
    // Omnidens lies still until something swims over its mouth.
    if (this.jaws > 0) this.jaws -= dt; for (const o of C.lurkers.list) {
      const m = C.lurkers.mouth(o), d = Math.hypot(m.x - p.x, m.z - p.z), up = p.y - m.y, R = o.length * 0.11 + life.length * 0.3, prey = life.alive && life.length < 40, close = prey && d < R * 3.2 && up < o.length * 0.42; o.gape = clamp(o.gape + (close && o.rest <= 0 ? dt / 1.5 : -dt * 1.4));
      if (close && open && d < R * 2.6 && this.once('gape')) { sound.cue('danger'); journal.learn('omnidens', 1); hud.tip('The mud beside you has teeth. Get away from it.', 4); } if (!close && d < R * 6 && o.gape < 0.1) this.told.delete('gape');
      if (close && open) { level = Math.max(level, 0.35 + o.gape * 0.65); angle = Math.atan2(m.x - p.x, m.z - p.z); } if (o.gape >= 1 && o.rest <= 0) { o.rest = 7; sound.cue('crack'); if (open && d < R * 1.35 && up < o.length * 0.26) { journal.learn('omnidens', 2); this.bitten('omnidens'); } else if (prey) journal.learn('omnidens', 2); }
    }
    C.near = this.hunters.filter((h) => this.present(h.id)).map((h) => h.local); this.compass(angle, life.alive ? level : 0);
  }
  protected hide = 'It darts straight ahead: swim aside at the last moment.';
  protected present(_id: string): boolean { return true; }
  private bitten(id: string): void {
    const { life, player, sea } = this, bite = life.bite(); if (bite === 'safe') return; this.hit(); sea.sound.cue('crack'); if (bite === 'hurt') { player.stamina = 1; sea.hud.tip('It had you for a moment, but you slipped away. Being caught again before you heal would be the end.', 6); } else { this.lost(); this.onSave(); this.over(...CAUGHT[id]); }
  }
  /** Lets go of whatever it was doing, at the moment it dies. */ protected lost(): void { /* nothing by default */ }
  protected over(title: string, text: string): void { this.after(() => { if (!this.life.alive) this.card(title, text, this.life.stage ? 'Start again from your last size' : 'Start again'); }, 1.8); }
  private choke(fresh: boolean): void {
    this.life.die(); this.hit(); this.lost(); this.onSave(); this.over(fresh ? 'The water was too fresh' : 'No oxygen left', `${fresh ? '<p>The river in flood pushed its fresh water far out into the sea, and you were made for salt water.</p><p>Floods like this one are how much of the mud here arrived. How long an animal like you could bear them is our guess.</p>' : '<p>Out here the water close to the mud holds little oxygen.</p><p>That is one reason why the fossils are so good: there was hardly anything down there to disturb the dead. How long you can hold out is our guess.</p>'}${this.proof({ text: 'The mud was laid down in front of a river delta, by floods and storms.', evidence: 'inferred', source: ['Saleh and others, 2022', 'https://doi.org/10.1038/s41467-022-29246-z'] })}`);
  }
  protected proof(n: Note): string { return `<ul>${note(n)}</ul>`; }

  /** One meal more. */
  protected fed(): void { const { life, sea } = this; life.eat(); sea.journal.learn(this.id, 1); sea.journal.learn(this.id, 2); this.onSave(); }
  /** Bigger now, with or without a moult. */
  protected bigger(title: string, news: string): void { const { life, sea } = this; sea.sound.cue('find'); sea.hud.toast(`<b>${title}</b> You are now ${life.now.length} cm long.${news}`, 6); if (life.adult && !this.done) { this.done = true; sea.journal.learn(this.id, 3); this.finish = 3; life.grace = Math.max(life.grace, 6); } this.onSave(); }
  protected ripe(): string { return `You have outgrown your skin. Hold ${key('F', this.buttons.action)} to shed it.`; }

  /** What the gauge under the growth bar shows: how well it bears the water, or how hungry it is. */
  protected gauge(): { label: string; level: number; show: boolean } { return { label: 'Strength', level: this.breath.level, show: this.breath.level < 0.985 }; }
  private show(dt: number, playing: boolean, fresh: number, stale: number): void {
    const { life, player, sea: { hud } } = this, g = this.gauge(), label = $('energy').firstChild!; if (label.nodeValue !== g.label) label.nodeValue = g.label;
    hud.text('stage', `${life.now.name}, ${life.length < 10 ? life.length.toFixed(1) : life.length.toFixed(0)} cm`); hud.bar('growth', life.moulting > 0 ? life.moulting : life.adult ? 1 : clamp((life.food + this.part) / life.now.food)); hud.flag('growbar', 'ready', life.ready && this.moults);
    hud.flag('energy', 'show', playing && g.show); hud.flag('energy', 'low', g.level < 0.35); hud.bar('fuel', g.level); hud.flag('moult', 'show', this.moults);
    const harm = this.frail && fresh * (1 - this.sheltered) > 0.18, thin = this.frail && stale > 0.3, bad = harm || thin || life.wound > 0 || life.soft > 0.15, text = life.moulting > 0 ? 'Shedding your skin' : harm ? 'Water too fresh' : thin ? 'Little oxygen here' : this.hidden ? this.state || 'Hidden' : life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * 45)} s` : life.soft > 0 ? `Soft skin: ${Math.ceil(life.soft * 25)} s` : this.state || (life.ready && this.moults ? 'Ready to moult' : life.adult ? 'Fully grown' : `Food ${life.food} of ${life.now.food}`);
    hud.text('state', text); hud.flag('state', 'bad', bad && !(this.hidden && !harm)); hud.flag('state', 'good', this.hidden && !harm); hud.bar('stamina', player.stamina); hud.flag('effort', 'show', player.stamina < 0.98);
    if (!playing) return; hud.tip(life.alive ? this.advice(hud.danger) : ''); hud.update(dt);
  }
  protected readonly moults: boolean = false;
  override swept(dt: number, x: number, z: number, speed: number, time: number): void { super.swept(dt, x, z, speed, time); this.draw(); }
}
