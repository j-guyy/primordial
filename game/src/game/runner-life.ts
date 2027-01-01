import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, smooth } from '../core/noise.ts';
import { Herd } from '../creature/flesh.ts';
import { Beast } from '../creature/redbed-beasts.ts';
import { RIFT_COAT, RiftHide, type RiftKind } from '../creature/rift-beasts.ts';
import { $ } from '../ui/hud.ts';
import type { Body } from '../world/apart.ts';
import type { RiftCompany } from '../world/rift.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import type { Mark } from './legacy.ts';
import { Life, type Saved } from './life.ts';
import { around, rift, shore, stem, thick } from './rift.ts';
import { footing, inTrunk } from './rift-logs.ts';
import { Ring } from './ring.ts';
import { Runner, RUNS, THADEOSAURUS_STAGES, WAVE, type Tale } from './runner.ts';

const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>', E = new THREE.Euler(0, 0, 0, 'YXZ');

/** One life as Thadeosaurus, from a hatchling under the seed ferns to the morning after the storm, when dead fish line the shore. The rules are in `runner.ts`. */
export class RunnerLife extends Chapter<RiftCompany> {
  readonly id = 'thadeosaurus'; readonly buttons = { swim: '', dig: '', action: 'Snap', dash: 'Run' }; readonly keys = 'F snap, Shift run';
  readonly life: Life; readonly player = { position: new THREE.Vector3(), yaw: 0, altitude: 0 }; override readonly roam = { near: 60, far: 900, edge: 20000 }; readonly game: Runner; private bodies: { herd: Herd; art: Beast }[]; private bit = false; private ring = new Ring(); private steps = 0; private stride = 0; private jaw = 0; private finish = -1; private seen: Record<string, number> = {};
  constructor(sea: Sea<RiftCompany>, saved: Partial<Saved> | null) {
    super(sea); const low = sea.texture <= 512; this.life = new Life(saved, THADEOSAURUS_STAGES); this.game = new Runner(this.life); this.bodies = (['youngthadeosaurus', 'thadeosaurus'] as RiftKind[]).map((k) => { const hide = new RiftHide(k, low ? 0.8 : 1.4), herd = new Herd(hide, 1, RIFT_COAT[k]); herd.room = 0.04; this.root.add(herd.mesh); return { herd, art: new Beast(hide) }; }); this.root.add(this.ring.mesh); this.begin();
  }
  get view() { const m = this.game.me; return { position: this.player.position, yaw: this.player.yaw, scale: this.life.length / 10, steps: this.steps, weight: 0.6, digging: 0, swimming: m.swims ? clamp(m.speed / m.L) : 0, foot: 0.6 }; }
  *outlines(): Generator<Body> { /* the rules keep everybody apart */ }
  override leave(): void { super.leave(); this.sea.sound.plain(); this.sea.controls.solid = null; }
  override get hushed(): boolean { return true; }
  begin(): void {
    this.end = -1; const { game: G, sea, player: p } = this, c = sea.controls; sea.community.game = G; G.calm = sea.calm; G.begin(); const m = G.me; sea.terrain.follow(m.x, m.z); p.position.set(m.x, m.y, m.z); this.jaw = 0; this.finish = -1; const t = this.forage(), to = t ? Math.atan2(t.x - m.x, t.z - m.z) : 0; m.yaw = p.yaw = to; for (const b of this.bodies) b.art.put(m.x, m.y, m.z, to); sea.community.gather();
    c.solid = (x, y, z, room) => { if (inTrunk(x, y, z, room * 0.5)) return true; for (const t of around(x, z, 120)) { const h = y - t.foot; if (h < 0 || h > t.tall) continue; const s = stem(t, h); if (Math.hypot(x - s.x, z - s.z) < thick(t, h) + room * 0.5) return true; } return false; }; c.reset(to); c.pitch = 0.3; this.closeCard(); this.after(() => this.brief(), 0.8);
  }
  private brief(): void {
    const { life, sea: { hud } } = this; if (!life.alive) return; const F = key('F', this.buttons.action), R = key('Shift', this.buttons.dash);
    hud.tip([`You have just hatched. In the sun you are warm and quick, in the shade you slow down. Dart out of the light, snap up an insect with ${F}, and come back to warm up.`, `Each wave leaves something on the shore, and the next one takes it away. Grab it with ${F} and carry it under the seed ferns. Hold ${R} to run.`, 'Large dead fish lie along the water. Every bite spreads the smell. When the hunter on land comes, swim out. When the one in the lake comes, run up the shore.', 'The morning after the storm. The lake has turned over, and its dead lie along the beach. You are not the only one who smells them. Fetch five fish and bring each one under the old log.'][life.stage], 9);
  }
  override forage(): Spot | null { const G = this.game; if (G.held) return null; const t = G.target(); this.goal = ['Insect', 'Washed up', 'Dead fish', 'Dead fish'][G.stage]; return t && { x: t.x, y: t.y, z: t.z }; }
  override get errand(): Mark | null { const G = this.game; if (!G.held || !this.life.alive) return null; const q = G.refuge(); return { x: q.x, y: rift(q.x, q.z) + 15, z: q.z, label: G.stage === 3 ? 'The old log' : 'Under the seed ferns' }; }
  private get chaser() { const m = this.game.me; return this.game.foes.filter((f) => f.mood === 'chase' || f.mood === 'aim' || f.mood === 'rush').sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0]; }
  /** Where it is safe from whoever is after it. */
  private escape(): { way: number; label: string; plain: boolean } | null {
    const G = this.game, m = G.me, q = this.chaser, way = (p: { x: number; z: number }) => Math.atan2(p.x - m.x, p.z - m.z); if (!this.life.alive || G.covered) return null; if (q) { if (q.wet) return { way: Math.PI, label: 'Out of the water', plain: true }; const h = G.refuge(), d = Math.hypot(h.x - m.x, h.z - m.z), out = shore(m.x) + 125 - m.z; return G.stage && out < d ? { way: 0, label: 'Into the water', plain: true } : { way: way(h), label: G.stage === 3 ? 'Under the log' : 'Under the seed ferns', plain: true }; }
    if (G.stage === 0 && m.warm < 0.4 && !G.sunny) return { way: way(G.sunspot()), label: 'A patch of sun', plain: true }; return null;
  }
  /** How far its end has come, or -1. */ private end = -1;
  /** It crouches by the water in the rain, until brown water comes down and carries it out. */
  override lie(part: number): void {
    const { game: G, sea, player: p } = this, m = G.me, c = sea.controls, X = 520; G.years = part >= 0; if (part < 0) { this.end = -1; return; } if (this.end < 0) { m.x = X; m.yaw = 1.1; c.reset(0.5); }
    this.end = part; const walk = smooth(0, 0.3, part), gone = smooth(0.6, 1, part), x = X + 130 * walk + 190 * gone, z = shore(x) - 70 + 40 * walk + 520 * gone ** 1.3; m.speed = part < 0.3 ? m.L * 1.1 * Math.sin(Math.PI * clamp(part / 0.3)) : 0; m.x = x; m.z = z; m.warm = 0.3; const floor = rift(x, z), flood = 26 * smooth(0.55, 0.68, part) * (1 - 0.6 * gone), lake = flood - m.L * 0.05; m.swims = lake > floor; m.y = m.swims ? lake + 1.6 * Math.sin(part * 60) - 40 * smooth(0.88, 1, part) : floor; if (gone > 0) m.yaw = 1.1 - 1.9 * gone + 0.4 * Math.sin(part * 21); m.turn = gone ? 1.4 * Math.sin(part * 34) : 0; G.life.grace = 5;
    sea.community.tide.set(flood); if (gone > 0 && Math.random() < 0.12) sea.community.ripple(x + (Math.random() - 0.5) * 120, z + (Math.random() - 0.5) * 120, 40, 1.6); p.position.set(m.x, m.y, m.z); p.yaw = m.yaw; p.altitude = m.y - floor; c.yaw = 0.5 + 0.9 * part; c.pitch = 0.26;
  }
  update(dt: number): void {
    if (this.end >= 0) { this.sea.sound.plain(0.3, 0.3); this.sea.hud.update(dt); return this.draw(dt); }
    const { life, sea, game: G, player: p } = this, { controls: c, sound } = sea, playing = c.enabled, i = c.read(), m = G.me, bite = c.holding('KeyF', 'moult'), hit = bite && !this.bit; this.bit = bite; G.calm = sea.calm; if (document.body.classList.contains('card') && life.alive) return this.draw(dt);
    G.update(dt, { x: i.x, z: i.z, run: c.dash, bite: hit }, playing); if (hit) { this.jaw = 1; sound.step(0.5, 1.6); } p.position.set(m.x, m.y, m.z); p.yaw = m.yaw; p.altitude = m.y - rift(m.x, m.z); if (!m.swims && m.speed > m.L * 0.2 && (this.stride += m.speed * dt) > m.L * 0.4) { this.stride = 0; this.steps++; }
    this.haven = playing ? this.escape() : null; sound.plain(playing ? 0.24 : 0.2, clamp(1 - Math.abs(shore(m.x) - m.z) / 500) * 0.35); for (const n of G.news.splice(0)) this.tell(n); this.meet(dt); const q = this.chaser, on = q ? (q.mood === 'chase' ? 0.65 : 1) : 0; this.compass(q ? Math.atan2(q.x - m.x, q.z - m.z) : 0, playing && life.alive ? on : 0); this.draw(dt); this.show(dt, playing); if (this.finish > 0 && (this.finish -= dt) <= 0) this.over();
  }
  private meet(dt: number): void { const { journal, community: C } = this.sea, m = this.game.me, far = 360 + m.L * 4; for (const o of C.all()) { const d = Math.hypot(o.x - m.x, o.y - m.y, o.z - m.z); if (d > far || !this.onScreen(new THREE.Vector3(o.x, o.y, o.z))) continue; const t = (this.seen[o.id] = (this.seen[o.id] ?? 0) + dt); if (t > 0.6) journal.learn(o.id, 1); if (o.id === this.id || o.id === 'atherstonia' || o.id === 'riftbug') continue; if (t > 9) journal.learn(o.id, 2); if (t > 24) journal.learn(o.id, 3); } }

  private tell(n: Tale): void {
    const { life, sea, game: G } = this, { hud, sound, journal } = sea, m = G.me, S = life.stage, F = key('F', this.buttons.action), R = key('Shift', this.buttons.dash), say = (id: string, text: string, t = 5) => { if (this.once(id)) hud.tip(text, t); };
    if (n === 'ate' || n === 'bite') { sound.cue('eat'); this.jaw = 0.8; const id = S ? 'atherstonia' : 'riftbug'; journal.learn(id, (this.seen['got' + id] = (this.seen['got' + id] ?? 0) + 1) > 3 ? 3 : 2); journal.learn(this.id, life.eaten > 3 ? 2 : 1); this.onSave(); if (n === 'bite') say('bite', 'Everybody can smell it now. Keep an eye on both sides of the waterline.', 5); }
    if (n === 'missed') say(`missed${S}`, `Too short. Press ${F} when the ring is gold.`, 4); if (n === 'took') { sound.step(0.8, 0.9); say(`took${S}`, S === 3 ? 'It is half as long as you are. Drag it back to the log.' : 'You have it. Now under the seed ferns, where you can eat in peace.', 4.5); }
    if (n === 'bolted') say('bolted', 'Too slow: it felt you coming. Warm up in a patch of sun first.', 5); if (n === 'cold') { sound.cue('danger'); hud.tip(S ? 'You are getting cold and slow. Open sand in the sun warms you up again.' : 'You are getting cold and slow. Get back into the sun.', 4); } if (n === 'warm') { sound.step(0.4, 1.5); say('warm', 'Warm again. Off you go.', 3); }
    if (n === 'wave' && Math.abs(shore(m.x) - m.z) < 420) { sound.thud(0.14, 0, 60); say('wave', `A wave runs out, and leaves things behind. You have ${WAVE} seconds until the next one.`, 5); } if (n === 'swims') { sound.step(0.5, 0.7); say('swims', 'You swim well enough, with your tail. The water cools you down, though.', 5); }
    if (n === 'seen') { sound.cue('danger'); hud.tip(S ? 'The hunter with long fangs is coming! Swim out, or get under cover.' : `A hunter has seen you! Hold ${R}, and get under the seed ferns.`, 4); } if (n === 'seenwater') { sound.cue('danger'); hud.tip('Something large turns towards you in the lake. Away from the water!', 4); } if (n === 'aims') { sound.cue('danger'); hud.tip('Its jaws open. Turn away!', 1.6); }
    if (n === 'lost') say('lost', 'It sniffs about, gives up, and goes after another of your kind.', 4.5); if (n === 'crossed') say(G.afloat ? 'crossedwater' : 'crossedland', G.afloat ? 'It stops at the water. Out here it cannot follow. Somebody else can, so do not stay.' : 'It stops where the lake ends. Up here it cannot follow.', 5);
    if (n === 'bitten') { this.hit(); sound.cue('crack'); hud.tip('You twisted free. Another bite before that heals would be the end.', 5); } if (n === 'robbed') say('robbed', 'You dropped your fish. It lies on the beach again.', 3.5);
    if (n === 'dead' || n === 'deadwater') { this.hit(); sound.cue('crack'); this.fallen(n === 'dead' ? 'Caught on the shore' : 'Taken in the shallows', n === 'dead' ? `<p>On open ground it is faster than you. ${S ? 'In the lake, a few steps from the shore, it would have lost you.' : 'Under a fern it would have lost you. Stay close to one, and keep warm.'}</p><p>Only scraps of such hunters are known from these rocks.</p>` : '<p>In the water it is faster than you. A few steps up the shore it would have lost you.</p><p>Large amphibians are known from these rocks by scraps only, so this attack is made up.</p>'); }
    if (n === 'grown') { sound.cue('find'); hud.toast(`<b>${life.now.name}</b> You are ${life.now.length} cm long, and two thirds of that is tail.`, 5); this.onSave(); if (life.adult) this.begin(); else this.after(() => this.brief(), 3.5); }
    if (n === 'home') { sound.cue('eat'); sound.cue('find'); this.jaw = 0.8; const left = RUNS.length - G.runs; hud.toast(`<b>Fish ${G.runs} of ${RUNS.length}</b> ${left === 1 ? 'The last one lies farthest off.' : `The next lies farther away, to the ${RUNS[G.runs] > 0 ? 'east' : 'west'}.`}`, 4.5); this.onSave(); } if (n === 'done') { sound.cue('find'); hud.toast('<b>Full at last</b> You have come through the worst night of the lake.', 6); journal.learn(this.id, 3); this.onSave(); this.finish = 5; }
  }
  private fallen(title: string, html: string): void { this.onSave(); this.after(() => { if (!this.life.alive) this.card(title, html + GUESS, this.life.stage ? 'Start again from this size' : 'Start again'); }, 1.8); }
  private over(): void { if (!this.life.alive || !this.sea.controls.enabled) return; this.card('The silver beach', `<p>The night that killed so many in the lake has fed everybody on the shore. You belong to both sides of the waterline, and that has kept you alive.</p>${GUESS}<p>When you are ready, let time pass and see what becomes of you.</p>`, 'Let time pass'); $('stayon').textContent = 'Stay on the beach'; $('stayon').hidden = false; $('stayon').onclick = () => this.closeCard(); $('again').onclick = () => { this.closeCard(); this.onEnd(); }; }

  private draw(dt: number): void {
    const { game: G, life, sea } = this, m = G.me, L = life.length, own = this.bodies[L < 30 ? 0 : 1], a = own.art, lvl = G.level; this.jaw = Math.max(0, this.jaw - dt * 3); for (const b of this.bodies) b.herd.mesh.visible = b === own; a.stance.length = L; const rest = m.speed < L * 0.1 && G.sunny;
    a.update(dt, { speed: life.alive ? m.speed / L : 0, land: m.swims ? 0 : 1, turn: m.turn, jaw: G.held ? 0.45 : this.jaw, nod: this.jaw > 0.2 ? 0.7 : G.held ? -0.3 : 0, crouch: this.end > 0.3 ? 0.8 : rest ? 0.7 : G.covered && m.speed < 5 ? 0.5 : 0, down: life.alive ? 0 : 1, at: { x: m.x, y: m.y, z: m.z, yaw: m.yaw } }, m.swims ? (x, z) => rift(x, z) - 1e3 : footing); if (a.prints.length) { for (const q of a.prints) if (lvl - rift(q.x, q.z) > 0.3) sea.community.ripple(q.x, q.z, L * 0.16, 0.8); a.prints.length = 0; } if (m.swims) { a.stance.place.y = damp(a.stance.place.y, m.y, 20, dt); a.stance.aim.setFromEuler(E.set(0, m.yaw, -m.turn * 0.1)); } own.herd.show(0, a.stance, 1.3);
    const r = this.ring, t = sea.controls.enabled && life.alive && !G.held ? G.target() : null, d = t ? G.reach(t) : 1e9; if (!t || d > L * 3.5 + 20) return r.hide(); const gold = d < G.span + (t.kind === 'carcass' || t.kind === 'fish' ? t.L * 0.25 : 0), w = t.L * 0.6 + L * 0.05; r.lay({ height: (x, z) => Math.max(rift(x, z), lvl) }, t.x, t.z, lerp(w, w * 1.5, clamp(d / (L * 3))) + 0.5, 0.5, gold ? 0xffc65a : 0xffffff, gold ? 0.95 : 0.35, 0.9);
  }
  private advice(): string {
    const { life: l, game: G, sea } = this, m = G.me, F = key('F', this.buttons.action), R = key('Shift', this.buttons.dash); if (!l.alive || sea.hud.danger > 0.8 || l.legacy) return ''; if (G.held) return G.stage === 3 ? 'Bring it under the old log.' : 'Carry it under the seed ferns.'; if (G.stage === 0 && m.warm < 0.4) return G.sunny ? 'Stay in the sun until you are warm.' : 'Too cold to hunt. Find a patch of sun.'; if (G.stage === 0 && G.sunny && m.warm < 0.9) return 'Let the sun warm you.'; const t = G.target(), d = t ? G.reach(t) : 1e9; if (t && d < G.span) return `Press ${F}!`; if (l.food > 3 || !t) return '';
    return G.stage === 0 ? (d < 90 && m.warm > 0.6 && !sea.controls.dash ? `Now run at it with ${R}.` : '') : G.stage === 1 && t.left < 4 ? 'The next wave is about to take it. Hurry!' : '';
  }
  private show(dt: number, playing: boolean): void {
    const { life, game: G, sea: { hud } } = this, m = G.me, label = $('energy').firstChild!; if (label.nodeValue !== 'Warmth') label.nodeValue = 'Warmth'; hud.flag('energy', 'show', playing); hud.bar('fuel', m.warm); hud.flag('energy', 'low', m.warm < 0.35); hud.text('stage', `${life.now.name}, ${Math.round(life.length)} cm`);
    hud.bar('growth', life.adult ? (life.legacy ? 1 : G.runs / RUNS.length) : clamp(life.food / life.now.food)); hud.flag('growbar', 'ready', false); hud.flag('moult', 'show', playing && touch); hud.flag('state', 'bad', life.wound > 0); hud.flag('state', 'good', G.covered);
    hud.text('state', life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : life.adult ? (life.legacy ? 'Fully grown' : `Under the log: ${G.runs} of ${RUNS.length}`) : `${['Insects', 'Brought home', 'Bites'][life.stage]}: ${Math.floor(life.food)} of ${life.now.food}`); hud.bar('stamina', G.stamina); hud.flag('effort', 'show', G.stamina < 0.98); if (!playing) return; hud.tip(this.advice()); hud.update(dt);
  }
}
