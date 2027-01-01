import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { shaleFlock } from '../creature/cleveland.ts';
import type { Flock } from '../creature/kit.ts';
import type { Fins } from '../creature/swimmer.ts';
import type { Body } from '../world/apart.ts';
import { swimmer } from '../world/bodies.ts';
import type { Big, HunterId, ShaleCompany } from '../world/cleveland.ts';
import { key, touch, type Sea, type Spot } from './chapter.ts';
import { BALL, Breacher, CLADO_STAGES, Crowd, FLEET, Herding, Runners, Tail } from './fleet.ts';
import type { Saved } from './life.ts';
import { mode } from './mode.ts';
import { GUESS, named, ShaleLife } from './shale-life.ts';
import { gap, LID, SEA, type Loner, type School } from './shale-sea.ts';

/** Speeds in units (ten centimetres) a second at full size. Its slender body, its tail like a new moon and the keels beside it are those of fast swimmers of today; the numbers are our guess. */
const FINS: Fins = { cruise: 60, dash: 142, turn: 2.7, climb: 46, keel: 3, ceiling: 1e5, dashTime: 3, rest: 4, bulk: { front: 8, back: 7.5, wide: 1.7, tall: 1.6 } };
const START = { x: 0, y: -18, z: 0 }, HIGH = 26;
/** How many fish one pass takes at most, by size. */ const PASS = [1, 1, 3, 3, 0], OPEN = 0.95;

/** One life as Cladoselache, quick and hunted. Small, it darts down into the dead water after swarms; half grown, it runs fish down and takes them by the tail; nearly grown, it packs a school by circling it; and at last it feeds on a great ball while giants burst up through it. */
export class CladoselacheLife extends ShaleLife {
  readonly id = 'cladoselache'; readonly buttons = { swim: 'Rise', dig: 'Dive', action: 'Bite', dash: 'Dash' }; readonly keys = 'Space rise, E dive, Shift dash, F bite'; readonly runners = new Runners(4); readonly tail = new Tail(); readonly herding = new Herding(); readonly ball: Crowd; private drift = 0; private shrink: Array<{ x: number; y: number; z: number; r: number }> = []; readonly giants = [new Breacher(33), new Breacher(30)];
  private body: Flock; private prey: Flock; private crowd: Flock; private jaw = 0; private rest = 0; private open = -1; private got = 0; private misses = 0; private herd: School | null = null; private pals: Array<{ t: Loner; a: number; wait: number; run: number }> = []; private rest0 = { x: 0, y: 0, z: 0, yaw: 0 };
  constructor(sea: Sea<ShaleCompany>, saved: Partial<Saved> | null) { super(sea, saved, CLADO_STAGES, FINS, FLEET); this.body = shaleFlock('cladoselache', 1, 2.2); this.body.room = 0.25; this.body.exact.add(0); this.prey = shaleFlock('kentuckia', this.runners.list.length, 1.2); this.prey.room = 0.3; this.ball = new Crowd(this.sea.community.low ? 360 : 1300); this.crowd = shaleFlock('kentuckia', this.ball.list.length, this.sea.community.low ? 0.25 : 0.4); this.crowd.room = 0.3; this.root.add(this.body.mesh, this.prey.mesh, this.crowd.mesh); this.begin(true); }
  private get hunters(): Big[] { const H = this.sea.community.hunters; return [H[2], H[3]]; }
  *outlines(): Generator<Body> { if (this.life.alive) yield swimmer(this.player, { player: true }); }

  begin(first = false): void {
    const { life, player: q, sea } = this, C = sea.community; this.part(); life.restart(); this.breath.left = 1; this.breath.lasts = [12, 11, 11, 11, 11][life.stage]; this.finish = this.open = -1; this.jaw = this.rest = this.misses = this.got = 0; this.tail.update(0, q.position, 0, null); this.herding.reset(); this.herd = null; this.knock.set(0, 0, 0); q.size = life.now.length / FLEET; const p = q.position, x = first ? START.x : clamp(p.x, -SEA * 0.7, SEA * 0.7), z = first ? START.z : clamp(p.z, -SEA * 0.7, SEA * 0.7); sea.terrain.follow(x, z); q.place(x, z, 0, 10); p.y = life.stage ? 16 : START.y; C.quarry = C.me = null; C.peace.clear(); C.led = null; C.begin(p); C.gather(x, z, this.roam.near, this.roam.far); this.runners.gather(p, this.roam.far); C.truce = first ? 34 : 14; if (life.stage === BALL) this.meet(); this.face(this.forage() ?? { x, z: z + 100 }); this.closeCard();
  }
  override leave(): void { super.leave(); this.part(); }
  /** Gives back the animals that the last chapter steers. */
  private part(): void { const C = this.sea.community; for (const s of C.schools.list) { s.held = false; s.swell = 1; s.pack = 0; } for (const o of this.pals) { o.t.led = false; o.t.length = 7; } this.pals = []; for (const h of this.hunters) if (h.led) { h.led = false; C.bring(h, 420); } }
  protected letGo(): void { this.open = -1; }

  // ---- The great ball --------------------------------------------------------------------------------------------------------------------------------
  /** A ball of hundreds of fish, with others of its kind round them, and two giants below. */
  private meet(far = 95): void {
    const C = this.sea.community, p = this.player.position, a = Math.random() * 6.283, B = this.ball; let x = p.x + Math.sin(a) * far, z = p.z + Math.cos(a) * far; const k = Math.hypot(x, z) / (SEA * 0.75); if (k > 1) { x /= k; z /= k; } this.drift = a + 1.3; B.place(x, HIGH, z); B.update(0.01, []);
    this.pals = C.loners.list.filter((t) => t.id === 'cladoselache').slice(0, 4).map((t, i) => { t.led = true; t.held = false; t.gone = 0; t.hurt = 0; t.mood = 'cruise'; t.length = 14.5 + i; const w = (i / 4) * 6.283; Object.assign(t, { x: B.x + Math.cos(w) * 44, y: B.y, z: B.z + Math.sin(w) * 44, speed: 30 }); return { t, a: w, wait: 3 + i * 2.1, run: -1 }; }); this.hunters.forEach((h, i) => { C.drop(h); h.led = true; this.giants[i].reset(B, i ? 1e6 : 6); });
  }
  private feast(dt: number, able: boolean): void {
    const { sea, life, player: q } = this, C = sea.community, { hud, sound, journal } = sea, p = q.position, B = this.ball; if (!sea.controls.enabled) return; this.drift += 0.05 * dt; B.x += Math.sin(this.drift) * 3.5 * dt; B.z += Math.cos(this.drift) * 3.5 * dt; if (Math.hypot(B.x, B.z) > SEA * 0.8) this.drift = Math.atan2(-B.x, -B.z); B.y = HIGH + 5 * Math.sin(this.clock * 0.21); this.shrink = [{ x: p.x, y: p.y, z: p.z, r: 7.5 }, ...this.pals.filter((o) => o.t.gone <= 0).map((o) => ({ x: o.t.x, y: o.t.y, z: o.t.z, r: 7 })), ...this.giants.filter((g) => g.mood === 'up').map((g) => ({ x: g.x, y: g.y, z: g.z, r: 17 }))]; B.update(dt, this.shrink);
    // The others of its kind go round and dash through in turn.
    for (const o of this.pals) { const t = o.t; if (t.gone > 0) { if (t.gone < 2) { t.gone = 0; Object.assign(t, { x: B.x + 120, y: B.y, z: B.z }); } t.gone -= dt; continue; } o.a += dt * 0.55; o.wait -= dt; if (o.run < 0 && o.wait < 0 && !this.giants.some((g) => g.mood === 'rising')) { o.run = 1.5; o.wait = 6 + Math.random() * 5; t.way = Math.atan2(B.x - t.x, B.z - t.z); } let way: number, v: number, y = B.y; if (o.run > 0) { o.run -= dt; way = t.way; v = 84; const d = gap(t, B); if (d < 12 && Math.random() < dt * 2.4) { const f = B.nearest(t, 9); if (f) { f.gone = true; C.scales(f, 4, 0.2); } } if (o.run <= 0) { o.run = -1; o.a = Math.atan2(t.z - B.z, t.x - B.x); } } else { const r = 40 + 5 * Math.sin(this.clock * 0.4 + o.a), gx = B.x + Math.cos(o.a) * r, gz = B.z + Math.sin(o.a) * r; way = Math.atan2(gx - t.x, gz - t.z); v = clamp(20 + gap(t, { x: gx, y: t.y, z: gz }), 24, 52); y += 14 * Math.sin(o.a * 1.3 + t.seed); } const off = wrapAngle(way - t.yaw); t.turn = damp(t.turn, clamp(off * 3, -2.2, 2.2), 4, dt); t.yaw = wrapAngle(t.yaw + t.turn * dt); t.speed = damp(t.speed, v, 2.6, dt); t.vy = damp(t.vy, clamp((y - t.y) * 1.2, -18, 18), 3, dt); t.x += Math.sin(t.yaw) * t.speed * dt; t.z += Math.cos(t.yaw) * t.speed * dt; t.y += t.vy * dt; t.pitch = Math.atan2(t.vy, Math.max(20, t.speed)); t.phase += dt * (1.3 + t.speed * 0.14); }
    // The giants. Who was hunted from below all its life is hunted from below once more.
    this.giants.forEach((g, i) => {
      const h = this.hunters[i], near = Math.hypot(p.x - B.x, p.z - B.z) < 60 ? 0.6 : 0, news = g.update(dt, { x: lerp(B.x, p.x, near), y: B.y, z: lerp(B.z, p.z, near) }, mode.warn); if (i && g.left > 1e5 && life.food >= 9) g.left = 2; Object.assign(h.mind, { x: g.x, y: g.y, z: g.z, yaw: g.yaw, pitch: g.pitch, phase: g.phase, speed: g.speed, jaw: g.jaw, turn: g.turn, act: 'cruise' }); Object.assign(h.local, { x: g.x, y: g.y, z: g.z }); const inside = Math.hypot(p.x - g.line.x, p.z - g.line.z) < 26;
      if (news === 'shadow' && able) { sound.cue('danger'); if (inside || this.once('shadow')) hud.tip(inside ? 'A shadow right below you. Get out to the side!' : 'A shadow comes up under the ball. Keep out to the side until it has burst through.', 2.6); }
      if (news === 'bursts') sound.step(2, 0.5); if (g.mood === 'up' && gap(g, B) < 48) { if (Math.random() < dt * 32) { const f = B.nearest(g, 19); if (f) { f.gone = true; C.scales(f, 7, 0.24); } } if (Math.random() < dt * 20) C.churn(g, 2, 10); for (const o of this.pals) if (o.t.gone <= 0 && g.hits(o.t, o.t.length) && Math.random() < dt * 5) { C.bleed(o.t, 12, 6); o.t.gone = 14; journal.learn(h.id, 1); journal.learn(h.id, 2); } if (this.hitting(g) && able) this.struck(h.id, g); }
    });
    if (life.food < life.now.food && B.full < 0.2 && able) { this.meet(230); hud.tip('Little is left of this ball. They are driving another one together not far away. What you have eaten still counts.', 5); }
  }
  private hitting(g: Breacher): boolean { return g.hits(this.player.position, this.life.length); }

  // ---- What it is after ----------------------------------------------------------------------------------------------------------------------------
  override forage(): Spot | null {
    const { life, sea, player: q } = this, C = sea.community, p = q.position; if (life.adult) return null;
    if (life.stage === 0) { const near = C.swarms.nearest(p, 30); if (near) { this.goal = 'Swarm'; return near; } const s = C.swarms.list.slice().sort((a, b) => this.far(a) - this.far(b))[0]; this.goal = 'Swarm'; return s ?? null; }
    if (life.stage === 1) { const t = this.tail.on ?? this.runners.nearest(p); this.goal = this.tail.level > 0.97 ? 'Bite now' : 'Lone fish'; return t; }
    if (life.stage === 2) { const s = this.herd; this.goal = !s ? 'School' : s.pack > 0.7 ? 'Dash through' : 'Circle round it'; return s ?? this.pick(); }
    const B = this.ball; this.goal = 'The great ball'; return this.far(B) > 20 ? B : B.nearest(p, 40);
  }
  private pick(): School | null { return this.sea.community.schools.list.filter((s) => Math.hypot(s.x, s.z) < SEA * 0.95).sort((a, b) => this.far(a) - this.far(b))[0] ?? null; }
  protected override refuge() { const g = this.giants.find((o) => o.mood === 'rising'), p = this.player.position; if (this.life.stage === BALL && g && this.life.alive && Math.hypot(p.x - g.line.x, p.z - g.line.z) < 24) return { way: Math.atan2(p.x - g.line.x, p.z - g.line.z), label: 'Out of the ball', plain: true }; return super.refuge(); }

  update(dt: number): void {
    const { life, player: q, sea } = this, { controls, community: C } = sea, p = q.position, playing = controls.enabled, able = playing && life.alive, L = life.length; if (playing) life.update(dt); this.clock += dt; q.size = L / FLEET; this.rest = Math.max(0, this.rest - dt); if (this.laid >= 0) { this.look(dt, 0.2); return; } q.pace = life.stage === 0 ? 1.16 : 1;
    if (life.alive) { this.swim(dt, playing); if (able && (q.dashing || life.stage < 2)) this.helped(dt); } else p.y = Math.max(p.y - dt * 7, sea.terrain.height(p.x, p.z) + L * 0.1);
    const shade = L < 10 ? C.logs.shade(p) : { cover: 0 }; this.shelter = Math.max(0, shade.cover - L * 0.1); C.quarry = { x: p.x, y: p.y, z: p.z, length: L, cover: this.shelter, dark: this.dark, open: able && !sea.calm && life.grace <= 0 && life.stage < BALL }; C.me = life.alive && life.stage < 2 ? { x: p.x, y: p.y, z: p.z, length: L, speed: q.speed } : null; C.schools.eager = false;
    this.runners.update(dt, p, life.alive && life.stage < 3 ? { x: p.x, y: p.y, z: p.z, length: L } : null, this.roam.far * 0.8, C.lid); if (able && life.stage === 1) { const on = this.tail.on, t = on && on.gone <= 0 && gap(on, p) < 75 ? on : this.runners.nearest(p); this.tail.update(dt, this.mouth, q.yaw, t && gap(t, p) < 70 ? t : null); if (this.tail.level >= 1 && this.once('ontail')) sea.hud.tip(`You are right on its tail. Bite with ${key('F', this.buttons.action)}!`, 3); } if (able && life.stage === 2) this.circle(dt); if (life.stage === BALL) this.feast(dt, able);
    if (able) { this.breathe(dt); this.bite(dt); if (life.grow()) this.bigger(); } this.haven = able ? this.refuge() : null; this.listen(able); if (playing) this.look(dt, life.stage === 0 ? 0.3 : 0.14); this.draw(dt); this.show(dt, playing);
    if (this.finish > 0 && (this.finish -= dt) <= 0 && life.alive) this.grown(`<p>You fed until you could eat no more, and no jaws from below were fast enough for you.</p><p>Fish were found in the stomachs of <i>Cladoselache</i>, swallowed tail first. That it drove schools together with others of its kind, and that armored giants burst up through them, is our guess. Large hunters of today feed like that.</p>${GUESS}`, 'Keep swimming');
  }
  /** Small corrections towards what it is after, so that a late key does not spoil a dash. */
  private helped(dt: number): void { const { life, player: q } = this, C = this.sea.community, m = this.mouth; if (life.stage === 0) this.homing(C.swarms.nearest(m, 14), 14, 15, dt); else if (life.stage === 1) { const t = this.tail.on ?? this.runners.nearest(m); if (t && t.gone <= 0) { this.levelling(t, 60, 26, dt); if (gap(t, m) > 5) this.homing(t, 24, 11, dt); } } else if (life.stage === 2 && this.herd) { const h = this.herd; if (this.herding.on) q.position.y += clamp((h.y - q.position.y) * 0.7, -7, 7) * dt; if (h.pack > 0.7) { this.levelling(h, 90, 34, dt); if (q.speed > 62 && gap(h, m) > 4) this.homing(h, 50, 26, dt); } } else if (life.stage === BALL) { this.levelling(this.ball, 90, 26, dt); if (gap(this.ball, m) > 9) this.homing(this.ball, 50, 16, dt); } }

  /** Going round and round a school packs it. */
  private circle(dt: number): void {
    const { sea, player: q } = this, C = sea.community, p = q.position; let s = this.herd; if (s && (this.far(s) > 130 || s.list.filter((f) => f.gone <= 0).length < 7)) { s.held = false; s.swell = 1; this.herd = s = null; this.herding.reset(); } if (!s) { const t = this.pick(); if (t && this.far(t) < 64) { this.herd = s = t; this.herding.reset(); } else return; }
    s.held = true; const was = s.pack; s.pack = clamp(s.pack + this.herding.update(dt, s, p)); s.swell = 1.5; if (was < 0.97 && s.pack >= 0.97) { sea.sound.cue('find'); sea.hud.tip(`They are packed tight. Turn in, ${key('Shift', this.buttons.dash)} straight through, and bite with ${key('F', this.buttons.action)} among them!`, 4); }
    // Whoever comes in before they are packed scatters them.
    if (gap(s, p) < 9 && s.pack < 0.5) { s.held = false; C.schools.scare(s, p); s.pack = 0; s.swell = 1; this.herd = null; if (++this.misses < 4) sea.hud.tip('They scatter, as they were not packed yet. Keep circling round them, without swimming in.', 4); }
  }
  /** F opens the jaws for a moment. What is in front of them then is eaten. */
  private bite(dt: number): void {
    const { sea, life, player: q } = this, C = sea.community, { hud, sound, journal } = sea, down = sea.controls.holding('KeyF', 'moult'), hit = down && !this.pressed, m = this.mouth, L = life.length; this.pressed = down; if (hit && this.rest <= 0 && this.open < 0 && !life.adult) { this.open = 0; this.got = 0; sound.step(1.5, 1.4); }
    if (this.open < 0) return; this.open += dt; const much = PASS[life.stage], over = this.open > (life.stage < 2 ? 0.28 : OPEN);
    if (life.stage === 0) { const f = this.got < much ? C.swarms.nearest(m, L * 0.3 + 1.6) : null; if (f) { this.got++; C.swarms.take(f); C.scales(f, 5, 0.12); journal.learn('concavicaris', 1); if (life.eaten > 5) journal.learn('concavicaris', 2); this.ate(1); if (this.once('mite')) hud.tip('Caught one! They drop into the dead water. Follow them down on one breath, take a few, and come back up.', 6); } }
    else if (life.stage === 1) { const t = this.tail.on; if (t && this.got < much && gap(t, m) < L * 0.35 + 5) { if (this.tail.level > 0.97) { this.got++; this.runners.take(t); this.tail.update(0, m, 0, null); C.scales(t, 10, 0.2); journal.learn('kentuckia', 1); if (life.food > 2) journal.learn('kentuckia', 2); this.ate(1); if (this.once('bytail')) hud.tip('Swallowed tail first. That is how fish were found inside your kind.', 4.5); } else if (this.open > 0.2) { t.dodge = 0; this.tail.level *= 0.5; if (++this.misses < 4) hud.tip('It slipped away. Stay right behind it until the bar is full, and then bite.', 3.5); this.got++; } } }
    else if (life.stage === 2) { const s = this.herd; if (s && s.pack > 0.45 && this.got < much) { const f = C.schools.nearest(m, 6.5 + Math.min(4, this.misses)); if (f && f.school === s && q.speed > 55) { this.got++; C.schools.take(f); C.scales(f, 7, 0.2); this.ate(1); if (this.got === 1) C.schools.burst(m, 9); } } }
    else if (life.stage === BALL) { if (this.got < much && q.speed > 60) { const f = this.ball.nearest(m, this.ball.shy > 0 ? 3 : 7.6); if (f) { this.got++; f.gone = true; C.scales(f, 7, 0.22); this.ate(1); } } }
    if (!over) return; const s = this.herd; if (life.stage === 2 && s && s.pack > 0.45 && gap(s, q.position) < 30) { s.pack = this.got ? 0.38 : Math.max(0.5, s.pack - 0.1); if (this.got && this.once('pass')) hud.tip('Well done. Circle them again before they drift apart.', 3.5); } if (!this.got && life.stage >= 2 && ++this.misses % 3 === 0) hud.tip(`Be fast: ${key('Shift', this.buttons.dash)} first, and ${key('F', this.buttons.action)} only when you are among them.`, 4); if (life.stage === BALL && this.got) { this.ball.shy = 3.6; if (this.once('shy')) hud.tip('They have spread out. Turn round, and come again when they have closed up.', 3.5); } this.open = -1; this.rest = life.stage === BALL ? 0.9 : life.stage === 2 ? 0.7 : 0.34;
  }
  private bigger(): void {
    const { life, sea } = this, { hud } = sea; sea.sound.cue('find'); life.grace = Math.max(life.grace, 7); this.misses = 0; this.open = -1; this.breath.lasts = 11; if (this.herd) { this.herd.held = false; this.herd.swell = 1; this.herd = null; } hud.toast(life.adult ? '<b>Well fed</b> No giant caught you.' : `<b>${life.now.name}</b> You are now ${life.now.length < 9.5 ? `${Math.round(life.now.length * 10)} cm` : `${(life.now.length / 10).toFixed(1)} m`} long.`, 5); this.onSave();
    if (life.stage === 1) this.after(() => hud.tip('You are fast enough for real fish now. Pick one that swims alone, and stay on its tail through every turn.', 8), 2.5); if (life.stage === 2) this.after(() => hud.tip('A whole school feeds you better. Swim round and round it: that packs it into a ball. Then dash through.', 9), 2.5);
    if (life.stage === BALL) { this.meet(150); this.after(() => hud.tip('Others of your kind have driven a great ball of fish together. Dash through it and feed. But watch the dark below.', 9), 2.5); } if (life.adult && !this.done) { this.done = true; this.finish = 5; for (const g of this.giants) if (g.mood === 'deep') g.left = 1e6; }
  }
  protected override escape(who: HunterId): string { return this.life.length < 10 ? super.escape(who) : 'It is strong, but slow to turn. Dash past it to the side, and leave it behind.'; }
  protected caught(who: HunterId): string {
    return who === 'dunkleosteus' ? `<p>${this.life.stage === BALL ? 'It had waited in the dark below the ball, and came up through the middle of it.' : 'Against the black water below you, its dark back could not be seen.'}</p><p>No <i>Cladoselache</i> was ever found inside a <i>Dunkleosteus</i>. They lived in the same sea, and its jaws could cut through far more than a shark. The rest is our guess.</p>` : who === 'ctenacanthus' ? '<p>It came up from below, and you saw it too late.</p><p><i>Ctenacanthus</i> comes from this same shale. That it hunted <i>Cladoselache</i> is our guess.</p>' : '<p><i>Gorgonichthys</i>. The plates of its jaws end in sharp points, fit to hold something fast and slippery.</p><p>What it ate is not known. That it was you is our guess.</p>';
  }

  /** Dying, it turns over and sinks into the black mud, where even its skin is kept. */
  private glide = 0;
  override lie(share: number): void {
    const { player: q, life, sea } = this, L = life.length, p = q.position, o = this.rest0; if (share < 0) { if (this.laid >= 0) { this.laid = -1; this.begin(); } return; } if (this.laid < 0) { this.finish = -1; Object.assign(o, { x: p.x, y: Math.min(p.y, LID + 55), z: p.z, yaw: q.yaw }); sea.community.quarry = null; this.glide = sea.community.clear(o.x, o.z, o.yaw, 34, L * 0.6); } const step = clamp(share - Math.max(0, this.laid), 0, 0.05) * 12; this.laid = share;
    const limp = smooth(0.05, 0.4, share), go = this.glide * smooth(0, 0.6, share), x = o.x + Math.sin(o.yaw) * go, z = o.z + Math.cos(o.yaw) * go, ground = sea.terrain.height(x, z) + L * 0.06, y = lerp(o.y, ground, smooth(0.12, 0.88, share)); p.set(x, share < 0.1 ? lerp(p.y, y, 0.06) : y, z); q.yaw = o.yaw; q.phase += step * 7 * (1 - limp); this.body.set(0, p, L, o.yaw - 0.7 * limp, -0.3 * Math.sin(smooth(0.1, 0.9, share) * Math.PI), q.phase, 0.5 * (1 - limp) + 0.02, 0.05 + 0.15 * limp, -0.16 * limp, 1.5 * smooth(0.25, 0.8, share));
  }
  private draw(dt: number): void {
    const q = this.player, live = this.life.alive; this.jaw = damp(this.jaw, this.open >= 0 ? 1 : 0, 16, dt); const work = live ? 0.36 + 0.75 * clamp(q.speed / (FINS.cruise * Math.sqrt(q.size)), 0, 1.8) : 0.03; this.body.set(0, q.position, this.life.length, q.yaw, q.pitch, q.phase, work, live ? this.jaw : 0.3, clamp(q.turn * 0.16, -0.45, 0.45), (live ? 0 : 1.1) - clamp(q.turn * 0.2, -0.65, 0.65));
    this.runners.list.forEach((t, i) => { const lean = t.mood === 'run' && t.dodge < 0.4 ? t.side * 0.5 * (1 - t.dodge / 0.4) : 0; this.prey.set(i, t, t.gone > 0 || this.life.stage > 2 ? 0 : t.length, t.yaw, t.pitch, t.phase * 1.3, 0.55 + 0.6 * clamp(t.speed / 45), 0.05, clamp(t.turn * 0.09, -0.35, 0.35), -lean - clamp(t.turn * 0.14, -0.7, 0.7)); }); const B = this.ball, on = this.life.stage === BALL || this.finish > 0; this.crowd.mesh.visible = on; if (on) B.list.forEach((f, i) => this.crowd.set(i, f, f.gone ? 0 : f.length * 1.3, f.yaw, f.pitch, f.phase, 0.9, 0.05, clamp(f.turn * 0.06, -0.35, 0.35), -clamp(f.turn * 0.1, -0.7, 0.7)));
  }

  private advice(): string {
    const { life: l, sea } = this, C = sea.community; if (!l.alive || sea.hud.danger > 0.3 || l.adult) return ''; const F = key('F', this.buttons.action), dash = key('Shift', this.buttons.dash), up = key('Space', this.buttons.swim), down = key('E', this.buttons.dig);
    if (l.stage === 0 && l.food < 4) { if (this.clock < 6) return `${touch ? 'Push the stick' : 'Hold <b>W</b>'} to swim. ${up} takes you up, ${down} down.`; const s = C.swarms.nearest(this.mouth, 26); if (!s) return 'A swarm hangs just above the black water. Follow the arrow.'; return this.far(s) < 9 ? `Snap at them with ${F}.` : `They drop into the dark when you come. ${dash} after them.`; }
    if (l.stage === 1 && l.food < 3) { const t = this.tail.on; if (!t || t.mood === 'cruise') return 'Chase a fish that swims alone.'; return this.tail.level > 0.97 ? `Now bite with ${F}!` : t.dodge < 0.5 ? 'It leans: it is about to turn that way.' : 'Stay straight behind it, until the bar is full.'; }
    if (l.stage === 2 && l.food < 6) { const s = this.herd; if (!s) return ''; return s.pack > 0.8 ? `Dash through with ${dash}, and bite with ${F} among them.` : this.herding.on ? 'Good. Keep going round them.' : 'Swim round the school, without going in.'; }
    if (l.stage === BALL && l.food < 4) return this.giants.some((g) => g.mood === 'rising') ? '' : `${dash} through the ball, and ${F} when you are among the fish.`; return '';
  }
  private show(dt: number, playing: boolean): void {
    const { life: l } = this, s = this.herd, second = l.stage === 1 ? { label: 'On its tail', level: this.tail.level } : l.stage === 2 ? { label: 'Packed', level: s?.pack ?? 0 } : l.stage === BALL ? { label: 'The ball', level: this.ball.full } : null, rising = l.stage === BALL && this.giants.some((g) => g.mood === 'rising'), hid = this.shelter > 0;
    this.bars(dt, playing, clamp(l.food / (l.now.food || 1)), second, rising ? 'Something is coming up from below' : hid ? 'Hidden in the hanging garden' : l.stage === 2 && this.herding.on ? 'Driving the school together' : 'In open water', hid || (l.stage === 2 && this.herding.on), rising, this.advice()); void named;
  }
}
