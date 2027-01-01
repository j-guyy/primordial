import * as THREE from 'three/webgpu';
import type { Mark } from './legacy.ts';
import { clamp, damp, lerp } from '../core/noise.ts';
import { cairoFlock } from '../creature/cairo-fish.ts';
import type { Flock } from '../creature/kit.ts';
import { $ } from '../ui/hud.ts';
import type { Body } from '../world/apart.ts';
import type { CairoCompany } from '../world/cairo.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import { alongBranch, BANKS, BRANCHES, branchMid, FEEDS, riverWay, WAY } from './cairo-map.ts';
import { bed, EDGE, gap, HEAPS, POSTS } from './drowned-wood.ts';
import { DIG, Groenlandaspis, GROENLANDASPIS_STAGES, type Told } from './groenlandaspis.ts';
import { Life, type Saved } from './life.ts';
import { Ring } from './ring.ts';
import { LEGACIES } from '../data/legacies.ts';
import { note } from '../ui/guide.ts';
import { TIDE } from '../world/tide.ts';

const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>', SHARK = '<i>Portalodus</i>', LOBE = 'the lobe-finned fish';
/** The food of each size, for the bar. */ const FOOD = ['Clam shrimps', 'Small animals', 'Small animals', ''];
/** Where the one lies that did not get out. */ const LAST = { x: 6, z: 118 };
/** Whether the stem of a fallen branch is in the way of the lens. */ const stems = (x: number, y: number, z: number, room: number): boolean => BRANCHES.some((b) => { const q = alongBranch(b, x, z); return q.a > -0.05 && q.a < 1 && Math.abs(q.b) < 1.6 + room && Math.abs(y - bed(b.x, b.z) - 0.6 - 8.6 * Math.sin(Math.PI * clamp(q.a * 0.86 + 0.02)) ** 0.8) < 1.6 + room; });
/** How muddy the water is in each place: the rain pool is the clearest. */ const MURK = { pool: 0.8, river: 1.15, wood: 1, way: 1.25 }, /** How brown: the pool is green with algae, and the river carries the most mud. */ BROWN = { pool: 0, river: 1, wood: 0.35, way: 0.5 };

/** One life as Groenlandaspis: under the branches of a rain-filled pool, in the river, in the flooded wood, and out of it again. The rules are in `groenlandaspis.ts`. */
export class GroenlandaspisLife extends Chapter<CairoCompany> {
  readonly id = 'groenlandaspis'; readonly buttons = { swim: 'Rise', dig: 'Dig', action: '', dash: 'Dash' }; readonly keys = 'E dig, Space rise, Shift dash';
  readonly life: Life; readonly player = { position: new THREE.Vector3(), yaw: 0, altitude: 0 }; override readonly roam = { near: 60, far: 600, edge: 4000 }; readonly rules: Groenlandaspis;
  private body: Flock; private ring = new Ring(); private beat = 0; private jaw = 0; private roll = 0; private steps = 0; private dip = 0; private seen: Record<string, number> = {}; private escapes = 0; private dust = 0; private yawed = 0; private gazed = false; private meals = 0; private shade: HTMLElement; /** While the picture is dark, nobody moves. */ private dim = false; private offer = 6; private rest: { x: number; z: number; yaw: number } | null = null;
  constructor(sea: Sea<CairoCompany>, saved: Partial<Saved> | null) {
    super(sea); this.shade = Object.assign(document.createElement('div'), { className: 'parched' }); document.body.append(this.shade); this.life = new Life(saved, GROENLANDASPIS_STAGES); this.rules = new Groenlandaspis(this.life); this.body = cairoFlock('groenlandaspis', 1, sea.texture <= 512 ? 1 : 2); this.body.exact.add(0); this.root.add(this.body.mesh, this.ring.mesh); this.begin(true);
  }
  get view() { const m = this.rules.me; return { position: this.player.position, yaw: this.player.yaw, scale: this.life.length / 9.5, steps: this.steps, weight: 1, digging: this.rules.digging, swimming: Math.min(1, m.speed / m.L), foot: 1 }; }
  *outlines(): Generator<Body> { /* the rules keep everybody apart */ }
  override get hushed(): boolean { const R = this.rules; return !!R.way || this.after_; }
  /** Whether somebody is after it just now. */ private get after_(): boolean { const R = this.rules; return R.place === 'pool' ? R.pool.hunter.after : R.place === 'river' ? R.river.after : R.way ? R.way.shark.after : R.shark.after; }
  override get concluding(): boolean { return !!this.rules.way; }
  override get errand(): Mark | null { const W = this.rules.way; if (!W || W.done || !this.life.alive || (W.lost < 5 && W.best > 90)) return null; return { ...W.goal, label: 'The way out' }; }
  override leave(): void { super.leave(); this.dim = false; this.shade.remove(); TIDE.murk.value = 1; TIDE.brown.value = 0; this.sea.controls.solid = null; this.sea.controls.bushy = false; this.sea.controls.gaze = 0; }

  begin(first = false): void {
    const { rules: R, sea } = this; if (!document.body.contains(this.shade)) document.body.append(this.shade); R.calm = sea.calm; if (R.way?.done) R.way = null; R.begin(); sea.community.rules = R; this.placed(); this.closeCard(); this.after(() => this.brief(), first ? 0.6 : 1.2);
  }
  /** Brings the picture to where the rules have put it. */
  private placed(): void {
    const { rules: R, sea, player: p } = this, c = sea.controls, m = R.me; TIDE.murk.value = MURK[R.way ? 'way' : R.place]; TIDE.brown.value = BROWN[R.way ? 'way' : R.place]; this.roam.edge = R.place === 'wood' && !R.way ? EDGE : 4000; sea.community.rules = R; sea.terrain.follow(m.x, m.z); p.position.set(m.x, m.y, m.z); p.yaw = m.yaw; this.jaw = this.roll = this.dip = 0; sea.community.gather(); c.reset(m.yaw); c.pitch = R.way ? 0.12 : R.place === 'river' ? 0.34 : 0.24; c.gaze = 0;
    // The lens moves among trunks, and never through one.
    c.bushy = R.place === 'pool'; const near = R.place === 'wood' ? null : BANKS; c.solid = (x, y, z, room) => y < 400 && (near ? near.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + room) || (R.place === 'pool' && stems(x, y, z, room)) : POSTS.some((o) => (o.kind !== 'log' || y < o.r) && gap(o, x, z) < room));
  }
  private brief(): void {
    const { life, rules: R, sea: { hud } } = this; if (!life.alive) return; const up = key('Space', this.buttons.swim); if (R.way) { hud.tip('The flood is running off. Watch the leaves on the water: they drift to where it leaves. Follow them, before one pool after another is shut.', 8); return; }
    if (life.stage === 0) hud.tip(`You are as long as a finger, in a pool that the rains have filled. Fallen branches lie on the mud. Swim under one and hold ${up} to push it up.`, 9); if (life.stage === 1) hud.tip('The rains have washed you into the river. The current carries you as long as you turn your side to it.', 7); if (life.stage === 2) { hud.tip('A flood has come through one of the oldest forests on Earth, and you have swum in with it. Food hides in the heaps of leaves at the foot of the trees.', 8); this.after(() => { if (life.alive && life.stage === 2 && this.once('look')) hud.tip(`Hold ${up} to rise, and look up at the trees.`, 6); }, 14); }
    if (life.stage === 1) this.after(() => { if (life.alive && life.stage === 1 && this.rules.river.held < 0.5 && this.once('face')) hud.tip('Now <b>swim against the current</b>. It strikes your sloping shield and presses you to the bottom, where food drifts by.', 7); }, 7); if (life.adult) this.offer = Math.min(this.offer, 5);
  }
  /** It has reached its next size, and lives somewhere else now. */
  private grew(): void { const { life, sea } = this; sea.sound.cue('find'); this.meals = 0; sea.journal.learn(this.id, life.stage > 1 ? 2 : 1); this.onSave(); this.dark(() => { this.placed(); sea.hud.toast(`<b>${life.now.name}</b> You are ${life.now.length} cm long.`, 5); this.after(() => this.brief(), 2.5); }, 0.5); }
  /** The picture goes dark for a moment while something is set up. */
  private dark(act: () => void, wait = 0.6): void { this.shade.classList.add('show'); this.dim = true; this.after(() => { act(); this.after(() => { this.shade.classList.remove('show'); this.dim = false; }, 0.5); }, wait); }
  private launch(): void { this.dark(() => { this.rules.launch(); this.placed(); this.sea.hud.toast(`<b>Your last chapter</b> ${LEGACIES.groenlandaspis.title}`, 5); this.after(() => this.brief(), 1.5); }, 1); }
  /** For pictures and tests: the last chapter from a place on the way. */
  launchNow(s = 0): void { this.rules.launch(); const W = this.rules.way!; if (s) W.skip(s, this.rules.me, this.life.length); this.placed(); }
  override forage(): Spot | null { if (this.life.adult || this.after_) return null; const f = this.rules.food(); this.goal = f?.label ?? 'Food'; return f; }

  update(dt: number): void {
    const { rules: R, sea, player: p, life } = this, { controls: c } = sea, playing = c.enabled && !this.dim, i = c.read(), m = R.me, rise = c.holding('Space', 'swim'); R.calm = sea.calm; if (document.body.classList.contains('card') && life.alive) return this.draw(dt); if (this.rest) return;
    R.update(dt, { x: i.x, z: i.z, dig: i.dig, rise, dash: c.dash }, playing); p.position.set(m.x, m.y, m.z); p.yaw = m.yaw; p.altitude = m.y - bed(m.x, m.z); for (const n of R.news.splice(0)) this.tell(n); this.meet(dt); const place = R.place;
    // At the surface the lens comes up with the fish, and looks up at the wood.
    const up = playing && life.alive && rise && m.y > -m.L * 0.3; c.gaze = damp(c.gaze, up ? 1 : 0, up ? 1.3 : 2.6, dt); if (up && !this.gazed && c.gaze > 0.6) { this.gazed = true; for (const t of ['archaeopteris', 'eospermatopteris']) sea.journal.learn(t, 1); if (this.once('surface')) sea.hud.tip('The trees of this forest spread by spores. Seeds had not come into the world yet.', 6); }
    if (place !== 'wood' || R.way) { this.elsewhere(dt, playing); return; } if (life.adult && !life.legacy && playing && life.alive && (this.offer -= dt) <= 0) this.over(); const s = R.shark, hunt = playing && life.alive && !sea.calm; this.haven = hunt && s.after && !R.hidden ? { way: Math.atan2(R.shelter.x - m.x, R.shelter.z - m.z), label: 'Behind this tree', plain: true } : null; const level = s.mood === 'aim' || s.mood === 'rush' ? 1 : s.mood === 'hunt' ? 0.62 : s.mood === 'search' ? 0.35 : 0; this.compass(Math.atan2(s.x - m.x, s.z - m.z), hunt ? level : 0); this.draw(dt); this.show(dt, playing);
  }
  /** Warnings, arrows and drawing in the pool, in the river and on the way out. */
  private elsewhere(dt: number, playing: boolean): void {
    const { rules: R, life, sea } = this, m = R.me, on = playing && life.alive && !sea.calm, h = R.place === 'pool' ? R.pool.hunter : R.place === 'river' ? R.river.nearest(m) : R.way!.shark, level = h.mood === 'aim' || h.mood === 'rush' ? 1 : h.mood === 'stalk' ? 0.62 : 0, hid = R.hidden;
    if (R.way && playing && R.level - m.y < life.length * 0.55) { const c = sea.controls; c.pitch = damp(c.pitch, Math.max(c.pitch, 0.46), 1.6, dt); } /* in the shallows one looks down on the water, or the surface would hide the fish */
    this.haven = on && h.after && !hid ? R.place === 'pool' ? { way: Math.atan2(R.pool.shelter(m).x - m.x, R.pool.shelter(m).z - m.z), label: 'Under this branch', plain: true } : R.place === 'river' ? { way: riverWay(m.z) + Math.PI, label: 'Against the current', plain: true } : null : null; this.compass(Math.atan2(h.x - m.x, h.z - m.z), on ? level : 0); this.draw(dt); this.show(dt, playing);
  }
  private tell(n: Told): void {
    const { sea, rules: R, life } = this, { hud, sound, journal, community: C } = sea, s = R.shark, say = (id: string, text: string, t = 5) => { if (this.once(id)) hud.tip(text, t); }, dash = touch ? '<b>Dash</b>' : '<b>Shift</b>';
    if (R.place !== 'wood' || R.way || n === 'grown' || n === 'out') { if (this.news(n, say)) return; }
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
  }
  /** What is said in the pool, in the river, on the way out, and at each new size. True if that is all. */
  private news(n: Told, say: (id: string, text: string, t?: number) => void): boolean {
    const { sea, rules: R, life } = this, { hud, sound, journal, community: C } = sea, m = R.me, up = key('Space', this.buttons.swim), dash = key('Shift', this.buttons.dash), pool = R.place === 'pool', river = R.place === 'river', W = R.way;
    if (n === 'grown') { if (!life.adult) this.grew(); else { sound.cue('find'); hud.toast(`<b>Grown</b> You are ${life.now.length} cm long.`, 4); this.onSave(); journal.learn(this.id, 3); this.after(() => this.over(), 4); } return true; }
    if (n === 'lifted') { sound.thud(0.25, 0, 150); const b = BRANCHES[R.pool.under] ?? BRANCHES[0]; for (let i = 0; i < 8; i++) { const q = branchMid(b, 0.3 + 0.7 * Math.random()); C.puff(q.x + (Math.random() - 0.5) * 16, bed(q.x, q.z) + 2, q.z + (Math.random() - 0.5) * 16, 2 + 2 * Math.random(), 1.2); } say('lifted', `Clam shrimps! They dart out on the far side. After them with ${dash}, and then under the next branch.`, 6); return true; }
    if (n === 'down') { say('down', 'The current holds you down. Stay head on, and shift a little to the left and right: food drifts into your mouth.', 7); return true; }
    if (n === 'carried') { say('carried', 'The water gets under your shield and lifts you. Steer for the next sunken log, and turn against the current when you are over it.', 7); return true; }
    if (n === 'over') { sound.cue('find'); say('over', 'You are over the sill, in the next pool. Behind you the water is gone.', 4); return true; }
    if (n === 'shut') { sound.cue('crack'); this.dark(() => { R.way!.again(m, life.length); this.placed(); hud.tip(W!.tries > 1 ? 'Shut in again. Follow the leaves that move: those that lie still are in a dead end.' : 'The sill has fallen dry, and you were shut in. Try again from the last pool. Leaves that lie still are in a dead end.', 7); }); return true; }
    if (n === 'out') { const T = LEGACIES.groenlandaspis; life.legacy = 1; sound.cue('find'); this.onSave(); hud.tip('Deep water! You are out.', 3); this.after(() => { if (!life.alive) return; this.card(T.title, `${T.done}<ul>${T.proof.map(note).join('')}</ul><p>When you are ready, let time pass and see what was left of this flood.</p>`, 'Let time pass'); $('stayon').textContent = 'Keep exploring'; $('stayon').hidden = false; $('stayon').onclick = () => { this.closeCard(); this.dark(() => { R.way = null; R.settle(); R.shark.forget(); this.placed(); }); }; $('again').onclick = () => { this.closeCard(); this.onEnd(); }; }, 2.5); return true; }
    if (n === 'ate') { this.meals++; return false; } if (W) { if (n === 'seen') { sound.cue('danger'); journal.learn('portalodus', 1); say('wayseen', 'The shark wants to get out the same way. It cannot follow you into <b>shallow water</b> or behind a trunk.', 6); return true; } if (n === 'aims') { sound.cue('danger'); say('wayaims', 'It is about to rush. To the edge of the gully, where it is shallow!', 3); return true; } if (n === 'dead') { this.hit(); sound.cue('crack'); this.onSave(); this.after(() => { if (!life.alive) this.card('Caught in the last deep water', `<p>When a flood runs off, everybody has to go through the same few gullies, and those who are hungry know it.</p><p>That ${SHARK} waited there is made up for the game.</p>${GUESS}`, 'Start again from the last pool'); }, 1.6); return true; } if (n === 'missed') { say('waymissed', 'Missed! Go on, before it has turned.', 3); return true; } if (n === 'left') return true; return false; }
    if (n === 'near') { say(`near${life.stage}`, pool ? `A larger fish hunts here. It sees you in the open, but never under a branch.` : 'Large fish wait higher up in the current. Near the bottom, head on, you look like a stone to them.', 5.5); return true; }
    if (n === 'seen') { sound.cue('danger'); journal.learn('cairo-lobefin', 1); say(`seen${life.stage}`, pool ? `It has seen you! Get under a branch with ${dash}, and keep still.` : '<b>Against the current!</b> It presses you to the bottom, and the hunter will pass over you.', 5.5); return true; }
    if (n === 'aims') { sound.cue('danger'); say(`aims${life.stage}`, pool ? 'It is about to strike. Turn aside!' : 'It is about to strike. Down, against the current!', 2.6); return true; }
    if (n === 'missed') { sound.thud(0.3, 0, 90); this.escapes++; say(`missed${life.stage}`, 'It missed you. Use the moment.', 3); return true; } if (n === 'left') { say(`left${life.stage}`, pool ? 'It has lost you, and looks for somebody else.' : 'It has passed over you, and looks for somebody else.', 3.5); if (++this.escapes > 2) journal.learn('cairo-lobefin', 2); return true; }
    if (n === 'dead') { this.hit(); sound.cue('crack'); this.onSave(); this.after(() => { if (!life.alive) this.card(pool ? 'Caught in the open' : 'Caught high up in the current', `<p>${pool ? `For a fish of ${Math.round(life.length)} cm, every branch is a roof. Let one fall back over you as soon as you have eaten.` : `Carried along in mid-water, you can be seen from far off. Turn against the current before ${LOBE} is close.`}</p><p>Lobe-finned fish are known from Cairo. Which kind they were, and what they ate there, we made up.</p>${GUESS}`, 'Start again from this size'); }, 1.6); return true; }
    void up; void river; return false;
  }
  /** Fully grown: the player decides when the water falls. */
  private over(): void {
    const { life, sea } = this; if (!life.alive || !life.adult || life.legacy || this.rules.way || !sea.controls.enabled || document.body.classList.contains('card')) return; const T = LEGACIES.groenlandaspis; this.offer = 120;
    this.card('Fully grown', `<p>You are 30 cm long, and more than half of that is tail. The shark has learnt to leave you alone.</p><p>${T.about}</p>`, T.button); $('again').onclick = () => { this.closeCard(); this.launch(); }; $('stayon').textContent = 'Stay in the wood'; $('stayon').hidden = false; $('stayon').onclick = () => this.closeCard();
  }
  /** Fills the database by looking: a few seconds close by. */
  private meet(dt: number): void { const { journal, community: C } = this.sea, m = this.rules.me; for (const o of C.all()) { if (Math.hypot(o.x - m.x, o.z - m.z) > (o.id === 'portalodus' ? 260 : 120)) continue; const t = (this.seen[o.id] = (this.seen[o.id] ?? 0) + dt); if (t > 0.6) journal.learn(o.id, 1); if (t > 14) journal.learn(o.id, 2); } }

  private draw(dt: number): void {
    const { rules: R, life, sea } = this, m = R.me, L = life.length, on = sea.controls.enabled && life.alive, dig = R.digging, v = m.speed / L; this.beat += dt * (life.alive ? 2.6 + 3.6 * v + dig * 9 : 0); this.steps = this.beat; this.jaw = Math.max(0, this.jaw - dt * 3); this.roll = damp(this.roll, life.alive ? 0 : 2.5, 1.4, dt); this.dip = damp(this.dip, dig > 0.3 ? -0.5 : 0, 7, dt); this.yawed = damp(this.yawed, m.turn, 9, dt);
    // While it digs, its snout is down in the leaves and its tail beats above them.
    this.body.set(0, { x: m.x, y: m.y + (dig > 0.3 ? L * 0.05 : 0), z: m.z }, L, m.yaw, clamp(m.climb * 0.5, -0.5, 0.5) + this.dip, this.beat, life.alive ? Math.min(1.5, 0.42 + 0.5 * v + 0.6 * dig) : 0, Math.max(this.jaw, dig * (0.5 + 0.5 * Math.sin(this.beat * 2))), this.yawed * 0.2, this.roll - this.yawed * 0.05);
    if (dig > 0.6 && (this.dust -= dt) < 0) { this.dust = 0.09; const q = m.mouth; sea.community.puff(q.x, bed(q.x, q.z) + 3, q.z, 2.6, 1.2); } if (m.dashing && m.y < bed(m.x, m.z) + L * 0.4 && (this.dust -= dt) < 0) { this.dust = 0.12; sea.community.puff(m.x - Math.sin(m.yaw) * L * 0.4, bed(m.x, m.z) + 1, m.z - Math.cos(m.yaw) * L * 0.4, 2); }
    if (R.place !== 'wood' || R.way) { this.marks(on); return; }
    const h = HEAPS[R.at], full = h && R.stores[R.at].left > 0; if (on && h && full) this.ring.lay({ height: bed }, h.x, h.z, h.r * 1.25, 2, 0xffc65a, 0.5 + 0.4 * (R.stores[R.at].dug / DIG), 0.93); else this.ring.hide();
  }
  /** A ring round what to do next: the branch over it, or the next place in the river. */
  /** The last look back: the water is gone from the wood, and one of its kind lies between the roots. */
  override lie(part: number): void {
    const { rules: R, sea } = this, m = R.me; if (part < 0) {
      this.body.mesh.visible = true; sea.community.striped.exact.delete(0); sea.community.striped.moved(0);
      this.rest = null; R.ebb = null; R.way = null; R.settle(); R.shark.forget(); this.placed(); return; }
    if (!this.rest) {
      this.body.mesh.visible = false; sea.community.striped.exact.add(0);
      this.rest = { ...LAST, yaw: 2.3 }; this.closeCard(); this.ring.hide(); TIDE.murk.value = 1; R.way = null; sea.terrain.follow(LAST.x, LAST.z); sea.community.rules = R; } const q = this.rest, g = bed(q.x, q.z), t = clamp(part / 0.72), L = this.life.length; R.ebb = g + lerp(26, -7, t * t * (3 - 2 * t)); Object.assign(m, { x: q.x, z: q.z, y: g + L * 0.12, yaw: q.yaw, speed: 0, turn: 0 });
    // Integrate the slowing tail beat over film time, independent of frame rate.
    const pulse = 32 * part * (2 - part);
    this.player.position.set(m.x, m.y, m.z); this.player.yaw = m.yaw; const tip = clamp((g + L * 0.34 - R.level) / (L * 0.34)); sea.community.striped.set(0, { x: m.x, y: lerp(g + L * 0.16, g + L * 0.075, tip), z: m.z }, L, m.yaw + 0.05 * Math.sin(pulse * 2) * (1 - part), 0, pulse, lerp(0.7, 0, clamp(part * 1.25)), 0.25 + 0.25 * Math.sin(pulse * 1.4) * (1 - part), 0, 0.95 * tip);
  }
  frame(camera: THREE.PerspectiveCamera, part: number): void { const q = this.rest; if (!q) return; const y = bed(q.x, q.z), a = lerp(3.3, 4, part), wide = Math.max(1, 1.25 / camera.aspect), d = lerp(150, 66, clamp(part * 1.15)) * wide; camera.position.set(q.x + Math.sin(a) * d, y + lerp(74, 30, clamp(part * 1.15)) * wide, q.z + Math.cos(a) * d); camera.lookAt(q.x, y + lerp(18, 4, part), q.z); camera.updateMatrixWorld(); }
  private marks(on: boolean): void {
    const { rules: R } = this, m = R.me; if (on && R.place === 'pool') { const i = R.pool.under, o = R.pool.roofs[i]; if (o && o.left > 0) { const q = branchMid(BRANCHES[i]); this.ring.lay({ height: bed }, q.x, q.z, 17, 1, 0xffc65a, 0.5 + 0.4 * o.up, 0.94); return; } }
    if (on && R.place === 'river' && !R.river.after) { const f = FEEDS.find((q, i) => R.river.tables[i].left > 0 && q.z > m.z - 24); if (f && f.z - m.z < 420) { this.ring.lay({ height: bed }, f.x, f.z, 30, 2, 0xffc65a, R.river.held > 0.5 ? 0.25 : 0.7, 0.93); return; } } this.ring.hide();
  }
  private advice(): string {
    const { rules: R, life } = this, W = R.way; if (!life.alive) return ''; if (W) return W.done ? '' : W.shark.mood === 'aim' || W.shark.mood === 'stalk' ? (R.hidden ? 'It cannot reach you here. Go on along the edge.' : 'Get to the shallow edge!') : W.lost > 7 ? 'These leaves lie still: a dead end. Go back to where they move.' : W.left >= 0 && W.left < 6 ? 'Hurry, the sill ahead is falling dry!' : '';
    if (R.place === 'pool') { const P = R.pool, h = P.hunter; if (h.after) return P.hidden ? 'Keep still under here.' : h.mood === 'aim' ? 'Turn aside!' : 'Get under a branch!'; return this.meals < 9 && P.under >= 0 && P.roofs[P.under].left > 0 ? `Hold ${key('Space', this.buttons.swim)} to push the branch up.` : ''; }
    if (R.place === 'river') { const V = R.river; if (V.after) return V.held > 0.5 ? 'Keep head on. It will pass over you.' : 'Against the current!'; if (this.meals > 12) return ''; if (V.held > 0.5) return V.at < 0 || V.tables[V.at].left + V.bits.length === 0 ? 'Nothing left here. Turn aside, and let the current carry you on.' : ''; const f = FEEDS.find((q, i) => V.tables[i].left > 0 && q.z > R.me.z - 20); return f && f.z - R.me.z < 110 ? 'Now turn against the current!' : ''; }
    return this.woods();
  }
  private woods(): string {
    const { rules: R, life } = this, s = R.shark, E = key('E', this.buttons.dig); if (!life.alive || life.adult) return ''; if (s.mood === 'aim') return R.hidden ? 'Stay behind the trunk!' : 'Out of its line!'; if (s.mood === 'hunt') return R.hidden ? 'Circle with it. Keep the trunk between you.' : 'Get behind a tree!'; if (s.mood === 'dazed' && R.morsels.some((q) => q.kind === 'crawler')) return 'Eat what has fallen from the tree!';
    return life.eaten < 9 && R.at >= 0 && R.stores[R.at].left > 0 ? `Hold ${E} to dig in the leaves.` : '';
  }
  private show(dt: number, playing: boolean): void {
    const { life, rules: R, sea: { hud } } = this, W = R.way, hid = R.hidden && this.after_; hud.text('stage', `${life.now.name}, ${Math.round(life.length)} cm`); hud.bar('growth', W ? clamp(W.best / (WAY - 60)) : life.adult ? 1 : Math.min(1, life.food / life.now.food)); hud.flag('growbar', 'ready', false); hud.flag('energy', 'show', false); hud.flag('moult', 'show', false); hud.flag('state', 'bad', life.wound > 0 || (!!W && !W.done && W.left >= 0 && W.left < 8)); hud.flag('state', 'good', hid && life.wound <= 0);
    hud.text('state', life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : hid ? (W ? 'Out of its reach' : 'Out of sight') : W ? (W.done ? 'Out of the wood' : W.left >= 0 ? `The next sill: ${Math.max(0, Math.ceil(W.left))} s` : 'The last pool') : life.adult ? 'Fully grown' : `${FOOD[life.stage]}: ${Math.floor(life.food)} of ${life.now.food}`); hud.bar('stamina', R.me.stamina); hud.flag('effort', 'show', R.me.stamina < 0.98); if (!playing) return; hud.tip(this.advice()); hud.update(dt);
  }
}
