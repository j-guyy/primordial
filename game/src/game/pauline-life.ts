import * as THREE from 'three/webgpu';
import { clamp, damp } from '../core/noise.ts';
import { herefordshireFlock } from '../creature/herefordshire.ts';
import type { Flock } from '../creature/kit.ts';
import { Swimmer, type Fins } from '../creature/swimmer.ts';
import { $ } from '../ui/hud.ts';
import type { Body } from '../world/apart.ts';
import { swimmer } from '../world/bodies.ts';
import { GOLD, type Dead, type ReefCompany } from '../world/herefordshire.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import { Life, type Saved } from './life.ts';
import { Gathering } from './gathering.ts';
import type { Mark } from './legacy.ts';
import { LEGACIES } from '../data/legacies.ts';
import { note } from '../ui/guide.ts';
import { HUNTER_LENGTH, PAULINE_STAGES, Puffs, REEF, START } from './stir.ts';

/** Millimetres. The bristly limbs that drive it are known; how fast it went is our guess. */
const FULL = 10.2, FINS: Fins = { cruise: 47, dash: 98, turn: 3.6, climb: 30, keel: 2.6, ceiling: 74, dashTime: 1.5, rest: 5.5, bulk: { front: 5, back: 5, wide: 2.5, tall: 2.9 } };
const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>', FOOD = ['Scraps', 'Larva', 'Dead worm'];

/** One owner for the light of each string in the last scene. */
const strings: object[] = [], at0 = (i: number): object => (strings[i] ??= {});

/** One life as Pauline, a seed shrimp that sees only by the light that something stirs up. To move is to see, and to be seen. */
export class PaulineLife extends Chapter<ReefCompany> {
  readonly id = 'pauline'; readonly buttons = { swim: 'Rise', dig: 'Sink', action: 'Flash', dash: 'Hurry' }; readonly keys = 'Space rise, E sink, Shift hurry, F flash, L lamp';
  readonly life: Life; readonly player: Swimmer; override readonly roam = { near: 16, far: 140, edge: REEF }; readonly puffs = new Puffs();
  private sizes: Flock[]; private art: Flock; /** How brightly it shines just now, 0 to 1 and a little more in a hurry. */ light = 0; private clock = 0; private pressed = false; /** Seconds in which a flash carries it off in the dark. */ private slip = 0; private shut = 0; private bite = 0; private meal: { w: Dead; at: number } | null = null; private safe = 0; private still = 0; private done = false; private finish = -1; /** The gathering, once it is grown, and those who come to it. */ last: Gathering | null = null; private crowd: Flock | null = null; private pause = 4; /** The view draws back when there is more to see than itself. */ private wide = 1; /** Dead under the ash: 0 to 1, or -1 while it lives. */ private laid = -1; private tick_ = 0; private hidden = 0;
  constructor(sea: Sea<ReefCompany>, saved: Partial<Saved> | null) {
    super(sea); this.life = new Life(saved, PAULINE_STAGES); this.done = this.life.adult; this.player = new Swimmer(FINS, sea.terrain, sea.solids); this.sizes = [0, 1, 2].map((i) => { const f = herefordshireFlock(`pauline${i}`, 1, sea.community.low ? 1.5 : 2); f.room = 0.3; f.exact.add(0); this.root.add(f.mesh); return f; }); this.art = this.sizes[0]; this.begin(true);
  }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow((this.life.length / 6.4) * 0.86, 0.84) * this.wide, steps: 0, weight: 0, digging: 0, swimming: clamp(p.speed / 40) }; }
  get dangers() { const p = this.player; return [this.threat(p.position, p.speed + 2, this.life.length * (0.7 + 1.5 * Math.min(1, this.light)) + 2)]; }
  *outlines(): Generator<Body> { if (this.life.alive) yield swimmer(this.player, { player: true }); }


  begin(first = false): void {
    const { life, player, sea } = this, C = sea.community; life.restart(); if (!life.stage) life.grace = Math.max(life.grace, 9); this.puffs.count = Math.max(2, this.puffs.count); this.light = this.slip = this.shut = 0; this.meal = null; this.finish = this.laid = -1; player.size = life.now.length / FULL;
    const at = first ? START : player.position, spot = first ? START : this.quiet(at); sea.terrain.follow(spot.x, spot.z); player.place(spot.x, spot.z, Math.atan2(-spot.x, -spot.z), 4 + life.now.length); C.eats = life.stage; C.hunter.length = HUNTER_LENGTH[life.stage]; C.gather(spot.x, spot.z, this.roam.near, this.roam.far, this.roam.edge); C.me = null; this.last?.restart(player.position); this.face(this.forage() ?? { x: 0, z: 0 }); this.closeCard();
  }
  /** Open mud beside the nearest patch of sponges, clear of the corals. */
  private quiet(p: { x: number; z: number }): { x: number; z: number } { const R = this.sea.community.reef; let best: { x: number; z: number } = START, d = 1e9; for (const s of R.patches) for (let k = 0; k < 12; k++) { const a = k * 0.524, x = s.x + Math.cos(a) * (s.r + 14), z = s.z + Math.sin(a) * (s.r + 14), q = Math.hypot(x - p.x, z - p.z); if (q < d && R.colonies.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + 9)) { d = q; best = { x, z }; } } return best; }
  override forage(): Spot | null {
    const C = this.sea.community, p = this.player.position; if (this.life.stage === 0) { const c = C.crumb(p); return c && { x: c.x, y: c.y, z: c.z }; }
    if (this.life.stage === 1) { const t = C.small.quarry(['rhamphoverritor0'], p, 400); return t && { x: t.x, y: t.y, z: t.z }; } const w = this.life.adult ? null : C.worm(p); return w && { x: w.x, y: this.sea.terrain.height(w.x, w.z) + 2, z: w.z };
  }

  update(dt: number): void {
    const { life, player, sea } = this, { controls, community: C } = sea, p = player.position, playing = controls.enabled, able = playing && life.alive; if (playing) life.update(dt); this.clock += dt; this.slip = Math.max(0, this.slip - dt); this.shut = Math.max(0, this.shut - dt); this.bite = Math.max(0, this.bite - dt * 4); player.size = life.length / FULL; this.goal = FOOD[Math.min(2, life.stage)]; this.roam.far = 118 + 34 * this.view.scale; C.eats = life.stage; C.grow(HUNTER_LENGTH[life.stage]);
    if (this.laid >= 0) { p.y = Math.max(p.y - dt * 7, sea.terrain.height(p.x, p.z) + life.length * 0.2); player.speed *= Math.exp(-3 * dt); player.velocity.multiplyScalar(Math.exp(-3 * dt)); }
    else if (life.alive) {
      const i = controls.read(), dart = this.slip > 0, x = dart ? Math.sin(player.yaw) : i.x, z = dart ? Math.cos(player.yaw) : i.z, steer = dart && Math.hypot(i.x, i.z) > 0.1, food = this.over(), graze = !!food && !dart && !controls.dash && !(C.hunter.mine && C.hunter.after); player.pace = dart ? 1.35 : graze ? 0.36 : 1; if (graze) player.speed *= Math.exp(-4 * dt * clamp((player.speed - 12) / 12)); player.update(dt, playing ? { x: steer ? i.x : x, z: steer ? i.z : z, up: (i.swim ? 1 : 0) - (i.dig ? 1 : 0), dash: controls.dash } : { x: 0, z: 0, up: 0, dash: false }, sea.near);
    } else p.y = Math.max(p.y - dt * 4, sea.terrain.height(p.x, p.z) + life.length * 0.2);
    // Whatever moves stirs up light. The dart behind a flash goes unseen beside it.
    const quick = FINS.cruise * Math.sqrt(player.size), v = player.velocity, want = this.slip > 0 ? 0.05 : clamp((Math.hypot(v.x, v.y * 0.8, v.z) / quick - 0.12) * 1.15, 0, 1) * (player.dashing ? 1.45 : 1); this.light = damp(this.light, life.alive && this.laid < 0 ? want : 0, want > this.light ? 7 : 5, dt); const L = life.length;
    if (this.light > 0.05) { C.stir.add(p.x, p.y, p.z, this.light * 0.82, 8 + L * 1.1, 'player'); C.trail(dt, { x: p.x - Math.sin(player.yaw) * L * 0.35, y: p.y, z: p.z - Math.cos(player.yaw) * L * 0.35 }, L * 0.34, 95 * this.light, 0, 1, 0.2 + L * 0.026, 2.9); }
    this.still = this.light < 0.06 ? this.still + dt : 0; this.safe = life.stage < 2 ? C.sheltered(p) : 0; C.dim = this.laid >= 0 ? (1 + 1.3 * clamp(this.laid / 0.7)) * clamp((1 - this.laid) / 0.28) : this.last?.part === 'glow' && !C.low ? 0.55 : this.still > 0.3 ? 0.75 : 1;
    C.me = { x: p.x, y: p.y, z: p.z, length: L, safe: this.safe > 1.5, open: able && !sea.calm && life.grace <= 0 && (!life.adult || this.last?.part === 'dark') };
    if (able) { this.flash(); this.feed(dt); if (life.grow()) this.bigger(); } this.gather(dt, able); this.hunted(dt, able); this.draw(); this.show(dt, playing);
    if (this.finish > 0 && (this.finish -= dt) <= 0 && life.alive) { this.pause = 1.2; this.card('Fully grown', `<p>You have reached 10 millimetres, the length of the larger of the two fossils of <i>Pauline</i>.</p><p>${LEGACIES.pauline.about}</p>${GUESS}`, LEGACIES.pauline.button); }
  }

  /** A puff of light that hangs where it was, while Pauline darts off in the dark. */
  private flash(): void {
    const { sea, player, life } = this, down = sea.controls.holding('KeyF', 'moult'), hit = down && !this.pressed; this.pressed = down; if (!hit || this.slip > 0) return;
    if (this.last?.calling) { const p = player.position; sea.community.puff({ x: p.x, y: p.y, z: p.z }, life.length); this.last.call(p, player.yaw); sea.sound.cue('find'); return; }
    if (!this.puffs.spend()) { sea.hud.tip(`No light left. Every fourth meal makes another flash.`, 3); return; }
    const p = player.position; sea.community.puff({ x: p.x, y: p.y, z: p.z }, life.length); this.slip = 0.85; this.light = 0; for (const l of sea.community.stir.list) if (l.who === 'player' && !l.puff) l.power = 0; sea.sound.cue('find'); sea.sound.step(1.6, 2);
    if (this.once('puffed')) sea.hud.tip(`Now ${touch ? 'let go of the stick' : 'let go of the keys'} and go dark. Whatever hunts you will rush to the light that you left.`, 5);
  }

  /** The dead worm that it swims over. It slows down there by itself, so that nobody has to stop on the spot. */
  private over(): Dead | null { if (this.life.stage !== 2) return null; const p = this.player.position, w = this.sea.community.worm(p); return w && Math.hypot(w.x - p.x, w.z - p.z) < 14 && p.y - this.sea.terrain.height(w.x, w.z) < 17 ? w : null; }

  private feed(dt: number): void {
    const { sea, player, life } = this, C = sea.community, p = player.position, L = life.length, mouth = { x: p.x + Math.sin(player.yaw) * L * 0.42, y: p.y - L * 0.1, z: p.z + Math.cos(player.yaw) * L * 0.42 };
    if (life.stage === 0) { const c = C.crumb(mouth, L * 0.5 + 1.3); if (c) { C.take(c); this.ate(); if (this.once('scrap')) sea.hud.tip('Scraps drift down and catch beside the sponges. Follow the golden sparks to the next ones.', 5); } }
    else if (life.stage === 1) { const t = C.small.quarry(['rhamphoverritor0'], mouth, L * 0.42 + 1.8); if (t) { C.small.take(t); C.trail(1, t, 3, 14, 3, 1.1, 0.4, 1.2); this.ate(); sea.journal.learn('rhamphoverritor', 1); if (this.once('larva')) sea.hud.tip('Caught. It shows itself only when it darts, so watch for the short green streaks.', 5); } }
    else if (life.stage === 2) {
      // A dead worm is eaten bite by bite, and each bite flashes.
      const w = this.over(); if (!w) return; const y = sea.terrain.height(w.x, w.z); if (this.meal?.w !== w) this.meal = { w, at: 0.5 };
      if (player.speed < 24 && (this.meal!.at -= dt) <= 0) { this.meal!.at = 1.25; w.left -= 0.5; this.bite = 1; C.stir.add(w.x, y + 3, w.z, 0.85, 17, 'player'); C.trail(1, { x: w.x, y: y + 2, z: w.z }, 5, 16, 0, 1.1, 0.5, 1.8); this.ate(); if (w.left <= 0) { w.gone = 5; this.meal = null; } if (this.once('worm')) sea.hud.tip('Every bite shines, and whatever hunts here sees it. Eat, and be gone.', 5); }
    }
  }
  private ate(worth = 1): void { const { life, sea } = this; life.eat(worth); this.bite = 1; sea.sound.cue('eat'); if (this.puffs.fed(worth)) { sea.hud.toast('<b>Another flash</b> You can throw one more puff of light.', 2.4); } sea.journal.learn(this.id, 1); if (life.eaten > 14) sea.journal.learn(this.id, 2); this.onSave(); }
  private bigger(): void {
    const { life, sea } = this; sea.sound.cue('find'); life.grace = Math.max(life.grace, 7); this.puffs.count = Math.min(Puffs.most, this.puffs.count + 1); sea.hud.toast(`<b>${life.now.name}</b> ${life.adult ? 'The hunters have lost interest in you.' : `You are now ${life.now.length} mm long.`}`, 5); this.onSave();
    if (life.stage === 1) this.after(() => sea.hud.tip(`Now you hunt. Larvae dart about in short green streaks. Creep up in the dark, then hurry with ${key('Shift', this.buttons.dash)}. A flash dazzles them.`, 9), 2.5);
    if (life.stage === 2) this.after(() => sea.hud.tip('You are too large to hide among the sponges now. Dead worms lie far out on the open mud. Look for tall golden sparks.', 9), 2.5);
    if (life.adult && !this.done) { this.done = true; sea.journal.learn(this.id, 3); this.finish = 5; }
  }

  /** The last chapter: it rises to its own kind, and they talk in light. */
  private gather(dt: number, able: boolean): void {
    const { life, sea, player } = this, C = sea.community, p = player.position; if (life.adult && !life.legacy && !this.last && able && this.finish <= 0 && !document.body.classList.contains('card') && (this.pause -= dt) <= 0) { this.last = new Gathering(p, C.over, C.low ? 7 : 11); this.puffs.count = Puffs.most; sea.sound.cue('find'); sea.hud.toast(`<b>Your last chapter</b> ${LEGACIES.pauline.button}`, 5); }
    const G = this.last; if (!G) return; if (!this.crowd) { this.crowd = herefordshireFlock('pauline2', G.kin.length, C.low ? 0.7 : 1.2); this.crowd.room = 0.3; this.root.add(this.crowd.mesh); }
    this.wide = damp(this.wide, G.part === 'glow' || G.part === 'done' && !life.legacy ? 2.9 : life.legacy ? 1.25 : 1.75, 0.8, dt);
    const reading = document.body.classList.contains('card'); if (!reading && this.laid < 0) G.update(dt, { x: p.x, y: p.y, z: p.z, yaw: player.yaw }, !sea.calm); const h = C.hunter, T = LEGACIES.pauline.news; if (G.part === 'dark' && G.time > 2.4 && !h.after && h.mood !== 'search') G.passed();
    for (const n of G.news.splice(0)) {
      if (n === 'step') { sea.sound.cue('eat'); this.bite = 0.6; const l = G.pulses[G.next - 1]; C.trail(1, l, 7, 26, GOLD, 1.1, 0.5, 1.4); continue; } if (n === 'joined') { life.grace = Math.max(life.grace, 1.9); this.puffs.count = Math.min(Puffs.most, this.puffs.count + 1); }
      if (n === 'there' || n === 'joined' || n === 'clear') sea.sound.cue('find'); if (n === 'hunter') { C.summon(p); sea.sound.cue('danger'); } if (n === 'bloom') sea.sound.cue('split'); if (T[n]) sea.hud.tip(T[n], 2.6);
      if (n === 'done') { life.legacy = 1; this.onSave(); this.after(() => { if (life.alive) this.answered(); }, 1.6); }
    }
    // The string of lights: gold where to go next, blue for the rest.
    G.pulses.forEach((l, i) => { const s = G.shine(i), mine = i === G.next && G.part === 'string'; if (s < 0.02) return; C.trail(dt, l, 2.6 + (mine ? 1.5 : 0), (mine ? 62 : l.hit ? 26 : 34) * s, mine ? GOLD : 0, 1.25, mine ? 0.85 : 0.6, 1.1); if (Math.random() < dt * 20) C.stir.add(l.x, l.y, l.z, (mine ? 1.1 : 0.55) * s, mine ? 19 : 14, l, mine ? GOLD : 0); });
    G.kin.forEach((k, i) => { if (this.laid >= 0) { k.light *= Math.exp(-3 * dt); k.speed = 0; k.y = Math.max(k.y - 6 * dt, sea.terrain.height(k.x, k.z) + 2); } const L = 8.6 + (i % 4) * 0.5, far = Math.hypot(k.x - p.x, k.z - p.z); this.crowd!.set(i, { x: k.x, y: k.y, z: k.z }, L, k.yaw, k.pitch, this.clock * (2 + k.speed * 0.12) + i * 2, 0.3 + clamp(k.speed / 60), this.laid >= 0 ? 0.8 : 0, 0, 0);
      if (k.light > 0.04 && far < 260) { const back = { x: k.x - Math.sin(k.yaw) * 4, y: k.y, z: k.z - Math.cos(k.yaw) * 4 }; C.trail(dt, back, 2.2, (k.job === 'round' ? 20 : 26) * k.light, 0, 1.4, 0.5 + Math.min(1.1, far * 0.012), 2.3); if (far < 130) C.stir.add(k.x, k.y, k.z, 0.42 * k.light, 13, k); } });
    if (G.part === 'glow') { const many = C.low ? 22 : 44, t = G.time; for (let i = 0; i < many; i++) { const begun = t - ((i * 0.618) % 1) * 3.2; if (begun < 0) continue; const u = begun % 5; /* most of them where the player looks */ const front = sea.controls.yaw + Math.PI, w = i % 4 ? front + (((i * 0.531) % 1) - 0.5) * 1.5 : i * 2.4, a = w + u * 1.6, r = 18 + 105 * Math.sqrt((i * 0.377) % 1), x = p.x + Math.sin(w) * r + Math.sin(a) * 5, z = p.z + Math.cos(w) * r + Math.cos(a) * 5, at = { x, y: C.over(x, z) + 1 + u * 11, z }; C.trail(dt, at, 0.7, 30, i % 5 ? 0 : 3, 2.6, 2.4 + r * 0.014, 2.4); if (i % 3 === 0) C.stir.add(x, at.y, z, 1.5, 36, at0(i), i % 5 ? 0 : 3); } sea.controls.pitch = damp(sea.controls.pitch, 0.06, 0.7, dt); C.dim = 1 + 2.5 * clamp(t / 4) * clamp((9.5 - t) / 2); }
  }
  private answered(): void { const T = LEGACIES.pauline; this.grown(`<p><b>${T.title}</b></p>${T.done}<ul>${T.proof.map(note).join('')}</ul>`, 'Keep swimming'); }
  override get errand(): Mark | null { const m = this.life.alive && !this.life.legacy ? this.last?.mark : null; return m ? (m as Mark) : null; }
  /** Under the ash it shuts its shell and sinks to the mud. */
  override lie(part: number): void { this.laid = part < 0 ? -1 : part; if (part < 0) this.life.grace = 8; }

  private hunted(dt: number, able: boolean): void {
    const { life, sea, player } = this, C = sea.community, h = C.hunter, p = player.position, { hud, sound, journal } = sea, name = '<i>Haliestes</i>', seen = this.onScreen(new THREE.Vector3(h.x, h.y, h.z)), flash = key('F', this.buttons.action), way = Math.atan2(h.x - p.x, h.z - p.z);
    for (const n of C.news.splice(0)) {
      if (n === 'caught' && seen) { journal.learn('haliestes', 1); journal.learn('haliestes', 2); if (this.once('caught')) hud.tip(`${name} has caught somebody else, and eats.`, 4); } if (!able) continue;
      if (n === 'seen') { sound.cue('danger'); journal.learn('haliestes', 1); if (this.once('seen' + Math.min(1, life.stage))) hud.tip(`A sea spider wakes, and its legs glow red. It comes for the light that you stir up. ${touch ? 'Let go of the stick' : 'Let go of the keys'} and go dark.`, 6); else if (h.wakes < 5) hud.tip(`${name} has seen your light. Go dark, or throw a flash with ${flash}.`, 3.5); }
      if (n === 'bite') this.struck(); if (n === 'fooled') { sound.cue('find'); if (this.once('fooled')) hud.tip('It goes for your flash. Stay dark until it has passed.', 4); }
      if (n === 'blocked') hud.tip('It cannot reach you in here. Go dark, and wait until it leaves.', 4);
      if (n === 'miss' && this.once('miss')) hud.tip('It struck at your light and missed. Keep dark, and drift away.', 4); if (n === 'lost') { journal.learn('haliestes', 2); if (this.once('lost')) hud.tip(`${name} has lost you, and turns to the light of others.`, 5); }
    }
    // Its legs tick as they beat, louder as it comes closer.
    const d = Math.hypot(h.x - p.x, h.y - p.y, h.z - p.z); if (h.glow > 0.3 && d < 150 && (this.tick_ -= dt) <= 0) { this.tick_ = h.mood === 'aim' ? 0.07 : h.after ? 0.17 : 0.4; const off = way - (sea.controls.yaw + Math.PI); sound.step((h.after ? 1.5 : 0.6) * (1 - d / 160), h.mood === 'aim' ? 2.3 : 1.1, -Math.sin(off)); }
    if (able && h.mine && h.mood === 'aim' && d < h.length * 3.4 && this.puffs.count > 0 && this.once('aim')) hud.tip(`Its claws are open. Flash with ${flash} now!`, 2.2);
    this.compass(way, able && life.alive ? h.level * (this.safe > 1.5 ? 0.6 : 1) : 0);
  }
  private struck(): void {
    const { life, sea, player } = this, C = sea.community, h = C.hunter, p = player.position; this.hit(); sea.sound.cue('crack'); this.shut = 1.2; C.dismiss(); C.trail(1, p, life.length, 40, 1, 1, 0.5, 1.4); const a = Math.atan2(p.x - h.x, p.z - h.z); player.yaw = a; player.speed = 40 * Math.sqrt(player.size); const bite = life.bite(); if (bite === 'safe') return; sea.journal.learn('haliestes', 2);
    if (bite === 'hurt') sea.hud.tip('Its claws cracked your shell, but you slipped out. A second time before that heals would be the end.', 6);
    else { this.onSave(); this.after(() => { if (!life.alive) this.card('Caught by Haliestes', `<p>It came to the light that you stirred up, and its claws closed before you were dark again.</p><p>No meal of <i>Haliestes</i> is known. That it hunted, and that this water shone, are our guesses.</p>${GUESS}`, life.stage ? 'Start again from this size' : 'Start again'); }, 1.3); }
  }

  private draw(): void {
    const q = this.player, L = this.life.length, p = q.position, i = Math.min(2, this.life.stage), live = this.life.alive; this.sizes.forEach((f, k) => { f.mesh.visible = k === i; }); this.art = this.sizes[i];
    // At rest its feelers trim now and then; in a dart they row hard, and a fright shuts the shell.
    const work = live ? (this.slip > 0 ? 1.4 : 0.3 + 0.85 * clamp(q.speed / (FINS.cruise * Math.sqrt(q.size)))) : 0.03, bob = live ? Math.sin(this.clock * 1.7) * L * 0.02 : 0; this.art.set(0, { x: p.x, y: p.y + bob, z: p.z }, L, q.yaw + this.bite * 0.05 * Math.sin(this.clock * 40), q.pitch - this.bite * 0.12, q.phase * 1.35 + this.clock * 1.6, work, clamp(this.laid >= 0 ? 1 : this.shut * 1.2) * 0.9 + (live ? 0 : 0.7), clamp(q.turn * 0.06, -0.2, 0.2), -clamp(q.turn * 0.16, -0.5, 0.5) + (live ? 0 : 0.8));
  }
  private advice(): string {
    const { life: l, sea, still } = this, C = sea.community, G = this.last, F = key('F', this.buttons.action); if (!l.alive) return ''; if (G && !l.legacy) { if (G.part === 'dark') return `Everybody has gone dark. ${touch ? 'Let go' : 'Let go of the keys'}, and stay dark until the red legs have passed.`; if (G.part === 'rise') return `Your own kind blinks somewhere above. Hold ${key('Space', this.buttons.swim)} to rise, and follow the arrow to them.`; if (G.part === 'call') return `Flash with ${F} to call. Somebody will answer.`; if (G.part === 'string' && G.joined < 2) return 'It writes a string of lights for you. Swim along it, light by light, before it fades.'; return ''; } if (sea.hud.danger > 0.3) return ''; const go = touch ? 'Push the stick' : 'Hold <b>W</b>', off = touch ? 'let go' : 'let go of it';
    if (l.stage === 0 && l.eaten === 0) { if (this.clock < 7 || !this.told.has('moved')) { if (this.light > 0.5) this.once('moved'); return `${go} to swim. Your strokes make the water shine, and that is how you see.`; } return 'Swim into the golden sparks to eat. The arrow shows the way.'; }
    if (l.stage === 0 && l.eaten < 4 && !this.told.has('dark')) { if (still > 0.8) this.once('dark'); return `Now ${off} and hold still: you go dark, and so does the world.`; }
    if (l.stage === 0 && this.safe > 1.5 && still > 0.5 && C.hunter.after) return 'Nothing with long legs can reach you between the sponges.'; return '';
  }
  private show(dt: number, playing: boolean): void {
    const { life, player, sea: { hud } } = this, label = $('energy').firstChild!; if (label.nodeValue !== 'Flashes') label.nodeValue = 'Flashes'; const dark = life.alive && this.still > 0.25; this.hidden = damp(this.hidden, dark ? 1 : 0, 6, dt);
    hud.text('stage', `${life.now.name}, ${life.length.toFixed(1)} mm`); hud.bar('growth', life.adult ? this.last && !life.legacy ? this.last.progress : 1 : clamp(life.food / life.now.food)); hud.flag('growbar', 'ready', false); hud.flag('energy', 'show', playing && (!life.adult || !!this.last && !life.legacy)); hud.flag('energy', 'low', this.puffs.count < 1); hud.bar('fuel', this.puffs.share); hud.flag('moult', 'show', playing && touch); const b = $('moult'), text = `Flash ${this.puffs.count}`; if (b.textContent !== text) b.textContent = text;
    hud.text('state', life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : dark && this.safe > 1.5 ? 'Dark, safe among sponges' : dark && !this.last ? 'Dark: hard to find' : life.adult ? this.last && !life.legacy ? this.last.task : 'Fully grown' : `${this.goal === 'Dead worm' ? 'Bites of worm' : this.goal === 'Larva' ? 'Larvae' : 'Scraps'}: ${Math.floor(life.food)} of ${life.now.food}`); hud.flag('state', 'bad', life.wound > 0); hud.flag('state', 'good', dark && life.wound <= 0); hud.bar('stamina', player.stamina); hud.flag('effort', 'show', player.stamina < 0.98); if (!playing) return; hud.tip(this.advice()); hud.update(dt);
  }
}
