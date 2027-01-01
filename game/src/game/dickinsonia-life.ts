import * as THREE from 'three/webgpu';
import { clamp, damp } from '../core/noise.ts';
import { LEGACIES } from '../data/legacies.ts';
import { Outline, Quilts, type Pose } from '../creature/nilpena.ts';
import { $ } from '../ui/hud.ts';
import { note } from '../ui/guide.ts';
import type { Body } from '../world/apart.ts';
import type { MatCompany } from '../world/nilpena.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import type { Mark } from './legacy.ts';
import { Life, type Saved } from './life.ts';
import { gapAt, Glide, NEED, TEARS } from './long-glide.ts';
import { HOME, LAST, thicketsBy } from './mat.ts';
import { CLEAN, DICKINSONIA_STAGES, Quilted, SOAK } from './quilted.ts';

const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>', ME = '<i>Dickinsonia</i>', GOLD = 0xffcf6e, WHITE = 0xe8fff2, GREY = 0x6d7f86, RED = 0xff7a5c;

/** One life as Dickinsonia, on the mats of Nilpena. Nobody hunts it: the danger is the water. The rules are in `quilted.ts`, and those of the last chapter in `long-glide.ts`. */
export class DickinsoniaLife extends Chapter<MatCompany> {
  readonly id = 'dickinsonia'; readonly buttons = { swim: 'Feed', dig: 'Hold on', action: '', dash: 'Stretch' }; readonly keys = 'Space feed, Shift stretch, E hold on';
  readonly life: Life; readonly player = { position: new THREE.Vector3(), yaw: 0, altitude: 0 }; override readonly roam = { near: 30, far: 400, edge: HOME }; readonly rules: Quilted;
  private body: Quilts; private pose: Pose = { x: 0, z: 0, yaw: 0, length: 8, bend: 0, phase: 0, effort: 0, press: 0, flat: 0, stretch: 0, air: 0, y: 0, roll: 0, nose: 0, hue: 0.12, pale: 0, torn: 0 }; private lines = [new Outline(), new Outline()]; private meals = 0; private offer = 5; private glow = 0; private air = 0; private heading = 0; private pulse = 0; private storms = 0;
  /** While the picture is dark, nobody moves. */ private dim = false; private shade: HTMLElement;
  constructor(sea: Sea<MatCompany>, saved: Partial<Saved> | null) {
    super(sea); const low = sea.texture <= 512; this.shade = Object.assign(document.createElement('div'), { className: 'parched' }); document.body.append(this.shade); this.life = new Life(saved, DICKINSONIA_STAGES); this.rules = new Quilted(this.life); this.body = new Quilts(1, low ? 60 : 96, low ? 18 : 28, sea.texture); this.root.add(this.body.mesh, ...this.lines.map((l) => l.mesh)); this.begin(true);
  }
  /** In the last chapter, until the storm lets go of it. */ private get flying(): Glide | null { const G = this.rules.glide; return G && (G.phase === 'lift' || G.phase === 'fly') ? G : null; }
  /** In the last flight the eye comes closer. */ private near = 1;
  get view() { return { position: this.player.position, yaw: this.player.yaw, scale: 1.35 * (this.life.length / 8) ** 0.85 * this.near, steps: 0, weight: 0, digging: 0, swimming: 0, foot: 0.3 }; }
  get dangers() { return []; } *outlines(): Generator<Body> { /* the rules keep everybody apart */ }
  override leave(): void { super.leave(); this.dim = false; this.shade.classList.remove('show'); this.shade.remove(); this.sea.controls.led = this.sea.controls.bushy = false; }

  begin(first = false): void {
    const { rules: R, sea, player: p } = this, m = R.me; if (!document.body.contains(this.shade)) document.body.append(this.shade); if (R.glide?.phase === 'over') R.settle(); R.begin(); sea.community.rules = R; sea.terrain.follow(m.x, m.z); this.air = this.flying ? 1 : 0; p.position.set(m.x, sea.terrain.height(m.x, m.z) + this.life.length * 0.05, m.z); p.yaw = m.yaw; this.heading = 0;
    if (this.flying) { sea.controls.reset(Math.PI / 2 + 0.5); this.heading = sea.controls.yaw; sea.controls.pitch = 0.34; } else { const f = this.forage(); if (f) { this.face(f); m.yaw = p.yaw; } else sea.controls.reset(m.yaw); sea.controls.pitch = 0.62; } this.closeCard(); this.after(() => this.brief(), first ? 0.6 : 1.2);
  }
  private brief(): void {
    const { life, sea: { hud } } = this; if (!life.alive || this.rules.glide) return; if (life.stage === 0) hud.tip('No animal that hunts large prey is known from this sea. Nobody is after you. But the water can tear you off the ground, others want the same food, and you have no mouth: you lie down on your food.', 9);
    if (life.stage === 1) hud.tip('You are as long as a finger now. Lay your prints side by side: a row feeds you more, and it keeps others off your mat.', 7);
    if (life.stage === 2) hud.tip('You no longer fit between the tubes. From now on, turn your head into a surge and hold on. The thickest mats lie out in the open.', 8);
  }
  override forage(): Spot | null { const f = this.rules.food(); if (!f) return null; this.goal = f.label; return { x: f.at.x, y: this.sea.terrain.height(f.at.x, f.at.z), z: f.at.z }; }
  override newFood(): Spot | null { return this.meals < 4 ? this.forage() : null; }
  override get concluding(): boolean { return !!this.rules.glide && this.rules.glide.phase !== 'over'; } override get hushed(): boolean { return !!this.rules.glide; }
  override get errand(): Mark | null { const G = this.rules.glide; if (!G || G.phase === 'over' || !this.life.alive) return null; if (G.phase === 'row') { const f = this.rules.food(); return f ? { x: f.at.x, z: f.at.z, label: f.label } : null; } const m = this.rules.me; return m.x > 1850 ? { x: LAST.x, z: LAST.z, label: 'Clean mat' } : { x: m.x + 260, z: gapAt(m.x + 60), label: 'Way through' }; }

  update(dt: number): void {
    const { rules: R, sea, player: p, life } = this, { controls } = sea, reading = document.body.classList.contains('card'), playing = controls.enabled && !reading && !this.dim, i = controls.read(), m = R.me, G = this.flying, deep = life.length < 15 && thicketsBy(m.x, m.z).some((t) => Math.hypot(t.x - m.x, t.z - m.z) < t.r + 9); sea.community.rules = R;
    if (!(reading && life.alive) && !this.dim) R.update(dt, playing ? { x: i.x, z: i.z, run: controls.dash, hold: i.dig, feed: controls.holding('Space', 'swim') } : { x: 0, z: 0, run: false, hold: false, feed: false }, playing && !sea.calm);
    const e = 1 - Math.exp(-20 * dt), g = sea.terrain.height(m.x, m.z); p.position.x += (m.x - p.position.x) * e; p.position.z += (m.z - p.position.z) * e; p.position.y = damp(p.position.y, g + life.length * 0.05 + (G ? G.y : 0), 8, dt); p.yaw = m.yaw; p.altitude = 0; if (G && playing) { controls.yaw = damp(controls.yaw, this.heading, 3, dt); controls.pitch = damp(controls.pitch, 0.3, 2, dt); } else if (playing && life.alive) controls.tilt(deep ? 1.05 : 0.62, dt);
    controls.bushy = deep; this.near = damp(this.near, R.glide && R.glide.phase !== 'row' && R.glide.phase !== 'over' ? 0.76 : 1, 1.2, dt);
    if (R.glide) { for (const n of R.glide.news.splice(0)) this.ride(n); if (R.glide.gone) { R.glide.gone = false; this.dark(() => this.begin(), 0.5); } } for (const n of R.news.splice(0)) this.tell(n);
    // The warning arc shows where the water comes from.
    const S = R.sky, near = S.mode === 'warn' ? 0.3 + 0.35 * clamp(1 - S.t / 4) : S.mode === 'blow' ? (R.lee() || (i.dig && R.facing > 0.55) ? 0.35 : 0.75) : 0; this.compass(S.way + Math.PI, playing && life.alive && !R.glide ? near : 0); if (!R.glide && life.adult && !life.legacy && playing && (this.offer -= dt) <= 0) this.over(); this.draw(dt, playing); this.show(dt, playing, i.dig);
  }
  /** The picture goes dark for a moment while something is set up. */
  private dark(act: () => void, wait = 0.6): void { this.shade.classList.add('show'); this.dim = true; this.after(() => { act(); this.after(() => { this.shade.classList.remove('show'); this.dim = false; }, 0.5); }, wait); }
  private launch(): void { this.dark(() => { this.launchNow(); this.sea.hud.toast(`<b>Your last chapter</b> ${LEGACIES.dickinsonia.title}`, 5); }, 1.1); }
  /** For pictures and tests: the last chapter, from one of its marks. */
  launchNow(mark = 0): void { const G = new Glide(); G.mark = mark; this.rules.glide = G; this.begin(); }

  private ride(n: string): void {
    const { sea: { hud, sound }, life } = this, G = this.rules.glide!, go = touch ? 'Steer' : `Steer with ${key('A', '')} and ${key('D', '')}`; if (n === 'flies') hud.tip(`The water has you. ${go}. ${touch ? 'Pull back' : key('S', '')} lifts your front and you climb, ${touch ? 'push forward' : key('W', '')} and you dive.`, 7);
    if (n === 'frond' || n === 'spine') { sound.cue('crack'); this.hit(); hud.tip(n === 'frond' ? (this.once('frond') ? 'You tore yourself on a frond. Look for the way through, and start to lean early.' : 'Torn!') : 'Spines! They lie flat on the ground. Fly a little higher.', 3); } if (n === 'mark') { sound.cue('find'); hud.toast('<b>Farther on</b> The storm will not take you back behind this place.', 3); }
    if (n === 'sand' && this.once('sand')) hud.tip('Sand is raining down, and it presses you to the floor. Go round the brown curtains.', 4.5); if (n === 'brush' && this.once('brush')) hud.tip('You brush the floor. That slows you down, but spines lie there.', 4);
    if (n === 'near') { sound.cue('find'); hud.tip(`Dark, clean mat ahead! Go down to the floor, and hold ${key('E', this.buttons.dig)} to brake and grip it.`, 6); } if (n === 'fast' && this.once('fast')) hud.tip('Too fast to grip. Keep holding, and slide.', 2); if (n === 'lost') { sound.cue('crack'); this.hit(); hud.tip('Torn too often. The storm rolls you up and lets you go.', 4); } if (n === 'past') hud.tip('You were carried past it. Get down to the floor earlier, and hold on.', 5);
    if (n === 'lands') { sound.cue('find'); sound.thud(0.5, 0, 60); hud.toast('<b>You hold on</b> The storm goes on without you.', 4); this.after(() => hud.tip(`Nobody has ever fed here. Lay ${NEED} clean prints in one row.`, 6), 1.5); this.sea.controls.reset(Math.PI / 2); this.sea.controls.pitch = 0.62; }
    if (n === 'done') { const T = LEGACIES.dickinsonia; life.legacy = 1; sound.cue('find'); this.onSave(); this.after(() => { if (!life.alive) return; this.card(T.title, `${T.done}<ul>${T.proof.map(note).join('')}</ul><p>This is a first piece of a new level. How the sand buried you, and how your print was found, comes with the rest of it.</p>`, 'Keep exploring'); $('again').onclick = () => { this.closeCard(); this.dark(() => { this.rules.settle(); this.begin(); }); }; }, 2.4); } void G;
  }
  private tell(n: string): void {
    const { life, sea, rules: R } = this, { hud, sound, journal } = sea, say = (id: string, text: string, t = 5) => { if (this.once(id)) hud.tip(text, t); }, size = life.stage, E = key('E', this.buttons.dig), S = key('Space', this.buttons.swim), [what, by] = n.split(':'), row = Number(by);
    if (what === 'print') { this.meals++; this.pulse = 1; sound.cue('eat'); if (row > 1) sound.step(0.5, 1 + Math.min(5, row) * 0.28); journal.learn(this.id, this.meals > 3 ? 2 : 1); this.onSave(); if (!R.glide) { if (row === 1 && this.meals < 3) hud.tip('Your print stays in the mat, pale and empty. Now move right beside it: when your outline turns gold, the next print goes on with the row, and feeds you more.', 7); if (row === 2) say('row', 'A row! Each clean print right beside the last one is worth more, up to the fifth.', 4.5); if (row === 5) hud.toast('<b>Five in a row</b> No crumb left behind.', 3); } }
    if (n === 'overlap') { sound.step(0.5, 0.6); say('overlap' + size, 'You lay mostly on ground that was empty already. Look for a white or golden outline before you lie down.', 4.5); } if (n === 'partly') { sound.cue('eat'); this.meals++; say('partly', 'Partly empty. It feeds you a little, but it breaks your row.', 4); } if (n === 'nothing') { sound.step(0.4, 0.5); say('nothing', 'There is nothing here to take in. Clean mat is dark.', 4); }
    if (n === 'rival') { journal.learn(this.id, 2); say('rival', 'Another one has fed right beside you. What it has covered is gone. Be there first, or cut it off: you can push smaller ones aside.', 5.5); }
    if (n === 'edge') hud.tip('Farther out the sand is bare, and there is nothing to feed on. Turn back to the mats.', 4); if (n === 'warn') { sound.cue('danger'); this.storms++; if (!R.glide) hud.tip(size < 2 ? (this.storms < 4 ? `<b>A surge is coming!</b> The fronds lean. Get in among the dense tubes, where the water stands still, or hold ${E} when it hits.` : 'A surge is coming!') : this.storms < 7 ? `<b>A surge is coming!</b> The red arc shows from where. Turn your head towards it, and hold ${E} while it blows.` : 'A surge is coming!', 4.5); } if (n === 'over' && life.alive) { say('over', 'It is over. Watch the fronds: they lean before the next one.', 3.5); if (R.lee()) journal.learn('funisia', 2); }
    if (n === 'gust') sound.thud(0.5, 0, 46); if (n === 'puffed') { sound.step(0.5, 0.6); say('puffed', 'Your grip is used up. Hold on only while the water pulls, and let go in between.', 5); } if (n === 'hungry') { sound.cue('danger'); say('hungry', 'You are growing pale. Feed soon, on any mat you can find.', 4); } if (n === 'slid') hud.tip('The water got under your rim, and rolled you over.', 2.5);
    if (n === 'torn') { this.hit(); sound.cue('crack'); hud.tip('Your edge is torn. Until it heals you take in less, and if you come off again, the storm keeps you.', 5.5); } if (n === 'ready') { sound.cue('find'); hud.tip('You are full. New ribs form at one end, and you grow.', 3.5); }
    if (n === 'taken') { this.hit(); sound.cue('crack'); this.fallen('Carried off by the storm', `<p>The water got under your rim while it was still torn. Many storms swept over this sea floor, and some tore everything loose.</p><p>On some beds at Nilpena, a third of all ${ME} have an edge that a current had lifted or folded.</p>`); } if (n === 'starved') { this.hit(); this.fallen('Starved', `<p>You found no clean mat in time. Where others have fed, nothing is left to take in for a long while.</p><p>What happened to the mat after ${ME} had fed is seen in its pale prints. How long it took to grow back is not known.</p>`); }
    if (n === 'grown') { sound.cue('find'); this.meals = 0; hud.toast(`<b>${life.now.name}</b> You are ${Math.round(life.now.length)} cm long.`, 5); this.onSave(); if (life.adult) { journal.learn(this.id, 3); this.onSave(); this.after(() => this.over(), 3.5); } else this.after(() => this.brief(), 2.5); } void S; void SOAK;
  }
  private fallen(title: string, html: string): void { this.onSave(); this.after(() => { if (!this.life.alive) this.card(title, html + GUESS, this.life.stage ? 'Start again from this size' : 'Start again'); }, 1.6); }
  private over(): void {
    const { life, sea } = this; if (!life.alive || life.legacy || this.rules.glide || !sea.controls.enabled) return; const T = LEGACIES.dickinsonia; this.offer = 90;
    this.card('Fully grown', `<p>You are 80 cm long and thinner than a hand. Nothing larger is known to have moved over this sea floor.</p>${GUESS.replace('Our guess', 'Our guess: how you moved, and how long it took you to grow')}<p>${T.about}</p>`, T.button); $('again').onclick = () => { this.closeCard(); this.launch(); }; $('stayon').textContent = 'Stay on the mat'; $('stayon').hidden = false; $('stayon').onclick = () => this.closeCard();
  }

  private draw(dt: number, playing: boolean): void {
    const { rules: R, life, pose: p } = this, m = R.me, G = this.flying, T = m.tumble, L = life.length, g = (x: number, z: number) => this.sea.terrain.height(x, z); this.air = G ? damp(this.air, 1, 5, dt) : T > 0 ? damp(this.air, 1, 14, dt) : damp(this.air, 0, 9, dt); if (this.air < 0.004) this.air = 0;
    Object.assign(p, { x: m.x, z: m.z, yaw: m.yaw, length: L, bend: G || T > 0 ? 0 : m.bend, phase: m.phase, effort: G ? 0.6 : clamp(m.speed / (L * 0.9)) * (m.press > 0.3 ? 0.2 : 1), press: m.press, flat: Math.max(m.flat, m.lift > 0.5 ? 0 : m.flat), stretch: m.stretch, air: this.air, y: G ? Math.max(G.y, L * 0.02) : T > 0 ? L * 0.3 : 0, roll: G ? -G.lean : m.roll, nose: G ? G.nose : 0 });
    // Water under its rim lifts it on the side it comes from, before it lets go.
    if (!G && T <= 0 && m.lift > 0.05 && R.sky.g > 0) { p.air = Math.max(p.air, 0.5 * clamp(m.lift)); const side = Math.sin(R.sky.way - m.yaw); p.roll = -side * m.lift * 0.55; p.nose = Math.max(0, R.facing) * m.lift * 0.3; p.y = L * 0.04 * m.lift; }
    p.pale = damp(p.pale, clamp((0.45 - life.energy) / 0.45) * (life.adult ? 0 : 1), 2, dt); p.torn = damp(p.torn, clamp(life.wound * 1.6) + (G ? 0.3 * G.tears : 0), 6, dt); this.body.show(0, p, g); this.body.send(); this.pulse = Math.max(0, this.pulse - dt * 1.6);
    const [mine, next] = this.lines, feeds = playing && life.alive && !life.ready && !G && T <= 0 && (!life.adult || R.glide?.phase === 'row'); if (!feeds) { mine.hide(); next.hide(); return; } const o = R.offer, good = o.fresh >= CLEAN && o.food > 0.25, color = m.sated ? GREY : m.lift > 0.3 ? RED : good ? (o.row ? GOLD : WHITE) : GREY; this.glow = damp(this.glow, m.press > 0.2 ? 0.95 : good ? 0.62 : 0.3, 7, dt); mine.lay({ ...R.lie, length: L * (1 + 0.12 * (1 - m.press) + 0.25 * this.pulse) }, g, color, this.glow, 0.04 + 0.05 * clamp(m.soak));
    const f = R.food(), far = f ? Math.hypot(f.at.x - m.x, f.at.z - m.z) : 1e9; if (f && far < L * 5 + 20 && far > L * 0.25 && (this.meals < 6 || f.label === 'Next print')) next.lay(f.at, g, f.label === 'Next print' ? GOLD : WHITE, 0.3, 0.035); else next.hide();
  }
  private advice(hold: boolean): string {
    const { life: l, rules: R } = this, m = R.me, S = R.sky, E = key('E', this.buttons.dig), feed = key('Space', this.buttons.swim), G = R.glide; if (!l.alive) return ''; if (this.flying) return m.x > 1950 ? `Down to the floor, and hold ${E}.` : ''; if (G?.phase === 'row') return m.sated ? `Let go of ${feed}, and move on.` : ''; if (l.adult) return ''; if (S.mode === 'blow' && S.t > 0) return R.lee() ? 'The tubes keep the water off you.' : hold ? (l.stage > 1 && R.facing < 0.55 ? 'Turn your head into the water!' : '') : `Hold ${E}!`;
    if (S.mode === 'blow' && hold) return `Let go of ${E} and rest, until it pulls again.`; if (l.ready) return ''; if (m.sated && m.press > 0.5) return `This print is done. Let go of ${feed}, and move on.`; if (this.meals > 3) return ''; const o = R.offer; if (m.press > 0.3) return 'Keep still while you take it in.'; return o.fresh >= CLEAN && o.food > 0.35 ? `Hold ${feed} to lie down and feed.` : '';
  }
  private show(dt: number, playing: boolean, hold: boolean): void {
    const { life, rules: R, sea: { hud } } = this, m = R.me, S = R.sky, G = R.glide, fly = this.flying, row = R.row && R.clock - R.row.t < 14 && R.row.n > 1 ? R.row.n : 0, blow = !G && S.mode === 'blow'; hud.text('stage', `${life.now.name}, ${Math.round(life.length)} cm`); hud.bar('growth', G ? G.progress(m.x) : life.adult ? 1 : clamp(life.food / life.now.food)); hud.flag('growbar', 'ready', life.ready); hud.flag('energy', 'show', !life.adult); hud.bar('fuel', life.energy); hud.flag('energy', 'low', life.energy < 0.25); hud.flag('moult', 'show', false);
    hud.flag('state', 'bad', life.wound > 0 || m.puffed || (blow && !R.lee()) || (!!fly && fly.tears > 0)); hud.flag('state', 'good', (blow && R.lee()) || row > 1); hud.text('state', fly ? `Tears: ${fly.tears} of ${TEARS}` : G?.phase === 'row' ? `Last row: ${G.prints} of ${NEED}` : blow && R.lee() ? 'Sheltered' : life.wound > 0 ? `Torn: ${Math.ceil(life.wound * life.woundTime)} s` : blow ? 'Surge!' : S.mode === 'warn' ? 'A surge is coming' : life.adult ? 'Fully grown' : life.ready ? 'Growing' : row ? `Row of ${row}` : life.energy < 0.25 ? 'Starving' : `Mat: ${Math.floor(life.food)} of ${life.now.food}`);
    hud.bar('stamina', m.breath); hud.flag('effort', 'show', m.breath < 0.98); if (!playing) return; hud.tip(this.advice(hold)); hud.update(dt);
  }
  /** What the bar for its grip is called. */ override get strain(): string { return this.rules.me.puffed ? 'Grip gone: rest' : 'Grip'; }
}
