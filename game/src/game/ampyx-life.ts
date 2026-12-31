import * as THREE from 'three/webgpu';
import { key, type Sea } from './chapter.ts';
import type { Mark } from './legacy.ts';
import { AMPYX_STAGES } from './fezouata.ts';
import { FezouataLife, GUESS, type Self } from './fezouata-life.ts';
import { Life, type Saved } from './life.ts';
import { Blind, BODY, CURRENT, LASTS, RAKE_PACE, type Member, type Ring, type Told } from './line.ts';
import { clamp, damp, rng, smooth, wrapAngle } from '../core/noise.ts';
import { fezouataFlock } from '../creature/fezouata.ts';
import type { Body } from '../world/apart.ts';
import type { FezouataCompany } from '../world/fezouata.ts';
import type { Phase } from '../world/storm.ts';
import { veil } from '../world/water.ts';

/** Food per meal, how far the breeding place is in half body lengths, how many follow at first, and how big the hunter is. */
const MEAL = 5.2, JOURNEY = 280, FOLLOW = 11, HUNTER = 6.5, RAKER = 95, KIN = 27;
const FOOD = [1, 0.45, 0.08], SCRAP = [1, 0.8, 0.3], LINE = [0.16, 0.5, 1], NEST = [0.42, 0.1, 0.4], NTH = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth', 'Eleventh', 'Twelfth'];
const PREF = 'primordial.clearview';
const WARNS: Told[] = ['chased', 'rake', 'raked', 'caught', 'foul', 'choked'];
/** What touching each of them is like, for one that cannot see. */
const FELT: Record<string, string> = {
  asaphellus: 'a smooth, broad back that slid away', anacheirurus: 'a small back with spines along its sides', megistaspis: 'the mud heave under something as big as a hill, ploughing past', marrellid: 'a flurry of thin legs that was gone at once', setapedites: 'something tiny that skipped away', cephalopod: 'soft arms and a hard, narrow shell', drepanoistodus: 'a slippery ribbon that wriggled off', babinka: 'two hard edges sticking out of the mud, that shut',
  choia: 'a low, stiff hat ringed with glassy needles', pirania: 'a thin stalk with blunt spikes all round', selkirkia: 'a stiff tube, half buried', rhopalocystis: 'a stalk that bent and stood up again', villebrunaster: 'many small feet, holding on', calvapilosa: 'a carpet of stiff hairs', plumulites: 'rows of little plates',
};

/** One life as Ampyx, which had no eyes: it feels the mud tremble, smells food, touches what is near, and gathers a line of its own kind, whose touch becomes its own. */
export class AmpyxLife extends FezouataLife {
  readonly id = 'ampyx'; readonly buttons = { swim: 'Stop', dig: '', action: 'View', dash: 'Hurry' }; readonly keys = 'Shift hurry, Space stop dead, F clearer view'; readonly life: Life; override readonly sees = false; sim = new Blind(1);
  private kin = fezouataFlock('ampyx', KIN, 1.3); private hunter = fezouataFlock('carcinosoma', 1, 1.1); private raker = fezouataFlock('falciscaris', 1, 1.1); readonly player: Self; private yaw_ = 0; private origin = { x: 0, z: 0 }; private k = 0.3; private shown = new THREE.Vector3(); private marks: { x: number; z: number; t: number }[] = []; private mark = 0; private r = rng(3); private spot = Float32Array.from({ length: 80 }, () => this.r()); private heardRings = new WeakSet<Ring>(); private was = false; private chew = 0; private probe = 0; private giant = { left: 45, clock: -1, x: 0, z: 0, yaw: 0 }; private nest = { x: 0, z: 0 }; private lastDt = 1 / 60; private lost = 0; private followers = 0; private lone = 0; private touching = 5; private act_ = false; /** Giants that are near already. */ private close = new WeakSet<object>(); private held: number[] = []; private cues = [0, 1, 2].map(() => ({ x: 0, z: 0, wide: 0.6 }));
  constructor(sea: Sea<FezouataCompany>, saved: Partial<Saved> | null) {
    super(sea, []); this.kin.exact.add(0); this.life = new Life(saved, AMPYX_STAGES); const me = this, position = new THREE.Vector3(); this.player = { position, get yaw() { return me.yaw_; }, set yaw(v: number) { me.yaw_ = me.sim.me.yaw = v; }, get altitude() { return 0; } }; this.root.add(this.kin.mesh, this.hunter.mesh, this.raker.mesh); try { veil.clear.value = localStorage.getItem(PREF) ? 1 : 0; } catch { /* storage can be blocked */ } this.begin(true);
  }
  get view() { return { position: this.player.position, yaw: this.yaw_, scale: this.k * 1.3, steps: Math.floor(this.sim.me.phase / 3), weight: 0.22, digging: this.chew * 0.3, swimming: 0 }; }
  override get young(): number { return this.followers; }
  protected override far(): void { this.roam.far = Math.max(30, 54 * this.k); this.roam.near = 8 * this.k; }
  protected body(): Body { const p = this.player.position, L = this.life.length; return { at: p, x: p.x, y: p.y, z: p.z, yaw: this.yaw_, pitch: 0, front: L * 0.5, back: L * 0.5, wide: L * 0.32, tall: L * 0.1, floor: true, player: true, firm: true }; }
  override *outlines(): Generator<Body> { if (this.life.alive) yield this.body(); }
  override begin(first = false): void { super.begin(first); this.sea.controls.pitch = 0.56; }
  override leave(): void { super.leave(); this.sea.controls.led = false; veil.on.value = 0; veil.press.value = 0; }
  private world(p: { x: number; z: number }) { return { x: this.origin.x + p.x * this.k, z: this.origin.z + p.z * this.k }; }
  private at(p: { x: number; z: number }, up = 0) { const w = this.world(p); return new THREE.Vector3(w.x, this.ground(w.x, w.z) + up * this.k, w.z); }

  protected settle(x: number, z: number, yaw: number): void {
    const s = this.life.stage, seed = 1 + Math.floor(Math.random() * 900); this.sim = new Blind(seed, s > 0); this.sim.raked = s > 0; this.sim.gathering = s > 1; this.touching = 5; this.urgent = -1; this.haven = null; this.held.length = 0; for (const c of this.cues) c.x = c.z = 0; this.k = this.life.length / 2; this.origin = { x, z }; this.yaw_ = this.sim.me.yaw = this.sim.line.length ? this.sim.me.yaw : yaw; this.marks.length = 0; this.followers = 0; this.lost = this.lone = 0; this.giant.left = 45; this.giant.clock = -1; this.player.position.copy(this.at(this.sim.me)); this.shown.copy(this.player.position); veil.on.value = 1; this.sim.onTell = (w) => this.told_(w);
  }
  /** The nearest food it can walk to. In the line the first one leads the way. */
  override forage() { const { sim } = this, me = sim.me, far = (p: { x: number; z: number }) => Math.hypot(p.x - me.x, p.z - me.z); if (this.life.adult || sim.joined > 0) return null; const p = sim.patches(me).filter((q) => q.left > 0.1).sort((a, b) => far(a) - far(b))[0]; return p ? this.at(p) : null; }
  /** Until when nothing lesser may take the place of a warning. */ private urgent = -1;
  private told_(w: Told): void {
    const { sea: { hud, sound, journal }, life } = this; if (!life.alive || !this.sea.controls.enabled) return; const say = (t: string, s = 4) => hud.tip(t, s), now = this.sim.time;
    if (w === 'crumb') { sound.cue('eat'); if (this.once('crumb')) say(this.sim.joined > 0 ? 'That is it. Keep leaning out to the bright scraps on either side.' : 'A loose scrap. More of these bright ones lie on your way.', 4); return; }
    if (WARNS.includes(w)) this.urgent = now + 5; else if (this.pressed && !['gone', 'passed'].includes(w)) { if (w === 'joined' || w === 'stray') sound.cue('find'); return; } else if (w === 'gone' || w === 'passed') this.urgent = -1;
    if (w === 'joined') { sound.cue('find'); journal.learn('ampyx', 1); say(`You are in the line. The feet ahead kick up bright scraps: lean left or right to pick them up. ${LEAVE} to leave.`, 8); } else if (w === 'lead') { sound.cue('find'); say('You lead the line. You reach food first, and danger too. Turn gently, or the line breaks.', 7); }
    else if (w === 'front') { sound.cue('find'); say('You are big enough to lead. They fall in behind you: take them to the orange arc, and turn gently, or the line breaks.', 8); }
    else if (w === 'left') { if (this.quest !== 1) say('You let go of the line. The blue arc shows where it went.'); } else if (w === 'broke') say('Too sharp a turn. The end of the line let go. Walk past them again, and they fall back in.'); else if (w === 'chased') { sound.cue('danger'); say('It feels your steps. Stop dead, and do not move until the beat fades.', 5); } else if (w === 'gone') { journal.learn('carcinosoma', 1); say('It has lost you, and is groping for something else.'); } else if (w === 'snatched') say('It took one from the line.'); else if (w === 'stray') { sound.cue('find'); if (this.once('stray')) say('It felt you pass, and fell in at the end. Every one that follows feels the mud for you: the longer the line, the more you know.', 8); } else if (w === 'newline') say('Many small feet, not far off: another line of your kind.', 5); else if (w === 'torn') say('The surge tore the last one off the line. Stand still, and the line holds together.', 5);
    else if (w === 'finished') { if (!life.adult) say(this.once('finished') ? 'You have eaten this patch up, so its orange specks are gone. Walk on to the next one: the orange arc and the arrow show the way.' : 'Patch eaten up. On to the next one.', this.told.has('again') ? 3 : 7); this.told.add('again'); }
    else if (w === 'ask') { if (this.once('ask')) say('The red arc is a young sea scorpion, feeling for steps. You can go on eating, but if the beat gets close, stand still.', 7); }
    else if (w === 'foul') say(this.once('foul') ? 'This black mud holds no oxygen. The bar that is falling is your oxygen, not your food: get out, and it fills again.' : 'No oxygen here: get out of the black mud.', this.told.has('foul2') ? 4 : 7), this.told.add('foul2'); else if (w === 'choked') this.kill('No oxygen left', `<p>Just under the surface, the mud of this sea held no oxygen, and in places that reached the top.</p><p>That is one reason why soft bodies were kept here at all. How long a small trilobite could bear it is our guess.</p>${GUESS}`);
    else if (w === 'rake') { sound.cue('danger'); if (this.once('rake')) say('A deep, slow beat: a giant is raking the mud, straight along the dark lane. Get out of it, sideways.', 8); else say('The giant is raking this way. Leave the dark lane, sideways.', 6); } else if (w === 'passed') { journal.learn('falciscaris', 1); say('It has passed. It has turned up fresh food along its lane.', 6); }
    else if (w === 'caught') { journal.learn('carcinosoma', 1); this.wounded('Caught, but a spine snapped and you got away. Once more before you heal would be the end.', 'Caught by a young sea scorpion', `<p>It had followed the trembling of your steps.</p><p>Its limb spines and the toothed base of one limb are known. That it hunted trilobites by feeling for them is our guess.</p>${GUESS}`); }
    else if (w === 'raked') { journal.learn('falciscaris', 2); this.wounded('The rake went right over you. A second time before you heal would be the end.', 'Raked up by Falciscaris', `<p>Its long, curved spines went through the mud like a rake, and you were in the lane.</p><p>The shape of its front limbs shows that it raked the sea floor. What it kept of what it raked up is our guess.</p>${GUESS}`); }
  }

  protected live(dt: number, playing: boolean): void {
    this.sim.strewn = this.life.stage === 1 || this.life.stage === 2; const { sim, sea, life } = this, C = sea.community, c = sea.controls, i = c.read(), me = sim.me, p = this.player.position, able = playing && life.alive && !this.dying, S = C.storm; this.lastDt = dt; this.act_ = able; veil.on.value = damp(veil.on.value, document.body.classList.contains('ending') ? 0 : 1, 3, dt); for (const t of C.small.list) if (t.id === 'ampyx') t.gone = 5; // the only lines here are those that can be joined
    // Big walkers feel it too, and go round it. Of those the size of a hill only one comes by at a time, and it keeps its distance: nothing that big stands over it or its line.
    let hills = 0; for (const t of C.small.list) {
      if (t.gone > 0 || t.length < life.length * 1.9 || t.speed === 0 && t.length < life.length * 4) continue; const x = t.x - p.x, z = t.z - p.z, d = Math.hypot(x, z) || 1e-3, huge = t.length > life.length * 8 && t.length > 15; if (huge && ++hills > 1) { t.gone = 5; continue; }
      const room = huge ? t.length * 0.5 + 13 * this.k : t.length * 0.75 + 8 * this.k; if (d > room) { this.close.delete(t); continue; } if (t.need.doing !== 'roam') t.need.startle(); t.goal = Math.atan2(x, z); t.timer = Math.max(t.timer, 0.6); if (!huge) continue;
      const more = t.length * 0.5 + 6 * this.k - d; if (more > 0) { const by = this.close.has(t) ? Math.min(more, 9 * dt) : more; t.x += x / d * by; t.z += z / d * by; } this.close.add(t);
    }
    // It grows without moving, and whatever pushed it since the last frame has moved it.
    me.x += (p.x - this.shown.x) / this.k; me.z += (p.z - this.shown.z) / this.k; const w = this.world(me), k = life.length / 2; this.k = k; this.origin.x = w.x - me.x * k; this.origin.z = w.z - me.z * k;
    const press = able && c.holding('KeyF', 'moult'); if (press && !this.was) { veil.clear.value = veil.clear.value ? 0 : 1; try { if (veil.clear.value) localStorage.setItem(PREF, '1'); else localStorage.removeItem(PREF); } catch { /* storage can be blocked */ } sea.hud.tip(veil.clear.value ? 'Brighter view: the mud stands out more, and you feel farther.' : 'Softer view.', 3); } this.was = press;
    if (able) {
      sim.calm = sea.calm || life.grace > 6 || life.stage === 0 && life.eaten < 2; /* nothing hunts it until it has learned to eat */ const was = sim.food; sim.update(dt, { x: i.x, z: i.z, hurry: c.dash, still: i.swim }); sim.drag(dt, S.x, S.z, S.push); this.part += (sim.food - was) / (MEAL * (1 + 0.1 * life.stage)); while (this.part >= 1) { this.part--; this.fed(); }
      if (S.push > 0.5 && sim.joined < 0) { this.lone += dt; if (this.lone > 6 && life.batter()) { this.hit(); sea.hud.tip('You were tumbled along the floor on your own. In a line, animals like you may have held together.', 6); } } else this.lone = 0;
      if (life.ready) { life.grow(); this.part = 0; this.urgent = -1; if (life.stage === 1) { sim.lines = true; sim.raked = true; sim.callRake(70); sim.gatherLine(8, 26); } sim.gathering = life.stage > 1; if (life.stage === 2 && sim.joined > 0) sim.lead(); this.bigger('You have shed your skin', [``, ` The food bar starts again: ${life.now.food} meals to your next size. The blue arc and blue dots lead to a line of your own kind.`, ` The food bar starts again: ${life.now.food} meals to your next size. Now you lead a line of your own: pass close to lone ones, and they fall in behind you.`, ' No more meals to count: now you have a journey to make.'][life.stage]); }
    } else me.speed = damp(me.speed, 0, 6, dt);
    const q = this.world(me); for (const o of sea.rocks) { const x = q.x - o.x, z = q.z - o.z, d = Math.hypot(x, z), r = o.r + life.length * 0.35; if (d < r && d > 1e-4) { q.x = o.x + x / d * r; q.z = o.z + z / d * r; } } p.set(q.x, 0, q.z); sea.near(p, 0); me.x = (p.x - this.origin.x) / k; me.z = (p.z - this.origin.z) / k; p.y = this.ground(p.x, p.z) + 0.02 * life.length; this.shown.copy(p); this.yaw_ = me.yaw;
    const h = sim.hunter; this.hidden = able && h.target === me && (h.mood === 'chase' || h.mood === 'search') && me.speed < 0.35; const n = sim.joined; const line = this.hidden ? 'Still' : sim.stale > 0.25 ? 'No oxygen here' : life.wound > 0 ? '' : sim.eating && n <= 0 && !life.adult ? 'eating' : n === 0 ? sim.line.length > 1 ? `Leading ${sim.line.length - 1}` : '' : n > 0 ? (n === sim.line.length - 1 ? 'Last in the line' : `${NTH[n] ?? 'Far back'} of ${sim.line.length}`) : ''; this.state = !line || life.adult || this.hidden || sim.stale > 0.25 ? line : `Food ${life.food} of ${life.now.food}, ${line.toLowerCase()}`;
    if (n > 0) this.told.add('joined'); this.haven = this.wayOut(able); sea.controls.led = able && n > 0; this.chew = damp(this.chew, sim.eating && able ? 1 : 0, 6, dt); sea.sound.flow(this.chew * 0.6, 0.1); if (n >= 0) this.followers = n === 0 ? sim.line.length - 1 : Math.max(this.followers, 1); if (!able) return; this.feel(dt); if (life.stage > 0) this.shade(dt); if (this.quest === 1) this.march(dt);
  }
  /** Touching somebody is the only way to know them. */
  private feel(dt: number): void {
    if ((this.probe -= dt) > 0) return; this.probe = 0.25; const p = this.player.position, L = this.life.length, { journal, hud } = this.sea;
    for (const t of this.sea.community.small.list) if (t.gone <= 0 && FELT[t.id] && Math.hypot(t.x - p.x, t.z - p.z) < t.length * 0.5 + L * (t.id === 'megistaspis' ? 17 : 1.1) && Math.abs(t.y - p.y) < t.length * 0.4 + L * 1.5) { if (journal.of(t.id) === 0) { journal.learn(t.id, 1); if (hud.busy || hud.danger > 0.2 || this.pressed) { this.probe = 1; return; } hud.tip(`You felt ${FELT[t.id]}. It was <i>${this.called(t.id)}</i>.`, 5); this.probe = 3; return; } journal.watch(t.id, 'ampyx', 0.25); }
  }
  /** Now and then a giant filter feeder passes high overhead. It pushes the water down, slowly, and does no harm. */
  private shade(dt: number): void {
    const g = this.giant, me = this.sim.me; if (g.clock < 0) { if (this.sim.rake || this.pressed || (g.left -= dt) > 0) return; Object.assign(g, { clock: 0, x: me.x, z: me.z, yaw: Math.random() * 6.28 }); this.sea.hud.tip('The water presses down, slowly, over everything at once. Something huge is passing far above. It is not after you.', 7); this.sea.sound.thud(0.5, 0, 34); return; }
    if ((g.clock += dt) > 9) { g.clock = -1; g.left = 420; this.sea.journal.learn('aegirocassis', 1); }
  }
  /** Something is after it, or it is in a bad place: no other news may take the place of what to do about that. */
  private get pressed(): boolean { const h = this.sim.hunter; return this.sim.time < this.urgent || !!this.haven || h.target === this.sim.me && (h.mood === 'chase' || h.mood === 'search'); }
  /** The nearest way out of the lane that is raked, or out of black mud. */
  private wayOut(able: boolean): { way: number; label: string } | null {
    const { sim } = this, me = sim.me, K = sim.rake; if (!able) return null;
    if (K && K.clock < 0.6 && sim.lane(me) < K.wide / 2 + 1) { const side = (me.x - K.x) * Math.cos(K.yaw) - (me.z - K.z) * Math.sin(K.yaw) >= 0 ? 1 : -1; return { way: Math.atan2(Math.cos(K.yaw) * side, -Math.sin(K.yaw) * side), label: 'Out of the lane' }; }
    if (sim.stale > 0.2) { const b = sim.bad(me).sort((u, v) => Math.hypot(u.x - me.x, u.z - me.z) - u.r - Math.hypot(v.x - me.x, v.z - me.z) + v.r)[0]; if (b) return { way: Math.atan2(me.x - b.x, me.z - b.z), label: 'Clean mud' }; }
    return null;
  }
  /** The first line to join, and at the end the meeting place. */
  override get errand(): Mark | null {
    const { sim, life } = this; if (!life.alive || this.dying) return null; if (this.quest === 1) return { ...this.at(this.nest), label: 'Meeting place' } as Mark;
    const tail = sim.line[sim.line.length - 1]; if (life.stage !== 1 || sim.joined >= 0 || !tail || this.told.has('joined')) return null; return { ...this.at(tail), label: 'End of the line' } as Mark;
  }
  protected override menace(): [number, number] { const h = this.sim.hunter, me = this.sim.me, K = this.sim.rake; if (K && K.clock < 0 && this.sim.lane(me) < K.wide / 2) return [clamp(1 + K.clock / 9, 0.3, 1), K.yaw + Math.PI]; if (h.target !== me || (h.mood !== 'chase' && h.mood !== 'search')) return [0, 0]; return [clamp(1.25 - Math.hypot(h.x - me.x, h.z - me.z) / 26, 0.2, 1), Math.atan2(h.x - me.x, h.z - me.z)]; }
  protected escape(): string { return ''; }

  protected embark(): void {
    const { sim, sea } = this, p = this.player.position, out = Math.hypot(p.x, p.z), way = out > 120 ? Math.atan2(-p.x, -p.z) : this.sim.me.yaw; this.told.delete('gale'); this.nest = { x: sim.me.x + Math.sin(way) * JOURNEY, z: sim.me.z + Math.cos(way) * JOURNEY }; const n = Math.max(FOLLOW, sim.joined === 0 ? sim.line.length - 1 : 0); if (sim.joined !== 0 || sim.line.length - 1 < n) sim.leadLine(n); sim.callRake(40); this.lost = 0; this.followers = n; sea.controls.turnTo(way);
    sea.sound.cue('find'); sea.hud.tip(`A new smell: very many of your own kind, all in one place. ${this.followers} others are behind you. Lead them there, gently, and gather more on the way.`, 9);
  }
  private march(dt: number): void {
    const { sim, sea, nest: N } = this, me = sim.me, d = Math.hypot(N.x - me.x, N.z - me.z); this.aim = { way: Math.atan2(N.x - me.x, N.z - me.z), label: `Meeting place, ${Math.round(d / BODY)} lengths` }; if (d < JOURNEY * 0.55 && this.once('gale')) sea.community.storm.start();
    // Left alone, those that are still near find each other again, but not all of them.
    if (sim.joined !== 0) { if ((this.lost += dt) > 7 && sim.hunter.mood !== 'chase') { this.lost = 0; const n = Math.max(1, this.followers - 3); sim.leadLine(n); this.followers = n; sea.hud.tip(`${n === 1 ? 'One' : n} of them found you again, and fell in behind you.`, 5); } } else this.lost = 0;
    if (d > 11) return; const n = Math.max(0, sim.line.length - 1); this.followers = n; this.complete(`<p>You led <b>${n === 1 ? 'one other' : `${n} others`}</b> to the meeting place.</p><p>Lines like this one are real fossils. One idea is that these trilobites were on their way to a place to breed, all together. Another is that a storm had set them moving.</p>`, 'Stay a while');
  }
  protected stormy(phase: Phase): void { const { hud, sound } = this.sea; if (this.pressed) return; if (phase === 'warning') { sound.cue('danger'); hud.tip(this.sim.lines ? 'The whole floor hums. A storm is coming. Get into a line, or gather yours behind you.' : 'The whole floor hums. A storm is coming.', 8); } if (phase === 'surge') hud.tip(`The surge. ${key('Space', 'Stop')} makes the whole line stand still, and it holds together.`, 7); if (phase === 'clearing') hud.tip('The water slows down again.', 4); }
  protected override gauge() { return { label: 'Oxygen', level: this.sim.breath, show: this.sim.breath < 0.985 }; }
  protected advice(threat: number): string {
    const { sim, life } = this; if (sim.rake && this.haven) return 'Get out of the dark lane, sideways.'; if (threat > 0.2) return this.hidden ? 'Stay still. It feels steps, not you.' : touchStop(); if (sim.stale > 0.25) return 'Turn back to clean mud.'; if (this.quest === 1) return sim.joined === 0 ? 'Follow the blue arc and the arrow to the meeting place. Turn gently, and go round the black mud.' : 'Wait: the others are finding you again.'; if (life.adult) return this.quest ? 'You are full grown.' : 'You are full grown. A new smell is on its way: your last journey begins soon.';
    const n = sim.joined, fast = this.sea.controls.dash, left = `Eat to grow: ${life.food} of ${life.now.food} meals.`, on = sim.patches(sim.me).some((p) => p.left > 0.05 && Math.hypot(p.x - sim.me.x, p.z - sim.me.z) < p.r);
    if (on && fast && !sim.eating) return `Too fast to eat. Let go of ${key('Shift', 'Hurry')} while you are on the orange specks.`;
    if (n > 0) return `${left} Lean left or right to the bright scraps that the others kick up. ${LEAVE} to leave the line.`;
    if (sim.eating) return life.stage === 0 && life.food < 2 ? `You are eating. The orange specks shrink because you eat them, and your food bar fills. Stay on them until they are gone.` : `${left} You are eating: stay until the orange specks are gone.`;
    if (life.stage === 0) return life.food === 0 ? `Your goal: eat ${life.now.food} meals to grow. You have no eyes, so follow the smell: the orange arc and the arrow lead to orange specks in the mud. Walk onto them.` : `${left} Follow the orange arc to the next specks.${life.food < 4 ? ' Stand still, and you feel farther.' : ''}`;
    if (n === 0) return `${left} You lead: take your line to the orange arc, and turn gently.`;
    if (life.stage === 1) return `${left} Follow the orange arc to food, or the blue arc to the end of a line of your own kind: the ones ahead kick up more food.`; return `${left} Pass close to lone ones of your kind, and they fall in behind you. With a line you eat faster.`;
  }

  /** The arcs of the ring. They swing and fade smoothly, however fast what they point at changes. */
  private point(dt: number): void {
    const { sim } = this, me = sim.me, h = sim.hunter, K = sim.rake, far = (p: { x: number; z: number }) => Math.hypot(p.x - me.x, p.z - me.z), set = (i: number, p: { x: number; z: number } | null, power: number, wide: number) => { const c = this.cues[i], d = p ? Math.max(far(p), 0.01) : 1, x = p ? (p.x - me.x) / d * power : 0, z = p ? (p.z - me.z) / d * power : 0; c.x = damp(c.x, x, 2.6, dt); c.z = damp(c.z, z, 2.6, dt); if (p) c.wide = damp(c.wide, wide, 2, dt); const s = Math.hypot(c.x, c.z), v = (veil.cues as any).array[i] as THREE.Vector4; v.set(c.x / Math.max(s, 1e-4), c.z / Math.max(s, 1e-4), clamp(s), c.wide); }, on = this.life.alive && !this.dying;
    const meal = on && !this.life.adult && sim.joined < 1 ? sim.patches(me).filter((p) => p.left > 0.1).sort((a, b) => far(a) - far(b))[0] : null, d = meal ? far(meal) : 0; set(0, meal && d > meal.r ? meal : null, clamp(1.15 - d / 90, 0.35, 1), 0.55 + 0.35 * clamp(1 - d / 40));
    const n = sim.joined, tail = sim.line[sim.line.length - 1], d2 = far(this.nest), mate = sim.gathering && (n === 0 || !tail) ? [...sim.strays].sort((a, b) => far(a) - far(b))[0] : n < 0 ? tail : null; if (on && this.quest === 1) set(1, d2 > 11 ? this.nest : null, 1, 0.8); else set(1, on && mate && !mate.player && far(mate) < 90 && far(mate) > 7 ? mate : null, 0.9, 0.86);
    const lane = K && K.clock < 0, dh = far(h); set(2, !on ? null : lane ? { x: me.x - Math.sin(K.yaw) * 9, z: me.z - Math.cos(K.yaw) * 9 } : dh < 46 && h.mood !== 'eat' && h.speed > 0.4 ? h : null, lane ? 1 : clamp(1.35 - dh / 46) * (h.target === me ? 1 : 0.5), 0.8);
  }
  /** Everybody keeps the same place among those drawn, whoever joins or leaves in front of it. Otherwise each would be seen gliding over to where the next one was. */
  private seat: (Member | null)[] = [];
  private seats(all: Member[]): void { const S = this.seat, here = new Set(all); S[0] = all[0]; for (let i = 1; i < KIN; i++) { const m = S[i]; if (!m || !here.has(m) || m === all[0]) S[i] = null; else here.delete(m); } here.delete(all[0]); for (const m of here) { const i = S.indexOf(null, 1); if (i < 0) break; S[i] = m; } }
  protected draw(): void {
    const { sim, k, life } = this, me = sim.me, C = this.sea.community, clear = veil.clear.value, dt = this.lastDt, H = (p: { x: number; z: number }, up = 0) => this.at(p, up), sound = this.sea.sound, yaw = this.sea.controls.yaw, S = C.storm;
    const here = this.player.position; veil.here.value.copy(here); C.lens.value = k;
    veil.unit.value = k; this.touching = damp(this.touching, me.speed < 0.3 && this.act_ ? 13 : 5, me.speed < 0.3 ? 1.1 : 1.8, dt); veil.touch.value = this.touching * k;
    // Whoever walks in its line feels the mud for it as well.
    const L = veil.links as any, mates = sim.joined >= 0 ? sim.line.filter((m) => !m.player) : []; for (let i = 0; i < veil.most; i++) { const m = mates[i], v = L.array[i] as THREE.Vector4; this.held[i] = damp(this.held[i] ?? 0, m ? 4.6 : 0, 2.2, dt); if (m) { const w = this.world(m); v.x = w.x; v.y = w.z; } v.z = this.held[i] < 0.05 ? 0 : this.held[i] * k; }
    // The steps of a hunter spread as small ripples round its feet, and can be heard from far.
    const list = sim.rings.filter((q) => q.danger).slice(-veil.rings); for (let i = 0; i < veil.rings; i++) { const q = list[i], a = (veil.waves as any).array[i] as THREE.Vector4; if (!q) { a.w = 0; continue; } const age = sim.time - q.born, w = this.world(q); a.set(w.x, w.z, (1.5 + age * 4) * k, q.power > 1.2 ? 0 : smooth(0, 0.25, age) * smooth(1.9, 0.5, age) * 0.8); }
    for (const q of sim.rings) { const run = (sim.time - q.born) * (q.danger ? 40 : 11), d = Math.hypot(q.x - me.x, q.z - me.z); if (run > d && !this.heardRings.has(q)) { this.heardRings.add(q); const loud = Math.min(1.2, q.power) * Math.exp(-d / 30), deep = q.power > 1.2; sound.thud(q.danger ? 0.9 * loud : 0.1 * loud, Math.sin(wrapAngle(yaw + Math.PI - Math.atan2(q.x - me.x, q.z - me.z))), deep ? 36 : q.danger ? 58 : 150); if (q.danger && loud > 0.3 && life.alive) try { navigator.vibrate?.(Math.round(10 + 26 * loud)); } catch { /* not every phone allows it */ } } }
    this.point(dt);
    // Water pressed down: along the lane of the rake, wide under a passing giant, everywhere in a storm.
    const K = sim.rake, g = this.giant; if (K) { const w = this.world(K); veil.lane.value.set(w.x, w.z, Math.sin(K.yaw), Math.cos(K.yaw)); veil.half.value = K.wide * 0.5 * k; veil.press.value = smooth(-9, -6.5, K.clock) * smooth(8, 4, K.clock); } else if (g.clock >= 0) { const w = this.world(g), off = (g.clock - 4.5) * 22; veil.lane.value.set(w.x + Math.cos(g.yaw) * off * k, w.z - Math.sin(g.yaw) * off * k, Math.sin(g.yaw), Math.cos(g.yaw)); veil.half.value = 34 * k; veil.press.value = 0.55 * smooth(0, 2, g.clock) * smooth(9, 7, g.clock); } else { veil.half.value = 1e5; veil.press.value = S.push * 0.4; }
    // The smell of food is a stream of specks that the current carries off, thickest where it begins, and the food itself lies in the mud.
    const stream = (p: { x: number; z: number }, r: number, col: number[], power: number, n: number, reach: number) => { for (let i = 0; i < n; i++) { const s = this.spot, u = (sim.time / 30 + i / n) % 1, away = u * reach, side = (s[i % 40] - 0.5) * (r * 1.1 + away * 0.13) + Math.sin(away * 0.22 + p.x) * away * 0.05, x = p.x + CURRENT.x * away - CURRENT.z * side, z = p.z + CURRENT.z * away + CURRENT.x * side, d = Math.hypot(x - me.x, z - me.z), a = (0.8 + clear * 0.2) * power * smooth(43, 24, d) * smooth(0, 0.05, u) * (1 - u) ** 1.1; if (a > 0.006) { const w = H({ x, z }, 0.25 + s[(i + 40) % 80] * 0.5); C.crumbs.add(w.x, w.y, w.z, (0.3 + s[(i + 20) % 80] * 0.25) * k, col, a); } } };
    for (const c of sim.crumbs) { const w = H(c, 0.22), age = sim.time - c.born; for (const [size, a] of [[0.62, 0.95], [1.5, 0.28]]) C.crumbs.add(w.x, w.y, w.z, size * k * (1 + 0.12 * Math.sin(sim.time * 7 + c.born)), SCRAP, a * smooth(0, 0.3, age) * smooth(LASTS, LASTS - 1.5, age)); }
    const near = sim.patches(me).map((p) => ({ p, d: Math.hypot(p.x - me.x, p.z - me.z) })).filter((q) => q.d < 60).sort((a, b) => a.d - b.d).slice(0, 7); for (const { p, d } of near) { stream(p, p.r, FOOD, clamp(p.left * 1.6), 34, 22); for (let i = 0; i < 40; i++) { const show = clamp(p.left * 40 - i); if (show <= 0) break; const a = this.spot[i] * 6.283, q = Math.sqrt(this.spot[i + 40]) * p.r, w = H({ x: p.x + Math.sin(a) * q, z: p.z + Math.cos(a) * q }, 0.06); C.crumbs.add(w.x, w.y, w.z, 0.36 * k * (0.5 + show * 0.5), FOOD, 0.95 * show * smooth(44, 26, d)); } }
    if (this.quest > 0) { const N = this.nest; if (Math.hypot(N.x - me.x, N.z - me.z) < 90) stream(N, 14, NEST, 1.2, 60, 30); }
    // The line leaves its smell where it walked: a row of dots, brightest at its end.
    const tail = sim.line[sim.line.length - 1]; if (tail && !tail.player && sim.time > this.mark) { this.mark = sim.time + 0.5; this.marks.push({ x: tail.x, z: tail.z, t: sim.time }); if (this.marks.length > 80) this.marks.shift(); } if (sim.time < this.mark - 2) this.mark = 0; for (const m of this.marks) { const d = Math.hypot(m.x - me.x, m.z - me.z), w = H(m, 0.12), age = sim.time - m.t; C.marks.add(w.x, w.y, w.z, 0.5 * k, LINE, 0.85 * smooth(0, 1.2, age) * clamp(1 - age / 40) * smooth(43, 26, d)); }
    // The ones that are close enough to touch.
    const all = [me, ...sim.line.filter((m) => !m.player), ...sim.strays]; this.seats(all); for (let i = 0; i < KIN; i++) { const m = this.seat[i]; if (!m) { this.kin.set(i, { x: 0, y: -900, z: 0 }, 0, 0, 0, 0, 0); continue; } const s = Math.sin(m.yaw), c = Math.cos(m.yaw), w = i ? H(m, 0.04) : this.player.position, a = H({ x: m.x + s, z: m.z + c }), b = H({ x: m.x - s, z: m.z - c }); this.kin.set(i, w, BODY * k, m.yaw, Math.atan2(a.y - b.y, 2 * k), m.phase, i || life.alive ? clamp(m.speed / 2.5) : 0, 0, 0, i || life.alive ? 0 : 0.5); }
    const h = sim.hunter; this.hunter.set(0, H(h, 0.75), HUNTER * k, h.yaw, 0, h.phase * 1.4, 0.3 + clamp(h.speed / 6));
    if (K) { const big = Math.min(RAKER, 95 * k), q = RAKE_PACE * K.clock - big * 0.42 / k, w = H({ x: K.x + Math.sin(K.yaw) * q, z: K.z + Math.cos(K.yaw) * q }); w.y += big * 0.13; this.raker.set(0, w, big, K.yaw, 0, K.clock * 4, 1, 1); } else this.raker.set(0, { x: 0, y: -900, z: 0 }, 0, 0, 0, 0, 0);
  }
}
const LEAVE = `${key('S', '')}`.includes('S') ? `Press ${key('S', '')}` : 'Pull straight back';
const touchStop = () => `Stop dead: hold ${key('Space', 'Stop')}, or let go of everything.`;
