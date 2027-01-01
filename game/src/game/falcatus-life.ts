import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, smooth } from '../core/noise.ts';
import { gulchFlock } from '../creature/bear-gulch.ts';
import type { Flock } from '../creature/kit.ts';
import { Swimmer, type Fins } from '../creature/swimmer.ts';
import { MILK_NOTE } from '../data/bear-gulch.ts';
import { $ } from '../ui/hud.ts';
import type { Body } from '../world/apart.ts';
import type { GulchCompany } from '../world/bear-gulch.ts';
import { swimmer } from '../world/bodies.ts';
import { ABOVE, BEHIND, GAPE, HER } from './bear-gulch-story.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import { Courtship, LIGHT, ROUNDS, type Swim } from './courtship.ts';
import { Life, type Saved } from './life.ts';
import { Breath, FALCATUS_STAGES, FULL, GULCH, hangs, START, SURFACE, WED, type Raft } from './rafts.ts';

/** Centimetres. How fast it swam is our guess: a slim fish of the open water, quicker to turn than what hunts it. */
const FINS: Fins = { cruise: 58, dash: 132, turn: 3.4, climb: 40, keel: 3, ceiling: 200, dashTime: 1.3, rest: 4.5, bulk: { front: 12, back: 11, wide: 1.9, tall: 2.4 } };
const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>';
/** What a shrimp picked from the weed is worth at each size, and one that swims loose or hangs dazed. */
const PICKED = [1, 0.3, 0.1], LOOSE = [1, 1, 0.2], HIGHEST = SURFACE - 12, /** Where a grown male starts, out over the basin. */ OUT = { x: 20, z: -270 };

/** What the line under the bars says of her. */
const SEES: Record<string, string> = { far: '', shade: 'Out of the light', close: 'Too close to her', turned: 'She sees only your head or tail', still: 'You hang still', rival: 'She watches your rival', good: 'She is watching you', pair: 'With her' };
/** One life as Falcatus, which lives in the shade of drifting weed: it picks shrimps from under it, then shakes them out, then lies in wait there for fish, and at last shows itself off to a female. */
export class FalcatusLife extends Chapter<GulchCompany> {
  readonly id = 'falcatus'; readonly buttons = { swim: 'Rise', dig: 'Sink', action: 'Snap', dash: 'Dash' }; readonly keys = 'Space rise, E sink, Shift dash, F snap';
  readonly life: Life; readonly player: Swimmer; override readonly roam = { near: 70, far: 320, edge: GULCH }; readonly breath = new Breath(); readonly court: Courtship;
  private art: Flock; private male: Flock; private mate: Flock; private others: Flock; private laid = -1; private rest0 = { x: 0, y: 0, z: 0, yaw: 0 }; private clock = 0; private pressed = false; private jaw = 0; private gulp = 0; private safe = 0; private raft: Raft | null = null; private done = false; private finish = -1; private scraps = 0; private rest = 0; private miss = 0; private wooing = 0; private still = 0; private heard = 0; /** Seconds for which a rush out of hiding still takes the small fish by surprise. */ private sprung = 0; /** How far the head darts at what it snaps up. */ private dart = new THREE.Vector3();
  constructor(sea: Sea<GulchCompany>, saved: Partial<Saved> | null) {
    super(sea); this.life = new Life(saved, FALCATUS_STAGES); this.done = this.life.adult; this.player = new Swimmer(FINS, sea.terrain, sea.solids); this.art = gulchFlock('falcatus', 1, 2); this.male = gulchFlock('falcatusmale', 1, 2); this.mate = gulchFlock('falcatus', 1, 2); this.others = gulchFlock('falcatusmale', 2, 1); for (const f of [this.art, this.male, this.mate, this.others]) { f.room = 0.25; f.exact.add(0); this.root.add(f.mesh); } this.others.exact.add(1);
    this.court = new Courtship(Math.random, (x, z, r) => sea.community.rafts.list.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + r * 0.8)); this.begin(true);
  }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow(this.life.length / 9, 0.8), steps: 0, weight: 0, digging: 0, swimming: clamp(p.speed / 50) }; }
  get dangers() { const p = this.player; return [this.threat(p.position, p.speed + 2, this.life.length * 0.6)]; }
  *outlines(): Generator<Body> { if (this.life.alive) yield swimmer(this.player, { player: true }); if (this.life.stage === WED && !this.paired) for (const f of this.court.phase === 'take' ? this.court.rivals : [this.court.female, ...this.court.rivals]) yield { at: f, x: f.x, y: f.y, z: f.z, yaw: f.yaw, pitch: f.pitch, front: 12, back: 11, wide: 1.5, tall: 2, touches: [] }; }
  /** Whether she hangs on the spine. */ get paired(): boolean { return this.life.stage === WED && this.court.phase === 'carry' || this.laid >= 0; }
  /** How well it is hidden in the shade of a raft, for the company. */ get under(): Raft | null { return this.raft; }

  begin(first = false): void {
    const { life, player, sea } = this, C = sea.community; life.restart(); this.breath.left = 1; this.finish = -1; this.scraps = this.jaw = this.rest = 0; player.size = life.now.length / FULL;
    const p = player.position, wed = life.stage >= WED, { x, z } = first ? (wed ? OUT : START) : { x: clamp(p.x, -380, 380), z: clamp(p.z, -260, wed ? -200 : 260) }; C.peace.clear(); C.milk.begin('clear', wed ? 1e9 : first ? 62 : 45); sea.terrain.follow(x, z); player.place(x, z, 0, 5); p.y = Math.max(p.y, 30); C.quarry = null; C.gather(x, z, this.roam.near, this.roam.far, this.roam.edge); if (life.stage === WED) { this.court.wins = Math.min(ROUNDS - 1, Math.floor(life.food)); this.court.start(p); } else if (life.adult) this.court.end(); this.face(this.forage() ?? { x, z: z + (wed ? 100 : -100) }); this.closeCard();
  }
  private get mouth(): Spot { const q = this.player, L = this.life.length, c = Math.cos(q.pitch); return { x: q.position.x + Math.sin(q.yaw) * L * 0.44 * c, y: q.position.y + Math.sin(q.pitch) * L * 0.44 - L * 0.01, z: q.position.z + Math.cos(q.yaw) * L * 0.44 * c }; }
  override forage(): Spot | null {
    const { life, sea, player } = this, C = sea.community, p = player.position; if (life.adult) return null; if (life.stage === WED) return this.toward(); const dist = (o: Spot) => Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z);
    if (life.stage < 2) {
      // Loose ones first, if any are close: they are off again within seconds. Then whatever hangs under the best raft.
      const loose = C.rafts.closest(p, 75, (s, r) => s.state === 'loose' || (life.stage === 1 && r.dazed > 0)); if (loose) { this.goal = loose.s.state === 'loose' ? 'Loose shrimps' : 'Dazed shrimps'; return loose.s; }
      const r = this.best(); if (!r) return null; this.goal = life.stage ? 'Weed to ram' : 'Shrimps under weed'; if (life.stage && Math.hypot(r.x - p.x, r.z - p.z) < r.r) return null; const s = life.stage ? null : C.rafts.closest(p, 46, () => true); return s ? s.s : { x: r.x, y: r.y - hangs(r) * 0.8, z: r.z };
    }
    let best: Spot | null = null, d = this.raft ? 130 : 48; for (const f of C.shoals.fish) if (f.gone <= 0 && !f.held && dist(f) < d) { d = dist(f); best = f; } if (best) { this.goal = 'Small fish'; return best; } if (this.raft) return null; const r = this.best(); this.goal = 'Shade to wait in'; return r && { x: r.x, y: r.y - hangs(r) - 3, z: r.z };
  }
  /** Where to go to be chosen: into the light, before her eyes, or on towards the next light with her. */
  private toward(): Spot | null {
    const { light: L, female: F, phase } = this.court, p = this.player.position; if (this.court.away) return null; if (phase === 'dance') { const d = Math.hypot(L.x - p.x, L.z - p.z); this.goal = d > L.r ? 'A patch of sunlight' : 'The female'; return d > L.r ? { x: L.x, y: L.y, z: L.z } : Math.hypot(F.x - p.x, F.z - p.z) < 30 ? null : F; } this.goal = 'Sunlight, with her'; return phase === 'carry' ? { x: L.x, y: L.y, z: L.z } : null;
  }
  /** The nearest raft that is upright and has something on it. */
  private best(): Raft | null { const p = this.player.position, need = this.life.stage === 2 ? 0 : 4; let best: Raft | null = null, d = 1e9; for (const r of this.sea.community.rafts.list) { if (r.over > 0 || r.list.filter((s) => s.state === 'on').length < need) continue; const k = Math.hypot(r.x - p.x, r.z - p.z) + Math.max(0, Math.hypot(r.x, r.z) - 330); if (k < d) { d = k; best = r; } } return best; }

  /** Seconds since its last meal, as a hunter of shoals. */ private lean = 0;
  update(dt: number): void {
    const { life, player, sea } = this, { controls, community: C } = sea, p = player.position, playing = controls.enabled, able = playing && life.alive, L = life.length; if (playing) life.update(dt); this.clock += dt; this.gulp = Math.max(0, this.gulp - dt * 4); player.size = L / FULL; C.running = playing && this.laid < 0; if (this.laid >= 0) { this.look(dt, false); return; } const wed = life.stage === WED, K = this.court; player.pace = damp(player.pace, !wed ? 1 : K.phase === 'carry' ? 0.6 : K.phase === 'take' || Math.hypot(K.light.x - p.x, K.light.z - p.z) < LIGHT * 1.15 ? 0.75 : 1, 3, dt);
    if (life.alive) { const i = controls.read(); player.update(dt, playing ? { x: i.x, z: i.z, up: (i.swim ? 1 : 0) - (i.dig ? 1 : 0), dash: controls.dash } : { x: 0, z: 0, up: 0, dash: false }, sea.near); if (this.paired) p.y -= 8 * dt; if (p.y > HIGHEST) { p.y = damp(p.y, HIGHEST, 14, dt); player.velocity.y = Math.min(0, player.velocity.y); } }
    else p.y = Math.max(p.y - dt * 14, sea.terrain.height(p.x, p.z) + L * 0.08);
    const shade = C.rafts.shade(p), stand = C.stand(p); this.raft = shade.raft; this.safe = Math.max(shade.cover, stand); this.still = player.speed < 26 * Math.sqrt(player.size) + 4 ? this.still + dt : 0;
    this.sprung = this.raft && this.still > 0.6 ? 0.7 : Math.max(0, this.sprung - dt); C.quarry = { x: p.x, y: p.y, z: p.z, length: L, cover: shade.cover, among: stand, open: able && !sea.calm && life.grace <= 0 && !life.adult && (!wed || (K.phase === 'dance' && K.wins > 0)) }; C.me = { speed: player.speed, lurk: this.raft && this.still > 0.6 ? this.raft : null, wary: this.raft && this.still > 0.6 ? 2 : this.sprung > 0 ? 9 : C.shoals.eager ? 34 : player.dashing ? 62 : 52 };
    // Whoever goes hungry for long gets an easier shoal: a slow hand should not wait minutes for one fish.
    this.lean = life.stage === 2 && able ? this.lean + dt : 0; C.shoals.eager = this.miss > 1 || this.lean > 22;
    if (life.stage >= WED) this.woo(dt, able); C.sun = wed ? K.light : null; if (able) { this.breathe(dt); this.snap(dt); if (life.grow()) this.bigger(); } this.haven = able ? this.refuge() : null; this.listen(able); this.look(dt, playing); this.draw(dt); this.show(dt, playing);
    if (this.finish > 0 && (this.finish -= dt) <= 0 && life.alive) this.grown(`<p>She let go, and the two of you parted. Somewhere in the bay there may soon be pups under the weed, where your own life began.</p><p>One slab from this bay shows a female with the spine of a male in her mouth. They may have died while courting. The sunlight, the passes and the rivals around you are our guess.</p>${GUESS}`, 'Keep swimming');
  }
  /** The last chapter: pass before her in the light, closer than your rivals, and then carry her gently. */
  private woo(dt: number, able: boolean): void {
    const { life, player: q, sea, court: K } = this, { hud, sound, community: C } = sea, p = q.position, foe = C.hunters.find((h) => h.onMe && Math.hypot(h.mind.x - p.x, h.mind.z - p.z) < 170); if (!sea.controls.enabled) return; const word = K.update(dt, { x: p.x, y: p.y, z: p.z, yaw: q.yaw, speed: life.alive ? q.speed : 0, rise: q.velocity.y, turn: q.turn, dashing: q.dashing }, life.alive && foe ? foe.mind : null); if (!able || life.adult) return;
    life.food = Math.min(3.9, K.phase === 'dance' ? K.wins : ROUNDS); const say = (text: string, s = 5) => hud.tip(text, s), again = (name: string, text: string, short: string) => say(this.once(name) ? text : short, this.told.has(`${name}2`) ? 3 : 5);
    if (word && word !== 'watches' && word !== 'startled') hud.forget(); // what was said about the moment before is out of date
    this.wooing += sea.hud.busy ? 0 : dt; switch (word) {
      case 'watches': sound.cue('find'); if (this.once('watches')) say('She is watching you. Keep passing to and fro, side-on to her.', 4); break;
      case 'won': sound.cue('eat'); this.onSave(); hud.toast(`<b>She likes what she sees</b> ${K.wins} of ${ROUNDS}`, 4); if (K.wins === 1) this.after(() => say('She swims on to the next patch of sunlight. A rival is coming there. She watches whoever passes closest, so swim between the two.', 7), 2); else if (K.wins === 2) this.after(() => say('Two rivals now. And <i>Stethacanthus</i> sees glinting scales as well: if it comes, hide under weed, then return.', 7), 2); else this.after(() => K.phase === 'take' && say('She comes to you. Let go of everything and keep still.', 6), 1.2); break;
      case 'faded': again('faded', 'Clouds close over this patch. She swims on to the next one, and remembers half of what she saw.', 'The light is gone. On to the next patch.'); break;
      case 'startled': sound.step(1.5, 1.2); again('startled', q.dashing ? 'You rushed at her, and she shied away. Pass by more slowly.' : 'Too close: she shied away. Leave about one body length between you.', 'She shied away. Give her room.'); break;
      case 'scattered': say('<i>Stethacanthus</i>! She and your rivals scatter. Get under weed until it gives up.', 5); break;
      case 'back': sound.cue('find'); say('It has gone. She is coming back to the light.', 4); break;
      case 'takes': sound.cue('find'); hud.toast('<b>Chosen</b> She has taken your spine in her mouth.', 5); this.after(() => K.phase === 'carry' && say('Carry her to the next light. Swim gently: no dash, no sharp turns. Her weight pulls you down, so rise a little now and then.', 8), 1.5); break;
      case 'slips': sound.cue('crack'); say('That was too rough, and she lost her hold. Keep still, and she will come again.', 5); break;
      case 'done': sea.journal.learn(this.id, 3); life.food = life.now.food; break;
    }
  }
  /** The pair at rest: she lies along his back with the spine in her mouth, as the two do in the fossil. */
  private pair(p: Spot, L: number, yaw: number, pitch: number, roll: number, phase: number, work: number, bend: number): void {
    const u = Math.cos(roll), s = Math.sin(roll), h = L * ABOVE, e = -L * BEHIND, c = Math.cos(yaw), n = Math.sin(yaw), F = this.court.female; Object.assign(F, { x: p.x - c * s * h + n * e, y: p.y + u * h, z: p.z + n * s * h + c * e }); this.male.set(0, p, L, yaw, pitch, phase, work, 0.06, bend, roll); this.mate.set(0, F, L * HER, yaw, pitch - 0.05 * u, phase * 0.9 + 1.4, work, GAPE, bend, roll);
  }
  /** Both of them under the milky water, down on the floor of the basin. */
  override lie(share: number): void {
    const { player: q, life, sea } = this, L = life.length, p = q.position, o = this.rest0; if (share < 0) { if (this.laid >= 0) { this.laid = -1; this.begin(); } return; }
    if (this.laid < 0) { this.finish = -1; sea.community.sun = null; Object.assign(o, { x: p.x, y: Math.max(p.y, sea.terrain.height(p.x, p.z) + 46), z: p.z, yaw: sea.community.openWay(p, 45, q.yaw) }); this.art.set(0, p, 0, 0, 0, 0, 0); this.others.set(0, p, 0, 0, 0, 0, 0); this.others.set(1, p, 0, 0, 0, 0, 0); } const step = clamp(share - Math.max(0, this.laid), 0, 0.05) * 12; this.laid = share;
    const limp = smooth(0.34, 0.6, share), go = 60 * smooth(0, 0.5, share) * (1 - 0.25 * share), x = o.x + Math.sin(o.yaw) * go, z = o.z + Math.cos(o.yaw) * go, ground = sea.terrain.height(x, z) + L * 0.055; p.set(x, lerp(Math.max(p.y, lerp(p.y, o.y, 0.1)), ground, smooth(0.42, 0.86, share)), z); if (share < 0.42) p.y = lerp(p.y, o.y, 0.06); q.yaw = o.yaw; q.phase += step * 10 * (1 - limp); this.pair(p, L, o.yaw + 0.5 * limp * smooth(0.4, 0.9, share), -0.18 * Math.sin(smooth(0.42, 0.86, share) * Math.PI), 1.46 * smooth(0.46, 0.84, share), q.phase, 0.8 * (1 - limp) + 0.02, 0.18 * limp);
  }
  /** Under weed the camera comes down to look up at it, and near the surface it stays in the water. */
  private look(dt: number, playing: boolean): void {
    const c = this.sea.controls, p = this.player.position; c.under = -0.5; if (!playing) return; const r = this.raft; c.tilt(r ? -0.16 : 0.24 - 0.2 * clamp(this.player.velocity.y / 30, -1, 1), dt); const most = Math.asin(clamp((SURFACE - 5 - p.y) / Math.max(8, c.distance), 0.02, 1)); if (c.pitch > most) c.pitch = damp(c.pitch, most, 7, dt);
  }

  private breathe(dt: number): void {
    const { sea, player, life } = this, M = sea.community.milk, inside = M.inside(player.position) > 0, was = this.breath.left, out = this.breath.update(dt, inside), now = this.breath.left; if (!inside) return;
    if (this.once('inside')) { this.hit(); sea.hud.tip('There is no oxygen in here. You hold your breath: swim up, out of the top!', 4); } if (was > 0.5 && now <= 0.5) { sea.sound.cue('danger'); sea.hud.tip('Half your breath is gone. Up!', 2); }
    if (!out || life.grace > 0) { if (out) this.breath.left = 0.05; return; } life.die(); this.hit(); this.onSave(); this.after(() => { if (!life.alive) this.card('Out of breath', `<p>The milky water sank over you, and there was no oxygen in it. The way out was up, through the top.</p>${MILK_NOTE}${GUESS}`, life.stage ? 'Start again from this size' : 'Start again'); }, 1.4);
  }
  private refuge(): { way: number; label: string } | null { const M = this.sea.community.milk, p = this.player.position; if (M.phase !== 'sink' && M.phase !== 'settle') return null; const near = M.inside(p); if (near < (p.y < M.low ? -46 : 0) || p.y > M.top) return null; return { way: this.player.yaw, label: near > 0 ? 'Up, out of the top' : 'Up, straight through it' }; }

  /** F snaps at whatever is right before the mouth. A snap shakes the weed, and a rush through it tips it over. */
  private snap(dt: number): void {
    const { sea, life, player } = this, C = sea.community, down = sea.controls.holding('KeyF', 'moult'), hit = down && !this.pressed, m = this.mouth, L = life.length; this.pressed = down; this.rest = Math.max(0, this.rest - dt); if (!hit || this.rest > 0) return; this.jaw = 1; this.rest = 0.24; if (life.adult) return;
    if (life.stage === 2) {
      const f = C.catchFish(m, L * 0.34 + (C.shoals.eager ? 12 : 8)); if (f) { this.miss = 0; C.spill(m, 6, 0.4); sea.journal.learn('kalops', 1); if (life.eaten > 3 && life.food > 3) sea.journal.learn('kalops', 2); this.ate(1); if (this.once('fish')) sea.hud.tip('Caught one! The rest fled. Settle in the shade again, and wait for the next shoal.', 5); return; }
      if (C.shoals.fish.some((o) => o.gone <= 0 && Math.hypot(o.x - m.x, o.y - m.y, o.z - m.z) < 40) && ++this.miss > 2 && this.once('dashing')) sea.hud.tip(`Dash at them from the shade with ${key('Shift', this.buttons.dash)}, and snap when one is right before your mouth.`, 5);
    }
    const got = C.rafts.closest(m, L * 0.34 + 6, (s) => s.state === 'loose') ?? C.rafts.closest(m, L * 0.25 + 6), near = got?.r ?? C.rafts.list.find((r) => r.over <= 0 && Math.hypot(r.x - m.x, r.z - m.z) < r.r && m.y > r.y - hangs(r) - 2 && m.y < r.y + 5);
    if (got) { const { s, r } = got; this.dart.set(s.x - m.x, s.y - m.y, s.z - m.z).multiplyScalar(0.8); const loose = s.state === 'loose' || r.dazed > 0; C.rafts.take(s); C.spill(s, 2, 0.25); sea.journal.learn('shrimp', 1); if (life.eaten > 15) sea.journal.learn('shrimp', 2); this.scraps += (loose ? LOOSE : PICKED)[life.stage]; const w = Math.floor(this.scraps + 1e-6); this.scraps -= w; if (w) this.ate(w); else { this.gulp = 1; sea.sound.step(1.4, 1.8); } }
    if (near && C.rafts.disturb(near, (got ? 0.24 : 0.12) * Math.max(0.85, L / 11), player.position)) this.tipped(near, false);
  }
  /** A raft has gone over. */
  private tipped(r: Raft, rammed: boolean): void { const { sea, life } = this; sea.sound.step(1.8, 0.6); sea.community.spill(r, 8, 0.5); if (life.stage === 0) { if (this.once('spill') || !this.told.has('calm')) sea.hud.tip('You shook the weed too hard. The shrimps let go, and the shade is gone for a moment. Take a few, then let it settle.', 5.5); this.once('calm'); } else if (life.stage === 1 && rammed && this.once('rammed')) sea.hud.tip(`They are loose! Chase them and snap with ${key('F', this.buttons.action)}.`, 4); }
  private ate(worth: number): void { const { life, sea } = this; this.lean = 0; life.eat(worth); this.gulp = 1; sea.sound.cue('eat'); sea.journal.learn(this.id, 1); if (life.eaten > 12) sea.journal.learn(this.id, 2); this.onSave(); }
  private bigger(): void {
    const { life, sea } = this; this.scraps = 0; sea.sound.cue('find'); life.grace = Math.max(life.grace, 6); sea.hud.toast(life.adult ? '<b>A pair no more</b> She lets go at last, and swims off into the green.' : `<b>${life.now.name}</b> You are now ${life.now.length} cm long.`, 5); this.onSave();
    if (life.stage === 1) this.after(() => sea.hud.tip(`Picking shrimps one by one no longer fills you. Ram the weed with ${key('Shift', this.buttons.dash)}, and chase what falls out.`, 8), 2.5); if (life.stage === 2) this.after(() => sea.hud.tip('Shrimps are crumbs to you now. Hunt the small fish: wait without moving in the shade of weed until a shoal comes to rest there.', 8), 2.5);
    if (life.stage === WED) { sea.community.milk.begin('clear', 1e9); this.court.wins = 0; this.court.start(this.player.position); this.after(() => sea.hud.tip('A long spine has grown behind your head. Females are out over the basin, where the sun breaks through. Follow the arrow into the light.', 8), 2.5); }
    if (life.adult && !this.done) { this.done = true; this.finish = 6; }
  }

  private listen(able: boolean): void {
    const { sea, player, life } = this, C = sea.community, { hud, sound, journal } = sea, p = player.position, STE = '<i>Stethacanthus</i>', THR = '<i>Thrinacodus</i>';
    for (const r of C.tipped.splice(0)) if (able) this.tipped(r, true);
    for (const n of C.told.splice(0)) { if (!able) continue; if (n === 'rain') { sound.cue('danger'); hud.toast('<b>Heavy rain</b> It washes mud into the bay, and a milky layer gathers at the surface.', 4.5); } if (n === 'sinks') { sound.cue('danger'); hud.tip(this.once('sinks') ? 'The milky water is sinking. Do not flee down! Hold your breath and swim up, straight through it.' : 'It sinks. Up, straight through it!', 5); } if (n === 'settles' && this.once('settles')) hud.tip('It lies on the floor of the basin now. Under the weed, shrimps hang dazed: an easy meal.', 6); }
    for (const n of C.news.splice(0)) {
      const eel = n.who === 'thrinacodus', name = eel ? THR : STE, id = n.who, seen = !!n.at && this.onScreen(new THREE.Vector3(n.at.x, n.at.y, n.at.z)); if (n.what === 'caught' && seen) { journal.learn(id, 1); journal.learn(id, 2); } if (!able) continue;
      switch (n.what) {
        case 'seen': sound.cue('danger'); journal.learn(id, 1); if (this.once(`seen ${id}`)) hud.tip(eel ? `${THR} comes out of the sponges. Get away from the bottom, up into open water.` : `${STE} has seen you. Get under weed, or in between the sponges.`, 6); else hud.tip(eel ? `${THR} is after you. Rise!` : `${STE} is after you.`, 2.5); break;
        case 'lunge': sound.step(1.8, 0.5); hud.tip(`It is about to rush. ${touch ? 'Use' : 'Press'} ${key('Shift', this.buttons.dash)} and dash aside!`, 2); break;
        case 'balk': sound.cue('find'); if (this.once(`balk ${id}`)) hud.tip(eel ? `${THR} stays near the bottom, and turns back.` : `${STE} flees from the milky water.`, 4); break;
        case 'quit': case 'left': if (this.once(`left ${id}`)) hud.tip(`${name} has given up on you, and looks for others.`, 4); journal.learn(id, 2); break;
        case 'bite': this.struck(id, n.at!); break;
      }
    }
    const t = C.threat; this.compass(Math.atan2(t.at.x - p.x, t.at.z - p.z), able && life.alive ? t.level * (this.safe > 4 ? 0.5 : 1) : 0); if (able && C.milk.inside(p) > 0 && this.breath.left < 0.5 && ++this.heard % 30 === 0) sound.step(0.9, 0.7);
  }
  private struck(who: 'stethacanthus' | 'thrinacodus', from: Spot): void {
    const { life, sea, player } = this, C = sea.community, p = player.position, a = Math.atan2(p.x - from.x, p.z - from.z), bite = life.bite(), name = who === 'thrinacodus' ? 'Thrinacodus' : 'Stethacanthus'; if (bite === 'safe') return; this.hit(); sea.sound.cue('crack'); C.dismiss(); C.spill(p, 6, 0.5); player.yaw = a; player.speed = 80 * Math.sqrt(player.size); sea.journal.learn(who, 2);
    if (bite === 'hurt') { sea.hud.tip(`${name} bit you, and you tore yourself away. A second bite before that heals would be the end.`, 6); return; } this.onSave();
    this.after(() => { if (!life.alive) this.card(`Caught by ${name}`, who === 'thrinacodus' ? `<p>It slid out between the sponges, a metre long and hardly thicker than you.</p><p>Small relatives of sharks were found in the gut of <i>Thrinacodus</i>. Where in the bay it hunted is our guess. Ours lets go of whoever rises off the bottom.</p>${GUESS}` : `<p>It was faster than you in open water. Under weed and between the sponges it could not have followed.</p><p>We found no record of a meal of <i>Stethacanthus</i> from this bay. That it hunted young <i>Falcatus</i> is our guess.</p>${GUESS}`, life.stage ? 'Start again from this size' : 'Start again'); }, 1.3);
  }

  private draw(dt: number): void {
    const q = this.player, L = this.life.length, p = q.position, live = this.life.alive, grown = this.life.stage >= WED; this.jaw = damp(this.jaw, 0, 6, dt); const work = live ? 0.35 + 0.75 * clamp(q.speed / (FINS.cruise * Math.sqrt(q.size)), 0, 1.5) : 0.03, k = this.dart, bob = live ? Math.sin(this.clock * 1.5) * L * 0.01 : 0, [on, off] = grown ? [this.male, this.art] : [this.art, this.male];
    k.multiplyScalar(Math.exp(-6 * dt)); on.set(0, { x: p.x + k.x, y: p.y + bob + k.y, z: p.z + k.z }, L, q.yaw + this.gulp * 0.03 * Math.sin(this.clock * 34), q.pitch, q.phase * 1.5 + this.clock * 1.5, work, Math.max(clamp(this.jaw) * 0.85, live ? 0.04 : 0.5), clamp(q.turn * 0.11, -0.38, 0.38), -clamp(q.turn * 0.15, -0.45, 0.45) + (live ? 0 : 1.3)); off.set(0, p, 0, 0, 0, 0, 0); this.company();
  }
  /** Her and the rivals. */
  private company(): void {
    const K = this.court, q = this.player, p = q.position, L = this.life.length, show = this.life.stage >= WED, far = (f: Swim) => Math.hypot(f.x - p.x, f.z - p.z) > 300, work = (f: Swim) => 0.45 + 0.7 * clamp(f.speed / 55), F = K.female; if (!show) { this.mate.set(0, p, 0, 0, 0, 0, 0); this.others.set(0, p, 0, 0, 0, 0, 0); this.others.set(1, p, 0, 0, 0, 0, 0); return; }
    if (this.paired) { const h = L * ABOVE, e = -L * BEHIND, b = Math.sin(this.clock * 1.5) * L * 0.01; this.mate.set(0, { x: p.x + Math.sin(q.yaw) * e, y: p.y + h + b + e * Math.sin(q.pitch), z: p.z + Math.cos(q.yaw) * e }, L * HER, q.yaw, q.pitch - 0.05, q.phase * 1.3 + 1.4, 0.5, GAPE, clamp(q.turn * 0.11, -0.38, 0.38), 0); } else this.mate.set(0, F, far(F) ? 0 : 25, F.yaw, F.pitch, F.phase * 1.4, work(F), K.phase === 'take' ? 0.3 : 0.05, clamp(F.turn * 0.13, -0.35, 0.35), -clamp(F.turn * 0.14, -0.4, 0.4));
    K.rivals.forEach((r, i) => this.others.set(i, r, far(r) ? 0 : 25 + i, r.yaw, r.pitch, r.phase * 1.4, work(r), 0.05, clamp(r.turn * 0.13, -0.35, 0.35), -clamp(r.turn * 0.16, -0.5, 0.5)));
  }
  private advice(): string {
    const { life: l, sea } = this, C = sea.community, p = this.player.position; if (!l.alive || sea.hud.danger > 0.3 || C.milk.phase === 'rain' || C.milk.phase === 'sink') return ''; const F = key('F', this.buttons.action), dash = key('Shift', this.buttons.dash);
    if (l.stage === WED) { const K = this.court; if (K.away) return ''; if (K.phase === 'take') return K.view === 'good' ? 'Keep still. She is coming.' : 'Let go of everything and keep still.'; if (K.phase === 'carry') return K.view === 'close' ? 'Gently, or she loses her hold!' : this.player.altitude < 24 ? `Her weight pulls you down. Tap ${key('Space', this.buttons.swim)} to rise a little.` : ''; if (K.wins && K.interest > 0.6) return ''; switch (K.view) { case 'shade': return this.wooing < 4 ? '' : 'You are out of the light. She can only see your colours in the sun.'; case 'turned': return K.wins < 2 ? 'Show her your side: swim across, before her eyes, not towards her.' : ''; case 'still': return 'Keep moving to and fro. She watches whoever moves.'; case 'rival': return 'She is watching your rival. Pass closer to her than he does.'; default: return ''; } }
    if (l.stage === 0 && l.eaten < 3) { const s = C.rafts.closest(this.mouth, l.length * 0.22 + 3.6); if (s) return `${F} to snap it up. Snap gently, one at a time, or the weed shakes and they all let go.`; if (this.clock < 7) return `${touch ? 'Push the stick' : 'Hold <b>W</b>'} to swim. ${key('Space', this.buttons.swim)} takes you up, ${key('E', this.buttons.dig)} down.`; return 'Shrimps cling to the underside of the drifting weed. The arrow shows the way.'; }
    if (l.stage === 1 && l.food < 3) return this.raft ? `Hold ${dash} and rush through the weed to shake the shrimps out.` : ''; if (l.stage === 2 && l.food < 3) { const near = C.shoals.fish.some((f) => f.gone <= 0 && Math.hypot(f.x - p.x, f.y - p.y, f.z - p.z) < 34); return this.raft ? (near ? `Now! ${dash} towards them, and ${F} when one is before your mouth.` : 'Keep still in the shade. A shoal will come.') : ''; } return '';
  }
  private show(dt: number, playing: boolean): void {
    const { life, player, sea: { hud, community: C } } = this, label = $('energy').firstChild!, M = C.milk, inside = M.inside(player.position) > 0, r = this.raft; const word = life.stage === WED && this.court.phase === 'carry' ? 'Her hold' : 'Breath'; if (label.nodeValue !== word) label.nodeValue = word; hud.text('stage', `${life.now.name}, ${Math.round(life.length)} cm`); hud.bar('growth', life.adult ? life.goal : life.stage === WED ? this.court.progress : clamp((life.food + this.scraps) / life.now.food)); hud.flag('growbar', 'ready', false); const hold = life.stage === WED && this.court.phase === 'carry', air = hold ? this.court.grip : this.breath.left; hud.flag('energy', 'show', playing && life.alive && (inside || hold || this.breath.left < 0.98)); hud.flag('energy', 'low', air < 0.4); hud.bar('fuel', air);
    hud.flag('moult', 'show', playing && touch); const b = $('moult'); if (b.textContent !== this.buttons.action) b.textContent = this.buttons.action; const shaky = !!r && r.fright > 0.45;
    hud.text('state', life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : inside ? 'In the milky water' : shaky ? 'The weed is shaking' : life.stage === WED && !this.court.away && (this.court.phase !== 'dance' || (this.court.view !== 'far' && !r)) ? SEES[this.court.phase === 'dance' ? this.court.view : 'pair'] : r ? 'In the shade of weed' : this.safe > 4 ? 'Between the sponges' : M.phase === 'rain' ? 'Heavy rain' : M.phase === 'sink' ? 'Milky water is sinking' : 'In open water'); hud.flag('state', 'bad', life.wound > 0 || inside || shaky); hud.flag('state', 'good', (life.stage === WED && !r ? this.court.view === 'good' : this.safe > 4) && !inside && !shaky && life.wound <= 0); hud.bar('stamina', player.stamina); hud.flag('effort', 'show', player.stamina < 0.98); if (!playing) return; hud.tip(this.advice()); hud.update(dt);
  }
  /** Used by the play test. */ get hidden(): number { return smooth(0, 6, this.safe); }
}
