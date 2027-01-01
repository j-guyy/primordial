import * as THREE from 'three/webgpu';
import { clamp, damp } from '../core/noise.ts';
import { Herd } from '../creature/flesh.ts';
import { Sprawler, SKIN, WalkerHide } from '../creature/joggins-walkers.ts';
import { $ } from '../ui/hud.ts';
import type { Body } from '../world/apart.ts';
import type { TideCompany } from '../world/garnett.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import type { Mark } from './legacy.ts';
import { Life, type Saved } from './life.ts';
import { Trace } from './ring.ts';
import { PETROLACOSAURUS_STAGES, SETTLE, SNAP, TideRunner } from './tide-runner.ts';
import { height, LAND, logOver, out, soft, solidAt } from './tide-wood.ts';

const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>', ME = '<i>Petrolacosaurus</i>', LOW = '“<i>Haptodus</i>”', GOLD = 0xffd27a, PALE = 0xffffff;
/** The food of each size, for the bar. */ const FOOD = ['Stuck insects', 'Insects of the swarms', 'Large winged insects', ''];

/** One life as Petrolacosaurus, from hatchling to grown, between the conifer wood and the flat that the tide uncovers. The rules are in `tide-runner.ts`. */
export class PetrolacosaurusLife extends Chapter<TideCompany> {
  readonly id = 'petrolacosaurus'; readonly buttons = { swim: 'Snap', dig: 'Lie flat', action: '', dash: 'Run' }; readonly keys = 'Space snap, Shift run, E lie flat or creep';
  readonly life: Life; readonly player = { position: new THREE.Vector3(), yaw: 0, altitude: 0 }; override readonly roam = { near: 60, far: 900, edge: LAND }; readonly rules: TideRunner;
  private bodies: { herd: Herd; art: Sprawler }[]; private pressed = false; private rings = [new Trace(), new Trace()]; private jaw = 0; private low = 0; private dead = 0; private meals = 0; private steps = 0;
  constructor(sea: Sea<TideCompany>, saved: Partial<Saved> | null) {
    super(sea); const low = sea.texture <= 512; this.life = new Life(saved, PETROLACOSAURUS_STAGES); this.rules = new TideRunner(this.life); this.bodies = [1, 0.5, 0].map((youth) => { const hide = new WalkerHide('petrolacosaurus', youth, low ? 0.6 : 1.4), herd = new Herd(hide, 1, SKIN.petrolacosaurus); herd.room = 0.1; this.root.add(herd.mesh); return { herd, art: new Sprawler(hide) }; }); this.root.add(...this.rings.map((r) => r.mesh)); this.begin(true);
  }
  private get body() { return this.bodies[Math.min(2, this.life.stage)]; }
  get view() { return { position: this.player.position, yaw: this.player.yaw, scale: this.life.length / 10.5, steps: this.steps, weight: 0.4, digging: 0, swimming: 0, foot: 0.25 }; }
  get dangers() { return []; } *outlines(): Generator<Body> { /* the rules keep everybody apart */ }
  override leave(): void { super.leave(); const c = this.sea.controls; c.solid = null; c.over = null; c.bushy = false; }

  begin(first = false): void {
    const { rules: R, sea, player: p } = this, m = R.me; R.calm = sea.calm; R.begin(); sea.community.rules = R; sea.community.gather(); sea.terrain.follow(m.x, m.z); p.position.set(m.x, m.y, m.z); p.yaw = m.yaw; this.jaw = this.low = this.dead = 0; this.body.art.reset(); const f = this.forage(); if (f) { this.face(f); m.yaw = p.yaw; } else sea.controls.reset(m.yaw); sea.controls.pitch = 0.3; this.closeCard(); this.after(() => this.brief(), first ? 0.6 : 1.2);
  }
  private brief(): void {
    const { life, sea: { hud } } = this; if (!life.alive) return; if (life.stage === 0) hud.tip('You have just hatched, and the tide is out. Small insects have come down on the wet mud and stick to it by their wings. You are so light that it carries you.', 8);
    if (life.stage === 1) hud.tip('You are heavier now, and soft mud gives way under you. It shines. Pale, dull sand is firm. Keep to it, or run, and you stay on top.', 8); if (life.stage === 2) hud.tip('Small insects no longer fill you. Large ones drink at the edge of the soft mud, and see you from afar. Come along the firm sand.', 8);
  }
  override forage(): Spot | null { const R = this.rules, f = R.food(); if (!f) return null; const q = R.route(f); this.goal = q.via ? 'Way over firm ground' : f.label; return q; }
  override newFood(): Spot | null { return this.meals < 2 ? this.forage() : null; }
  override get errand(): Mark | null { const { life, rules: R } = this; if (!life.alive || !life.ready || R.safe) return null; const q = R.route(R.refuge); return { x: q.x, z: q.z, label: 'Fallen trunk' }; }
  private get wet(): number { return this.rules.level; }

  update(dt: number): void {
    const { rules: R, sea, player: p, life } = this, { controls } = sea, reading = document.body.classList.contains('card'), playing = controls.enabled && !reading, i = controls.read(), m = R.me; R.calm = sea.calm; sea.community.rules = R; const under = !!logOver(m.x, m.z); controls.bushy = true; controls.over = (x, z) => Math.max(height(x, z), this.wet + 1); controls.solid = (x, y, z, room) => !under && solidAt(x, y, z, room);
    const press = controls.holding('Space', 'swim'), snap = press && !this.pressed; this.pressed = press; if (!(reading && life.alive)) R.update(dt, playing ? { x: i.x, z: i.z, run: controls.dash, creep: i.dig, snap } : { x: 0, z: 0, run: false, creep: false, snap: false }, playing);
    const e = 1 - Math.exp(-22 * dt); p.position.x += (m.x - p.position.x) * e; p.position.z += (m.z - p.position.z) * e; p.position.y = damp(p.position.y, m.y + life.length * 0.07, 9, dt); p.yaw = m.yaw; p.altitude = 0; if (playing && life.alive) controls.tilt(under ? 0.3 : 0.2, dt);
    for (const n of R.news.splice(0)) this.tell(n); const { level, who } = R.danger; this.compass(who ? Math.atan2(who.x - m.x, who.z - m.z) : 0, playing && life.alive ? level : 0);
    const late = !life.ready && (R.word === 'rising' || (R.word === 'low' && R.left < 7)) && out(m.x, m.z) > 40, to = R.bank; this.haven = !playing || !life.alive ? null : level > 0 && !R.hidden ? { way: Math.atan2(R.refuge.x - m.x, R.refuge.z - m.z), label: 'Gap under a trunk' } : late || m.stuck ? { way: Math.atan2(to.x - m.x, to.z - m.z), label: 'Dry land' } : null; this.draw(dt, i.dig); this.show(dt, playing);
  }

  private tell(n: string): void {
    const { life, sea, rules: R } = this, { hud, sound, journal } = sea, say = (id: string, text: string, t = 5) => { if (this.once(id)) hud.tip(text, t); }, size = life.stage, E = key('E', this.buttons.dig), run = key('Shift', this.buttons.dash), [what, by] = n.split(':'), page = by === 'ophiacodon' ? 'garnett-ophiacodont' : 'haptodus', BIG = by === 'ophiacodon' ? 'The tall-headed hunter' : LOW;
    if (n === 'snap') { this.jaw = 1; sound.step(0.5, 1.9); } if (n === 'missed') { sound.step(0.4, 2.3); say('missed' + size, size === 1 ? 'Missed. They dip and rise. Snap when a golden ring lies under one.' : size === 2 ? 'Missed. Come a step closer, and wait for the golden ring.' : 'Missed. Go a little closer, until the ring turns gold.', 4.5); }
    if (n === 'caught') { this.meals++; this.jaw = 0.8; sound.cue('eat'); journal.learn(this.id, life.eaten > 3 ? 2 : 1); this.onSave(); } if (n === 'stuck' || n === 'dance') journal.learn('garnett-swarm', life.eaten > 4 ? 3 : 2); if (n === 'drink') journal.learn('euchoroptera', this.meals > 3 ? 3 : 2); if (n === 'bark') { journal.learn('garnett-roach', this.meals > 4 ? 3 : 2); say('bark', 'Crunchy. They sit on the trunks at every tide, for when the flat is under water.', 4); }
    if (n === 'loose') say('loose', 'It tore itself free, but it will not get far. It comes down again close by.', 4); if (n === 'flew' && size === 2) say('flew', 'It saw you. It has gone to drink somewhere else. Rush the last stretch, along firm sand.', 5); if (n === 'puffed') { sound.step(0.5, 0.6); say('puffed', 'Out of breath. On soft mud you will sink now, so get to firm sand.', 5); }
    if (n === 'mired') { sound.cue('crack'); say('mired', `You are stuck in the mud! ${touch ? 'Hold' : 'Hold'} ${E} to lie flat and spread your weight, and crawl towards dull, pale ground.`, 7); } if (n === 'free') { sound.cue('find'); say('free', 'Free. Running keeps you on top of soft mud. Standing still lets you in.', 5); }
    if (what === 'tide') { if (by === 'soon') { sound.cue('danger'); if (out(R.me.x, R.me.z) > 0) hud.tip(this.once('soon') ? 'The others are leaving the flat. The water is coming! Go back to the wood.' : 'The water is coming.', 4.5); } if (by === 'rising' && out(R.me.x, R.me.z) > 0) sound.cue('danger'); if (by === 'high') say('high', 'High tide. The flat is gone for a while. Look for cockroaches on the trunks in the wood: they dodge round to the far side, but they tire.', 7); if (by === 'falling') { sound.cue('find'); say('falling', 'The water is going. New mud, and new insects on it.', 4); } }
    if (n === 'swept') { sound.cue('crack'); say('swept', 'The water lifts you off your feet, and carries you back to the wood.', 4.5); } if (n === 'ready') { sound.cue('find'); hud.tip('You are full. Crawl into the gap under a fallen trunk and keep still there until you have grown.', 6); }
    if (n === 'grown') { sound.cue('find'); this.meals = 0; hud.toast(`<b>${life.now.name}</b> You are ${Math.round(life.now.length)} cm long.`, 5); this.onSave(); if (life.adult) { life.legacy = 1; journal.learn(this.id, 3); this.onSave(); this.after(() => this.over(), 3.5); } else this.after(() => this.brief(), 2.5); }
    if (what === 'seen') { sound.cue('danger'); journal.learn(page, 1); say(n, `${BIG} has seen you. ${touch ? 'Use' : 'Hold'} ${run} and get under a fallen trunk, or out over soft mud: it is heavier than you.`, 5.5); } if (n === 'aims') { sound.cue('danger'); say('aims', 'It is about to strike. Dart aside!', 2); } if (n === 'strikes') sound.thud(0.5, 0, 70); if (n === 'dodged') { say('dodged', 'Missed! It needs a moment. Go!', 3); journal.learn('haptodus', 2); }
    if (n === 'bogged') { sound.cue('find'); say('bogged', 'It has sunk into the mud that carries you. It has to work itself free first.', 4.5); journal.learn('haptodus', 2); } if (n === 'shut') { sound.cue('find'); say('shut', 'It cannot fit in here. It gives up, and looks for somebody else.', 4); journal.learn('haptodus', 2); } if (n === 'lost') say('lost', 'It has lost you, and looks for somebody else.', 3.5);
    if (what === 'hurt') { this.hit(); sound.cue('crack'); journal.learn(page, 2); hud.tip('It caught you, but you tore yourself free. A second bite before that heals would be the end.', 5); } if (what === 'dead') { this.hit(); sound.cue('crack'); this.fallen(by === 'ophiacodon' ? 'Taken at the edge of the water' : 'Taken by “Haptodus”', by === 'ophiacodon' ? '<p>It walks along the bank as the water rises, when everybody comes back from the flat at once.</p><p>Bones of a relative of <i>Ophiacodon</i> were found at Garnett, but nobody has described them yet. What it hunted, and how, is not known.</p>' : `<p>It is heavier than you, and slower to start. Soft mud holds it, and it does not fit under the trunks.</p><p>${LOW} belongs to our own side of the family tree, the one that led to mammals. That it hunted ${ME} is likely, but no fossil shows it.</p>`); }
  }
  private fallen(title: string, html: string): void { this.onSave(); this.after(() => { if (!this.life.alive) this.card(title, html + GUESS, this.life.stage ? 'Start again from this size' : 'Start again'); }, 1.6); }
  private over(): void { const { life } = this; if (!life.alive || !this.sea.controls.enabled) return; this.card('Fully grown', `<p>You are 60 cm long, and more than half of that is tail. ${ME} is an early relative of reptiles, and nearly fifty of its skeletons were found near Garnett in Kansas.</p>${GUESS.replace('Our guess', 'Our guess: that it ran out over the mud at low tide to catch insects')}<p>This is the first piece of Garnett. The race against the water that ends this life, and the other animals you can play, are still to come.</p>`, 'Stay by the tide'); $('again').onclick = () => this.closeCard(); }

  private draw(dt: number, hold: boolean): void {
    const { rules: R, life, sea } = this, m = R.me, L = life.length, now = this.body, a = now.art, g = (x: number, z: number) => Math.max(sea.terrain.height(x, z) - soft(x, z) * 0.06 * L * 0.2 - m.sunk * L * 0.04, this.wet - L * 0.05), flat = (x: number, z: number) => sea.terrain.height(x, z), play = sea.controls.enabled && life.alive, strike = m.snap > 0 ? Math.sin(Math.PI * clamp(1 - m.snap / SNAP)) : 0; this.jaw = Math.max(0, this.jaw - dt * 3.6); this.low = damp(this.low, m.settle > 0.1 ? 1.2 : hold && life.alive ? 1 : 0, 7, dt); this.dead = damp(this.dead, life.alive ? 0 : 1, 3, dt); for (const b of this.bodies) b.herd.mesh.visible = b === now;
    a.stance.length = L; const was = a.steps, t = play && !life.adult ? R.prey : null, look = t ? clamp(Math.atan2(Math.sin(Math.atan2(t.x - m.x, t.z - m.z) - m.yaw), Math.cos(Math.atan2(t.x - m.x, t.z - m.z) - m.yaw)), -0.8, 0.8) * 0.7 : 0; a.update(dt, { x: m.x, y: m.y, z: m.z, yaw: m.yaw, jaw: Math.max(this.jaw, m.puffed ? 0.3 + 0.12 * Math.sin(R.clock * 11) : 0), crouch: Math.max(this.low, m.stuck ? 1.2 : 0), dead: this.dead, reach: strike, look }, g); if (a.steps > was) { this.steps += 0.5; const s = soft(m.x, m.z); sea.sound.step(0.06 + 0.16 * clamp(m.speed / (6 * L + 28)) + 0.1 * s, m.afloat ? 0.7 : 2.4 - 1.5 * s); } now.herd.show(0, a.stance, 0.6);
    // One ring lies round what a snap would reach, and another where to settle.
    const [mark, bed] = this.rings; if (t && m.snap <= 0) mark.lay({ height: flat }, t.x, t.z, t.size * 0.7 + L * 0.045, 0.3, GOLD, 0.9, 0.84); else { const f = play && !life.ready && !life.adult && this.meals < 3 ? R.food() : null; if (f && f.label !== 'Swarm' && Math.hypot(f.x - m.x, f.z - m.z) < L * 8 + 40) mark.lay({ height: flat }, f.x, f.z, 2.4 + L * 0.05, 0.3, PALE, 0.4, 0.88); else mark.hide(); }
    if (play && life.ready && R.safe) bed.lay({ height: flat }, m.x, m.z, L * 0.5 * (1.15 - 0.5 * clamp(m.settle / SETTLE)), 0.3, GOLD, 0.35 + 0.4 * clamp(m.settle / SETTLE), 0.92); else bed.hide();
  }
  private advice(): string {
    const { life: l, rules: R, sea } = this, m = R.me, E = key('E', this.buttons.dig), snap = key('Space', this.buttons.swim), run = key('Shift', this.buttons.dash); if (!l.alive || l.adult || sea.hud.danger > 0.8) return ''; if (m.stuck) return `Hold ${E} and crawl to firm ground.`; if (m.sunk > 0.45 && !m.afloat) return `You are sinking! ${m.puffed ? `Hold ${E} and crawl.` : `Hold ${run} and get out of there.`}`; if (l.ready) return R.safe ? 'Keep still.' : ''; if (R.danger.who || this.meals > 2) return '';
    if (R.prey) return `Press ${snap} to snap.`; const f = R.food(); if (f?.label === 'Swarm' && Math.hypot(f.x - m.x, f.z - m.z) < 70) return 'Stand under the swarm until one dips. Keep your feet moving.'; return '';
  }
  private show(dt: number, playing: boolean): void {
    const { life, rules: R, sea: { hud } } = this, m = R.me, hid = R.hidden, far = out(m.x, m.z) > 0, soon = far && R.word === 'low' && R.left < 20; hud.text('stage', `${life.now.name}, ${Math.round(life.length)} cm`); hud.bar('growth', life.adult ? 1 : life.ready && m.settle > 0 ? clamp(m.settle / SETTLE) : clamp(life.food / life.now.food)); hud.flag('growbar', 'ready', life.ready); hud.flag('energy', 'show', false); hud.flag('moult', 'show', false); hud.flag('state', 'bad', life.wound > 0 || m.puffed || m.stuck || soon || (far && R.word === 'rising')); hud.flag('state', 'good', hid && life.wound <= 0);
    hud.text('state', m.stuck ? 'Stuck in the mud' : life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : m.afloat ? 'Carried by the tide' : far && R.word === 'rising' ? 'The water is rising' : soon ? `Water in ${Math.ceil(R.left)} s` : m.puffed ? 'Out of breath' : hid ? 'Safe under here' : life.adult ? 'Fully grown' : life.ready ? 'Full: find a fallen trunk' : `${FOOD[life.stage]}: ${Math.floor(life.food)} of ${life.now.food}`); hud.bar('stamina', m.breath); hud.flag('effort', 'show', m.breath < 0.98); if (!playing) return; hud.tip(this.advice()); hud.update(dt);
  }
}
