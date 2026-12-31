import * as THREE from 'three/webgpu';
import { clamp, damp } from '../core/noise.ts';
import { gogoFlock } from '../creature/gogo.ts';
import type { Flock } from '../creature/kit.ts';
import { Swimmer, type Fins } from '../creature/swimmer.ts';
import { $ } from '../ui/hud.ts';
import type { Body } from '../world/apart.ts';
import { swimmer } from '../world/bodies.ts';
import type { WallCompany } from '../world/gogo.ts';
import { nearest } from './bay.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import { Life, type Saved } from './life.ts';
import { AUSTRO_STAGES, bed, Breath, FULL, ledge, SHELLS, START, WALL, type Shell } from './tide.ts';

/** Centimetres. How fast it swam is our guess: slower than the hunters in a straight line, and quicker to turn. */
const FINS: Fins = { cruise: 52, dash: 120, turn: 3.3, climb: 36, keel: 4, ceiling: 130, dashTime: 1.3, rest: 5, bulk: { front: 13, back: 11, wide: 3, tall: 3.6 } };
const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>', NAMES = { snail: 'snail', goniatite: 'goniatite', lampshell: 'lamp shell' } as const, BOOK = { snail: 'snail', goniatite: 'goniatite', lampshell: 'lampshell' } as const;
/** How much one seed shrimp counts for at each size. */
const MITE = [0.25, 0.09, 0.08];

/** One life as Austroptyctodus, which eats along the edge of a poison that climbs the reef and drains away again. */
export class AustroptyctodusLife extends Chapter<WallCompany> {
  readonly id = 'austroptyctodus'; readonly buttons = { swim: 'Rise', dig: 'Sink', action: 'Bite', dash: 'Dash' }; readonly keys = 'Space rise, E sink, Shift dash, F take and crack a shell';
  readonly life: Life; readonly player: Swimmer; override readonly roam = { near: 60, far: 300, edge: WALL }; readonly breath = new Breath();
  private art: Flock; private clock = 0; private pressed = false; private jaw = 0; private gulp = 0; private noise = 0; private safe = 0; private done = false; private finish = -1; private snack = 0; private slips = 0; private heard = 0;
  constructor(sea: Sea<WallCompany>, saved: Partial<Saved> | null) {
    super(sea); this.life = new Life(saved, AUSTRO_STAGES); this.done = this.life.adult; this.player = new Swimmer(FINS, sea.terrain, sea.solids); this.art = gogoFlock('austroptyctodus', 1, 2); this.art.room = 0.3; this.art.exact.add(0); this.root.add(this.art.mesh); this.begin(true);
  }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow(this.life.length / 9, 0.8), steps: 0, weight: 0, digging: 0, swimming: clamp(p.speed / 50) }; }
  get dangers() { const p = this.player; return [this.threat(p.position, p.speed + 2, this.life.length * 0.6)]; }
  *outlines(): Generator<Body> { if (this.life.alive) yield swimmer(this.player, { player: true }); }

  begin(first = false): void {
    const { life, player, sea } = this, C = sea.community, T = C.tide; life.restart(); this.breath.left = 1; this.finish = -1; this.noise = this.snack = this.jaw = 0; player.size = life.now.length / FULL;
    // A new start always has clean water around it, and the poison just about to climb.
    const { x, z } = first ? START : this.quiet(player.position.x); T.level = first ? -262 : -300; T.begin('low', first ? 7 : 5); sea.terrain.follow(x, z); player.place(x, z, 0, 8 + life.now.length * 0.6); C.quarry = null; C.gather(x, z, this.roam.near, this.roam.far, this.roam.edge); this.face(this.forage() ?? { x, z: z + 100 }); this.closeCard();
  }

  /** Open water a third of the way down the wall, clear of the corals. */
  private quiet(from: number): { x: number; z: number } { const at = clamp(from, -WALL * 0.55, WALL * 0.55); for (let k = 0; k < 40; k++) { const x = at + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 9, z = ledge(x, -205); if (this.sea.community.wall.colonies.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + 13)) return { x, z }; } return START; }
  private get mouth(): Spot { const q = this.player, L = this.life.length, c = Math.cos(q.pitch); return { x: q.position.x + Math.sin(q.yaw) * L * 0.42 * c, y: q.position.y + Math.sin(q.pitch) * L * 0.42 - L * 0.03, z: q.position.z + Math.cos(q.yaw) * L * 0.42 * c }; }
  /** The closest shell that lies dazed and can be had before it comes to, or before the breath runs out. */
  private prize(): Shell | null { const C = this.sea.community, T = C.tide, p = this.player.position, deep = this.breath.left > 0.9 && T.phase === 'fall' ? 45 : -2; return C.shells.near(p, 300, (s) => s.state === 'dazed' && T.under(s) < deep && (T.under(s) > 0 || s.left > Math.hypot(s.x - p.x, s.z - p.z) / 60 + 0.5)); }
  override forage(): Spot | null {
    const C = this.sea.community, p = this.player.position; if (C.crack.shell) { if (this.safe > 4) return null; const t = nearest(C.wall.bay, p); this.goal = 'Thicket'; return t && Math.hypot(t.x - p.x, t.z - p.z) < 190 ? { x: t.x, y: bed(t.x, t.z) + 9, z: t.z } : null; }
    if (this.life.adult) return null; const s = this.prize(), c = C.clouds.nearest(p), far = (o: Spot) => Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z); if (s && (!c || far(s) < far(c) * (this.life.stage ? 2.6 : 1.1) || C.tide.phase === 'fall')) { this.goal = `Dazed ${NAMES[s.kind]}`; return { x: s.x, y: s.y, z: s.z }; } this.goal = 'Seed shrimps'; return c && { x: c.x, y: c.y, z: c.z };
  }

  update(dt: number): void {
    const { life, player, sea } = this, { controls, community: C } = sea, p = player.position, playing = controls.enabled, able = playing && life.alive, L = life.length; if (playing) life.update(dt); this.clock += dt; this.gulp = Math.max(0, this.gulp - dt * 4); this.noise = Math.max(0, this.noise - dt / 2.5); player.size = L / FULL; this.roam.far = 270 + 30 * this.view.scale; C.running = playing;
    if (life.alive) { const i = controls.read(); player.pace = C.crack.shell ? 0.82 : 1; player.update(dt, playing ? { x: i.x, z: i.z, up: (i.swim ? 1 : 0) - (i.dig ? 1 : 0), dash: controls.dash } : { x: 0, z: 0, up: 0, dash: false }, sea.near); }
    else p.y = Math.max(p.y - dt * 14, sea.terrain.height(p.x, p.z) + L * 0.12);
    this.safe = C.covered(p); C.quarry = { x: p.x, y: p.y, z: p.z, length: L, cover: this.safe, open: able && !sea.calm && life.grace <= 0 && !life.adult, loud: 1 + this.noise * 0.7 };
    if (able) { this.breathe(dt); this.bite(); this.feed(); if (life.grow()) this.bigger(); } this.haven = able ? this.refuge() : null; this.listen(able); this.carry(); this.draw(dt); this.show(dt, playing);
    if (this.finish > 0 && (this.finish -= dt) <= 0 && life.alive) { this.card('Fully grown', `<p>You have reached 28 centimetres. That is the length of <i>Materpiscis</i>, a close relative, as no length of a whole <i>Austroptyctodus</i> was found in our sources.</p><p>Tooth plates like yours were made for crushing, and seed shrimps have been found in the belly of one. Poisoned water did reach high in this sea. That it climbed the reef like a tide, and left animals dazed behind it, is our guess.</p><p>This is a first piece of the Gogo reef, made to try how it plays. The mate, the birth and the fossil ending are not built yet.</p>${GUESS}`, 'Start a new life'); $('stayon').textContent = 'Keep swimming'; $('stayon').hidden = false; $('stayon').onclick = () => this.closeCard(); $('again').onclick = () => { life.stage = life.food = life.eaten = 0; this.done = false; this.told.clear(); this.begin(true); this.onSave(); }; }
  }

  private breathe(dt: number): void {
    const { sea, player, life } = this, T = sea.community.tide, inside = T.under(player.position) > 0, was = this.breath.left, out = this.breath.update(dt, inside, player.dashing), now = this.breath.left; if (!inside) return;
    if (this.once('poison')) sea.hud.tip('You hold your breath in the poison. The bar shows how long. The hunters will not follow you in here.', 6); if (was > 0.5 && now <= 0.5) { sea.sound.cue('danger'); sea.hud.tip('Half your breath is gone. Swim up out of the poison.', 3); } if (was > 0.25 && now <= 0.25) { this.hit(); sea.sound.cue('danger'); sea.hud.tip('Up, now!', 2.5); }
    if (!out || life.grace > 0) { if (out) this.breath.left = 0.05; return; } sea.community.crack.drop(8); life.die(); this.hit(); this.onSave(); this.after(() => { if (!life.alive) this.card('Out of breath', `<p>The water down there holds no oxygen, and sulphur that poisons whatever breathes it.</p><p>Traces of bacteria that live on such sulphur were found in rock from this basin. What killed the fish that lie there is not known.</p>${GUESS}`, life.stage ? 'Start again from this size' : 'Start again'); }, 1.4);
  }
  /** Up the wall, for as long as the poison has it or is about to. */
  private refuge(): { way: number; label: string } | null { const T = this.sea.community.tide, p = this.player.position, u = T.under(p); if (u < (T.phase === 'rise' ? -9 : 0)) return null; const z = ledge(p.x, Math.min(-20, T.level + 40)); return { way: z < p.z ? Math.PI : 0, label: u > 0 ? 'Up to clean water' : 'Higher ground' }; }

  /** F takes a dazed shell, and then sets the tooth plates to it, bite by bite. */
  private bite(): void {
    const { sea, life } = this, C = sea.community, down = sea.controls.holding('KeyF', 'moult'), hit = down && !this.pressed, m = this.mouth, F = key('F', this.buttons.action); this.pressed = down; if (!hit) return; this.jaw = 1;
    if (!C.crack.shell) {
      const reach = life.length * 0.3 + 6, s = C.shells.near(m, reach, (o) => o.state === 'dazed'); if (s) { C.crack.take(s); sea.sound.step(1.6, 1.5); sea.journal.learn(BOOK[s.kind], 1); if (this.once('take')) sea.hud.tip(`Got it. Now crack it with ${F}. Give your jaws a moment between bites.`, 5); return; }
      const w = C.shells.near(m, reach); if (w && (w.kind !== 'goniatite') && this.once(`well${this.told.has('well1') ? 2 : 1}`)) sea.hud.tip(`This ${NAMES[w.kind]} is awake and holds on too tight. Those that the poison has washed over let go.`, 5); return;
    }
    const s = C.crack.shell, told = C.crack.bite(); if (told === 'slip') { sea.sound.step(0.7, 2.6); this.slips++; if (this.slips > 2 && this.once('slip')) sea.hud.tip('Too fast: your jaws slip. Wait until they have closed, then bite again.', 4.5); return; }
    this.noise = 1; sea.sound.cue('crack'); C.crunch(s); if (told !== 'open') return;
    const worth = C.crack.worth; C.crack.drop(9); C.spill(s, 6, 0.6); if (worth > 0) this.ate(worth); sea.journal.learn(BOOK[s.kind], 2); this.slips = 0; if (this.once('opened')) sea.hud.tip(`A whole shell is worth ${SHELLS[s.kind].worth} meals. Cracking is loud, so small fish come to steal and hunters listen. Carry shells into a thicket first.`, 7);
  }
  private feed(): void { const { sea, life } = this, n = sea.community.clouds.snap(this.mouth, life.length * 0.2 + 1.6); if (!n) return; this.jaw = Math.max(this.jaw, 0.7); this.gulp = 1; this.snack += n * MITE[life.stage]; if (this.once('mite')) sea.hud.tip('Seed shrimps. They bunch up tight just above the poison while it climbs.', 5); sea.journal.learn('ostracod', 1); if (this.snack >= 1) { const w = Math.floor(this.snack); this.snack -= w; this.ate(w); } }
  private ate(worth: number): void { const { life, sea } = this; life.eat(worth); this.gulp = 1; sea.sound.cue('eat'); sea.journal.learn(this.id, 1); if (life.eaten > 12) { sea.journal.learn(this.id, 2); sea.journal.learn('ostracod', 2); } this.onSave(); }
  private bigger(): void {
    const { life, sea } = this; sea.sound.cue('find'); life.grace = Math.max(life.grace, 6); sea.hud.toast(`<b>${life.now.name}</b> You are now ${life.now.length} cm long.`, 5); this.onSave(); if (life.stage === 1) this.after(() => sea.hud.tip('Seed shrimps are mere crumbs to you now. When the poison drains, follow its edge down and crack the shells it leaves.', 8), 2.5);
    if (life.adult && !this.done) { this.done = true; sea.journal.learn(this.id, 3); this.finish = 5; }
  }
  /** The shell goes wherever the mouth goes. */
  private carry(): void { const c = this.sea.community.crack, s = c.shell; if (!s) return; const m = this.mouth, q = this.player, d = SHELLS[s.kind].size * 0.32; s.x = m.x + Math.sin(q.yaw) * d; s.y = m.y - 0.4; s.z = m.z + Math.cos(q.yaw) * d; s.yaw = q.yaw + 1.2; }

  private listen(able: boolean): void {
    const { sea, player, life } = this, C = sea.community, { hud, sound, journal } = sea, p = player.position, MAC = '<i>Mcnamaraspis</i>', ONY = '<i>Onychodus</i>', T = C.tide;
    for (const n of C.told.splice(0)) { if (!able) continue; if (n === 'warn') { sound.cue('danger'); if (this.once('warn')) hud.toast('<b>The poison stirs</b> It is about to climb the reef.', 4); } if (n === 'rise' && this.once('rise')) hud.tip('Stay above the violet water. Everything small is pushed up in front of it, so eat along its edge.', 6); if (n === 'high' && this.once('high')) hud.tip(`It stands still. Mind the dark holes up here: ${ONY} waits in them.`, 6); if (n === 'fall' && this.once('fall')) hud.toast('<b>The poison drains</b> Shells lie dazed where it has been. Follow it down.', 6); }
    for (const n of C.news.splice(0)) {
      const seen = !!n.at && this.onScreen(new THREE.Vector3(n.at.x, n.at.y, n.at.z)), hole = !!n.at && C.lurkers.some((l) => l.den === n.at);
      if (n.what === 'caught' && seen) { journal.learn(hole ? 'onychodus' : 'mcnamaraspis', 1); journal.learn(hole ? 'onychodus' : 'mcnamaraspis', 2); } if (!able) continue;
      switch (n.what) {
        case 'seen': sound.cue('danger'); journal.learn('mcnamaraspis', 1); if (this.once('seen')) hud.tip(`${MAC} has seen you. Slip in among the stems of a thicket, or drop into the poison.`, 6); else hud.tip(`${MAC} is after you.`, 2.5); break;
        case 'lunge': sound.step(1.8, 0.5); if (this.once('lunge')) hud.tip(`It is about to rush. Dash aside with ${key('Shift', this.buttons.dash)}.`, 2.5); break;
        case 'balk': sound.cue('find'); if (this.once('balk')) hud.tip(`${MAC} will not go into the poison. Mind your breath.`, 4); break;
        case 'quit': case 'left': if (this.once('left')) hud.tip(`${MAC} has given up on you, and looks for others.`, 4); journal.learn('mcnamaraspis', 2); break;
        case 'gape': sound.cue('danger'); journal.learn('onychodus', 1); hud.tip(this.once('gape') ? 'Jaws open in that hole. Get out of the way!' : 'Jaws!', 2); break;
        case 'dodge': journal.learn('onychodus', 2); break;
        case 'thieves': if (this.once('thieves')) hud.tip('Small fish come for your shell. Dash to scare them, or crack it inside a thicket.', 5); break;
        case 'stolen': if (C.crack.shell) { C.crack.worth = Math.max(1, C.crack.worth - 1); sound.step(0.8, 2.2); journal.learn('moythomasia', 2); hud.tip('A bite of your meal is gone.', 2.5); } break;
        case 'bite': this.struck(hole ? 'onychodus' : 'mcnamaraspis', n.at!); break;
      }
    }
    const t = C.threat; this.compass(Math.atan2(t.at.x - p.x, t.at.z - p.z), able && life.alive ? t.level * (this.safe > 4 ? 0.5 : 1) : 0); if (able && T.under(p) > 0) { this.heard += 1; if (this.heard % 40 === 0 && this.breath.left < 0.5) sound.step(0.9, 0.7); }
  }
  private struck(who: 'onychodus' | 'mcnamaraspis', from: Spot): void {
    const { life, sea, player } = this, C = sea.community, p = player.position, name = who === 'onychodus' ? 'Onychodus' : 'Mcnamaraspis', a = Math.atan2(p.x - from.x, p.z - from.z), bite = life.bite(); if (bite === 'safe') return; this.hit(); sea.sound.cue('crack'); C.dismiss(); C.crack.drop(); C.spill(p, 6, 0.5); player.yaw = a; player.speed = 70 * Math.sqrt(player.size); sea.journal.learn(who, 2);
    if (bite === 'hurt') { sea.hud.tip(`${name} bit you, but your armour held. A second bite before that heals would be the end.`, 6); return; } this.onSave();
    this.after(() => { if (!life.alive) this.card(`Caught by ${name}`, who === 'onychodus' ? `<p>It shot out of its hole, and the tusks at the tip of its jaw did the rest.</p><p>One <i>Onychodus</i> from Gogo died with an armoured fish about half its length inside its head. That it lay in wait in holes of the reef is an idea of scientists, not a certainty.</p>${GUESS}` : `<p>It was faster than you in open water. Only the thickets and the poison are closed to it.</p><p>No meal of <i>Mcnamaraspis</i> is known. That it hunted fish like you is our guess.</p>${GUESS}`, life.stage ? 'Start again from this size' : 'Start again'); }, 1.3);
  }

  private draw(dt: number): void {
    const q = this.player, L = this.life.length, p = q.position, live = this.life.alive, s = this.sea.community.crack, hold = s.shell ? 0.3 + 0.25 * clamp(s.set / 0.62) : 0; this.jaw = damp(this.jaw, 0, 7, dt); const work = live ? 0.35 + 0.75 * clamp(q.speed / (FINS.cruise * Math.sqrt(q.size)), 0, 1.4) : 0.03, bob = live ? Math.sin(this.clock * 1.5) * L * 0.012 : 0;
    this.art.set(0, { x: p.x, y: p.y + bob, z: p.z }, L, q.yaw + this.gulp * 0.03 * Math.sin(this.clock * 34), q.pitch, q.phase * 1.4 + this.clock * 1.3, work, Math.max(hold, clamp(this.jaw) * 0.8, live ? 0.04 : 0.5), clamp(q.turn * 0.1, -0.35, 0.35), -clamp(q.turn * 0.14, -0.45, 0.45) + (live ? 0 : 1.2));
  }
  private advice(): string {
    const { life: l, sea } = this, C = sea.community, T = C.tide, p = this.player.position; if (!l.alive || sea.hud.danger > 0.3) return ''; const F = key('F', this.buttons.action); if (C.crack.shell) return C.crack.bites === 0 && l.eaten < 14 ? `${F} to crack it. Bite, let your jaws close, and bite again.` : ''; if (C.shells.near(this.mouth, l.length * 0.3 + 6, (s) => s.state === 'dazed') && l.eaten < 40) return `${F} to take the shell.`;
    if (l.stage === 0 && l.eaten < 2) { if (T.phase === 'low' && this.clock < 9) return `${touch ? 'Push the stick' : 'Hold <b>W</b>'} to swim. ${key('Space', this.buttons.swim)} takes you up, ${key('E', this.buttons.dig)} down.`; return 'Swim through the golden clouds to eat seed shrimps. The arrow shows the way.'; } if (T.under(p) > -6 && T.under(p) <= 0 && T.phase === 'rise' && l.eaten < 20) return 'The poison is right below you. Drift up with it.'; return '';
  }
  private show(dt: number, playing: boolean): void {
    const { life, player, sea: { hud, community: C } } = this, label = $('energy').firstChild!, T = C.tide, inside = T.under(player.position) > 0; if (label.nodeValue !== 'Breath') label.nodeValue = 'Breath'; hud.text('stage', `${life.now.name}, ${Math.round(life.length)} cm`); hud.bar('growth', life.adult ? life.goal : clamp(life.food / life.now.food)); hud.flag('growbar', 'ready', false); hud.flag('energy', 'show', playing && life.alive && (inside || this.breath.left < 0.98)); hud.flag('energy', 'low', this.breath.left < 0.4); hud.bar('fuel', this.breath.left);
    hud.flag('moult', 'show', playing && touch); const b = $('moult'), text = C.crack.shell ? 'Crack' : 'Bite'; if (b.textContent !== text) b.textContent = text; const tide = { low: 'The poison lies deep', warn: 'The poison stirs', rise: 'The poison is climbing', high: 'The poison stands high', fall: 'The poison is draining' }[T.phase];
    hud.text('state', life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : inside ? 'In the poison' : this.safe > 4 ? 'Hidden in a thicket' : tide); hud.flag('state', 'bad', life.wound > 0 || inside); hud.flag('state', 'good', this.safe > 4 && !inside && life.wound <= 0); hud.bar('stamina', player.stamina); hud.flag('effort', 'show', player.stamina < 0.98); if (!playing) return; hud.tip(this.advice()); hud.update(dt);
  }
}
