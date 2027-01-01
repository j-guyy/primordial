import * as THREE from 'three/webgpu';
import { TIDE } from '../world/tide.ts';
import { clamp, smooth } from '../core/noise.ts';
import { $ } from '../ui/hud.ts';
import type { Body } from '../world/apart.ts';
import type { RedbedCompany } from '../world/texas.ts';
import { Chapter, type Sea } from './chapter.ts';
import type { Wish } from './dimetrodon.ts';
import type { PoolGame } from './pool-game.ts';
import { REACH } from './redbed.ts';
import { Ring } from './ring.ts';

export const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>';
/** The rules of a life in the water of the last pool, as far as its chapter needs to know them. */
export interface Swimming<N> extends PoolGame { readonly news: N[]; calm: boolean; readonly me: PoolGame['me'] & { turn: number; stamina: number }; begin(): void; update(dt: number, h: Wish, playing?: boolean): void }
/** What the second bar shows: its name, how full it is, and whether that is bad. */ export type Bar = [name: string, level: number, low: boolean];

/** What the two lives in the water of the last pool have in common: the camera, the keys, the database, the bars and the cards. */
export abstract class PoolLife<N extends string, G extends Swimming<N>> extends Chapter<RedbedCompany> {
  readonly player = { position: new THREE.Vector3(), yaw: 0, altitude: 0 }; override readonly roam = { near: 60, far: 900, edge: REACH + 400 }; abstract readonly game: G; protected ring = new Ring(); protected steps = 0; protected jaw = 0; protected finish = -1; private was = false; private seen: Record<string, number> = {};
  /** What is said at the start of each size. */ protected abstract readonly briefs: string[]; /** How high the camera looks from, at each size. */ protected abstract readonly pitch: number[];
  constructor(sea: Sea<RedbedCompany>) { super(sea); this.root.add(this.ring.mesh); }
  get view() { const m = this.game.me; return { position: this.player.position, yaw: this.player.yaw, scale: this.life.length / 9.5, steps: this.steps, weight: 1.2, digging: 0, swimming: Math.min(1, m.speed / m.L), foot: 1 }; }
  *outlines(): Generator<Body> { /* the rules keep everybody apart */ }
  override swept(): void { /* the river does that */ }
  override leave(): void { super.leave(); this.sea.sound.plain(); TIDE.murk.value = 1; }
  begin(first = false): void {
    const { game: D, sea, player: p, life } = this; sea.community.game = D; D.calm = sea.calm; D.begin(); const m = D.me; sea.terrain.follow(m.x, m.z); p.position.set(m.x, m.y, m.z); p.yaw = m.yaw; this.jaw = 0; this.finish = -1; this.placed(); sea.community.gather(); sea.controls.reset(m.yaw); sea.controls.pitch = this.pitch[life.stage]; this.closeCard(); this.after(() => this.brief(), first ? 0.6 : 1.2);
  }
  /** Called once the body lies or swims where it begins. */ protected abstract placed(): void;
  protected brief(): void { if (this.life.alive) this.sea.hud.tip(this.briefs[this.life.stage], 8); }

  update(dt: number): void {
    const { life, sea, game: D, player: p } = this, { controls } = sea, playing = controls.enabled, i = controls.read(), m = D.me, bite = controls.holding('KeyF', 'moult'), hit = bite && !this.was; this.was = bite; D.calm = sea.calm; if (document.body.classList.contains('card') && life.alive || this.dead) return this.draw(dt);
    D.update(dt, { x: i.x, z: i.z, run: controls.dash, hold: i.dig, bite: hit && life.alive }, playing); p.position.set(m.x, m.y, m.z); p.yaw = m.yaw; p.altitude = 0; sea.sound.plain(playing ? 0.35 : 0.2, 0.5); for (const n of D.news.splice(0)) this.tell(n); this.meet(dt); const top = playing && life.alive ? this.threats().sort((a, b) => b[2] - a[2])[0] : null; this.compass(top ? Math.atan2(top[0] - m.x, top[1] - m.z) : 0, top ? top[2] : 0);
    this.jaw = Math.max(0, this.jaw - dt * 3); this.draw(dt); this.show(dt, playing); if (this.finish > 0 && (this.finish -= dt) <= 0) this.over();
  }
  /** While the animal lies dead, one of those that hunt here comes, feeds and leaves. `part` is the share of that time that has passed; the others say when. */
  protected visitor(part: number, at: { x: number; z: number }, comes: number, feeds: number, leaves: number): void {
    const a = this.game.basin.adults[0].body, side = 0.9, gone = { x: at.x + Math.sin(side) * 1300, z: at.z + Math.cos(side) * 1300 }, by = { x: at.x + Math.sin(side) * a.L * 0.52, z: at.z + Math.cos(side) * a.L * 0.52 }, u = part < feeds ? clamp((part - comes) / (feeds - comes)) : 1 - clamp((part - leaves) / (1 - leaves)), eats = part >= feeds && part < leaves; a.x = gone.x + (by.x - gone.x) * u; a.z = gone.z + (by.z - gone.z) * u; a.y = this.sea.terrain.height(a.x, a.z); a.gone = 0; a.afloat = false;
    a.speed = eats || u <= 0 ? 0 : 1300 / (25 * (part < feeds ? feeds - comes : 1 - leaves)); const want = part < leaves ? side + Math.PI : side; a.yaw = part < leaves ? want : side + Math.PI + Math.PI * smooth(leaves, leaves + 0.05, part); a.nod = eats ? -1 : 0; a.dig = eats && part < (feeds + leaves) / 2 ? 1 : 0; a.shake = eats && !a.dig ? 0.7 : 0; a.jaw = eats ? 0.3 + 0.3 * Math.sin(part * 260) : 0.05;
  }
  /** The ending has begun, and another draws the body. */ protected get dead(): boolean { return false; }
  /** Who is a danger: where, and how great. */ protected abstract threats(): [x: number, z: number, level: number][];
  protected abstract tell(n: N): void; protected abstract draw(dt: number): void; protected abstract advice(): string; protected abstract bar(): Bar | null; protected abstract count(): string; protected abstract get hides(): boolean; protected abstract get far(): number;
  /** Fills the database by looking: a few seconds close by. */
  private meet(dt: number): void { const { journal, community: C } = this.sea, m = this.game.me, far = 220 + m.L * 2; for (const o of C.all()) { const d = Math.hypot(o.x - m.x, o.z - m.z); if (d > far || o.id === this.id) continue; const t = (this.seen[o.id] = (this.seen[o.id] ?? 0) + dt); if (t > 0.6) journal.learn(o.id, 1); if (t > 9) journal.learn(o.id, 2); if (t > 30 && (o.id === 'edaphosaurus' || o.id === 'varanosaurus')) journal.learn(o.id, 3); } }
  protected say = (id: string, text: string, t = 5): void => { if (this.once(id)) this.sea.hud.tip(text, t); };
  protected grew(): void { const { life, sea } = this, L = life.now.length; sea.sound.cue('find'); sea.hud.toast(`<b>${life.now.name}</b> You are ${L >= 100 ? `${(L / 100).toFixed(1)} m` : `${L} cm`} long.`, 5); const m = this.game.me; sea.terrain.follow(m.x, m.z); this.player.position.set(m.x, m.y, m.z); this.player.yaw = m.yaw; this.placed(); sea.community.gather(); sea.controls.reset(m.yaw); sea.controls.pitch = this.pitch[life.stage]; this.onSave(); this.after(() => this.brief(), 3.5); }
  protected fallen(title: string, html: string, guess = true): void { this.hit(); this.sea.sound.cue('crack'); this.onSave(); this.after(() => { if (!this.life.alive) this.card(title, html + (guess ? GUESS : ''), this.life.stage ? 'Start again from this size' : 'Start again'); }, 1.6); }
  /** The words once everything is done. */ protected abstract readonly last: [title: string, html: string];
  private over(): void { if (!this.life.alive || !this.sea.controls.enabled) return; this.card(this.last[0], `${this.last[1]}${GUESS}<p>When you are ready, let time pass and see what becomes of you.</p>`, 'Let time pass'); $('stayon').textContent = 'Stay here'; $('stayon').hidden = false; $('stayon').onclick = () => this.closeCard(); $('again').onclick = () => { this.closeCard(); this.onEnd(); }; }
  private show(dt: number, playing: boolean): void {
    const { life, sea: { hud }, game: D } = this, label = $('energy').firstChild!, b = this.bar(); if (b && label.nodeValue !== b[0]) label.nodeValue = b[0]; hud.flag('energy', 'show', playing && !!b); if (b) { hud.bar('fuel', b[1]); hud.flag('energy', 'low', b[2]); }
    hud.text('stage', `${life.now.name}, ${life.length >= 99.5 ? `${(life.length / 100).toFixed(1)} m` : `${Math.round(life.length)} cm`}`); hud.bar('growth', life.adult ? (life.legacy ? 1 : this.far) : Math.min(1, life.food / life.now.food)); hud.flag('growbar', 'ready', false); hud.flag('moult', 'show', playing && matchMedia('(pointer: coarse)').matches); hud.flag('state', 'bad', life.wound > 0); hud.flag('state', 'good', this.hides && life.wound <= 0);
    hud.text('state', life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : this.hides ? 'Out of sight' : life.adult ? (life.legacy ? 'Fully grown' : this.count()) : `${this.count()}: ${Math.floor(life.food)} of ${life.now.food}`); hud.bar('stamina', D.me.stamina); hud.flag('effort', 'show', D.me.stamina < 0.98); if (!playing) return; hud.tip(life.alive && hud.danger <= 0.8 ? this.advice() : ''); hud.update(dt);
  }
}
