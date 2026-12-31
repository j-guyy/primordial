import { closest, key, type Sea, type Spot } from './chapter.ts';
import { DeltaLife } from './delta-life.ts';
import { Brood, dimness, FUXIANHUIA_STAGES, PROWLERS, type Child } from './delta.ts';
import { Life, type Saved } from './life.ts';
import { Stalker } from './stalker.ts';
import { deltaFlock } from '../creature/delta.ts';
import type { Flock } from '../creature/kit.ts';
import type { Fins, Steer } from '../creature/swimmer.ts';
import type { DeltaCompany } from '../world/chengjiang.ts';
import type { Dweller } from '../world/dwellers.ts';
import { swing } from '../core/motion.ts';
import { clamp, damp, wrapAngle } from '../core/noise.ts';
import type { Body } from '../world/apart.ts';
import { stalker } from '../world/bodies.ts';

const FULL = 8, FINS: Fins = { cruise: 12, dash: 25, turn: 3.6, climb: 0, keel: 0.62, ceiling: 0.02, dashTime: 1.8, rest: 6, bulk: { front: 3.6, back: 3.6, wide: 1.2, tall: 0.42 } };
interface Follower { child: Child; x: number; y: number; z: number; yaw: number; phase: number; speed: number; pitch: number; turn: number }

/** The sizes from which it digs out worms, and from which it runs down small animals. What it ate at each size is our guess. */
const WORMS = 1, SMALL = 2;
/** How much mud its mouth holds, in meals, how long it takes to swallow, and how long it can stir up mud before the cloud gives it away, in seconds. All of it is a guess. */
const MOUTH = 1.4, SWALLOW = 0.7, SHOWS = 4.5;

/** One life as Fuxianhuia: sweep the mud for food, dig in when the river floods, and look after four young. */
export class FuxianhuiaLife extends DeltaLife {
  readonly id = 'fuxianhuia'; readonly buttons = { swim: 'Gather', dig: 'Sweep', action: 'Moult', dash: 'Run' }; readonly keys = 'E sweep or dig in, Space gather young, Shift run, F moult'; readonly life: Life; protected override readonly moults = true;
  brood: Brood | null = null; readonly followers: Follower[] = []; private babies: Flock; private raider = new Stalker({ ...PROWLERS.isoxys, sight: 24, stare: 2.2 }); private raid: Flock; private target: Child | null = null; private tilt = 0; private sweeping = 0; private sound = 0; private gathered = false; private brooded = 0; private barren = 0; /** Mud in its mouth, and how far it has got with swallowing it. */ private mouth = 0; private gulp = 0; private worm: Dweller | null = null; private chewing = 0;
  constructor(sea: Sea<DeltaCompany>, saved: Partial<Saved> | null) {
    super(sea, 'fuxianhuia', FULL, FINS, 1.9); this.life = new Life(saved, FUXIANHUIA_STAGES); this.done = this.life.adult; this.hide = `Stop and hold ${key('E', 'Sweep')} to dig in, or run aside when it comes.`; this.after_ = 'The flood is over. It has laid fresh mud, full of food, over everything you had swept.';
    this.babies = deltaFlock('fuxianhuia', 4, 0.8); this.raid = deltaFlock('isoxys', 1, 1); this.root.add(this.babies.mesh, this.raid.mesh); this.begin(true);
  }
  protected override get start(): number { return 0.7; }
  override get young(): number { return this.brood?.here.length ?? 0; }
  override forage() { const S = this.life.stage; if (this.life.adult) return null; this.goal = ['Fresh mud', 'Worm', 'Kunmingella'][Math.min(S, SMALL)]; return S < WORMS ? this.untouched() : closest(this.player.position, this.sea.community.small.list.filter((t) => t.gone <= 0 && !t.held && (t.id === (S >= SMALL ? 'kunmingella' : 'cricocosmia')))); }
  /** At the first size food lies in all mud, so the arrow shows only where this mud is spent or poor: the closest patch it has not swept, or the rich mud towards the river. */
  private untouched(): Spot | null {
    const p = this.player.position, T = this.sea.terrain, at = (x: number, z: number) => ({ x, y: T.height(x, z), z }); if (dimness(p.x) > 0.5) return at(-60, p.z); if (this.barren < 0.8 && !this.patch) return null;
    const S = this.sea.community.swept, clean = (x: number, z: number) => [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].every(([a, b]) => !S.has(x + a, z + b)); if (this.patch && this.barren === 0) this.patch = null; if (this.patch && clean(this.patch.x, this.patch.z)) return this.patch; if (this.barren < 0.8) return (this.patch = null);
    for (let d = 5; d < 45; d += 4) for (let k = 0; k < 8; k++) { const a = this.player.yaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.785, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (dimness(x) < 0.5 && clean(x, z)) return (this.patch = at(x, z)); } return null;
  }
  private patch: Spot | null = null;
  protected settle(): void { this.letGo(); this.part = this.mouth = this.gulp = this.stir = 0; this.act = 0; this.brood = null; this.followers.length = 0; if (this.life.adult) this.hatch(); }
  private letGo(): void { if (this.worm) this.worm.held = false; this.worm = null; }
  protected override lost(): void { this.letGo(); this.brood = null; this.followers.length = 0; }
  protected override effort(): number { return clamp(this.player.speed / 3) * (this.player.dashing ? 1.15 : 0.9) + 0.04; }

  protected steer(dt: number, playing: boolean): Steer {
    const { life, sea, player } = this, c = sea.controls, i = c.read(), able = playing && life.alive, moult = able && life.ready && c.holding('KeyF', 'moult'); if (life.moult(dt, moult)) { life.soft = 0.7; sea.sound.cue('crack'); this.bigger('Moulted', ' Your new skin is soft for a while.'); if (life.adult) this.hatch(); }
    const go = Math.hypot(i.x, i.z) > 0.05, dig = able && i.dig && !moult; this.gathered = able && i.swim; this.sweeping = damp(this.sweeping, dig && go ? 1 : 0, 9, dt); this.sheltered = clamp(this.sheltered + (dig && !go ? dt / 0.9 : -dt / 0.4)); player.pace = (1 - 0.4 * this.sweeping) * (1 - 0.25 * life.soft) * (this.gathered ? 0.45 : 1);
    if (moult || (dig && !go)) return { x: 0, z: 0, up: 0, dash: false }; return { x: i.x, z: i.z, up: 0, dash: c.dash && !dig };
  }
  protected live(dt: number, playing: boolean): void {
    const { life, player, sea } = this, { community: C, terrain, silt } = sea, p = player.position, L = life.length, s = Math.sin(player.yaw), c = Math.cos(player.yaw), r = 0.45 + L * 0.13; let got = 0;
    if (playing && life.alive && this.sweeping > 0.5 && player.speed > 1 && this.mouth < MOUTH) {
      const x = p.x + s * L * 0.42, z = p.z + c * L * 0.42, n = C.swept.sweep(x, z, r); terrain.dig(x, z, r * 1.15, 1.7 * dt * (1 + L * 0.2), 0.2 + L * 0.055); if (Math.random() < dt * 14) silt.puff(x, terrain.height(x, z) + 0.1, z, 0.16 + L * 0.035);
      // The bright mud by the river is full of food; the dark mud far out has little.
      got = n * (0.14 / (1 + L * 0.22)) * (1 - 0.65 * dimness(p.x)); this.barren = n ? 0 : this.barren + dt; if (got > 0) { this.mouth = Math.min(MOUTH, this.mouth + got); if ((this.sound -= dt) < 0) { this.sound = 0.3; sea.sound.step(0.5, 1.6); } }
    }
    // It has to stop scooping to swallow. Whoever goes on and on also raises a cloud of mud that hunters can see from afar.
    const scoops = this.sweeping > 0.5; this.stir = clamp(this.stir + (scoops && player.speed > 1 ? dt / SHOWS : -dt / 1.3)); if (scoops || !life.alive) this.gulp = 0;
    else if (this.mouth > 0 && playing && (this.gulp += dt) > SWALLOW) { this.part += this.mouth; if (this.mouth > MOUTH * 0.6) sea.sound.cue('eat'); this.mouth = this.gulp = 0; while (this.part >= 1) { this.part -= 1; this.fed(); if (life.ready) { sea.sound.cue('find'); sea.hud.tip(this.ripe(), 7); } } }
    if (this.stir >= 1 && playing && !life.adult && !sea.calm && this.once('plume')) sea.hud.tip(`You have stirred up a big cloud of mud, and hunters can see it from far away. Let go of ${key('E', 'Sweep')} until it settles.`, 6);
    if (playing && life.alive) this.prey(dt, s, c);
    if (this.sheltered > 0.3 && this.sheltered < 1 && life.alive) { terrain.dig(p.x, p.z, L * 0.42, dt * 1.2, 0.12 + L * 0.035); if (Math.random() < dt * 16) silt.puff(p.x, p.y, p.z, 0.35); }
    // Follow the slope under the body.
    const h = L * 0.35, at = (d: number) => terrain.height(p.x + s * d, p.z + c * d); if (life.alive) p.y = Math.max(p.y - 9 * dt, (at(h) + at(-h) + at(0)) / 3 + FINS.keel * player.size, at(0) + L * 0.03); const slope = Math.atan2(terrain.height(p.x + s * h, p.z + c * h) - terrain.height(p.x - s * h, p.z - c * h), 2 * h); this.tilt = damp(this.tilt, slope, 10, dt); player.pitch = this.tilt; this.roll = damp(this.roll, Math.atan2(terrain.height(p.x - c * h * 0.4, p.z + s * h * 0.4) - terrain.height(p.x + c * h * 0.4, p.z - s * h * 0.4), h * 0.8), 8, dt);
    this.act = damp(this.act, this.sweeping > 0.3 ? 0.5 + 0.5 * Math.sin(performance.now() / 120) : 0.1, 12, dt); this.hidden = life.alive && this.sheltered > 0.85; this.state = this.hidden ? 'Dug in' : this.worm ? 'Pulling out a worm' : this.sweeping > 0.5 ? (this.mouth >= MOUTH ? 'Mouth full: let go' : this.stir >= 1 ? 'Your mud cloud shows' : this.barren > 0.6 ? 'Already swept clean' : 'Sweeping for food') : this.mouth > 0 ? 'Swallowing' : '';
    this.rear(dt, playing, got);
  }
  protected override gauge() { const g = super.gauge(); return g.show || this.life.adult && !this.mouth ? g : { label: 'Mouth', level: this.mouth / MOUTH, show: true, plain: true }; }
  /** A worm that it sweeps up, and small animals that it runs into. */
  private prey(dt: number, s: number, c: number): void {
    const { life, player, sea } = this, { community: C, terrain, silt } = sea, p = player.position, L = life.length, x = p.x + s * L * 0.46, z = p.z + c * L * 0.46; if (life.adult || life.ready) { this.letGo(); return; }
    if (this.worm) {
      const t = this.worm, k = clamp(this.chewing / 1.5); this.chewing -= dt; C.small.hold(t, { x: x + c * Math.sin(this.chewing * 9) * 0.12 * t.length, y: terrain.height(x, z) + 0.25, z: z - s * Math.sin(this.chewing * 9) * 0.12 * t.length }, 0.12 + 0.88 * k, player.yaw + 0.5 + Math.sin(this.chewing * 11) * 0.35); if (Math.random() < dt * 9) silt.puff(x, terrain.height(x, z) + 0.2, z, 0.3);
      if (this.chewing <= 0) { this.worm = null; C.small.take(t); sea.sound.cue('eat'); if (life.stage === WORMS) this.lesson.used(); this.swallowed(t.id, 2); } return;
    }
    if (life.stage >= WORMS && this.sweeping > 0.5) { const t = C.small.quarry(['cricocosmia'], { x, y: terrain.height(x, z), z }, 0.8 + L * 0.2); if (t) { this.worm = t; this.chewing = 1.5; terrain.dig(t.x, t.z, 1.4, 0.5, 0.5); silt.puff(t.x, t.y + 0.3, t.z, 0.6); return; } }
    if (life.stage >= SMALL && player.dashing) { const t = C.small.quarry(['kunmingella'], { x, y: p.y + 0.4, z }, 1.4 + L * 0.18); if (t) { C.small.take(t); sea.sound.step(1.2, 2); silt.puff(x, p.y + 0.3, z, 0.3); this.scooped++; this.part += 0.5; if (this.scooped > 2 && life.stage === SMALL) this.lesson.used(); if (this.part >= 1) { this.part -= 1; this.swallowed(t.id, 1); } } }
  }
  private scooped = 0;
  private swallowed(id: string, worth: number): void { const { sea, life } = this; sea.journal.learn(id, 1); sea.journal.learn(id, 2); this.fed(worth); if (life.ready) { sea.sound.cue('find'); sea.hud.tip(this.ripe(), 7); } }
  protected override readonly crawls = true;
  override *outlines(): Generator<Body> {
    yield* super.outlines(); if (!this.brood) return; const prey = this.followers.find((f) => f.child === this.target); if (prey) yield stalker('isoxys', this.raider, 3, prey);
    // The young may crowd in under it.
    for (const f of this.followers) if (f.child.state === 'here') { const L = f.child.length; yield { at: f, x: f.x, y: f.y, z: f.z, yaw: f.yaw, pitch: 0, front: L * 0.5, back: L * 0.5, wide: L * 0.16, tall: L * 0.06, floor: true, touches: this.gathered ? [this.player.position] : [] }; }
  }
  protected override draw(): void { const q = this.player.position, y = q.y; q.y -= this.sheltered * this.life.length * 0.09; super.draw(); q.y = y; }

  private hatch(): void {
    const p = this.player.position, a = this.player.yaw; this.brood = new Brood(); this.followers.length = 0; this.brood.young.forEach((child, i) => this.followers.push({ child, x: p.x - Math.sin(a) * (5 + i) + (i - 1.5) * 1.6, y: p.y, z: p.z - Math.cos(a) * (5 + i), yaw: a, phase: i * 2, speed: 0, pitch: 0, turn: 0 })); this.raider.begin(p.x, p.z, 60, (x, z) => this.sea.terrain.height(x, z)); this.raider.spare(8); this.target = null;
  }
  /** The young walk behind, eat what it stirs up, and crowd in under it when it gathers them. */
  private rear(dt: number, playing: boolean, got: number): void {
    const { player, sea, life, brood } = this, { terrain, hud, journal, sound } = sea, p = player.position, s = Math.sin(player.yaw), c = Math.cos(player.yaw); this.followers.forEach((f, i) => {
      const on = !!brood && f.child.state === 'here'; if (!on) { this.babies.set(i, f, 0, 0, 0, 0, 0); return; }
      const side = i % 2 ? 1 : -1, back = this.gathered ? (i < 2 ? 1 : -1.4) : -(4.4 + Math.floor(i / 2) * 2.4), out = side * (this.gathered ? 0.8 : 1.5), tx = p.x + s * back + c * out, tz = p.z + c * back - s * out, dx = tx - f.x, dz = tz - f.z, d = Math.hypot(dx, dz);
      // Close to its place it looks where the big one looks, and it settles instead of stopping dead.
      f.turn = swing(f.turn, wrapAngle(Math.atan2(dx + s * 0.9, dz + c * 0.9) - f.yaw), 5 * clamp(0.25 + f.speed / 3), 26, dt); f.yaw += f.turn * dt; f.speed = damp(f.speed, clamp((d - 0.2) * 2.2, 0, 21) * clamp(0.4 + Math.cos(Math.atan2(dx, dz) - f.yaw), 0, 1), 6, dt); f.x += Math.sin(f.yaw) * f.speed * dt; f.z += Math.cos(f.yaw) * f.speed * dt; if (d > 90) { f.x = tx; f.z = tz; }
      f.y = terrain.height(f.x, f.z) + f.child.length * 0.078; f.phase += dt * f.speed / f.child.length * 9; this.babies.set(i, f, f.child.length, f.yaw, 0, f.phase, clamp(f.speed / 2) + 0.05, got > 0 && d < 9 ? 0.6 : 0, clamp(f.turn * 0.05, -0.15, 0.15));
      if (playing && got > 0 && !this.gathered && Math.hypot(f.x - p.x, f.z - p.z) < 11 && brood!.feed(f.child, got * 1.15)) { sound.cue('find'); hud.toast('<b>Half grown</b> One of your young can look after itself now.', 5); }
    });
    if (!brood) { this.raid.set(0, this.raider, 0, 0, 0, 0, 0); return; } brood.update(dt); life.goal = brood.fed; life.task = `Raising ${brood.here.length} young`;
    // An Isoxys that is after the young, and never after you.
    const left = brood.here; if (!this.target || this.target.state !== 'here') this.target = left[Math.floor(Math.random() * left.length)] ?? null; const f = this.followers.find((q) => q.child === this.target), R = this.raider, before = R.mood, close = f && Math.hypot(f.x - p.x, f.z - p.z) < 4.2;
    if (f) {
      const wanted = playing && life.alive && !sea.calm && sea.community.flood.murk < 0.4, took = R.update(dt, { x: f.x, y: f.y + 0.2, z: f.z, vx: Math.sin(f.yaw) * f.speed, vz: Math.cos(f.yaw) * f.speed, length: f.child.length, speed: Math.max(4, f.speed), hidden: !!close && (this.gathered || this.hidden), wanted }, (x, z) => terrain.height(x, z), 34);
      if (Math.hypot(R.x - p.x, R.z - p.z) > 130) R.begin(p.x, p.z, 70, (x, z) => terrain.height(x, z)); if (before === 'roam' && R.mood === 'notice') { sound.cue('danger'); journal.learn('isoxys', 1); hud.tip(`An <i>Isoxys</i> is after your young. Hold ${key('Space', 'Gather')} to gather them under you, and let go once it has missed: they cannot eat there.`, 5); }
      if (R.mood !== 'roam') this.compass(Math.atan2(R.x - p.x, R.z - p.z), Math.max(0.4, R.level)); if (took) { brood.lose(f.child); this.hit(); sound.cue('crack'); hud.tip(left.length > 1 ? 'It has taken one of your young. The others are still with you.' : 'It has taken the last of your young.', 5); }
    }
    R.show(dt, { rate: 9.4, open: 0.35 }); this.raid.set(0, R, f ? 3 : 0, R.yaw, R.pitch, R.phase, R.effort, R.act, R.bend(0.15), R.lean);
    if (brood.over && playing && life.alive) { const raised = brood.raised; this.brood = null; this.followers.length = 0; this.brooded++; this.after(() => { if (life.alive) this.reared(raised); }, 2.5); }
  }
  private reared(raised: number): void {
    this.grown(raised ? `<p>${raised === 1 ? 'One of your four young has' : raised === 4 ? 'All four of your young have' : `${raised === 2 ? 'Two' : 'Three'} of your four young have`} grown big enough to live alone. For an animal in this sea, that is a good life.</p>` : '<p>None of the four has made it this time. In a sea full of hunters, most young never grew up. Your life was not wasted: you swept the mud, grew, and got them this far.</p>', 'Keep sweeping');
    document.getElementById('cardtitle')!.textContent = raised ? 'Your young have grown' : 'Your young are gone';
    document.getElementById('cardtext')!.insertAdjacentHTML('beforeend', this.proof({ text: 'One grown animal was found with four small ones beside it, and a 2018 study read that as care for its young. A 2026 study doubts it.', evidence: 'guess', source: ['Fu and others, 2018', 'https://doi.org/10.1186/s12862-018-1262-6'] }));
  }
  protected adult(): void { if (this.brood) this.sea.hud.tip(`Four young have hatched and follow you. They eat what you stir up. Sweep with ${key('E', 'Sweep')}, and hold ${key('Space', 'Gather')} to gather them when a hunter comes.`, 9); }
  protected override rescue(above: number): string { return this.haven!.way === this.river ? super.rescue(above) : `${this.sea.community.flood.phase === 'ceiling' ? 'The water here will soon be too fresh for you.' : 'The water here is too fresh for you.'} Stand still and hold ${key('E', 'Sweep')} to dig in, or follow the blue arrow to salt water.`; }
  protected advice(threat: number): string {
    const l = this.life; if (threat > 0.3) return ''; if (l.ready) return this.ripe(); if (this.mouth >= MOUTH && this.sweeping > 0.5) return `Your mouth is full. Let go of ${key('E', 'Sweep')} to swallow.`; if (l.stage === 0 && l.eaten < 3 && this.mouth > 0 && this.sweeping <= 0.5) return 'Swallowing. Then scoop up the next mouthful.'; if (l.stage === 0 && l.eaten < 2) return this.sweeping > 0.5 ? 'Good. Keep moving over mud you have not touched yet, until your mouth is full.' : `Hold ${key('E', 'Sweep')} while you walk to sweep up mud. There is food in it, most of all near the river.`;
    if (this.barren > 1 && this.sweeping > 0.5) return 'You have already cleaned this patch. Turn to fresh mud.'; if (l.adult && this.brood && this.brooded === 0 && this.brood.young.every((y) => y.food < 1)) return `Your young eat what you stir up. Walk and hold ${key('E', 'Sweep')}.`; return '';
  }
}
