import * as THREE from 'three/webgpu';
import { megalograptus, SeaScorpion } from '../creature/megalograptus.ts';
import { treptocerasFlock } from '../creature/treptoceras.ts';
import { clamp, damp, lerp } from '../core/noise.ts';
import type { Flock } from '../creature/kit.ts';
import { Burrows, type Burrow } from '../world/burrows.ts';
import type { Local } from '../world/community.ts';
import type { Neighbours } from '../world/ohio.ts';
import { Residents, SHUT, type Bug, type Star } from '../world/residents.ts';
import type { Dweller } from '../world/dwellers.ts';
import type { Phase } from '../world/storm.ts';
import { closest, key, type Sea } from './chapter.ts';
import { LEAN } from '../core/controls.ts';
import { bearing, Claws, inClaws, inLunge, worth, type Claw } from './claws.ts';
import { Grazers, type Grazer } from './grazers.ts';
import { Hangman } from './hangman.ts';
import { Life, MEGALOGRAPTUS_STAGES, type Saved } from './life.ts';
import { EDGE, OhioLife, type Quarry, type Stalker } from './ohio-life.ts';
import { Ring } from './ring.ts';
import { Lesson } from './sizes.ts';
import type { Body } from '../world/apart.ts';
import { grazers, hanging, scorpion, walker } from '../world/bodies.ts';

const FULL = megalograptus.half * 2;
/** Its pace on the bottom against that of the model, and how much faster it is off the bottom. Both are chosen for play. */
const BRISK = 1.75, AFLOAT = 1.35;
/** How long the rival is at each size, in cm, and what else lives near: young Isotelus, freshly moulted ones, the grown one and young sea scorpions. All of it is a guess. */
const RIVAL = [16, 27, 36, 46, 54], YOUNG = [3.6, 6, 8.5, 11, 13], SOFT = [1, 8, 13, 19, 25], GROWN = [22, 28, 33, 37, 37], KIN = [1, 1, 11, 15, 19];
/** The sizes at which it starts to take its own kind, and Treptoceras. Freshly moulted trilobites come before that. */
const KINDRED = 2, SHELLS = 3;
type Kind = Parameters<typeof worth>[0];
/** The prey that is new at each size: its kind, what the arrow calls it, and a short reminder for as long as the player has not caught one. */
const NEWEST: Partial<Record<number, { kind: Kind; label: string; again: string }>> = {
  1: { kind: 'soft', label: 'Pale Isotelus', again: 'You have not caught a pale, freshly moulted <i>Isotelus</i> yet. It counts as two catches.' },
  2: { kind: 'kin', label: 'Smaller one of your kind', again: 'You have not caught a smaller one of your own kind yet. Walk up without hurrying, as it runs from fast steps. It counts as two catches.' },
  3: { kind: 'shell', label: 'Treptoceras', again: 'You have not caught a <i>Treptoceras</i> yet. Come up under it and seize it by the arms. It counts as two catches.' },
};
/** A press this long before the limbs are ready again still counts, in seconds. */
const EARLY = 0.35;
interface Find { x: number; z: number; length: number; name: string; kind: Kind; /** Closed up or hard: the limbs would slide off. */ shut: boolean; bug?: Bug; worm?: Burrow; grazer?: Grazer; hanger?: Hangman; /** A conodont, and how high it swims. */ eel?: Dweller; high?: number; star?: Star }

/** One life as Megalograptus, a sea scorpion on the floor of the Ohio sea, from 10 cm to 50 cm. */
export class MegalograptusLife extends OhioLife {
  readonly id = 'megalograptus'; readonly buttons = { swim: 'Swim', dig: 'Rake', action: 'Seize', dash: 'Hurry' }; readonly keys = 'Shift hurry, F seize, Space swim, E rake';
  readonly player: SeaScorpion; readonly life: Life; readonly burrows: Burrows; readonly herd: Grazers; readonly claws = new Claws(); readonly scorpions: Stalker[] = []; readonly sheds: THREE.Group[] = [];
  private ring = new Ring(); private kin: Flock; private other = { mind: new Hangman(), phase: 0 };
  private meal: Find | null = null; private left = 0; private long = 1; private bites = 0; private time = 0; private step = 0; private was = false; private holding = 0; private emerge = 0; private beaten = 0; private unseen = 0; private hidden = false; private quiet = 0; private finish = 0; private target: Find | null = null; private dead = false;
  private husk = new THREE.MeshPhysicalNodeMaterial({ color: 0xb09a66, roughness: 0.6, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
  protected override readonly lesson = new Lesson('megalograptus'); private wary = 0; /** The sizes whose new prey has been caught. */ private tried = new Set<number>(); private wish = 0; private foe: { x: number; z: number; length: number } | null = null; private hungry = false;
  protected ballTip = 'Your spines slide off it. Back away and it will open again.';

  constructor(sea: Sea<Neighbours>, saved: Partial<Saved> | null) {
    super(sea); const { terrain, silt, rocks, texture, community } = sea, fine = texture > 256 ? 1 : 0.6, ground = community.ground; this.life = new Life(saved, MEGALOGRAPTUS_STAGES);
    this.player = new SeaScorpion({ height: (x, z) => ground.height(x, z), dig: (x, z, r, amount) => ground.dig(x, z, r, amount, 0.25 + 0.25 * this.player.size) }, silt.puff, texture);
    this.burrows = new Burrows(terrain, rocks, 14, EDGE - 60, texture, fine); this.herd = new Grazers(sea, EDGE, ['grown', 'young', 'soft', 'kin']); this.kin = treptocerasFlock(1, fine); this.scorpions.push(this.scorpion());
    this.root.add(this.player.group, this.burrows.group, this.herd.root, this.kin.mesh, this.ring.mesh); this.begin(true);
  }
  get view() { const p = this.player, scale = Math.pow(this.life.length / 8, 0.8) * 1.12; return { position: p.position, yaw: p.yaw, scale, steps: p.steps, weight: Math.min(1.3, Math.sqrt(p.size)), digging: p.digging, swimming: p.swimming }; }
  /** How fast it walks at this size, in cm/s, unhurt and with a hard shell. */
  *outlines(): Generator<Body> {
    const p = this.player, m = this.other.mind; if (this.life.alive) yield walker(p, { player: true }); for (const s of this.scorpions) yield scorpion(s, p.position); if (!this.meal?.hanger) yield hanging(m, this.sea.terrain.height(m.x, m.z) + m.h, { touches: this.life.stage >= SHELLS ? [p.position] : this.under(m, p.position) }); yield* grazers(this.herd);
  }
  private get walk(): number { return megalograptus.walk * BRISK * Math.pow(this.player.size, 0.35); }
  private get claw(): Claw { const p = this.player; return { x: p.position.x, z: p.position.z, yaw: p.yaw, length: this.life.length, altitude: p.altitude }; }
  private get rival(): Stalker { return this.scorpions[0]; }

  /** Points to what makes it grow. Anything edible will do once it is hungry, or when nothing better is about. */
  override forage() {
    if (this.hiding) return null;
    const p = this.player.position, L = this.life.now.length, all = [...this.finds()].filter((f) => !f.shut && f.kind !== 'worm' && f.kind !== 'eel'), good = this.life.energy < 0.45 ? [] : all.filter((f) => worth(f.kind, f.length, L) >= 1);
    return closest(p, (good.length ? good : all).map((f) => ({ x: f.x, y: this.sea.terrain.height(f.x, f.z) + (f.hanger?.h ?? 0), z: f.z })));
  }
  override newFood() { const N = NEWEST[this.life.stage], on = !this.life.ready && !this.hiding && this.lesson.open, to = on ? super.newFood() : null; this.goal = to && N ? N.label : 'Food'; return to; }
  /** Freshly moulted, with limbs too soft to seize anything: the one thing to do is to hide. */
  private get hiding(): boolean { return this.life.soft > 0.4 && !this.sea.calm; }
  /** Whether a thing is big enough to hide behind, and how close it has to be. */
  private shields(o: { h: number }): boolean { return o.h > this.life.length * 0.14; }
  private get berth(): number { return this.life.length * 0.55 + 2; }
  /** The arrow in the corner points to the nearest hiding place while it needs one. */
  private seekShelter(able: boolean): void {
    const { life, sea } = this, p = this.player.position; this.aim = null; if (!able || sea.calm || this.hidden || !(life.ready || (life.hunted && (life.soft > 0.15 || life.wound > 0)))) return;
    let best: { x: number; z: number } | null = null, d = Infinity; for (const o of sea.rocks) { if (!this.shields(o)) continue; const k = Math.hypot(o.x - p.x, o.z - p.z) - o.wide; if (k < d) { d = k; best = o; } } if (best) this.aim = { way: Math.atan2(best.x - p.x, best.z - p.z), label: 'Hiding place' };
  }

  protected override freshest() {
    const S = this.life.stage, p = this.player.position, m = this.other.mind; if (S === SHELLS) return { x: m.x, y: this.sea.terrain.height(m.x, m.z) + m.h, z: m.z };
    return closest(p, this.herd.list.filter((g) => g.kind === (S === KINDRED ? 'kin' : 'soft') && g.body.group.visible && !g.held).map((g) => g.body.position));
  }

  begin(first = false): void {
    const { player, life, sea, herd } = this; life.restart(); this.drop(); this.claws.reset(); this.dead = false; this.emerge = this.beaten = this.quiet = this.holding = 0; this.was = true; sea.community.storm.end();
    let x = 0, z = 0, yaw = 0.5; const L = life.length, k = life.stage;
    if (!first) for (let i = 0; i < 60; i++) { const a = Math.random() * 6.28, r = 40 + Math.random() * 600; x = player.position.x + Math.cos(a) * r; z = player.position.z + Math.sin(a) * r; yaw = Math.random() * 6.28; if (Math.hypot(x, z) < EDGE * 0.7 && !sea.rocks.some((o) => Math.hypot(o.x - x, o.z - z) < o.wide + L * 0.6 + 6)) break; }
    player.size = L / FULL; player.reach = player.hold = 0; sea.terrain.follow(x, z); player.place(x, z, yaw); player.group.visible = true; sea.clear(player); sea.controls.reset(player.yaw); yaw = player.yaw;
    this.burrows.offer({ x, z, length: L * 0.7 }, yaw + 0.9); const [grown, young, soft, kin] = herd.list; herd.settle(young, x, z, yaw - LEAN, 14 + L * 1.7, YOUNG[k]); this.face(young.body.position); player.place(x, z, yaw = player.yaw); herd.settle(grown, x, z, yaw + 0.5, 60 + L * 1.6, GROWN[k]); this.moulter(soft, yaw - 0.4, 40 + L * 2.6); herd.settle(kin, x, z, yaw + 2, 40 + L * 3, KIN[k]);
    this.post(this.rival, RIVAL[k], yaw + Math.PI * (0.8 + Math.random() * 0.4), 5 * RIVAL[k]); this.join(yaw + 0.7); this.glance(); this.closeCard();
  }
  leave(): void { super.leave(); this.drop(); this.sea.controls.sticky = false; }
  private join(way: number): void { const p = this.player.position, L = this.life.stage >= SHELLS ? this.life.now.length * 0.55 : clamp(this.life.now.length * 0.9, 16, 44), r = L * 3 + 40; this.other.mind.begin(p.x + Math.sin(way) * r, p.z + Math.cos(way) * r, L); }
  /** Puts a freshly moulted Isotelus down, beside the shell it has just left. */
  private moulter(g: Grazer, way: number, r: number): void {
    const p = this.player.position; this.herd.settle(g, p.x, p.z, way, r, SOFT[this.life.stage]); g.timer = 12; g.goal = g.body.yaw; if (g.length > 2) this.leaveShell(g, g.body.yaw + 1.9, g.length * 0.95);
  }
  private leaveShell(g: Grazer, way: number, r: number): void { const s = g.body.shed(this.husk); s.position.x += Math.sin(way) * r; s.position.z += Math.cos(way) * r; s.position.y = this.sea.terrain.height(s.position.x, s.position.z) + g.length * 0.07; s.rotateY(0.6); this.keep(s); }
  private keep(s: THREE.Group): void { this.root.add(s); this.sheds.push(s); if (this.sheds.length > 6) this.root.remove(this.sheds.shift()!); }
  private drop(): void { const m = this.meal; if (m?.bug) m.bug.pinned = false; if (m?.grazer) m.grazer.held = false; if (m?.eel) m.eel.held = false; if (m?.star) m.star.held = false; this.meal = null; }

  update(dt: number): void {
    this.sea.controls.sticky = this.life.alive;
    const { player, life, sea, burrows, claws } = this, { controls, hud, journal, community } = sea, storm = community.storm, alive = life.alive, playing = controls.enabled, L = life.length, S = player.size; this.time += dt; this.step = dt;
    const want = alive ? controls.read() : { x: 0, z: 0, run: false, swim: false, dig: false }, press = alive && controls.holding('KeyF', 'moult'), tap = press && !this.was; this.was = press; this.holding = press ? this.holding + dt : 0;
    want.run = controls.dash; if (want.run && controls.holding('', 'dash') && Math.hypot(want.x, want.z) < 0.05) { want.x = Math.sin(player.yaw); want.z = Math.cos(player.yaw); } if (want.swim) want.dig = false;

    // Growing, hunger, softness and wounds.
    if (playing) { life.update(dt); if (!sea.calm && life.hunger(dt * (0.72 + 0.1 * life.stage))) this.starved(); if (sea.calm) { life.energy = 1; life.wear = Math.max(0, life.wear - dt / 70); } }
    this.target = alive && playing && !this.meal ? this.ahead() : null; if (tap && this.claws.cool > 0 && !this.meal) this.wish = EARLY; else if (tap && life.alive) this.lash(); if (this.wish > 0 && life.alive) { this.wish -= dt; if (this.claws.cool <= 0) { this.wish = 0; this.lash(); } }
    this.foe = alive && playing && !this.meal ? this.striker() : null;
    // A tap seizes; holding on sheds the old skin once it has become too tight.
    const still = life.ready && this.holding > 0.3 && !this.meal && !claws.busy; if (still) { want.x = want.z = 0; want.dig = want.swim = false; } const old = S; if (life.moult(dt, still)) this.moulted(old);
    player.size = life.length / FULL; player.soft.value = life.soft; player.tremble = life.moulting;
    const load = this.meal?.grazer ? 0.3 : this.meal ? 0.6 : 1; player.pace = BRISK * lerp(1, AFLOAT, player.swimming) * (1 - 0.3 * life.soft) * (1 - 0.18 * life.wound) * (life.grace > 0 && life.wound > 0 ? 1.4 : 1) * load; player.nimble = lerp(1, 2.3, player.swimming);

    // The lunge, and creeping out of the old skin.
    const lunge = claws.update(dt); if (this.emerge > 0) { this.emerge -= dt; const v = L * 0.6; player.velocity.set(Math.sin(player.yaw) * v, 0, Math.cos(player.yaw) * v); want.x = want.z = 0; }
    if (claws.busy) { want.x = want.z = 0; want.dig = false; if (lunge.speed || lunge.turn) { player.yaw += lunge.turn * dt; player.velocity.set(Math.sin(player.yaw) * lunge.speed, 0, Math.cos(player.yaw) * lunge.speed); } }

    // The surge drags whatever does not hold on to the bottom.
    this.listen(); storm.update(dt, playing && alive); const p = player.position, lee = sea.rocks.some((o) => this.shields(o) && Math.abs(o.x - p.x) < 60 && Math.abs(o.z - p.z) < 60 && Math.hypot(o.x - p.x, o.z - p.z) < o.wide + this.berth);
    const drag = storm.push * (player.altitude > 1 ? 1.25 : player.digging > 0.5 ? 0 : lee ? 0.25 : 1), pushing = Math.hypot(want.x, want.z) > 0.05 || claws.busy;
    if (alive) {
      if (drag > 0.02) { const v = this.walk * 0.95 * drag; p.x += storm.x * v * dt; p.z += storm.z * v * dt; }
      const grown = this.herd.grown.body, others = pushing ? [...(player.altitude < 2 ? this.scorpions.map((s) => s.body.lumps()) : []), ...(grown.position.distanceTo(p) < L + 45 && player.altitude < 2 ? [grown.lumps()] : [])] : [];
      player.update(dt, want, sea.near, true, { sponges: sea.solids, others, press: true, low: community.low });
      this.beaten = playing && !sea.calm && drag > 0.4 ? this.beaten + dt : Math.max(0, this.beaten - dt * 0.4);
      if (this.beaten > 5.5) { this.beaten = 0; if (life.batter()) { this.drop(); this.hit(); sea.sound.cue('crack'); hud.tip(`The surge threw you against the shells. Hold ${key('E', 'Rake')} to dig your spines in and hold on.`, 5); } }
    } else this.carried(dt);
    if (lunge.shut && alive) this.close();

    // Raking the mud pulls worms out of their burrows.
    const speed = Math.hypot(player.velocity.x, player.velocity.z), hx = p.x + Math.sin(player.yaw) * L * 0.55, hz = p.z + Math.cos(player.yaw) * L * 0.55, raking = alive && player.digging > 0.5;
    if (raking && playing) { const w = burrows.comb(dt, hx, hz, L * 0.3); if (w) { w.timer = 14; journal.learn('oenonites', 1); if (this.once('worm')) hud.tip(`You raked a worm out of its burrow. Press ${key('F', 'Seize')} to take it.`, 5); } }
    burrows.update(dt, { x: p.x, z: p.z, yaw: player.yaw, length: L * 0.7, digging: false, speed }, this.meal?.worm ?? null, this.eye);
    if (this.meal) this.chew(dt);
    player.reach = claws.reach || (raking ? 0.75 + 0.25 * Math.sin(this.time * 6) : player.swimming > 0.5 ? 0.45 : this.target ? 0.3 : 0.08); player.hold = this.meal ? 1 : 0; player.feeding = damp(player.feeding, this.meal ? 1 : 0, 8, dt); player.pose2(dt);

    // Hiding matters only while others of its kind are after it.
    const beside = alive && lee && player.altitude < 1 && speed < this.walk * 0.45, murky = alive && storm.murk > 0.3; this.unseen = beside || murky ? 0.8 : this.unseen - dt; this.hidden = alive && this.unseen > 0;
    if (this.hidden && playing && life.hunted && !murky && !hud.busy && this.once('hidden')) hud.tip('Hidden, as long as you stay close and move slowly.', 4);
    this.mark(playing && alive); this.seekShelter(playing && alive); const threat = this.company(dt, speed, playing);
    if (life.soft === 0 && life.stage > 0 && this.once('hard' + life.stage)) { if (this.time > 5) hud.tip('Your new skin has hardened. You can seize again.', 4); journal.learn(this.id, 3); if (life.adult && this.finish === 0) this.finish = 2.5; }
    if (this.finish > 0 && (this.finish -= dt) <= 0) { this.finish = -1; this.grown(`<p>You are 50 cm long, about as long as <i>Megalograptus williamsae</i> grew. You made ${life.eaten} catches and died ${life.deaths === 1 ? 'once' : `${life.deaths} times`} on the way.</p><p>Only pieces of this animal have been found: a tail blade, and bits of its back and limbs. A close relative grew to 78 cm.</p><p>You still have to eat. Everything here that is not too hard is food.</p>`, 'Keep hunting'); }
    this.show(threat.level, threat.angle);
  }

  /** Everything within sight that the limbs could close on. */
  private *finds(): Generator<Find> {
    for (const b of this.sea.community.small.bugs) yield { x: b.x, z: b.z, length: b.length, name: 'Flexicalymene', kind: 'bug', shut: b.act > SHUT, bug: b };
    for (const b of this.burrows.list) if (b.state === 'out') yield { x: b.wx, z: b.wz, length: b.length, name: 'Oenonites', kind: 'worm', shut: false, worm: b };
    for (const g of this.herd.list) if (g.body.group.visible) yield { x: g.body.position.x, z: g.body.position.z, length: g.length, name: g.kind === 'kin' ? 'Megalograptus' : 'Isotelus', kind: g.kind === 'soft' ? 'soft' : g.kind === 'kin' ? 'kin' : 'trilobite', shut: g.kind === 'grown' || g.body.rolled > 0.5, grazer: g };
    for (const e of this.sea.community.eels.list) if (e.gone <= 0 && !e.held) yield { x: e.x, z: e.z, length: e.length, name: 'Amorphognathus', kind: 'eel', shut: false, eel: e, high: e.y - this.sea.terrain.height(e.x, e.z) };
    for (const s of this.sea.community.small.stars) if (!s.held) yield { x: s.x, z: s.z, length: s.span * 0.8, name: 'Promopalaeaster', kind: Residents.feasting(s) ? 'feast' : 'star', shut: false, star: s };
    const m = this.other.mind; if (this.life.stage >= SHELLS && !this.meal) yield { x: m.x, z: m.z, length: m.length * 0.3, name: 'Treptoceras', kind: 'shell', shut: false, hanger: m };
  }
  /** What hangs in the water is reached at its own height. */
  private at(c: Claw, f: Find): Claw { return f.eel ? { ...c, altitude: Math.abs(f.high! - c.altitude - c.length * 0.05) } : f.hanger ? { ...c, altitude: Math.max(0, f.hanger.h - c.altitude - 1) } : c; }
  /** The best thing a lunge could end on now. */
  private ahead(): Find | null { const c = this.claw; let best: Find | null = null, least = Infinity; for (const f of this.finds()) { if (!inLunge(this.at(c, f), f)) continue; const v = worth(f.kind, f.length, c.length), q = Math.hypot(f.x - c.x, f.z - c.z) - v * c.length * 0.5 + (f.shut ? c.length * 2 : 0); if (q < least) { least = q; best = f; } } return best; }
  /** The bigger one, when it is after the player and a lunge would reach it. */
  private striker() { const r = this.rival, b = r.body.position, m = { x: b.x, z: b.z, length: RIVAL[this.life.stage] * 0.5 }; return ['notice', 'chase'].includes(r.mind.mood) && inLunge(this.claw, m) ? m : null; }
  /** Why the limbs closed on nothing, from where the nearest prey is now. */
  private missed(c: Claw): string {
    let f: Find | null = null, d = c.length * 2.6; for (const o of this.finds()) { const k = Math.hypot(o.x - c.x, o.z - c.z); if (k < d) { d = k; f = o; } }
    if (!f) return `Nothing was in reach. Your limbs reach about one body length. Wait for a ring round your prey, then press ${key('F', 'Seize')}.`;
    const b = bearing(c, f.x, f.z), high = (f.high ?? f.hanger?.h ?? 0) - c.altitude; if (high > c.length * 0.22 + 2) return `Too low: it is above you. Hold ${key('Space', 'Swim')} to rise level with it first.`;
    if (c.altitude >= c.length * 0.22 + 2) return 'Too high: sink down to the sea floor before you seize it.'; if (Math.abs(b.turn) > 0.6) return 'You were not facing it. Turn towards it, and wait for the ring.';
    return b.far > c.length ? 'Too far away. Walk the last stretch without hurrying, and wait for the ring.' : 'It slipped away. Seize as soon as the ring appears.';
  }
  private lash(): void {
    const { life, sea, claws, player } = this; if (this.meal) return; if (life.soft > 0.4) { sea.hud.tip('Your limbs are still too soft to seize anything.', 3); return; }
    const at = this.striker() ?? this.target; if (!at && life.ready) return;
    if (claws.strike(this.claw, at, life.wear)) { sea.sound.step(1.5, 0.3); const f = player.position; if (player.altitude < 1) for (const s of [-1, 1]) sea.silt.puff(f.x + Math.cos(player.yaw) * s * player.size * 2, f.y - player.size * 0.6, f.z - Math.sin(player.yaw) * s * player.size * 2, 0.4 + 0.3 * player.size); }
  }
  /** The limbs close. */
  private close(): void {
    const { life, sea } = this, { hud, journal, sound } = sea, c = this.claw, L = life.length, r = this.rival, b = r.body.position; sound.step(0.9, 0.25);
    if (['notice', 'chase'].includes(r.mind.mood) && inClaws(c, { x: b.x, z: b.z, length: RIVAL[life.stage] * 0.6 })) { // it did not expect that
      r.mind.repel({ x: b.x / r.body.size, z: b.z / r.body.size }, { x: c.x / r.body.size, z: c.z / r.body.size }); life.blunt(); sound.cue('crack'); this.hit(); hud.tip(`You struck back, and it is retreating. Your spines are bent, so the next grabs will be slower.`, 6); return;
    }
    let got: Find | null = null, hard: Find | null = null, best = -1; for (const f of this.finds()) { if (!inClaws(this.at(c, f), f)) continue; if (f.shut) { hard ??= f; continue; } const v = worth(f.kind, f.length, L); if (v > best) { best = v; got = f; } }
    if (got) {
      this.meal = got; this.bites = 0; this.long = this.left = got.hanger ? 3 : got.grazer ? (got.kind === 'trilobite' ? 2.6 : 3.4) : got.star ? (got.kind === 'feast' ? 3.2 : 2.2) : got.eel ? 0.8 : 1.1; sound.cue('eat'); if (got.eel) got.eel.held = true; if (got.star) { got.star.held = true; got.star.lift = 0; got.star.left = 1; } if (got.bug) { got.bug.pinned = true; got.bug.ball = false; } if (got.grazer) got.grazer.held = true; journal.learn(got.name === 'Megalograptus' ? this.id : got.name.toLowerCase(), 1);
      if (got.eel && this.once('eelmeal')) hud.tip('You caught a conodont, a slim swimmer with a soft body. Droppings from a sea of about this age in South Africa hold broken conodont teeth. A sea scorpion may have left them, but nobody knows.', 7); if (got.star && this.once(got.kind)) hud.tip(got.kind === 'feast' ? 'You have the starfish, and the clam it was pulling open as well. That counts as two catches. That it ate them is our guess.' : 'You have a starfish. It is slow, but tough, so it takes a while. Catch one that stands over a clam, and you get both. That it ate them is our guess.', 7);
      if (got.kind === 'soft' && this.once('softmeal')) hud.tip('This <i>Isotelus</i> has just moulted. Its new shell is as soft as skin, so it makes a big meal.', 6); if (got.hanger && this.once('shellmeal')) hud.tip('You have it by the arms. Its shell is too hard, so you pull the soft body out. That it was eaten like this is our guess.', 6); if (got.kind === 'kin' && this.once('kinmeal')) hud.tip('A smaller one of your own kind. Droppings of a close relative hold pieces of its own kind too.', 6); return;
    }
    if (!hard) { const tough = sea.community.small, snail = tough.crawlers.some((s) => inClaws(c, { x: s.x, z: s.z, length: s.size })), lamp = tough.shells.some((s) => inClaws(c, { x: s.x, z: s.z, length: s.size }));
      if ((snail || lamp) && !this.target) { sound.cue('crack'); if (this.once(snail ? 'snail' : 'lamp')) hud.tip(`${snail ? 'The snail pulls back into its shell' : 'The lamp shell snaps shut'}, and your spines slide off. Your limbs hold and rake, but they cannot crush a shell.`, 6); return; }
      if (!hud.busy) hud.tip(this.missed(c), 3); return; }
    if (hard.grazer?.kind === 'grown') { life.blunt(); this.hit(); sound.cue('crack'); for (const l of [1, 2] as const) journal.learn('isotelus', l); hud.tip('The shell of a grown <i>Isotelus</i> is far too hard. Your spines are bent, and will be slow for a while. Look for young ones, or pale ones that have just moulted.', 7); }
    else { sound.cue('crack'); for (const l of [1, 2] as const) journal.learn(hard.name.toLowerCase(), l); hud.tip(`It has rolled up, and your spines slide off. ${this.once('shut') ? 'Back away and wait until it opens, or look for another.' : ''}`, 4); }
  }
  private chew(dt: number): void {
    const m = this.meal!, { life, sea, player } = this, { journal } = sea, r = this.life.length * 0.44, x = player.position.x + Math.sin(player.yaw) * r, z = player.position.z + Math.cos(player.yaw) * r, k = 1 - Math.exp(-7 * dt);
    if (!life.alive) { this.drop(); return; }
    // The catch is drawn in to the mouth and stays there.
    if (m.bug) { m.bug.x = lerp(m.bug.x, x, k); m.bug.z = lerp(m.bug.z, z, k); } if (m.worm) { m.worm.wx = lerp(m.worm.wx, x, k); m.worm.wz = lerp(m.worm.wz, z, k); m.worm.left = clamp(this.left / this.long, 0.05, 1); } if (m.eel) { const e = m.eel; sea.community.eels.hold(e, { x: lerp(e.x, x, k), y: lerp(e.y, player.position.y, k), z: lerp(e.z, z, k) }, clamp(this.left / this.long, 0.1, 1), player.yaw + 1.4); } if (m.star) { const s = m.star; s.x = lerp(s.x, x, k); s.z = lerp(s.z, z, k); s.lift = lerp(s.lift!, this.life.length * 0.05, k); s.left = clamp(this.left / this.long, 0.1, 1); } if (m.hanger) { const h = m.hanger; h.x = lerp(h.x, x, k); h.z = lerp(h.z, z, k); h.h = lerp(h.h, player.altitude + this.life.length * 0.06, k); h.vx = h.vz = h.vh = 0; } if (m.grazer) { const q = m.grazer.body.position; q.x = lerp(q.x, x, k); q.z = lerp(q.z, z, k); }
    this.left -= dt; if ((1 - this.left / this.long) * 3 > this.bites + 1) { this.bites++; sea.sound.cue('eat'); sea.silt.puff(x, player.position.y - player.size * 0.4, z, 0.3); } if (this.left > 0) return;
    const v = worth(m.kind, m.length, life.now.length), me = { x: player.position.x, z: player.position.z, yaw: player.yaw, length: life.length, speed: 0, digging: false }, id = m.name === 'Megalograptus' ? this.id : m.name.toLowerCase();
    if (m.bug) sea.community.small.take(m.bug, me); if (m.worm) this.burrows.eaten(m.worm); if (m.eel) sea.community.eels.take(m.eel); if (m.star) sea.community.small.pick(m.star, me); if (m.hanger) this.join(Math.random() * 6.28);
    if (m.kind === NEWEST[life.stage]?.kind) { this.lesson.used(); this.tried.add(life.stage); }
    if (m.grazer) { const g = m.grazer; if (g.kind !== 'soft') this.leaveShell(g, 0, 0); g.held = false; const way = Math.random() * 6.28; if (g.kind === 'soft') this.moulter(g, way, 60 + life.length * 3.2); else this.herd.settle(g, me.x, me.z, way, 45 + life.length * 2.8); }
    this.meal = null; for (let i = 0; i < Math.max(1, Math.floor(v)); i++) if (v >= 1) life.catch(); else { life.snack(v); if (this.once('snack' + life.stage) && !life.ready) sea.hud.tip('A small mouthful. It holds off hunger, but you need bigger prey to grow.', 5); }
    journal.learn(id, 1); journal.learn(id, 2); journal.learn(this.id, 2); if (m.kind === 'soft') journal.learn('isotelus', 3); if (m.worm && life.eaten >= 5) journal.learn('oenonites', 3);
    if (life.ready && this.once('ready' + life.stage)) { sea.sound.cue('find'); sea.hud.tip(`You have outgrown your skin. ${sea.calm ? 'Hold' : 'Get close beside something solid, then hold'} ${key('F', 'Seize')} to shed it.`, 8); } this.onSave();
  }

  private moulted(size: number): void {
    const { player, life, sea, herd } = this, k = life.stage; player.size = size; sea.sound.cue('crack'); const s = player.shed(this.husk); this.keep(s); this.emerge = 1.3; this.was = true; const p = player.position;
    sea.hud.toast(`<b>Moulted</b> You are now ${life.now.length} cm long.`); sea.hud.tip(sea.calm ? 'Your new skin is soft. It will harden in a while.' : 'You are soft, and others of your kind come looking for a meal like that. One bite would kill you. Stay hidden close beside something solid until you harden.', 8);
    const b = this.rival.body.position, len = RIVAL[k]; if (Math.hypot(b.x - p.x, b.z - p.z) > len * 3.4 || this.rival.mind.mood !== 'roam') this.post(this.rival, len, player.yaw + Math.PI + (Math.random() - 0.5) * 1.6, len * 3.2); this.quiet = 99;
    herd.list.forEach((g) => { const l = { grown: GROWN, young: YOUNG, soft: SOFT, kin: KIN }[g.kind][k]; if (g.kind === 'soft') this.moulter(g, player.yaw + Math.random() * 3 - 1.5, 60 + life.now.length * 3); else herd.settle(g, p.x, p.z, Math.random() * 6.28, 40 + life.now.length * 2.6, l); }); this.onSave();
  }

  /** A faint ring round whatever the lunge would end on. It is amber when that is food. */
  private mark(on: boolean): void { const foe = this.foe; if (on && foe && !this.claws.busy && this.life.soft <= 0.4) { this.ring.lay(this.sea.terrain, foe.x, foe.z, foe.length * 0.75, 0.12 + this.life.length * 0.01, 0xff5a3c, 0.8); return; } const f = this.target; if (!on || !f || this.claws.busy || this.life.soft > 0.4) { this.ring.hide(); return; } const v = worth(f.kind, f.length, this.life.length); this.ring.lay(this.sea.terrain, f.x, f.z, f.length * 0.55 + this.life.length * 0.05 + 0.5, 0.12 + this.life.length * 0.01, f.shut ? 0x8890a0 : v >= 1 ? 0xffb347 : 0xbfe8dc, f.shut ? 0.35 : v >= 1 ? 0.75 : 0.4); }

  /** Runs everybody else. Returns how close the rival is to a catch, and where it is. */
  private company(dt: number, speed: number, playing: boolean): { level: number; angle: number } {
    const { life, player, sea, herd, other } = this, { hud, journal, community } = sea, p = player.position, me = { x: p.x, z: p.z, yaw: player.yaw, length: life.length }, alive = life.alive, L = life.length, out = { level: 0, angle: 0 }, near: Local[] = [];
    const soft = life.soft > 0.15, wanted = playing && !sea.calm && alive && (life.hunted || life.wound > 0) && life.grace <= 0 && community.storm.push < 0.4, s = this.rival, len = RIVAL[life.stage], b = s.body;
    const q: Quarry = { x: me.x, z: me.z, altitude: player.altitude, length: L, speed, digging: player.digging > 0.5, hidden: this.hidden, soft, wanted }, { before, mood, d, strike } = this.stalk(dt, s, len, q, this.walk * 2 * 0.92, alive && player.altitude < 2 ? [player.lumps()] : []);
    // Between its visits the rival wanders. A soft or bleeding one draws it at once.
    this.quiet = !wanted || mood !== 'roam' ? (soft ? this.quiet : 0) : this.quiet + dt; if (mood === 'roam' && wanted && !this.hidden && this.quiet > (soft || life.wound > 0 ? 2 : 24)) { this.quiet = 0; s.hunger.lure(s.mind, me.x / b.size, me.z / b.size); }
    near.push({ id: 'megalograptus', x: b.position.x, y: b.position.y, z: b.position.z, length: len * 0.5 });
    if (playing && d < len * 1.6 + 14 && this.onScreen(b.position) && !hud.busy && this.once('rival')) hud.tip(`Another <i>Megalograptus</i>, bigger than you. ${sea.calm ? 'In a calm sea it leaves you alone.' : 'It would eat a small one, or one that has just moulted.'}`, 6);
    if (before !== mood) {
      if (mood === 'notice') { sea.sound.cue('danger'); hud.tip(soft ? 'A bigger one has noticed you. Creep in against something solid and keep still.' : `A bigger one has noticed you. Hold ${key('Space', 'Swim')} to pass over its head, hide beside something solid, or face it and strike with ${key('F', 'Seize')} once it is close.`, 6); }
      if (before === 'chase' && (mood === 'search' || mood === 'rest') && !this.claws.busy) hud.tip(mood === 'search' ? 'It has lost you. Stay out of sight.' : 'It has given up. Move on while you can.', 4);
    }
    if (strike && wanted && !this.hidden && player.altitude < len * 0.2) this.struck(s); if (alive && !sea.calm) { out.level = mood === 'chase' ? 1 : mood === 'notice' ? 0.75 : mood === 'search' ? 0.35 : 0; out.angle = Math.atan2(b.position.x - me.x, b.position.z - me.z); }

    if (herd.update(dt, { x: me.x, z: me.z, height: player.altitude, length: L, speed, floor: true }, this.eye, alive && playing) && playing) { const g = herd.grown.body; if (g.position.distanceTo(p) < 200) this.burrows.bare({ x: g.position.x - Math.sin(g.yaw) * 20, z: g.position.z - Math.cos(g.yaw) * 20, length: 6 }, 1); }
    for (const g of herd.list) {
      if (!g.body.group.visible) continue; const q = g.body.position; near.push({ id: g.kind === 'kin' ? 'megalograptus' : 'isotelus', x: q.x, y: q.y, z: q.z, length: g.length * 0.5 }); if (!playing || q.distanceTo(p) > 30 + L * 2 || !this.onScreen(q)) continue;
      if (g.kind !== 'kin') journal.learn('isotelus', 1); if (this.errand) continue; if (g.kind === 'soft' && this.once('soft')) hud.tip('A pale <i>Isotelus</i> beside its empty shell. It has just moulted, so it is soft and slow, and cannot roll up.', 7);
      if (g.kind === 'grown' && this.once('grown')) hud.tip('A grown <i>Isotelus</i>. Its shell is much too hard for you, but it turns up worms as it ploughs.', 6); if (g.kind === 'kin' && this.once('kin')) hud.tip('A young <i>Megalograptus</i>, smaller than you. It is food, if you can catch it.', 5);
    }
    const m = other.mind, far = Math.hypot(m.x - me.x, m.z - me.z); if (alive && far > 110 + L * 8) this.join(me.yaw + (Math.random() - 0.5) * 2); if (this.meal?.hanger !== m) this.angle(dt, m, { x: me.x, z: me.z, length: L, walk: 6, hidden: true, rolled: false, wanted: false, visit: 2.6 }, (x, z) => this.above(x, z, m.length));
    // Once the player is big enough to seize it, it watches out: somebody who hurries close by for long makes it shoot up and away.
    if (life.stage >= SHELLS && alive && this.meal?.hanger !== m) { this.wary = far < L * 1.5 && speed > this.walk * 0.55 && m.mood !== 'rise' ? this.wary + dt * (speed > this.walk * 1.25 ? 1.6 : 1) : Math.max(0, this.wary - dt * 0.5); if (this.wary > 1.5) { this.wary = 0; m.leave(); m.jet(((m.x - me.x) / (far || 1)) * this.walk * 1.5, ((m.z - me.z) / (far || 1)) * this.walk * 1.5, m.length * 1.2); if (playing && this.once('jetted')) hud.tip('It shot up and away. Come closer slowly, and seize it as soon as the ring turns amber.', 5); } }
    other.phase += dt * 1.6; if (this.meal?.hanger === m) m.sway.update(dt, 0, 0, m.length, 0.6, 0, 0.5); const mid = this.drawn(this.kin, 0, m, sea.terrain.height(m.x, m.z) + m.h, other.phase);
    near.push({ id: 'treptoceras', x: m.x, y: mid - m.length * 0.4, z: m.z, length: m.length * 0.6 }); if (playing && far < 60 + L * 3 && this.onScreen(this.probe.set(m.x, mid, m.z))) { journal.learn('treptoceras', 1); if (!this.errand && this.once('hanger')) hud.tip('<i>Treptoceras</i> hangs in the water with its head down, looking for food as you do. It can jet away faster than you can follow.', 6); }
    community.near = near; const small = community.small; small.puff = sea.silt.puff; small.update(dt, { ...me, speed: this.claws.busy ? 0 : speed, digging: player.digging > 0.5, stealth: speed > this.walk * 1.3 ? 0.25 : 0.9 }, [{ x: b.position.x, z: b.position.z, length: len * 0.5 }], alive && player.altitude < 4, (x, y, z) => playing && this.onScreen(this.probe.set(x, y, z))); if (playing) this.met(small.news);
    if (playing && !hud.busy && !this.errand && life.eaten > 0 && !this.meal) for (const f of this.finds()) { if (!f.eel && !f.star) continue; const name = f.eel ? 'eels' : 'stars'; if (Math.hypot(f.x - me.x, f.z - me.z) < 14 + L * 1.6 && this.onScreen(this.probe.set(f.x, sea.terrain.height(f.x, f.z) + (f.high ?? 1), f.z)) && this.once(name)) { hud.tip(f.eel ? `Those slim swimmers are conodonts. Hold ${key('Space', 'Swim')} to rise level with them, and seize one before they scatter.` : 'A starfish. It is too slow to get away from you. One that stands over a clam makes a double meal.', 6); break; } }
    if (sea.calm && playing) this.linger(dt, near, me.x, me.z); return out;
  }

  private struck(s: Stalker): void {
    const { life, sea, player } = this, soft = life.soft > 0.15, result = life.bite(); if (result === 'safe') return; sea.sound.cue('crack'); this.drop(); this.hit(); s.mind.feed(result === 'hurt' ? 5.5 : 14); const b = s.body.position;
    if (result === 'hurt') { const a = Math.atan2(player.position.x - b.x, player.position.z - b.z), v = this.walk * 2.4; player.velocity.x += Math.sin(a) * v; player.velocity.z += Math.cos(a) * v; sea.hud.tip('Its spines have wounded you. Another bite before you heal would kill you. Get away!', 7); }
    else { this.dead = true; this.after(() => { if (!life.alive) this.card('Eaten by your own kind', `<p>${soft ? 'You had just moulted, and your new skin was still soft.' : 'Two bites were too many.'}</p><p>Droppings found with a close relative hold broken pieces of its own kind, so they may well have eaten each other.</p>${this.fossilDung}`, life.stage ? 'Start again from your last moult' : 'Start again'); }, 2.4); } this.onSave();
  }
  private starved(): void { const { life } = this; this.drop(); this.onSave(); this.after(() => { if (!life.alive) this.card('You starved', '<p>A hunter this size has to keep eating. Rolled-up trilobites and hard shells cost you time and strength, and small mouthfuls only put hunger off.</p><p>How long <i>Megalograptus</i> could really go without food is not known.</p><p class="proof"><b class="guess">Our guess</b></p>', life.stage ? 'Start again from your last moult' : 'Start again'); }, 1.8); }
  /** The end: held at the mouth of the bigger one, or sunk down on the mud. */
  private carried(dt: number): void {
    const p = this.player; p.velocity.set(0, 0, 0); p.update(dt, { x: 0, z: 0, run: false, swim: false, dig: false }, () => {}); p.tremble = 0; if (!this.dead) return; const b = this.rival.body, r = b.size * 5.4, k = 1 - Math.exp(-6 * dt);
    p.position.x = lerp(p.position.x, b.position.x + Math.sin(b.yaw) * r, k); p.position.z = lerp(p.position.z, b.position.z + Math.cos(b.yaw) * r, k);
  }

  protected weather(p: Phase): void {
    const { hud, sound, calm } = this.sea;
    if (p === 'warning') { sound.cue('danger'); hud.tip(`The light is going and the sea lilies are leaning over. A storm is coming. Stay on the bottom and hold ${key('E', 'Rake')} to dig your spines in.`, 9); }
    if (p === 'surge') hud.tip(`The surge! ${calm ? 'It cannot hurt you in a calm sea, but it can carry you off.' : `Hold ${key('E', 'Rake')} until it passes.`}`, 6);
    if (p === 'clearing') { this.burrows.bare({ x: this.player.position.x, z: this.player.position.z, length: this.life.length * 0.7 }, 5); hud.tip('The water is clearing. The storm has washed worms out of the mud.', 8); }
  }

  private show(threat: number, angle: number): void {
    const { life, player, sea, target: seen } = this, { hud, controls } = sea, storm = sea.community.storm;
    hud.text('stage', `${life.now.name}, ${Math.round(life.length)} cm`); hud.bar('growth', life.moulting > 0 ? life.moulting : life.full); hud.flag('growbar', 'ready', life.ready); hud.flag('moult', 'show', true); hud.flag('energy', 'show', !sea.calm); hud.bar('fuel', life.energy); hud.flag('energy', 'low', life.energy < 0.3);
    hud.text('state', life.moulting > 0 ? 'Shedding your skin' : this.meal ? 'Feeding' : life.soft > 0 ? `${this.hidden ? 'Hidden, soft' : 'Soft'} skin: ${Math.ceil(life.soft * life.softTime)} s` : life.wound > 0 ? `${this.hidden ? 'Hidden, wounded' : 'Wounded'}: ${Math.ceil(life.wound * life.woundTime)} s` : storm.push > 0.3 ? player.digging > 0.5 ? 'Holding on' : 'Dragged by the surge' : life.energy < 0.3 ? 'Starving' : life.wear > 0.05 ? 'Spines bent' : life.ready ? 'Ready to moult' : this.hidden && life.hunted ? 'Hidden' : life.adult ? life.task : `Catches ${life.food} of ${life.now.food}`);
    hud.flag('state', 'bad', !this.hidden && !this.meal && (life.soft > 0 || life.wound > 0 || life.energy < 0.3)); hud.flag('state', 'good', !!this.meal || (this.hidden && life.hunted)); hud.bar('stamina', player.stamina); hud.flag('effort', 'show', player.stamina < 0.98); this.compass(angle, life.alive ? threat : 0);
    if (!controls.enabled) return;
    const low = life.energy < 0.35; if (low !== this.hungry) { this.hungry = low; if (low && !sea.calm && !life.ready) sea.sound.cue('danger'); } const need = life.now.food - life.food, news = NEWEST[life.stage];
    if (this.foe && life.soft <= 0.4 && threat > 0.7 && !this.claws.busy) hud.tip(`Now! Press ${key('F', 'Seize')} to strike back.`, 0.4);
    else if (life.ready) hud.tip(`${sea.calm || this.hidden ? 'Hold' : 'Get close beside something solid, then hold'} ${key('F', 'Seize')} to shed your skin.`);
    else if (this.meal) hud.tip(''); else if (life.eaten === 0) hud.tip(seen && !seen.shut ? `<i>${seen.name}</i> is within reach. Press ${key('F', 'Seize')}.` : `Walk up to a small trilobite. When an amber ring appears round it, press ${key('F', 'Seize')}.`);
    else if (low && threat === 0) hud.tip(`You are starving. The arrow points to the nearest food. Even a small mouthful helps, or hold ${key('E', 'Rake')} on a raised line in the mud to pull out a worm.`);
    else if (life.stage === 0 && life.eaten < 3 && threat === 0) hud.tip(seen && !seen.shut ? `Press ${key('F', 'Seize')} now.` : `${need} more ${need === 1 ? 'catch' : 'catches'} and you outgrow your skin. An arrow shows food that is out of sight. Walk the last stretch without hurrying, or it will notice you.`);
    else if (threat === 0) hud.tip(this.lesson.update(this.step, life.stage, life.soft > 0) || (news && !this.tried.has(life.stage) && life.soft === 0 && !seen ? news.again : '')); hud.update(this.step);
  }
}
