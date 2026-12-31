import * as THREE from 'three/webgpu';
import { megalograptus, SeaScorpion } from '../creature/megalograptus.ts';
import { ARMS } from '../creature/treptoceras.ts';
import type { Flock } from '../creature/kit.ts';
import type { Input } from '../creature/walker.ts';
import { damp } from '../core/noise.ts';
import type { Local } from '../world/community.ts';
import type { Neighbours } from '../world/ohio.ts';
import { SHUT, type Bug, type News } from '../world/residents.ts';
import type { Grazer, Grazers } from './grazers.ts';
import type { Below, Hangman } from './hangman.ts';
import { Appetite, PATIENCE, SCENT } from './hunting.ts';
import type { Lumps } from '../world/solid.ts';
import type { Phase } from '../world/storm.ts';
import { Chapter } from './chapter.ts';
import { Hunter, type Mood } from './hunter.ts';

export const EDGE = 1450;
/** Somebody that a sea scorpion can eat besides the player. */
interface Dish { x: number; z: number; length: number; bug?: Bug; grazer?: Grazer }
export interface Stalker { hunger: Appetite<Dish>; body: SeaScorpion; mind: Hunter; order: Input; steps: number; /** How fast it means to walk just now, as a share of its best. */ go: number }
/** What a sea scorpion can tell about the player. `altitude` is how far it would have to reach up, in cm. */
export interface Quarry { x: number; z: number; altitude: number; length: number; speed: number; digging: boolean; hidden: boolean; soft: boolean; wanted: boolean }

/** What every life in the Ohio sea has in common: the sea scorpion, and meeting the small neighbours. */
export abstract class OhioLife extends Chapter<Neighbours> {
  /** The larger animals that wander about in this life, if there are any. */ readonly herd: Grazers | null = null;
  protected probe = new THREE.Vector3(); private seen = { snap: 0, perch: 0, button: 0, drift: 0 };
  /** What to do about a Flexicalymene that has rolled up. */
  protected ballTip = 'Stand back and keep still, and it will open again.';

  /** What the player is told when the weather turns. */
  protected abstract weather(p: Phase): void;
  /** Hears of the weather from now on, instead of the animal played before. */
  protected listen(): void { this.sea.community.storm.onPhase = this.heard; } private heard = (p: Phase): void => { if (this.root.visible && this.sea.controls.enabled && this.life.alive) this.weather(p); };

  protected scorpion(): Stalker { const { terrain, silt, texture } = this.sea, body = new SeaScorpion(terrain, silt.puff, texture); body.nimble = 0.6; body.alone = true; this.root.add(body.group); return { body, mind: new Hunter(), order: { x: 0, z: 0, run: false, swim: false, dig: false }, steps: 0, go: 0, hunger: new Appetite() }; }
  /** Puts one of `length` cm down on free ground, about `r` away in roughly the direction `way`. */
  protected post(s: Stalker, length: number, way: number, r: number): void {
    const p = this.player.position, b = s.body, k = length / 13; b.size = k;
    for (let i = 0; i < 20; i++) { const a = way + i * 0.31, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, d = Math.max(1, Math.hypot(x, z) / EDGE); b.place(x / d, z / d, a + Math.PI * 0.7); if (this.sea.clear(b)) break; }
    this.release(s); s.mind.edge = EDGE / k; s.mind.begin(b.position.x / k, b.position.z / k);
  }
  private release(s: Stalker): void { s.go = 0; const t = s.hunger.reset(); if (t?.bug) t.bug.pinned = false; if (t?.grazer) t.grazer.held = false; }
  /** The closest animal that one of this length could eat. That it hunted Flexicalymene is our guess; young Isotelus and its own kind are known from droppings of a close relative. */
  private dish(p: { x: number; z: number }, length: number): Dish | null {
    let best: Dish | null = null, d = SCENT * length / 13; const look = (x: number, z: number, l: number, more: Partial<Dish>) => { const k = Math.hypot(x - p.x, z - p.z); if (k < d) { d = k; best = { x, z, length: l, ...more }; } };
    for (const b of this.sea.community.small.bugs) if (!b.pinned && b.act < SHUT && b.length > length * 0.05) look(b.x, b.z, b.length, { bug: b });
    for (const g of this.herd?.list ?? []) if (g.kind !== 'grown' && !g.held && g.body.group.visible && g.body.rolled < 0.5 && g.length < length * (g.kind === 'kin' ? 0.5 : 0.7)) look(g.body.position.x, g.body.position.z, g.length, { grazer: g }); return best;
  }
  /** What it does with its prey: scares it, closes on it, and eats it. */
  private dine(dt: number, s: Stalker, strike: boolean, length: number, q: Quarry): void {
    const H = s.hunger, b = s.body, t = H.after, { sea } = this; if (t?.grazer && s.mind.mood === 'chase') this.herd!.chase(t.grazer, b.position);
    if (t && strike && s.mind.mood === 'chase') {
      if (t.bug ? t.bug.act > SHUT : t.grazer!.body.rolled > 0.5) { H.foil(s.mind); if (t.bug) { t.bug.vx = Math.sin(b.yaw) * 5; t.bug.vz = Math.cos(b.yaw) * 5; } } // its spines slide off, and send the ball rolling
      else { H.bite(s.mind); if (t.bug) { t.bug.pinned = true; t.bug.ball = false; } else t.grazer!.held = true; const p = b.position; if (this.life.alive && sea.controls.enabled && Math.hypot(p.x - q.x, p.z - q.z) < 60 + length * 2 && this.onScreen(p)) { sea.sound.cue('eat'); sea.journal.learn('megalograptus', 1); if (this.once('preyTaken')) sea.hud.tip(`<i>Megalograptus</i> has caught ${t.bug ? 'a <i>Flexicalymene</i> before it could roll up' : t.grazer!.kind === 'kin' ? 'a smaller one of its own kind' : 'a young <i>Isotelus</i>'}. While it eats, it leaves you alone.`, 6); } }
    }
    const done = H.chew(dt), m = done ?? H.meal; if (!m) return; const r = length * 0.62, x = b.position.x + Math.sin(b.yaw) * r, z = b.position.z + Math.cos(b.yaw) * r;
    if (m.bug) { if (!m.bug.pinned) H.reset(); else if (done) sea.community.small.take(m.bug, { x: q.x, z: q.z, yaw: this.player.yaw, length: q.length, speed: 0, digging: false }); else { m.bug.x = damp(m.bug.x, x, 7, dt); m.bug.z = damp(m.bug.z, z, 7, dt); m.bug.up = damp(m.bug.up, length * 0.07, 5, dt); } }
    if (m.grazer) { const g = m.grazer, p = g.body.position; if (!g.held) H.reset(); else if (done) { sea.community.small.pasture.drop(p.x, p.z, g.length); this.herd!.settle(g, q.x, q.z, Math.random() * 6.28, 70 + q.length * 4); } else { g.tug = damp(g.tug, 7, 6, dt); p.x = damp(p.x, x, g.tug, dt); p.z = damp(p.z, z, g.tug, dt); } }
  }
  private table = new WeakMap<Hangman, { after: Bug | null; meal: Bug | null; eat: number; full: number; keen: boolean }>();
  /** What a hanging one comes down on, and may touch. */
  protected under<T>(m: Hangman, player: T): (T | Bug)[] { const T = this.table.get(m); return ['drop', 'grope', 'eat'].includes(m.mood) ? [T?.after ?? T?.meal ?? player] : []; }
  /** One moment of a Treptoceras that nobody plays. It drops on Flexicalymene as well as on the player, `p`. `own` tells that it is not after the player now. What it ate is not known. */
  protected angle(dt: number, m: Hangman, p: Below, need: (x: number, z: number) => number): { grab: boolean; own: boolean } {
    let T = this.table.get(m); if (!T) this.table.set(m, (T = { after: null, meal: null, eat: 0, full: Math.random() * 12, keen: true })); const { small } = this.sea.community; T.full -= dt;
    if (T.meal) { // it stays down over its catch until that is gone
      const b = T.meal; if (!b.pinned) { T.meal = null; m.leave(); } else { b.x = damp(b.x, m.x, 5, dt); b.z = damp(b.z, m.z, 5, dt); m.mood = 'grope'; m.timer = 0.5; if ((T.eat -= dt) <= 0) { small.take(b, { x: p.x, z: p.z, yaw: this.player.yaw, length: p.length, speed: 0, digging: false }); T.meal = null; T.full = 14 + Math.random() * 14; T.keen = true; m.leave(true); } }
      const s = m.sated; m.update(dt, { x: m.x, z: m.z, length: 1, walk: p.walk, hidden: false, rolled: true, wanted: true }, need); m.sated = Math.min(m.sated, Math.max(s, 8)); return { grab: false, own: true };
    }
    if (m.mood === 'drift') {
      if (T.after && (T.after.pinned || T.after.ball || Math.hypot(T.after.x - m.x, T.after.z - m.z) > m.length * 9)) T.after = null;
      if (!T.after && T.full <= (p.wanted && T.keen && !p.hidden ? -PATIENCE : 0) && m.sated <= 0) { let d = m.length * 6; for (const b of small.bugs) { const k = Math.hypot(b.x - m.x, b.z - m.z); if (k < d && !b.pinned && !b.ball && need(b.x, b.z) <= 0) { d = k; T.after = b; } } if (!T.after) T.full += 1; }
    }
    const b = T.after; if (!b) { const lost = m.foiled + m.missed, grab = m.update(dt, p, need); if (p.wanted && m.foiled + m.missed > lost) { T.keen = false; T.full = 0; } return { grab, own: false }; }
    const was = m.mood, f = m.foiled, l = m.missed, grab = m.update(dt, { x: b.x, z: b.z, length: b.length, walk: p.walk, hidden: false, rolled: b.act > SHUT, wanted: !b.pinned }, need); m.foiled = f; m.missed = l;
    if (was !== 'drop' && m.mood === 'drop' && Math.random() < 0.4) { b.ball = true; b.calm = 4; } // it felt the shadow
    if (grab) { T.meal = b; T.after = null; T.eat = 2.6; b.pinned = true; b.ball = false; } else if (m.mood === 'rise') { T.after = null; T.full = 4 + Math.random() * 6; T.keen ||= Math.random() < 0.5; m.sated = Math.min(m.sated, 7); }
    return { grab: false, own: true };
  }

  /** One moment of a sea scorpion. `rush` is how fast it runs, in cm/s. Its mind thinks in the size of the animal it was first written for. */
  protected stalk(dt: number, s: Stalker, length: number, q: Quarry, rush: number, shape: Lumps[]): { before: Mood; mood: Mood; d: number; strike: boolean } {
    const { sea } = this, b = s.body, k = length / 13, before = s.mind.mood, d = Math.hypot(b.position.x - q.x, b.position.z - q.z), alive = this.life.alive;
    // One that was left far behind turns up again, a long way off and out of view.
    if (alive && (d > length * 7 + 50 || (Math.abs(b.size - k) > 0.01 && d > length * 4))) this.post(s, length, sea.controls.yaw + (Math.random() - 0.5) * 2, length * 5.5);
    const S = b.size, prey = { ...q, x: q.x / S, z: q.z / S, altitude: q.altitude / S, length: q.length / S, speed: q.speed / S };
    const H = s.hunger, aim = H.aim(dt, s.mind, { x: b.position.x / S, z: b.position.z / S }, prey, () => this.dish(b.position, length), (t) => (t.bug ? !t.bug.pinned : !t.grazer!.held), (t) => { const p = t.bug ?? t.grazer!.body.position; return { x: p.x / S, z: p.z / S, altitude: 0, length: t.length / S, speed: 1, digging: false, hidden: false, soft: false, wanted: true }; }), busy = H.other || !!H.meal, lost = s.mind.escaped;
    const sees = q.wanted && !busy && (before === 'chase' || before === 'notice'), rocks = sea.rocks.filter((o) => Math.abs(o.x - b.position.x) < 30 * S + 30 && Math.abs(o.z - b.position.z) < 30 * S + 30).map((o) => ({ x: o.x / S, z: o.z / S, r: o.r / S, wide: o.wide / S })); if (!sees && alive && q.altitude < length * 0.2) rocks.push({ x: prey.x, z: prey.z, r: prey.length * 0.45, wide: prey.length * 0.45 });
    const o = s.mind.update(dt, { x: b.position.x / S, z: b.position.z / S, yaw: b.yaw, half: megalograptus.half, radius: megalograptus.width }, aim, rocks); if (busy) s.mind.escaped = lost; this.dine(dt, s, o.strike, length, q);
    b.pace = damp(b.pace, rush / (megalograptus.run * Math.pow(S, 0.35)), 8, dt); const amount = Math.hypot(o.x, o.z); s.go = damp(s.go, o.back ? 0 : amount, o.run ? 12 : 5, dt); const share = amount > 0.01 ? (o.back ? 1 : s.go / amount) : 0; Object.assign(s.order, share ? { x: o.x * share, z: o.z * share, run: o.run, back: o.back } : { x: Math.sin(b.yaw) * s.go, z: Math.cos(b.yaw) * s.go, run: false, back: false }); /* it gathers speed, and walks itself to a stop */ b.nimble = damp(b.nimble, o.run ? 1 : 0.6, 3, dt); b.feeding = 0;
    b.group.visible = b.position.distanceTo(this.eye) < 520; b.update(dt, s.order, sea.near, b.group.visible, { sponges: sea.solids, others: shape });
    const mood = s.mind.mood; b.reach = mood === 'chase' ? (d < length * 0.95 ? 1 : 0.35) : mood === 'notice' ? 0.15 : 0; b.hold = mood === 'eat' ? 1 : 0; if (b.group.visible) b.pose2(dt);
    if (s.steps !== b.steps) { s.steps = b.steps; const far = length * 3; if (d < far && b.steps % 2 === 0) sea.sound.step(1.5 * (1 - d / far), 0.22, Math.sin(sea.controls.yaw + Math.PI - Math.atan2(b.position.x - q.x, b.position.z - q.z))); }
    return busy ? { before: 'roam', mood: 'roam', d, strike: false } : { before, mood, d, strike: o.strike }; // whatever it does with others is no danger to the player
  }
  /** Draws a straight-shelled animal hanging head down with its arms at this height. Returns the height of the middle of its shell. */
  protected upright(f: Flock, i: number, x: number, y: number, z: number, L: number, yaw: number, tilt: number, phase: number, effort: number, act: number): number {
    const arm = L * (0.5 + ARMS), s = Math.sin(tilt) * arm; y += arm * Math.cos(tilt); f.set(i, { x: x - Math.sin(yaw) * s, y, z: z - Math.cos(yaw) * s }, L, yaw, -Math.PI / 2 + tilt, phase, effort, act, 0, Math.PI); return y;
  }
  /** Draws a Treptoceras that nobody plays, as its mind and its weight hold it. Returns the height of the middle of its shell. */
  protected drawn(f: Flock, i: number, m: Hangman, y: number, phase: number, effort = 1, share = 1): number { const w = m.sway; return this.upright(f, i, m.x, y, m.z, m.length * share, w.yaw, w.tilt, phase, effort, w.act); }
  /** Moves one that has been caught, arms up, into the grip of whoever holds it. `h` is the height it is drawn to. */
  protected gripped(dt: number, m: Hangman, x: number, h: number, z: number): void { m.x = damp(m.x, x, 5, dt); m.z = damp(m.z, z, 5, dt); m.h = damp(m.h, Math.max(0, h), 5, dt); m.vx = m.vz = m.vh = 0; m.sway.update(dt, 0, 0, m.length, 0.6, 0, 0.5); }
  protected fossilDung = '<p class="proof"><b class="fossil">Fossil evidence</b><a href="https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/geology/GF34_Peter_2021.pdf" target="_blank" rel="noopener">Ohio Geological Survey, 2021</a></p>';

  /** How high an animal hanging in the water has to stay to clear whatever stands here. */
  protected above(x: number, z: number, length: number): number { let y = 0; const floor = this.sea.terrain.height(x, z); for (const o of this.sea.community.tall) if (Math.abs(o.x - x) < o.r + 8 && Math.abs(o.z - z) < o.r + 8 && Math.hypot(o.x - x, o.z - z) < o.r + length * 0.09) y = Math.max(y, o.top - floor + length * 0.06); return y; }

  /** In a calm sea there are no escapes to learn from, so staying close for a good while teaches the rest. */
  protected linger(dt: number, near: Local[], x: number, z: number): void { const { journal } = this.sea; for (const a of near) if (journal.of(a.id) === 2 && Math.hypot(a.x - x, a.z - z) < a.length * 3 + 10 && (this.watched += dt) > 12) { this.watched = 0; journal.learn(a.id, 3); } }
  private watched = 0;

  /** What the small neighbours did just now, as far as the player could see it. */
  protected met(news: { kind: News; x: number; z: number }[]): void {
    const { journal, hud, sound } = this.sea, { position: p } = this.player, say = (name: string, text: string) => { if (!hud.busy && this.once(name)) hud.tip(text, 6); };
    for (const n of news) {
      this.probe.set(n.x, this.sea.terrain.height(n.x, n.z) + 1, n.z); if (Math.hypot(n.x - p.x, n.z - p.z) > 18 + this.life.length * 1.2 || (!['perched', 'button', 'guest', 'drift'].includes(n.kind) && !this.onScreen(this.probe))) continue; const learn = (id: string, to: 1 | 2 | 3) => { for (const l of [1, 2, 3] as const) if (l <= to) journal.learn(id, l); };
      if (n.kind === 'rolled') { learn('flexicalymene', 2); say('ball', `<i>Flexicalymene</i> has rolled into a ball. ${this.ballTip}`); }
      if (n.kind === 'opened') learn('flexicalymene', 3);
      if (n.kind === 'snapped') { sound.step(2.2, 0.16); this.seen.snap++; learn('rafinesquina', this.seen.snap >= 8 ? 3 : this.seen.snap >= 3 ? 2 : 1); say('snap', 'That shell was alive. <i>Rafinesquina</i> snaps its two halves shut and hops away.'); }
      if (n.kind === 'dugout') { learn('rafinesquina', 3); say('dugout', 'The storm buried the living shells. They clap themselves free of the mud.'); }
      if (n.kind === 'finished') { learn('promopalaeaster', 3); say('star', '<i>Promopalaeaster</i> has pulled the clam open and eaten it.'); }
      if (n.kind === 'shut') { learn('ambonychia', 2); say('clam', 'A clam, tied to the branches by its own threads. <i>Ambonychia</i> shuts when something comes close.'); }
      if (n.kind === 'button') { this.seen.button++; learn('carneyella', this.seen.button >= 6 ? 3 : this.seen.button >= 3 ? 2 : 1); say('button', 'The small disc on this shell is an animal: <i>Carneyella</i>, a relative of starfish.'); }
      if (n.kind === 'guest') learn('ambonychia', 3);
      if (n.kind === 'drift') { this.seen.drift++; learn('graptolites', this.seen.drift >= 3 ? 3 : 1); say('drift', 'Graptolites are drifting past. Each little saw is a whole colony.'); }
      if (n.kind === 'perched') { this.seen.perch++; learn('cyclonema', this.seen.perch >= 5 ? 3 : this.seen.perch >= 3 ? 2 : 1); say('perch', 'A snail sits on top of this sea lily. <i>Cyclonema</i> lived on them, and probably fed on their droppings.'); }
    }
  }
}
