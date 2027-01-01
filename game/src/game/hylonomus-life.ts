import * as THREE from 'three/webgpu';
import { clamp, damp } from '../core/noise.ts';
import { Herd } from '../creature/flesh.ts';
import { Sprawler, SKIN, WalkerHide } from '../creature/joggins-walkers.ts';
import { $ } from '../ui/hud.ts';
import type { Body } from '../world/apart.ts';
import type { ForestCompany } from '../world/joggins.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import { footing, logOver, solidAt, WOOD } from './coal-forest.ts';
import { HollowTrees, HYLONOMUS_STAGES } from './hollow-trees.ts';
import type { Mark } from './legacy.ts';
import { Life, type Saved } from './life.ts';
import { Trace } from './ring.ts';

const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>', ME = '<i>Hylonomus</i>', BIG = '<i>Dendrerpeton</i>', GOLD = 0xffd27a, PALE = 0xffffff;
/** The food of each size, for the bar and the arrow. */ const FOOD = ['Insects', 'Millipedes', 'Winged insects', ''];

/** One life as Hylonomus, from hatchling to grown, among the hollow trees of Joggins. The rules are in `hollow-trees.ts`. */
export class HylonomusLife extends Chapter<ForestCompany> {
  readonly id = 'hylonomus'; readonly buttons = { swim: 'Pounce', dig: 'Creep', action: '', dash: 'Run' }; readonly keys = 'Space pounce, Shift run, E creep or sleep';
  readonly life: Life; readonly player = { position: new THREE.Vector3(), yaw: 0, altitude: 0 }; override readonly roam = { near: 60, far: 600, edge: WOOD }; readonly rules: HollowTrees;
  private bodies: { herd: Herd; art: Sprawler }[]; private pressed = false; private rings = [new Trace(), new Trace()]; private jaw = 0; private low = 0; private dead = 0; private meals = 0; private puffs: THREE.InstancedMesh; private cloud = { x: 0, y: 0, z: 0, t: 9 }; private steps = 0;
  constructor(sea: Sea<ForestCompany>, saved: Partial<Saved> | null) {
    super(sea); const low = sea.texture <= 512; this.life = new Life(saved, HYLONOMUS_STAGES); this.rules = new HollowTrees(this.life); this.bodies = [1, 0.45, 0].map((youth) => { const hide = new WalkerHide('hylonomus', youth, low ? 0.7 : 1.5), herd = new Herd(hide, 1, SKIN.hylonomus); herd.room = 0.1; this.root.add(herd.mesh); return { herd, art: new Sprawler(hide) }; });
    const mist = new THREE.MeshBasicMaterial({ color: 0xa88a3a, transparent: true, opacity: 0.16, depthWrite: false }); this.puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), mist, 14); this.puffs.frustumCulled = false; this.puffs.visible = false; this.root.add(this.puffs, ...this.rings.map((r) => r.mesh)); this.begin(true);
  }
  private get body() { return this.bodies[Math.min(2, this.life.stage)]; }
  get view() { return { position: this.player.position, yaw: this.player.yaw, scale: this.life.length / 9.5, steps: this.steps, weight: 0.4, digging: 0, swimming: 0, foot: 0.25 }; }
  get dangers() { return []; } *outlines(): Generator<Body> { /* the rules keep everybody apart */ }
  override leave(): void { super.leave(); const c = this.sea.controls; c.solid = null; c.over = null; c.bushy = false; }

  begin(first = false): void {
    const { rules: R, sea, player: p } = this, m = R.me; R.calm = sea.calm; R.begin(); sea.community.rules = R; sea.community.gather(); sea.terrain.follow(m.x, m.z); p.position.set(m.x, m.y, m.z); p.yaw = m.yaw; this.jaw = this.low = this.dead = 0; this.cloud.t = 9; this.body.art.reset(); const f = this.forage(); if (f && !R.den) { this.face(f); m.yaw = p.yaw; } else sea.controls.reset(m.yaw); sea.controls.pitch = 0.3; this.closeCard(); this.after(() => this.brief(), first ? 0.6 : 1.2);
  }
  private brief(): void {
    const { life, sea: { hud } } = this; if (!life.alive) return; if (life.stage === 0) hud.tip('You have just hatched, and you are as long as a finger. The dead leaves are full of insects. They leap away from anyone who hurries.', 8);
    if (life.stage === 1) hud.tip(`Insects no longer fill you. Millipedes do, but their sides spray something foul. Only the head is safe to bite.`, 8); if (life.stage === 2) hud.tip('Large winged insects sit on broken stems. They see you coming and fly off, but they like their seats. Be there, and still, when one comes back.', 8);
  }
  override forage(): Spot | null { const f = this.rules.food(); if (!f) return null; this.goal = f.label; return f; }
  override newFood(): Spot | null { return this.meals < 2 ? this.forage() : null; }
  override get errand(): Mark | null { const { life, rules: R } = this; if (!life.alive || !life.ready) return null; const d = R.den; return d && !d.taken ? null : { ...R.bed, label: 'Hollow tree' }; }

  update(dt: number): void {
    const { rules: R, sea, player: p, life } = this, { controls } = sea, reading = document.body.classList.contains('card'), playing = controls.enabled && !reading, i = controls.read(), m = R.me; R.calm = sea.calm; sea.community.rules = R; const inside = !!R.den, under = !!logOver(m.x, m.z); controls.bushy = true; controls.over = (x, z) => footing(x, z); controls.solid = (x, y, z, room) => !inside && !under && solidAt(x, y, z, room);
    const press = controls.holding('Space', 'swim'), leap = press && !this.pressed; this.pressed = press; if (!(reading && life.alive)) R.update(dt, playing ? { x: i.x, z: i.z, run: controls.dash, creep: i.dig, leap } : { x: 0, z: 0, run: false, creep: false, leap: false }, playing);
    const e = 1 - Math.exp(-22 * dt); p.position.x += (m.x - p.position.x) * e; p.position.z += (m.z - p.position.z) * e; p.position.y = damp(p.position.y, m.y + life.length * 0.05, 9, dt); p.yaw = m.yaw; p.altitude = 0; if (playing && life.alive) controls.tilt(inside || under ? 0.3 : 0.22, dt);
    for (const n of R.news.splice(0)) this.tell(n); const { level, who } = R.danger; this.compass(who ? Math.atan2(who.x - m.x, who.z - m.z) : 0, playing && life.alive ? level : 0);
    this.haven = playing && life.alive && level > 0 && !R.hidden ? this.out() : null; this.draw(dt, i.dig); this.show(dt, playing);
  }
  private out(): { way: number; label: string; plain?: boolean } { const R = this.rules, m = R.me, h = R.danger.who!, q = R.refuge, small = this.life.stage === 0; if (small || h.home) return { way: Math.atan2(m.x - h.x, m.z - h.z), label: `${this.where(h)}. Get away!`, plain: true }; return { way: Math.atan2(q.x - m.x, q.z - m.z), label: 'Narrow hiding place' }; }

  private tell(n: string): void {
    const { life, sea, rules: R } = this, { hud, sound, journal } = sea, say = (id: string, text: string, t = 5) => { if (this.once(id)) hud.tip(text, t); }, size = life.stage, E = key('E', this.buttons.dig), run = key('Shift', this.buttons.dash);
    if (n === 'leap') { this.jaw = 1; sound.step(0.7, 1.7); } if (n === 'missed') { sound.step(0.5, 2.3); say('missed' + size, size === 1 ? 'Missed. Come at it from the front, slowly.' : size === 2 ? 'Missed. Wait until it has folded its legs and sits.' : 'Missed, and the others have felt it. Creep closer first, until the ring turns gold.', 4.5); }
    if (n === 'caught') { this.meals++; this.jaw = 0.8; sound.cue('eat'); journal.learn(this.id, life.eaten > 3 ? 2 : 1); this.onSave(); } if (n === 'insect') journal.learn('litter-insect', life.eaten > 4 ? 3 : 2); if (n === 'winged') { journal.learn('brodia', this.meals > 3 ? 3 : 2); } if (n === 'millipede') { journal.learn('joggins-millipede', this.meals > 2 ? 3 : 2); say('head', 'Crunched from the head down. That way it never gets to spray.', 4); }
    if (n === 'held') { sound.cue('crack'); this.jaw = 0.5; say('held', 'You have it by the head. It swings away: get round to its head and bite once more!', 4); } if (n === 'sprayed') { sound.cue('crack'); this.hit(); const q = R.mouth; this.cloud = { x: q.x, y: footing(q.x, q.z) + 2, z: q.z, t: 0 }; say('sprayed', 'You bit its side, and it sprayed you. It stays rolled up for a while. Next time, go for the head.', 5); journal.learn('joggins-millipede', 1); }
    if (n === 'fled') say('fled', `It felt you coming. Hold ${E} and creep.`, 4); if (n === 'flew' && size === 2) say('flew', 'It will come back to a stem near here. Get close to one, and keep still.', 5); if (n === 'puffed') { sound.step(0.5, 0.6); say('puffed', 'Out of breath. Your body bends from side to side as you run, and that squeezes your lungs. Stop, and breathe.', 5.5); }
    if (n === 'ready') { sound.cue('find'); hud.tip(`You are full. Find a hollow tree with a narrow doorway, and sleep in there until you have grown.`, 6); } if (n === 'grown') { sound.cue('find'); this.meals = 0; hud.toast(`<b>${life.now.name}</b> You are ${Math.round(life.now.length)} cm long.`, 5); this.onSave(); if (life.adult) { life.legacy = 1; journal.learn(this.id, 3); this.onSave(); this.after(() => this.over(), 3.5); } else this.after(() => this.brief(), 2.5); }
    if (n === 'tracks') { journal.learn('dendrerpeton', 1); say('tracks', 'Look at the ground. Broad footprints lead into this hollow, and none come out. A wide doorway lets in more than you.', 6); } if (n === 'lodger') { sound.cue('danger'); say('lodger', 'Somebody lives here. Out!', 2); }
    if (n === 'felt') { sound.cue('danger'); journal.learn('joggins-scorpion', 1); say('felt', `A scorpion has felt your steps. Walk away from it, or hold ${E} and do not move: it feels you only while you move.`, 6); } if (n === 'seen') { sound.cue('danger'); journal.learn('dendrerpeton', 1); say('seen' + Math.min(1, size - 1), `${BIG} has seen you. ${touch ? 'Use' : 'Hold'} ${run} and get through a narrow doorway, or under a fallen trunk!`, 5); }
    if (n === 'aims') { sound.cue('danger'); say('aims', 'It is about to strike. Dart aside!', 2); } if (n === 'strikes') sound.thud(0.5, 0, 70); if (n === 'dodged') { say('dodged', 'Missed! It needs a moment. Go!', 3); journal.learn(size ? 'dendrerpeton' : 'joggins-scorpion', 2); } if (n === 'shut') { sound.cue('find'); say('shut', 'It cannot fit in here. It gives up, and looks for somebody else.', 4); journal.learn('dendrerpeton', 2); } if (n === 'lost') { say('lost', 'It has lost you, and looks for somebody else.', 3.5); journal.learn(size ? 'dendrerpeton' : 'joggins-scorpion', 2); }
    const [what, by] = n.split(':'); if (what === 'hurt') { this.hit(); sound.cue('crack'); hud.tip('It caught you, but you tore yourself free. A second bite before that heals would be the end.', 5); } if (what === 'dead') { this.hit(); sound.cue('crack'); this.fallen(by === 'scorpion' ? 'Stung by a scorpion' : by === 'lodger' ? 'The wrong hollow' : 'Taken by Dendrerpeton', by === 'scorpion' ? '<p>It felt every step you took through the leaves. Scorpions are known from Joggins, from pieces. That they hunted hatchlings is not.</p>' : by === 'lodger' ? `<p>A wide doorway is a door for everybody. Broad footprints led in, and none came out.</p><p>Many of these hollow trees held ${BIG} as well as ${ME}. Whether they lived in them or only died in them is still argued over.</p>` : `<p>It is stronger than you, but too broad for the narrow doorways. And you cannot run for long.</p><p>Who hunted ${ME} is not known. Droppings found in the trees hold bones of small four-legged animals.</p>`); }
  }
  private fallen(title: string, html: string): void { this.onSave(); this.after(() => { if (!this.life.alive) this.card(title, html + GUESS, this.life.stage ? 'Start again from this size' : 'Start again'); }, 1.6); }
  private over(): void { const { life } = this; if (!life.alive || !this.sea.controls.enabled) return; this.card('Fully grown', `<p>You are 22 cm long, tail and all. ${ME} is one of the oldest close relatives of reptiles that we know from bones, and it was found inside hollow trees like yours.</p>${GUESS.replace('Our guess', 'Our guess: that it slept and sheltered in them while it lived')}<p>This is the first piece of Joggins. The fire that ends this life, and the animals that share the forest, are still to come.</p>`, 'Stay in the forest'); $('again').onclick = () => this.closeCard(); }

  private draw(dt: number, hold: boolean): void {
    const { rules: R, life, sea } = this, m = R.me, L = life.length, now = this.body, a = now.art, g = (x: number, z: number) => Math.max(footing(x, z, sea.terrain.height(x, z)), -L * 0.045), play = sea.controls.enabled && life.alive; this.jaw = Math.max(0, this.jaw - dt * 3.2); this.low = damp(this.low, m.sleep > 0 ? 1.3 : hold && life.alive ? 1 : 0, 7, dt); this.dead = damp(this.dead, life.alive ? 0 : 1, 3, dt); for (const b of this.bodies) b.herd.mesh.visible = b === now;
    a.stance.length = L; const was = a.steps; a.update(dt, { x: m.x, y: m.y, z: m.z, yaw: m.yaw, jaw: Math.max(this.jaw, m.puffed ? 0.3 + 0.12 * Math.sin(R.clock * 11) : 0), crouch: this.low, air: m.air, dead: this.dead }, g); if (a.steps > was) { this.steps += 0.5; sea.sound.step(0.06 + 0.16 * clamp(m.speed / (6 * L + 28)), 2.6); } now.herd.show(0, a.stance, 0.6);
    // One ring lies round the prey that a pounce would reach, and another where the next step is: a golden one means now.
    const [mark, bed] = this.rings, t = play && m.leap <= 0 && !life.adult ? R.prey : null; if (t) mark.lay({ height: g }, t.x, t.z, t.r + L * 0.04, 0.25, GOLD, 0.85, 0.86); else { const f = play && !life.ready && !life.adult && life.stage === 1 ? R.food() : null; if (f && Math.hypot(f.x - m.x, f.z - m.z) < L * 7) mark.lay({ height: g }, f.x, f.z, 2.1, 0.25, PALE, 0.4, 0.88); else mark.hide(); } if (play && life.ready && R.den && !R.den.taken) bed.lay({ height: g }, R.den.x, R.den.z, Math.max(L * 0.5, 9) * (1.15 - 0.5 * m.sleep), 0.3, GOLD, 0.35 + 0.4 * m.sleep, 0.92); else bed.hide();
    const c = this.cloud; c.t += dt; this.puffs.visible = c.t < 2.2; if (this.puffs.visible) { const M = new THREE.Matrix4(); for (let i = 0; i < 14; i++) { const q = i * 2.4, d = 1 + c.t * 5 * (0.4 + (i % 5) / 5), s = (0.7 + c.t * 2.2) * (1 - c.t / 2.3) * (L / 12); this.puffs.setMatrixAt(i, M.makeScale(s, s, s).setPosition(c.x + Math.cos(q) * d, c.y + (i % 4) * 0.8 + c.t * 1.6, c.z + Math.sin(q) * d)); } this.puffs.instanceMatrix.needsUpdate = true; }
  }
  private advice(): string {
    const { life: l, rules: R, sea } = this, m = R.me, E = key('E', this.buttons.dig), pounce = key('Space', this.buttons.swim); if (!l.alive || l.adult || sea.hud.danger > 0.8) return ''; if (l.ready) return R.den && !R.den.taken ? `Hold ${E} to curl up and sleep.` : ''; if (R.danger.who) return this.life.stage ? '' : m.still > 0.25 ? 'Keep still. It feels nothing.' : ''; if (this.meals > 2) return '';
    const f = R.food(), near = f ? Math.hypot(f.x - m.x, f.z - m.z) : 1e9; if (R.prey) return l.stage === 1 ? `That is the head. Press ${pounce}!` : `Press ${pounce} to pounce.`; if (l.stage === 2 && near < 85) return 'Keep still beside the stem until it lands.'; if (near < m.speed * 0.5 + l.length * 5 + 26) return l.stage === 1 ? 'Get in front of it. The pale ring lies round its head.' : `Hold ${E} and creep up on it.`; return '';
  }
  private show(dt: number, playing: boolean): void {
    const { life, rules: R, sea: { hud } } = this, m = R.me, hid = R.hidden; hud.text('stage', `${life.now.name}, ${Math.round(life.length)} cm`); hud.bar('growth', life.adult ? 1 : life.ready && m.sleep > 0 ? m.sleep : clamp(life.food / life.now.food)); hud.flag('growbar', 'ready', life.ready); hud.flag('energy', 'show', false); hud.flag('moult', 'show', false); hud.flag('state', 'bad', life.wound > 0 || m.sprayed > 0 || m.puffed); hud.flag('state', 'good', hid && life.wound <= 0);
    hud.text('state', m.sprayed > 0 ? 'Sprayed! It burns' : life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : m.puffed ? 'Out of breath' : hid ? (R.safe ? 'Safe in here' : 'Out of sight') : life.adult ? 'Fully grown' : life.ready ? 'Full: find a hollow tree' : `${FOOD[life.stage]}: ${Math.floor(life.food)} of ${life.now.food}`); hud.bar('stamina', m.breath); hud.flag('effort', 'show', m.breath < 0.98); if (!playing) return; hud.tip(this.advice()); hud.update(dt);
  }
}
