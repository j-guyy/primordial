import * as THREE from 'three/webgpu';
import { key, type Sea } from './chapter.ts';
import { AEGIROCASSIS_STAGES } from './fezouata.ts';
import { FezouataLife, GUESS, type Self } from './fezouata-life.ts';
import { Feeder, spread } from './clouds.ts';
import { Life, type Saved } from './life.ts';
import { River, Swarm } from './swarm.ts';
import { Lesson } from './sizes.ts';
import type { Phase } from '../world/storm.ts';
import { clamp, damp, rng } from '../core/noise.ts';
import { fezouataFlock } from '../creature/fezouata.ts';
import type { Body } from '../world/apart.ts';
import type { FezouataCompany, Net } from '../world/fezouata.ts';

const SHOAL = [1, 0.62, 0.5], FAST = [0.55, 0.86, 0.95], /** Where each swimmer of a swarm keeps, and each speck of fast water. */ SEATS = ((r) => Array.from({ length: 480 }, () => [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1, r()]))(rng(12));
/** Food per meal, how long the last journey is, and how many meals the bloom asks for. */
const WHIRLS = 1, TASTES = 2, /** How long a small bloom lasts, and the pause before the next, in seconds. */ LASTS = 60, WAIT = 14, MEAL = 1.7, JOURNEY = 8000, FEAST = 14;

/** One life as Aegirocassis: it sweeps drifting clouds of food with its net, hides in them while small, and at last crosses the open sea to a great bloom. */
export class AegirocassisLife extends FezouataLife {
  readonly id = 'aegirocassis'; readonly buttons = { swim: 'Up', dig: 'Down', action: 'Net', dash: 'Surge' }; readonly keys = 'Shift surge, F net, Space up, E down'; readonly life: Life; readonly feeder = new Feeder(20); private art = fezouataFlock('aegirocassis', 1, 1.6); private net: Net = { x: 0, y: 0, z: 0, reach: 11, pull: 0, slow: 1 }; private was = false; private empty = 0; private hum = 0; private place = { x: 0, z: 0, feast: 0, far: 0 }; private shown = new THREE.Vector3();
  protected override readonly lesson = new Lesson('aegirocassis'); /** How well it whirls the food together, 0 to 1. */ private whirl = 0; private bend = 0; /** A bloom that comes and goes. */ private treat = { x: 0, z: 0, left: 0, wait: 0, in: 0 };
  /** A knot of small swimmers to chase, how many were caught in a row, and how long that still counts. */ private swarm = new Swarm(); private row = 0; private rush = 0; private caught = 0; /** Seconds that the swarm has been pointed out in vain; below 0 while nobody mentions it. */ private urged = 0; private flowing: River | null = null; private carried = 0;
  /** Long enough for a wound to matter: a second bite can come before it has healed. */ protected override readonly truce = { miss: 26, bite: 28 };
  readonly player: Self; override readonly roam = { near: 20, far: 200, edge: 8200 };
  constructor(sea: Sea<FezouataCompany>, saved: Partial<Saved> | null) { super(sea, ['falciscaris', 'scorpion']); this.life = new Life(saved, AEGIROCASSIS_STAGES); const f = this.feeder, position = new THREE.Vector3(); this.player = { position, get yaw() { return f.yaw; }, set yaw(v: number) { f.yaw = v; }, get altitude() { return position.y - sea.terrain.height(position.x, position.z); } }; this.root.add(this.art.mesh); this.begin(true); }
  get view() { return { position: this.player.position, yaw: this.feeder.yaw, scale: this.life.length / 5.8, steps: 0, weight: 0, digging: 0, swimming: clamp(this.feeder.speed / (46 * this.feeder.quick)) * 0.8 }; }
  protected override far(): void { this.roam.far = 130 + 26 * this.view.scale; this.roam.near = 20 + this.life.length; }
  protected body(): Body { const f = this.feeder, L = f.length, p = this.player.position; return { at: p, x: p.x, y: p.y, z: p.z, yaw: f.yaw, pitch: f.pitch, front: L * 0.5, back: L * 0.5, wide: L * 0.13, tall: L * 0.09, player: true }; }
  protected settle(x: number, z: number, yaw: number): void {
    const f = this.feeder, C = this.sea.community, L = f.length = this.life.length; Object.assign(f, { fuel: 0.7, clog: 0, open: true, net: 1, shaking: 0, breath: 1, surging: false, speed: 0, rise: 0, turn: 0, pitch: 0, eaten: 0, burn: 1 }); this.empty = 0; C.cast(L, { x, z }, this.life.stage >= 2, true); C.clouds.extra.length = 0; this.swarm.wait = 3; this.row = this.rush = 0; this.flowing = null;
    // It starts at the end of the first cloud, looking along it. The smallest starts right inside, where nothing sees it.
    const c = C.clouds.near({ x, y: 0, z }, C.time).find((c) => c.key === '1 0 0')!, a = c.nodes[1], b = c.nodes[3], l = Math.hypot(a.x - b.x, a.z - b.z), back = this.life.stage ? 130 * C.clouds.S : 0; f.x = a.x + (a.x - b.x) / l * back; f.z = a.z + (a.z - b.z) / l * back; f.y = a.y; f.yaw = l ? Math.atan2(b.x - f.x, b.z - f.z) : yaw; this.player.position.set(f.x, f.y, f.z); this.shown.copy(this.player.position);
  }
  override forage() { const C = this.sea.community, p = this.player.position; let best = null as { x: number; y: number; z: number } | null, d = 1e9; for (const c of C.clouds.near(p, C.time)) if (!c.silt && c.rich > 0.5) c.nodes.forEach((n, i) => { const flat = Math.hypot(n.x - p.x, n.z - p.z), ahead = ((n.x - p.x) * Math.sin(this.feeder.yaw) + (n.z - p.z) * Math.cos(this.feeder.yaw)) / (flat || 1), /* What is eaten bare is no food, and what lies ahead is reached sooner than what lies behind. */ l = Math.hypot(flat, (n.y - p.y) * 2) / Math.max(0.2, c.left[i]) * (c.left[i] < 0.35 ? 9 : 1) * (1 - 0.3 * ahead); if (l < d) { d = l; best = n; } }); return best; }

  protected override freshest() { return this.life.stage === WHIRLS ? this.forage() : null; }
  /** At its third size far-off blooms draw it. Each one fades after a while, and another begins elsewhere. */
  private lured(dt: number): number {
    const T = this.treat, C = this.sea.community, p = this.player.position, S = C.clouds.S; if (this.life.stage !== TASTES || this.quest || C.changing) { if (T.left > 0) { T.left = 0; C.clouds.extra.length = 0; this.flowing = null; } if (!this.quest) this.aim = null; T.wait = 5; return 1; }
    if (T.left <= 0) { this.aim = null; if ((T.wait -= dt) > 0) return 1; const a = Math.atan2(-p.x, -p.z) + (Math.random() - 0.5) * (Math.hypot(p.x, p.z) > 3000 ? 1.5 : 6.28), d = S * 720; Object.assign(T, { x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d, left: LASTS, in: 0 }); C.clouds.bloom(T.x, T.z, 3); this.flowing = new River(p, { x: T.x, y: C.clouds.level(1), z: T.z }, this.life.length, a); this.sea.sound.cue('find'); }
    T.left -= dt; if (T.left < 9) for (const c of C.clouds.extra) for (let n = 0; n < c.left.length; n++) c.left[n] *= Math.exp(-0.45 * dt); if (T.left <= 0) { T.wait = WAIT; C.clouds.extra.length = 0; this.aim = this.flowing = null; return 1; }
    const far = Math.hypot(T.x - p.x, T.z - p.z), near = far < S * 330; this.aim = near ? null : { way: this.course(T), label: `Bloom${this.rises(C.clouds.level(1))}, fades in ${Math.ceil(T.left)} s` }; if (!near) return 1; if (this.feeder.rate > 0.1 && (T.in += dt) > 2) this.lesson.used(); return 2;
  }
  /** Circling in a thick cloud gathers the food. It has to keep turning the same way. */
  private spin(dt: number): number {
    const f = this.feeder, most = Feeder.TURN * 0.8 / f.slow, way = Math.sign(f.turn); if (way !== this.bend) { this.bend = way; this.whirl *= 0.3; } const on = this.life.stage >= WHIRLS && Math.abs(f.turn) > most * 0.42 && f.rate > 0.08;
    this.whirl = clamp(this.whirl + dt * (on ? 0.45 : -0.7)); if (this.whirl > 0.9 && this.life.stage === WHIRLS) this.lesson.used(); return 1 + 1.6 * this.whirl;
  }

  protected live(dt: number, playing: boolean): void {
    const { life, feeder: f, sea } = this, C = sea.community, c = sea.controls, i = c.read(), p = this.player.position, able = playing && life.alive && !this.dying;
    // Whatever pushed it since the last frame has moved it.
    f.x += p.x - this.shown.x; f.y += p.y - this.shown.y; f.z += p.z - this.shown.z; f.length = life.length; f.low = this.ground(f.x, f.z) + f.length * 0.24; f.burn = sea.calm ? 0 : (0.7 + 0.13 * life.stage) * (this.quest === 1 ? 0.6 : life.adult ? 0.4 : 1) * (f.fuel < 0.25 ? 0.6 : 1); /* a starving body saves what it can, which leaves time to find a cloud */
    const press = able && c.holding('KeyF', 'moult'); if (press && !this.was && (f.open || f.shaking <= 0)) { f.toggle(); if (!f.open && f.clog > 0.15) { sea.sound.cue('eat'); sea.silt.puff(f.mouth.x, f.mouth.y, f.mouth.z, f.length * 0.1, 1); } } this.was = press;
    if (this.dying) { f.y = damp(f.y, f.low, 0.45, dt); f.open = false; f.net = damp(f.net, 0.2, 1, dt); f.speed = damp(f.speed, 0, 0.5, dt); f.x += Math.sin(f.yaw) * f.speed * dt; f.z += Math.cos(f.yaw) * f.speed * dt; f.phase += dt * 0.5; } else if (life.alive) f.update(dt, able ? { x: i.x, z: i.z, up: (i.swim ? 1 : 0) - (i.dig ? 1 : 0), surge: c.dash } : { x: 0, z: 0, up: 0 }, C.clouds, C.time, able); else { f.y = Math.max(f.low, f.y - dt * 3 * f.quick); f.net = damp(f.net, 0.3, 1, dt); }
    const S = C.storm, deep = C.buried(f.y); f.clog = clamp(f.clog + deep * f.net * dt * 0.16); const push = S.push * (0.25 + deep) * 13 * f.quick; f.x += S.x * push * dt; f.z += S.z * push * dt; if (life.alive && !this.dying) this.carry(dt); p.set(f.x, f.y, f.z); sea.far(p, 0); f.x = p.x; f.z = p.z; this.shown.copy(p);
    const m = f.mouth, t = C.clouds.taste(p, C.time); Object.assign(this.net, m, { reach: f.length * 0.55, pull: f.net * clamp(f.speed / (10 * f.quick)) * (life.alive ? 1 : 0), slow: f.slow }); C.nets.length = 0; C.nets.push(this.net); for (const d of C.drift.near()) if (d.net > 0.3) C.nets.push({ x: d.x + Math.sin(d.yaw) * d.length * 0.42, y: d.y, z: d.z + Math.cos(d.yaw) * d.length * 0.42, reach: d.length * 0.5, pull: d.net * 0.5, slow: Math.pow(d.length / 20, 0.36) });
    this.hidden = life.length < 120 && t.thick > 0.3; this.state = this.hidden ? 'Hidden in the cloud' : f.shaking > 0 ? 'Shaking the net clean' : f.clog > 0.55 ? 'Net clogged' : f.fuel < 0.2 ? 'Starving' : this.whirl > 0.4 ? 'Whirling up food' : this.carried > 0.5 ? 'Carried by fast water' : f.breath < 0.3 && !f.surging ? 'Out of breath' : ''; life.energy = f.fuel; this.hum = damp(this.hum, able ? f.rate : 0, 8, dt); sea.sound.flow(clamp(this.hum * 1.6), clamp(this.hum)); if (!able) return;
    if (f.fuel < 0.6 && f.rate < 0.03 && !sea.calm && this.once('burns')) sea.hud.tip('Your stored food falls all the time, even while you hang still: a body this large keeps burning it. Swim through a cloud with your net open to fill it up.', 8);
    if (f.fuel <= 0 && !sea.calm) { if (this.empty === 0) sea.hud.tip('You have used up everything you had stored. Find a thick cloud quickly.', 6); this.empty += dt; if (this.empty > 20) this.kill('Starved', `<p>A net this large only pays where the food is thick.</p><p>${life.stage > 1 ? 'The larger you grow, the more you need. ' : ''}How long it could go without food is not known, so this end is our guess.</p>${GUESS}`); } else this.empty = Math.max(0, this.empty - dt * 4);
    const gain = this.spin(dt) * this.lured(dt); f.fuel = Math.min(1, f.fuel + f.rate * (gain - 1) * 0.02 * dt); this.part += f.rate * gain * dt / (MEAL * (1 + 0.12 * life.stage)); while (this.part >= 1) { this.part--; this.fed(); if (this.quest === 1 && this.near) this.place.feast++; }
    if (life.ready && !C.changing) { life.grow(); this.part = 0; C.cast(life.now.length, p, life.stage >= 2); this.bigger('Grown', [``, ` A larger hunter has its eye on you now. Cross open water with the net shut.`, ` Nothing here hunts you any more. Now it is hunger that hurries you.`, ``][life.stage]); }
    if (this.quest === 1) this.travel(); this.chase(dt);
  }
  /** Fast water takes it along, and draws it gently towards the middle. */
  private carry(dt: number): void { const f = this.feeder, r = this.flowing?.at(f); this.carried = damp(this.carried, r?.on ?? 0, 3, dt); if (!r || r.on <= 0) return; const v = this.flowing!.pace * r.on * dt; f.x += r.x * v + (r.middle.x - f.x) * 0.5 * r.on * dt; f.z += r.z * v + (r.middle.z - f.z) * 0.5 * r.on * dt; f.y += (r.middle.y - f.y) * 0.8 * r.on * dt; }
  /** The way to a far place: along the river, once that is near. */
  private course(to: { x: number; z: number }): number { const p = this.player.position, r = this.flowing?.at(p); const q = r && r.part < 0.94 ? r.ahead : to; return Math.atan2(q.x - p.x, q.z - p.z); }
  /** Where the fast water runs, if it is above or below. */
  private higher(): string { const p = this.player.position, r = this.flowing?.at(p); return !r || r.on > 0.3 || r.part > 0.94 ? '' : `Fast water${this.rises(r.middle.y)}`; }
  /** Whether something is far above or below, in words. */
  private rises(y: number): string { const up = y - this.player.position.y, S = this.sea.community.clouds.S; return up > S * 24 ? ', higher up' : up < -S * 24 ? ', lower down' : ''; }
  /** Whether to point a swarm out: not to a hungry player, who needs a cloud first, and not for ever to one who cannot catch it. */
  private get lures(): boolean { return this.swarm.here && !this.quest && !this.life.adult && (this.life.stage > 0 || this.life.food >= 3) && this.caught < 3 && this.urged >= 0 && this.feeder.fuel > 0.4 && !this.lesson.open; }
  /** Swarms of small swimmers. Each one caught soon after the last is worth more. */
  private chase(dt: number): void {
    const { life, feeder: f, swarm: s, sea } = this, C = sea.community, S = C.clouds.S; this.rush = Math.max(0, this.rush - dt); if (this.rush <= 0) this.row = 0; if (life.food < 3 && life.stage === 0) return; if (this.quest === 2 || sea.calm) return;
    const low = Math.max(f.low ?? 0, C.storm.murk > 0.15 ? C.top + f.length * 0.3 : 0, S * 45), high = S * 220;
    if (s.update(dt, { mouth: f.mouth, x: f.x, y: f.y, z: f.z, yaw: f.yaw, length: f.length, quick: f.quick, net: f.net }, low, high)) {
      this.row = Math.min(3, this.row + 1); this.rush = 30; this.caught++; this.urged = 0; f.fuel = Math.min(1, f.fuel + 0.3); sea.sound.cue('eat'); if (this.row > 1) sea.sound.cue('find'); sea.hud.toast(`<b>Swarm caught</b>${this.row > 1 ? ` ${this.row} in a row, worth ${this.row + 1} mouthfuls.` : ' Worth 2 mouthfuls. Catch another soon and it is worth more.'}`, 3);
      for (let i = 0; i <= this.row && !life.ready; i++) { this.fed(); if (this.quest === 1 && this.near) this.place.feast++; }
    }
    if (this.lures && !this.aim) { this.aim = { way: Math.atan2(s.x - f.x, s.z - f.z), label: `Swarm${this.rises(s.y)}` }; if ((this.urged += dt) > 30) this.urged = -40; } else if (this.urged < 0) this.urged = Math.min(0, this.urged + dt);
  }
  /** Draws the swarm, which flickers as it turns, and the streaks of the fast water. */
  private glitter(): void {
    const C = this.sea.community, G = C.glints, s = this.swarm, S = C.clouds.S, t = C.time, half = G.count >> 1; if (s.here && this.life.alive && (this.life.stage || this.life.food >= 3)) { const n = Math.min(300, half), r = S * (15 + 13 * s.fear), fx = Math.sin(s.yaw), fz = Math.cos(s.yaw); for (let i = 0; i < n; i++) { const q = SEATS[i], w = i * 1.7, a = q[0] * r * (1 + s.fear), b = q[2] * r * 0.75, j = S * 2.2; G.add(s.x + fx * a + fz * b + Math.sin(t * 5 + w) * j, s.y + q[1] * r * 0.62 + Math.sin(t * 4.3 + w * 2) * j, s.z + fz * a - fx * b + Math.cos(t * 4.6 + w) * j, S * (0.75 + 0.75 * q[3]), SHOAL, 0.5 + 0.5 * Math.sin(t * 7 + w)); } }
    const R = this.flowing; if (!R) return; const L = R.points, me = R.at(this.player.position), n = Math.min(half, 540), from = me.part * (L.length - 1), span = Math.min(16, L.length - 1);
    for (let i = 0; i < n; i++) { const q = SEATS[i % SEATS.length], lane = i % 45, e = SEATS[lane], tail = Math.floor(i / 45), l = Math.hypot(L[1].x - L[0].x, L[1].z - L[0].z), u = ((e[3] * span + t * R.pace * 1.35 / l) % span) - tail * (S * 3 / l), at = Math.floor(from) - 4 + u; if (at < 0 || at >= L.length - 1) continue; const k = Math.floor(at), h = at - k, a = L[k], b = L[k + 1], w = R.wide * 0.85, fade = clamp(u / 2) * clamp((span - u) / 5); G.add(a.x + (b.x - a.x) * h + e[0] * w, a.y + (b.y - a.y) * h + e[1] * w * 0.6, a.z + (b.z - a.z) * h + e[2] * w, S * 1.7 * (1 - tail * 0.075) * (0.8 + 0.4 * q[3]), FAST, 0.8 * fade * (1 - tail * 0.09)); }
  }
  private get near(): boolean { const p = this.player.position; return Math.hypot(this.place.x - p.x, this.place.z - p.z) < 420 * spread(210); }
  protected embark(): void {
    const { sea, player: { position: p } } = this, C = sea.community, d = Math.hypot(p.x, p.z), f0 = { x: p.x, z: p.z }, way = d > 300 ? Math.atan2(-p.x, -p.z) + (Math.random() - 0.5) * 0.4 : Math.random() * 6.28, far = Math.min(JOURNEY, 6600 + d); this.place = { x: p.x + Math.sin(way) * far, z: p.z + Math.cos(way) * far, feast: 0, far }; for (const w of ['gale', 'there']) this.told.delete(w); this.feeder.fuel = Math.max(this.feeder.fuel, 0.7);
    const go = () => { if (C.changing) { this.after(go, 1); return; } C.clouds.bloom(this.place.x, this.place.z, 9); C.drift.bloom = this.place; this.flowing = new River({ ...f0, y: C.clouds.level(1) }, { x: this.place.x, y: C.clouds.level(1), z: this.place.z }, this.life.length, way); }; go(); sea.hud.tip('A taste in the water, very faint: somewhere far off, a great bloom. A river of fast water runs that way. Get into it and let it carry you.', 9);
  }
  private travel(): void {
    const { sea, player: { position: p }, place: P } = this, C = sea.community, left = Math.hypot(P.x - p.x, P.z - p.z), S = C.storm, lost = S.phase === 'surge'; const food = this.near && !lost && this.feeder.rate < 0.1 ? this.forage() : null; this.aim = food ? { way: Math.atan2(food.x - p.x, food.z - p.z), label: `Thick food${this.rises(food.y)}` } : this.near || lost ? null : { way: this.course(P), label: this.higher() || `Bloom, ${(left / 100).toFixed(0)} m` };
    if (left < P.far * 0.55 && left > P.far * 0.2 && this.once('gale')) S.start(); if (this.near && this.once('there')) { sea.sound.cue('find'); sea.hud.tip('The bloom. Others of your kind are already here, turning through it. Feed among them.', 8); }
    if (P.feast >= FEAST) this.complete('<p>You found the bloom, and fed among giants like yourself.</p><p>They were some of the largest animals of their time, and they lived on some of the smallest. Whether they ever gathered like this is our guess.</p>', 'Stay at the bloom');
  }
  protected stormy(phase: Phase): void { const { hud, sound } = this.sea; if (phase === 'warning') { sound.cue('danger'); hud.tip('The light is going. A storm is coming, and it will stir up the mud below you. Swim up.', 7); } if (phase === 'surge') hud.tip(this.quest ? 'The trail is broken. Climb above the silt, and wait for the water to settle.' : 'Silt fills the water near the floor and clogs your net. Climb above it.', 6); if (phase === 'clearing') hud.tip(this.quest ? 'The silt is sinking, and the taste of the bloom is back. Swim on.' : 'The silt is sinking back.', 5); }
  protected override reach(id: string): boolean { return id !== 'falciscaris' || this.player.altitude < 170; }
  protected escape(id: string): string { return id === 'falciscaris' ? 'Get into a cloud, or climb: it keeps near the mud.' : 'Get into a thick cloud and it will lose you.'; }
  protected override gauge() { return { label: 'Stored food', level: this.feeder.fuel, show: true }; }
  protected advice(threat: number): string {
    const { life, feeder: f } = this, C = this.sea.community, net = key('F', 'Net'); if (threat > 0.3) return this.hidden ? 'It cannot see you in here. Stay in the thick of the cloud.' : 'Hide in the nearest cloud.'; if (f.clog > 0.5) return `Your net is clogged. Press ${net} to shut it and shake it clean, then ${net} again to open it.`; if (C.buried(f.y) > 0.3) return `Climb above the silt. Hold ${key('Space', 'Up')}.`;
    if (this.lures) return this.caught ? `Swarms caught one after another are worth more each time. ${key('Shift', 'Surge')} is fast, but takes your breath.` : `A pink swarm! It scatters from an open net. Come close with the net shut, then open it with ${net} and surge with ${key('Shift', 'Surge')}.`;
    if (!f.open && f.shaking <= 0) return f.rate === 0 && C.clouds.taste(f.mouth, C.time).food > 0.15 ? `Food all round you. Press ${net} to open the net.` : `Net shut: you swim faster, but catch nothing. ${net} opens it.`; if (this.quest === 1) return this.near ? `Feed at the bloom: ${this.place.feast} of ${FEAST}` : `Stay in the pale, fast water: it doubles your speed. ${key('Space', 'Up')} and ${key('E', 'Down')} keep you in the middle of it.`; if (life.adult) return 'You are full grown.';
    if (life.stage === 0 && life.food < 2) return 'Swim along the middle of the cloud. Food flows into your net as you move.'; if (life.stage === 0 && life.food < 5) return 'Follow the bend of the cloud. The hum rises where food is thick.'; if (life.stage === 0 && life.food < 9) return `Clouds drift at three heights. Hold ${key('Space', 'Up')} to rise, and ${key('E', 'Down')} to sink.`; if (f.rate < 0.02 && f.fuel < 0.35) return 'Look for the floating colonies: they gather where the food is thickest.'; if (life.stage === 1 && life.food >= 12 && life.food < 16) return `Between clouds, shut the net with ${net} to swim faster.`; return '';
  }
  protected draw(): void { if (document.body.classList.contains('playing')) this.glitter(); const { feeder: f, life } = this, L = f.length, shake = f.shaking > 0 ? 0.1 * Math.sin(f.shaking * 40) : 0, roll = life.alive ? clamp(-f.turn * 0.35 * f.slow, -0.4, 0.4) : 0.5, bend = clamp(-f.turn * 0.12, -0.16, 0.16); this.art.set(0, this.player.position, L, f.yaw, f.pitch, f.phase * 2.4, life.alive ? 0.55 + 0.4 * clamp(f.speed / (20 * f.quick)) : 0.05, f.net + shake, bend, roll); }
}
