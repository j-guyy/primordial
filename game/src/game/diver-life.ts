import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, smooth } from '../core/noise.ts';
import { Herd } from '../creature/flesh.ts';
import { Beast } from '../creature/redbed-beasts.ts';
import { RIFT_COAT, RiftHide, type RiftKind } from '../creature/rift-beasts.ts';
import { $ } from '../ui/hud.ts';
import type { Body } from '../world/apart.ts';
import type { RiftCompany } from '../world/rift.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import { BEDS, CLEAR, Diver, FULL, HOVASAURUS_STAGES, type Word } from './diver.ts';
import type { Mark } from './legacy.ts';
import { Life, type Saved } from './life.ts';
import { COVE, rift, shore } from './rift.ts';
import { inTrunk } from './rift-logs.ts';
import { Ring } from './ring.ts';

const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>', E = new THREE.Euler(0, 0, 0, 'YXZ'), NEED = [0, 6, 7, 9];

/** One life as Hovasaurus, from a hatchling among the stonewort to the night the lake turned over. The rules are in `diver.ts`. */
export class DiverLife extends Chapter<RiftCompany> {
  readonly id = 'hovasaurus'; readonly buttons = { swim: 'Up', dig: 'Down', action: 'Snap', dash: 'Hurry' }; readonly keys = 'Space up, E down / swallow / hold on, F snap, Shift hurry';
  readonly life: Life; readonly player = { position: new THREE.Vector3(), yaw: 0, altitude: 0 }; override readonly roam = { near: 60, far: 900, edge: 20000 }; readonly game: Diver; private bodies: { herd: Herd; art: Beast }[]; private bit = false; private ring = new Ring(); private steps = 0; private stride = 0; private jaw = 0; private finish = -1; private seen: Record<string, number> = {};
  constructor(sea: Sea<RiftCompany>, saved: Partial<Saved> | null) {
    super(sea); const low = sea.texture <= 512; this.life = new Life(saved, HOVASAURUS_STAGES); this.game = new Diver(this.life); this.bodies = (['younghovasaurus', 'hovasaurus'] as RiftKind[]).map((k) => { const hide = new RiftHide(k, low ? 0.8 : 1.4), herd = new Herd(hide, 1, RIFT_COAT[k]); herd.room = 0.04; this.root.add(herd.mesh); return { herd, art: new Beast(hide) }; }); this.root.add(this.ring.mesh); this.begin();
  }
  get view() { const m = this.game.me; return { position: this.player.position, yaw: this.player.yaw, scale: this.life.length / 11, steps: this.steps, weight: 0.7, digging: 0, swimming: clamp(m.speed / m.L), foot: 0.6 }; }
  *outlines(): Generator<Body> { /* the rules keep everybody apart */ }
  override leave(): void { super.leave(); this.sea.sound.plain(); this.sea.sound.rumble(0); this.sea.controls.under = -0.04; this.sea.controls.solid = null; }
  override get hushed(): boolean { return true; }
  begin(): void {
    this.end = -1; const { game: D, sea, player: p, life } = this, c = sea.controls; sea.community.game = D; D.calm = sea.calm; D.begin(); const m = D.me; sea.terrain.follow(m.x, m.z); p.position.set(m.x, m.y, m.z); p.yaw = m.yaw; this.jaw = 0; this.finish = -1; for (const b of this.bodies) b.art.put(m.x, m.y, m.z, m.yaw); sea.community.gather(); c.solid = (x, y, z, room) => inTrunk(x, y, z, room * 0.5); c.under = -0.55; const t = this.forage(), to = life.adult ? Math.PI : t ? Math.atan2(t.x - m.x, t.z - m.z) : 0; m.yaw = p.yaw = to; c.reset(to); c.pitch = life.adult ? 0.2 : 0.34; this.closeCard(); this.after(() => this.brief(), 0.8);
  }
  private brief(): void {
    const { life, sea: { hud } } = this; if (!life.alive) return; const E = key('E', this.buttons.dig), UP = key('Space', this.buttons.swim);
    hud.tip([`You have just hatched, and you float like a cork. Shrimps walk on the bottom close to the shore. Hold ${E} to dive, and come up with ${UP} before your breath runs out.`, `The fish are deeper, and you float. Follow the arrow to a bed of pebbles, and hold ${E} there to swallow some.`, 'Heavier now, you can fall without a stroke. Get above a shoal, stop swimming, and drop into it without a sound.', `Night, and a storm. A flood of cold mud has poured into the lake and turned it over. The foul water from below is rising. Walk to the shallows from one clear place to the next, and hold on with ${E} when the surge comes.`][life.stage], 9);
  }
  private get short(): boolean { const D = this.game; return D.stage > 0 && D.stage < 3 && D.stones < NEED[D.stage]; }
  private get nearest() { const m = this.game.me; return BEDS.reduce((a, b) => (Math.hypot(b.x - m.x, b.z - m.z) < Math.hypot(a.x - m.x, a.z - m.z) ? b : a)); }
  override forage(): Spot | null { const D = this.game; if (this.life.adult) return null; if (this.short) { const b = this.nearest; this.goal = 'Pebbles'; return { x: b.x, y: rift(b.x, b.z), z: b.z }; } const t = D.target(); this.goal = D.stage ? 'Shoal' : 'Shrimp'; if (!t) return null; const s = D.shoals[t.shoal]; return s && D.reach(t) > 160 ? { x: s.x, y: s.y, z: s.z } : { x: t.x, y: t.y, z: t.z }; }
  /** The next place with clean water on the way to the shallows. */
  private get next() { const m = this.game.me, i = CLEAR.findIndex((q) => q.z < m.z - 60); return CLEAR[i < 0 ? CLEAR.length - 1 : i]; }
  override get errand(): Mark | null { if (!this.game.storm || this.life.legacy || !this.life.alive) return null; const c = this.next, last = c === CLEAR[CLEAR.length - 1]; return { x: c.x, y: rift(c.x, c.z) + 20, z: last ? Math.min(c.z, shore(c.x) + 300) : c.z, label: last ? 'Shallows' : 'Clear water' }; }

  /** How far its end has come, or -1. */ private end = -1;
  /** The lake turns over while it is far out and deep: its strokes fail, and the stones in its belly take it down. */
  override lie(part: number): void {
    const { game: D, sea, player: p } = this, m = D.me, c = sea.controls; if (part < 0) { if (this.end >= 0) D.storm = null; this.end = -1; return; } if (this.end < 0) { D.storm = null; m.x = -1350; m.z = shore(-1350) + 1900; m.yaw = 2.6; c.reset(m.yaw); c.under = -0.55; }
    this.end = part; const swims = 1 - smooth(0.45, 0.66, part), f = part * 900 * swims, bed = rift(m.x, m.z), from = -150, y = lerp(from, from - 130, smooth(0, 0.6, part)) - 330 * smooth(0.6, 1, part); m.x = -1350 + Math.sin(2.6) * Math.min(f, 420); m.z = shore(-1350) + 1900 + Math.cos(2.6) * Math.min(f, 420); m.y = Math.max(bed + m.L * 0.06, y); m.speed = m.L * (0.9 + 0.8 * smooth(0.25, 0.4, part)) * swims; m.turn = 0.7 * Math.sin(part * 46) * smooth(0.25, 0.45, part) * swims; m.pitch = lerp(0.25 * Math.sin(part * 30) * smooth(0.25, 0.4, part), -0.28, 1 - swims); m.floor = false; D.life.grace = 5;
    if (part > 0.3 && part < 0.72 && Math.random() < 0.05) sea.community.deep.breathe(m.x, m.y + 4, m.z, 2, m.L * 0.015); p.position.set(m.x, m.y, m.z); p.yaw = m.yaw; p.altitude = m.y - bed; c.yaw = m.yaw + Math.PI - 0.8 + 1.1 * part; c.pitch = lerp(0.12, 0.34, part);
  }
  update(dt: number): void {
    if (this.end >= 0) { this.sea.sound.plain(0.4, 0.7); this.sea.hud.update(dt); return this.draw(dt); }
    const { life, sea, game: D, player: p } = this, { controls: c, sound } = sea, playing = c.enabled, i = c.read(), m = D.me, bite = c.holding('KeyF', 'moult'), hit = bite && !this.bit; this.bit = bite; D.calm = sea.calm; if (document.body.classList.contains('card') && life.alive) return this.draw(dt);
    D.update(dt, { x: i.x, z: i.z, up: i.swim, down: i.dig, run: c.dash, bite: hit }, playing); if (hit) { this.jaw = 1; sound.step(0.5, 1.5); } p.position.set(m.x, m.y, m.z); p.yaw = m.yaw; p.altitude = m.y - rift(m.x, m.z); if (m.floor && m.speed > m.L * 0.2 && (this.stride += m.speed * dt) > m.L * 0.4) { this.stride = 0; this.steps++; }
    this.haven = life.alive && !D.storm && m.breath < 0.34 && m.y < -m.L * 0.2 ? { way: c.yaw + Math.PI, label: 'Air: straight up', plain: true } : null;
    // The lens follows a dive down, and looks up again on the way to the air.
    if (playing && life.alive) c.tilt(clamp(0.3 - m.pitch * 0.42, c.under, 0.72), dt);
    const wet = m.y < -m.L * 0.3; sound.plain(playing ? (wet ? 0.5 : 0.25) : 0.2, wet ? 0.7 : 0); for (const n of D.news.splice(0)) this.tell(n); this.meet(dt); const q = D.hunter, on = q.mood === 'chase' ? 0.65 : q.mood === 'aim' || q.mood === 'rush' ? 1 : 0; this.compass(on ? Math.atan2(q.x - m.x, q.z - m.z) : 0, playing && life.alive ? on : 0); this.draw(dt); this.show(dt, playing); if (this.finish > 0 && (this.finish -= dt) <= 0) this.over();
  }
  private meet(dt: number): void { const { journal, community: C } = this.sea, m = this.game.me, far = 300 + m.L * 3; for (const o of C.all()) { const d = Math.hypot(o.x - m.x, o.y - m.y, o.z - m.z); if (d > far || !this.onScreen(new THREE.Vector3(o.x, o.y, o.z))) continue; const t = (this.seen[o.id] = (this.seen[o.id] ?? 0) + dt); if (t > 0.6) journal.learn(o.id, 1); if (o.id === this.id || o.id === 'atherstonia' || o.id === 'riftshrimp') continue; if (t > 9) journal.learn(o.id, 2); if (t > 24) journal.learn(o.id, 3); } }

  private tell(n: Word): void {
    const { life, sea, game: D } = this, { hud, sound, journal, community: C } = sea, m = D.me, S = life.stage, E = key('E', this.buttons.dig), UP = key('Space', this.buttons.swim), F = key('F', this.buttons.action), say = (id: string, text: string, t = 5) => { if (this.once(id)) hud.tip(text, t); }, dust = (k = 0.4) => C.puff(m.x, rift(m.x, m.z) + 2, m.z, m.L * k);
    if (n === 'ate') { sound.cue('eat'); this.jaw = 0.8; const id = S ? 'atherstonia' : 'riftshrimp'; journal.learn(id, (this.seen['got' + id] = (this.seen['got' + id] ?? 0) + 1) > 3 ? 3 : 2); journal.learn(this.id, life.eaten > 3 ? 2 : 1); this.onSave(); } if (n === 'missed') say(`missed${S}`, `Too short. Press ${F} when the ring is gold.`, 4);
    if (n === 'scared') say(`scared${S}`, S ? 'They heard your strokes. Let go of everything above them, and let the stones pull you down.' : `It heard you hurry. Let go of ${key('Shift', this.buttons.dash)} when you come close.`, 5);
    if (n === 'stone') { sound.step(0.9, 0.55); dust(0.25); this.jaw = 0.7; if (D.stones === 1) hud.tip('A pebble goes down. Each one makes you heavier, and lets you stay down a little longer. In the game you cannot get rid of it again.', 7); else if (D.stones === NEED[S]) hud.tip(`That will do: you sink by yourself now. ${UP} brings you up. The shoals are out over the deep water.`, 6); }
    if (n === 'full') hud.tip('Nothing more fits. You would never get up again.', 4); if (n === 'small') say('small', 'The pebbles are still too big for your mouth. Look for shrimps.', 4);
    if (n === 'low') { sound.cue('danger'); hud.tip(`You need air! Hold ${UP}.`, 3); } if (n === 'breath') { sound.step(0.5, 0.8); C.ripple(m.x, m.z, m.L * 1.2, 1.8); }
    if (n === 'drowned') { this.hit(); sound.cue('crack'); C.deep.breathe(m.x, m.y, m.z, 14, m.L * 0.02); this.fallen('Out of breath', `<p>You breathed air, like every reptile. ${D.stones > 7 ? 'With so many stones in your belly, the way up is long. Start it earlier.' : 'Turn back while a third of your breath is left.'}</p><p>Nobody knows how long your kind could stay under. That stones in the belly can make a dive longer is known from alligators.</p>`, false); }
    if (n === 'dark') say('dark', 'It is cold and dark down here. The large amphibian does not follow, as this water has no oxygen for it. You have brought your own air.', 7);
    if (n === 'seen') { sound.cue('danger'); hud.tip('Something large has heard you! Dive into the dark water, or get into the shallows.', 4); } if (n === 'aims') { sound.cue('danger'); hud.tip('Its jaws open. Turn away!', 1.6); } if (n === 'lost') say('lost', 'It has lost you, and goes after another of your kind.', 4.5); if (n === 'bitten') { this.hit(); sound.cue('crack'); hud.tip('You twisted free. Another bite before that heals would be the end.', 5); }
    if (n === 'grown') { sound.cue('find'); hud.toast(`<b>${life.now.name}</b> You are ${life.now.length} cm long, and more than half of that is tail.`, 5); this.onSave(); if (life.adult) this.begin(); else this.after(() => this.brief(), 3.5); }
    if (n === 'warn') { sound.cue('danger'); say('warn', `The water draws back. Get down and hold on with ${E}!`, 2.5); } if (n === 'surge') { sound.thud(1, 0, 45); for (let i = 0; i < 4; i++) C.puff(m.x + (Math.random() - 0.5) * 120, rift(m.x, m.z) + 4, m.z + (Math.random() - 0.5) * 120, 40); } if (n === 'held') say('held', 'You held on. Walk on, before the next one.', 4); if (n === 'thrown') { this.hit(); sound.thud(0.9, 0, 60); hud.tip(`It tore you loose. Down to the bottom, and hold ${E} next time.`, 3.5); }
    if (n === 'battered') { this.hit(); sound.cue('crack'); hud.tip('The waves beat you at the surface. Breathe only between two surges.', 5); } if (n === 'foul') { sound.cue('danger'); hud.tip('The foul water burns. Get to the clear water!', 3.5); } if (n === 'clear') { sound.step(0.5, 1.3); say('clear', 'Clean water. Rest here until the bar is empty.', 4); }
    if (n === 'stung') { this.hit(); sound.cue('crack'); this.fallen('Poisoned by the lake', '<p>Foul gas from the bottom of the lake got into every breath. Cross the brown water quickly, and rest wherever it is clear.</p><p>This is how the many dead of this lake are explained: a storm flood turned the water over. Which gas it was, and how fast it killed, is not known.</p>'); }
    if (n === 'dead') { this.hit(); sound.cue('crack'); this.fallen(D.storm ? 'Beaten by the waves' : 'Taken from below', D.storm ? `<p>Two surges caught you at the surface. Stay on the bottom, and hold on with ${E}.</p>` : '<p>It heard your strokes from far away. In the dark water below, or in the shallows, it would have lost you.</p><p>Large amphibians are known from these rocks by scraps only, so this attack is made up.</p>'); }
    if (n === 'done') { sound.cue('find'); sound.rumble(0); hud.toast('<b>The cove is calm</b> You are through.', 6); journal.learn(this.id, 3); this.onSave(); this.finish = 5; }
  }
  private fallen(title: string, html: string, guess = true): void { this.onSave(); this.after(() => { if (!this.life.alive) this.card(title, html + (guess ? GUESS : ''), this.life.stage ? 'Start again from this size' : 'Start again'); }, 1.8); }
  private over(): void { if (!this.life.alive || !this.sea.controls.enabled) return; this.card('The stones got you through', `<p>Most of your kind were out in the deep that night. Hundreds of them lie in these rocks, with the pebbles still in their bellies. You were heavy enough to walk out.</p>${GUESS}<p>When you are ready, let time pass and see what becomes of you.</p>`, 'Let time pass'); $('stayon').textContent = 'Stay in the cove'; $('stayon').hidden = false; $('stayon').onclick = () => this.closeCard(); $('again').onclick = () => { this.closeCard(); this.onEnd(); }; }

  private draw(dt: number): void {
    const { game: D, life, sea } = this, m = D.me, L = life.length, own = this.bodies[L < 40 ? 0 : 1], a = own.art, walk = m.floor && (D.stones >= 5 || D.stage === 3) && life.alive, holds = walk && sea.controls.holding('KeyE', 'dig'); this.jaw = Math.max(0, this.jaw - dt * 3); for (const b of this.bodies) b.herd.mesh.visible = b === own; a.stance.length = L;
    a.update(dt, { speed: life.alive ? Math.max(m.speed / L, sea.controls.holding('Space', 'swim') && !walk ? 1.1 : 0) : 0, land: walk ? 1 : 0, turn: m.turn, jaw: this.jaw, nod: this.jaw > 0.2 && walk ? 0.5 : 0, crouch: holds ? 0.8 : 0, down: life.alive ? 0 : 1, at: { x: m.x, y: m.y, z: m.z, yaw: m.yaw } }, walk ? rift : (x, z) => rift(x, z) - 1e3); if (a.prints.length) { if (Math.random() < 0.3) sea.community.puff(m.x, rift(m.x, m.z) + 1, m.z, L * 0.1); a.prints.length = 0; } if (!walk) { a.stance.place.y = damp(a.stance.place.y, m.y, 30, dt); a.stance.aim.setFromEuler(E.set(-m.pitch, m.yaw, life.alive ? -m.turn * 0.16 : 1.2)); } own.herd.show(0, a.stance, 1);
    const r = this.ring, t = sea.controls.enabled && life.alive && !life.adult ? D.target() : null, d = t ? D.reach(t) : 1e9; if (this.short && life.alive) { const b = this.nearest; if (Math.hypot(b.x - m.x, b.z - m.z) < 900) return r.lay({ height: rift }, b.x, b.z, b.r, 2, D.bed ? 0xffc65a : 0xffffff, 0.5, 0.97); } if (!t || d > L * 3.2) return r.hide(); const gold = d < D.span; r.lay({ height: () => t.y - t.L * 0.2 }, t.x, t.z, lerp(t.L * 0.8, t.L * 1.3, clamp(d / (L * 3))) + 1, 0, gold ? 0xffc65a : 0xffffff, gold ? 0.95 : 0.35, 0.9);
  }
  private advice(): string {
    const { life: l, game: D, sea } = this, m = D.me, E = key('E', this.buttons.dig), F = key('F', this.buttons.action), UP = key('Space', this.buttons.swim), W = D.storm; if (!l.alive || sea.hud.danger > 0.8 || l.legacy) return '';
    if (W) { if (W.part !== 'still') return m.floor ? `Hold ${E}!` : `Down! Hold ${E}!`; if (m.breath < 0.3) return `Up for air with ${UP}, now that it is calm.`; return D.sting > 0.5 ? 'Get to the clear water!' : ''; }
    if (m.breath < 0.34) return m.y > -m.L * 0.16 ? '' : `Hold ${UP} until you reach the air.`; if (m.y > -m.L * 0.16 && m.breath < 0.95) return 'Breathe in.'; const t = D.target(), d = t ? D.reach(t) : 1e9; if (this.short) return D.bed ? `Hold ${E} on the pebbles: ${D.stones} of ${NEED[D.stage]}.` : ''; if (t && d < D.span) return `Press ${F}!`;
    if (l.stage === 0) return l.food > 3 || !t ? '' : Math.hypot(t.x - m.x, t.z - m.z) < 30 && m.y > t.y + 8 ? `Right below you. Hold ${E}.` : ''; if (l.food > 3 || !t) return ''; const s = D.shoals[t.shoal], off = Math.hypot(s.x - m.x, s.z - m.z); return off < s.wide * 1.2 && m.y > s.y + 40 ? 'They are right below you. Let go and sink.' : m.y < s.y - 60 && off < 400 ? `You are below them. Rise with ${UP}.` : '';
  }
  private show(dt: number, playing: boolean): void {
    const { life, game: D, sea: { hud } } = this, m = D.me, foul = !!D.storm && D.sting > 0.06 && m.breath > 0.4, name = foul ? 'Foul water' : 'Breath', label = $('energy').firstChild!; if (label.nodeValue !== name) label.nodeValue = name; hud.flag('energy', 'show', playing); hud.bar('fuel', foul ? D.sting : m.breath); hud.flag('energy', 'low', foul ? D.sting > 0.5 : m.breath < 0.34); hud.text('stage', `${life.now.name}, ${Math.round(life.length)} cm`);
    hud.bar('growth', life.adult ? (life.legacy ? 1 : clamp((CLEAR[0].z - m.z) / (CLEAR[0].z - shore(COVE.x) - 300))) : clamp(life.food / life.now.food)); hud.flag('growbar', 'ready', false); hud.flag('moult', 'show', playing && touch && !life.adult); hud.flag('state', 'bad', life.wound > 0); hud.flag('state', 'good', D.hunter.mood === 'chase' && D.hidden); const stones = D.stage ? ` · Stones: ${D.stones} of ${FULL}` : '';
    hud.text('state', life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : life.adult ? (life.legacy ? 'Fully grown' : 'Out of the deep') : `${life.stage ? 'Fish' : 'Shrimps'}: ${Math.floor(life.food)} of ${life.now.food}${stones}`); hud.bar('stamina', 1); hud.flag('effort', 'show', false); if (!playing) return; hud.tip(this.advice()); hud.update(dt);
  }
}
