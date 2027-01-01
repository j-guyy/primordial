import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { gogoFlock } from '../creature/gogo.ts';
import type { Flock } from '../creature/kit.ts';
import type { Fins } from '../creature/swimmer.ts';
import { $ } from '../ui/hud.ts';
import type { WallCompany } from '../world/gogo.ts';
import { DENNED, Duel, FARE, Gape, GREAT, GULPER, ONY_FULL, ONY_STAGES, Strike, Swallow, Traffic, type Fare, type Passer } from './ambush.ts';
import { key, touch, type Sea, type Spot } from './chapter.ts';
import type { Saved } from './life.ts';
import { HIGH, START, type Den } from './tide.ts';
import { GUESS, WallLife } from './wall-life.ts';

/** Centimetres. A long body with its fins far back: made for a short burst, and no good at a chase. How fast it was is our guess. */
const FINS: Fins = { cruise: 60, dash: 125, turn: 3, climb: 42, keel: 5, ceiling: 130, dashTime: 1.2, rest: 5, bulk: { front: 27, back: 24, wide: 4, tall: 5 } };
/** The best hole: in the middle of the wall. */
const BEST = 3, PRIZE = 5;
/** In a hole the camera stands well to the side, so that the rock does not hide the snout and the jaws are seen as they open. */
const PEEK = 1.15;

/** One life as Onychodus: from hole to hole as a young one, reading who swims past, winning the best hole on the wall, and at the end one meal that is nearly too big. */
export class OnychodusLife extends WallLife {
  readonly id = 'onychodus'; readonly buttons = { swim: 'Rise', dig: 'Sink', action: 'Jaws', dash: 'Dash' }; readonly keys = 'Space rise, E sink, Shift dash, hold F to open your jaws and let go to strike';
  readonly gape = new Gape(); readonly strike = new Strike(); traffic: Traffic; duel: Duel | null = null; swallow: Swallow | null = null; catch: Passer | null = null; /** The hole it sits in, or -1, and how far it has slipped in. */ hole = -1; into = 0; won = false;
  private cracks: Traffic; private dens: Traffic; private from = { x: 0, y: 0, z: 0, yaw: 0 }; private still = 0; private push = 0; private jaw = 0; private gulp = 0; private turnIn = 0; private settled = 0; private fish: Record<string, Flock> = {}; private loser: Flock; private away = -1; private sulk = 0; private missed = 0;
  constructor(sea: Sea<WallCompany>, saved: Partial<Saved> | null) {
    super(sea, saved, 'onychodus', ONY_STAGES, FINS, ONY_FULL); const W = sea.community.wall; this.cracks = new Traffic([...W.nooks, ...W.cracks]); this.dens = new Traffic(W.dens); this.dens.best = BEST; this.traffic = this.cracks;
    for (const f of FARE.flat()) if (!this.fish[f.id]) { const a = this.fish[f.id] = gogoFlock(f.id, 12, 0.8); a.room = 0.3; this.root.add(a.mesh); } this.loser = gogoFlock('onychodus', 1, 1); this.loser.room = 0.3; this.root.add(this.loser.mesh); this.begin(true);
  }
  get foes(): string[] { const s = this.life.stage; return s === 0 ? ['mcnamaraspis'] : s <= DENNED ? ['eastmanosteus'] : this.swallow && this.swallow.scent >= 1 ? ['kimberleyichthys'] : []; }
  get dangers() { const p = this.player; return [this.threat(p.position, this.hole >= 0 ? 1 : p.speed + 2, this.life.length * (this.hole >= 0 ? 0.15 : 0.6))]; }
  /** In a hole the camera looks down over the edge, at the snout and at the water in front of it. */
  private peek = new THREE.Vector3(); private lean = 0; override get view() { const v = super.view, k = this.lean, q = this.player, L = this.life.length; if (k < 0.01) return v; return { ...v, position: this.peek.set(q.position.x + Math.sin(q.yaw) * L * 0.52 * k, q.position.y + L * 0.1 * k, q.position.z + Math.cos(q.yaw) * L * 0.52 * k) }; }
  override get strain(): string { return this.gape.open > 0.02 ? (this.gape.set ? 'Jaws wide open' : 'Jaws opening') : ''; }
  get hid(): boolean { return this.hole >= 0 && this.into > 0.6; }
  private get den(): Den { return this.traffic.holes[this.hole]; }
  /** Whether somebody else sits there, or the poison is at it. */
  private vacant(h: number): boolean { const C = this.sea.community, d = this.traffic.holes[h]; if (C.tide.level > d.y - 8) return false; return this.traffic === this.cracks || (!(this.duel && !this.duel.over && h === BEST) && !C.lurkers.some((l) => l.den === d && !l.idle)); }
  /** Where its middle is when it sits in a hole: only the snout looks out. */
  private seat(d: Den, yaw = d.yaw): Spot { const L = this.life.length, back = L * 0.46 - (L / ONY_FULL) * 11; return { x: d.x - Math.sin(yaw) * back, y: d.y + 6 * Math.max(0.6, L / ONY_FULL), z: d.z - Math.cos(yaw) * back }; }

  /** Who sits in the holes of the wall at this size. */
  private tenants(): void { const C = this.sea.community, s = this.life.stage; for (const l of C.lurkers) l.idle = l.size < 1 || (s === 0 ? C.wall.dens.indexOf(l.den) % 2 === 0 : s === 1 ? !(l.den === C.wall.dens[1] || l.den === C.wall.dens[5]) : true); this.won = s > DENNED || this.won; this.duel = s === DENNED && !this.won ? this.duel ?? new Duel() : null; }
  begin(first = false): void {
    const { life, player, sea } = this, C = sea.community, T = C.tide; life.restart(); this.breath.left = 1; this.finish = -1; this.laid = -1; this.jaw = this.gulp = 0; player.size = life.now.length / ONY_FULL; this.swallow = this.catch = null; this.gape.update(1, false); this.strike.left = 0; this.hole = -1; C.watcher = null; C.crack.drop(8); this.traffic = life.stage ? this.dens : this.cracks; if (this.duel) this.duel = null; this.tenants();
    T.level = -345; T.begin('low', first ? 14 : 8); const from = first ? START : player.position, x = clamp(from.x, -420, 420); let best = -1, d = 1e9; this.traffic.holes.forEach((h, i) => { const k = Math.abs(h.x - x) + (h.y < HIGH - 60 ? 200 : 0); if (k < d && this.vacant(i)) { d = k; best = i; } });
    const h = this.traffic.holes[best]; sea.terrain.follow(h.x, h.z); player.place(h.x, h.z, h.yaw, 6); C.quarry = null; C.gather(h.x, h.z, this.roam.near, this.roam.far, this.roam.edge); this.traffic.gather(this.fare, h, T.level, 300); this.enter(best); this.into = 1; this.settled = 1; Object.assign(player.position, this.seat(h)); sea.controls.reset(h.yaw); sea.controls.pitch = 0.5; sea.controls.yaw = h.yaw + Math.PI + PEEK; this.lean = 1; this.closeCard();
  }
  private get fare(): Fare[] { return FARE[this.life.stage]; }
  private enter(h: number): void { const p = this.player; this.hole = h; this.into = 0; this.settled = 0; this.still = this.push = 0; Object.assign(this.from, { x: p.position.x, y: p.position.y, z: p.position.z, yaw: p.yaw }); this.turnIn = wrapAngle(this.den.yaw - p.yaw); this.sea.controls.turnTo(this.den.yaw + PEEK); }
  private out(): void { const d = this.den, p = this.player, L = this.life.length; this.hole = -1; this.into = 0; p.yaw = this.aimYaw(d); p.position.set(d.x + Math.sin(p.yaw) * L * 0.42, d.y + L * 0.16 + 3, d.z + Math.cos(p.yaw) * L * 0.42); p.speed = 20; p.turn = 0; this.still = -0.8; }
  /** The head turns after whoever is about to pass, and else where the player looks. */
  private aimYaw(d: Den): number { const m = this.mouth, o = this.hole >= 0 && this.into >= 1 ? this.traffic.ahead(m, d.yaw, this.life.length * 1.6, 1.1) : null; if (o) return d.yaw + clamp(wrapAngle(Math.atan2(o.x - this.player.position.x, o.z - this.player.position.z) - d.yaw), -1, 1); return d.yaw + clamp(wrapAngle(this.sea.controls.yaw + Math.PI - PEEK - d.yaw), -1, 1); }
  private get mouth(): Spot { return this.at(0.44, 0.02); }
  protected letGo(): void { const c = this.catch; if (c) this.traffic.free(c); this.catch = this.swallow = null; if (this.hole >= 0) this.out(); }

  /** The next hole that can be had: free, above the poison, and not just struck from. */
  private nextHole(): number { const p = this.player.position, T = this.sea.community.tide; let best = -1, d = 1e9; this.traffic.holes.forEach((h, i) => { if (i === this.hole || !this.vacant(i) || !this.traffic.quiet(i)) return; const k = Math.hypot(h.x - p.x, h.y - p.y, h.z - p.z) + (h.y < Math.min(HIGH, T.level + 60) && T.phase !== 'fall' && T.phase !== 'low' ? 260 : 0); if (k < d) { d = k; best = i; } }); return best; }
  override forage(): Spot | null {
    const l = this.life, T = this.traffic; if (l.adult || this.swallow) return null; const D = this.duel; if (D && !D.over && l.food >= l.now.food - PRIZE) { const d = this.dens.holes[BEST]; this.goal = 'The best hole'; return { x: d.x, y: d.y + 8, z: d.z }; }
    if (this.hole >= 0 && T.quiet(this.hole) && this.sea.community.tide.level < this.den.y - 12) return null; const h = this.nextHole(); this.goal = this.hole >= 0 || l.eaten ? 'A fresh hole' : 'A hole'; return h < 0 ? null : { x: T.holes[h].x + Math.sin(T.holes[h].yaw) * l.length * 0.3, y: T.holes[h].y + 5, z: T.holes[h].z + Math.cos(T.holes[h].yaw) * l.length * 0.3 };
  }

  update(dt: number): void {
    const { life, player, sea } = this, { controls, community: C } = sea, p = player.position, playing = controls.enabled, able = playing && life.alive, L = life.length; if (playing) life.update(dt); this.clock += dt; this.gulp = Math.max(0, this.gulp - dt * 2.5); this.sulk = Math.max(0, this.sulk - dt); player.size = L / ONY_FULL; C.running = playing;
    if (this.laid >= 0) { this.draw(dt); return; } const i = controls.read(), held = able && controls.holding('KeyF', 'moult'), moving = able && Math.hypot(i.x, i.z) > 0.25;
    if (!life.alive) p.y = Math.max(p.y - dt * 14, sea.terrain.height(p.x, p.z) + L * 0.12);
    else if (this.strike.on) { const s = this.strike.update(dt) * L * 0.95, c = Math.cos(this.strike.pitch); player.yaw = this.strike.yaw; player.pitch = this.strike.pitch; p.x += Math.sin(player.yaw) * s * c; p.z += Math.cos(player.yaw) * s * c; p.y = Math.max(sea.terrain.height(p.x, p.z) + L * 0.1, p.y + Math.sin(this.strike.pitch) * s); player.phase += dt * 16; if (!this.strike.on) { player.speed = 30 * Math.sqrt(player.size); this.still = -0.7; } }
    else if (this.hole >= 0) this.sit(dt, moving && !held);
    else {
      player.pace = this.swallow ? 0.35 : held ? 0.45 : 1; player.update(dt, able ? { x: i.x, z: i.z, up: (i.swim ? 1 : 0) - (i.dig ? 1 : 0), dash: controls.dash && !this.swallow } : { x: 0, z: 0, up: 0, dash: false }, sea.near);
      // Beside a hole with no key held, it slips in backwards.
      this.still = moving || i.swim || i.dig || held ? Math.min(0, this.still + dt) : this.still + dt; if (able && this.still > 0.12 && !this.swallow) { const h = this.traffic.holes.findIndex((d, n) => this.vacant(n) && Math.hypot(d.x + Math.sin(d.yaw) * L * 0.3 - p.x, d.y + 5 - p.y, d.z + Math.cos(d.yaw) * L * 0.3 - p.z) < L * 0.62 + 9); if (h >= 0) { this.enter(h); sea.sound.step(0.8, 0.7); } }
    }
    C.quarry = { x: p.x, y: p.y, z: p.z, length: L, cover: this.hid ? 30 : 0, foes: this.foes, open: able && !sea.calm && life.grace <= 0 && !life.adult && (!this.hid || !!this.swallow), loud: 1 };
    const m = this.mouth, told = this.traffic.update(dt, this.clock, { x: this.hid ? m.x : p.x, y: this.hid ? m.y : p.y, z: this.hid ? m.z : p.z, length: L, hole: this.hid ? this.hole : -1, jaw: this.gape.open, held: this.gape.held }, C.tide.level, 300); if (told && able && this.sulk <= 0) { this.sulk = 6; sea.hud.tip('They saw your open jaws. Open them only when somebody comes close.', 4); }
    if (able) { this.breathe(dt); if (this.swallow) this.gorge(dt, held); else this.jaws(dt, held); if (this.duel) this.fight(dt); if (life.grow()) this.bigger(); } this.haven = able ? this.refuge() : null;
    this.lean = damp(this.lean, this.hole >= 0 ? 1 : 0, this.strike.on ? 1.5 : 3, dt); if (this.hole >= 0) controls.tilt(1.1, dt * 1.6); else if (this.lean > 0.05) controls.tilt(0.4, dt * 2);
    this.listen(able, 'Slip into a hole: you are too slow to get away from it in the open.', this.hid); this.draw(dt); this.show(dt, playing);
    if (this.finish > 0 && (this.finish -= dt) <= 0 && life.alive) this.grown(`<p>It took your breath many times over, but it is down. You will not have to eat again for a long while.</p><p>One of your kind was not as lucky. It was found with an armoured fish about half its own length stuck inside its head.</p>${GUESS}`, 'Keep swimming');
  }
  /** In a hole it only turns its head, until the player swims on. */
  private sit(dt: number, moving: boolean): void {
    const { player: q, sea } = this, d = this.den, p = q.position; this.into = Math.min(1, this.into + dt / 0.55); this.settled += dt; this.push = moving && this.into >= 1 ? this.push + dt : 0; if (this.push > 0.1 || sea.community.tide.level > d.y + 2) { this.out(); return; }
    const k = smooth(0, 1, this.into), yaw = this.aimYaw(d), s = this.seat(d, this.into < 1 ? d.yaw : q.yaw), f = this.from; if (this.into < 1) { q.yaw = f.yaw + this.turnIn * smooth(0, 0.8, this.into); p.set(lerp(f.x, s.x, k), lerp(f.y, s.y, k), lerp(f.z, s.z, k)); q.phase -= dt * 4; } else { q.yaw += clamp(wrapAngle(yaw - q.yaw) * 6, -3, 3) * dt; p.set(s.x, s.y, s.z); q.phase += dt * 1.2; } q.pitch = damp(q.pitch, 0, 5, dt); q.speed = 0; q.turn = 0; q.stamina = Math.min(1, q.stamina + dt / FINS.rest);
  }

  /** F opens the jaws, slowly. Letting go is the strike. */
  private jaws(dt: number, held: boolean): void {
    const { sea, life, player } = this, L = life.length, hud = sea.hud, m = this.mouth, was = this.gape.set;
    if (this.strike.on) { if (this.catch) return; const o = this.traffic.near(m, L * (0.06 + 0.07 * this.strike.wide) + 3); if (o) { if (this.strike.wide < 0.8) { o.fear = 2.5; sea.sound.step(0.7, 2); hud.tip('Your jaws were not open wide enough, and the tusks did not catch.', 3.5); this.strike.left = Math.min(this.strike.left, 0.02); return; } this.seize(o); } else { const menu = this.fare.map((f) => f.id), t = sea.community.small.quarry(menu, m, L * 0.1 + 2); if (t && t.length < L * 0.5) { sea.community.small.take(t); this.ate(1, t.id, m); this.strike.left = Math.min(this.strike.left, 0.08); } } if (!this.strike.on && !this.catch) this.after(() => this.whiff(), 0.05); return; }
    const open = this.gape.update(dt, held); if (this.gape.set && !was) { sea.sound.step(1.5, 2.2); if (this.once('set')) hud.tip('Wide open: your tusks stand up. Let go when somebody is right in front of you.', 5); } if (open === null || open < 0.25) return;
    const D = this.duel, d = this.dens.holes[BEST]; if (D && !D.over && Math.hypot(d.x - m.x, d.y + 6 - m.y, d.z - m.z) < L * 1.05 + 10 && Math.abs(wrapAngle(Math.atan2(d.x - m.x, d.z - m.z) - player.yaw)) < 0.9) { this.strike.begin(Math.atan2(d.x - m.x, d.z - m.z), 0, open); this.strike.left = 0.16; this.blow(D, open); return; }
    // With nobody near enough it shuts its mouth again and stays where it is, so that a fish that turns away costs no hole. Fish grow bolder each time, or slow ones would never come near.
    if (this.hole >= 0 && !this.traffic.ahead(m, player.yaw, L * 1.5, 1.1)) { if (this.once('shut')) hud.tip('Nobody was close enough, so you shut your jaws again. You are still hidden.', 4); this.missed++; this.traffic.calm = 1 + this.missed * 0.3; return; }
    const o = this.traffic.ahead(m, player.yaw, L * 1.1), c = player.position, lead = o ? 0.1 + 0.15 * clamp(Math.hypot(o.x - m.x, o.z - m.z) / L) : 0, tx = o ? o.x + Math.sin(o.yaw) * o.speed * lead - c.x : 0, tz = o ? o.z + Math.cos(o.yaw) * o.speed * lead - c.z : 0, a = o ? Math.atan2(tx, tz) : player.yaw, flat = o ? Math.hypot(tx, tz) : 1; if (this.hole >= 0) { const h = this.hole, at = { ...this.seat(this.den, a) }; this.traffic.rouse(h); this.hole = -1; this.into = 0; player.position.set(at.x, at.y, at.z); if (o || life.eaten > 0) this.told.add('left'); }
    this.strike.begin(a, o ? clamp(Math.atan2(o.y - c.y, flat), -0.9, 0.9) : 0, open); sea.sound.step(1.7, 0.6); sea.community.spill(m, 2, 0.3);
  }
  private whiff(): void { if (this.catch || this.gulp > 0) return; this.missed++; this.traffic.settle(0.45 / (1 + Math.max(0, this.missed - 1) * 0.4)); this.traffic.calm = 1 + Math.max(0, this.missed) * 0.3; if (this.missed < 4 || this.missed % 4 === 0) this.sea.hud.tip(this.missed === 1 ? 'Missed. Fish will keep away from this hole for a while, so try another.' : 'Missed. Wait until one stops right in front of you.', 4); }
  private seize(o: Passer): void {
    const { sea, life } = this, m = this.mouth; this.traffic.settle(1); this.missed = 0; sea.journal.learn(o.fare.id, 1); if (life.stage < GULPER) { this.traffic.take(o); this.strike.left = Math.min(this.strike.left, 0.08); this.ate(o.fare.worth, o.fare.id, m); return; }
    o.state = 'held'; this.catch = o; this.swallow = new Swallow(life.stage === GREAT); this.strike.left = 0; sea.sound.cue('crack'); sea.community.spill(m, 5, 0.5); sea.hud.tip(this.once('gulp') ? `Too big to swallow at once. Hold ${key('F', 'Gulp')} to gulp while it is limp, and let go to breathe when it kicks.` : life.stage === GREAT ? `It is half as long as you are. Gulp, breathe, gulp. ${key('Shift', 'Spit out')} spits it out.` : 'Gulp while it is limp.', 7);
  }
  /** Down it goes, gulp by gulp. */
  private gorge(dt: number, held: boolean): void {
    const { sea, life, player } = this, S = this.swallow!, o = this.catch!, hud = sea.hud; if (sea.controls.dash && this.still > -99 && S.done < 0.97 && this.once('spitting')) { this.after(() => this.told.delete('spitting'), 0.5); this.traffic.free(o); this.catch = this.swallow = null; sea.sound.step(1.2, 0.5); hud.tip('You spat it out.', 2.5); return; }
    const told = S.update(dt, held); player.yaw += (S.mood === 'kick' ? 0.5 * Math.sin(this.clock * 17) : 0) * dt * 4; if (S.mood === 'kick' && Math.random() < dt * 6) sea.community.spill(this.mouth, 1, 0.35);
    if (told === 'kick') { sea.sound.step(1.2, 1.4); if (held) hud.tip('It kicks! Let go and breathe.', 1.8); } if (told === 'smelled') { sea.sound.cue('danger'); hud.tip('Its struggle can be smelled far off. Hurry, or spit it out and hide.', 4.5); }
    if (told === 'choke') { this.hit(); sea.sound.cue('danger'); this.traffic.free(o); this.catch = this.swallow = null; hud.tip('It shut off your gills and you had to spit it out. Breathe between gulps.', 5); }
    if (told === 'down') { this.traffic.take(o); this.catch = this.swallow = null; this.ate(o.fare.worth, o.fare.id, this.mouth); if (life.stage === GULPER) hud.tip('Down it goes, tail first.', 2.5); }
  }
  /** In front of the best hole, with another one in it. */
  private blow(D: Duel, open: number): void {
    const { sea } = this, hud = sea.hud; if (open < 0.6) { hud.tip('Open your jaws wider before you strike.', 3); return; } const told = D.strike(), d = this.dens.holes[BEST]; sea.sound.cue('crack'); sea.community.spill({ x: d.x, y: d.y + 6, z: d.z }, 5, 0.45);
    if (told === 'bitten') this.struck('onychodus', d); else if (told === 'hit') hud.tip(D.blows === 2 ? 'That hurt it. Back off before it snaps.' : 'Once more!', 3);
    else { this.won = true; this.away = 0; sea.sound.cue('find'); hud.toast('<b>The best hole is yours</b> Fish come back to it sooner than to any other.', 6); sea.journal.learn('onychodus', 2); this.life.eat(PRIZE); this.onSave(); }
  }
  private fight(dt: number): void {
    const D = this.duel!, { sea, life } = this, d = this.dens.holes[BEST], l = sea.community.lurkers.find((x) => x.den === d)!, p = this.player.position, m = this.mouth, far = Math.hypot(d.x - m.x, d.y + 6 - m.y, d.z - m.z); if (D.over) return;
    if (far < 120 && this.once('duel')) { sea.journal.learn('onychodus', 1); sea.hud.tip('Another of your kind has the best hole. Strike while its mouth is shut, and back off when it opens.', 7); }
    const told = D.update(dt, far < 110, far < 30 && life.grace <= 0); if (told === 'warn' && far < 70) sea.sound.step(1.6, 0.8); if (told === 'bitten') this.struck('onychodus', d); void l; void p;
  }

  private ate(worth: number, id: string, at: Spot): void {
    const { life, sea } = this; life.eat(worth); this.gulp = 1; this.missed = 0; this.traffic.calm = 1; sea.sound.cue('eat'); sea.community.spill(at, 4, 0.4); sea.journal.learn(id, life.eaten > 3 ? 2 : 1); sea.journal.learn(this.id, 1); if (life.eaten > 8) sea.journal.learn(this.id, 2); this.onSave(); if (life.eaten === 1) this.after(() => sea.hud.tip('The others will stay away from that hole for a while. Follow the arrow to a fresh one.', 6), 0.6);
  }
  private bigger(): void {
    const { life, sea } = this, s = life.stage, say = (text: string) => this.after(() => sea.hud.tip(text, 8), 2.5); sea.sound.cue('find'); life.grace = Math.max(life.grace, 6); sea.hud.toast(s >= GREAT ? `<b>${life.now.name}</b>` : `<b>${life.now.name}</b> You are now ${life.now.length} cm long.`, 5); if (this.hole >= 0 && s === 1) this.out();
    this.traffic = s ? this.dens : this.cracks; this.tenants(); if (!life.adult) this.traffic.gather(this.fare, this.player.position, sea.community.tide.level, 300);
    if (s === 1) say('You have outgrown the cracks among the stems. The dark holes high on the wall fit you now, but grown ones sit in some of them.'); if (s === DENNED) say('One hole has more fish in front of it than all the others, and another of your kind sits in it. Feed up, then take it.'); if (s === GULPER) say('Now armoured fish are worth a try. They are too big to swallow at once.'); if (s === GREAT) { this.after(() => sea.hud.toast('<b>Your last chapter</b> An armoured fish half as long as you are has come to the reef.', 6), 2.5); }
    this.onSave(); if (life.adult && !this.done) { this.done = true; sea.journal.learn(this.id, 3); this.finish = 6; }
  }
  protected override tide(n: string | null): void { const hud = this.sea.hud; if (n === 'rise' && this.once('rise')) hud.tip(this.life.stage ? 'The poison climbs, and drives everybody up past your holes. They lie just out of its reach.' : 'The poison climbs. Move to a crack higher up before it gets to you.', 6); if (n === 'fall' && this.once('fall')) hud.toast('<b>The poison drains</b> The lower cracks can be used again.', 4); }

  override lie(share: number): void {
    if (share < 0) { this.sink(-1); return; } if (this.laid < 0 && this.hole >= 0) this.out(); const s = this.sink(share); if (!s) return; const q = this.player, L = this.life.length, shake = (1 - s.limp) * 0.3 * Math.sin(this.clock * 19 + share * 200); this.art.set(0, q.position, L, q.yaw + shake * 0.3, q.pitch, q.phase, 0.9 * (1 - s.limp) + 0.02, lerp(0.75, 0.5, s.limp), 0.1 * s.limp, 1.1 * s.limp); this.show31(0.62, shake);
  }
  /** The fish of its end, stuck in its head, tail first. */
  private show31(done: number, shake: number): void { const c = this.at(0.36 + 0.25 * (1 - done)); this.fish.incisoscutum.set(0, c, 31 * (1 - 0.25 * done), this.player.yaw + shake, this.player.pitch, this.clock * 5, 0.2, 0.2); }

  private draw(dt: number): void {
    const q = this.player, L = this.life.length, p = q.position, live = this.life.alive, t = this.clock, off = { x: 0, y: -9999, z: 0 }; if (this.laid < 0) {
      const S = this.swallow, want = this.strike.on ? 1 : S ? 0.55 - 0.2 * S.done + 0.12 * Math.sin(t * 9) * (S.mood === 'limp' && this.pressed ? 1 : 0) : this.gape.open > 0.02 ? 0.1 + 0.9 * this.gape.open : this.gulp * 0.35 * (0.5 + 0.5 * Math.sin(t * 20)); this.jaw = damp(this.jaw, live ? want : 0.5, this.strike.on ? 20 : 11, dt); const kick = S?.mood === 'kick' ? 0.1 * Math.sin(t * 19) : 0;
      this.art.set(0, { x: p.x, y: p.y + (this.hole < 0 && live ? Math.sin(t * 1.4) * L * 0.01 : 0), z: p.z }, L, q.yaw + kick, q.pitch, q.phase * 1.3 + t, !live ? 0.03 : this.hole >= 0 ? 0.1 : this.strike.on ? 1.2 : 0.3 + 0.7 * this.work, this.jaw, clamp(q.turn * 0.12, -0.4, 0.4), -clamp(q.turn * 0.1, -0.3, 0.3) + (live ? 0 : 1.2));
    }
    const used: Record<string, number> = {}; for (const o of this.traffic.list) { const f = this.fish[o.fare.id], i = used[o.fare.id] = (used[o.fare.id] ?? -1) + 1; if (o.state === 'gone') f.set(i, off, 0, 0, 0, 0, 0); else if (o.state === 'held' && this.swallow) { const S = this.swallow, kick = S.mood === 'kick' ? 1 : S.shiver * 0.3, c = this.at(0.44 + (o.length / L) * (0.5 - S.done * 1.05)); o.x = c.x; o.y = c.y; o.z = c.z; o.yaw += wrapAngle(q.yaw - o.yaw) * Math.min(1, dt * 7); f.set(i, c, o.length * lerp(1, 0.55, S.done), o.yaw + 0.35 * kick * Math.sin(t * 21), q.pitch, t * (kick ? 16 : 3), 0.3 + kick * 1.2, 0.1 + 0.4 * kick); } else f.set(i, o, o.length, o.yaw, 0, o.phase, 0.45 + clamp(o.speed / 60) * 0.7, 0.03); }
    for (const [id, f] of Object.entries(this.fish)) { if (this.laid >= 0 && id === 'incisoscutum') continue; for (let i = (used[id] ?? -1) + 1; i < 12; i++) f.set(i, off, 0, 0, 0, 0, 0); }
    // The rival: in its hole, and after the third blow off along the wall.
    const D = this.duel, d = this.dens.holes[BEST]; if (D && !D.over) { const s = { x: d.x - Math.sin(d.yaw) * 17, y: d.y + 6, z: d.z - Math.cos(d.yaw) * 17 }, rush = D.state === 'snap' ? 12 : 0, near = Math.hypot(d.x - p.x, d.z - p.z) < 130 ? clamp(wrapAngle(Math.atan2(p.x - d.x, p.z - d.z) - d.yaw), -0.7, 0.7) : 0; this.loser.set(0, { x: s.x + Math.sin(d.yaw) * rush, y: s.y, z: s.z + Math.cos(d.yaw) * rush }, 52, d.yaw + near, 0, t * 1.5, 0.12, D.jaw); }
    else if (this.away >= 0 && this.away < 7) { this.away += dt; const k = this.away, a = d.yaw + 1.2 * smooth(0.2, 1.4, k), r = 10 + 46 * k; this.loser.set(0, { x: d.x + Math.sin(a) * r, y: d.y + 8 + k * 9, z: d.z + Math.cos(a) * r }, 52, a + 0.3, 0.1, t * 9, 1.1, 0.1); } else this.loser.set(0, off, 0, 0, 0, 0, 0);
  }
  private advice(): string {
    const { life: l, sea } = this, T = this.traffic; if (!l.alive || sea.hud.danger > 0.3 || l.adult) return ''; const F = key('F', this.buttons.action); if (this.swallow) return this.swallow.mood === 'kick' ? 'It kicks. Let go and breathe.' : this.swallow.breath < 0.35 ? 'Let go and breathe.' : `Hold ${key('F', 'Gulp')} to gulp.`;
    if (this.hole >= 0) { if (!T.quiet(this.hole)) return 'Nobody passes here for a while. Swim on to a fresh hole.'; const now = this.gape.set && !!T.ahead(this.mouth, this.player.yaw, l.length * 0.95, 0.6); if (now && l.eaten < 14) return 'Now! Let go.'; if (l.eaten < 4 && this.settled > 0.5) return this.gape.set ? 'Wait until it is right in front of you.' : T.list.some((o) => o.state === 'here' && Math.hypot(o.x - this.mouth.x, o.z - this.mouth.z) < l.length * 3) ? `Fish are coming. Hold ${F} to open your jaws.` : 'Keep still. Fish will swim past your hole.'; return ''; }
    if (l.eaten < 6) { const h = this.nextHole(), p = this.player.position; if (h >= 0 && Math.hypot(T.holes[h].x - p.x, T.holes[h].z - p.z) < l.length * 1.5 + 14) return `Let go of ${touch ? 'the stick' : 'the keys'} beside the hole, and you slip in backwards.`; return `${touch ? 'Push the stick' : 'Hold <b>W</b>'} to swim. ${key('Space', this.buttons.swim)} takes you up, ${key('E', this.buttons.dig)} down.`; } return '';
  }
  private show(dt: number, playing: boolean): void {
    const { life, player, sea: { hud, community: C } } = this, label = $('energy').firstChild!, T = C.tide, inside = T.under(player.position) > 0, S = this.swallow, air = S ? S.breath : this.breath.left; if (label.nodeValue !== 'Breath') label.nodeValue = 'Breath'; hud.text('stage', life.stage >= GREAT ? `${life.now.name}, ${Math.round(life.length)} cm` : `${life.now.name}, ${Math.round(life.length)} cm`); hud.bar('growth', life.adult ? life.goal : S && life.stage === GREAT ? S.done : clamp(life.food / life.now.food)); hud.flag('growbar', 'ready', false); hud.flag('energy', 'show', playing && life.alive && (!!S || inside || this.breath.left < 0.98)); hud.flag('energy', 'low', air < 0.4); hud.bar('fuel', air);
    hud.flag('moult', 'show', playing && touch); const b = $('moult'), text = S ? 'Gulp' : 'Jaws'; if (b.textContent !== text) b.textContent = text; const tide = { low: 'The poison lies deep', warn: 'The poison stirs', rise: 'The poison is climbing', high: 'The poison stands high', fall: 'The poison is draining' }[T.phase];
    hud.text('state', life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : inside ? 'In the poison' : S ? (S.mood === 'kick' ? 'It kicks' : 'It is limp') : this.hid ? (this.traffic.quiet(this.hole) ? 'Hidden in a hole' : 'Nobody passes here now') : tide); hud.flag('state', 'bad', life.wound > 0 || inside || S?.mood === 'kick'); hud.flag('state', 'good', this.hid && this.traffic.quiet(this.hole) && life.wound <= 0); hud.bar('stamina', this.gape.open > 0.02 ? this.gape.open : player.stamina); hud.flag('effort', 'show', this.gape.open > 0.02 || player.stamina < 0.98); this.pressed = this.sea.controls.holding('KeyF', 'moult'); if (!playing) return; hud.tip(this.advice()); hud.update(dt);
  }
}
