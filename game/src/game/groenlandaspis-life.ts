import * as THREE from 'three/webgpu';
import { clamp, damp } from '../core/noise.ts';
import { cairoFlock } from '../creature/cairo-fish.ts';
import type { Flock } from '../creature/kit.ts';
import { $ } from '../ui/hud.ts';
import type { Body } from '../world/apart.ts';
import type { CairoCompany } from '../world/cairo.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import { bed, EDGE, gap, HEAPS, POSTS } from './drowned-wood.ts';
import { DIG, Groenlandaspis, GROENLANDASPIS_STAGES, type Told } from './groenlandaspis.ts';
import { Life, type Saved } from './life.ts';
import { Ring } from './ring.ts';

const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>', SHARK = '<i>Portalodus</i>';

/** One life as Groenlandaspis in the flooded wood. So far this is a first piece: one size, from nearly grown to grown. The rules are in `groenlandaspis.ts`. */
export class GroenlandaspisLife extends Chapter<CairoCompany> {
  readonly id = 'groenlandaspis'; readonly buttons = { swim: 'Rise', dig: 'Dig', action: '', dash: 'Dash' }; readonly keys = 'E dig, Space rise, Shift dash';
  readonly life: Life; readonly player = { position: new THREE.Vector3(), yaw: 0, altitude: 0 }; override readonly roam = { near: 60, far: 600, edge: EDGE }; readonly rules: Groenlandaspis;
  private body: Flock; private ring = new Ring(); private beat = 0; private jaw = 0; private roll = 0; private steps = 0; private dip = 0; private done = false; private seen: Record<string, number> = {}; private escapes = 0; private dust = 0; private yawed = 0; private gazed = false;
  constructor(sea: Sea<CairoCompany>, saved: Partial<Saved> | null) {
    super(sea); this.life = new Life(saved, GROENLANDASPIS_STAGES); this.rules = new Groenlandaspis(this.life); this.body = cairoFlock('groenlandaspis', 1, sea.texture <= 512 ? 1 : 2); this.body.exact.add(0); this.root.add(this.body.mesh, this.ring.mesh); this.begin(true);
  }
  get view() { const m = this.rules.me; return { position: this.player.position, yaw: this.player.yaw, scale: this.life.length / 9.5, steps: this.steps, weight: 1, digging: this.rules.digging, swimming: Math.min(1, m.speed / m.L), foot: 1 }; }
  *outlines(): Generator<Body> { /* the rules keep everybody apart */ }
  override get hushed(): boolean { return this.rules.shark.after; }
  override leave(): void { super.leave(); this.sea.controls.solid = null; this.sea.controls.gaze = 0; }

  begin(first = false): void {
    const { rules: R, sea, player: p, life } = this, c = sea.controls; if (life.adult && !first) { life.stage = 0; life.food = 0; life.length = life.now.length; } R.calm = sea.calm; R.begin(); const m = R.me; sea.community.rules = R; sea.terrain.follow(m.x, m.z); p.position.set(m.x, m.y, m.z); p.yaw = m.yaw; this.jaw = this.roll = this.dip = 0; this.done = false; sea.community.gather(); c.reset(m.yaw); c.pitch = 0.24;
    // The lens moves among trunks, and never through one.
    c.solid = (x, y, z, room) => y < 400 && POSTS.some((o) => (o.kind !== 'log' || y < o.r) && gap(o, x, z) < room); this.closeCard(); this.after(() => this.brief(), first ? 0.6 : 1.2);
  }
  private brief(): void { const { life, sea: { hud } } = this; if (!life.alive) return; if (life.adult) { this.over(); return; } hud.tip('A flood has come through one of the oldest forests on Earth, and you have swum in with it. Food hides in the heaps of leaves at the foot of the trees.', 8); this.after(() => { if (life.alive && this.once('look')) hud.tip(`Hold ${key('Space', this.buttons.swim)} to rise, and look up at the trees.`, 6); }, 14); }
  override forage(): Spot | null { if (this.life.adult || this.rules.shark.after) return null; const f = this.rules.food(); this.goal = f?.label ?? 'Food'; return f; }

  update(dt: number): void {
    const { rules: R, sea, player: p, life } = this, { controls: c } = sea, playing = c.enabled, i = c.read(), m = R.me, rise = c.holding('Space', 'swim'); R.calm = sea.calm; if (document.body.classList.contains('card') && life.alive) return this.draw(dt);
    R.update(dt, { x: i.x, z: i.z, dig: i.dig, rise, dash: c.dash }, playing); p.position.set(m.x, m.y, m.z); p.yaw = m.yaw; p.altitude = m.y - bed(m.x, m.z); for (const n of R.news.splice(0)) this.tell(n); this.meet(dt);
    // At the surface the lens comes up with the fish, and looks up at the wood.
    const up = playing && life.alive && rise && m.y > -m.L * 0.3; c.gaze = damp(c.gaze, up ? 1 : 0, up ? 1.3 : 2.6, dt); if (up && !this.gazed && c.gaze > 0.6) { this.gazed = true; for (const t of ['archaeopteris', 'eospermatopteris']) sea.journal.learn(t, 1); if (this.once('surface')) sea.hud.tip('The trees of this forest spread by spores. Seeds had not come into the world yet.', 6); }
    const s = R.shark, hunt = playing && life.alive && !sea.calm; this.haven = hunt && s.after && !R.hidden ? { way: Math.atan2(R.shelter.x - m.x, R.shelter.z - m.z), label: 'Behind this tree', plain: true } : null; const level = s.mood === 'aim' || s.mood === 'rush' ? 1 : s.mood === 'hunt' ? 0.62 : s.mood === 'search' ? 0.35 : 0; this.compass(Math.atan2(s.x - m.x, s.z - m.z), hunt ? level : 0); this.draw(dt); this.show(dt, playing);
  }
  private tell(n: Told): void {
    const { sea, rules: R, life } = this, { hud, sound, journal, community: C } = sea, s = R.shark, say = (id: string, text: string, t = 5) => { if (this.once(id)) hud.tip(text, t); }, dash = touch ? '<b>Dash</b>' : '<b>Shift</b>';
    if (n === 'stirred') { sound.thud(0.3, 0, 120); const h = HEAPS[R.at]; if (h) for (let i = 0; i < 9; i++) C.puff(h.x + (Math.random() - 0.5) * h.r * 1.6, bed(h.x, h.z) + 4, h.z + (Math.random() - 0.5) * h.r * 1.6, 4 + 3 * Math.random(), 1.6); say('stirred', 'Clam shrimps! They dart off once, and then they tire. Swim over them to eat them.', 5); }
    if (n === 'ate') { sound.cue('eat'); this.jaw = 1; this.onSave(); journal.learn(this.id, life.eaten > 6 ? 2 : 1); journal.learn('clam-shrimp', life.eaten > 12 ? 2 : 1); }
    if (n === 'heard') say('heard', 'Digging makes noise. The shark has heard you, and comes to look. Have a tree between you and it.', 6);
    if (n === 'near') say('near', 'A shark is on its round. It hunts by sight, so stay behind a trunk until it has passed.', 5);
    if (n === 'seen') { sound.cue('danger'); journal.learn('portalodus', 1); say('seen', 'It has seen you! You are slow, but you turn faster. Get to a tree, and <b>keep the trunk between you</b>.', 7); }
    if (n === 'aims') { sound.cue('danger'); if (R.hidden) say('aimstree', 'It is about to rush. Stay behind the trunk!', 3); else say('aims', `It is about to rush! Out of its line with ${dash}!`, 3); }
    if (n === 'rush') sound.thud(0.5, 0, 80); if (n === 'missed') { this.escapes++; say('missed', 'It shot past you. Use the moment to get behind a tree.', 4); }
    if (n === 'crash') { this.escapes++; sound.thud(1, 0, 52); sound.cue('crack'); const q = s.nose; for (let i = 0; i < 10; i++) C.puff(q.x + (Math.random() - 0.5) * 30, bed(q.x, q.z) + 5 + 12 * Math.random(), q.z + (Math.random() - 0.5) * 30, 6, 2); say('crash', 'It has run into the trunk! Small animals that had climbed the tree fall into the water. Eat them before it wakes up.', 6); }
    if (n === 'left') { say('left', 'It has lost you, and goes after other fish.', 4); if (this.escapes > 3) journal.learn('portalodus', 2); }
    if (n === 'hurt') { this.hit(); sound.cue('crack'); hud.tip('Bitten, but your armour held. Another bite before that heals would be the end.', 5); }
    if (n === 'dead') { this.hit(); sound.cue('crack'); this.onSave(); this.after(() => { if (!life.alive) this.card('Eaten by the shark', `<p>In open water it is four times as fast as you. Round a tree, you are the quicker one.</p><p>That ${SHARK} hunted this fish is not known. Its teeth and your armour come from the same quarry, but from different layers.</p>${GUESS}`, 'Start again'); }, 1.6); }
    if (n === 'grown') { sound.cue('find'); hud.toast(`<b>Grown</b> You are ${life.now.length} cm long.`, 4); this.onSave(); journal.learn(this.id, 3); this.after(() => this.over(), 4); }
  }
  /** The end of this first piece. */
  private over(): void { if (this.done || !this.life.alive || !this.life.adult) return; this.done = true; this.card('You have learnt the wood', '<p>You know every tree here now, and the shark has learnt to leave you alone.</p><p>This is a first piece of the level. The younger and the older fish, its ending and its fossil are still to come.</p>', 'Play it again'); $('again').onclick = () => { this.closeCard(); this.begin(); this.onSave(); }; $('stayon').textContent = 'Stay here'; $('stayon').hidden = false; $('stayon').onclick = () => this.closeCard(); }
  /** Fills the database by looking: a few seconds close by. */
  private meet(dt: number): void { const { journal, community: C } = this.sea, m = this.rules.me; for (const o of C.all()) { if (Math.hypot(o.x - m.x, o.z - m.z) > (o.id === 'portalodus' ? 260 : 120)) continue; const t = (this.seen[o.id] = (this.seen[o.id] ?? 0) + dt); if (t > 0.6) journal.learn(o.id, 1); if (t > 14) journal.learn(o.id, 2); } }

  private draw(dt: number): void {
    const { rules: R, life, sea } = this, m = R.me, L = life.length, on = sea.controls.enabled && life.alive, dig = R.digging, v = m.speed / L; this.beat += dt * (life.alive ? 2.6 + 3.6 * v + dig * 9 : 0); this.steps = this.beat; this.jaw = Math.max(0, this.jaw - dt * 3); this.roll = damp(this.roll, life.alive ? 0 : 2.5, 1.4, dt); this.dip = damp(this.dip, dig > 0.3 ? -0.5 : 0, 7, dt); this.yawed = damp(this.yawed, m.turn, 9, dt);
    // While it digs, its snout is down in the leaves and its tail beats above them.
    this.body.set(0, { x: m.x, y: m.y + (dig > 0.3 ? L * 0.05 : 0), z: m.z }, L, m.yaw, clamp(m.climb * 0.5, -0.5, 0.5) + this.dip, this.beat, life.alive ? Math.min(1.5, 0.42 + 0.5 * v + 0.6 * dig) : 0, Math.max(this.jaw, dig * (0.5 + 0.5 * Math.sin(this.beat * 2))), this.yawed * 0.2, this.roll - this.yawed * 0.05);
    if (dig > 0.6 && (this.dust -= dt) < 0) { this.dust = 0.09; const q = m.mouth; sea.community.puff(q.x, bed(q.x, q.z) + 3, q.z, 2.6, 1.2); } if (m.dashing && m.y < bed(m.x, m.z) + L * 0.4 && (this.dust -= dt) < 0) { this.dust = 0.12; sea.community.puff(m.x - Math.sin(m.yaw) * L * 0.4, bed(m.x, m.z) + 1, m.z - Math.cos(m.yaw) * L * 0.4, 2); }
    const h = HEAPS[R.at], full = h && R.stores[R.at].left > 0; if (on && h && full) this.ring.lay({ height: bed }, h.x, h.z, h.r * 1.25, 2, 0xffc65a, 0.5 + 0.4 * (R.stores[R.at].dug / DIG), 0.93); else this.ring.hide();
  }
  private advice(): string {
    const { rules: R, life } = this, s = R.shark, E = key('E', this.buttons.dig); if (!life.alive || life.adult) return ''; if (s.mood === 'aim') return R.hidden ? 'Stay behind the trunk!' : 'Out of its line!'; if (s.mood === 'hunt') return R.hidden ? 'Circle with it. Keep the trunk between you.' : 'Get behind a tree!'; if (s.mood === 'dazed' && R.morsels.some((q) => q.kind === 'crawler')) return 'Eat what has fallen from the tree!';
    return life.eaten < 9 && R.at >= 0 && R.stores[R.at].left > 0 ? `Hold ${E} to dig in the leaves.` : '';
  }
  private show(dt: number, playing: boolean): void {
    const { life, rules: R, sea: { hud } } = this, hid = R.hidden && R.shark.after; hud.text('stage', `${life.now.name}, ${Math.round(life.length)} cm`); hud.bar('growth', life.adult ? 1 : Math.min(1, life.food / life.now.food)); hud.flag('growbar', 'ready', false); hud.flag('energy', 'show', false); hud.flag('moult', 'show', false); hud.flag('state', 'bad', life.wound > 0); hud.flag('state', 'good', hid && life.wound <= 0);
    hud.text('state', life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : hid ? 'Out of sight' : life.adult ? 'Fully grown' : `Small animals: ${Math.floor(life.food)} of ${life.now.food}`); hud.bar('stamina', R.me.stamina); hud.flag('effort', 'show', R.me.stamina < 0.98); if (!playing) return; hud.tip(this.advice()); hud.update(dt);
  }
}
