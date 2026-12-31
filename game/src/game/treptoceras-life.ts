import * as THREE from 'three/webgpu';
import { Diver, drift, thrust, type Wish } from '../creature/diver.ts';
import { giantFlock, treptocerasFlock } from '../creature/treptoceras.ts';
import { clamp, damp, lerp, smooth } from '../core/noise.ts';
import type { Flock } from '../creature/kit.ts';
import { Burrows, type Burrow } from '../world/burrows.ts';
import type { Local } from '../world/community.ts';
import type { Neighbours } from '../world/ohio.ts';
import { SHUT, type Bug } from '../world/residents.ts';
import type { Phase } from '../world/storm.ts';
import { closest, key, type Sea, type Spot } from './chapter.ts';
import { LEAN } from '../core/controls.ts';
import { Giant } from './giant.ts';
import { Grazers, type Grazer } from './grazers.ts';
import { Hangman } from './hangman.ts';
import { Ring } from './ring.ts';
import { Spring } from './spring.ts';
import { Life, TREPTOCERAS_STAGES, type Saved } from './life.ts';
import { EDGE, OhioLife, type Quarry, type Stalker } from './ohio-life.ts';
import { Lesson } from './sizes.ts';
import type { Body } from '../world/apart.ts';
import { grazers, hanging, scorpion } from '../world/bodies.ts';

/** How long the hunters are that come after each size of shell, in cm, and the young Isotelus it can take. All of it is a guess. */
const SCORPION = [18, 28, 38, 46, 50], GIANT = [48, 80, 120, 165, 200], YOUNG = [0, 0, 5.5, 8.5, 12];
/** The sizes at which it starts to follow a ploughing Isotelus, to take young ones, and to rob a sea scorpion of its catch. */
const FURROW = 1, HOLDS = 2, ROBS = 3;
/** How long a new chamber takes to empty, in seconds. In life it takes weeks. */
const FILL = 8;
/** How many worms are about, at least, once it has looked around. */
const WORMS = 4;
type Meal = ({ bug: Bug } | { worm: Burrow } | { grazer: Grazer }) & { /** Taken from a sea scorpion. */ loot?: boolean };

/** One life as Treptoceras: hanging head down over the sea floor of Ohio, from 5 cm to 46 cm. */
export class TreptocerasLife extends OhioLife {
  readonly id = 'treptoceras'; readonly buttons = { swim: 'Rise', dig: 'Sink', action: 'Drop', dash: 'Jet' }; readonly keys = 'Shift jet, F drop, Space rise, E sink';
  readonly life: Life; readonly diver: Diver; readonly burrows: Burrows; readonly herd: Grazers; readonly giant = new Giant(); readonly scorpions: Stalker[] = []; readonly others: { mind: Hangman; phase: number }[] = [];
  readonly player = { position: new THREE.Vector3(), yaw: 0, altitude: 0 };
  private art: Flock; private kin: Flock; private big: Flock; private ring = new Ring(); /** Where the giant's arms will close. */ private shade = new Ring(); private readonly spring = new Spring(); private covered = 0; private meal: Meal | null = null; private left = 0; private bites = 0; private act = 0; private phase = 0; private filling = 0; private finish = 0; private beaten = 0; private time = 0; private step = 0; private was = false; private fresh = 0; private wish: Wish = { x: 0, z: 0, up: 0, jet: false, drop: false }; /** How much higher than it wants the giant hangs, to clear what stands under it. */ private lifted = 0; private quiet = 0; private missed = 0;
  /** One of its own kind that the giant is after, one that it is eating, and for how much longer. */ private aimed: TreptocerasLife['others'][number] | null = null; private prize: TreptocerasLife['others'][number] | null = null; private gulp = 0; private choose = 0;
  private taker: 'megalograptus' | 'endocerid' | null = null; private caught = new THREE.Vector3(); private solid: Float32Array[] = [];
  protected override readonly lesson = new Lesson('treptoceras'); private raid = 0; private feast = false; /** The last size whose new food it has taken. */ private tried = 0; /** Something tall to hide beside, while the giant is after it. */ private refuge: { x: number; z: number; r: number } | null = null; private pressed = false;
  protected ballTip = 'Your arms find no way in. Rise, wait, and it will open again.';

  constructor(sea: Sea<Neighbours>, saved: Partial<Saved> | null) {
    super(sea); const { terrain, rocks, texture, solids } = sea, fine = texture > 256 ? 1 : 0.6; this.life = new Life(saved, TREPTOCERAS_STAGES); const lumps = this.solid, at = new THREE.Vector3();
    this.diver = new Diver({ height: (x, z) => terrain.height(x, z), near: function* (x, z, r) { yield* solids.near({ x, y: 0, z }, r); yield* lumps; }, limit: (p) => { at.set(p.x, 0, p.z); sea.near(at, 0); p.x = at.x; p.z = at.z; } });
    this.art = treptocerasFlock(1, texture > 256 ? 1.5 : 1); this.kin = treptocerasFlock(2, fine); this.big = giantFlock(1, texture > 256 ? 1.3 : 0.8); this.big.room = 0.5; this.art.room = 0.3; for (let i = 0; i < 2; i++) this.others.push({ mind: new Hangman(), phase: i * 3 });
    this.burrows = new Burrows(terrain, rocks, 14, EDGE - 60, texture, fine); this.burrows.quiet = true; this.herd = new Grazers(sea, EDGE); this.scorpions.push(this.scorpion());
    this.root.add(this.art.mesh, this.kin.mesh, this.big.mesh, this.burrows.group, this.herd.root, this.ring.mesh, this.shade.mesh); this.begin(true);
  }
  get view() { const L = this.life.length, d = this.diver, scale = Math.pow(L / 7.2, 0.82) * 1.6; return { position: this.player.position, yaw: d.yaw, scale, steps: 0, weight: 0, digging: 0, swimming: clamp(d.jetted < 1 ? 1 - d.jetted : 0), foot: d.height < L * 0.5 ? scale * 0.18 : 0.05 }; }

  /** Whether there is a food for this size that it has not taken yet. The way to it, and what to do there, stay until it has. */
  private get untried(): boolean { const S = this.life.stage; return S >= FURROW && S <= ROBS && this.tried < S; }
  private learnt(): void { this.tried = this.life.stage; this.lesson.used(); }
  override newFood(): Spot | null { return this.untried ? this.freshest() : null; }
  private get loot(): { x: number; z: number } | null { const m = this.life.stage >= ROBS ? this.scorpions[0].hunger.meal : null; return m ? m.bug ?? m.grazer!.body.position : null; }
  override forage() { const d = this.diver, y = this.sea.terrain.height(d.x, d.z), q = this.loot; if (q && Math.hypot(q.x - d.x, q.z - d.z) < 90) return { x: q.x, y, z: q.z }; return closest(this.player.position, [...this.burrows.list.filter((b) => b.state === 'out').map((b) => ({ x: b.wx, y, z: b.wz })), ...this.sea.community.small.bugs.filter((b) => b.act <= SHUT && !b.pinned).map((b) => ({ x: b.x, y, z: b.z }))]); }

  protected override freshest() {
    const S = this.life.stage, g = this.herd.grown.body.position, y = g.y; if (S === HOLDS) return this.herd.young.body.group.visible ? this.herd.young.body.position : null;
    if (S === ROBS) { const q = this.loot; return q ? { x: q.x, y, z: q.z } : this.scorpions[0].body.position; }
    return closest(this.diver, this.burrows.list.filter((b) => b.state === 'out' && Math.hypot(b.wx - g.x, b.wz - g.z) < 50).map((b) => ({ x: b.wx, y, z: b.wz }))) ?? g;
  }

  begin(first = false): void {
    const { life, diver, sea } = this; life.restart(); this.drop(); this.taker = null; this.beaten = this.filling = this.act = this.covered = 0; this.spring.stop(); this.shade.hide(); this.was = true; this.fresh = 0; sea.community.storm.end();
    let x = 0, z = 0, yaw = 0.5; const L = life.length;
    if (!first) for (let k = 0; k < 60; k++) { const a = Math.random() * 6.28, r = 40 + Math.random() * 600; x = diver.x + Math.cos(a) * r; z = diver.z + Math.sin(a) * r; yaw = Math.random() * 6.28; if (Math.hypot(x, z) < EDGE * 0.7 && !sea.rocks.some((o) => Math.hypot(o.x - x, o.z - z) < o.wide + L * 0.3 + 4)) break; }
    diver.length = L; sea.terrain.follow(x, z); diver.place(x, z, yaw, L * 0.6 + 2); this.settle(); sea.controls.reset(yaw); sea.controls.pitch = 0.5;
    this.burrows.offer({ x, z, length: L }, yaw); this.worm(x + Math.sin(yaw - LEAN) * (6 + L), z + Math.cos(yaw - LEAN) * (6 + L), 0.4); for (const s of this.scorpions) this.post(s, SCORPION[life.stage], yaw + Math.PI * (0.8 + Math.random() * 0.4), 6.5 * SCORPION[life.stage]);
    this.aimed = this.prize = null; this.call(yaw + 2.2, L * 5 + 55); this.others.forEach((h, i) => { this.join(h, yaw + 0.8 + i * 2.4, 4 + i * 2); }); this.herd.settle(this.herd.grown, x, z, yaw - 0.9, 70 + L * 1.5, 37); this.herd.settle(this.herd.young, x, z, yaw + 1.2, 30 + L * 2, Math.max(1, YOUNG[life.stage])); this.glance(); this.closeCard();
  }
  leave(): void { super.leave(); this.drop(); }
  protected override me() { const d = this.diver; return { ...super.me(), x: d.x, y: d.y, z: d.z, yaw: d.yaw, low: d.height < this.life.length * 0.45 }; }
  protected override get anchor() { return this.diver; }
  /** The camera looks at the head, and lower still when the floor is far below, so that what lies under it stays in the picture, and on a phone held upright above the buttons. */
  *outlines(): Generator<Body> {
    const d = this.diver, g = this.giant, land = (q: { x: number; z: number; h: number }) => this.sea.terrain.height(q.x, q.z) + q.h;
    // It comes down on top of its food.
    if (this.life.alive) yield hanging(d, d.y, { player: true, touches: d.mode === 'hang' ? [] : [...this.herd.list.map((h) => h.body.position), ...this.sea.community.small.bugs] });
    for (const s of this.scorpions) yield scorpion(s, d); yield hanging(g, land(g), { touches: g.hunting ? [this.aimed?.mind ?? d] : [] }); for (const o of this.others) if (o !== this.prize) yield hanging(o.mind, land(o.mind), { touches: this.under(o.mind, d) }); yield* grazers(this.herd);
  }
  private settle(): void { const d = this.diver, p = this.player, L = this.life.length, tall = innerHeight > innerWidth; p.position.set(d.x, d.y + L * (tall ? 0 : 0.2) - Math.min(d.height, L * 1.5) * (tall ? 0.9 : 0.72), d.z); p.yaw = d.yaw; p.altitude = d.height; }
  private call(way: number, r: number): void { const d = this.diver, x = d.x + Math.sin(way) * r, z = d.z + Math.cos(way) * r; this.giant.begin(x, z, GIANT[this.life.stage], this.life.now.length); this.missed = this.giant.escaped; }
  private join(h: TreptocerasLife['others'][number], way: number, far: number): void { const d = this.diver, L = this.life.now.length, size = clamp(L * 1.5, 14, 44); h.mind.begin(d.x + Math.sin(way) * (L * far + 25), d.z + Math.cos(way) * (L * far + 25), size); }
  /** Brings a worm out of the mud near a place. */
  private worm(x: number, z: number, spread = 1): void { this.burrows.bare({ x, z, length: this.life.length * 0.5 * spread }, 1); }
  /** Lets go of whatever it holds. */
  private drop(): void { const m = this.meal; if (m && 'bug' in m) m.bug.pinned = false; if (m && 'grazer' in m) m.grazer.held = false; this.meal = null; if (this.diver.mode === 'hold') this.diver.let(); }

  update(dt: number): void {
    const { life, diver, sea, wish } = this, { controls, hud, journal, community } = sea, storm = community.storm, alive = life.alive, playing = controls.enabled, input = controls.read(), L = life.length; this.time += dt; this.step = dt;
    if (playing) life.update(dt); diver.length = life.length; this.filling = Math.max(0, this.filling - dt / FILL); diver.heavy = clamp(Math.max(smooth(0, 0.5, this.filling), life.wound > 0 ? 0.35 + 0.4 * life.wound : 0)); diver.pace = life.grace > 0 && life.wound > 0 ? 1.35 : 1;
    const down = alive && controls.holding('KeyF', 'moult'), up = (input.swim ? 1 : 0) - (input.dig ? 1 : 0); Object.assign(wish, { x: input.x, z: input.z, up, jet: alive && controls.dash, drop: down && !this.was }); this.pressed = wish.drop; this.was = down;

    this.listen(); storm.update(dt, playing && alive); const low = 1 - smooth(L * 0.8 + 6, L * 1.9 + 22, diver.height), drag = storm.push * low; this.solid.length = 0;
    for (const g of this.herd.list) if (!g.young && g.body.group.visible && Math.hypot(g.body.position.x - diver.x, g.body.position.z - diver.z) < 60) this.solid.push(g.body.lumps() as Float32Array);
    const under = alive ? this.below() : null, mode = diver.mode, fall = diver.vy;
    if (alive) {
      if (drag > 0.02) { diver.x += storm.x * drift(L) * 1.7 * drag * dt; diver.z += storm.z * drift(L) * 1.7 * drag * dt; }
      const breath = diver.breath; diver.update(dt, wish, under?.at ?? null); if (diver.breath < breath - 0.2) this.jetted();
      if (mode === 'drop' && diver.mode !== 'drop') this.touchdown(-fall);
      else if (this.pressed && mode === 'hang' && diver.mode === 'hang' && !this.meal && diver.height <= L * 0.05 + 0.01) { diver.mode = 'hold'; this.touchdown(0); } // already down there: its arms just close
      this.beaten = playing && !sea.calm && drag > 0.4 && diver.height < L * 0.45 + 3 ? this.beaten + dt : Math.max(0, this.beaten - dt * 0.4);
      if (this.beaten > 4.5) { this.beaten = 0; if (life.batter()) { this.drop(); this.hit(); sea.sound.cue('crack'); hud.tip(`The surge knocked your shell against the sea floor, and a chamber is leaking. Hold ${key('Space', 'Rise')} to get above it.`, 6); } }
    } else this.carried(dt);
    this.feed(dt); this.settle();
    this.act = damp(this.act, this.meal ? -0.35 : diver.mode === 'drop' ? 0.95 : diver.mode === 'hold' ? 0.35 : diver.jetted < 0.5 ? -0.5 : 0.06, diver.jetted < 0.5 ? 14 : 7, dt); this.phase += dt * (diver.mode === 'hold' ? 4.5 : 1.5 + diver.speed / drift(L) * 0.8);
    this.upright(this.art, 0, diver.x, diver.y, diver.z, L, diver.yaw, diver.tilt + Math.sin(this.time * 0.9) * 0.025 * (1 + 3 * diver.heavy), this.phase, diver.mode === 'hold' ? 1.6 : 1, this.act);
    this.mark(under, playing && alive);

    const me = { x: diver.x, z: diver.z, yaw: diver.yaw, length: L, digging: false, speed: Math.hypot(diver.speed, diver.vy) };
    this.burrows.update(dt, me, this.meal && 'worm' in this.meal ? this.meal.worm : null, this.eye);
    // Worms: now and then one crawls out of the mud ahead, more readily when there is none about.
    const out = this.burrows.list.filter((b) => b.state === 'out' && Math.hypot(b.wx - diver.x, b.wz - diver.z) < 45 + L * 4).length; if (playing && (this.fresh -= dt) <= 0) { this.fresh = 2.5; if (out < WORMS) { const a = diver.yaw + (Math.random() - 0.5) * 2.6, r = 10 + L * (0.9 + Math.random() * 0.8); this.worm(diver.x + Math.sin(a) * r, diver.z + Math.cos(a) * r); } }
    { // While the player lives off its furrow it keeps ploughing, and turns up more. Until the first worm from it, it also goes slowly enough to be caught up with.
      const g = this.herd.grown, N = g.need, S = life.stage === FURROW; g.body.pace = S && this.untried ? 0.5 : 1;
      if (S) { N.full = Math.min(N.full, 0.45); N.fresh = Math.max(N.fresh, 0.5); if (g.ploughing && Math.hypot(g.body.position.x - diver.x, g.body.position.z - diver.z) < 90) g.turned += dt * 0.5; }
    }
    if (this.herd.update(dt, { x: diver.x, z: diver.z, height: diver.height, length: L, speed: me.speed }, this.eye, alive && life.stage >= HOLDS) && playing && life.stage >= FURROW) { const g = this.herd.grown.body; this.worm(g.position.x - Math.sin(g.yaw) * 14, g.position.z - Math.cos(g.yaw) * 14, 0.2); if (g.position.distanceTo(this.player.position) < 60 + L * 2 && this.onScreen(g.position)) { journal.learn('isotelus', 1); if (life.stage > FURROW && this.once('plough')) hud.tip('A grown <i>Isotelus</i> is ploughing. It is far too big for you, but it stirs up worms as it goes. Follow it.', 6); } }

    const threat = this.hunted(dt, me, playing); this.shelter(playing && alive); this.goal = !this.untried || life.stage === HOLDS ? (life.stage === HOLDS && this.untried ? 'Young Isotelus' : 'Food') : life.stage === FURROW ? 'Furrow' : this.loot ? 'Its catch' : 'Megalograptus'; this.finished(dt); this.show(threat.level, threat.angle, under);
  }

  /** The nearest thing under its arms that it could eat, and whether its arms would close on it if it dropped now. */
  private below(): { at: { x: number; z: number }; meal: Meal; name: string; sure: boolean; shut: boolean } | null {
    const { diver: d, life } = this, R = d.reach * 1.6 + 0.5; let best: ReturnType<TreptocerasLife['below']> = null, near = R;
    const look = (x: number, z: number, half: number, name: string, shut: boolean, meal: () => Meal) => { const k = Math.hypot(x - d.x, z - d.z) - half; if (k < near) { near = k; best = { at: { x, z }, meal: meal(), name, sure: k < d.reach, shut }; } };
    const M = this.scorpions[0].hunger.meal, robs = life.stage >= ROBS; // what a sea scorpion holds is out of reach for a small one
    for (const b of this.sea.community.small.bugs) if (!b.pinned || (robs && b === M?.bug)) look(b.x, b.z, b.length * 0.3 + (b.pinned ? this.life.length * 0.12 : 0), 'Flexicalymene', b.act > SHUT, () => ({ bug: b, loot: b.pinned }));
    if (robs && M?.grazer) { const q = M.grazer.body.position; look(q.x, q.z, M.grazer.length * 0.3 + this.life.length * 0.12, 'Isotelus', false, () => ({ grazer: M.grazer!, loot: true })); }
    for (const b of this.burrows.list) if (b.state === 'out') look(b.wx, b.wz, b.length * 0.3, 'Oenonites', false, () => ({ worm: b }));
    const g = this.herd.young; if (life.stage >= HOLDS && !g.held) look(g.body.position.x, g.body.position.z, g.length * 0.3, 'Isotelus', g.body.rolled > 0.5, () => ({ grazer: g })); return best;
  }

  /** The arms reach the bottom, and close on what is there. */
  private touchdown(speed: number): void {
    const { diver, sea } = this, { hud, journal } = sea, y = sea.terrain.height(diver.x, diver.z), k = clamp(speed / 60); if (diver.mode !== 'hold') { sea.sound.step(1.2, 0.2); return; }
    sea.sound.step(0.8 + k * 1.6, 0.35); for (let i = 0; i < 3 + k * 3; i++) { const a = i * 2.1 + this.time; sea.silt.puff(diver.x + Math.cos(a) * diver.reach * 0.7, y + 0.3, diver.z + Math.sin(a) * diver.reach * 0.7, 0.4 + k * 0.6); }
    const hit = this.below(); if (!hit?.sure || hit.shut) {
      diver.let(); diver.vy = drift(this.life.length) * 1.4; /* it bobs up again, ready for another try */ if (hit?.sure) { if (hit.name === 'Flexicalymene') { journal.learn('flexicalymene', 1); journal.learn('flexicalymene', 2); } else for (const l of [1, 2, 3] as const) journal.learn('isotelus', l); hud.tip(`It is rolled up tight, and your arms find no way in. ${this.once('shut') ? 'Rise a little and wait until it opens.' : ''}`, 4); } else if (this.life.eaten === 0 || this.once('miss')) hud.tip('Missed. Hang still over it first, then drop. The ring on the mud shows where your arms will land.', 6); return;
    }
    const m = this.meal = hit.meal; this.bites = 0; this.left = this.long(m); diver.vx = diver.vz = 0; sea.sound.cue('eat');
    if (m.loot) { // it is startled for a moment, and then comes after the thief
      const s = this.scorpions[0]; s.hunger.reset(); s.hunger.full = 0; s.mind.feed(1.9); this.raid = 60; hud.tip(`You took it. Eat, then jet away with ${key('Shift', 'Jet')} before <i>Megalograptus</i> gets it back.`, 4);
    }
    if ('bug' in m) { m.bug.pinned = true; m.bug.ball = false; journal.learn('flexicalymene', 1); } if ('worm' in m) journal.learn('oenonites', 1); if ('grazer' in m) { m.grazer.held = true; journal.learn('isotelus', 1); if (!m.loot && this.once('grazer')) hud.tip('You have a young <i>Isotelus</i>. Hold on until you are done with it.', 4); }
  }
  private long(m: Meal): number { return 'grazer' in m && !m.loot ? 2.6 : 1.1; }
  private feed(dt: number): void {
    const m = this.meal, { diver: d, life, sea } = this; if (!m) { if (d.mode === 'hold') d.let(); return; }
    if (d.mode !== 'hold' || !life.alive) { this.drop(); return; }
    this.left -= dt; const long = this.long(m); if ((1 - this.left / long) * 3 > this.bites + 1) { this.bites++; sea.sound.cue('eat'); }
    if ('worm' in m) m.worm.left = clamp(this.left / long, 0.05, 1); if (this.left > 0) return;
    const { journal } = sea; let worth = 1; const visitor = { x: d.x, z: d.z, yaw: d.yaw, length: life.length, speed: 0, digging: false };
    if ('bug' in m) { sea.community.small.take(m.bug, visitor); journal.learn('flexicalymene', 1); journal.learn('flexicalymene', 2); } else if ('worm' in m) { const g = this.herd.grown.body.position; if (life.stage >= FURROW && Math.hypot(g.x - d.x, g.z - d.z) < 60) { worth = 2; if (life.stage === FURROW) this.learnt(); } this.burrows.eaten(m.worm); journal.learn('oenonites', 1); journal.learn('oenonites', 2); } else { worth = life.stage === HOLDS ? 3 : 2; if (life.stage === HOLDS) this.learnt(); m.grazer.held = false; this.herd.settle(m.grazer, d.x, d.z, Math.random() * 6.28, 50 + life.length * 2); for (const l of [1, 2] as const) journal.learn('isotelus', l); }
    if (m.loot) { worth = 3; this.learnt(); } this.meal = null; d.let(); d.vy = drift(life.length) * 1.7; life.eat(worth); journal.learn(this.id, 1); journal.learn(this.id, 2); if (life.eaten >= 5) journal.learn('oenonites', 3);
    if (life.grow()) { this.filling = 1; sea.sound.cue('find'); sea.hud.toast(`<b>A new chamber</b> Your shell is now ${life.now.length} cm long.`); sea.hud.tip('Your body moved forward in the shell and closed off a new chamber behind it. It is still full of water, so you are heavy until it has drained.', 8); if (life.stage >= 1) journal.learn(this.id, 3); if (life.adult) this.finish = 4; 
      // What is new at this size waits close by, just out of the picture, and the arrow leads there.
      const back = sea.controls.yaw + (Math.random() - 0.5) * 1.6, g = this.herd.grown; this.herd.settle(this.herd.young, d.x, d.z, back, 45 + life.now.length * 1.5, Math.max(1, YOUNG[life.stage])); if (life.stage === FURROW && Math.hypot(g.body.position.x - d.x, g.body.position.z - d.z) > 110) this.herd.settle(g, d.x, d.z, back + 0.7, 75); }
    this.onSave();
  }
  private finished(dt: number): void {
    const { life } = this; if (this.finish <= 0 || !life.alive || (this.finish -= dt) > 0) return;
    this.grown(`<p>Your shell is 46 cm long, as long as the largest <i>Treptoceras duseri</i> on record. You had ${life.eaten} meals and were eaten ${life.deaths === 1 ? 'once' : `${life.deaths} times`} on the way.</p><p>You never had to moult. Every chamber you ever lived in is still there behind you, down to the first one, a few millimetres wide.</p><p>At this size the sea scorpion and the giant leave you alone.</p>`, 'Keep exploring');
  }
  private jetted(): void { const { diver: d, sea } = this, floor = d.floor; sea.sound.step(1.8, 0.3); this.drop(); if (d.height < this.life.length) for (let i = 0; i < 4; i++) sea.silt.puff(d.x + (Math.random() - 0.5) * d.reach, floor + 0.3, d.z + (Math.random() - 0.5) * d.reach, 0.9); }

  /** A faint ring on the mud, where the arms would come down. It turns amber over food. */
  private mark(under: ReturnType<TreptocerasLife['below']>, on: boolean): void {
    const { diver: d } = this, L = this.life.length; if (!on || d.mode === 'hold' || this.meal) { this.ring.hide(); return; } const good = !!under && under.sure && !under.shut;
    this.ring.lay(this.sea.terrain, d.x, d.z, d.reach, 0.12 + L * 0.012, good ? 0xffb347 : under?.sure ? 0x8890a0 : 0xbfe8dc, (good ? 0.75 : 0.2) * smooth(L * 3 + 20, L, d.height));
  }

  /** Whether it hangs low right beside something as tall as itself, or nearly. */
  private beside(): boolean {
    const { diver: d, sea } = this, L = this.life.length, near = L * 0.25 + 4; if (d.height > L * 0.55 + 4) return false; const by = (o: { x: number; z: number; top: number }, r: number) => Math.abs(o.x - d.x) < r + near && Math.abs(o.z - d.z) < r + near && Math.hypot(o.x - d.x, o.z - d.z) < r + near && o.top - d.floor > L * 0.45;
    return sea.community.tall.some((o) => by(o, o.r * 0.6)) || sea.rocks.some((o) => by(o as typeof o & { top: number }, o.wide));
  }

  /** While the giant is after it, an arrow leads to the nearest thing tall enough to hide beside. */
  private shelter(able: boolean): void {
    const { diver: d, sea, giant, life } = this, L = life.length; this.refuge = null; this.haven = null; if (!able || sea.calm || !life.hunted || !giant.hunting || this.aimed || this.prize || this.covered > 0.3) return;
    let least = 60 + L * 2; const look = (o: { x: number; z: number; top: number }, r: number) => { const k = Math.hypot(o.x - d.x, o.z - d.z) - r; if (k < least && o.top - d.floor > L * 0.45) { least = k; this.refuge = { x: o.x, z: o.z, r }; } };
    for (const o of sea.community.tall) look(o, o.r * 0.6); for (const o of sea.rocks) look(o, o.wide); const q = this.refuge as { x: number; z: number } | null; if (q) this.haven = { way: Math.atan2(q.x - d.x, q.z - d.z), label: 'Hide' };
  }
  /** What to do about the hunter that is after it, for as long as it is. */
  private advice(): string {
    const { diver: d, giant, life, refuge: q } = this, L = life.length; if (giant.hunting && !this.aimed && !this.prize) return this.covered > 0 ? 'You are hidden. Stay low until it gives up.' : !q ? `The giant is above you. Jet away with ${key('Shift', 'Jet')} when the red ring appears.` : Math.hypot(q.x - d.x, q.z - d.z) < q.r + L * 0.25 + 4 ? `Hold ${key('E', 'Sink')} to hide down here.` : `The giant is after you. Follow the blue arrow and hide low beside it.`;
    return this.spring.busy ? '' : `<i>Megalograptus</i> is after you. Hold ${key('Space', 'Rise')} to get out of its reach, or jet away with ${key('Shift', 'Jet')}.`;
  }
  /** What to do about the new food of this size, when it is close. It stays until the player has had some. */
  private cue(under: ReturnType<TreptocerasLife['below']>): string {
    const { diver: d, life } = this, L = life.length, S = life.stage; if (!this.untried) return '';
    if (S === FURROW) { const g = this.herd.grown.body.position; if (Math.hypot(g.x - d.x, g.z - d.z) > 60) return ''; return under?.sure && under.name === 'Oenonites' ? `A worm from the furrow. Press ${key('F', 'Drop')}: it counts double.` : 'You are in the furrow of a grown <i>Isotelus</i>. Hang over a worm that it has turned up, and drop.'; }
    if (S === HOLDS) {
      const y = this.herd.young, p = y.body.position, k = Math.hypot(p.x - d.x, p.z - d.z); if (!y.body.group.visible || k > 40 + L * 1.5) return ''; if (y.body.rolled > 0.5) return 'It has rolled up tight. Rise until it opens again.';
      if (under?.sure && under.name === 'Isotelus') return `The young <i>Isotelus</i> is right below you. Press ${key('F', 'Drop')} now!`; return d.height < L * 1.1 ? `A young <i>Isotelus</i>. Hold ${key('Space', 'Rise')} first: from high up it does not notice you.` : 'It has not noticed you. Drift right over the young <i>Isotelus</i>.';
    }
    if (!this.loot) return ''; return under?.sure && under.meal.loot ? `Its catch is right below you. Press ${key('F', 'Drop')}!` : '<i>Megalograptus</i> is eating. Drop on its catch before it is gone: it counts three times.';
  }

  /** Runs the hunters and the harmless company. Returns how close the nearest hunter is to a catch, and where it is. */
  private hunted(dt: number, me: { x: number; z: number; yaw: number; length: number; digging: boolean; speed: number }, playing: boolean): { level: number; angle: number } {
    const { life, diver, sea, giant } = this, { hud, journal, community } = sea, alive = life.alive, L = life.length, h = diver.height, calmly = community.storm.push > 0.4, prey = playing && !sea.calm && life.hunted && life.grace <= 0 && !calmly, out = { level: 0, angle: 0 }, near: Local[] = [];
    const warn = (level: number, x: number, z: number) => { if (level > out.level) { out.level = level; out.angle = Math.atan2(x - me.x, z - me.z); } };
    this.covered = alive && this.beside() ? 0.6 : this.covered - dt; const hidden = this.covered > 0, danger = giant.hunting && !this.aimed;
    for (const s of this.scorpions) {
      // Its long arms reach up less than half its length. For anything that hangs a little higher it crouches and springs.
      // A big one follows the scorpion for its catch. It eats longer then, and goes after others more often, so that there is something to take.
      if (life.stage >= ROBS && playing) { const H = s.hunger; if (H.meal && !this.feast) { H.eat = this.untried ? 20 : 14; s.mind.feed(H.eat + 0.4); }
        if ((this.raid -= dt) <= 0 && s.mind.mood === 'roam' && !H.meal && !H.other) { this.raid = this.untried ? 18 : 40; const far = Math.hypot(s.body.position.x - me.x, s.body.position.z - me.z); if (far > 45 + L * 2) { this.raid = 5; H.lure(s.mind, me.x / s.body.size, me.z / s.body.size); } else H.turn(); } } this.feast = !!s.hunger.meal;
      const len = SCORPION[life.stage], q: Quarry = { x: me.x, z: me.z, altitude: h * 0.4, length: L * 0.5, speed: diver.speed, digging: this.meal !== null, hidden: false, soft: life.wound > 0, wanted: prey && h < len * (s.mind.mood === 'roam' ? 1.05 : 1.6) && !danger }, b = s.body, J = this.spring, idle = J.state; b.altitude = J.lift; const { before, mood, d, strike } = this.stalk(dt, s, len, q, drift(L) * 1.9 * (J.busy ? 0.05 : 1), []);
      near.push({ id: 'megalograptus', x: b.position.x, y: b.position.y, z: b.position.z, length: len * 0.5 });
      if (playing && d < len * 1.6 + 14 && this.onScreen(b.position)) { journal.learn('megalograptus', 1); if (this.once('scorpion')) hud.tip(`<i>Megalograptus</i>, a sea scorpion. ${sea.calm ? 'In a calm sea it leaves you alone.' : life.hunted ? 'It catches you near the bottom, and springs at you when you hang just above it.' : 'You are too big for it now.'}`, 6); }
      if (before !== mood) {
        if (mood === 'notice') { sea.sound.cue('danger'); hud.tip(`<i>Megalograptus</i> has noticed you. Jet away with ${key('Shift', 'Jet')}, or rise far above it.`, 5); }
        if (mood === 'chase') journal.learn('megalograptus', 2);
        if (before === 'chase' && (mood === 'search' || mood === 'rest')) { hud.tip('It has given up on you, and goes to look for something else.', 4); if (s.mind.escaped >= 2) journal.learn('megalograptus', 3); }
      }
      const leapt = J.update(dt, prey && !danger && mood === 'chase', b.position, { x: me.x, z: me.z, h, length: L }, len); if (J.busy) b.reach = 1;
      if (J.state === 'crouch' && idle === 'none') { sea.sound.cue('danger'); hud.tip(`It is right below you and about to spring. Jet away with ${key('Shift', 'Jet')}!`, 3); }
      if (J.state === 'up' && idle === 'crouch') { sea.sound.step(1.6, 0.3); for (let i = 0; i < 6; i++) sea.silt.puff(b.position.x + Math.cos(i) * len * 0.2, sea.terrain.height(b.position.x, b.position.z) + 0.5, b.position.z + Math.sin(i) * len * 0.2, 1.4); }
      if (idle === 'up' && !J.busy && prey && mood !== 'eat') { s.mind.escaped++; if (s.mind.escaped >= 2) journal.learn('megalograptus', 3); if (J.missed >= 2) { J.missed = 0; s.mind.repel(b.position, me); s.hunger.turn(); } }
      if (prey && !danger && (leapt || (strike && h < len * 0.46 && !J.busy))) { J.missed = 0; this.struck(s); } warn(mood === 'chase' ? 1 : mood === 'notice' ? 0.75 : 0, b.position.x, b.position.z);
    }

    // The two hunters take turns: neither starts while the other is after you. A quiet spell ends with the scorpion walking your way, and a leaking shell draws it sooner.
    const s = this.scorpions[0], own = s.hunger.other || !!s.hunger.meal, stalked = !own && ['notice', 'chase', 'eat'].includes(s.mind.mood); this.quiet = (!prey && !(sea.calm && playing)) /* in a calm sea it only comes to be looked at */ || stalked || giant.mood !== 'pass' ? 0 : this.quiet + dt; if (s.mind.mood === 'roam' && !s.hunger.meal && this.quiet > (life.wound > 0 ? 5 : 13)) { this.quiet = life.wound > 0 ? 0 : 6; s.hunger.lure(s.mind, me.x / s.body.size, me.z / s.body.size); }
    const was = giant.mood, far = Math.hypot(giant.x - me.x, giant.z - me.z); if (alive && (far > L * 7 + 110 || (giant.length !== GIANT[life.stage] && giant.mood === 'pass' && far > L * 3 + 40))) this.call(sea.controls.yaw + Math.PI + (Math.random() - 0.5) * 2, L * 5 + 75);
    // The giant takes smaller ones of the player's kind as well, whichever it settles on. That it did is our guess.
    if (giant.mood === 'pass' && (this.choose -= dt) <= 0) { this.choose = 6 + Math.random() * 6; const o = this.others[Math.floor(Math.random() * this.others.length)]; this.aimed = !this.prize && giant.sated <= 0 && o.mind.length < giant.length * 0.6 && Math.hypot(o.mind.x - giant.x, o.mind.z - giant.z) < 90 + L * 5 && (!prey || Math.random() < 0.3) ? o : null; }
    const A = this.aimed, busy = !!A || !!this.prize, lost = giant.escaped, grab = giant.update(dt, A ? { x: A.mind.x, z: A.mind.z, h: A.mind.h, length: A.mind.length, drift: drift(L), wanted: true, hidden: A.mind.mood === 'grope' } : { x: me.x, z: me.z, h, length: L, drift: drift(L), wanted: prey && !stalked && !this.prize, hidden, vx: diver.vx, vz: diver.vz }), ground = sea.terrain.height(giant.x, giant.z), tall = giant.hunting ? 0 : Math.max(this.above(giant.x, giant.z, 20), this.above(giant.x + giant.vx * 1.5, giant.z + giant.vz * 1.5, 20)), y = ground + giant.h + (this.lifted = damp(this.lifted, Math.max(0, tall - giant.h), 1.8, dt)); /* it rises over whatever stands tall in good time */ if (giant.mood === 'spread' || giant.mood === 'grab') { const { lock } = giant; this.shade.lay(sea.terrain, lock.x, lock.z, giant.grasp, 0.3 + L * 0.015, 0xff5a3c, busy || !playing ? 0 : 0.85, 0.9); } else this.shade.hide();
    this.upright(this.big, 0, giant.x, y, giant.z, giant.length, giant.sway.yaw, giant.sway.tilt + 0.03 + 0.02 * Math.sin(this.time * 0.4), this.time * 1.1, 0.8, giant.sway.act); near.push({ id: 'endocerid', x: giant.x, y: y + giant.length * 0.2, z: giant.z, length: giant.length * 0.35 });
    const over = far < L + 14; if (playing && far < L * 5 + 60 && (over || this.onScreen(this.probe.set(giant.x, y + giant.length * 0.15, giant.z)))) { journal.learn('endocerid', 1); if ((!giant.hunting || busy) && this.once('giant')) hud.tip(`${over ? 'Something big hangs right above you: an' : 'An'} endocerid, a giant relative of yours. ${sea.calm ? 'In a calm sea it leaves you alone.' : life.hunted ? 'It hunts in open water, and looks lower the hungrier it gets. Know where the next sea lily or rock is.' : 'You are too big for it now.'}`, 6); }
    if (A) {
      if (was === 'notice' && giant.mood === 'reach' && Math.random() < 0.5) { A.mind.mood = 'grope'; A.mind.timer = 7; } // it lets itself sink to the mud, out of reach
      if (grab) { this.prize = A; this.gulp = 3.4; this.aimed = null; giant.leave(); if (playing && alive && far < L * 5 + 60 && this.onScreen(this.probe.set(giant.x, y, giant.z))) { journal.learn('endocerid', 1); sea.sound.cue('eat'); if (this.once('kinTaken')) hud.tip('The giant has caught another <i>Treptoceras</i>. For a while it will not be hungry.', 5); } } else if (!giant.hunting) { if (was !== 'pass') this.aimed = null; giant.escaped = lost; }
    }
    if (this.prize) { const o = this.prize, k = clamp(this.gulp / 1.5, 0.05, 1), i = this.others.indexOf(o), m = o.mind; this.gulp -= dt; this.gripped(dt, m, giant.x, y - m.length * 0.3 * k - ground, giant.z); this.drawn(this.kin, i, m, ground + m.h, (o.phase += dt * 6), 1.5, k); if (this.gulp <= 0) { this.prize = null; this.join(o, me.yaw + Math.random() * 6.28, 7); } }
    if (was !== giant.mood && !busy) {
      if (giant.mood === 'notice') { journal.learn('endocerid', 1); sea.sound.cue('danger'); hud.tip(`The giant above has noticed you. Sink down beside a sea lily or a rock to hide, or be ready to jet away with ${key('Shift', 'Jet')}.`, 5); }
      if (giant.mood === 'reach') journal.learn('endocerid', 2); if (giant.mood === 'spread') { sea.sound.cue('danger'); hud.tip(`Its arms close on the red ring. Jet out of it with ${key('Shift', 'Jet')}!`, 2.5); } if (giant.mood === 'grab') sea.sound.step(2, 0.4);
      if (giant.escaped !== this.missed) { this.missed = giant.escaped; if (playing && alive) { hud.tip(hidden ? 'It has lost sight of you. It is rising again, to look for somebody else.' : 'You got away. It is rising again, to look for somebody else.', 4); if (giant.escaped >= 2) journal.learn('endocerid', 3); } }
    }
    if (grab && prey && !busy) this.seized(); if (!busy) warn(['reach', 'spread', 'grab'].includes(giant.mood) ? 1 : giant.mood === 'notice' ? 0.75 : 0, giant.x, giant.z);

    this.others.forEach((o, i) => {
      const m = o.mind, d = Math.hypot(m.x - me.x, m.z - me.z); if (alive && d > 90 + L * 9) this.join(o, me.yaw + (Math.random() - 0.5) * 2, 6);
      if (this.prize === o) return; this.angle(dt, m, { x: me.x, z: me.z, length: L, walk: 6, hidden: true, rolled: false, wanted: false, visit: 3 }, (x, z) => this.above(x, z, m.length)); o.phase += dt * 1.6;
      const mid = this.drawn(this.kin, i, m, sea.terrain.height(m.x, m.z) + m.h, o.phase); near.push({ id: 'treptoceras', x: m.x, y: mid - m.length * 0.4, z: m.z, length: m.length * 0.6 });
      if (playing && d < 40 + L * 2 && !hud.busy && out.level === 0 && !this.loot && this.onScreen(this.probe.set(m.x, mid, m.z)) && this.once('kin')) hud.tip('Another <i>Treptoceras</i>. So many of their shells lie together in one layer of rock that there must have been a lot of them here.', 6);
    });
    for (const g of this.herd.list) if (g.body.group.visible) near.push({ id: 'isotelus', x: g.body.position.x, y: g.body.position.y, z: g.body.position.z, length: g.length * 0.5 });
    community.near = near; const small = community.small; small.puff = sea.silt.puff; small.update(dt, { x: me.x, z: me.z, yaw: me.yaw, length: L, speed: me.speed, digging: false, above: h, body: diver.radius * 1.6 }, near.filter((n) => n.id === 'megalograptus'), alive, (x, Y, z) => playing && this.onScreen(this.probe.set(x, Y, z))); if (playing) this.met(small.news);
    if (sea.calm && playing) this.linger(dt, near, me.x, me.z); return out;
  }

  /** Caught near the bottom by the sea scorpion. */
  private struck(s: Stalker): void {
    const { life, sea, diver } = this, result = life.bite(); if (result === 'safe') return; sea.sound.cue('crack'); sea.journal.learn('megalograptus', 2); this.drop(); this.hit(); s.mind.feed(result === 'hurt' ? 5.5 : 14);
    if (result === 'hurt') { diver.vy = thrust(life.length) * 0.7; diver.jetted = 0; sea.hud.tip('Its spines cracked your shell. A chamber is leaking, so you float badly until it mends. Another bite before then would kill you.', 8); }
    else { this.taker = 'megalograptus'; this.over('Eaten by Megalograptus', `<p>It caught you near the bottom twice before your shell had mended.</p><p>Droppings of a close relative hold pieces of trilobites and of its own kind. That it also took nautiloids is our guess.</p>${this.fossilDung}`); } this.onSave();
  }
  /** Caught in open water by the giant. */
  private seized(): void {
    const { life, sea, diver, giant } = this, result = life.bite(); if (result === 'safe') return; sea.sound.cue('crack'); sea.journal.learn('endocerid', 2); this.drop(); this.hit(); giant.leave(result === 'hurt' ? 12 : 40); this.missed = giant.escaped;
    if (result === 'hurt') { diver.vy = -thrust(life.length) * 0.4; sea.hud.tip(`It cracked your shell, and a chamber is leaking. Hide beside a sea lily or a rock until it has mended.`, 8); }
    else { this.taker = 'endocerid'; this.over('Eaten by an endocerid', '<p>Its arms closed on you twice before your shell had mended.</p><p>Shells like this are the largest known from this time. One broken piece found elsewhere is 3 m long. What they ate is not known, so this hunt is our guess.</p><p class="proof"><b class="guess">Our guess</b><a href="https://doi.org/10.1038/s41598-025-13940-1" target="_blank" rel="noopener">Size: Scientific Reports, 2025</a></p>'); } this.onSave();
  }
  private over(title: string, html: string): void { this.after(() => { if (!this.life.alive) this.card(title, html, this.life.stage ? 'Start again from your last chamber' : 'Start again'); }, 2.4); }
  /** In the last storm the surge pulls the shell down and rolls it over the bottom. */
  private fallen = 0;
  swept(dt: number, x: number, z: number, speed: number, time: number): void { if (time < 0.1) this.fallen = this.diver.tilt; const d = this.diver, y = this.sea.terrain.height(d.x, d.z) + this.life.length * 0.1; d.x += x * speed * dt; d.z += z * speed * dt; d.y = damp(d.y, y, 1.4, dt); d.vx = d.vy = d.vz = 0; d.tilt = this.fallen = damp(this.fallen, 1.52, 0.9, dt) /* the shell keeps righting itself, but the mud wins */; d.yaw += Math.sin(time * 2.3) * 1.6 * dt; }
  private carried(dt: number): void {
    const { diver: d, giant: g, life } = this, k = 1 - Math.exp(-5 * dt); if (this.taker === 'endocerid') this.caught.set(g.x, this.sea.terrain.height(g.x, g.z) + g.h - life.length * 1.1, g.z); else { const b = this.scorpions[0].body, r = b.size * 5.4; this.caught.set(b.position.x + Math.sin(b.yaw) * r, b.position.y, b.position.z + Math.cos(b.yaw) * r); }
    d.x = lerp(d.x, this.caught.x, k); d.y = lerp(d.y, this.caught.y, k); d.z = lerp(d.z, this.caught.z, k); d.vx = d.vy = d.vz = 0; d.tilt = damp(d.tilt, 0.9, 2, dt); d.mode = 'hang';
  }

  protected weather(p: Phase): void {
    const { hud, sound, calm } = this.sea;
    if (p === 'warning') { sound.cue('danger'); hud.tip(`The light is going and the sea lilies are leaning over. A storm is coming. Hold ${key('Space', 'Rise')} and get up off the bottom.`, 9); }
    if (p === 'surge') hud.tip(`The surge! It runs along the bottom. ${calm ? 'It cannot hurt you in a calm sea.' : `Stay high with ${key('Space', 'Rise')} until it passes.`}`, 6);
    if (p === 'clearing') { this.burrows.bare({ x: this.diver.x, z: this.diver.z, length: this.life.length }, 5); hud.tip('The water is clearing. The storm has washed worms out of the mud below you.', 8); }
  }

  private show(threat: number, angle: number, under: ReturnType<TreptocerasLife['below']>): void {
    const { life, diver: d, sea } = this, { hud, controls } = sea, L = life.length;
    hud.text('stage', `${life.now.name}, ${L < 10 ? L.toFixed(1) : Math.round(L)} cm`); hud.bar('growth', life.full); hud.flag('moult', 'show', true);
    hud.text('state', life.wound > 0 ? `Shell leaking: ${Math.ceil(life.wound * life.woundTime)} s${this.covered > 0 ? ', hidden' : ''}` : this.covered > 0 && threat > 0 ? 'Hidden' : this.meal ? 'Feeding' : sea.community.storm.push > 0.3 && d.height < L + 10 ? 'Dragged by the surge' : this.filling > 0.02 ? `New chamber draining: ${Math.ceil(this.filling * FILL)} s` : life.adult ? life.task : `Food ${life.food} of ${life.now.food}`); hud.flag('state', 'bad', life.wound > 0); hud.flag('state', 'good', !!this.meal);
    hud.bar('stamina', d.breath); hud.flag('effort', 'show', d.breath < 0.98); this.compass(angle, life.alive ? threat : 0); if (!controls.enabled) return;
    if (this.meal) hud.tip(''); else if (life.eaten === 0) hud.tip(under?.sure && !under.shut ? `<i>${under.name}</i> is right below you. Press ${key('F', 'Drop')}.` : `Drift over the worm on the mud. When the ring turns amber, press ${key('F', 'Drop')} to fall on it.`); else if (threat > 0) hud.tip(this.advice()); else { const cue = this.cue(under); hud.tip(cue || this.lesson.update(this.step, life.stage, life.wound > 0), cue && (this.loot || (under?.sure && !under.shut)) ? 0.25 : 0); /* the moment to act comes before news about the neighbours */ } hud.update(this.step);
  }
}
