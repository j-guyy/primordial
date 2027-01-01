import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, smooth } from '../core/noise.ts';
import { dudleyFlock } from '../creature/dudley.ts';
import type { Flock } from '../creature/kit.ts';
import { LEGACIES } from '../data/legacies.ts';
import { note } from '../ui/guide.ts';
import { $ } from '../ui/hud.ts';
import type { Body } from '../world/apart.ts';
import type { ReefCompany } from '../world/dudley.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import { REEFS_EDGE, START, WAY } from './dudley.ts';
import type { Mark } from './legacy.ts';
import { Life, type Saved } from './life.ts';
import { mode } from './mode.ts';
import { FLEET, Meeting, MEETINGS, NARROW, PHRAGMOCERAS_STAGES, puffed, Rider, SIGHT, type Wish } from './phragmoceras.ts';

const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>', DAW = '<i>Dawsonoceras</i>', FLOW = Math.atan2(WAY.x, WAY.z);
/** What a seed shrimp is worth at each size, and a young trilobite. */ const SEED = [1, 0.2, 0, 0], BUG = [0, 1, 0, 0];

/**
 * One life as Phragmoceras, which hangs in the swell and lets itself be carried. Small, it drifts among seed shrimps that the water lifts. Growing, it steals up on young trilobites by moving only as the water does. Nearly grown, its mouth has narrowed: it sips fine food in the lee of the corals, and can shut itself in.
 * That young ones had an open mouth and old ones a narrow one is known. What they ate, and all of these habits, are guesses.
 */
export class PhragmocerasLife extends Chapter<ReefCompany> {
  readonly id = 'phragmoceras'; readonly buttons = { swim: 'Rise', dig: 'Hold on', action: 'Snap', dash: 'Puff' }; readonly keys = 'F snap, E hold on, Space rise, Shift puff';
  readonly life: Life; override readonly roam = { near: 30, far: 190, edge: REEFS_EDGE }; readonly player = { position: new THREE.Vector3(), yaw: 0, altitude: 0, speed: 0, velocity: { x: 0, z: 0 } }; readonly rider: Rider; /** The last chapter, once it has begun. */ meeting: Meeting | null = null;
  private child: Flock; private old: Flock; private pressed = false; private puffs = false; private cool = 0; private snap = 0; private pitch = -0.4; private roll = 0; private jolt = 0; private clock = 0; private beat = 0; private scraps = 0; private safe = false; private done = false; private offer = 6; private sipping = false; private pulls = 0; private rides = 0; private turn = 0; private notices = 0; private shade: HTMLElement; private dim = false;
  constructor(sea: Sea<ReefCompany>, saved: Partial<Saved> | null) {
    super(sea); this.life = new Life(saved, PHRAGMOCERAS_STAGES); this.done = this.life.adult; this.rider = new Rider(sea.community.walk); this.child = dudleyFlock('phragyoung', 1, 1.5); this.old = dudleyFlock('phragmoceras', 3, 1.5); for (const f of [this.child, this.old]) { f.room = 0.3; for (let i = 0; i < f.count; i++) f.exact.add(i); this.root.add(f.mesh); }
    this.shade = Object.assign(document.createElement('div'), { className: 'parched' }); document.body.append(this.shade); this.begin(true);
  }
  override get strain(): string { return 'One puff costs a third of this.'; }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow(this.life.length / 9, 0.78) * (this.meeting ? 1.15 : 1), steps: 0, weight: 0, digging: 0, swimming: clamp(this.rider.own / 60), foot: 0.04 }; }
  get dangers() { const p = this.player; return [this.threat(p.position, this.rider.own + 2, this.life.length * 0.6)]; }
  *outlines(): Generator<Body> {
    const p = this.player.position, L = this.life.length, M = this.meeting; if (this.life.alive) yield { at: p, x: p.x, y: p.y, z: p.z, yaw: this.player.yaw, pitch: this.pitch, front: L * 0.4, back: L * 0.38, wide: L * 0.15, tall: L * 0.22, player: true, velocity: this.player.velocity };
    if (M) { yield { at: M.mate, x: M.mate.x, y: M.mate.y, z: M.mate.z, yaw: M.mate.yaw, pitch: -0.3, front: 5, back: 5, wide: 1.8, tall: 2.6, touches: [p], rooted: true }; if (M.rival.on) yield { at: M.rival, x: M.rival.x, y: M.rival.y, z: M.rival.z, yaw: M.rival.yaw, pitch: -0.3, front: 5, back: 5, wide: 1.8, tall: 2.6, touches: [p, M.mate], rooted: true }; }
  }
  /** It sinks by itself when nobody makes it rise: into the cloud of food below it, or back to the sand where its first meals are. */
  private settle(): number { const r = this.rider, c = this.life.stage === 2 ? this.sea.community.broth.closest(r) : null; if (c && Math.hypot(c.x - r.x, c.z - r.z) < 16) return clamp((c.y + 1.2 - r.y) / 4, -0.7, 0); const high = this.life.stage < 2 ? r.hover * 1.3 : 34; return r.y > r.floor + high ? -clamp((r.y - r.floor - high) / 6, 0, 0.6) : 0; }
  /** Out of sight of hunters. */ get hidden(): boolean { return this.safe; }

  begin(first = false): void {
    const { life, player, sea, rider: r } = this, C = sea.community, p = player.position; life.restart(); this.cool = this.snap = this.scraps = this.jolt = 0; this.relabel(); if (!document.body.contains(this.shade)) document.body.append(this.shade);
    let { x, z } = first ? START : p; const d = Math.hypot(x, z), m = REEFS_EDGE - 40; if (d > m) { x *= m / d; z *= m / d; } sea.terrain.follow(x, z); r.narrow = life.stage >= NARROW; r.place(x, z, life.now.length); p.set(r.x, r.y, r.z); C.quarry = null; C.party = null; C.dusk = 0; C.held = null; C.rider = r; C.gather(r.x, r.z, this.roam.near, this.roam.far, this.roam.edge); C.broth.clog = C.broth.stuck = 0; if (this.meeting) this.meeting = new Meeting(C.walk, C.layout.colonies, r);
    this.face(this.meeting?.mate ?? this.forage() ?? { x, z: z - 60 }); this.turn = player.yaw; this.closeCard();
  }
  override leave(): void { super.leave(); this.dim = false; this.shade.classList.remove('show'); this.shade.remove(); this.sea.community.rider = null; this.finish(); }
  private finish(): void { this.meeting = null; this.sea.community.swell.power = 1; this.relabel(); }
  override get concluding(): boolean { return !!this.meeting; } override get hushed(): boolean { return !!this.meeting; }
  override get errand(): Mark | null { const M = this.meeting, p = this.player.position; return M && M.phase !== 'done' && this.life.alive && Math.hypot(M.mate.x - p.x, M.mate.z - p.z) > 30 ? { x: M.mate.x, z: M.mate.z, label: 'The other one' } : null; }
  /** What the buttons do changes as its mouth narrows. */ private relabel(): void { const old = this.life.stage >= NARROW; Object.assign(this.buttons, { action: old ? 'Sip' : 'Snap', dig: old ? 'Shut' : 'Hold on' }); $('moult').textContent = this.buttons.action; $('dig').textContent = this.buttons.dig; for (const s of $('help').querySelectorAll('span')) { const t = (s.lastChild?.textContent ?? '').trim(), i = ['snap', 'sip', 'hold on', 'shut'].indexOf(t); if (i >= 0) s.lastChild!.textContent = ` ${i < 2 ? (old ? 'sip' : 'snap') : old ? 'shut' : 'hold on'}`; } }

  private launch(): void { this.shade.classList.add('show'); this.dim = true; this.after(() => { this.launchNow(); this.sea.hud.toast(`<b>Your last chapter</b> ${LEGACIES.phragmoceras.button}`, 5); this.after(() => { this.shade.classList.remove('show'); this.dim = false; this.sea.hud.tip('Somebody of your kind holds on to a coral up ahead. Follow the arrow.', 7); }, 0.6); }, 1.1); }
  /** For pictures and tests too: the last chapter from its start, or close to the other one. */
  launchNow(near = false): void { const C = this.sea.community; this.meeting = new Meeting(C.walk, C.layout.colonies, this.rider); this.begin(); if (near) { const M = this.meeting, r = this.rider; r.x = M.mate.x + 15; r.z = M.mate.z + 3; r.y = M.mate.y; this.player.position.set(r.x, r.y, r.z); this.sea.terrain.follow(r.x, r.z); this.face(M.mate); this.turn = this.player.yaw; } }
  private over(): void {
    const { life, sea } = this; if (!life.alive || life.legacy || this.meeting || !sea.controls.enabled) return; const T = LEGACIES.phragmoceras; this.offer = 120;
    this.card('Fully grown', `<p>Your shell is finished. Its edge has grown over your mouth and left only narrow gaps, and that is the sign that you are grown up.</p><p>${T.about}</p>`, T.button); $('again').onclick = () => { this.closeCard(); this.launch(); }; $('stayon').textContent = 'Stay on the reef'; $('stayon').hidden = false; $('stayon').onclick = () => this.closeCard();
  }

  override forage(): Spot | null {
    const { life, sea } = this, C = sea.community, p = this.player.position; if (life.adult) return null;
    if (life.stage === 0) { this.goal = 'Seed shrimps'; const s = C.seeds.closest(p); return s && { x: s.x, y: p.y, z: s.z }; } if (life.stage === 1) { this.goal = 'Young trilobites'; const b = C.bugs.closest(p, 1e9, (o) => o.ball <= 0) ?? C.bugs.closest(p); return b && { x: b.x, y: C.walk.height(b.x, b.z), z: b.z }; }
    this.goal = 'Cloud of food'; const c = C.broth.closest(p); return c && { x: c.x, y: c.y + 1, z: c.z };
  }

  update(dt: number): void {
    if (this.laid) { this.sink(dt); return; }
    const { life, player: q, sea, rider: r } = this, { controls, community: C, hud, sound } = sea, p = q.position, S = C.swell, M = this.meeting, playing = controls.enabled && !this.dim, able = playing && life.alive, L = life.length; if (playing) life.update(dt); this.clock += dt; this.cool = Math.max(0, this.cool - dt); this.snap = Math.max(0, this.snap - dt * 3.2); this.jolt = Math.max(0, this.jolt - dt * 2.2); r.length = L;
    const i = able ? controls.read() : { x: 0, z: 0, swim: false, dig: false }, F = able && controls.holding('KeyF', 'moult'), hit = F && !this.pressed, dash = able && controls.dash, puff = dash && !this.puffs; this.pressed = F; this.puffs = dash; const m = Math.min(1, Math.hypot(i.x, i.z));
    r.x = p.x; r.y = p.y; r.z = p.z; const wish: Wish = { x: i.x, z: i.z, up: i.swim ? 1 : M && !i.dig && Math.hypot(M.mate.x - p.x, M.mate.z - p.z) < 45 ? clamp((M.mate.y - p.y) / 5, -0.7, 0.7) : i.dig ? 0 : this.settle(), puff, hold: !!i.dig }; if (life.alive) { const s = r.update(dt, wish, S); if (s === 'ride') { this.rides++; this.jolt = 1; sound.step(1.5, 0.7); C.stir({ x: p.x, y: p.y, z: p.z }, 3); if (this.once('ride')) hud.tip('You caught the swell! It carries you much farther than on your own.', 4); } else if (s === 'puff') { this.jolt = 1; sound.step(1.1, 1.1); } else if (s === 'spent') { sound.step(0.5, 1.9); if (this.once('spent')) hud.tip('Out of breath. Wait a moment before the next puff.', 3); } else if (s === 'gripped') { sound.step(0.5, 1.5); if (life.stage < NARROW && this.once('grip')) hud.tip('Your arms hold on, and the swell slides past you.', 4); } } else { r.y = Math.max(r.floor + L * 0.15, r.y - dt * 7); r.shut = Math.max(0, r.shut - dt); }
    if (M && playing) this.meet(dt, M); p.set(r.x, r.y, r.z); q.velocity.x = r.vx + r.drift.x; q.velocity.z = r.vz + r.drift.z; q.speed = Math.hypot(q.velocity.x, q.velocity.z); q.altitude = Math.max(0, r.height);
    // It faces where it swims, and otherwise turns slowly to what it could eat, or to its partner.
    let want = this.turn; if (M && Math.hypot(M.mate.x - p.x, M.mate.z - p.z) < 30) { const R = M.rival, near = R.on && Math.hypot(R.x - p.x, R.z - p.z) < Math.hypot(M.mate.x - p.x, M.mate.z - p.z) - 2 && R.away < 3 ? R : M.mate; want = Math.atan2(near.x - p.x, near.z - p.z); } else if (m > 0.15) want = Math.atan2(i.x, i.z); else if (able && !r.shut) { const f = this.forage(); if (f && Math.hypot(f.x - p.x, f.z - p.z) < L * 1.6 + 3) want = Math.atan2(f.x - p.x, f.z - p.z); } this.turn = want; const off = Math.atan2(Math.sin(want - q.yaw), Math.cos(want - q.yaw)); q.yaw += clamp(off * (1 - Math.exp(-6 * dt)), -3.6 * dt, 3.6 * dt);
    const nook = !!C.walk.nook(p.x, p.z, L) && r.height < L * 1.6, shut = r.shut > 0.5; this.safe = !!i.dig && nook && life.alive; C.quarry = { x: p.x, y: p.y, z: p.z, length: L, cover: this.safe ? 4 : 0, buried: this.safe, hidden: this.safe, open: able && !sea.calm && !M && life.grace <= 0 && !life.adult }; Object.assign(C.me, { length: L, speed: r.own, rush: 0 }); C.rider = life.alive ? r : null;
    if (able) { if (!M && !life.adult) this.feed(dt, F, hit, shut); if (life.grow()) this.bigger(); if (!M && life.adult && !life.legacy && !document.body.classList.contains('card') && (this.offer -= dt) <= 0) this.over(); } this.listen(able); if (playing) { controls.under = r.height < L * 1.3 ? -0.02 : -0.35; } this.draw(dt); this.show(dt, playing);
  }

  private feed(dt: number, F: boolean, hit: boolean, shut: boolean): void {
    const { life, sea, rider: r, player: q } = this, C = sea.community, { hud, sound, journal } = sea, L = life.length, F_ = key('F', this.buttons.action); if (life.stage >= NARROW) { this.sip(dt, F && !shut); return; } if (!hit || this.cool > 0) return; this.snap = 1; this.cool = 0.75; sound.step(0.8, 1.5);
    if (life.stage === 1) { const low = r.height < L * 1.25, b = low ? C.bugs.seize(r.mouth(q.yaw, 0.3), L * 0.42 + 1) : null; if (b === 'got') { C.stir({ x: r.x + Math.sin(q.yaw) * L * 0.4, y: r.floor + 0.4, z: r.z + Math.cos(q.yaw) * L * 0.4 }, 6); sound.cue('crack'); this.ate(BUG[1]); this.cool = 1; if (life.eaten > 10) journal.learn('calymene', 2); return; } if (b === 'ball') { sound.step(1.6, 1.8); this.cool = 1.1; hud.tip(this.once('ball') ? 'Rolled up, it is all shell: your arms slide off. Wait until it opens again, and give it no reason to close.' : 'Rolled up. Keep still until it opens.', 4.5); return; } if (!low && C.bugs.closest(r, L) && this.once('high')) hud.tip(`You hang too high. Let yourself sink, or hold ${key('E', this.buttons.dig)}.`, 4); }
    const s = C.seeds.snatch(r.mouth(q.yaw), L * 0.5 + 0.7, r.own); if (s === 'got') { this.ate(SEED[life.stage]); journal.learn('seedshrimp', 1); if (life.eaten > 5) journal.learn('seedshrimp', 2); return; } this.cool = 1.1; if (s === 'dug') hud.tip(this.once('dug') ? 'While the water rests they lie in the sand. Wait: the next swell lifts them.' : 'They lie in the sand. Wait for the swell.', 4); else if (s === 'fast') hud.tip(this.once('fast') ? 'You came too fast, and whirled them away. Let go of the keys and drift along with them.' : 'Too fast. Drift with them.', 4); else if (life.stage === 0 && ++this.pulls % 5 === 0) hud.tip(`Nothing in reach. Drift until one hangs right before your arms, then ${F_}.`, 4);
  }
  /** Nearly grown: pumping water in through the slit. */
  private sip(dt: number, F: boolean): void {
    const { life, sea, rider: r, player: q } = this, C = sea.community, B = C.broth, { hud, sound } = sea, n = B.sip(dt, r.mouth(q.yaw), F); this.sipping = F && B.stuck <= 0; if (n === 'clogged') { sound.step(1.8, 0.8); sound.cue('danger'); C.stir(r.mouth(q.yaw), 8); hud.tip(this.once('clogged') ? `Sand has blocked your mouth! Running water is full of it. Let go of ${key('F', this.buttons.action)} while the swell runs, and sip only while the water rests.` : 'Blocked with sand. Let go, and sip while the water rests.', 5); return; } if (n <= 0) return; const was = Math.floor((life.food + this.scraps) * 2); this.scraps += n; if (Math.floor((life.food + this.scraps) * 2) > was) sound.step(0.5, 2); if (this.scraps >= 1) { this.scraps -= 1; this.ate(1); }
  }
  private ate(worth: number): void { const { life, sea } = this; if (life.stage < NARROW) this.scraps += worth; const w = life.stage < NARROW ? Math.floor(this.scraps + 1e-6) : worth; if (life.stage < NARROW) this.scraps -= w; sea.sound.cue('eat'); sea.journal.learn(this.id, 1); if (w) { life.eat(w); if (life.eaten > 7) sea.journal.learn(this.id, 2); this.onSave(); } }
  private bigger(): void {
    const { life, sea, rider: r } = this; this.scraps = 0; sea.sound.cue('find'); life.grace = Math.max(life.grace, 6); r.narrow = life.stage >= NARROW; this.relabel(); sea.hud.toast(`<b>${life.now.name}</b> Your shell has grown to ${life.now.length} cm.`, 5); this.onSave(); const E = key('E', this.buttons.dig);
    if (life.stage === 1) this.after(() => sea.hud.tip('Now your arms can take young trilobites. They are used to things that sway with the swell. Whatever moves while the water rests makes them roll up.', 9), 2.5); if (life.stage === 2) this.after(() => sea.hud.tip(`The edge of your shell has grown over your mouth. Prey no longer fits, so you sip fine food. But now you can shut yourself in: hold ${E}.`, 9), 2.5);
    if (life.adult && !this.done) { this.done = true; sea.journal.learn(this.id, 3); this.offer = 4; }
  }

  private listen(able: boolean): void {
    const { sea, rider: r, life } = this, C = sea.community, { hud, sound, journal } = sea, p = this.player.position, E = key('E', this.buttons.dig), old = life.stage >= NARROW; if (C.spooked) { C.spooked = false; if (able && life.stage === 1) { sound.step(1.4, 2); journal.learn('calymene', 1); hud.tip(this.once('spooked') ? `They noticed you and rolled up. Hold ${E} while the water rests, and move only while it runs.` : 'They noticed you. Keep still until they open.', 5); } }
    for (const n of C.news.splice(0)) {
      const seen = !!n.at && this.onScreen(new THREE.Vector3(n.at.x, n.at.y, n.at.z)); if (n.what === 'caught' && seen) { journal.learn('dawsonoceras', 1); journal.learn('dawsonoceras', 2); } if (!able) continue;
      switch (n.what) {
        case 'seen': sound.cue('danger'); journal.learn('dawsonoceras', 1); hud.tip(this.once('seen') ? (old ? `${DAW} has seen you, and it is faster. Just before it strikes, hold ${E} to shut yourself in.` : `${DAW} has seen you, and it is faster. Slip in beside a coral and hold ${E}, or catch the swell with ${key('Shift', this.buttons.dash)}.`) : `${DAW} is after you. ${old ? 'Be ready to shut!' : 'Hide!'}`, old ? 5 : 6); break;
        case 'lunge': sound.step(1.8, 0.5); if (!this.safe) hud.tip(old ? `It is about to strike. Hold ${E}!` : `It is about to strike. Puff aside with ${key('Shift', this.buttons.dash)}!`, 1.6); break;
        case 'quit': case 'left': if (this.once('left')) hud.tip(`${DAW} has lost you, and looks for others.`, 4); journal.learn('dawsonoceras', 2); break;
        case 'bite': {
          const a = Math.atan2(p.x - n.at!.x, p.z - n.at!.z); r.vx += Math.sin(a) * 22; r.vz += Math.cos(a) * 22; sound.cue('crack'); C.release(p); C.stir(p, 7); if (r.shut > 0.45) { life.grace = Math.max(life.grace, 8 * mode.peace); sound.thud(0.5, 0, 90); journal.learn('dawsonoceras', 2); hud.tip(this.once('shutout') ? 'It found nothing but shell, and gave up. A narrow mouth is a good door.' : 'Nothing but shell for it.', 4.5); break; }
          this.hit(); const b = life.bite(); if (b === 'dead') this.die(); else if (b === 'hurt') { life.grace = Math.max(life.grace, 8 * mode.peace); hud.tip(`It tore at your arms! Another bite before you heal will be the last. Hide with ${E}.`, 5); } break;
        }
      }
    }
    const t = C.threat; this.compass(Math.atan2(t.at.x - p.x, t.at.z - p.z), able ? t.level * (this.safe || r.shut > 0.5 ? 0.5 : 1) : 0);
  }
  private die(): void { const { life } = this; this.onSave(); this.after(() => { if (!life.alive) this.card('Pulled out of your shell', `<p>${DAW} got hold of your arms before you could draw them in.</p><p>No fossil shows what hunted <i>Phragmoceras</i>. Some shells of its relatives carry healed breaks, so somebody tried.</p>${GUESS}`, life.stage ? 'Start again from this size' : 'Start again'); }, 1.6); }

  /** The last chapter: mouth to mouth in the swell. */
  private meet(dt: number, M: Meeting): void {
    const { sea, rider: r, player: q, life } = this, C = sea.community, { hud, sound } = sea, E = key('E', this.buttons.dig), puff = key('Shift', this.buttons.dash); if (!life.alive) return; M.update(dt, r, q.yaw, C.swell);
    for (const n of M.news.splice(0)) {
      if (n === 'near') hud.tip(M.round === 0 ? 'Your shells leave only narrow gaps, so you can meet only mouth to mouth. Come close, slowly, and then sway as the other one sways. Do not press.' : M.round === 1 ? 'Somebody else is coming too. Do not let them get in between.' : 'The swell is growing, and some waves are great ones now.', 8); if (n === 'joined') { sound.step(0.7, 1.4); if (this.once('joined')) hud.tip('Your arms touch. Stay just as close while the swell moves you both.', 5); }
      if (n === 'knock') { sound.step(1.7, 1.3); hud.tip(this.once('knock') ? 'Your shells knocked together, and the other one shut itself in. Back off a little, and come again slowly.' : 'Too hard. Back off a little.', 3.5); } if (n === 'leaves') { sound.cue('find'); hud.tip(M.round === 1 ? 'The other one lets go of the coral, and drifts on along the reef. Follow it!' : 'It drifts on again. Once more, and it will stay with you.', 6); }
      if (n === 'rival') { sound.cue('danger'); hud.tip(`The rival is mouth to mouth with your partner! Push it away: a puff with ${puff}, right into its side.`, 5); } if (n === 'shoved') { sound.thud(0.6, 0, 110); C.stir(M.rival, 6); hud.tip('That sent it off. Back to the other one, before it returns!', 3.5); } if (n === 'lost') { sound.cue('crack'); hud.tip('The rival stayed too long, and your partner moved on. Follow it, and keep the rival off this time.', 6); }
      if (n === 'great') { sound.cue('danger'); hud.tip(`A great swell is coming. Hold ${E}, shut yourself in, and let it run over you!`, 3); } if (n === 'torn') { this.hit(); this.jolt = 1; sound.cue('crack'); hud.tip('The great swell swept you away. Shut yourself in before the next one.', 4); } if (n === 'kept') { sound.thud(0.5, 0, 60); hud.tip('It ran over both of you. Now open up again, and close to the other one.', 3.5); }
      if (n === 'done') { const G = LEGACIES.phragmoceras; sound.cue('find'); life.legacy = 1; this.onSave(); this.after(() => { if (!life.alive) return; this.card(G.title, `${G.done}<ul>${G.proof.map(note).join('')}</ul><p>When you are ready, let time pass and see what becomes of you.</p>`, 'Let time pass'); $('stayon').textContent = 'Keep exploring'; $('stayon').hidden = false; $('stayon').onclick = () => { this.closeCard(); this.finish(); }; $('again').onclick = () => { this.closeCard(); this.onEnd(); }; }, 5); }
    }
  }

  private draw(dt: number): void {
    const { rider: r, life, player: q, sea } = this, S = sea.community.swell, L = life.length, old = life.stage >= NARROW, M = this.meeting, run = S.flow * S.power * (r.grip ? 0.5 : 1), toward = Math.cos(q.yaw - FLOW), across = Math.sin(q.yaw - FLOW), go = clamp(r.own / puffed(L)), rock = Math.sin(this.clock * 1.7) * 0.05;
    // The body hangs below the middle of its shell like a pendulum, so the swell tips it and it swings back.
    this.pitch = damp(this.pitch, !life.alive ? 0.1 : r.grip ? -0.92 : r.shut > 0.5 ? -0.15 + 0.35 * run * toward : -0.44 + 0.24 * go + 0.26 * run * toward + rock + this.jolt * 0.3, r.grip ? 7 : 4, dt); this.roll = damp(this.roll, (life.alive ? 0 : 1.35) + -0.3 * run * across * (r.shut > 0.5 ? 1.8 : 1), 4, dt); this.beat += dt * (3 + 6 * go); const on = old ? this.old : this.child, off = old ? this.child : this.old, kick = this.jolt > 0.6 ? (this.jolt - 0.6) * L * 0.1 : 0, y = Math.sin(this.clock * 1.3) * L * 0.012 * (r.grip ? 0 : 1);
    on.set(0, { x: r.x - Math.sin(q.yaw) * kick, y: r.y + y, z: r.z - Math.cos(q.yaw) * kick }, L, q.yaw + (this.sipping ? 0.02 * Math.sin(this.clock * 12) : 0), this.pitch, this.beat, 0.5 + 0.5 * go, old ? Math.max(r.shut, life.alive ? 0 : 0.3) : this.snap > 0.5 ? (1 - this.snap) * 1.6 : this.snap * 1.6, 0, this.roll); off.set(0, r, 0, 0, 0, 0, 0);
    if (M) { const m = M.mate, v = M.rival, tip = (w: number, a: number) => -0.34 + S.flow * S.power * a * Math.cos(w - FLOW); this.old.set(1, m, 11.6, m.yaw, tip(m.yaw, 0.24), this.clock * 3, 0.6, m.shut, 0, -0.2 * S.flow * S.power * Math.sin(m.yaw - FLOW)); this.old.set(2, v, v.on ? 12 : 0, v.yaw, tip(v.yaw, 0.3), this.clock * 3.3 + 2, 0.7, v.shut, 0, -0.25 * S.flow * Math.sin(v.yaw - FLOW)); } else { this.old.set(1, r, 0, 0, 0, 0, 0); this.old.set(2, r, 0, 0, 0, 0, 0); }
  }

  private advice(): string {
    const { life: l, sea, rider: r, player: q } = this, C = sea.community, S = C.swell, still = S.calm > 0, F = key('F', this.buttons.action), E = key('E', this.buttons.dig), M = this.meeting, p = q.position;
    if (M) { if (M.phase !== 'meet') return ''; if (M.looms) return r.shut > 0.5 ? 'Stay shut until it has passed.' : still ? `Hold ${E}!` : ''; const d = Math.hypot(M.mate.x - p.x, M.mate.z - p.z); return d > 32 ? '' : M.hold > 0.02 ? 'Stay just as close.' : Math.abs(M.mate.y - p.y) > 5 ? (M.mate.y > p.y ? `${key('Space', this.buttons.swim)} to rise to the other one.` : '') : d > 17 ? 'Closer, slowly.' : ''; }
    if (!l.alive || l.adult) return ''; if (sea.hud.danger > 0.3) return this.safe ? 'Keep still. It is looking for you.' : '';
    if (l.stage === 0 && l.food < 4) { const s = C.seeds.closest(p), d = s ? Math.hypot(s.x - p.x, s.z - p.z) : 99; if (this.clock < 7) return `${touch ? 'Push the stick' : 'Hold <b>W</b>'} to swim. The swell carries you as well.`; if (d > 26) return `${key('Shift', this.buttons.dash)} just as the swell starts your way, and it carries you far.`; if (d < 8) return still ? 'They lie in the sand. Wait for the swell.' : d < 2.4 ? (r.own > FLEET ? 'Too fast. Let go and drift.' : `Now! ${F}`) : 'They drift as you do. Swim gently up to one.'; return ''; }
    if (l.stage === 1 && l.food < 3) { const b = C.bugs.closest(p), d = b ? Math.hypot(b.x - p.x, b.z - p.z) : 99; if (!b || d > SIGHT + 12) return ''; if (b.ball > 0) return d < 14 ? 'Wait until they open.' : ''; return d < l.length * 0.62 ? `Now! ${F}` : still ? `The water rests. Hold ${E} and keep still.` : 'The swell runs: now move with it.'; }
    if (l.stage === 2 && l.food + this.scraps < 3) { const m = r.mouth(q.yaw), c = C.broth.at(m), n = C.broth.closest(p), d = n ? Math.hypot(n.x - p.x, n.z - p.z) : 99; if (C.broth.stuck > 0) return `Let go of ${F}.`; if (c) return C.broth.grit < 0.4 ? `Clear water: hold ${F} and sip.` : `Sand in the water. Let go of ${F}.`; if (n && d < 16 && Math.abs(n.y - m.y) > 5) return n.y > m.y ? `${key('Space', this.buttons.swim)} to rise into the cloud.` : `Let go of ${key('Space', this.buttons.swim)} and sink into the cloud.`; return ''; } return '';
  }
  private show(dt: number, playing: boolean): void {
    const { life, rider: r, sea: { hud, community: C } } = this, label = $('energy').firstChild!, p = this.player.position, M = this.meeting, S = C.swell, B = C.broth; let bar = '', fill = 0, low = false; this.notices = 0; if (life.stage === 1) for (const b of C.bugs.list) if (b.gone <= 0 && Math.hypot(b.x - p.x, b.z - p.z) < SIGHT) this.notices = Math.max(this.notices, b.wary);
    if (M) { if (M.phase === 'meet' && Math.hypot(M.mate.x - p.x, M.mate.z - p.z) < 30) { bar = 'Together'; fill = M.hold; } } else if (life.stage === 1 && this.notices > 0.04) { bar = 'They notice'; fill = this.notices; low = fill > 0.55; } else if (life.stage === 2 && (B.clog > 0.03 || B.stuck > 0)) { bar = 'Sand in your mouth'; fill = B.stuck > 0 ? 1 : B.clog; low = fill > 0.5; }
    if (bar && label.nodeValue !== bar) label.nodeValue = bar; hud.text('stage', `${life.now.name}, ${life.length.toFixed(1)} cm`); hud.bar('growth', M ? M.progress : life.adult ? 1 : clamp((life.food + this.scraps) / life.now.food)); hud.flag('growbar', 'ready', false); hud.flag('energy', 'show', playing && life.alive && !!bar); hud.flag('energy', 'low', low); hud.bar('fuel', fill); hud.flag('moult', 'show', playing && touch && !life.adult); const b = $('moult'); if (b.textContent !== this.buttons.action) b.textContent = this.buttons.action;
    const shut = r.shut > 0.5, calm = S.calm > 0; hud.text('state', life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s${this.safe ? ', hidden' : ''}` : shut ? 'Shut in' : this.safe ? 'Hidden' : M ? (M.phase === 'done' ? 'Together' : M.phase === 'moves' ? 'It drifts on' : M.looms ? 'A great swell' : `Meeting ${M.round + 1} of ${MEETINGS}`) : r.grip ? 'Holding on' : calm ? 'Still water' : r.surf ? 'Riding the swell' : 'The swell runs'); hud.flag('state', 'bad', life.wound > 0 || (!!M && M.looms && !shut)); hud.flag('state', 'good', life.wound <= 0 && (this.safe || shut || r.surf > 0 || calm)); hud.bar('stamina', r.breath); hud.flag('effort', 'show', r.breath < 0.98); if (!playing) return; hud.tip(this.advice()); hud.update(dt);
  }

  // ---------------------------------------------------------------- the end
  /** The empty shell, sinking to the sand, where the swell rolls it until mud holds it. */ private laid: { x: number; z: number; part: number; roll: number; turn: number } | null = null;
  override lie(part: number): void {
    const C = this.sea.community, p = this.player.position; if (part < 0) { this.laid = null; C.swell.power = 1; this.rider.place(p.x, p.z, this.life.length); p.y = this.rider.y; return; }
    if (!this.laid) { this.closeCard(); this.finish(); const { x, z } = C.clearing(); this.laid = { x, z, part: 0, roll: 0, turn: 0.9 }; this.sea.terrain.follow(x, z); p.set(x, C.walk.height(x, z) + 26, z); for (const h of C.hunters) h.onMe = false; C.rider = null; C.gather(x, z, 90, this.roam.far, this.roam.edge); }
    this.laid.part = part; C.swell.power = lerp(1, 1.9, clamp(part * 1.4 - 0.2)); if (part > 0.62 && Math.random() < 0.6) C.stir({ x: this.laid.x + (Math.random() - 0.5) * 40, y: p.y + 2, z: this.laid.z + (Math.random() - 0.5) * 40 }, 2);
  }
  private sink(dt: number): void {
    const q = this.laid!, C = this.sea.community, p = this.player.position, L = this.life.length, S = C.swell, down = smooth(0.02, 0.4, q.part), on = smooth(0.34, 0.44, q.part), f = C.walk.height(q.x, q.z), held = smooth(0.66, 0.84, q.part), push = S.lean * (1 - held); q.turn += dt * 0.25 * (1 - on); const lean = S.lean * S.power, ax = WAY.x * lean * lerp(5, 2.6, on) * (1 - held * 0.9), az = WAY.z * lean * lerp(5, 2.6, on) * (1 - held * 0.9); p.set(q.x + ax, lerp(f + 30, f + L * lerp(0.15, 0.08, held), down), q.z + az); q.roll = damp(q.roll, on * (1.25 + 0.5 * push), 3.5, dt); this.player.speed = 0;
    this.old.set(0, p, L, q.turn, lerp(-0.75 + 0.2 * Math.sin(this.clock), 0.08, on), 0, 0, 1, 0, q.roll); this.child.set(0, p, 0, 0, 0, 0, 0); this.old.set(1, p, 0, 0, 0, 0, 0); this.old.set(2, p, 0, 0, 0, 0, 0); this.clock += dt;
  }
  /** The last look at it, from low over the sand. */
  frame(camera: THREE.PerspectiveCamera, part: number): void { const q = this.laid; if (!q) return; const L = this.life.length, a = 0.5 + 0.5 * part, d = L * lerp(4, 2.4, smooth(0, 0.5, part)) * Math.max(1, 1.2 / camera.aspect), g = this.sea.community.walk.height(q.x, q.z), p = this.player.position, y = Math.max(p.y * 0.7 + g * 0.3, g + L * 0.12); camera.position.set(q.x + Math.sin(a) * d, lerp(g + L * 1.2, g + d * 0.5, smooth(0.2, 0.7, part)), q.z + Math.cos(a) * d); camera.lookAt(q.x, y, q.z); camera.updateMatrixWorld(); }
}
