import * as THREE from 'three/webgpu';
import { BAY, channel, nearest } from './bay.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import { Life, type Saved } from './life.ts';
import type { Mark } from './legacy.ts';
import { Lesson } from './sizes.ts';
import { Challenger, feeds, GULP, Hold, Lock, MEGA_FULL, MEGAMASTAX_STAGES, STARVE, Strike, worth, type Temper } from './jaws.ts';
import { Swimmer, type Fins } from '../creature/swimmer.ts';
import type { Flock } from '../creature/kit.ts';
import { qujingFlock } from '../creature/qujing.ts';
import { jawbone } from '../creature/known.ts';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import type { Body, Place } from '../world/apart.ts';
import { swimmer } from '../world/bodies.ts';
import type { BayCompany, Hunter } from '../world/qujing.ts';
import type { Dweller } from '../world/dwellers.ts';
import { $ } from '../ui/hud.ts';
import { JawCue } from '../ui/jawcue.ts';
import { mode } from './mode.ts';

const FINS: Fins = { cruise: 78, dash: 78, turn: 2.3, climb: 42, keel: 8, ceiling: 190, dashTime: 9, rest: 1, bulk: { front: 46, back: 40, wide: 6.5, tall: 9 } };
const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>';
const NAMES: Record<string, string> = { spinyfish: 'a spiny fish', qilinyu: '<i>Qilinyu</i>', dunyu: '<i>Dunyu</i>', entelognathus: '<i>Entelognathus</i>', kuantitrilobite: 'a trilobite', guiyu: '<i>Guiyu</i>' };
/** Those with bone or shell at the front. Teeth break on it. */ const HARD = new Set(['qilinyu', 'dunyu', 'entelognathus']);
/** The largest prey it can hold, as a share of its own length. */ const MOST = 0.5;
const TEMPERS: Temper[] = ['steady', 'quick', 'false'];
interface Catch { fish: Dweller | null; other: Hunter | null; id: string; length: number; stolen: boolean }

/** One life as Megamastax, the big mouth of the bay: it creeps up, rushes, holds on, and swallows. Small, it hides from its own kind; half grown, it steals from it; nearly grown, it must feed an empty stomach; full grown, it fights for the channel. */
export class MegamastaxLife extends Chapter<BayCompany> {
  readonly id = 'megamastax'; readonly buttons = { swim: 'Rise', dig: 'Sink', action: 'Bite', dash: 'Creep' }; readonly keys = 'Shift creep, F bite and hold on, Space rise, E sink';
  readonly life: Life; readonly player: Swimmer; override readonly roam = { near: 20, far: 200, edge: BAY };
  protected override readonly lesson = new Lesson('megamastax'); private art: Flock; private foeArt: Flock; readonly strike = new Strike(); hold: Hold | null = null; prey: Catch | null = null; /** 1 with every fang in place. */ teeth = 1;
  readonly foe = new Challenger(); /** How fast it is turning, and how far it has rolled over. A body that size swings into a turn. */ private foeTurn = 0; private foeRoll = 0; lock: Lock | null = null; private jaw = 0; private was = false; private felt = 0; private shake = 0; private tug = 0; private missed = 0; private empty = 0; private done = false; private finish = -1; private aimed: { x: number; y: number; z: number } | null = null; private slow = 0; /** Fights lost against this rival. It tires too, so that nobody is stuck here for good. */ private losses = 0; private readonly cue = new JawCue(); /** How hard it is being dragged about just now, which way the locked jaws push, and how far it still has to swing round. None of them jumps. */ private haul = 0; private shove = 0; private twist = 0; /** Seconds until the next rival comes. */ private next = 0;
  constructor(sea: Sea<BayCompany>, saved: Partial<Saved> | null) {
    super(sea); this.life = new Life(saved, MEGAMASTAX_STAGES); this.done = this.life.adult; this.player = new Swimmer(FINS, sea.terrain, sea.solids); this.art = qujingFlock('megamastax', 1, 2); this.foeArt = qujingFlock('megamastax', 1, 1.5); this.art.room = this.foeArt.room = 0.22; this.root.add(this.art.mesh, this.foeArt.mesh); this.begin(true);
  }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow((this.life.length / 7.2) * 0.86, 0.88), steps: 0, weight: 0, digging: 0, swimming: clamp(p.speed / 90) }; }
  private get creeping(): boolean { return this.slow > 0.5; }
  /** How far off others notice it: less when it creeps, in a cloud of mud, or coming from below. */
  get stir(): number { const L = this.life.length, t = this.target(L * 3), below = t && t.y - this.player.position.y > L * 0.2; if (this.strike.on) return L * 0.8; return L * (this.creeping ? 0.6 : lerp(0.9, 1.75, clamp(this.player.speed / (FINS.cruise * Math.sqrt(L / MEGA_FULL))))) * (this.sea.community.storm.murk > 0.25 ? 0.5 : 1) * (below ? 0.7 : 1); }
  get dangers() { const p = this.player; return this.hold ? [] : [this.threat(p.position, Math.max(p.speed, 2), this.stir)]; }
  *outlines(): Generator<Body> { if (this.life.alive) yield swimmer(this.player, { player: true, touches: this.strike.busy || this.hold || this.lock ? true : undefined }); if (this.foe.here) { const f = this.foe, L = f.length; yield { at: f, x: f.x, y: f.y, z: f.z, yaw: f.yaw, pitch: 0, front: L * 0.46, back: L * 0.4, wide: L * 0.06, tall: L * 0.09, rooted: true, touches: f.mood === 'locked' || f.mood === 'rush' ? true : undefined }; } }
  override get clasped(): (Place | null | undefined)[] { return [this.prey?.fish, this.prey?.other?.mind]; }
  private ground = (x: number, z: number) => this.sea.terrain.height(x, z);
  private get mouth(): THREE.Vector3 { const p = this.player, c = Math.cos(p.pitch), L = this.life.length * 0.43; return new THREE.Vector3(p.position.x + Math.sin(p.yaw) * c * L, p.position.y + Math.sin(p.pitch) * L, p.position.z + Math.cos(p.yaw) * c * L); }
  private fit(): void { const C = this.sea.community, s = this.view.scale; C.scale = Math.min(s, 5); C.lively = false; C.digs = C.settles = false; this.roam.far = Math.min(620, 120 + 62 * s); this.roam.near = 14 + this.life.length * 0.9; }

  begin(first = false): void {
    const { life, player, sea } = this, C = sea.community, bay = C.bay; this.release(); this.lock = null; this.foe.mood = 'gone'; life.restart(); life.grace = Math.max(life.grace, life.stage ? 8 : 20); this.strike.stop(0); this.teeth = 1; this.empty = 0; this.finish = -1; this.jaw = 0; life.energy = Math.max(life.energy, 0.7); this.fit();
    const at = first && !life.stage ? { x: 0, z: 0 } : player.position, L = life.now.length, t = nearest(bay, life.stage < 3 ? at : { x: channel(at.z) - 260, z: at.z }, (o) => o.x < channel(o.z) && (life.stage > 0 || o.ways === 'wide'))!, a = Math.atan2(at.x - t.x, at.z - t.z), out = t.r + 14 + L * 0.8, x = life.stage < 3 ? t.x + Math.sin(a) * out : channel(at.z), z = life.stage < 3 ? t.z + Math.cos(a) * out : at.z;
    sea.terrain.follow(x, z); player.size = L / MEGA_FULL; player.place(x, z, a, L * 0.3 + 6); C.gather(x, z, this.roam.near, this.roam.far, this.roam.edge); this.next = 5; this.face(this.forage() ?? { x: x + Math.sin(a), z: z + Math.cos(a) }); sea.controls.pitch = 0.3; this.closeCard();
  }
  override leave(): void { this.release(); this.lock = null; this.cue.hide(); super.leave(); }

  /** Whether it can take this one, and how much it wants it. */
  private fair(t: { id: string; length: number }): boolean { return t.length <= this.life.length * MOST && !!NAMES[t.id] && (this.life.stage < 2 || t.length > 9 || t.id === 'spinyfish'); }
  private *wanted(): Generator<{ x: number; y: number; z: number; yaw: number; length: number; id: string; fish: Dweller | null; other: Hunter | null; stolen: boolean }> {
    const C = this.sea.community, L = this.life.length; for (const t of C.small.list) if (t.gone <= 0 && !t.held && this.fair(t)) yield { x: t.x, y: t.y, z: t.z, yaw: t.yaw, length: t.length, id: t.id, fish: t, other: null, stolen: false };
    for (const h of C.hunters) { if (h.gone > 0 || h.held) continue; const m = h.mind; if (h.id === 'guiyu' && h.local.length <= L * MOST) yield { x: m.x, y: m.y, z: m.z, yaw: m.yaw, length: h.local.length, id: h.id, fish: null, other: h, stolen: false }; if (h.id === 'megamastax' && h.meal?.fish && this.life.stage < 3 && this.fair(h.meal.fish)) { const f = h.meal.fish; yield { x: f.x, y: f.y, z: f.z, yaw: m.yaw, length: f.length, id: f.id, fish: f, other: h, stolen: true }; } }
  }
  /** What a rush would go for: the closest one ahead. */
  private target(reach: number) { const p = this.mouth, yaw = this.player.yaw; let best = null, d = reach; for (const t of this.wanted()) { const k = Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z), off = Math.abs(wrapAngle(Math.atan2(t.x - p.x, t.z - p.z) - yaw)); if (off < 0.75 && k * (1 + off * 0.6) < d) { d = k * (1 + off * 0.6); best = t; } } return best; }
  override forage(): Spot | null { const l = this.life; if (this.hold || this.lock || l.adult || (l.stage === 3 && l.wound <= 0)) return null; const p = this.player.position, small = this.life.length * 0.09; let best: Spot | null = null, d = 1e9; for (const t of this.wanted()) { if (t.length < small || t.id === 'kuantitrilobite') continue; const k = Math.hypot(t.x - p.x, t.z - p.z) * (t.stolen ? 0.45 : t.length > this.life.length * GULP ? 0.8 : 1); if (k < d) { d = k; best = { x: t.x, y: t.y, z: t.z }; } } this.goal = best && this.robbing(best) ? 'Its catch' : ['Small fish', 'Fish', 'Big fish', 'Food to heal'][l.stage]; return best; }
  private robbing(s: Spot): boolean { const f = this.sea.community.giant.meal?.fish; return !!f && f.x === s.x && f.z === s.z; }
  override get errand(): Mark | null { return this.life.alive && this.life.stage === 3 && this.foe.here && this.foe.mood !== 'flee' && !this.lock && !(this.foe.mood === 'back' && this.life.wound > 0) ? ({ x: this.foe.x, y: this.foe.y, z: this.foe.z, label: 'The other giant' } as Mark) : null; }

  /** Lets go of whatever hangs on its teeth. */
  private release(): void { const c = this.prey, C = this.sea.community; if (c?.fish) { c.fish.held = false; c.fish.fear = 2; c.fish.goal = this.player.yaw + (Math.random() - 0.5); } else if (c?.other) { C.seize(c.other, false); c.other.mind.flee(this.player.position, 3); } this.prey = null; this.hold = null; }
  private rival(): void { const { life, player, sea, foe } = this, p = player.position; if (!life.alive || life.stage !== 3 || foe.here) return; let z = p.z + (p.z > 0 ? -1 : 1) * 420; if (Math.abs(z) > 1100) z = p.z - Math.sign(z) * 420; const x = channel(z); foe.begin(x, this.ground(x, z) + 40, z, 92 + life.food * 7); sea.sound.cue('danger'); sea.hud.toast(`<b>Another giant</b> ${['One of your own kind has come into your channel.', 'A second one wants the channel. It pulls in quick jerks.', 'The biggest of them all. Not every twitch of it is real.'][life.food]}`, 5); }

  private laid = -1; private fell = 0; private halves: [Flock, Flock] | null = null;
  /** It lies on its side and rots, and the lower jaw drops off first, as it does in dead fish today. */
  override lie(share: number): void {
    if (share < 0) { this.laid = -1; for (const h of this.halves ?? []) h.mesh.visible = false; this.art.mesh.visible = true; return; }
    if (!this.halves) { this.halves = [jawbone(qujingFlock(this.id, 1, 2), false), jawbone(qujingFlock(this.id, 1, 2), true)]; for (const h of this.halves) { h.room = 0.2; this.root.add(h.mesh); } }
    if (this.laid < 0) { this.finish = -1; this.release(); this.lock = null; this.foe.mood = 'gone'; this.fell = this.player.position.y; } this.laid = share; for (const h of this.halves) h.mesh.visible = share > 0.5; this.art.mesh.visible = share <= 0.5; this.draw();
  }

  update(dt: number): void {
    const { life, player, sea, strike } = this, { controls, community: C } = sea, p = player.position; this.fit(); if (this.laid >= 0) { C.near = []; if (C.quarry) C.quarry.open = false; this.draw(); return; }
    const playing = controls.enabled, able = playing && life.alive, i = controls.read(), press = able && controls.holding('KeyF', 'moult'), now = press && !this.was; this.was = press; if (playing) life.update(dt); player.size = life.length / MEGA_FULL; this.felt += dt; this.shake = Math.max(0, this.shake - dt * 1.8); this.teeth = Math.min(1, this.teeth + dt / 55); C.running = able; this.slow = damp(this.slow, able && controls.dash ? 1 : 0, 7, dt);
    const L = life.length; if (life.alive) {
      if (now && !this.hold && !this.lock && strike.begin(L)) { const t = this.target(L * 1.9); this.aimed = t; sea.sound.step(0.8, 0.5); }
      if (strike.update(dt)) { sea.sound.thud(0.35 + player.size * 0.4, 0, 80); C.puff(p.x, p.y, p.z, L * 0.16); if (life.stage === 2) life.energy = Math.max(0, life.energy - 0.02); }
      if (strike.on) { const aim = this.aimed && this.target(L * 1.5) ? this.target(L * 1.5) : null, m = this.mouth; if (aim) { player.yaw += clamp(wrapAngle(Math.atan2(aim.x - m.x, aim.z - m.z) - player.yaw), -2.2 * dt, 2.2 * dt); p.y = damp(p.y, p.y + aim.y - m.y, 5, dt); } const v = Strike.speed(L); player.pace = v / (FINS.cruise * Math.sqrt(player.size)); player.speed = v; player.update(dt, { x: Math.sin(player.yaw), z: Math.cos(player.yaw), up: 0, dash: false }, sea.near); if (able) this.reach(); }
      else if (this.lock) { player.speed = damp(player.speed, 0, 6, dt); }
      else { const held = this.hold, weak = held ? 0.42 : lerp(1, 0.42, this.slow) * (strike.wind > 0 ? 0.25 : strike.rest > 0.3 ? 0.55 : 1); player.pace = damp(player.pace, weak, 5, dt); player.update(dt, playing ? { x: i.x, z: i.z, up: (i.swim ? 1 : 0) - (i.dig ? 1 : 0), dash: false } : { x: 0, z: 0, up: 0, dash: false }, sea.near); }
      if (strike.on && player.blocked > 0.25 && this.strike.left < 0.6 * (L * 1.55) / Strike.speed(L)) { strike.stop(1.3); this.teeth = Math.max(0.1, this.teeth - 0.2); this.hit(); sea.sound.thud(1, 0, 46); if (this.once('crash')) sea.hud.tip('You ran into the corals and broke some teeth. They grow back.', 4); }
      if (this.hold) this.wrestle(dt, able, press); if (able && life.stage === 3 && !this.foe.here && (this.next -= dt) <= 0) this.rival(); if (life.stage === 3 || this.foe.here) this.duel(dt, able, press);
    } else { p.y = Math.max(p.y - dt * 6, this.ground(p.x, p.z) + L * 0.09); this.duel(dt, false, false); }
    if (life.stage >= 3) { const g = C.giant, d = Math.hypot(g.mind.x - p.x, g.mind.z - p.z); if (g.gone > 0) g.gone = Math.max(g.gone, 9); else if (d > 560) { C.swallow(g); g.gone = 9; } else if (g.mind.mood !== 'flee') { C.leave(g, 99); g.mind.flee(p, 3); } /* the old giant gives way, and is seen to go */ }
    if (able) { this.hunger(dt); if (life.grow()) this.bigger(); }
    const hid = C.covered(p), after = able && !life.stage && hid < 14 && C.hunters.some((h) => h.onMe && h.mind.level > 0), home = after ? nearest(C.bay, p, (o) => o.ways === 'wide') : null; this.haven = home ? { way: Math.atan2(home.x - p.x, home.z - p.z), label: 'Wide corals' } : null; C.quarry = { x: p.x, y: p.y, z: p.z, length: L, cover: life.stage ? 0 : hid, open: able && !sea.calm && life.grace <= 0 && (life.stage === 0 || (life.stage === 1 && !!this.hold)), speed: player.speed, loud: this.creeping ? 0.55 : 1 }; C.near = this.foe.here ? [{ id: 'megamastax', x: this.foe.x, y: this.foe.y, z: this.foe.z, length: this.foe.length }] : [];
    this.jaw = damp(this.jaw, !life.alive ? 0.35 : strike.busy ? 1 : this.lock ? 0.8 : this.hold ? 0.42 + 0.16 * Math.sin(this.felt * 9) * (this.hold.rhythm.phase === 'surge' ? 1 : 0.4) : strike.rest > 0.5 ? 0.3 : 0.06, strike.on ? 16 : 9, dt);
    this.hunted(able); this.draw(); this.show(dt, playing); if (this.finish > 0 && (this.finish -= dt) <= 0 && life.alive) this.grown(`<p>The channel is yours. Nothing with a backbone, anywhere in the sea of your time, is known to have been bigger.</p>${GUESS}`, 'Keep hunting');
  }

  /** The rush: whatever the open mouth meets. */
  private reach(): void {
    const { life, sea, strike, foe } = this, C = sea.community, m = this.mouth, L = life.length; if (foe.here && (foe.mood === 'show' || foe.mood === 'rush' || foe.mood === 'locked')) return;
    for (const t of this.wanted()) {
      if (Math.hypot(t.x - m.x, (t.y - m.y) * 0.8, t.z - m.z) > L * 0.075 + t.length * 0.3 + 1.2) continue; strike.stop(0.5); this.missed = 0; this.shake = 1; this.lesson.used(); sea.journal.learn(t.id, 1); if (life.stage === 2) sea.journal.learn(this.id, 2);
      if (t.id === 'kuantitrilobite') { this.teeth = Math.max(0.1, this.teeth - 0.3); C.small.take(t.fish!); sea.sound.cue('crack'); this.swallowed({ fish: null, other: null, id: t.id, length: t.length, stolen: false }); if (this.once('shell')) sea.hud.tip('Shells break your fangs, and there is little meat in them. Better to go for something soft.', 5); return; }
      // Bone in front, flesh behind: a bite from behind keeps the teeth whole.
      const front = Math.cos(wrapAngle(Math.atan2(m.x - t.x, m.z - t.z) - t.yaw)) > 0.25; if (HARD.has(t.id) && front && !t.stolen && t.length > L * 0.12) { this.teeth = Math.max(0.1, this.teeth - 0.35); sea.sound.cue('crack'); if (this.once('bone')) sea.hud.tip('You bit on bone, and lost some fangs. Your hold is weaker until they grow back. Come from behind, where the armour ends.', 6); }
      if (t.stolen) { const h = t.other!; h.meal = null; h.full = 0; h.keen = true; h.waits = 0; h.mind.calm(); sea.hud.toast('<b>Stolen!</b> It counts double, but its owner is right behind you.', 3); this.grab({ fish: t.fish, other: null, id: t.id, length: t.length, stolen: true }); return; }
      const c: Catch = { fish: t.fish, other: t.other, id: t.id, length: t.length, stolen: false }; if (t.length <= L * GULP) { if (t.fish) C.small.take(t.fish); else if (t.other) C.swallow(t.other); this.swallowed(c); } else this.grab(c); return;
    }
    if (strike.left < 0.03) { this.missed++; if (this.missed === 2) sea.hud.tip(`They saw you coming. Hold ${key('Shift', this.buttons.dash)} to creep, come from below, or wait for a cloud of mud.`, 5); }
  }
  private grab(c: Catch): void {
    const { sea, life } = this, C = sea.community; this.prey = c; if (c.fish) c.fish.held = true; if (c.other) C.seize(c.other, true); this.hold = new Hold(c.length / life.length, c.length > life.length * 0.42 ? 'quick' : 'steady'); sea.sound.cue('danger'); const f = key('F', this.buttons.action);
    if (this.once('grab')) sea.hud.tip(`It hangs on your fangs. Hold ${f} to swallow it. When it pulls, let go at once, then hold again.`, 7); if (life.stage === 1 && !sea.calm) C.alarm(this.player.position.x, this.player.position.z);
  }
  /** The fight with the one on its teeth. */
  private wrestle(dt: number, able: boolean, press: boolean): void {
    const { player, sea, life } = this, H = this.hold!, c = this.prey!, C = sea.community, p = player.position; if (able) {
      const r = H.update(dt, press && H.time > 0.35, this.teeth), pulling = H.rhythm.phase === 'surge'; if (r === 'tell') { this.shake = 0.7; sea.sound.step(1.4, 1.9); } if (r === 'surge') { this.tug = Math.random() < 0.5 ? -1 : 1; sea.sound.thud(0.5, 0, 70); C.puff(p.x, p.y, p.z, life.length * 0.12); }
      this.haul = damp(this.haul, pulling ? 1 : 0, 9, dt); if (this.haul > 0.02) { const w = clamp(c.length / life.length) * this.haul; player.yaw += this.tug * w * 1.5 * dt; const s = life.length * 0.45 * w * dt, a = player.yaw + this.tug * 0.9; p.x += Math.sin(a) * s; p.z += Math.cos(a) * s; if (pulling) this.shake = Math.max(this.shake, press ? 0.9 : 0.3); }
      if (r === 'swallowed') { if (c.fish) C.small.take(c.fish); if (c.other) C.swallow(c.other); this.prey = null; this.hold = null; this.strike.stop(0.4); this.swallowed(c); return; }
      if (r === 'lost') { this.release(); this.teeth = Math.max(0.1, this.teeth - 0.15); this.strike.stop(1); this.hit(); sea.sound.cue('split'); sea.hud.tip(this.once('torn') ? 'It tore itself loose, because you kept pulling while it pulled. Let go until it tires.' : 'It tore itself loose.', 4); return; }
    }
    const m = this.mouth; m.y -= life.length * 0.035; const k = clamp(1.05 - H.down * 0.75, 0.25, 1), pull = H.rhythm.phase === 'surge', w = pull ? Math.sin(this.felt * 22) * 0.5 : H.rhythm.phase === 'tell' ? Math.sin(this.felt * 40) * 0.2 : Math.sin(this.felt * 4) * 0.06, yaw = player.yaw + 1.45 + w; if (c.fish) C.small.hold(c.fish, m, k, yaw); else if (c.other) C.hang(c.other, m, k, yaw, pull ? 1.5 : 0.2);
  }
  private swallowed(c: Catch): void {
    const { life, sea } = this, n = worth(c.length) + (c.stolen ? 2 : 0), m = this.mouth; if (life.stage === 3) life.eaten += n; /* here only rivals count */ else life.eat(n); life.energy = Math.min(1, life.energy + feeds(c.length)); this.empty = 0; if (life.wound > 0) life.wound = Math.max(0.01, life.wound - 0.2 * n); sea.sound.cue('eat'); sea.community.spill(m, c.length > 10 ? 4 : 1, clamp(c.length * 0.05, 0.3, 1), life.length * 0.12); sea.journal.learn(this.id, 1); sea.journal.learn(c.id, 1); sea.journal.learn(c.id, 2); if (life.eaten > 6) sea.journal.learn(this.id, 2);
    if (n > 1) sea.hud.toast(`<b>Swallowed ${NAMES[c.id]}</b> ${life.stage < 3 ? `Counts for ${n}.` : ''}`, 2.4); this.onSave();
  }
  private hunger(dt: number): void {
    const { life, sea } = this; if (life.stage !== 2 || sea.calm) { life.energy = Math.max(life.energy, 0.7); return; } if (!this.hold) life.energy = Math.max(0, life.energy - (dt * mode.hunger) / STARVE); if (life.energy < 0.3 && this.once('low')) sea.hud.tip('Your big body runs low. Take whatever is close now, even something small.', 5);
    if (life.energy > 0) { this.empty = 0; return; } this.empty += dt; if (this.empty > 14) { life.die(); this.onSave(); this.after(() => { if (!life.alive) this.card('You have starved', `<p>A body this large needs a lot of food. Long chases that end in nothing cost more than they bring in.</p>${GUESS}`, 'Start again from your last size'); }, 1.6); }
  }
  private bigger(): void {
    const { life, sea } = this; sea.sound.cue('find'); sea.hud.toast(`<b>${['', 'Half grown', 'Nearly grown', 'Full grown', 'Master of the channel'][life.stage]}</b> ${life.adult ? 'Nobody else dares to come in.' : `You are now ${life.now.length} cm long.`}`, 5); life.grace = Math.max(life.grace, 6); life.energy = 1; this.fit(); for (const h of sea.community.hunters) if (h.onMe) sea.community.leave(h, 10);
    if (life.stage === 3) { this.release(); this.after(() => { sea.hud.tip('The channel is where your kind hunts. Others want it too.', 5); }, 3); this.next = 6; } if (life.adult && !this.done) { this.done = true; sea.journal.learn(this.id, 3); this.finish = 6; } this.onSave();
  }

  /** The other giant: it shows its mouth, rushes in, and the two lock jaws. */
  private duel(dt: number, able: boolean, press: boolean): void {
    const { foe, player, sea, life, strike } = this, p = player.position, L = life.length, C = sea.community; if (!foe.here) return; const f = key('F', this.buttons.action), was = foe.yaw, swung = () => { this.foeTurn = damp(this.foeTurn, wrapAngle(foe.yaw - was) / Math.max(dt, 1e-3), 6, dt); foe.yaw = was + this.foeTurn * dt; }; this.foeRoll = damp(this.foeRoll, this.lock ? 0.35 * Math.sin(this.felt * 2.1) : -clamp(this.foeTurn * 0.2, -0.4, 0.4), 6, dt);
    if (this.lock) {
      const K = this.lock, r = able ? K.update(dt, press && K.time > 0.4) : null, pulling = K.rhythm.phase === 'surge', turn = this.twist * Math.min(1, dt * 6); player.yaw += turn; this.twist -= turn; const m = this.mouth, reach = foe.length * 0.4, back = player.yaw + Math.PI + 0.25 * Math.sin(this.felt * 1.3); foe.yaw += clamp(wrapAngle(back - foe.yaw) * 5, -3, 3) * dt; swung(); foe.speed = damp(foe.speed, 25, 5, dt); foe.x = damp(foe.x, m.x - Math.sin(foe.yaw) * reach, 9, dt); foe.z = damp(foe.z, m.z - Math.cos(foe.yaw) * reach, 9, dt); foe.y = damp(foe.y, m.y, 6, dt); foe.jaw = 0.75; foe.phase += dt * (pulling ? 11 : 4);
      // The one that is winning pushes the other back, and both roll round each other.
      this.shove = damp(this.shove, pulling ? -30 : press ? 22 : -3, 7, dt); const push = this.shove * dt; p.x += Math.sin(player.yaw) * push; p.z += Math.cos(player.yaw) * push; player.yaw += 0.35 * dt * (life.food % 2 ? 1 : -1); player.phase += dt * (press ? 8 : 3); sea.near(p, 0); p.y = Math.max(p.y, this.ground(p.x, p.z) + L * 0.12); if (r === 'tell') { this.shake = 0.8; sea.sound.step(1.8, 1.5); } if (r === 'surge') { sea.sound.thud(0.8, 0, 52); C.puff(m.x, m.y, m.z, L * 0.18); } if (pulling && press) this.shake = 1;
      if (r === 'won') { this.lock = null; this.losses = 0; foe.mood = 'flee'; foe.timer = 7; this.next = 6; C.puff(m.x, m.y, m.z, L * 0.35); sea.sound.cue('split'); life.eat(); this.onSave(); strike.stop(1.2); if (life.food < life.now.food) { sea.hud.toast(`<b>It gives up</b> ${life.now.food - life.food === 1 ? 'One more will try.' : 'Two more will try.'}`, 4); } }
      if (r === 'lost') { this.lock = null; this.losses++; foe.mood = 'back'; foe.timer = 7; this.hit(); sea.sound.cue('crack'); C.puff(m.x, m.y, m.z, L * 0.3); strike.stop(1.5); this.beaten(); } return;
    }
    const m = this.mouth, r = foe.update(dt, { x: p.x, y: p.y, z: p.z, mouth: m, length: L, striking: strike.on }); swung(); const floor = this.ground(foe.x, foe.z) + foe.length * 0.14; foe.y = Math.max(foe.y, floor); if (!able || foe.mood === 'flee') return;
    if (r === 'shows') { sea.sound.cue('danger'); this.release(); if (this.once('shows')) sea.hud.tip(`It shows you how wide its mouth is. Rush at it with ${f}, best from the side, before it rushes at you.`, 6); } if (r === 'rushes') sea.sound.cue('danger');
    if (r === 'met' || r === 'rammed' || r === 'caught') { if (life.grace > 0 && r === 'caught') { foe.mood = 'back'; foe.timer = 3; return; } strike.stop(0); foe.mood = 'locked'; this.lock = new Lock(TEMPERS[life.food % 3], [1, 1.1, 1.4][life.food % 3] * Math.max(0.3, 1 - this.losses * 0.17), (r === 'rammed' ? 0.35 : r === 'met' ? 0.05 : -0.25) + Math.min(0.3, this.losses * 0.08)); this.shove = 0; this.twist = r !== 'caught' ? 0 : clamp(wrapAngle(Math.atan2(foe.x - p.x, foe.z - p.z) - player.yaw), -1.6, 1.6); this.shake = 1; sea.sound.cue('crack'); sea.sound.thud(1, 0, 40); C.puff(m.x, m.y, m.z, L * 0.3); if (this.once('lock')) sea.hud.tip(`Your jaws are locked. Hold ${f} to push. When it jerks, let go at once, then push again.`, 7); else if (r === 'rammed') sea.hud.toast('<b>From the side!</b> You start ahead.', 2.2); }
  }
  private beaten(): void { const { life, sea } = this; if (sea.calm) return; const bite = life.bite(); if (bite === 'dead') { this.foe.mood = 'flee'; this.foe.timer = 9; this.onSave(); this.after(() => { if (!life.alive) this.card('Beaten by your own kind', `<p>It tore your jaw, and you could not hunt any more.</p><p>Nobody knows if <i>Megamastax</i> fought like this. Some fish of today do lock jaws over a place to live.</p>${GUESS}`, 'Start again from your last size'); }, 1.8); } else sea.hud.tip('It threw you off, and draws back for a moment. Catch something soft to heal, and lose no second time.', 6); }

  private hunted(able: boolean): void {
    const { life, sea, player } = this, { hud, journal, sound, community: C } = sea, p = player.position; let level = 0, angle = 0; for (const h of C.hunters) if (h.gone <= 0 && h.onMe && h.mind.level > level) { level = h.mind.level; angle = Math.atan2(h.mind.x - p.x, h.mind.z - p.z); } if (this.foe.mood === 'show' || this.foe.mood === 'rush') { level = this.foe.mood === 'rush' ? 1 : 0.55; angle = Math.atan2(this.foe.x - p.x, this.foe.z - p.z); }
    for (const n of C.news.splice(0)) {
      if (!able) continue; const h = n.hunter, m = h.mind, big = h.id === 'megamastax', seen = Math.hypot(m.x - p.x, m.z - p.z) < 330 && this.onScreen(new THREE.Vector3(m.x, m.y, m.z)); if (n.what === 'seen') { sound.cue('danger'); if (this.once('seen' + life.stage)) hud.tip(life.stage ? `A bigger one wants your catch. Swallow it first, or let go with ${key('E', this.buttons.dig)}.` : 'One of your own kind, four times your length, and it eats small ones. Get deep in between the wide corals.', 6); }
      if (n.what === 'bite') this.struck(h); if (n.what === 'crash') sound.thud(1, 0, 46); if (n.what === 'left' && !life.stage) { h.off = 40; if (this.once('left')) hud.tip('It has lost you, and goes to look for somebody else.', 4); }
      if (n.what === 'caught' && big && seen) { sound.cue('crack'); if (n.id) journal.learn(n.id, 1); if (life.stage === 1 && this.once('rob')) hud.tip(`The big one has caught something. Rush at its mouth with ${key('F', this.buttons.action)}, and take it. Stolen food counts double.`, 7); }
    }
    this.compass(angle, life.alive ? level : 0); if (able && life.stage === 1 && this.hold && this.sea.controls.read().dig && C.hunters.some((h) => h.onMe)) { this.release(); hud.tip('You let it go. Better a lost meal than a torn tail.', 3); for (const h of C.hunters) if (h.onMe) C.leave(h, 20); }
  }
  private struck(h: Hunter): void {
    const { life, player, sea } = this, p = player.position, C = sea.community; this.hit(); sea.sound.cue('crack'); C.puff(p.x, p.y, p.z, life.length * 0.5); this.release(); C.leave(h); const bite = life.bite(); if (bite === 'safe') return;
    if (bite === 'hurt') sea.hud.tip(life.stage ? 'It tore your side, and your catch is gone. Eat to heal: a second bite would be the end.' : 'It tore your tail. Stay between the wide corals until that has healed: a second bite would be the end.', 6); else { this.onSave(); this.after(() => { if (!life.alive) this.card('Eaten by your own kind', `<p>A grown <i>Megamastax</i> made no difference between you and any other small fish.</p><p>Many big hunting fish of today eat their own young. That this one did is not shown by any fossil.</p>${GUESS}`, life.stage ? 'Start again from your last size' : 'Start again'); }, 1.8); }
  }

  private draw(): void {
    const { life, player: q, foe } = this, L = life.length, p = q.position; this.foeArt.set(0, foe.here ? foe : { x: 0, y: -999, z: 0 }, foe.here ? foe.length : 0, foe.yaw, 0, foe.phase, 0.55 + clamp(foe.speed / 160) * 0.6, foe.jaw, clamp(this.foeTurn * 0.22, -0.4, 0.4), this.foeRoll);
    if (this.laid >= 0) {
      const down = smooth(0, 0.16, this.laid), loose = smooth(0.6, 0.98, this.laid); p.y = lerp(this.fell, this.ground(p.x, p.z) + L * 0.055, down); const side = 1.35 * down; this.art.set(0, p, L, q.yaw, q.pitch * (1 - down), 0, 0.03 * (1 - down), 0.25, 0, side); if (!this.halves) return;
      const away = L * 0.13 * loose, x = p.x + Math.sin(q.yaw - 0.9) * away, z = p.z + Math.cos(q.yaw - 0.9) * away; this.halves[0].set(0, p, L, q.yaw, 0, 0, 0, 0.25, 0, side); this.halves[1].set(0, { x, y: p.y - L * 0.03 * loose, z }, L, q.yaw - 0.5 * loose, 0, 0, 0, 0.25, 0, side); return;
    }
    const live = life.alive, w = this.shake * 0.09 * Math.sin(this.felt * 30), rush = this.strike.on; this.art.set(0, p, L, q.yaw + w, q.pitch, q.phase, !live ? 0.02 : rush ? 1.5 : this.lock ? 0.9 : 0.4 + 0.75 * clamp(q.speed / (FINS.cruise * Math.sqrt(q.size))) * (this.creeping ? 0.6 : 1), this.jaw, clamp(q.turn * 0.22, -0.4, 0.4) + (this.strike.wind > 0 ? 0.35 : 0), -clamp(q.turn * 0.2, -0.45, 0.45) + (this.lock ? 0.3 * Math.sin(this.felt * 2.1 + 1) : 0) + (live ? 0 : 1.2));
  }
  private advice(): string {
    const { life: l, sea } = this; if (!l.alive || this.lock || this.hold) return ''; const f = key('F', this.buttons.action), foe = this.foe;
    if (l.stage === 3) { const hurt = l.wound > 0 ? 'Catch something soft to heal, before it comes back.' : ''; return foe.mood === 'come' ? hurt || 'Another giant is coming. Turn towards it.' : foe.mood === 'show' ? `It is showing off. Rush at its side with ${f}, before it rushes at you.` : foe.mood === 'rush' ? `Here it comes! Meet it with ${f}, or get out of its way.` : foe.here && foe.mood === 'back' ? hurt : ''; }
    if (this.haven) return `Follow the arrow to the wide corals, and go in deep. Let ${key('Shift', this.buttons.dash)} go to swim fast.`; if (sea.hud.danger > 0.5) return ''; if (l.stage === 1 && sea.community.giant.meal?.fish && this.goal === 'Its catch' && l.food < l.now.food) return `The big one is eating. Creep up, and snatch the catch from its mouth with ${f}. It counts double.`;
    if (l.stage === 0 && l.eaten < 4) { const t = this.target(l.length * 1.7); return t ? `Now! ${f}` : `Hold ${key('Shift', this.buttons.dash)} to creep up on small fish, and rush at them with ${f}.`; } return '';
  }
  private show(dt: number, playing: boolean): void {
    const { life, player, sea: { hud } } = this, H = this.hold, K = this.lock, hid = life.stage === 0 && this.sea.community.covered(player.position) > 13, label = $('energy').firstChild!, text = H ? 'Grip' : K ? 'Strength' : life.stage === 2 ? 'Energy' : 'Teeth', value = H ? H.grip : K ? K.share / 2 + 0.5 : life.stage === 2 ? life.energy : this.teeth; if (label.nodeValue !== text) label.nodeValue = text;
    hud.text('stage', `${life.now.name}, ${life.length.toFixed(0)} cm`); hud.bar('growth', life.adult ? life.goal : clamp(life.food / life.now.food)); hud.flag('growbar', 'ready', false); hud.flag('energy', 'show', playing && !life.adult && (!!H || !!K || life.stage === 2 || this.teeth < 0.98)); hud.flag('energy', 'low', value < 0.3); hud.bar('fuel', value); hud.flag('moult', 'show', playing && life.alive);
    const now = (H ?? K)?.rhythm.phase, pulls = now === 'surge'; if (!now || !playing || !life.alive) this.cue.hide(); else this.cue.show(pulls ? 'give' : now === 'tell' ? 'ready' : 'pull', pulls ? 'Let go!' : now === 'tell' ? 'Get ready' : `Hold ${touch ? this.buttons.action : 'F'}`, H ? H.down : K!.share / 2 + 0.5, H?.grip); hud.text('state', pulls ? 'Let go!' : H ? `Swallowing: ${Math.round(H.down * 100)}%` : K ? 'Jaws locked' : this.empty > 0 ? `Starving: ${Math.ceil(14 - this.empty)} s` : life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : hid ? 'Hidden' : life.adult ? life.task : life.stage === 3 ? `Rivals beaten: ${life.food} of ${life.now.food}` : `Food ${life.food} of ${life.now.food}`); hud.flag('state', 'bad', pulls || this.empty > 0 || (life.wound > 0 && !H && !K)); hud.flag('state', 'good', (!!H || !!K) && !pulls || (hid && life.wound <= 0)); hud.flag('effort', 'show', false); if (!playing) return; hud.tip(this.advice() || (hud.danger > 0.3 || H || K ? '' : this.lesson.update(dt, life.stage, false))); hud.update(dt);
  }
  override swept(dt: number, x: number, z: number, speed: number, time: number): void { super.swept(dt, x, z, speed, time); this.draw(); }
}
