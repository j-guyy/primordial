import * as THREE from 'three/webgpu';
import { clamp, damp, wrapAngle } from '../core/noise.ts';
import { herefordshireFlock } from '../creature/herefordshire.ts';
import type { Flock } from '../creature/kit.ts';
import { Swimmer, type Fins } from '../creature/swimmer.ts';
import { LEGACIES } from '../data/legacies.ts';
import { note } from '../ui/guide.ts';
import { $ } from '../ui/hud.ts';
import type { Body } from '../world/apart.ts';
import { swimmer } from '../world/bodies.ts';
import type { Dweller } from '../world/dwellers.ts';
import { GOLD, type ReefCompany } from '../world/herefordshire.ts';
import { Balls } from '../world/radiolarians.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import { CARIMERSA_STAGES, Clouds, Coast, Cracking, Jetter, Lashes, SHELL } from './lashes.ts';
import type { Mark } from './legacy.ts';
import { Life, type Saved } from './life.ts';

import { FULL as BASKET, Sinking } from './sinking.ts';
import { REEF, START } from './stir.ts';

/** Millimetres. Its flat limbs say that it swam; how fast it went is our guess. */
const GROWN = 30, FINS: Fins = { cruise: 66, dash: 116, turn: 3, climb: 36, keel: 6, ceiling: 112, dashTime: 1.6, rest: 5, bulk: { front: 15, back: 13, wide: 6.5, tall: 4 } };
/** The sea spider that hunts it while it is small. */ const SPIDER = [7.4, 11.5, 11.5, 11.5];
const SHRIMPS = ['nymphatelina', 'pauline2'], SHELLS = ['offacolus', 'platyceras'], FOOD = ['Radiolarians', 'Seed shrimp', 'Shells'], GUESS = '<p class="proof"><b class="guess">Our guess</b></p>';

/** One life as Carimersa, a hunter in the dark that its own strokes give away. It glides, feels its way, and strikes. */
export class CarimersaLife extends Chapter<ReefCompany> {
  readonly id = 'carimersa'; readonly buttons = { swim: 'Rise', dig: 'Sink', action: 'Feel', dash: 'Hurry' }; readonly keys = 'Space rise, E sink, Shift hurry, F feel and strike, L lamp';
  readonly life: Life; readonly player: Swimmer; override readonly roam = { near: 20, far: 160, edge: REEF }; readonly coast = new Coast(); readonly clouds: Clouds; readonly lashes = new Lashes<Dweller>(); readonly crack = new Cracking<Dweller>(); readonly jetter = new Jetter();
  /** How brightly it shines just now. */ light = 0; last: Sinking | null = null;
  private art: Flock; private shell: Flock; private crowd: Flock | null = null; private balls: Balls; private clock = 0; private pressed = false; private bite = 0; private shut = 0; private eating = 0; private still = 0; private safe = false; private done: boolean; private finish = -1; private pause = 4; private wide = 1; private laid = -1; private ticks = 0; private wave = 0; private bay = 0; private gliding = false; private alarm = 0; private quarryAt = 0; private last_: Dweller | null = null;
  constructor(sea: Sea<ReefCompany>, saved: Partial<Saved> | null) {
    super(sea); const C = sea.community; this.life = new Life(saved, CARIMERSA_STAGES); this.done = this.life.adult; this.player = new Swimmer(FINS, sea.terrain, sea.solids); this.clouds = new Clouds(C.over, REEF);
    this.art = herefordshireFlock('carimersa', 1, C.low ? 1.1 : 1.8); this.art.room = 0.2; this.art.exact.add(0); this.shell = herefordshireFlock('nautiloid', 1, C.low ? 0.6 : 1.1); this.shell.room = 0.3; this.balls = new Balls(130); this.root.add(this.art.mesh, this.shell.mesh, this.balls.mesh); this.begin(true);
  }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow((this.life.length / 6.4) * 0.8, 0.84) * this.wide, steps: 0, weight: 0, digging: 0, swimming: clamp(p.speed / 50) * (this.gliding ? 0.25 : 1) }; }
  /** Its light warns them from afar. In the dark only its bow wave does, close by. */
  get dangers() { const p = this.player, L = this.life.length; return [this.threat(p.position, p.speed + 2, this.lashes.strike > 0 ? L * 0.3 : L * 0.28 + 1 + Math.min(1, this.light) * (22 + L * 1.5))]; }
  *outlines(): Generator<Body> {
    const h = this.crack.held ?? this.lashes.pulling; if (this.life.alive) yield swimmer(this.player, { player: true, ...(h ? { touches: [h] } : {}) });
    const j = this.jetter; if (this.hunts()) yield { at: j, x: j.x, y: j.y, z: j.z, yaw: j.yaw, pitch: j.pitch, front: SHELL * 0.5, back: SHELL * 0.5, wide: 7, tall: 7, rooted: true, touches: [this.player.position] };
  }
  /** Whether the dark shell is about at this size. */
  private hunts(): boolean { return this.life.stage >= 2; }
  /** The company forgets this animal again when another one is played. */
  override leave(): void { super.leave(); const C = this.sea.community; C.paulines = false; C.guests = () => []; C.hush.clear(); this.drop(); }

  begin(first = false): void {
    const { life, player, sea } = this, C = sea.community; life.restart(); if (!life.stage) life.grace = Math.max(life.grace, 9); this.light = this.shut = this.eating = 0; this.finish = this.laid = -1; this.drop(); this.lashes.stop(); player.size = life.now.length / GROWN; C.eats = -1; C.paulines = true;
    const at = first ? START : player.position, spot = first ? START : this.quiet(at); sea.terrain.follow(spot.x, spot.z); player.place(spot.x, spot.z, Math.atan2(-spot.x, -spot.z), 8 + life.now.length * 0.6); this.coast.speed = 0; C.hunter.length = SPIDER[life.stage]; C.gather(spot.x, spot.z, this.roam.near, this.roam.far, this.roam.edge); C.me = null; this.clouds.gather(player.position); this.post(); this.last?.restart(player.position); this.face(this.forage() ?? { x: 0, z: 0 }); this.closeCard();
  }
  /** Open mud near by, clear of the corals. */
  private quiet(p: { x: number; z: number }): { x: number; z: number } { const R = this.sea.community.reef; for (let r = 0; r < 260; r += 12) for (let k = 0; k < 14; k++) { const a = k * 0.449 + r, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; if (Math.hypot(x, z) < REEF * 0.85 && R.colonies.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + 14 + this.life.now.length * 0.5)) return { x, z }; } return START; }
  /** Puts the dark shell down far off. */
  private post(): void { const p = this.player.position, a = Math.random() * 6.283, x = p.x + Math.cos(a) * 185, z = p.z + Math.sin(a) * 185; this.shell.moved(0); this.jetter.place(x, this.sea.community.over(x, z) + 34, z); }
  private *prey(): Generator<Dweller> { const kinds = this.life.stage === 1 ? SHRIMPS : this.life.stage === 2 ? SHELLS : []; for (const t of this.sea.community.small.list) if (t.gone <= 0 && !t.held && kinds.includes(t.id)) yield t; }
  /** Keeps to one of them, or the arrow would swing about between two that are equally far. */
  override forage(): Spot | null {
    const p = this.player.position, s = this.life.stage; if (s === 0) { const c = this.clouds.nearest(p); if (!c) return null; const m = Math.hypot(c.x - p.x, c.z - p.z) < 17 ? this.clouds.first(c, { x: p.x, y: p.y, z: p.z, yaw: this.player.yaw }) ?? c : c; return { x: m.x, y: m.y, z: m.z }; } if (s > 2 || this.crack.held) return null;
    let best: Dweller | null = null, d = 1e9; for (const t of this.prey()) { const k = Math.hypot(t.x - p.x, (t.y - p.y) * 1.5, t.z - p.z) * (t === this.last_ ? 0.7 : 1) + (t.fear > 0 ? 30 : 0); if (k < d) { d = k; best = t; } } this.last_ = best; return best && { x: best.x, y: best.y, z: best.z };
  }

  update(dt: number): void {
    const { life, player, sea } = this, { controls, community: C } = sea, p = player.position, playing = controls.enabled, able = playing && life.alive, L = life.length; if (playing) life.update(dt); this.clock += dt; this.bite = Math.max(0, this.bite - dt * 4); this.shut = Math.max(0, this.shut - dt); this.wave = Math.max(0, this.wave - dt * 2.4); this.alarm = Math.max(0, this.alarm - dt); player.size = L / GROWN; this.goal = FOOD[Math.min(2, life.stage)]; this.roam.far = 128 + 32 * this.view.scale; C.eats = -1; C.paulines = true; C.guests = () => this.locals(); C.grow(SPIDER[life.stage]);
    const quick = FINS.cruise * Math.sqrt(player.size); let stroke = 0;
    if (this.laid >= 0) { p.y = Math.max(p.y - dt * 9, sea.terrain.height(p.x, p.z) + L * 0.16); player.speed *= Math.exp(-3 * dt); player.velocity.multiplyScalar(Math.exp(-3 * dt)); this.gliding = false; }
    else if (life.alive) {
      const i = playing ? controls.read() : { x: 0, z: 0, swim: false, dig: false }, up = (i.swim ? 1 : 0) - (i.dig ? 1 : 0), on = Math.hypot(i.x, i.z) > 0.12, t = this.lashes.pulling;
      if (t) { // a strike carries it straight at what it touched
        const x = t.x - p.x, z = t.z - p.z, d = Math.max(0.1, Math.hypot(x, z)), v = Math.min(Lashes.pace(L), d * 9 + 12); player.yaw += wrapAngle(Math.atan2(x, z) - player.yaw) * Math.min(1, dt * 14); player.speed = v; player.pace = v / quick; player.update(dt, { x: x / d, z: z / d, up: 0, dash: false }, sea.near); p.y = damp(p.y, Math.max(t.y, sea.terrain.height(p.x, p.z) + FINS.keel * player.size * 0.6), 11, dt); this.coast.speed = Math.min(player.speed, quick * 0.7); this.gliding = false; stroke = 0.45;
      } else {
        const g = this.coast.update(dt, on, player.yaw, controls.yaw, player.speed); this.gliding = !on && this.coast.speed > 5; if (g) { const v = Math.max(0.01, g.speed); player.pace = v / quick; if (v > 2) player.speed = v; player.update(dt, { x: v > 2 ? g.x : 0, z: v > 2 ? g.z : 0, up: up / Math.max(0.35, player.pace), dash: false }, sea.near); if (player.blocked > 0.25) this.coast.speed = Math.min(this.coast.speed, player.speed); player.pace = 1; }
        else { player.pace = 1; player.update(dt, { x: i.x, z: i.z, up, dash: controls.dash }, sea.near); const v = player.velocity; stroke = clamp((Math.hypot(v.x, v.y * 0.6, v.z) / quick - 0.1) * 1.15) * (player.dashing ? 1.4 : 1); }
      }
    } else p.y = Math.max(p.y - dt * 6, sea.terrain.height(p.x, p.z) + L * 0.16);
    this.light = damp(this.light, life.alive && this.laid < 0 ? stroke : 0, stroke > this.light ? 7 : 6.5, dt);
    if (this.light > 0.05) { C.stir.add(p.x, p.y, p.z, this.light * 0.85, 9 + L * 0.95, 'player'); C.trail(dt, { x: p.x - Math.sin(player.yaw) * L * 0.3, y: p.y, z: p.z - Math.cos(player.yaw) * L * 0.3 }, L * 0.3, 90 * this.light, 0, 1, 0.25 + L * 0.024, 2.8); }
    this.still = this.light < 0.08 ? this.still + dt : 0; this.safe = life.stage === 0 ? C.sheltered(p) > 1.5 : life.adult ? false : C.wedged(p, 4 + L * 0.55);
    C.dim = this.laid >= 0 ? (1 + 1.3 * clamp(this.laid / 0.7)) * clamp((1 - this.laid) / 0.28) : this.still > 0.3 ? 0.8 : 1; const spider = life.stage < 2;
    C.me = { x: p.x, y: p.y, z: p.z, length: L, safe: this.safe, open: spider && able && !sea.calm && life.grace <= 0 };
    this.hushing(); if (able) { this.act(dt); if (life.stage === 0) this.sieve(dt); if (life.grow()) this.bigger(); } else if (this.crack.held && !life.alive) this.drop(); this.chapter5(dt, able); if (spider) this.spider(dt, able); else this.shellHunt(dt, able); this.draw(dt); this.show(dt, playing);
    if (this.finish > 0 && (this.finish -= dt) <= 0 && life.alive) { this.pause = 1.2; this.card('Fully grown', `<p>You have reached 30 millimetres, about the length of the only fossil of <i>Carimersa</i>.</p><p>${LEGACIES.carimersa.about}</p>${GUESS}`, LEGACIES.carimersa.button); }
  }
  private *locals() { const j = this.jetter; if (this.hunts() && Math.hypot(j.x - this.player.position.x, j.z - this.player.position.z) < 130) yield { id: 'nautiloid', x: j.x, y: j.y, z: j.z, length: 60 }; }

  /** Whoever sees its light goes dark, darts aside and keeps still. */
  private hushing(): void { const C = this.sea.community, p = this.player.position, r = 50 + this.life.length * 3; if (this.life.stage !== 1) return; let n = 0; for (const t of C.small.list) if (SHRIMPS.includes(t.id) && t.gone <= 0 && t.fear > 1 && !C.hush.has(t) && Math.hypot(t.x - p.x, t.z - p.z) < r) { C.hush.set(t, 3.2); n++; } if (n && this.once('hush')) this.sea.hud.tip('They saw your light and went dark. Take a stroke from further off, let go, and glide in without a light.', 6); }

  /** One key: feel, strike at what sparks, and crack what is held. */
  private act(dt: number): void {
    const { sea, player, life } = this, C = sea.community, p = player.position, L = life.length, me = { x: p.x, y: p.y, z: p.z, yaw: player.yaw, length: L }, down = sea.controls.holding('KeyF', 'moult'), hit = down && !this.pressed; this.pressed = down; this.crack.update(dt);
    const held = this.crack.held; if (held) {
      this.eating = Math.max(0, this.eating - dt); if (hit && life.stage === 2) { const n = this.crack.press(); if (n) this.cracked(n === 'open'); }
      // A seed shrimp takes only a moment.
      else if (life.stage !== 2 && this.eating <= 0) { this.crack.drop(); C.small.take(held); C.trail(1, p, L * 0.3, 16, GOLD, 1.1, 0.5, 1.2); this.ate(); }
    } else if (hit) {
      const pull = this.lashes.left > 0; const r = this.lashes.press(me, this.prey()); if (r) { this.wave = 1; sea.sound.step(0.7, 2.2); for (let i = 0; i < (C.low ? 5 : 9); i++) { const a = player.yaw + (Math.random() - 0.5) * 2, d = Lashes.reach(L) * (0.4 + 0.6 * Math.random()); C.sparks.add(p.x + Math.sin(a) * d, p.y + (Math.random() - 0.5) * L * 0.5, p.z + Math.cos(a) * d, 0, 0, 0, 0.3 + L * 0.01, 0, 0.45, 0.6); }
        if (r.kind === 'touched') { const t = r.t!; this.mark(t, 1); sea.sound.cue('find'); if (this.once('touch' + life.stage)) sea.hud.tip(`Your feelers touched something. Press ${key('F', 'Strike')} again, now, to strike at it.`, 3); } else if (life.stage === 0 || life.adult) { if (this.once('empty' + life.stage)) sea.hud.tip('Your feelers touch nothing but water.', 2.5); } }
      else if (pull && this.lashes.strike > 0) sea.sound.step(1.6, 1.2);
    }
    const f = this.lashes.found; if (f && (this.quarryAt -= dt) <= 0) { this.quarryAt = 0.12; this.mark(f, 0.35); }
    const s = this.lashes.update(dt, me, (t) => t.gone <= 0 && !t.held); if (!s) return; const t = s.t;
    if (s.kind === 'caught' && t) { t.held = true; this.crack.take(t, t.id === 'platyceras' ? 5 : 3); this.eating = 0.9; this.bite = 1; this.coast.speed *= 0.6; sea.sound.cue('eat'); sea.journal.learn(t.id === 'pauline2' ? 'pauline' : t.id, 1); if (life.stage === 2 && this.once('shell')) sea.hud.tip(`You hold it between your toothed limbs. Every press of ${key('F', 'Crack')} cracks the shell, and every crack shines and carries far. You can take it somewhere else first.`, 9); }
    else if (s.kind === 'dodged' && t) { this.dodge(t); if (this.once('dodge')) sea.hud.tip('It had seen you coming, and jumped aside. Wait until it has calmed down, and come in dark.', 5); }
    else if (this.once('short')) sea.hud.tip('Your strike fell short.', 2);
  }
  /** Sparks on what the feelers touched. */
  private mark(t: Dweller, much: number): void { const C = this.sea.community; C.trail(1, t, t.length * 0.5 + 1, 14 * much, GOLD, 1.2, 0.45 + this.life.length * 0.014, 0.8); C.stir.add(t.x, t.y, t.z, 0.4 * much + 0.1, 5 + t.length * 0.6, t, GOLD); }
  /** An alarmed seed shrimp is somewhere else already. A Pauline leaves a flash behind. */
  private dodge(t: Dweller): void { const C = this.sea.community, p = this.player.position; t.fear = 1.5; t.goal = Math.atan2(t.x - p.x, t.z - p.z) + (Math.random() < 0.5 ? 1.2 : -1.2); t.timer = 0; t.speed = 60; C.hush.set(t, 3.6); if (t.id === 'pauline2') { C.puff({ x: t.x, y: t.y, z: t.z }, t.length); this.sea.journal.learn('pauline', 2); if (this.once('puff')) this.sea.hud.tip('<i>Pauline</i> left you a flash and slipped away in the dark. Feel for it beside the light, not in it.', 6); } }
  private cracked(open: boolean): void {
    const { sea, player, life } = this, C = sea.community, p = player.position, t = this.crack.held!; this.bite = 1; const quiet = this.safe; C.stir.add(p.x, p.y - 2, p.z, 1.5, 20 + life.length * 0.6, 'player'); C.trail(1, p, life.length * 0.3, open ? 34 : 18, open ? GOLD : 0, 1.2, 0.6, 1.4); sea.sound.cue('crack'); this.jetter.hear(quiet ? 0.05 : 0.27); if (quiet && this.once('quiet')) sea.hud.tip('Between the corals nobody hears it. This is a good place to eat.', 5);
    if (!open) return; this.crack.drop(); const worth = t.id === 'platyceras' ? 2 : 1; C.small.take(t); this.ate(worth); if (this.once('open')) sea.hud.tip(worth > 1 ? 'A snail takes five cracks, and is worth two meals.' : 'It is open. Snails take longer to crack, but fill you twice as much.', 5);
  }
  private drop(): void { const t = this.crack.drop(); if (t) { t.held = false; t.fear = 1.2; } }
  /** Radiolarians that drift in between its limbs while it glides. */
  private sieve(dt: number): void {
    const { sea, player, life } = this, C = sea.community, p = player.position, got = this.clouds.update(dt, { x: p.x, y: p.y, z: p.z, yaw: player.yaw, length: life.length, speed: player.speed }, this.light); if (!got.length) { const c = this.clouds.nearest(p); if (this.light > 0.4 && c && Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) < 11 && this.clock > 5 && this.once('push')) sea.hud.tip(`Your strokes push them away. Take one good stroke, then ${touch ? 'let go of the stick' : 'let go of <b>W</b>'} and glide through them.`, 6); return; }
    for (const m of got) { C.trail(1, m, 1.4, 5, GOLD, 1.1, 0.4, 0.9); this.ate(); } if (this.once('sieved')) sea.hud.tip('They catch between your limbs. The dark glide is how you hunt: look around to steer it.', 6);
  }
  private ate(worth = 1): void { const { life, sea } = this; life.eat(worth); this.bite = 1; sea.sound.cue('eat'); sea.journal.learn(this.id, 1); if (life.eaten > 16) sea.journal.learn(this.id, 2); this.onSave(); }
  private bigger(): void {
    const { life, sea } = this; sea.sound.cue('find'); life.grace = Math.max(life.grace, 8); this.lashes.stop(); sea.hud.toast(`<b>${life.now.name}</b> You are now ${life.now.length} mm long.`, 5); this.onSave();
    if (life.stage === 1) this.after(() => sea.hud.tip(`Seed shrimps are your prey now. They go dark when they see your light. Glide up in the dark, feel for them with ${key('F', this.buttons.action)}, and strike at what sparks.`, 10), 2.5);
    if (life.stage === 2) { this.post(); this.after(() => sea.hud.tip(`You are too big for the sea spider. Now you can crack shells. Feel for them over the mud with ${key('F', this.buttons.action)}. But something long and dark listens for the cracks.`, 10), 2.5); }
    if (life.adult && !this.done) { this.done = true; sea.journal.learn(this.id, 3); this.finish = 5; this.jetter.off = 60; }
  }

  /** The last chapter: a cloud of lights sinks through the dark, and it glides down with them. */
  private chapter5(dt: number, able: boolean): void {
    const { life, sea, player } = this, C = sea.community, p = player.position; if (life.adult && !life.legacy && !this.last && able && this.finish <= 0 && !document.body.classList.contains('card') && (this.pause -= dt) <= 0) { this.last = new Sinking(p, C.over, 3, Math.random); this.drop(); sea.sound.cue('find'); sea.hud.toast(`<b>Your last chapter</b> ${LEGACIES.carimersa.button}`, 5); }
    const G = this.last, T = LEGACIES.carimersa.news; this.wide = damp(this.wide, G && !life.legacy ? 1.35 : 1, 0.8, dt); if (!G) return; if (!this.crowd) { this.crowd = herefordshireFlock('carimersa', G.kin.length, C.low ? 0.6 : 1); this.crowd.room = 0.3; this.root.add(this.crowd.mesh); }
    if (!document.body.classList.contains('card') && this.laid < 0) G.update(dt, { x: p.x, y: p.y, z: p.z, yaw: player.yaw, length: life.length, speed: player.speed }, this.light, sea.calm);
    for (const n of G.news.splice(0)) {
      if (n === 'got') { sea.sound.cue('eat'); this.bite = 0.6; C.trail(1, p, life.length * 0.35, 16, GOLD, 1.1, 0.6, 1.2); continue; } if (n === 'there' || n === 'clear') sea.sound.cue('find');
      if (n === 'shape') { sea.sound.cue('danger'); const a = player.yaw + (Math.random() < 0.5 ? 1.3 : -1.3), from = { x: p.x + Math.sin(a) * 118, y: p.y + 4, z: p.z + Math.cos(a) * 118 }; this.shell.moved(0); this.jetter.strike(from, p); } if (n === 'spilled') sea.sound.cue('crack');
      if (T[n] && (n !== 'wave' || G.wave > 1)) sea.hud.tip(T[n], n === 'shape' ? 2.6 : 3.4); if (n === 'done') { sea.sound.cue('split'); life.legacy = 1; this.onSave(); this.after(() => { if (life.alive) this.answered(); }, 3.4); }
    }
    for (const l of G.lights) if (G.out(l)) { C.stir.add(l.x, l.y, l.z, 0.85, 15, l, GOLD); C.trail(dt, { x: l.x, y: l.y + 2, z: l.z }, 1.6, 15, GOLD, 1.1, 0.75, 2.6); }
    G.kin.forEach((k, i) => { if (this.laid >= 0) { k.speed = 0; k.y = Math.max(k.y - 8 * dt, sea.terrain.height(k.x, k.z) + 5); } const L = 25 + i * 2, beat = 0.5 + 0.5 * Math.sin(this.clock * 0.9 + k.seed); this.crowd!.set(i, k, L, k.yaw, -k.pitch, this.clock * (1.4 + beat * 2.4) + i, 0.15 + 0.6 * beat * clamp(k.speed / 24), 0, 0, 0); if (k.speed > 6 && beat > 0.4) { C.trail(dt, k, 7, 22 * beat, 0, 0.9, 0.7, 2.2); C.stir.add(k.x, k.y, k.z, 0.4 * beat, 24, k); } });
  }
  private answered(): void { const T = LEGACIES.carimersa; this.grown(`<p><b>${T.title}</b></p>${T.done}<ul>${T.proof.map(note).join('')}</ul>`, 'Keep swimming'); }
  override get errand(): Mark | null {
    if (!this.life.alive || this.life.legacy) return null; if (this.last) { const p = this.player.position, m = this.last.mark({ x: p.x, y: p.y, z: p.z, yaw: this.player.yaw }); return m as Mark | null; }
    if (this.crack.held && this.life.stage === 2 && !this.safe) { const g = this.sea.community.gap(this.player.position); return g && Math.hypot(g.x - this.player.position.x, g.z - this.player.position.z) < 170 ? ({ ...g, label: 'A gap to hide in' } as Mark) : null; } return null;
  }
  override lie(part: number): void { this.laid = part < 0 ? -1 : part; if (part < 0) this.life.grace = 8; }

  /** While it is small, the sea spider comes for the light of its strokes. */
  private spider(dt: number, able: boolean): void {
    const { sea, player } = this, C = sea.community, h = C.hunter, p = player.position, { hud, sound, journal } = sea, name = '<i>Haliestes</i>', way = Math.atan2(h.x - p.x, h.z - p.z), seen = this.onScreen(new THREE.Vector3(h.x, h.y, h.z)), off = touch ? 'Let go of the stick' : 'Let go of the keys';
    for (const n of C.news.splice(0)) {
      if (n === 'caught' && seen) { journal.learn('haliestes', 1); journal.learn('haliestes', 2); } if (!able) continue;
      if (n === 'seen') { sound.cue('danger'); journal.learn('haliestes', 1); if (this.once('seen')) hud.tip(`A sea spider wakes, and its legs glow red. It comes for the light of your strokes. ${off} and glide away in the dark.`, 6); else if (h.wakes < 5) hud.tip(`${name} has seen your light. Glide away in the dark.`, 3.5); }
      if (n === 'bite') this.struck('spider', h); if (n === 'blocked') hud.tip('It cannot reach you in here. Stay dark until it leaves.', 4); if (n === 'miss' && this.once('miss')) hud.tip('It struck where your light was, and missed.', 4); if (n === 'lost') { journal.learn('haliestes', 2); if (this.once('lost')) hud.tip(`${name} has lost you, and turns to the light of others.`, 5); }
    }
    const d = Math.hypot(h.x - p.x, h.y - p.y, h.z - p.z); if (h.glow > 0.3 && d < 150 && (this.ticks -= dt) <= 0) { this.ticks = h.mood === 'aim' ? 0.07 : h.after ? 0.17 : 0.4; const o = way - (sea.controls.yaw + Math.PI); sound.step((h.after ? 1.5 : 0.6) * (1 - d / 160), h.mood === 'aim' ? 2.3 : 1.1, -Math.sin(o)); }
    this.compass(way, able ? h.level * (this.safe ? 0.6 : 1) : 0);
  }
  /** Later a long, dark shell does. It has no light of its own but its eyes. */
  private shellHunt(dt: number, able: boolean): void {
    const { life, sea, player } = this, C = sea.community, j = this.jetter, p = player.position, { hud, sound, journal } = sea, way = Math.atan2(j.x - p.x, j.z - p.z), last = this.last && !life.legacy; C.news.length = 0;
    const open = able && !sea.calm && (last ? this.last!.part === 'shape' : !life.adult && life.grace <= 0), told = j.update(dt, { x: p.x, y: p.y, z: p.z, length: life.length, open, safe: this.safe, lit: this.light }, C.over, C.clearTo, (q, reach) => C.small.quarry(['nymphatelina', 'tanazios', 'kenostrychus', 'aquilonifer', 'pauline2'], q, reach));
    if (Math.hypot(j.x - p.x, j.z - p.z) > 330 && !j.after) this.post(); const seen = this.onScreen(new THREE.Vector3(j.x, j.y, j.z)); if (seen && Math.hypot(j.x - p.x, j.z - p.z) < 130) journal.learn('nautiloid', 1);
    if (told === 'caught') { const t = C.small.quarry(['nymphatelina', 'tanazios', 'kenostrychus', 'aquilonifer', 'pauline2'], j.tip, 26); if (t) { t.held = true; this.meal = { t, left: 4.6 }; if (seen) { journal.learn('nautiloid', 2); if (this.once('others')) hud.tip('The dark shell has caught somebody else.', 4); } } }
    if (this.meal) { const m = this.meal; m.left -= dt; if (m.left <= 0 || j.mood !== 'eat') { this.meal = null; C.small.take(m.t); } else C.small.hold(m.t, j.tip, clamp(m.left / 3, 0.15, 1), j.yaw + 1.5); }
    if (able && told === 'heard') { sound.cue('danger'); hud.tip(this.once('heard') ? 'Something heard you: a long, dark shell, coming to where the light was. Slip in between two corals, or be somewhere else.' : 'The dark shell has heard you.', this.told.has('heard2') ? 3 : 6); this.once('heard2'); }
    if (able && told === 'aim') { sound.cue('danger'); this.alarm = 1.4; if (this.once('aim') || last) hud.tip('Its eyes shine: it takes aim. It can only shoot straight ahead. Get out of its line!', 3); else hud.tip('It takes aim. Get out of its line!', 1.6); }
    if (told === 'hit') { if (last) { this.last!.spill(); this.hit(); C.trail(1, p, life.length, 40, GOLD, 1.1, 0.7, 1.6); } else this.struck('shell', j); }
    if (told === 'crash' || told === 'miss') { sound.cue(told === 'crash' ? 'crack' : 'find'); if (told === 'crash') C.trail(1, j.tip, 9, 40, 0, 1.2, 0.8, 1.6); if (!last && this.once(told)) hud.tip(told === 'crash' ? 'It ran straight into the coral. It will need a while.' : 'It shot past you. It needs a moment before it can do that again. Get away in the dark.', 5); journal.learn('nautiloid', 2); }
    if (told === 'lost') { journal.learn('nautiloid', 2); if (this.once('gone')) hud.tip('It could not find you in the dark, and gives up.', 4); } if (told === 'blocked') { journal.learn('nautiloid', 2); hud.tip('Its long shell does not fit in here. It turns away.', 4); }
    // The jet stirs up a line of light, and so do its eyes when it takes aim.
    if (j.mood === 'jet') { C.trail(dt, { x: j.x, y: j.y, z: j.z }, 9, 300, 0, 1.2, 1, 2.6); C.stir.add(j.x, j.y, j.z, 1.1, 40, j); if (Math.hypot(j.x - p.x, j.z - p.z) < 160) sound.rumble(0.4); this.bay = 0.4; } else if (this.bay > 0 && (this.bay -= dt) <= 0) sound.rumble(0);
    if (j.eyes > 0.2) { const t = j.tip, s = Math.sin(j.yaw), c = Math.cos(j.yaw); for (const q of [-1, 1]) if (Math.random() < dt * 40 * j.eyes) C.sparks.add(t.x - s * 3 + c * 6 * q, t.y, t.z - c * 3 - s * 6 * q, 0, 0, 0, 1.6 * j.eyes, 3, 1.3, 0.35); C.stir.add(t.x, t.y, t.z, 0.6 * j.eyes, 20, 'eyes', 3); if (j.mood === 'aim') { const f = clamp(1 - j.timer / Jetter.AIM); for (let i = 0; i < 3; i++) if (Math.random() < dt * 22) { const d = 8 + Math.random() * 130 * f, y = Math.tan(j.pitch) * d; C.sparks.add(t.x + s * d, t.y + y, t.z + c * d, 0, 0, 0, 0.6, 1, 0.9, 0.4); } } }
    const d = Math.hypot(j.x - p.x, j.z - p.z); this.compass(way, open && (j.mine || j.heard > 0.3) && d < 260 ? j.level * (this.safe ? 0.6 : 1) : 0);
  }
  private meal: { t: Dweller; left: number } | null = null;
  private struck(by: 'spider' | 'shell', from: { x: number; z: number }): void {
    const { life, sea, player } = this, C = sea.community, p = player.position; this.hit(); sea.sound.cue('crack'); this.shut = 1; this.drop(); this.lashes.stop(); if (by === 'spider') C.dismiss(); C.trail(1, p, life.length, 40, 1, 1, 0.6, 1.4); const a = Math.atan2(p.x - from.x, p.z - from.z); player.yaw = a; player.speed = this.coast.speed = 48 * Math.sqrt(player.size); const bite = life.bite(); if (bite === 'safe') return; sea.journal.learn(by === 'spider' ? 'haliestes' : 'nautiloid', 2);
    if (bite === 'hurt') sea.hud.tip(by === 'spider' ? 'Its claws had you, but you slipped out. A second time before that heals would be the end.' : 'Its arms had you, but you tore free. A second time before that heals would be the end.', 6);
    else { this.onSave(); this.after(() => { if (!life.alive) this.card(by === 'spider' ? 'Caught by Haliestes' : 'Caught by the dark shell', by === 'spider' ? `<p>It came to the light of your strokes, and its claws closed before you were dark again.</p><p>No meal of <i>Haliestes</i> is known. That it hunted, and that this water shone, are our guesses.</p>${GUESS}` : `<p>It heard you, took aim, and shot forward out of the dark.</p><p>Relatives of <i>Nautilus</i> are listed from this ash, but nobody has described them yet. Its size, its looks and the way it hunts are our guesses.</p>${GUESS}`, life.stage ? 'Start again from this size' : 'Start again'); }, 1.3); }
  }

  private draw(dt: number): void {
    const q = this.player, L = this.life.length, p = q.position, live = this.life.alive && this.laid < 0, C = this.sea.community, work = !live ? 0.02 : this.lashes.strike > 0 ? 1.5 : this.gliding ? 0.06 : 0.12 + 0.95 * clamp(q.speed / (FINS.cruise * Math.sqrt(q.size))) * Math.min(1, this.light * 1.6 + 0.15), bob = live ? Math.sin(this.clock * 1.3) * L * 0.012 : 0; this.phase += dt * (1.2 + work * 9 / Math.sqrt(Math.max(0.35, q.size * 1.6)));
    // The feelers sweep from side to side as it feels its way, and spread to seize.
    const swing = Math.sin((1 - this.wave) * 9) * this.wave; this.art.set(0, { x: p.x, y: p.y + bob, z: p.z }, L, q.yaw + swing * 0.14 + this.bite * 0.04 * Math.sin(this.clock * 40), -q.pitch * 0.7 + (live ? 0 : 0.1) - this.bite * 0.08, this.phase, work, clamp(this.lashes.strike > 0 ? -1.3 : swing * 1.5 + this.shut, -1.4, 1.4), clamp(q.turn * 0.07, -0.22, 0.22) + swing * 0.12, -clamp(q.turn * 0.22, -0.6, 0.6) + (live ? 0 : 0.5));
    const s = Math.sin(q.yaw), c = Math.cos(q.yaw), h = this.crack.held; if (h) C.small.hold(h, { x: p.x + s * L * 0.17, y: p.y - L * 0.14, z: p.z + c * L * 0.17 }, this.life.stage === 2 ? 0.95 : clamp(this.eating * 1.4, 0.2, 1), q.yaw + 1.2);
    const B = this.balls; B.begin(); if (this.life.stage === 0) for (const m of this.clouds.motes) if (m.here && Math.hypot(m.x - p.x, m.z - p.z) < 120) { B.put(m.x, m.y, m.z, 0.62 + 0.12 * Math.sin(m.seed), m.seed + this.clock * 0.4); if (Math.random() < dt * 0.55 * (C.low ? 0.5 : 1)) C.sparks.add(m.x, m.y, m.z, 0, 0.5, 0, 0.42, GOLD, 1, 1.3); }
    if (this.life.stage === 0) for (const k of this.clouds.list) if (k.left > 0 && Math.hypot(k.x - p.x, k.z - p.z) < 110) C.stir.add(k.x, k.y, k.z, 0.1 + 0.03 * k.left, 9, k, GOLD); const G = this.last; if (G && this.laid < 0) { for (const l of G.lights) if (G.out(l)) B.put(l.x, l.y, l.z, 1.7, l.seed + this.clock); }
    // What it has gathered stays between its limbs, and shines there.
    if (G) { const n = Math.min(15, Math.ceil((this.life.legacy ? BASKET : G.got) * 0.625)); for (let i = 0; i < n; i++) { const z = (0.17 - i * 0.02) * L, x = Math.sin(i * 2.4) * L * 0.055, y = -L * (0.085 + 0.03 * Math.sin(i * 1.7) ** 2); B.put(p.x + s * z + c * x, p.y + bob + y, p.z + c * z - s * x, L * 0.02, i); if (this.laid < 0.6 && Math.random() < dt * 1.6) C.sparks.add(p.x + s * z + c * x, p.y + y, p.z + c * z - s * x, 0, 0, 0, 1, GOLD, 1, 0.8); } if (n && this.laid < 0) C.stir.add(p.x, p.y - 3, p.z, 0.1 + 0.03 * n, 16, B, GOLD); } B.end();
    const j = this.jetter; if (this.hunts() && this.laid < 0) this.shell.set(0, j, SHELL * 0.94, j.yaw, -j.pitch, j.phase, 0.5, j.open, 0, 0); else this.shell.set(0, { x: 0, y: -999, z: 0 }, 0, 0, 0, 0, 0);
  }
  private phase = 0;
  private advice(): string {
    const { life: l, sea } = this, G = this.last, F = key('F', this.buttons.action), go = touch ? 'Push the stick' : 'Hold <b>W</b>', off = touch ? 'let go' : 'let go of it'; if (!l.alive) return ''; if (G && !l.legacy) return G.part === 'rise' ? `Lights are sinking through the dark, high above. Hold ${key('Space', this.buttons.swim)} to rise, and follow the arrow.` : G.got < 3 && G.part !== 'shape' ? 'Glide through the lights to catch them. Strokes push them away. Look around to steer, and go down with them.' : ''; if (sea.hud.danger > 0.3) return '';
    if (l.stage === 0 && l.eaten === 0) { if (!this.told.has('moved')) { if (this.light > 0.5 && this.clock > 3) this.once('moved'); return `${go} to swim. Every stroke makes the water shine, and drives small things away.`; } return `Take one stroke towards the golden cloud, then ${off} and glide through it in the dark.`; }
    if (l.stage === 1 && l.food === 0 && !this.told.has('touch1')) return `Glide up to the blue sparks in the dark, and press ${F} to feel ahead of you.`; if (l.stage === 2 && l.food === 0 && !this.crack.held) return `Sink low over the mud, and feel with ${F}. A spark is a shell.`; return '';
  }
  private show(dt: number, playing: boolean): void {
    const { life, player, sea: { hud } } = this, label = $('energy').firstChild!, held = this.crack.held && life.stage === 2; if (label.nodeValue !== 'Shell') label.nodeValue = 'Shell'; const dark = life.alive && this.still > 0.2;
    hud.text('stage', `${life.now.name}, ${life.length.toFixed(0)} mm`); hud.bar('growth', life.adult ? this.last && !life.legacy ? this.last.progress : 1 : clamp(life.food / life.now.food)); hud.flag('growbar', 'ready', false); hud.flag('energy', 'show', playing && !!held); hud.flag('energy', 'low', false); hud.bar('fuel', held ? this.crack.left / this.crack.whole : 0); hud.flag('moult', 'show', playing && touch && life.stage > 0 && !life.adult); const b = $('moult'), text = held ? 'Crack' : this.lashes.left > 0 ? 'Strike' : 'Feel'; if (b.textContent !== text) b.textContent = text;
    hud.text('state', life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : this.safe && !life.adult ? (life.stage === 0 ? 'Safe among sponges' : 'Safe between corals') : life.adult ? this.last && !life.legacy ? this.last.task : 'Fully grown' : dark && this.gliding && sea_(hud) ? 'Gliding in the dark' : `${this.goal}: ${Math.floor(life.food)} of ${life.now.food}`); hud.flag('state', 'bad', life.wound > 0); hud.flag('state', 'good', dark && life.wound <= 0); hud.bar('stamina', player.stamina); hud.flag('effort', 'show', player.stamina < 0.98); if (!playing) return; hud.tip(this.advice()); hud.update(dt);
  }
}
/** Only while something is near does it matter that nobody can see it. */
const sea_ = (hud: { danger: number }): boolean => hud.danger > 0.2;
