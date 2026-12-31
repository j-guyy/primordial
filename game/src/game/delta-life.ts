import { mode } from './mode.ts';
import { PATIENCE } from './hunting.ts';
import * as THREE from 'three/webgpu';
import { Chapter, key, type Sea } from './chapter.ts';
import { Ambush, Breath, dimness, handful, MENU, prowls, PROWLERS, staleness, type Wave } from './delta.ts';
import type { Life } from './life.ts';
import { Lesson } from './sizes.ts';
import { PEACE, Stalker } from './stalker.ts';
import type { Note } from '../data/creatures.ts';
import { deltaFlock } from '../creature/delta.ts';
import type { Flock } from '../creature/kit.ts';
import { Swimmer, type Fins, type Steer } from '../creature/swimmer.ts';
import type { Limit } from '../creature/walker.ts';
import type { DeltaCompany, Lurker } from '../world/chengjiang.ts';
import type { Dweller } from '../world/dwellers.ts';
import { CREATURES } from '../data/creatures.ts';
import { clamp, damp, lerp } from '../core/noise.ts';
import { note } from '../ui/guide.ts';
import { $ } from '../ui/hud.ts';
import type { Body } from '../world/apart.ts';
import { stalker, swimmer } from '../world/bodies.ts';
import { Follow } from '../core/motion.ts';

/** Up to this many cm above the mud, the river's water has lost most of its harm. */
const LOW = 5;
const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>';
const NAMES: Record<string, string> = { isoxys: '<i>Isoxys</i>', amplectobelua: 'a big <i>Amplectobelua</i>' };
const CAUGHT: Record<string, [string, string]> = {
  isoxys: ['Caught by Isoxys', `<p>Two huge round eyes had picked you out, and it shot forward.</p><p>A relative of this animal had limbs made for seizing prey. Nobody has found out what it ate, so this catch is our guess.</p>${GUESS}`],
  amplectobelua: ['Caught by Amplectobelua', `<p>One long spine closed against the tip of its claw, with you in between.</p><p>Its claws could clearly pinch and hold. What they held is not known, so this catch is our guess.</p>${GUESS}`],
  omnidens: ['Swallowed by Omnidens', `<p>What looked like a ring in the mud was a mouth.</p><p>Only the teeth and front limbs of this giant have ever been found. That it lay buried and waited is our guess.</p>${GUESS}`],
  dragged: ['Dragged down by Omnidens', `<p>You were too big to swallow, so it simply did not let go.</p><p>Both of these giants lived in this sea. Whether they ever fought is not known, so this end is our guess.</p>${GUESS}`],
};
interface Hunter { id: string; mind: Stalker; flock: Flock; local: { id: string; x: number; y: number; z: number; length: number }; /** The other animal it is after. */ after: Dweller | null; /** What it has caught and is eating. */ meal: Dweller[]; eat: number; /** Seconds until it is hungry again, and until it bothers with the player again. */ full: number; peace: number; /** Whether its mind is on the player. Not after the player has got away, until it has eaten somebody else. */ keen: boolean; /** The Omnidens that holds it, for how long, and how long it stays clear of them. */ grip: Lurker | null; held: number; wary: number; /** What drags it down to the ring of teeth, along x, y and z. */ drag: Follow[] }
const nameOf = (id: string) => CREATURES.find((c) => c.id === id)!.name;

/** What the three animals of Chengjiang share: the river's floods, water that is too fresh or has no oxygen, and the hunters. */
export abstract class DeltaLife extends Chapter<DeltaCompany> {
  abstract readonly life: Life; readonly player: Swimmer; readonly breath = new Breath(); readonly hunters: Hunter[]; override readonly roam = { near: 9, far: 120, edge: 700 };
  protected readonly art: Flock; protected full: number; protected act = 0; protected part = 0; protected state = ''; protected hidden = false; protected sheltered = 0; protected done = false; private finish = -1; private last = new THREE.Vector3(); /** What is new at this size. */ protected override readonly lesson: Lesson;
  /** Whether water that is too fresh, or without oxygen, can end it. */ protected readonly frail: boolean = true;
  /** How much mud it has stirred up, 0 to 1. A full cloud of it draws hunters. */ protected stir = 0;
  /** How much farther than others it notices a hunter that is not yet after it. */ protected readonly wary: number = 0;

  constructor(sea: Sea<DeltaCompany>, id: string, full: number, fins: Fins, detail = 1.7) {
    super(sea); this.lesson = new Lesson(id); this.full = full; this.player = new Swimmer(fins, sea.terrain, sea.solids); this.art = deltaFlock(id, 1, detail); this.root.add(this.art.mesh);
    this.hunters = Object.keys(PROWLERS).map((h) => { const flock = deltaFlock(h, 1, 1.2); this.root.add(flock.mesh); return { id: h, mind: new Stalker(PROWLERS[h]), flock, local: { id: h, x: 0, y: 0, z: 0, length: PROWLERS[h].length }, after: null, meal: [], eat: 0, full: 0, peace: 0, keen: true, grip: null, held: 0, wary: 0, drag: [new Follow(), new Follow(), new Follow()] }; }); for (const h of this.hunters) h.flock.room = 0.4;
  }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow((this.life.length / 7.2) * 0.86, 0.86), steps: 0, weight: 0, digging: 0, swimming: clamp(p.speed / 40) }; }
  *outlines(): Generator<Body> {
    const p = this.player; if (this.life.alive && !this.seized) yield swimmer(p, { player: true, floor: this.crawls });
    for (const h of this.hunters) if (this.present(h.id) && !h.grip) yield stalker(h.id, h.mind, h.local.length, h.after ?? p.position);
  }
  /** Walks on the mud instead of swimming. */ protected readonly crawls: boolean = false;
  get dangers() { const p = this.player; return [this.threat(p.position, p.speed, 1.2 + this.life.length * (p.dashing ? 1.3 : 0.6)), ...this.hunters.filter((h) => h.mind.mood !== 'roam').map((h) => ({ x: h.mind.x, y: h.mind.y, z: h.mind.z, speed: 40, reach: h.after && h.mind.mood === 'notice' ? h.local.length * 0.2 : 4 + h.local.length * 0.6 }))]; }
  /** Where a new life starts, and how high above the mud. */ protected readonly home = { x: -170, z: 0, wide: 200 }; protected get start(): number { return 5; }
  protected far(): void { const s = this.view.scale; this.roam.far = 92 + 46 * s; this.roam.near = 7 + this.life.length * 1.1; }

  begin(first = false): void {
    const { life, player, sea } = this; life.restart(); this.breath.level = 1; this.finish = -1; this.act = 0; let x = this.home.x, z = this.home.z, yaw = 1.1;
    if (!first) for (let k = 0; k < 60; k++) { x = this.home.x + (Math.random() - 0.5) * this.home.wide; z = (Math.random() - 0.5) * this.home.wide * 3; yaw = Math.random() * 6.28; if (!sea.rocks.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + life.length)) break; }
    player.size = life.length / this.full; sea.terrain.follow(x, z); player.place(x, z, yaw, this.start); this.last.copy(player.position); sea.controls.reset(yaw); this.far(); const floor = (a: number, b: number) => sea.terrain.height(a, b);
    for (const h of this.hunters) { h.mind.begin(x, z, this.roam.far * 0.9, floor); this.drop(h); h.full = h.wary = h.peace = 0; h.grip = null; } for (const o of sea.community.lurkers.list) Object.assign(o.mind, new Ambush()); this.seized = null; sea.community.flood.end(); sea.community.gather(x, z, this.roam.near, this.roam.far, this.roam.edge); this.settle(x, z); this.face(); this.closeCard();
  }
  /** The edge of the sea for this animal, where a current turns it back. */ protected get shore(): Limit { return this.sea.near; }
  protected abstract settle(x: number, z: number): void;
  /** What the keys ask of the body. */ protected abstract steer(dt: number, playing: boolean): Steer;
  /** Feeding, and whatever is special about it. */ protected abstract live(dt: number, playing: boolean): void;
  protected abstract advice(threat: number): string;
  protected abstract adult(): void;
  /** The river comes in from this side. */ override readonly river = -Math.PI / 2;
  protected roll = 0; protected effort(): number { const p = this.player; return p.dashing ? 1.2 : 0.4 + clamp(p.speed / (p.fins.cruise * Math.sqrt(p.size))) * 0.5; }

  update(dt: number): void {
    const { life, player, sea } = this, { controls, community: C } = sea, F = C.flood, playing = controls.enabled, was = F.phase; if (playing) life.update(dt); this.far(); player.size = life.length / this.full;
    const solo = !life.legacy && !!this.epilogue?.game.solo; if (solo && F.phase === 'calm') F.wait = Math.max(F.wait, 14); // one trouble at a time
    F.update(dt, playing && life.alive && (life.eaten > 3 || life.stage > 0)); if (F.phase !== was) this.flooded(F.phase);
    const p = player.position; if (life.alive) { let want = this.steer(dt, playing); if (this.seized) want = { x: 0, z: 0, up: 0, dash: false }; player.update(dt, want, this.shore); if (this.seized) this.struggle(dt, playing); p.x += F.murk * (1 - dimness(p.x)) * 1.6 * dt; } else p.y = Math.max(p.y - dt * 3, sea.terrain.height(p.x, p.z) + life.length * 0.06);
    const floor = sea.terrain.height(p.x, p.z), above = p.y - floor, fresh = solo ? 0 : F.at(p.x, above), stale = solo ? 0 : staleness(p.x, above);
    if (playing && life.alive && this.frail && !sea.calm && this.breath.update(dt, fresh, stale, this.sheltered)) this.choke(fresh > stale); if (sea.calm) this.breath.level = 1;
    if (playing && life.alive && this.frail) { if (this.breath.level < 0.5 && this.breath.falling && this.once('weak')) sea.sound.cue('danger'); if (this.breath.level > 0.95) this.told.delete('weak'); }
    this.flee(playing && life.alive && !sea.calm, stale); this.live(dt, playing); this.hunt(dt, playing); this.last.copy(p); this.draw(); this.show(dt, playing, fresh, stale, above);
    if (this.finish > 0 && (this.finish -= dt) <= 0 && life.alive) this.adult();
  }
  protected draw(): void { const { life, player: q } = this; this.art.set(0, q.position, life.length, q.yaw, q.pitch, q.phase, life.alive ? this.effort() : 0.03, this.act, clamp(q.turn * 0.06, -0.3, 0.3), this.roll - clamp(q.turn * 0.07, -0.35, 0.35)); }

  /** Which way out of the water it is in, if that harms it or soon will. */
  protected wayOut(stale: number): { way: number; label: string } | null {
    if (!this.frail || this.sheltered > 0.6) return null; if (this.sea.community.flood.risky(this.player.position.x)) return { way: -this.river, label: 'Salt water' }; return stale > 0.2 ? { way: this.river, label: 'More oxygen' } : null;
  }
  private flee(able: boolean, stale: number): void {
    const was = this.haven, F = this.sea.community.flood; this.haven = able ? this.wayOut(stale) : null;
    if (able && this.frail && was && was.way !== this.river && !this.haven && this.sheltered <= 0.6 && (F.phase === 'ceiling' || F.phase === 'rain')) this.sea.hud.tip('The water is salty enough here. Wait until the flood has passed.', 5);
  }
  /** What to do about it, for as long as the arrow shows. */
  protected rescue(above: number): string {
    if (this.haven!.way === this.river) return `There is little oxygen near the mud out here. ${this.crawls ? 'Follow' : `Hold ${key('Space', this.buttons.swim)} to go up, and follow`} the blue arrow back towards the river.`;
    if (this.sea.community.flood.phase === 'ceiling') return 'The water here will soon be too fresh for you. Follow the blue arrow to salt water.';
    return above > LOW ? `Hold ${key('E', this.buttons.dig)} to go down: the water is saltier near the mud. Then follow the blue arrow.` : 'Good, it is saltier down here. Stay low and follow the blue arrow to salt water.';
  }
  /** Told at each step of a flood. */
  private flooded(phase: Wave): void {
    const { hud, sound, community: C, controls, terrain } = this.sea; if (phase === 'clearing') { C.swept.clear(); C.small.pasture.renew(); terrain.bury(0.15); this.renewed(); } if (!controls.enabled || !this.life.alive) return;
    if (phase === 'ceiling') { sound.cue('danger'); hud.tip(C.flood.risky(this.player.position.x) ? this.warning : this.spared, 6); } if (phase === 'rain' && this.raining) hud.tip(this.raining, 6); if (phase === 'clearing') hud.tip(this.after_, 7);
  }
  protected warning = 'The river is in flood, and its brown, fresh water is spreading overhead. It will harm you here. Follow the blue arrow to salt water.';
  protected spared = 'The river is in flood, and its brown, fresh water is spreading overhead. You are far enough from the river here. Stay until it has passed.';
  /** Said as the mud starts to fall, if the arrow and its advice do not say it all. */ protected raining = '';
  protected after_ = 'The flood is over. It has brought new food.';
  /** New mud and new food lie everywhere. */ protected renewed(): void { /* for those that feed on it */ }

  /** Lets go of its catch. */
  private drop(h: Hunter): void { for (const t of h.meal) { t.held = false; t.fear = 2; } h.meal.length = 0; h.after = null; }
  /** Where its claws are, and what it holds in them is drawn there until it is eaten. */
  private chew(dt: number, h: Hunter): void {
    const m = h.mind, L = h.local.length, s = Math.sin(m.yaw), c = Math.cos(m.yaw), k = clamp(h.eat / 0.9, 0.05, 1); h.eat -= dt;
    h.meal.forEach((t, i) => { const side = (i - (h.meal.length - 1) / 2) * t.length * 0.4, on = lerp(0.52, 0.74, k); this.sea.community.small.hold(t, { x: m.x + s * L * on + c * side, y: m.y - L * 0.08 + Math.sin(m.phase * 2 + i) * t.length * 0.15, z: m.z + c * L * on - s * side }, k, m.yaw + 1.4 + i * 0.5); });
    if (h.eat <= 0) { for (const t of h.meal) this.sea.community.small.take(t); h.meal.length = 0; h.full = 10 + Math.random() * 8; h.keen = true; }
  }
  /** Something else than the player ends up in its claws. */
  private caught(h: Hunter, first: Dweller): void {
    const { sea, player } = this, m = h.mind, near = sea.community.small.list.filter((t) => t !== first && t.id === first.id && t.gone <= 0 && !t.held && Math.hypot(t.x - first.x, t.y - first.y, t.z - first.z) < h.local.length * 0.12); h.meal = [first, ...near].slice(0, handful(h.local.length, first.length)); for (const t of h.meal) t.held = true; h.eat = 2.6; h.after = null; m.stop(); this.leftovers(m, h.local.length);
    if (!this.life.alive || !sea.controls.enabled || Math.hypot(m.x - player.position.x, m.z - player.position.z) > m.how.sight * 1.6 || !this.onScreen(new THREE.Vector3(m.x, m.y, m.z))) return; sea.journal.learn(h.id, 1); sea.sound.cue('eat'); if (this.once('feast' + h.id)) sea.hud.tip(`${NAMES[h.id].replace(/^a/, 'A')} has caught <i>${nameOf(first.id)}</i>. While it eats, it leaves you alone.`, 5);
  }
  /** A hunter of this length has caught somebody here. */ protected leftovers(_at: { x: number; y: number; z: number; yaw: number }, _length: number): void { /* for those that eat scraps */ }
  /** What a hunter does when the river floods: it makes for deeper water, low down, under the brown lid. */
  private driven(h: Hunter): void { const m = h.mind; if (m.mood !== 'dart') m.stop(); this.sea.community.flood.murk > 0.3 && this.drop(h); if (dimness(m.x) < 0.98) { m.lead(Math.PI / 2 + Math.sin(m.phase * 0.2) * 0.3, 1, h.local.length * 0.22); m.rush = 1.3; } else m.lead(m.yaw + 0.2, 1.5, h.local.length * 0.24); }

  private hunt(dt: number, playing: boolean): void {
    const { life, sea, player } = this, { hud, journal, sound, community: C } = sea, p = player.position, V = player.velocity, ground = (a: number, b: number) => sea.terrain.height(a, b); let level = 0, angle = 0; const open = playing && !sea.calm && life.alive && life.grace <= 0 && !this.seized, flood = C.flood.cover > 0.25;
    for (const h of this.hunters) {
      const m = h.mind, L = h.local.length, seen = this.present(h.id), before = m.mood, gone = m.escaped; h.full -= dt; h.peace -= dt; h.wary -= dt; m.show(dt, { rate: h.grip ? 30 : h.id === 'isoxys' ? 9.4 : 4.7, open: 0.35, holds: !!h.grip || h.meal.length > 0 }); 
      if (Math.hypot(m.x - p.x, m.z - p.z) > this.roam.far * 1.6 + h.local.length && !flood) { this.drop(h); h.grip = null; h.flock.moved(0); m.begin(p.x, p.z, this.roam.far * 1.1 + h.local.length * 0.5, ground); }
      if (h.grip) { this.wrestle(dt, h, h.grip); this.pose(h, seen); continue; }
      const wanted = open && !(this.epilogue?.game.solo && !life.legacy) && prowls(h.id, life.length) && C.flood.murk < 0.5 && h.peace <= 0 && h.full <= 0 && !h.meal.length && !this.hunters.some((o) => o !== h && !o.after && o.mind.mood !== 'roam');
      if (flood) this.driven(h); else if (h.meal.length) { this.chew(dt, h); m.lead(m.yaw + 0.15, 0.5); }
      // The player comes first, and somebody else once the player has hidden or got away.
      if (m.mood === 'roam' && !(m.drawn > 0 && h.after && h.after.gone <= 0 && !h.after.held)) { h.after = null; if (seen && m.ready && h.full <= (h.keen && wanted && !this.hidden ? -PATIENCE : 0) && !h.meal.length && !flood) { const d = Math.hypot(m.x - p.x, m.y - p.y, m.z - p.z); if (!h.keen || !wanted || this.hidden || d > m.how.sight) h.after = C.small.quarry(MENU[h.id], m, m.how.sight * 0.85); } }
      // A wounded animal draws them from afar, until it hides or has healed.
      if (wanted && (life.wound > 0.05 || (this.stir >= 1 && Math.hypot(p.x - m.x, p.z - m.z) < m.how.sight * 2.5)) && !this.hidden && !h.after && m.ready) m.lead(Math.atan2(p.x - m.x, p.z - m.z), 0.5, clamp(p.y - ground(p.x, p.z), L * 0.15, m.how.high[1]));
      const t = h.after, prey = t ? { x: t.x, y: t.y, z: t.z, vx: Math.sin(t.yaw) * t.speed, vz: Math.cos(t.yaw) * t.speed, length: t.length, speed: 14, hidden: false, wanted: t.gone <= 0 && !t.held, other: true } : { x: p.x, y: p.y, z: p.z, vx: V.x, vz: V.z, length: life.length, speed: player.speed, hidden: this.hidden, wanted };
      let got = m.update(dt, prey, ground, Math.min(this.roam.far * 0.7, m.how.sight * 1.7)); m.y = Math.min(m.y, Math.max(ground(m.x, m.z) + L * 0.1, C.top - L * 0.13));
      if (t) {
        if (m.mood === 'notice') m.timer = Math.min(m.timer, 0.8); if (m.mood === 'dart' && !got) { const c = Math.cos(m.pitch), at = { x: m.x + Math.sin(m.yaw) * c * L * 0.45, y: m.y + Math.sin(m.pitch) * L * 0.45, z: m.z + Math.cos(m.yaw) * c * L * 0.45 }, other = C.small.quarry(MENU[h.id], at, m.how.grasp * 1.5 + 1); if (other) { h.after = other; got = true; } }
        if (got) this.caught(h, h.after!); else if (m.escaped > gone) { m.leave = Math.min(m.leave, 3 + Math.random() * 4); h.keen ||= Math.random() < 0.5; h.after = null; }
        this.pose(h, seen); continue;
      }
      if (h.id === 'amplectobelua' && m.mood === 'roam' && seen && !flood && h.wary <= 0) this.tempt(h);
      this.pose(h, seen);
      if (m.level > level) { level = m.level; angle = Math.atan2(m.x - p.x, m.z - p.z); }
      if (wanted && this.wary && m.mood === 'roam') { const d = Math.hypot(m.x - p.x, m.y - p.y, m.z - p.z), k = 0.3 * clamp((h.mind.how.sight * this.wary - d) / (h.mind.how.sight * 0.4)); if (k > level) { level = k; angle = Math.atan2(m.x - p.x, m.z - p.z); } }
      if (m.escaped > gone) { h.keen = got; if (!got) h.full = Math.min(h.full, 0); for (const o of this.hunters) o.peace = Math.max(o.peace, (got ? PEACE.delta : PEACE.escape) * mode.peace); } if (!playing) continue;
      if (before === 'roam' && m.mood === 'notice') { sound.cue('danger'); journal.learn(h.id, 1); hud.tip(`You are being watched by ${NAMES[h.id]}. ${this.hide}`, 5); } if (m.escaped > gone && !got && life.alive && !flood) journal.learn(h.id, 2);
      if (got && life.alive) { journal.learn(h.id, 1); journal.learn(h.id, 2); this.bitten(h.id); }
    }
    const [jaws, way] = this.lurk(open); if (jaws > level) { level = jaws; angle = way; }
    C.near = this.hunters.filter((h) => this.present(h.id)).map((h) => h.local); this.compass(angle, life.alive ? level : 0);
  }
  private pose(h: Hunter, seen: boolean): void {
    const m = h.mind, supple = h.id === 'isoxys' ? 0.15 : 1; Object.assign(h.local, { x: m.x, y: seen ? m.y : -999, z: m.z }); h.flock.set(0, m, seen ? h.local.length : 0, m.yaw, m.pitch, m.phase, h.grip ? 1.5 : m.effort, m.act, h.grip ? Math.sin(m.phase * 0.55) * 0.22 : m.bend(supple), h.grip ? Math.sin(m.phase * 0.4) * 0.4 : m.lean);
  }

  /** It hunts low over the mud, and sooner or later over an Omnidens. */
  private tempt(h: Hunter): void { const m = h.mind, C = this.sea.community; for (const o of C.lurkers.list) { if (o.mind.rest > 0 || Math.hypot(o.x - m.x, o.z - m.z) > 170) continue; const at = C.lurkers.mouth(o); m.lead(Math.atan2(at.x - m.x, at.z - m.z), 0.5, o.length * 0.2); return; } }
  /** Held in the ring of teeth, it thrashes until it tears itself loose. */
  private wrestle(dt: number, h: Hunter, o: Lurker): void {
    const m = h.mind, at = this.sea.community.lurkers.mouth(o), L = h.local.length, out = o.length * 0.05, w = m.phase, [X, Y, Z] = h.drag, first = m.speed > 0; h.held -= dt; o.mind.grip = true;
    if (first) { X.speed = Math.sin(m.yaw) * m.speed; Y.speed = 0; Z.speed = Math.cos(m.yaw) * m.speed; m.speed = m.turn = 0; } X.at = m.x; Y.at = m.y; Z.at = m.z;
    m.x = X.to(at.x + Math.sin(o.yaw) * out + Math.sin(w * 0.5) * L * 0.06, 6, dt); m.y = Y.to(at.y + o.length * 0.06 + Math.sin(w * 0.65) * L * 0.05, 6, dt); m.z = Z.to(at.z + Math.cos(o.yaw) * out + Math.cos(w * 0.4) * L * 0.06, 6, dt); m.turn = damp(m.turn, Math.sin(w * 0.45) * 1.1, 5, dt); m.yaw += m.turn * dt; m.pitch = damp(m.pitch, 0.25 + Math.sin(w * 0.6) * 0.25, 5, dt);
    if (h.held > 0) return; h.grip = null; o.mind.grip = false; o.mind.rest = 20; o.mind.stay = 1.2; h.wary = 110; m.leave = 18; m.rush = 3.5; m.lead(m.yaw, 3.5, 40); this.sea.silt.puff(at.x, at.y, at.z, 13, 2.6);
  }

  /** The Omnidens that has the player, how long already, and how far the player has torn free. */ protected seized: { o: Lurker; time: number; free: number } | null = null;
  /** Omnidens lies under the mud until something swims over its mouth: the player, a big hunter, or a shoal. */
  private lurk(open: boolean): [number, number] {
    const { life, sea, player } = this, { hud, journal, sound, community: C } = sea, p = player.position, giant = this.hunters.find((h) => h.id === 'amplectobelua')!; let level = 0, angle = 0;
    for (const o of C.lurkers.list) {
      const m = C.lurkers.mouth(o), mind = o.mind, L = o.length, d = Math.hypot(m.x - p.x, m.z - p.z); if (d > this.roam.far * 1.8 && !mind.grip) { mind.near = mind.over = false; continue; }
      const up = p.y - m.y, R = L * 0.11 + Math.min(life.length, 30) * 0.3, mine = life.alive && !this.seized, close = mine && d < R * 3.2 && up < L * 0.42, g = giant.mind, far = this.present('amplectobelua') && !giant.grip && giant.wary <= 0 ? Math.hypot(m.x - g.x, m.z - g.z) : 1e9, theirs = far < L * 0.42 && g.y - m.y < L * 0.36, bite = C.small.quarry(MENU.amplectobelua, m, L * 0.13);
      mind.near = (mine && d < R * 6 && up < L * 0.7) || far < L * 1.1; mind.over = close || theirs || !!bite;
      if (close && open && d < R * 2.6 && mind.rest <= 0 && this.once('gape')) { sound.cue('danger'); journal.learn('omnidens', 1); hud.tip('The mud beside you is opening, and it has teeth. Get away from it.', 4); } if (!close && d < R * 6 && mind.gape < 0.1) this.told.delete('gape');
      if (close && open && mind.rest <= 0) { level = Math.max(level, 0.35 + mind.gape * 0.65); angle = Math.atan2(m.x - p.x, m.z - p.z); }
      if (!o.snapped) continue; const heard = d < 160; if (heard) sound.cue('crack'); for (let k = 0; k < 5; k++) sea.silt.puff(m.x + (Math.random() - 0.5) * 9, m.y, m.z + (Math.random() - 0.5) * 9, L * 0.11, 2.6);
      if (open && close && d < R * 1.35 && up < L * 0.26) { journal.learn('omnidens', 2); if (life.length < 40) this.bitten('omnidens'); else { this.seized = { o, time: 0, free: 0 }; mind.grip = true; this.hit(); hud.tip(`<i>Omnidens</i> has you. Hold ${key('Shift', this.buttons.dash)} to tear yourself loose.`, 4); } }
      else if (theirs) { giant.grip = o; giant.held = 4; g.stop(); this.drop(giant); mind.grip = true; if (heard && this.onScreen(new THREE.Vector3(m.x, m.y, m.z))) { journal.learn('omnidens', 1); journal.learn('omnidens', 2); if (this.once('clash')) hud.tip('<i>Omnidens</i> has seized an <i>Amplectobelua</i>. Keep away until they are done.', 5); } }
      else { for (const t of C.small.list) if (MENU.amplectobelua.includes(t.id) && t.gone <= 0 && !t.held && Math.hypot(t.x - m.x, t.y - m.y, t.z - m.z) < L * 0.11) C.small.take(t); if (close) journal.learn('omnidens', 2); }
    }
    return [level, angle];
  }
  /** Too big to swallow: the player is held, and has to tear loose. */
  private struggle(dt: number, playing: boolean): void {
    const S = this.seized!, { player, life, sea } = this, p = player.position, at = sea.community.lurkers.mouth(S.o), k = 1 - Math.exp(-7 * dt), L = life.length, w = S.time * 13; if (playing) S.time += dt; S.o.mind.grip = true; player.velocity.set(0, 0, 0);
    p.x += (at.x + Math.sin(w) * L * 0.04 - p.x) * k; p.y += (at.y + S.o.length * 0.07 + Math.sin(w * 1.3) * L * 0.03 - p.y) * k; p.z += (at.z + Math.cos(w * 0.8) * L * 0.04 - p.z) * k; player.yaw += Math.sin(w * 0.7) * 1.6 * dt; this.roll = Math.sin(w * 0.9) * 0.35;
    if (playing && sea.controls.dash) S.free += dt; const loose = S.free > 1.3; if (!loose && S.time < 4.5) return;
    this.seized = null; this.roll = 0; Object.assign(S.o.mind, { grip: false, rest: 20, stay: 1.2 }); sea.silt.puff(at.x, at.y, at.z, 13, 2.6); player.stamina = 1; if (loose) { life.grace = Math.max(life.grace, 4); life.energy = Math.max(0.05, life.energy - 0.08); player.velocity.y = 30; sea.hud.tip('You tore yourself loose. Stay higher above the mud out here.', 5); } else this.bitten('omnidens', 'dragged');
  }
  protected hide = 'It darts straight ahead: swim aside at the last moment.';
  protected present(_id: string): boolean { return true; }
  private bitten(id: string, end = id): void {
    const { life, player, sea } = this, bite = life.bite(); if (bite === 'safe') return; this.hit(); sea.sound.cue('crack'); if (bite === 'hurt') { player.stamina = 1; sea.hud.tip('It had you for a moment, but you slipped away. Your wound will draw others: hide until it has healed. Being caught again before that would be the end.', 6); } else { this.lost(); this.onSave(); this.over(...CAUGHT[end]); }
  }
  /** Lets go of whatever it was doing, at the moment it dies. */ protected lost(): void { /* nothing by default */ }
  protected over(title: string, text: string): void { this.after(() => { if (!this.life.alive) this.card(title, text, this.life.stage ? 'Start again from your last size' : 'Start again'); }, 1.8); }
  private choke(fresh: boolean): void {
    this.life.die(); this.hit(); this.lost(); this.onSave(); this.over(fresh ? 'The water was too fresh' : 'No oxygen left', `${fresh ? '<p>The river in flood pushed its fresh water far out into the sea, and you were made for salt water.</p><p>Floods like this one are how much of the mud here arrived. How long an animal like you could bear them is our guess.</p>' : '<p>Out here the water close to the mud holds little oxygen.</p><p>That is one reason why the fossils are so good: there was hardly anything down there to disturb the dead. How long you can hold out is our guess.</p>'}${this.proof({ text: 'The mud was laid down in front of a river delta, by floods and storms.', evidence: 'inferred', source: ['Saleh and others, 2022', 'https://doi.org/10.1038/s41467-022-29246-z'] })}`);
  }
  protected proof(n: Note): string { return `<ul>${note(n)}</ul>`; }

  /** One meal more, or a bigger one. */
  protected fed(worth = 1): void { const { life, sea } = this; life.eat(worth); sea.journal.learn(this.id, 1); sea.journal.learn(this.id, 2); this.onSave(); }
  /** Bigger now, with or without a moult. */
  protected bigger(title: string, news: string): void { const { life, sea } = this; sea.sound.cue('find'); sea.hud.toast(`<b>${title}</b> You are now ${life.now.length} cm long.${news}`, 6); if (life.adult && !this.done) { this.done = true; sea.journal.learn(this.id, 3); this.finish = 3; life.grace = Math.max(life.grace, 6); } this.onSave(); }
  protected ripe(): string { return `You have outgrown your skin. Hold ${key('F', this.buttons.action)} to shed it.`; }

  /** What the gauge under the growth bar shows: how well it bears the water, or how hungry it is. */
  protected gauge(): { label: string; level: number; show: boolean; /** Being empty is nothing to worry about. */ plain?: boolean } { return { label: 'Strength', level: this.breath.level, show: this.breath.level < 0.985 }; }
  private show(dt: number, playing: boolean, fresh: number, stale: number, above: number): void {
    const { life, player, sea: { hud } } = this, g = this.gauge(), label = $('energy').firstChild!; if (label.nodeValue !== g.label) label.nodeValue = g.label;
    hud.text('stage', `${life.now.name}, ${life.length < 10 ? life.length.toFixed(1) : life.length.toFixed(0)} cm`); hud.bar('growth', life.moulting > 0 ? life.moulting : life.adult ? life.goal : clamp((life.food + this.part) / life.now.food)); hud.flag('growbar', 'ready', life.ready && this.moults);
    hud.flag('energy', 'show', playing && g.show); hud.flag('energy', 'low', !g.plain && g.level < 0.35); hud.bar('fuel', g.level); hud.flag('moult', 'show', this.moults);
    const harm = this.frail && fresh * (1 - this.sheltered) > 0.18, thin = this.frail && stale > 0.3, bad = harm || thin || life.wound > 0 || life.soft > 0.15, text = life.moulting > 0 ? 'Shedding your skin' : harm ? (above > LOW || this.crawls ? 'Water too fresh' : 'A little too fresh') : thin ? 'Little oxygen here' : this.hidden ? this.state || 'Hidden' : life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : life.soft > 0 ? `Soft skin: ${Math.ceil(life.soft * 25)} s` : this.state || (life.ready && this.moults ? 'Ready to moult' : life.adult ? life.task : `Food ${life.food} of ${life.now.food}`);
    hud.text('state', text); hud.flag('state', 'bad', bad && !(this.hidden && !harm)); hud.flag('state', 'good', this.hidden && !harm); hud.bar('stamina', player.stamina); hud.flag('effort', 'show', player.stamina < 0.98);
    if (!playing) return; hud.tip(!life.alive ? '' : this.haven && hud.danger < 0.3 ? this.rescue(above) : this.advice(hud.danger) || this.lesson.update(dt, life.stage, hud.danger > 0.05 || life.ready || life.soft > 0.3)); hud.update(dt);
  }
  protected readonly moults: boolean = false;
  override swept(dt: number, x: number, z: number, speed: number, time: number): void { super.swept(dt, x, z, speed, time); this.draw(); }
}
