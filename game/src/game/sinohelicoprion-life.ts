import * as THREE from 'three/webgpu';
import { clamp, damp, wrapAngle } from '../core/noise.ts';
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
import { aside, CHAIN, CUTTER_FULL, CUTTER_STAGES, EDGE, gape, HALF, mark, reach, START, type Coil } from './reef-edge.ts';

const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>';
/** What is said of each hunter when it has caught the player. */
const CAUGHT: Record<string, { name: string; text: string }> = {
  ctenacanth: { name: 'Caught by the large shark', text: '<p>It was faster than you in open water. Between the tall sponges it could not have followed.</p><p>Teeth of sharks like this one are known from this time and region. That one hunted here, and its size, is our guess.</p>' },
  sinohelicoprion: { name: 'Caught by one of your own kind', text: '<p>It was fully grown, and you were not.</p><p>Only teeth of <i>Sinohelicoprion</i> have been found. Nobody knows whether they hunted each other.</p>' },
};
/** A life as Sinohelicoprion, in a first piece from half grown to grown: it never stops swimming, and cuts ammonoids out of their shells in passing. */
export class SinohelicoprionLife extends Chapter<ReefCompany> {
  readonly id = 'sinohelicoprion'; readonly buttons = { swim: 'Rise', dig: 'Sink', action: 'Cut', dash: 'Dash' }; readonly keys = 'Space rise, E sink, Shift dash, F cut'; override readonly roam = { near: 90, far: 440, edge: EDGE };
  readonly life: Life; readonly player: Swimmer; readonly cutter: Cutter; private art: Flock; private gates = [new Gate(), new Gate(), new Gate()]; private clock = 0; private jaw = 0; private wasF = false; private done: boolean; private finish = -1; private sulk = 0; private open = false; private v = new THREE.Vector3(); private bumps = 0; private misses = 0;
  constructor(sea: Sea<ReefCompany>, saved: Partial<Saved> | null) {
    super(sea); this.life = new Life(saved, CUTTER_STAGES); this.done = this.life.adult; this.player = new Swimmer(CUTTER_FINS, sea.terrain, sea.solids); this.cutter = new Cutter(this.life, this.player, sea.community.coils, sea.terrain); this.art = reefFlock('sinohelicoprion', 1, sea.texture > 512 ? 1.7 : 1); this.art.room = 0.3; this.art.exact.add(0); this.root.add(this.art.mesh, ...this.gates.map((g) => g.root)); this.begin(true);
  }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow(this.life.length / 9, 0.8) * 1.5, steps: 0, weight: 0, digging: 0, swimming: clamp(p.speed / 90) }; }
  *outlines(): Generator<Body> { if (this.life.alive) yield swimmer(this.player, { player: true }); }
  get dangers() { const p = this.player; return [this.threat(p.position, p.speed * 0.5 + 2, this.life.length * 0.5)]; }
  get foes(): string[] { return this.life.adult ? [] : this.life.stage === HALF ? ['ctenacanth'] : ['ctenacanth', 'sinohelicoprion']; }
  private get cover(): number { return this.sea.community.covered(this.player.position); }

  begin(first = false): void {
    const { life, player, sea } = this, C = sea.community; life.restart(); this.finish = -1; this.cutter.saw.reset(); player.size = life.now.length / CUTTER_FULL; C.quarry = null; C.strings = life.stage > HALF; C.inView = (p) => this.onScreen(this.v.set(p.x, p.y, p.z)); sea.terrain.follow(START.x, START.z); player.place(START.x, START.z, Math.PI / 2, 46); C.gather(START.x, START.z, this.roam.near, this.roam.far, this.roam.edge); this.face(); void first; this.closeCard();
  }
  override forage(): Spot | null { const p = this.player.position, c = this.life.adult ? null : this.next(p, 1e9); this.goal = 'Ammonoid'; return c; }
  /** The one that is quickest to get to, turning included. */
  private next(p: Spot, far: number): Coil | null { let best: Coil | null = null, d = far; for (const c of this.cutter.coils.list) { if (c.state === 'gone') continue; const k = Math.hypot(c.x - p.x, (c.y - p.y) * 1.6, c.z - p.z) + 50 * Math.abs(wrapAngle(Math.atan2(c.x - p.x, c.z - p.z) - this.player.yaw)); if (k < d) { d = k; best = c; } } return best; }

  update(dt: number): void {
    const { life, player, sea, cutter } = this, { controls, community: C } = sea, p = player.position, playing = controls.enabled, able = playing && life.alive, L = life.length; if (playing) life.update(dt); this.clock += dt; this.sulk = Math.max(0, this.sulk - dt);
    const i = controls.read(), held = able && controls.holding('KeyF', 'moult'), pressed = held && !this.wasF; this.wasF = held;
    if (!life.alive) p.y = Math.max(p.y - dt * 20, sea.terrain.height(p.x, p.z) + L * 0.1);
    else {
      const bite = cutter.update(dt, able ? { x: i.x, z: i.z, up: (i.swim ? 1 : 0) - (i.dig ? 1 : 0), dash: controls.dash, cut: pressed } : { x: 0, z: 0, up: 0, dash: false, cut: false }, sea.near); if (pressed && cutter.saw.open > 0) sea.sound.step(1.5, 1.4); if (bite && able) this.told_(bite); if (able && cutter.saw.open > 0) this.snack(); this.nudge();
    }
    C.quarry = { x: p.x, y: p.y, z: p.z, length: L, cover: this.cover, foes: this.foes, open: able && !sea.calm && life.grace <= 0 && !life.adult, speed: player.speed };
    if (able && life.grow()) this.bigger(); this.listen(able); this.refuge(able); this.gate(able, dt); this.draw(dt); this.show(dt, playing);
    if (this.finish > 0 && (this.finish -= dt) <= 0 && life.alive) this.card('Fully grown', `<p>Nothing on this reef edge is a match for you now. You are about ${CUTTER_FULL} cm long.</p><p>In all the world, only teeth of <i>Sinohelicoprion</i> have been found. Your body, your size and your prey are worked out from relatives.</p>${GUESS}<p>This is the first piece of this reef. Its great finale and its ending are still to come.</p>`, 'Keep swimming');
  }
  /** What a bite has come to. */
  private told_(b: Bite): void {
    const { life, sea, player, cutter } = this, { hud, sound, community: C, journal } = sea, c = b.coil, run = cutter.saw.run;
    if (b.what === 'clean' && c) {
      sound.cue('eat'); sound.step(0.7, 1.2); C.husk(c, player.yaw); journal.learn('pseudotirolites', life.eaten > 3 ? 2 : 1); journal.learn(this.id, 1); if (life.eaten > 9) journal.learn(this.id, 2); this.bumps = this.misses = 0; this.onSave();
      if (life.stage === HALF) { if (this.once('clean')) hud.tip('Pulled right out of its shell. The empty shell sinks.', 3.5); } else if (run === 2) hud.tip('Two in a row! That one counted double.', 2); else if (run === 3) hud.tip('Three in a row! From here on each one counts three times.', 2.5); else if (run === 5) sound.cue('find');
    } else if (b.what === 'bump' && c) { sound.cue('crack'); this.hit_(c); this.bumps++; journal.learn('pseudotirolites', 1); hud.tip(this.bumps < 3 ? 'Your teeth slid off the shell. Now it spins: its open side comes round to you. Turn, and come again.' : `Only the open side lets your teeth in. Swim round until the ring turns gold, then press ${key('F', this.buttons.action)}.`, 4); }
    else if (b.what === 'empty') { if (++this.misses % 4 === 0) hud.tip(`Too early. Wait until the ring glows bright, then press ${key('F', this.buttons.action)}.`, 3); }
    else if (b.what === 'lapsed' && this.once('lapsed')) hud.tip('Your run is over: too long without a cut. Look for the next one before you reach the first.', 4);
  }
  private hit_(c: Coil): void { this.sea.community.spill(c, 4, 0.35); }
  /** Small, soft fish in the way of open jaws are half a meal. A nautiloid shuts its door. */
  private snack(): void {
    const { sea: { community: C, sound, hud, journal }, life, cutter } = this, m = cutter.mouth, f = C.small.quarry(['sinoplatysomus'], m, life.length * 0.1 + 7); if (f) { C.small.take(f); life.eat(0.5); cutter.saw.open = 0; cutter.saw.wait = 0.2; sound.cue('eat'); C.spill(m, 6, 0.4); journal.learn('sinoplatysomus', life.eaten > 5 ? 2 : 1); this.onSave(); if (this.once('fish')) hud.tip('A small fish. It fills you only half as much as an ammonoid.', 3); return; }
    const n = C.small.quarry(['nautilid'], m, life.length * 0.06 + 7); if (n) { cutter.saw.bump(); sound.cue('crack'); n.fear = 2; n.goal = this.player.yaw; n.speed = 60; journal.learn('nautilid', 2); if (this.once('hood')) hud.tip('A nautiloid. It pulled a leathery hood over its door, as its living relative does. Nothing to get here.', 5); }
  }
  /** Nobody swims through an ammonoid: with its jaws shut it pushes them aside. */
  private nudge(): void { const q = this.player, L = this.life.length, p = q.position, s = Math.sin(q.yaw), k = Math.cos(q.yaw); for (const c of this.cutter.coils.list) { if (c.state === 'gone' || c === this.cutter.saw.at) continue; const dx = c.x - p.x, dz = c.z - p.z, along = clamp(dx * s + dz * k, -L * 0.4, L * 0.44), ox = dx - s * along, oz = dz - k * along, oy = c.y - p.y - Math.sin(q.pitch) * along, d = Math.hypot(ox, oy, oz), r = c.size * 0.45 + L * 0.07; if (d >= r || d < 1e-3) continue; const g = (r - d) / d; c.x += ox * g; c.y += oy * g; c.z += oz * g; } }

  private bigger(): void {
    const { life, sea } = this, C = sea.community; sea.sound.cue('find'); life.grace = Math.max(life.grace, 6); this.cutter.saw.reset(); sea.hud.toast(life.adult ? `<b>${life.now.name}</b>` : `<b>${life.now.name}</b> You are now ${life.now.length} cm long.`, 5); this.onSave();
    if (!life.adult) { C.strings = true; C.coils.thread(this.player.position, this.clock); this.after(() => sea.hud.tip('Single ammonoids hardly fill you now. They drift along the edge of the reef in long strings: cut one after another, without a stop.', 8), 2.5); return; }
    if (!this.done) { this.done = true; sea.journal.learn(this.id, 3); this.finish = 5; }
  }
  /** What the hunters are up to. */
  private listen(able: boolean): void {
    const { sea, player, life } = this, C = sea.community, { hud, sound, journal } = sea, p = player.position;
    for (const n of C.news.splice(0)) {
      const big = n.who === 'ctenacanth', WHO = big ? 'The large shark' : 'A grown one of your own kind'; if (n.what === 'caught' && n.at && this.onScreen(this.v.set(n.at.x, n.at.y, n.at.z))) { journal.learn(n.who, 1); journal.learn(n.who, 2); } if (!able) continue;
      if (n.what === 'seen') { sound.cue('danger'); journal.learn(n.who, 1); hud.tip(this.once(`seen${n.who}`) ? `${WHO} is after you. Swim in between the tall sponges, where it does not fit, and circle there.` : `${WHO} is after you.`, this.told.has(`again${n.who}`) ? 2.5 : 6); this.told.add(`again${n.who}`); }
      else if (n.what === 'lunge') { sound.step(1.8, 0.5); if (this.once('lunge')) hud.tip(`It is about to rush. Dash aside with ${key('Shift', this.buttons.dash)}.`, 2.5); } else if (n.what === 'left') { journal.learn(n.who, 2); if (this.once('left')) hud.tip('It has given up on you, and looks for others.', 4); } else if (n.what === 'bite') this.struck(n.who, n.at!);
    }
    const t = C.threat; this.compass(Math.atan2(t.at.x - p.x, t.at.z - p.z), able && life.alive ? t.level * (this.cover > 8 ? 0.5 : 1) : 0);
  }
  private refuge(able: boolean): void { const C = this.sea.community, p = this.player.position; this.haven = null; if (!able || this.cover > 0 || !C.hunters.some((h) => h.onMe)) return; const g = nearest(C.edge.bay, p); if (g) this.haven = { way: Math.atan2(g.x - p.x, g.z - p.z), label: 'Tall sponges', plain: true }; }
  private struck(who: string, from: Spot): void {
    const { life, sea, player } = this, C = sea.community, p = player.position, bite = life.bite(); if (bite === 'safe') return; this.hit(); sea.sound.cue('crack'); C.dismiss(); this.cutter.saw.reset(); C.spill(p, 7, 0.6, true); player.yaw = Math.atan2(p.x - from.x, p.z - from.z); player.speed = 110 * Math.sqrt(player.size); sea.journal.learn(who, 2);
    if (bite === 'hurt') { sea.hud.tip(`${who === 'ctenacanth' ? 'The large shark' : 'One of your own kind'} bit you, and you tore free. A second bite before that heals would be the end.`, 6); return; } this.onSave(); const T = CAUGHT[who]; this.after(() => { if (!life.alive) this.card(T.name, `${T.text}${GUESS}`, 'Start again from this size'); }, 1.3);
  }

  /** The rings round the next ones: bright round the one a bite would go for, faint round those after it. */
  private gate(able: boolean, dt: number): void {
    const { gates, cutter, player, life } = this, m = cutter.mouth, far = 190 + life.length * 1.5, best = able ? mark(cutter.coils.list, m, player.yaw, far) : null; this.open = false; for (const g of gates) g.hide(); if (!best) return;
    // The lens rises over one that swims lower, so that the player's own tail does not stand in front of it.
    this.sea.controls.tilt(clamp(Math.atan2(this.player.position.y - best.y, Math.hypot(best.x - m.x, best.z - m.z) + life.length) + 0.34, 0.16, 0.95), dt);
    const near = Math.hypot(best.x - m.x, best.y - m.y, best.z - m.z) < reach(life.length); this.open = gates[0].show(best, player.position, this.eye, near ? 1 : 0.7); if (life.stage === HALF) return;
    const rest = cutter.coils.list.filter((c) => c !== best && c.state !== 'gone' && Math.hypot(c.x - m.x, c.y - m.y, c.z - m.z) < far * 1.3 && Math.abs(wrapAngle(Math.atan2(c.x - m.x, c.z - m.z) - player.yaw)) < 1.2).sort((a, b) => Math.hypot(a.x - best.x, a.z - best.z) - Math.hypot(b.x - best.x, b.z - best.z)); rest.slice(0, 2).forEach((c, i) => gates[i + 1].show(c, best, this.eye, 0.34));
  }
  private draw(dt: number): void {
    const { player: q, life, cutter } = this, live = life.alive, near = cutter.aim, want = !live ? 0.35 : cutter.saw.open > 0 ? 1 : near && this.open ? 0.4 : 0.14; this.jaw = damp(this.jaw, want, cutter.saw.open > 0 ? 30 : 12, dt); const work = clamp(q.speed / (CUTTER_FINS.cruise * Math.sqrt(q.size)), 0, 1.6);
    this.art.set(0, q.position, life.length, q.yaw, q.pitch, q.phase, live ? 0.35 + 0.6 * work : 0.03, this.jaw, clamp(q.turn * 0.24, -0.4, 0.4), -clamp(q.turn * 0.26, -0.5, 0.5) + (live ? 0 : 1.3));
  }
  private advice(): string {
    const { life: l, sea, cutter, player } = this; if (!l.alive || sea.hud.danger > 0.3 || l.adult) return ''; const F = key('F', this.buttons.action), p = player.position, c = mark(cutter.coils.list, cutter.mouth, player.yaw, 300), clean = c && aside(c, p) < gape(); if (l.eaten > (l.stage === HALF ? 6 : 26)) return '';
    if (!c) return l.eaten ? '' : `You never stop swimming. Steer with ${touch ? 'the stick' : '<b>W A S D</b>'} towards the arrow.`; const close = cutter.aim === c; if (!clean) return c.state === 'jet' ? 'It jets away, shell first. Follow it: one jet is all it has.' : l.stage === HALF ? 'You are behind its shell. Swim round it until the ring turns gold.' : ''; if (close) return `Press ${F}!`; if (l.stage === HALF) return `Gold: its open side faces you. Swim straight at it, and press ${F} when you are close.`; return cutter.saw.run ? '' : 'Faint rings show the next ones in the string. Steer so that one cut leads to the next.';
  }
  private show(dt: number, playing: boolean): void {
    const { life, player, cutter: { saw }, sea: { hud, community: C } } = this, label = $('energy').firstChild!, hid = this.cover > 8, hunted = C.hunters.some((h) => h.onMe), run = saw.run; if (label.nodeValue !== 'Run') label.nodeValue = 'Run'; hud.text('stage', `${life.now.name}, ${Math.round(life.length)} cm`); hud.bar('growth', life.adult ? life.goal : clamp(life.food / life.now.food)); hud.flag('growbar', 'ready', false); hud.flag('energy', 'show', playing && life.alive && run > 0); hud.flag('energy', 'low', saw.left < 2); hud.bar('fuel', saw.left / CHAIN); hud.flag('moult', 'show', playing && touch); const b = $('moult'); if (b.textContent !== 'Cut') b.textContent = 'Cut';
    hud.text('state', life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : hid ? 'Safe between the sponges' : hunted ? 'Hunted' : run > 1 ? `${run} cuts in a row` : 'Out in the open'); hud.flag('state', 'bad', life.wound > 0 || (hunted && !hid)); hud.flag('state', 'good', life.wound <= 0 && (hid || run > 1)); hud.bar('stamina', player.stamina); hud.flag('effort', 'show', player.stamina < 0.98); if (!playing) return; hud.tip(this.advice()); hud.update(dt);
  }
}
