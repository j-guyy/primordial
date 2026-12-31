import * as THREE from 'three/webgpu';
import { key, type Sea } from './chapter.ts';
import { AMPYX_STAGES } from './fezouata.ts';
import { FezouataLife, GUESS, type Self } from './fezouata-life.ts';
import { Life, type Saved } from './life.ts';
import { Blind, BODY, CURRENT, RAKE_PACE, type Ring, type Told } from './line.ts';
import { clamp, damp, rng, smooth, wrapAngle } from '../core/noise.ts';
import { fezouataFlock } from '../creature/fezouata.ts';
import { CREATURES } from '../data/creatures.ts';
import type { Body } from '../world/apart.ts';
import type { FezouataCompany } from '../world/fezouata.ts';
import type { Phase } from '../world/storm.ts';
import { veil } from '../world/water.ts';

/** Food per meal, how far the breeding place is in half body lengths, how many follow at first, and how big the hunter is. */
const MEAL = 5.2, JOURNEY = 330, FOLLOW = 11, HUNTER = 6.5, RAKER = 95, KIN = 26;
const FOOD = [0.8, 0.33, 0.05], LINE = [0.1, 0.25, 0.55], NEST = [0.42, 0.1, 0.4], NTH = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth', 'Eleventh', 'Twelfth'];
const PREF = 'primordial.clearview';
/** What touching each of them is like, for one that cannot see. */
const FELT: Record<string, string> = {
  asaphellus: 'a smooth, broad back that slid away', anacheirurus: 'a small back with spines along its sides', megistaspis: 'a wall of shell, and mud heaped up beside it', marrellid: 'a flurry of thin legs that was gone at once', setapedites: 'something tiny that skipped away', cephalopod: 'soft arms and a hard, narrow shell', babinka: 'two hard edges sticking out of the mud, that shut',
  selkirkia: 'a stiff tube, half buried', rhopalocystis: 'a stalk that bent and stood up again', villebrunaster: 'many small feet, holding on', calvapilosa: 'a carpet of stiff hairs', plumulites: 'rows of little plates',
};

/** One life as Ampyx, which had no eyes: it feels the mud tremble, smells food, touches what is near, and walks in line with its own kind. */
export class AmpyxLife extends FezouataLife {
  readonly id = 'ampyx'; readonly buttons = { swim: 'Stop', dig: '', action: 'View', dash: 'Hurry' }; readonly keys = 'Shift hurry, Space stop dead, F clearer view'; readonly life: Life; override readonly sees = false; sim = new Blind(1);
  private kin = fezouataFlock('ampyx', KIN, 1.3); private hunter = fezouataFlock('carcinosoma', 1, 1.1); private raker = fezouataFlock('falciscaris', 1, 1.1); readonly player: Self; private yaw_ = 0; private origin = { x: 0, z: 0 }; private k = 0.3; private shown = new THREE.Vector3(); private marks: { x: number; z: number; t: number }[] = []; private mark = 0; private r = rng(3); private spot = Float32Array.from({ length: 80 }, () => this.r()); private heardRings = new WeakSet<Ring>(); private was = false; private chew = 0; private probe = 0; private giant = { left: 45, clock: -1, x: 0, z: 0, yaw: 0 }; private nest = { x: 0, z: 0 }; private lost = 0; private followers = 0; private lone = 0;
  constructor(sea: Sea<FezouataCompany>, saved: Partial<Saved> | null) {
    super(sea, []); this.life = new Life(saved, AMPYX_STAGES); const me = this, position = new THREE.Vector3(); this.player = { position, get yaw() { return me.yaw_; }, set yaw(v: number) { me.yaw_ = me.sim.me.yaw = v; }, get altitude() { return 0; } }; this.root.add(this.kin.mesh, this.hunter.mesh, this.raker.mesh); try { veil.clear.value = localStorage.getItem(PREF) ? 1 : 0; } catch { /* storage can be blocked */ } this.begin(true);
  }
  get view() { return { position: this.player.position, yaw: this.yaw_, scale: this.k * 1.05, steps: Math.floor(this.sim.me.phase / 3), weight: 0.22, digging: this.chew * 0.3, swimming: 0 }; }
  override get young(): number { return this.followers; }
  protected override far(): void { this.roam.far = 34; this.roam.near = 3; }
  protected body(): Body { const p = this.player.position, L = this.life.length; return { at: p, x: p.x, y: p.y, z: p.z, yaw: this.yaw_, pitch: 0, front: L * 0.5, back: L * 0.5, wide: L * 0.32, tall: L * 0.1, floor: true, player: true }; }
  override *outlines(): Generator<Body> { if (this.life.alive) yield this.body(); }
  override begin(first = false): void { super.begin(first); this.sea.controls.pitch = 0.72; }
  override leave(): void { super.leave(); veil.on.value = 0; veil.press.value = 0; }
  private world(p: { x: number; z: number }) { return { x: this.origin.x + p.x * this.k, z: this.origin.z + p.z * this.k }; }
  private at(p: { x: number; z: number }, up = 0) { const w = this.world(p); return new THREE.Vector3(w.x, this.ground(w.x, w.z) + up * this.k, w.z); }

  protected settle(x: number, z: number, yaw: number): void {
    const s = this.life.stage, seed = 1 + Math.floor(Math.random() * 900); this.sim = new Blind(seed, s > 0); this.sim.raked = s > 0; this.k = this.life.length / 2; this.origin = { x, z }; this.yaw_ = this.sim.me.yaw = this.sim.line.length ? this.sim.me.yaw : yaw; this.marks.length = 0; this.followers = 0; this.lost = this.lone = 0; this.giant.left = 45; this.giant.clock = -1; this.player.position.copy(this.at(this.sim.me)); this.shown.copy(this.player.position); veil.on.value = 1; this.sim.onTell = (w) => this.told_(w);
  }
  private told_(w: Told): void {
    const { sea: { hud, sound, journal }, life } = this; if (!life.alive || !this.sea.controls.enabled) return; const say = (t: string, s = 4) => hud.tip(t, s);
    if (w === 'joined') { sound.cue('find'); journal.learn('ampyx', 1); say('You are in the line. Let go, and it leads you. Push hard to one side to leave it.', 7); } else if (w === 'lead') { sound.cue('find'); say('You lead the line. You reach food first, and danger too. Turn gently, or the line breaks.', 7); }
    else if (w === 'left') { if (this.quest !== 1) say('You have lost the line.'); } else if (w === 'broke') say('Too sharp a turn. The line has broken away.'); else if (w === 'chased') { sound.cue('danger'); say('It feels your steps. Stop dead, and do not move until the beat fades.', 5); } else if (w === 'gone') { journal.learn('carcinosoma', 1); say('It has lost you, and is groping for something else.'); } else if (w === 'snatched') say('It took one from the line.'); else if (w === 'newline') say('Many small feet, not far off: another line of your kind.', 5); else if (w === 'torn') say('The surge tore the last one off the line. Stand still, and the line holds together.', 5);
    else if (w === 'foul') say('This mud burns. There is no oxygen in it: get out, or go round.', 5); else if (w === 'choked') this.kill('No oxygen left', `<p>Just under the surface, the mud of this sea held no oxygen, and in places that reached the top.</p><p>That is one reason why soft bodies were kept here at all. How long a small trilobite could bear it is our guess.</p>${GUESS}`);
    else if (w === 'rake') { sound.cue('danger'); if (this.once('rake')) say('A deep, slow beat. Something enormous is raking the mud, along a straight lane. The dark band is where it will pass: get out of it sideways.', 8); else say('The giant is raking this way. Leave the dark band, sideways.', 6); } else if (w === 'passed') { journal.learn('falciscaris', 1); say('It has passed. It has turned up fresh food along its lane.', 6); }
    else if (w === 'caught') { journal.learn('carcinosoma', 1); this.wounded('Caught, but a spine snapped and you got away. Once more before you heal would be the end.', 'Caught by a young sea scorpion', `<p>It had followed the trembling of your steps.</p><p>Its limb spines and the toothed base of one limb are known. That it hunted trilobites by feeling for them is our guess.</p>${GUESS}`); }
    else if (w === 'raked') { journal.learn('falciscaris', 2); this.wounded('The rake went right over you. A second time before you heal would be the end.', 'Raked up by Falciscaris', `<p>Its long, curved spines went through the mud like a rake, and you were in the lane.</p><p>The shape of its front limbs shows that it raked the sea floor. What it kept of what it raked up is our guess.</p>${GUESS}`); }
  }

  protected live(dt: number, playing: boolean): void {
    const { sim, sea, life } = this, C = sea.community, c = sea.controls, i = c.read(), me = sim.me, p = this.player.position, able = playing && life.alive && !this.dying, S = C.storm; veil.on.value = damp(veil.on.value, document.body.classList.contains('ending') ? 0 : 1, 3, dt); for (const t of C.small.list) if (t.id === 'ampyx') t.gone = 5; // the only lines here are those that can be joined
    // It grows without moving, and whatever pushed it since the last frame has moved it.
    me.x += (p.x - this.shown.x) / this.k; me.z += (p.z - this.shown.z) / this.k; const w = this.world(me), k = life.length / 2; this.k = k; this.origin.x = w.x - me.x * k; this.origin.z = w.z - me.z * k;
    const press = able && c.holding('KeyF', 'moult'); if (press && !this.was) { veil.clear.value = veil.clear.value ? 0 : 1; try { if (veil.clear.value) localStorage.setItem(PREF, '1'); else localStorage.removeItem(PREF); } catch { /* storage can be blocked */ } sea.hud.tip(veil.clear.value ? 'Clearer view: you see farther, and smells are stronger.' : 'Softer view.', 3); } this.was = press;
    if (able) {
      sim.calm = sea.calm || life.grace > 6; const was = sim.food; sim.update(dt, { x: i.x, z: i.z, hurry: c.dash, still: i.swim }); sim.drag(dt, S.x, S.z, S.push); this.part += (sim.food - was) / (MEAL * (1 + 0.1 * life.stage)); while (this.part >= 1) { this.part--; this.fed(); }
      if (S.push > 0.5 && sim.joined < 0) { this.lone += dt; if (this.lone > 6 && life.batter()) { this.hit(); sea.hud.tip('You were tumbled along the floor on your own. In a line, animals like you may have held together.', 6); } } else this.lone = 0;
      if (life.ready) { life.grow(); this.part = 0; if (life.stage === 1) { sim.lines = true; sim.raked = true; sim.callRake(70); sim.gatherLine(8, 26); } this.bigger('You have shed your skin', [``, ' You are not alone any more: blue marks are the smell of a line of your own kind. Follow them.', ' Try leading: get in front of the line. The first finds food, and danger.', ''][life.stage]); }
    } else me.speed = damp(me.speed, 0, 6, dt);
    const q = this.world(me); for (const o of sea.rocks) { const x = q.x - o.x, z = q.z - o.z, d = Math.hypot(x, z), r = o.r + life.length * 0.35; if (d < r && d > 1e-4) { q.x = o.x + x / d * r; q.z = o.z + z / d * r; } } p.set(q.x, 0, q.z); sea.near(p, 0); me.x = (p.x - this.origin.x) / k; me.z = (p.z - this.origin.z) / k; p.y = this.ground(p.x, p.z) + 0.02 * life.length; this.shown.copy(p); this.yaw_ = me.yaw;
    const h = sim.hunter; this.hidden = able && h.target === me && (h.mood === 'chase' || h.mood === 'search') && me.speed < 0.35; const n = sim.joined; this.state = this.hidden ? 'Still' : sim.stale > 0.25 ? 'No oxygen here' : life.wound > 0 ? '' : n === 0 ? `Leading ${sim.line.length - 1}` : n > 0 ? (n === sim.line.length - 1 ? 'Last in the line' : `${NTH[n] ?? 'Far back'} of ${sim.line.length}`) : '';
    this.chew = damp(this.chew, sim.eating && able ? 1 : 0, 6, dt); sea.sound.flow(this.chew * 0.6, 0.1); if (n >= 0) this.followers = n === 0 ? sim.line.length - 1 : Math.max(this.followers, 1); if (!able) return; this.feel(dt); if (life.stage > 0) this.shade(dt); if (this.quest === 1) this.march(dt);
  }
  /** Touching somebody is the only way to know them. */
  private feel(dt: number): void {
    if ((this.probe -= dt) > 0) return; this.probe = 0.25; const p = this.player.position, L = this.life.length, { journal, hud } = this.sea;
    for (const t of this.sea.community.small.list) if (t.gone <= 0 && FELT[t.id] && Math.hypot(t.x - p.x, t.z - p.z) < t.length * 0.5 + L * 1.1 && Math.abs(t.y - p.y) < t.length * 0.4 + L * 1.5) { if (journal.of(t.id) === 0) { journal.learn(t.id, 1); hud.tip(`You felt ${FELT[t.id]}. It was <i>${CREATURES.find((c) => c.id === t.id)?.name ?? t.id}</i>.`, 5); this.probe = 3; return; } journal.watch(t.id, 'ampyx', 0.25); }
  }
  /** Now and then a giant filter feeder passes high overhead. It pushes the water down, slowly, and does no harm. */
  private shade(dt: number): void {
    const g = this.giant, me = this.sim.me; if (g.clock < 0) { if (this.sim.rake || this.sim.hunter.mood === 'chase' || (g.left -= dt) > 0) return; Object.assign(g, { clock: 0, x: me.x, z: me.z, yaw: Math.random() * 6.28 }); this.sea.hud.tip('The water presses down, slowly, over everything at once. Something huge is passing far above. It is not after you.', 7); this.sea.sound.thud(0.5, 0, 34); return; }
    if ((g.clock += dt) > 9) { g.clock = -1; g.left = 110 + Math.random() * 60; this.sea.journal.learn('aegirocassis', 1); }
  }
  protected override menace(): [number, number] { const h = this.sim.hunter, me = this.sim.me, K = this.sim.rake; if (K && K.clock < 0 && this.sim.lane(me) < K.wide / 2) return [clamp(1 + K.clock / 9, 0.3, 1), K.yaw + Math.PI]; if (h.target !== me || (h.mood !== 'chase' && h.mood !== 'search')) return [0, 0]; return [clamp(1.25 - Math.hypot(h.x - me.x, h.z - me.z) / 26, 0.2, 1), Math.atan2(h.x - me.x, h.z - me.z)]; }
  protected escape(): string { return ''; }

  protected embark(): void {
    const { sim, sea } = this, p = this.player.position, out = Math.hypot(p.x, p.z), way = out > 120 ? Math.atan2(-p.x, -p.z) : this.sim.me.yaw; this.told.delete('gale'); this.nest = { x: sim.me.x + Math.sin(way) * JOURNEY, z: sim.me.z + Math.cos(way) * JOURNEY }; sim.leadLine(FOLLOW); sim.callRake(40); this.lost = 0; this.followers = FOLLOW; sea.controls.turnTo(way);
    sea.sound.cue('find'); sea.hud.tip(`A new smell: very many of your own kind, all in one place. ${FOLLOW} others have fallen in behind you. Lead them there, gently.`, 9);
  }
  private march(dt: number): void {
    const { sim, sea, nest: N } = this, me = sim.me, d = Math.hypot(N.x - me.x, N.z - me.z); this.aim = { way: Math.atan2(N.x - me.x, N.z - me.z), label: `Meeting place, ${Math.round(d / BODY)} lengths` }; if (d < JOURNEY * 0.55 && this.once('gale')) sea.community.storm.start();
    // Left alone, those that are still near find each other again, but not all of them.
    if (sim.joined !== 0) { if ((this.lost += dt) > 7 && sim.hunter.mood !== 'chase') { this.lost = 0; const n = Math.max(1, this.followers - 3); sim.leadLine(n); this.followers = n; sea.hud.tip(`${n === 1 ? 'One' : n} of them found you again, and fell in behind you.`, 5); } } else this.lost = 0;
    if (d > 11) return; const n = Math.max(0, sim.line.length - 1); this.followers = n; this.complete(`<p>You led <b>${n} of ${FOLLOW}</b> to the meeting place.</p><p>Lines like this one are real fossils. One idea is that these trilobites were on their way to a place to breed, all together. Another is that a storm had set them moving.</p>`, 'Stay a while');
  }
  protected stormy(phase: Phase): void { const { hud, sound } = this.sea; if (phase === 'warning') { sound.cue('danger'); hud.tip(this.sim.lines ? 'The whole floor hums. A storm is coming. Get into a line, or gather yours behind you.' : 'The whole floor hums. A storm is coming.', 8); } if (phase === 'surge') hud.tip(`The surge. ${key('Space', 'Stop')} makes the whole line stand still, and it holds together.`, 7); if (phase === 'clearing') hud.tip('The water slows down again.', 4); }
  protected override gauge() { return { label: 'Oxygen', level: this.sim.breath, show: this.sim.breath < 0.985 }; }
  protected advice(threat: number): string {
    const { sim, life } = this; if (sim.rake && threat > 0.2) return 'Get out of the dark band, sideways.'; if (threat > 0.2) return this.hidden ? 'Stay still. It feels steps, not you.' : touchStop(); if (sim.stale > 0.25) return 'Turn back to clean mud.'; if (this.quest === 1) return sim.joined === 0 ? 'Follow the arrow. Turn gently, and go round the black mud.' : 'Wait: the others are finding you again.'; if (life.adult) return 'You are full grown.';
    if (life.stage === 0) return life.food === 0 && !sim.eating ? 'You have no eyes. Orange is the smell of food, drifting down the current. Follow it to where it is strongest.' : life.food < 3 ? 'Good. Stay on the food, and keep feeling for beats in the mud.' : life.food < 6 ? 'Red rings are steps. Their curve shows where they come from. Stand still when they are close.' : ''; if (life.stage === 1 && sim.joined < 0 && sim.line.length) return 'Blue marks are the smell of a line of your own kind. Follow them, and fall in behind the last one.'; if (life.stage === 1 && sim.joined > 0 && life.food < 6) return 'In the middle you are safest, but those ahead have eaten most of the food.'; return '';
  }

  protected draw(): void {
    const { sim, k, life } = this, me = sim.me, C = this.sea.community, clear = veil.clear.value, touch = clear ? 8 : 4.4, H = (p: { x: number; z: number }, up = 0) => this.at(p, up), sound = this.sea.sound, yaw = this.sea.controls.yaw, S = C.storm;
    const here = this.player.position; veil.here.value.copy(here); veil.touch.value = touch * k; C.lens.value = k;
    // Tremors run out over the silt in rings, so that the bend of a ring shows where it began.
    const list = sim.rings.slice(-veil.rings); for (let i = 0; i < veil.rings; i++) {
      const q = list[i], a = (veil.waves as any).array[i] as THREE.Vector4, b = (veil.kinds as any).array[i] as THREE.Vector4; if (!q) { a.w = 0; continue; } const age = sim.time - q.born, run = age * (q.danger ? 26 : 11), w = this.world(q); a.set(w.x, w.z, run * k, q.power * smooth(0, 0.08, age) * Math.exp(-run / (q.danger ? 75 : 9))); b.set(q.danger ? 1 : 0, (q.danger ? 0.36 + run * 0.011 : 0.22) * k, 0, 0);
      const d = Math.hypot(q.x - me.x, q.z - me.z); if (run > d && !this.heardRings.has(q)) { this.heardRings.add(q); const loud = Math.min(1.2, q.power) * Math.exp(-d / 30), deep = q.power > 1.2; sound.thud(q.danger ? 0.9 * loud : 0.1 * loud, Math.sin(wrapAngle(yaw + Math.PI - Math.atan2(q.x - me.x, q.z - me.z))), deep ? 36 : q.danger ? 58 : 150); if (q.danger && loud > 0.3 && life.alive) try { navigator.vibrate?.(Math.round(10 + 26 * loud)); } catch { /* not every phone allows it */ } }
    }
    // Water pressed down: along the lane of the rake, wide under a passing giant, everywhere in a storm.
    const K = sim.rake, g = this.giant; if (K) { const w = this.world(K); veil.lane.value.set(w.x, w.z, Math.sin(K.yaw), Math.cos(K.yaw)); veil.half.value = K.wide * 0.5 * k; veil.press.value = smooth(-9, -6.5, K.clock) * smooth(2, 0.4, K.clock); } else if (g.clock >= 0) { const w = this.world(g), off = (g.clock - 4.5) * 22; veil.lane.value.set(w.x + Math.cos(g.yaw) * off * k, w.z - Math.sin(g.yaw) * off * k, Math.sin(g.yaw), Math.cos(g.yaw)); veil.half.value = 34 * k; veil.press.value = 0.55 * smooth(0, 2, g.clock) * smooth(9, 7, g.clock); } else { veil.half.value = 1e5; veil.press.value = S.push * 0.62; }
    // Smells: food drifts off on the current in round puffs, and the line leaves low streaks where it walked.
    const fade = 38 + clear * 10, near = sim.patches(me).filter((p) => Math.hypot(p.x - me.x, p.z - me.z) < 62).slice(0, 12); const puff = (p: { x: number; z: number }, r: number, col: number[], power: number, n: number, reach: number) => { for (let i = 0; i < n; i++) { const s = this.spot, u = (sim.time / 24 + i / n + s[i % 20] * 0.02) % 1, away = u * reach, x = p.x + CURRENT.x * away + (s[(i % 20) + 20] - 0.5) * (r + away * 0.28) + Math.sin(sim.time * 0.4 + away * 0.2) * away * 0.06, z = p.z + CURRENT.z * away + (s[(i % 20) + 45] - 0.5) * (r + away * 0.28), d = Math.hypot(x - me.x, z - me.z), a = (0.5 + clear * 0.25) * power * smooth(fade, 14, d) * smooth(0, 0.06, u) * (1 - u) ** 0.8; if (a > 0.006) { const w = H({ x, z }, 0.8 + s[i % 20] * 1.6); C.felt.add(w.x, w.y, w.z, (1.6 + away * 0.07) * k, col, a); } } };
    for (const p of near) { puff(p, p.r, FOOD, clamp(p.left * 1.6), 26, 32); for (let i = 0; i < 40; i++) { if (i / 40 >= p.left) break; const a = this.spot[i] * 6.283, q = Math.sqrt(this.spot[i + 40]) * p.r, x = p.x + Math.sin(a) * q, z = p.z + Math.cos(a) * q, w = H({ x, z }, 0.06); C.crumbs.add(w.x, w.y, w.z, 0.34 * k, FOOD, 0.95 * smooth(touch * 2, touch * 1.1, Math.hypot(x - me.x, z - me.z))); } }
    if (this.quest > 0) { const N = this.nest, d = Math.hypot(N.x - me.x, N.z - me.z); if (d < 90) puff(N, 14, NEST, 1.2, 40, 30); }
    const tail = sim.line[sim.line.length - 1]; if (tail && !tail.player && sim.time > this.mark) { this.mark = sim.time + 0.55; this.marks.push({ x: tail.x, z: tail.z, t: sim.time }); if (this.marks.length > 60) this.marks.shift(); } if (sim.time < this.mark - 2) this.mark = 0; for (const m of this.marks) { const d = Math.hypot(m.x - me.x, m.z - me.z), w = H(m, 0.25); C.marks.add(w.x, w.y, w.z, 1.25 * k, LINE, (0.75 + clear * 0.2) * Math.max(0, 1 - (sim.time - m.t) / 34) * smooth(44, 24, d) * smooth(1.5, 4, d)); }
    // The ones that are close enough to touch.
    const all = [me, ...sim.line.filter((m) => !m.player)]; for (let i = 0; i < KIN; i++) { const m = all[i]; if (!m) { this.kin.set(i, { x: 0, y: -900, z: 0 }, 0, 0, 0, 0, 0); continue; } const s = Math.sin(m.yaw), c = Math.cos(m.yaw), w = i ? H(m, 0.04) : this.player.position, a = H({ x: m.x + s, z: m.z + c }), b = H({ x: m.x - s, z: m.z - c }); this.kin.set(i, w, BODY * k, m.yaw, Math.atan2(a.y - b.y, 2 * k), m.phase, i || life.alive ? clamp(m.speed / 2.5) : 0, 0, 0, i || life.alive ? 0 : 0.5); }
    const h = sim.hunter; this.hunter.set(0, H(h, 0.75), HUNTER * k, h.yaw, 0, h.phase * 1.4, 0.3 + clamp(h.speed / 6));
    if (K && K.clock > -2.5 && K.clock < 2.5) { const w = H({ x: K.x + Math.sin(K.yaw) * RAKE_PACE * K.clock, z: K.z + Math.cos(K.yaw) * RAKE_PACE * K.clock }); w.y += RAKER * 0.13; this.raker.set(0, w, RAKER, K.yaw, 0, K.clock * 4, 1, 1); } else this.raker.set(0, { x: 0, y: -900, z: 0 }, 0, 0, 0, 0, 0);
  }
}
const touchStop = () => `Stop dead: hold ${key('Space', 'Stop')}, or let go of everything.`;
