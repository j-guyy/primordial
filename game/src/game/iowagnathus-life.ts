import * as THREE from 'three/webgpu';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import { Breath, CRATER, IOWAGNATHUS_STAGES, lee, lip, pull, Snap, TOP, type Loner } from './crater.ts';
import { Duel } from './crater-last.ts';
import { DOWN } from './iowa-story.ts';
import { Life, type Saved } from './life.ts';
import type { Mark } from './legacy.ts';
import { Lesson } from './sizes.ts';
import { Swimmer, type Fins } from '../creature/swimmer.ts';
import type { Flock } from '../creature/kit.ts';
import { craterFlock } from '../creature/iowa.ts';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import type { Body, Place } from '../world/apart.ts';
import { swimmer } from '../world/bodies.ts';
import type { CraterCompany, Hunter } from '../world/iowa.ts';
import { $ } from '../ui/hud.ts';

/** Length at which `size` is 1. */
const FULL = 55;
const FINS: Fins = { cruise: 98, dash: 205, turn: 2.7, climb: 78, keel: 4.4, ceiling: 1200, dashTime: 2.6, rest: 3.4, bulk: { front: 25, back: 24, wide: 2.8, tall: 4 } };
/** Seconds that a breath lasts at each size. */
const SPAN = [10, 13, 17, 30, 30];
const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>';
const NAMES: Record<string, string> = { decoracaris: '<i>Decoracaris</i>', winneshiekia: '<i>Winneshiekia</i>', iosuperstes: '<i>Iosuperstes</i>' };
/** What the nearly grown one goes for. */
const GAME = new Set(['decoracaris', 'winneshiekia']);

/** One life as Iowagnathus, the giant conodont of the crater: food and light are up, and so is the hunter; the black water below hides it for as long as it can hold its breath. */
export class IowagnathusLife extends Chapter<CraterCompany> {
  readonly id = 'iowagnathus'; readonly buttons = { swim: 'Rise', dig: 'Sink', action: 'Snap', dash: 'Sprint' }; readonly keys = 'F snap your teeth, Space rise, E sink, Shift sprint';
  readonly life: Life; readonly player: Swimmer; override readonly roam = { near: 20, far: 200, edge: CRATER };
  protected override readonly lesson = new Lesson('iowagnathus'); private fry: Flock; private old: Flock; readonly breath = new Breath(); readonly snap = new Snap(); private was = false; private mark: Spot | null = null; private lunge = 0; private felt = 0; private shake = 0; private done = false; private finish = -1; private misses = 0; /** The one it has torn, until it is eaten or gets away. */ torn: Loner | null = null; duel: Duel | null = null; private coming = 0; private drift = new THREE.Vector3(); private stirred = 0; private dips = 0;
  constructor(sea: Sea<CraterCompany>, saved: Partial<Saved> | null) {
    super(sea); this.life = new Life(saved, IOWAGNATHUS_STAGES); this.done = this.life.adult; this.player = new Swimmer(FINS, sea.terrain, sea.solids); this.fry = craterFlock('younggiant', 1, 2); this.old = craterFlock('iowagnathus', 1, 2); this.fry.room = this.old.room = 0.2; this.root.add(this.fry.mesh, this.old.mesh); this.begin(true);
  }
  private get art(): Flock { return this.life.stage < 1 ? this.fry : this.old; }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow((this.life.length / 7.2) * 0.86, 0.82), steps: 0, weight: 0, digging: 0, swimming: clamp(p.speed / 90) }; }
  /** How much of its own noise it makes, 0 when it hangs still. */
  private get effort(): number { const p = this.player; return clamp(Math.hypot(p.speed, p.velocity.y) / (FINS.cruise * Math.sqrt(p.size))); }
  get dark(): boolean { return this.player.position.y < this.sea.community.tide.lid - 6; }
  get dangers() { const p = this.player, L = this.life.length; return [this.threat(p.position, Math.max(p.speed, 2), L * lerp(0.55, 1.25, this.effort) + 5)]; }
  *outlines(): Generator<Body> { if (this.life.alive) yield swimmer(this.player, { player: true, touches: this.snap.t >= 0 ? true : undefined }); }
  override get clasped(): (Place | null | undefined)[] { return []; }
  private ground = (x: number, z: number) => this.sea.terrain.height(x, z);
  private get mouth(): THREE.Vector3 { const p = this.player, c = Math.cos(p.pitch), L = this.life.length * 0.42; return new THREE.Vector3(p.position.x + Math.sin(p.yaw) * c * L, p.position.y + Math.sin(p.pitch) * L, p.position.z + Math.cos(p.yaw) * c * L); }
  private get reach(): number { const L = this.life.length; return L < 9 ? 3.2 : L * 0.15 + 2; }
  private fit(): void { const C = this.sea.community, s = this.view.scale; C.scale = Math.min(s, 5); this.roam.far = Math.min(620, 130 + 70 * s); this.roam.near = 14 + this.life.length * 0.9; this.sea.controls.under = -0.85; this.sea.controls.over = C.crags.height; }

  begin(first = false): void {
    const { life, player, sea } = this, C = sea.community; life.restart(); life.grace = Math.max(life.grace, life.stage ? 8 : 16); this.breath.left = 1; this.breath.out = 0; this.breath.up = 99; this.breath.under = false; this.snap.t = -1; this.snap.rest = 0; this.torn = null; this.finish = -1; this.lunge = 0; this.duel = null; this.coming = life.stage === 3 ? 4 : 0; C.giant.away = true; C.giant.led = false; this.fit();
    const L = life.now.length, near = first && !life.stage ? 0 : clamp(player.position.z, -600, 600), t = this.room(near, life.stage ? 70 : 0, 14 + L * 0.5); if (first || C.tide.held !== null) C.tide.set(0.03); sea.terrain.follow(t.x, t.z); player.size = L / FULL; player.place(t.x, t.z, Math.PI / 2, Math.max(L * 0.5 + 7, C.tide.lid + 45 - this.ground(t.x, t.z))); C.gather(t.x, t.z, this.roam.near, this.roam.far, this.roam.edge); this.face(this.forage() ?? { x: t.x + 1, z: t.z }); sea.controls.pitch = 0.3; this.closeCard();
  }
  /** An open place near the edge of the crater, with no rock in the way. */
  private room(z: number, s: number, r: number): { x: number; z: number } { const B = this.sea.community.crater.blocks; for (let i = 0; i < 80; i++) { const Z = z - 30 + (i % 2 ? -1 : 1) * i * 4, x = lip(Z) + s + 5 + (i % 5) * 9; if (B.every((o) => Math.hypot(o.x - x, o.z - Z) > Math.max(o.a, o.b) + r)) return { x, z: Z }; } return { x: lip(z) + 5, z: z - 30 }; }

  /** Everything it could close its teeth on at this size, with how close it has to be. */
  private *food(): Generator<Spot & { size: number }> {
    const { community: C } = this.sea, k = this.life.stage; if (k === 0) { for (const m of C.motes.list) if (m.live) yield { x: m.x, y: m.y, z: m.z, size: 0 }; for (const m of C.strays.list) if (m.gone <= 0) yield { x: m.x, y: m.y, z: m.z, size: 0.5 }; }
    else if (k === 1) { for (const s of C.swarms.list) for (const m of s.list) if (m.gone <= 0) yield { x: m.x, y: m.y, z: m.z, size: 0.5 }; } else for (const t of C.loners.list) if (t.gone <= 0 && !t.held && GAME.has(t.id)) yield { x: t.x, y: t.y, z: t.z, size: t.length * 0.3 };
  }
  private target(reach: number): Spot | null { const m = this.mouth, yaw = this.player.yaw; let best: Spot | null = null, d = 1e9; for (const t of this.food()) { const flat = Math.hypot(t.x - m.x, t.z - m.z), k = Math.hypot(flat, t.y - m.y) - t.size, off = flat < 1.5 ? 0 : Math.abs(wrapAngle(Math.atan2(t.x - m.x, t.z - m.z) - yaw)), q = k * (1 + off * 0.6); if (k < reach && off < 1.45 && q < d) { d = q; best = t; } } return best; }
  override forage(): Spot | null {
    const { life } = this, C = this.sea.community, p = this.player.position; if (life.stage > 2 || (this.breath.under && this.breath.left < 0.25)) return null; if (this.torn && this.torn.gone <= 0) return { x: this.torn.x, y: this.torn.y, z: this.torn.z };
    if (life.stage === 1) { let best: Spot | null = null, d = 1e9; for (const s of C.swarms.list) { const k = Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z) + (s.mood === 'huddle' ? 40 : 0); if (k < d) { d = k; best = { x: s.x, y: s.y, z: s.z }; } } return best; }
    let best: Spot | null = null, d = 1e9; for (const t of this.food()) { const k = Math.hypot(t.x - p.x, (t.y - p.y) * 1.3, t.z - p.z) * (life.stage === 0 && t.size && C.tide.flow > 0.3 ? 3 : 1); if (k < d) { d = k; best = { x: t.x, y: t.y, z: t.z }; } } return best;
  }

  update(dt: number): void {
    if (this.laid >= 0) return;
    const { life, player, sea, snap, breath } = this, { controls, community: C } = sea, p = player.position; this.fit(); const playing = controls.enabled, able = playing && life.alive, i = controls.read(), press = able && controls.holding('KeyF', 'moult'), now = press && !this.was; this.was = press; if (playing) life.update(dt); player.size = life.length / FULL; this.felt += dt; this.shake = Math.max(0, this.shake - dt * 1.8); C.running = able; const L = life.length;
    if (life.alive) {
      const lost = breath.left <= 0; if (now && snap.begin()) { this.mark = this.target(L * (L < 9 ? 2.2 : L < 20 ? 0.9 : 1.15)); this.lunge = L > 9 ? 0.4 : 0.26; sea.sound.step(0.5, 1.6); } this.lunge = Math.max(0, this.lunge - dt);
      let want = playing ? { x: i.x, z: i.z, up: (i.swim ? 1 : 0) - (i.dig ? 1 : 0), dash: controls.dash || (touch && i.run) } : { x: 0, z: 0, up: 0, dash: false }; player.pace = damp(player.pace, lost ? 0.7 : 1, 4, dt);
      // The strike bends the last bit of the way towards what it was aimed at.
      if (this.lunge > 0 && this.mark) { const t = this.target(L * 1.4 + 6) ?? this.mark, m = this.mouth, dx = t.x - m.x, dy = t.y - m.y, dz = t.z - m.z, d = Math.hypot(dx, dy, dz), flat = Math.hypot(dx, dz), v = Math.min(FINS.dash * 1.1 * Math.sqrt(player.size), d * 11) * dt / Math.max(d, 0.1); if (flat > L * 0.1) player.yaw += clamp(wrapAngle(Math.atan2(dx, dz) - player.yaw), -7 * dt, 7 * dt); p.x += dx * v; p.y += dy * v; p.z += dz * v; player.speed = Math.min(player.speed, FINS.cruise * 0.4 * Math.sqrt(player.size)); player.velocity.y = damp(player.velocity.y, clamp(dy * 5, -40, 40), 8, dt); want = { x: 0, z: 0, up: clamp(dy / 10, -1, 1), dash: false }; if (d < this.reach * 0.55) snap.ready(); }
      if (p.y > TOP) want.up = -0.6; player.update(dt, want, sea.near);
      // The tide pushes, least behind a rock.
      const over = player.altitude, flow = C.tide.flow, k = pull(p.x, p.z, over, flow) * (L < 9 ? lee(C.crater.blocks, p, flow) : 0.55); this.drift.x = damp(this.drift.x, k * 0.7, 3, dt); if (able) p.x += this.drift.x * dt;
      if (snap.update(dt, player.size)) this.close(); if (able) this.breathe(dt);
    } else p.y = Math.max(p.y - dt * 7, this.ground(p.x, p.z) + L * 0.06);
    if (able && life.grow()) this.bigger();
    if (playing && life.alive) { const rise = clamp(player.velocity.y / Math.max(8, FINS.climb * Math.sqrt(player.size))), deep = this.dark ? 0.12 : 0; controls.tilt(0.3 + deep - 0.42 * Math.max(0, rise) + 0.3 * Math.max(0, -rise), dt); }
    this.stirred = damp(this.stirred, this.effort, 3, dt); C.quarry = { x: p.x, y: p.y, z: p.z, length: L, cover: C.covered(p) * (L < 20 ? 1 : 0), dark: this.dark, stir: this.stirred, open: able && !sea.calm && life.grace <= 0 && breath.up > 2.5 && life.stage < 3, kind: 'conodont' }; C.near = [];
    if (this.torn && (this.torn.gone > 0 || this.torn.mood !== 'torn')) { if (this.torn.gone <= 0 && able) sea.hud.tip('It has got its strength back, and is gone. Follow it down at once next time.', 4); this.torn = null; }
    this.last(dt, able); this.hunted(able); this.draw(); this.show(dt, playing); if (this.finish > 0 && (this.finish -= dt) <= 0 && life.alive) this.grown(`<p>Nothing in the crater can follow you where you go.</p>${GUESS}`, 'Keep swimming');
  }

  private breathe(dt: number): void {
    const { life, sea, breath } = this, C = sea.community, p = this.player.position, stage = life.stage, e = breath.update(dt, p.y, C.tide.lid, SPAN[stage] * (stage === 2 ? lerp(1.5, 1, this.effort) : 1), this.effort, sea.calm);
    if (e === 'dive') { this.dips++; sea.sound.thud(0.25, 0, 60); if (this.once('dive')) sea.hud.tip(sea.calm ? 'You are under the haze. In a calm sea you can stay as long as you like.' : 'There is no oxygen down here. Your breath is running out, but nothing can see you either.', 5); }
    if (e === 'low') { sea.sound.cue('danger'); sea.hud.tip(`Your breath is nearly gone. Rise with ${key('Space', this.buttons.swim)}!`, 2.5); } if (e === 'empty') { sea.sound.cue('crack'); this.hit(); }
    if (e === 'up' && breath.left < 0.75 && this.once('up')) sea.hud.tip('Your breath comes back only well above the haze. Go a little higher.', 5);
    if (e === 'gone') { life.die(); this.onSave(); sea.sound.cue('split'); this.after(() => { if (!life.alive) this.card('Out of breath', `<p>The water under the haze holds no oxygen. Hardly anything lived on the floor of the crater, which is why its mud was never dug up, and kept what sank into it.</p><p>That conodonts dived into it is made up for the game.</p>${GUESS}`, stage ? 'Start again from your last size' : 'Start again'); }, 1.8); }
  }

  /** The last chapter: the giant that has to be led into the dark, lost there, and kept from coming up. */
  private last(dt: number, able: boolean): void {
    const { life, sea, player } = this, C = sea.community, p = player.position, h = C.giant; if (life.stage !== 3) { if (this.duel && !life.adult) this.duel = null; if (h.led && !this.duel) { h.away = true; h.led = false; } if (this.duel && h.led) h.mind.phase += dt * 0.1; return; }
    if (!this.duel) { if (!able || (this.coming -= dt) > 0) return; const D = this.duel = new Duel(), a = Math.PI * 1.5 + (Math.random() - 0.5), r = 300, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; D.begin(x, Math.max(this.ground(x, z) + 60, C.tide.lid + 90), z, Math.atan2(p.x - x, p.z - z)); h.mind = D.hunter; h.eased.forget(); h.away = false; h.led = true; for (const o of C.hunters) if (o !== h) C.leave(o, 60); sea.sound.cue('danger'); sea.hud.toast('<b>The giant</b> The largest <i>Pentecopterus</i> of all, three times as long as you, has come for you.', 6); this.after(() => this.guide(), 3); return; }
    const D = this.duel; if (!able) return; const e = D.update(dt, { x: p.x, y: p.y, z: p.z, length: life.length, cover: 0, dark: this.dark, stir: this.stirred }, C.water, this.effort), f = Math.max(life.food, D.round - 1); if (f > life.food) { life.eat(); this.onSave(); sea.sound.cue('find'); }
    if (!e) return; const { hud, sound } = sea; if (e === 'rears') { sound.cue('danger'); hud.tip('It rears up. Turn aside now!', 1.6); } if (e === 'springs') sound.thud(0.9, 0, 52); if (e === 'bite') this.rammed(); if (e === 'miss' && this.once('gmiss')) hud.tip('It missed. Stay close, or it will lose interest.', 3);
    if (e === 'under') hud.tip('It followed you under the haze, and cannot see you here. It hears every beat of your tail. Glide, and give it only a little to follow while its breath runs out.', 7); if (e === 'hears' && this.once('hears')) hud.tip('It heard you.', 2); if (e === 'bored') hud.tip(D.phase === 'lure' ? 'It has lost you, and turned back to the light. Go close to it, and lead it down again.' : '', 5);
    if (e === 'turns') hud.tip('Its breath is nearly gone, and it wants to go up. Cross its way, right above its head, and make it spring once more!', 7); if (e === 'breathes') hud.tip('It has reached clear water, and is getting its breath back. Lead it down once more.', 6); if (e === 'sinks') { sound.thud(1, 0, 40); C.puff(D.hunter.x, D.hunter.y, D.hunter.z, 30, true); hud.tip('That was the last of its breath. It sinks. Now go up, before yours is gone too!', 6); }
    if (e === 'done') { life.eat(3); this.onSave(); }
  }
  private guide(): void { if (this.life.alive && this.life.stage === 3) this.sea.hud.tip(`You are too long now to hide. Let it come close, and lead it down under the haze: hold ${key('E', this.buttons.dig)}. It cannot breathe there either.`, 8); }
  private rammed(): void { const { life, player, sea } = this, p = player.position, C = sea.community, a = this.duel!.hunter.yaw; this.hit(); sea.sound.cue('crack'); C.puff(p.x, p.y, p.z, life.length * 0.5); this.drift.x += Math.sin(a) * 40; p.x += Math.sin(a) * 12; p.z += Math.cos(a) * 12; if (sea.calm) { sea.hud.tip('It pushed you aside. In a calm sea it does no more than that.', 3); return; } const b = life.bite(); if (b === 'hurt') sea.hud.tip('It has torn your side. Another bite like that would be the end.', 4); if (b === 'dead') { this.onSave(); this.after(() => { if (!life.alive) this.card('Caught by the giant', `<p>The largest <i>Pentecopterus</i> was perhaps 1.7 m long. That length is scaled up from plates of its back.</p>${GUESS}`, 'Start again from your last size'); }, 1.8); } }

  /** The teeth shut on whatever is between them. */
  private close(): void {
    const { life, sea } = this, C = sea.community, m = this.mouth, L = life.length, r = this.reach; let n = 0; this.shake = 0.4;
    if (life.stage === 0) { n = C.motes.snap(m, r); const s = C.strays.snap(m, r + 0.8); if (s) { sea.journal.learn('iowaceratiocaris', 1); if (this.once('stray')) sea.hud.toast('<b>A small swimmer</b> They rest just under the haze while the tide goes out.', 3); } n += s * 2; }
    else if (life.stage === 1) { n = C.swarms.snap(m, r, 4).length; if (n) { sea.journal.learn('iowaceratiocaris', 1); if (n > 2) sea.hud.toast(`<b>${n} in one go</b>`, 1.8); } }
    else for (const t of C.loners.list) {
      if (t.gone > 0 || t.held || !GAME.has(t.id) || Math.hypot(t.x - m.x, t.y - m.y, t.z - m.z) > r + t.length * 0.32) continue; sea.journal.learn(t.id, 1);
      if (t.mood !== 'torn') { C.loners.tear(t); this.torn = t; C.puff(t.x, t.y, t.z, t.length * 0.5); sea.sound.cue('crack'); this.shake = 1; sea.hud.tip(`Torn! It goes down in a spin. Follow it, and strike once more with ${key('F', this.buttons.action)}.`, 4); this.misses = 0; return; }
      C.loners.take(t); this.torn = null; C.puff(m.x, m.y, m.z, t.length * 0.6); sea.journal.learn(t.id, 2); sea.hud.toast(`<b>Eaten: ${NAMES[t.id]}</b>`, 2.4); n = 1; break;
    }
    if (!n) { this.misses++; if (this.misses === 3 && life.stage < 3) sea.hud.tip(life.stage === 0 ? 'Let the food drift towards you, and snap when it is right in front of your mouth.' : life.stage === 1 ? 'Get in among them. Under the haze they huddle close together.' : 'It saw you. They watch what is beside and above them, not what is below.', 5); return; }
    this.misses = 0; this.lesson.used(); for (let k = 0; k < n; k++) life.eat(); if (life.wound > 0) life.wound = Math.max(0.01, life.wound - 0.04 * n * (life.stage === 2 ? 6 : 1)); sea.sound.cue('eat'); sea.journal.learn(this.id, 1); if (life.eaten > 12) sea.journal.learn(this.id, 2); C.puff(m.x, m.y, m.z, L * 0.09); this.onSave();
  }
  private bigger(): void {
    const { life, sea } = this; sea.sound.cue('find'); sea.hud.toast(`<b>${life.now.name}</b> You are now ${life.now.length} cm long.`, 5); life.grace = Math.max(life.grace, 6); this.torn = null; this.fit(); for (const h of sea.community.hunters) if (h.onMe) sea.community.leave(h, 10); if (life.stage === 3) this.coming = 6; if (life.adult && !this.done) { this.done = true; sea.journal.learn(this.id, 3); this.finish = 6; } this.onSave();
  }

  private hunted(able: boolean): void {
    const { life, sea, player } = this, { hud, journal, sound, community: C } = sea, p = player.position; let level = 0, angle = 0; for (const h of C.hunters) if (!h.away && h.onMe && h.mind.level > level) { level = h.mind.level; angle = Math.atan2(h.mind.x - p.x, h.mind.z - p.z); } const D = this.duel; if (D && life.stage === 3 && D.phase !== 'sink') { level = D.phase === 'lose' ? Math.max(D.hunter.mood === 'rear' || D.hunter.mood === 'spring' ? 0.95 : 0, D.heard * 0.7) : Math.max(0.35, D.hunter.level); angle = Math.atan2(D.hunter.x - p.x, D.hunter.z - p.z); }
    for (const n of C.news.splice(0)) {
      if (!able) continue; const h = n.hunter, m = h.mind, big = h.id === 'pentecopterus', shown = Math.hypot(m.x - p.x, m.z - p.z) < 330 && this.onScreen(new THREE.Vector3(m.x, m.y, m.z)), sink = key('E', this.buttons.dig);
      if (n.what === 'seen') { sound.cue('danger'); journal.learn(h.id, 1); if (this.once('seen' + h.id)) hud.tip(big ? `<i>Pentecopterus</i> has seen you. Sink under the haze with ${sink}: it cannot see you there.` : `<i>Archeognathus</i>, a bigger conodont, is after you. Slip into a gap between the rocks.`, 6); }
      if (n.what === 'rears') { sound.cue('danger'); if (this.once('rears')) hud.tip('It rears up, and will spring at where you are now. Turn aside!', 3); } if (n.what === 'springs') sound.thud(0.7, 0, 60); if (n.what === 'bite') this.struck(h); if (n.what === 'left') { journal.learn(h.id, 2); if (this.once('left')) hud.tip('It has lost you, and goes after somebody else.', 4); }
      if (n.what === 'caught' && shown) { sound.cue('crack'); journal.learn(h.id, 2); if (n.id) journal.learn(n.id, 1); }
    }
    this.compass(angle, life.alive ? level : 0);
  }
  private struck(h: Hunter): void {
    const { life, player, sea } = this, p = player.position, C = sea.community, big = h.id === 'pentecopterus'; this.hit(); sea.sound.cue('crack'); C.puff(p.x, p.y, p.z, life.length * 0.5); C.leave(h); const a = h.mind.yaw; p.x += Math.sin(a) * life.length * 0.2; p.z += Math.cos(a) * life.length * 0.2; const bite = life.bite(); if (bite === 'safe') return;
    if (bite === 'hurt') sea.hud.tip('It has torn your side. Eat to heal: a second bite before that would be the end.', 6); else { this.onSave(); this.after(() => { if (!life.alive) this.card(big ? 'Caught by a sea scorpion' : 'Caught by a bigger conodont', big ? `<p>Something in the crater did eat conodonts: their teeth lie in its fossil droppings. Nobody knows who left those.</p><p>That it was <i>Pentecopterus</i> is made up for the game.</p>${GUESS}` : `<p><i>Archeognathus</i> had heavy, saw-like teeth, and is known from this crater. What it ate is not known.</p>${GUESS}`, life.stage ? 'Start again from your last size' : 'Start again'); }, 1.8); }
  }

  private draw(): void {
    const { player: q, life, snap } = this, p = q.position, L = life.length, o = this.art; this.fry.mesh.visible = o === this.fry; this.old.mesh.visible = o === this.old; const live = life.alive, w = this.shake * 0.07 * Math.sin(this.felt * 34); o.set(0, p, L, q.yaw + w, q.pitch, q.phase * 1.35, live ? 0.42 + 0.8 * clamp(q.speed / (FINS.cruise * Math.sqrt(q.size))) + (this.lunge > 0 ? 0.4 : 0) : 0.03, live ? snap.open : 0.4, clamp(q.turn * 0.24, -0.45, 0.45), -clamp(q.turn * 0.2, -0.45, 0.45) + (live ? 0 : 1.3));
  }
  private laid = -1; private lay = { x: 0, y: 0, z: 0, yaw: 0, tx: 0, tz: 0 };
  /** Grown old, it sinks over the edge and through the haze, on to the black floor. */
  override lie(share: number): void {
    const { sea, player: q, life } = this, C = sea.community, L = life.length, p = q.position, o = this.lay; if (share < 0) { if (this.laid >= 0) { this.laid = -1; const t = this.room(clamp(o.z, -600, 600), 70, 14 + L * 0.5); q.place(t.x, t.z, o.yaw, Math.max(L * 0.5 + 7, C.tide.lid + 60 - this.ground(t.x, t.z))); this.breath.left = 1; this.draw(); } return; }
    if (this.laid < 0) { this.finish = -1; this.duel = null; this.torn = null; this.lunge = 0; C.giant.away = true; C.giant.led = false; C.running = false; for (const h of C.hunters) if (h.onMe) C.leave(h, 99); const z = clamp(p.z, -600, 600); Object.assign(o, { x: p.x, y: p.y, z: p.z, yaw: q.yaw, tx: Math.max(p.x + 60, lip(z) + 560), tz: z + 40 }); }
    const was = this.laid, step = was < 0 ? 1 / 60 : clamp(share - was, 0, 0.05) * DOWN; this.laid = share; const k = smooth(0.12, 0.88, share), limp = smooth(0.04, 0.3, share), x = lerp(o.x, o.tx, k), z = lerp(o.z, o.tz, k), low = C.crags.height(x, z) + L * 0.06, bed = sea.terrain.height(o.tx, o.tz) + L * 0.05; p.set(x, Math.max(low, lerp(o.y, bed, smooth(0.16, 0.92, share)) + 14 * Math.sin(k * Math.PI)), z); q.yaw = o.yaw + 1.7 * k; q.pitch = -0.35 * Math.sin(k * Math.PI) * (0.7 + 0.3 * Math.sin(share * 17)); q.phase += step * 3 * (1 - limp);
    const sag = 0.22 * limp * Math.sin(share * 13); this.old.mesh.visible = true; this.fry.mesh.visible = false; this.art.set(0, p, L, q.yaw, q.pitch, q.phase, 0.4 * (1 - limp) + 0.02, 0.35 * limp, sag, 1.35 * limp + 0.2 * Math.sin(share * 19) * Math.sin(k * Math.PI));
  }
  private advice(): string {
    const { life: l, sea, breath } = this, C = sea.community, T = C.tide; if (!l.alive || sea.hud.danger > 0.5) return ''; const f = key('F', this.buttons.action), low = breath.under && breath.left < 0.34; if (low) return `Rise with ${key('Space', this.buttons.swim)}!`;
    if (l.stage === 0 && l.eaten < 5) return this.target(this.life.length * 2) ? `Now! ${f}` : 'Orange specks of food drift in over the edge. Swim to meet them.';
    if (l.stage === 0 && T.flow < 0.1 && this.dips < 3) return `The tide has turned, and the specks are gone. Small swimmers rest just under the shimmering haze. Dive with ${key('E', this.buttons.dig)}, snap, and come up.`;
    if (l.stage === 0 && T.flow > 0.4 && Math.abs(this.drift.x) > 9 && l.eaten < 10) return 'The stream carries you off. Behind a rock it hardly pulls.'; return '';
  }
  private show(dt: number, playing: boolean): void {
    const { life, player, breath, sea: { hud, community: C } } = this, T = C.tide, label = $('energy').firstChild!, hid = life.stage === 0 && C.covered(player.position) > 3; if (label.nodeValue !== 'Breath') label.nodeValue = 'Breath';
    hud.text('stage', `${life.now.name}, ${life.length.toFixed(0)} cm`); hud.bar('growth', life.adult ? life.goal : life.stage === 3 ? this.duel?.progress ?? 0 : clamp(life.food / life.now.food)); hud.flag('growbar', 'ready', false); hud.flag('energy', 'show', playing && (breath.under || breath.left < 0.98)); hud.flag('energy', 'low', breath.left < 0.34); hud.bar('fuel', breath.left); hud.flag('moult', 'show', playing && life.alive);
    hud.text('state', breath.out > 0 ? 'No breath left!' : life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : this.dark ? 'Out of sight' : hid ? 'Hidden' : life.adult ? life.task : life.stage === 3 ? ({ lure: 'Lead it into the dark', lose: this.effort > 0.42 ? 'It hears you!' : 'Quiet', race: 'Cut off its way up!', sink: 'It sinks', over: '' } as Record<string, string>)[this.duel?.phase ?? ''] ?? 'Something large is coming' : T.sign > 0.2 ? (T.rising ? 'The tide is turning: it will take the food away' : 'The tide is turning: food will come') : `Food ${life.food} of ${life.now.food}`); hud.flag('state', 'bad', breath.out > 0 || (life.wound > 0 && !this.dark)); hud.flag('state', 'good', this.dark || hid); hud.bar('stamina', player.stamina); hud.flag('effort', 'show', player.stamina < 0.98); if (!playing) return;
    hud.tip(this.advice() || (hud.danger > 0.3 ? '' : this.lesson.update(dt, life.stage, false))); hud.update(dt);
  }
  override get errand(): Mark | null { const D = this.duel; if (!D || this.life.stage !== 3 || D.phase === 'sink' || D.phase === 'over' || !this.life.alive) return null; const h = D.hunter; return D.phase === 'lose' ? null : ({ x: h.x, y: h.y + (D.phase === 'race' ? 25 : 0), z: h.z, label: 'The giant' } as Mark); }
  override swept(dt: number, x: number, z: number, speed: number, time: number): void { if (this.laid >= 0) return; super.swept(dt, x, z, speed, time); this.draw(); }
}
