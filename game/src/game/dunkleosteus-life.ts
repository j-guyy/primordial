import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { shaleFlock } from '../creature/cleveland.ts';
import type { Flock } from '../creature/kit.ts';
import type { Fins } from '../creature/swimmer.ts';
import type { Body } from '../world/apart.ts';
import { swimmer } from '../world/bodies.ts';
import type { Big, HunterId, ShaleCompany } from '../world/cleveland.ts';
import { key, touch, type Sea, type Spot } from './chapter.ts';
import type { Saved } from './life.ts';
import { mode } from './mode.ts';
import { GUESS, named, ShaleLife } from './shale-life.ts';
import { DUNK_STAGES, FULL, gap, GREAT, LID, SEA, type Loner } from './shale-sea.ts';
import { BITES, Giant, Grip, WHOLE } from './titan.ts';

/** Speeds in units (ten centimetres) a second at full size. How fast it swam is our guess; its broad, high tail suits a strong swimmer. */
const FINS: Fins = { cruise: 56, dash: 120, turn: 2.1, climb: 44, keel: 5, ceiling: 1e5, dashTime: 2.4, rest: 5, bulk: { front: 14, back: 13, wide: 3.8, tall: 4.4 } };
/** The jaws of a ram: how long they take to open, how long they stay wide, and how fast it has to come in. */
const OPENS = 0.16, WIDE = 0.62, HARD = 66;
const START = { x: 0, y: 14, z: 0 };

/** One life as Dunkleosteus. Small, it strikes up out of the dusk at schools; half grown, it creeps up behind sharks; nearly grown, it breaks armour at full speed; and at last it brings down a giant, and has to eat before that sinks out of reach. */
export class DunkleosteusLife extends ShaleLife {
  readonly id = 'dunkleosteus'; readonly buttons = { swim: 'Rise', dig: 'Dive', action: 'Bite', dash: 'Dash' }; readonly keys = 'Space rise, E dive, Shift dash, F bite'; readonly giant = new Giant(40); readonly grip = new Grip();
  private small: Flock; private large: Flock; private jaw = 0; private rest = 0; private miss = 0; private dry = 0; /** Seconds since the jaws were opened for a ram, or below 0. */ private ram = -1; private hold = { x: 0, y: 0, z: 0, t: 0.6 }; private sway = 0; private shy = 0; private bitten = false; private rest0 = { x: 0, y: 0, z: 0, yaw: 0 };
  constructor(sea: Sea<ShaleCompany>, saved: Partial<Saved> | null) { super(sea, saved, DUNK_STAGES, FINS, FULL); this.small = shaleFlock('dunkyoung', 1, 2); this.large = shaleFlock('dunkleosteus', 1, 2.2); for (const f of [this.small, this.large]) { f.room = 0.25; f.exact.add(0); this.root.add(f.mesh); } this.begin(true); }
  private get thieves(): Big[] { return this.sea.community.hunters.filter((h) => h.id === 'ctenacanthus'); }
  override get clasped() { return this.grip.on ? [this.giant] : []; }
  *outlines(): Generator<Body> { if (this.life.alive) yield swimmer(this.player, { player: true, touches: this.life.stage === GREAT ? [this.giant] : undefined }); }

  begin(first = false): void {
    const { life, player: q, sea } = this, C = sea.community; life.restart(); this.breath.left = 1; this.breath.lasts = [11, 12, 13, 16, 16][life.stage]; this.finish = this.ram = -1; this.jaw = this.rest = this.miss = this.dry = 0; this.letGo(); this.knock.set(0, 0, 0); q.size = life.now.length / FULL; const p = q.position, x = first ? START.x : clamp(p.x, -SEA * 0.7, SEA * 0.7), z = first ? START.z : clamp(p.z, -SEA * 0.7, SEA * 0.7); sea.terrain.follow(x, z); q.place(x, z, 0, 10); p.y = START.y; C.quarry = C.me = null; C.peace.clear(); this.mark = null; C.begin(p);
    C.led = life.stage === GREAT ? C.giants[0] : null; C.gather(x, z, this.roam.near, this.roam.far); C.truce = first ? 34 : 14; if (life.stage === GREAT) this.meet(); this.face(this.forage() ?? { x, z: z + 100 }); this.closeCard();
  }
  /** The giant of the last chapter takes the place of one of those that cruise here anyway. */
  private meet(far = 150): void { const C = this.sea.community, p = this.player.position, a = Math.random() * 6.283, g = C.giants[0]; let x = p.x + Math.sin(a) * far, z = p.z + Math.cos(a) * far; const k = Math.hypot(x, z) / (SEA * 0.8); if (k > 1) { x /= k; z /= k; } C.led = g; g.place(x, -14, z, a + 1.7); g.aim(p, 200); for (const h of this.thieves) { h.led = false; C.leave(h, 5); } }
  /** The giant that is hunted now. */ get prey(): Giant { return this.sea.community.giants[0]; }
  /** Right under a school: the view tips up towards it. */ private get rising(): boolean { const p = this.player.position; return this.life.stage === 0 && this.sea.community.schools.list.some((s) => s.fear <= 0 && Math.hypot(s.x - p.x, s.z - p.z) < 24 && s.y > p.y + 7); }
  protected letGo(): void { this.grip.free(); }
  /** The shark that is stalked, kept until it is lost. */ private mark: Loner | null = null;
  private after2(t: Loner): Spot { const b = 34; return { x: t.x - Math.sin(t.yaw) * b, y: t.y, z: t.z - Math.cos(t.yaw) * b }; }
  /** What its jaws are after right now, if that is close. */ private get quarry(): Spot | null { const s = this.life.stage, C = this.sea.community, m = this.mouth; return s === 0 ? C.schools.nearest(m, 18) : s === 1 ? C.loners.nearest(m, 95, (t) => t.id === 'cladoselache') : s === 2 ? C.loners.nearest(m, 95, (t) => t.id === 'gymnotrachelus') : s === GREAT && !this.prey.dead ? this.prey.along(0.62) : null; }
  /** How far off its tail the player is, in radians: 0 is straight behind. */ private behind(t: Loner): number { const p = this.player.position; return Math.abs(wrapAngle(Math.atan2(p.x - t.x, p.z - t.z) - t.yaw - Math.PI)); }
  override forage(): Spot | null {
    const { life, sea, player: q } = this, C = sea.community, p = q.position; if (life.adult) return null;
    if (life.stage === 0) {
      // First under a school, out of its sight, and then up at whichever fish is nearest.
      const s = C.schools.list.filter((o) => Math.hypot(o.x, o.z) < SEA * 0.95).sort((a, b) => this.far(a) + a.fear * 40 - this.far(b) - b.fear * 40)[0]; if (!s) return null; const flat = Math.hypot(s.x - p.x, s.z - p.z), under = s.y - p.y; if (flat < 20 && under > 8) { this.goal = 'Small fish'; return C.schools.nearest(p, 60) ?? s; } if (this.far(s) < 24) { this.goal = 'Small fish'; return C.schools.nearest(p, 40) ?? s; } this.goal = 'Under the school'; return { x: s.x, y: Math.max(LID + 8, s.y - 24), z: s.z };
    }
    if (life.stage === 1) {
      const fit = (o: Loner) => o.id === 'cladoselache' && o.gone <= 0 && !o.held && Math.hypot(o.x, o.z) < SEA * 0.95; let t = this.mark; if (!t || !fit(t) || this.far(t) > 190) t = C.loners.nearest(p, 1e4, fit); const near = C.loners.nearest(p, 45, (o) => fit(o) && (o.mood === 'limp' || o.mood === 'tired')); if (near && t?.mood !== 'limp') t = near; this.mark = t; if (!t) return null;
      if (t.mood === 'limp') { this.goal = 'Crippled shark'; return t; } if (t.mood === 'tired' || t.mood === 'dart') { this.goal = 'Tired shark'; return t; } if (this.behind(t) < 0.62 && this.far(t) < 75) { this.goal = 'Small shark'; return t; } this.goal = 'Behind its tail'; return this.after2(t);
    }
    if (life.stage === 2) { const t = C.loners.nearest(p, 1e4, (o) => o.id === 'gymnotrachelus' && Math.hypot(o.x, o.z) < SEA * 0.95); this.goal = 'Armored fish'; return t; }
    const g = this.prey; if (this.grip.on) return null; this.goal = g.dead ? 'Your catch' : 'Behind its armor'; return g.dead ? g : g.along(0.62);
  }

  update(dt: number): void {
    const { life, player: q, sea } = this, { controls, community: C } = sea, p = q.position, playing = controls.enabled, able = playing && life.alive, L = life.length; if (playing) life.update(dt); this.clock += dt; q.size = L / FULL; this.rest = Math.max(0, this.rest - dt); this.shy = Math.max(0, this.shy - dt); if (this.laid >= 0) { this.look(dt, 0.2); return; }
    // Open jaws are a brake: whoever opens them too early comes in too slowly.
    if (this.ram >= 0) { this.ram += dt; if (this.ram > OPENS + WIDE * (1 + 2 * this.kind)) { this.ram = -1; this.rest = 0.55; if (life.stage === 2) this.missed(); else if (life.stage === GREAT && this.prey.touch(this.mouth).d < 40) this.miss++; } } const drag = this.ram > OPENS + 0.14 ? 0.62 : 1; q.pace = damp(q.pace, (life.stage === 0 ? 1.25 : life.stage === 1 ? 1.06 : 1) * drag, drag < 1 ? 5 : 3, dt);
    if (life.alive) { if (this.grip.on) this.held(dt, able); else { this.swim(dt, playing); if (able && q.dashing) { if (life.stage) this.levelling(this.quarry, 95, 34, dt); this.homing(this.quarry, [18, 24, 44, 60, 0][life.stage], [15, 18, 32, 40, 0][life.stage] / mode.sight, dt); } } } else { p.y = Math.max(p.y - dt * 9, sea.terrain.height(p.x, p.z) + L * 0.12); }
    const shade = L < 17 ? C.logs.shade(p) : { cover: 0 }; this.shelter = Math.max(0, shade.cover - L * 0.1); C.quarry = { x: p.x, y: p.y, z: p.z, length: L, cover: this.shelter, dark: this.dark, open: able && !sea.calm && life.grace <= 0 && life.stage < GREAT }; C.me = life.alive ? { x: p.x, y: p.y, z: p.z, length: L, speed: q.speed } : null; C.schools.eager = life.stage === 0 && (this.miss > 1 || this.dry > 26); this.dry = able && !life.adult ? this.dry + dt : 0;
    if (life.stage === GREAT && life.alive) this.great(dt, able); if (able) { this.breathe(dt); this.bite(); if (life.grow()) this.bigger(); } this.haven = able ? this.refuge() : null; this.listen(able); if (playing) this.look(dt, this.rising ? -0.34 : life.stage === 0 ? 0.08 : 0.16); this.draw(dt); this.show(dt, playing);
    if (this.finish > 0 && (this.finish -= dt) <= 0 && life.alive) this.grown(`<p>You brought down an animal longer than yourself, and ate your fill before the dark took it. What is left of it sinks to where nothing can follow.</p><p>No meal was ever found inside a <i>Dunkleosteus</i>. Bites on other armored fish of this sea show that large hunters with jaws like these attacked big prey. That it hunted <i>Titanichthys</i>, and how, is our guess.</p>${GUESS}`, 'Keep swimming');
  }

  /** F shuts the jaws. What that does depends on its size: it snaps, it bites and bites again, or it opens them for a ram. */
  private bite(): void {
    const { sea, life, player: q } = this, C = sea.community, { hud, sound } = sea, down = sea.controls.holding('KeyF', 'moult'), hit = down && !this.pressed, m = this.mouth, L = life.length; this.pressed = down;
    if (life.stage === 2 || (life.stage === GREAT && !this.prey.dead)) { if (hit && this.rest <= 0 && this.ram < 0) { this.ram = 0; this.bitten = false; sound.step(1.1, 0.7); } if (this.ram >= 0) this.collide(); return; }
    if (life.stage === GREAT) { const g = this.prey, k = g.touch(m); if (!this.grip.on) { const thief = this.thieves.find((h) => gap(h.mind, m) < L * 0.42 + 9); if (hit && this.rest <= 0) { this.jaw = 1; this.rest = 0.5; if (thief && thief.led) { thief.mind.flee(q.position, 5); thief.led = false; C.leave(thief, 9); sound.step(1.8, 0.8); C.churn(thief.mind, 8, 10); if (this.once('thief off')) hud.tip('It lets go and flees. Back to your catch!', 3); return; } } if (down && k.d < L * 0.13 + 2.4 && this.shy <= 0) this.take(m, k.t); } else if (!down) { this.grip.free(); this.shy = 0.3; } return; }
    if (!hit || this.rest > 0) return; this.jaw = 1; this.rest = 0.3; if (life.adult) return; sound.step(1.5, 1.5);
    if (life.stage === 0) {
      const f = C.fishAt(m, L * 0.34 + (C.schools.eager ? 3 : 2)); if (f) { this.miss = 0; C.schools.take(f); C.schools.burst(m, 7); C.scales(f, 9, 0.16); sea.journal.learn('kentuckia', 1); if (life.eaten > 5) sea.journal.learn('kentuckia', 2); this.ate(1); if (this.once('fish')) hud.tip('Caught one! They see you now. Sink back into the dusk below them, and come again.', 5); } else if (C.fishAt(m, 14)) { C.schools.burst(m, 7); if (++this.miss > 1 && this.once('closer')) hud.tip(`Close in with ${key('Shift', this.buttons.dash)}, and bite when one is right before your mouth.`, 4.5); } return;
    }
    const t = C.loners.nearest(m, L * 0.22 + 4.5, (o) => o.id === 'cladoselache' || o.length < L * 0.6); if (!t) return; if (t.how.armour) { sound.cue('crack'); C.loners.startle(t, q.position); if (this.once('armor')) hud.tip('Your fangs slide off its armor. You are not heavy enough for that one yet.', 4.5); return; }
    C.bleed(t, 7, t.length * 0.35); if (t.hurt) { C.loners.take(t); C.scales(t, 8, 0.3); sea.journal.learn('cladoselache', 2); this.ate(1); if (this.once('shark')) hud.tip('Eaten. Blood draws others, so do not linger here.', 4); } else { C.loners.cripple(t); sound.cue('crack'); sea.journal.learn('cladoselache', 1); C.smell(t); if (this.once('cripple')) hud.tip('You have cut its tail. Now it can only circle. Bite once more, before somebody else does!', 5); }
  }
  /** After some failed charges the jaws stay open longer, reach farther and need less speed, so that nobody is stuck. */
  private get kind(): number { return Math.min(0.32, this.miss * 0.08); }
  /** The open jaws meet armour, or the giant. */
  private collide(): void {
    const { sea, life, player: q } = this, C = sea.community, { hud, sound } = sea, m = this.mouth, L = life.length, wide = this.ram > OPENS; if (this.bitten) return;
    if (life.stage === GREAT) { const g = this.prey, k = g.touch(m); if (!wide || k.d > L * 0.06 + 1.5 + this.kind * 9) return; const was = g.bitten(m, q.speed > HARD * (1 - this.kind), 4.5 + this.kind * 9); if (!was) return; this.miss = was === 'flesh' || was === 'down' ? 0 : this.miss + 1; this.bitten = true; this.ram = -1; this.jaw = 0.1; this.rest = 0.7; C.churn(m, 14, 9); const back = was === 'flesh' || was === 'down' ? 24 : 70; this.knock.set(-Math.sin(q.yaw), 0, -Math.cos(q.yaw)).multiplyScalar(back); q.speed *= 0.25; this.hit();
      if (was === 'armour') { sound.cue('crack'); hud.tip('That was its armor. Aim behind it, at the soft back half of the body.', 4); } else if (was === 'weak') { sound.step(1.6, 0.7); hud.tip(`Too slow to cut deep. Come from farther off, hold ${key('Shift', this.buttons.dash)}, and open your jaws just before you hit.`, 4.5); } else { sound.cue('crack'); C.bleed(m, 14, 9); hud.toast(was === 'down' ? '<b>It is going down</b> Seize it before the dark does.' : `<b>A deep bite</b> ${g.hits} of ${BITES}`, 3.5); if (was === 'down') { this.letThieves(); this.after(() => hud.tip(`Hold ${key('F', this.buttons.action)} to seize it, and throw yourself left and right to tear off a piece. ${key('Space', this.buttons.swim)} drags it back up.`, 8), 1.4); } else if (this.once('tail')) this.after(() => hud.tip('It flees, and tires after a while. Keep away from its tail: when it bends to one side, a blow is coming.', 6), 1.5); } return; }
    const t = C.loners.nearest(m, L * 0.18 + 5.5, (o) => o.id === 'gymnotrachelus'); if (!t) return; this.bitten = true; C.churn(m, 12, 7); sea.journal.learn('gymnotrachelus', 1);
    if (wide && q.speed > HARD * (0.9 - this.kind)) { this.ram = -1; this.jaw = 0.05; this.rest = 0.5; C.loners.take(t); C.bleed(t, 12, 5); C.scales(t, 18, 0.55); sound.cue('crack'); this.hit(); this.miss = 0; sea.journal.learn('gymnotrachelus', 2); this.ate(1); if (this.once('broken')) hud.tip('Your jaws went through its armor. Nothing else in this sea bites like that.', 4.5); return; }
    sound.step(1.9, 0.6); this.knock.set(-Math.sin(q.yaw), 0, -Math.cos(q.yaw)).multiplyScalar(36); C.loners.startle(t, q.position); this.ram = -1; this.rest = 0.6; this.miss++; hud.tip(wide ? `Too slow: its armor held. Dash with ${key('Shift', this.buttons.dash)} from farther off, and open your jaws only just before you hit.` : 'Your jaws were not open yet. Open them a moment earlier.', 4.5);
  }
  private missed(): void { const t = this.sea.community.loners.nearest(this.mouth, 40, (o) => o.id === 'gymnotrachelus'); if (t && ++this.miss > 1 && this.miss % 2 === 0) this.sea.hud.tip('You opened your jaws too early, and they slowed you down. Wait until you are nearly upon it.', 4); }

  // ---- The sinking giant ----------------------------------------------------------------------------------------------------------------------------
  private take(m: Spot, t: number): void { const g = this.prey, q = this.player; this.grip.on = true; this.grip.loose = this.grip.side = 0; this.hold.t = clamp(t, 0.36, 0.92); this.jaw = 0.5; void m; const a = g.along(this.hold.t); this.hold.x = q.position.x - a.x; this.hold.y = q.position.y - a.y; this.hold.z = q.position.z - a.z; this.sea.sound.step(1.5, 0.7); }
  /** Held fast by its own jaws, it moves with the body, and the body with it. */
  private held(dt: number, able: boolean): void {
    const { player: q, sea, life } = this, g = this.prey, G = this.grip, C = sea.community, p = q.position, i = sea.controls.read(), yaw = sea.controls.yaw, L = life.length, lean = able ? i.x * Math.cos(yaw) - i.z * Math.sin(yaw) : 0, ahead = able ? -i.x * Math.sin(yaw) - i.z * Math.cos(yaw) : 0;
    const a = g.along(this.hold.t), want = L * 0.45 + g.thick(this.hold.t) * 0.7, d = Math.hypot(this.hold.x, this.hold.z) || 1, H = this.hold; H.x = damp(H.x, (H.x / d) * want, 4, dt); H.z = damp(H.z, (H.z / d) * want, 4, dt); H.y = damp(H.y, L * 0.05, 3, dt); this.sway = damp(this.sway, G.swallow > 0 ? 0 : clamp(lean * 1.2, -1, 1), 7, dt); const face = Math.atan2(-H.x, -H.z), sx = Math.cos(face), sz = -Math.sin(face);
    p.set(a.x + H.x + sx * this.sway * 3, a.y + H.y, a.z + H.z + sz * this.sway * 3); q.yaw += wrapAngle(face + this.sway * 0.42 - q.yaw) * (1 - Math.exp(-9 * dt)); q.turn = damp(q.turn, this.sway * 2, 6, dt); q.pitch = damp(q.pitch, 0, 4, dt); q.speed = damp(q.speed, 20 + Math.abs(this.sway) * 26, 4, dt); q.velocity.set(0, g.vy, 0); q.phase += dt * (2.5 + Math.abs(this.sway) * 5 + (i.swim ? 4 : 0));
    if (Math.random() < dt * (4 + Math.abs(this.sway) * 9)) C.bleed({ x: this.mouth.x, y: this.mouth.y - 2.6, z: this.mouth.z }, 1, 5); if (Math.random() < dt * Math.abs(this.sway) * 6) C.scales(this.mouth, 1, 0.35);
    // Hauling costs strength, and while it hauls it can hardly tear.
    const haul = able && i.swim && q.stamina > 0.02; q.stamina = clamp(q.stamina + dt * (haul ? -0.17 : 0.16)); g.lift = haul ? 9.5 : 0; g.pull.x += (Math.sin(yaw) * -ahead * 5 - g.pull.x) * Math.min(1, dt); g.pull.z += (Math.cos(yaw) * -ahead * 5 - g.pull.z) * Math.min(1, dt); this.jaw = damp(this.jaw, 0.42, 6, dt);
    if (G.update(dt, lean * (haul ? 0.6 : 1)) && g.piece()) { const m = this.mouth; C.bleed(m, 9, 7); C.scales(m, 6, 0.5); sea.sound.cue('crack'); this.ate(1); this.jaw = 1; if (life.eaten && this.once('piece')) sea.hud.tip('You tore a piece off and swallowed it whole. Again!', 3); sea.journal.learn('titanichthys', 2); }
  }
  /** Sharks smell it, and come for their share. */
  private letThieves(): void { this.thieves.forEach((h, i) => { const C = this.sea.community; C.drop(h); h.led = true; h.off = 6 + i * 7; if (gap(h.mind, this.prey) > 300) { C.bring(h, 230); } }); }
  private great(dt: number, able: boolean): void {
    const { sea, life, player: q } = this, C = sea.community, { hud, sound, journal } = sea, g = this.prey, p = q.position; if (!sea.controls.enabled || this.finish > 0) { g.update(dt, null, C.lid); return; } journal.learn('titanichthys', 1); const news = g.update(dt, life.alive ? { x: p.x, y: p.y, z: p.z, length: life.length } : null, C.lid);
    if (news === 'sweeps') { sound.cue('danger'); hud.tip('Its tail draws back. Get away!', 1.6); } if (news === 'slap') { sound.cue('crack'); this.hit(); C.churn(p, 16, 12); const s = g.along(0.9); this.knock.set(p.x - s.x, 6, p.z - s.z).normalize().multiplyScalar(130); q.stamina = 0; this.ram = -1; hud.tip('Its tail struck you. Catch your breath, then come from the side.', 3); } if (news === 'dark' && this.once('deep')) { sound.cue('danger'); hud.tip(`It is sinking into the dead water. Haul it up with ${key('Space', this.buttons.swim)}, or hold your breath and tear on.`, 5); }
    if (!g.dead) { if (Math.hypot(g.x - p.x, g.z - p.z) > 420) this.meet(260); return; }
    const gone = g.meat <= 0 || g.y < sea.terrain.height(g.x, g.z) + 7 || Math.hypot(g.x - p.x, g.y - p.y, g.z - p.z) > 300; if (gone && life.food < life.now.food && able) { this.grip.free(); hud.tip(g.meat <= 0 ? 'The sharks have taken the rest. Another giant is feeding not far away.' : 'It is lost to the dark. Another giant is feeding not far away. What you have eaten still counts.', 6); this.meet(210); return; }
    // Each shark circles for a while, rushes in, and carries off a mouthful, unless it is driven away.
    for (const h of this.thieves) {
      if (!h.led) { if (h.keen && g.meat > 0) { h.led = true; h.off = 5; C.drop(h); } continue; } const m = h.mind, t = g.along(0.55 + 0.2 * h.slot), far = gap(m, t); h.off -= dt; if (far > 330) C.bring(h, 220), (h.led = true); if (m.act === 'flee') { m.update(dt, null, C.lid); if (m.act === ('cruise' as string)) h.off = 4; continue; }
      const rush = h.off <= 0 && t.y > C.lid + 4; m.goal = rush ? { ...t } : { x: g.x + Math.cos(this.clock * 0.4 + h.slot * 3.1) * 62, y: Math.max(C.lid + 12, g.y + 10 + 8 * h.slot), z: g.z + Math.sin(this.clock * 0.4 + h.slot * 3.1) * 62 }; m.update(dt, null, C.lid); if (rush) { m.speed = damp(m.speed, 46, 3, dt); m.jaw = damp(m.jaw, far < 30 ? 0.8 : 0.1, 5, dt); if (gap(m.mouth, t) < 7) { g.piece(); C.bleed(t, 8, 6); h.off = 9 + Math.random() * 5; m.flee(g, 1.6); sound.step(1.5, 0.8); journal.learn('ctenacanthus', 2); if (this.once('robbed')) hud.tip(`${named('ctenacanthus')} tears off a piece of your catch. Let go and snap at it with ${key('F', this.buttons.action)} when it comes close, or eat faster.`, 6); } } Object.assign(h.local, { x: m.x, y: m.y, z: m.z });
    }
    if (life.stage === GREAT && life.food >= life.now.food) { this.grip.free(); journal.learn(this.id, 3); }
  }

  private bigger(): void {
    const { life, sea } = this, { hud } = sea; sea.sound.cue('find'); life.grace = Math.max(life.grace, 7); this.miss = this.dry = 0; this.ram = -1; this.breath.lasts = [11, 12, 13, 16, 16][life.stage]; hud.toast(life.adult ? '<b>Fed for weeks</b> What is left sinks into the dark.' : `<b>${life.now.name}</b> You are now ${(life.now.length / 10).toFixed(1)} m long.`, 5); this.onSave();
    if (life.stage === 1) this.after(() => hud.tip('Small fish are crumbs to you now. Sharks as long as your head are fast, but they cannot see straight behind them. Creep up on a tail.', 8), 2.5); if (life.stage === 2) this.after(() => hud.tip(`Now you can break armor. Take a run at an armored fish with ${key('Shift', this.buttons.dash)}, and open your jaws with ${key('F', this.buttons.action)} just before you hit it.`, 9), 2.5);
    if (life.stage === GREAT) { this.meet(); this.after(() => hud.tip('You are as large as your kind gets. One animal here is larger: <i>Titanichthys</i>. Ram it behind its armor, three times.', 9), 2.5); } if (life.adult && !this.done) { this.done = true; this.finish = 5; for (const h of this.thieves) { h.led = false; } }
  }
  protected caught(who: HunterId): string {
    return who === 'ctenacanthus' ? '<p>It came up from below, and in open water it was faster than you. Under a log, or in the black water, it could not have followed.</p><p><i>Ctenacanthus</i> is known from this very shale, and belongs to the branch of the sharks of today. No meal was found inside one here. That it ate young <i>Dunkleosteus</i> is our guess.</p>' : who === 'dunkleosteus' ? '<p>One of your own kind, fully grown.</p><p>Bites of jaws like these have been found on the armor of large fish of this sea, perhaps from fights or from meals among their own. That the old ate the young is our guess.</p>' : '<p><i>Gorgonichthys</i>, a rival about as large as your own kind.</p><p>It is known from the same shale, but only from parts of its armor. Its size and its temper are our guess.</p>';
  }

  /** Dying, it sinks through the black water and comes to rest on the mud. */
  private glide = 0;
  override lie(share: number): void {
    const { player: q, life, sea } = this, L = life.length, p = q.position, o = this.rest0; if (share < 0) { if (this.laid >= 0) { this.laid = -1; this.begin(); } return; } if (this.laid < 0) { this.finish = -1; this.grip.free(); Object.assign(o, { x: p.x, y: Math.min(p.y, LID + 55), z: p.z, yaw: q.yaw }); sea.community.quarry = null; this.glide = sea.community.clear(o.x, o.z, o.yaw, 46, L * 0.6); } const step = clamp(share - Math.max(0, this.laid), 0, 0.05) * 12; this.laid = share;
    const limp = smooth(0.05, 0.4, share), go = this.glide * smooth(0, 0.6, share), x = o.x + Math.sin(o.yaw) * go, z = o.z + Math.cos(o.yaw) * go, ground = sea.terrain.height(x, z) + L * 0.085, y = lerp(o.y, ground, smooth(0.12, 0.86, share)); p.set(x, share < 0.1 ? lerp(p.y, y, 0.06) : y, z); q.yaw = o.yaw; q.phase += step * 7 * (1 - limp);
    this.pose(o.yaw + 0.5 * limp, -0.34 * Math.sin(smooth(0.1, 0.9, share) * Math.PI), 0.5 * (1 - limp) + 0.02, 0.06 + 0.2 * limp, 0.14 * limp, 1.25 * smooth(0.25, 0.8, share));
  }
  private pose(yaw: number, pitch: number, work: number, jaw: number, bend: number, roll: number): void { const q = this.player, L = this.life.length, young = this.life.stage < 2, [on, off] = young ? [this.small, this.large] : [this.large, this.small]; on.set(0, q.position, L, yaw, pitch, q.phase, work, jaw, bend, roll); off.set(0, q.position, 0, 0, 0, 0, 0); }
  private draw(dt: number): void {
    const q = this.player, live = this.life.alive, R = this.ram; if (!this.grip.on) this.jaw = R >= 0 ? damp(this.jaw, R < OPENS + WIDE - 0.08 ? 1 : 0, 16, dt) : damp(this.jaw, 0, 8, dt); const work = live ? 0.34 + 0.75 * clamp(q.speed / (FINS.cruise * Math.sqrt(q.size)), 0, 1.7) : 0.03;
    this.pose(q.yaw, q.pitch, work, live ? clamp(this.jaw) : 0.3, clamp(q.turn * 0.15, -0.42, 0.42), (live ? 0 : 1.1) - clamp(q.turn * 0.17, -0.5, 0.5));
  }

  private advice(): string {
    const { life: l, sea, player: q } = this, C = sea.community, p = q.position; if (!l.alive || sea.hud.danger > 0.3 || l.adult) return ''; const F = key('F', this.buttons.action), dash = key('Shift', this.buttons.dash), up = key('Space', this.buttons.swim);
    if (l.stage === 0 && l.food < 4) { if (this.clock < 6) return `${touch ? 'Push the stick' : 'Hold <b>W</b>'} to swim. ${up} takes you up, ${key('E', this.buttons.dig)} down.`; const s = C.schools.list.slice().sort((a, b) => this.far(a) - this.far(b))[0], flat = Math.hypot(s.x - p.x, s.z - p.z); if (s.fear > 0) return 'They have seen you. Stay below them, where your dark back is lost against the black water.'; if (flat < 18 && s.y > p.y + 6) return `You are right under them. Rush up with ${up} and ${dash}, and bite with ${F}.`; if (flat < 60 && p.y > s.y - 14) return 'They see whoever comes from the side or from above. Dive first, and come from below.'; return 'Fish see dark shapes against the light, but not what rises from the dark. Get under the school.'; }
    if (l.stage === 1 && l.food < 3) { const t = this.mark; if (!t || this.far(t) > 90) return ''; if (t.mood === 'limp') return `It is crippled. Bite it again with ${F}!`; if (t.mood === 'dart') return 'It saw you. It cannot keep that up for long, so stay after it.'; if (t.mood === 'tired') return `It is out of breath. ${dash}, then ${F} at its tail!`; return this.behind(t) < 0.72 ? (this.far(t) < 26 ? `It has not noticed you. ${dash}, then ${F} at its tail.` : 'You are straight behind it. Stay there, and close in.') : 'It sees to both sides. Swing round until you are straight behind its tail.'; }
    if (l.stage === 2 && l.food < 2) return `Take a run from far off: hold ${dash}, and press ${F} just before you hit.`;
    if (l.stage === GREAT) { const g = this.prey, G = this.grip; if (!g.dead) return g.hits ? '' : `Ram it behind the armor: ${dash}, then ${F} just before you hit.`; if (!G.on) return this.far(g) < 60 ? `Hold ${F} at its side to seize it.` : ''; if (this.dark && this.breath.left < 0.5) return `Haul it up with ${up}, or let go of ${F} and breathe.`; return G.loose > 0.05 || l.food > 2 ? '' : touch ? 'Keep holding, and push the stick left and right in turn.' : `Keep holding ${F}, and press <b>A</b> and <b>D</b> in turn to tear.`; } return '';
  }
  private show(dt: number, playing: boolean): void {
    const { life: l } = this, g = this.prey, great = l.stage === GREAT, G = this.grip, second = great ? (g.dead ? (G.on ? { label: 'Tearing', level: G.loose } : { label: 'What is left', level: g.meat / WHOLE }) : { label: 'The giant', level: 1 - g.hits / BITES }) : null, hid = this.shelter > 0, near = l.stage === 0 && this.sea.community.schools.list.some((s) => s.fear <= 0 && Math.hypot(s.x - this.player.position.x, s.z - this.player.position.z) < 20 && s.y > this.player.position.y + 8);
    this.bars(dt, playing, clamp(l.food / (l.now.food || 1)), second, hid ? 'Hidden in the hanging garden' : great && g.dead ? (g.y < this.sea.community.lid + 30 ? 'It is nearly in the dark' : 'Your catch is sinking') : near ? 'Unseen, in the dusk below them' : 'In open water', hid || near, great && g.dead && g.y < this.sea.community.lid + 12, this.advice());
  }
}
