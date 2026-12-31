import * as THREE from 'three/webgpu';
import { Chapter, closest, key, touch, type Sea, type Spot } from './chapter.ts';
import { clearing, basin, bed, crack, Day, EURYPTERUS_STAGES, Herd, inland, screened, type Fellow, type Husk } from './lagoon.ts';
import { Life, type Saved } from './life.ts';
import type { Mark } from './legacy.ts';
import { Lesson } from './sizes.ts';
import { Swimmer, type Fins } from '../creature/swimmer.ts';
import { bertie, type Kind } from '../creature/bertie.ts';
import { push, type ScorpionBody } from '../creature/scorpions.ts';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import type { Body } from '../world/apart.ts';
import { swimmer } from '../world/bodies.ts';
import type { Hunter, LagoonCompany, News } from '../world/bertie.ts';
import { $ } from '../ui/hud.ts';
import { mode } from './mode.ts';

const FULL = 20, FINS: Fins = { cruise: 46, dash: 112, turn: 3.7, climb: 34, keel: 1.08, ceiling: 100, dashTime: 1.7, rest: 4.2, bulk: { front: 9, back: 7.4, wide: 2, tall: 0.8 } };
const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>', GIANT = '<i>Acutiramus</i>', LURKER = '<i>Dolichopterus</i>';
/** Seconds that its strength lasts on the shelf when the water there is at its saltiest, and that it takes to come back in the deep. */
const LASTS = 15, BACK = 4.5;
/** Where it has gone out of sight: under an empty skin, in a crack, under a grown one, behind a mound, or merely flat on the mud. */
interface Nook { kind: 'husk' | 'crack' | 'friend' | 'mound' | 'flat'; x: number; z: number; husk?: Husk; fellow?: Fellow; t: number; /** Whether the keys have been let go since. */ free: boolean }

/** One life as Eurypterus: small and fed by the crumbs of the grown ones, then a chaser of what lives under empty skins, then a raider of salt pools, and at last one of a great crowd on the night when all of them shed their skins. */
export class EurypterusLife extends Chapter<LagoonCompany> {
  readonly id = 'eurypterus'; readonly buttons = { swim: 'Swim up', dig: 'Hide', action: 'Shed skin', dash: 'Row' }; readonly keys = 'Shift row hard, Space swim up, E hide, F shed your skin'; override readonly sweep = 1.1;
  readonly life: Life; readonly player: Swimmer; override readonly roam = { near: 14, far: 150, edge: 860 }; protected override readonly lesson = new Lesson('eurypterus');
  nook: Nook | null = null; /** Bits of food towards the next whole meal. */ private part = 0; /** How much of its strength the salt has left it. */ strength = 1; private art: Kind; private body: ScorpionBody; private fins: Fins; private mouth = new THREE.Vector3(); private down = false; private held = 0; private feeding = 0; private jolt = 0; private bump = 0; private felt = 0; private beat = 0; private stage3 = 0; private exposed = 0;
  override get resting(): boolean { return this.night; }
  /** The night after a moult, and whether the player has to live through it again. */ night = false; private nightlong = 0; private again = false; /** How often it has been caught on this night. */ private tries = 0; private finish = -1; private done = false;
  constructor(sea: Sea<LagoonCompany>, saved: Partial<Saved> | null) {
    super(sea); this.life = new Life(saved, EURYPTERUS_STAGES); this.done = this.life.adult; this.fins = { ...FINS }; this.player = new Swimmer(this.fins, sea.terrain, sea.solids); this.art = bertie('eurypterus', 1, 1.8); this.art.troupe.room = 0.2; this.body = this.art.animal() as ScorpionBody; this.root.add(this.art.troupe.mesh); this.begin(true);
  }
  get view() { const p = this.player, at = this.laid >= 0 ? this.rest : p.position; return { position: at, yaw: this.laid >= 0 ? this.restYaw : p.yaw, scale: Math.pow(this.life.length / 8, 0.86), steps: 0, weight: 0, digging: 0, swimming: clamp(p.speed / 50) }; }
  get dangers() { const p = this.player; return [this.threat(p.position, p.speed, 1.5 + this.life.length * 0.5)]; }
  *outlines(): Generator<Body> { if (this.life.alive && !this.nook) yield swimmer(this.player, { player: true }); }
  private ground = (x: number, z: number) => this.sea.terrain.height(x, z);
  private far(): void { const s = this.view.scale; this.roam.far = 100 + 80 * s; this.roam.near = 9 + this.life.length; }
  /** What every size is told at the start of it. */
  private get briefing(): string { return ['', `The grown ones do not wait for you any more. Small animals live under the empty skins. Swim into a skin that trembles, chase what bolts out, and touch it with your head to eat it.`, `Today the water will sink, and turn too salty to stay in. <i>Ceratiocaris</i> get stuck in the hollows up there. Raid them, and be back in the deep before your strength runs out.`, `You are full grown. This evening everyone comes together to shed their skins, and ${GIANT} knows it. Get in among them.`, ''][this.life.stage]; }

  begin(first = false): void {
    const { life, player, sea } = this, C = sea.community, again = this.again && !life.alive; life.restart(); this.again = false; this.nook = null; this.part = this.held = this.exposed = 0; this.strength = 1; this.night = false; this.nightlong = 0; this.finish = -1; this.stage3 = 0;
    if (again) { life.stage--; life.food = life.now.food; life.length = life.now.length; }
    const at = first ? Herd.PLACES[0] : Herd.PLACES.reduce((a, b) => (Math.hypot(a.x - player.position.x, a.z - player.position.z) < Math.hypot(b.x - player.position.x, b.z - player.position.z) ? a : b)); C.herd.to.x = at.x; C.herd.to.z = at.z; C.day.set(again ? 18.2 : life.stage === 3 ? 13 : life.stage === 2 ? 8.4 : 7.2); C.want = C.day.hour; C.day.dry = life.stage === 2 ? 1 : 0.3; C.mode = 'day'; C.watch = 'away'; C.stranded = life.stage === 2;
    // It starts at the edge of the crowd, looking in.
    const { x, z } = clearing(C.lagoon, at, -34 - life.now.length * 2, 62), yaw = Math.atan2(at.x - x, at.z - z); sea.terrain.follow(x, z); player.size = life.now.length / FULL; player.place(x, z, yaw, FINS.keel * player.size); player.speed = 0; this.far(); C.scale = this.view.scale; C.gather(x, z, this.roam.near, this.roam.far, this.roam.edge); this.body.place(x, player.position.y, z, yaw); this.quarry(); this.face((life.stage < 2 ? this.forage() : null) ?? at); sea.controls.pitch = 0.3; this.closeCard();
    if (!first) this.news(4);
  }
  private news(after: number): void { const words = this.briefing; if (words) this.after(() => { if (this.life.alive) this.sea.hud.tip(words, 9); }, after); }

  private get crowd(): { x: number; z: number } { const h = this.sea.community.herd; return h.to; }
  private tall(s: { x: number; z: number }, up = 1): Spot { return { x: s.x, y: this.ground(s.x, s.z) + up, z: s.z }; }
  override forage(): Spot | null {
    const p = this.player.position, C = this.sea.community, l = this.life; if (l.adult || l.ready || this.night) return null;
    if (l.stage === 0) { const c = closest(p, C.crumbs), f = closest(p, C.herd.list.filter((o) => !o.gone && o.mood === 'rake').map((o) => this.tall(o))), d = (o: Spot | null) => (o ? Math.hypot(o.x - p.x, o.z - p.z) : 1e9); /* scraps that lie near, or else whoever is throwing some up */ return d(c) < d(f) + 12 ? c : f; }
    if (l.stage === 1) return closest(p, C.lodgers.loose.length ? C.lodgers.loose.map((r) => this.tall(r)) : C.husks.filter((h) => h.lodger).map((h) => this.tall(h)));
    return null;
  }
  /** The way out of the salt. */
  private wayDown(): { way: number; label: string } | null { const p = this.player.position; if (!this.life.alive || this.strength > 0.5 || basin(p.x, p.z) > 0.25 || this.sea.community.day.salt < 0.2) return null; return { way: Math.atan2(clamp(p.x, -150, 150) - p.x, -300 - p.z), label: 'Deeper water' }; }
  override get errand(): Mark | null {
    const l = this.life, C = this.sea.community, p = this.player.position, to = (s: { x: number; z: number }, label: string) => ({ x: s.x, y: this.ground(s.x, s.z), z: s.z, label }) as Mark; if (!l.alive || l.adult) return null;
    if (this.night) { if (l.stage !== 3 || this.nook || this.hidden) return null; const m = this.mounds(260); return m ? to(m, 'Mounds') : null; }
    if (l.stage === 3) { const m = C.herd.middle, c = C.mode === 'mass' ? m : this.crowd; return C.mode === 'mass' && C.herd.depth(p) < C.siege.need || Math.hypot(c.x - p.x, c.z - p.z) > 100 ? to(c, 'The gathering') : null; }
    if (l.ready) return this.gathered ? null : to(this.crowd, 'The gathering');
    if (l.stage === 2 && C.day.salt > 0.15 && this.strength > 0.75) { const s = closest(p, C.strand.list.filter((o) => o.gone <= 0).map((o) => this.tall(o))); return s ? to(s, 'Stranded') : null; } return null;
  }
  private get gathered(): boolean { const p = this.player.position, c = this.crowd; return Math.hypot(p.x - c.x, p.z - c.z) < 135; }
  /** The nearest mound that is tall enough to hide a grown one. */
  private mounds(reach: number): { x: number; z: number; r: number } | null { const p = this.player.position; let best = null, d = reach; for (const m of this.sea.community.lagoon.mounds) { const k = Math.hypot(m.x - p.x, m.z - p.z) - m.r; if (m.h >= 8 && m.r > 10 && k < d) { d = k; best = m; } } return best; }

  /** Out of sight, whoever looks. */
  get hidden(): boolean { const n = this.nook; return !!n && n.t > 0.25 && (n.kind === 'husk' || n.kind === 'crack' || n.kind === 'friend'); }
  private quarry(): void {
    const { life, player, sea } = this, C = sea.community, p = player.position, n = this.nook, able = sea.controls.enabled && life.alive && !sea.calm && life.grace <= 0 && this.laid < 0;
    C.quarry = { x: p.x, y: p.y, z: p.z, length: life.length, open: able, here: life.alive && sea.controls.enabled, hidden: this.hidden, stir: n ? (n.kind === 'flat' || n.kind === 'mound' ? -0.4 : -0.2) : clamp(player.speed / (this.fins.cruise * Math.sqrt(player.size) * 0.5)), under: n?.kind === 'husk' ? n.husk! : null }; C.me = { x: p.x, z: p.z, length: life.length, shove: player.dashing };
  }

  private leftSkin: Husk | null = null; private leftAt = 0;
  /** Looks for the best place to hide right here. */
  private hide(): void {
    const { life, player, sea } = this, C = sea.community, p = player.position, L = life.length, put = (kind: Nook['kind'], x: number, z: number, more: Partial<Nook> = {}) => { this.nook = { kind, x, z, t: 0, free: false, ...more }; };
    let best: Husk | null = null, d = 6 + L * 1.6; const fx = p.x + Math.sin(player.yaw) * L * 0.6, fz = p.z + Math.cos(player.yaw) * L * 0.6; /* the one it faces, and not the one it has just left */ for (const h of C.husks) { const k = Math.hypot(h.x - fx, h.z - fz) + (h === this.leftSkin && this.felt - this.leftAt < 5 ? 14 : 0); if (h.length >= L * 1.09 && k < d) { d = k; best = h; } }
    if (L <= 6) { const c = crack(C.lagoon, p, 11); if (c && (!best || Math.hypot(c.x - p.x, c.z - p.z) < d)) { put('crack', c.x, c.z); sea.sound.step(0.5, 1.4); return; } const f = C.herd.list.filter((o) => !o.gone && o.up < 1.5).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (f && Math.hypot(f.x - p.x, f.z - p.z) < Math.min(16, d + 4)) { put('friend', f.x, f.z, { fellow: f }); sea.sound.step(0.5, 1.4); return; } }
    if (best) { put('husk', best.x, best.z, { husk: best }); sea.sound.step(0.7, 0.9); if (this.once('husk')) sea.hud.tip('You are under an empty skin. Nothing that looks for you can see you now. Move to come out.', 4); return; }
    if (L > 13) { const m = this.mounds(14 + L), g = C.giant.raider; if (m) { const a = Math.atan2(m.x - g.x, m.z - g.z), r = m.r + 5; const here = Math.atan2(p.x - m.x, p.z - m.z), way = here + clamp(wrapAngle(a - here), -1.1, 1.1); put('mound', m.x + Math.sin(way) * r, m.z + Math.cos(way) * r); return; } }
    put('flat', p.x, p.z); if (this.once('flat')) sea.hud.tip(L > 13 ? 'You lie flat. That helps a little: its eyes are best at seeing what moves.' : 'You lie flat on the mud. An empty skin would hide you far better.', 4);
  }
  private tuck(dt: number, x: number, z: number): void {
    const n = this.nook!, { player, life } = this, p = player.position, want = Math.hypot(x, z) > 0.35; n.t += dt; if (!want) n.free = true; if ((want && (n.free || n.t > 0.9)) || player.dashing) { if (n.husk) { this.leftSkin = n.husk; this.leftAt = this.felt; } this.nook = null; return; }
    if (n.fellow) { const f = n.fellow; if (f.gone || f.mood === 'flee' || f.up > 4) { this.nook = null; return; } n.x = f.x - Math.sin(f.yaw) * f.length * 0.2; n.z = f.z - Math.cos(f.yaw) * f.length * 0.2; } if (n.husk) { n.x = n.husk.x; n.z = n.husk.z; }
    const yaw = n.fellow ? n.fellow.yaw : n.husk ? (Math.cos(n.husk.yaw - player.yaw) < 0 && n.t < 0.02 ? n.husk.yaw + Math.PI : n.husk.yaw) : player.yaw; p.x = damp(p.x, n.x, 7, dt); p.z = damp(p.z, n.z, 7, dt); const o = Math.cos(yaw - player.yaw) < 0 && n.husk ? Math.PI : 0; player.yaw += wrapAngle(yaw + o - player.yaw) * (1 - Math.exp(-6 * dt)); p.y = damp(p.y, this.ground(p.x, p.z) + this.body.ride * life.length * 0.86, 9, dt); player.speed = damp(player.speed, 0, 9, dt); player.velocity.set(0, 0, 0); player.stamina = Math.min(1, player.stamina + dt / this.fins.rest); player.pitch = damp(player.pitch, 0, 8, dt); player.turn = 0;
  }

  update(dt: number): void {
    if (this.laid >= 0) { this.far(); this.sea.community.scale = this.view.scale; return; }
    const { life, player, sea } = this, { controls, community: C } = sea, playing = controls.enabled, able = playing && life.alive, p = player.position; if (playing) life.update(dt); this.far(); C.scale = this.view.scale; player.size = life.length / FULL; this.felt += dt; this.bump -= dt; this.jolt = Math.max(0, this.jolt - dt * 2);
    const i = controls.read(), press = able && !!i.dig && !this.down; this.down = !!i.dig; if (press) { if (this.nook && this.nook.kind !== 'flat') this.nook = null; else this.hide(); }
    // Rowing drives it on in surges; between strokes it glides.
    const L = life.length, level = C.level, floor = this.ground(p.x, p.z), up = !this.afoot, mass = C.mode === 'mass', thick = mass ? C.herd.depth(p) : 0; this.fins.ceiling = Math.max(1, level - floor - 3 - L * 0.12); player.pace = (up || player.dashing ? 0.84 + 0.42 * push(this.body.stroke) : 0.82) * (life.soft > 0.2 ? 0.85 : 1) * (this.strength < 0.3 ? 0.72 : 1) * lerp(1, 0.55, clamp(thick / 5));
    if (!life.alive) p.y = Math.max(p.y - dt * 6, floor + L * 0.04); else if (this.nook) { player.dashing = false; if (controls.dash && this.nook.t > 0.3) this.nook = null; else this.tuck(dt, i.x, i.z); }
    else { const hold = this.held > 0.05; player.update(dt, playing ? { x: hold ? 0 : i.x, z: hold ? 0 : i.z, up: i.swim ? 1 : -0.9, dash: controls.dash } : { x: 0, z: 0, up: -0.3, dash: false }, sea.near); if (mass) { p.x += C.push.x * dt; p.z += C.push.z * dt; } this.shore(dt, level, L); this.stand(dt, able && !!i.swim, L); }
    this.mouth.set(Math.sin(player.yaw), 0, Math.cos(player.yaw)).multiplyScalar(L * 0.44).add(p); this.feeding -= dt; this.time(dt, able); this.quarry();
    if (able) { this.remind(dt); if (!this.nook && !life.ready && !this.night) { if (life.stage === 0) this.crumb(); if (life.stage === 1) this.tip(); if (life.stage === 2) this.raid(); } while (this.part >= 1 && !life.ready) { this.part -= 1; this.fed(); } this.salt(dt); this.shed(dt); }
    this.haven = this.wayDown(); this.hunted(able); this.draw(dt); this.show(dt, playing); if (this.finish > 0 && (this.finish -= dt) <= 0 && life.alive) this.adult();
  }
  /** Whether it is on its feet, how high its middle then is, and how it leans on a slope. */ private afoot = true; private stood = 0; private lean = 0;
  private stand(dt: number, rising: boolean, L: number): void {
    const { player: q } = this, p = q.position, floor = this.ground(p.x, p.z), ride = this.body.ride * L, high = p.y - floor, was = this.afoot; this.afoot = !rising && high < (was ? L * 0.4 + 5 : ride + L * 0.06 + 0.4); if (!this.afoot) { this.stood = p.y; this.lean = damp(this.lean, 0, 5, dt); return; }
    const r = L * 0.3, s = Math.sin(q.yaw), c = Math.cos(q.yaw), a = this.ground(p.x + s * r, p.z + c * r), b = this.ground(p.x - s * r, p.z - c * r); this.lean = damp(this.lean, clamp(Math.atan2(a - b, r * 2), -0.6, 0.6), 9, dt); if (!was) this.stood = p.y; this.stood = damp(this.stood, Math.max(floor, (a + b) / 2) + ride + (q.dashing ? L * 0.12 : 0), 16, dt); p.y = this.stood; q.velocity.y = 0;
  }
  /** Where the water gets too thin it can go no further. */
  private shore(dt: number, level: number, L: number): void { const p = this.player.position, need = level - 2.5 - L * 0.3; for (let k = 0; k < 12 && bed(p.x, p.z) > need; k++) p.z -= Math.max(0.2, 14 * dt); if (inland(p.x, p.z) > -215 && this.once('shore')) { this.sea.hud.tip('The edge of the water. The small green stalks are <i>Cooksonia</i>, among the first plants on land.', 5); this.sea.journal.learn('cooksonia', 1); } }

  /** Which hour it ought to be, and what that sets going. */
  private time(dt: number, able: boolean): void {
    const { life, sea } = this, C = sea.community, D = C.day, p = this.player.position; if (!able) return;
    if (this.night) {
      this.nightlong += dt; const V = C.vigil, over = this.nightlong > 16 && life.soft <= 0 && (V.phase === 'none' || (V.phase === 'away' && V.t > 4) || this.nightlong > 75); C.want = over ? 30 : Math.min(27.4, 20.4 + this.nightlong * 0.16); C.rate = over ? 1 : 0.55; C.watch = V.phase === 'none' ? 'away' : 'vigil'; C.mode = 'night'; if (over && D.hour < 12) { this.night = false; this.tries = 0; V.stop(); C.watch = 'away'; C.send(); C.mode = 'day'; C.day.dry = life.stage === 2 ? 1 : 0.3; C.stranded = life.stage === 2; C.strand.fill(); C.lurker.off = 0; this.news(1.5); this.lesson.used(); } return;
    }
    if (life.stage === 3) {
      this.stage3 += dt; C.rate = 1.3; const S = C.siege; if (D.hour < 6.9 || (D.hour < 17 && C.mode !== 'mass')) { C.want = 19.4; C.watch = 'away'; C.mode = D.hour > 14 ? 'dusk' : 'day'; return; }
      if (C.mode !== 'mass') { C.mode = 'mass'; C.herd.invite(); C.herd.list.forEach((f) => { f.soft = Math.max(0, f.soft); }); } if (life.ready) { C.want = 29.4; C.watch = 'siege'; return; } C.want = Math.min(26.5, 21 + S.charges * 1.8); if (S.phase === 'none' && Math.hypot(p.x - C.herd.middle.x, p.z - C.herd.middle.z) < 120) { S.begin(life.food); C.watch = 'siege'; C.giant.raider.place(p.x * 0.3, -330, 0); if (this.once('siege')) sea.hud.tip(`Everyone wants to be in the middle. Push in with ${key('Shift', this.buttons.dash)}, and keep others between you and the open water.`, 7); } return;
    }
    if (life.adult) { C.rate = 0.5; C.mode = D.hour > 24 || D.hour < 12 ? 'day' : 'day'; C.watch = 'away'; C.want = D.hour > 12 ? 30 : 9; C.day.dry = 0.3; return; }
    if (life.ready) { C.want = 19.6; C.rate = 1.15; C.mode = 'dusk'; C.watch = 'away'; C.stranded = false; return; }
    if (life.stage === 2) { C.rate = 0.75; C.want = 12.4; C.mode = D.hour > 9.7 ? 'salt' : 'day'; C.watch = 'hunts'; } else { C.rate = 0.55; C.want = Math.min(11.8, Day.by(life.full * 0.7, 0)); C.mode = 'day'; C.watch = 'away'; }
  }

  /** Small: what the grown ones rake up is more than they can catch. */
  private crumb(): void {
    const { life, sea } = this, C = sea.community, reach = 1.7 + life.length * 0.42; let got = 0; for (let k = C.crumbs.length - 1; k >= 0; k--) { const c = C.crumbs[k]; if (Math.hypot(c.x - this.mouth.x, (c.y - this.mouth.y) * 0.45, c.z - this.mouth.z) > reach) continue; C.crumbs.splice(k, 1); got++; } if (!got) return; this.feeding = 0.6; this.part += got * 0.2; sea.sound.step(0.5, 2.3); if (this.once('crumb')) sea.hud.tip('Got some. Stay close to the big ones: whatever they rake up, you can snatch.', 5);
  }
  /** Seconds without a catch, and how many were on the run a moment ago. */ private idle = 0; private ran = 0;
  /** Half grown: it tips over empty skins and runs down what lived under them. */
  private tip(): void {
    const { life, sea, player } = this, C = sea.community, L = life.length, p = player.position; if (player.altitude < L * 0.6 + 1.5 && player.speed > 5) for (const h of C.husks) { if (h.tip > 0.25 || Math.hypot(h.x - this.mouth.x, h.z - this.mouth.z) > h.length * 0.27 + 1) continue; const r = C.lodgers.nudge(h, p, 15 + player.speed * 0.5); sea.sound.step(0.8, 0.7); C.puff(h.x, this.ground(h.x, h.z) + 0.8, h.z, h.length * 0.22); if (r) { sea.sound.cue('find'); if (this.once('bolt')) sea.hud.tip(`There it goes! Follow it, hold ${key('Shift', this.buttons.dash)} to row faster, and touch it with your head to eat it.`, 4); } else if (this.once('empty')) sea.hud.tip('Nobody at home. Look for a skin that trembles, with something small peeping out.', 5); break; }
    /* small ones out in the open will do as well, though they are only half a meal */ for (const t of C.small.list) if ((t.id === 'naraoia' || t.id === 'diploaspis') && t.gone <= 0 && !t.held && Math.hypot(t.x - this.mouth.x, (t.y - this.mouth.y) * 0.6, t.z - this.mouth.z) < L * 0.2 + 1.2) { C.small.take(t); this.part += 0.5; this.feeding = 0.7; this.idle = 0; sea.journal.learn(t.id, 1); sea.journal.learn(t.id, 2); C.puff(t.x, this.ground(t.x, t.z) + 0.6, t.z, 2.5); if (this.once('stray')) sea.hud.tip('That was half a meal. The ones under the trembling skins are worth more.', 4); break; }
    if (C.lodgers.loose.some((r) => Math.hypot(r.x - this.mouth.x, r.z - this.mouth.z) < L)) this.feeding = 0.3; const out = C.lodgers.loose.length, got = C.lodgers.snap(this.mouth, L * 0.24 + 2.2); if (!got) { if (this.ran > 0 && !out && this.once('fled')) sea.hud.tip(`It got away. Be close behind the next one, and hold ${key('Shift', this.buttons.dash)} as soon as it bolts.`, 5); this.ran = out; return; }
    this.ran = out - 1; this.lesson.used(); this.idle = 0; this.feeding = 0.7; sea.journal.learn(got.kind, 1); sea.journal.learn(got.kind, 2); C.puff(got.x, this.ground(got.x, got.z) + 0.6, got.z, 2.5); this.part += 1; if (got.kind === 'proscorpius' && this.once('scorpion')) sea.hud.tip('A <i>Proscorpius</i>, an early scorpion. Whether it lived in the water or beside it is still argued about.', 5);
  }
  /** Nearly grown: what the sinking water has left behind in the hollows. */
  /** Half grown: scraps are no food any more, and whoever has gone without for a while is told again what is. */
  private remind(dt: number): void {
    const { sea, mouth: m } = this, C = sea.community; this.idle += dt; this.goal = this.life.stage !== 1 ? 'Food' : C.lodgers.loose.length ? 'Catch it' : 'Trembling skin'; if (this.life.stage !== 1 || this.night || this.life.ready || sea.hud.danger > 0.3) return;
    if (!this.told.has('grit') && C.crumbs.some((c) => Math.hypot(c.x - m.x, c.y - m.y, c.z - m.z) < 5)) { this.once('grit'); sea.hud.tip('You are too big to live on crumbs now. Your food hides under the skins that tremble.', 5); }
    if (this.idle > 28) { this.idle = 0; sea.hud.tip(`Stay down on the mud and ${touch ? 'steer' : 'swim'} into the middle of a skin that trembles. Something small bolts out: chase it and touch it with your head.`, 7); }
  }
  private raid(): void { const { life, sea } = this, C = sea.community; if (!C.stranded) return; const s = C.strand.near(this.mouth, life.length * 0.26 + 3); if (!s) { if (C.strand.near(this.mouth, life.length * 0.9)) this.feeding = 0.3; return; } C.strand.take(s); this.feeding = 0.7; this.part += 1; this.lesson.used(); sea.journal.learn('ceratiocaris', 1); sea.journal.learn('ceratiocaris', 2); C.puff(s.x, this.ground(s.x, s.z) + 1.5, s.z, 5); if (this.once('raid')) sea.hud.tip('Got it. There are more hollows, but watch your strength. Others are after them too.', 4); }
  private fed(): void { const { life, sea } = this; life.eat(); sea.journal.learn(this.id, 1); if (life.eaten > 0) sea.journal.learn(this.id, 2); sea.sound.cue('eat'); this.onSave(); if (life.ready) { sea.sound.cue('find'); sea.hud.toast('<b>Your skin is getting tight</b> The sun is going down. Your kind comes together to shed.', 5); } }

  /** Too much salt wears it out. No number for the salt itself is shown: the water glitters, and the mud turns white. */
  private salt(dt: number): void {
    const { life, sea } = this, C = sea.community, p = this.player.position, harm = clamp((C.day.salt - 0.35) / 0.4) * (1 - clamp(basin(p.x, p.z) * 5)); if (harm > 0.02 && !sea.calm) this.strength = Math.max(0, this.strength - (dt / LASTS) * harm * mode.air); else this.strength = Math.min(1, this.strength + dt / BACK);
    if (harm > 0.3 && this.once('salt')) sea.hud.tip('The water glitters, and salt is falling out of it. You cannot stay up here for long.', 5); if (this.strength < 0.36 && harm > 0.1 && this.once(`weak${life.food}`)) { sea.sound.cue('danger'); sea.hud.tip('Your strength is going. Down into the deep!', 3); } if (this.strength <= 0) { life.die(); this.fallen('The water turned too salty', '<p>At noon the sun sucked up the shallow water, and what was left was brine. You stayed a little too long.</p><p>The rocks of this lagoon hold salt crystals, so at times it really was too salty for most animals. That it could change so much within one day is made up.</p>'); }
  }

  /** At dusk, among the others, it can shed its skin. */
  private shed(dt: number): void {
    const { life, sea, player } = this, C = sea.community, p = player.position; if (!life.ready) { this.held = 0; return; } const last = life.stage === 3, time = last ? C.day.hour > 27.6 && C.siege.phase === 'won' : C.day.hour > 18 && this.gathered, on = time && sea.controls.holding('KeyF', 'moult') && player.altitude < life.length * 0.5 + 3;
    if (!time && sea.controls.holding('KeyF', 'moult') && this.once('early' + life.stage)) sea.hud.tip(last ? 'Wait for the first light.' : 'Not here, alone. Go to where the others gather.', 3); this.held = on ? this.held + dt : 0; if (on) { this.nook = null; this.jolt = 0.5 + 0.5 * Math.sin(this.felt * 17); } const length = life.now.length, yaw = player.yaw; if (!life.moult(dt, on)) return;
    this.held = 0; this.part = 0; C.shed(p.x, p.z, yaw, length); player.velocity.y = 6; p.x += Math.sin(yaw + 0.6) * length * 0.5; p.z += Math.cos(yaw + 0.6) * length * 0.5; sea.sound.cue('crack'); C.puff(p.x, p.y, p.z, length * 0.5); this.onSave();
    if (life.adult) { life.soft = 0.6; if (!this.done) { this.done = true; sea.journal.learn(this.id, 3); this.finish = 6; } C.watch = 'away'; C.siege.stop(); C.send(); sea.hud.toast('<b>In your last skin</b> The night is over, and you are still here.', 5); return; }
    this.night = true; this.nightlong = 0; C.vigil.begin([4, 4, 5, 6][life.stage], Math.max(0, [0, 0, 3, 2][life.stage] + (life.stage > 1 ? mode.lifts : 0) - (this.tries > 2 ? 3 : this.tries > 1 ? 1 : 0))); C.sharp = [1, 0.8, 0.6, 0.42, 0.25][Math.min(4, this.tries)]; C.leave(C.lurker, 999); const n = C.herd.soft; sea.hud.toast(`<b>${life.now.name}</b> You are ${life.now.length} cm long, and as soft as jelly.`, 4); this.after(() => { if (life.alive && this.night) sea.hud.tip(life.stage === 3 ? 'You are too big for any empty skin now. Get behind a mound, and keep it between you and whatever comes.' : `${n > 1 ? `${n} others are soft too. ` : ''}Get under an empty skin: walk up to a big one and press ${key('E', this.buttons.dig)}.`, 6); }, 1.2);
  }
  private fallen(title: string, html: string, button?: string): void { const { life } = this; this.onSave(); this.nook = null; this.after(() => { if (!life.alive) this.card(title, html + GUESS, button ?? (life.stage ? 'Start again from your last size' : 'Start again')); }, 1.8); }
  private bitten(h: Hunter, how: 'seen' | 'found' | 'rim' = 'seen'): void {
    const { life, player, sea } = this, C = sea.community, p = player.position, soft = life.soft > 0.15; if (life.grace > 0) return; const small = h.id === 'acutiramus' && life.length < 8; if (this.night || small) { life.die(); } else { const b = life.bite(); if (b === 'safe') return; } this.hit(); sea.sound.cue('crack'); C.puff(p.x, p.y, p.z, life.length * 0.6); sea.journal.learn(h.id, 1); sea.journal.learn(h.id, 2);
    if (life.alive) { life.grace = 3; player.stamina = 1; player.velocity.y = 12; const a = Math.atan2(p.x - h.raider.x, p.z - h.raider.z); player.speed = 0; p.x += Math.sin(a) * 6; p.z += Math.cos(a) * 6; this.nook = null; sea.hud.tip(h.id === 'acutiramus' ? 'Its claw closed on the edge of your shell, and slipped off. The next one will not.' : 'Its spines have cracked your shell. Hide until it has healed: a second time would be the end.', 5); return; }
    if (this.night) { this.again = true; this.tries++; const why = how === 'found' ? '<p>It lifted the skin you were lying under. It looks under one after another. While its claws are busy with one, creep to another. It does not notice.</p>' : '<p>You moved while it was looking. Its eyes were large but not very sharp, so what moves is what it finds.</p>'; this.fallen(how === 'found' ? 'Found under a skin' : 'Seen in the dark', `${why}<p>Your new skin was still soft, and there was nothing to hold the claws off.</p>`, 'Try that night again'); return; }
    if (h.id === 'acutiramus') this.fallen('Caught by Acutiramus', life.stage === 3 ? `<p>You were on the rim of the crowd, on the side it came from. ${soft ? '' : 'It takes whoever is easiest to reach.'}</p><p>Living animals from fish to gulls crowd together like this, each trying to have others between itself and danger. That these did is made up.</p>` : `<p>It was as long as a person’s leg, with a row of teeth on each claw. Its eyes were weaker than yours, so scientists think that it went for slow or soft prey.</p>`);
    else this.fallen('Caught by Dolichopterus', '<p>It came in low, drew back, and shot forward in a straight line. Step aside at that moment, or be out of its sight before.</p><p>Its legs were set with long spines, good for raking up small animals. That it ate young <i>Eurypterus</i> is a guess.</p>');
  }

  /** What the two hunters have done since the last frame. */
  private hunted(able: boolean): void {
    const { life, sea, player } = this, { hud, journal, sound, community: C } = sea, p = player.position; let level = 0, angle = 0; const show = (h: Hunter, v: number) => { if (v > level) { level = v; angle = Math.atan2(h.raider.x - p.x, h.raider.z - p.z); } };
    for (const h of C.hunters) { const r = h.raider, d = Math.hypot(r.x - p.x, r.z - p.z), big = h.id === 'acutiramus'; if (h.onMe && r.after) show(h, r.mood === 'lunge' ? 1 : r.mood === 'rear' ? 0.85 : r.mood === 'search' ? 0.3 : 0.55); if (big && d < 380 && (this.night || C.mode === 'mass')) { show(h, C.siege.phase === 'charge' ? 0.9 : 0.22 + 0.2 * clamp(1 - d / 300)); } if (big && able && d < 460) this.pulse(h, d); }
    for (const n of C.news.splice(0)) if (able) this.told_(n, hud, journal, sound); this.compass(angle, life.alive ? level : 0);
  }
  private told_(n: News, hud: Sea['hud'], journal: Sea['journal'], sound: Sea['sound']): void {
    const h = n.hunter, r = h.raider, { life } = this, C = this.sea.community, p = this.player.position, big = h.id === 'acutiramus', d = Math.hypot(r.x - p.x, r.z - p.z), siege = C.watch === 'siege';
    if (n.what === 'seen') { sound.cue('danger'); journal.learn(h.id, 1); if (this.once('seen' + h.id + life.stage)) hud.tip(this.night ? `${GIANT} has seen you! Get out of its sight.` : big ? `${GIANT}! Hide, or get ready to step aside. It does not follow you up into the salt.` : `${LURKER} is after you. Get out of its sight: press ${key('E', this.buttons.dig)} by a skin, ${life.stage ? 'or go behind a mound.' : 'a crack between mounds, or one of the big ones.'}`, 5); }
    if (n.what === 'rears') { sound.thud(0.45, 0, big ? 60 : 110); if (this.once('rears' + h.id)) hud.tip('It draws back: now it will shoot forward in a straight line. Step aside!', 2.2); } if (n.what === 'miss') { if (this.once('missed')) hud.tip('Missed! It needs a moment to turn. Go!', 2.5); } if (n.what === 'bite') this.bitten(h, siege ? 'rim' : 'seen'); if (n.what === 'found') this.bitten(h, 'found');
    if (n.what === 'left') { journal.learn(h.id, 2); if (this.once('left' + h.id)) hud.tip(`${big ? GIANT : LURKER} has lost you, and goes to look for somebody else.`, 4); }
    if (n.what === 'comes') { sound.cue('danger'); hud.tip(life.stage === 1 ? 'Something huge is coming up from the deep. Get under a skin and lie still.' : life.stage === 2 ? 'It looks under one skin after another, and it will get to yours. When its claws hold one up, creep to another skin.' : `Here it comes. Go round the mound as it goes round, and never come out into its view.`, 7); }
    if (n.what === 'lifted') { sound.thud(0.5, 0, 50); if (d < 260 && life.stage === 2) hud.tip('Its claws are full. Now! Creep to another skin.', 2.4); } if (n.what === 'takes') { sound.cue('crack'); journal.learn(h.id, 1); journal.learn(h.id, 2); hud.tip('It has taken one of the others. For tonight it is over.', 5); }
    if (n.what === 'caught') { if (d < 330) { journal.learn(h.id, 1); journal.learn(h.id, 2); if (n.id) journal.learn(n.id, 1); sound.cue('crack'); if (siege) hud.tip('It has taken somebody from the rim.', 3); else if (big && this.once('feast')) hud.tip(`${GIANT} has caught one of the crowd. It will be busy for a while.`, 4); } }
    if (n.what === 'circles') { sound.cue('danger'); journal.learn(h.id, 1); if (this.once('circles')) hud.tip(`${GIANT} is circling. It will charge the rim. See which side it is on, and get others between you and it.`, 6); } if (n.what === 'charges') { sound.thud(0.8, 0, 45); hud.tip('It is charging!', 1.6); }
    if (n.what === 'regroup' || n.what === 'won') { if (life.food < life.now.food) life.eat(); this.onSave(); sound.cue('find'); const left = life.now.food - life.food; if (n.what === 'won' || !left) hud.toast('<b>It gives up</b> The sky is getting light. Now shed your skin for the last time.', 6); else hud.toast(`<b>You are still here</b> The crowd closes up, but it is thinner now. Push deeper in. ${left === 1 ? 'One more charge.' : `${left} more charges.`}`, 4); }
  }
  /** The beat of its paddles can be felt before it is seen. */
  private pulse(h: Hunter, d: number): void { const b = Math.floor(h.body.stroke); if (b === this.beat) return; this.beat = b; const a = Math.atan2(h.raider.x - this.player.position.x, h.raider.z - this.player.position.z), side = Math.sin(this.sea.controls.yaw + Math.PI - a); this.sea.sound.thud(0.5 * (1 - d / 460) ** 1.3, clamp(side, -1, 1), 36); }

  private draw(dt: number): void {
    const { life, player: q, body: b } = this, L = life.length, p = q.position, n = this.nook, high = !this.afoot; b.youth = clamp(1 - (L - 4) / 14); Object.assign(b, { x: p.x, y: p.y, z: p.z, yaw: q.yaw + (this.held > 0 ? 0.05 * this.jolt : 0), pitch: high ? q.pitch * 0.8 : n ? 0 : this.lean, roll: life.alive ? -clamp(q.turn * 0.12, -0.4, 0.4) * (high ? 1 : 0) : 1.1, length: L, swim: life.alive && !n && (high || q.dashing) ? 1 : 0, feed: this.feeding > 0 ? 1 : 0, dead: !life.alive }); b.update(dt, this.ground); this.art.troupe.show(0, b.pose, clamp(life.soft * 1.3 + (life.moulting > 0 ? 0.25 * life.moulting : 0)));
  }
  private advice(): string {
    const { life: l, sea, } = this, C = sea.community, n = this.nook; if (!l.alive || sea.hud.danger > 0.5) return '';
    if (this.night) { if (!n && l.stage < 3) return C.vigil.on ? '' : `Get close to a big empty skin and press ${key('E', this.buttons.dig)}.`; if (n?.kind === 'flat') return 'You are in the open here.'; if (l.stage === 3) return n || !this.mounds(30) ? '' : `Press ${key('E', this.buttons.dig)} to press yourself against the mound.`; return C.vigil.phase === 'wait' ? 'Lie still.' : ''; }
    if (l.ready && l.stage < 3) return C.day.hour > 18 && this.gathered ? (l.moulting > 0 ? 'Your skin is splitting at the front. Keep going.' : `Now you are among them. Hold ${key('F', this.buttons.action)} to climb out of your old skin.`) : this.gathered ? 'Wait among them for the sun to go down.' : '';
    if (l.stage === 0) return l.eaten < 1 ? `Go up to one of the big ones. They rake the mud with their legs, and crumbs fly up. ${touch ? 'Touch' : 'Swim into'} the orange crumbs to eat them.` : l.eaten === 2 ? `When something comes for you, press ${key('E', this.buttons.dig)} next to a big one, a crack or an empty skin.` : '';
    if (l.stage === 3) { if (l.ready) return C.day.hour > 27.6 ? `First light. Hold ${key('F', this.buttons.action)} to climb out of your skin, one last time.` : ''; if (C.mode === 'mass' && C.siege.phase !== 'none' && this.exposed > 1.2) return `You are on the rim. Push in between them: hold ${key('Shift', this.buttons.dash)}.`; } return '';
  }
  private show(dt: number, playing: boolean): void {
    const { life, player, sea: { hud, community: C } } = this, mass = C.mode === 'mass' && life.stage === 3 && !life.ready, deep = mass ? C.herd.depth(player.position) : 0, n = this.nook; this.exposed = mass && deep < C.siege.need ? this.exposed + dt : 0; const label = $('energy').firstChild!, word = mass ? 'Cover' : 'Strength'; if (label.nodeValue !== word) label.nodeValue = word;
    hud.text('stage', `${life.now.name}, ${life.length < 10 ? life.length.toFixed(1) : life.length.toFixed(0)} cm`); hud.bar('growth', life.adult ? life.goal : clamp((life.food + this.part) / life.now.food)); const now = life.ready && (life.stage === 3 ? C.day.hour > 27.6 : C.day.hour > 18 && this.gathered); hud.flag('growbar', 'ready', life.ready); hud.flag('moult', 'show', playing && now); hud.flag('energy', 'show', playing && (mass || this.strength < 0.97)); hud.bar('fuel', mass ? clamp(deep / (C.siege.need + 3)) : this.strength); hud.flag('energy', 'low', mass ? deep < C.siege.need : this.strength < 0.36);
    const hid = this.hidden || (!!n && n.kind === 'mound' && screened(C.lagoon, C.giant.raider, player.position, life.length * 0.3)); hud.text('state', life.wound > 0 && !this.night ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : hid ? { husk: 'Hidden under a skin', crack: 'Hidden in a crack', friend: 'Hidden under a big one', mound: 'Hidden behind a mound', flat: '' }[n!.kind] : this.night ? (life.soft > 0.02 ? 'Your skin is soft' : 'Wait for the morning') : life.adult ? life.task : life.stage === 3 ? (life.ready ? 'First light' : mass && C.siege.phase !== 'none' ? (deep < C.siege.need ? 'On the rim!' : 'In the thick of it') : 'Join the gathering') : life.ready ? 'Ready to shed' : `Food ${life.food} of ${life.now.food}`);
    hud.flag('state', 'bad', (life.wound > 0 && !hid) || (mass && deep < C.siege.need && C.siege.phase !== 'none')); hud.flag('state', 'good', hid); hud.bar('stamina', player.stamina); hud.flag('effort', 'show', player.stamina < 0.98); if (!playing) return; hud.tip(this.advice() || (hud.danger > 0.3 || this.night || life.ready ? '' : this.lesson.update(dt, life.stage, false))); hud.update(dt);
  }
  private adult(): void { this.grown(`<p>You have shed your skin for the last time but one, and lived through all of those nights. Around you lie hundreds of empty skins, and yours are among them.</p>${GUESS}`, 'Keep swimming'); }
  override swept(): void { /* it is long gone by then */ }

  /** The last skin: it lies here, and the animal that wore it swims away. */ private laid = -1; private rest = new THREE.Vector3(); private restYaw = 0; private last: Husk | null = null; private row: { h: Husk; x: number; z: number; yaw: number; tx: number; tz: number; ty: number; late: number }[] = []; private from = new THREE.Vector3(); private leaveYaw = 0;
  override lie(share: number): void {
    const { sea, player, life } = this, C = sea.community, p = player.position; if (share < 0) { if (this.laid >= 0) { this.laid = -1; this.last = null; this.row = []; C.still = false; C.mode = 'day'; player.place(this.rest.x + 20, this.rest.z, this.leaveYaw, 4); } return; }
    if (this.laid < 0) {
      this.nook = null; this.finish = -1; C.still = false; C.watch = 'away'; C.siege.stop(); C.vigil.stop(); C.send(); C.mode = 'salt'; C.day.set(8); C.want = 8; C.stranded = false; C.crumbs.length = 0; this.last = C.shed(p.x, p.z, player.yaw, life.now.length); this.from.copy(p); this.from.y = this.ground(p.x, p.z) + life.length * 0.08; this.leaveYaw = player.yaw + 0.5; this.rest.set(p.x, this.ground(p.x, p.z) + 1, p.z); this.restYaw = player.yaw;
      // The current sweeps it together with the others, into a long line.
      const way = 0.45, dx = Math.sin(way), dz = Math.cos(way), end = { x: p.x + 42, z: p.z + 10 }, others = C.husks.filter((h) => h !== this.last).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); this.row = [this.last, ...others].map((h, i) => { const near = Math.hypot(h.x - p.x, h.z - p.z) < 230, k = i ? (i % 2 ? 1 : -1) * Math.ceil(i / 2) : 0, side = ((i * 0.618) % 1 - 0.5) * 34 * (i ? 1 : 0), tx = end.x + dx * k * 7.5 + dz * side, tz = end.z + dz * k * 7.5 - dx * side; if (!near) { h.x = tx - 270 - (i % 5) * 14; h.z = tz - 60 + (i % 7) * 12; } h.tip = h.vx = h.vz = 0; h.lodger = false; h.wait = 1e9; return { h, x: h.x, z: h.z, yaw: h.yaw, tx, tz, ty: way + Math.PI / 2 + ((i * 0.381) % 1 - 0.5) * 0.9 + (i % 2 ? Math.PI : 0), late: i ? (i % 9) / 30 : 0.02 }; });
    }
    const was = this.laid; this.laid = share; const step = was < 0 ? 0 : clamp(share - was, 0, 0.05) * REST, u = smooth(0.02, 0.4, share), out = smooth(0, 0.07, share), L = life.length, b = this.body, dir = this.leaveYaw + 0.9 * smooth(0.08, 0.3, share), gone = share > 0.42;
    // Out through the front, a moment's rest, and away.
    if (!gone) { const far = out * L * 0.75 + 420 * u * u, x = this.from.x + Math.sin(this.leaveYaw) * out * L * 0.75 + Math.sin(dir) * (far - out * L * 0.75), z = this.from.z + Math.cos(this.leaveYaw) * out * L * 0.75 + Math.cos(dir) * (far - out * L * 0.75); Object.assign(b, { x, z, y: Math.max(this.from.y + 55 * smooth(0.1, 0.4, share), this.ground(x, z) + b.ride * L), yaw: dir, pitch: 0.1 * smooth(0.08, 0.16, share), roll: 0, length: L, swim: share > 0.08 ? 1 : 0, feed: 0, dead: false }); if (step > 0) b.update(step, this.ground); this.art.troupe.show(0, b.pose, clamp(1 - share)); } else this.art.troupe.hide(0);
    for (const r of this.row) { const k = smooth(0.4 + r.late, 0.86 + r.late * 0.35, share); r.h.x = lerp(r.x, r.tx, k); r.h.z = lerp(r.z, r.tz, k); r.h.yaw = r.yaw + wrapAngle(r.ty - r.yaw) * k; r.h.tip = 0.55 * Math.sin(k * Math.PI) * (0.6 + 0.4 * Math.sin(share * 60 + r.late * 90)); } const h = this.last!; this.rest.set(h.x, this.ground(h.x, h.z) + 1, h.z); this.restYaw = this.leaveYaw - 0.5;
  }
}
/** Seconds that the skin lies there before the storm. */
export const REST = 19;
