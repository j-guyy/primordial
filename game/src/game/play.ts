import { CREATURES } from '../data/creatures.ts';
import * as THREE from 'three/webgpu';
import { Walker, type Input } from '../creature/walker.ts';
import { olenoides } from '../creature/olenoides.ts';
import { sidneyia } from '../creature/sidneyia.ts';
import { Worms, type Worm } from '../world/worms.ts';
import { Drift, SCRAPS } from '../world/drift.ts';
import { Lesson } from './sizes.ts';
import { Shoal, type Fish } from '../world/shoal.ts';
import { Overhead } from './overhead.ts';
import { Chapter, closest, key, NUMB, type Sea } from './chapter.ts';
import { clamp, damp } from '../core/noise.ts';
import { mode } from './mode.ts';
import { BUILDUP, MEND, Life, type Saved } from './life.ts';
import { Hunter, type Prey } from './hunter.ts';
import { LEAN } from '../core/controls.ts';
import { HOME } from '../world/bounds.ts';
import { Table } from './crowd.ts';
import type { Body } from '../world/apart.ts';
import { overhead, scorpion, shoal, walker } from '../world/bodies.ts';

/** How deep a dent must be, in cm, to hide a trilobite that is still digging it. */
const FULL = olenoides.half * 2, SETTLE = 0.7;
/** From which size it digs up worms, and pounces on small swimmers. Until it can dig for food, it picks scraps off the mud. How much of a patch makes a meal. */
const DIGS = 1, HUNTS = 2, SCRAP = 0.62;
/** Seconds without any danger until a hunter comes to look for the player, how near one that comes is announced, and how long the player goes without a meal before the hint for this size comes back. */
const LULL = 16, NEARS = 46, FAST = 22, /** Seconds that the other hunter holds back after the player has just got away from one. */ TRUCE = 6;

/** One life as Olenoides on the sea floor: ties the rules to the animals, the mud and the screen. */
export class TrilobiteLife extends Chapter {
  readonly id = 'olenoides'; readonly buttons = { swim: 'Swim', dig: 'Dig', action: 'Moult', dash: '' }; readonly keys = 'Shift hurry, E dig, Space swim, F moult';
  readonly player: Walker; readonly life: Life; readonly worms: Worms; readonly scraps: Drift; /** The small swimmer in its legs. */ private catch: { fish: Fish; left: number } | null = null; protected override readonly lesson = new Lesson('olenoides'); private fill = 0; private nibble = 0;
  readonly hunters: { body: Walker; mind: Hunter; order: Input; steps: number; table: Table }[] = [];
  readonly sheds: THREE.Group[] = [];
  readonly shoal: Shoal; readonly overhead: Overhead;
  private meal: Worm | null = null; private bites = 0; private finish = 0; private time = 0; private caught: THREE.Vector3 | null = null; private hidden = false; private unseen = 0; /** How long it has been working itself into the mud on the spot, in seconds. */ private settled = 0; private emerge = 0;
  private husk = new THREE.MeshPhysicalNodeMaterial({ color: 0xb59a68, roughness: 0.6, transparent: true, opacity: 0.62, side: THREE.DoubleSide });

  constructor(sea: Sea, saved: Partial<Saved> | null) {
    super(sea); const { terrain, silt, rocks, texture } = sea;
    this.life = new Life(saved); this.player = new Walker(olenoides, terrain, silt.puff, texture); this.root.add(this.player.group);
    this.worms = new Worms(terrain, 44, rocks); this.scraps = new Drift(terrain, 22, SCRAPS); this.root.add(this.worms.group, this.scraps.sprite);
    for (let i = 0; i < 2; i++) { const body = new Walker(sidneyia, terrain, silt.puff, texture); body.nimble = 0.6; body.alone = true; this.root.add(body.group); this.hunters.push({ body, mind: new Hunter(), order: { x: 0, z: 0, run: false, swim: false, dig: false }, steps: 0, table: new Table(sea) }); }
    this.shoal = new Shoal(terrain, rocks, sea.solids, 10, 2); this.shoal.web = sea.community.web; this.root.add(this.shoal.art.mesh); this.overhead = new Overhead(sea); this.overhead.onCatch = (id) => this.feast(id); this.root.add(this.overhead.body.group);
    this.begin(true);
  }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow(p.size, 0.8), steps: p.steps, weight: Math.sqrt(p.size), digging: p.digging, swimming: p.swimming }; }

  *outlines(): Generator<Body> { const p = this.player, at = p.position; if (this.life.alive) yield walker(p, { player: true }); for (const h of this.hunters) yield scorpion(h, at); yield* shoal(this.shoal); yield overhead(this.overhead, at); }
  override get clasped() { const m = this.overhead.meal; return [m?.fish, m?.loner, this.catch?.fish]; }
  get dangers() { const m = this.overhead.move, p = this.player; return [this.threat(p.position, 0, this.life.stage < HUNTS ? 1.5 + this.life.length * 0.5 : this.stealthy ? 3.4 : 11), this.threat(m.position, m.speed, 20), ...this.hunters.map((h) => this.threat(h.body.position, 0, 11))]; }

  /** Once it hunts, small swimmers let it come close only while it walks without hurry, or in the moment that it pounces. */
  private get stealthy(): boolean { const p = this.player; return p.altitude > 0.3 || Math.hypot(p.velocity.x, p.velocity.z) < olenoides.walk * Math.sqrt(p.size) * 1.2; }

  /** Down on the mud and not in a hurry: a worm that looks out of its burrow does not notice it. */
  private get gentle(): boolean { const p = this.player; return p.altitude < 0.3 && Math.hypot(p.velocity.x, p.velocity.z) < olenoides.walk * Math.sqrt(p.size) * 1.3; }

  override forage() { const floor = this.sea.terrain; if (this.life.stage < DIGS) return closest(this.player.position, this.scraps.list.filter((c) => c.left > 0).map((c) => ({ x: c.x, y: this.scraps.height(c), z: c.z }))); return closest(this.player.position, this.worms.list.filter((w) => w.state !== 'gone').map((w) => ({ x: w.x, y: floor.height(w.x, w.z), z: w.z }))); }
  protected override freshest() { return this.life.stage === DIGS ? this.forage() : closest(this.player.position, this.sea.community.swarms.filter((s) => s.id === 'marrella').flatMap((s) => s.shoal.list.filter((f) => f.alive))); }

  /** Starts, or restarts, from the last moult. */
  begin(first = false): void {
    const { player, life } = this; life.restart(); this.stung = 0; this.emerge = 0; this.meal = null; this.letGo(); this.caught = null; this.bites = 0; this.fill = 0;
    let x = 0, z = 0, yaw = 0.5;
    if (!first) for (let k = 0; k < 40; k++) { const a = Math.random() * 6.28, r = 15 + Math.random() * 270; x = Math.cos(a) * r; z = Math.sin(a) * r; yaw = Math.random() * 6.28; if (!this.sea.rocks.some((o) => Math.hypot(o.x - x, o.z - z) < o.wide + 5)) break; }
    player.size = life.length / FULL; this.sea.terrain.follow(x, z); player.place(x, z, yaw); player.group.visible = true; this.sea.controls.reset(yaw); this.worms.offer(x, z, 4, yaw - LEAN); this.scraps.scatter(x, z); if (life.stage < DIGS) { const c = this.scraps.list[0], a = yaw - LEAN; c.x = x + Math.sin(a) * 7; c.z = z + Math.cos(a) * 7; } this.shoal.settle(0, x, z, 30, 65, 4.5); this.shoal.settle(1, x, z, 55, 105, 4.5); this.overhead.begin(x, z, 90);
    this.hunters.forEach((h, i) => this.post(h, x, z, yaw + Math.PI * (0.75 + i * 0.5), 68 + i * 18));
    this.sea.community.gather(x, z, 11, 78, this.roam.edge); this.overheadTook = false; this.closeCard(); this.told.delete('worm'); this.quiet = this.fast = this.vain = this.truce = 0; this.comes = null;
  }

  /** Puts a hunter down at a distance from a point, in this direction or close to it. */
  private post(h: TrilobiteLife['hunters'][number], x: number, z: number, way: number, r: number): void {
    for (let k = 0; k < 20; k++) {
      const a = way + k * 0.13, d = Math.max(1, Math.hypot(x + Math.sin(a) * r, z + Math.cos(a) * r) / HOME);
      h.body.place((x + Math.sin(a) * r) / d, (z + Math.cos(a) * r) / d, a); if (this.sea.clear(h.body)) break;
    }
    h.table.drop(); h.mind.begin(h.body.position.x, h.body.position.z);
  }

  update(dt: number): void {
    const { player, life, worms } = this, { controls, hud, journal, community } = this.sea; this.time += dt; community.onRake = this.raked;
    const alive = life.alive, want = alive ? controls.read() : { x: 0, z: 0, run: false, swim: false, dig: false };
    const playing = controls.enabled, trying = alive && controls.holding('KeyF', 'moult');
    const still = life.ready && trying && player.altitude < 0.3; if (still || this.meal || this.catch) { want.x *= still ? 0 : 0.15; want.z *= still ? 0 : 0.15; want.dig = false; want.swim = want.swim && !still; }
    if (life.ready && trying) want.swim = false; // from open water it sinks to the mud first, and moults there

    // Growth, softness and wounds.
    if (playing) life.update(dt);
    const old = player.size, hurt = life.scar > 0, split = life.moult(dt, still);
    if (split) this.moulted(old, hurt);
    player.size = life.length / FULL; player.soft.value = life.soft; player.scar.value = damp(player.scar.value, life.scar, 6, dt); player.tremble = life.moulting;
    player.pace = (1 - 0.38 * life.soft) * (1 - 0.18 * life.wound) * (life.grace > 0 && life.wound > 0 ? 1.45 : 1) * (this.stung > 0 ? NUMB : 1); // a burst of speed just after a bite
    if (this.emerge > 0) { this.emerge -= dt; const v = life.length * 1.05; player.velocity.x = Math.sin(player.yaw) * v; player.velocity.z = Math.cos(player.yaw) * v; want.x = want.z = 0; }
    if (alive) {
      // It cannot walk through a hunter, but a hunter never shoves it out of its hiding place: that one has to go round.
      const others = [...(Math.hypot(want.x, want.z) > 0.05 ? this.hunters.map((h) => h.body.lumps()) : []), ...community.bulky()]; player.update(dt, want, this.sea.near, true, { sponges: this.sea.solids, others });
    } else this.carried(dt);

    if (this.brush(dt, life.length * 0.35, playing && alive && player.altitude > 0.5)) hud.tip('<i>Burgessomedusa</i>. Its tentacles sting, and your legs are slow for a few seconds. Drop to the mud and go round.', 5);

    if (playing && alive) this.advise(dt, want, trying); else this.fast = 0;

    // Food.
    const digging = player.digging > 0.5, me = { x: player.position.x, z: player.position.z, yaw: player.yaw, length: life.length, digging };
    if (!playing || life.stage < DIGS) me.digging = false; this.worms.group.visible = life.stage >= DIGS; this.graze(dt, playing && alive); this.pounce(dt, playing && alive && !this.meal);
    const found = worms.update(dt, { ...me, speed: Math.hypot(player.velocity.x, player.velocity.z), hasty: alive && !this.gentle }, this.meal, this.eye), mouth = { x: me.x + Math.sin(me.yaw) * life.length * 0.12, z: me.z + Math.cos(me.yaw) * life.length * 0.12 };
    if (found) { journal.learn('ottoia', 1); if (this.once('worm')) hud.tip('You have dug up a young <i>Ottoia</i>. Your legs hold on to it while you eat.', 5); }
    if (playing && life.stage >= DIGS && this.safe && worms.list.some((w) => w.state === 'buried' && w.up > 0.8 && Math.hypot(w.x - me.x, w.z - me.z) < 26 && this.onScreen(this.probe.set(w.x, player.position.y, w.z))) && this.once('peek')) { journal.learn('ottoia', 1); hud.tip('A worm is looking out of its burrow. Walk up without hurrying and you can take it without digging.', 7); }
    if (!this.meal && !this.catch && alive && life.stage >= DIGS && player.altitude < 0.4) { this.meal = found ?? worms.within(mouth.x, mouth.z, life.length * 0.33 + 0.35); this.bites = 0; }
    if (this.meal) {
      const m = this.meal; if (!alive || want.swim || Math.hypot(m.x - me.x, m.z - me.z) > life.length * 0.6 + 1) this.meal = null;
      else { const hold = life.length * (0.3 + 0.28 * m.left); m.x = damp(m.x, me.x + Math.sin(me.yaw) * hold, 5, dt); m.z = damp(m.z, me.z + Math.cos(me.yaw) * hold, 5, dt); /* sticks out in front of the head and is drawn in under it */ m.left -= dt / 1.7; if (1 - m.left > this.bites * 0.34) { this.bites++; this.sea.sound.cue('eat'); } if (m.left <= 0) { worms.eaten(m); this.meal = null; if (life.stage === DIGS) this.lesson.used(); this.fed('ottoia'); } }
    }
    player.feeding = damp(player.feeding, this.meal || this.catch || this.picking > 0 ? 1 : 0, 8, dt);

    // Hunters.
    // Two ways to hide: settle into a shallow dent in the mud, or creep up against a sponge. A moment's slip does not give you away.
    // Stirred mud shows while you start to dig, until it has worked itself in.
    const slow = Math.hypot(player.velocity.x, player.velocity.z), low = alive && player.altitude < 0.4, lies = low && slow < 0.8; this.settled = !lies ? 0 : digging ? Math.min(SETTLE, this.settled + dt) : this.settled; const dug = lies && (this.settled >= SETTLE || (!digging && this.sea.terrain.depth(me.x, me.z) > 0.12)), beside = low && slow < 2.2 * Math.sqrt(player.size) && this.sea.rocks.some((o) => Math.abs(o.x - me.x) < 9 && Math.abs(o.z - me.z) < 9 && Math.hypot(o.x - me.x, o.z - me.z) < Math.max(o.r + 2, o.wide + 0.8) + life.length * 0.5);
    const murk = low && community.murky(player.position), herd = low && slow < 2.6 * Math.sqrt(player.size) && community.crowded(player.position);
    this.unseen = dug || beside || murk || herd ? 0.8 : this.unseen - dt; this.hidden = alive && this.unseen > 0;
    if (this.hidden && playing && life.hunted && this.once('hidden')) hud.tip(murk ? 'Hidden in the cloud of mud behind <i>Cambroraster</i>. It lasts only as long as the cloud does.' : beside ? 'Hidden beside the sponge, as long as you move slowly.' : herd ? 'Hidden in the herd of <i>Canadaspis</i>, as long as you move slowly. It will scatter if a hunter comes close.' : 'Hidden in the mud, as long as you keep still.', 4);
    const prey: Prey = { x: me.x, z: me.z, altitude: player.altitude, length: life.length, speed: Math.hypot(player.velocity.x, player.velocity.z), digging, hidden: this.hidden, soft: life.soft > 0.15, wanted: playing && !this.sea.calm && life.hunted && life.grace <= 0 };
    const plates = community.bulky(), big = community.hazards.filter((c) => c.reach > 9).map((c) => ({ x: c.x, z: c.z, r: c.reach * 0.6 }));
    this.truce -= dt; this.quiet = prey.wanted ? this.quiet + dt : 0; if (this.quiet > LULL * mode.peace) this.lure(me.x, me.z);
    let threat = 0, angle = 0; const shape = alive ? [player.lumps()] : [];
    for (const h of this.hunters) {
      // One that was left far behind turns up again, still a long way off and behind the player's back.
      if (alive && Math.hypot(h.body.position.x - me.x, h.body.position.z - me.z) > 165) this.post(h, me.x, me.z, this.sea.controls.yaw + (Math.random() - 0.5) * 2, 125);
      const b = h.body, before = h.mind.mood, lost = h.mind.escaped, d = Math.hypot(b.position.x - me.x, b.position.z - me.z);
      // While one of them is after the player, the other looks for its food elsewhere.
      const second = this.hunters.find((x) => x !== h)!, other = second.body, taken = before !== 'chase' && ((!second.table.hunger.other && (second.mind.mood === 'chase' || second.mind.mood === 'notice')) || (this.truce > 0 && before !== 'search')), prize = h.table.aim(dt, h.mind, b, taken ? { ...prey, wanted: false } : prey), busy = h.table.hunger.other || !!h.table.hunger.meal, sees = prey.wanted && !taken && !busy && (before === 'chase' || before === 'notice');
      // It walks round the other hunter, and round the player unless that is what it is after.
      const o = h.mind.update(dt, { x: b.position.x, z: b.position.z, yaw: b.yaw, half: sidneyia.half, radius: sidneyia.width }, prize, [...this.sea.rocks, { x: other.position.x, z: other.position.z, r: sidneyia.half * 0.6 }, ...big, ...(sees || !alive ? [] : [{ x: me.x, z: me.z, r: life.length * 0.45 }])]);
      if (busy) h.mind.escaped = lost; // those were the others' escapes
      const caught = h.table.feed(dt, h.mind, b, o.strike); if (caught && playing && d < 60 && this.onScreen(b.position)) { this.sea.sound.cue('eat'); journal.learn('sidneyia', 1); if (this.once('sidneyiaMeal')) hud.tip('<i>Sidneyia</i> has caught a small trilobite, an <i>Elrathina</i>. While it eats, it leaves you alone. Pieces of trilobites like that are still inside its fossils.', 6); }
      h.order.x = o.x; h.order.z = o.z; h.order.run = o.run; h.order.back = o.back; b.nimble = damp(b.nimble, o.run ? 1 : 0.6, 3, dt); b.feeding = damp(b.feeding, h.mind.mood === 'eat' ? 1 : 0, 5, dt); b.group.visible = b.position.distanceTo(this.eye) < 170; b.update(dt, h.order, this.sea.near, b.group.visible, { sponges: this.sea.solids, others: [other.lumps(), ...plates, ...shape] });
      if (playing && d < 26 + life.length && this.onScreen(b.position)) { journal.learn('sidneyia', 1); if (this.sea.calm || !life.hunted) journal.study('sidneyia', dt); if (this.once('sidneyia')) hud.tip(this.sea.calm ? '<i>Sidneyia</i>. It eats small trilobites, but in a calm sea it leaves you alone. Go and have a look.' : life.hunted ? '<i>Sidneyia</i>. It eats small trilobites. Keep your distance.' : '<i>Sidneyia</i>. You are too big for it now, while your shell is hard.', 6); }
      if (before !== h.mind.mood && !busy && !caught) {
        if (h.mind.mood === 'notice') { this.quiet = 0; this.sea.sound.cue('danger'); journal.learn('sidneyia', 1); hud.tip('<i>Sidneyia</i> has noticed you. Creep in beside a sponge, or hold ' + key('E', 'Dig') + ' to sink into the mud and lie still.', 6); }
        if (h.mind.mood === 'chase') journal.learn('sidneyia', 2);
        if (before === 'chase' && (h.mind.mood === 'search' || h.mind.mood === 'rest')) { this.truce = TRUCE * mode.peace; hud.tip(h.mind.mood === 'search' ? 'It has lost you. Stay out of sight.' : 'It has run out of breath. Move on while you can.', 4); if (this.hunters.reduce((n, x) => n + x.mind.escaped, 0) >= 2) journal.learn('sidneyia', 3); }
      }
      if (o.strike && !busy && !this.hidden) this.struck(h);
      if (h.steps !== b.steps) { h.steps = b.steps; if (d < 45 && b.steps % 2 === 0) this.sea.sound.step(1.5 * (1 - d / 45), 0.22, Math.sin(this.sea.controls.yaw + Math.PI - Math.atan2(b.position.x - me.x, b.position.z - me.z))); }
      const level = busy ? 0 : h.mind.mood === 'chase' ? 1 : h.mind.mood === 'notice' ? 0.75 : h.mind.mood === 'search' ? 0.35 : h === this.comes && prey.wanted ? 0.3 : 0;
      // One that comes looking is announced before it can see the player, so that there is time to get to cover.
      if (h === this.comes) { if (before !== 'roam' || busy || !prey.wanted) this.comes = null; else if (d < NEARS && !this.warned) { this.warned = true; if (!this.hidden) { this.sea.sound.cue('danger'); hud.tip('<i>Sidneyia</i> is coming this way. Stay near a sponge or some soft mud, and do not hurry.', 4.5); } } }
      if (level > threat) { threat = level; angle = Math.atan2(b.position.x - me.x, b.position.z - me.z); }
    }
    this.shoal.update(dt, [], { x: me.x, z: me.z }, 4.5, 75, 120);
    if (playing && this.shoal.list.some((f) => f.alive && Math.hypot(f.x - me.x, f.z - me.z) < 16 && this.onScreen(this.probe.set(f.x, f.y, f.z)))) journal.learn('pikaia', 1);
    // Anomalocaris passes overhead, and only a trilobite whose shell is still soft interests it.
    const above = this.overhead.update(dt, { x: me.x, y: player.position.y, z: me.z, speed: prey.speed, hidden: this.hidden, sheltered: this.overhead.covered(player.position), wanted: playing && !this.sea.calm && alive && life.soft > 0.15 && life.grace <= 0 }, this.eye);
    if (playing && above.near < 75 && this.onScreen(this.overhead.body.group.position)) { journal.learn('anomalocaris', 1); if (this.once('anomalocaris')) hud.tip(this.sea.calm ? '<i>Anomalocaris</i>, the largest hunter of this sea. In a calm sea it only passes by.' : '<i>Anomalocaris</i>. Your hard shell is no use to it, but stay under cover after a moult.', 6); }
    if (above.noticed) { this.quiet = 0; this.sea.sound.cue('danger'); hud.tip('<i>Anomalocaris</i> has seen your soft shell. Get between the sponges!', 5); }
    if (above.level > threat) { threat = above.level; angle = above.angle; }
    if (above.caught && alive) { life.die(); this.meal = null; this.letGo(); this.overheadTook = true; journal.learn('anomalocaris', 2); this.hit(); this.after(() => { if (!life.alive) this.card('Eaten by Anomalocaris', '<p>Your shell was still soft. Its limbs were too delicate for hard shell, but a freshly moulted trilobite was another matter.</p><p>Healed bites on trilobites have long been blamed on animals like this one. A 2023 study doubts that, so this meeting is our guess at how both could be true.</p><p class="proof"><b class="guess">Our guess</b><a href="https://doi.org/10.1098/rspb.2023.0638" target="_blank" rel="noopener">Bicknell and others, 2023</a></p>', 'Start again from your last moult'); }, 2.2); this.onSave(); }
    this.safe = threat < 0.5; this.show(dt, threat, angle);
    for (const s of this.sheds) if ((s.userData.age += dt) > 240) { this.root.remove(s); this.sheds.splice(this.sheds.indexOf(s), 1); break; }
    if (life.soft === 0 && life.stage > 0 && this.once('hard' + life.stage)) { if (this.time > 5) hud.tip('Your new shell has hardened.', 4); journal.learn('olenoides', 3); if (life.adult && this.finish === 0) this.finish = 2.5; }
    if (this.finish > 0 && (this.finish -= dt) <= 0) { this.finish = -1; this.grown(`<p>You are ${life.now.length} cm long, close to the largest <i>Olenoides</i> known. You ate ${life.eaten} meals and were eaten ${life.deaths === 1 ? 'once' : `${life.deaths} times`} on the way.</p><p><i>Sidneyia</i> will leave you alone now.</p>`, 'Keep exploring'); }
  }

  /** Cambroraster has turned the mud over: a worm may be left lying on top. */
  private raked = (x: number, z: number): void => {
    const p = this.player.position; if (this.life.stage < DIGS) { this.scraps.stir(x, z, p); return; } const w = this.worms.unearth(x, z, p); if (w && this.sea.controls.enabled && Math.hypot(x - p.x, z - p.z) < 45 && this.onScreen(this.probe.set(x, p.y, z)) && this.once('raked')) { this.sea.journal.learn('cambroraster', 1); this.sea.hud.tip('<i>Cambroraster</i> has raked up a worm. Follow behind it for easy food, and use its cloud of mud to hide.', 7); }
  };

  /** Seconds since anything was after the player, the hunter that comes to look for it, and whether that one has been announced. */ private quiet = 0; private comes: TrilobiteLife['hunters'][number] | null = null; private warned = false; private truce = 0; /** Nothing is after the player at this moment. */ private safe = true;
  /** After a long lull the closest hunter with nothing else on its mind comes to have a look. Whoever hides or keeps clear of it is not found. */
  private lure(x: number, z: number): void {
    const far = (h: TrilobiteLife['hunters'][number]) => Math.hypot(h.body.position.x - x, h.body.position.z - z), h = this.hunters.filter((h) => h.mind.mood === 'roam' && h.table.hunger.keen && !h.table.hunger.meal).sort((a, b) => far(a) - far(b))[0]; this.quiet -= 6; if (!h) return;
    const r = 5 + Math.random() * 7, a = Math.random() * 6.283; h.table.hunger.lure(h.mind, x + Math.cos(a) * r, z + Math.sin(a) * r); if (this.comes !== h) { this.comes = h; this.warned = far(h) < 22; }
  }

  /** Seconds since the last meal, seconds of digging for nothing, seconds until it may explain itself again, and the hop that is under way: how it began, and how long ago. */ private fast = 0; private vain = 0; private mute = 0; private hop = { on: false, near: false, rash: false, t: 9 }; private pressed = false; private rash = 0;
  /** Says why a key did nothing: digging in the wrong place, a pounce that missed, or a moult that is not due yet. */
  private advise(dt: number, want: Input, trying: boolean): void {
    const { player, life, worms, hop } = this, { hud, community } = this.sea, p = player.position, stage = life.stage, calm = this.safe, say = (text: string): void => { if (calm && this.mute <= 0) { this.mute = 9; hud.tip(text, 4); } };
    this.fast = life.adult || life.ready || this.meal || this.catch ? 0 : this.fast + dt; this.mute -= dt; const fresh = trying && !this.pressed, leaves = !trying && this.pressed; this.pressed = trying;
    if (fresh && !life.ready && !life.adult) say(life.soft > 0 ? 'You have only just moulted. This shell has to harden first.' : `Your shell still fits you. Eat ${life.now.food - life.food} more ${life.now.food - life.food === 1 ? 'meal' : 'meals'} before you moult.`);
    if (leaves && life.ready && life.moulting > 0.1) { this.mute = 0; say(`Keep holding ${key('F', 'Moult')} until you are out of your old shell.`); }
    // Digging where there is nothing to dig up. One that hides does not want to hear about it.
    const digs = want.dig && player.digging > 0.5 && !life.ready && !this.meal && life.soft <= 0 && life.wound <= 0; this.vain = digs && calm ? this.vain + dt : 0;
    if (this.vain > 1.5) { this.vain = 0; if (stage < DIGS) say('Your legs are too weak to dig up worms yet. Pick up the brown specks on the mud. Digging only hides you.'); else if (!life.adult) { const w = worms.list.find((w) => w.state === 'buried' && Math.hypot(w.x - p.x, w.z - p.z) < life.length * 0.6 + 1.5); say(w && Math.hypot(want.x, want.z) > 0.05 ? `Stand still, then hold ${key('E', 'Dig')}. You cannot dig a worm out while you walk.` : 'There is no worm right under you. Stop with your head on the amber specks, then dig.'); } }
    // A worm that felt it coming.
    if (stage >= DIGS && !this.gentle && worms.list.some((w) => w.state === 'buried' && !w.peeking && w.up > 0.3 && Math.hypot(w.x - p.x, w.z - p.z) < 4 + life.length * 1.5)) say(`The worm felt you hurry, and pulled back in. Stop on it and hold ${key('E', 'Dig')}, or walk up to the next one.`);
    // A hop that caught nothing.
    if (stage < HUNTS || life.adult) return; this.rash = player.altitude < 0.3 && !this.stealthy ? 0.8 : this.rash - dt; hop.t += dt;
    if (want.swim && player.altitude < 0.3 && !hop.on) { hop.on = true; hop.t = 0; hop.rash = this.rash > 0; hop.near = !!community.quarry(['marrella'], p, 6 + life.length * 1.6); }
    if (this.catch) hop.on = false; else if (hop.on && (hop.t > 1.6 || (hop.t > 0.4 && player.altitude < 0.1))) { hop.on = false; if (hop.near && !life.ready) say(hop.rash ? 'They saw you coming. Let them settle, then walk up without hurrying before you pounce.' : `Missed. Walk on until it is right in front of your head, then press ${key('Space', 'Swim')}.`); }
  }

  private picking = 0;
  /** The first food: scraps on the mud, picked up while it walks slowly over them. */
  private graze(dt: number, able: boolean): void {
    const { player, life } = this, young = life.stage < DIGS; this.scraps.sprite.visible = young; this.picking -= dt; if (!young) return;
    const slow = Math.hypot(player.velocity.x, player.velocity.z) < olenoides.walk * Math.pow(player.size, 0.35) * 1.1 && player.altitude < 0.4 && player.digging < 0.3;
    if (able && !slow && player.digging < 0.3 && this.mute <= 0 && this.scraps.list.some((c) => c.left > 0.2 && Math.hypot(c.x - player.position.x, c.z - player.position.z) < c.r)) { this.mute = 9; this.sea.hud.tip(player.altitude < 0.4 ? 'You are too fast to pick anything up. Slow down over the brown specks.' : 'The scraps lie on the mud. Come down and walk over them.', 4); }
    const got = this.scraps.update(dt, this.probe.set(player.position.x + Math.sin(player.yaw) * life.length * 0.2, player.position.y, player.position.z + Math.cos(player.yaw) * life.length * 0.2), able && slow ? 0.2 : 0, 0.5); if (got <= 0) return;
    this.picking = 0.3; this.fill += got; if ((this.nibble -= dt) < 0) { this.nibble = 0.4; this.sea.sound.step(0.5, 1.8); } if (this.fill >= SCRAP) { this.fill -= SCRAP; this.fed(''); }
  }
  /** A hop onto a small swimmer that comes close to the mud. */
  private pounce(dt: number, able: boolean): void {
    const { player, life } = this, { community, journal, sound } = this.sea, c = this.catch, s = Math.sin(player.yaw), k = Math.cos(player.yaw), p = player.position;
    if (c) {
      c.left -= dt / 1.7; const L = life.length * 0.46; community.web.hold(c.fish, { x: p.x + s * L, y: p.y - 0.15, z: p.z + k * L }, clamp(c.left, 0.05, 1), player.yaw + 1.5); if (!able) { this.letGo(); return; }
      if (c.left <= 0) { this.catch = null; community.web.take(c.fish); journal.learn('marrella', 1); journal.learn('marrella', 2); this.lesson.used(); this.fed('marrella', 2); } return;
    }
    if (!able || life.stage < HUNTS || life.ready || player.altitude < 0.25) return;
    const f = community.quarry(['marrella'], { x: p.x + s * life.length * 0.35, y: p.y, z: p.z + k * life.length * 0.35 }, 2.6) as Fish | null; if (!f) return;
    f.held = true; this.catch = { fish: f, left: 1 }; sound.cue('eat');
  }
  /** Drops what it has caught, which swims off. */
  private letGo(): void { if (this.catch) this.catch.fish.held = false; this.catch = null; }

  private fed(what: string, worth = 1): void {
    this.fast = 0; const { life } = this, { journal } = this.sea; if (life.soft > 0 && this.once('buildup')) this.sea.hud.tip(BUILDUP, 6); else if (life.wound > 0.2 && this.once('mend')) this.sea.hud.tip(MEND, 5); life.eat(worth); if (what === 'ottoia') { journal.learn('ottoia', 1); journal.learn('ottoia', 2); if (++this.dug >= 5) journal.learn('ottoia', 3); } if (what) journal.learn('olenoides', 2);
    if (life.ready) { this.sea.sound.cue('find'); if (this.safe) this.sea.hud.tip(`You have outgrown your shell. ${this.sea.calm ? 'Hold' : 'Find shelter, then hold'} ${key('F', 'Moult')} to shed it.`, 9); }
    this.onSave();
  }

  /** What to do in a new shell. From half grown on, the shadow above comes to look for it. */
  private get soften(): string { return this.life.stage < HUNTS ? 'One bite would kill you. Dig up worms where you can hide: every meal hardens it sooner.' : 'That draws <i>Anomalocaris</i>. Stay close to the sponges, or lie still in the mud. Every meal hardens it sooner.'; }
  private moulted(size: number, hurt = false): void {
    const { player, life } = this; player.size = size; this.sea.sound.cue('crack');
    const s = player.shed(this.husk); s.userData.age = 0; this.root.add(s); this.sheds.push(s);
    // It climbs out forwards, leaving the empty shell behind it.
    this.emerge = 1.2;
    this.sea.hud.toast(`<b>Moulted</b> You are now ${life.now.length} cm long.${hurt ? life.scar > 0 ? ' The bite in your shell is smaller now.' : ' The bite in your shell has grown back.' : ''}`); this.sea.hud.tip('Your new shell is soft. ' + (this.sea.calm ? 'It will harden in a while.' : this.soften), 8); if (!this.sea.calm && life.stage >= HUNTS) this.overhead.seek(); this.onSave();
  }

  private struck(h: { body: Walker; mind: Hunter }): void {
    const { life, player } = this, result = life.bite(); if (result === 'safe') return;
    this.sea.sound.cue('crack'); this.sea.journal.learn('sidneyia', 2); this.sea.journal.learn('sidneyia', 3); this.meal = null; this.letGo(); h.mind.feed(result === 'hurt' ? 5.5 : 14);
    this.hit();
    if (result === 'hurt') {
      const a = Math.atan2(player.position.x - h.body.position.x, player.position.z - h.body.position.z); player.velocity.x += Math.sin(a) * 16; player.velocity.z += Math.cos(a) * 16;
      this.sea.hud.tip('It bit a piece out of your shell. Another bite before you heal would kill you. Get away! The gap in your shell will close up over your next moults.', 9);
    } else {
      this.caught = new THREE.Vector3(); this.hunter = h.body;
      const soft = life.soft > 0.15;
      this.after(() => { if (!life.alive) this.card('Eaten by Sidneyia', `<p>${soft ? 'Your new shell was still soft. Moulting was one of the most dangerous moments in a trilobite’s life.' : 'Two bites were too many.'}</p><p>We know <i>Sidneyia</i> ate trilobites because pieces of them are still inside its fossils, collected in a pocket near the end of the gut.</p><p class="proof"><b class="fossil">Fossil evidence</b><a href="https://doi.org/10.1016/j.asd.2015.09.003" target="_blank" rel="noopener">Zacaï and others, 2016</a></p>`, life.stage ? 'Start again from your last moult' : 'Start again'); }, 2.2);
    }
    this.onSave();
  }
  private dug = 0; private hunter: Walker | null = null; private overheadTook = false; private probe = new THREE.Vector3();

  /** The end: held under the hunter's head, between its spiny leg bases. */
  private carried(dt: number): void {
    const h = this.hunter, p = this.player;
    if (this.overheadTook) { this.overhead.body.mouth(this.probe); p.position.lerp(this.probe, 1 - Math.exp(-14 * dt)); this.hold(dt); return; }
    if (!h || !this.caught) return;
    const x = h.position.x + Math.sin(h.yaw) * 2.6, z = h.position.z + Math.cos(h.yaw) * 2.6;
    p.position.x = damp(p.position.x, x, 5, dt); p.position.z = damp(p.position.z, z, 5, dt); this.hold(dt);
  }
  /** Anomalocaris has caught somebody else. */
  private feast(id: string): void { if (!this.life.alive || !this.sea.controls.enabled || this.overhead.move.position.distanceTo(this.player.position) > 85 || !this.onScreen(this.overhead.body.group.position)) return; this.sea.sound.cue('eat'); this.sea.journal.learn('anomalocaris', 1); if (this.once('feast')) this.sea.hud.tip(`<i>Anomalocaris</i> has caught <i>${CREATURES.find((c) => c.id === id)!.name}</i>. While it eats, it leaves you alone.`, 5); }
  private hold(dt: number): void { const p = this.player, at = p.position.clone(); p.velocity.set(0, 0, 0); p.stamina = 1; p.update(dt, { x: 0, z: 0, run: false, swim: false, dig: false }, () => {}); if (this.overheadTook) p.position.copy(at); p.tremble = 0; }

  /** What there is to eat at this size, for somebody who has not found anything for a while. */
  private get reminder(): string { const s = this.life.stage; return s < DIGS ? 'Follow the arrow to the brown specks, and walk slowly over them.' : `Look for amber specks and hold ${key('E', 'Dig')} right on them${s < HUNTS ? '.' : `, or walk up to a <i>Marrella</i> and press ${key('Space', 'Swim')} to pounce.`}`; }
  private show(dt: number, threat: number, angle: number): void {
    const { life, player } = this, { hud, controls } = this.sea;
    hud.text('stage', `${life.now.name}, ${life.length.toFixed(1)} cm`); hud.bar('growth', life.moulting > 0 ? life.moulting : life.full); hud.flag('growbar', 'ready', life.ready);
    hud.text('state', life.moulting > 0 ? 'Shedding your shell' : life.soft > 0 ? `${this.hidden ? 'Hidden, soft' : 'Soft'} shell: ${Math.ceil(life.soft * life.softTime)} s` : this.stung > 0 ? 'Stung: slow for a moment' : life.wound > 0 ? `${this.hidden ? 'Hidden, wounded' : 'Wounded'}: ${Math.ceil(life.wound * life.woundTime)} s` : life.adult ? life.task : `${this.hidden ? 'Hidden. ' : ''}${life.ready ? 'Ready to moult' : `Food ${life.food} of ${life.now.food}`}`);
    hud.flag('state', 'bad', !this.hidden && (life.soft > 0 || life.wound > 0)); hud.flag('state', 'good', this.hidden && life.hunted);
    hud.flag('moult', 'show', life.ready); hud.bar('stamina', player.stamina); hud.flag('effort', 'show', player.stamina < 0.98);
    this.compass(angle, life.alive ? threat : 0);
    if (controls.enabled) {
      if (life.scar > 0 && life.wound === 0 && threat === 0 && life.grace <= 0 && this.time > 3 && this.once('scar')) hud.tip('The gap in your shell is where <i>Sidneyia</i> bit you. It shrinks each time you moult. Real trilobites healed the same way.', 9);
      if (life.ready) hud.tip(`${this.sea.calm ? 'Hold' : 'Find shelter, then hold'} ${key('F', 'Moult')} to shed your shell.`);
      else if (life.stage < DIGS && life.eaten === 0) hud.tip('The brown specks are scraps of food on the mud. Walk slowly over them to eat.');
      else if (life.eaten === 0) hud.tip(`Amber specks rise from a buried worm. Stop on them and hold ${key('E', 'Dig')} until you have it.`);
      else if (threat === 0) hud.tip(this.lesson.update(dt, life.stage, life.soft > 0) || (this.fast > FAST && life.soft === 0 ? this.reminder : ''));
      hud.update(dt);
    }
  }
}
