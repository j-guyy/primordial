import * as THREE from 'three/webgpu';
import { ACUTIRAMUS_STAGES, Ebb, Grazers, Hideout, Moulters, Strike, type Grazer, type Stalker, type Youngster } from './acutiramus.ts';
import { Chapter, closest, key, type Sea, type Spot } from './chapter.ts';
import { basin, bed, clearing, Herd, inland, screened, type Fellow, type Husk } from './lagoon.ts';
import { Life, type Saved } from './life.ts';
import type { Mark } from './legacy.ts';
import { Lesson } from './sizes.ts';
import { Swimmer, type Fins } from '../creature/swimmer.ts';
import { parted } from '../creature/loose-claw.ts';
import { bertie, type Kind } from '../creature/bertie.ts';
import { push, type ScorpionBody } from '../creature/scorpions.ts';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import type { Body } from '../world/apart.ts';
import { swimmer } from '../world/bodies.ts';
import type { Hunter, LagoonCompany, News } from '../world/bertie.ts';
import { $ } from '../ui/hud.ts';

const FULL = 125, FINS: Fins = { cruise: 54, dash: 158, turn: 2.7, climb: 40, keel: 7, ceiling: 90, dashTime: 1.15, rest: 2.6, bulk: { front: 50, back: 48, wide: 11, tall: 5 } };
const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>', GIANT = '<i>Acutiramus</i>', CROWD = '<i>Eurypterus</i>', SHRIMP = '<i>Ceratiocaris</i>';
/** Where the last gathering is: high up on the shelf, a long way from the deep. */
export const HIGH = { x: -120, z: 372 };
/** How long the last skin is watched before the storm, in seconds. */ export const REST = 15;
/** What its claws have closed on. */
interface Catch { grazer?: Grazer; fellow?: Fellow; young?: Youngster; left: number; long: number }

/** One life as Acutiramus: a young one that creeps up on shy shrimps, then a glider among a crowd that sheds its skins, then a searcher under skins in the dark, and at last a giant that has to be off the shelf before the water is. */
export class AcutiramusLife extends Chapter<LagoonCompany> {
  readonly id = 'acutiramus'; readonly buttons = { swim: 'Swim up', dig: 'Lie flat', action: 'Strike', dash: 'Row' }; readonly keys = 'Shift row hard, Space swim up, E lie flat, F strike with your claws'; override readonly sweep = 1.05;
  readonly life: Life; readonly player: Swimmer; override readonly roam = { near: 24, far: 260, edge: 860 }; protected override readonly lesson = new Lesson('acutiramus');
  readonly strike = new Strike(); readonly grazers: Grazers; readonly moulters = new Moulters(); readonly hideout = new Hideout(); readonly ebb = new Ebb();
  private art: Kind; private body: ScorpionBody; private skins: Kind; private skin: ScorpionBody; private fins: Fins; private meal: Catch | null = null; private down = false; private flat = 0; private held = 0; private felt = 0; private beat = 0; private pulled = 0; private lifting: { h: Husk; t: number; done: boolean } | null = null; private wrong = 0; private pause = 0; private idle = 0; private deep = 0; private finish = -1; private done = false;
  constructor(sea: Sea<LagoonCompany>, saved: Partial<Saved> | null) {
    super(sea); this.life = new Life(saved, ACUTIRAMUS_STAGES); this.done = this.life.adult; this.fins = { ...FINS }; this.player = new Swimmer(this.fins, sea.terrain, sea.solids); this.grazers = new Grazers(sea.community.lagoon); this.art = bertie('acutiramus', 1, 2); this.art.troupe.room = 0.12; this.body = this.art.animal() as ScorpionBody; this.skins = bertie('acutiramus', 2, 1.4, true); this.skins.troupe.room = 0; this.skin = this.skins.animal() as ScorpionBody; this.skin.dead = true; for (const i of [0, 1]) this.skins.troupe.hide(i); this.root.add(this.art.troupe.mesh, this.skins.troupe.mesh); this.begin(true);
  }
  get view() { const p = this.player, at = this.laid >= 0 ? this.rest : p.position; return { position: at, yaw: this.laid >= 0 ? this.restYaw : p.yaw, scale: Math.pow(this.life.length / 8, 0.83), steps: 0, weight: 0, digging: 0, swimming: clamp(p.speed / 70) }; }
  get dangers() { const p = this.player; return [this.threat(p.position, p.speed, this.life.length * 0.55)]; }
  *outlines(): Generator<Body> { if (this.life.alive) yield swimmer(this.player, { player: true, touches: this.life.stage ? true : undefined } as never); }
  private ground = (x: number, z: number) => this.sea.terrain.height(x, z);
  private range(): void { const s = this.view.scale; this.roam.far = 130 + 60 * s; this.roam.near = 14 + this.life.length * 0.6; }
  private get cruise(): number { return FINS.cruise * Math.sqrt(this.player.size); }
  /** What the others can notice of it. */
  private get stalker(): Stalker { const p = this.player; return { x: p.position.x, z: p.position.z, length: this.life.length, stir: this.flat > 0.5 ? 0 : p.speed / this.cruise, loud: p.dashing || this.strike.phase === 'lunge' }; }
  /** What every size is told at the start of it. */
  private get briefing(): string { return [`You are a young ${GIANT}, no longer than a forearm. ${SHRIMP} feed at the mud ahead. While their heads are down, creep closer.`, `Evening. The crowd of ${CROWD} is shedding its skins. Your claws slip off hard shell, but whoever turns pale is soft.`, `Night. Young ${CROWD} hide under the empty skins, and you only make out what moves. Go to the skins, then hold quite still and watch.`, `Your last night. The whole crowd is far up on the shelf, soft and slow. Tonight the water runs off. Take four, and be back in the deep before it is gone.`, ''][this.life.stage]; }

  begin(first = false): void {
    const { life, player, sea } = this, C = sea.community; life.restart(); this.strike.stop(); this.drop(); this.flat = this.held = this.wrong = this.idle = 0; this.lifting = null; this.finish = -1; this.down = true; this.prepare(true);
    let at: { x: number; z: number }, yaw: number; const S = life.stage;
    if (S === 0) { [at, yaw] = this.lookout; } else if (S === 1) { const p = this.crowd; at = clearing(C.lagoon, p, -40, -250); yaw = Math.atan2(p.x - at.x, p.z - at.z); } else if (S === 2) { const f = this.field; at = clearing(C.lagoon, f, 30, -190); yaw = Math.atan2(f.x - at.x, f.z - at.z); } else { at = { x: -40, z: -190 }; yaw = S === 3 ? Math.atan2(HIGH.x - at.x, HIGH.z - at.z) : 0; }
    sea.terrain.follow(at.x, at.z); player.size = life.now.length / FULL; player.place(at.x, at.z, yaw, FINS.keel * player.size); this.range(); C.scale = this.view.scale; C.gather(at.x, at.z, this.roam.near, this.roam.far, this.roam.edge); this.prepare(false); if (S === 0) this.grazers.gather(at, yaw); C.giant.full = S === 1 ? 26 : 34; this.body.place(at.x, player.position.y, at.z, yaw); this.quarry(); sea.controls.reset(yaw); sea.controls.pitch = S ? 0.42 : 0.15; this.closeCard();
    void first; this.news(first ? 1 : 2.5);
  }
  /** Sets the hour and the crowd for its size. Before everybody is put in place, and once more after it. */
  private prepare(start: boolean): void {
    const C = this.sea.community, S = this.life.stage, D = C.day; C.grazers = S === 0 ? this.grazers.list : []; C.young = S === 2 ? this.hideout.list : []; C.stranded = false; C.watch = S < 2 ? 'hunts' : 'away'; C.sharp = 1; D.dry = 0; D.ebb = 0; this.ebb.begin(); C.herd.hardens = [34, 15, 34, 14, 34][S]; this.moulters.every = [9, 3.8, 99, 4.4, 9][S]; this.hideout.stop();
    if (start) { const p = S === 3 ? HIGH : S === 2 ? Herd.PLACES[2] : S === 0 ? Herd.PLACES[2] : Herd.PLACES[0]; Object.assign(C.herd.to, p); D.set([8.5, 18.3, 22, 24.2, 8][S]); C.want = D.hour; }
    if (S === 1) { C.mode = 'dusk'; this.moulters.begin(); } else if (S === 2) C.mode = 'night'; else if (S === 3) { C.mode = 'night'; this.moulters.begin(); C.herd.invite(); } else C.mode = 'day';
  }
  private news(after: number): void { const words = this.briefing; if (words) this.after(() => { if (this.life.alive) this.sea.hud.tip(words, 9); }, after); }
  private get crowd(): { x: number; z: number } { return this.sea.community.herd.at; }
  /** An open stretch with nothing in the way, for the first look at the shrimps. */
  private get lookout(): [{ x: number; z: number }, number] { const M = this.sea.community.lagoon.mounds, B = Herd.PLACES[1]; let at = { x: B.x, z: B.z }, yaw = 0, most = -1e9; for (let x = -190; x <= 190; x += 38) for (let z = -20; z <= 230; z += 36) for (let k = 0; k < 12; k++) { const a = k * 0.5236, q = { x: B.x + x, z: z }, e = { x: q.x + Math.sin(a) * 150, z: q.z + Math.cos(a) * 150 }; if (inland(e.x, e.z) > -240 || inland(q.x, q.z) > -240 || basin(e.x, e.z) > 0.05 || basin(q.x, q.z) > 0.05) continue; let room = 60; for (const m of M) for (const t of [-0.25, 0, 0.25, 0.5, 0.75, 1, 1.2]) room = Math.min(room, Math.hypot(lerp(q.x, e.x, t) - m.x, lerp(q.z, e.z, t) - m.z) - m.r); if (room > most) { most = room; at = q; yaw = a; } } return [at, yaw]; }
  /** Where skins lie thickest, for the night. */
  private get field(): { x: number; z: number } { const H = this.sea.community.husks; let best = Herd.PLACES[0], most = -1; for (const p of [Herd.PLACES[0], Herd.PLACES[1]]) { const n = H.filter((h) => Math.hypot(h.x - p.x, h.z - p.z) < 150).length; if (n > most) { most = n; best = p; } } return best; }
  private tall(s: { x: number; z: number }, up = 2): Spot { return { x: s.x, y: this.ground(s.x, s.z) + up, z: s.z }; }
  /** The soft ones that its claws could hold. */ private get pale(): Fellow[] { return this.sea.community.herd.list.filter(Moulters.soft); }

  override forage(): Spot | null {
    const p = this.player.position, l = this.life; if (l.adult || l.ready || this.meal) return null; if (l.stage === 0) return closest(p, this.grazers.groups.map((g) => this.tall(g, 4))); if (l.stage === 1 || (l.stage === 3 && this.ebb.phase !== 'high')) return closest(p, this.pale.map((f) => this.tall(f))); return null;
  }
  /** Where a young one was last seen running, for a few seconds. */ private stirred: { x: number; z: number; until: number } | null = null;
  override get errand(): Mark | null {
    const l = this.life, p = this.player.position, to = (s: { x: number; z: number }, label: string) => ({ x: s.x, y: this.ground(s.x, s.z), z: s.z, label }) as Mark; if (!l.alive || l.adult) return null;
    if (l.ready) return this.home ? null : to({ x: clamp(p.x, -120, 120), z: -280 }, 'Deeper water'); if (l.stage === 2 && !this.hideout.list.length) return to(this.field, 'Empty skins'); if (l.stage === 2 && this.stirred && this.felt < this.stirred.until) return to(this.stirred, 'Something moved'); if (l.stage === 3 && this.ebb.phase === 'high') return to(HIGH, 'The gathering'); if (l.stage === 1 && !this.pale.length && Math.hypot(this.crowd.x - p.x, this.crowd.z - p.z) > 150) return to(this.crowd, 'The crowd'); return null;
  }
  /** In the dark deep, where it can shed in peace. */ private get home(): boolean { const p = this.player.position; return basin(p.x, p.z) > 0.5; }
  private wayDown(): { way: number; label: string } | null { const p = this.player.position; if (this.life.stage !== 3 || !this.life.alive || this.home || this.ebb.low < 0.72) return null; return { way: Math.atan2(clamp(p.x, -120, 120) - p.x, -280 - p.z), label: 'Deeper water' }; }

  private watch(): void { if (this.life.stage !== 2) { this.stirred = null; return; } const p = this.player.position, y = this.sea.community.young.find((o) => o.out && !o.gone && Math.hypot(o.x - p.x, o.z - p.z) < 260); if (y) this.stirred = { x: (y.to ?? y).x, z: (y.to ?? y).z, until: this.felt + 5 }; }
  private quarry(): void {
    const { life, player, sea } = this, C = sea.community, p = player.position, able = sea.controls.enabled && life.alive && !sea.calm && life.grace <= 0 && this.laid < 0;
    C.quarry = { x: p.x, y: p.y, z: p.z, length: life.length, open: able, here: life.alive && sea.controls.enabled, hidden: false, stir: this.flat > 0.5 ? -0.45 : clamp(player.speed / (this.cruise * 1.2)), under: null }; C.me = { x: p.x, z: p.z, length: life.length, shove: player.dashing };
  }
  /** Behind a mound, as seen by the grown one. */
  private get covered(): boolean { const C = this.sea.community, g = C.giant; return this.life.stage < 2 && screened(C.lagoon, g.raider, this.player.position, this.life.length * 0.2); }

  update(dt: number): void {
    if (this.laid >= 0) { this.range(); this.sea.community.scale = this.view.scale; return; }
    const { life, player, sea } = this, { controls, community: C } = sea, playing = controls.enabled, able = playing && life.alive, p = player.position; if (playing) life.update(dt); this.range(); C.scale = this.view.scale; player.size = life.length / FULL; this.felt += dt; this.pause -= dt;
    const i = controls.read(), L = life.length, level = C.level, floor = this.ground(p.x, p.z), depth = level - floor, aground = life.stage === 3 && depth < Ebb.need(L), S = this.strike; this.fins.ceiling = Math.max(1, level - floor - 5 - L * 0.1);
    this.flat = damp(this.flat, able && i.dig && !S.busy ? 1 : 0, 8, dt); this.claws(dt, able);
    const busy = S.phase === 'open' || !!this.lifting || this.held > 0.05, slow = this.meal ? 0.62 : 1, was = player.speed; player.pace = (player.dashing ? 0.8 + 0.5 * push(this.body.stroke) : 1) * slow * (aground ? 0.3 : 1);
    if (!life.alive) p.y = Math.max(p.y - dt * 8, floor + L * 0.04);
    else {
      const lunge = S.phase === 'lunge'; if (lunge) player.speed = S.speed * L; const want = busy || this.flat > 0.4 ? { x: 0, z: 0 } : lunge ? { x: Math.sin(player.yaw), z: Math.cos(player.yaw) } : { x: i.x, z: i.z };
      player.update(dt, playing ? { ...want, up: i.swim ? 1 : -0.9, dash: controls.dash && !lunge && !busy } : { x: 0, z: 0, up: -0.3, dash: false }, sea.near);
      if (lunge) player.speed = S.speed * L; else if (this.flat > 0.4 || busy) player.speed = damp(player.speed, 0, 4, dt);
      // A stroke carries it on for a long way without a sound. A young one is too light for that, but it can stop at once.
      else if (!player.dashing && life.stage && was > this.cruise * 0.9 && !player.blocked) player.speed = Math.max(player.speed, was * Math.exp(-(Math.hypot(want.x, want.z) > 0.1 ? 0.62 : 1.3) * dt)); else if (!life.stage && Math.hypot(want.x, want.z) < 0.1) player.speed = damp(player.speed, 0, 5, dt);
      if (aground && player.speed > 3 && Math.random() < dt * 9) C.puff(p.x + (Math.random() - 0.5) * L * 0.5, floor + 2, p.z + (Math.random() - 0.5) * L * 0.5, L * 0.12); this.shore(dt, level, L); this.stand(dt, able && !!i.swim, L);
    }
    if (able) { this.time(dt); if (!life.ready) this.prey(dt); this.night(dt); this.watch(); this.tide(dt, depth, L); this.shed(dt); } this.eating(dt); this.quarry();
    this.haven = this.wayDown(); this.lower(level); this.goal = life.stage === 0 ? SHRIMP.replace(/<.?i>/g, '') : 'Soft one'; this.hunted(able); this.draw(dt); this.show(dt, playing); if (this.finish > 0 && (this.finish -= dt) <= 0 && life.alive) this.adult();
  }
  /** The lens stays under the surface, and looks along the mud when there is little water left. */
  private lower(level: number): void { const c = this.sea.controls, room = level - 6 - this.view.scale * 1.6 - this.player.position.y, most = Math.asin(clamp((room * 0.8) / Math.max(1, c.distance), 0.03, 0.95)); if (c.pitch > most) c.pitch = damp(c.pitch, most, 4, 1 / 60); }
  private afoot = true; private stood = 0; private lean = 0;
  /** On its feet while it creeps, and off them as soon as it is any faster. */
  private stand(dt: number, rising: boolean, L: number): void {
    const { player: q } = this, p = q.position, floor = this.ground(p.x, p.z), ride = this.body.ride * L, high = p.y - floor, slow = q.speed < this.cruise * 1.12 && !this.strike.busy, was = this.afoot; this.afoot = !rising && slow && high < (was ? L * 0.3 + 4 : ride + L * 0.08 + 0.4); const r = L * 0.3, s = Math.sin(q.yaw), c = Math.cos(q.yaw), a = this.ground(p.x + s * r, p.z + c * r), b = this.ground(p.x - s * r, p.z - c * r); this.lean = damp(this.lean, this.afoot ? clamp(Math.atan2(a - b, r * 2), -0.5, 0.5) : 0, 6, dt); if (!this.afoot) { this.stood = p.y; return; }
    if (!was) this.stood = p.y; this.stood = damp(this.stood, Math.max(floor, (a + b) / 2) + ride - this.flat * L * 0.022, 7, dt); p.y = this.stood; q.velocity.y = 0;
  }
  /** Where the water gets too thin it can go no further. */
  private shore(dt: number, level: number, L: number): void { const p = this.player.position, full = level + this.sea.community.day.ebb, need = full - 4 - L * 0.26; for (let k = 0; k < 12 && bed(p.x, p.z) > need; k++) p.z -= Math.max(0.2, 14 * dt); }

  /** Which hour it ought to be. */
  private time(dt: number): void { const C = this.sea.community, S = this.life.stage, D = C.day; C.rate = 0.6; if (this.life.adult) { C.want = D.hour > 12 ? 30 : 9; C.watch = 'away'; C.rate = 0.5; return; } C.want = this.life.ready ? [18, 21.4, 24, 27.8][S] : Math.max(D.hour, [Math.min(12.5, 8.5 + this.life.full * 3.5), Math.min(19.6, 18.3 + this.life.full * 1.3), Math.min(23.8, 22 + this.life.full * 1.8), Math.min(27.4, 24.2 + this.ebb.low * 3)][S]); void dt; }

  /** The claws: a press opens them, and then they shoot forward. */
  private claws(dt: number, able: boolean): void {
    const { life, player, sea, strike: S } = this, C = sea.community, p = player.position, L = life.length, on = able && sea.controls.holding('KeyF', 'moult'), press = on && !this.down; this.down = on; this.pulled -= dt;
    if (press && !life.ready && !life.adult && !this.meal && !this.lifting && this.held <= 0) { const h = life.stage === 2 ? this.within : null; if (h) { this.lifting = { h, t: 0, done: false }; S.stop(); player.dashing = false; sea.sound.thud(0.4, 0, 60); } else if (S.press()) { this.help(); sea.sound.step(0.9, 0.6); } }
    const e = S.update(dt); if (e === 'lunges') { sea.sound.thud(0.55, 0, 90); C.puff(p.x, this.ground(p.x, p.z) + 1, p.z, L * 0.18); }
    if (S.phase === 'lunge' && !this.meal) this.grab(); if (e === 'miss') this.missed();
  }
  /** Turns a strike a little towards whatever is right in front. */
  private help(): void { const { player, life } = this, p = player.position, L = life.length, list: { x: number; z: number }[] = life.stage === 0 ? this.grazers.list.filter((g) => g.gone <= 0) : life.stage === 2 ? this.hideout.list.filter((y) => y.out && !y.gone) : this.pale; let turn = 0, best = 1e9; for (const o of list) { const d = Math.hypot(o.x - p.x, o.z - p.z), off = wrapAngle(Math.atan2(o.x - p.x, o.z - p.z) - player.yaw); if (d < L * 2.1 && Math.abs(off) < 0.6 && d < best) { best = d; turn = off; } } player.yaw += turn * 0.8; }
  private grab(): void {
    const { life, player, sea, strike } = this, C = sea.community, p = player.position, L = life.length, c = Strike.claws({ x: p.x, z: p.z, yaw: player.yaw }, L), reach = L * 0.14 + 2;
    if (life.stage === 0) { const g = this.grazers.near(c, reach + 3); if (g) { g.held = true; this.take({ grazer: g, left: 1.5, long: 1.5 }); this.grazers.startle(this.grazers.groups[g.group], p); } else for (const t of C.small.list) if (t.id === 'ceratiocaris' && t.gone <= 0 && !t.held && Math.hypot(t.x - c.x, t.z - c.z) < reach + 2) { C.small.take(t); strike.close(); this.eaten('ceratiocaris'); break; } return; }
    if (life.stage === 2) { const y = this.hideout.snap(c, reach + 3); if (y) this.take({ young: y, left: 1.2, long: 1.2 }); return; }
    let hard: Fellow | null = null; for (const f of C.herd.list) { if (f.gone || Math.hypot(f.x - c.x, f.z - c.z) > reach + f.length * 0.28) continue; if (Moulters.soft(f)) { f.mood = 'still'; this.take({ fellow: f, left: 2, long: 2 }); C.herd.scatter(f, 85, 2.2); f.mood = 'still'; this.moulters.nerves = Math.min(0.9, this.moulters.nerves + 0.25); return; } hard = f; }
    if (hard && this.pulled <= 0) { this.pulled = 1; strike.phase = 'spent'; strike.t = 0; player.speed *= 0.3; sea.sound.cue('crack'); C.puff(hard.x, this.ground(hard.x, hard.z) + 2, hard.z, 9); C.herd.scatter(hard, 60, 1.5); this.moulters.nerves = Math.min(0.95, this.moulters.nerves + 0.3); if (this.once('hard')) sea.hud.tip('Your claws slipped off. That one’s shell is hard. Take one that has turned pale.', 5); }
  }
  private take(c: Catch): void { this.meal = c; if (c.young) c.young.held = true; this.strike.close(); this.idle = 0; this.sea.sound.cue('crack'); }
  private missed(): void { if (this.life.stage === 0 && this.once('missed')) this.sea.hud.tip('Missed. Get closer first: about one of your own lengths away is right.', 4); }
  /** Lets go of whatever it holds. */ private drop(): void { const m = this.meal; if (!m) return; if (m.grazer) { m.grazer.held = false; m.grazer.gone = 15; } if (m.fellow) { m.fellow.gone = true; m.fellow.shed = 0; } if (m.young) m.young.held = false; this.meal = null; }
  private eating(dt: number): void {
    const m = this.meal; if (!m) return; const { player, life, sea } = this, L = life.length, p = player.position, c = Strike.claws({ x: p.x, z: p.z, yaw: player.yaw }, L * 0.84), y = p.y - L * 0.02; m.left -= dt;
    for (const o of [m.grazer, m.fellow, m.young]) if (o) { o.x = c.x; o.z = c.z; o.yaw = player.yaw + 1.5 + 0.12 * Math.sin(this.felt * 11); } if (m.fellow) { m.fellow.gx = c.x; m.fellow.gz = c.z; m.fellow.mood = 'still'; m.fellow.t = 9; m.fellow.soft = Math.max(0.5, m.fellow.soft); }
    if (m.left > 0) return; const id = m.grazer ? 'ceratiocaris' : 'eurypterus'; sea.sound.step(0.8, 0.7); sea.community.puff(c.x, y, c.z, 4 + L * 0.05); this.drop(); this.eaten(id);
  }
  private eaten(id: string): void {
    const { life, sea } = this, n = life.food; life.eat(); sea.journal.learn(id, 1); sea.journal.learn(id, 2); sea.journal.learn(this.id, life.eaten > 1 ? 2 : 1); sea.sound.cue('eat'); this.lesson.used(); this.idle = 0; this.onSave(); this.wrong = 0; if (life.stage === 2) { this.pause = 1; this.hideout.stop(); }
    if (life.ready) { sea.sound.cue('find'); sea.hud.toast(life.stage === 3 ? '<b>You are full</b> Now get off the shelf, before the water does.' : '<b>Your skin is getting tight</b> Go down into the deep to shed it.', 5); } else if (life.stage === 0 && n === 0) sea.hud.tip('Caught. They will settle down again further off, and so will you.', 4); else if (life.stage === 3) sea.hud.tip(`${life.now.food - life.food} more. ${this.ebb.low > 0.6 ? 'The water is getting low.' : 'There are softer ones higher up.'}`, 3);
  }

  /** What those it hunts are up to. */
  private prey(dt: number): void {
    const { life, sea, player } = this, C = sea.community, p = player.position; this.idle += dt;
    if (life.stage === 0) {
      const e = this.grazers.update(dt, this.stalker, this.flat > 0.6 && p.y - this.ground(p.x, p.z) < life.length * 0.12); if (e?.what === 'wary') { sea.sound.step(0.4, 2.6); if (life.eaten < 2 && !this.meal) sea.hud.tip('Heads up! Hold still.', 1.3); }
      if (e && e.what !== 'wary' && !this.meal && Math.hypot(e.group.x - p.x, e.group.z - p.z) < 150) { sea.sound.step(0.7, 1.7); this.idle = 0; if (this.once(e.what) || life.eaten < 1) sea.hud.tip(e.what === 'spotted' ? 'They saw you move. Only creep while their heads are down.' : 'They felt you row. Near them, creep without rowing hard.', 3.5); }
      for (const g of this.grazers.list) if (g.gone <= 0 && g.nod > 0.8 && Math.random() < dt * 0.5 && Math.hypot(g.x - p.x, g.z - p.z) < 200) C.puff(g.x + Math.sin(g.yaw) * 4, this.ground(g.x, g.z) + 0.6, g.z + Math.cos(g.yaw) * 4, 2.6);
    }
    if (life.stage === 1 || life.stage === 3) { this.moulters.near = life.stage === 3 ? { x: HIGH.x, z: HIGH.z - 60 + 45 * life.food } : null; if (this.moulters.update(dt, C.herd, this.stalker) === 'bolted') { sea.sound.cue('danger'); this.idle = 0; if (this.once('bolted') || life.food < 1) sea.hud.tip(`They felt you row, and all ran. Row where you are still far off, then let go of ${key('Shift', this.buttons.dash)} and glide in.`, 6); } }
  }
  /** The skin that its claws could reach under. */
  private get within(): Husk | null { const { player, life } = this, p = player.position, c = Strike.claws({ x: p.x, z: p.z, yaw: player.yaw }, life.length); let best: Husk | null = null, d = life.length * 0.33; for (const h of this.sea.community.husks) { const k = Math.min(Math.hypot(h.x - c.x, h.z - c.z), Math.hypot(h.x - (p.x + c.x) / 2, h.z - (p.z + c.z) / 2)); if (k < d) { d = k; best = h; } } return best; }
  /** Nearly grown: which skin did they go under? */
  private night(dt: number): void {
    const { life, sea, player, hideout: H } = this, C = sea.community, p = player.position; if (life.stage !== 2 || life.ready) return;
    if (!H.list.length && !this.meal && this.pause <= 0 && Math.hypot(this.field.x - p.x, this.field.z - p.z) < 190) { H.begin(C.husks, p, life.food); for (const h of H.field) h.lodger = false; if (life.food) sea.hud.tip(H.left === 1 ? 'There is another one. Hold still.' : `${H.left} of them now. Hold still, and pick one to follow.`, 4); }
    const e = H.update(dt, this.stalker); if (e === 'stirs') sea.sound.step(0.45, 2); if (e === 'settled') { sea.sound.cue('find'); if (life.food < 2) sea.hud.tip(`It has gone under. Swim to that skin and press ${key('F', 'Lift')}.`, 5); }
    for (const y of H.list) if (y.out && !y.gone && Math.random() < dt * 7) C.puff(y.x, this.ground(y.x, y.z) + 0.6, y.z, 2.4);
    /* after two mistakes the right one trembles */ if (this.wrong >= 2) for (const y of H.list) if (!y.gone && !y.out) y.at.tip = Math.max(y.at.tip, 0.16 * Math.max(0, Math.sin(this.felt * 5)));
    if (H.settled && !this.meal && !this.lifting && H.still > 5) { H.again(); H.still = 0; }
    const l = this.lifting; if (!l) return; l.t += dt; const want = Math.atan2(l.h.x - p.x, l.h.z - p.z), d = Math.hypot(l.h.x - p.x, l.h.z - p.z); if (d > life.length * 0.3) player.yaw += wrapAngle(want - player.yaw) * Math.min(1, 4 * dt); if (l.t > 0.55) l.h.tip = Math.max(l.h.tip, 1);
    if (l.t > 0.6 && !l.done) { l.done = true; C.puff(l.h.x, this.ground(l.h.x, l.h.z) + 2, l.h.z, 8); const y = H.lift(l.h); if (y) { this.take({ young: y, left: 1.3, long: 1.3 }); } else { this.wrong++; sea.sound.step(0.8, 0.5); sea.hud.tip(H.left ? 'Nobody there, and now the others are moving. Hold still and watch again.' : 'Nobody there.', 3.5); } } if (l.t > 1.05) this.lifting = null;
  }
  /** The last night: how much water is left. */
  private tide(dt: number, depth: number, L: number): void {
    const { life, sea, ebb: E, player } = this, C = sea.community, p = player.position; if (life.stage !== 3) { C.day.ebb = damp(C.day.ebb, 0, 0.5, dt); return; } this.deep = depth;
    const e = E.update(dt, p.z > 150, this.home); C.day.ebb = E.low * Ebb.DEPTH;
    if (e === 'falls') { sea.sound.cue('danger'); sea.hud.tip('The water has begun to run off the shelf. Watch the surface sink. Take the soft ones, and be gone in time.', 6); } if (e === 'low') sea.hud.tip('There is almost no water left up here!', 3); if (e === 'rises') sea.hud.tip(life.ready ? '' : 'You got away in time. The water is coming back, and you can try again.', 5);
    if (E.low > 0.6 && this.once('half' + life.deaths)) { sea.sound.cue('danger'); sea.hud.tip('The surface is close above your back. Think of the way home.', 4); }
    if (sea.calm) E.stuck = 0; else if (E.stuck > 0.4 && this.once('stuck' + life.deaths)) { sea.sound.cue('danger'); sea.hud.tip(`You are scraping over the mud. Hold ${key('Shift', this.buttons.dash)} and head for deeper water!`, 3); }
    if (E.ground(dt, depth, L) && !sea.calm) { life.die(); this.hit(); this.fallen('Stranded', `<p>The water ran out from under you. Your legs were thin, made for creeping under water, and could not carry more than a metre of ${GIANT} over the mud.</p><p>Cracks in the rock show that this lagoon did dry out at times. That it could happen within one night is made up.</p>`, 'Try that night again'); }
  }

  /** Down in the deep it climbs out of its skin. */
  private shed(dt: number): void {
    const { life, sea, player } = this, C = sea.community, p = player.position; if (!life.ready) { this.held = 0; return; } const S = life.stage, on = this.home && !this.meal && sea.controls.holding('KeyF', 'moult') && player.altitude < life.length * 0.4 + 6; if (!this.home && sea.controls.holding('KeyF', 'moult') && this.once('early' + S)) sea.hud.tip('Not up here. Go down where it is deep and dark.', 3); this.held = on ? this.held + dt : 0; const length = life.now.length, yaw = player.yaw; if (!life.moult(dt, on)) return;
    this.held = 0; this.leave_(p.x, p.z, yaw, length); player.velocity.y = 10; p.x += Math.sin(yaw + 0.5) * length * 0.45; p.z += Math.cos(yaw + 0.5) * length * 0.45; sea.sound.cue('crack'); C.puff(p.x, p.y, p.z, length * 0.35); this.onSave(); this.strike.stop(); this.down = true;
    if (life.adult) { life.soft = 0.6; this.ebb.begin(); C.herd.hardens = 34; C.mode = 'day'; if (!this.done) { this.done = true; sea.journal.learn(this.id, 3); this.finish = 6; } sea.hud.toast('<b>In your last skin</b> Nothing in this lagoon is larger than you.', 5); return; }
    sea.hud.toast(`<b>${life.now.name}</b> You are ${life.now.length} cm long.`, 4); this.advance(); this.news(3.4);
  }
  /** Goes on with the next size where it is. */
  private advance(): void { const C = this.sea.community, S = this.life.stage; this.prepare(false); this.idle = 0; this.hideout.stop(); if (S === 1) { Object.assign(C.herd.to, Herd.PLACES[0]); C.herd.gather(C.herd.to.x, C.herd.to.z); this.prepare(false); C.giant.full = 30; C.leave(C.giant, 26); } if (S === 3) { Object.assign(C.herd.to, HIGH); C.herd.gather(HIGH.x, HIGH.z); C.herd.invite(); } if (S >= 2) C.send(); }
  private leave_(x: number, z: number, yaw: number, length: number): void { const b = this.skin; b.length = length; b.youth = clamp(1 - (length - 24) / 90); b.place(x, this.ground(x, z) + length * 0.035, z, yaw); b.pitch = 0; b.roll = 0.05; b.update(1 / 60); this.skins.troupe.show(0, b.pose); }

  private fallen(title: string, html: string, button?: string): void { const { life } = this; this.onSave(); this.after(() => { if (!life.alive) this.card(title, html + GUESS, button ?? (life.stage ? 'Start again from your last size' : 'Start again')); }, 1.8); }
  private bitten(h: Hunter): void {
    const { life, player, sea } = this, p = player.position; if (life.grace > 0 || life.bite() === 'safe') return; this.hit(); sea.sound.cue('crack'); sea.community.puff(p.x, p.y, p.z, life.length * 0.4); this.strike.stop();
    if (life.alive) { life.grace = 3.5; player.stamina = 1; const a = Math.atan2(p.x - h.raider.x, p.z - h.raider.z); p.x += Math.sin(a) * 8; p.z += Math.cos(a) * 8; sea.hud.tip('The grown one has cracked your shell. Keep mounds between you until it has healed: a second time would be the end.', 5); return; }
    this.fallen('Caught by one of your own', `<p>To a grown ${GIANT}, a young one was a meal like any other. When it draws back, step aside, or be behind a mound before it gets that far.</p><p>Many hunters among today’s scorpions and spiders eat smaller ones of their own kind. That these did is made up.</p>`);
  }
  /** What the grown one has done since the last frame. */
  private hunted(able: boolean): void {
    const { life, sea, player } = this, { hud, sound, community: C } = sea, p = player.position, h = C.giant, r = h.raider, d = Math.hypot(r.x - p.x, r.z - p.z); let level = 0; if (h.onMe && r.after) level = r.mood === 'lunge' ? 1 : r.mood === 'rear' ? 0.85 : r.mood === 'search' ? 0.3 : 0.55; if (able && d < 460 && C.watch === 'hunts') { const b = Math.floor(h.body.stroke); if (b !== this.beat) { this.beat = b; sound.thud(0.45 * (1 - d / 460) ** 1.3, clamp(Math.sin(sea.controls.yaw + Math.PI - Math.atan2(r.x - p.x, r.z - p.z)), -1, 1), 36); } }
    for (const n of C.news.splice(0)) if (able && n.hunter === h) this.heard(n, hud, sound); if (life.stage === 3 && this.ebb.stuck > 0) { hud.danger = Math.max(hud.danger, 0.6); } this.compass(Math.atan2(r.x - p.x, r.z - p.z), life.alive ? level : 0);
  }
  private heard(n: News, hud: Sea['hud'], sound: Sea['sound']): void {
    if (n.what === 'seen') { sound.cue('danger'); if (this.once('seen' + this.life.stage)) hud.tip(`A grown ${GIANT}, and you are small enough to eat. Put a mound between you, or lie flat with ${key('E', this.buttons.dig)} before it is near.`, 6); }
    if (n.what === 'rears') { sound.thud(0.45, 0, 60); if (this.once('rears')) hud.tip('It draws back: now it will shoot forward in a straight line. Step aside!', 2.2); } if (n.what === 'miss' && this.once('gone')) hud.tip('Missed! It needs a moment to turn. Go!', 2.5); if (n.what === 'bite') this.bitten(n.hunter); if (n.what === 'left' && this.once('left')) hud.tip('It has lost you, and goes to look for somebody else.', 4);
  }

  private draw(dt: number): void {
    const { life, player: q, body: b, strike: S, lifting: l } = this, L = life.length, p = q.position, high = !this.afoot, out = this.meal ? 0.3 * (this.meal.left / this.meal.long) : S.phase === 'lunge' ? 1 : S.phase === 'open' ? 0.45 : l ? 1 : 0, lower = life.stage === 3 ? clamp((0.3 * L - this.deep) / (0.1 * L)) : 0; b.youth = clamp(1 - (L - 24) / 90);
    Object.assign(b, { x: p.x, y: p.y, z: p.z, yaw: q.yaw + (this.held > 0 ? 0.03 * Math.sin(this.felt * 15) : 0), pitch: damp(b.pitch, S.phase === 'open' ? 0.09 : l ? -0.1 : high ? q.pitch * 0.7 : this.lean, 9, dt), roll: life.alive ? damp(b.roll, -clamp(q.turn * 0.16, -0.4, 0.4) * (high ? 1 : 0.15) + lower * 0.09 * Math.sin(this.felt * 5) * clamp(q.speed / 20), 6, dt) : damp(b.roll, 0.9, 2, dt), length: L, swim: life.alive && (high || q.dashing) ? 1 : 0, reach: out, grip: S.phase === 'open' || S.phase === 'lunge' ? 0.02 : this.meal || S.phase === 'spent' ? 0.92 : 0.4, feed: this.meal && S.phase === 'folded' ? 0.6 : 0, dead: !life.alive }); b.update(dt, this.ground);
    if (this.meal) { /* held right between the tips */ const w = b.places.claws, o = w.map((c) => b.pose.out(c.first + 2, [0, 0, 0.08])), eaten = 1 - this.meal.left / this.meal.long, h = [Math.sin(b.yaw), 0, Math.cos(b.yaw)], m = [0, 1, 2].map((k) => (o[0][k] + o[1][k]) / 2 - h[k] * L * (0.03 + 0.07 * eaten)); for (const f of [this.meal.grazer, this.meal.fellow, this.meal.young]) if (f) { f.x = m[0]; f.z = m[2]; f.up = Math.max(0, m[1] - this.ground(m[0], m[2]) - 1); } }
    this.art.troupe.show(0, b.pose, clamp(life.soft * 1.3 + (life.moulting > 0 ? 0.25 * life.moulting : 0)));
  }
  private advice(): string {
    const { life: l, sea } = this, H = this.hideout; if (!l.alive || sea.hud.danger > 0.5) return ''; const strike = key('F', this.buttons.action);
    if (l.ready) return this.home ? (l.moulting > 0 ? 'Your skin is splitting at the front. Keep going.' : `Deep enough. Hold ${key('F', this.buttons.action)} to climb out of your old skin.`) : '';
    if (this.meal) return '';
    if (l.stage === 0 && l.eaten < 2) { const p = this.player.position, g = this.grazers.groups.reduce((a, b) => (Math.hypot(a.x - p.x, a.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? a : b)), d = Math.hypot(g.x - p.x, g.z - p.z); return g.mood === 'flee' ? '' : d < l.length * 1.75 ? `Close enough. Press ${strike}!` : g.mood === 'feed' ? 'Heads down: creep closer.' : 'Heads up: hold still.'; }
    if (l.stage === 1 && l.food < 1 && this.pale.length) return `Row while you are far off, then let go and glide to a pale one. Press ${strike} when it is right in front of you.`;
    if (l.stage === 2 && H.list.length) { if (!H.settled) return H.list.some((y) => y.out && !y.gone) ? 'Remember where it goes.' : H.still < 0.7 ? 'Hold quite still.' : ''; if (l.food < 1 || this.wrong) return this.within ? `Press ${key('F', 'Lift')} to look under this skin.` : 'Swim to the skin it went under.'; }
    if (this.idle > 40 && l.stage === 1) return `Look for a pale one, and glide in without rowing.`; return '';
  }
  private show(dt: number, playing: boolean): void {
    const { life, player, sea: { hud } } = this, S = life.stage, water = S === 3 && !life.adult && this.ebb.phase !== 'high', calm = S === 1 && this.moulters.nerves > 0.04, label = $('energy').firstChild!, word = water ? 'Water' : 'Calm crowd'; if ((water || calm) && label.nodeValue !== word) label.nodeValue = word; const left = clamp((this.deep - Ebb.need(life.length)) / 72);
    hud.text('stage', `${life.now.name}, ${life.length.toFixed(0)} cm`); hud.bar('growth', life.adult ? life.goal : clamp(life.food / life.now.food)); hud.flag('growbar', 'ready', life.ready); hud.flag('moult', 'show', playing && !life.adult && (!life.ready || this.home)); hud.flag('energy', 'show', playing && (water || calm)); hud.bar('fuel', water ? left : 1 - this.moulters.nerves); hud.flag('energy', 'low', water ? left < 0.22 : this.moulters.nerves > 0.6);
    const hid = this.sea.community.giant.onMe && this.covered; hud.text('state', life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * 45)} s` : water && this.ebb.stuck > 0 ? 'Aground!' : hid ? 'Behind a mound' : life.adult ? life.task : life.ready ? (this.home ? 'Ready to shed' : 'Go down to the deep') : `Food ${life.food} of ${life.now.food}`);
    hud.flag('state', 'bad', life.wound > 0 || (water && this.ebb.stuck > 0)); hud.flag('state', 'good', hid); hud.bar('stamina', player.stamina); hud.flag('effort', 'show', player.stamina < 0.98); if (!playing) return; hud.tip(this.advice() || (hud.danger > 0.3 || life.ready ? '' : this.lesson.update(dt, S, false))); hud.update(dt);
  }
  private adult(): void { this.grown(`<p>You came back from the shelf with the last of the water. In the deep behind you lies your old skin, longer than a child is tall.</p>${GUESS}`, 'Keep swimming'); }
  override leave(): void { super.leave(); this.drop(); const C = this.sea.community; C.grazers = []; C.young = []; C.day.ebb = 0; C.herd.hardens = 34; }
  override swept(): void { /* it is long gone by then */ }

  /** Open mud in the deep, close by, where a skin this long lies clear of every mound. */
  private bay(p: { x: number; z: number }): { x: number; z: number } { const M = this.sea.community.lagoon.mounds; let at = { x: -60, z: -330 }, best = -1e9; for (let x = -260; x <= 260; x += 26) for (let z = -430; z <= -250; z += 26) { if (basin(x, z) < 0.8) continue; let room = 130; for (const m of M) room = Math.min(room, Math.hypot(m.x - x, m.z - z) - m.r); const score = room * 4 - 0.3 * Math.hypot(x - p.x, z - p.z); if (score > best) { best = score; at = { x, z }; } } return at; }
  /** The last skin in the deep. */ private laid = -1; private rest = new THREE.Vector3(); private restYaw = 0; private from = new THREE.Vector3(); private away = 0;
  override lie(share: number): void {
    const { sea, player, life } = this, C = sea.community, p = player.position, T = this.skins.troupe, L = life.length; if (share < 0) { if (this.laid >= 0) { this.laid = -1; T.hide(1); C.still = false; C.mode = 'day'; player.place(this.rest.x + 60, this.rest.z, this.away, 10); } return; }
    if (this.laid < 0) { this.finish = -1; C.watch = 'away'; C.send(); C.mode = 'salt'; C.day.set(8); C.want = 8; C.day.ebb = 0; C.crumbs.length = 0; Object.assign(p, this.bay(p)); sea.terrain.follow(p.x, p.z); this.from.set(p.x, this.ground(p.x, p.z) + L * 0.05, p.z); this.away = player.yaw + 0.4; this.restYaw = player.yaw; this.rest.set(p.x, this.from.y, p.z); this.leave_(p.x, p.z, player.yaw, life.now.length); sea.controls.reset(player.yaw + 0.9); sea.controls.pitch = 0.55; }
    const was = this.laid; this.laid = share; const step = was < 0 ? 0 : clamp(share - was, 0, 0.05) * REST, u = smooth(0.02, 0.4, share), out = smooth(0, 0.07, share), b = this.body, dir = this.away + 0.5 * smooth(0.08, 0.3, share);
    if (share < 0.42) { const go = 560 * u * u, x = this.from.x + Math.sin(this.away) * out * L * 0.6 + Math.sin(dir) * go, z = this.from.z + Math.cos(this.away) * out * L * 0.6 + Math.cos(dir) * go; Object.assign(b, { x, z, y: Math.max(this.from.y + L * 0.06 + 50 * smooth(0.06, 0.4, share), this.ground(x, z) + b.ride * L), yaw: dir, pitch: 0.12 * smooth(0.05, 0.16, share), roll: 0, length: L, swim: share > 0.05 ? 1 : 0, feed: 0, reach: 0, dead: false }); if (step > 0) b.update(step, this.ground); this.art.troupe.show(0, b.pose, clamp(1 - share)); } else this.art.troupe.hide(0);
    // One claw comes loose from the empty skin, and the current rolls it away.
    const s = this.skin, k = smooth(0.46, 0.86, share); if (k > 0) parted(s, T, 0, 1, k * 2.2, [k * L * 0.3, k * L * 0.42], (x, z, y) => lerp(y, this.ground(x, z) + L * 0.02 + 3 * Math.abs(Math.sin(k * 7)) * (1 - k), smooth(0, 0.3, k))); else { T.show(0, s.pose); T.hide(1); }
  }
}
