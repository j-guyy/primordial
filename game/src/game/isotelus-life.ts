import * as THREE from 'three/webgpu';
import { isotelus, ISOTELUS_LENGTH } from '../creature/isotelus.ts';
import { megalograptus, SeaScorpion } from '../creature/megalograptus.ts';
import { ARMS, treptocerasFlock } from '../creature/treptoceras.ts';
import { Walker, type Input } from '../creature/walker.ts';
import { clamp, damp, lerp } from '../core/noise.ts';
import type { Flock } from '../creature/kit.ts';
import { Burrows, type Burrow } from '../world/burrows.ts';
import type { Local } from '../world/community.ts';
import type { Neighbours } from '../world/ohio.ts';
import type { News } from '../world/residents.ts';
import type { Phase } from '../world/storm.ts';
import { Chapter, key, type Sea } from './chapter.ts';
import { Hangman } from './hangman.ts';
import { Hunter, type Prey } from './hunter.ts';
import { Life, SOFT_TIME, WOUND_TIME, type Saved, ISOTELUS_STAGES } from './life.ts';

const EDGE = 1450;
/** How long the hunters are that come after each size of Isotelus, in cm. Whether young ones hunted young ones is a guess. */
const SCORPION = [18, 28, 38, 46, 50], HANGER = [16, 26, 36, 43, 46];

/** One life as Isotelus on the sea floor of Ohio, from 4 cm to 37 cm. */
export class IsotelusLife extends Chapter<Neighbours> {
  readonly id = 'isotelus'; readonly buttons = { swim: 'Roll up', dig: 'Plough', action: 'Moult', dash: 'Hurry' }; readonly keys = 'Shift hurry, E plough, Space roll up, F moult';
  readonly player: Walker; readonly life: Life; readonly burrows: Burrows; readonly sheds: THREE.Group[] = [];
  readonly scorpions: { body: SeaScorpion; mind: Hunter; order: Input; steps: number }[] = []; readonly hangers: { mind: Hangman; phase: number; act: number; escaped: number; tilt: number; yaw: number }[] = []; private flock: Flock;
  private meal: Burrow | null = null; private bites = 0; private time = 0; private unseen = 0; private hidden = false; private emerge = 0; private finish = 0; private watched = 0; private beaten = 0; private followed = 0; private step = 0;
  private taker: { body?: SeaScorpion; mind?: Hangman } | null = null; private probe = new THREE.Vector3(); private rollers = 0;
  private husk = new THREE.MeshPhysicalNodeMaterial({ color: 0xc2a878, roughness: 0.6, transparent: true, opacity: 0.62, side: THREE.DoubleSide });

  constructor(sea: Sea<Neighbours>, saved: Partial<Saved> | null) {
    super(sea); const { terrain, silt, rocks, texture, community } = sea; this.life = new Life(saved, ISOTELUS_STAGES);
    this.player = new Walker(isotelus, community.ground, silt.puff, texture); this.root.add(this.player.group);
    this.burrows = new Burrows(terrain, rocks, 16, EDGE - 60, texture, texture > 256 ? 1 : 0.6); this.root.add(this.burrows.group);
    const body = new SeaScorpion(terrain, silt.puff, texture); body.nimble = 0.6; this.root.add(body.group); this.scorpions.push({ body, mind: new Hunter(), order: { x: 0, z: 0, run: false, swim: false, dig: false }, steps: 0 });
    for (let i = 0; i < 2; i++) this.hangers.push({ mind: new Hangman(), phase: i * 3, act: 0, escaped: 0, tilt: 0, yaw: i * 2 }); this.flock = treptocerasFlock(2, texture > 256 ? 1 : 0.6); this.root.add(this.flock.mesh);
    community.storm.onPhase = (p) => this.weather(p); this.begin(true);
  }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow(p.size, 0.8), steps: p.steps, weight: Math.min(1.5, Math.sqrt(p.size)), digging: p.digging, swimming: 0 }; }
  /** How fast it walks at this size, in cm/s, unhurt and with a hard shell. */
  private get walk(): number { return isotelus.walk * Math.pow(this.player.size, 0.35); }

  begin(first = false): void {
    const { player, life, sea } = this; life.restart(); this.meal = null; this.taker = null; this.emerge = this.bites = this.beaten = 0; player.rolled = 0; sea.community.storm.end();
    let x = 0, z = 0, yaw = 0.5; const L = life.length, clear = (r: number) => !sea.rocks.some((o) => Math.hypot(o.x - x, o.z - z) < o.wide + r);
    if (!first) for (let k = 0; k < 60; k++) { const a = Math.random() * 6.28, r = 40 + Math.random() * 600; x = player.position.x + Math.cos(a) * r; z = player.position.z + Math.sin(a) * r; yaw = Math.random() * 6.28; if (Math.hypot(x, z) < EDGE * 0.7 && clear(L + 8)) break; }
    player.size = L / ISOTELUS_LENGTH; sea.terrain.follow(x, z); player.place(x, z, yaw); player.group.visible = true; sea.clear(player); sea.controls.reset(player.yaw);
    this.burrows.offer({ x, z, length: L }, yaw); this.hangers.forEach((h, i) => { this.hang(h, yaw + 1 + i * 2.6, 7 + i * 3); h.mind.sated = 12 + i * 10; }); for (const s of this.scorpions) this.post(s, yaw + Math.PI * (0.8 + Math.random() * 0.4), 6.5 * SCORPION[life.stage]);
    this.closeCard();
  }

  private post(s: IsotelusLife['scorpions'][number], way: number, r: number): void {
    const p = this.player.position, b = s.body, k = SCORPION[this.life.stage] / 13; b.size = k;
    for (let i = 0; i < 20; i++) { const a = way + i * 0.31, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, d = Math.max(1, Math.hypot(x, z) / EDGE); b.place(x / d, z / d, a + Math.PI * 0.7); if (this.sea.clear(b)) break; }
    s.mind.edge = EDGE / k; s.mind.begin(b.position.x / k, b.position.z / k);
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
    storm.update(dt, playing && alive); const lee = sea.rocks.some((o) => o.h > L * 0.21 && Math.abs(o.x - player.position.x) < 60 && Math.abs(o.z - player.position.z) < 60 && Math.hypot(o.x - player.position.x, o.z - player.position.z) < o.wide + L * 0.6 + 2);
    const held = player.digging > 0.5 || (sea.terrain.depth(player.position.x, player.position.z) > this.deep * 0.5 && Math.hypot(want.x, want.z) < 0.05) ? 1 : lee ? 0.75 : rolled ? -0.25 : 0, drag = storm.push * (1 - held);
    const push = Math.hypot(want.x, want.z);
    if (alive) {
      if (drag > 0.02) { const v = this.walk * 0.95 * drag; player.position.x += storm.x * v * dt; player.position.z += storm.z * v * dt; }
      const others = push > 0.05 ? this.scorpions.map((s) => s.body.lumps()) : []; player.update(dt, want, sea.near, true, { sponges: sea.solids, others, press: true, low: community.low });
      if (drag > 0.02) { const k = 1 - Math.exp(-3 * dt); player.position.y += Math.abs(Math.sin(this.time * 6)) * 0.08 * L * drag * k * 5; }
      this.beaten = playing && !sea.calm && drag > 0.4 ? this.beaten + dt : Math.max(0, this.beaten - dt * 0.4);
      if (this.beaten > 5.5) { this.beaten = 0; if (life.batter()) { this.hit(); sea.sound.cue('crack'); hud.tip(`The surge threw you against the shells. Hold ${key('E', 'Plough')} to dig in.`, 5); } }
    } else this.carried(dt);

    // Food: follow a burrow to its end.
    const speed = Math.hypot(player.velocity.x, player.velocity.z), me = { x: player.position.x, z: player.position.z, yaw: player.yaw, length: L, digging: playing && player.digging > 0.5, speed }, low = alive && player.rolled < 0.3;
    const { out, chase } = burrows.update(dt, me, this.meal, this.eye); if (chase) this.followed += dt;
    if (out) { journal.learn('oenonites', 1); if (this.once('worm')) hud.tip('The burrow ends here, so the worm has to come out. Walk onto it to feed.', 5); }
    if (!this.meal && low && !still && player.digging < 0.5) { this.meal = burrows.within(me.x + Math.sin(me.yaw) * L * 0.2, me.z + Math.cos(me.yaw) * L * 0.2, L * 0.36 + 0.4); this.bites = 0; if (this.meal) journal.learn('oenonites', 1); }
    if (this.meal) { const m = this.meal; if (!low || Math.hypot(m.wx - me.x, m.wz - me.z) > L * 0.75 + 2) this.meal = null; else { m.left -= dt / 1.8; if (1 - m.left > this.bites * 0.34) { this.bites++; sea.sound.cue('eat'); } if (m.left <= 0) { burrows.eaten(m); this.meal = null; this.fed(); } } }
    player.feeding = damp(player.feeding, this.meal ? 1 : 0, 8, dt);

    // Hiding: in a dent in the mud, close against something solid, or in the murk of a storm.
    const dug = low && speed < 0.12 * this.walk && sea.terrain.depth(me.x, me.z) > this.deep * (player.digging > 0.5 ? 0.42 : 0.28), beside = low && lee && speed < this.walk * 0.4, murky = alive && storm.murk > 0.3;
    this.unseen = dug || beside || murky ? 0.8 : this.unseen - dt; this.hidden = alive && this.unseen > 0;
    if (this.hidden && playing && life.hunted && !murky && this.once('hidden')) hud.tip(beside ? 'Hidden, as long as you stay close and move slowly.' : 'Hidden in the mud, as long as you keep still.', 4);

    const threat = this.hunted(dt, me, speed, rolled, playing);
    for (const s of this.sheds) if ((s.userData.age += dt) > 240) { this.root.remove(s); this.sheds.splice(this.sheds.indexOf(s), 1); break; }
    if (life.soft === 0 && life.stage > 0 && this.once('hard' + life.stage)) { if (this.time > 5) hud.tip('Your new shell has hardened.', 4); journal.learn(this.id, 3); if (life.adult && this.finish === 0) this.finish = 2.5; }
    if (this.finish > 0 && (this.finish -= dt) <= 0) { this.finish = -1; this.card('Fully grown', `<p>You are 37 cm long, as long as the largest complete <i>Isotelus</i> found in Ohio. You ate ${life.eaten} worms and were eaten ${life.deaths === 1 ? 'once' : `${life.deaths} times`} on the way.</p><p>With a hard shell this thick, the hunters leave you alone now. Nothing on the sea floor here is wider than you.</p>`, 'Keep exploring'); }
    this.show(threat.level, threat.angle);
  }
  /** How deep this animal can dig itself in, in cm. */
  private get deep(): number { return Math.min(3.4, 0.3 + 0.75 * this.player.size); }

  /** Runs the hunters. Returns how close the nearest one is to a catch, and where it is. */
  private hunted(dt: number, me: { x: number; z: number; yaw: number; length: number; digging: boolean }, speed: number, rolled: boolean, playing: boolean): { level: number; angle: number } {
    const { life, player, sea } = this, { hud, journal, community } = sea, alive = life.alive, L = life.length, wanted = playing && !sea.calm && life.hunted && life.grace <= 0 && sea.community.storm.push < 0.4, out = { level: 0, angle: 0 }, near: Local[] = [];
    const warn = (level: number, x: number, z: number) => { if (level > out.level) { out.level = level; out.angle = Math.atan2(x - me.x, z - me.z); } }, shape = alive ? [player.lumps()] : [];
    for (const s of this.scorpions) {
      const b = s.body, len = SCORPION[life.stage], k = len / 13, before = s.mind.mood, d = Math.hypot(b.position.x - me.x, b.position.z - me.z);
      // One that was left far behind turns up again, a long way off and out of view.
      if (alive && (d > len * 7 + 50 || (Math.abs(b.size - k) > 0.01 && d > len * 4))) this.post(s, sea.controls.yaw + (Math.random() - 0.5) * 2, len * 5.5);
      const q = b.size, prey: Prey = { x: me.x / q, z: me.z / q, altitude: 0, length: L / q, speed: speed / q, digging: me.digging, hidden: this.hidden, soft: life.soft > 0.15, wanted };
      const sees = wanted && (before === 'chase' || before === 'notice'), rocks = sea.rocks.filter((o) => Math.abs(o.x - b.position.x) < 30 * q + 30 && Math.abs(o.z - b.position.z) < 30 * q + 30).map((o) => ({ x: o.x / q, z: o.z / q, r: o.r / q, wide: o.wide / q })); if (!sees && alive) rocks.push({ x: me.x / q, z: me.z / q, r: prey.length * 0.45, wide: prey.length * 0.45 });
      const o = s.mind.update(dt, { x: b.position.x / q, z: b.position.z / q, yaw: b.yaw, half: megalograptus.half, radius: megalograptus.width }, prey, rocks);
      // In a rush it is a little slower than an Isotelus that hurries away in time, whatever their sizes.
      b.pace = (this.walk * 1.8 * 0.92) / (megalograptus.run * Math.pow(q, 0.35)); Object.assign(s.order, { x: o.x, z: o.z, run: o.run, back: o.back }); b.nimble = damp(b.nimble, o.run ? 1 : 0.6, 3, dt); b.feeding = 0;
      b.group.visible = b.position.distanceTo(this.eye) < 520; b.update(dt, s.order, sea.near, b.group.visible, { sponges: sea.solids, others: shape });
      const mood = s.mind.mood; b.reach = mood === 'chase' ? (d < len * 0.95 ? 1 : 0.35) : mood === 'notice' ? 0.15 : 0; b.hold = mood === 'eat' ? 1 : 0; if (b.group.visible) b.pose2(dt);
      near.push({ id: 'megalograptus', x: b.position.x, y: b.position.y, z: b.position.z, length: len * 0.5 });
      if (playing && d < len * 1.6 + 14 && this.onScreen(b.position)) { journal.learn('megalograptus', 1); if (this.once('scorpion')) hud.tip(`<i>Megalograptus</i>, a sea scorpion. ${sea.calm ? 'In a calm sea it leaves you alone. Go and have a look.' : life.hunted ? 'It eats young <i>Isotelus</i>. Keep your distance.' : 'You are too big for it now, while your shell is hard.'}`, 6); }
      if (before !== mood) {
        if (mood === 'notice') { sea.sound.cue('danger'); journal.learn('megalograptus', 1); hud.tip(`<i>Megalograptus</i> has noticed you. Hurry away, creep in against something solid, or ${key('E', 'Plough')} on the spot and lie still.`, 6); }
        if (mood === 'chase') journal.learn('megalograptus', 2);
        if (before === 'chase' && (mood === 'search' || mood === 'rest')) { hud.tip(mood === 'search' ? 'It has lost you. Stay out of sight.' : 'It has run out of breath. Move on while you can.', 4); if (s.mind.escaped >= 2) journal.learn('megalograptus', 3); }
      }
      if (o.strike && !this.hidden && wanted) this.struck(s);
      if (s.steps !== b.steps) { s.steps = b.steps; const far = len * 3; if (d < far && b.steps % 2 === 0) sea.sound.step(1.5 * (1 - d / far), 0.22, Math.sin(sea.controls.yaw + Math.PI - Math.atan2(b.position.x - me.x, b.position.z - me.z))); }
      warn(mood === 'chase' ? 1 : mood === 'notice' ? 0.75 : mood === 'search' ? 0.35 : 0, b.position.x, b.position.z);
    }
    this.hangers.forEach((h, i) => {
      const m = h.mind, before = m.mood, d = Math.hypot(m.x - me.x, m.z - me.z), len = HANGER[life.stage];
      if (alive && (d > len * 7.5 + 30 || (m.length !== len && d > len * 3.5 && m.mood === 'drift'))) this.hang(h, (speed > 1 ? me.yaw : Math.random() * 6.28) + (Math.random() - 0.5) * 1.4, 5 + Math.random() * 1.5);
      const grab = m.update(dt, { x: me.x, z: me.z, length: L, walk: this.walk, hidden: this.hidden, rolled, wanted, visit: sea.calm ? 1.8 : 2.4 }, (x, z) => this.above(x, z, m.length)), mood = m.mood;
      h.act = damp(h.act, mood === 'drop' ? 0.95 : mood === 'grope' ? 0.35 : mood === 'eat' ? -0.35 : 0, 6, dt); h.phase += dt * (mood === 'grope' ? 5 : 1.6); const floor = sea.terrain.height(m.x, m.z);
      // The shell trails a little behind whenever it moves sideways.
      const lean = clamp(Math.hypot(m.vx, m.vz) / (m.length * 2.2), 0, 0.3), way = Math.atan2(m.vx, m.vz); h.tilt = damp(h.tilt, lean, 2, dt); h.yaw += clamp(Math.atan2(Math.sin(way - h.yaw), Math.cos(way - h.yaw)), -0.5, 0.5) * dt; const y = floor + m.h + m.length * (0.5 + ARMS) * Math.cos(h.tilt);
      this.flock.set(i, { x: m.x, y, z: m.z }, m.length, h.yaw, -Math.PI / 2 + h.tilt, h.phase, mood === 'grope' ? 1.6 : 1, h.act); near.push({ id: 'treptoceras', x: m.x, y: y - m.length * 0.4, z: m.z, length: m.length * 0.6 });
      if (playing && d < len * 2.6 + 12 && this.onScreen(this.probe.set(m.x, y - m.length * 0.3, m.z))) { journal.learn('treptoceras', 1); if (this.once('hanger')) hud.tip(`<i>Treptoceras</i>, a relative of squid in a long, straight shell. ${sea.calm ? 'In a calm sea it leaves you alone.' : life.hunted ? 'It drops on small animals from above. Do not stay under it.' : 'You are too big for it now, while your shell is hard.'}`, 6); }
      if (before !== mood) {
        if (mood === 'notice') { sea.sound.cue('danger'); journal.learn('treptoceras', 1); hud.tip(`<i>Treptoceras</i> is right above you. Walk away, or hold ${key('Space', 'Roll up')} to roll up.`, 5); }
        if (mood === 'grope') { sea.silt.puff(m.x, floor + 0.3, m.z, 0.9); if (playing && d < len * 2) sea.sound.step(1.6, 0.35); }
        const got = m.foiled + m.missed; if (got !== h.escaped) { h.escaped = got; if (playing && alive && wanted) { journal.learn('treptoceras', 2); if (d < len) hud.tip(rolled ? 'It found no way into your shell and let go.' : 'It missed you.', 4); if (rolled || ++this.rollers >= 2) journal.learn('treptoceras', 3); } }
      }
      if (grab && alive && wanted) this.grabbed(h);
      warn(mood === 'drop' || mood === 'grope' && d < len * 0.4 ? 1 : mood === 'notice' ? 0.75 : 0, m.x, m.z);
    });
    community.near = near; const small = community.small; small.puff = sea.silt.puff; small.update(dt, { x: me.x, z: me.z, yaw: me.yaw, length: L, speed, digging: me.digging }, near.filter((n) => n.id === 'megalograptus'), alive, (x, y, z) => playing && this.onScreen(this.probe.set(x, y, z))); if (playing) this.met(small.news);
    // In a calm sea there are no escapes to learn from, so staying close for a good while teaches the rest.
    if (sea.calm && playing) { for (const a of near) if (journal.of(a.id) === 2 && Math.hypot(a.x - me.x, a.z - me.z) < a.length * 3 + 10 && (this.watched += dt) > 12) { this.watched = 0; journal.learn(a.id, 3); } }
    return out;
  }
  /** How high an animal hanging in the water has to stay to clear whatever stands here. */
  private above(x: number, z: number, length: number): number { let y = 0; const floor = this.sea.terrain.height(x, z); for (const o of this.sea.community.tall) if (Math.abs(o.x - x) < o.r + 8 && Math.abs(o.z - z) < o.r + 8 && Math.hypot(o.x - x, o.z - z) < o.r + length * 0.09) y = Math.max(y, o.top - floor + length * 0.06); return y; }

  private seen = { snap: 0, perch: 0 };
  /** What the small neighbours did just now, as far as the player could see it. */
  private met(news: { kind: News; x: number; z: number }[]): void {
    const { journal, hud, sound } = this.sea, { position: p } = this.player;
    for (const n of news) {
      this.probe.set(n.x, this.sea.terrain.height(n.x, n.z) + 1, n.z); if (Math.hypot(n.x - p.x, n.z - p.z) > 18 + this.life.length * 1.2 || (n.kind !== 'perched' && !this.onScreen(this.probe))) continue; const learn = (id: string, to: 1 | 2 | 3) => { for (const l of [1, 2, 3] as const) if (l <= to) journal.learn(id, l); };
      if (n.kind === 'rolled') { learn('flexicalymene', 2); if (this.once('ball')) hud.tip('<i>Flexicalymene</i> has rolled into a ball. Stand back and keep still, and it will open again.', 6); }
      if (n.kind === 'opened') learn('flexicalymene', 3);
      if (n.kind === 'snapped') { sound.step(2.2, 0.16); this.seen.snap++; learn('rafinesquina', this.seen.snap >= 8 ? 3 : this.seen.snap >= 3 ? 2 : 1); if (this.once('snap')) hud.tip('That shell was alive. <i>Rafinesquina</i> snaps its two halves shut and hops away.', 6); }
      if (n.kind === 'dugout') { learn('rafinesquina', 3); if (this.once('dugout')) hud.tip('The storm buried the living shells. They clap themselves free of the mud.', 6); }
      if (n.kind === 'finished') { learn('promopalaeaster', 3); if (this.once('star')) hud.tip('<i>Promopalaeaster</i> has pulled the clam open and eaten it.', 5); }
      if (n.kind === 'perched') { this.seen.perch++; learn('cyclonema', this.seen.perch >= 5 ? 3 : this.seen.perch >= 3 ? 2 : 1); if (this.once('perch')) hud.tip('A snail sits on top of this sea lily. <i>Cyclonema</i> lived on them, and probably fed on their droppings.', 6); }
    }
  }

  private weather(p: Phase): void {
    const { hud } = this.sea; if (!this.root.visible || !this.sea.controls.enabled || !this.life.alive) return;
    if (p === 'warning') { this.sea.sound.cue('danger'); hud.tip(`The light is going and the sea lilies are leaning over. A storm is coming. Hold ${key('E', 'Plough')} to dig in, or get close behind something solid.`, 9); }
    if (p === 'surge') hud.tip(`The surge! ${this.sea.calm ? 'It cannot hurt you in a calm sea, but it can carry you off.' : `Hold ${key('E', 'Plough')} until it passes.`}`, 6);
    if (p === 'clearing') { this.burrows.bare({ x: this.player.position.x, z: this.player.position.z, length: this.life.length }, 5); hud.tip('The water is clearing. The storm has washed worms out of the mud. Feed before the hunters come back.', 8); }
  }

  private fed(): void {
    const { life } = this, { journal, hud, sound } = this.sea; life.eat(); journal.learn('oenonites', 1); journal.learn('oenonites', 2); journal.learn(this.id, 2); if (life.eaten >= 5) journal.learn('oenonites', 3);
    if (life.ready) { sound.cue('find'); hud.tip(`You have outgrown your shell. ${this.sea.calm ? 'Hold' : 'Find shelter, then hold'} ${key('F', 'Moult')} to shed it.`, 9); } this.onSave();
  }
  private moulted(size: number, scarred: boolean): void {
    const { player, life, sea } = this; player.size = size; sea.sound.cue('crack'); const s = player.shed(this.husk); s.userData.age = 0; this.root.add(s); this.sheds.push(s); this.emerge = 1.3;
    const shell = sea.community.shells.some((q) => Math.hypot(q.x - player.position.x, q.z - player.position.z) < 30 + life.length);
    sea.hud.toast(`<b>Moulted</b> You are now ${life.now.length} cm long.${scarred ? life.scar > 0 ? ' The bite in your shell is smaller now.' : ' The bite in your shell has grown back.' : ''}`);
    sea.hud.tip(shell ? 'You moulted beside an empty nautiloid shell. Real ones may have done the same, for shelter. Your new shell is soft, so stay close to it.' : `Your new shell is soft. ${sea.calm ? 'It will harden in a while.' : 'One bite would kill you, so hide until it hardens.'}`, 8); this.onSave();
  }

  /** Bitten by the sea scorpion. */
  private struck(s: IsotelusLife['scorpions'][number]): void {
    const { life, sea } = this, soft = life.soft > 0.15, result = life.bite(); if (result === 'safe') return;
    sea.sound.cue('crack'); sea.journal.learn('megalograptus', 2); this.meal = null; s.mind.feed(result === 'hurt' ? 5.5 : 14); this.hit();
    if (result === 'hurt') { this.fling(s.body.position.x, s.body.position.z); sea.hud.tip('Its spines tore a piece out of your shell. Another bite before you heal would kill you. Get away!', 8); }
    else { this.taker = { body: s.body }; this.over('Eaten by Megalograptus', `<p>${soft ? 'Your new shell was still soft, and rolling up is no use without a hard one.' : 'Two bites were too many.'}</p><p>Droppings found with a close relative of this sea scorpion hold broken pieces of <i>Isotelus</i>, and of its own kind.</p><p class="proof"><b class="fossil">Fossil evidence</b><a href="https://dam.assets.ohio.gov/image/upload/ohiodnr.gov/documents/geology/GF34_Peter_2021.pdf" target="_blank" rel="noopener">Ohio Geological Survey, 2021</a></p>`); }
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

  private show(threat: number, angle: number): void {
    const { life, player, sea } = this, { hud, controls } = sea, storm = sea.community.storm;
    hud.text('stage', `${life.now.name}, ${life.length < 10 ? life.length.toFixed(1) : Math.round(life.length)} cm`); hud.bar('growth', life.moulting > 0 ? life.moulting : life.full); hud.flag('growbar', 'ready', life.ready);
    hud.text('state', life.moulting > 0 ? 'Shedding your shell' : player.rolled > 0.6 ? 'Rolled up' : life.soft > 0 ? `${this.hidden ? 'Hidden, soft' : 'Soft'} shell: ${Math.ceil(life.soft * SOFT_TIME)} s` : life.wound > 0 ? `${this.hidden ? 'Hidden, wounded' : 'Wounded'}: ${Math.ceil(life.wound * WOUND_TIME)} s` : storm.push > 0.3 ? player.digging > 0.5 ? 'Dug in' : 'Dragged by the surge' : this.hidden ? 'Hidden' : life.ready ? 'Ready to moult' : player.digging > 0.5 ? 'Ploughing' : life.adult ? 'Fully grown' : `Food ${life.food} of ${life.now.food}`);
    hud.flag('state', 'bad', !this.hidden && (life.soft > 0 || life.wound > 0)); hud.flag('state', 'good', this.hidden || player.rolled > 0.6); hud.flag('moult', 'show', life.ready); this.compass(angle, life.alive ? threat : 0);
    if (!controls.enabled) return;
    if (life.ready) hud.tip(`${sea.calm ? 'Hold' : 'Find shelter, then hold'} ${key('F', 'Moult')} to shed your shell.`);
    else if (life.eaten === 0) hud.tip(this.followed > 0.4 ? `The worm is fleeing. Keep holding ${key('E', 'Plough')} and follow the line to its end.` : `A raised line in the mud is a worm burrow. Go to the amber specks, hold ${key('E', 'Plough')} and follow the line.`);
    else if (threat === 0) hud.tip(''); hud.update(this.step);
  }
}
