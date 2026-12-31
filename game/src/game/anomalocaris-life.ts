import * as THREE from 'three/webgpu';
import { Chapter, closest, key, NUMB, STING, type Sea } from './chapter.ts';
import { Crowd, type Neighbour } from './crowd.ts';
import { ANOMALOCARIS_STAGES, Life, type Saved } from './life.ts';
import { inGrasp } from './raptor.ts';
import { anomalocarisFins, Radiodont } from '../creature/anomalocaris.ts';
import { olenoides } from '../creature/olenoides.ts';
import { sidneyia } from '../creature/sidneyia.ts';
import { CREATURES } from '../data/creatures.ts';
import { Swimmer } from '../creature/swimmer.ts';
import { ANOMALOCARIS } from '../data/swimmers.ts';
import { sheltered, Shoal, type Fish } from '../world/shoal.ts';
import { ARMOURED, FILLING, TINY, type Local } from '../world/community.ts';
import { clamp, damp } from '../core/noise.ts';
import { BIG } from '../world/bounds.ts';
import type { Body } from '../world/apart.ts';
import { scorpion, shoal, swimmer, walker } from '../world/bodies.ts';

const FULL = ANOMALOCARIS.length.value, EDGE = BIG;

/** One life as Anomalocaris: fast in open water, always hungry, with limbs that hard shell would ruin. */
export class AnomalocarisLife extends Chapter {
  readonly id = 'anomalocaris'; readonly buttons = { swim: 'Rise', dig: 'Dive', action: 'Grab', dash: 'Dash' }; readonly keys = 'Shift dash, F grab, Space rise, E dive';
  readonly life: Life; readonly player: Swimmer; readonly body: Radiodont; readonly shoal: Shoal; readonly crowd: Crowd;
  private snap = 0; private cool = 0; private was = false; private struck = false; private held: { fish?: Fish; walker?: Neighbour; local?: Local } | null = null; private done = false; private jaws = new THREE.Vector3(); private probe = new THREE.Vector3();

  constructor(sea: Sea, saved: Partial<Saved> | null) {
    super(sea); this.life = new Life(saved, ANOMALOCARIS_STAGES); this.player = new Swimmer(anomalocarisFins, sea.terrain, sea.solids); this.body = new Radiodont(sea.texture);
    this.shoal = new Shoal(sea.terrain, sea.rocks, sea.solids, 24, 4, 0, EDGE - 20); this.shoal.web = sea.community.web; this.crowd = new Crowd(sea); this.done = this.life.adult;
    for (const [length, soft] of [[7.5, false], [6, false], [7, true]] as const) this.crowd.add(olenoides, length, soft); this.crowd.add(sidneyia, 14);
    this.root.add(this.body.group, this.shoal.art.mesh, this.crowd.root); this.begin(true);
  }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow((this.life.length / 7.2) * 0.86, 0.86), steps: 0, weight: 0, digging: 0, swimming: clamp(p.speed / 40) }; }
  private get prey(): number { return clamp(this.life.length * 0.2, 2.6, 5.5); }

  readonly roam = { near: 45, far: 140, edge: EDGE - 20 };
  *outlines(): Generator<Body> { if (this.life.alive) yield swimmer(this.player, { player: true }); for (const n of this.crowd.list) if (n.gone <= 0 && !n.held) yield n.table ? scorpion(n, null) : walker(n.body); yield* shoal(this.shoal); }
  override get clasped() { const h = this.held; return [h?.fish, h?.walker?.body.position, h?.local?.fish, h?.local?.loner]; }
  get dangers() { return this.life.alive ? [this.threat(this.player.position, this.player.speed, 8 + this.life.length * 0.6)] : []; }

  begin(first = false): void {
    const { life, player, sea } = this; life.restart(); this.held = null; this.stung = 0; this.snap = 0;
    let x = 0, z = 0, yaw = 0.6; if (!first) { const a = Math.random() * 6.28, r = Math.random() * 450; x = Math.cos(a) * r; z = Math.sin(a) * r; yaw = Math.random() * 6.28; }
    player.size = life.length / FULL; sea.terrain.follow(x, z); player.place(x, z, yaw, 12); sea.controls.reset(yaw);
    for (let g = 0; g < 4; g++) this.shoal.settle(g, x, z, g ? 60 : 32, g ? 170 : 42, this.prey); for (const n of this.crowd.list) this.crowd.settle(n, x, z, 32, 130, EDGE); sea.community.gather(x, z, 30, 135, this.roam.edge); this.face(); this.closeCard();
  }
  override forage() { return closest(this.player.position, this.shoal.list.filter((f) => f.alive)); }

  update(dt: number): void {
    const { life, player, sea, body } = this, { controls, journal } = sea, playing = controls.enabled, alive = life.alive, input = controls.read(), action = alive && controls.holding('KeyF', 'moult');
    if (playing) { life.update(dt); if (!sea.calm && life.hunger(dt)) this.starved(); if (sea.calm) { life.energy = 1; life.wear = Math.max(0, life.wear - dt / 70); } } player.size = life.length / FULL; player.pace = (1 - 0.3 * life.soft) * (this.stung > 0 ? (1 + NUMB) / 2 : 1); this.stung = Math.max(0, this.stung - dt); sea.community.onRake = () => {};
    const moulting = life.ready && action && !this.held, split = life.moult(dt, moulting); if (split) this.moulted();
    let up = (input.swim ? 1 : 0) - (input.dig ? 1 : 0); const target = this.nearest();
    // A little help with height while sprinting at something, because judging depth on a flat screen is hard.
    if (up === 0 && player.dashing && target) up = clamp((target.y + life.length * 0.05 - player.position.y) / 5, -1, 1);
    if (alive) player.update(dt, moulting ? { x: 0, z: 0, up: 0, dash: false } : { x: input.x, z: input.z, up, dash: controls.dash }, sea.far, [...this.crowd.lumps(this.held?.walker), sea.community.lumps(), ...sea.community.bulky()]);
    else player.position.y = Math.max(sea.terrain.height(player.position.x, player.position.z) + 1.2 * player.size, player.position.y - dt * 3);

    // The grab: limbs snap shut a moment after the button goes down.
    this.cool -= dt; if (action && !this.was && !life.ready && this.cool <= 0 && !this.held && life.soft < 0.4) { this.snap = 0.5; this.cool = 1 + life.wear * 0.9; this.struck = false; } this.was = action;
    if (this.snap > 0) { this.snap -= dt; if (this.snap < 0.38 && !this.struck) { this.struck = this.close(); if (this.snap < 0.2) this.struck = true; } }
    body.grab = damp(body.grab, this.snap > 0 || this.held ? 1 : 0, 26, dt); body.reach = damp(body.reach, player.dashing ? 1 : 0.15, 6, dt); body.soft.value = life.soft;
    body.pose(dt, { position: player.position, yaw: player.yaw, pitch: player.pitch, turn: player.turn, size: player.size, phase: player.phase, effort: alive ? (player.dashing ? 1 : 0.35 + clamp(player.speed / 30) * 0.4) : 0 });

    const p = player.position, danger = { x: p.x, y: p.y, z: p.z, speed: player.speed, reach: 10 + life.length * 0.72 };
    this.shoal.update(dt, alive ? [danger] : [], p, this.prey, 95, 185); this.crowd.update(dt, p, this.eye, 170, EDGE);
    if (this.held) this.chew(dt);
    if (playing) {
      const seen = (at: THREE.Vector3, r: number) => at.distanceTo(p) < r + life.length && this.onScreen(at);
      for (const n of this.crowd.list) if (n.gone <= 0 && seen(n.body.position, 26)) journal.learn(n.body.anatomy === olenoides ? 'olenoides' : 'sidneyia', 1);
      if (this.shoal.list.some((f) => f.alive && seen(this.probe.set(f.x, f.y, f.z), 24))) journal.learn('pikaia', 1);
    }
    this.show(dt, target);
  }

  /** The closest thing ahead that is worth a dash. */
  private nearest(): { x: number; y: number; z: number; id: string } | null { let best: ReturnType<AnomalocarisLife['nearest']> = null, d = 60 + this.life.length; const p = this.player.position, y = this.player.yaw; for (const f of this.shoal.list) { if (!f.alive) continue; const x = f.x - p.x, z = f.z - p.z, l = Math.hypot(x, z); if (l < d && (x * Math.sin(y) + z * Math.cos(y)) / l > 0.55) { d = l; best = { x: f.x, y: f.y, z: f.z, id: 'pikaia' }; } }
    for (const a of this.sea.community.all()) { if (ARMOURED.has(a.id) || a.id === 'burgessomedusa' || a.length * (FILLING[a.id] ?? 1) < this.prey * 0.5) continue; const x = a.x - p.x, z = a.z - p.z, l = Math.hypot(x, z); if (l < d && (x * Math.sin(y) + z * Math.cos(y)) / l > 0.55) { d = l; best = a; } } return best; }
  private get reach() { const p = this.player.position; return { x: p.x, y: p.y, z: p.z, yaw: this.player.yaw, length: this.life.length, floor: 0 }; }

  /** Tries to close on something. Returns true once something was in the way of the limbs. */
  private close(): boolean {
    const { life, sea } = this, b = this.reach, ease = 1.05 - life.wear * 0.5; let hiding = false;
    for (const f of this.shoal.list) if (f.alive && inGrasp(b, f.x, f.y, f.z, ease)) { if (sheltered(sea.rocks, f.x, f.y, f.z, 1)) { hiding = true; continue; } this.held = { fish: f }; this.bitten(); return true; }
    for (const n of this.crowd.list) {
      const q = n.body.position; if (n.gone > 0 || n.held || !inGrasp(b, q.x, q.y, q.z, ease * 1.3)) continue;
      if (n.soft) { this.held = { walker: n }; this.bitten(); return true; }
      life.blunt(); this.hit(); sea.sound.cue('crack'); sea.journal.learn('anomalocaris', 1); sea.journal.learn('anomalocaris', 2); sea.journal.learn('anomalocaris', 3); sea.hud.tip(n.body.anatomy === olenoides ? 'Hard shell. Your limb spines are bent, and will be slow and clumsy for a while. Only a pale, freshly moulted trilobite is soft enough.' : '<i>Sidneyia</i> is far too tough. Your limb spines are bent.', 6); return true;
    }
    for (const a of sea.community.all()) {
      if (a.length < TINY || !inGrasp(b, a.x, a.y, a.z, ease)) continue; if (sea.community.hidden(a)) { hiding = true; continue; }
      if (a.id === 'burgessomedusa') { // mostly water, and it stings
        this.stung = this.cool = STING; life.snack(0.1); this.hit(); sea.journal.learn(a.id, 1); sea.journal.learn(a.id, 2); sea.hud.tip('<i>Burgessomedusa</i> is mostly water, and it stings. Your limbs are numb for a few seconds.', 5); return true;
      }
      if (!ARMOURED.has(a.id)) { this.held = { local: a }; this.bitten(); return true; }
      life.blunt(); this.hit(); sea.sound.cue('crack'); const c = CREATURES.find((x) => x.id === a.id)!; sea.journal.learn(a.id, 1); sea.hud.tip(`<i>${c.name}</i> is protected by ${a.id === 'haplophrentis' || a.id === 'elrathina' ? 'a hard shell' : a.id === 'cambroraster' ? 'a wide, stiff head shield' : 'stiff spines'}. Your limb spines are bent.`, 5); return true;
    }
    if (hiding) sea.hud.tip('It is down among the sponge stems, where your limbs cannot reach.', 3); return false;
  }
  private eatTime = 0;
  private bitten(): void { this.eatTime = 0.9 + this.life.wear; this.sea.sound.cue('eat'); }
  private chew(dt: number): void {
    const { held, life, sea } = this; if (!held) return; this.body.mouth(this.jaws); const at = this.jaws; this.eatTime -= dt; const left = clamp(this.eatTime / 0.9, 0.05, 1);
    if (held.fish) { const f = held.fish, i = this.shoal.list.indexOf(f); f.x = at.x; f.y = at.y; f.z = at.z; f.speed = 0; f.dart = 0; this.shoal.art.set(i, at, f.length * left, this.player.yaw + 1.4, 0, f.phase + performance.now() / 60, 1.4); }
    if (held.walker) { const w = held.walker.body; w.position.copy(at); w.group.visible = this.eatTime > 0.25; w.update(dt, { x: 0, z: 0, run: false, swim: false, dig: false }, () => {}); w.position.copy(at); }
    if (held.local) sea.community.hold(held.local, at, left, this.player.yaw + 1.4, performance.now() / 60);
    if (this.eatTime > 0) return;
    if (held.local) { // small fry keeps you going, but only a decent mouthful makes you grow
      const a = held.local, worth = (a.length * (FILLING[a.id] ?? 1)) / this.prey; sea.community.take(a); this.held = null; sea.journal.learn(a.id, 1); sea.journal.learn(a.id, 2); if (worth < 0.7) { life.snack(worth); if (this.once('snack')) sea.hud.tip('A small mouthful. It holds off hunger a little, but you need bigger prey to grow.', 5); this.onSave(); return; }
    }
    if (held.fish) this.shoal.take(held.fish); if (held.walker) { held.walker.gone = 25; life.catch(); } this.held = null; life.catch(); sea.journal.learn('anomalocaris', 1); sea.journal.learn('anomalocaris', 2); if (held.fish) sea.journal.learn('pikaia', 2);
    if (life.ready) { sea.sound.cue('find'); sea.hud.tip(`You have outgrown your skin. Hold ${key('F', 'Grab')} to shed it.`, 7); } this.onSave();
  }

  private moulted(): void {
    const { life, sea } = this; this.was = true; sea.sound.cue('crack'); sea.hud.toast(`<b>Moulted</b> You are now ${life.now.length} cm long.`); sea.hud.tip('Your new limbs are soft. You cannot grab until they harden.', 6); life.soft = 0.75; this.onSave();
    if (life.adult && !this.done) { this.done = true; this.after(() => { if (life.alive) this.grown(`<p>You are ${life.now.length} cm long without your front limbs and tail fan, one of the largest animals of the Cambrian. You made ${life.eaten} catches on the way.</p><p>For a long time this animal was thought to crush trilobites. Models of its limbs now suggest a fast hunter of soft prey in open water.</p><p class="proof"><b class="inferred">Inferred</b><a href="https://doi.org/10.1098/rspb.2023.0638" target="_blank" rel="noopener">Bicknell and others, 2023</a></p>`, 'Keep hunting'); }, 3); }
  }
  private starved(): void { const { life } = this; this.held = null; this.onSave(); this.after(() => { if (!life.alive) this.card('You starved', '<p>A large, fast hunter needs to eat often. Chasing prey into the sponges, or grabbing hard shells, costs more than it brings in.</p><p>How long <i>Anomalocaris</i> could really go without food is not known.</p><p class="proof"><b class="guess">Our guess</b></p>', life.stage ? 'Start again from your last moult' : 'Start again'); }, 1.8); }

  private show(dt: number, target: { id: string } | null): void {
    const { life, player } = this, { hud, controls } = this.sea;
    hud.text('stage', `${life.now.name}, ${life.length.toFixed(0)} cm`); hud.bar('growth', life.moulting > 0 ? life.moulting : life.full); hud.flag('growbar', 'ready', life.ready); hud.flag('energy', 'show', !this.sea.calm); hud.flag('moult', 'show', true); hud.bar('fuel', life.energy); hud.flag('energy', 'low', life.energy < 0.3);
    hud.text('state', life.moulting > 0 ? 'Shedding your skin' : life.soft > 0 ? `Soft limbs: ${Math.ceil(life.soft * 25)} s` : this.stung > 0 ? 'Limbs numb from a sting' : life.wear > 0.05 ? 'Limb spines bent' : life.energy < 0.3 ? 'Starving' : life.ready ? 'Ready to moult' : life.adult ? 'Fully grown' : `Catches ${life.food} of ${life.now.food}`); hud.flag('state', 'bad', life.soft > 0 || this.stung > 0 || life.wear > 0.05 || life.energy < 0.3); hud.flag('state', 'good', false);
    hud.bar('stamina', player.stamina); hud.flag('effort', 'show', player.stamina < 0.98); this.compass(0, 0);
    if (!controls.enabled) return;
    if (life.ready) hud.tip(`Hold ${key('F', 'Grab')} to shed your skin and grow.`);
    else if (life.eaten === 0) hud.tip(target ? `<i>${CREATURES.find((c) => c.id === target.id)!.name}</i> ahead. Dash with ${key('Shift', 'Dash')}, then ${key('F', 'Grab')} when one is just in front of your limbs.` : 'Hunt the soft swimmers near the bottom, in open water away from the sponges.');
    else hud.tip(''); hud.update(dt);
  }
}
