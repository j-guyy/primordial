import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, smooth } from '../core/noise.ts';
import { Star, type Hold } from '../creature/star.ts';
import { LEGACIES } from '../data/legacies.ts';
import { note } from '../ui/guide.ts';
import { $ } from '../ui/hud.ts';
import type { Body } from '../world/apart.ts';
import type { ReefCompany } from '../world/dudley.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import { ARMS, Arms, bed, crawl, exposure, gap, HELD, LEPIDASTER_STAGES, links, onward, Pry, REEFS_EDGE, spans, START, sway, TORN, WAY, type Lily } from './dudley.ts';
import { Dusk, FOOT, NEED } from './dudley-dusk.ts';
import type { Mark } from './legacy.ts';
import { Life, type Saved } from './life.ts';
import { mode } from './mode.ts';

const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>', DAW = '<i>Dawsonoceras</i>';
/** What a snail from the ground and a lamp shell are worth at each size. */ const SNAIL = [1, 0.34, 0.2, 0], SHELL = [0, 1, 0.34, 0];
type Mode = 'ground' | 'stem' | 'crown' | 'cross' | 'fall';

/**
 * One life as Lepidaster, the oldest starfish known with so many arms. It lives by the swell: small, it closes on snails while the water rests; growing, it pries lamp shells open while the water rocks them; nearly grown, it climbs sea lilies
 * and steps from crown to crown when they lean together. Whoever holds it gets an arm, and the arm grows again. All of these habits are guesses, borrowed from starfish alive today.
 */
export class LepidasterLife extends Chapter<ReefCompany> {
  readonly id = 'lepidaster'; readonly buttons = { swim: 'Cross', dig: 'Flat', action: 'Grab', dash: 'Hurry' }; readonly keys = 'F grab, E lie flat, Space cross to a crown, Shift hurry';
  readonly life: Life; override readonly roam = { near: 30, far: 190, edge: REEFS_EDGE }; readonly arms = new Arms(); readonly player = { position: new THREE.Vector3(), yaw: 0, altitude: 0, speed: 0, velocity: { x: 0, z: 0 } };
  readonly star = new Star(1, true); mode: Mode = 'ground'; lily: Lily | null = null; /** How high on the stem, in cm. */ up = 0; grip = 1; pry: Pry | null = null; /** Seconds left to drop the arm that is held. */ caught = 0; stamina = 1;
  private side = 0; private target: Lily | null = null; /** The crowns within its reach from this one. */ private ways: { lily: Lily; share: number }[] | null = null; /** The one on the way to the next snail, and whether to look for it again. */ private next: Lily | null = null; private fresh = true; private step = 0; private from = new THREE.Vector3(); private drop = 0; private pressed = false; private leapt = false; private cool = 0; private hump = 0; private flat = 0; private scraps = 0; private back = 0; private safe = false; private clock = 0; private way = 0; private hurry = false; private blown = false; private done = false; private near = false; private idle = 0; private foe: Spot = { x: 0, y: 0, z: 0 }; /** The last evening, once it has begun. */ dusk: Dusk | null = null; private offer = 6; private shade: HTMLElement; private dim = false;
  constructor(sea: Sea<ReefCompany>, saved: Partial<Saved> | null) { super(sea); this.life = new Life(saved, LEPIDASTER_STAGES); this.done = this.life.adult; this.shade = Object.assign(document.createElement('div'), { className: 'parched' }); document.body.append(this.shade); this.root.add(this.star.root); this.begin(true); }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow(this.life.length / 9, 0.78) * (this.mode === 'ground' ? 1 : 1.25), steps: 0, weight: 0, digging: 0, swimming: 0 }; }
  get dangers() { const p = this.player; return [this.threat(p.position, p.speed + 1, this.life.length * 0.6)]; }
  *outlines(): Generator<Body> { const p = this.player, L = this.life.length; if (this.life.alive && this.mode === 'ground') yield { at: p.position, x: p.position.x, y: p.position.y + L * 0.06, z: p.position.z, yaw: p.yaw, pitch: 0, front: L * 0.36, back: L * 0.36, wide: L * 0.36, tall: L * 0.07, floor: true, flat: true, player: true, velocity: p.velocity }; }
  /** Out of sight of hunters. */ get hidden(): boolean { return this.safe; }
  private base(l: Lily): number { return bed(l.x, l.z) - 0.4; }

  begin(first = false): void {
    const { life, player, sea } = this, C = sea.community, p = player.position; life.restart(); this.arms.reset(ARMS[life.stage]); this.mode = 'ground'; this.lily = this.target = null; this.pry = C.held = null; this.caught = this.cool = this.hump = this.scraps = this.back = this.idle = 0; this.grip = this.stamina = 1; player.velocity.x = player.velocity.z = player.speed = 0;
    if (!document.body.contains(this.shade)) document.body.append(this.shade); let { x, z } = this.dusk ? FOOT : first ? START : p; if (first && life.stage === 2) { const g = C.layout.groves[0]; x = g.x + g.r + 14; z = g.z; } const d = Math.hypot(x, z), m = REEFS_EDGE - 40; if (d > m) { x *= m / d; z *= m / d; } p.set(x, 0, z); sea.terrain.follow(x, z); C.walk.push(p, life.now.length * 0.3); p.y = C.walk.height(p.x, p.z); C.quarry = null; C.gather(p.x, p.z, this.roam.near, this.roam.far, this.roam.edge); this.star.jump(); if (this.dusk) C.assemble(this.dusk.top.x, this.dusk.top.z); this.face(this.dusk?.top ?? this.forage() ?? { x, z: z - 60 }); this.way = Math.PI / 2 - player.yaw; this.closeCard();
  }

  override leave(): void { super.leave(); this.dim = false; this.shade.classList.remove('show'); this.shade.remove(); this.endEvening(); }
  override get concluding(): boolean { return !!this.dusk; } override get hushed(): boolean { return !!this.dusk; }
  override get errand(): Mark | null { const D = this.dusk; return D && D.phase === 'climb' && this.life.alive ? { x: D.top.x, z: D.top.z, label: 'Top of the reef' } : null; }
  /** The buttons on a touch screen say what they do this evening. */ private relabel(): void { Object.assign(this.buttons, this.dusk ? { swim: 'Rise', action: 'Let go' } : { swim: 'Cross', action: 'Grab' }); $('swim').textContent = this.buttons.swim; $('moult').textContent = this.buttons.action; const [a, b] = this.dusk ? [['grab', 'cross to a crown'], ['let eggs go', 'rise']] : [['let eggs go', 'rise'], ['grab', 'cross to a crown']]; for (const s of $('help').querySelectorAll('span')) { const i = a.indexOf((s.lastChild?.textContent ?? '').trim()); if (i >= 0) s.lastChild!.textContent = ` ${b[i]}`; } }
  private endEvening(): void { const C = this.sea.community; this.dusk = null; this.relabel(); C.party = null; C.dusk = 0; C.swell.power = 1; }
  /** Starts the last evening. The picture goes dark while everybody is put in place. */
  private launch(): void { this.shade.classList.add('show'); this.dim = true; this.after(() => { this.launchNow(); this.sea.hud.toast(`<b>Your last chapter</b> ${LEGACIES.lepidaster.button}`, 5); this.after(() => { this.shade.classList.remove('show'); this.dim = false; this.sea.hud.tip('The top of the reef is up ahead. Swells come in sets, and every third one is great. Before it runs, hold still and lie flat.', 8); }, 0.6); }, 1.1); }
  /** For pictures and tests too: the last evening from its start, or from the top of the reef. */
  launchNow(top = false): void { const C = this.sea.community; this.dusk = new Dusk(C.swell, C.walk); this.relabel(); this.begin(); if (top) { const p = this.player.position, t = this.dusk.top; p.set(t.x, 0, t.z + 7); this.sea.terrain.follow(p.x, p.z); p.y = C.walk.height(p.x, p.z); this.star.jump(); this.dusk.dark = 1; } }
  private over(): void {
    const { life, sea } = this; if (!life.alive || life.legacy || this.dusk || !sea.controls.enabled) return; const T = LEGACIES.lepidaster; this.offer = 120;
    this.card('Fully grown', `<p>Thirteen arms, and nearly eleven centimetres from tip to tip: as large as the largest <i>Lepidaster</i> known.</p><p>${T.about}</p>`, T.button); $('again').onclick = () => { this.closeCard(); this.launch(); }; $('stayon').textContent = 'Stay on the reef'; $('stayon').hidden = false; $('stayon').onclick = () => this.closeCard();
  }
  /** The evening: climbing between great swells, then rising on the tips of the arms to let the eggs go. */
  private evening(dt: number, rising: boolean, hit: boolean): void {
    const D = this.dusk!, { sea, player: q } = this, C = sea.community, p = q.position, S = C.swell, { hud, sound } = sea, T = D.tumble, F = key('F', this.buttons.action), space = key('Space', this.buttons.swim), E = key('E', this.buttons.dig);
    D.update(dt, p, this.flat, rising, hit, exposure(p.x, p.z, S.flow)); C.dusk = D.dark; if (T.left > 0) { p.x += (T.x / 1.3) * dt; p.z += (T.z / 1.3) * dt; this.star.spin += dt * 2.2 * Math.sign(T.x); C.walk.push(p, this.life.length * 0.24); } if (C.party) C.party.up = D.phase !== 'stand' ? (D.looms ? -1 : 0) : S.calm > 0 || D.pull < 0.5 ? 1 : 0;
    for (const n of D.news.splice(0)) {
      if (n === 'great') { sound.cue('danger'); hud.tip(`A great swell is coming! Stop and hold ${E} to lie flat.`, 2.6); } if (n === 'held') { sound.thud(0.6, 0, 60); if (this.once('great')) hud.tip('It ran over you. On, while the smaller ones come!', 3.5); }
      if (n === 'swept') { this.hit(); sound.cue('crack'); C.stir(p, 10); hud.tip('The great swell tore you off and rolled you back. Lie flat before the next one.', 4.5); }
      if (n === 'top') { sound.cue('find'); hud.tip(`The top! Others are here already. While the water rests, hold ${space} to rise onto the tips of your arms. Just as it starts to run, press ${F} to let your eggs go.`, 10); }
      if (n === 'toppled') { sound.thud(0.5, 0, 90); C.stir(p, 6); hud.tip(this.once('toppled') ? `The swell pushed you over. Let go of ${space} once it runs, and rise again when the water rests.` : 'Pushed over. Get down while the water runs.', 4); }
      if (n === 'early') { C.stir({ x: p.x, y: p.y + this.life.length * 0.25, z: p.z }, 4, [1, 0.72, 0.42]); sound.step(1.2, 1.4); hud.tip(D.up < 0.8 ? 'You are not high enough yet. They fell between the corals.' : 'Too early. In still water they sink back onto the reef. Wait until the water starts to run.', 4); } if (n === 'late') { sound.step(1.2, 1.2); hud.tip('Too late for this swell. Be ready at the next one.', 3); }
      if (n === 'sent') { this.hump = 0; C.spawn({ x: p.x, y: p.y + this.life.length * 0.3, z: p.z }, this.life.length, 60); C.chorus(); sound.cue('find'); hud.tip(D.sent < NEED ? (D.sent === NEED - 1 ? 'The others answer. Once more: the next swells are stronger, and carry farthest.' : 'The swell takes them, and the others answer. Again!') : '', 4); }
      if (n === 'done') { const G = LEGACIES.lepidaster, { life } = this; life.legacy = 1; this.onSave(); this.after(() => { if (!life.alive) return; this.card(G.title, `${G.done}<ul>${G.proof.map(note).join('')}</ul><p>When you are ready, let time pass and see what becomes of you.</p>`, 'Let time pass'); $('stayon').textContent = 'Keep exploring'; $('stayon').hidden = false; $('stayon').onclick = () => { this.closeCard(); this.endEvening(); }; $('again').onclick = () => { this.closeCard(); this.onEnd(); }; }, 5); }
    }
  }

  override forage(): Spot | null {
    const { life, sea, mode: M } = this, C = sea.community, p = this.player.position; if (life.adult || this.pry || this.caught > 0) return null; const on = (o: { x: number; z: number }) => ({ x: o.x, y: C.walk.height(o.x, o.z), z: o.z });
    if (life.stage === 0) { this.goal = 'Snail'; const s = C.snails.closest(p, 120); return s && on(s); } if (life.stage === 1) { this.goal = 'Lamp shells'; const s = C.lamps.closest(p, 700, (o) => o.shut <= 0) ?? C.lamps.closest(p, 700); return s && on(s); }
    if (M === 'crown' || M === 'cross') { if (this.lily?.snail) return null; if (this.next) { this.goal = 'Next crown'; return C.crown(this.next); } this.goal = 'Another grove'; const l = this.stemNear(900, true); return l && C.crown(l); } if (M === 'stem') { this.goal = 'Crown'; return C.crown(this.lily!); }
    this.goal = 'Sea lily with a snail'; const l = this.stemNear(900, true); return l && { x: l.x, y: bed(l.x, l.z) + 2, z: l.z };
  }
  /** The nearest sea lily that bears its weight. */
  private stemNear(reach: number, snail = false): Lily | null { const p = this.player.position; let best: Lily | null = null, d = reach; for (const l of this.sea.community.layout.lilies) { if (l.grove < 0 || (snail && !l.snail)) continue; const k = Math.hypot(l.x - p.x, l.z - p.z); if (k < d) { d = k; best = l; } } return best; }
  /** The crown it would step to: one that swings within reach, rather with a snail on it and rather where the player looks. */
  private neighbour(): Lily | null {
    const { lily, sea, life } = this; if (!lily) return null; const yaw = sea.controls.yaw + Math.PI, i = sea.controls.read(), steer = Math.hypot(i.x, i.z) > 0.3, wx = steer ? i.x : Math.sin(yaw), wz = steer ? i.z : Math.cos(yaw), near = this.ways ??= links(lily, sea.community.layout.lilies, spans(life.length)); if (this.fresh) { this.next = onward(lily, sea.community.layout.lilies, spans(life.length)); this.fresh = false; } let best: Lily | null = null, s = -1e9;
    for (const { lily: l, share } of near) { const dx = l.x - lily.x, dz = l.z - lily.z, d = Math.hypot(dx, dz), k = ((dx * wx + dz * wz) / d) * (steer ? 2 : 1.1) + (l === this.next ? 1.3 : 0) + share * 0.5 + (l === this.target ? 0.25 : 0); if (k > s) { s = k; best = l; } } return best;
  }

  /** The end: flat at the foot of the reef, until a cloud of mud lifts it, turns it over and sets it down on its back. */ private laid: { x: number; z: number; part: number } | null = null;
  override lie(part: number): void {
    const C = this.sea.community, r = this.star.root, p = this.player.position; if (part < 0) { this.laid = null; r.position.set(0, 0, 0); r.rotation.set(0, 0, 0); this.star.jump(); C.swell.power = 1; return; }
    if (!this.laid) { this.closeCard(); this.endEvening(); let x = START.x, z = START.z; for (let i = 0; i < 400; i++) { const a = i * 2.4, d = Math.sqrt(i) * 6, u = START.x + Math.cos(a) * d, w = START.z + Math.sin(a) * d; if (C.layout.lilies.every((l) => [0, 12, 24, 36].every((k) => Math.hypot(l.x - u - Math.sin(0.75) * k, l.z - w - Math.cos(0.75) * k) > 15)) && C.walk.near(u, w).every((c) => Math.hypot(c.x - u, c.z - w) > c.r + 12)) { x = u; z = w; break; } } this.laid = { x, z, part: 0 }; p.set(x, 0, z); this.sea.terrain.follow(x, z); p.y = C.walk.height(x, z); this.mode = 'ground'; this.lily = null; this.star.jump(); for (const h of C.hunters) h.onMe = false; C.gather(x, z, 90, this.roam.far, this.roam.edge); }
    this.laid.part = part; C.swell.power = lerp(1, 2.6, clamp(part * 1.8)); if (part > 0.45 && Math.random() < 0.5) C.stir({ x: this.laid.x + (Math.random() - 0.5) * 40, y: p.y + 2, z: this.laid.z + (Math.random() - 0.5) * 40 }, 2);
  }
  /** Carried and turned about its own middle. */
  private tossed(dt: number): void { const q = this.laid!, C = this.sea.community, p = this.player.position, L = this.life.length, k = smooth(0.6, 0.86, q.part), r = this.star.root, a = k * Math.PI, up = Math.sin(a) * L * 0.5 + k * L * 0.07; p.y = C.walk.height(q.x, q.z); this.player.speed = 0; this.star.pose(dt, p, L, this.arms, { ground: (x, z) => C.walk.height(x, z) }, { way: this.way, pace: 0, hump: 0, flat: 1 - smooth(0.58, 0.66, q.part), limp: smooth(0.58, 0.7, q.part) }); r.rotation.set(0, 0, -a); r.position.set(p.x - Math.cos(a) * p.x - Math.sin(a) * p.y + k * L * 0.9, p.y + Math.sin(a) * p.x - Math.cos(a) * p.y + up, 0); }
  /** The last look at it, from low over the sand. */
  frame(camera: THREE.PerspectiveCamera, part: number): void { const q = this.laid; if (!q) return; const L = this.life.length, a = 0.5 + 0.5 * part, d = L * lerp(3.1, 2.2, part) * Math.max(1, 1.2 / camera.aspect), y = this.player.position.y, k = smooth(0.6, 0.86, part) * L * 0.9; camera.position.set(q.x + k + Math.sin(a) * d, y + d * lerp(0.42, 0.55, part), q.z + Math.cos(a) * d); camera.lookAt(q.x + k, y + L * (0.1 + 0.3 * Math.sin(Math.PI * smooth(0.6, 0.86, part))), q.z); camera.updateMatrixWorld(); }
  update(dt: number): void {
    if (this.laid) { this.tossed(dt); return; }
    const { life, player: q, sea, arms } = this, { controls, community: C } = sea, p = q.position, playing = controls.enabled && !this.dim, able = playing && life.alive, L = life.length; if (playing) life.update(dt); this.clock += dt; this.cool = Math.max(0, this.cool - dt); arms.update(playing ? dt : 0);
    const i = able ? controls.read() : { x: 0, z: 0, swim: false, dig: false }, F = able && controls.holding('KeyF', 'moult'), hit = F && !this.pressed, leap = !!i.swim && !this.leapt; this.pressed = F; this.leapt = !!i.swim; const m = Math.min(1, Math.hypot(i.x, i.z)), held = this.caught > 0;
    this.flat = damp(this.flat, i.dig && !held && !this.pry ? 1 : 0, 9, dt); this.hump = damp(this.hump, this.pry ? 1 : 0, this.pry ? 5 : 1.6, dt); if (this.stamina <= 0.02) this.blown = true; else if (this.stamina > 0.35) this.blown = false; this.hurry = able && controls.dash && m > 0.2 && !this.blown && !i.dig; this.stamina = clamp(this.stamina + dt * (this.hurry ? -0.3 : 0.16)); if (able && this.hump < 0.5) this.idle = m > 0.1 || F ? 0 : this.idle + dt;
    const D = this.dusk, stand = D?.phase === 'stand'; if (D && playing) this.evening(dt, !!i.swim, hit); else if (!D && life.adult && !life.legacy && able && this.mode === 'ground' && !document.body.classList.contains('card') && (this.offer -= dt) <= 0) this.over(); if (held) this.wrench(dt, hit); else if (this.mode === 'ground') this.crawl(dt, stand && D!.up > 0.15 ? { x: 0, z: 0 } : i, m, F, hit && !D); else this.climb(dt, i, m, hit, leap, able);
    q.speed = this.mode === 'ground' ? Math.hypot(q.velocity.x, q.velocity.z) : 0; q.altitude = Math.max(0, p.y - sea.terrain.height(p.x, p.z)); if (q.speed > 0.4) { const w = Math.atan2(q.velocity.z, q.velocity.x); this.way += Math.atan2(Math.sin(w - this.way), Math.cos(w - this.way)) * (1 - Math.exp(-7 * dt)); q.yaw = Math.PI / 2 - this.way; }
    this.safe = this.flat > 0.5 && !held && (this.mode === 'crown' || (this.mode === 'ground' && !!C.walk.nook(p.x, p.z, L))); C.quarry = { x: p.x, y: p.y + L * 0.1, z: p.z, length: L, cover: this.safe ? 4 : 0, buried: this.safe, hidden: this.safe, open: able && !sea.calm && !D && life.grace <= 0 && !life.adult }; Object.assign(C.me, { length: L, speed: q.speed, rush: q.speed / L }); C.held = this.pry?.shell ?? null;
    if (able && life.grow()) this.bigger(); this.listen(able); if (playing) { controls.under = this.mode === 'ground' ? 0.02 : -0.25; } this.draw(dt); this.show(dt, playing);
  }

  /** Over sand and stone. The swell drags at whoever walks in the open, less at one that lies still, and hardly at one that lies flat or in the lee of the reef. */
  private crawl(dt: number, i: { x: number; z: number }, m: number, down: boolean, hit: boolean): void {
    const { player: q, sea, life, arms } = this, C = sea.community, p = q.position, L = life.length, S = C.swell, v = q.velocity, busy = this.pry ? 0 : this.hump > 0.35 ? 0.35 : 1, pace = crawl(L) * (this.hurry ? 1.7 : 1) * busy * lerp(0.7, 1, arms.fit) * (1 - this.flat) * (this.dusk ? 0.62 : 1); v.x = damp(v.x, i.x * pace, 6, dt); v.z = damp(v.z, i.z * pace, 6, dt);
    const drag = life.alive && !(this.dusk && this.dusk.phase !== 'climb') ? S.flow * S.power * exposure(p.x, p.z, S.flow) * lerp(6.5, 3.6, clamp((L - 2.6) / 8)) * (this.pry ? 0 : lerp(m > 0.1 ? 1 : 0.22, 0.04, this.flat)) : 0; p.x += (v.x + WAY.x * drag) * dt; p.z += (v.z + WAY.z * drag) * dt; C.walk.push(p, L * 0.24); for (const l of C.layout.lilies) { const dx = p.x - l.x, dz = p.z - l.z, r = l.stem + L * 0.17; if (Math.abs(dx) < r && Math.abs(dz) < r) { const k = Math.hypot(dx, dz) || 1e-3; if (k < r) { p.x = l.x + (dx / k) * r; p.z = l.z + (dz / k) * r; } } } const d = Math.hypot(p.x, p.z), most = REEFS_EDGE - 8; if (d > most) { p.x *= most / d; p.z *= most / d; if (this.once('edge')) sea.hud.tip('Nothing but bare sand lies out here. The reef is behind you.', 4); } p.y = damp(p.y, C.walk.height(p.x, p.z), 16, dt);
    if (this.pry) { this.work(dt, down, m); return; } if (!hit || this.cool > 0 || !life.alive) return; this.cool = 0.9;
    // What lies under its arms: a shell if it is big enough for one, else a snail, else a stem to climb.
    const { hud, sound, journal } = sea, lamp = life.stage >= 1 ? C.lamps.closest(p, L * 0.5 + 1.3) : null, stem = life.stage >= 2 ? this.stemNear(L * 0.42 + 3) : null;
    if (stem) { this.mode = 'stem'; this.lily = stem; this.up = 1.2; this.grip = 1; this.side = Math.atan2(p.z - stem.z, p.x - stem.x); v.x = v.z = 0; sound.step(1.2, 1.4); journal.learn('gissocrinus', 1); if (this.once('stem')) hud.tip(`${touch ? 'Push the stick up' : 'Hold <b>W</b>'} to climb while the water rests. When the swell runs, let go and hang on.`, 7); return; }
    if (lamp && !life.adult) { if (lamp.shut > 0 || lamp.open < 0.5) { sound.step(1.5, 1.6); hud.tip(this.once('shut') ? 'It felt you and shut. Lamp shells feel footsteps while the water rests. Come closer only while the swell runs.' : 'Shut. Back off a little, and creep up while the swell runs.', 5); return; } this.pry = new Pry(lamp); sound.step(1.3, 1); journal.learn('atrypa', 1); hud.forget(); if (this.once('pry')) hud.tip(`Your arms are in! Hold ${key('F', this.buttons.action)} to pull while the swell rocks the shell. Let go while the water rests.`, 7); return; }
    const s = C.snails.grab(p, L * 0.5 + 0.8); if (!s) { this.hump = 0.5; return; } if (!s.got) { sound.step(1.6, 1.8); hud.tip(this.once('clamped') ? 'It holds on too tightly. A snail clamps down while the swell runs. Lie over it, and grab when the water rests.' : 'Clamped down. Wait for still water.', 4); return; }
    this.hump = 1; C.stir({ x: s.snail.x, y: p.y + 0.2, z: s.snail.z }, 3); journal.learn('dudleysnail', 1); if (life.eaten > 3) journal.learn('dudleysnail', 2); this.ate(SNAIL[life.stage]);
  }
  /** Pulling at a lamp shell, in time with the swell. */
  private work(dt: number, down: boolean, m: number): void {
    const { player: q, sea, life } = this, C = sea.community, P = this.pry!, s = P.shell, p = q.position, t = P.update(dt, down, C.swell.flow); p.x = damp(p.x, s.x, 6, dt); p.z = damp(p.z, s.z, 6, dt); q.velocity.x = q.velocity.z = 0; if (m > 0.6 && !down && (this.back += dt) > 0.5) { this.pry = null; this.back = 0; s.shut = 4; return; } if (m < 0.6) this.back = 0;
    if (t === 'open') { this.pry = null; s.gone = 40; C.stir({ x: s.x, y: p.y + 0.4, z: s.z }, 7); sea.sound.cue('crack'); sea.journal.learn('atrypa', 2); this.ate(SHELL[life.stage]); } else if (t === 'slips') { this.pry = null; sea.sound.step(1.8, 0.8); sea.hud.tip(this.once('slips') ? 'Your feet tired and slipped off. Pull only while the swell runs, and rest while the water rests.' : 'Slipped. Rest while the water rests.', 5); }
  }

  private climb(dt: number, i: { x: number; z: number }, m: number, hit: boolean, leap: boolean, able: boolean): void {
    const { player: q, sea, life } = this, C = sea.community, S = C.swell, { hud, sound } = sea, p = q.position, L = life.length, l = this.lily!, yaw = sea.controls.yaw + Math.PI, fwd = i.x * Math.sin(yaw) + i.z * Math.cos(yaw), rough = Math.abs(S.flow);
    if (!able && this.mode !== 'fall' && !life.alive) this.fall();
    switch (this.mode) {
      case 'stem': {
        const go = Math.abs(fwd) > 0.25 ? fwd : 0, turn = i.x * Math.cos(yaw) - i.z * Math.sin(yaw); this.side += turn * 1.4 * dt; this.up += go * crawl(L) * 0.55 * (this.hurry ? 1.5 : 1) * lerp(1, 0.35, rough) * dt; this.grip = clamp(this.grip + dt * (go > 0 && rough > 0.35 ? -0.95 * rough : go ? 0.12 : 0.5)); const at = sway(l, this.up, S), out = l.stem + L * 0.045; p.set(at.x + Math.cos(this.side) * out, this.base(l) + at.y, at.z + Math.sin(this.side) * out); q.yaw = Math.PI / 2 - this.side + Math.PI;
        if (this.grip <= 0) { this.fall(); hud.tip(this.once('fell') ? 'The swell shook you off. No harm done. Climb while the water rests, and hang on while it runs.' : 'Shaken off. Hang on while the swell runs.', 5); } else if (this.up < 0.6) this.land(); else if (this.up >= l.h * 0.97) { this.mode = 'crown'; this.back = 0; this.target = this.ways = null; this.fresh = true; sound.step(1, 1.4); if (this.once('crown')) hud.tip(l.snail ? `The top! A snail sits in the crown. ${key('F', this.buttons.action)} to take it.` : 'The top! From here you can step over to another crown.', 6); } break;
      }
      case 'crown': {
        const at = C.crown(l, 0.7); p.set(at.x, at.y, at.z); this.target = this.neighbour(); this.grip = Math.min(1, this.grip + 0.5 * dt); const reach = spans(L), g = this.target ? gap(l, this.target, S) : 99, now = g <= reach; if (now && !this.near && !l.snail) sound.step(0.5, 2.2); this.near = now;
        if (fwd < -0.7) { if ((this.back += dt) > 0.7) { this.mode = 'stem'; this.up = l.h * 0.94; this.back = 0; break; } } else this.back = 0;
        if (hit && this.cool <= 0) { this.cool = 0.7; if (l.snail) { l.snail = false; l.wait = 50; this.fresh = true; this.hump = 1; C.stir(at, 3); sea.journal.learn('crownsnail', 1); if (life.eaten > 14) sea.journal.learn('crownsnail', 2); this.ate(life.adult ? 0 : 1); if (this.once('first')) this.after(() => this.mode === 'crown' && hud.tip(`The crowns swing together and apart. Press ${key('Space', this.buttons.swim)} when the next one is close, and you step across.`, 8), 1.2); } }
        if (leap && !this.next && !l.snail) { this.fall(); sound.step(1, 1.2); break; }
        if (leap && this.target) { if (now) { this.mode = 'cross'; this.step = 0; this.from.copy(p); sound.step(0.9, 1.6); } else if (g < reach * 1.12) { sound.step(1.4, 1.5); hud.tip('A little too far! Wait until they swing closer.', 2.5); this.cool = 0.5; } else { this.fall(); hud.tip(this.once('short') ? 'Too far: you reached into open water and fell. No harm done. Wait until the crowns swing together.' : 'Too far. Wait until they swing together.', 5); } } break;
      }
      case 'cross': { this.step = Math.min(1, this.step + dt / 0.55); const at = C.crown(this.target!, 0.7), e = this.step * this.step * (3 - 2 * this.step); p.set(lerp(this.from.x, at.x, e), lerp(this.from.y, at.y, e) + Math.sin(e * Math.PI) * L * 0.12, lerp(this.from.z, at.z, e)); if (this.step >= 1) { this.lily = this.target; this.target = this.ways = null; this.fresh = true; this.mode = 'crown'; this.near = true; sea.journal.learn('gissocrinus', 2); } break; }
      case 'fall': { this.drop = Math.min(24, this.drop + 40 * dt); p.y -= this.drop * dt; p.x += WAY.x * S.flow * 7 * dt; p.z += WAY.z * S.flow * 7 * dt; C.walk.push(p, L * 0.24); const g = C.walk.height(p.x, p.z); if (p.y <= g) { p.y = g; this.land(); C.stir({ x: p.x, y: g + 0.3, z: p.z }, 6); sound.step(1.8, 0.7); } break; }
    }
  }
  private fall(): void { this.mode = 'fall'; this.drop = 2; this.lily = this.target = null; }
  private land(): void { this.mode = 'ground'; this.lily = this.target = null; this.grip = 1; this.player.velocity.x = this.player.velocity.z = 0; }

  /** Held by an arm: drop it at once, or lose more. */
  private wrench(dt: number, hit: boolean): void {
    const { player: q, sea, arms, star } = this, C = sea.community, p = q.position, toward = Math.atan2(this.foe.z - p.z, this.foe.x - p.x) - star.spin; q.velocity.x = q.velocity.z = 0; this.caught -= dt; p.x += Math.cos(this.clock * 31) * 1.6 * dt; if (this.mode === 'ground') p.y = C.walk.height(p.x, p.z); if (!hit && this.caught > 0) return; const quick = hit, n = quick ? 1 : TORN; arms.lose(n, toward); this.caught = 0; this.hit(); C.release(p); C.stir(p, 9); this.life.grace = Math.max(this.life.grace, 8 * mode.peace); sea.sound.cue('crack'); sea.journal.learn('dawsonoceras', 2);
    if (!quick) { const a = toward + star.spin + Math.PI, far = 9; if (this.mode !== 'ground') this.fall(); p.x += Math.cos(a) * far; p.z += Math.sin(a) * far; C.walk.push(p, this.life.length * 0.24); this.star.jump(); }
    if (arms.dead) { this.die(); return; } sea.hud.tip(quick ? (this.once('dropped') ? `You let the arm go, and ${DAW} swims off with it. It grows again, faster when you eat.` : 'One arm lost. It will grow again.') : `It tore off ${n} arms. Next time press ${key('F', this.buttons.action)} at once, and lose only one.`, 6);
  }
  private die(): void { const { life } = this; life.die(); this.onSave(); this.after(() => { if (!life.alive) this.card('Too few arms left', `<p>${DAW} took more arms than you could do without. Each one grows again, but that takes time and food.</p><p>No fossil shows what hunted <i>Lepidaster</i>, or that it could drop an arm. Many starfish alive today can.</p>${GUESS}`, life.stage ? 'Start again from this size' : 'Start again'); }, 1.6); }

  private ate(worth: number): void { const { life, sea } = this; this.scraps += worth; const w = Math.floor(this.scraps + 1e-6); this.scraps -= w; this.arms.feed(); sea.sound.cue('eat'); sea.journal.learn(this.id, 1); if (w) { life.eat(w); if (life.eaten > 8) sea.journal.learn(this.id, 2); this.onSave(); } }
  private bigger(): void {
    const { life, sea, arms } = this, was = arms.count; this.scraps = 0; arms.grow(ARMS[life.stage]); sea.sound.cue('find'); life.grace = Math.max(life.grace, 6); const more = arms.count - was; sea.hud.toast(`<b>${life.now.name}</b> You are now ${life.now.length} cm across.${more ? ` ${more} new arms are budding: you have ${arms.count}.` : ''}`, 5); this.onSave();
    if (life.stage === 1) this.after(() => sea.hud.tip('Snails are crumbs to you now. Your arms can pry lamp shells open. They lie in beds on the sand, and the arrow shows the way.', 8), 2.5); if (life.stage === 2) this.after(() => sea.hud.tip('Look up: fat snails sit in the crowns of the tall sea lilies. Follow the arrow to a stem and climb it.', 8), 2.5);
    if (life.adult && !this.done) { this.done = true; sea.journal.learn(this.id, 3); this.offer = 4; }
  }

  private listen(able: boolean): void {
    const { sea, player } = this, C = sea.community, { hud, sound, journal } = sea, p = player.position; if (C.felt === 0 && able && this.once('felt')) hud.tip('They felt your steps and shut. While the water rests, keep still. Creep closer only while the swell runs.', 6);
    for (const n of C.news.splice(0)) {
      const seen = !!n.at && this.onScreen(new THREE.Vector3(n.at.x, n.at.y, n.at.z)); if (n.what === 'caught' && seen) { journal.learn('dawsonoceras', 1); journal.learn('dawsonoceras', 2); } if (!able) continue;
      switch (n.what) {
        case 'seen': sound.cue('danger'); journal.learn('dawsonoceras', 1); if (this.once('seen')) hud.tip(this.mode === 'ground' ? `${DAW} has seen you, and it is faster. Get against a stand of chain coral, horn corals or stems, and hold ${key('E', this.buttons.dig)} to lie flat.` : `${DAW} has seen you. In a crown, hold ${key('E', this.buttons.dig)} to fold in among its arms.`, 7); else hud.tip(`${DAW} is after you. Hide!`, 2.5); break;
        case 'lunge': sound.step(1.8, 0.5); if (!this.safe) hud.tip(`It is about to strike. Lie flat at a stand with ${key('E', this.buttons.dig)}!`, 1.6); break;
        case 'quit': case 'left': if (this.once('left')) hud.tip(`${DAW} has lost you, and looks for others.`, 4); journal.learn('dawsonoceras', 2); break;
        case 'bite': this.pry = null; this.caught = HELD * mode.warn; this.foe = { ...n.at! }; this.hit(); sound.cue('crack'); hud.forget(); hud.tip(`It has your arm! Press ${key('F', this.buttons.action)} to drop it!`, 2); break;
      }
    }
    const t = C.threat; this.compass(Math.atan2(t.at.x - p.x, t.at.z - p.z), able ? t.level * (this.safe ? 0.5 : 1) : 0); if (this.caught > 0) this.foe = { x: t.at.x, y: t.at.y, z: t.at.z };
  }

  private draw(dt: number): void {
    const { player: q, sea, life, star } = this, C = sea.community, p = q.position, L = life.length, l = this.lily; let hold: Hold = { ground: (x, z) => C.walk.height(x, z) };
    if (this.mode === 'stem' && l) { const b = this.base(l); hold = { stem: (y) => sway(l, y - b, C.swell), round: l.stem, side: this.side, foot: b + 0.6 }; } else if (this.mode === 'crown' || this.mode === 'cross') { const R = (l?.crown ?? 5) * 1.02; hold = { ground: (x, z) => { const d = Math.hypot(x - p.x, z - p.z) / R; return p.y + R * (d < 1 ? 0.34 * d * d - 0.08 : 0.26 - 1.1 * (d - 1)); } }; } else if (this.mode === 'fall') hold = { ground: (x, z) => p.y - 0.5 * Math.hypot(x - p.x, z - p.z) };
    const pace = this.mode === 'ground' ? q.speed / crawl(L) : this.mode === 'stem' || this.mode === 'cross' ? 0.6 : 0; star.pose(dt, p, L, this.arms, hold, { way: this.mode === 'stem' ? Math.PI / 2 : this.way, pace, hump: clamp(this.hump), flat: this.flat, limp: life.alive ? 0 : 1, rise: this.dusk ? this.dusk.up : 0 });
  }
  private advice(): string {
    const { life: l, sea, mode: M } = this, C = sea.community, p = this.player.position, still = C.swell.calm, D = this.dusk; if (D) return D.phase === 'climb' ? (D.looms ? `Lie flat! ${key('E', this.buttons.dig)}` : '') : D.phase === 'stand' ? (D.now ? `Now! ${key('F', this.buttons.action)}` : still && D.down <= 0 ? (D.up < 0.8 ? `Hold ${key('Space', this.buttons.swim)} and rise.` : 'Wait for the water to run.') : D.up > 0.3 ? `Get down: let go of ${key('Space', this.buttons.swim)}.` : '') : ''; if (!l.alive || l.adult || this.caught > 0) return ''; const F = key('F', this.buttons.action); if (sea.hud.danger > 0.3) return this.safe ? 'Keep still. It is looking for you.' : '';
    if (this.pry) return this.scraps + l.food < 3 ? (still ? 'The water rests: let go, and rest.' : `The swell runs: hold ${F} and pull!`) : '';
    if (l.stage === 0 && l.food < 3) { const s = C.snails.closest(p, l.length * 0.5 + 0.8); if (s) return s.shut > 0.5 ? 'Stay over the snail. It lets go when the water rests.' : `Now! ${F}`; if (this.clock < 8) return `${touch ? 'Push the stick' : 'Hold <b>W</b>'} to crawl. The arrow shows the way to a snail.`; return ''; }
    if (l.stage === 1 && l.food < 3) { const s = C.lamps.closest(p, l.length * 0.5 + 1.3); if (s && s.shut <= 0) return `${F} to push your arms in.`; return C.lamps.closest(p, l.length + 14) ? (still ? 'Keep still while the water rests.' : 'Now creep closer, while the swell runs.') : ''; }
    if (l.stage === 2 && l.food < 4) { if (M === 'ground') return this.stemNear(l.length * 0.42 + 3) ? `${F} to take hold of the stem.` : ''; if (M === 'stem') return still ? 'The water rests: climb!' : 'Hang on while the swell runs.'; if (M === 'crown') return this.lily?.snail ? `${F} to take the snail.` : !this.next ? `No snails are left in this grove. ${key('Space', this.buttons.swim)} to let go and drop: it does no harm.` : this.target ? (this.near ? `Close enough! ${key('Space', this.buttons.swim)}` : 'Wait until the next crown swings close.') : 'No crown is close on this side. Look round, or climb down.'; } return '';
  }
  private show(dt: number, playing: boolean): void {
    const { life, arms, player: q, mode: M, sea: { hud, community: C } } = this, label = $('energy').firstChild!, bar = this.pry ? 'Pull' : this.caught > 0 ? 'Time to let go' : 'Grip'; if (label.nodeValue !== bar) label.nodeValue = bar; const fill = this.pry ? this.pry.pull : this.caught > 0 ? this.caught / (HELD * mode.warn) : this.grip;
    hud.text('stage', `${life.now.name}, ${life.length.toFixed(1)} cm, ${arms.whole} ${arms.whole === 1 ? 'arm' : 'arms'}`); hud.bar('growth', this.dusk ? this.dusk.progress : life.adult ? 1 : clamp((life.food + this.scraps) / life.now.food)); hud.flag('growbar', 'ready', false); hud.flag('energy', 'show', playing && life.alive && (!!this.pry || this.caught > 0 || M === 'stem')); hud.flag('energy', 'low', this.pry ? this.pry.tired > 0.45 : fill < 0.4); hud.bar('fuel', fill); hud.flag('moult', 'show', playing && touch); const b = $('moult'); if (b.textContent !== this.buttons.action) b.textContent = this.buttons.action;
    const calm = C.swell.calm; hud.text('state', this.caught > 0 ? 'It has your arm!' : this.dusk ? (this.dusk.phase === 'climb' ? (this.dusk.looms ? 'A great swell' : 'To the top of the reef') : this.dusk.phase === 'stand' ? `Eggs set free: ${this.dusk.sent} of ${NEED}` : 'The swell carries them off') : this.safe ? (M === 'crown' ? 'Hidden in the crown' : 'Hidden') : arms.whole < 8 && arms.fit < 0.7 ? `Only ${arms.whole} arms left` : this.pry && this.pry.tired > 0.45 ? 'Your feet are tiring' : calm > 0 ? 'Still water' : 'The swell runs'); hud.flag('state', 'bad', this.caught > 0 || (!this.safe && arms.fit < 0.7) || (!!this.pry && this.pry.tired > 0.45)); hud.flag('state', 'good', this.safe || (calm > 0 && !this.pry && arms.fit >= 0.7)); hud.bar('stamina', this.stamina); hud.flag('effort', 'show', this.stamina < 0.98); if (!playing) return; hud.tip(this.advice()); hud.update(dt); void q;
  }
}
