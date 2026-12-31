import { mode } from './mode.ts';
import * as THREE from 'three/webgpu';
import { Chapter, type Sea } from './chapter.ts';
import { after, MENU, PROWLERS } from './fezouata.ts';
import { PATIENCE } from './hunting.ts';
import type { Life } from './life.ts';
import { Stalker } from './stalker.ts';
import type { Phase } from '../world/storm.ts';
import { fezouataFlock } from '../creature/fezouata.ts';
import type { Flock } from '../creature/kit.ts';
import { CREATURES } from '../data/creatures.ts';
import { clamp } from '../core/noise.ts';
import { $ } from '../ui/hud.ts';
import type { Body } from '../world/apart.ts';
import { stalker } from '../world/bodies.ts';
import type { Dweller } from '../world/dwellers.ts';
import type { FezouataCompany } from '../world/fezouata.ts';

export const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>';
/** Which card and which model each hunter goes by. */
const CARD: Record<string, string> = { falciscaris: 'falciscaris', scorpion: 'carcinosoma', elder: 'carcinosoma' }, CALLED: Record<string, string> = { falciscaris: '<i>Falciscaris</i>', scorpion: 'a large sea scorpion', elder: 'an older sea scorpion' };
const CAUGHT: Record<string, [string, string]> = {
  falciscaris: ['Caught by Falciscaris', `<p>Long curved spines closed round you from above.</p><p>Only the front limbs of this animal are known. They were built for raking the sea floor, so catching a small swimmer near the mud is our guess.</p>${GUESS}`],
  scorpion: ['Caught by a sea scorpion', `<p>You were crossing open water, and it came from the side.</p><p>Only pieces of the sea scorpions of this sea are known, up to about 30 cm of body. One this large, and hunting up here, is our guess.</p>${GUESS}`],
  elder: ['Caught by one of your own kind', `<p>It was several times your length, and hungry.</p><p>Many hunters of today eat the young of their own kind. That these did too is our guess.</p>${GUESS}`],
};
interface Prowler { id: string; mind: Stalker; flock: Flock; local: { id: string; x: number; y: number; z: number; length: number }; after: Dweller | null; meal: Dweller | null; eat: number; full: number; peace: number; keen: boolean }
export interface Self { readonly position: THREE.Vector3; yaw: number; readonly altitude: number }

/** What the three animals of the Fezouata share: storms, hunters, and a last journey once they are grown. */
export abstract class FezouataLife extends Chapter<FezouataCompany> {
  abstract readonly life: Life; abstract readonly player: Self; readonly hunters: Prowler[]; override readonly roam = { near: 10, far: 120, edge: 500 };
  protected state = ''; protected part = 0; protected act = 0; protected hidden = false; protected done = false; /** The last chapter: 0 not begun, 1 under way, 2 finished. */ quest = 0; private pause = 0; private last = new THREE.Vector3(); protected going = { x: 0, z: 0, speed: 0 }; private heard = 'calm' as Phase;

  constructor(sea: Sea<FezouataCompany>, hunters: string[]) {
    super(sea); this.hunters = hunters.map((id) => { const flock = fezouataFlock(CARD[id], 1, 1.2), how = { ...PROWLERS[id].how }; flock.room = 0.4; this.root.add(flock.mesh); return { id, mind: new Stalker(how), flock, local: { id: CARD[id], x: 0, y: -900, z: 0, length: how.length }, after: null, meal: null, eat: 0, full: 0, peace: 0, keen: true }; });
  }
  get ground() { return (x: number, z: number) => this.sea.terrain.height(x, z); }
  /** The body of the player, and those that live only in this life. */ protected abstract body(): Body | null;
  override *outlines(): Generator<Body> { const b = this.life.alive ? this.body() : null; if (b) yield b; for (const h of this.hunters) if (this.present(h)) yield stalker(h.id, h.mind, h.local.length, h.after ?? this.player.position); }
  override get dangers() { const p = this.player.position; return [this.threat(p, this.going.speed, this.alarm), ...this.hunters.filter((h) => this.present(h) && h.mind.mood !== 'roam').map((h) => ({ x: h.mind.x, y: h.mind.y, z: h.mind.z, speed: 40, reach: h.after && h.mind.mood === 'notice' ? h.local.length * 0.15 : 3 + h.local.length * 0.45 }))]; }

  /** How close others let the player come before they flee. */ protected get alarm(): number { return 0.6 + this.life.length * 0.5; }

  begin(first = false): void {
    const { life, sea } = this, C = sea.community; life.restart(); this.pause = 0; this.act = this.part = 0; this.quest = 0; this.done = life.adult; this.aim = null; this.state = ''; this.hidden = false; let x = 0, z = 0, yaw = 1.1;
    if (!first) for (let k = 0; k < 40; k++) { x = (Math.random() - 0.5) * 380; z = (Math.random() - 0.5) * 380; yaw = Math.random() * 6.28; if (!sea.rocks.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + life.length)) break; }
    sea.terrain.follow(x, z); C.storm.end(); C.storm.wait = Math.max(C.storm.wait, 100); this.heard = 'calm'; C.drift.bloom = null; C.nets.length = 0; this.far(); this.settle(x, z, yaw); this.last.copy(this.player.position); C.scale = this.view.scale; sea.controls.reset(this.player.yaw);
    for (const h of this.hunters) { h.mind.begin(x, z, this.roam.far * 0.9, this.ground); h.full = h.peace = 0; h.keen = true; this.drop(h); } C.gather(x, z, this.roam.near, this.roam.far, this.roam.edge); this.face(); this.closeCard(); if (life.adult) this.pause = 4;
  }
  protected far(): void { const s = this.view.scale; this.roam.far = 86 + 40 * s; this.roam.near = 6 + this.life.length * 1.1; }
  protected abstract settle(x: number, z: number, yaw: number): void; /** Moves the body, feeds it, and does whatever is special about it. */ protected abstract live(dt: number, playing: boolean): void; protected abstract draw(): void;
  protected abstract advice(threat: number): string; /** The last chapter begins. */ protected abstract embark(): void;
  /** Told at each step of a storm. */ protected abstract stormy(phase: Phase): void;
  protected gauge(): { label: string; level: number; show: boolean } { return { label: 'Energy', level: this.life.energy, show: this.life.energy < 0.98 }; }

  /** The end of its life has come, and nothing is asked of it any more. */ protected get dying(): boolean { return document.body.classList.contains('ending'); }

  update(dt: number): void {
    const { life, player, sea } = this, C = sea.community, playing = sea.controls.enabled, p = player.position; if (playing) life.update(dt); this.far(); C.scale = this.view.scale;
    C.running = playing && life.alive && this.quest === 0 && life.stage > 0; if (C.storm.phase !== this.heard) { this.heard = C.storm.phase; if (this.heard === 'clearing') { sea.terrain.bury(0.2); C.small.pasture.renew(); } if (playing && life.alive) this.stormy(this.heard); }
    this.live(dt, playing); this.going = { x: (p.x - this.last.x) / Math.max(dt, 1e-3), z: (p.z - this.last.z) / Math.max(dt, 1e-3), speed: Math.min(400, p.distanceTo(this.last) / Math.max(dt, 1e-3)) }; this.last.copy(p);
    this.hunt(dt, playing); this.draw(); this.show(dt, playing); if (this.pause > 0 && playing && (this.pause -= dt) <= 0 && life.alive && this.quest === 0) { this.quest = 1; this.embark(); }
  }

  /** Seconds that all of them leave the player in peace after a miss and after a bite. */ protected readonly truce = { miss: 26, bite: 45 };
  /** Whether the player is of a size that this one hunts. */ protected fits(id: string): boolean { return after(id, this.life.length); }
  private present(h: Prowler): boolean { return this.fits(h.id) || h.mind.mood !== 'roam' || !!h.meal; }
  private drop(h: Prowler): void { if (h.meal) { h.meal.held = false; h.meal.fear = 2; } h.meal = h.after = null; }
  /** Whether a hunter could get at the player where it is. */ protected reach(_id: string): boolean { return true; }
  /** They go after the player first, and turn to somebody else once the player has hidden or got away. */
  private hunt(dt: number, playing: boolean): void {
    const { life, sea, player } = this, { hud, journal, sound, community: C } = sea, p = player.position, s = this.view.scale, open = playing && !this.dying && !sea.calm && life.alive && life.grace <= 0 && this.quest !== 2, rough = C.storm.murk > 0.15; let level = 0, angle = 0; C.near.length = 0;
    for (const h of this.hunters) {
      const m = h.mind, L = h.local.length, was = m.mood, gone = m.escaped, base = PROWLERS[h.id].how; m.how.sight = Math.min(base.sight, 30 + 38 * s + L * 0.5); h.full -= dt; h.peace -= dt; m.show(dt, { rate: h.id === 'elder' ? 3.4 : h.id === 'scorpion' ? 5 : 4.9, open: 0.4, holds: !!h.meal }); 
      if (!this.present(h)) { h.flock.set(0, m, 0, 0, 0, 0, 0); h.local.y = -900; if (Math.hypot(m.x - p.x, m.z - p.z) > this.roam.far * 1.5) m.begin(p.x, p.z, this.roam.far * 1.2, this.ground); continue; }
      if (Math.hypot(m.x - p.x, m.z - p.z) > this.roam.far * 1.7 + h.local.length) { this.drop(h); h.flock.moved(0); m.begin(p.x, p.z, this.roam.far * 1.15 + h.local.length * 0.5, this.ground); }
      if (h.meal) { const t = h.meal, k = clamp(h.eat / 0.9, 0.05, 1); h.eat -= dt; C.small.hold(t, { x: m.x + Math.sin(m.yaw) * L * 0.45, y: m.y - L * 0.05, z: m.z + Math.cos(m.yaw) * L * 0.45 }, k, m.yaw + 1.4); if (h.eat <= 0) { C.small.take(t); h.meal = null; h.full = 9 + Math.random() * 8; h.keen = true; } m.lead(m.yaw + 0.15, 0.5); }
      const mine = open && this.fits(h.id) && this.reach(h.id) && !rough && h.peace <= 0 && h.full <= 0 && !h.meal && !this.hunters.some((o) => o !== h && !o.after && o.mind.mood !== 'roam' && this.present(o));
      if (m.mood === 'roam' && !(m.drawn > 0 && h.after && h.after.gone <= 0 && !h.after.held)) { h.after = null; if (m.ready && !h.meal && h.full <= (h.keen && mine && !this.hidden ? -PATIENCE : 0)) { const d = Math.hypot(m.x - p.x, m.y - p.y, m.z - p.z); if (!h.keen || !mine || this.hidden || d > m.how.sight) h.after = C.small.quarry(MENU[h.id], m, m.how.sight * 0.8); } }
      const t = h.after, prey = t ? { x: t.x, y: t.y, z: t.z, vx: Math.sin(t.yaw) * t.speed, vz: Math.cos(t.yaw) * t.speed, length: t.length, speed: 14, hidden: false, wanted: t.gone <= 0 && !t.held, other: true } : { x: p.x, y: p.y, z: p.z, vx: this.going.x, vz: this.going.z, length: life.length, speed: this.going.speed, hidden: this.hidden, wanted: mine };
      const got = m.update(dt, prey, this.ground, Math.min(this.roam.far * 0.7, m.how.sight * 1.4));
      if (t) { if (m.mood === 'notice') m.timer = Math.min(m.timer, 0.8); if (got) { h.meal = t; t.held = true; h.eat = 2.6; h.after = null; if (this.onScreen(new THREE.Vector3(m.x, m.y, m.z)) && Math.hypot(m.x - p.x, m.z - p.z) < m.how.sight && playing && this.once('feast' + h.id)) hud.tip(`${CALLED[h.id].replace(/^a/, 'A')} has caught <i>${this.called(t.id)}</i>. While it eats, it leaves you alone.`, 5); } else if (m.escaped > gone) { m.leave = Math.min(m.leave, 4 + Math.random() * 4); h.keen ||= Math.random() < 0.5; h.after = null; } }
      else {
        if (m.level > level) { level = m.level; angle = Math.atan2(m.x - p.x, m.z - p.z); } if (m.escaped > gone) { h.keen = got; for (const o of this.hunters) o.peace = Math.max(o.peace, (got ? this.truce.bite : this.truce.miss) * mode.peace); }
        if (playing && was === 'roam' && m.mood === 'notice') { sound.cue('danger'); journal.learn(CARD[h.id], 1); hud.tip(`${CALLED[h.id].replace(/^a/, 'A')} has seen you. ${this.escape(h.id)}`, 5); }
        if (playing && m.escaped > gone && !got && was !== 'roam' && life.alive) { journal.learn(CARD[h.id], 2); if (this.hidden) hud.tip('It has lost sight of you, and turns to something else.', 4); } if (got && life.alive && playing) this.bitten(h.id);
      }
      h.flock.set(0, m, L, m.yaw, m.pitch, m.phase, m.effort, m.act, m.bend(h.id === 'falciscaris' ? 1 : 0.5), m.lean); Object.assign(h.local, { x: m.x, y: m.y, z: m.z }); C.near.push(h.local);
    }
    const [l, a] = this.menace(); if (l > level) { level = l; angle = a; } this.compass(angle, life.alive ? level : 0);
  }
  /** Any other danger: how near, and which way. */ protected menace(): [number, number] { return [0, 0]; }
  protected abstract escape(id: string): string;
  private bitten(id: string): void { this.wounded('It had you for a moment, but you slipped away. Being caught again before you heal would be the end.', ...CAUGHT[id]); }
  /** Hurt the first time, and dead if that happens again too soon. Returns whether it was the end. */
  protected wounded(tip: string, title: string, text: string): boolean { const { life, sea } = this, bite = life.bite(); if (bite === 'safe') return false; this.hit(); sea.sound.cue('crack'); if (bite === 'hurt') { sea.hud.tip(tip, 6); return false; } this.ended(title, text); return true; }
  protected kill(title: string, text: string): void { if (!this.life.alive) return; this.life.die(); this.hit(); this.ended(title, text); }
  private ended(title: string, text: string): void { this.aim = null; this.onSave(); this.after(() => { if (!this.life.alive) this.card(title, text, this.life.stage ? 'Start again from your last size' : 'Start again'); }, 1.8); }

  protected fed(): void { const { life, sea } = this; life.eat(); sea.journal.learn(this.id, 1); sea.journal.learn(this.id, 2); this.onSave(); }
  /** A name as it reads in the middle of a sentence. */ protected called(id: string): string { return (CREATURES.find((c) => c.id === id)?.name ?? 'something').replace(/^A /, 'a '); }
  protected long(l = this.life.length): string { return l < 10 ? `${l.toFixed(1)} cm` : l < 100 ? `${l.toFixed(0)} cm` : `${(l / 100).toFixed(1)} m`; }
  protected bigger(title: string, news = ''): void { const { life, sea } = this; sea.sound.cue('find'); sea.hud.toast(`<b>${title}</b> You are now ${this.long(life.now.length)} long.${news}`, 6); if (life.adult && !this.done) { this.done = true; sea.journal.learn(this.id, 3); life.grace = Math.max(life.grace, 6); this.pause = 7; } this.onSave(); }
  /** The last chapter is over. */
  protected complete(html: string, stay: string): void { if (this.quest === 2) return; this.quest = 2; this.aim = null; this.sea.sound.cue('find'); this.onSave(); this.after(() => { if (this.life.alive) this.grown(html, stay); }, 2); }

  private show(dt: number, playing: boolean): void {
    const { life, sea: { hud } } = this, g = this.gauge(), label = $('energy').firstChild!; if (label.nodeValue !== g.label) label.nodeValue = g.label; hud.text('stage', `${life.now.name}, ${this.long()}`); hud.bar('growth', life.moulting > 0 ? life.moulting : life.adult ? 1 : clamp((life.food + this.part) / life.now.food)); hud.flag('growbar', 'ready', life.ready);
    hud.flag('energy', 'show', playing && g.show); hud.flag('energy', 'low', g.level < 0.3); hud.bar('fuel', g.level); hud.flag('moult', 'show', !!this.buttons.action); const bad = life.wound > 0 || life.soft > 0.15; hud.text('state', life.moulting > 0 ? 'Shedding your skin' : this.hidden ? this.state || 'Hidden' : life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : this.state || (life.soft > 0 ? `Soft skin: ${Math.ceil(life.soft * 25)} s` : life.ready ? 'Ready to moult' : life.adult ? 'Fully grown' : `Food ${life.food} of ${life.now.food}`));
    hud.flag('state', 'bad', bad && !this.hidden); hud.flag('state', 'good', this.hidden); if (!playing) return; hud.tip(!life.alive ? '' : this.advice(hud.danger) || (this.lesson?.update(dt, life.stage, hud.danger > 0.05) ?? '')); hud.update(dt);
  }
  override leave(): void { super.leave(); const C = this.sea.community; C.nets.length = 0; C.near.length = 0; C.drift.bloom = null; this.sea.sound.flow(0); }
  override swept(dt: number, x: number, z: number, speed: number, time: number): void { super.swept(dt, x, z, speed, time); this.draw(); }
}
