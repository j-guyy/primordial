import { ReefAlarm } from './reef-alarm.ts';
import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { gogoFlock } from '../creature/gogo.ts';
import type { Flock } from '../creature/kit.ts';
import { Swimmer, type Fins } from '../creature/swimmer.ts';
import { $ } from '../ui/hud.ts';
import type { Body } from '../world/apart.ts';
import { swimmer } from '../world/bodies.ts';
import type { WallCompany } from '../world/gogo.ts';
import { nearest, type Thicket } from './bay.ts';
import { Birth, Grazers, Litter, NIP, Suitor } from './birth.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import { Life, type Saved } from './life.ts';
import { AUSTRO_STAGES, bed, Breath, FULL, HEAVY, jets, LABOR, ledge, SHELLS, START, WALL, WED, type Shell } from './tide.ts';

/** Centimetres. How fast it swam is our guess: slower than the hunters in a straight line, and quicker to turn. */
const FINS: Fins = { cruise: 52, dash: 120, turn: 3.3, climb: 36, keel: 4, ceiling: 130, dashTime: 1.3, rest: 5, bulk: { front: 13, back: 11, wide: 3, tall: 3.6 } };
const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>', NAMES = { snail: 'snail', goniatite: 'goniatite', lampshell: 'lamp shell', great: 'thick goniatite' } as const, BOOK = { snail: 'snail', goniatite: 'goniatite', lampshell: 'lampshell', great: 'goniatite' } as const;
/** How much one seed shrimp counts for at each size. */
const MITE = [0.28, 0.25, 0.09, 0, 0.08, 0, 0];
/** How much longer a mother's breath is used up, as her young share it, and how much slower she is. */
const SHARED = 1.35, LOADED = 0.8;

/** One life as Austroptyctodus: born among the stems, fed along the edge of a poison that climbs the reef and drains away again, and at the end a mother under the eye of a hunter. */
export class AustroptyctodusLife extends Chapter<WallCompany> {
  readonly id = 'austroptyctodus'; readonly buttons = { swim: 'Rise', dig: 'Sink', action: 'Bite', dash: 'Dash' }; readonly keys = 'Space rise, E sink, Shift dash, F take and crack a shell';
  readonly life: Life; readonly player: Swimmer; override readonly roam = { near: 60, far: 300, edge: WALL }; readonly breath = new Breath(); readonly grazers: Grazers; readonly suitor = new Suitor(); birth = new Birth(); readonly litter = new Litter(); /** Where she gives birth, and the thicket that another mother has taken. */ nest: Thicket | null = null; taken: Thicket | null = null; labour = false;
  private crumbs: Flock; private mate: Flock; private kin: Flock; private parting = 0; private front = 0; private lunge = 0; private laid = -1; private rest = { x: 0, y: 0, z: 0, yaw: 0, tx: 0, tz: 0 }; private push = false;
  private art: Flock; private clock = 0; private pressed = false; private jaw = 0; private gulp = 0; private noise = 0; private safe = 0; private done = false; private finish = -1; private snack = 0; private slips = 0; private alarm = new ReefAlarm();
  constructor(sea: Sea<WallCompany>, saved: Partial<Saved> | null) {
    super(sea); this.life = new Life(saved, AUSTRO_STAGES); this.done = this.life.adult; this.player = new Swimmer(FINS, sea.terrain, sea.solids); this.art = gogoFlock('austroptyctodus', 1, 2); this.art.room = 0.3; this.art.exact.add(0); this.root.add(this.art.mesh);
    this.grazers = new Grazers(sea.community.wall, 34); this.grazers.skin = sea.community.skin; this.crumbs = gogoFlock('snail', 34, 0.35); this.crumbs.room = 0.5; this.mate = gogoFlock('austroptyctodusmale', 1, 1.3); this.mate.room = 0.3; this.kin = gogoFlock('austroptyctodus', 5, 1); this.kin.room = 0.3; this.root.add(this.crumbs.mesh, this.mate.mesh, this.kin.mesh); this.begin(true);
  }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow(this.life.length / 9, 0.8), steps: 0, weight: 0, digging: 0, swimming: clamp(p.speed / 50) }; }
  get dangers() { const p = this.player; return [this.threat(p.position, p.speed + 2, this.life.length * 0.6)]; }
  /** Young of its own that are with it, for its fossil. */ override get young(): number { return this.life.stage >= HEAVY ? 3 : 0; }
  *outlines(): Generator<Body> { if (this.life.alive) yield swimmer(this.player, { player: true }); }

  begin(first = false): void {
    const { life, player, sea } = this, C = sea.community, T = C.tide, small = life.stage === 0; life.restart(); this.alarm.reset(); this.breath.left = 1; this.finish = -1; this.noise = this.snack = this.jaw = 0; player.size = life.now.length / FULL; for (const l of C.lurkers) l.idle = false; this.labour = this.push = false; this.laid = -1; C.watcher = null; this.nest = this.taken = null;
    // A new start always has clean water around it, and the poison just about to climb. A newborn starts among the stems where it was born.
    const t = C.wall.thickets[0], at = small ? this.among(t) : first ? START : this.quiet(player.position.x), { x, z } = at; T.level = first || small ? -262 : -300; T.begin('low', first || small ? 7 : 5); sea.terrain.follow(x, z); player.place(x, z, 0, 8 + life.now.length * 0.6); C.quarry = null; C.gather(x, z, this.roam.near, this.roam.far, this.roam.edge); this.grazers.gather(at); this.parting = small && !life.eaten ? 9 : 0;
    if (life.stage === WED) { life.food = 0; this.suitor.place(x + 130, T.level); } if (life.stage === LABOR) life.food = this.birth.born; this.face(this.forage() ?? { x, z: z + 100 }); this.closeCard();
  }
  /** A gap between the stems of a thicket. */
  private among(t: Thicket): { x: number; z: number } { const stems = this.sea.community.wall.colonies; for (let k = 0; k < 80; k++) { const a = k * 2.4, d = 3 + k * 0.28, x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d; if (stems.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + 2.6)) return { x, z }; } return t; }

  /** Open water a third of the way down the wall, clear of the corals. */
  private quiet(from: number): { x: number; z: number } { const at = clamp(from, -WALL * 0.55, WALL * 0.55); for (let k = 0; k < 40; k++) { const x = at + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 9, z = ledge(x, -205); if (this.sea.community.wall.colonies.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + 13)) return { x, z }; } return START; }
  private get mouth(): Spot { const q = this.player, L = this.life.length, c = Math.cos(q.pitch); return { x: q.position.x + Math.sin(q.yaw) * L * 0.42 * c, y: q.position.y + Math.sin(q.pitch) * L * 0.42 - L * 0.03, z: q.position.z + Math.cos(q.yaw) * L * 0.42 * c }; }
  /** Whether its jaws can break this shell at its size. */
  private cracks(s: Shell): boolean { return s.kind !== 'great' || this.life.stage >= HEAVY; }
  /** The next open thicket, past one where another mother sits already. */
  private room(): Thicket | null { const C = this.sea.community, p = this.player.position, near = [...C.open.thickets].sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); this.taken ??= near[0]; return this.nest = near.find((t) => t !== this.taken) ?? near[0]; }
  /** The closest shell that lies dazed and can be had before it comes to, or before the breath runs out. */
  private prize(): Shell | null { const C = this.sea.community, T = C.tide, p = this.player.position, deep = this.breath.left > 0.9 && T.phase === 'fall' ? 45 : -2; return C.shells.near(p, 300, (s) => s.state === 'dazed' && this.cracks(s) && T.under(s) < deep && (T.under(s) > 0 || s.left > Math.hypot(s.x - p.x, s.z - p.z) / 60 + 0.5)); }
  override forage(): Spot | null {
    const l = this.life; if (l.stage === WED) { const m = this.suitor; this.goal = 'A male'; return m.met && this.player.position.distanceTo(new THREE.Vector3(m.x, m.y, m.z)) < 50 ? null : { x: m.x, y: m.y, z: m.z }; }
    if (l.stage === LABOR) { if (this.labour) return null; const t = this.nest ?? this.room(); this.goal = 'An open thicket'; return t && { x: t.x, y: bed(t.x, t.z) + 14, z: t.z }; }
    const C = this.sea.community, p = this.player.position; if (C.crack.shell) { if (this.safe > 4) return null; const t = nearest(l.length > 24 ? C.open : C.wall.bay, p); this.goal = 'Thicket'; return t && Math.hypot(t.x - p.x, t.z - p.z) < 190 ? { x: t.x, y: bed(t.x, t.z) + 9, z: t.z } : null; }
    if (this.life.adult) return null; if (l.stage === 0) { const g = this.grazers.closest(p, 70), c = C.clouds.nearest(p); if (g && !(c && Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) < Math.hypot(g.x - p.x, g.y - p.y, g.z - p.z))) { this.goal = 'Tiny snail'; return { x: g.x, y: g.y, z: g.z }; } this.goal = 'Seed shrimps'; return c && { x: c.x, y: c.y, z: c.z }; }
    const s = this.prize(), c = C.clouds.nearest(p), far = (o: Spot) => Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z); if (s && (!c || far(s) < far(c) * (this.life.stage > 1 ? (l.stage === HEAVY ? 9 : 2.6) : 1.1) || C.tide.phase === 'fall')) { this.goal = `Dazed ${NAMES[s.kind]}`; return { x: s.x, y: s.y, z: s.z }; } this.goal = 'Seed shrimps'; return c && { x: c.x, y: c.y, z: c.z };
  }

  update(dt: number): void {
    const { life, player, sea } = this, { controls, community: C } = sea, p = player.position, playing = controls.enabled, able = playing && life.alive, L = life.length; if (playing) life.update(dt); this.clock += dt; this.gulp = Math.max(0, this.gulp - dt * 4); this.noise = Math.max(0, this.noise - dt / 2.5); player.size = L / FULL; this.roam.far = 270 + 30 * this.view.scale; C.running = playing;
    if (life.alive) { const i = controls.read(); player.pace = (C.crack.shell ? 0.82 : 1) * (life.stage === HEAVY ? LOADED : life.stage === LABOR ? 0.7 : /* a newborn glides by itself beside a snail */ !life.stage && !controls.dash && this.grazers.closest(this.mouth, 15) ? 0.62 : 1); player.update(dt, playing && !this.labour ? { x: i.x, z: i.z, up: (i.swim ? 1 : 0) - (i.dig ? 1 : 0), dash: controls.dash } : { x: 0, z: 0, up: 0, dash: false }, sea.near); }
    else if (this.laid < 0) p.y = Math.max(p.y - dt * 14, sea.terrain.height(p.x, p.z) + L * 0.12);
    this.safe = C.covered(p, L); C.quarry = { x: p.x, y: p.y, z: p.z, length: L, cover: this.safe, foes: life.stage < WED ? ['mcnamaraspis'] : life.stage === HEAVY ? ['kimberleyichthys'] : [], open: able && !sea.calm && life.grace <= 0 && !life.adult && !this.labour && life.stage !== WED, loud: 1 + this.noise * 0.7 };
    if (life.alive && this.laid < 0) this.company(dt, able); if (able) { this.breathe(dt); if (!this.labour) this.bite(); this.feed(); if (life.grow()) this.bigger(); } this.haven = able ? this.refuge() : null; this.listen(able, dt); this.carry(); this.draw(dt); this.show(dt, playing);
    if (this.finish > 0 && (this.finish -= dt) <= 0 && life.alive) this.grown(`<p>Your three young are off among the stems, where your own life began. They look after themselves from the first minute.</p><p>A mother of your kind was found with three unborn young inside her. That makes yours one of the oldest births known to us. How she mated, hid and gave birth is our guess.</p>${GUESS}`, 'Keep swimming');
  }

  /** What only this life has at each size: snails on the stems, a mate, and a birth. */
  private company(dt: number, able: boolean): void {
    const { life, player, sea, suitor: M, birth: B } = this, C = sea.community, p = player.position, hud = sea.hud, m = this.mouth; this.parting = Math.max(0, this.parting - dt);
    if (life.stage === 0) {
      const shut = this.grazers.update(dt, p, player.speed / (FINS.cruise * Math.sqrt(player.size)), m); if (shut && able && this.once(this.told.has('clamp') ? 'clamp2' : 'clamp')) hud.tip('It felt you coming and clamped down. Let go, and glide the last bit.', 4.5);
      if (able) { const g = this.grazers.closest(m, NIP + 0.6); if (g) { this.grazers.take(g); this.jaw = 1; C.spill(m, 2, 0.2); this.ate(1); sea.journal.learn('snail', 1); if (this.once('nip')) hud.tip('A tiny snail. Out in the open, seed shrimps are easier to catch, but so are you.', 6); } }
    }
    if (life.stage === WED) {
      const told = M.update(dt, { x: p.x, y: p.y, z: p.z, yaw: player.yaw, speed: player.speed }, C.tide.level); life.food = Math.min(3, M.round + M.fill); if (!able) return;
      if (told === 'met') { sea.sound.cue('find'); hud.toast('<b>A male</b> Swim at his side, and turn when he turns.', 5); } if (told === 'turns' && M.round < 2) hud.tip(this.once('shiver') ? 'He shivers: he is about to turn.' : 'He is about to turn.', 1.6);
      if (told === 'round') { sea.sound.cue('eat'); hud.tip(M.round === 1 ? 'He likes that. Now he swims faster.' : 'Once more, and do not let him shake you off.', 4); } if (told === 'done') { life.food = 3; sea.sound.cue('find'); }
    }
    if (life.stage === LABOR && !this.labour) {
      const t = this.nest ?? this.room(), o = this.taken; if (!able || !t) return; if (o && Math.hypot(o.x - p.x, o.z - p.z) < o.r * 0.8 && this.once('full')) { sea.sound.cue('danger'); hud.tip('Another mother is in here already, and there is no room for two. Look for another open thicket.', 5); }
      if (Math.hypot(t.x - p.x, t.z - p.z) < 17 && p.y - bed(t.x, t.z) < 46) { this.labour = true; C.crack.drop(8); B.around = 0.5; const e = 30; this.front = Math.atan2(-(bed(t.x + e, t.z) - bed(t.x - e, t.z)), -(bed(t.x, t.z + e) - bed(t.x, t.z - e))); sea.controls.turnTo(this.front); hud.toast('<b>Your last chapter</b> Your young are coming, one at a time.', 5); sea.sound.cue('find'); }
    }
    if (this.labour) this.bear(dt, able);
  }
  /** The birth itself: she stays in the middle of the thicket, and a hunter goes round it. */
  private bear(dt: number, able: boolean): void {
    const { life, player, sea, birth: B } = this, C = sea.community, p = player.position, hud = sea.hud, t = this.nest!, y = bed(t.x, t.z) + 15 + 1.2 * Math.sin(this.clock); this.push = able && sea.controls.holding('KeyF', 'moult') && !B.done; const k = 1 - Math.exp(-1.5 * dt); p.x += (t.x - p.x) * k; p.z += (t.z - p.z) * k; p.y += (y - p.y) * k; player.yaw += clamp(wrapAngle(this.front + 1.15 - player.yaw) * 2, -1, 1) * dt; player.speed *= Math.exp(-3 * dt);
    const told = able && !sea.hud.quiet ? B.update(dt, this.push) : null; life.food = Math.min(3, B.born); this.lunge = Math.max(0, this.lunge - dt);
    // It goes round out in the open, and always in front of the camera, so that its eye can be seen.
    const R = lerp(t.r + 46, t.r * 0.35, smooth(0, 0.35, this.lunge)), a = this.front + B.around, toward = a + Math.PI, off = this.front + (B.around > 0 ? -1.2 : 1.2), gaze = B.gaze === 'on' || this.lunge > 0 ? 0 : B.gaze === 'turning' ? 0.5 : 1; C.watcher = B.done ? null : { x: t.x + Math.sin(a) * R, y: y - 9, z: t.z + Math.cos(a) * R, yaw: toward + wrapAngle(off - toward) * gaze, jaw: this.lunge > 0 ? 1 : B.gaze === 'on' ? 0.25 + B.alarm * 0.6 : 0.05 };
    this.litter.update(dt, { x: p.x, y: p.y, z: p.z, yaw: player.yaw, length: life.length }, C.wall.thickets[0].x === t.x ? t : this.stems(t), this.clock); if (!told) return; const F = key('F', this.buttons.action);
    if (told === 'looks') sea.sound.cue('danger'); if (told === 'feint' && this.once('feint')) hud.tip('It only turned its head, and swims on.', 2.5); if (told === 'spent') hud.tip('You need to catch your breath. Push in short bouts.', 2.5);
    if (told === 'spotted') { this.lunge = 0.8; const bite = life.bite(); this.hit(); sea.sound.cue('crack'); sea.journal.learn('kimberleyichthys', 2); if (bite === 'dead') { this.onSave(); this.after(() => { if (!life.alive) this.card('Found in the thicket', `<p>It saw you move, and pushed in between the stems. Jaws like those of <i>Kimberleyichthys</i> were fit to break into armour like yours.</p><p>Keep still while its eye is on you.</p>${GUESS}`, 'Try again'); }, 1.3); } else hud.tip('It saw you move! Keep still while it looks your way.', 4); }
    if (told === 'born' || told === 'done') { const L = life.length; this.litter.add({ x: p.x - Math.sin(player.yaw) * L * 0.2, y: p.y - 2.8, z: p.z - Math.cos(player.yaw) * L * 0.2 }, player.yaw); sea.sound.cue('find'); C.spill({ x: p.x - Math.sin(player.yaw) * L * 0.2, y: p.y - 2, z: p.z - Math.cos(player.yaw) * L * 0.2 }, 6, 0.35); this.onSave(); if (told === 'born') hud.toast(B.born === 1 ? '<b>The first one is out</b> It came tail first. Two more.' : '<b>Two are out</b> One more, and it comes hard.', 4); else { hud.toast('<b>All three are born</b> The hunter has lost interest.', 5); this.after(() => { this.litter.off = true; for (const q of this.litter.list) q.age = 0.01; }, 3); this.after(() => { this.labour = false; C.watcher = null; }, 5); } }
    if (B.gaze !== 'away' && this.once('push')) hud.tip(`It turns its head. Let go of ${F} until it looks away.`, 4);
  }
  /** The closest narrow thicket, where the young will live. */
  private stems(from: Thicket): Thicket { const t = this.sea.community.wall.thickets.filter((o) => o.ways !== 'wide').sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z))[0]; return t ?? from; }

  /** Dead, and sinking down the wall into the mud of the basin. */
  override lie(share: number): void {
    this.alarm.reset();
    const { player: q, life, sea } = this, L = life.length, p = q.position, o = this.rest; if (share < 0) { if (this.laid >= 0) { this.laid = -1; this.begin(); } return; }
    if (this.laid < 0) { this.finish = -1; this.labour = false; sea.community.watcher = null; Object.assign(o, { x: p.x, y: p.y, z: p.z, yaw: q.yaw, tx: p.x + 40, tz: ledge(p.x + 40, -330) + 30 }); } const step = clamp(share - Math.max(0, this.laid), 0, 0.05) * 10; this.laid = share;
    const k = smooth(0.3, 0.95, share), limp = smooth(0.18, 0.45, share), x = lerp(o.x, o.tx, k), z = lerp(o.z, o.tz, k), ground = sea.terrain.height(x, z) + L * 0.1, rise = o.y + 30 * smooth(0, 0.22, share); p.set(x, Math.max(ground, lerp(rise, ground, smooth(0.4, 0.95, share))), z); q.yaw = o.yaw + 1.2 * k; q.pitch = 0.5 * smooth(0, 0.1, share) * (1 - limp) - 0.25 * Math.sin(k * Math.PI); q.phase += step * 9 * (1 - limp); this.art.set(0, p, L, q.yaw, q.pitch, q.phase, 0.9 * (1 - limp) + 0.02, 0.5 * limp, 0.15 * limp * Math.sin(share * 11), 1.3 * limp);
  }

  private breathe(dt: number): void {
    const { sea, player, life } = this, T = sea.community.tide, inside = T.under(player.position) > 0, was = this.breath.left, out = this.breath.update(inside && life.stage === HEAVY ? dt * SHARED : dt, inside, player.dashing), now = this.breath.left; if (!inside) return;
    if (this.once('poison')) sea.hud.tip('You hold your breath in the poison. The bar shows how long. The hunters will not follow you in here.', 6); if (was > 0.5 && now <= 0.5) { sea.sound.cue('danger'); sea.hud.tip('Half your breath is gone. Swim up out of the poison.', 3); } if (was > 0.25 && now <= 0.25) { this.hit(); sea.sound.cue('danger'); sea.hud.tip('Up, now!', 2.5); }
    if (!out || life.grace > 0) { if (out) this.breath.left = 0.05; return; } sea.community.crack.drop(8); life.die(); this.hit(); this.onSave(); this.after(() => { if (!life.alive) this.card('Out of breath', `<p>The water down there holds no oxygen, and sulphur that poisons whatever breathes it.</p><p>Traces of bacteria that live on such sulphur were found in rock from this basin. What killed the fish that lie there is not known.</p>${GUESS}`, life.stage ? 'Start again from this size' : 'Start again'); }, 1.4);
  }
  /** Up the wall, for as long as the poison has it or is about to. */
  private refuge(): { way: number; label: string } | null { const T = this.sea.community.tide, p = this.player.position, u = T.under(p); if (u < (T.phase === 'rise' ? -9 : 0)) return null; const z = ledge(p.x, Math.min(-20, T.level + 40)); return { way: z < p.z ? Math.PI : 0, label: u > 0 ? 'Up to clean water' : 'Higher ground' }; }

  /** F takes a dazed shell, and then sets the tooth plates to it, bite by bite. */
  private bite(): void {
    const { sea, life } = this, C = sea.community, down = sea.controls.holding('KeyF', 'moult'), hit = down && !this.pressed, m = this.mouth, F = key('F', this.buttons.action); this.pressed = down; if (!hit) return; this.jaw = 1;
    if (!C.crack.shell) {
      const reach = life.length * 0.3 + 6; if (life.stage === 0 || life.stage === WED || life.stage === LABOR) return; const s = C.shells.near(m, reach, (o) => o.state === 'dazed' && this.cracks(o)); if (s) { C.crack.take(s); sea.sound.step(1.6, 1.5); sea.journal.learn(BOOK[s.kind], 1); if (this.once('take')) sea.hud.tip(`Got it. Now crack it with ${F}. Give your jaws a moment between bites.`, 5); return; }
      const w = C.shells.near(m, reach); if (w && !this.cracks(w) && this.once('thick')) { sea.hud.tip('This shell is too thick for your jaws. One day it will not be.', 4); return; } if (w && !jets(w.kind) && this.once(`well${this.told.has('well1') ? 2 : 1}`)) sea.hud.tip(`This ${NAMES[w.kind]} is awake and holds on too tight. Those that the poison has washed over let go.`, 5); return;
    }
    const s = C.crack.shell, told = C.crack.bite(); if (told === 'slip') { sea.sound.step(0.7, 2.6); this.slips++; if (this.slips > 2 && this.once('slip')) sea.hud.tip('Too fast: your jaws slip. Wait until they have closed, then bite again.', 4.5); return; }
    this.noise = 1; sea.sound.cue('crack'); C.crunch(s); if (told !== 'open') return;
    const worth = C.crack.worth; C.crack.drop(9); C.spill(s, 6, 0.6); if (worth > 0) this.ate(worth); sea.journal.learn(BOOK[s.kind], 2); this.slips = 0; if (this.once('opened')) sea.hud.tip(`A whole shell is worth ${SHELLS[s.kind].worth} meals. Cracking is loud, so small fish come to steal and hunters listen. Carry shells into a thicket first.`, 7);
  }
  private feed(): void { const { sea, life } = this; if (!MITE[life.stage]) return; const n = sea.community.clouds.snap(this.mouth, life.length * 0.2 + 1.6); if (!n) return; this.jaw = Math.max(this.jaw, 0.7); this.gulp = 1; this.snack += n * MITE[life.stage]; if (this.once('mite')) sea.hud.tip('Seed shrimps. They bunch up tight just above the poison while it climbs.', 5); sea.journal.learn('ostracod', 1); if (this.snack >= 1) { const w = Math.floor(this.snack); this.snack -= w; this.ate(w); } }
  private ate(worth: number): void { const { life, sea } = this; life.eat(worth); this.gulp = 1; sea.sound.cue('eat'); sea.journal.learn(this.id, 1); if (life.eaten > 12) { sea.journal.learn(this.id, 2); sea.journal.learn('ostracod', 2); } this.onSave(); }
  private bigger(): void {
    const { life, sea, player } = this, say = (text: string) => this.after(() => sea.hud.tip(text, 8), 2.5); sea.sound.cue('find'); life.grace = Math.max(life.grace, 6); const grown = life.stage > WED; sea.hud.toast(grown ? `<b>${life.now.name}</b>` : `<b>${life.now.name}</b> You are now ${life.now.length} cm long.`, 5);
    if (life.stage === 1) say('The stems get tight for you. Out along the edge of the poison, seed shrimps swarm in golden clouds.'); if (life.stage === 2) say('Seed shrimps are mere crumbs to you now. When the poison drains, follow its edge down and crack the shells it leaves.');
    if (life.stage === WED) { this.suitor.place(player.position.x + (player.position.x > 250 ? -130 : 130), sea.community.tide.level); say('You are full grown, and Mcnamaraspis leaves you alone. Somewhere along the wall a male is waiting.'); }
    if (life.stage === HEAVY) say('Three young grow inside you. You are slower, your breath is shorter, and you eat for four. Your jaws now crack the thickest shells.'); if (life.stage === LABOR) { this.birth = new Birth(); this.litter.list.length = 0; this.litter.off = false; say('Your young want out. Find an open thicket high on the wall, above the reach of the poison.'); } this.onSave();
    if (life.adult && !this.done) { this.done = true; sea.journal.learn(this.id, 3); this.finish = 6; }
  }
  /** The shell goes wherever the mouth goes. */
  private carry(): void { const c = this.sea.community.crack, s = c.shell; if (!s) return; const m = this.mouth, q = this.player, d = SHELLS[s.kind].size * 0.32; s.x = m.x + Math.sin(q.yaw) * d; s.y = m.y - 0.4; s.z = m.z + Math.cos(q.yaw) * d; s.yaw = q.yaw + 1.2; }

  private listen(able: boolean, dt: number): void {
    const { sea, player, life } = this, C = sea.community, { hud, sound, journal } = sea, p = player.position, foe = this.life.stage >= HEAVY ? 'kimberleyichthys' as const : 'mcnamaraspis' as const, MAC = `<i>${foe[0].toUpperCase()}${foe.slice(1)}</i>`, ONY = '<i>Onychodus</i>', T = C.tide;
    for (const n of C.told.splice(0)) { if (!able) continue; if (n === 'warn') { sound.cue('danger'); if (this.once('warn')) hud.toast('<b>The poison stirs</b> It is about to climb the reef.', 4); } if (n === 'rise' && this.once('rise')) hud.tip('Stay above the violet water. Everything small is pushed up in front of it, so eat along its edge.', 6); if (n === 'high' && this.once('high')) hud.tip(`It stands still. Mind the dark holes up here: ${ONY} waits in them.`, 6); if (n === 'fall' && this.once('fall')) hud.toast('<b>The poison drains</b> Shells lie dazed where it has been. Follow it down.', 6); }
    for (const n of C.news.splice(0)) {
      const seen = !!n.at && this.onScreen(new THREE.Vector3(n.at.x, n.at.y, n.at.z)), hole = !!n.at && C.lurkers.some((l) => l.den === n.at);
      if (n.what === 'caught' && seen) { const who = hole ? 'onychodus' : C.hunters.find((h) => h.mind === n.at)?.local.id ?? 'mcnamaraspis'; journal.learn(who, 1); journal.learn(who, 2); } if (!able) continue;
      switch (n.what) {
        case 'seen': sound.cue('danger'); journal.learn(foe, 1); if (this.once(`seen${foe}`)) hud.tip(foe === 'mcnamaraspis' ? `${MAC} has seen you. Slip in among the stems of a thicket, or drop into the poison.` : `${MAC} is after you, and its jaws break armour. You are too big for the narrow thickets now: dive into the poison, or hide in an open thicket high up.`, 7); else hud.tip(`${MAC} is after you.`, 2.5); break;
        case 'lunge': sound.step(1.8, 0.5); if (this.once('lunge')) hud.tip(`It is about to rush. Dash aside with ${key('Shift', this.buttons.dash)}.`, 2.5); break;
        case 'balk': sound.cue('find'); if (this.once('balk')) hud.tip(`${MAC} will not go into the poison. Mind your breath.`, 4); break;
        case 'quit': case 'left': if (this.once('left')) hud.tip(`${MAC} has given up on you, and looks for others.`, 4); journal.learn(foe, 2); break;
        case 'gape': sound.cue('danger'); journal.learn('onychodus', 1); hud.tip(this.once('gape') ? 'Jaws open in that hole. Get out of the way!' : 'Jaws!', 2); break;
        case 'dodge': journal.learn('onychodus', 2); break;
        case 'thieves': if (this.once('thieves')) hud.tip('Small fish come for your shell. Dash to scare them, or crack it inside a thicket.', 5); break;
        case 'stolen': if (C.crack.shell) { C.crack.worth = Math.max(1, C.crack.worth - 1); sound.step(0.8, 2.2); journal.learn('moythomasia', 2); hud.tip('A bite of your meal is gone.', 2.5); } break;
        case 'bite': this.struck(hole ? 'onychodus' : foe, n.at!); break;
      }
    }
    const t = C.threat; this.compass(Math.atan2(t.at.x - p.x, t.at.z - p.z), able && life.alive ? t.level * (this.safe > 4 ? 0.5 : 1) : 0); if (able && life.alive && this.alarm.tick(dt, T.under(p) > 0, this.breath.left)) sound.step(0.9, 0.7);
  }
  private struck(who: 'onychodus' | 'mcnamaraspis' | 'kimberleyichthys', from: Spot): void {
    const { life, sea, player } = this, C = sea.community, p = player.position, name = who[0].toUpperCase() + who.slice(1), a = Math.atan2(p.x - from.x, p.z - from.z), bite = life.bite(); if (bite === 'safe') return; this.hit(); sea.sound.cue('crack'); C.dismiss(); C.crack.drop(); C.spill(p, 6, 0.5); player.yaw = a; player.speed = 70 * Math.sqrt(player.size); sea.journal.learn(who, 2);
    if (bite === 'hurt') { sea.hud.tip(`${name} bit you, but your armour held. A second bite before that heals would be the end.`, 6); return; } this.onSave();
    this.after(() => { if (!life.alive) this.card(`Caught by ${name}`, who === 'onychodus' ? `<p>It shot out of its hole, and the tusks at the tip of its jaw did the rest.</p><p>One <i>Onychodus</i> from Gogo died with an armoured fish about half its length inside its head. That it lay in wait in holes of the reef is an idea of scientists, not a certainty.</p>${GUESS}` : who === 'kimberleyichthys' ? `<p>A stout fang in front and blunt blades behind: of eight armoured fish whose jaws were tested, this one had the longest, suited to breaking into armour.</p><p>That it hunted mothers of your kind is our guess.</p>${GUESS}` : `<p>It was faster than you in open water. Only the thickets and the poison are closed to it.</p><p>We found no record of a meal inside <i>Mcnamaraspis</i>. That it hunted fish like you is our guess.</p>${GUESS}`, life.stage ? 'Start again from this size' : 'Start again'); }, 1.3);
  }

  /** Everybody who belongs to this life alone: the snails on the stems, the male, and other mothers and young. */
  private others(): void {
    const C = this.sea.community, l = this.life, off = { x: 0, y: -9999, z: 0 }, t = this.clock; this.crumbs.mesh.visible = l.stage === 0; if (l.stage === 0) this.grazers.list.forEach((g, i) => (g.gone > 0 || !g.home ? this.crumbs.set(i, off, 0, 0, 0, 0, 0) : this.crumbs.set(i, { x: g.x + Math.sin(g.side) * 0.25 * g.out, y: g.y, z: g.z + Math.cos(g.side) * 0.25 * g.out }, 2.4, g.side + Math.PI, Math.PI / 2, t + g.seed, 0.3 * g.out, 0, 0, 0)));
    const m = this.suitor, wed = l.stage === WED; this.mate.mesh.visible = wed; if (wed) this.mate.set(0, m, 26, m.yaw + 0.16 * m.shiver * Math.sin(t * 34), 0, m.phase, 0.4 + m.speed / 60, 0.04, clamp(m.turn * 0.12, -0.3, 0.3), -clamp(m.turn * 0.16, -0.4, 0.4));
    const birth = l.stage === 0 && this.parting > 0, seat = this.labour || l.stage === LABOR ? this.taken : null, pups = this.litter.list; this.kin.mesh.visible = birth || !!seat || pups.length > 0 || this.push;
    if (birth) { const o = C.wall.thickets[0], k = 9 - this.parting, a = Math.PI / 2; this.kin.set(0, { x: o.x + 26 + k * 13, y: bed(o.x, o.z) + 30 + k * 2, z: o.z + 14 }, FULL, a, 0.05, t * 6, 0.8); } else this.kin.set(0, off, 0, 0, 0, 0, 0);
    if (seat) this.kin.set(1, { x: seat.x, y: bed(seat.x, seat.z) + 15 + Math.sin(t), z: seat.z }, FULL, 0.6 + 0.3 * Math.sin(t * 0.2), 0, t * 2, 0.3); else this.kin.set(1, off, 0, 0, 0, 0, 0);
    for (let i = 0; i < 3; i++) { const b = pups[i], q = this.player, L = l.length; if (b) this.kin.set(i + 2, b, 7.2, b.yaw, 0, b.phase, 0.7); else if (this.labour && i === pups.length && this.birth.push > 0.04) { const d = L * 0.2 * this.birth.push; this.kin.set(i + 2, { x: q.position.x - Math.sin(q.yaw) * d, y: q.position.y - 1 - this.birth.push * 1.8, z: q.position.z - Math.cos(q.yaw) * d }, 7.2, q.yaw + 0.1 * Math.sin(t * 7), 0, t * 7, this.birth.push); } else this.kin.set(i + 2, off, 0, 0, 0, 0, 0); }
  }
  private draw(dt: number): void {
    this.others(); if (this.laid >= 0) return;
    const q = this.player, L = this.life.length, p = q.position, live = this.life.alive, s = this.sea.community.crack, hold = s.shell ? 0.3 + 0.25 * clamp(s.set / 0.62) : 0; this.jaw = damp(this.jaw, 0, 7, dt); const heave = this.push ? 0.05 * Math.sin(this.clock * 11) : 0, work = live ? 0.35 + 0.75 * clamp(q.speed / (FINS.cruise * Math.sqrt(q.size)), 0, 1.4) : 0.03, bob = live ? Math.sin(this.clock * 1.5) * L * 0.012 : 0;
    this.art.set(0, { x: p.x, y: p.y + bob, z: p.z }, L, q.yaw + this.gulp * 0.03 * Math.sin(this.clock * 34) + heave, q.pitch + heave * 0.6, q.phase * 1.4 + this.clock * 1.3, work, Math.max(hold, clamp(this.jaw) * 0.8, live ? 0.04 : 0.5), clamp(q.turn * 0.1, -0.35, 0.35), -clamp(q.turn * 0.14, -0.45, 0.45) + (live ? 0 : 1.2));
  }
  private advice(): string {
    const { life: l, sea } = this, C = sea.community, T = C.tide, p = this.player.position; if (!l.alive) return '';
    if (!this.labour && T.under(p) > 0 && this.breath.left <= 0.25) return `Low breath! Hold ${key('Space', this.buttons.swim)} to swim up.`;
    if (sea.hud.danger > 0.3) return ''; const F = key('F', this.buttons.action), B = this.birth; if (this.labour) return B.done ? '' : B.gaze === 'away' ? (B.spent ? 'Catch your breath.' : `It is not looking. Hold ${F} to push.`) : 'It is looking. Keep still!'; if (l.stage === WED) { const m = this.suitor; return !m.met ? 'Follow the arrow along the wall. A male is waiting there.' : m.close ? '' : 'Swim at his side, the same way as he does.'; } if (l.stage === LABOR) return 'Find an open thicket high on the wall, where the stems stand wide apart.'; if (C.crack.shell) return C.crack.bites === 0 && l.eaten < 14 ? `${F} to crack it. Bite, let your jaws close, and bite again.` : ''; if (C.shells.near(this.mouth, l.length * 0.3 + 6, (s) => s.state === 'dazed') && l.eaten < 40) return `${F} to take the shell.`;
    if (l.stage === 0 && l.eaten < 3) { if (this.clock > 9) return 'Tiny snails sit on the stems. Swim close, let go of the keys, and glide up to one.'; } if (l.stage <= 1 && l.eaten < 2) { if (T.phase === 'low' && this.clock < 9) return `${touch ? 'Push the stick' : 'Hold <b>W</b>'} to swim. ${key('Space', this.buttons.swim)} takes you up, ${key('E', this.buttons.dig)} down.`; if (l.stage) return 'Swim through the golden clouds to eat seed shrimps. The arrow shows the way.'; } if (T.under(p) > -6 && T.under(p) <= 0 && T.phase === 'rise' && l.eaten < 20) return 'The poison is right below you. Drift up with it.'; return '';
  }
  private show(dt: number, playing: boolean): void {
    const { life, player, sea: { hud, community: C } } = this, label = $('energy').firstChild!, T = C.tide, inside = T.under(player.position) > 0; if (label.nodeValue !== 'Breath') label.nodeValue = 'Breath'; hud.text('stage', `${life.now.name}, ${Math.round(life.length)} cm`); hud.bar('growth', life.adult ? life.goal : clamp(life.food / life.now.food)); hud.flag('growbar', 'ready', false); hud.flag('energy', 'show', playing && life.alive && (inside || this.breath.left < 0.98)); hud.flag('energy', 'low', this.breath.left < 0.4); hud.bar('fuel', this.breath.left);
    hud.flag('moult', 'show', playing && touch); const b = $('moult'), text = this.labour ? 'Push' : C.crack.shell ? 'Crack' : 'Bite'; if (b.textContent !== text) b.textContent = text; const tide = { low: 'The poison lies deep', warn: 'The poison stirs', rise: 'The poison is climbing', high: 'The poison stands high', fall: 'The poison is draining' }[T.phase];
    hud.text('state', life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : inside ? 'In the poison' : this.labour && !this.birth.done ? (this.birth.gaze === 'away' ? 'It looks away' : this.birth.gaze === 'on' ? 'Its eye is on you' : 'It turns its head') : this.safe > 4 ? 'Hidden in a thicket' : tide); hud.flag('state', 'bad', life.wound > 0 || inside || this.labour && this.birth.gaze === 'on'); hud.flag('state', 'good', this.safe > 4 && !inside && life.wound <= 0); hud.bar('stamina', this.labour ? this.birth.strength : player.stamina); hud.flag('effort', 'show', this.labour ? !this.birth.done : player.stamina < 0.98); if (this.labour && life.alive && !this.birth.done) { const w = C.hunters.find((h) => h.local.id === 'kimberleyichthys')!.mind; this.compass(Math.atan2(w.x - player.position.x, w.z - player.position.z), this.birth.gaze === 'on' ? 0.6 + 0.4 * this.birth.alarm : 0.12); } if (!playing) return; hud.tip(this.advice()); hud.update(dt);
  }
}
