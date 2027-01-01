import { clamp, damp, smooth, wrapAngle } from '../core/noise.ts';
import { gogoFlock } from '../creature/gogo.ts';
import type { Flock } from '../creature/kit.ts';
import type { Fins } from '../creature/swimmer.ts';
import { $ } from '../ui/hud.ts';
import type { WallCompany } from '../world/gogo.ts';
import { key, touch, type Sea, type Spot } from './chapter.ts';
import type { Saved } from './life.ts';
import { ABOVE, BELOW, Bleeder, CLIMB, CREST, EAST_FULL, EAST_STAGES, FLOOD, MEALS, PRESSED, Rival, Shears, SHELTER, SHELTERED, Shoal, SLASHER, SQUEEZE } from './open-water.ts';
import { START } from './tide.ts';
import { GUESS, WallLife } from './wall-life.ts';

/** Centimetres. Compared to a reef shark: always on the move, and fast enough to run down what it has cut. How fast it was is our guess. */
const FINS: Fins = { cruise: 92, dash: 168, turn: 2.3, climb: 66, keel: 9, ceiling: 210, dashTime: 2.6, rest: 4.5, bulk: { front: 64, back: 56, wide: 10, tall: 13 } };
/** How high the poison has to stand before it counts as getting away from it. */
const OVER = -95;
/** What it takes besides, at each size: small change next to its real prey. */
const SNACKS: string[][] = [[], ['moythomasia', 'montecaris'], ['compagopiscis', 'incisoscutum', 'gogonasus'], []];

/** One life as Eastmanosteus: sheltered by a shoal, then its terror from below, then a slasher that has to keep what it kills, and in the end one of a whole reef pressed against the surface. */
export class EastmanosteusLife extends WallLife {
  readonly id = 'eastmanosteus'; readonly buttons = { swim: 'Rise', dig: 'Sink', action: 'Bite', dash: 'Dash' }; readonly keys = 'Space rise, E sink, Shift dash, F bite';
  shoals: Shoal[] = []; readonly prey = new Bleeder(); readonly rival = new Rival(); readonly shears = new Shears(); private lunge = { left: 0, at: null as Spot | null }; private mates: Flock; private shrimps: Flock; private big: Flock; private robber: Flock; private jaw = 0; private armed = true; private wasF = false; private tear = 0; private tearing = false; private lost = 0; private sated = false; private alone = 0; private sulk = 0; private swipe = 0;
  constructor(sea: Sea<WallCompany>, saved: Partial<Saved> | null) {
    super(sea, saved, 'eastmanosteus', EAST_STAGES, FINS, EAST_FULL); this.mates = gogoFlock('incisoscutum', PRESSED.many * 2, 0.8); this.shrimps = gogoFlock('montecaris', 8, 0.4); this.big = gogoFlock('mcnamaraspis', 1, 1.3); this.robber = gogoFlock('eastmanosteus', 1, 1.6); for (const f of [this.mates, this.shrimps, this.big, this.robber]) { f.room = 0.3; this.root.add(f.mesh); } this.begin(true);
  }
  /** A long tail needs more room in the picture. */ override get view() { const v = super.view; return { ...v, scale: v.scale * (this.life.stage ? 1.32 : 1.15) }; }
  get foes(): string[] { const s = this.life.stage; return s === SHELTERED || s === SQUEEZE ? ['eastmanosteus'] : s === BELOW ? ['kimberleyichthys'] : []; }
  get dangers() { const p = this.player; return [this.threat(p.position, p.speed + 2, this.life.length * 0.5)]; }
  private get shoal(): Shoal { return this.shoals[0]; }
  private get mouth(): Spot { return this.at(0.46, 0.02); }
  private get hid(): boolean { return this.life.stage === SHELTERED && this.shoal.mood !== 'bolt' && this.shoal.inside(this.player.position) > 0.08; }
  protected letGo(): void { this.tear = this.swipe = 0; this.tearing = false; this.lunge.left = 0; }

  /** Who swims here at this size. */
  private stock(): void {
    const s = this.life.stage, p = this.player.position, T = this.sea.community.tide, habit = s === SHELTERED ? SHELTER : s === BELOW ? ABOVE : PRESSED; this.shoals = s <= BELOW ? [new Shoal(habit)] : s === SQUEEZE ? [new Shoal(habit), new Shoal(habit)] : []; this.shoals.forEach((o, i) => o.place(clamp(p.x + (s === SHELTERED ? 0 : i ? -260 : 170), -500, 500), i ? 1 : -1, T.level)); this.rival.state = 'off'; if (s === SLASHER) this.prey.place(p.x + 230, T.level); else { this.prey.state = 'gone'; this.prey.left = 1e9; this.prey.trail.length = 0; } this.sated = s === SQUEEZE && this.life.food >= MEALS;
  }
  begin(first = false): void {
    const { life, player, sea } = this, C = sea.community, T = C.tide; life.restart(); this.breath.left = 1; this.finish = -1; this.laid = -1; this.letGo(); player.size = life.now.length / EAST_FULL; C.watcher = null; C.crack.drop(8); for (const l of C.lurkers) l.idle = false; T.level = -345; T.begin('low', life.stage === SQUEEZE ? 9 : first ? 16 : 9); this.alone = 0;
    const x = clamp((first ? START.x : player.position.x), -380, 380), z = START.z; sea.terrain.follow(x, z); player.place(x, z, Math.PI / 2, 30); this.stock(); if (this.shoals.length && life.stage <= BELOW) { const o = this.shoal; player.position.set(o.x - (life.stage ? 40 : 0), life.stage ? Math.max(o.y - 75, sea.terrain.height(o.x - 40, o.z + 10) + 12) : o.y, o.z + (life.stage ? 20 : 0)); player.yaw = o.yaw; sea.terrain.follow(o.x, o.z); }
    C.quarry = null; C.gather(player.position.x, player.position.z, this.roam.near, this.roam.far, this.roam.edge); sea.controls.reset(player.yaw); sea.controls.under = life.stage === BELOW ? -0.5 : -0.04; this.closeCard();
  }
  override forage(): Spot | null {
    const { life: l, prey: B } = this, p = this.player.position; if (l.adult) return null;
    if (l.stage === SHELTERED) { const o = this.shoal; if (o.inside(p) < 0.1) { this.goal = 'The shoal'; return o; } this.goal = 'A shrimp'; return this.closest(o.hoppers); }
    if (l.stage === BELOW) { const s = this.shoal.stray; if (s && s.left > 2) { this.goal = 'It lost the shoal'; return s; } this.goal = 'The shoal'; return this.shoal; }
    if (l.stage === SLASHER) { if (B.state === 'gone') return null; this.goal = B.state === 'dead' ? 'Your kill' : B.wounds ? 'It is bleeding' : 'Big prey'; return B; }
    if (this.sated) { this.goal = 'Over the crest'; return { x: p.x, y: 40, z: CREST - 30 }; } this.goal = 'The shoal'; return this.closest(this.shoals);
  }
  private closest<T extends Spot>(list: T[]): T | null { const p = this.player.position; let best: T | null = null, d = 1e9; for (const o of list) { const k = Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z); if (k < d) { d = k; best = o; } } return best; }

  update(dt: number): void {
    const { life, player, sea } = this, { controls, community: C } = sea, p = player.position, playing = controls.enabled, able = playing && life.alive, L = life.length; if (playing) life.update(dt); this.clock += dt; this.sulk = Math.max(0, this.sulk - dt); player.size = L / EAST_FULL; C.running = playing;
    if (this.laid >= 0) { this.draw(dt); return; } const i = controls.read(), held = able && controls.holding('KeyF', 'moult'), pressed = held && !this.wasF; this.wasF = held; this.shears.update(dt);
    if (!life.alive) p.y = Math.max(p.y - dt * 18, sea.terrain.height(p.x, p.z) + L * 0.12);
    else {
      player.pace = this.tearing ? 0.2 : 1; player.update(dt, able ? { x: i.x, z: i.z, up: (i.swim ? 1 : 0) - (i.dig ? 1 : 0), dash: controls.dash && !this.tearing } : { x: 0, z: 0, up: 0, dash: false }, sea.near);
      // The last bit of a bite is a jerk towards what it is after.
      const g = this.lunge; if (g.left > 0 && g.at) { g.left -= dt; const m = this.mouth, dx = g.at.x - m.x, dy = g.at.y - m.y, dz = g.at.z - m.z, d = Math.hypot(dx, dy, dz) + 0.01, v = Math.min(d, (L * 3.6 + 40) * dt); p.x += (dx / d) * v; p.y = Math.max(sea.terrain.height(p.x, p.z) + L * 0.1, p.y + (dy / d) * v); p.z += (dz / d) * v; player.yaw += clamp(wrapAngle(Math.atan2(dx, dz) - player.yaw) * 9, -6, 6) * dt; if (this.grab(d < L * 0.16 + 3) || d < 1) g.left = 0; }
    }
    C.quarry = { x: p.x, y: p.y, z: p.z, length: L, cover: this.hid ? 30 : 0, foes: this.foes, open: able && !sea.calm && life.grace <= 0 && !life.adult && !this.hid, loud: 1 };
    this.company(dt, able); if (able) { this.breathe(dt); if (pressed) this.bite(); this.cut(dt); this.feast(dt, held); if (life.stage === SQUEEZE) this.squeeze(); if (life.grow()) this.bigger(); } else this.tearing = false; this.haven = able ? this.refuge() : null;
    if (life.stage === BELOW && this.shoal.under(p) > 0.75 && this.shoal.y - p.y < 190) controls.tilt(-0.45, dt * 2); else if (life.stage === BELOW && controls.pitch < 0) controls.tilt(0.2, dt * 2);
    this.listen(able, life.stage === SHELTERED ? 'Get back into the middle of the shoal.' : 'Turn away and dash, or go down to the edge of the poison, where it will not follow.', this.hid); this.draw(dt); this.show(dt, playing);
    if (this.finish > 0 && (this.finish -= dt) <= 0 && life.alive) this.grown(`<p>The poison has the whole wall now. You are over the crest, in the shallow water behind it, with everybody else who made it.</p><p>No larger hunter is known from this reef. You are a smaller and older relative of <i>Dunkleosteus</i>, which came to be more than twice as long.</p>${GUESS}`, 'Keep swimming');
  }
  /** The shoals, the big prey and the rival. */
  private company(dt: number, able: boolean): void {
    const { sea, life, player } = this, p = player.position, T = sea.community.tide, hud = sea.hud, s = life.stage, me = { x: p.x, y: p.y, z: p.z, length: life.length, speed: player.speed }, floor = (x: number, z: number) => sea.terrain.height(x, z);
    for (const o of this.shoals) {
      if (Math.abs(o.x - p.x) > 460) o.place(clamp(p.x + Math.sign(p.x - o.x || 1) * 340, -520, 520), p.x > 0 ? -1 : 1, T.level); const told = o.update(dt, this.clock, T.level, me, s > SHELTERED && life.alive, floor); if (!able) continue;
      if (told === 'warn' && s === SHELTERED && o.inside(p) > -0.4 && this.once('flick')) hud.tip('Their tails flick: they are about to turn. Turn with them.', 4); if (told === 'seen' && s === BELOW) { sea.sound.step(1.2, 1.6); if (this.sulk <= 0) { this.sulk = 7; hud.tip('They saw you. Sink into the dark below them, and come up from there.', 4.5); } }
    }
    if (s === SHELTERED) { this.alone = this.hid ? 0 : this.alone + dt; if (able && this.alone > 2.5 && this.sulk <= 0) { this.sulk = 14; hud.tip('You have lost the shoal. Out here everybody can see you. Get back among them.', 4); } }
    if (s !== SLASHER) return; const B = this.prey; B.update(dt, this.clock, T.level, me, floor); if (B.state === 'gone' && B.left <= 0) B.place(p.x + (p.x > 0 ? -1 : 1) * (230 + Math.random() * 80), T.level); else if (B.state !== 'gone' && Math.abs(B.x - p.x) > 560) B.place(p.x + Math.sign(p.x - B.x) * 280, T.level); if (B.state === 'dead' && T.under(B) > 45) { B.state = 'gone'; B.left = 2; if (able) hud.tip('The poison has covered your kill.', 3.5); }
    if (!this.armed && Math.hypot(B.x - p.x, B.z - p.z) > life.length * 1.15) this.armed = true; const R = this.rival, kill = B.state === 'dead' ? B : null; if (kill && able && !R.here && (this.lost += dt) > 2.2) { this.lost = -6; R.call(B); } const told = R.update(dt, kill, floor);
    if (told === 'circle' && able) { sea.sound.cue('danger'); hud.tip(this.once('rival') ? `Another <i>Eastmanosteus</i> wants your kill. Dash straight at it with ${key('Shift', this.buttons.dash)}.` : 'It is back. Dash at it!', 5); } if (told === 'robbed') { this.gore(B, 6); sea.sound.step(1, 0.5); if (B.eat()) hud.tip('It took the last of your kill.', 3.5); else hud.tip('It tore a piece out of your kill. Drive it off!', 3); }
    if (able && player.dashing && R.here && R.state !== 'leave') { const dx = R.x - p.x, dz = R.z - p.z, d = Math.hypot(dx, R.y - p.y, dz); if (d < life.length * 1.15 && Math.cos(wrapAngle(Math.atan2(dx, dz) - player.yaw)) > 0.6 && R.scare(p)) { this.lost = -9; sea.sound.cue('find'); hud.tip('It turns away.', 2); } }
  }
  private gore(at: Spot, n: number): void { this.sea.community.spill(at, n, 0.6); }

  /** F shuts the jaws. What that does depends on the size. */
  private bite(): void {
    const { life, sea } = this, L = life.length, s = life.stage, m = this.mouth; if (s === SLASHER && this.prey.state === 'dead' && this.reach(this.prey) < L * 0.55) return; if (s === SLASHER && this.chase) { if (this.swipe <= 0) this.shears.shut = 0.22; this.swipe = 0.5; sea.sound.step(1.2, 1.6); return; } if (!this.shears.bite()) return; sea.sound.step(1.1 + 0.5 * (1 - L / EAST_FULL), 1.6);
    const at = s === SHELTERED ? this.ahead(this.shoal.hoppers, L * 1.5 + 9) : s === BELOW || (s === SQUEEZE && !this.sated) ? this.ahead(this.shoals.flatMap((o) => o.fish.filter((f) => f.state !== 'gone')), L * 0.62 + 6) : null, snack = at ? null : sea.community.small.quarry(SNACKS[s] ?? [], m, L * 0.35 + 5); if (at || snack) { this.lunge.at = at ?? snack; this.lunge.left = 0.24; }
  }
  private get chase(): boolean { const B = this.prey; return (B.state === 'swim' || B.state === 'flee') && this.reach(B) < this.life.length * 0.95; }
  /** A cut in passing: from the press of the key, half a second in which the jaws catch whatever comes between them at full speed. */
  private cut(dt: number): void {
    if (this.swipe <= 0) return; const { life, sea, player, prey: B } = this, L = life.length, hud = sea.hud, d = this.reach(B), slow = !player.dashing || player.speed < FINS.dash * Math.sqrt(player.size) * 0.55, near = d < L * 0.5; this.swipe -= dt;
    if (near && !slow && this.armed) {
      this.swipe = 0; this.armed = false; this.shears.shut = 0.22; const told = B.slash(player.position); if (told === 'parry') { sea.sound.step(0.8, 0.8); hud.tip('It saw you coming and slipped aside. Come from behind, or from the side.', 4); return; } if (!told) return;
      sea.sound.cue('crack'); this.gore(B, 8); sea.journal.learn('mcnamaraspis', 2); sea.journal.learn(this.id, 1); if (told === 'dead') { this.lost = 0; this.tear = 0; hud.tip(`It sinks. Hold ${key('F', this.buttons.action)} at your kill to tear pieces from it.`, 5); } else if (this.once('cut')) hud.tip('A deep cut. It leaves a trail now. Turn round and cut it again.', 5); return;
    }
    if (this.swipe <= 0 && near && this.sulk <= 0) { this.sulk = 5; hud.tip(this.armed ? `Too slow to cut through its armour. Hold ${key('Shift', this.buttons.dash)} and bite as you pass.` : 'Swim on past it, turn, and come again.', 4); }
  }
  private reach(o: Spot): number { const m = this.mouth; return Math.hypot(o.x - m.x, o.y - m.y, o.z - m.z); }
  private ahead<T extends Spot>(list: T[], far: number): T | null { const m = this.mouth, yaw = this.player.yaw; let best: T | null = null, d = 1e9; for (const o of list) { const k = this.reach(o), a = Math.abs(wrapAngle(Math.atan2(o.x - m.x, o.z - m.z) - yaw)); if (k > far || (a > 1.1 && k > far * 0.4)) continue; const e = k * (1 + a * 0.5); if (e < d) { d = e; best = o; } } return best; }
  /** What is between the jaws at the end of the jerk. */
  private grab(close: boolean): boolean {
    if (!close && this.lunge.left > 0) return false; const { life, sea } = this, s = life.stage, L = life.length, m = this.mouth, r = L * 0.17 + 4;
    if (s === SHELTERED) { const h = this.shoal.snap(m, r + 2); if (h) this.ate(1, 'montecaris', m, 2); return !!h; }
    if (s === BELOW || s === SQUEEZE) { for (const o of this.shoals) { const f = o.near(m, r); if (!f) continue; const lone = f.state === 'stray'; o.take(f); let n = 1; if (s === SQUEEZE) for (let k = 0; k < 2; k++) { const g = this.player.dashing ? o.near(m, r + 12) : null; if (g) { o.take(g); n++; } } this.ate(s === SQUEEZE ? Math.min(n, Math.max(0, MEALS - life.food)) : 1, 'incisoscutum', m, 6); if (!lone && o.mood !== 'bolt') { const gone = o.scatter(this.player.position, s === BELOW); if (gone && this.once('stray')) this.after(() => sea.hud.tip('One of them has lost the shoal. Run it down before it finds the others.', 5), 0.4); } return true; } }
    const menu = SNACKS[s] ?? [], t = menu.length ? sea.community.small.quarry(menu, m, r) : null; if (t) { sea.community.small.take(t); this.ate(0.5, t.id, m, 4); return true; } return false;
  }
  /** Tearing at a kill takes time, and the key held. */
  private feast(dt: number, held: boolean): void {
    const B = this.prey, { life } = this, was = this.tearing; this.tearing = held && life.stage === SLASHER && B.state === 'dead' && this.reach(B) < life.length * 0.55; if (!this.tearing) { this.tear = Math.max(0, this.tear - dt); return; } if (!was) this.sea.sound.step(0.9, 0.5);
    this.player.yaw += Math.sin(this.clock * 11) * 1.3 * dt; if (Math.random() < dt * 6) this.gore(B, 1); if ((this.tear += dt / 1.55) < 1) return; this.tear = 0; const last = B.eat(); this.ate(1, 'mcnamaraspis', B, 6); if (last) { this.lost = 0; if (this.rival.here && this.rival.state !== 'leave') this.rival.scare(this.player.position); }
  }
  /** The last chapter: eat what the poison drives together, then get over the crest before it closes. */
  private squeeze(): void {
    const { life, sea, player } = this, T = sea.community.tide; if (!this.sated && life.food >= MEALS - 1e-6) { this.sated = true; sea.sound.cue('find'); if (T.phase === 'fall' || T.phase === 'low') T.begin('warn', 5); sea.hud.toast('<b>You have eaten enough</b> Now get out of here, over the crest of the reef.', 6); }
    if (this.sated && player.position.z < CREST && T.level > OVER) life.eat(1); else if (this.sated && player.position.z < CREST && this.once('early')) sea.hud.tip('Behind the crest the water is shallow and safe. When the poison comes, this is the place to be.', 5);
  }
  private ate(worth: number, id: string, at: Spot, crumbs: number): void { const { life, sea } = this; if (worth <= 0) return; life.eat(worth); sea.sound.cue('eat'); sea.community.spill(at, crumbs, life.stage ? 0.55 : 0.25); sea.journal.learn(id, life.eaten > 3 ? 2 : 1); sea.journal.learn(this.id, 1); if (life.eaten > 8) sea.journal.learn(this.id, 2); this.onSave(); }
  private bigger(): void {
    const { life, sea } = this, s = life.stage, say = (text: string) => this.after(() => sea.hud.tip(text, 8), 2.5); sea.sound.cue('find'); life.grace = Math.max(life.grace, 6); sea.hud.toast(life.adult ? `<b>${life.now.name}</b>` : `<b>${life.now.name}</b> You are now ${life.now.length} cm long.`, 5); sea.controls.under = s === BELOW ? -0.5 : -0.04;
    if (!life.adult) this.stock(); if (s === BELOW) say('The fish that sheltered you are your prey now. From the dark straight below them, they do not see you.'); if (s === SLASHER) say('You are big enough for other hunters. Cut them in passing, from behind, again and again.');
    if (s === SQUEEZE) { const T = sea.community.tide; T.begin(T.level > -300 ? 'fall' : 'low', T.level > -300 ? 14 : 7); this.after(() => sea.hud.toast('<b>Your last chapter</b> The poison is about to climb higher than it ever has.', 6), 2.5); }
    this.onSave(); if (life.adult && !this.done) { this.done = true; sea.journal.learn(this.id, 3); this.finish = 6; }
  }
  protected override tide(n: string | null): void {
    const hud = this.sea.hud, T = this.sea.community.tide, s = this.life.stage; if (s === SQUEEZE && n === 'rise') { T.peak = FLOOD; T.left = T.long = this.sated ? CLIMB / 2 : CLIMB; hud.toast('<b>It climbs, and it does not stop</b> Everybody on the wall is driven together. Eat, and then get over the crest.', 7); return; } if (s === SQUEEZE && n === 'high') { T.left = T.long = 16; if (!this.sated) hud.tip('The wall is gone. Get up over the crest, or hold your breath.', 5); return; }
    if (n === 'rise' && this.once('rise')) hud.tip('The poison climbs, and drives everybody up the wall. Stay above it.', 5); if (n === 'fall' && s === SQUEEZE) hud.tip('It drains at last. It will come again.', 4);
  }

  override lie(share: number): void { if (share < 0) { this.sink(-1); return; } const s = this.sink(share); if (!s) return; const q = this.player; this.art.set(0, q.position, this.life.length, q.yaw, q.pitch, q.phase, 0.7 * (1 - s.limp) + 0.02, 0.12 + 0.3 * s.limp, 0.1 * s.limp, 1.2 * s.limp); }

  private draw(dt: number): void {
    const q = this.player, L = this.life.length, p = q.position, live = this.life.alive, t = this.clock, off = { x: 0, y: -9999, z: 0 };
    if (this.laid < 0) { const near = this.swipe > 0 || this.life.stage === SLASHER && this.armed && q.dashing && this.reach(this.prey) < L * 1.4, want = !live ? 0.5 : this.tearing ? 0.35 + 0.35 * Math.sin(t * 11) : this.shears.shut > 0 ? (this.shears.shut > 0.13 ? 0.95 : 0) : this.lunge.left > 0 ? 1 : near ? 0.8 : 0.03; this.jaw = damp(this.jaw, want, 18, dt); this.art.set(0, { x: p.x, y: p.y, z: p.z }, L, q.yaw + (this.tearing ? 0.16 * Math.sin(t * 11) : 0), q.pitch, q.phase, live ? 0.35 + 0.75 * clamp(this.work, 0, 1.3) : 0.03, this.jaw, clamp(q.turn * 0.24, -0.4, 0.4), -clamp(q.turn * 0.22, -0.45, 0.45) + (live ? 0 : 1.2)); }
    let n = 0, h = 0; for (const o of this.shoals) { for (const f of o.fish) { if (f.state === 'gone') this.mates.set(n++, off, 0, 0, 0, 0, 0); else this.mates.set(n++, f, f.length, f.yaw, 0, f.phase, 0.45 + clamp(f.speed / 60) * 0.7, 0.03); } for (const o2 of o.hoppers) this.shrimps.set(h++, o2, o2.length * smooth(0, 0.5, o2.left), o2.yaw, 0.1, o2.phase, 0.9, 0); } for (; n < PRESSED.many * 2; n++) this.mates.set(n, off, 0, 0, 0, 0, 0); for (; h < 8; h++) this.shrimps.set(h, off, 0, 0, 0, 0, 0);
    const B = this.prey, R = this.rival; if (B.state === 'gone') this.big.set(0, off, 0, 0, 0, 0, 0); else { const dead = B.state === 'dead'; this.big.set(0, B, B.length, B.yaw + (this.tearing ? 0.25 * Math.sin(t * 11) : 0), 0, B.phase, dead ? 0.03 : 0.45 + clamp(B.speed / 80) * 0.7, dead ? 0.4 : 0.05, 0, dead ? 1.3 : 0); }
    for (const c of B.trail) if (Math.random() < dt * 0.9 * (1 - c.age / 20)) this.sea.community.spill(c, 1, 0.45); if (R.here) this.robber.set(0, R, R.length, R.yaw, 0, R.phase, 0.5 + 0.5 * clamp(R.speed / 110), R.jaw); else this.robber.set(0, off, 0, 0, 0, 0, 0);
  }
  private advice(): string {
    const { life: l, sea } = this, p = this.player.position; if (!l.alive || sea.hud.danger > 0.3 || l.adult) return ''; const F = key('F', this.buttons.action), go = touch ? 'the stick' : '<b>W</b>';
    if (l.stage === SHELTERED) { if (l.eaten > 4) return ''; if (this.shoal.inside(p) < 0.05) return `Swim into the shoal with ${go} and stay among the others.`; const h = this.closest(this.shoal.hoppers); return h && this.reach(h) < l.length * 1.5 + 9 ? `Press ${F} to snap it up.` : 'Stay among them. They drive small shrimps out of the reef.'; }
    if (l.stage === BELOW) { if (l.eaten > 15) return ''; const o = this.shoal, s = o.stray; if (s && s.left > 2) return ''; if (o.mood === 'bolt') return 'Let them calm down. Go deep and follow them.'; if (this.ahead(o.fish, l.length * 0.62 + 6)) return `Press ${F}!`; return o.under(p) < 0.7 ? `Get underneath them. ${key('E', this.buttons.dig)} takes you down.` : `They do not see you. Rise with ${key('Space', this.buttons.swim)} and bite with ${F}.`; }
    if (l.stage === SLASHER) { const B = this.prey; if (B.state === 'dead') return this.reach(B) < l.length * 0.55 ? `Hold ${F} to tear a piece off.` : 'Follow the arrow down to your kill.'; if (B.state === 'gone' || l.eaten > 24) return ''; const d = this.reach(B); if (!this.armed) return 'Swim on, then turn and come again.'; return d < l.length * 2.6 ? (B.faces(p) > 0.62 && B.state === 'swim' ? 'It is facing you. Swim round behind it.' : `Hold ${key('Shift', this.buttons.dash)} and press ${F} as you pass it.`) : ''; }
    return this.sated ? 'Over the crest, to the shallow water behind it!' : '';
  }
  private show(dt: number, playing: boolean): void {
    const { life, player, sea: { hud, community: C } } = this, label = $('energy').firstChild!, T = C.tide, inside = T.under(player.position) > 0, air = this.breath.left, s = life.stage; if (label.nodeValue !== 'Breath') label.nodeValue = 'Breath'; hud.text('stage', `${life.now.name}, ${Math.round(life.length)} cm`); hud.bar('growth', life.adult ? life.goal : this.tearing ? clamp((life.food + this.tear) / life.now.food) : clamp(life.food / life.now.food)); hud.flag('growbar', 'ready', false); hud.flag('energy', 'show', playing && life.alive && (inside || air < 0.98)); hud.flag('energy', 'low', air < 0.4); hud.bar('fuel', air);
    hud.flag('moult', 'show', playing && touch); const b = $('moult'), text = this.prey.state === 'dead' && s === SLASHER ? 'Tear' : 'Bite'; if (b.textContent !== text) b.textContent = text; const tide = { low: 'The poison lies deep', warn: 'The poison stirs', rise: 'The poison is climbing', high: 'The poison stands high', fall: 'The poison is draining' }[T.phase], unseen = s === BELOW && this.shoal.mood !== 'bolt' && this.shoal.alarm < 0.3, seen = s === BELOW && (this.shoal.mood === 'bolt' || this.shoal.alarm >= 0.3);
    hud.text('state', life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : inside ? 'In the poison' : s === SHELTERED ? (this.hid ? 'Safe in the shoal' : 'Out in the open') : seen ? (this.shoal.mood === 'bolt' ? 'The shoal is fleeing' : 'They are noticing you') : unseen ? 'Nobody has noticed you' : tide); hud.flag('state', 'bad', life.wound > 0 || inside || (s === SHELTERED && !this.hid) || seen); hud.flag('state', 'good', (this.hid || unseen) && life.wound <= 0 && !inside); hud.bar('stamina', player.stamina); hud.flag('effort', 'show', player.stamina < 0.98); if (!playing) return; hud.tip(this.advice()); hud.update(dt);
  }
}
