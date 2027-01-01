import * as THREE from 'three/webgpu';
import { clamp, damp, smooth } from '../core/noise.ts';
import { Herd } from '../creature/flesh.ts';
import { HERRERASAURUS_COAT, herrerasaurus } from '../creature/herrerasaurus.ts';
import { Strider, StriderHide } from '../creature/strider.ts';
import { $ } from '../ui/hud.ts';
import type { Body } from '../world/apart.ts';
import type { PlainCompany } from '../world/ischigualasto.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import { Herrerasaurus, HERRERASAURUS_STAGES, type Say } from './herrerasaurus.ts';
import { REACH } from './ischigualasto.ts';
import { Life, type Saved } from './life.ts';
import { near } from './open-plain.ts';
import { Ring } from './ring.ts';

const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>', SAURO = '<i>Saurosuchus</i>', HYPER = '<i>Hyperodapedon</i>', GIANT = '<i>Ischigualastia</i>', ME = '<i>Herrerasaurus</i>';
/** One life as Herrerasaurus on the open plain. There are no chapters: what to do next depends on hunger, thirst, the rain and who is near. The rules are in `herrerasaurus.ts` and `open-plain.ts`. */
export class HerrerasaurusLife extends Chapter<PlainCompany> {
  readonly id = 'herrerasaurus'; readonly buttons = { swim: '', dig: 'Crouch', action: 'Bite', dash: 'Run' }; readonly keys = 'F bite, hold F eat / drink, E crouch, Shift run';
  readonly life: Life; readonly player = { position: new THREE.Vector3(), yaw: 0, altitude: 0 }; override readonly roam = { near: 60, far: 900, edge: REACH * 1.5 }; readonly game: Herrerasaurus; private bodies: { herd: Herd; art: Strider }[]; private bite = false; private ring = new Ring(); private steps = 0; private jaw = 0; private nod = 0; private gulp = 0; private finish = 0; private seen: Record<string, number> = {}; private crash = 99; private bolt = 99;
  constructor(sea: Sea<PlainCompany>, saved: Partial<Saved> | null) {
    super(sea); const low = sea.texture <= 512; this.life = new Life(saved, HERRERASAURUS_STAGES); this.game = new Herrerasaurus(this.life, (x, z) => sea.terrain.height(x, z), 230 + Math.floor(Math.random() * 1e4)); this.bodies = [1, 0].map((young) => { const hide = new StriderHide(herrerasaurus(young), low ? 0.4 : 0.7), herd = new Herd(hide, 1, HERRERASAURUS_COAT); herd.room = 0.05; this.root.add(herd.mesh); return { herd, art: new Strider(hide) }; }); this.root.add(this.ring.mesh); this.begin(true);
  }
  override leave(): void { super.leave(); this.sea.sound.plain(); this.sea.hud.flag('thirst', 'show', false); }
  private get body() { return this.bodies[this.life.length < 130 ? 0 : 1]; }
  get view() { const m = this.game.me; return { position: this.player.position, yaw: this.player.yaw, scale: this.life.length / 9.5, steps: this.steps, weight: 1 + smooth(40, 400, m.L) * 1.2, digging: 0, swimming: 0, foot: 1 }; }
  *outlines(): Generator<Body> { /* the rules keep everybody apart */ }

  begin(first = false): void {
    const { game: G, sea, player: p, life } = this; sea.community.game = G; G.calm = sea.calm; if (!life.alive) life.restart(); G.begin(first); const m = G.me; sea.terrain.follow(m.x, m.z); m.y = sea.terrain.height(m.x, m.z); p.position.set(m.x, m.y, m.z); p.yaw = m.yaw; for (const b of this.bodies) b.art.put(m.x, m.y, m.z, m.yaw); this.jaw = this.nod = this.gulp = 0; sea.community.gather(); sea.controls.reset(m.yaw); sea.controls.pitch = 0.16; this.closeCard(); this.after(() => this.brief(), first ? 0.6 : 1.2);
  }
  private brief(): void { const { life, sea: { hud } } = this; if (!life.alive) return; hud.tip(['You are small, and the plain is wide. Insects live where something green grows. Water stands only where it has rained.', `You are fast now, and can take young ${HYPER}. When the water here dries up, follow the herds and the rain.`, `Hardly anything outruns you. But hunger, thirst and ${SAURO} never stop. How many days can you last?`][life.stage], 8); }
  /** What it needs most just now, and where that is. */
  private need(): { at: { x: number; z: number }; what: string } | null {
    const G = this.game, m = G.me; if (!this.life.alive) return null; if (G.water < 0.34 && G.water < this.life.energy + 0.15) return G.drinking ? null : { at: G.plain.water(m), what: 'Water' }; if (this.life.stage === 0) { const b = G.bug(); return b && { at: b, what: 'Insect' }; }
    const c = G.carcass(5000), w = G.mark(c ? near(c, m) : 1e9); return c ? { at: c, what: 'Meat' } : w && { at: w, what: w.young ? 'Young prey' : 'Prey' };
  }
  override forage(): Spot | null { const n = this.need(); return n && { x: n.at.x, y: this.sea.terrain.height(n.at.x, n.at.z) + 2, z: n.at.z }; }

  update(dt: number): void {
    const { life, sea, game: G, player: p } = this, { controls } = sea, playing = controls.enabled, i = controls.read(), m = G.me, bite = controls.holding('KeyF', 'moult'), hit = bite && !this.bite; this.bite = bite; G.calm = sea.calm; if (document.body.classList.contains('card') && life.alive) return this.draw(dt);
    G.update(dt, { x: i.x, z: i.z, run: controls.dash, low: i.dig, bite: hit && life.alive, hold: bite }, playing); p.position.set(m.x, m.y, m.z); p.yaw = m.yaw; if (hit && m.snap > 0.9) { this.jaw = 1; sea.sound.step(0.7, 1.5); } this.goal = this.need()?.what ?? 'Food';
    const P = G.plain, s = P.storm, wet = P.wetness(m); sea.sound.plain(playing ? 0.3 + 0.35 * P.heat + 0.5 * wet : 0.3, [0.2, 0.3, 0.4][G.stage]);
    // Thunder comes later the farther off it struck.
    if (s.flash < this.bolt) this.crash = clamp(near(s, m) / 5200, 0.15, 4); this.bolt = s.flash; if (this.crash < 90 && (this.crash -= dt) <= 0) { this.crash = 99; if (playing) sea.sound.thud(clamp(1.1 - near(s, m) / 16000, 0.25, 1), 0, 34); }
    this.point(); for (const n of G.news.splice(0)) this.tell(n); this.meet(dt); this.hunted(playing); this.draw(dt); this.show(dt, playing); if (this.finish > 0 && (this.finish -= dt) <= 0) this.over();
  }
  /** The pointer in the corner: water while there is any need of it, and otherwise the rain. */
  private point(): void { const { game: G } = this, m = G.me, P = G.plain, s = P.storm, w = P.water(m), way = (o: { x: number; z: number }) => Math.atan2(o.x - m.x, o.z - m.z), far = near(w, m); this.aim = !this.life.alive || G.drinking ? null : G.water < 0.62 || far > 2500 ? { way: way(w), label: `Water, ${Math.max(1, Math.round(far / 100))} m` } : s.mood === 'comes' || s.mood === 'rains' ? (near(s, m) > 3000 ? { way: way(s), label: 'Rain' } : null) : null; }
  /** Fills the database by looking: a few seconds close by. */
  private meet(dt: number): void { const { journal, community: C } = this.sea, m = this.game.me, far = 420 + m.L * 2.2; for (const o of C.all()) { const d = Math.hypot(o.x - m.x, o.z - m.z); if (d > far) continue; const t = (this.seen[o.id] = (this.seen[o.id] ?? 0) + dt); if (t > 0.6) journal.learn(o.id, 1); if (t > 9) journal.learn(o.id, 2); if (t > 40 && o.id !== this.id) journal.learn(o.id, 3); } }

  private tell(n: Say): void {
    const { life, sea, game: G } = this, { hud, sound, journal } = sea, E = key('E', this.buttons.dig), F = key('F', this.buttons.action), say = (id: string, text: string, t = 5) => { if (this.once(id)) hud.tip(text, t); }, stage = G.stage;
    if (n === 'caught' || n === 'meal') { sound.cue('eat'); this.gulp = n === 'meal' ? 0.9 : 0.5; this.jaw = 0.6; journal.learn(this.id, life.eaten > 5 ? 2 : 1); this.onSave(); if (n === 'meal') say('meal', `Hold ${F} to go on eating. The smell of blood travels with the wind, so do not stay too long.`, 6); } if (n === 'full') { sound.cue('eat'); this.onSave(); } if (n === 'missed') say('missed' + stage, stage ? 'Too far off. Get closer before you bite.' : `Too far off. Creep closer with ${E} first.`, 3.5); if (n === 'drinks') { sound.step(0.25, 2.2); this.gulp = Math.max(this.gulp, 0.3); }
    if (n === 'bitten') { sound.cue('crack'); this.jaw = 0.5; say('bitten', 'You hurt it. Stay on it, and bite again.', 4); } if (n === 'fell') { sound.thud(0.8, 0, 50); this.jaw = 0.5; journal.learn('hyperodapedon', 2); say('fell', `It is down. Hold ${F} over it to eat.`, 5); } if (n === 'parried') { sound.cue('crack'); say('parried', 'Its beak is in the way. Get round to its side or behind it.', 5); } if (n === 'beaked') { this.hit(); sound.cue('crack'); hud.tip('Its beak cut you! Keep away from its face.', 4); } if (n === 'alarm') say('alarm' + stage, `They noticed you, and run. Creep up with ${E}, with the wind in your face.`, 5); if (n === 'winded') say('winded', 'You are out of breath. Trot for a moment, and it comes back.', 4);
    if (n === 'seen') { sound.cue('danger'); const h = G.hunters[0]; if (h) journal.learn(h.body.id, 1); hud.tip(`${h?.body.id === 'herrerasaurus' ? 'A grown one of your own kind' : SAURO} is after you! ${stage < 2 ? `Run to shrubs, or in between the big ${GIANT}.` : 'You are faster. Run, and it gives up.'}`, 4); } if (n === 'aims') { sound.cue('danger'); hud.tip('It is about to bite. Turn off to the side!', 1.4); } if (n === 'miss') sound.thud(0.6, 0, 60); if (n === 'lost') say('lost' + stage, 'It has lost you, and looks for something else.', 3.5); if (n === 'smells') { sound.cue('danger'); hud.tip(`${SAURO} smells the meat, and is coming. Eat fast, or leave it.`, 4); } if (n === 'among') say('among', `In between the ${GIANT} nobody dares to hunt you.`, 4); if (n === 'chased') { sound.cue('find'); journal.learn(this.id, 3); hud.tip('You drove the other one off.', 3); }
    if (n === 'hurt') { this.hit(); sound.cue('crack'); say('hurt', 'You got away, but you are wounded. Another bite before that heals would be the end.', 5); }
    if (n === 'grown') { sound.cue('find'); hud.toast(`<b>${life.now.name}</b> You are ${(life.now.length / 100).toFixed(1)} m long.`, 5); this.onSave(); this.after(() => this.brief(), 4); if (life.adult) { journal.learn(this.id, 3); this.finish = 75; } }
    if (n === 'thirsty') { sound.cue('danger'); hud.tip(`You are thirsty. Follow the arrow to water, step in, and hold ${F} to drink.`, 6); } if (n === 'hungry') { sound.cue('danger'); hud.tip(stage ? 'You are hungry. Hunt, or find something dead.' : 'You are hungry. Look for insects where it is green.', 5); } if (n === 'rain') say('rain' + Math.floor(G.plain.clock / 480), 'Rain is coming down in one part of the plain. Water, shoots and herds will be there.', 6); if (n === 'drying') { hud.tip('The water here is nearly gone. Move on, to the rain or where the herds go.', 6); } if (n === 'night') say('night', `Night. They see you less well, and you see less too. ${SAURO} hunts by smell.`, 6); if (n === 'dawn') { hud.toast(`<b>Day ${G.plain.day}</b> You have lived to see it.`, 4); }
    if (n === 'dead' || n === 'parched' || n === 'starved') { this.hit(); sound.cue('crack'); const by = n === 'parched' ? ['Died of thirst', '<p>At noon the heat dries you out fast. Shrubs give shade, and night and rain are cool. Set off for water while the bar is still half full.</p><p>The soils of this place show long dry times and heavy rains.</p>'] : n === 'starved' ? ['Starved', `<p>${stage ? 'A dead animal is as good as one that you killed yourself. Where others hunt, something is left over.' : 'Insects are where it is green: round the water, and where rain has just fallen.'}</p>`] : G.cause === 'herrerasaurus' ? ['Killed by your own kind', `<p>A grown one does not care who you are. Shrubs hide you, and ${GIANT} keep it away.</p><p>Skulls of ${ME} do carry healed bites on the face, and their own kind is the likely biter. That they killed each other is our guess.</p>`] : [`Taken by ${SAURO.replace(/<\/?i>/g, '')}`, `<p>It is strong, but slow to turn and soon out of breath. Run early, turn off to the side when it opens its jaws, and get behind shrubs${stage < 2 ? ` or in between the ${GIANT}` : ''}.</p>`]; this.fallen(by[0], by[1]); }
  }
  /** The end of this first piece. The plain goes on. */
  private over(): void { if (!this.life.alive || !this.sea.controls.enabled || this.game.hunters.length) return void (this.finish = 2); this.card('The plain is yours', `<p>You have lived to day ${this.game.plain.day}. You are nearly grown, and fast enough for almost everything here. From now on you go where you like.</p>${GUESS}<p>This is the first piece of this place. The last part of this life and its ending are still to come.</p>`, 'Live on'); }
  private fallen(title: string, html: string): void { this.onSave(); this.after(() => { if (!this.life.alive) this.card(title, html + GUESS, this.life.stage ? 'Start again from this size' : 'Start again'); }, 1.6); }
  private hunted(playing: boolean): void { const m = this.game.me, top = this.game.hunters.map((h): [number, number, number] => [h.body.x, h.body.z, h.mood === 'search' ? 0.35 : h.mood === 'chase' ? 0.6 : 1]).sort((a, b) => b[2] - a[2])[0]; this.compass(top ? Math.atan2(top[0] - m.x, top[1] - m.z) : 0, playing && this.life.alive && top ? top[2] : 0); }

  private draw(dt: number): void {
    const { game: G, life, sea } = this, m = G.me, L = life.length, now = this.body, a = now.art, g = (x: number, z: number) => sea.terrain.height(x, z), C = sea.community; this.jaw = Math.max(0, this.jaw - dt * 3.2); this.gulp = Math.max(0, this.gulp - dt); for (const b of this.bodies) b.herd.mesh.visible = b === now;
    const f = G.stage ? G.mark(L) : G.bug(), close = !!f && near(f, G.mouth) < G.reach(f) + L * 0.15, want = G.busy ? -1 : m.snap > 0.15 ? (G.stage && !(f && 'young' in f && f.young) ? -0.35 : -0.9) : close ? -0.5 : m.low > 0.5 ? -0.25 : 0; this.nod = damp(this.nod, want, G.busy ? 6 : 12, dt); const chew = G.busy === 'eats' ? 0.3 + 0.3 * Math.sin(G.plain.clock * 9) : G.busy === 'drinks' ? 0.1 : this.gulp > 0 ? 0.3 * Math.sin(this.gulp * 12) ** 2 : 0;
    a.stance.length = L; a.update(dt, { speed: life.alive ? m.speed / L : 0, land: 1, turn: m.turn, jaw: Math.max(this.jaw, chew), nod: this.nod, look: 0, crouch: life.alive ? m.low * 0.9 : 0, shake: G.busy === 'eats' ? 0.35 : 0, grab: m.snap > 0.3 && G.stage ? 1 : 0, down: life.alive ? 0 : 1, flat: true, at: { x: m.x, y: m.y, z: m.z, yaw: m.yaw } }, g);
    for (const q of a.prints) { C.tread(q.x, q.z, q.yaw, L * 0.052, q.left, m.speed / L); this.steps += 1; if (L > 150) sea.terrain.dig(q.x, q.z, L * 0.02, 0.3, 1); } a.prints.length = 0; now.herd.show(0, a.stance, m.depth > 1 ? 1 : 1.7);
    // A ring shows what a bite would catch: gold when it would meet, red when a beak is in the way.
    const r = this.ring, flat = { height: (x: number, z: number) => Math.max(g(x, z), G.plain.level(x, z)) }, mouth = G.mouth; if (!sea.controls.enabled || !life.alive) return r.hide(); const c = G.carcass(L * 5), w = c ?? (G.stage ? G.mark(L * 5) : null), b = G.stage ? null : G.bug();
    if (c) r.lay(flat, c.x, c.z, c.L * 0.5, 2, 0xffd27a, G.feeding ? 0.9 : 0.45, 0.94); else if (b && near(b, mouth) < L * 9) { const on = near(b, mouth) < G.reach(b); r.lay(flat, b.x, b.z, 20, 1, on ? 0xffd27a : 0xffffff, on ? 0.95 : 0.45, 0.88); } else if (w) { const on = near(w, mouth) < G.reach(w), bad = G.faced(w) && near(w, m) < L * 2; r.lay(flat, w.x, w.z, w.L * 0.5, 2, bad ? 0xff5a3a : on ? 0xffd27a : 0xffffff, on || bad ? 0.9 : 0.3, 0.94); } else r.hide();
  }
  private advice(): string {
    const { life: l, game: G, sea } = this, E = key('E', this.buttons.dig), F = key('F', this.buttons.action), R = key('Shift', this.buttons.dash), m = G.me; if (!l.alive || sea.hud.danger > 0.8) return ''; if (G.hunters.length) return m.hidden ? 'It cannot see you. Keep still.' : m.guarded ? 'Stay in between the big ones.' : '';
    if (G.drinking && G.water < 0.9 && !G.busy) return `Hold ${F} to drink.`; if (G.feeding && !G.busy) return `Hold ${F} to eat.`; if (G.busy || G.water < 0.3) return '';
    if (G.stage === 0) { const b = G.bug(), d = b ? near(b, G.mouth) : 1e9; if (b && d < G.reach(b)) return `Press ${F}!`; return d < 260 && l.eaten < 6 ? `Hold ${E} to creep up, then press ${F}.` : ''; }
    const w = G.mark(1800), d = w ? near(w, G.mouth) : 1e9; if (!w || l.eaten > 30) return ''; if (G.faced(w) && d < m.L * 1.6) return 'It faces you. Go round to its side.'; const h = G.plain.groups.find((q) => q.all.includes(w)); return h?.mood === 'flee' ? (d < m.L * 3 ? `After it: hold ${R}, and press ${F} when the ring is gold.` : '') : d > 700 ? `Hold ${E} to creep closer.` : `Now run: hold ${R}!`;
  }
  private show(dt: number, playing: boolean): void {
    const { life, game: G, sea: { hud, calm } } = this, m = G.me, label = $('energy').firstChild!, L = life.length; if (label.nodeValue !== 'Food') label.nodeValue = 'Food';
    for (const [row, bar, v] of [['energy', 'fuel', life.energy], ['thirst', 'drink', G.water]] as const) { hud.flag(row, 'show', playing && !calm); hud.bar(bar, v); hud.flag(row, 'low', v < 0.3); }
    hud.text('stage', `${life.now.name}, ${L >= 99.5 ? `${(L / 100).toFixed(1)} m` : `${Math.round(L)} cm`}, day ${G.plain.day}`); hud.bar('growth', life.adult ? 1 : clamp(life.food / life.now.food)); hud.flag('growbar', 'ready', false); hud.flag('moult', 'show', playing && touch); hud.flag('state', 'bad', life.wound > 0); hud.flag('state', 'good', (m.hidden || m.guarded) && life.wound <= 0);
    hud.text('state', life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : m.guarded ? 'Safe in the herd' : m.hidden ? 'Out of sight' : life.adult ? `Days lived: ${G.plain.day - 1}` : `Meals: ${Math.floor(life.food)} of ${life.now.food}`); hud.bar('stamina', m.stamina); hud.flag('effort', 'show', m.stamina < 0.98); if (!playing) return; hud.tip(this.advice()); hud.update(dt);
  }
}
