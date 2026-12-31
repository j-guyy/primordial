import * as THREE from 'three/webgpu';
import { isotelus, ISOTELUS_LENGTH } from '../creature/isotelus.ts';
import type { SeaScorpion } from '../creature/megalograptus.ts';
import { ARMS, treptocerasFlock } from '../creature/treptoceras.ts';
import { Walker } from '../creature/walker.ts';
import { clamp, damp, lerp } from '../core/noise.ts';
import type { Flock } from '../creature/kit.ts';
import { along, Burrows, type Burrow } from '../world/burrows.ts';
import type { Local } from '../world/community.ts';
import type { Neighbours } from '../world/ohio.ts';
import type { Phase } from '../world/storm.ts';
import { closest, key, type Sea } from './chapter.ts';
import { LEAN } from '../core/controls.ts';
import { Hangman } from './hangman.ts';
import { EDGE, OhioLife, type Quarry, type Stalker } from './ohio-life.ts';
import { BUILDUP, MEND, Life, type Saved, ISOTELUS_STAGES } from './life.ts';
import type { Body } from '../world/apart.ts';
import { Grazers } from './grazers.ts';
import { Tracking } from './legacy.ts';
import { Lesson } from './sizes.ts';
import { SHUT } from '../world/residents.ts';
import { grazers, hanging, scorpion, walker } from '../world/bodies.ts';

/** How long the hunters are that come after each size of Isotelus, in cm. Whether young ones hunted young ones is a guess. */
const SCORPION = [18, 28, 38, 46, 50], HANGER = [16, 26, 36, 43, 46];
/** The sizes at which it starts to follow a grown one, to dig straight down on worms, and to run down small trilobites. All of it is a guess. */
const FURROW = 1, DIGS = 2, RUNS = 3;
/** How long it digs on the spot before the mud hides it, in seconds. */
const SETTLE = 0.7;

/** One life as Isotelus on the sea floor of Ohio, from 4 cm to 37 cm. */
export class IsotelusLife extends OhioLife {
  readonly id = 'isotelus'; readonly buttons = { swim: 'Roll up', dig: 'Plough', action: 'Moult', dash: 'Hurry' }; readonly keys = 'Shift hurry, E plough, Space roll up, F moult';
  readonly player: Walker; readonly life: Life; readonly burrows: Burrows; readonly sheds: THREE.Group[] = [];
  readonly scorpions: Stalker[] = []; readonly hangers: { mind: Hangman; phase: number; escaped: number }[] = []; private flock: Flock;
  /** A worm that it has cut off in this very moment. */ private pinned: Burrow | null = null;
  private meal: Burrow | null = null; private bites = 0; private time = 0; private unseen = 0; private hidden = false; /** How long it has been working itself into the mud on the spot, in seconds. */ private settled = 0; private emerge = 0; private finish = 0; private beaten = 0; private step = 0;
  /** A grown one, which nobody plays. */ override readonly herd: Grazers; protected override readonly lesson = new Lesson('isotelus'); private cut: Burrow | null = null; private gulp = 0;
  /** Whether the new way to feed at this size is still untried. It is told until it has been done once. */ private untried = false; private size = -1; /** What to do about a hunter right now. */ private peril = ''; /** Seconds since a worm last fled along its burrow, and how long it has dug on the spot for nothing. */ private fled = 9; private vain = 0;
  private taker: { body?: SeaScorpion; mind?: Hangman } | null = null; private rollers = 0;
  private husk = new THREE.MeshPhysicalNodeMaterial({ color: 0xc2a878, roughness: 0.6, transparent: true, opacity: 0.62, side: THREE.DoubleSide });

  constructor(sea: Sea<Neighbours>, saved: Partial<Saved> | null) {
    super(sea); const { terrain, silt, rocks, texture, community } = sea; this.life = new Life(saved, ISOTELUS_STAGES);
    this.player = new Walker(isotelus, community.ground, silt.puff, texture); this.root.add(this.player.group);
    this.burrows = new Burrows(terrain, rocks, 16, EDGE - 60, texture, texture > 256 ? 1 : 0.6); this.root.add(this.burrows.group);
    this.scorpions.push(this.scorpion());
    for (let i = 0; i < 2; i++) this.hangers.push({ mind: new Hangman(), phase: i * 3, escaped: 0 }); this.flock = treptocerasFlock(2, texture > 256 ? 1 : 0.6); this.root.add(this.flock.mesh);
    this.herd = new Grazers(sea, EDGE, ['grown']); this.root.add(this.herd.root); this.begin(true);
  }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow(p.size, 0.8), steps: p.steps, weight: Math.min(1.5, Math.sqrt(p.size)), digging: p.digging, swimming: 0 }; }
  /** How fast it walks at this size, in cm/s, unhurt and with a hard shell. */
  *outlines(): Generator<Body> {
    const p = this.player, at = p.position; if (this.life.alive) yield walker(p, { player: true }); for (const s of this.scorpions) yield scorpion(s, at);
    for (const { mind: m } of this.hangers) yield hanging(m, this.sea.terrain.height(m.x, m.z) + m.h, { touches: this.under(m, at) }); yield* grazers(this.herd);
  }
  private get walk(): number { return isotelus.walk * Math.pow(this.player.size, 0.35); }

  override forage() { const y = this.player.position.y; return closest(this.player.position, this.burrows.list.filter((b) => b.state !== 'gone').map((b) => (b.state === 'out' ? { x: b.wx, y, z: b.wz } : { ...along(b, b.tip), y }))); }

  /** The arrow keeps pointing at what is new until it has been tried, and says what that is. */
  override newFood() { const lead = this.untried && this.life.alive && this.life.soft <= 0 && !this.life.ready ? this.freshest() : null; if (!lead) this.goal = 'Food'; return lead; }
  protected override freshest() {
    this.goal = this.life.stage === RUNS ? 'Flexicalymene' : 'Food';
    const y = this.player.position.y, S = this.life.stage; if (S === FURROW) { const out = this.burrows.list.filter((b) => b.state === 'out').map((b) => ({ x: b.wx, y, z: b.wz })), g = this.herd.grown.body.position; return closest(this.player.position, out.filter((q) => Math.hypot(q.x - g.x, q.z - g.z) < 60)) ?? (this.goal = 'Grown Isotelus', g); }
    return S === RUNS ? closest(this.player.position, this.sea.community.small.bugs.filter((b) => b.act < 0.3 && !b.pinned).map((b) => ({ x: b.x, y, z: b.z }))) : this.forage();
  }

  begin(first = false): void {
    const { player, life, sea } = this; life.restart(); this.meal = null; this.taker = null; this.settled = this.unseen = 0; this.emerge = this.bites = this.beaten = 0; player.rolled = 0; sea.community.storm.end();
    let x = 0, z = 0, yaw = 0.5; const L = life.length, clear = (r: number) => !sea.rocks.some((o) => Math.hypot(o.x - x, o.z - z) < o.wide + r);
    if (!first) for (let k = 0; k < 60; k++) { const a = Math.random() * 6.28, r = 40 + Math.random() * 600; x = player.position.x + Math.cos(a) * r; z = player.position.z + Math.sin(a) * r; yaw = Math.random() * 6.28; if (Math.hypot(x, z) < EDGE * 0.7 && clear(L + 8)) break; }
    player.size = L / ISOTELUS_LENGTH; sea.terrain.follow(x, z); player.place(x, z, yaw); player.group.visible = true; sea.clear(player); sea.controls.reset(player.yaw);
    this.burrows.offer({ x, z, length: L }, player.yaw - LEAN); this.face(); player.place(x, z, yaw = player.yaw); this.hangers.forEach((h, i) => { this.hang(h, yaw + 1 + i * 2.6, 7 + i * 3); h.mind.sated = 12 + i * 10; }); for (const s of this.scorpions) this.post(s, SCORPION[life.stage], yaw + Math.PI * (0.8 + Math.random() * 0.4), 6.5 * SCORPION[life.stage]);
    this.herd.settle(this.herd.grown, x, z, yaw + 0.8, 60 + L * 2, 37); this.cut = null; this.closeCard();
  }

  /** Puts a Treptoceras down `far` of its own lengths away. */
  private hang(h: IsotelusLife['hangers'][number], way: number, far: number): void { const p = this.player.position, L = HANGER[this.life.stage]; h.mind.begin(p.x + Math.sin(way) * L * far, p.z + Math.cos(way) * L * far, L); h.escaped = h.mind.foiled + h.mind.missed; }

  update(dt: number): void {
    this.sea.controls.sticky = this.life.alive;
    const { player, life, sea, burrows } = this, { controls, hud, journal, community } = sea, storm = community.storm, alive = life.alive, playing = controls.enabled, L = life.length; this.time += dt; this.step = dt;
    const want = alive ? controls.read() : { x: 0, z: 0, run: false, swim: false, dig: false }, curl = want.swim && alive, trying = alive && controls.holding('KeyF', 'moult'); want.swim = false;
    // Only the key or the button hurries. A stick pushed to its edge is a walk, or the button would change nothing.
    want.run = controls.dash; if (want.run && !curl && controls.holding('', 'dash') && Math.hypot(want.x, want.z) < 0.05) { want.x = Math.sin(this.player.yaw); want.z = Math.cos(this.player.yaw); }
    const still = life.ready && trying && !curl; if (curl || still) { want.x = want.z = 0; want.dig = false; } else if (this.meal) { want.x *= 0.15; want.z *= 0.15; want.dig = false; }
    player.rolled = damp(player.rolled, curl ? 1 : 0, curl ? 8 : 5, dt); if (player.rolled > 0.12) want.x = want.z = 0; document.body.classList.toggle('curled', curl && playing); const rolled = player.rolled > 0.7;

    // Growing, softness and wounds.
    if (playing) life.update(dt); const old = player.size, scarred = life.scar > 0; if (life.moult(dt, still)) this.moulted(old, scarred);
    player.size = life.length / ISOTELUS_LENGTH; player.soft.value = life.soft; player.scar.value = damp(player.scar.value, life.scar, 6, dt); player.tremble = life.moulting;
    player.pace = (1 - 0.35 * life.soft) * (1 - 0.18 * life.wound) * (life.grace > 0 && life.wound > 0 ? 1.45 : 1);
    if (this.emerge > 0) { this.emerge -= dt; const v = L * 0.75; player.velocity.x = Math.sin(player.yaw) * v; player.velocity.z = Math.cos(player.yaw) * v; want.x = want.z = 0; }

    // The surge drags whatever is not dug in, or in the lee of something solid.
    this.listen(); const T = life.legacy ? null : this.epilogue?.game; if (T instanceof Tracking && storm.phase === 'calm') storm.wait = Math.max(storm.wait, 20); /* its last chapter brings surges of its own */ storm.update(dt, playing && alive); if (T instanceof Tracking) { const k = clamp(T.flow / 26), near = k + (T.phase === 'warning' ? 0.25 : 0); storm.dark = Math.max(storm.dark, damp(storm.dark, near * 0.45, 3, dt)); storm.murk = Math.max(storm.murk, damp(storm.murk, k * 0.42, 3, dt)); storm.lean = Math.max(storm.lean, k); storm.roar = Math.max(storm.roar, near * 0.8); if (k > 0.05) storm.angle = T.way + Math.PI; } const lee = sea.rocks.some((o) => o.h > L * 0.21 && Math.abs(o.x - player.position.x) < 60 && Math.abs(o.z - player.position.z) < 60 && Math.hypot(o.x - player.position.x, o.z - player.position.z) < o.wide + L * 0.6 + 2);
    const held = player.digging > 0.5 || (sea.terrain.depth(player.position.x, player.position.z) > this.deep * 0.5 && Math.hypot(want.x, want.z) < 0.05) ? 1 : lee ? 0.75 : rolled ? -0.25 : 0, drag = storm.push * (1 - held);
    const push = Math.hypot(want.x, want.z);
    if (alive) {
      if (drag > 0.02) { const v = this.walk * 0.95 * drag; player.position.x += storm.x * v * dt; player.position.z += storm.z * v * dt; }
      const others = push > 0.05 ? [...this.scorpions.map((s) => s.body.lumps()), ...(this.herd.grown.body.position.distanceTo(player.position) < L + 45 ? [this.herd.grown.body.lumps()] : [])] : []; player.update(dt, want, sea.near, true, { sponges: sea.solids, others, press: true, low: community.low });
      if (drag > 0.02) { const k = 1 - Math.exp(-3 * dt); player.position.y += Math.abs(Math.sin(this.time * 6)) * 0.08 * L * drag * k * 5; }
      this.beaten = playing && !sea.calm && drag > 0.4 ? this.beaten + dt : Math.max(0, this.beaten - dt * 0.4);
      if (this.beaten > 5.5) { this.beaten = 0; if (life.batter()) { this.hit(); sea.sound.cue('crack'); hud.tip(`The surge threw you against the shells. Hold ${key('E', 'Plough')} to dig in.`, 5); } }
    } else this.carried(dt);

    // Food: follow a burrow to its end.
    const speed = Math.hypot(player.velocity.x, player.velocity.z), me = { x: player.position.x, z: player.position.z, yaw: player.yaw, length: L, digging: playing && player.digging > 0.5, speed }, low = alive && player.rolled < 0.3;
    const pins = life.stage >= DIGS && push < 0.05, { out, chase } = burrows.update(dt, pins ? { ...me, digging: false } : me, this.meal, this.eye); this.fled = chase ? 0 : this.fled + dt; if (life.stage !== this.size) { this.size = life.stage; this.untried = life.stage >= FURROW && life.stage <= RUNS; this.vain = 0; }
    if (out) { journal.learn('oenonites', 1); if (this.once('worm')) hud.tip('The burrow ends here, so the worm has to come out. Your legs hold on to it while you eat.', 5); }
    // A grown one that ploughs turns up worms. A bigger player digs straight down on one instead of chasing it.
    if (life.stage === FURROW) { const N = this.herd.grown.need; N.full = Math.min(N.full, 0.45); N.fresh = Math.max(N.fresh, 0.5); if (this.herd.grown.ploughing && Math.hypot(this.herd.grown.body.position.x - me.x, this.herd.grown.body.position.z - me.z) < 75) this.herd.grown.turned += dt * 0.5; /* and turns up a worm every 4 seconds instead of 6 while it is followed */ } // while the player lives off its furrow, it keeps ploughing
    const plough = this.herd.grown.body.position; if (this.herd.update(dt, { x: me.x, z: me.z, height: 0, length: L, speed }, this.eye, false) && playing && life.stage >= FURROW) { const w = this.herd.grown.body.yaw; burrows.bare({ x: plough.x - Math.sin(w) * 25, z: plough.z - Math.cos(w) * 25, length: L * 0.3 }, 1); } // in the furrow behind it, not under its shell
    this.pinned = null; if (pins && me.digging && low && !this.meal) { const w = burrows.comb(dt, me.x + Math.sin(me.yaw) * L * 0.2, me.z + Math.cos(me.yaw) * L * 0.2, L * 0.28); if (w) { this.cut = this.pinned = w; journal.learn('oenonites', 1); sea.sound.step(1.4, 0.3); if (this.once('cut')) hud.tip('You cut the worm off, and your legs hold on to it while you eat. It counts double.', 4); } }
    this.vain = pins && me.digging && low && !this.meal ? this.vain + dt : 0;
    this.run(dt, me, low, speed);
    if (!this.meal && low && !still) { this.meal = out ?? this.pinned ?? burrows.within(me.x + Math.sin(me.yaw) * L * 0.2, me.z + Math.cos(me.yaw) * L * 0.2, L * 0.36 + 0.4); this.bites = 0; if (this.meal) journal.learn('oenonites', 1); }
    if (this.meal) { const m = this.meal; if (!low || Math.hypot(m.wx - me.x, m.wz - me.z) > L * 0.75 + 2) this.meal = null; else { const hold = L * (0.2 + 0.2 * m.left); m.wx = damp(m.wx, me.x + Math.sin(me.yaw) * hold, 5, dt); m.wz = damp(m.wz, me.z + Math.cos(me.yaw) * hold, 5, dt); /* drawn in under the head */ m.left -= dt / 1.8; if (1 - m.left > this.bites * 0.34) { this.bites++; sea.sound.cue('eat'); } if (m.left <= 0) { burrows.eaten(m); this.meal = null; const furrow = life.stage === FURROW && Math.hypot(plough.x - me.x, plough.z - me.z) < 75; if (furrow || (life.stage === DIGS && this.cut === m)) this.tried(); this.fed('oenonites', this.cut === m ? 2 : 1); this.cut = null; } } }
    player.feeding = damp(player.feeding, this.meal || (this.gulp -= dt) > 0 ? 1 : 0, 8, dt);

    // Hiding: in a dent in the mud, close against something solid, or in the murk of a storm.
    // What counts is how long it has dug on one spot, not how deep one point of the mud is: a small one could lie there with the key held and never be hidden.
    const lies = low && speed < 0.12 * this.walk; this.settled = !lies ? 0 : player.digging > 0.5 ? Math.min(SETTLE, this.settled + dt) : this.settled; const dug = lies && (this.settled >= SETTLE || (player.digging < 0.5 && sea.terrain.depth(me.x, me.z) > this.deep * 0.28)), beside = low && lee && speed < this.walk * 0.4, murky = alive && storm.murk > 0.3, led = low && life.stage >= FURROW && L < 20 && Math.hypot(plough.x - me.x, plough.z - me.z) < 18 + L * 0.6;
    this.unseen = dug || beside || murky || led ? 0.8 : this.unseen - dt; this.hidden = alive && this.unseen > 0;
    if (this.hidden && playing && life.hunted && !murky && !this.vain && this.once('hidden')) hud.tip(led && !dug && !beside ? 'Hidden beside the grown one, as long as you stay close to it.' : beside ? 'Hidden, as long as you stay close and move slowly.' : 'Hidden in the mud, as long as you keep still.', 4);

    const threat = this.hunted(dt, me, speed, rolled, playing);
    for (const s of this.sheds) if ((s.userData.age += dt) > 240) { this.root.remove(s); this.sheds.splice(this.sheds.indexOf(s), 1); break; }
    if (life.soft === 0 && life.stage > 0 && this.once('hard' + life.stage)) { if (this.time > 5) hud.tip('Your new shell has hardened.', 4); journal.learn(this.id, 3); if (life.adult && this.finish === 0) this.finish = 2.5; }
    if (this.finish > 0 && (this.finish -= dt) <= 0) { this.finish = -1; this.grown(`<p>You are 37 cm long, as long as a famous whole <i>Isotelus</i> found in Ohio. You had ${life.eaten} meals and were eaten ${life.deaths === 1 ? 'once' : `${life.deaths} times`} on the way.</p><p>With a hard shell this thick, the hunters leave you alone now. Nothing on the sea floor here is wider than you.</p>`, 'Keep exploring'); }
    this.show(threat.level, threat.angle);
  }
  /** Running over a small trilobite before it has rolled up. */
  private run(dt: number, me: { x: number; z: number; yaw: number; length: number }, low: boolean, speed: number): void {
    const { life, sea } = this, L = me.length, small = sea.community.small; if (life.stage < RUNS || !low || this.meal || this.player.digging > 0.5 || this.gulp > 0 || speed < this.walk * 1.15) return;
    const x = me.x + Math.sin(me.yaw) * L * 0.3, z = me.z + Math.cos(me.yaw) * L * 0.3, b = small.bugs.find((b) => !b.pinned && b.act < SHUT && Math.hypot(b.x - x, b.z - z) < L * 0.24 + b.length * 0.4); if (!b) return;
    small.take(b, { ...me, speed, digging: false }); this.gulp = 0.9; sea.sound.cue('eat'); sea.silt.puff(x, sea.terrain.height(x, z) + 0.3, z, 0.7); if (life.stage === RUNS) { if (this.untried) sea.hud.tip('Caught before it could roll up. That counted double.', 4); this.tried(); } this.fed('flexicalymene', 2);
  }
  private tried(): void { this.untried = false; this.lesson.used(); }
  /** How deep this animal can dig itself in, in cm. */
  private get deep(): number { return Math.min(3.4, 0.3 + 0.75 * this.player.size); }

  /** Runs the hunters. Returns how close the nearest one is to a catch, and where it is. */
  private hunted(dt: number, me: { x: number; z: number; yaw: number; length: number; digging: boolean }, speed: number, rolled: boolean, playing: boolean): { level: number; angle: number } {
    const { life, player, sea } = this, { hud, journal, community } = sea, alive = life.alive, L = life.length, wanted = playing && !sea.calm && life.hunted && life.grace <= 0 && sea.community.storm.push < 0.4, out = { level: 0, angle: 0 }, near: Local[] = [];
    const warn = (level: number, x: number, z: number) => { if (level > out.level) { out.level = level; out.angle = Math.atan2(x - me.x, z - me.z); } }, shape = alive ? [player.lumps()] : []; this.peril = '';
    for (const s of this.scorpions) {
      // In a rush it is a little slower than an Isotelus that hurries away in time, whatever their sizes.
      const b = s.body, len = SCORPION[life.stage], q: Quarry = { x: me.x, z: me.z, altitude: 0, length: L, speed, digging: me.digging, hidden: this.hidden, soft: life.soft > 0.15, wanted }, { before, mood, d, strike } = this.stalk(dt, s, len, q, this.walk * 1.8 * 0.92, shape);
      near.push({ id: 'megalograptus', x: b.position.x, y: b.position.y, z: b.position.z, length: len * 0.5 });
      if (playing && d < len * 1.6 + 14 && this.onScreen(b.position)) { journal.learn('megalograptus', 1); if (this.once('scorpion')) hud.tip(`<i>Megalograptus</i>, a sea scorpion. ${sea.calm ? 'In a calm sea it leaves you alone. Go and have a look.' : life.hunted ? 'It eats young <i>Isotelus</i>. Keep your distance.' : 'You are too big for it now, while your shell is hard.'}`, 6); }
      if (before !== mood) {
        if (mood === 'notice') { sea.sound.cue('danger'); journal.learn('megalograptus', 1); hud.tip(`<i>Megalograptus</i> has noticed you. Hurry away, or hold ${key('E', 'Plough')} on the spot and lie still.`, 1.6); }
        if (mood === 'chase') journal.learn('megalograptus', 2);
        if (before === 'chase' && (mood === 'search' || mood === 'rest')) { hud.tip(mood === 'search' ? 'It has lost you. Stay out of sight.' : 'It has run out of breath. Move on while you can.', 4); if (s.mind.escaped >= 2) journal.learn('megalograptus', 3); }
      }
      if (strike && !this.hidden && wanted) {
        // A hard shell that is shut keeps its spines out, as it does for the others that roll up. A soft one does not.
        if (rolled && life.soft <= 0.15) { s.mind.feed(1.6); s.hunger.turn(); const a = Math.atan2(me.x - b.position.x, me.z - b.position.z); player.velocity.x += Math.sin(a) * this.walk; player.velocity.z += Math.cos(a) * this.walk; sea.sound.cue('crack'); journal.learn('megalograptus', 2); hud.tip('Its spines slid off your shell. It is giving up, so stay rolled up until it turns away.', 5); } else this.struck(s);
      }
      if (mood === 'chase') this.peril = `<i>Megalograptus</i> is after you! Hold ${key('Shift', 'Hurry')} and get away, or ${life.soft > 0.15 ? `stop and hold ${key('E', 'Plough')} to dig in. Your shell is too soft to roll up.` : `hold ${key('Space', 'Roll up')}: its spines slide off a hard shell.`}`; else if (mood === 'search' && d < len * 2.5 + L) this.peril ||= 'It is feeling about for you. Keep still.';
      warn(mood === 'chase' ? 1 : mood === 'notice' ? 0.75 : mood === 'search' ? 0.35 : 0, b.position.x, b.position.z);
    }
    this.hangers.forEach((h, i) => {
      const m = h.mind, was = m.mood, d = Math.hypot(m.x - me.x, m.z - me.z), len = HANGER[life.stage];
      if (alive && (d > len * 7.5 + 30 || (m.length !== len && d > len * 3.5 && m.mood === 'drift'))) this.hang(h, (speed > 1 ? me.yaw : Math.random() * 6.28) + (Math.random() - 0.5) * 1.4, 5 + Math.random() * 1.5);
      const { grab, own } = this.angle(dt, m, { x: me.x, z: me.z, length: L, walk: this.walk, hidden: this.hidden, rolled, wanted, visit: sea.calm ? 1.8 : 2.4 }, (x, z) => this.above(x, z, m.length)), mood = m.mood, before = own ? mood : was; // what it does to others is no news
      h.phase += dt * (mood === 'grope' ? 5 : 1.6); const floor = sea.terrain.height(m.x, m.z);
      const y = this.drawn(this.flock, i, m, floor + m.h, h.phase, mood === 'grope' ? 1.6 : 1); near.push({ id: 'treptoceras', x: m.x, y: y - m.length * 0.4, z: m.z, length: m.length * 0.6 });
      if (playing && d < len * 2.6 + 12 && this.onScreen(this.probe.set(m.x, y - m.length * 0.3, m.z))) { journal.learn('treptoceras', 1); if (this.once('hanger')) hud.tip(`<i>Treptoceras</i>, a relative of squid in a long, straight shell. ${sea.calm ? 'In a calm sea it leaves you alone.' : life.hunted ? 'It drops on small animals from above. Do not stay under it.' : 'You are too big for it now, while your shell is hard.'}`, 6); }
      if (before !== mood) {
        if (mood === 'notice') { sea.sound.cue('danger'); journal.learn('treptoceras', 1); hud.tip(`<i>Treptoceras</i> is right above you. Walk away, or hold ${key('Space', 'Roll up')} to roll up.`, 1.6); }
        if (mood === 'grope') { sea.silt.puff(m.x, floor + 0.3, m.z, 0.9); if (playing && d < len * 2) sea.sound.step(1.6, 0.35); }
        const got = m.foiled + m.missed; if (got !== h.escaped) { h.escaped = got; if (playing && alive && wanted) { journal.learn('treptoceras', 2); if (d < len) hud.tip(rolled ? 'It found no way into your shell and let go.' : 'It missed you.', 4); if (rolled || ++this.rollers >= 2) journal.learn('treptoceras', 3); } }
      }
      if (own && was !== mood && mood === 'grope') sea.silt.puff(m.x, floor + 0.3, m.z, 0.9);
      if (!own && wanted && (mood === 'notice' || mood === 'drop')) this.peril = `<i>Treptoceras</i> is above you! Hold ${key('Space', 'Roll up')}, or walk out from under it.`; else if (!own && mood === 'grope' && rolled && d < len * 0.4 + L) this.peril = 'It is looking for a way in. Stay rolled up until it lets go.';
      if (grab && alive && wanted) this.grabbed(h);
      if (!own) warn(mood === 'drop' || mood === 'grope' && d < len * 0.4 ? 1 : mood === 'notice' ? 0.75 : 0, m.x, m.z);
    });
    { const g = this.herd.grown, q = g.body.position; if (g.body.group.visible) { near.push({ id: 'isotelus', x: q.x, y: q.y, z: q.z, length: g.length * 0.5 }); if (playing && q.distanceTo(player.position) < 60 + L * 2 && this.onScreen(q) && L < 30 && this.once('elder')) hud.tip('A grown <i>Isotelus</i>, 37 cm long. One day you will be that big.', 5); } }
    community.near = near; const small = community.small; small.puff = sea.silt.puff; small.update(dt, { x: me.x, z: me.z, yaw: me.yaw, length: L, speed, digging: me.digging, stealth: life.stage >= RUNS ? 0.5 : 0 }, near.filter((n) => n.id === 'megalograptus'), alive, (x, y, z) => playing && this.onScreen(this.probe.set(x, y, z))); if (playing) this.met(small.news);
    if (sea.calm && playing) this.linger(dt, near, me.x, me.z);
    return out;
  }
  protected weather(p: Phase): void {
    const { hud } = this.sea;
    if (p === 'warning') { this.sea.sound.cue('danger'); hud.tip(`The light is going and the sea lilies are leaning over. A storm is coming. Hold ${key('E', 'Plough')} to dig in, or get close behind something solid.`, 9); }
    if (p === 'surge') hud.tip(`The surge! ${this.sea.calm ? 'It cannot hurt you in a calm sea, but it can carry you off.' : `Hold ${key('E', 'Plough')} until it passes.`}`, 6);
    if (p === 'clearing') { this.burrows.bare({ x: this.player.position.x, z: this.player.position.z, length: this.life.length }, 5); hud.tip('The water is clearing. The storm has washed worms out of the mud. Feed before the hunters come back.', 8); }
  }

  private fed(what: 'oenonites' | 'flexicalymene', worth: number): void {
    const { life } = this, { journal, hud, sound } = this.sea; if (life.soft > 0 && this.once('buildup')) hud.tip(BUILDUP, 6); else if (life.wound > 0.2 && this.once('mend')) hud.tip(MEND, 5); life.eat(worth); journal.learn(what, 1); if (what === 'oenonites') journal.learn('oenonites', 2); journal.learn(this.id, 2); if (life.eaten >= 5) journal.learn('oenonites', 3);
    if (life.ready) { sound.cue('find'); hud.tip(`You have outgrown your shell. ${this.sea.calm ? 'Hold' : 'Stop close beside something solid, then hold'} ${key('F', 'Moult')} to shed it.`, 9); } this.onSave();
  }
  private moulted(size: number, scarred: boolean): void {
    const { player, life, sea } = this; player.size = size; sea.sound.cue('crack'); const s = player.shed(this.husk); s.userData.age = 0; this.root.add(s); this.sheds.push(s); this.emerge = 1.3;
    // The grown one that it can follow from now on should not be a long, empty walk away. It is only moved while nobody sees it.
    const g = this.herd.grown, q = g.body.position; if (life.stage === FURROW && q.distanceTo(player.position) > 75 && !this.onScreen(q)) this.herd.settle(g, player.position.x, player.position.z, sea.controls.yaw + (Math.random() - 0.5) * 1.6, 60);
    const shell = sea.community.shells.some((q) => Math.hypot(q.x - player.position.x, q.z - player.position.z) < 30 + life.length);
    sea.hud.toast(`<b>Moulted</b> You are now ${life.now.length} cm long.${scarred ? life.scar > 0 ? ' The bite in your shell is smaller now.' : ' The bite in your shell has grown back.' : ''}`);
    sea.hud.tip(shell ? 'You moulted beside an empty nautiloid shell. Real ones may have done the same, for shelter. Your new shell is soft, so stay close to it.' : `Your new shell is soft. ${sea.calm ? 'It will harden in a while.' : 'One bite would kill you. Stay low and plough for worms: every meal hardens it sooner.'}`, 8); this.onSave();
  }

  /** Bitten by the sea scorpion. */
  private struck(s: IsotelusLife['scorpions'][number]): void {
    const { life, sea } = this, soft = life.soft > 0.15, result = life.bite(); if (result === 'safe') return;
    sea.sound.cue('crack'); sea.journal.learn('megalograptus', 2); this.meal = null; s.mind.feed(result === 'hurt' ? 5.5 : 14); this.hit();
    if (result === 'hurt') { this.fling(s.body.position.x, s.body.position.z); sea.hud.tip(`Its spines tore a piece out of your shell. Another bite before you heal would kill you. Get away, or hold ${key('Space', 'Roll up')} next time.`, 8); }
    else { this.taker = { body: s.body }; this.over('Eaten by Megalograptus', `<p>${soft ? 'Your new shell was still soft, and rolling up is no use without a hard one.' : 'Two bites were too many.'}</p><p>Droppings found with a close relative of this sea scorpion hold broken pieces of <i>Isotelus</i>, and of its own kind.</p>${this.fossilDung}`); }
    this.onSave();
  }
  /** Seized from above. */
  private grabbed(h: IsotelusLife['hangers'][number]): void {
    const { life, sea } = this, soft = life.soft > 0.15, result = life.bite(); if (result === 'safe') return;
    sea.sound.cue('crack'); sea.journal.learn('treptoceras', 2); this.meal = null; h.mind.leave(result === 'dead'); this.hit();
    if (result === 'hurt') { this.fling(h.mind.x, h.mind.z); sea.hud.tip(`Its beak cracked the edge of your shell. Next time, hold ${key('Space', 'Roll up')} before it lands.`, 8); }
    else { this.taker = { mind: h.mind }; this.over('Eaten by Treptoceras', `<p>${soft ? 'Your new shell was still soft.' : 'Two bites were too many.'}</p><p>Models of straight nautiloids in water hung head down and moved well up and down, but badly sideways. That fits an animal that drops on its food. What <i>Treptoceras</i> really ate is not known.</p><p class="proof"><b class="inferred">Inferred</b><a href="https://doi.org/10.7717/peerj.11797" target="_blank" rel="noopener">Peterman and Ritterbush, 2021</a></p>`); }
    this.onSave();
  }
  private fling(x: number, z: number): void { const p = this.player, a = Math.atan2(p.position.x - x, p.position.z - z), v = this.walk * 2.4; p.velocity.x += Math.sin(a) * v; p.velocity.z += Math.cos(a) * v; }
  private over(title: string, html: string): void { this.after(() => { if (!this.life.alive) this.card(title, html, this.life.stage ? 'Start again from your last moult' : 'Start again'); }, 2.4); }

  /** The end: held at the mouth of whatever caught it. */
  private carried(dt: number): void {
    const p = this.player, t = this.taker, k = 1 - Math.exp(-6 * dt); if (!t) return; let y = NaN;
    if (t.body) { const b = t.body, r = b.size * 5.4; this.probe.set(b.position.x + Math.sin(b.yaw) * r, b.position.y, b.position.z + Math.cos(b.yaw) * r); } else { const m = t.mind!; y = this.sea.terrain.height(m.x, m.z) + m.h + m.length * ARMS * 0.5; this.probe.set(m.x, y, m.z); }
    const from = p.position.y; p.velocity.set(0, 0, 0); p.update(dt, { x: 0, z: 0, run: false, swim: false, dig: false }, () => {}); p.position.x = lerp(p.position.x, this.probe.x, k); p.position.z = lerp(p.position.z, this.probe.z, k); if (!Number.isNaN(y)) p.position.y = lerp(from, y, k); p.tremble = 0;
  }
  leave(): void { super.leave(); this.sea.controls.sticky = false; document.body.classList.remove('curled'); }

  /** The worm that lies closest on the mud, if one is near. */
  private get bared(): boolean { const p = this.player.position, r = 14 + this.life.length * 3; return this.burrows.list.some((b) => b.state === 'out' && Math.hypot(b.wx - p.x, b.wz - p.z) < r); }
  /** What goes wrong just now, or what comes next, while the way to feed at this size has not worked yet. */
  private advice(): string {
    const { life, player, sea } = this, E = key('E', 'Plough'), digs = player.digging > 0.5, p = player.position; if (this.meal) return '';
    if (life.stage === 0) { if (life.eaten > 0) return ''; return this.bared ? 'The worm is out on the mud. Walk onto it, and your legs will hold it.' : this.fled < 1.5 ? `The worm is fleeing. Keep holding ${E} and follow the line to its end.` : `A raised line in the mud is a worm burrow. Go to the amber specks, hold ${E} and follow the line.`; }
    if (!this.untried || life.soft > 0) return '';
    if (life.stage === FURROW && this.herd.grown.body.position.distanceTo(p) < 75) return this.bared ? 'There is a worm in the furrow. Walk onto it before it digs itself in again.' : 'Stay close to the grown one. Its furrow will turn up a worm any moment.';
    if (life.stage === DIGS) { if (digs && this.fled < 0.5) return `The worm flees while you walk. Stop right on the amber specks, then hold ${E}.`; if (this.vain > 1.3) return `There is no worm right under you. Step onto the amber specks and hold ${E} there.`; }
    if (life.stage === RUNS) { const L = life.length, b = sea.community.small.bugs.find((b) => !b.pinned && Math.hypot(b.x - p.x, b.z - p.z) < L * 0.9 + b.length); if (b) return b.act > 0.3 ? 'This one has rolled up, and is no use to you now. Look for another.' : digs ? `Let go of ${E}, and run over it with ${key('Shift', 'Hurry')}.` : `Now! Hold ${key('Shift', 'Hurry')} and run right over it.`; }
    return '';
  }
  /** The short form of what is new, for as long as it takes. */
  private reminder(): string {
    if (!this.untried || this.life.soft > 0 || this.meal) return ''; const S = this.life.stage;
    return S === FURROW ? 'Follow the arrow to the grown <i>Isotelus</i>, and pick up the worms that it turns up.' : S === DIGS ? `Stand still on the amber specks and hold ${key('E', 'Plough')} to dig straight down on the worm.` : `Follow the arrow to a <i>Flexicalymene</i>. Hold ${key('Shift', 'Hurry')} and run over it before it rolls up.`;
  }

  private show(threat: number, angle: number): void {
    const { life, player, sea } = this, { hud, controls } = sea, storm = sea.community.storm;
    hud.text('stage', `${life.now.name}, ${life.length < 10 ? life.length.toFixed(1) : Math.round(life.length)} cm`); hud.bar('growth', life.moulting > 0 ? life.moulting : life.full); hud.flag('growbar', 'ready', life.ready);
    hud.text('state', life.moulting > 0 ? 'Shedding your shell' : player.rolled > 0.6 ? 'Rolled up' : life.soft > 0 ? `${this.hidden ? 'Hidden, soft' : 'Soft'} shell: ${Math.ceil(life.soft * life.softTime)} s` : life.wound > 0 ? `${this.hidden ? 'Hidden, wounded' : 'Wounded'}: ${Math.ceil(life.wound * life.woundTime)} s` : storm.push > 0.3 ? player.digging > 0.5 ? this.hidden ? 'Dug in and hidden' : 'Dug in' : 'Dragged by the surge' : this.hidden ? 'Hidden' : life.ready ? 'Ready to moult' : player.digging > 0.5 ? 'Ploughing' : life.adult ? life.task : `Food ${life.food} of ${life.now.food}`);
    hud.flag('state', 'bad', !this.hidden && (life.soft > 0 || life.wound > 0)); hud.flag('state', 'good', this.hidden || player.rolled > 0.6); hud.flag('moult', 'show', life.ready); this.compass(angle, life.alive ? threat : 0);
    if (!controls.enabled) return;
    if (threat > 0 && this.peril) hud.tip(this.peril);
    else if (life.ready) hud.tip(`${sea.calm ? 'Hold' : 'Stop close beside something solid, then hold'} ${key('F', 'Moult')} to shed your shell.`);
    else if (threat === 0) hud.tip(this.advice() || this.lesson.update(this.step, life.stage, life.soft > 0) || this.reminder()); hud.update(this.step);
  }
}
