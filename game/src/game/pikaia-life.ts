import type { Pikaias } from '../creature/pikaia.ts';
import { CREATURES } from '../data/creatures.ts';
import * as THREE from 'three/webgpu';
import { Chapter, closest, key, NUMB, type Sea } from './chapter.ts';
import { Crowd } from './crowd.ts';
import { Life, PIKAIA_STAGES, type Saved } from './life.ts';
import { Overhead } from './overhead.ts';
import { pikaiaFins } from '../creature/pikaia.ts';
import { sidneyia } from '../creature/sidneyia.ts';
import { olenoides } from '../creature/olenoides.ts';
import { Swimmer } from '../creature/swimmer.ts';
import { PIKAIA } from '../data/swimmers.ts';
import { Drift } from '../world/drift.ts';
import { Shoal } from '../world/shoal.ts';
import { makeFlock } from '../creature/fauna.ts';
import type { Flock } from '../creature/kit.ts';
import { Lesson } from './sizes.ts';
import { Stalker } from './stalker.ts';
import { mode } from './mode.ts';
import { clamp, damp, lerp } from '../core/noise.ts';
import type { Body } from '../world/apart.ts';
import { overhead, scorpion, shoal, swimmer, walker } from '../world/bodies.ts';

const FULL = PIKAIA.length.value, SLOW = 0.62;
/** From which size it roots in the mud, and from which it feeds in open water. */
const ROOTS = 1, LOFTY = 2, CLOUDS = 7;
/** Seconds before the first Anomalocaris comes for one that has just grown, and between two of its hunts. A bite takes 45 seconds to heal, so whoever is careless twice in a row is lost. */
const FIRST = 9, NEXT = 25;
/** A Waptia that is after the smallest Pikaia. It hunted soft prey (Vannier and others, 2018); that it took young Pikaia is our guess. */
const SNAP = { length: 5.5, sight: 19, pace: 3.4, leap: 26, grasp: 1.1, stare: 1.7, high: [2, 5] as [number, number], tries: 2 }, SHAPE = { front: 0.7, back: 0.5, wide: 0.12, tall: 0.09 };

/** One life as Pikaia: feed slowly near the mud, stay near cover, and dodge what comes from above. */
export class PikaiaLife extends Chapter {
  readonly id = 'pikaia'; readonly buttons = { swim: 'Rise', dig: 'Dive', action: '', dash: 'Dart' }; readonly keys = 'Shift dart, Space rise, E dive';
  readonly life: Life; readonly player: Swimmer; readonly shoal: Shoal; readonly overhead: Overhead; readonly food: Drift; readonly crowd: Crowd;
  readonly snapper = new Stalker(SNAP); private waptia: Flock; private eaten = false; protected override readonly lesson = new Lesson('pikaia'); private was = { x: 0, z: 0 };
  private mouth = new THREE.Vector3(); private taken = false; private hidden = false; private cover = false; /** Seconds until each hunter looks for the player again, and how long the mouth has been in food without getting any. */ private due = FIRST; private empty = 0; private murk = false; private herd = false; private effort = 0.5; private fill = 0; private nibble = 0; private done = false; private probe = new THREE.Vector3();

  constructor(sea: Sea, saved: Partial<Saved> | null) {
    super(sea); this.life = new Life(saved, PIKAIA_STAGES); this.player = new Swimmer(pikaiaFins, sea.terrain, sea.solids);
    this.shoal = new Shoal(sea.terrain, sea.rocks, sea.solids, 11, 2, 1); this.shoal.web = sea.community.web; (this.shoal.art as Pikaias).exact.add(0); this.overhead = new Overhead(sea); this.overhead.onCatch = (id) => this.feast(id); this.food = new Drift(sea.terrain, 26); this.food.free = (x, z) => !sea.rocks.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 2); this.crowd = new Crowd(sea);
    this.crowd.add(sidneyia, 13); this.crowd.add(olenoides, 7); this.done = this.life.adult;
    this.waptia = makeFlock('waptia', 1, sea.texture > 256 ? 1 : 0.6); this.root.add(this.waptia.mesh, this.shoal.art.mesh, this.overhead.body.group, this.food.sprite, this.crowd.root); this.begin(true);
  }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow(p.size * 0.72, 0.8), steps: 0, weight: 0, digging: 0, swimming: clamp(p.speed / 8) }; }

  /** Anomalocaris has caught somebody else. */
  private feast(id: string): void { if (!this.life.alive || !this.sea.controls.enabled || this.overhead.move.position.distanceTo(this.player.position) > 85 || !this.onScreen(this.overhead.body.group.position)) return; this.sea.sound.cue('eat'); this.sea.journal.learn('anomalocaris', 1); if (this.once('feast')) this.sea.hud.tip(`<i>Anomalocaris</i> has caught <i>${CREATURES.find((c) => c.id === id)!.name}</i>. While it eats, it leaves you alone.`, 5); }
  *outlines(): Generator<Body> { const p = this.player; if (this.life.alive) yield swimmer(p, { player: true }); for (const n of this.crowd.list) if (n.gone <= 0 && !n.held) yield n.table ? scorpion(n, null) : walker(n.body); yield* shoal(this.shoal); yield overhead(this.overhead, p.position); const w = this.snapper; if (this.life.stage < ROOTS) yield { at: w, x: w.x, y: w.y, z: w.z, yaw: w.yaw, pitch: w.pitch, front: SHAPE.front * SNAP.length, back: SHAPE.back * SNAP.length, wide: SHAPE.wide * SNAP.length, tall: SHAPE.tall * SNAP.length, touches: w.mood === 'dart' ? true : [] }; }
  override get clasped() { const m = this.overhead.meal; return [m?.fish, m?.loner]; }
  get dangers() { const m = this.overhead.move, p = this.player; return [this.threat(p.position, 0, 1.2 + this.life.length * 0.4), this.threat(m.position, m.speed, 22), this.threat(this.crowd.list[0].body.position, 0, 11)]; }

  override forage() { return closest(this.player.position, this.food.list.filter((c) => c.left > 0).map((c) => ({ x: c.x, y: this.food.height(c), z: c.z }))); }

  begin(first = false): void {
    const { life, player, sea } = this; life.restart(); this.stung = 0; this.taken = false; this.fill = this.cloud = this.empty = 0; this.due = Math.max(FIRST, life.grace);
    let x = -4, z = 2, yaw = 0.8; if (!first) for (let k = 0; k < 40; k++) { const a = Math.random() * 6.28, r = 12 + Math.random() * 270; x = Math.cos(a) * r; z = Math.sin(a) * r; yaw = Math.random() * 6.28; if (!sea.rocks.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 3)) break; }
    player.size = life.length / FULL; sea.terrain.follow(x, z); player.place(x, z, yaw, 2.6); sea.controls.reset(yaw); this.food.lofty = life.stage >= LOFTY ? CLOUDS : 0; this.food.scatter(x, z); this.eaten = false; this.snapper.begin(x, z, 45, (X, Z) => sea.terrain.height(X, Z)); this.was = { x, z }; this.face(); this.shoal.settle(0, x, z, 8, 16, 4); this.shoal.settle(1, x, z, 50, 90, 4); this.overhead.begin(x, z, 95);
    this.crowd.settle(this.crowd.list[0], x, z, 35, 80); this.crowd.settle(this.crowd.list[1], x, z, 16, 40); sea.community.gather(x, z, 11, 78, this.roam.edge); this.closeCard();
  }

  update(dt: number): void {
    const { life, player, sea } = this, { controls, hud, journal } = sea, playing = controls.enabled, alive = life.alive, input = controls.read();
    sea.community.onRake = this.raked; if (playing) life.update(dt); player.size = life.length / FULL; player.pace = this.stung > 0 ? NUMB : 1;
    const floating = player.altitude;
    if (alive) player.update(dt, { x: input.x, z: input.z, up: (input.swim ? 1 : 0) - (input.dig ? 1 : 0), dash: controls.dash && this.stung <= 0 }, sea.near, [...this.crowd.lumps(), ...sea.community.bulky()]);
    else if (this.eaten) { const w = this.snapper, r = SNAP.length * 0.55; player.position.lerp(this.probe.set(w.x + Math.sin(w.yaw) * r, w.y, w.z + Math.cos(w.yaw) * r), 1 - Math.exp(-16 * dt)); }
    else if (this.taken) { this.overhead.body.mouth(this.probe); player.position.lerp(this.probe, 1 - Math.exp(-16 * dt)); }
    this.effort = damp(this.effort, player.dashing ? 1.5 : 0.45 + clamp(player.speed / 5) * 0.5, 6, dt);
    this.shoal.art.set(0, player.position, life.length, player.yaw, player.pitch, player.phase * 1.5, alive ? this.effort : 0.1);
    if (this.brush(dt, life.length * 0.2, playing && alive)) hud.tip('<i>Burgessomedusa</i>. Its tentacles sting, and you cannot dart for a few seconds. Keep out from under the bell.', 5);
    const murk = alive && sea.community.murky(player.position), herd = alive && floating < 4 && player.speed < pikaiaFins.cruise * Math.sqrt(player.size) * 1.15 && sea.community.crowded(player.position);
    this.cover = this.overhead.covered(player.position); this.murk = murk; this.herd = herd; const roots = alive && life.stage >= ROOTS && input.dig && floating < 1.5; this.hidden = alive && !this.rooting && (murk || herd || (floating < 1.6 && player.speed < 1));
    if (playing && murk && this.once('murk')) hud.tip('The mud that <i>Cambroraster</i> stirs up hides you, even while you swim.', 5);
    if (playing && !sea.calm && herd && this.once('herd')) hud.tip('In among the <i>Canadaspis</i> you are hard to pick out, as long as you swim slowly. The herd scatters if a hunter comes close.', 5);

    // Feeding: only at a slow pace, close to the mud.
    this.mouth.set(Math.sin(player.yaw) * Math.cos(player.pitch), Math.sin(player.pitch), Math.cos(player.yaw) * Math.cos(player.pitch)).multiplyScalar(life.length * 0.5).add(player.position);
    const pace = pikaiaFins.cruise * Math.sqrt(player.size), slow = player.speed < pace * 1.15, /* It has to glide on for fresh specks to reach its mouth: whoever lies still is hidden, but hungry. */ glide = lerp(0.12, 1, clamp((player.speed - 0.5) / (pace * 0.35))), got = this.food.update(dt, this.mouth, playing && alive && slow ? (roots ? lerp(0.5, 0.05, clamp(this.cloud * 3 - 2)) : 0.22) * glide : 0, player.size + 0.35);
    // Holding the key stirs up mud all the way, food or no food, so it pays only in short bursts.
    const stirs = roots && (got > 0 || player.speed > 1); this.rooting = roots && got > 0; this.cloud = clamp(this.cloud + (stirs ? dt / 3.5 : -dt / 1.6)); if (this.rooting) { if (life.stage === ROOTS && (this.dug += dt) > 3) this.lesson.used(); if ((this.plume -= dt) < 0) { this.plume = 0.14; sea.silt.puff(this.mouth.x, sea.terrain.height(this.mouth.x, this.mouth.z) + 0.1, this.mouth.z, 0.45); } } if (got > 0 && life.stage === LOFTY && floating > 7) this.lesson.used();
    if (got > 0) { this.fill += got; if ((this.nibble -= dt) < 0) { this.nibble = 0.35; sea.sound.step(0.5, 1.8); } while (this.fill >= SLOW) { this.fill -= SLOW; this.fed(); } }

    const why = playing && alive ? this.why(slow, glide < 0.5) : null; this.empty = why ? this.empty + dt : 0;
    this.shoal.update(dt, [{ x: this.overhead.move.position.x, y: this.overhead.move.position.y, z: this.overhead.move.position.z, speed: this.overhead.move.speed, reach: 24 }], player.position, 4, 65, 105);
    this.crowd.update(dt, player.position, this.eye, 90);
    // One that has just got away is left alone for a while. Then it is looked for again, unless something else is being hunted.
    if (this.overhead.aimed) this.due = NEXT * mode.peace * (life.adult ? 1.8 : 1); else if (playing && alive && !sea.calm && life.stage >= ROOTS && (this.due -= dt) < 0) this.overhead.seek();
    const above = this.overhead.update(dt, { x: player.position.x, y: player.position.y, z: player.position.z, speed: this.rooting ? 7 : player.speed, hidden: this.hidden, sheltered: this.cover, wanted: playing && !sea.calm && alive && life.stage >= ROOTS && life.grace <= 0 }, this.eye);
    if (playing) {
      if (above.near < 80 && this.onScreen(this.overhead.body.group.position)) journal.learn('anomalocaris', 1);
      const see = (k: number, id: string) => { const b = this.crowd.list[k].body; if (b.position.distanceTo(player.position) < 24 && this.onScreen(b.position)) journal.learn(id, 1); }; see(0, 'sidneyia'); see(1, 'olenoides');
      if (above.noticed) { sea.sound.cue('danger'); journal.learn('anomalocaris', 1); hud.tip('<i>Anomalocaris</i> has seen you. You cannot outswim it: get in among the sponges, or lie still on the mud.', 5); }
      if (above.level === 1 && this.once('stoop')) hud.tip(`It is coming. Turn sharply and dart with ${key('Shift', 'Dart')} at the last moment.`, 3);
      if (this.overhead.escaped > 0) journal.learn('anomalocaris', 2);
    }
    const snap = this.stalk(dt, playing && !sea.calm && alive && life.grace <= 0);
    const bite = above.caught && alive ? life.bite() : 'safe';
    if (bite === 'hurt') { this.hit(); sea.sound.cue('crack'); journal.learn('anomalocaris', 2); player.stamina = 1; hud.tip('The spines scraped you, but you slipped free. A second catch before you heal would be the end. Hide!', 6); }
    if (bite === 'dead') {
       this.taken = true; this.hit(); sea.sound.cue('crack'); journal.learn('anomalocaris', 2); this.onSave();
      this.after(() => { if (!life.alive) this.card('Eaten by Anomalocaris', '<p>Its front limbs closed around you. They were built for speed and for soft bodies like yours.</p><p>A computer model of those limbs shows that they could snatch swimming prey but would have bent on hard shell. No fossil shows it eating a <i>Pikaia</i>, so this hunt is our guess.</p><p class="proof"><b class="inferred">Inferred</b><a href="https://doi.org/10.1098/rspb.2023.0638" target="_blank" rel="noopener">Bicknell and others, 2023</a></p>', life.stage ? 'Start again from your last size' : 'Start again'); }, 2.4);
    }
    const near = snap > above.level; this.show(dt, near ? snap : above.level, near ? Math.atan2(this.snapper.x - player.position.x, this.snapper.z - player.position.z) : above.angle, got > 0, this.empty > 0.9 ? why : null);
  }
  /** Why the mouth gets little or nothing although there is food right here: a word for the state, and what to do about it. */
  private why(slow: boolean, still: boolean): [string, string] | null {
    const m = this.mouth, c = this.food.list.find((c) => c.left > 0 && Math.hypot(c.x - m.x, c.z - m.z) < c.r + 0.6); if (!c) return null; const up = m.y - this.sea.terrain.height(c.x, c.z) - c.high;
    if (up > 4.5) return ['Too high to feed', `You are above the food. Hold ${key('E', 'Dive')} to sink into the specks.`]; if (up < -1.2) return ['Food is above you', `The golden specks are above you. Hold ${key('Space', 'Rise')} to get up to them.`];
    if (!slow) return ['Too fast to feed', 'Too fast to feed. Let go of the dart and glide through the specks.']; return still ? ['Still: hardly feeding', 'You have emptied the water round your mouth. Keep gliding through the specks. Lying still hides you, but it hardly feeds you.'] : null;
  }
  private rooting = false; /** How thick the mud is that it has stirred up, 0 to 1. In thick mud it finds little food. */ private cloud = 0; private dug = 0; private plume = 0;

  /** The Waptia that hunts the smallest Pikaia. Returns how close it is to striking. */
  private stalk(dt: number, wanted: boolean): number {
    const { life, player, sea, snapper: w } = this, { hud, journal } = sea, p = player.position, young = life.stage < ROOTS, far = Math.hypot(w.x - p.x, w.z - p.z), floor = (x: number, z: number) => sea.terrain.height(x, z);
    if (!young && (far > 70 || !this.waptia.mesh.visible)) { this.waptia.mesh.visible = false; return 0; } this.waptia.mesh.visible = true;
    if (far > 100) w.begin(p.x, p.z, 75, floor);
    if (young && wanted && w.ready && far > 10) w.lead(Math.atan2(p.x - w.x, p.z - w.z), 0.6, clamp(player.altitude, 1, 6)); // it knows where young ones feed
    // Once it has lost the player it goes after something else.
    if (w.ready === false && w.mood === 'roam') { const o = sea.community.quarry(['marrella'], w, 40); if (o) { w.lead(Math.atan2(o.x - w.x, o.z - w.z), 0.6, clamp(o.y - floor(o.x, o.z), 1, 8)); if (Math.hypot(o.x - w.x, o.z - w.z) < 7) sea.community.web.frighten(o, w); } }
    const mood = w.mood, lost = w.escaped, vx = (p.x - this.was.x) / Math.max(dt, 1e-3), vz = (p.z - this.was.z) / Math.max(dt, 1e-3); this.was = { x: p.x, z: p.z };
    const got = w.update(dt, { x: p.x, y: p.y, z: p.z, vx, vz, length: life.length, speed: player.speed, hidden: this.hidden || this.cover, wanted: wanted && young }, floor, 45), touch = sea.solids.push(w, w.yaw, w.pitch, SNAP.length, SHAPE);
    if (touch.hit && w.mood === 'roam') w.yaw += clamp(touch.twist, -1.5 * dt, 1.5 * dt); w.show(dt, { rate: 5.7, open: 0.3 });
    this.waptia.set(0, w, SNAP.length, w.yaw, w.pitch, w.phase, w.effort, w.act, w.bend(0.4), w.lean);
    if (wanted && far < 26 && this.onScreen(this.probe.set(w.x, w.y, w.z))) journal.learn('waptia', 1);
    if (mood !== 'notice' && w.mood === 'notice') { sea.sound.cue('danger'); if (this.once('waptia')) hud.tip(`<i>Waptia</i> has seen you, and you are small enough to eat. It darts in a straight line: dart aside with ${key('Shift', 'Dart')}, or hide among the sponges.`, 6); }
    if (w.escaped > lost && !got) w.spare(26); // whoever got away has time for a meal
    if (w.escaped > 0 && young) journal.learn('waptia', 2); if (!got || !life.alive) return young && life.alive ? w.level : 0;
    const bite = life.bite(); if (bite === 'safe') return 0; this.hit(); sea.sound.cue('crack'); journal.learn('waptia', 2);
    if (bite === 'hurt') { player.stamina = 1; w.spare(20); hud.tip('<i>Waptia</i> nipped you, but you slipped free. A second bite before you heal would be the end. Hide!', 6); return 0; }
    this.eaten = true; this.onSave(); this.after(() => { if (!life.alive) this.card('Eaten by Waptia', '<p>Its small, spiny front limbs held you fast.</p><p>The limbs of <i>Waptia</i> show that it caught soft prey in the water. That it took young <i>Pikaia</i> is our guess.</p><p class="proof"><b class="guess">Our guess</b><a href="https://doi.org/10.1098/rsos.172206" target="_blank" rel="noopener">Vannier and others, 2018</a></p>', 'Start again'); }, 2.2); return 0;
  }

  /** Cambroraster has turned the mud over, and food drifts up behind it. */
  private raked = (x: number, z: number): void => {
    const p = this.player.position; if (this.food.stir(x, z, p) && this.sea.controls.enabled && Math.hypot(x - p.x, z - p.z) < 45 && this.onScreen(this.probe.set(x, p.y, z)) && this.once('raked')) { this.sea.journal.learn('cambroraster', 1); this.sea.hud.tip('<i>Cambroraster</i> stirs up food as it rakes the mud. Follow behind it to feed.', 6); }
  };

  private fed(): void {
    const { life, sea } = this; life.eat(); sea.journal.learn('pikaia', 1); sea.journal.learn('pikaia', 2);
    if (life.grow()) { sea.sound.cue('find'); if (life.stage === ROOTS) this.due = FIRST; if (life.stage === LOFTY) { this.food.lofty = CLOUDS; const p = this.player.position; for (let i = 0; i < CLOUDS; i++) this.food.settle(this.food.list[i], p.x, p.z, i ? 18 : 12, i ? 62 : 18); } sea.hud.toast(`<b>You have grown</b> You are now ${life.now.length} cm long.`); if (life.adult && !this.done) { this.done = true; sea.journal.learn('pikaia', 3); this.after(() => { if (life.alive) this.grown(`<p>You are ${life.now.length} cm long, as big as the largest <i>Pikaia</i> fossils.</p><p>You have a nerve cord along your back and blocks of muscle down each side. So does every fish, frog, bird and person. <i>Pikaia</i> is not our ancestor, but it is an early relative on our branch of the tree of life.</p><p class="proof"><b class="inferred">Inferred</b><a href="https://doi.org/10.1016/j.cub.2024.05.026" target="_blank" rel="noopener">Mussini and others, 2024</a></p>`, 'Keep exploring'); }, 2.5); } }
    this.onSave();
  }

  private show(dt: number, threat: number, angle: number, eating: boolean, why: [string, string] | null): void {
    const { life, player } = this, { hud, controls } = this.sea;
    hud.text('stage', `${life.now.name}, ${life.length.toFixed(1)} cm`); hud.bar('growth', life.adult ? life.goal : clamp((life.food + this.fill / SLOW) / life.now.food)); hud.flag('growbar', 'ready', false); hud.flag('energy', 'show', false); hud.flag('moult', 'show', false);
    hud.text('state', this.cover ? 'Hidden among the sponges' : this.murk ? 'Hidden in the mud cloud' : this.herd ? 'Hidden in the herd' : this.hidden ? (why && eating ? 'Hidden, but hardly feeding' : 'Hidden on the mud') : this.rooting ? (this.cloud > 0.8 ? 'Too much mud: rise a little' : 'Rooting: easy to see') : this.stung > 0 ? 'Stung: you cannot dart' : life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : why ? why[0] : eating ? 'Feeding' : life.adult ? life.task : `Food ${life.food} of ${life.now.food}`); hud.flag('state', 'bad', life.wound > 0 && !this.cover && !this.hidden); hud.flag('state', 'good', this.cover || this.hidden);
    hud.bar('stamina', player.stamina); hud.flag('effort', 'show', player.stamina < 0.98); this.compass(angle, life.alive ? threat : 0);
    if (!controls.enabled) return;
    if (life.eaten === 0) hud.tip(why ? why[1] : 'Green specks are food stirred up from the mud. Swim through them, close to the bottom, and turn round for more.');
    else if (this.rooting && this.cloud > 0.95 && threat < 0.3) hud.tip(`You have stirred up so much mud that you find little food in it. Let go of ${key('E', 'Dive')} for a moment, then root again.`);
    else if (why && threat === 0) hud.tip(why[1]);
    else if (threat === 0) hud.tip(this.lesson.update(dt, life.stage, false)); hud.update(dt);
  }
}
