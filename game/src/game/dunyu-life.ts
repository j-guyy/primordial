import * as THREE from 'three/webgpu';
import { BAY, channel, deep, nearest } from './bay.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import { Life, type Saved } from './life.ts';
import type { Mark } from './legacy.ts';
import { Lesson } from './sizes.ts';
import { DUNYU_FULL, DUNYU_STAGES, Glider, LAYS } from './glide.ts';
import type { Fins } from '../creature/swimmer.ts';
import type { Flock } from '../creature/kit.ts';
import { qujingFlock } from '../creature/qujing.ts';
import { part } from '../creature/known.ts';
import { SHIELD } from './qujing-story.ts';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import type { Body } from '../world/apart.ts';
import { swimmer } from '../world/bodies.ts';
import type { BayCompany, Hunter } from '../world/qujing.ts';
import { $ } from '../ui/hud.ts';

const FINS: Fins = { cruise: 45, dash: 92, turn: 3.3, climb: 30, keel: 1.25, ceiling: 140, dashTime: 1.6, rest: 6, bulk: { front: 8.6, back: 7, wide: 3.4, tall: 1.1 } };
const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>', NAMES: Record<string, string> = { megamastax: '<i>Megamastax</i>', guiyu: '<i>Guiyu</i>' };
const CAUGHT: Record<string, [string, string]> = {
  megamastax: ['Caught by Megamastax', `<p>It took hold of you behind the shield, where there is no thick bone.</p><p>That it hunted fish without jaws is likely but not shown, as no last meal has been found.</p>${GUESS}`],
  guiyu: ['Caught by Guiyu', `<p>It had felt your tail beat, and came for the soft part of you.</p><p><i>Guiyu</i> had real jaws with teeth. What it ate is not known, so this catch is our guess.</p>${GUESS}`],
};
/** How long it may still beat its tail over food before that blows away, in seconds; and how many of its kind rest at each stop on the way, the last one the most. */
const LATE = 0.55, RESTING = [2, 2, 7], ASIDE = 285;
interface Kin { x: number; y: number; z: number; yaw: number; speed: number; length: number; phase: number; settled: number; /** It has risen from the mud and comes along. */ along: boolean; stop: number; ox: number; oz: number; /** How fast it is turning. */ turn: number }

/** One life as Dunyu, a fish without jaws: it gathers speed, holds still, and glides over ribbons of food; it hides flat in the mud; and full grown it slips across the channel to where its kind gathers. */
export class DunyuLife extends Chapter<BayCompany> {
  readonly id = 'dunyu'; readonly buttons = { swim: 'Rise', dig: 'Sink', action: '', dash: 'Hurry' }; readonly keys = 'A-D bank, Shift hurry, Space rise, E sink or hide'; override readonly sweep = 1.14;
  readonly life: Life; readonly player: Glider; override readonly roam = { near: 12, far: 150, edge: BAY };
  protected override readonly lesson = new Lesson('dunyu'); private art: Flock; private kinArt: Flock; private mouth = new THREE.Vector3(); private felt = 0; private part = 0; /** Seconds until its shield can take another bite. */ private dented = 0; private wash = 0; /** How long it has beaten its tail right over food. */ private stirred = 0; /** How much noise has built up, 0 to 1: a full bar brings the giant. */ private noise = 0; /** Seconds in which it has found nothing. */ private lean = 0; private under = false; private shake = 0;
  /** Those of its kind that it meets on the last way. */ readonly kin: Kin[] = []; /** Where the next ones rest, and on which side of the channel. */ stop: { x: number; z: number } | null = null; private side = 1; private down = 1; private finish = -1; private done = false;
  constructor(sea: Sea<BayCompany>, saved: Partial<Saved> | null) {
    super(sea); this.life = new Life(saved, DUNYU_STAGES); this.done = this.life.adult; this.player = new Glider(FINS, sea.terrain, sea.solids); this.art = qujingFlock('dunyu', 1, 2); this.kinArt = qujingFlock('dunyu', 11, 1.2); this.art.room = this.kinArt.room = 0.25; this.root.add(this.art.mesh, this.kinArt.mesh); this.begin(true);
  }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow((this.life.length / 7.2) * 0.86, 0.86), steps: 0, weight: 0, digging: 0, swimming: p.beating ? clamp(p.speed / 50) : 0.05 }; }
  get dangers() { const p = this.player; return [this.threat(p.position, p.speed, 1 + this.life.length * (p.beating ? 0.7 : 0.25))]; }
  *outlines(): Generator<Body> { if (this.life.alive) yield swimmer(this.player, { player: true }); }
  private far(): void { const s = this.view.scale; this.roam.far = 105 + 105 * s; this.roam.near = 9 + this.life.length * 1.2; }
  private ground = (x: number, z: number) => this.sea.terrain.height(x, z);
  private fit(): void { const C = this.sea.community, stage = this.life.stage; C.scale = this.view.scale; C.lively = stage < 1; C.digs = false; C.settles = true; C.drifts.lay = LAYS[Math.min(stage, 2)]; }

  begin(first = false): void {
    const { life, player, sea } = this, C = sea.community, bay = C.bay; life.restart(); if (!life.stage) life.grace = Math.max(life.grace, 16); this.part = this.dented = this.stirred = this.noise = this.lean = 0; this.finish = -1; this.kin.length = 0; this.stop = null; this.fit(); this.far();
    // It starts beside corals, where the water is slow and food settles; full grown, not far from the channel.
    const at = first && life.stage === 0 ? { x: 0, z: 0 } : player.position, t = nearest(bay, life.stage < 2 ? at : { x: channel(at.z) - 330, z: at.z }, (o) => o.x < channel(o.z))!, a = Math.atan2(at.x - t.x, at.z - t.z), out = t.r + 26 + life.now.length, x = t.x + Math.sin(a) * out, z = t.z + Math.cos(a) * out;
    sea.terrain.follow(x, z); player.size = life.now.length / DUNYU_FULL; player.place(x, z, a, 4 + life.now.length * 0.7); player.settled = player.loud = 0; C.gather(x, z, this.roam.near, this.roam.far, this.roam.edge); if (life.stage === 2) this.trail(); this.face(this.stop ?? this.forage() ?? { x: x + Math.sin(a), z: z + Math.cos(a) }); sea.controls.pitch = 0.5; this.closeCard();
  }
  override forage(): Spot | null { if (this.life.stage > 1) return null; const c = this.sea.community.drifts.start(this.player.position); return c ? { x: c.x, y: this.ground(c.x, c.z) + 1, z: c.z } : null; }
  override get errand(): Mark | null { return this.life.alive && this.life.stage === 2 && this.stop ? ({ ...this.stop, label: this.life.food === 2 ? 'The gathering' : 'Others of your kind' } as Mark) : null; }

  override leave(): void { this.sea.controls.led = false; super.leave(); }
  /** Picks the next place where others rest, on the other side of the channel. */
  private trail(): void {
    const p = this.player.position, bay = this.sea.community.bay, n = this.life.food; this.side = p.x > channel(p.z) ? -1 : 1; if (Math.abs(p.z) > 520) this.down = p.z > 0 ? -1 : 1; let best = { x: 0, z: 0 }, room = -1e9;
    for (let k = 0; k < 14; k++) { const z = p.z + this.down * (70 + k * 14), x = channel(z) + this.side * (ASIDE - 30 + (k % 4) * 22), t = nearest(bay, { x, z }), free = Math.min(60, (t ? Math.hypot(t.x - x, t.z - z) - t.r : 99)) - bay.colonies.filter((c) => Math.hypot(c.x - x, c.z - z) < c.r + 26).length * 20 - deep(x, z) * 90; if (free > room) { room = free; best = { x, z }; } }
    this.stop = best; for (let i = 0; i < RESTING[n]; i++) { const a = i * 2.4 + n, r = 7 + i * 6.5, x = best.x + Math.cos(a) * r, z = best.z + Math.sin(a) * r; this.kin.push({ x, y: this.ground(x, z) + 0.6, z, yaw: a * 3, speed: 0, length: 13 + ((i * 5 + n * 3) % 7), phase: i, settled: 1, along: false, stop: n, ox: 0, oz: 0, turn: 0 }); }
  }
  private arrive(): void {
    const { life, sea } = this; life.eat(); this.stop = null; sea.sound.cue('find'); sea.journal.learn(this.id, 2); this.onSave(); this.kin.filter((k) => !k.along).forEach((k, i) => { k.along = true; k.ox = (i % 2 ? 1 : -1) * (16 + i * 6 + life.food * 5); k.oz = -14 - i * 9 - life.food * 7; });
    if (life.grow()) { this.bigger(); return; } sea.hud.toast(`<b>They come along</b> ${life.food === 1 ? 'Two more places to go.' : 'The last crossing. The gathering is on the other side.'}`, 5); this.after(() => { if (life.alive && life.stage === 2 && !this.stop) this.trail(); }, 3); if (life.food === 2 && sea.community.storm.phase === 'calm') sea.community.storm.wait = 5;
  }

  private laid = -1; private fell = 0; private halves: [Flock, Flock] | null = null;
  /** It comes apart on the mud: the body rots away, and the shield is left. */
  override lie(share: number): void {
    if (share < 0) { this.laid = -1; for (const h of this.halves ?? []) h.mesh.visible = false; this.art.mesh.visible = true; return; }
    if (!this.halves) { this.halves = [part(qujingFlock(this.id, 1, 2), SHIELD, true), part(qujingFlock(this.id, 1, 2), SHIELD, false)]; for (const h of this.halves) { h.room = 0.2; this.root.add(h.mesh); } }
    if (this.laid < 0) { this.finish = -1; this.fell = this.player.position.y; } this.laid = share; for (const h of this.halves) h.mesh.visible = share > 0.5; this.art.mesh.visible = share <= 0.5; this.draw();
  }

  update(dt: number): void {
    const { life, player, sea } = this, { controls, community: C } = sea, p = player.position; if (this.laid >= 0) { this.far(); C.near = []; if (C.quarry) C.quarry.open = false; this.draw(); return; }
    const playing = controls.enabled, able = playing && life.alive; if (playing) life.update(dt); this.far(); this.fit(); player.size = life.length / DUNYU_FULL; C.running = able && life.stage > 0; this.dented = Math.max(0, this.dented - dt); this.shake = Math.max(0, this.shake - dt * 1.6);
    if (life.alive) {
      // Ahead on the stick beats the tail. To the side alone only steers, so that it can bank while it glides.
      const i = controls.read(), s = Math.sin(controls.yaw), c = Math.cos(controls.yaw), ahead = -(i.x * s + i.z * c), side = i.x * c - i.z * s, dash = playing && controls.dash; player.glide(dt, playing ? { x: ahead > 0.3 ? i.x : dash ? -s : 0, z: ahead > 0.3 ? i.z : dash ? -c : 0, side: Math.abs(side) > 0.15 ? side : 0, beat: ahead > 0.3, brake: ahead < -0.3, up: (i.swim ? 1 : 0) - (i.dig ? 1 : 0), dash } : { x: 0, z: 0, side: 0, beat: false, brake: false, up: 0, dash: false }, sea.near);
    } else p.y = Math.max(p.y - dt * 5, this.ground(p.x, p.z) + life.length * 0.04);
    if (able && !player.beating && player.low && player.settled < 0.2) this.nose(dt); this.felt += dt; this.mouth.set(Math.sin(player.yaw), 0, Math.cos(player.yaw)).multiplyScalar(life.length * 0.36).add(p); this.steer(dt, able); const hid = player.buried; if (hid && !this.under) { sea.sound.step(0.5, 0.6); C.puff(p.x, this.ground(p.x, p.z) + 1, p.z, life.length * 0.5); } this.under = hid;
    C.quarry = { x: p.x, y: p.y, z: p.z, length: life.length, cover: hid ? 60 : C.covered(p), buried: hid, open: able && !sea.calm && life.grace <= 0 && life.stage < 3, speed: player.speed, loud: 0.28 + 0.6 * player.loud }; C.near = this.kin.map((k) => ({ id: 'dunyu', x: k.x, y: k.y, z: k.z, length: k.length }));
    if (able) { this.feed(dt); this.rouse(dt); if (life.stage === 2) this.cross(dt); if (life.stage < 2) { while (this.part >= 1) { this.part -= 1; this.fed(); } if (life.grow()) this.bigger(); } } this.follow(dt); this.hunted(able); this.draw(); this.show(dt, playing); if (this.finish > 0 && (this.finish -= dt) <= 0 && life.alive) this.grown(`<p>You have found the others. Here the mud is soft and deep, and many pairs of eyes look up for you.</p>${GUESS}`, 'Keep gliding');
  }

  /** The camera comes round behind it while it glides. Otherwise the next beat would swing it back to where it came from. */
  private steer(dt: number, able: boolean): void {
    const { player, sea: { controls } } = this, gliding = able && !player.beating && player.speed > 4 && player.settled < 0.2; controls.led = gliding; if (!gliding) return; const i = controls.read(); if (Math.hypot(i.x, i.z) > 0.15) controls.yaw += clamp(wrapAngle(player.yaw + Math.PI - controls.yaw), -1, 1) * dt * 1.3;
  }
  /** From half grown on, long swims on the tail add up to a noise that the giant comes to look into. Gliding and diving let it fade. */
  private rouse(dt: number): void {
    const { player, sea, life } = this, C = sea.community, g = C.giant, p = player.position; if (life.stage < 1 || life.adult || sea.calm) { this.noise = 0; return; }
    this.noise = clamp(this.noise + (player.beating ? dt / (player.dashing ? 5 : 9) : -dt / 7)); if (this.noise > 0.5 && player.beating && this.once('noise')) sea.hud.tip(`Every beat of your tail fills the <b>Noise</b> bar. When it is full, <i>Megamastax</i> comes to look. Glide or dive to let it fall.`, 7);
    if (this.noise < 1 || life.grace > 0 || g.gone > 0 || g.meal || g.onMe || !g.keen || g.mind.mood !== 'cruise') return; g.prey = g.other = null; C.alarm(p.x, p.z); this.noise = 0.45; sea.sound.thud(0.5, 0, 46); sea.hud.tip(`Too loud! <i>Megamastax</i> has heard you and is on its way. ${touch ? 'Let go of the stick' : 'Let go of <b>W</b>'} and glide off, or lie flat in the mud.`, 5);
  }

  /** Gliding over a ribbon it follows its nose, unless the player steers the other way. The small ones need it most. */
  private nose(dt: number): void {
    const { player, sea, life } = this, D = sea.community.drifts, p = player.position, i = sea.controls.read(); const c0 = Math.cos(sea.controls.yaw), s0 = Math.sin(sea.controls.yaw), side = i.x * c0 - i.z * s0; let best = 0, near = D.lay.gap * 2.6 + life.length * 0.5; for (const d of D.list) for (const c of d.crumbs) { if (!c.here) continue; const k = Math.hypot(c.x - p.x, c.z - p.z), a = wrapAngle(Math.atan2(c.x - p.x, c.z - p.z) - player.yaw); if (k < near && k > life.length * 0.3 && Math.abs(a) < 0.95) { near = k; best = a; } } if (Math.abs(side) > 0.3 && side * best > 0) return; /* it is being steered away from there */ player.yaw += clamp(best * 3, -1.3, 1.3) * dt * (life.stage ? 0.8 : 1);
  }
  /** Food goes in only while it holds still and glides low. A beat down there blows it all away. */
  private feed(dt: number): void {
    const { life, sea, player } = this, D = sea.community.drifts, L = life.length, m = this.mouth, floor = this.ground(m.x, m.z); if (player.beating) D.fresh(); this.lean += dt; this.stirred = Math.max(0, this.stirred - dt * (player.beating ? 0 : 0.5));
    if (player.beating && player.low && player.speed > 3) { const p = player.position; if (D.list.some((d) => d.crumbs.some((c) => c.here && Math.hypot(c.x - p.x, c.z - p.z) < L * 0.45 + 1))) this.stirred += dt; if (this.stirred < LATE) return; /* a beat or two too many is forgiven */ const n = D.blow({ x: p.x, z: p.z }, L * 0.45 + 1); if (n) { sea.community.puff(p.x, floor + 1.5, p.z, L * 0.55 + 2); this.wash += n; sea.sound.step(0.5, 0.7); if (this.once('blown')) sea.hud.tip(`Your tail blew the food away. Get up speed first, then ${touch ? 'let go of the stick' : 'let go of <b>W</b>'} and glide over it without a beat.`, 6); else if (this.wash > 14 && this.once('blown2')) sea.hud.tip('Come in from further off. Swim fast, go low, and hold still before you reach the food.', 6); } return; }
    if (player.beating || player.settled > 0.2 || !player.low || player.speed < FINS.cruise * Math.sqrt(player.size) * 0.16) return; const s = D.sip(m, L * 0.2 + D.lay.gap * 0.44 + 0.6); if (!s) return;
    this.lean = 0; this.shake = 1; sea.sound.step(0.5, 1.5 + Math.min(10, s.run) * 0.14); this.part += life.stage < 2 ? s.taken : 0; if (life.wound > 0) life.wound = Math.max(0.01, life.wound - 0.03 * s.taken); if (life.stage) this.lesson.used();
    if (s.clean) { this.part += life.stage < 2 ? 3 : 0; sea.sound.cue('find'); sea.hud.toast(`<b>A clean glide</b> ${life.stage < 2 ? 'The whole ribbon in one go. That counts for three more.' : 'Not a beat of your tail.'}`, 2.6); } else if (this.once('first')) sea.hud.tip('That is it. Your mouth is underneath, so you feed on whatever you glide over.', 4);
  }
  private fed(): void { const { life, sea } = this; life.eat(); sea.journal.learn(this.id, 1); if (life.eaten > 12) sea.journal.learn(this.id, 2); this.onSave(); }
  private bigger(): void {
    const { life, sea, player } = this, C = sea.community; this.part = 0; sea.sound.cue('find'); sea.hud.toast(`<b>${['', 'Half grown', 'Full grown', 'Among your kind'][life.stage]}</b> ${life.adult ? 'You have reached the gathering.' : `You are now ${life.now.length} cm long.`}`, 5); life.grace = Math.max(life.grace, 6); this.fit(); if (life.stage < 3) C.drifts.gather(player.position, 40, this.roam.far * 0.8);
    if (life.stage === 2) { this.trail(); this.after(() => sea.hud.tip('Others of your kind rest across the channel. <i>Megamastax</i> swims down there, and it feels every beat of a tail. Build up speed, dive in, and let it carry you up the other side.', 11), 3); } if (life.adult && !this.done) { this.done = true; sea.journal.learn(this.id, 3); this.finish = 6; } this.onSave();
  }

  /** The last way: from bank to bank, past the giant in the channel. */
  private cross(dt: number): void {
    const { player, sea, stop } = this, p = player.position, C = sea.community, g = C.giant; if (!stop) return; if (Math.hypot(stop.x - p.x, stop.z - p.z) < 46) { this.arrive(); return; }
    // It keeps to this stretch of the channel, and waits there for somebody to make a noise.
    if (g.gone <= 0 && !g.meal && !g.onMe && !g.prey && !g.other) { g.waits = 0; const z = lerp(p.z, stop.z, 0.5) + 190 * Math.sin(this.felt * 0.19), x = channel(z), far = Math.hypot(g.mind.x - x, g.mind.z - z); if (g.mind.mood === 'cruise') g.mind.goal = { x, z }; if (far > 620 && Math.hypot(g.mind.x - p.x, g.mind.z - p.z) > this.roam.far) g.mind.place(channel(z + 260), z + 260, this.ground(channel(z + 260), z + 260)); }
    const inside = deep(p.x, p.z); if (inside > 0.25 && this.once('dive')) sea.hud.tip('You are in its water now. Hold still and coast. If it comes for you, sink and lie flat in the mud.', 5); if (inside > 0.7 && player.speed < 12 && !player.buried && this.once('slow')) sea.hud.tip('Too slow to coast out? Wait until it has turned away, then a few quick beats will do.', 5); void dt;
  }
  /** Those that came along glide in a loose line behind; the rest lie in the mud. */
  private ring = 0;
  private follow(dt: number): void {
    const p = this.player.position, went = this.player.speed, w = (this.ring = damp(this.ring, this.life.adult && went < 20 ? 1 : 0, 1, dt)), yaw = this.player.yaw, s = Math.sin(yaw), c = Math.cos(yaw); this.kin.forEach((k, i) => {
      if (!k.along) { k.settled = 1; k.y = this.ground(k.x, k.z) + k.length * 0.02; return; } const t = this.felt * 0.24 + i * 0.7, r = 30 + (i % 5) * 13, dx = p.x + lerp(c * k.ox + s * k.oz, Math.cos(t) * r, w) - k.x, dz = p.z + lerp(c * k.oz - s * k.ox, Math.sin(t) * r, w) - k.z, d = Math.hypot(dx, dz),
        // It swims along as fast as its place in the line does, and only makes up for what it is off by. So it never circles about the spot.
        vx = s * went - Math.sin(t) * r * 0.24 * w + dx * 0.9, vz = c * went + Math.cos(t) * r * 0.24 * w + dz * 0.9, v = Math.hypot(vx, vz), hide = this.player.settled > 0.5 && d < 70; k.settled = damp(k.settled, hide ? 1 : 0, 2.5, dt); k.speed = damp(k.speed, hide ? 0 : clamp(v * Math.max(0.2, Math.cos(Math.atan2(vx, vz) - k.yaw)), 5, 95), 1.6, dt); k.turn = damp(k.turn, v > 3 ? clamp(wrapAngle(Math.atan2(vx, vz) - k.yaw) * 2, -2, 2) * (1 - k.settled) * clamp(k.speed / 12) : 0, 5, dt); k.yaw += k.turn * dt; k.x += Math.sin(k.yaw) * k.speed * dt; k.z += Math.cos(k.yaw) * k.speed * dt; const f = this.ground(k.x, k.z); k.y = Math.max(f + k.length * 0.03, damp(k.y, f + (1 - k.settled) * (4 + (i % 4) * 4), 2, dt)); k.phase += dt * (1 + k.speed * 0.16);
    });
  }

  private hunted(able: boolean): void {
    const { life, sea, player } = this, { hud, journal, sound, community: C } = sea, p = player.position; let level = 0, angle = 0; for (const h of C.hunters) if (h.gone <= 0 && h.onMe && h.mind.level > level) { level = h.mind.level * (player.buried ? 0.5 : 1); angle = Math.atan2(h.mind.x - p.x, h.mind.z - p.z); }
    for (const n of C.news.splice(0)) {
      if (!able) continue; const h = n.hunter, m = h.mind, name = NAMES[h.id], big = h.id === 'megamastax', seen = Math.hypot(m.x - p.x, m.z - p.z) < m.how.sight && this.onScreen(new THREE.Vector3(m.x, m.y, m.z)), sink = key('E', this.buttons.dig);
      if (n.what === 'seen') { sound.cue('danger'); journal.learn(h.id, 1); if (this.once('seen' + h.id + life.stage)) hud.tip(`${name} has felt you. Stop, hold ${sink} and lie flat in the mud until it gives up.`, 5); }
      if (n.what === 'bite') this.struck(h); if (n.what === 'miss' && this.once('missed')) hud.tip('It shot over you. Lie still, or be gone before it has turned round.', 4); if (n.what === 'crash') sound.thud(1, 0, 46);
      if (n.what === 'left') { if (!life.stage) h.off = 34; journal.learn(h.id, 2); if (this.once('left' + h.id)) hud.tip(`${name} has lost you, and goes to look for somebody else.${player.buried ? ` Rise with ${key('Space', this.buttons.swim)}.` : ''}`, 5); }
      if (n.what === 'caught' && seen) { journal.learn(h.id, 1); journal.learn(h.id, 2); if (n.id) journal.learn(n.id, 1); sound.cue('crack'); if (big && life.stage === 2 && this.once('busy')) hud.tip('It has caught something else, and eats. Go now!', 4); }
    }
    this.compass(angle, life.alive ? level : 0);
  }
  /** The wide shield can take a bite from ahead. The tail cannot. */
  private struck(h: Hunter): void {
    const { life, player, sea } = this, p = player.position, off = Math.abs(wrapAngle(Math.atan2(h.mind.x - p.x, h.mind.z - p.z) - player.yaw)), C = sea.community; this.hit(); sea.sound.cue('crack'); C.puff(p.x, p.y, p.z, life.length * 0.6); sea.journal.learn(h.id, 1); C.leave(h);
    if (off < 1.25 && this.dented <= 0 && life.wound <= 0) { this.dented = 22; life.grace = Math.max(life.grace, 4); player.turn = (Math.random() < 0.5 ? -1 : 1) * 4.5; /* it swings aside, about 50 degrees */ player.speed = FINS.cruise * Math.sqrt(player.size) * 1.3; player.velocity.y = 10; sea.hud.tip('Its teeth slid off your shield. Turn your head towards a hunter if you cannot hide in time. But not twice in a row.', 6); return; }
    const bite = life.bite(); if (bite === 'safe') return; sea.journal.learn(h.id, 2); if (bite === 'hurt') sea.hud.tip('It tore your tail. Lie low in the mud until that has healed: a second bite would be the end.', 6); else { this.onSave(); const [t, x] = CAUGHT[h.id]; this.after(() => { if (!life.alive) this.card(t, x, life.stage ? 'Start again from your last size' : 'Start again'); }, 1.8); }
  }

  private draw(): void {
    const { life, player: q } = this, L = life.length, p = q.position; this.kin.forEach((k, i) => { if (i < 11) this.kinArt.set(i, { x: k.x, y: k.y - k.settled * k.length * 0.045, z: k.z }, k.length, k.yaw, 0, k.phase, (0.35 + 0.6 * clamp(k.speed / 60)) * (1 - k.settled), 0, clamp(k.turn * 0.12, -0.3, 0.3), -clamp(k.turn * 0.18, -0.4, 0.4)); }); for (let i = this.kin.length; i < 11; i++) this.kinArt.set(i, { x: 0, y: -999, z: 0 }, 0, 0, 0, 0, 0);
    if (this.laid >= 0) {
      const down = smooth(0, 0.16, this.laid), loose = smooth(0.6, 0.98, this.laid); p.y = lerp(this.fell, this.ground(p.x, p.z) + L * 0.03, down); const slant = q.pitch * (1 - down); this.art.set(0, p, L, q.yaw, slant, 0, 0.03 * (1 - down), 0, 0, 0); if (!this.halves) return;
      const away = L * 0.2 * loose, x = p.x - Math.sin(q.yaw) * away + Math.cos(q.yaw) * away * 0.6, z = p.z - Math.cos(q.yaw) * away - Math.sin(q.yaw) * away * 0.6; this.halves[0].set(0, p, L, q.yaw, 0, 0, 0, 0, 0, 0.05 * loose); this.halves[1].set(0, { x, y: this.ground(x, z) + L * lerp(0.03, -0.035, loose), z }, L, q.yaw - 0.5 * loose, 0, 0, 0, 0, 0.3 * loose, 0.2 * loose); return;
    }
    // While it coasts only the tip of its tail trims; a beat runs through the whole body.
    const live = life.alive, effort = !live ? 0.02 : q.beating ? (q.dashing ? 1.35 : 0.95) : 0.12 * (1 - q.settled), nod = this.shake * 0.05 * Math.sin(this.felt * 34); this.art.set(0, { x: p.x, y: p.y - q.settled * L * 0.058, z: p.z }, L, q.yaw + nod * 0.4, q.pitch, q.phase, effort, 0, clamp(q.turn * 0.1, -0.4, 0.4), -clamp(q.turn * 0.2, -0.6, 0.6) * (1 - q.settled) + (live ? 0 : 0.5));
  }
  private advice(): string {
    const { life: l, sea, player: q } = this, D = sea.community.drifts; if (!l.alive || sea.hud.danger > 0.3) return ''; const go = touch ? 'Push the stick up' : 'Hold <b>W</b>', stop = touch ? 'let go of the stick' : 'let go of <b>W</b>', c = D.start(q.position), d = c ? Math.hypot(c.x - q.position.x, c.z - q.position.z) : 999;
    const flat = q.settled > 0.5; if (flat && l.stage < 3) return sea.community.hunters.some((h) => h.onMe) ? 'Stay flat. It is still looking for you.' : `Nothing is after you. Rise with ${key('Space', this.buttons.swim)}, and ${l.stage < 2 ? 'swim to the next ribbon' : 'follow the arrow'}.`;
    if (l.stage < 2 && (l.stage ? this.lean > 14 : l.eaten < 7 || this.lean > 9)) {
      const slow = q.speed < FINS.cruise * Math.sqrt(q.size) * 0.3;
      if (d > 30 + l.length * 2) return `${go} to beat your tail, and make for the golden ribbon on the mud.`; if (slow && !q.beating) return `Too slow to feed. ${go} for a few beats, then glide on.`;
      if (q.beating && slow) return 'Get up some speed first.'; if (q.beating) return `Now ${stop} and glide along the ribbon.${q.low ? '' : ` Go down with ${key('E', this.buttons.dig)}.`}`; if (!q.low) return `Go down with ${key('E', this.buttons.dig)}: your mouth has to pass right over the food.`;
      return touch ? 'Hold still and glide. The stick steers to the left and right.' : 'Hold still and glide. <b>A</b> and <b>D</b> steer.';
    }
    if (l.wound > 0 && l.stage < 2) return `You are hurt. Every bite of food helps it heal. If something comes again, lie flat with ${key('E', this.buttons.dig)}.`;
    if (l.stage === 0 && l.eaten < 20) return 'Clear a whole ribbon in a single glide, and it counts for three more.';
    if (l.stage === 2 && this.stop && !this.kin.some((k) => k.along) && deep(q.position.x, q.position.z) < 0.1) return `Follow the arrow across the channel. ${go} until you are fast, then dive with ${key('E', this.buttons.dig)} and coast.`; return '';
  }
  private show(dt: number, playing: boolean): void {
    const { life, player, sea: { hud } } = this, hid = life.alive && player.buried, label = $('energy').firstChild!; if (label.nodeValue !== 'Noise') label.nodeValue = 'Noise'; const loud = this.noise; hud.text('stage', `${life.now.name}, ${life.length < 10 ? life.length.toFixed(1) : life.length.toFixed(0)} cm`); hud.bar('growth', life.adult ? life.goal : clamp((life.food + (life.stage < 2 ? this.part : 0)) / life.now.food)); hud.flag('growbar', 'ready', false); hud.flag('energy', 'show', playing && life.stage > 0 && !life.adult); hud.flag('energy', 'low', loud > 0.75); hud.bar('fuel', loud); hud.flag('moult', 'show', false);
    hud.text('state', life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : hid ? 'Hidden in the mud' : player.settled > 0.1 ? 'Settling' : life.adult ? life.task : life.stage === 2 ? `Crossings: ${life.food} of ${life.now.food}` : `Food ${life.food} of ${life.now.food}`); hud.flag('state', 'bad', life.wound > 0); hud.flag('state', 'good', hid && life.wound <= 0); hud.bar('stamina', player.stamina); hud.flag('effort', 'show', player.stamina < 0.98); if (!playing) return; hud.tip(this.advice() || (hud.danger > 0.3 ? '' : this.lesson.update(dt, life.stage, false))); hud.update(dt);
  }
  override swept(dt: number, x: number, z: number, speed: number, time: number): void { super.swept(dt, x, z, speed, time); this.draw(); }
}
