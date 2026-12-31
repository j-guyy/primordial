import { closest, key, type Sea } from './chapter.ts';
import { CARCINOSOMA_STAGES, clean, worth } from './fezouata.ts';
import { FezouataLife, GUESS } from './fezouata-life.ts';
import { Life, type Saved } from './life.ts';
import { Lesson } from './sizes.ts';
import type { Phase } from '../world/storm.ts';
import { clamp, damp, lerp } from '../core/noise.ts';
import { fezouataFlock } from '../creature/fezouata.ts';
import { Swimmer, type Fins } from '../creature/swimmer.ts';
import type { Body } from '../world/apart.ts';
import { swimmer } from '../world/bodies.ts';
import type { Dweller } from '../world/dwellers.ts';
import type { FezouataCompany } from '../world/fezouata.ts';

const FULL = 25, FINS: Fins = { cruise: 42, dash: 92, turn: 2.8, climb: 34, keel: 1.5, ceiling: 95, dashTime: 1.8, rest: 5, bulk: { front: 12.5, back: 12.5, wide: 4, tall: 1.6 } };
const PREY = ['setapedites', 'marrellid', 'ampyx', 'plumulites', 'selkirkia', 'anacheirurus', 'asaphellus', 'cephalopod', 'drepanoistodus', 'calvapilosa'];
/** The sizes at which it starts to lie in ambush, and to hunt in open water. */
const LURKS = 1, OPEN = 2;
/** Seconds that animals are driven out of the mud before the storm breaks, and how many catches it asks for. */
const DRIVEN = 42, NEED = 5;

/** One life as a young sea scorpion: it drops on its prey from above. Come down steeply and the water stays clear; come in flat and the mud flies. */
export class CarcinosomaLife extends FezouataLife {
  readonly id = 'carcinosoma'; readonly buttons = { swim: 'Rise', dig: 'Dive', action: 'Pounce', dash: 'Dash' }; readonly keys = 'F pounce, Space rise, E dive, Shift dash'; readonly life: Life; readonly player: Swimmer; private art = fezouataFlock('carcinosoma', 1, 1.6); held: Dweller | null = null; private eatTime = 0; private was = false; private cool = 0; private stir = 0; private stirred = 0; private lunge: { left: number; x: number; y: number; z: number; flat: number; drop: number; prey: Dweller | null; speed: number } | null = null; private hunt_ = { clock: 0, caught: 0, safe: 0, gamble: false };
  protected override readonly lesson = new Lesson('carcinosoma'); /** Whether it struck from a cloud of mud. */ private sly = false;
  constructor(sea: Sea<FezouataCompany>, saved: Partial<Saved> | null) { super(sea, ['elder', 'falciscaris']); this.life = new Life(saved, CARCINOSOMA_STAGES); this.player = new Swimmer({ ...FINS }, sea.terrain, sea.solids); this.root.add(this.art.mesh); this.begin(true); }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow((this.life.length / 7.2) * 0.9, 0.86), steps: 0, weight: 0, digging: this.stir > 11.2 ? 1 : 0, swimming: clamp(p.speed / 40) }; }
  protected body(): Body { return swimmer(this.player, { player: true, touches: this.lunge?.prey ? [this.lunge.prey] : this.held ? [this.held] : [] }); }
  override get clasped() { return [this.held]; }
  protected settle(x: number, z: number, yaw: number): void { this.release(); this.lunge = null; this.cool = this.stir = 0; this.player.size = this.life.length / FULL; this.player.place(x, z, yaw, 2 + this.life.length * 1.1); }
  /** Seen from the side it is noticed from far off, and from above hardly at all. */ protected override get alarm(): number { const L = this.life.length; return (this.hidden && this.life.stage >= LURKS ? 0.2 : 1) * (0.5 + L * lerp(1.9, 0.35, clamp(this.player.altitude / (L * 1.3 + 1.5)))); }
  private release(): void { if (this.held) { this.held.held = false; this.held.fear = 2; } this.held = null; }
  private suits(t: Dweller): boolean { return PREY.includes(t.id) && t.gone <= 0 && !t.held && worth(t.length, this.life.length); }
  override forage() { return closest(this.player.position, this.sea.community.small.list.filter((t) => this.suits(t))); }
  protected override freshest() { return this.life.stage === OPEN ? closest(this.player.position, this.sea.community.small.list.filter((t) => t.id === 'cephalopod' && this.suits(t))) : null; }
  /** What a pounce would go for: the closest that is ahead or below. */
  private target(): Dweller | null { const p = this.player.position, y = this.player.yaw, L = this.life.length; let best: Dweller | null = null, d = 7 + L * 3.4; for (const t of this.sea.community.small.list) { if (!this.suits(t)) continue; const x = t.x - p.x, z = t.z - p.z, h = t.y - p.y, l = Math.hypot(x, z, h), flat = Math.hypot(x, z); if (l < d && (flat < L * 0.7 || (x * Math.sin(y) + z * Math.cos(y)) / flat > 0.35)) { d = l; best = t; } } return best; }

  protected live(dt: number, playing: boolean): void {
    const { life, player: b, sea } = this, C = sea.community, c = sea.controls, i = c.read(), p = b.position, able = playing && life.alive && !this.dying, L = life.length, S = C.storm; b.size = L / FULL; this.cool -= dt; this.stir -= dt; this.stirred -= dt;
    if (!life.alive) { this.release(); this.lunge = null; p.y = Math.max(p.y - dt * 4, this.ground(p.x, p.z) + L * 0.06); this.act = damp(this.act, 0.6, 2, dt); return; }
    if (able) { if (sea.calm || life.stage === 0) life.energy = Math.min(1, life.energy + dt * 0.05); else if (life.hunger(dt * (this.quest === 1 ? 0.4 : 0.95))) { life.alive = true; life.deaths--; this.kill('Starved', `<p>A bigger hunter needs bigger prey, and more of it.</p><p>How long it could go without food is not known, so this end is our guess.</p>${GUESS}`); return; } }
    const press = able && c.holding('KeyF', 'moult'), shed = life.ready && press && !this.held && !this.lunge; if (life.moult(dt, shed)) { this.was = true; life.soft = 0.8; life.grace = Math.max(life.grace, 7); this.part = 0; sea.sound.cue('crack'); this.bigger('You have shed your skin', ['', ' You are soft for a while: keep still, or hide in stirred-up mud.', ' Bigger prey now pays: trilobites, and the swimmers up in open water.', ''][life.stage]); }
    if (press && !this.was && !life.ready && this.cool <= 0 && !this.held && !this.lunge && life.soft < 0.45) this.pounce(); this.was = press;
    if (this.lunge) this.fall(dt); else { b.pace = (1 - 0.35 * life.soft) * (this.held ? 0.7 : 1); const up = (i.swim ? 1 : 0) - (i.dig ? 1 : 0); b.update(dt, shed || !able ? { x: 0, z: 0, up: this.dying ? -1 : 0, dash: false } : { x: i.x, z: i.z, up, dash: c.dash }, sea.near); if (able && i.dig && b.altitude < L * 0.45 + 1.5 && this.stir <= 0) this.muddy(); }
    // A storm drags whoever is down in the silt.
    const deep = C.buried(p.y), push = S.push * (0.3 + deep) * 20 * Math.sqrt(b.size); p.x += S.x * push * dt; p.z += S.z * push * dt; if (able && deep > 0.6 && S.push > 0.55 && this.quest !== 1 && life.batter()) { this.hit(); sea.hud.tip('The surge rolled you over the floor. Swim up above the silt when a storm comes.', 6); }
    const cloud = C.clouded(p); this.hidden = cloud > 0.45; this.state = this.hidden ? 'Hidden in the mud cloud' : this.held ? 'Eating' : life.soft > 0.15 || life.wound > 0 ? '' : life.energy < 0.25 ? 'Starving' : ''; this.act = damp(this.act, this.held || (this.lunge && this.lunge.left < 0.2) ? 1 : 0, 16, dt);
    if (this.held) this.eat(dt); if (able && this.quest === 1) this.gorge(dt);
  }
  /** Beats up the mud to hide in. It hides others too. */
  private muddy(): void { const p = this.player.position, y = this.ground(p.x, p.z), L = this.life.length; this.stir = 12; this.cloud(p.x, y + L * 0.3, p.z, 5 + L * 1.1, 11); this.sea.community.small.scare(p, L * (this.life.stage >= LURKS ? 1.1 : 2)); this.sea.sound.cue('eat'); if (this.once('stir')) this.sea.hud.tip(this.life.stage >= LURKS ? 'You have stirred up the mud, and nothing can see you in it. Wait until something comes near, then pounce.' : 'You have stirred up the mud. Hunters cannot see you in it, but you see no prey either.', 6); }
  private cloud(x: number, y: number, z: number, r: number, left: number): void { this.sea.community.murk.push({ x, y, z, r, left }); for (let k = 0; k < 9; k++) { const a = k * 2.4, d = r * 0.6 * Math.sqrt(k / 9); this.sea.silt.puff(x + Math.cos(a) * d, this.ground(x + Math.cos(a) * d, z + Math.sin(a) * d) + r * 0.1 * (k % 3), z + Math.sin(a) * d, r * 0.5, 2.6); } }
  private pounce(): void { const t = this.target(), p = this.player.position, y = this.player.yaw, L = this.life.length; this.cool = 1.15; this.sly = this.hidden; const go = t ? { x: t.x + Math.sin(t.yaw) * t.speed * 0.12 - p.x, y: t.y - p.y, z: t.z + Math.cos(t.yaw) * t.speed * 0.12 - p.z } : { x: Math.sin(y) * L * 1.6, y: -L * 0.5, z: Math.cos(y) * L * 1.6 }, d = Math.hypot(go.x, go.y, go.z) || 1, speed = 60 + 150 * Math.sqrt(this.player.size); this.lunge = { left: Math.min(0.6, d / speed + 0.05), x: go.x / d, y: go.y / d, z: go.z / d, flat: Math.hypot(go.x, go.z), drop: -go.y, prey: t, speed }; }
  private fall(dt: number): void {
    const U = this.lunge!, b = this.player, p = b.position, L = this.life.length, C = this.sea.community, go = U.speed * Math.min(dt, U.left); U.left -= dt; p.x += U.x * go; p.y += U.y * go; p.z += U.z * go; const floor = this.ground(p.x, p.z) + FINS.keel * b.size, hit = p.y <= floor + 0.01; p.y = Math.max(p.y, floor); this.sea.near(p, 0); b.velocity.set(U.x * U.speed * 0.3, 0, U.z * U.speed * 0.3); b.speed = U.speed * 0.25; if (U.flat > L * 0.3) b.yaw = Math.atan2(U.x, U.z); b.pitch = damp(b.pitch, clamp(Math.asin(clamp(U.y, -1, 1)), -1, 0.6), 14, dt); b.phase += dt * 9;
    const t = U.prey, got = t && this.suits(t) && Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z) < L * 0.55 + t.length * 0.5; if (!got && U.left > 0) return; this.lunge = null; const low = hit || p.y - this.ground(p.x, p.z) < L * 0.5 + 1, neat = clean(U.flat, U.drop) || (this.sly && this.life.stage >= LURKS); // in an ambush the mud is up already
    if (low && !neat) { this.cloud(p.x, p.y, p.z, 4 + L * 0.9, 9); C.small.scare(p, L * 4); if (this.once('messy')) this.sea.hud.tip('You came in flat, and the mud flew up. It hides you, but it blinds you and scares the others. Come down from above.', 7); } else if (low) this.sea.silt.puff(p.x, p.y, p.z, L * 0.3, 0.8); if (got && neat && low && this.once('neat')) this.sea.hud.tip('A clean strike. The water stays clear, and the others have not noticed.', 5);
    if (got && t) { this.held = t; t.held = true; this.eatTime = lerp(0.7, 1.8, clamp(t.length / L)); this.sea.sound.cue('eat'); }
  }
  private eat(dt: number): void {
    const t = this.held!, { life, player: b, sea } = this, L = life.length, s = Math.sin(b.yaw), c = Math.cos(b.yaw), p = b.position; this.eatTime -= dt; sea.community.small.hold(t, { x: p.x + s * L * 0.42, y: p.y - L * 0.03, z: p.z + c * L * 0.42 }, clamp(this.eatTime / 0.6, 0.05, 1), b.yaw + 1.4); if (this.eatTime > 0) return;
    sea.community.small.take(t); this.held = null; sea.journal.learn(t.id, 1); sea.journal.learn(t.id, 2); life.energy = Math.min(1, life.energy + 0.12 + 0.2 * clamp(t.length / (L * 0.28))); const sly = this.sly && life.stage >= LURKS, open = t.id === 'cephalopod' && life.stage >= OPEN; if ((sly && life.stage === LURKS) || (open && life.stage === OPEN)) this.lesson.used(); if (sly && this.once('sly')) sea.hud.tip('It never saw you. A catch from ambush counts double.', 5);
    this.part += clamp(t.length / (L * 0.28), 0.34, 1) * (sly || open ? 2 : 1); while (this.part >= 0.999) { this.part = Math.max(0, this.part - 1); this.fed(); } if (this.quest === 1) this.hunt_.caught++;
  }

  protected embark(): void { this.hunt_ = { clock: 0, caught: 0, safe: 0, gamble: false }; const p = this.player.position; this.life.energy = Math.max(this.life.energy, 0.7); this.sea.community.small.gather(p.x, p.z, 12, 70 + this.life.length * 2, this.roam.edge); this.sea.sound.cue('danger'); this.sea.hud.tip(`The floor is trembling. Everything is coming out of the mud before the storm. Catch ${NEED} before the silt closes over you.`, 9); }
  private gorge(dt: number): void {
    const H = this.hunt_, { sea, life, player: { position: p } } = this, C = sea.community, S = C.storm; H.clock += dt; if (H.clock > DRIVEN && S.phase === 'calm' && this.once('gale')) S.start(); for (const t of C.small.list) if (t.need.doing === 'rest') t.need.reset();
    if (H.caught >= NEED && !H.gamble) { H.gamble = true; sea.sound.cue('find'); sea.hud.tip(`${NEED} is enough to last through the storm. Swim up above the silt now, or risk one more.`, 8); if (S.phase === 'calm') { this.once('gale'); S.start(); } }
    if (H.gamble) { const up = p.y > C.top + life.length * 0.2; H.safe = up && S.phase !== 'calm' ? H.safe + dt : 0; if (H.safe > 3.5) { const n = H.caught; this.complete(`<p>You made <b>${n} catches</b> and rose above the storm${n > NEED ? ', with one more than you needed' : ''}.</p><p>That storms drove animals out of the mud, and hunters after them, is our guess. That storms buried what is found here is not.</p>`, 'Stay above the silt'); return; } }
    if (S.phase === 'surge' && S.clock > 6 && C.buried(p.y) > 0.6 && !sea.calm) this.kill('Buried by the storm', `<p>${H.gamble ? 'One more catch was one too many. ' : ''}The silt closed over you.</p><p>This is how the fossils of this place were laid down: storms far above moved the mud, and it settled on whatever lay below.</p>`);
    if (S.phase === 'clearing' && !H.gamble && life.alive) { this.told.delete('gale'); this.embark(); }
  }
  protected stormy(phase: Phase): void { const { hud, sound } = this.sea; if (phase === 'warning' && this.quest !== 1) { sound.cue('danger'); hud.tip('The light is going. A storm will stir up the mud: be above it when it comes.', 7); } if (phase === 'surge') hud.tip('Silt is rolling over the floor. It has a top: climb out of it.', 6); if (phase === 'clearing' && this.quest !== 1) hud.tip('The silt settles. It has buried some, and uncovered food for others.', 5); }
  protected escape(id: string): string { return id === 'elder' ? 'Stir up the mud, or dodge when it shoots forward.' : 'It rakes along the floor. Climb out of its way, or hide in stirred-up mud.'; }
  protected override reach(id: string): boolean { return id !== 'falciscaris' || this.player.altitude < 60; }
  protected advice(threat: number): string {
    const { life } = this, C = this.sea.community, F = key('F', 'Pounce'); if (threat > 0.3) return this.hidden ? 'It cannot see you in the mud cloud. Stay in it.' : this.stir <= 0 ? `Go down and hold ${key('E', 'Dive')} on the mud to stir it up, and hide in it.` : 'Dodge sideways when it shoots forward.'; if (C.buried(this.player.position.y) > 0.4) return `Climb out of the silt. Hold ${key('Space', 'Rise')}.`; if (life.ready) return `You have outgrown your skin. Hold ${F} to shed it.`; if (life.soft > 0.3) return 'Your new skin is soft. You cannot catch anything until it hardens.';
    if (this.quest === 1) return this.hunt_.gamble ? 'Up, above the silt! Or one more?' : `Caught ${this.hunt_.caught} of ${NEED}`; if (life.adult) return 'You are full grown.'; if (life.stage === 0 && life.food < 2) return this.target() ? `Something small below you. Press ${F}.` : `Swim above the mud and look for small animals. Hold ${key('Space', 'Rise')} to go up.`; if (life.stage === 0 && life.food < 4) return 'They notice you from the side, but hardly from above. Rise first, then pounce: a steep strike leaves the water clear.'; if (life.energy < 0.3) return 'You are starving. Catch something soon.'; return '';
  }
  protected draw(): void { const { player: b, life } = this; this.art.set(0, b.position, life.length, b.yaw, b.pitch, b.phase, life.alive ? 0.35 + clamp(b.speed / 40) * 0.8 : 0.03, this.act, clamp(b.turn * 0.05, -0.25, 0.25), life.alive ? -clamp(b.turn * 0.07, -0.35, 0.35) : 0.6); }
}
