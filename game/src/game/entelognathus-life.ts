import * as THREE from 'three/webgpu';
import { ENTELOGNATHUS_STAGES, Rival, fits, homeFor, nearest, type Thicket } from './bay.ts';
import { Chapter, closest, key, type Sea, type Spot } from './chapter.ts';
import { Life, type Saved } from './life.ts';
import type { Mark } from './legacy.ts';
import { Lesson } from './sizes.ts';
import { Swimmer, type Fins } from '../creature/swimmer.ts';
import type { Flock } from '../creature/kit.ts';
import { qujingFlock } from '../creature/qujing.ts';
import { part } from '../creature/known.ts';
import { PARTED } from './qujing-story.ts';
import { clamp, damp, lerp, smooth } from '../core/noise.ts';
import type { Body } from '../world/apart.ts';
import { swimmer } from '../world/bodies.ts';
import type { Dweller } from '../world/dwellers.ts';
import type { BayCompany, Hunter } from '../world/qujing.ts';
import { $ } from '../ui/hud.ts';

const FULL = 21, FINS: Fins = { cruise: 46, dash: 122, turn: 3.6, climb: 34, keel: 2.4, ceiling: 150, dashTime: 1.5, rest: 4.5, bulk: { front: 7.4, back: 6, wide: 2.1, tall: 2.2 } };
const BRUISES = 3, GUESS = '<p class="proof"><b class="guess">Our guess</b></p>', NAMES: Record<string, string> = { megamastax: '<i>Megamastax</i>', guiyu: '<i>Guiyu</i>' };
const CAUGHT: Record<string, [string, string]> = {
  megamastax: ['Caught by Megamastax', `<p>A narrow head, long as a spade, and rows of fangs set on cushions: made for holding on to soft, slippery prey.</p><p>Its teeth are real fossils. That it hunted fish like you is likely but not shown, as no last meal has been found.</p>${GUESS}`],
  guiyu: ['Caught by Guiyu', `<p>It had waited at the edge of the corals, and you came out in front of it.</p><p><i>Guiyu</i> had real jaws with teeth. What it ate is not known, so this catch is our guess.</p>${GUESS}`],
};

/** One life as Entelognathus: tiny and at home between the corals, then a digger and biter out on the mud, then the owner of a thicket that others want too. */
export class EntelognathusLife extends Chapter<BayCompany> {
  readonly id = 'entelognathus'; readonly buttons = { swim: 'Rise', dig: 'Sink', action: '', dash: 'Dart' }; readonly keys = 'Shift dart, Space rise, E sink or dig'; override readonly sweep = 1.12;
  readonly life: Life; readonly player: Swimmer; override readonly roam = { near: 12, far: 150, edge: 1300 };
  readonly rival = new Rival(); protected override readonly lesson = new Lesson('entelognathus'); private art: Flock; private rivalArt: Flock; private mouth = new THREE.Vector3(); private jaw = 0; private gape = 0; private part = 0; private nibble = 0; private digging = 0; private sunk = 0; /** How far inside the corals it is, in cm. */ cover = 0;
  /** The thicket it has taken for its own, how long it has been looking one over, how often it was hit, and how long until the next rival. */ den: Thicket | null = null; private looking = 0; private lost = 0; bruises = 0; private next = 0; private rounds = 0; private finish = -1; private done = false; private felt = 0;
  constructor(sea: Sea<BayCompany>, saved: Partial<Saved> | null) {
    super(sea); this.life = new Life(saved, ENTELOGNATHUS_STAGES); this.done = this.life.adult; this.player = new Swimmer(FINS, sea.terrain, sea.solids); this.art = qujingFlock('entelognathus', 1, 2); this.rivalArt = qujingFlock('entelognathus', 1, 1.6); this.art.room = this.rivalArt.room = 0.3; this.root.add(this.art.mesh, this.rivalArt.mesh); this.begin(true);
  }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow((this.life.length / 7.2) * 0.86, 0.86), steps: 0, weight: 0, digging: this.digging, swimming: clamp(p.speed / 50) }; }
  get dangers() { const p = this.player; return [this.threat(p.position, p.speed, 1.5 + this.life.length * (p.dashing ? 1.15 : 0.45))]; }
  *outlines(): Generator<Body> { if (this.life.alive) yield swimmer(this.player, { player: true }); }
  private far(): void { const s = this.view.scale; this.roam.far = 105 + 105 * s; this.roam.near = 9 + this.life.length * 1.2; }
  private ground = (x: number, z: number) => this.sea.terrain.height(x, z);
  /** What every size is told at the start of it. */
  private get briefing(): string { return ['', '', 'You are full grown. Small gaps shut you out, so good hiding places are few. Find corals with wide gaps, and make them yours.', ''][this.life.stage]; }

  begin(first = false): void {
    const { life, player, sea } = this, C = sea.community, bay = C.bay; life.restart(); this.part = this.bruises = this.digging = this.looking = 0; this.finish = -1; this.den = null; this.dry = false; this.rival.mood = 'gone'; this.next = 8;
    // A life starts at the rim of a thicket that suits its size.
    const at = first && life.stage === 0 ? { x: 0, z: 0 } : player.position, home = homeFor(life.now.length), t = nearest(bay, at, (o) => o.ways === home)!, a = Math.atan2(at.x - t.x, at.z - t.z), out = t.r + life.now.length * 0.6 + 7, x = t.x + Math.sin(a) * out, z = t.z + Math.cos(a) * out;
    sea.terrain.follow(x, z); player.size = life.now.length / FULL; player.place(x, z, a + Math.PI, 5 + life.now.length * 0.5); player.speed = 0; this.far(); C.scale = this.view.scale; C.lively = life.stage < 1; C.digs = life.stage > 0; C.settles = false; C.gather(x, z, this.roam.near, this.roam.far, this.roam.edge); this.face((life.stage ? null : this.forage()) ?? { x: t.x, z: t.z }); sea.controls.pitch = life.stage ? 0.14 : 0.2; /* what matters here swims above the mud */ this.closeCard();
  }
  override forage(): Spot | null {
    const p = this.player.position, C = this.sea.community, l = this.life; if (l.adult || (l.stage === 2 && !this.bruises)) return null; if (l.stage === 0) return closest(p, C.mites.filter((m) => m.gone <= 0 && m.colony >= 0 && !C.bare(C.bay.colonies[m.colony].thicket))); return closest(p, [...C.nests.list.filter((n) => n.many > 0).map((n) => ({ x: n.x, y: this.ground(n.x, n.z) + 2, z: n.z })), ...C.scraps.filter((s) => s.left > 4 && !this.dire(s)), ...C.small.list.filter((t) => t.id === 'kuantitrilobite' && t.gone <= 0 && !t.held)]);
  }
  protected override freshest(): Spot | null { return closest(this.player.position, this.sea.community.nests.list.filter((n) => n.many > 0).map((n) => ({ x: n.x, y: this.ground(n.x, n.z) + 2, z: n.z }))); }
  /** Whether a feeding hunter is still beside it. */
  private dire(s: { x: number; z: number }): boolean { return this.sea.community.hunters.some((h) => h.id === 'megamastax' && h.meal && Math.hypot(h.mind.x - s.x, h.mind.z - s.z) < 60); }
  override get errand(): Mark | null {
    if (this.life.alive && !this.life.stage && this.dry) { const t = this.sea.community.stocked(this.player.position); return t ? { x: t.x, z: t.z, label: 'More corals' } as Mark : null; }
    if (!this.life.alive || this.life.stage !== 2) return null; const p = this.player.position, r = this.rival; if (r.here && r.mood !== 'flee') return { x: r.x, z: r.z, label: 'Rival' } as Mark;
    const t = this.den ?? nearest(this.sea.community.bay, p, (o) => o.ways === 'wide'); return t && Math.hypot(t.x - p.x, t.z - p.z) > t.r * 0.8 ? ({ x: t.x, z: t.z, label: this.den ? 'Your corals' : 'Wide corals' } as Mark) : null;
  }

  /** How far its body has come apart on the mud, or below 0 while it lives; and the two pieces, made when they are needed. */ private laid = -1; private halves: [Flock, Flock] | null = null;
  override lie(share: number): void {
    if (share < 0) { this.laid = -1; for (const h of this.halves ?? []) h.mesh.visible = false; this.art.mesh.visible = true; return; }
    if (!this.halves) { this.halves = [part(qujingFlock(this.id, 1, 2), PARTED, true), part(qujingFlock(this.id, 1, 2), PARTED, false)]; for (const h of this.halves) { h.room = 0.2; this.root.add(h.mesh); } }
    if (this.laid < 0) { this.rival.mood = 'gone'; this.finish = -1; this.fell = this.player.position.y; } this.laid = share; for (const h of this.halves) h.mesh.visible = share > 0.5; this.art.mesh.visible = share <= 0.5; this.draw();
  }
  private fell = 0;

  update(dt: number): void {
    if (this.laid >= 0) { this.far(); this.sea.community.near = []; if (this.sea.community.quarry) this.sea.community.quarry.open = false; this.draw(); return; }
    const { life, player, sea } = this, { controls, community: C } = sea, playing = controls.enabled, p = player.position, able = playing && life.alive; if (playing) life.update(dt); this.far(); player.size = life.length / FULL; C.running = able && (life.stage > 0 || life.eaten > 7); C.lively = life.stage < 1; C.digs = life.stage > 0;
    const i = controls.read(), low = player.altitude < life.length * 0.3 + 2.2, dig = able && life.stage > 0 && low && !!i.dig && !player.dashing; if (life.alive) { const slow = dig ? 0.3 : 1; player.update(dt, playing ? { x: i.x * slow, z: i.z * slow, up: (i.swim ? 1 : 0) - (i.dig ? 1 : 0), dash: controls.dash && !dig } : { x: 0, z: 0, up: 0, dash: false }, sea.near); } else p.y = Math.max(p.y - dt * 5, this.ground(p.x, p.z) + life.length * 0.08);
    this.cover = C.covered(p); if (this.dry && this.cover > 3 && C.stocked(p) === nearest(C.bay, p)) this.dry = false; this.digging = damp(this.digging, dig ? 1 : 0, 6, dt); this.mouth.set(Math.sin(player.yaw) * Math.cos(player.pitch), Math.sin(player.pitch) - this.digging * 0.4, Math.cos(player.yaw) * Math.cos(player.pitch)).multiplyScalar(life.length * 0.45).add(p); this.gape = 0; this.nibble -= dt;
    C.quarry = { x: p.x, y: p.y, z: p.z, length: life.length, cover: this.cover, open: able && !sea.calm && life.grace <= 0 && !this.rival.here, speed: player.speed };
    if (able) { if (life.stage === 0) this.pick(); if (life.stage > 0 && !this.snap()) this.bite(); if (dig) this.root_(dt); this.scavenge(); if (life.stage === 2 || this.rival.here) this.own(dt); if (life.stage < 2) { while (this.part >= 1) { this.part -= 1; this.fed(); } if (life.grow()) this.bigger(); } }
    this.jaw = damp(this.jaw, Math.max(this.gape, dig ? 0.45 + 0.4 * Math.sin(this.felt * 9) : 0), 16, dt); this.felt += dt; this.hunted(able);
    const r = this.rival; C.near = r.here ? [{ id: 'entelognathus', x: r.x, y: r.y, z: r.z, length: r.length }] : []; this.draw(); this.show(dt, playing); if (this.finish > 0 && (this.finish -= dt) <= 0 && life.alive) this.adult();
  }

  /** Whether the corals it is in, or last was in, have been picked bare. */ private dry = false;
  /** Small: tiny animals sit on the corals, and it picks them off one by one. */
  private pick(): void {
    const { life, sea, player } = this, C = sea.community, m = C.mite(this.mouth, 0.9 + life.length * 0.42); if (!m) return; const d = Math.hypot(m.x - this.mouth.x, m.y - this.mouth.y, m.z - this.mouth.z); this.gape = 0.8; if (this.nibble > 0) return;
    if (player.speed > 26 && m.hop <= 0 && Math.random() < 0.3) { C.spook(m); this.nibble = 0.25; return; } if (d > 0.7 + life.length * 0.26) return; this.dry = false; const bare = C.pick(m); this.nibble = 0.22; this.part += 1; sea.sound.step(0.45, 2.4); if (this.once('first')) sea.hud.tip('Got it. Real jaws can open, shut and hold on. Few animals before you could do that.', 5);
    if (bare) { this.dry = true; if (life.food + this.part < life.now.food) sea.hud.tip(this.once('bare') ? 'These corals are picked bare. There are more across the open mud. Look out for <i>Guiyu</i> before you go.' : 'Picked bare. On to the next corals.', 5); }
  }
  /** Half grown and older: a trilobite rolls up when it is touched, and takes a second bite, or one at full speed. */
  private bite(): void {
    const { life, sea, player } = this, C = sea.community, t = C.small.quarry(['kuantitrilobite'], this.mouth, life.length * 0.2 + 2.6); if (!t) { const n = C.small.quarry(['kuantitrilobite'], this.mouth, life.length * 0.5 + 5); if (n) this.gape = 0.7; return; } this.gape = 1; if (this.nibble > 0) return; this.nibble = 0.85;
    const T = t as Dweller & { ox: number }; if (T.act < 0.05 && !player.dashing) { T.act = 0.1; T.ox = 5; sea.sound.cue('crack'); C.puff(t.x, t.y + 1, t.z, 5); if (this.once('curl')) sea.hud.tip(`It rolled up, hard side out. Bite again to crack it. Dart at the next one with ${key('Shift', this.buttons.dash)} to be faster than it is.`, 6); return; }
    C.small.take(t); C.spill({ x: t.x, y: t.y + 2, z: t.z }, 2, 0.55, 5); C.puff(t.x, t.y + 1, t.z, 7); sea.sound.cue('crack'); sea.journal.learn('kuantitrilobite', 2); this.reward(3);
  }
  private reward(worth: number): void { if (this.life.stage < 2) this.part += worth; else if (this.bruises > 0) { this.bruises--; this.sea.sound.cue('eat'); this.sea.hud.tip('That does you good.', 2); } else this.sea.sound.cue('eat'); }
  /** Digs up a mound. What lies in it bolts, and has to be caught. */
  private root_(dt: number): void {
    const { sea, life, player } = this, C = sea.community, m = this.mouth, floor = this.ground(m.x, m.z), was = C.nests.list.some((n) => n.stir > 0), n = C.nests.dig(dt, m, player.yaw, floor); this.sunk += dt; if (this.sunk > 0.3) { this.sunk = 0; C.puff(m.x, floor + 0.6, m.z, life.length * 0.3); sea.sound.step(0.5, 0.8); }
    if (n) { sea.sound.thud(0.35, 0, 110); C.puff(n.x, floor + 2, n.z, 6 + n.many * 1.6); C.alarm(n.x, n.z); if (n.many > 3 && this.once('rich')) sea.hud.tip('A rich one! But the cloud you raise can be seen from far away. Eat quickly, and know your way back to the corals.', 5); } else if (!was && !C.nests.list.some((o) => o.stir > 0) && this.felt > this.idle + 4) { this.idle = this.felt; sea.hud.tip('Nothing here. Dig where a mound breathes out little clouds of mud.', 3); }
  }
  private idle = 0;
  /** Snaps up one of those that bolt. */
  private snap(): boolean {
    const { sea, life } = this, N = sea.community.nests; if (!N.loose.length) return false; if (N.loose.some((b) => Math.hypot(b.x - this.mouth.x, b.z - this.mouth.z) < life.length * 1.3)) this.gape = 0.8; if (this.nibble > 0 || !N.snap(this.mouth, life.length * 0.2 + 2.2)) return false;
    this.nibble = 0.16; this.lesson.used(); sea.sound.step(0.7, 2); sea.community.puff(this.mouth.x, this.mouth.y, this.mouth.z, 2); if (life.stage < 2) this.part += 2; else if ((this.part += 1) >= 2) { this.part = 0; this.reward(1); } return true;
  }
  /** What falls from the mouth of a hunter. */
  private scavenge(): void {
    const { sea, life } = this, C = sea.community, L = life.length; for (let k = C.scraps.length - 1; k >= 0; k--) { const s = C.scraps[k], d = Math.hypot(s.x - this.mouth.x, s.y - this.mouth.y, s.z - this.mouth.z); if (d > L * 0.5 + 3) continue; this.gape = 1; if (this.nibble > 0 || d > L * 0.16 + 1.4 + s.r) continue; this.nibble = 0.3; const big = s.r > 0.7; s.r -= L * 0.05 + 0.15; if (s.r < 0.3) C.scraps.splice(k, 1); sea.sound.cue('eat'); this.reward(big ? 2 : 1); if (big && this.once('stole')) sea.hud.tip('Stolen from under its nose. Meat like this is worth more than anything in the mud.', 4); }
  }
  private fed(): void { const { life, sea } = this; life.eat(); sea.journal.learn(this.id, 1); sea.journal.learn(this.id, 2); if (life.stage > 0) sea.sound.cue('eat'); this.onSave(); }
  private bigger(): void { const { life, sea } = this; this.part = 0; this.next = 10; sea.sound.cue('find'); sea.hud.toast(`<b>${['', 'Half grown', 'Full grown', 'The corals are yours'][life.stage]}</b> ${life.adult ? 'Nobody comes to fight you for them any more.' : `You are now ${life.now.length} cm long.`}`, 5); life.grace = Math.max(life.grace, 6); const words = this.briefing; if (words) this.after(() => sea.hud.tip(words, 9), 3); if (life.adult && !this.done) { this.done = true; sea.journal.learn(this.id, 3); this.finish = 4; } this.onSave(); }

  /** Full grown: it takes a thicket, and drives off whoever comes for it. */
  private own(dt: number): void {
    const { life, sea, player, rival } = this, p = player.position, C = sea.community, { hud, sound } = sea;
    if (!this.den) { const t = nearest(C.bay, p); if (t && t.ways === 'wide' && this.cover > 8) { this.looking += dt; if (this.looking > 2.2) { this.den = t; this.next = 9; sound.cue('find'); hud.toast('<b>Your corals</b> Others will want them too.', 4); } } else this.looking = 0; return; }
    if (!rival.here) { if (life.stage !== 2) return; this.next -= dt; if (this.next <= 0) this.challenge(); return; }
    const far = Math.hypot(p.x - this.den.x, p.z - this.den.z) - this.den.r; this.lost = far > 320 ? this.lost + dt : 0; if (this.lost > 5 && this.lost - dt <= 5) hud.tip('Your corals are far behind you. Go back before the rival settles in.', 4); if (this.lost > 22) { this.lost = 0; rival.mood = 'gone'; this.den = null; this.next = 10; hud.tip('You left your corals, and somebody else has them now. Find others.', 5); return; }
    const was = rival.mood, a = Math.atan2(rival.x - this.den.x, rival.z - this.den.z), rim = { x: this.den.x + Math.sin(a) * (this.den.r + 12), z: this.den.z + Math.cos(a) * (this.den.r + 12) }, news = rival.update(dt, { x: p.x, y: p.y, z: p.z, length: life.length, ramming: player.dashing, brisk: player.speed > FINS.cruise * 0.6 }, rim);
    const at = { x: rival.x, y: Math.max(rival.y, this.ground(rival.x, rival.z) + rival.length * 0.13), z: rival.z }, L = rival.length / FULL; if (rival.mood !== 'flee' && sea.solids.push(at, rival.yaw, 0, L, FINS.bulk).hit) at.y += 34 * dt; /* over the corals, if it cannot get between them */ rival.x = at.x; rival.y = damp(rival.y, at.y, 30, dt); rival.z = at.z;
    if (was === 'come' && rival.mood === 'circle') sound.cue('danger'); if (news === 'rears') { sound.thud(0.4, 0, 90); if (this.once('rears')) hud.tip('It rears up: it is about to lunge in a straight line. Swim aside!', 2.5); } if (news === 'dodged' && this.once('dodged')) hud.tip('Missed! It is slow for a moment. Ram it now.', 3);
    if (news === 'feint') { sound.thud(0.4, 0, 90); if (this.once('feint')) hud.tip('That was a feint! It is still aiming at you: keep a second dodge ready.', 2.5); } if (news === 'again') { sound.thud(0.5, 0, 80); if (this.once('again')) hud.tip('It comes straight back for a second lunge!', 2); }
    if (news === 'struck') { this.bruises++; this.hit(); sound.cue('crack'); C.puff(p.x, p.y, p.z, 7); player.stamina = Math.min(player.stamina, 0.6); player.velocity.y = 14; if (this.bruises >= BRUISES) { rival.mood = 'flee'; rival.timer = 7; this.bruises = 0; this.next = 16; this.lose(); hud.toast('<b>Beaten this time</b> You keep your corals, but the next one will think it can win.', 5); } }
    if (news === 'blocked') { sound.thud(0.7, 0, 120); player.speed *= 0.2; player.velocity.y = 8; player.stamina = Math.min(player.stamina, 0.35); if (this.once('blocked')) hud.tip('That was its armour, and it is ready for you. Let it lunge first, and ram it while it is slow.', 4); }
    if (news === 'knocked' || news === 'beaten') { sound.cue('crack'); C.puff(rival.x, rival.y, rival.z, 8); player.stamina = Math.min(1, player.stamina + 0.35); player.speed *= 0.35; player.velocity.y = 8; if (news === 'knocked') hud.tip('Good hit. It is not giving up yet.', 2.5); }
    if (news === 'beaten') { sound.cue('find'); life.eat(); this.bruises = Math.max(0, this.bruises - 1); this.next = 22; this.rounds++; sea.journal.learn(this.id, 2); this.onSave(); if (life.grow()) this.bigger(); else { const left = life.now.food - life.food; hud.toast(`<b>Driven off</b> ${left === 1 ? 'One more will try.' : `${left} more will try.`}`, 4); } }
  }
  private lose(): void { this.life.food = Math.max(0, this.life.food - 1); this.onSave(); }
  private challenge(): void {
    const { life, sea, player, rival, den } = this, p = player.position, C = sea.community, n = life.food, a = Math.atan2(p.x - den!.x, p.z - den!.z) + (Math.random() - 0.5) * 1.4, r = den!.r + 130, x = den!.x + Math.sin(a) * r, z = den!.z + Math.cos(a) * r; rival.begin(x, this.ground(x, z) + 12, z, [15, 17, 19, 21][n] ?? 19, [1, 2, 2, 3][n] ?? 2, (['plain', 'feint', 'double', 'feint'] as const)[n]); C.hunters.forEach((h) => { if (h.onMe) C.leave(h, 45); }); sea.sound.cue('danger');
    if (n === 3 && C.storm.phase === 'calm') C.storm.wait = 0; sea.hud.tip(n === 3 ? 'The biggest one yet, and a cloud of mud is coming with it. Watch for the rings: you can feel it move.' : n === 0 ? 'Another <i>Entelognathus</i> wants your corals. Go out and meet it at the edge.' : 'Here comes the next one.', 5);
  }

  /** What the big fish have done since the last frame. */
  private hunted(able: boolean): void {
    const { life, sea, player } = this, { hud, journal, sound, community: C } = sea, p = player.position; let level = 0, angle = 0;
    for (const h of C.hunters) {
      if (h.gone > 0) continue; const m = h.mind, d = Math.hypot(m.x - p.x, m.z - p.z), big = h.id === 'megamastax'; if (h.onMe && m.level > level) { level = m.level * (this.cover > m.how.reach ? 0.6 : 1); angle = Math.atan2(m.x - p.x, m.z - p.z); }
      if (!able) continue;
      // The beat of its tail can be felt before it is seen.
      if (big && life.stage > 0 && d < 420) this.pulse(h, d);
      // It does not share while it eats.
      if (h.meal && big && !sea.calm && life.grace <= 0) { const q = m.mouth, k = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z); if (k < 62 && this.once('near')) hud.tip('It is busy eating. Creep in slowly for the scraps. If you come fast or too close, it will snap at you.', 4); if (k < life.length * 0.5 + 7 || (k < 38 && player.speed > FINS.cruise * Math.sqrt(player.size) * 1.12)) { this.bitten(h); C.leave(h, 0); m.feed(4); } }
    }
    for (const n of C.news.splice(0)) {
      if (!able) continue; const h = n.hunter, m = h.mind, name = NAMES[h.id], big = h.id === 'megamastax', seen = Math.hypot(m.x - p.x, m.z - p.z) < m.how.sight && this.onScreen(new THREE.Vector3(m.x, m.y, m.z));
      if (n.what === 'seen') { sound.cue('danger'); journal.learn(h.id, 1); if (this.once('seen' + h.id + life.stage)) hud.tip(big ? `${name} has seen you. Get in among the corals, deeper than its snout can reach.` : `${name} is after you. Slip into the gaps between the corals: it is too deep-bodied to follow.`, 5); }
      if (n.what === 'bite') { this.bitten(h); C.leave(h); } if (n.what === 'miss' && this.once('missed')) hud.tip('It cannot turn at that speed. Swim aside at the last moment, and make for the corals.', 4); if (n.what === 'crash') { sound.thud(1, 0, 46); if (this.once('crash')) hud.tip('It has rammed the corals and is dazed. Go!', 3); } if (n.what === 'poke') { sound.thud(0.5, 0, 60); if (this.cover < m.how.reach + 8 && this.once('poke')) hud.tip('Its snout can reach in here. Go deeper.', 3); }
      if (n.what === 'left') { journal.learn(h.id, 2); if (this.once('left' + h.id)) hud.tip(`${name} has given up on you, and goes to look for somebody else.`, 5); }
      if (n.what === 'caught' && seen) { journal.learn(h.id, 1); journal.learn(h.id, 2); if (n.id) journal.learn(n.id, 1); sound.cue('crack'); if (big && life.stage > 0 && this.once('feast')) hud.tip('It has caught something else. Scraps of the meal are drifting down: steal some, but keep away from its head.', 6); }
    }
    this.compass(angle, life.alive ? level : 0); if (this.rival.here && this.rival.mood !== 'flee' && level < 0.4) { const r = this.rival; this.compass(Math.atan2(r.x - p.x, r.z - p.z), r.mood === 'lunge' ? 1 : r.mood === 'rear' ? 0.8 : 0.4); }
  }
  private tail = 0;
  private pulse(h: Hunter, d: number): void { const b = Math.floor(h.mind.phase / Math.PI); if (b === this.tail) return; this.tail = b; const a = Math.atan2(h.mind.x - this.player.position.x, h.mind.z - this.player.position.z), side = Math.sin(this.sea.controls.yaw + Math.PI - a); this.sea.sound.thud(0.55 * (1 - d / 420) ** 1.4 * (h.onMe ? 1 : 0.6), clamp(side, -1, 1), 38); }
  private bitten(h: Hunter): void {
    const { life, player, sea } = this, bite = life.bite(); if (bite === 'safe') return; this.hit(); sea.sound.cue('crack'); sea.community.puff(player.position.x, player.position.y, player.position.z, life.length * 0.5); sea.journal.learn(h.id, 1); sea.journal.learn(h.id, 2);
    if (bite === 'hurt') { player.stamina = 1; sea.hud.tip('Its teeth slid off the bone around your head and shoulders. Hide until the wound has healed: a second bite would be the end.', 6); } else { this.rival.mood = 'gone'; this.onSave(); const [t, x] = CAUGHT[h.id]; this.after(() => { if (!life.alive) this.card(t, x, life.stage ? 'Start again from your last size' : 'Start again'); }, 1.8); }
  }

  private draw(): void {
    if (this.laid >= 0) {
      // It sinks, rolls on to its side, and later its tail half drifts away from the armour.
      const p = this.player.position, L = this.life.length, down = smooth(0, 0.13, this.laid), over = smooth(0.02, 0.15, this.laid) * 1.45, loose = smooth(0.6, 0.98, this.laid); p.y = lerp(this.fell, this.ground(p.x, p.z) + L * 0.085, down); const yaw = this.player.yaw, slant = this.player.pitch * (1 - down);
      this.art.set(0, p, L, yaw, slant, 0, 0.05 * (1 - down), 0.35 * down, 0, over); this.rivalArt.set(0, p, 0, 0, 0, 0, 0); if (!this.halves) return; const [head, tail] = this.halves, away = L * 0.16 * loose, x = p.x - Math.sin(yaw) * away + Math.cos(yaw) * away * 0.5, z = p.z - Math.cos(yaw) * away - Math.sin(yaw) * away * 0.5;
      head.set(0, { x: p.x, y: p.y - L * 0.012 * loose, z: p.z }, L, yaw + 0.1 * loose, slant, 0, 0, 0.35 + 0.5 * loose, 0, over); tail.set(0, { x, y: this.ground(x, z) + L * lerp(0.085, 0.045, loose), z }, L, yaw - 0.34 * loose, 0, 0, 0, 0, 0.35 * loose, over + 0.1 * loose); return;
    }
    const { life, player: q, rival: r } = this, live = life.alive, effort = q.dashing ? 1.2 : 0.35 + clamp(q.speed / (FINS.cruise * Math.sqrt(q.size))) * 0.55; this.art.set(0, q.position, life.length, q.yaw, q.pitch + this.digging * 0.42 + (live ? 0 : 0.1), q.phase, live ? effort : 0.03, this.jaw, clamp(q.turn * 0.11, -0.45, 0.45), -clamp(q.turn * 0.07, -0.35, 0.35) + (live ? 0 : 1.2));
    this.rivalArt.set(0, r, r.here ? r.length : 0, r.yaw, 0.45 * r.rear, r.phase, 0.5 + 0.7 * clamp(r.speed / 90), r.jaw, clamp(r.turn * 0.1, -0.35, 0.35), -clamp(r.turn * 0.12, -0.4, 0.4));
  }
  private advice(): string {
    const { life: l, sea, player: q } = this, C = sea.community; if (!l.alive || sea.hud.danger > 0.3) return ''; if (l.stage === 0) { if (l.eaten < 1) return 'Swim in between the corals and pick the tiny orange animals off them.'; if (l.eaten < 5) return 'In here you are safe from anything bigger than you. Outside, <i>Guiyu</i> is waiting.'; return ''; }
    if (l.stage === 1) { if (!fits(l.length, 'tight') && q.blocked > 0 && this.cover <= 0 && this.once('wide')) return 'These gaps are too narrow for you now. Look for taller corals, further apart.'; return ''; }
    if (l.stage === 2 && !this.den) return this.looking > 0 ? 'Looking round. This could be the place.' : 'Find tall corals with wide gaps, and swim in.'; if (l.stage === 2 && this.bruises > 0 && !this.rival.here && !C.storm.murk) return 'Eat something to get over your bruises before the next one comes.'; return '';
  }
  private show(dt: number, playing: boolean): void {
    const { life, player, sea: { hud } } = this, r = this.rival, hid = life.alive && this.cover > (life.stage ? 13 : 5), label = $('energy').firstChild!; if (label.nodeValue !== 'Strength') label.nodeValue = 'Strength'; hud.text('stage', `${life.now.name}, ${life.length < 10 ? life.length.toFixed(1) : life.length.toFixed(0)} cm`); hud.bar('growth', life.adult ? life.goal : clamp((life.food + this.part) / life.now.food)); hud.flag('growbar', 'ready', false); hud.flag('energy', 'show', playing && life.stage === 2 && (r.here || this.bruises > 0)); hud.flag('energy', 'low', this.bruises >= BRUISES - 1); hud.bar('fuel', 1 - this.bruises / BRUISES); hud.flag('moult', 'show', false);
    hud.text('state', life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : r.here && r.mood !== 'flee' ? 'Defend your corals' : hid && hud.danger > 0.1 ? 'Out of its reach' : life.adult ? life.task : life.stage === 2 ? (this.den ? `Rivals driven off: ${life.food} of ${life.now.food}` : 'Find corals of your own') : `Food ${life.food} of ${life.now.food}`); hud.flag('state', 'bad', life.wound > 0); hud.flag('state', 'good', hid && life.wound <= 0 && !r.here); hud.bar('stamina', player.stamina); hud.flag('effort', 'show', player.stamina < 0.98); if (!playing) return; hud.tip(this.advice() || (hud.danger > 0.3 ? '' : this.lesson.update(dt, life.stage, false))); hud.update(dt);
  }
  private adult(): void { this.grown(`<p>These corals are yours, and nobody your size will fight you for them again. With a head in armour and jaws that bite, you are safe from most of the bay.</p>${GUESS}`, 'Keep swimming'); }
  override swept(dt: number, x: number, z: number, speed: number, time: number): void { super.swept(dt, x, z, speed, time); this.draw(); }
}
