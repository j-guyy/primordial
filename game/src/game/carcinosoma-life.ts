import * as THREE from 'three/webgpu';
import { closest, key, type Sea } from './chapter.ts';
import { CARCINOSOMA_STAGES, worth } from './fezouata.ts';
import { FezouataLife, GUESS } from './fezouata-life.ts';
import type { Hunting } from './stalker.ts';
import { Life, type Saved } from './life.ts';
import { bucks, DRAW, Front, Grip, pay, reach, swift, unseen } from './pounce.ts';
import { Lesson } from './sizes.ts';
import type { Phase } from '../world/storm.ts';
import { clamp, damp, lerp, wrapAngle } from '../core/noise.ts';
import { CarcinosomaBody } from '../creature/carcinosoma.ts';
import { Swimmer, type Fins } from '../creature/swimmer.ts';
import type { Body } from '../world/apart.ts';
import { swimmer } from '../world/bodies.ts';
import type { Dweller } from '../world/dwellers.ts';
import type { FezouataCompany } from '../world/fezouata.ts';
import { SiltWall } from '../world/silt-wall.ts';

const FULL = 25, FINS: Fins = { cruise: 56, dash: 122, turn: 3.3, climb: 46, keel: 1.9, ceiling: 150, dashTime: 1.8, rest: 5, bulk: { front: 12.5, back: 12.5, wide: 5, tall: 1.6 } };
const PREY = ['setapedites', 'marrellid', 'ampyx', 'plumulites', 'selkirkia', 'anacheirurus', 'asaphellus', 'cephalopod', 'drepanoistodus', 'calvapilosa'], SWIMMERS = ['cephalopod', 'drepanoistodus'];
/** The sizes at which it starts to lie in ambush, and to hunt in open water. */
const LURKS = 1, OPEN = 2;
/** How many catches the storm asks for, how many seconds the smell of fresh mud draws others in, and how long it takes to dig in. */
/** How far its sea goes, and how far while it runs from the storm. */
const HOME_SEA = 500, OPEN_SEA = 7800;
const NEED = 10, SMELL = 26, DIG = 0.7;
/** Its hunters come back sooner than those of the others here, and aim ahead of whoever swims straight on. At its two smallest sizes they stare longer first and aim less well, and nobody comes in the first seconds. */
const FIERCE: Record<string, Partial<Hunting>> = { elder: { stare: 1.15, tries: 4, lead: 0.8, leap: 80 }, falciscaris: { stare: 1.5, lead: 0.5 }, scorpion: { length: 85, sight: 190, pace: 44, leap: 215, grasp: 13, stare: 1.25, high: [50, 105], tries: 3, lead: 0.7 } };
/** Below this height the floor hunter rules, and above it the one of the open water. */
const HALFWAY = 48;
const GOLD = new THREE.Color(1, 0.8, 0.36), RED = new THREE.Color(1, 0.32, 0.2), WHITE = new THREE.Color(1, 1, 0.92);

interface Lunge { left: number; x: number; y: number; z: number; prey: Dweller | null; speed: number; unseen: boolean; steep: boolean }
/** One life as a young sea scorpion. It opens its limbs, strikes, and shuts them round the catch. Very small it drops from above, half grown it lies in the mud, nearly grown it stalks swimmers from behind, and full grown it hunts in front of a storm. */
export class CarcinosomaLife extends FezouataLife {
  readonly id = 'carcinosoma'; readonly buttons = { swim: 'Rise', dig: 'Dive', action: 'Strike', dash: 'Dash' }; readonly keys = 'Hold F and let go to strike, Space rise, E dive, Shift dash'; readonly life: Life; readonly player: Swimmer; protected override readonly lesson = new Lesson('carcinosoma'); protected override readonly truce = { miss: 9, bite: 14 };
  private art: CarcinosomaBody; private rivals: Record<string, CarcinosomaBody>; private husk: CarcinosomaBody | null = null; private wall: SiltWall; private ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  held: Dweller | null = null; /** How the catch in its limbs is fighting. */ grip: Grip | null = null; private fought = 0; private eatTime = 0; private was = false; private cool = 0;
  /** How far the limbs are open, 0 to 1, while the key is held; -1 while it is not. */ drawn = -1; /** What a strike would go for. */ mark: Dweller | null = null; lunge: Lunge | null = null;
  private hurry = false; /** A hunter watched it dig in, so the mud does not hide it. */ private watched = false; /** Dug into the mud, and for how long the smell of it still draws others in. */ dug = false; private digging = 0; private smell = 0; private spent = 0; private sly = false; private stroke = 0; private step = 1 / 60; private miss = 0;
  /** Where the camera looks: a little ahead of a fast swimmer, and towards what it is about to strike. */ private gaze = new THREE.Vector3(); private ahead = new THREE.Vector3(); private want = new THREE.Vector3(); private moved = new THREE.Vector3(); private before = new THREE.Vector3();
  /** The storm of the last chapter. */ front: Front | null = null; caught = 0; /** Half of the catches of a run that ended in the silt count for the next one. */ private kept = 0; readonly need = NEED;

  constructor(sea: Sea<FezouataCompany>, saved: Partial<Saved> | null) {
    super(sea, ['elder', 'falciscaris', 'scorpion']); for (const h of this.hunters) { Object.assign(h.mind.how, FIERCE[h.id]); h.local.length = h.mind.how.length; } this.life = new Life(saved, CARCINOSOMA_STAGES); this.player = new Swimmer({ ...FINS }, sea.terrain, sea.solids); this.art = new CarcinosomaBody(sea.texture); this.rivals = { elder: new CarcinosomaBody(sea.texture), scorpion: new CarcinosomaBody(sea.texture) }; this.wall = new SiltWall(sea.texture < 1024);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.955, 1, 64), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide })); this.ring.renderOrder = 50; this.ring.visible = false; this.root.add(this.art.root, ...Object.values(this.rivals).map((r) => r.root), this.wall.mesh, this.ring); this.begin(true);
  }
  get view() { const p = this.player; return { position: this.gaze.copy(p.position).add(this.ahead), yaw: p.yaw, scale: Math.pow((this.life.length / 7.2) * 0.9, 0.86), steps: 0, weight: 0, digging: this.digging > 0 ? 1 : 0, swimming: clamp((p.speed / 40) * (0.55 + 0.8 * this.art.thrust) + (this.lunge ? 0.6 : 0)) }; }
  protected body(): Body { return swimmer(this.player, { player: true, touches: this.lunge?.prey ? [this.lunge.prey] : this.held ? [this.held] : [] }); }
  override get clasped() { return [this.held]; }
  /** The run before the storm goes far beyond the sea it grew up in, where a current would carry it back into the silt. */ private get bound() { return this.roam.edge > HOME_SEA ? this.sea.far : this.sea.near; }
  protected settle(x: number, z: number, yaw: number): void { this.roam.edge = HOME_SEA; this.release(); if (this.life.stage === 0) this.life.grace = Math.max(this.life.grace, 25); this.lunge = this.mark = this.front = null; this.drawn = -1; this.dug = false; this.cool = this.digging = this.smell = this.miss = 0; this.player.size = this.life.length / FULL; this.player.place(x, z, yaw, 2 + this.life.length * 1.1); this.ahead.set(0, 0, 0); this.before.copy(this.player.position); if (this.husk) { this.root.remove(this.husk.root); this.husk = null; } this.wall.update(0, null, this.player.position, this.ground); this.sea.sound.rumble(0); }
  override leave(): void { super.leave(); this.sea.sound.rumble(0); }
  /** Seen from the side it is noticed from far off, and from above hardly at all. */
  protected override get alarm(): number { const L = this.life.length; return (this.dug ? 0.12 : this.hidden && this.life.stage >= LURKS ? 0.2 : 1) * (0.5 + L * lerp(1.7, 0.35, clamp(this.player.altitude / (L * 1.3 + 1.5)))); }
  private release(): void { if (this.held) { this.held.held = false; this.held.fear = 2; } this.held = this.grip = null; }
  protected override fits(id: string): boolean { const L = this.life.length; return id === 'scorpion' ? L > 10 : super.fits(id); }
  /** Opens its limbs and swims off. Whoever was after it takes the catch instead. */
  private letGo(): void {
    const t = this.held; if (!t) return; this.release(); this.cool = 0.6; let taken = false; for (const h of this.hunters) if (h.mind.mood !== 'roam' && !h.after) { h.after = t; t.fear = 0; t.speed = 0; t.timer = 4; taken = true; } if (taken) this.sea.hud.tip('It goes for your catch instead of you.', 4);
  }
  /** Prey that fights can be felt from far off. */
  private alert(): void {
    const p = this.player.position; if (this.life.grace > 0 || this.front) return; for (const h of this.hunters) { if (!this.fits(h.id) || !this.reach(h.id) || h.meal || h.mind.mood !== 'roam') continue; h.keen = true; h.full = Math.min(h.full, 0); h.peace = Math.min(h.peace, 2); h.mind.leave = Math.min(h.mind.leave, 2); h.mind.lead(Math.atan2(p.x - h.mind.x, p.z - h.mind.z), 5); h.mind.rush = 1.2; }
  }
  private suits(t: Dweller): boolean { return PREY.includes(t.id) && t.gone <= 0 && !t.held && worth(t.length, this.life.length) && t.length > this.life.length * 0.1; }
  private get open(): boolean { return this.life.stage >= OPEN; }
  override forage() { return this.held ? null : closest(this.player.position, this.sea.community.small.list.filter((t) => this.suits(t))); }
  protected override freshest() { return this.life.stage === OPEN ? closest(this.player.position, this.sea.community.small.list.filter((t) => t.id === 'cephalopod' && this.suits(t))) : null; }

  /** What a strike would go for: the closest one roughly ahead. Lying in the mud it can turn to any side. */
  target(far = reach(this.life.length, 1)): Dweller | null {
    const p = this.player.position, y = this.player.yaw, L = this.life.length; let best: Dweller | null = null, d = Infinity;
    for (const t of this.sea.community.small.list) { if (!this.suits(t)) continue; const x = t.x - p.x, z = t.z - p.z, flat = Math.hypot(x, z), l = Math.hypot(flat, t.y - p.y); if (l > far) continue; const ahead = flat < L * 0.7 ? 1 : (x * Math.sin(y) + z * Math.cos(y)) / flat; if (ahead < 0.3 && !this.dug) continue; const k = l * (1.7 - 0.7 * ahead) * (t === this.mark ? 0.7 : 1); if (k < d) { d = k; best = t; } } return best;
  }
  /** Whether it would not see a strike coming. */
  blind(t: Dweller): boolean { const p = this.player.position, x = p.x - t.x, z = p.z - t.z, flat = Math.hypot(x, z) || 1; return unseen({ ambush: this.dug || (this.hidden && this.life.stage >= LURKS), flat, drop: p.y - t.y, open: this.open && SWIMMERS.includes(t.id), ahead: (x * Math.sin(t.yaw) + z * Math.cos(t.yaw)) / flat }); }

  protected live(dt: number, playing: boolean): void {
    const { life, player: b, sea } = this, C = sea.community, c = sea.controls, i = c.read(), p = b.position, able = playing && life.alive && !this.dying, L = life.length, S = C.storm; this.step = dt; this.truce.bite = [30, 22][life.stage] ?? 14; for (const h of this.hunters) { const how = FIERCE[h.id]; h.mind.how.stare = how.stare! * ([1.7, 1.35][life.stage] ?? 1); h.mind.how.lead = how.lead! * ([0.45, 0.7][life.stage] ?? 1); } b.size = L / FULL; this.cool -= dt; this.smell -= dt; this.miss -= dt;
    if (!life.alive) { this.release(); this.lunge = this.mark = null; this.drawn = -1; this.dug = false; p.y = Math.max(p.y - dt * 4, this.ground(p.x, p.z) + L * 0.06); this.runStorm(dt, false); return; }
    if (able) { if (sea.calm || life.stage === 0) life.energy = Math.min(1, life.energy + dt * 0.05); else if (life.hunger(dt * (this.front ? 0.3 : 0.75))) { life.alive = true; life.deaths--; this.kill('Starved', `<p>A bigger hunter needs bigger prey, and more of it.</p><p>How long it could go without food is not known, so this end is our guess.</p>${GUESS}`); return; } }
    const dash = able && c.dash, press = able && c.holding('KeyF', 'moult'), down = press && !this.was, shed = life.ready && press && !this.held && !this.lunge && this.drawn < 0; if (life.moult(dt, shed)) this.moulted(); else if (this.held && dash && !this.hurry) this.letGo(); else if (this.held) this.eat(dt, down); else this.aimAt(dt, press && !life.ready && life.soft < 0.45, down);
    this.was = press; this.hurry = dash; if (this.lunge) this.fall(dt); else this.swim(dt, i, able, shed);
    // A storm drags whoever is down in the silt.
    const deep = C.buried(p.y), push = S.push * (0.3 + deep) * 20 * Math.sqrt(b.size) * (this.dug ? 0 : 1); p.x += S.x * push * dt; p.z += S.z * push * dt; if (able && deep > 0.6 && S.push > 0.55 && !this.dug && this.quest !== 1 && life.batter()) { this.hit(); sea.hud.tip('The surge rolled you over the floor. Swim up above the silt when a storm comes, or dig in.', 6); }
    if (!this.dug) this.watched = false; this.hidden = (this.dug && !this.watched) || C.clouded(p) > 0.45; this.state = this.watched ? 'It saw you dig in' : this.dug ? 'Dug into the mud' : this.hidden ? 'Hidden in the mud cloud' : this.grip && !this.grip.end ? 'It is fighting back' : this.held ? 'Eating' : life.soft > 0.15 || life.wound > 0 ? '' : life.energy < 0.25 ? 'Starving' : '';
    if (this.smell > 0 && this.dug) this.draw_in(dt); this.runStorm(dt, able);
  }
  private moulted(): void {
    const { life, sea, player: { position: p } } = this; this.was = true; life.soft = 0.8; life.grace = Math.max(life.grace, 7); for (const h of this.hunters) h.peace = Math.max(h.peace, 14); this.part = 0; sea.sound.cue('crack'); if (this.husk) this.root.remove(this.husk.root); this.husk = this.art.shed(); this.root.add(this.husk.root); this.player.speed += 14; sea.silt.puff(p.x, p.y, p.z, life.length * 0.2, 0.6);
    this.bigger('You have climbed out of your old skin', ['', ' You are soft for a while. Dig into the mud, or keep out of sight.', ' Swimmers up in the open water are worth a chase now.', ''][life.stage]);
  }

  private swim(dt: number, i: { x: number; z: number; swim: boolean; dig: boolean }, able: boolean, shed: boolean): void {
    const { player: b, sea, life } = this, p = b.position, L = life.length, moving = Math.hypot(i.x, i.z) > 0.1, low = b.altitude < L * 0.3 + 1.2;
    if (this.dug && able && (moving || i.swim)) { this.spent += dt; if (this.spent > 0.18) { this.dug = false; sea.silt.puff(p.x, p.y, p.z, L * 0.25, 0.8); } } else this.spent = 0;
    if (able && i.dig && !moving && low && !this.dug && !this.held) { if ((this.digging += dt) > (life.stage >= LURKS ? DIG : 0.35)) { this.digging = 0; this.muddy(); } else if (Math.random() < dt * 14) sea.silt.puff(p.x + (Math.random() - 0.5) * L * 0.7, p.y - L * 0.03, p.z + (Math.random() - 0.5) * L * 0.7, L * 0.16, 0.8); } else this.digging = 0;
    b.pace = (1 - 0.35 * life.soft) * (this.held ? 0.75 : 1) * (this.drawn >= 0 ? lerp(0.8, 0.5, this.drawn) : 1); const up = (i.swim ? 1 : 0) - (i.dig ? 1 : 0), still = shed || !able || this.dug;
    b.update(dt, still ? { x: 0, z: 0, up: this.dying || this.dug ? -1 : 0, dash: false } : { x: i.x, z: i.z, up, dash: sea.controls.dash && this.drawn < 0 }, this.bound);
    // Each stroke gives a push, and stirs the mud when it is close.
    const surge = (this.art.thrust - 0.28) * b.speed * 0.42 * dt; p.x += Math.sin(b.yaw) * surge; p.z += Math.cos(b.yaw) * surge; if (this.art.strokes !== this.stroke) { this.stroke = this.art.strokes; if (b.altitude < L * 0.55 + 1 && b.speed > 6 && !this.dug) for (const s of [1, -1]) sea.silt.puff(p.x + Math.cos(b.yaw) * s * L * 0.3 - Math.sin(b.yaw) * L * 0.1, this.ground(p.x, p.z) + L * 0.03, p.z - Math.sin(b.yaw) * s * L * 0.3 - Math.cos(b.yaw) * L * 0.1, L * 0.13, 0.55); }
  }
  /** Very small, it only beats up the mud and hides in the cloud. Later it digs itself in, and the food in the fresh mud draws others near. */
  muddy(): void {
    const { sea, life, player: { position: p } } = this, L = life.length, y = this.ground(p.x, p.z), lurks = life.stage >= LURKS; sea.sound.cue('eat'); if (!lurks) { this.cloud(p.x, y + L * 0.3, p.z, 4 + L, 9); sea.community.small.scare(p, L * 2); if (this.once('stir')) sea.hud.tip('You have stirred up the mud. Hunters cannot see you in it, but you see no prey either.', 6); return; }
    this.dug = true; this.watched = this.hunters.some((h) => h.mind.mood !== 'roam' && !h.after && !h.meal && Math.hypot(h.mind.x - p.x, h.mind.z - p.z) < h.mind.how.sight * 0.4); this.smell = SMELL; sea.community.small.pasture.drop(p.x, p.z, L * 0.7 + 2); if (this.once('dug')) sea.hud.tip(`Only your eyes show now. The food in the fresh mud draws others in. Hold ${key('F', 'Strike')} when one is near, and let go. Swim off to leave.`, 8);
  }
  /** Whoever feeds on mud comes to have a look. */
  private draw_in(dt: number): void { const p = this.player.position, C = this.sea.community, L = this.life.length; C.small.lure(p, 150, dt); for (const t of C.small.list) { if (!this.suits(t) || t.fear > 0 || SWIMMERS.includes(t.id)) continue; const x = p.x - t.x, z = p.z - t.z, d = Math.hypot(x, z); if (d > 95 || d < L * 0.6) continue; t.goal = Math.atan2(x, z) + Math.sin(t.phase * 0.3) * 0.35; t.speed = Math.max(t.speed, 4 + L * 0.25); if (t.high > 3) t.high = damp(t.high, 1.5, 1, dt); } }
  private cloud(x: number, y: number, z: number, r: number, left: number): void { this.sea.community.murk.push({ x, y, z, r, left }); for (let k = 0; k < 9; k++) { const a = k * 2.4, d = r * 0.6 * Math.sqrt(k / 9); this.sea.silt.puff(x + Math.cos(a) * d, this.ground(x + Math.cos(a) * d, z + Math.sin(a) * d) + r * 0.1 * (k % 3), z + Math.sin(a) * d, r * 0.5, 2.6); } }

  /** Holding the key opens the limbs, and letting go is the strike. */
  private aimAt(dt: number, press: boolean, down: boolean): void {
    if (this.lunge || this.cool > 0) { this.mark = null; this.drawn = -1; return; }
    if (press && (down || this.drawn >= 0)) { this.drawn = clamp(Math.max(0, this.drawn) + dt / DRAW); this.mark = this.target(); } else if (this.drawn >= 0) { const d = this.drawn; this.drawn = -1; if (this.life.soft < 0.45 && this.sea.controls.enabled && !this.life.ready) this.strike(d); } else this.mark = this.target(reach(this.life.length, 1) * 0.9);
  }
  private strike(drawn: number): void {
    const { player: b, life } = this, p = b.position, y = b.yaw, L = life.length, far = reach(L, drawn), t = this.mark = this.target(far), speed = swift(L, drawn); this.sly = this.dug || (this.hidden && life.stage >= LURKS); const hid = t ? this.blind(t) : false; this.cool = 0.55;
    let go = { x: Math.sin(y) * far * 0.6, y: this.dug ? L * 0.3 : -L * 0.4, z: Math.cos(y) * far * 0.6 }; if (t) { const lead = (Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z) / speed) * 0.8; go = { x: t.x + Math.sin(t.yaw) * t.speed * lead - p.x, y: t.y - p.y, z: t.z + Math.cos(t.yaw) * t.speed * lead - p.z }; }
    if (!t) this.refuse();
    // One that sees it coming jumps aside, so the strike goes where it was.
    if (t && !hid) { const side = Math.random() < 0.5 ? 1 : -1; t.fear = 1.4; t.goal = Math.atan2(go.x, go.z) + side * 1.35; t.yaw += wrapAngle(t.goal - t.yaw) * 0.6; t.speed += 12 + t.length * 6; t.timer = 0.1; }
    const d = Math.hypot(go.x, go.y, go.z) || 1; this.dug = false; this.lunge = { left: Math.min(0.75, d / speed + 0.06), x: go.x / d, y: go.y / d, z: go.z / d, prey: t, speed, unseen: hid, steep: -go.y > Math.hypot(go.x, go.z) * 0.55 }; this.sea.sound.thud(0.5, 0, 90);
  }
  /** Says once for each kind why a strike at it comes to nothing. */
  private refuse(): void {
    const p = this.player.position, L = this.life.length, y = this.player.yaw; let near: Dweller | null = null, d = reach(L, 1);
    for (const t of this.sea.community.small.list) { if (t.gone > 0 || t.held || this.suits(t)) continue; const x = t.x - p.x, z = t.z - p.z, flat = Math.hypot(x, z), l = Math.hypot(flat, t.y - p.y) - t.length * 0.5; if (l < d && (flat < L || (x * Math.sin(y) + z * Math.cos(y)) / flat > 0.5)) { d = l; near = t; } }
    if (!near) { if (this.once('empty')) this.sea.hud.tip('Nothing was in reach. Swim closer, until a ring shows round your prey.', 5); return; }
    const big = PREY.includes(near.id) && !worth(near.length, L) && near.length > L * 0.5; if (this.once(`refuse ${near.id}${big}`)) this.sea.hud.tip(`${big ? `This <i>${this.called(near.id)}</i> is too big for you now.` : `You cannot eat <i>${this.called(near.id)}</i>.`} A ring shows round what you can catch.`, 5);
  }
  private fall(dt: number): void {
    const U = this.lunge!, b = this.player, p = b.position, L = this.life.length, C = this.sea.community, go = U.speed * Math.min(dt, U.left); U.left -= dt; p.x += U.x * go; p.y += U.y * go; p.z += U.z * go; const floor = this.ground(p.x, p.z) + FINS.keel * b.size, hit = p.y <= floor + 0.01; p.y = Math.max(p.y, floor); this.bound(p, 0);
    b.velocity.set(U.x * U.speed * 0.3, 0, U.z * U.speed * 0.3); b.speed = U.speed * 0.35; if (Math.hypot(U.x, U.z) > 0.25) b.yaw += wrapAngle(Math.atan2(U.x, U.z) - b.yaw) * Math.min(1, dt * 22); b.pitch = damp(b.pitch, clamp(Math.asin(clamp(U.y, -1, 1)), -1, 0.7), 16, dt);
    const near = (q: Dweller, r: number) => this.suits(q) && Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < L * r + q.length * 0.5, t = U.prey, got = t && near(t, 0.5); if (!got && U.left > 0) return; this.lunge = null;
    const low = hit || p.y - this.ground(p.x, p.z) < L * 0.5 + 1, neat = U.steep || U.unseen; if (low && !neat) { this.cloud(p.x, p.y, p.z, 3 + L * 0.7, 5); C.small.scare(p, L * 4); } else if (low) this.sea.silt.puff(p.x, p.y, p.z, L * 0.3, 0.8);
    if (!got || !t) { this.miss = 0.5; if (t && !U.unseen && this.once('seen')) this.sea.hud.tip(this.open && SWIMMERS.includes(t.id) ? 'It saw you coming and shot away. Get behind it: the ring turns gold.' : 'It saw you coming and jumped aside. Come from steeply above: the ring turns gold.', 7); return; }
    this.held = t; t.held = true; const n = bucks(t.length, L, !U.unseen); this.fought = n; if (n) this.alert(); this.grip = new Grip(n, this.told.has('gripped') ? 0 : 1.4); this.eatTime = lerp(0.55, 1.3, clamp(t.length / L)); this.sea.sound.cue('eat');
    // A very small one can sweep up whatever else sits right there.
    if (this.life.stage === 0 && neat) for (const q of C.small.list.filter((q) => q !== t && q.length < L * 0.3 && near(q, 0.75)).slice(0, 2)) { C.small.take(q); this.score(q, 0, false); }
    if (n && this.once('gripped')) this.sea.hud.tip(`It is strong, and bucks. Press ${key('F', 'Strike')} when the ring has closed, to tighten your grip. Its struggle draws hunters.`, 7);
  }
  private eat(dt: number, down: boolean): void {
    const t = this.held!, g = this.grip!, { player: b, sea, life } = this, L = life.length, s = Math.sin(b.yaw), c = Math.cos(b.yaw), p = b.position, had = g.left; g.update(dt, down); this.mark = null; this.drawn = -1;
    const shake = g.end ? 0 : Math.max(0, 1 - Math.abs(g.ring) * 2.2) * L * 0.05, q = shake * Math.sin(sea.community.time * 46); if (g.left < had) sea.sound.cue('crack'); if (!g.end) { b.yaw += q * 0.05 / L; p.x += c * q * 0.3; p.z -= s * q * 0.3; }
    if (g.end === 'slip') { sea.community.small.hold(t, { x: p.x + s * L * 0.5, y: p.y, z: p.z + c * L * 0.5 }, 1, b.yaw + 0.8); t.goal = b.yaw + (Math.random() - 0.5); this.release(); this.cool = 0.4; sea.hud.tip('It has slipped out of your limbs.', 3); return; }
    if (g.end) this.eatTime -= dt; sea.community.small.hold(t, { x: p.x + s * L * 0.52 + c * q, y: p.y - L * 0.17 + Math.abs(q) * 0.6, z: p.z + c * L * 0.52 - s * q }, clamp(this.eatTime / 0.6, 0.05, 1), b.yaw + 1.4 + q / L * 4); if (this.eatTime > 0) return;
    sea.community.small.take(t); this.held = this.grip = null; if (t.length > 1.5) sea.community.small.pasture.drop(p.x, p.z, 2 + L * 0.3); this.score(t, this.fought, true);
  }
  /** What a catch brings. */
  private score(t: Dweller, fought: number, main: boolean): void {
    const { life, sea } = this, L = life.length, sly = main && this.sly && life.stage >= LURKS, swam = t.id === 'cephalopod' && life.stage >= OPEN; sea.journal.learn(t.id, 1); sea.journal.learn(t.id, 2); life.energy = Math.min(1, life.energy + 0.12 + 0.2 * clamp(t.length / (L * 0.28)));
    if ((sly && life.stage === LURKS) || (swam && life.stage === OPEN)) this.lesson.used(); if (sly && this.once('sly')) sea.hud.tip('It never saw you. A catch from ambush counts double.', 5); if (this.front) { this.caught++; sea.sound.cue('find'); }
    this.part += pay(t.length, L, fought, (sly && life.stage === LURKS) || swam); while (this.part >= 0.999) { this.part = Math.max(0, this.part - 1); this.fed(); }
  }

  protected embark(): void {
    const { life, sea, player: b } = this, p = b.position; life.energy = Math.max(life.energy, 0.8); this.caught = this.kept; this.kept = 0; this.dug = false; this.roam.edge = OPEN_SEA; sea.community.storm.end(); sea.community.storm.wait = 1e4; this.front = new Front(sea.controls.yaw + Math.PI, p, 230); sea.community.small.gather(p.x, p.z, 26, this.roam.far * 0.95, this.roam.edge); sea.sound.cue('danger');
    sea.hud.tip(`The floor is trembling. A storm rolls a wall of silt towards you, and everything runs from it. Swim with them, and catch ${this.caught ? `${NEED - this.caught} more` : NEED} on the way.`, 9);
  }
  /** The wall of silt, and everybody who runs from it. */
  private runStorm(dt: number, able: boolean): void {
    const F = this.front, { sea, life, player: { position: p } } = this, small = sea.community.small; this.wall.update(dt, F, p, this.ground); if (!F) return; this.aim = able && this.quest === 1 ? { way: F.angle, label: 'Away from the storm' } : null; const high = p.y - this.ground(p.x, p.z);
    if (able && !(sea.calm && F.gap(p) < 60)) F.update(dt, p, high); if (able && this.quest === 1 && this.caught >= NEED && high > F.top && F.gap(p) > 40) F.at += 110 * dt; /* nothing is left to do up there but watch it pass */ const g = F.gap(p); sea.sound.rumble(able ? clamp(1 - g / 260) * 0.55 : 0); if (!able) return;
    const s = Math.sin(F.angle), c = Math.cos(F.angle), base = F.across(p), here = F.along(p);
    if (this.quest === 1) small.list.forEach((t, i) => {
      if (t.held || t.gone > 0 || !PREY.includes(t.id) || t.length < life.length * 0.1) return; const d = F.gap(t);
      // Those that it has swallowed, or that the player has left far behind, are replaced by others far ahead, out in the haze.
      if (d < -14 || here - F.along(t) > this.roam.far * 0.85) { const a = here + this.roam.far * (0.92 + 0.1 * Math.random()), q = base + (Math.random() - 0.5) * 170; t.x = a * s + q * c; t.z = a * c - q * s; t.y = this.ground(t.x, t.z) + Math.max(t.length * 0.45, t.high); t.fear = 0; t.speed = 0; return; }
      if (d < 210) { t.fear = Math.max(t.fear, 0.3); if (t.fear < 0.5) t.goal = F.angle + Math.sin(i * 1.7 + F.clock * 0.6) * 0.5; if (!SWIMMERS.includes(t.id)) t.speed = Math.max(t.speed, 11 + (i % 5) * 1.6); }
    });
    if (g < 0 && high < F.top) { p.x += s * 26 * dt; p.z += c * 26 * dt; if (Math.random() < dt * 20) sea.silt.puff(p.x + (Math.random() - 0.5) * 40, p.y + (Math.random() - 0.5) * 16, p.z + (Math.random() - 0.5) * 40, 12, 2); if (F.inside > 2.4 && !sea.calm && this.quest === 1) { this.front = null; this.kept = Math.floor(Math.min(this.caught, NEED) / 2); this.kill('Buried by the storm', `<p>${this.caught >= NEED ? 'One more catch was one too many. ' : ''}The silt closed over you.${this.kept ? ` ${this.kept} of your ${this.caught} catches still count when you try again.` : ''}</p><p>This is how the fossils of this place were laid down: storms far above moved the mud, and it settled on whatever lay below.</p>`); return; } }
    if (this.quest !== 1) { if (g < -260) this.front = null; return; }
    if (this.caught === NEED && this.once('enough' + life.deaths)) { sea.sound.cue('find'); sea.hud.tip(`${NEED} is enough to last through the storm. Climb above the silt and let it pass, or risk one more.`, 7); }
    if (F.above > 2.2) { const n = this.caught; if (n >= NEED) { this.aim = null; sea.sound.rumble(0); this.complete(`<p>You made <b>${n} catches</b> in front of the storm and rose above it${n > NEED ? `, with ${n - NEED} more than you needed` : ''}.</p><p>That storms drove animals ahead of them, and hunters after those, is our guess. That storms buried what is found here is not.</p>`, 'Stay above the silt'); } else { sea.hud.toast(`<b>The storm has passed below you.</b> You have ${n} of ${NEED}. Another one is coming.`, 6); this.front = null; this.embark(); this.caught = n; this.front!.at -= 60; } }
  }
  protected stormy(phase: Phase): void { const { hud, sound } = this.sea; if (phase === 'warning' && this.quest !== 1) { sound.cue('danger'); hud.tip('The light is going. A storm will stir up the mud: be above it when it comes, or dig in.', 7); } if (phase === 'surge') hud.tip('Silt is rolling over the floor. It has a top: climb out of it.', 6); if (phase === 'clearing' && this.quest !== 1) hud.tip('The silt settles. It has buried some, and uncovered food for others.', 5); }
  protected escape(id: string): string { return id === 'elder' ? (this.life.stage >= LURKS ? 'Dig into the mud before it is close, or turn aside when it shoots forward.' : 'Stir up the mud, or turn aside when it shoots forward.') : id === 'scorpion' ? 'It hunts in the open water. Get down to the floor, or turn aside when it shoots forward.' : 'It rakes along the floor. Climb out of its way.'; }
  protected override reach(id: string): boolean { return !this.front && (id === 'falciscaris' ? this.player.altitude < HALFWAY + 14 : id !== 'scorpion' || this.player.altitude > HALFWAY - 14); }
  protected override menace(): [number, number] { const F = this.front; if (!F || this.quest !== 1) return [0, 0]; return [clamp(1 - F.gap(this.player.position) / 150) * 0.95, F.angle + Math.PI]; }

  protected advice(threat: number): string {
    const { life, player: b } = this, C = this.sea.community, F = key('F', 'Strike'), t = this.mark, lurks = life.stage >= LURKS;
    if (this.quest === 1 && this.front) { const g = this.front.gap(b.position); return g < 0 && b.altitude < this.front.top ? `The silt has you. Hold ${key('Space', 'Rise')}!` : this.caught >= NEED ? `${this.caught} caught. Hold ${key('Space', 'Rise')} and climb above the silt, or risk one more.` : `Caught ${this.caught} of ${NEED}. ${g < 45 ? `Too close! Hold ${key('Space', 'Rise')} and let it pass below. You keep your catches.` : 'Keep ahead of the silt.'}`; }
    if (threat > 0.1 && this.held) return `Let go of your catch with ${key('Shift', 'Dash')}, and it takes that instead of you.`; if (this.watched) return 'It saw you dig in. Swim off to the side!';
    if (this.grip && !this.grip.end) return this.grip.now ? `${F} now!` : 'Hold on. Wait for the ring to close.';
    if (threat > 0.3) return this.hidden ? 'It cannot see you here. Keep still.' : b.altitude < life.length * 2 + 4 ? `Hold ${key('E', 'Dive')} on the mud to ${lurks ? 'dig in' : 'stir it up, and hide in it'}, or dodge sideways when it shoots forward.` : 'Dodge sideways when it shoots forward.'; if (C.buried(b.position.y) > 0.4 && !this.dug) return `Climb out of the silt. Hold ${key('Space', 'Rise')}.`; if (life.ready) return `You have outgrown your skin. Hold ${F} to climb out of it.`; if (life.soft > 0.3) return 'Your new skin is soft. You cannot catch anything until it hardens.'; if (life.adult) return 'You are full grown.'; if (life.energy < 0.3) return 'You are starving. Catch something soon.';
    if (this.dug) return this.smell > 0 ? (t ? `Something is coming. Hold ${F}, then let go.` : 'Keep still. The smell of the mud draws others in.') : 'Nothing new will come here. Swim off and dig in somewhere else.';
    if (life.stage === 0 && life.food < 3) return !t ? 'Swim up to a small animal. A ring shows round each one that you can catch.' : this.blind(t) ? `The ring is gold: it does not see you. Hold ${F} to open your limbs, and let go to strike.` : `The ring is red: it would see you. Hold ${key('Space', 'Rise')} until you are steeply above it.`; return '';
  }

  private watch(dt: number): void {
    const p = this.player.position, v = this.moved.copy(p).sub(this.before).divideScalar(Math.max(dt, 1e-3)).clampLength(0, 60 + 5 * this.life.length), t = this.held ? null : this.lunge?.prey ?? this.mark, w = this.want.copy(v).multiplyScalar(0.1); this.before.copy(p); if (this.dug) w.set(0, 0, 0); if (t && this.life.alive) { const k = Math.min(this.lunge ? 0.9 : this.drawn >= 0 ? 0.5 : 0.3, ((this.lunge ? 7 : 2.4) * this.view.scale) / (Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z) || 1)); w.x += (t.x - p.x) * k; w.y += (t.y - p.y) * k; w.z += (t.z - p.z) * k; } this.ahead.lerp(w, 1 - Math.exp(-(this.lunge ? 26 : 9) * dt));
  }
  protected draw(): void {
    this.watch(this.step);
    const { player: b, life, step: dt } = this, p = b.position, L = life.length, calm = b.speed / (FINS.cruise * Math.sqrt(b.size)), stand = !this.lunge && this.drawn < 0 && b.altitude < L * 0.16 + 0.5 ? 1 : 0;
    const m = { x: p.x, y: p.y, z: p.z, length: L, yaw: b.yaw, pitch: b.pitch, roll: life.alive ? -clamp(b.turn * 0.17, -0.55, 0.55) : 0.7, speed: this.lunge ? 0.2 : Math.max(calm, Math.abs(b.velocity.y) / 40), turn: clamp(b.turn / 2.4, -1, 1), dash: b.dashing, open: this.lunge ? 1 : this.drawn >= 0 ? 0.35 + 0.65 * this.drawn : 0, grip: this.held ? 1 : this.miss > 0.15 ? 0.8 : 0, stand, dug: this.dug ? 1 : this.digging > 0 ? 0.4 : 0, soft: clamp(life.soft * 1.2 + (life.moulting > 0 ? life.moulting * 0.3 : 0)), alive: life.alive }; this.art.place(m); this.art.update(dt, m);
    for (const h of this.hunters ?? []) { const body = this.rivals[h.id]; if (!body) continue; h.flock.mesh.visible = false; const k = h.mind, on = h.local.y > -800, dart = k.mood === 'dart'; body.root.visible = on; if (on) { const r = { x: k.x, y: k.y, z: k.z, length: h.local.length, yaw: k.yaw, pitch: k.pitch, roll: k.lean, turn: clamp(k.turn / 1.4, -1, 1), speed: clamp(k.speed / (h.mind.how.pace * 1.2), 0.25, 1.2), dash: dart, open: k.mood === 'notice' ? 0.8 : dart && !h.meal ? 1 : 0, grip: h.meal ? 1 : 0 }; body.place(r); body.update(dt, r); } }
    if (this.husk) { const o = this.husk.root, y = this.ground(o.position.x, o.position.z) + o.scale.x * 0.8; o.position.y = Math.max(y, o.position.y - dt * 5); if (o.position.y > y) { o.rotation.z += dt * 0.12; } else o.rotation.x = damp(o.rotation.x, 0, 2, dt); if (Math.hypot(o.position.x - p.x, o.position.z - p.z) > this.roam.far) { this.root.remove(o); this.husk = null; } }
    // The ring round what it would strike: gold if that does not see it, red if it does, and closing while a catch bucks.
    const R = this.ring, M = R.material, g = this.grip, t = this.held ?? this.mark, buck = !!(this.held && g && !g.end); R.visible = !!t && life.alive && document.body.classList.contains('playing') && (buck || (!this.held && !this.lunge && !!this.mark)); if (!R.visible || !t) return;
    const size = Math.max(t.length * 0.62, L * 0.16); R.position.set(t.x, t.y, t.z); R.lookAt(this.eye); if (buck) { const k = g!.ring; R.scale.setScalar(size * (1.1 + 1.1 * Math.max(0, k))); M.color.copy(g!.now ? GOLD : WHITE); M.opacity = g!.now ? 1 : 0.65; } else { const hid = this.blind(t); R.scale.setScalar(size * (1.25 - 0.25 * Math.max(0, this.drawn))); M.color.copy(hid ? GOLD : RED); M.opacity = this.drawn >= 0 ? 0.95 : 0.38; }
  }
  override swept(dt: number, x: number, z: number, speed: number, time: number): void { this.step = dt; super.swept(dt, x, z, speed, time); }
}
