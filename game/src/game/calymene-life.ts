import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, smooth } from '../core/noise.ts';
import { calymeneFlock, rolled } from '../creature/calymene.ts';
import type { Flock } from '../creature/kit.ts';
import { LEGACIES } from '../data/legacies.ts';
import { note } from '../ui/guide.ts';
import { $ } from '../ui/hud.ts';
import type { Body } from '../world/apart.ts';
import { Table } from '../world/calymene-table.ts';
import type { ReefCompany } from '../world/dudley.ts';
import { Ashfall, CALYMENE_STAGES, HARD, ISLES, RADIUS, Roller, stroll, type Word } from './calymene.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import { REEFS_EDGE, START, WAY as FLOW } from './dudley.ts';
import type { Mark } from './legacy.ts';
import { Life, type Saved } from './life.ts';
import { mode } from './mode.ts';

const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>', DAW = '<i>Dawsonoceras</i>', DAL = '<i>Dalmanites</i>', PHR = '<i>Phragmoceras</i>';

/**
 * One life as Calymene, the trilobite that rolls up. It walks slowly and uphill hardly at all, but as a ball it goes where the slope and the swell take it. Small, it picks crumbs out of ripples before the next swell. Growing, it lets pushes of water roll it up the side of a reef, to green film. Nearly grown, it rolls down a slope into bigger trilobites and takes their meal.
 * That it rolled up is known. That it travelled that way, and all its habits, are our guess.
 */
export class CalymeneLife extends Chapter<ReefCompany> {
  readonly id = 'calymene'; readonly buttons = { swim: '', dig: 'Hold on', action: 'Roll up', dash: '' }; readonly keys = 'F roll up, E hold on';
  readonly life: Life; override readonly roam = { near: 30, far: 190, edge: REEFS_EDGE }; readonly player = { position: new THREE.Vector3(), yaw: 0, altitude: 0, speed: 0, velocity: { x: 0, z: 0 } }; readonly roller: Roller; /** The last chapter, once it has begun. */ fall: Ashfall | null = null; readonly table: Table;
  private body: Flock; private clock = 0; private beat = 0; private scraps = 0; private safe = false; private done = false; private offer = 6; private shade: HTMLElement; private dim = false; private pitch = 0; private roll = 0; private munch = 0; private turned = 0; private grazes = false;
  constructor(sea: Sea<ReefCompany>, saved: Partial<Saved> | null) {
    super(sea); const C = sea.community; this.life = new Life(saved, CALYMENE_STAGES); this.done = this.life.adult; this.roller = new Roller(C.walk); this.body = calymeneFlock(1, C.low ? 1.3 : 2); this.body.exact.add(0); this.body.room = 0.25; this.table = new Table(C, C.roof, C.low, sea.texture); this.root.add(this.body.mesh, this.table.root);
    this.shade = Object.assign(document.createElement('div'), { className: 'parched' }); document.body.append(this.shade); this.begin(true);
  }
  override get strain(): string { return 'How long you can stay rolled up.'; }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow(this.life.length / 8, 0.76) * (this.fall ? 1.25 : 1), steps: this.roller.shut ? 0 : this.beat * 0.5, weight: 0.05, digging: 0, swimming: 0, foot: 0.05 * this.life.length }; }
  get dangers() { const p = this.player; return [this.threat(p.position, p.speed * 0.4 + 2, this.life.length * 0.6)]; }
  *outlines(): Generator<Body> { const p = this.player.position, L = this.life.length, r = this.roller, half = lerp(0.45, 0.2, r.ball); if (this.life.alive) yield { at: p, x: p.x, y: p.y, z: p.z, yaw: this.player.yaw, pitch: this.pitch, front: L * half, back: L * half, wide: L * 0.28, tall: L * lerp(0.1, 0.18, r.ball), player: true, floor: true, velocity: this.player.velocity, touches: this.table.strangers }; }
  /** Out of sight of hunters. */ get hidden(): boolean { return this.safe; }
  /** For pictures and tests: what it eats at this size, laid out afresh. */ relay(): void { this.table.gather(this.life.stage, this.roller); }

  begin(first = false): void {
    const { life, player, sea, roller: r } = this, C = sea.community, p = player.position; life.restart(); this.scraps = 0; if (!document.body.contains(this.shade)) document.body.append(this.shade); this.table.rest = null;
    let { x, z } = first ? START : p; const d = Math.hypot(x, z), m = REEFS_EDGE - 40; if (d > m) { x *= m / d; z *= m / d; } if (this.fall) { x = ISLES[0].x; z = ISLES[0].z; } const c = sea.controls; c.over = C.roof; c.solid = (x, y, z) => y < C.roof(x, z) - 0.3; sea.terrain.follow(x, z); r.mud = -1e9; r.place(x, z, life.now.length); if (this.fall) this.fall.begin(r, true);
    p.set(r.x, r.y, r.z); C.quarry = null; C.party = null; C.dusk = 0; C.held = null; C.rider = null; C.gather(r.x, r.z, this.roam.near, this.roam.far, this.roam.edge); this.table.fall = this.fall; this.table.gather(this.fall ? 3 : life.stage, r); if (this.fall) for (const h of C.hunters) C.leave(h, 1e6);
    this.face(this.fall ? this.fall.goal : this.forage() ?? { x, z: z - 60 }); r.yaw = player.yaw; this.closeCard();
  }
  override leave(): void { super.leave(); this.dim = false; this.shade.classList.remove('show'); this.shade.remove(); this.finish(); const C = this.sea.community, c = this.sea.controls; C.ash = C.bare.r = 0; c.over = c.solid = null; }
  private finish(): void { this.fall = this.table.fall = null; this.roller.mud = -1e9; }
  override get concluding(): boolean { return !!this.fall; } override get hushed(): boolean { return !!this.fall; }
  override get errand(): Mark | null { const A = this.fall; return A && A.phase !== 'done' && this.life.alive ? { x: A.goal.x, z: A.goal.z, label: A.isle >= ISLES.length - 1 ? 'Top of the reef' : A.isle === ISLES.length - 2 ? 'The last reef' : 'The next reef' } : null; }

  private launch(): void { this.shade.classList.add('show'); this.dim = true; this.after(() => { this.launchNow(); this.sea.hud.toast(`<b>Your last chapter</b> ${LEGACIES.calymene.button}`, 5); this.after(() => { this.shade.classList.remove('show'); this.dim = false; }, 0.6); }, 1.1); }
  /** For pictures and tests too: the last chapter from its start. */
  launchNow(): void { this.fall = new Ashfall(); this.begin(); }
  private over(): void {
    const { life, sea } = this; if (!life.alive || life.legacy || this.fall || !sea.controls.enabled) return; const G = LEGACIES.calymene; this.offer = 120;
    this.card('Fully grown', `<p>You are as long as a finger now, and your shell is thick. Hardly anyone on this reef can open you once you have rolled up.</p><p>${G.about}</p>`, G.button); $('again').onclick = () => { this.closeCard(); this.launch(); }; $('stayon').textContent = 'Stay on the reef'; $('stayon').hidden = false; $('stayon').onclick = () => this.closeCard();
  }

  override forage(): Spot | null {
    const { life, sea, table: T } = this, C = sea.community, p = this.player.position, at = (q: { x: number; z: number }) => ({ x: q.x, y: C.walk.height(q.x, q.z), z: q.z }); if (life.adult) return null;
    if (life.stage === 0) { this.goal = 'Crumbs'; const c = T.rows.closest(p); return c && at(c); } if (life.stage === 1) { this.goal = 'Green film'; const f = T.slopes.lead(p); return f && at(f); }
    const F = T.feast, w = F.way; if (F.left > 0 && !F.free && w) { const up = (p.x - w.foot.x) * w.ux + (p.z - w.foot.z) * w.uz, side = Math.abs((p.x - w.foot.x) * w.uz - (p.z - w.foot.z) * w.ux); const rolls = this.roller.shut && this.roller.speed > 6 && !this.climbing; /* once rolling down, the arrow stays on them to the end */ this.climbing = this.climbing ? up < 20 : up < 7 && !rolls; if (this.climbing || side > 24 && !rolls) { this.goal = 'Slope above the feast'; return at(F.lead(p)); } } this.goal = F.free ? 'Feast' : 'Roll down at them'; return at(F);
  }
  /** It has yet to get up the slope before it can roll down. */ private climbing = true;

  update(dt: number): void {
    if (this.laid) { this.settle(dt); return; }
    const { life, player: q, sea, roller: r, table: T } = this, { controls, community: C, sound } = sea, p = q.position, S = C.swell, A = this.fall, playing = controls.enabled && !this.dim, able = playing && life.alive, L = life.length; if (playing) life.update(dt); this.clock += dt; r.length = L;
    const i = able ? controls.read() : { x: 0, z: 0, dig: false }, F = able && controls.holding('KeyF', 'moult'); r.x = p.x; r.z = p.z;
    const w: Word = r.update(dt, { x: i.x, z: i.z, ball: F || !life.alive, hold: !!i.dig && !F }, S); if (able) this.word(w); else if (!life.alive) r.breath = 1;
    if (A && playing) { A.update(dt, r); this.ashes(A); } p.set(r.x, r.y, r.z); q.velocity.x = r.vx; q.velocity.z = r.vz; q.speed = r.speed; q.altitude = Math.max(0, r.y - r.floor); q.yaw = r.yaw;
    const nook = !!C.walk.nook(p.x, p.z, L) && q.altitude < 1; this.safe = !!i.dig && nook && life.alive && !r.shut; C.quarry = { x: p.x, y: p.y + L * 0.1, z: p.z, length: L, cover: this.safe ? 4 : 0, buried: this.safe, hidden: this.safe, open: able && !sea.calm && !A && life.grace <= 0 && !life.adult && life.stage > 0 }; Object.assign(C.me, { length: L, speed: r.shut ? 0 : r.speed, rush: 0 });
    if (able) { if (!A && !life.adult) this.feed(dt); if (life.grow()) this.bigger(); if (!A && life.adult && !life.legacy && !document.body.classList.contains('card') && (this.offer -= dt) <= 0) this.over(); } this.listen(able);
    if (r.shut && !r.up && r.speed > 9) { this.turned += r.speed * dt; if (this.turned > L * 1.07) { this.turned = 0; sound.step(0.35 + Math.min(0.9, r.speed / 55), 0.8 + 1.6 / L); if (r.speed > 24 && !r.muddy) C.stir({ x: p.x, y: p.y + 0.1, z: p.z }, 1); } } if (playing) controls.under = -0.02; if (playing && r.speed > 4) { const G = r.slope(); controls.tilt(0.34 + 0.75 * clamp(Math.atan(G.x * Math.sin(r.yaw) + G.z * Math.cos(r.yaw)), 0, 0.7), dt); } T.update(dt, r, this.view.scale, able); this.draw(dt); this.show(dt, playing);
  }
  private word(w: Word): void {
    const { sea, roller: r } = this, { hud, sound, community: C } = sea, F = key('F', this.buttons.action), E = key('E', this.buttons.dig); if (!w) return;
    if (w === 'rolls') { sound.step(0.9, 1.7); } if (w === 'opens') sound.step(0.5, 2.2); if (w === 'lands') { sound.thud(0.35, 0, 130); C.stir(r, 4); } if (w === 'gasps') { sound.cue('danger'); hud.tip(this.once('gasps') ? `Out of breath! Your gills need running water. Let go of ${F}, and hold on with ${E} until the bar has filled.` : 'Out of breath. Open up for a while.', 4); } if (w === 'swept') { if (this.once('swept')) hud.tip(`The swell shoves you about. Hold ${E} and your claws keep you in place, or roll up with ${F} and let it carry you.`, 6); }
  }

  private feed(dt: number): void {
    const { life, sea, roller: r, table: T } = this, C = sea.community, { hud, sound, journal } = sea, L = life.length, m = { x: r.x + Math.sin(r.yaw) * L * 0.25, z: r.z + Math.cos(r.yaw) * L * 0.25 }; this.munch = Math.max(0, this.munch - dt); this.grazes = false;
    if (life.stage === 0) { const n = r.ball < 0.2 ? T.rows.nibble(m, L * 0.62, C.swell) : 0; if (n) { this.munch = 0.35; sound.step(0.5, 2.4); this.ate(n * 0.2); } const c = T.rows.closest(m); if (!n && c && Math.hypot(c.x - m.x, c.z - m.z) < L * 0.6 && Math.abs(C.swell.flow) > 0.5 && this.once('fly')) hud.tip('The water shakes the crumbs about, and you get none. Hold on, and eat when it rests.', 5); return; }
    if (life.stage === 1) { const still = !r.shut && r.speed < 5, n = T.slopes.graze(dt, r, L, still); if (n > 0) { this.grazes = true; this.munch = 0.2; if (Math.floor((this.scraps + n) * 3) > Math.floor(this.scraps * 3)) { sound.step(0.45, 1.9); C.stir({ x: m.x, y: r.y + 0.3, z: m.z }, 1, [0.3, 0.5, 0.12]); } this.ate(n); } return; }
    const F = T.feast, n = F.eat(dt, r), w = F.update(dt, r); if (n > 0) { this.grazes = true; this.munch = 0.2; if (Math.floor((this.scraps + n) * 3) > Math.floor(this.scraps * 3)) { sound.step(0.6, 1.5); C.stir({ x: m.x, y: r.y + 0.6, z: m.z }, 2, [0.9, 0.62, 0.42]); } this.ate(n); if (F.left <= 0) hud.tip('Nothing left but shell. Another dead animal is sinking to the ground somewhere.', 4); }
    const roll = key('F', this.buttons.action); if (w === 'shoved') { this.hit(); sound.thud(0.5, 0, 120); journal.learn('caudatus', 1); hud.tip(this.once('shoved') ? `${DAL} is heavier than you, and shoves you off. On foot you will not get near. Climb the slope behind them, and come down as a ball with ${roll}.` : 'They shove you off. Come down the slope as a ball.', 5); }
    if (w === 'bowled') { sound.thud(0.8, 0, 90); sound.cue('find'); C.stir({ x: F.x, y: r.y + 1, z: F.z }, 10); journal.learn('caudatus', 1); journal.learn('caudatus', 2); hud.tip(this.once('bowled') ? `They are flying! Open up now, let go of ${roll}, and eat before they come back.` : 'Now eat, quickly!', 4); } if (w === 'weak') hud.tip(this.once('weak') ? 'Too slow: you only bumped into them. Start higher up the slope, and go with the swell.' : 'Too slow. Start higher up.', 4); if (w === 'back') hud.tip('They are coming back. Get up the slope again.', 3.5);
  }
  private ate(worth: number): void { const { life, sea } = this; this.scraps += worth; const w = Math.floor(this.scraps + 1e-6); sea.journal.learn(this.id, 1); if (!w) return; this.scraps = Math.max(0, this.scraps - w); sea.sound.cue('eat'); life.eat(w); if (life.eaten > 7) sea.journal.learn(this.id, 2); this.onSave(); }
  private bigger(): void {
    const { life, sea } = this, F = key('F', this.buttons.action), E = key('E', this.buttons.dig); this.scraps = 0; sea.sound.cue('find'); life.grace = Math.max(life.grace, 8); this.climbing = true; this.table.gather(life.stage, this.roller); sea.hud.toast(`<b>${life.now.name}</b> You left your old shell behind, and are ${life.now.length} cm long now.`, 5); this.onSave();
    if (life.stage === 1) this.after(() => sea.hud.tip(`Green film grows up the sides of the reefs. On foot that is a slow climb. Roll up with ${F} while the swell runs uphill, and hold on with ${E} before it runs back.`, 10), 2.5); if (life.stage === 2) this.after(() => sea.hud.tip(`A dead ${DAW} lies at the foot of a reef, and bigger trilobites sit round it. Climb the slope above them, roll up with ${F}, and go through them like a stone.`, 10), 2.5);
    if (life.adult && !this.done) { this.done = true; sea.journal.learn(this.id, 3); this.offer = 4; }
  }

  private listen(able: boolean): void {
    const { sea, roller: r, life, table: T } = this, C = sea.community, { hud, sound, journal } = sea, p = this.player.position, F = key('F', this.buttons.action), E = key('E', this.buttons.dig); C.spooked = false;
    if (life.stage === 0 && !this.fall) { const R = T.reacher, n = R.update(this.step, { x: p.x, z: p.z, shut: r.shut, safe: this.safe, length: life.length }, C.swell, able && !sea.calm && life.grace <= 0); if (n && able) {
      if (n === 'came') { sound.cue('danger'); journal.learn('phragmoceras', 1); hud.tip(this.once('came') ? `A young ${PHR} has seen you. When it hangs over you, roll up with ${F}: its arms slide off a ball.` : `A ${PHR} is coming.`, 5.5); } if (n === 'over') { sound.step(1.4, 0.6); if (!this.safe) hud.tip(`It reaches down. Hold ${F}!`, 1.6); }
      if (n === 'slid') { sound.step(1.2, 1.9); journal.learn('phragmoceras', 2); hud.tip(this.once('slid') ? 'Its arms find nothing to hold. Keep shut a moment longer.' : 'It slid off.', 3); } if (n === 'left' && this.once('leftr')) hud.tip('It gives up, and drifts on.', 3); if (n === 'got') { this.hit(); sound.cue('crack'); C.stir(p, 6); const b = life.bite(); r.vx += (Math.random() - 0.5) * 30; r.vz += (Math.random() - 0.5) * 30; if (b === 'dead') this.die(PHR); else if (b === 'hurt') { life.grace = Math.max(life.grace, 7 * mode.peace); hud.tip(`It pulled at your legs, and you tore free. Once more before you heal, and you are its meal. Roll up with ${F} next time.`, 5.5); } } } }
    for (const n of C.news.splice(0)) {
      const seen = !!n.at && this.onScreen(new THREE.Vector3(n.at.x, n.at.y, n.at.z)); if (n.what === 'caught' && seen) { journal.learn('dawsonoceras', 1); journal.learn('dawsonoceras', 2); } if (!able) continue;
      switch (n.what) {
        case 'seen': sound.cue('danger'); journal.learn('dawsonoceras', 1); hud.tip(this.once('seen') ? `${DAW} has seen you, and it is faster. Roll up with ${F} just before it strikes, or slip in beside a coral and hold ${E}.` : `${DAW} is after you. Be ready to roll up!`, 5.5); break;
        case 'lunge': sound.step(1.8, 0.5); if (!this.safe) hud.tip(`It is about to strike. Hold ${F}!`, 1.6); break;
        case 'quit': case 'left': if (this.once('left')) hud.tip(`${DAW} has lost you, and looks for others.`, 4); journal.learn('dawsonoceras', 2); break;
        case 'bite': {
          const a = Math.atan2(p.x - n.at!.x, p.z - n.at!.z); sound.cue('crack'); C.release(p); C.stir(p, 7); if (r.shut) { r.vx += Math.sin(a) * 46; r.vz += Math.cos(a) * 46; life.grace = Math.max(life.grace, 9 * mode.peace); sound.thud(0.6, 0, 100); journal.learn('dawsonoceras', 2); hud.tip(this.once('shutout') ? 'Nothing but shell! It struck you, and you rolled away from it.' : 'Nothing but shell for it.', 4.5); break; }
          r.vx += Math.sin(a) * 24; r.vz += Math.cos(a) * 24; this.hit(); const b = life.bite(); if (b === 'dead') this.die(DAW); else if (b === 'hurt') { life.grace = Math.max(life.grace, 8 * mode.peace); hud.tip(`It cracked your shell! Another bite before you heal will be the last. Roll up with ${F} when it strikes.`, 5); } break;
        }
      }
    }
    const t = C.threat, R = T.reacher, v = life.stage === 0 && !this.fall ? R.level : t.level, at = life.stage === 0 ? R : t.at; this.compass(Math.atan2(at.x - p.x, at.z - p.z), able ? v * (this.safe || r.shut ? 0.5 : 1) : 0);
  }
  private step = 0;
  override tick(dt: number): void { this.step = dt; super.tick(dt); }
  private die(who: string): void { const { life } = this; this.onSave(); this.after(() => { if (!life.alive) this.card('Too slow to roll up', `<p>${who} got hold of your soft legs before you had closed.</p><p>Many of your kind are found rolled up. Most likely they shut themselves in when something was wrong. No fossil from here shows what ate them.</p>${GUESS}`, life.stage ? 'Start again from this size' : 'Start again'); }, 1.6); }

  /** The last chapter: ash falls, and everything low turns to mud. */
  private ashes(A: Ashfall): void {
    const { sea, life, roller: r } = this, { hud, sound, community: C } = sea, F = key('F', this.buttons.action), E = key('E', this.buttons.dig);
    for (const n of A.news.splice(0)) {
      if (n === 'dark') { sound.thud(0.5, 0, 40); hud.tip('The sun goes out. Ash sinks through the water, thicker and thicker. Somewhere a volcano has burst.', 6); } if (n === 'floods') { sound.cue('danger'); hud.tip(`Everything low is turning to soft mud, and it is rising. Legs sink in it. A fast ball does not. Follow the arrow to the edge, wait for the swell to run your way, and roll down with ${F}.`, 10); }
      if (n === 'crosses') { sound.step(1.2, 0.6); if (this.once('crosses')) hud.tip(r.shut ? `Stay rolled up and keep your speed!` : `Your legs sink in! Roll up with ${F}!`, 3.5); } if (n === 'landed') { sound.cue('find'); hud.tip(A.isle >= ISLES.length - 1 ? `The last reef that still stands. Climb to its top. Ash weighs on your back: a short roll shakes it off.` : `Rock under you again. Hold ${E} when the swell runs back, and catch your breath. Then over the top, and down the other side.`, 7); }
      if (n === 'mired') { this.hit(); sound.cue('crack'); hud.tip(this.once('mired') ? 'You were too slow, and sank in. With your last strength you struggled back to the reef. Start higher up, just as the swell begins to run your way.' : 'You sank in, and struggled back. Start higher up, with the swell.', 6); this.player.position.set(r.x, r.y, r.z); sea.terrain.follow(r.x, r.z); } if (n === 'laden') hud.tip(`Ash lies heavy on your back. Roll up with ${F} for a moment to shake it off.`, 5);
      if (n === 'done') { const G = LEGACIES.calymene; sound.cue('find'); life.legacy = 1; this.onSave(); C.stir(r, 6); this.after(() => { if (!life.alive) return; this.card(G.title, `${G.done}<ul>${G.proof.map(note).join('')}</ul><p>When you are ready, let time pass and see what becomes of you.</p>`, 'Let time pass'); $('stayon').textContent = 'Keep exploring'; $('stayon').hidden = false; $('stayon').onclick = () => { this.closeCard(); this.finish(); this.begin(true); }; $('again').onclick = () => { this.closeCard(); this.onEnd(); }; }, 4); }
    }
  }

  private draw(dt: number): void {
    const { roller: r, life } = this, L = life.length, G = r.slope(), s = Math.sin(r.yaw), c = Math.cos(r.yaw), flat = 1 - r.ball, slow = clamp(r.speed / stroll(L)); this.beat += dt * (1.5 + 13 * slow) * (r.shut ? 0 : 1) * (this.grazes ? 0.6 : 1);
    const nod = this.munch > 0 ? 0.05 + 0.05 * Math.sin(this.clock * 15) : 0, sunk = this.fall ? this.fall.deep : 0; this.pitch = damp(this.pitch, -clamp(Math.atan(G.x * s + G.z * c), -0.85, 0.85), 10, dt); this.roll = damp(this.roll, -clamp(Math.atan(G.x * c - G.z * s), -0.6, 0.6) * (r.ball > 0.5 ? 0.35 : 1), 8, dt); const tremble = r.grip && Math.abs(this.sea.community.swell.flow) > 0.4 ? 0.03 * Math.sin(this.clock * 22) : 0;
    const at = rolled({ x: r.x, y: r.y + L * 0.012 - sunk * L * 0.22, z: r.z }, L, r.yaw, r.ball, r.spin, this.pitch - nod * flat); this.body.set(0, at, L, r.yaw + tremble, at.pitch, this.beat, 0.25 * flat + 0.75 * slow * flat, r.ball, 0, this.roll + (r.grip ? 0.1 * this.sea.community.swell.flow : 0));
  }

  private advice(): string {
    const { life: l, sea, roller: r, table: T, player: q } = this, C = sea.community, S = C.swell, still = S.calm > 0, F = key('F', this.buttons.action), E = key('E', this.buttons.dig), A = this.fall, p = q.position;
    if (A) { if (A.phase !== 'flees') return ''; if (A.shallow) return r.shut && r.speed < 8 ? `There is ground under the mud. Let go of ${F}, and walk out.` : ''; if (A.crossing) return r.shut ? 'Keep rolling!' : `Roll up! Hold ${F}!`; if (r.breath < 0.3) return `Catch your breath. Hold ${E}.`; const g = A.goal, d = Math.hypot(g.x - p.x, g.z - p.z) || 1, on = r.slope(), down = ((g.x - p.x) * on.x + (g.z - p.z) * on.z) / d; if (A.isle >= ISLES.length - 1) return still ? '' : this.pushes(g) > 0.2 ? `The swell runs uphill: ${F}!` : `It runs back. Hold ${E}.`; return down > 0.25 ? (this.pushes(g) > 0.2 ? `Now! ${F}, and stay shut.` : `Wait for the swell to run that way. Hold ${E}.`) : ''; }
    if (!l.alive || l.adult) return ''; if (sea.hud.danger > 0.3) return this.safe ? 'Keep still. It is looking for you.' : '';
    if (l.stage === 0 && l.food < 4) { const c = T.rows.closest(p), d = c ? Math.hypot(c.x - p.x, c.z - p.z) : 99; if (this.clock < 7) return `${touch ? 'Push the stick' : 'Hold <b>W</b>'} to walk. The swell will push you about.`; if (d > 16) return still ? '' : c && this.pushes(c) > 0.3 ? `The swell runs your way. Hold ${F} and let it roll you.` : `It runs against you. Hold ${E}.`; return still ? 'The water rests: walk along the line of crumbs.' : `Hold ${E} until the water rests.`; }
    if (l.stage === 1 && l.food < 3) { const f = T.slopes.closest(p); if (!f) return ''; const d = Math.hypot(f.x - p.x, f.z - p.z); if (d < f.r + l.length * 0.35) return r.shut ? `Let go of ${F}, and hold ${E}.` : r.speed < 5 ? 'Scraping. Keep still.' : `Hold ${E} and keep still to scrape.`; if (still) return d < 9 ? 'Walk on while the water rests.' : ''; return this.pushes(f) > 0.2 ? `The swell runs your way: hold ${F}!` : `It runs against you. Hold ${E}!`; }
    if (l.stage === 2 && l.food + this.scraps < 3) { const M = T.feast; if (M.left <= 0) return ''; const d = Math.hypot(M.x - p.x, M.z - p.z); if (M.free) return d < 5.4 ? (r.ball > 0.2 ? `Let go of ${F} and eat.` : 'Eating. Stay here.') : d < 30 ? 'Quick, back to the feast!' : ''; if (d > 60) return ''; if (r.shut) return 'Steer at them!'; if (this.climbing) return still ? 'Climb while the water rests.' : this.pushes(M.lead(p)) > 0.2 ? `The swell runs uphill: hold ${F}.` : `It runs back. Hold ${E}.`; return this.pushes(M) > -0.2 ? `Now roll down at them: hold ${F}!` : `Hold ${E} until the swell turns.`; } return '';
  }
  /** How well the swell runs towards a place now: -1 to 1. */
  private pushes(t: { x: number; z: number }): number { const p = this.player.position, d = Math.hypot(t.x - p.x, t.z - p.z) || 1, C = this.sea.community; return ((t.x - p.x) * FLOW.x + (t.z - p.z) * FLOW.z) / d * C.swell.flow; }
  private show(dt: number, playing: boolean): void {
    const { life, roller: r, sea: { hud, community: C }, fall: A, table: T } = this, label = $('energy').firstChild!, S = C.swell, F = T.feast; let bar = '', fill = 0, low = false;
    if (A) { if (A.phase === 'flees' && A.deep > 0.02) { bar = 'Sinking'; fill = A.deep; low = true; } else if (A.phase === 'flees' && r.load > 0.25) { bar = 'Ash on your back'; fill = r.load; low = fill > 0.6; } } else if (life.stage === 2 && r.shut && F.left > 0 && !F.free) { bar = 'Speed'; fill = clamp(r.speed / (HARD * 1.6)); low = r.speed < HARD; }
    if (bar && label.nodeValue !== bar) label.nodeValue = bar; hud.text('stage', `${life.now.name}, ${life.length.toFixed(1)} cm`); hud.bar('growth', A ? A.progress : life.adult ? 1 : clamp((life.food + this.scraps) / life.now.food)); hud.flag('growbar', 'ready', false); hud.flag('energy', 'show', playing && life.alive && !!bar); hud.flag('energy', 'low', low); hud.bar('fuel', fill); hud.flag('moult', 'show', playing && touch); const b = $('moult'); if (b.textContent !== this.buttons.action) b.textContent = this.buttons.action;
    const calm = S.calm > 0; hud.text('state', life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s${this.safe ? ', hidden' : ''}` : this.safe ? 'Hidden' : this.grazes ? 'Eating' : r.shut ? (r.speed > 12 ? 'Rolling' : 'Rolled up') : r.grip ? 'Holding on' : calm ? 'Still water' : 'The swell runs'); hud.flag('state', 'bad', life.wound > 0 || !!A && A.deep > 0.2); hud.flag('state', 'good', life.wound <= 0 && (this.safe || r.shut || this.grazes || calm)); hud.bar('stamina', r.breath); hud.flag('effort', 'show', r.breath < 0.98); hud.flag('effort', 'low', r.breath < 0.25); if (!playing) return; hud.tip(this.advice()); hud.update(dt);
  }

  // ---------------------------------------------------------------- the end
  /** Rolled up on top of the last reef, where ash and mud close over it. */ private laid: { x: number; z: number; part: number; sway: number } | null = null;
  override lie(part: number): void {
    const C = this.sea.community, p = this.player.position; if (part < 0) { this.laid = null; C.swell.power = 1; this.table.rest = null; this.table.fall = null; C.ash = 0; this.roller.mud = -1e9; this.begin(true); return; }
    if (!this.laid) { this.closeCard(); this.fall = this.table.fall = null; const o = ISLES[2], W = C.walk; let best = { x: o.x, z: o.z }, free = -1; for (let i = 0; i < 260; i++) { const a = i * 2.4, d = Math.sqrt(i) * 2.6, x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d, f = Math.min(16, ...W.near(x, z).map((c) => Math.hypot(c.x - x, c.z - z) - c.r)) - 20 * Math.abs(W.height(x + 3, z) - W.height(x - 3, z)) / 6 - 20 * Math.abs(W.height(x, z + 3) - W.height(x, z - 3)) / 6; if (f > free) { free = f; best = { x, z }; } } this.laid = { ...best, part: 0, sway: 0 }; this.sea.terrain.follow(best.x, best.z); this.roller.mud = -1e9; this.roller.place(best.x, best.z, this.life.length); p.set(this.roller.x, this.roller.y, this.roller.z); C.gather(p.x, p.z, 90, this.roam.far, this.roam.edge); for (const h of C.hunters) C.leave(h, 1e6); this.table.gather(3, p); C.ash = 1; }
    this.laid.part = part; C.swell.power = lerp(1, 0.25, smooth(0.3, 0.8, part)); const f = C.walk.height(this.laid.x, this.laid.z), L = this.life.length; this.table.rest = { level: f + lerp(-5, L * 0.46, smooth(0.22, 0.93, part)), thick: 1 };
  }
  private settle(dt: number): void {
    const q = this.laid!, C = this.sea.community, p = this.player.position, L = this.life.length, f = C.walk.height(q.x, q.z), shut = smooth(0.1, 0.2, q.part), held = smooth(0.3, 0.62, q.part); this.clock += dt; q.sway = damp(q.sway, C.swell.flow * C.swell.power * 0.5 * (1 - held) * shut, 3, dt); p.set(q.x, f, q.z); this.player.speed = 0; const move = q.sway * L * RADIUS, at = rolled({ x: q.x + FLOW.x * move, y: f + L * 0.01, z: q.z + FLOW.z * move }, L, 0.9, shut, q.sway, 0); this.body.set(0, at, L, 0.9, at.pitch, this.clock * 2, 0.3 * (1 - shut), shut, 0, 0.05 * q.sway); const r = this.roller; r.x = q.x; r.y = f; r.z = q.z; r.ball = shut; r.vx = r.vz = 0; this.table.update(dt, r, 0.8, false);
  }
  /** The last look at it, from low over the reef. */
  frame(camera: THREE.PerspectiveCamera, part: number): void { const q = this.laid; if (!q) return; const L = this.life.length, a = 1.5 + 0.55 * part, d = L * lerp(3.6, 2.1, smooth(0, 0.6, part)) * Math.max(1, 1.2 / camera.aspect), g = this.sea.community.walk.height(q.x, q.z); camera.position.set(q.x + Math.sin(a) * d, g + lerp(L * 0.75, L * 1.15, smooth(0.2, 0.8, part)), q.z + Math.cos(a) * d); camera.lookAt(q.x, g + L * 0.16, q.z); camera.updateMatrixWorld(); }
}
