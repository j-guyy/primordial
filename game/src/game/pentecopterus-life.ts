import * as THREE from 'three/webgpu';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import { Breath, CRATER, lip, PENTECOPTERUS_STAGES, TOP, type Loner } from './crater.ts';
import { Climber, Rake, Tow } from './crater-last.ts';
import { DOWN } from './iowa-story.ts';
import { Life, type Saved } from './life.ts';
import type { Mark } from './legacy.ts';
import { Lesson } from './sizes.ts';
import { craterFlock } from '../creature/iowa.ts';
import type { Flock } from '../creature/kit.ts';
import { pentecopterusTroupe, type PentecopterusBody } from '../creature/pentecopterus.ts';
import type { Troupe } from '../creature/rig.ts';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import type { Body, Place } from '../world/apart.ts';
import type { CraterCompany, Hunter } from '../world/iowa.ts';
import { $ } from '../ui/hud.ts';

/** Length at which `size` is 1. */
const FULL = 100, RIDE = 0.076;
/** Seconds that a breath lasts at each size. */
const SPAN = [14, 16, 20, 24, 24];
const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>';

/** One life as Pentecopterus, the sea scorpion of the crater: a climber, for which the broken rocks are a road. Small, it rakes the green threads; later it springs from ledges, and cuts off the conodonts' way into the dark. */
export class PentecopterusLife extends Chapter<CraterCompany> {
  readonly id = 'pentecopterus'; readonly buttons = { swim: 'Swim', dig: 'Crouch', action: 'Grab', dash: 'Sprint' }; readonly keys = 'F rake or grab, E crouch, Space swim up, Shift sprint';
  readonly life: Life; override readonly roam = { near: 20, far: 200, edge: CRATER }; protected override readonly lesson = new Lesson('pentecopterus');
  readonly body: Climber; readonly breath = new Breath(); readonly rake: Rake; tow: Tow | null = null; private pos = new THREE.Vector3(); private vel = new THREE.Vector3(); private model: PentecopterusBody; private troupe: Troupe; private skin: Troupe; private husk: PentecopterusBody; private oldOne: Flock; private crouched = false; private was = false; private hold = 0; private grab = 0; private rest = 0; private mark: Spot | null = null; private took = 0; private feeding = 0; private felt = 0; private jolt = 0; private done = false; private finish = -1; private coming = 0; private laid = -1;
  constructor(sea: Sea<CraterCompany>, saved: Partial<Saved> | null) {
    super(sea); this.life = new Life(saved, PENTECOPTERUS_STAGES); this.done = this.life.adult; this.body = new Climber(FULL, RIDE, sea.community.crags.height); this.rake = new Rake(sea.community.tufts); const own = pentecopterusTroupe(1, 2), shed = pentecopterusTroupe(1, 1, true); this.troupe = own.troupe; this.model = own.animal(); this.skin = shed.troupe; this.husk = shed.animal(); this.oldOne = craterFlock('iowagnathus', 1, 1.6); this.troupe.room = this.oldOne.room = 0.12; this.skin.room = 0; this.husk.y = -999; this.root.add(this.troupe.mesh, this.skin.mesh, this.oldOne.mesh); this.begin(true);
  }
  readonly player = ((life: PentecopterusLife) => ({ get position() { return life.pos; }, get yaw() { return life.body.yaw; }, set yaw(v: number) { life.body.yaw = v; }, get altitude() { return life.body.y - life.sea.community.crags.height(life.body.x, life.body.z) - RIDE * life.life.length; } }))(this);
  get view() { const L = this.life.length; return { position: this.pos, yaw: this.body.yaw, scale: Math.pow((L / 7.2) * 0.72, 0.8), steps: this.body.grounded ? this.body.speed / Math.max(4, L * 0.4) : 0, weight: clamp(L / 60, 0.1, 1), digging: 0, swimming: this.body.grounded ? 0 : clamp(this.body.speed / 90), foot: Math.pow(L / 8, 0.6) }; }
  private get effort(): number { return clamp(Math.hypot(this.body.speed, this.body.vy) / (80 * Math.sqrt(this.body.size))); }
  get dark(): boolean { return this.body.y < this.sea.community.tide.lid - 6; }
  get dangers() { const L = this.life.length, still = this.crouched && this.body.speed < 6; return [this.threat(this.pos, still ? 0.5 : Math.max(this.body.speed, 2), still ? L * 0.22 : L * lerp(0.6, 1.1, this.effort) + 4)]; }
  *outlines(): Generator<Body> { const b = this.body, L = this.life.length; if (this.life.alive) yield { at: b, x: b.x, y: b.y, z: b.z, yaw: b.yaw, pitch: b.pitch, front: L * 0.38, back: L * 0.4, wide: L * 0.09, tall: L * 0.045, velocity: this.vel, player: true, rooted: b.flight > 0 || this.tow?.phase === 'held', touches: b.flight > 0 || this.grab > 0 || this.tow?.phase === 'held' ? true : undefined } as Body; const t = this.tow; if (t && t.phase !== 'held' && t.phase !== 'spent' && t.phase !== 'over') { const f = t.prey; yield { at: f as Place, x: f.x, y: f.y, z: f.z, yaw: f.yaw, pitch: f.pitch, front: f.length * 0.45, back: f.length * 0.42, wide: f.length * 0.05, tall: f.length * 0.07 }; } }
  private get mouth(): { x: number; y: number; z: number } { const b = this.body, c = Math.cos(b.pitch), L = this.life.length * 0.5; return { x: b.x + Math.sin(b.yaw) * c * L, y: b.y + Math.sin(b.pitch) * L, z: b.z + Math.cos(b.yaw) * c * L }; }
  private fit(): void { const C = this.sea.community, s = this.view.scale; C.scale = Math.min(s, 5); this.roam.far = Math.min(620, 130 + 70 * s); this.roam.near = 14 + this.life.length * 0.9; this.sea.controls.under = -0.75; this.sea.controls.over = C.crags.height; }

  begin(first = false): void {
    const { life, sea, body: b } = this, C = sea.community; life.restart(); life.grace = Math.max(life.grace, life.stage ? 8 : 16); Object.assign(this.breath, { left: 1, out: 0, up: 99, under: false }); this.tow = null; this.coming = 4; this.finish = -1; this.hold = this.grab = this.rest = 0; this.crouched = false; this.rake.loose.length = 0; this.rake.clog = 0; this.rake.stuck = false; this.fit(); C.giant.away = true; C.giant.led = false; if (first || C.tide.held !== null) C.tide.set(0.03);
    const near = first && !life.stage ? 0 : clamp(b.z, -600, 600), tuft = C.tufts.filter((t) => Math.abs(t.z - near) < 220).sort((u, v) => Math.hypot(u.x - lip(u.z) - 40, u.z - near) - Math.hypot(v.x - lip(v.z) - 40, v.z - near))[0], half = life.now.length * 0.55, clear = (x: number, z: number) => C.crater.blocks.every((o) => o.h < half * 0.3 || Math.hypot(o.x - x, o.z - z) > Math.max(o.a, o.b) + half); let x = (tuft?.x ?? lip(near)) - 22, z = (tuft?.z ?? near) + 14; for (let i = 0; i < 90 && !clear(x, z); i++) { const a = i * 2.4, r = 14 + half * 0.4 + i * 2.2; x = (tuft?.x ?? lip(near)) + Math.sin(a) * r; z = (tuft?.z ?? near) + Math.cos(a) * r; } b.size = life.now.length / FULL; b.place(x, z, Math.PI / 2); this.sync(0); sea.terrain.follow(x, z); C.gather(x, z, this.roam.near, this.roam.far, this.roam.edge); this.face(this.forage() ?? { x: x + 10, z }); b.yaw = this.player.yaw; sea.controls.pitch = 0.34; this.closeCard();
  }
  private sync(dt: number): void { const b = this.body, p = this.pos; if (dt > 0) this.vel.set((b.x - p.x) / dt, (b.y - p.y) / dt, (b.z - p.z) / dt); p.set(b.x, b.y, b.z); }

  private *food(): Generator<Spot & { length: number; loner?: Loner }> {
    const { community: C } = this.sea, k = this.life.stage; if (k === 0) { for (const s of this.rake.loose) yield { x: s.x, y: s.y, z: s.z, length: s.length }; for (const m of C.strays.list) if (m.gone <= 0) yield { x: m.x, y: m.y, z: m.z, length: m.length }; }
    else if (k === 1) { for (const s of C.swarms.list) for (const m of s.list) if (m.gone <= 0) yield { x: m.x, y: m.y, z: m.z, length: m.length }; } else if (k === 2) { for (const t of C.loners.list) if (t.id === 'iowagnathus' && t.gone <= 0 && !t.held) yield { x: t.x, y: t.y, z: t.z, length: t.length, loner: t }; } else if (this.tow && (this.tow.phase === 'roam' || this.tow.phase === 'flee')) { const f = this.tow.prey; yield { x: f.x, y: f.y, z: f.z, length: f.length }; }
  }
  /** What a spring or a grab would go for: the best placed one ahead. A swarm counts as its middle. */
  target(reach: number, wide = 1.1): (Spot & { length: number }) | null { const b = this.body, m = this.life.stage ? b : this.mouth; let best = null, d = 1e9; const all = this.life.stage === 1 ? this.sea.community.swarms.list.filter((s) => s.y > this.sea.community.tide.lid - 20).map((s) => ({ x: s.x, y: s.y, z: s.z, length: 14 })) : this.food(); for (const t of all) { const flat = Math.hypot(t.x - m.x, t.z - m.z), k = Math.hypot(flat, t.y - m.y), off = flat < 2 ? 0 : Math.abs(wrapAngle(Math.atan2(t.x - m.x, t.z - m.z) - b.yaw)), q = k * (1 + off * 0.5); if (k < reach && off < wide && q < d) { d = q; best = t; } } return best; }
  /** How far a spring carries from here. */
  get range(): number { return (0.72 + 0.62 * this.body.ledge) * (56 + this.life.length * 0.95); }
  override forage(): Spot | null {
    const { life, body: p } = this, C = this.sea.community, T = this.tow; if (this.breath.under && this.breath.left < 0.25) return null; if (life.ready || life.stage > 3) return null; if (life.stage === 3) return T && (T.phase === 'roam' || T.phase === 'flee') ? { x: T.prey.x, y: T.prey.y, z: T.prey.z } : null; let best: Spot | null = null, d = 1e9;
    if (life.stage === 0) { for (const s of this.rake.loose) { const k = Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z) * 0.4; if (k < d) { d = k; best = { x: s.x, y: s.y, z: s.z }; } } for (const t of C.tufts) if (t.left > 0) { const k = Math.hypot(t.x - p.x, t.z - p.z); if (k < d) { d = k; best = { x: t.x, y: t.y + 3, z: t.z }; } } return best; }
    if (life.stage === 1) { for (const s of C.swarms.list) { const k = Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z) + (s.mood === 'huddle' || s.mood === 'dive' ? 120 : 0); if (k < d) { d = k; best = { x: s.x, y: s.y, z: s.z }; } } return best; }
    for (const t of this.food()) { const k = Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z) + (t.y < C.tide.lid ? 90 : 0); if (k < d) { d = k; best = { x: t.x, y: t.y, z: t.z }; } } return best;
  }
  /** Whether it lies pressed against a rock. */
  private get tucked(): boolean { if (!this.crouched || !this.body.grounded) return false; const b = this.body, L = this.life.length; return this.sea.community.crater.blocks.some((o) => { const R = Math.max(o.a, o.b); return o.h > L * 0.3 && Math.hypot(o.x - b.x, o.z - b.z) < R + L * 0.45 + 3; }); }

  update(dt: number): void {
    const { life, body: b, sea, breath, rake } = this, { controls, community: C } = sea; this.fit(); if (this.laid >= 0) return; const playing = controls.enabled, able = playing && life.alive, i = controls.read(), press = able && controls.holding('KeyF', 'moult'), now = press && !this.was; this.was = press; if (playing) life.update(dt); const L = life.length; b.size = L / FULL; this.felt += dt; C.running = able; this.grab = Math.max(0, this.grab - dt); this.rest = Math.max(0, this.rest - dt); this.feeding = Math.max(0, this.feeding - dt); const T = this.tow, held = T?.phase === 'held';
    if (life.alive) {
      const shedding = life.ready && able && controls.holding('KeyE', 'dig') && b.grounded; this.crouched = able && i.dig && !shedding && !held && b.grounded; this.hold = press ? this.hold + dt : 0; let want = playing ? { x: i.x, z: i.z, up: (i.swim ? 1 : 0) - (i.dig ? 1 : 0), dash: controls.dash || (touch && i.run) } : { x: 0, z: 0, up: 0, dash: false }; if (shedding || life.soft > 0.6) want = { x: want.x * 0.4, z: want.z * 0.4, up: 0, dash: false }; if (shedding) want.x = want.z = 0;
      if (now && !shedding && this.rest <= 0 && !held) this.strike(); const aim = this.mark;
      if (held) this.haul(dt, want); else {
        if (b.flight > 0 && aim) { const t = this.target(this.range * 1.5, 1.6) ?? aim, m = this.mouth, dx = t.x - m.x, dy = t.y - m.y, dz = t.z - m.z, d = Math.hypot(dx, dy, dz); if (d > 2) { const v = Math.min(this.pace * 1.05, d * 10) * dt / d; b.x += dx * v * 0.75; b.y += dy * v * 0.75; b.z += dz * v * 0.75; b.vy = damp(b.vy, 0, 5, dt); b.speed = damp(b.speed, this.pace * 0.2, 6, dt); if (Math.hypot(dx, dz) > L * 0.2) b.yaw += clamp(wrapAngle(Math.atan2(dx, dz) - b.yaw), -4 * dt, 4 * dt); } }
        b.update(dt, want, (p) => sea.near(p as THREE.Vector3, 0), this.crouched); if (T?.phase === 'spent') { b.speed *= Math.exp(-0.9 * dt); }
      }
      if ((b.flight > 0 || this.grab > 0) && !held) this.reach(); if (!b.flight) this.took = 0;
      const out = able && life.stage === 0 && !life.ready ? rake.update(dt, this.mouth, this.hold > 0.22, 6 + L * 0.2) : rake.update(dt, this.mouth, false, 0); if (out) { sea.sound.step(0.6, 1.9); const m = this.mouth; C.puff(m.x, m.y, m.z, 3); if (this.once('out')) sea.hud.tip(`Out they come! Let go, and press ${key('F', this.buttons.action)} when one is in front of your limbs.`, 4); } if (rake.stuck && this.once('stuck')) sea.hud.tip('Threads have clogged your limbs. Let go for a moment and they come clean.', 4); C.stirs = rake.loose;
      if (life.stage === 1 && this.crouched && b.speed < 5 && b.y > C.tide.lid - 10) C.swarms.coax(b, C.water, dt); if (life.stage === 2 && this.crouched && b.speed < 5) { let best: Loner | null = null, d = 420; for (const t of C.loners.list) if (t.id === 'iowagnathus' && t.gone <= 0 && t.mood !== 'flee' && t.y > C.tide.lid) { const k = Math.hypot(t.x - b.x, t.z - b.z); if (k < d) { d = k; best = t; } } if (best && d > 50) { const k = Math.min(1, (20 * dt) / d); best.x += (b.x - best.x) * k; best.z += (b.z - best.z) * k; best.y += clamp(b.y + 32 - best.y, -10, 10) * dt; } }
      if (able) { this.breathe(dt); this.shed(dt, shedding); }
    } else b.y = Math.max(b.y - dt * 12, C.crags.height(b.x, b.z) + L * 0.05);
    if (able) this.last(dt, want0(i)); if (this.tow && this.tow.phase === 'over' && life.stage === 3) { life.eat(3); life.grow(); this.bigger(); }
    this.sync(dt); if (playing && life.alive) controls.tilt(this.crouched ? 0.02 : 0.32 - 0.25 * clamp(b.vy / 40, -1, 1) + (b.steep > 0.4 ? 0.1 : 0), dt);
    const tuck = this.tucked; C.quarry = { x: b.x, y: b.y, z: b.z, length: L, cover: tuck ? 60 : 0, dark: this.dark, stir: this.effort, open: able && !sea.calm && life.grace <= 0 && breath.up > 2.5 && life.stage < 3, kind: 'scorpion' }; C.near = this.tow && this.tow.phase !== 'over' ? [this.tow.prey] : []; this.hunted(able); this.draw(dt); this.show(dt, playing, tuck);
    if (this.finish > 0 && (this.finish -= dt) <= 0 && life.alive) this.grown(`<p>You have pulled the lord of the dark up into the light. Every ledge of the crater is yours.</p>${GUESS}`, 'Keep hunting');
  }
  private get pace(): number { return this.range / 0.62; }
  /** F: a short grab with the limbs, or a spring for one that is big enough. */
  private strike(): void {
    const { life, sea, body: b } = this, L = life.length; if (life.stage === 0) { this.mark = null; this.grab = 0.22; this.rest = 0.3; return; } if (life.stage === 3 && this.tow?.phase === 'spent') return;
    const ready = b.crouch > 0.6 && b.grounded, reach = ready ? this.range : L * 0.75, t = this.target(reach * 1.05, ready ? 1.3 : 0.9); this.took = 0; if (ready || (t && b.stamina > 0.2)) { const m = b, way = t ? Math.atan2(t.x - m.x, t.z - m.z) : b.yaw, dive = t ? clamp(Math.atan2(t.y - m.y, Math.max(4, Math.hypot(t.x - m.x, t.z - m.z))), -0.7, 1.25) : 0.4; this.mark = t; b.spring(way, dive, ready ? this.pace : L * 1.6 + 30); if (!ready) { b.flight = 0.32; b.stamina -= 0.2; } this.rest = 0.75; sea.sound.thud(0.35 + b.size * 0.5, 0, 72); const g = sea.community; if (ready) g.puff(b.x, b.y - L * 0.05, b.z, L * 0.18); if (!t && this.once('far')) sea.hud.tip('Too far. Wait until it is closer, or find a higher ledge: from there a spring carries farther.', 4); if (ready) this.lesson.used(); } else { this.mark = null; this.grab = 0.25; this.rest = 0.45; }
  }
  /** Whatever meets the open limbs. */
  private reach(): void {
    const { life, sea } = this, C = sea.community, m = this.mouth, L = life.length; let n = 0;
    if (life.stage === 0) { const r = 4 + L * 0.28; n = this.rake.grab(m, r) + C.strays.snap(m, r) * 2; if (n) this.grab = 0; } else if (life.stage === 1) { n = this.took < 5 ? C.swarms.snap(m, L * 0.2 + 2.5, 5 - this.took).length : 0; this.took += n; }
    else if (life.stage === 2) { for (const t of C.loners.list) if (t.id === 'iowagnathus' && t.gone <= 0 && !t.held && Math.hypot(t.x - m.x, t.y - m.y, t.z - m.z) < L * 0.13 + t.length * 0.3) { C.loners.take(t); sea.journal.learn('iowagnathus', 1); sea.journal.learn('iowagnathus', 2); C.puff(m.x, m.y, m.z, t.length * 0.4); sea.hud.toast('<b>Caught: <i>Iowagnathus</i></b>', 2.4); n = 1; this.body.flight = Math.min(this.body.flight, 0.05); this.feeding = 2; break; } }
    else if (this.tow && (this.tow.phase === 'roam' || this.tow.phase === 'flee')) { const f = this.tow.prey; if (Math.hypot(f.x - m.x, f.y - m.y, f.z - m.z) < L * 0.14 + f.length * 0.25) { this.tow.seize(); this.body.flight = 0; this.body.grounded = false; sea.sound.cue('crack'); this.jolt = 1; sea.hud.tip('You have it! It bends its body before it pulls. Push the other way with the movement keys until it tires.', 7); } }
    if (!n) return; for (let k = 0; k < n; k++) life.eat(); this.feeding = Math.max(this.feeding, 0.8); if (life.stage < 2) { sea.journal.learn('iowaceratiocaris', 1); if (n > 2) sea.hud.toast(`<b>${n} in one spring</b>`, 1.8); } if (life.wound > 0) life.wound = Math.max(0.01, life.wound - 0.05 * n * (life.stage === 2 ? 5 : 1)); sea.sound.cue('eat'); sea.journal.learn(this.id, 1); if (life.eaten > 12) sea.journal.learn(this.id, 2); this.onSave();
  }
  private breathe(dt: number): void {
    const { life, sea, breath, body: b } = this, C = sea.community, e = breath.update(dt, b.y, C.tide.lid, SPAN[life.stage], this.effort * 0.7, sea.calm);
    if (e === 'dive' && this.once('dive')) sea.hud.tip(sea.calm ? 'You are under the haze. In a calm sea you can stay as long as you like.' : 'There is no oxygen under the haze. Your breath is running out.', 4); if (e === 'low') { sea.sound.cue('danger'); sea.hud.tip(this.tow?.phase === 'held' ? `Hold ${key('Space', this.buttons.swim)} to pull it up, or let go with ${key('E', this.buttons.dig)}!` : `Your breath is nearly gone. Swim up with ${key('Space', this.buttons.swim)}!`, 2.5); } if (e === 'empty') { sea.sound.cue('crack'); this.hit(); }
    if (e === 'gone') { this.tow?.letGo(); life.die(); this.onSave(); this.after(() => { if (!life.alive) this.card('Out of breath', `<p>The water under the haze holds no oxygen. Most fossils of your kind here are pieces of shed skin that sank into it.</p>${GUESS}`, life.stage ? 'Start again from your last size' : 'Start again'); }, 1.8); }
  }
  /** Out of the old skin. */
  private shed(dt: number, on: boolean): void {
    const { life, sea, body: b } = this, L = life.length; if (life.stage >= 3) return; if (on) this.jolt = 0.5 + 0.5 * Math.sin(this.felt * 17); if (!life.moult(dt, on)) return; Object.assign(this.husk, { length: L, youth: this.youth(L), dead: true, swim: 0 }); this.husk.place(b.x, sea.community.crags.height(b.x, b.z) + L * 0.05, b.z, b.yaw + 0.5); this.husk.update(1 / 60, sea.community.crags.height); this.skin.show(0, this.husk.pose); b.x += Math.sin(b.yaw) * L * 0.4; b.z += Math.cos(b.yaw) * L * 0.4; this.bigger();
  }
  private bigger(): void { const { life, sea } = this; sea.sound.cue('split'); sea.hud.toast(`<b>${life.now.name}</b> ${life.stage < 4 ? `You are now ${life.now.length} cm long.` : ''}`, 5); life.grace = Math.max(life.grace, 6); this.fit(); this.coming = 6; for (const h of sea.community.hunters) if (h.onMe) sea.community.leave(h, 12); if (life.adult) life.soft = 0; if (life.adult && !this.done) { this.done = true; sea.journal.learn(this.id, 3); this.finish = 4; } this.onSave(); }
  private youth(L: number): number { return 1 - smooth(18, 60, L); }

  /** The last chapter: the largest conodont of all. */
  private last(dt: number, steer: { x: number; z: number; up: number }): void {
    const { life, sea, body: b } = this, C = sea.community; if (life.stage !== 3) { if (!life.adult) this.tow = null; return; }
    if (!this.tow) { if ((this.coming -= dt) > 0) return; const T = this.tow = new Tow(), z = b.z + 330 * (b.z > 300 ? -1 : 1), x = lip(z) + 110; T.begin(x, Math.max(this.sea.terrain.height(x, z) + 40, C.tide.lid + 70), z); sea.sound.cue('danger'); sea.hud.toast('<b>The lord of the dark</b> The largest <i>Iowagnathus</i> of the crater swims over the slope.', 6); this.after(() => { if (life.alive && life.stage === 3) sea.hud.tip(`Lie in wait on a ledge with ${key('E', this.buttons.dig)}, and spring at it with ${key('F', this.buttons.action)} when it comes past.`, 8); }, 2); return; }
    const T = this.tow, e = T.update(dt, b, steer, C.water, C.crater.piles), { hud, sound } = sea; if (T.phase === 'roam' && this.crouched) { const f = T.prey, k = Math.hypot(b.x - f.x, b.z - f.z); if (k > 40) { f.x += ((b.x - f.x) / k) * 9 * dt; f.z += ((b.z - f.z) / k) * 9 * dt; f.y += clamp(b.y + 30 - f.y, -8, 8) * dt; } }
    if (T.phase === 'held' || T.phase === 'spent') { const m = this.mouth, f = T.prey, k = f.length * (T.phase === 'held' ? 0.3 : 0); T.carry({ x: m.x + Math.sin(f.yaw) * k, y: m.y, z: m.z + Math.cos(f.yaw) * k }, dt, life.length); }; if (T.phase === 'spent') T.prey.yaw = b.yaw + 1.3; if (!e) return;
    if (e === 'bends') sound.step(1.2, 1.3); if (e === 'pulls') { sound.thud(0.5, 0, 64); this.jolt = 0.8; } if (e === 'slips') { sound.cue('danger'); hud.tip('It is slipping! Push against the way it pulls.', 2); } if (e === 'lost') { sound.cue('split'); hud.tip('It is free, and dives. But it is tired already, and will come back up for air. Wait for it on a ledge.', 6); } if (e === 'third') { sound.cue('find'); hud.toast('<b>It is getting weaker</b>', 2.5); if (life.food < 2) life.eat(); }
    if (e === 'spent') { sound.cue('find'); hud.tip('It has given up. Carry it up into the light, to the rock that the arrow shows.', 7); }
  }
  /** Holding on to it, and pulling. */
  private haul(dt: number, want: { x: number; z: number; up: number }): void {
    const { body: b, sea, life } = this, T = this.tow!, f = T.prey, C = sea.community; if (sea.controls.read().dig && T.grip < 0.98) { T.letGo(); sea.hud.tip('You let it go. It is tired, and will come back up.', 3); return; } const s = f.speed * 0.6; b.grounded = false; b.vy = T.vy; b.yaw += clamp(wrapAngle(f.yaw - b.yaw) * 1.6, -1.2, 1.2) * dt; b.x += (Math.sin(T.way) * s * 0.8 + want.x * 16) * dt; b.z += (Math.cos(T.way) * s * 0.8 + want.z * 16) * dt; b.y = Math.max(b.y + b.vy * dt, C.crags.height(b.x, b.z) + life.length * 0.12); b.y = Math.min(b.y, TOP); b.speed = 20; b.pitch = damp(b.pitch, clamp(b.vy / 50, -0.6, 0.6), 4, dt); sea.near(b as unknown as THREE.Vector3, 0);
  }
  override get errand(): Mark | null { const T = this.tow; if (!T || !this.life.alive || this.life.stage !== 3) return null; if (T.phase === 'spent' && T.ledge) return { ...T.ledge, label: 'A high rock' } as Mark; if (T.phase === 'roam' || T.phase === 'flee') return { x: T.prey.x, y: T.prey.y, z: T.prey.z, label: 'Lord of the dark' } as Mark; return null; }

  private hunted(able: boolean): void {
    const { life, sea, body: p } = this, { hud, journal, sound, community: C } = sea; let level = 0, angle = 0; for (const h of C.hunters) if (!h.away && h.onMe && h.mind.level > level) { level = h.mind.level; angle = Math.atan2(h.mind.x - p.x, h.mind.z - p.z); }
    for (const n of C.news.splice(0)) { if (!able) continue; const h = n.hunter; if (n.what === 'seen') { sound.cue('danger'); if (this.once('seen')) hud.tip(`One of your own kind, fully grown, has seen you. Press yourself against a rock, and hold ${key('E', this.buttons.dig)}.`, 6); } if (n.what === 'rears') { sound.cue('danger'); if (this.once('rears')) hud.tip('It rears up, and will spring at where you are now. Get out of its way!', 3); } if (n.what === 'springs') sound.thud(0.7, 0, 60); if (n.what === 'bite') this.struck(h); if (n.what === 'left' && this.once('left')) hud.tip('It has lost you, and goes after somebody else.', 4); if (n.what === 'caught' && Math.hypot(h.mind.x - p.x, h.mind.z - p.z) < 330) { sound.cue('crack'); journal.learn(h.id, 1); } }
    this.compass(angle, life.alive ? level : 0);
  }
  private struck(h: Hunter): void { const { life, sea, body: b } = this, C = sea.community; this.hit(); sea.sound.cue('crack'); C.puff(b.x, b.y, b.z, life.length * 0.5); C.leave(h); const bite = life.bite(); if (bite === 'safe') return; if (bite === 'hurt') sea.hud.tip('It has cracked your shell. Eat to heal: a second bite before that would be the end.', 6); else { this.onSave(); this.after(() => { if (!life.alive) this.card('Eaten by your own kind', `<p>Many hunters of today eat the young of their own kind. That <i>Pentecopterus</i> did is not shown by any fossil.</p>${GUESS}`, life.stage ? 'Start again from your last size' : 'Start again'); }, 1.8); } }

  private draw(dt: number): void {
    const { body: b, model: m, life } = this, L = life.length, T = this.tow, held = T?.phase === 'held', air = !b.grounded || b.flight > 0, C = this.sea.community, low = this.crouched ? L * 0.02 : 0; Object.assign(m, { x: b.x, y: b.y - low, z: b.z, yaw: b.yaw + (life.moulting > 0 ? 0.04 * this.jolt : 0), pitch: b.pitch, roll: life.alive ? (air ? -clamp(b.turn * 0.14, -0.4, 0.4) : 0) + (held ? 0.25 * Math.sin(this.felt * 3) : 0) : 1.1, length: L, youth: this.youth(L), swim: life.alive && (air || held) ? 1 : b.steep * 0.25, reach: b.flight > 0 || this.grab > 0 ? 1 : b.crouch * 0.25, grip: held || T?.phase === 'spent' ? 1 : this.feeding > 0 ? 0.8 : 0, feed: this.feeding > 0 || (life.stage === 0 && this.hold > 0.22 && !this.rake.stuck) ? 1 : 0, dead: !life.alive }); m.update(dt, air ? undefined : C.crags.height); this.troupe.show(0, m.pose, clamp(life.soft * 1.2 + life.moulting * 0.3)); if (this.husk.y < -900) this.skin.hide(0); this.jolt = Math.max(0, this.jolt - dt * 1.6);
    if (T && T.phase !== 'over') { const f = T.prey; this.oldOne.set(0, f, f.length, f.yaw, f.pitch, f.phase, 0.5 + f.speed * 0.012 + (held ? 0.7 * T.strength : 0), f.act, clamp(f.bank * 0.28, -0.5, 0.5), -clamp(f.bank * 0.2, -0.5, 0.5) + (T.phase === 'spent' ? 1.1 : 0)); } else this.oldOne.set(0, this.pos, 0, 0, 0, 0, 0, 0, 0);
  }
  override swept(): void { /* it is long gone by then */ }
  private lay = { x: 0, y: 0, z: 0, yaw: 0, tx: 0, tz: 0 };
  /** The last skin slides over the edge and down into the dark, and the animal that wore it leaves. */
  override lie(share: number): void {
    const { sea, life, body: b, husk: h, lay: o, model: m } = this, C = sea.community, L = life.length, ground = C.crags.height; if (share < 0) { if (this.laid >= 0) { this.laid = -1; h.y = -999; this.skin.hide(0); C.tide.held = null; b.place(o.x, o.z, o.yaw); this.sync(0); this.fit(); } return; }
    if (this.laid < 0) { this.finish = -1; this.tow = null; C.stirs = []; C.running = false; for (const x of C.hunters) if (x.onMe) C.leave(x, 99); const z = clamp(b.z, -600, 600); Object.assign(o, { x: b.x, y: ground(b.x, b.z) + b.ride * L, z: b.z, yaw: b.yaw, tx: lip(z) + 560, tz: z + 40 }); Object.assign(h, { length: L, youth: 0, dead: true, swim: 0 }); h.place(o.x, o.y, o.z, o.yaw); }
    const was = this.laid, step = was < 0 ? 1 / 60 : clamp(share - was, 0, 0.05) * DOWN; this.laid = share; const out = smooth(0, 0.08, share), away = smooth(0.08, 0.42, share), k = smooth(0.34, 0.9, share), x = lerp(o.x, o.tx, k), z = lerp(o.z, o.tz, k), low = ground(x, z) + L * 0.05, fall = Math.sin(smooth(0.36, 0.86, share) * Math.PI);
    h.x = x; h.z = z; h.y = Math.max(low, lerp(o.y, sea.terrain.height(o.tx, o.tz) + L * 0.05, smooth(0.4, 0.9, share)) + 26 * fall); h.yaw = o.yaw + 2.6 * k; h.pitch = -0.5 * fall * Math.sin(share * 21); h.roll = 0.9 * fall * Math.sin(share * 15); h.update(step); this.skin.show(0, h.pose);
    if (away < 0.99) { const d = o.yaw + 1.1 * away, f = L * 0.8 * out + 520 * away * away, ax = o.x + Math.sin(d) * f, az = o.z + Math.cos(d) * f; Object.assign(m, { x: ax, y: Math.max(o.y + 90 * away, ground(ax, az) + b.ride * L), z: az, yaw: d, pitch: 0.22 * smooth(0, 0.3, away), roll: 0, length: L, swim: away > 0.03 ? 1 : 0, reach: 0, grip: 0, feed: 0, dead: false }); m.update(step); this.troupe.show(0, m.pose, 1 - 0.4 * share); } else this.troupe.hide(0);
    b.x = h.x; b.y = h.y; b.z = h.z; this.pos.set(h.x, h.y, h.z); this.vel.set(0, 0, 0);
  }
  private advice(): string {
    const { life: l, sea, body: b, rake } = this; if (!l.alive || sea.hud.danger > 0.5) return ''; const f = key('F', this.buttons.action), e = key('E', this.buttons.dig); if (this.breath.under && this.breath.left < 0.34) return `Up with ${key('Space', this.buttons.swim)}!`; if (l.ready && l.stage < 3) return l.moulting > 0 ? 'Your skin is splitting. Keep still.' : `You have outgrown your skin. Stand still by a rock, and hold ${e} to climb out of it.`;
    if (this.tow?.phase === 'held') return this.tow.bends ? 'It bends. Get ready to push the other way.' : ''; if (l.stage === 0 && l.eaten < 6) return this.target(4 + l.length * 0.4) && rake.loose.length ? `Now! ${f}` : rake.near(this.mouth, 6 + l.length * 0.2) ? `Hold ${f} to rake through the threads.` : 'Small swimmers hide in the green threads. Walk up to a tuft.';
    if (l.stage > 0 && l.stage < 4 && b.crouch > 0.6) { const t = this.target(this.range); return t ? `Now! ${f}` : 'Lie still. They will come past.'; } if (l.stage === 1 && l.food < 6) return `Climb on to a rock, hold ${e} at its edge, and wait for a swarm.`; return '';
  }
  private show(dt: number, playing: boolean, tuck: boolean): void {
    const { life, body: b, breath, rake, tow: T, sea: { hud } } = this, held = T?.phase === 'held', label = $('energy').firstChild!, text = held && !breath.under ? 'Grip' : rake.clog > 0.02 && !breath.under ? 'Threads' : 'Breath', value = held && !breath.under ? T!.grip : text === 'Threads' ? 1 - rake.clog : breath.left; if (label.nodeValue !== text) label.nodeValue = text;
    hud.text('stage', `${life.now.name}, ${life.length.toFixed(0)} cm`); hud.bar('growth', life.adult ? life.goal : life.stage === 3 ? T?.progress ?? 0 : clamp(life.food / life.now.food)); hud.flag('growbar', 'ready', life.ready && life.stage < 3); hud.flag('energy', 'show', playing && (held || value < 0.98 || breath.under)); hud.flag('energy', 'low', value < 0.34); hud.bar('fuel', value); hud.flag('moult', 'show', playing && life.alive);
    hud.text('state', breath.out > 0 ? 'No breath left!' : held && T!.grip < 0.4 ? 'It is slipping!' : held ? 'Hold on' : life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : life.soft > 0.02 ? 'Your skin is soft' : tuck ? 'Hidden' : life.adult ? life.task : life.stage === 3 ? (T?.phase === 'spent' ? 'Carry it up' : 'Catch the lord of the dark') : life.ready ? 'Ready to shed' : `Food ${life.food} of ${life.now.food}`); hud.flag('state', 'bad', breath.out > 0 || (life.wound > 0 && !tuck) || (held && T!.grip < 0.4)); hud.flag('state', 'good', tuck); hud.bar('stamina', b.stamina); hud.flag('effort', 'show', b.stamina < 0.98); if (!playing) return;
    hud.tip(this.advice() || (hud.danger > 0.3 || held ? '' : this.lesson.update(dt, life.stage, false))); hud.update(dt);
  }
}
const want0 = (i: { x: number; z: number; swim: boolean; dig: boolean }) => ({ x: i.x, z: i.z, up: (i.swim ? 1 : 0) - (i.dig ? 1 : 0) });
