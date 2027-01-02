import { FishMotion } from '../creature/fish-motion.ts';
import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import type { Flock } from '../creature/kit.ts';
import { reefFlock } from '../creature/south-china.ts';
import { Swimmer } from '../creature/swimmer.ts';
import { $ } from '../ui/hud.ts';
import type { Body } from '../world/apart.ts';
import { swimmer } from '../world/bodies.ts';
import type { ReefCompany } from '../world/south-china.ts';
import { nearest } from './bay.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import { Cutter, CUTTER_FINS, type Bite } from './cutter.ts';
import { Gate } from './gate.ts';
import { Life, type Saved } from './life.ts';
import { aside, CHAIN, CUTTER_FULL, CUTTER_STAGES, EDGE, gape, GREAT, HALF, mark, PUP, reach, START, type Coil } from './reef-edge.ts';

const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>';
/** What is said of each hunter when it has caught the player. */
const CAUGHT: Record<string, { name: string; text: string }> = {
  ctenacanth: { name: 'Caught by the large shark', text: '<p>It was faster than you in open water. Between the tall sponges it could not have followed.</p><p>Sharks are known from this time in South China. That one of this kind hunted here, and its size, is our guess.</p>' },
  changxingia: { name: 'Caught by a coelacanth', text: '<p>It lay still at the foot of a sponge until you came close. Watch for a wide, dark head that turns toward you, and keep a body length above it.</p><p>Coelacanths of this kind are known from this time in South China. That they waited here for pups is our guess.</p>' },
  sinohelicoprion: { name: 'Caught by one of your own kind', text: '<p>It was fully grown, and you were not.</p><p>Only teeth of <i>Sinohelicoprion</i> have been found. Nobody knows whether they hunted each other.</p>' },
};
/** A life as Sinohelicoprion, which never stops swimming. As a pup it follows ribbons of conodonts between the sponges; later it cuts ammonoids out of their shells in passing; and on its last day it hunts through the shells that sink under falling ash. */
export class SinohelicoprionLife extends Chapter<ReefCompany> {
  private readonly finMotion = new FishMotion('shark');
  readonly id = 'sinohelicoprion'; readonly buttons = { swim: 'Rise', dig: 'Sink', action: 'Cut', dash: 'Dash' }; readonly keys = 'Space rise, E sink, Shift dash, F cut'; override readonly roam = { near: 90, far: 440, edge: EDGE };
  readonly life: Life; readonly player: Swimmer; readonly cutter: Cutter; private art: Flock; private gates = [new Gate(), new Gate(), new Gate()]; private clock = 0; private jaw = 0; private wasF = false; private done: boolean; private finish = -1; private sulk = 0; private open = false; private v = new THREE.Vector3(); private bumps = 0; private misses = 0; /** In the last chapter: the large shark of this cloud is after the player, and how long the player has been out of it. */ private sought = false; private away = 0; private bit = false; /** How far through its last glide it is, and where that began. */ private laid = -1; private from = { x: 0, y: 0, z: 0, yaw: 0, way: 0, go: 0, side: 2.2 };
  constructor(sea: Sea<ReefCompany>, saved: Partial<Saved> | null) {
    super(sea); this.life = new Life(saved, CUTTER_STAGES); this.done = this.life.adult; this.player = new Swimmer(CUTTER_FINS, sea.terrain, sea.solids); this.cutter = new Cutter(this.life, this.player, sea.community.coils, sea.community.ribbons, sea.terrain); this.art = reefFlock('sinohelicoprion', 1, sea.texture > 512 ? 1.7 : 1); this.art.room = 0.3; this.art.exact.add(0); this.root.add(this.art.mesh, ...this.gates.map((g) => g.root)); this.begin(true);
  }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow(this.life.length / 9, 0.8) * 1.5, steps: 0, weight: 0, digging: 0, swimming: clamp(p.speed / 90) }; }
  *outlines(): Generator<Body> {
    if (this.life.alive) {
      const saw = this.cutter.saw;
      yield swimmer(this.player, { player: true, touches: saw.open > 0 && saw.at ? [saw.at] : [] });
    }
  }
  get dangers() { const p = this.player; return [this.threat(p.position, p.speed * 0.5 + 2, this.life.length * 0.5)]; }
  get foes(): string[] { return this.life.adult ? [] : this.life.stage === GREAT ? (this.sought ? ['ctenacanth'] : []) : this.life.stage <= HALF ? ['ctenacanth'] : ['ctenacanth', 'sinohelicoprion']; }
  private get cover(): number { return this.sea.community.covered(this.player.position); }

  begin(first = false): void {
    this.finMotion.reset();
    const { life, player, sea } = this, C = sea.community; life.restart(); this.finish = -1; this.cutter.saw.reset(); player.size = life.now.length / CUTTER_FULL; C.quarry = null; this.sought = false; this.settle(); C.inView = (p) => this.onScreen(this.v.set(p.x, p.y, p.z)); sea.terrain.follow(START.x, START.z); player.place(START.x, START.z, Math.PI / 2, 46); C.gather(START.x, START.z, this.roam.near, this.roam.far, this.roam.edge); this.face(); void first; this.closeCard();
  }
  /** What the reef is like at this size. */
  private settle(): void { const C = this.sea.community, s = this.life.stage; C.pup = s === PUP; C.strings = s > HALF && s < GREAT; C.ash = s >= GREAT; }
  override forage(): Spot | null {
    const p = this.player.position, s = this.life.stage, C = this.sea.community; if (this.life.adult) return null; if (s === PUP) { this.goal = 'Conodonts'; return this.flick(p); }
    if (s === GREAT) { const f = C.sky.goal(p); if (!f) { this.goal = 'Ammonoid'; return C.sky.t < 7 ? this.next(p, 320) : null; } if (C.sky.inside(p, 40) !== f) { this.goal = C.sky.inside(p, 40) ? 'The next falling cloud' : 'Falling shells'; return { x: f.x, y: Math.max(-90, this.sea.terrain.height(f.x, f.z) + 60), z: f.z }; } }
    this.goal = 'Ammonoid'; return this.next(p, 1e9);
  }
  /** The conodont that is quickest to get to. */
  private flick(p: Spot): (Spot & { size: number }) | null { let best = null, d = 1e9; for (const f of this.cutter.ribbons.list) { if (f.state === 'gone') continue; const k = Math.hypot(f.x - p.x, (f.y - p.y) * 1.6, f.z - p.z) + 26 * Math.abs(wrapAngle(Math.atan2(f.x - p.x, f.z - p.z) - this.player.yaw)); if (k < d) { d = k; best = f; } } return best; }
  /** The one that is quickest to get to, turning included. */
  private next(p: Spot, far: number): Coil | null { let best: Coil | null = null, d = far; for (const c of this.cutter.coils.list) { if (c.state === 'gone' || c.state === 'lying') continue; const k = Math.hypot(c.x - p.x, (c.y - p.y) * 1.6, c.z - p.z) + 50 * Math.abs(wrapAngle(Math.atan2(c.x - p.x, c.z - p.z) - this.player.yaw)); if (k < d) { d = k; best = c; } } return best; }

  update(dt: number): void {
    const { life, player, sea, cutter } = this, { controls, community: C } = sea, p = player.position, playing = controls.enabled, able = playing && life.alive, L = life.length; if (playing) life.update(dt); this.clock += dt; this.sulk = Math.max(0, this.sulk - dt); if (this.laid >= 0) { for (const g of this.gates) g.hide(); sea.community.quarry = null; if (sea.community.ash) sea.community.sky.t += dt; return; }
    const i = controls.read(), held = able && controls.holding('KeyF', 'moult'), pressed = held && !this.wasF; this.wasF = held;
    if (!life.alive) p.y = Math.max(p.y - dt * 20, sea.terrain.height(p.x, p.z) + L * 0.1);
    else {
      const bite = cutter.update(dt, able ? { x: i.x, z: i.z, up: (i.swim ? 1 : 0) - (i.dig ? 1 : 0), dash: controls.dash, cut: pressed } : { x: 0, z: 0, up: 0, dash: false, cut: false }, sea.near); if (pressed && cutter.saw.open > 0) sea.sound.step(1.5, 1.4); if (bite && able) this.told_(bite); if (able && cutter.saw.open > 0 && life.stage !== PUP && life.stage !== GREAT) this.snack(); this.nudge(); this.bit = bite?.what === 'clean';
    }
    C.quarry = { x: p.x, y: p.y, z: p.z, length: L, cover: this.cover, foes: this.foes, open: able && !sea.calm && life.grace <= 0 && !life.adult, speed: player.speed };
    this.fall(dt, able); if (able && life.grow()) this.bigger(); this.listen(able); this.refuge(able); this.gate(able, dt); this.draw(dt); this.show(dt, playing);
    if (this.finish > 0 && (this.finish -= dt) <= 0 && life.alive) this.grown(`<p>You have eaten your fill. The ash keeps falling. Somewhere beyond it, the reef is still alive.</p><p>This is one imagined day of ashfall. The great extinction is still thousands of years away. The ash beds are real. The sinking shells and your hunt among them are our guess.</p>${GUESS}`, 'Keep swimming');
  }
  /** The last day: clouds of sinking shells, and the large shark that hunts in each of them. */
  private fall(dt: number, able: boolean): void {
    const { life, player, sea, cutter } = this, { hud, sound, community: C } = sea, S = C.sky, p = player.position; cutter.rich = life.stage === GREAT ? S.rich : 1; if (life.adult && C.ash) { S.t += dt; return; } if (life.stage !== GREAT || !sea.controls.enabled) return;
    S.update(dt, { x: p.x, y: p.y, z: p.z, dash: player.dashing, bit: this.bit }, C.coils, this.sought || !able, (n) => {
      if (n === 'boom') { sound.cue('danger'); hud.tip('A dull blow goes through the water. Far beyond the horizon a volcano has torn itself apart.', 6); } else if (n === 'found') { this.sought = true; this.away = 0; C.hail(p); sound.cue('danger'); hud.tip('The large shark has found you. Out of this cloud, and on to the next one!', 4); } else if (n === 'scent') { sound.cue('danger'); hud.tip(this.once('scent') ? 'The shells rock together. A shark is closing in! Leave for the next cloud. Dashing and cutting draw it closer.' : 'The shark is closing in. Time for the next cloud.', this.told.has('scent2') ? 2.5 : 5); this.told.add('scent2'); }
      else if (n === 'fall' && this.once('fall')) { sound.cue('find'); hud.tip('Ash sinks like snow, and it weighs the ammonoids down. They fall out of the open water by the hundred. Swim in among them, and cut!', 8); }
    });
    if (this.sought) { this.away = S.inside(p, 110) ? 0 : this.away + dt; if (!C.hunters.some((h) => h.onMe) && life.grace <= 0) this.sought = false; else if (this.away > 0.6) { this.sought = false; C.slip(); } }
  }
  /** What a bite has come to. */
  private told_(b: Bite): void {
    const { life, sea, player, cutter } = this, { hud, sound, community: C, journal } = sea, c = b.coil, run = cutter.saw.run;
    if (b.small) { sound.cue('eat'); C.spill(b.small, 4, 0.22); journal.learn('clarkina', life.eaten > 5 ? 2 : 1); journal.learn(this.id, 1); this.misses = 0; this.onSave(); if (this.once('flick')) hud.tip('Caught one. The others bolt, but they keep together. Stay behind them, and take the next.', 5); return; }
    if (b.what === 'clean' && c) {
      sound.cue('eat'); sound.step(0.7, 1.2); C.husk(c, player.yaw); journal.learn('pseudotirolites', life.eaten > 3 ? 2 : 1); journal.learn(this.id, 1); if (life.eaten > 9) journal.learn(this.id, 2); this.bumps = this.misses = 0; this.onSave();
      if (life.stage === HALF) { if (this.once('clean')) hud.tip('Pulled right out of its shell. The empty shell sinks.', 3.5); } else if (life.stage === GREAT) { if (run === 3) hud.tip('Cut after cut! Each one in a row fills you more.', 2); } else if (run === 2) hud.tip('Two in a row! That one counted double.', 2); else if (run === 3) hud.tip('Three in a row! From here on each one counts three times.', 2.5); else if (run === 5) sound.cue('find');
    } else if (b.what === 'bump' && c) { sound.cue('crack'); this.hit_(c); this.bumps++; journal.learn('pseudotirolites', 1); hud.tip(this.bumps < 3 ? 'Your teeth slid off the shell. Now it spins: its open side comes round to you. Turn, and come again.' : `Only the open side lets your teeth in. Swim round until the ring turns gold, then close in and press ${key('F', this.buttons.action)} when it is bright gold.`, 4); }
    else if (b.what === 'empty') { if (++this.misses % 4 === 0) hud.tip(`Too early. Wait until the ring is bright gold, then press ${key('F', this.buttons.action)}.`, 3); }
    else if (b.what === 'lapsed' && this.once('lapsed')) hud.tip('Your run is over: too long without a cut. Look for the next one before you reach the first.', 4);
  }
  private hit_(c: Coil): void { this.sea.community.spill(c, 4, 0.35); }
  /** Small, soft fish in the way of open jaws are half a meal. A nautiloid shuts its door. */
  private snack(): void {
    const { sea: { community: C, sound, hud, journal }, life, cutter } = this, m = cutter.mouth, f = C.small.quarry(['sinoplatysomus'], m, life.length * 0.1 + 7); if (f) { C.small.take(f); life.eat(0.5); cutter.saw.open = 0; cutter.saw.wait = 0.2; sound.cue('eat'); C.spill(m, 6, 0.4); journal.learn('sinoplatysomus', life.eaten > 5 ? 2 : 1); this.onSave(); if (this.once('fish')) hud.tip('A small fish. It fills you only half as much as an ammonoid.', 3); return; }
    const n = C.small.quarry(['nautilid'], m, life.length * 0.06 + 7); if (n) { cutter.saw.bump(); sound.cue('crack'); n.fear = 2; n.goal = this.player.yaw; n.speed = 60; journal.learn('nautilid', 2); if (this.once('hood')) hud.tip('A nautiloid. It pulled a leathery hood over its door, as its living relative does. Nothing to get here.', 5); }
  }
  /** Nobody swims through an ammonoid: with its jaws shut it pushes them aside. */
  private nudge(): void { const q = this.player, L = this.life.length, p = q.position, s = Math.sin(q.yaw), k = Math.cos(q.yaw); for (const c of this.cutter.coils.list) { if (c.state === 'gone' || c.state === 'lying' || c === this.cutter.saw.at) continue; const dx = c.x - p.x, dz = c.z - p.z, along = clamp(dx * s + dz * k, -L * 0.4, L * 0.44), ox = dx - s * along, oz = dz - k * along, oy = c.y - p.y - Math.sin(q.pitch) * along, d = Math.hypot(ox, oy, oz), r = c.size * 0.45 + L * 0.07; if (d >= r || d < 1e-3) continue; const g = (r - d) / d; c.x += ox * g; c.y += oy * g; c.z += oz * g; } }

  private bigger(): void {
    const { life, sea } = this, C = sea.community; sea.sound.cue('find'); life.grace = Math.max(life.grace, 6); this.cutter.saw.reset(); sea.hud.toast(life.adult ? '<b>Fed for the last time</b>' : `<b>${life.now.name}</b> You are now ${life.now.length} cm long.`, 5); this.onSave();
    this.settle(); if (life.stage === HALF) { this.after(() => sea.hud.tip('Conodonts no longer fill you. Your teeth are big enough now for ammonoids, the coiled shells that drift along the wall. Cut them out through the open end, where the head and arms stick out.', 8), 2.5); return; }
    if (life.stage === GREAT) { C.darken(); this.sought = false; sea.hud.toast('<b>Your last chapter</b> The day the sky fell', 5); return; }
    if (!life.adult) { C.strings = true; C.coils.thread(this.player.position, this.clock); this.after(() => sea.hud.tip('Single ammonoids hardly fill you now. They drift along the edge of the reef in long strings: cut one after another, without a stop.', 8), 2.5); return; }
    if (!this.done) { this.done = true; sea.journal.learn(this.id, 3); this.finish = 5; }
  }
  /** What the hunters are up to. */
  private listen(able: boolean): void {
    const { sea, player, life } = this, C = sea.community, { hud, sound, journal } = sea, p = player.position;
    for (const n of C.news.splice(0)) {
      if (n.what?.startsWith('hole')) { if (!able) continue; if (n.what === 'hole warn') { sound.cue('danger'); journal.learn('changxingia', 1); hud.tip(this.once('hole') ? `A coelacanth at the foot of that sponge has seen you, and opens its mouth. Up and away, with ${key('Shift', this.buttons.dash)}!` : 'A coelacanth! Up and away!', this.told.has('hole2') ? 2 : 4); this.told.add('hole2'); } else if (n.what === 'hole miss') { sound.step(1.4, 0.9); journal.learn('changxingia', 2); } else this.struck('changxingia', n.at!); continue; }
      const big = n.who === 'ctenacanth', WHO = big ? 'The large shark' : 'A grown one of your own kind'; if (n.what === 'caught' && n.at && this.onScreen(this.v.set(n.at.x, n.at.y, n.at.z))) { journal.learn(n.who, 1); journal.learn(n.who, 2); } if (!able) continue;
      if (n.what === 'seen') { sound.cue('danger'); journal.learn(n.who, 1); if (life.stage === GREAT) continue; hud.tip(this.once(`seen${n.who}`) ? `${WHO} is after you. Swim in between the tall sponges, where it does not fit, and circle there.` : `${WHO} is after you.`, this.told.has(`again${n.who}`) ? 2.5 : 6); this.told.add(`again${n.who}`); }
      else if (n.what === 'lunge') { sound.step(1.8, 0.5); if (this.once('lunge')) hud.tip(`It is about to rush. Dash aside with ${key('Shift', this.buttons.dash)}.`, 2.5); } else if (n.what === 'left') { journal.learn(n.who, 2); if (this.once('left')) hud.tip('It has given up on you, and looks for others.', 4); } else if (n.what === 'bite') this.struck(n.who, n.at!);
    }
    const t = C.threat; this.compass(Math.atan2(t.at.x - p.x, t.at.z - p.z), able && life.alive ? t.level * (this.cover > 8 ? 0.5 : 1) : 0);
  }
  private refuge(able: boolean): void { const C = this.sea.community, p = this.player.position; this.haven = null; if (!able || this.life.stage === GREAT || this.cover > 0 || !C.hunters.some((h) => h.onMe)) return; const g = nearest(C.edge.bay, p); if (g) this.haven = { way: Math.atan2(g.x - p.x, g.z - p.z), label: 'Tall sponges', plain: true }; }
  private struck(who: string, from: Spot): void {
    const { life, sea, player } = this, C = sea.community, p = player.position, bite = life.bite(); if (bite === 'safe') return; this.hit(); sea.sound.cue('crack'); C.dismiss(); this.sought = false; this.cutter.saw.reset(); C.spill(p, 7, 0.6, true); player.yaw = Math.atan2(p.x - from.x, p.z - from.z); player.speed = 110 * Math.sqrt(player.size); sea.journal.learn(who, 2);
    if (bite === 'hurt') { sea.hud.tip(`${who === 'ctenacanth' ? 'The large shark' : who === 'changxingia' ? 'The coelacanth' : 'One of your own kind'} bit you, and you tore free. A second bite before that heals would be the end.`, 6); return; } this.onSave(); const T = CAUGHT[who]; this.after(() => { if (!life.alive) this.card(T.name, `${T.text}${GUESS}`, 'Start again from this size'); }, 1.3);
  }

  /** The rings round the next ones: bright round the one a bite would go for, faint round those after it. */
  private gate(able: boolean, dt: number): void {
    const { gates, cutter, player, life } = this, m = cutter.mouth, far = 190 + life.length * 1.5, best = able && life.stage !== PUP ? mark(cutter.coils.list, m, player.yaw, far) : null; this.open = false; for (const g of gates) g.hide(); if (able && life.stage === PUP) { const f = mark(cutter.ribbons.list, m, player.yaw, 170); if (f) gates[0].spot(f, this.eye, 0.9, this.open = Math.hypot(f.x - m.x, f.y - m.y, f.z - m.z) < reach(life.length) * 0.85); return; } if (!best) return;
    // The lens rises over one that swims lower, so that the player's own tail does not stand in front of it.
    this.sea.controls.tilt(clamp(Math.atan2(this.player.position.y - best.y, Math.hypot(best.x - m.x, best.z - m.z) + life.length) + 0.34, 0.16, 0.95), dt);
    const near = Math.hypot(best.x - m.x, best.y - m.y, best.z - m.z) < reach(life.length); this.open = gates[0].show(best, player.position, this.eye, near ? 1 : 0.7, near); if (life.stage === HALF) return;
    const rest = cutter.coils.list.filter((c) => c !== best && c.state !== 'gone' && c.state !== 'lying' && Math.hypot(c.x - m.x, c.y - m.y, c.z - m.z) < far * 1.3 && Math.abs(wrapAngle(Math.atan2(c.x - m.x, c.z - m.z) - player.yaw)) < 1.2).sort((a, b) => Math.hypot(a.x - best.x, a.z - best.z) - Math.hypot(b.x - best.x, b.z - best.z)); rest.slice(0, 2).forEach((c, i) => gates[i + 1].show(c, best, this.eye, 0.34));
  }
  /** Its last glide: down the slope, to the softest place without sponges, where it comes to rest on its side. */
  override lie(share: number): void {
    if (share >= 0) for (const to of [1, 2, 3] as const) this.sea.journal.learn('claraia', to); // it is in the film that follows
    const { player: q, life, sea, from: o } = this, p = q.position, L = life.length, ground = (x: number, z: number) => sea.terrain.height(x, z); sea.community.rest = smooth(0, 0.25, share); if (share < 0) { if (this.laid >= 0) { this.laid = -1; this.begin(); } return; }
    // The others leave it alone, so that nothing swims through the picture.
    const far = 95 * clamp(share - Math.max(0, this.laid), 0, 0.05) * 14; for (const t of [...sea.community.small.list.filter((t) => t.id === 'sinoplatysomus' && t.gone <= 0), ...sea.community.hunters.map((h) => h.mind)]) { if (Math.hypot(t.x - p.x, t.z - p.z) > 380) continue; const out = Math.atan2(t.x - p.x, t.z - p.z), go = sea.community.inView(t) ? far : 380; t.yaw += wrapAngle(out - t.yaw) * 0.12; t.x += Math.sin(out) * go; t.z += Math.cos(out) * go; }
    if (this.laid < 0) {
      this.finish = -1; Object.assign(o, { x: p.x, z: p.z, yaw: q.yaw, go: 120, way: q.yaw }); let best = -1e9; for (let i = 0; i < 24; i++) for (const go of [110, 150, 190, 230]) { const way = (i / 24) * Math.PI * 2, x = p.x + Math.sin(way) * go, z = p.z + Math.cos(way) * go; if (Math.hypot(x, z) > EDGE * 0.9) continue; const drop = p.y - ground(x, z), steep = Math.hypot(ground(x + 20, z) - ground(x - 20, z), ground(x, z + 20) - ground(x, z - 20)) / 40, room = sea.solids.near({ x, z }, L * 0.62).length, v = -6 * room - 9 * steep - 1.3 * Math.abs(wrapAngle(way - q.yaw)) - 0.01 * Math.max(0, drop - 90) - 0.05 * Math.max(0, 20 - drop) - 0.004 * go; if (v > best) { best = v; o.way = way; o.go = go; } }
      o.y = Math.min(p.y, ground(o.x + Math.sin(o.way) * o.go, o.z + Math.cos(o.way) * o.go) + 150); o.y = Math.max(o.y, ground(o.x, o.z) + L * 0.12); sea.community.quarry = null;
      // The side from which nothing stands in front of it.
      const e = { x: o.x + Math.sin(o.way) * o.go, z: o.z + Math.cos(o.way) * o.go }, low = ground(e.x, e.z); let worst = 1e9; for (let i = 0; i < 24; i++) { const side = (i / 24) * Math.PI * 2; let v = 0.5 * Math.abs(Math.abs(wrapAngle(side)) - 1.9); for (let k = 0.15; k <= 1.3; k += 0.15) { const x = e.x + Math.sin(o.way + side) * L * k, z = e.z + Math.cos(o.way + side) * L * k, y = low + L * k * 0.6; v += Math.max(0, ground(x, z) + 12 - y) * 0.1; for (const s of sea.solids.near({ x, z }, 14)) for (let j = 0; j < s.length; j += 4) if (Math.hypot(s[j] - x, s[j + 2] - z) < s[j + 3] + 14 && s[j + 1] + s[j + 3] > y - 10) { v += 1; break; } } if (v < worst) { worst = v; o.side = side; } }
    }
    const step = clamp(share - Math.max(0, this.laid), 0, 0.05) * 14; this.laid = share; const limp = smooth(0.1, 0.5, share), t = smooth(0, 0.72, share) * 0.55 + 0.45 * clamp(share / 0.72), x = o.x + Math.sin(o.way) * o.go * t, z = o.z + Math.cos(o.way) * o.go * t, roll = 1.42 * smooth(0.5, 0.82, share), flat = ground(x, z) + L * 0.07, y = Math.max(flat, lerp(o.y, flat, smooth(0.08, 0.78, share))), was = p.y;
    p.set(x, share < 0.12 ? lerp(was, y, 0.06) : y, z); const turn = o.yaw + wrapAngle(o.way - o.yaw) * smooth(0, 0.35, share), ahead = (ground(x + Math.sin(turn) * 30, z + Math.cos(turn) * 30) - ground(x - Math.sin(turn) * 30, z - Math.cos(turn) * 30)) / 60; q.yaw = turn; q.pitch = lerp(-0.3 * Math.sin(Math.PI * clamp(share / 0.8)), Math.atan(ahead), smooth(0.6, 0.85, share)); q.phase += step * 7 * (1 - limp);
    this.art.set(0, p, L, turn, q.pitch, q.phase, 0.6 * (1 - limp) + 0.02, 0.14 + 0.2 * limp, 0.12 * limp, roll);
  }
  /** Where it is seen from then: from the side, and closer and closer. */
  frame(camera: THREE.PerspectiveCamera, part: number): void {
    const p = this.player.position, L = this.life.length, near = smooth(0.1, 0.9, part), a = this.from.way + this.from.side + 0.3 * (1 - near), d = L * lerp(1.75, 1.15, near) * (innerHeight > innerWidth ? 1.5 : 1), to = this.v.set(p.x + Math.sin(a) * d, p.y + d * lerp(0.22, 0.62, near), p.z + Math.cos(a) * d); to.y = Math.max(to.y, this.sea.terrain.height(to.x, to.z) + 16); camera.position.lerp(to, smooth(0, 0.16, part)); camera.lookAt(p.x, p.y - d * lerp(0.1, 0.26, near), p.z);
  }
  private draw(dt: number): void {
    const { player: q, life, cutter } = this, live = life.alive, near = cutter.aim, want = !live ? 0.35 : cutter.saw.open > 0 ? 1 : near && this.open ? 0.4 : 0.14; this.jaw = damp(this.jaw, want, cutter.saw.open > 0 ? 30 : 12, dt);
    const fins = this.finMotion;
    if (live) fins.update(dt, q.speed / (CUTTER_FINS.dash * Math.sqrt(q.size)), q.turn);
    this.art.set(0, q.position, life.length, q.yaw, q.pitch, q.phase, live ? fins.effort : 0.03, this.jaw,
      live ? fins.bend : 0, live ? fins.roll : 1.3);
  }
  private advice(): string {
    const { life: l, sea, cutter, player } = this; if (!l.alive || sea.hud.danger > 0.3 || l.adult) return ''; const F = key('F', this.buttons.action), p = player.position, c = mark(cutter.coils.list, cutter.mouth, player.yaw, 300), clean = c && aside(c, p) < gape(c);
    if (l.stage === PUP) { if (l.food > 4) return ''; const f = mark(cutter.ribbons.list, cutter.mouth, player.yaw, 170); return !f ? (l.eaten ? '' : `You never stop swimming. Steer with ${touch ? 'the stick' : '<b>W A S D</b>'} towards the arrow.`) : this.open ? `Press ${F}!` : f.y > cutter.mouth.y + 14 ? `They are above you. Hold ${key('Space', this.buttons.swim)} to rise.` : f.y < cutter.mouth.y - 14 ? `They are below you. Hold ${key('E', this.buttons.dig)} to sink.` : l.eaten ? 'Come from behind, so that they do not see you.' : 'Conodonts, little swimmers shaped like eels. Come from behind, so that they do not see you.'; }
    if (l.stage === GREAT || l.food > (l.stage === HALF ? 6 : 16)) return '';
    if (!c) return l.food ? '' : 'Ammonoids drift along the wall. Follow the arrow.'; const close = cutter.aim === c, up = c.y - cutter.mouth.y; if (!l.food && !close && Math.abs(up) > 24) return up > 0 ? `It is above you. Hold ${key('Space', this.buttons.swim)} to rise.` : `It is below you. Hold ${key('E', this.buttons.dig)} to sink.`; if (!clean) return c.state === 'jet' ? 'It jets away, shell first. Follow it: one jet is all it has.' : l.stage === HALF ? 'You are behind its shell. Swim round it until the ring turns gold.' : ''; if (close) return `Press ${F}!`; if (l.stage === HALF) return `Gold: its open side faces you. Swim straight at it, and press ${F} when the ring is bright gold.`; return cutter.saw.run ? '' : 'Faint rings show the next ones in the string. Steer so that one cut leads to the next.';
  }
  private show(dt: number, playing: boolean): void {
    const { life, player, cutter: { saw }, sea: { hud, community: C } } = this, label = $('energy').firstChild!, hid = this.cover > 8, hunted = C.hunters.some((h) => h.onMe), run = saw.run, last = life.stage === GREAT, scent = last && C.sky.inside(player.position) ? C.sky.scent : 0, word = scent > 0.02 ? 'Shark nears' : 'Run'; if (label.nodeValue !== word) label.nodeValue = word; hud.text('stage', `${life.now.name}, ${Math.round(life.length)} cm`); hud.bar('growth', life.adult ? 1 : clamp(life.food / life.now.food)); hud.flag('growbar', 'ready', false); hud.flag('energy', 'show', playing && life.alive && (run > 0 || scent > 0.02)); hud.flag('energy', 'low', scent > 0.02 ? scent > 0.55 : saw.left < 2); hud.bar('fuel', scent > 0.02 ? scent : saw.left / CHAIN); hud.flag('moult', 'show', playing && touch); const b = $('moult'); if (b.textContent !== 'Cut') b.textContent = 'Cut';
    hud.text('state', life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : hid ? 'Safe between the sponges' : hunted ? 'Hunted' : run > 1 ? `${run} cuts in a row` : last ? (C.sky.t < 7 ? 'The light is failing' : 'Ash is falling') : 'Out in the open'); hud.flag('state', 'bad', life.wound > 0 || (hunted && !hid)); hud.flag('state', 'good', life.wound <= 0 && (hid || run > 1)); hud.bar('stamina', player.stamina); hud.flag('effort', 'show', player.stamina < 0.98); if (!playing) return; hud.tip(this.advice()); hud.update(dt);
  }
}
