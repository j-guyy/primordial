import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { gulchFlock } from '../creature/bear-gulch.ts';
import type { Flock } from '../creature/kit.ts';
import type { Fins } from '../creature/swimmer.ts';
import { mouthpartFlock, REEL } from '../creature/typhloesus.ts';
import type { Body } from '../world/apart.ts';
import { swimmer } from '../world/bodies.ts';
import type { GulchCompany, HunterId } from '../world/bear-gulch.ts';
import { BayLife, GUESS } from './bay-life.ts';
import { key, touch, type Sea, type Spot } from './chapter.ts';
import type { Saved } from './life.ts';
import { LOW, SURFACE } from './rafts.ts';
import { FLOW, inSight, Loners, MID, NEED, PASS, Pass, range, Rusher, Shot, Sitters, Specks, Streams, Swarm, TYPH_FULL, TYPHLOESUS_STAGES, type Darter } from './reel.ts';

/** Centimetres at full size. How fast it swam is our guess. */
const FINS: Fins = { cruise: 25, dash: 66, turn: 2.6, climb: 20, keel: 2, ceiling: 260, dashTime: 1, rest: 4, bulk: { front: 4, back: 4, wide: 1, tall: 1.6 } }, STREAKS = 90, MEAL: Record<number, number> = { 1: 1.7, 2: 2.6, 3: 3.3 };

/** One life as Typhloesus: a speck that steers through currents, then a soft hunter that shoots out a toothed mouthpart and reels conodont animals in, until a great swarm passes once. */
export class TyphloesusLife extends BayLife {
  readonly id = 'typhloesus'; readonly buttons = { swim: 'Rise', dig: 'Fold', action: 'Shoot', dash: 'Dash' }; readonly keys = 'Space rise, E fold the fin and sink, Shift dash, F shoot';
  readonly streams = new Streams(); readonly specks = new Specks(this.streams); readonly sitters = new Sitters(this.streams); readonly loners = new Loners(); readonly swarm = new Swarm(); readonly pass = new Pass(); readonly rusher = new Rusher(); readonly shot = new Shot();
  private art: Flock; private mouthpart: Flock; private food: Flock; private meals: Flock; private fish: Flock; private big: Flock; private flow: Flock; private lines: { k: number; a: number; u: number; v: number; l: number }[]; private here = { k: -1, a: 0, share: 0, x: 0, y: 0, z: 0 }; private fold = 0; private still = 0; private gulp = 0; private misses = 0; private o = { x: 0, y: 0, z: 0, yaw: 0 }; private wilds = 0;
  constructor(sea: Sea<GulchCompany>, saved: Partial<Saved> | null) {
    super(sea, saved, TYPHLOESUS_STAGES, FINS, TYPH_FULL); const one = (id: string, n: number, d: number, room = 0.2) => { const f = gulchFlock(id, n, d); f.room = room; this.root.add(f.mesh); return f; };
    this.art = one('typhloesus', 1, 2, 0.1); this.art.exact.add(0); this.mouthpart = mouthpartFlock(1.4); this.mouthpart.room = 0; this.mouthpart.exact.add(0); this.root.add(this.mouthpart.mesh); this.food = one('larva', this.specks.list.length, 0.7, 0); this.meals = one('conodont', this.pass.list.length, 0.45, 0.05); this.fish = one('kalops', this.sitters.list.length, 1.2); this.big = one('falcatusmale', 1, 1.5); this.flow = one('streak', STREAKS, 1, 0); this.flow.mesh.castShadow = false;
    this.lines = Array.from({ length: STREAKS }, (_, i) => ({ k: i % this.streams.list.length, a: 0, u: Math.random() * 2 - 1, v: Math.random() * 2 - 1, l: lerp(2, 5, Math.random()) })); this.begin(true);
  }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow(this.life.length / 9, 0.7), steps: 0, weight: 0, digging: 0, swimming: clamp(p.speed / 20) }; }
  get dangers() { const p = this.player; return [this.threat(p.position, p.speed, this.life.length * 0.4)]; }
  *outlines(): Generator<Body> { if (this.life.alive) yield swimmer(this.player, { player: true }); }
  /** Folded and still, it is as good as out of sight. */ get safe(): number { return this.fold > 0.75 && this.still > 0.35 ? 6 : 0; }
  protected escape(): string { return `Let go of everything and hold ${key('E', this.buttons.dig)}: with its fin folded, a still Typhloesus can hardly be seen.`; }
  protected caught(_: HunterId): string { return this.life.stage === 0 ? '<p>It held its place in the current, and you drifted right to it. That small fish fed on drifters like you is our guess.</p>' : '<p>It had lined up on you, and you were still there when it rushed. Folded and still, or with a dash to the side, you would have been lost to it.</p><p>No fossil shows who hunted <i>Typhloesus</i>. That <i>Falcatus</i> did is our guess.</p>'; }
  protected letGo(): void { this.shot.drop(); }
  protected override choke(_: string): void { super.choke('<p>You sank into the water that holds no oxygen. Stay above its milky edge: the swarm does too.</p>'); }

  begin(first = false): void {
    const { life, player, sea } = this, C = sea.community, p = player.position; life.restart(); this.letGo(); this.breath.left = 1; this.finish = -1; this.fold = this.still = this.gulp = this.misses = 0; player.size = life.length / TYPH_FULL; player.pace = 1; C.peace.clear(); C.peace.add('thrinacodus'); C.peace.add('stethacanthus'); C.quarry = null; C.running = false; C.milk.begin('clear', 99);
    const a = first ? 1.1 : Math.atan2(p.x - MID.x, p.z - MID.z), k = 0, at = this.streams.at(k, a), deep = life.stage >= PASS; if (first || life.stage === 0 || deep) { p.set(at.x, deep ? 34 : at.y, at.z); } const r = this.streams.run(k, a); player.yaw = deep ? a + Math.PI / 2 : Math.atan2(r.x, r.z); player.pitch = player.speed = player.turn = 0; player.velocity.set(0, 0, 0); player.stamina = 1; sea.terrain.follow(p.x, p.z);
    C.gather(p.x, p.z, this.roam.near, this.roam.far, this.roam.edge); this.specks.gather(k, a); this.sitters.gather(k, a); for (const l of this.lines) l.a = this.streams.near(l.k, p).a + (Math.random() - 0.5) * 1.1; this.meet(); if (deep && !life.adult) { this.pass.begin(p, Math.floor(life.food)); life.food = this.pass.fed; } else if (life.adult) { this.pass.begin(p, NEED); this.pass.over = true; this.pass.top = LOW + 30; } this.face(life.stage ? undefined : { x: p.x + r.x * 20, z: p.z + r.z * 20 }); if (life.stage === 0) { player.yaw = Math.atan2(r.x, r.z); sea.controls.reset(player.yaw); } this.closeCard();
  }
  private meet(): void { const { stage } = this.life, p = this.player.position; if (stage === 1) this.loners.gather(p, MEAL[1]); if (stage === 2) this.swarm.gather(p, MEAL[2]); this.rusher.rest(stage === 1 ? 24 : stage === 2 ? 9 : 26); }
  private get list(): Darter[] { const s = this.life.stage; return s === 1 ? this.loners.list : s === 2 ? this.swarm.list : s >= PASS ? this.pass.list : []; }
  private get facing(): Spot { const q = this.player, c = Math.cos(q.pitch); return { x: Math.sin(q.yaw) * c, y: Math.sin(q.pitch), z: Math.cos(q.yaw) * c }; }
  private get mouth(): Spot { const p = this.player.position, f = this.facing, L = this.life.length * 0.5; return { x: p.x + f.x * L, y: p.y + f.y * L, z: p.z + f.z * L }; }
  /** Whom a shot would hit now. In the thick of a swarm nobody can be picked out. */
  private get mark(): Darter | null { const { stage } = this.life; if (stage < 1 || stage > PASS || this.shot.busy) return null; return inSight(stage === 2 ? this.swarm.strays : this.list, this.mouth, this.player.yaw, range(this.life.length)); }

  override forage(): Spot | null {
    const { life, player } = this, p = player.position; if (life.adult) return null; if (life.stage === 0) { this.goal = 'Food'; return this.specks.next(p, this.here.k >= 0 ? this.here : this.facing); }
    if (life.stage === PASS) { const t = this.near(this.pass.list, p); this.goal = 'The swarm'; return t; } const list = life.stage === 1 ? this.loners.list : this.swarm.strays, t = this.near(list, p); this.goal = life.stage === 1 ? 'Conodont' : t ? 'A stray' : 'The swarm'; return t ?? (life.stage === 2 ? this.swarm.at : null);
  }
  private near(list: Darter[], p: Spot): Darter | null { let best: Darter | null = null, n = 1e9; for (const c of list) { if (c.gone > 0 || c.held) continue; const d = Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z); if (d < n) { n = d; best = c; } } return best; }

  update(dt: number): void {
    const { life, player, sea } = this, { controls, community: C } = sea, p = player.position, playing = controls.enabled, able = playing && life.alive, L = life.length; if (playing) life.update(dt); this.clock += dt; this.gulp = Math.max(0, this.gulp - dt * 2); player.size = L / TYPH_FULL; if (this.laid >= 0) { this.draw(dt); return; }
    this.move(dt, able); if (life.alive) this.breathe(dt); const me = { x: p.x, y: p.y, z: p.z, length: L, stir: player.speed, k: this.here.k, a: this.here.a };
    if (playing) { if (life.stage === 0) this.drift(dt, able, me); else if (life.stage === 1) this.loners.update(dt, me); else if (life.stage === 2) this.swarm.update(dt, me); else this.stream(dt, able); if (life.stage > 0 && life.stage <= PASS && !life.adult) this.hunted(dt, able, L); } this.shoot(dt, able, L);
    C.me = { speed: 0, lurk: null, wary: 20 }; if (able && life.grow()) this.bigger(); this.haven = able && C.milk.inside(p) > -3 ? { way: player.yaw, label: 'Up, out of it' } : null; this.listen(able); if (life.alive && !able) this.compass(0, 0);
    if (playing) this.look(dt, life.stage === PASS ? 0.16 : 0.2); this.draw(dt); this.show(dt, playing);
    if (this.finish > 0 && (this.finish -= dt) <= 0 && life.alive) { this.card('The swarm has passed', `<p>Somewhere ahead of you it pours on, out of the bay. Your belly is so full of conodonts that their teeth show through your skin.</p><p>When such a belly was found in 1973, the people who found it thought that the animal with the teeth was the one that had grown them.</p>${GUESS}`, 'Let yourself sink'); const again = document.getElementById('again')!, stay = document.getElementById('stayon')!; again.onclick = () => { this.closeCard(); this.onEnd(); }; stay.textContent = 'Keep swimming'; stay.hidden = false; stay.onclick = () => this.closeCard(); }
  }
  private move(dt: number, able: boolean): void {
    const { player, sea, life, shot } = this, p = player.position, i = sea.controls.read(), push = Math.hypot(i.x, i.z), held = sea.controls.holding('KeyE', 'dig'), folded = able && held && push < 0.15; if (!life.alive) { p.y = Math.max(p.y - dt * 3, sea.terrain.height(p.x, p.z) + life.length * 0.15); this.fold = damp(this.fold, 0.5, 2, dt); return; }
    const reeling = shot.state === 'reel', f = this.facing, goal = able && !held && !i.swim && push > 0.15 ? this.forage() : null, lift = goal && Math.hypot(goal.x - p.x, goal.z - p.z) < 14 + life.length * 5 ? clamp((goal.y - p.y) / (0.6 + life.length * 0.25), -1, 1) * 0.55 : 0, up = (i.swim ? 1 : 0) - (held ? (folded ? 0.16 : 1) : 0) || lift;
    // While it reels a catch in, it can only glide on, nearly straight.
    player.pace = damp(player.pace, life.stage === 0 ? 0.95 : reeling ? 0.75 : 1, 5, dt); player.update(dt, !able ? { x: 0, z: 0, up: 0, dash: false } : reeling ? { x: lerp(f.x, i.x, push * 0.22), z: lerp(f.z, i.z, push * 0.22), up: up * 0.5, dash: false } : folded ? { x: 0, z: 0, up, dash: false } : { x: i.x, z: i.z, up, dash: sea.controls.dash }, sea.near);
    if (folded) { player.speed = damp(player.speed, 0, 4, dt); } if (p.y > SURFACE - 8) { p.y = damp(p.y, SURFACE - 8, 14, dt); player.velocity.y = Math.min(0, player.velocity.y); } this.fold = damp(this.fold, folded && !shot.busy ? 1 : 0, folded ? 6 : 9, dt); this.still = folded && player.speed < 4 ? this.still + dt : 0;
    Object.assign(this.here, this.streams.push(p)); if (life.stage < PASS) { const k = life.stage === 0 ? 1 : 0.35; p.x += this.here.x * k * dt; p.y += this.here.y * k * dt; p.z += this.here.z * k * dt; }
  }
  /** The first size: currents carry it along, and it steers from speck to speck. */
  private drift(dt: number, able: boolean, me: Spot & { length: number; k: number; a: number }): void {
    const { life, sea } = this; this.specks.update(dt, me); const s = able ? this.specks.eat(this.mouth, 1.05 + life.length * 0.3) : null; if (s) { this.gulp = 1; this.ate(1); if (life.eaten === 1) sea.hud.tip('Got it. They come in strings that wind from side to side. Steer along.', 4); }
    const n = this.sitters.update(dt, me, able && life.grace <= 0); if (!n) return; if (n.what === 'aim') { sea.sound.cue('danger'); sea.journal.learn('kalops', 1); sea.hud.tip(this.once('sitter') ? `<i>Kalops</i> stands in the current and waits for drifters. ${touch ? 'Use' : 'Press'} ${key('Shift', this.buttons.dash)} and dash past, well to the side!` : 'It has seen you. Dash aside!', 2.5); } else if (n.what === 'miss') { if (this.once('sitter miss')) sea.hud.tip('It missed. It needs a while before it snaps again.', 3); } else this.struck('kalops' as HunterId, n.who);
  }
  /** One that comes now and then, lines up and rushes. At the swarm it rushes through the thick of it. */
  private hunted(dt: number, able: boolean, L: number): void {
    const { rusher: R, life, sea, player } = this, p = player.position, feast = life.stage === 2 && (R.state !== 'come' && R.state !== 'away' ? this.feast : (this.feast = Math.random() < 0.6 || life.grace > 0)), at = feast ? this.swarm.at : p, was = R.state, n = R.update(dt, at, L, !feast && (this.safe > 0 || life.grace > 0), life.stage === 1 ? 20 : life.stage === 2 ? 5 : 22), near = Math.hypot(R.x - p.x, R.y - p.y, R.z - p.z);
    if (feast && was === 'rush') { if (R.state === 'rush') this.swarm.burst(R); const m = { x: R.x + R.line.x * 10, y: R.y + R.line.y * 10, z: R.z + R.line.z * 10 }; if (able && life.grace <= 0 && Math.hypot(m.x - p.x, m.y - p.y, m.z - p.z) < 3.4 + L * 0.3) this.struck('falcatus' as HunterId, R); }
    if (!able || !n) return; const { hud, sound, journal } = sea; if (n === 'come') { journal.learn('falcatus', 1); if (!feast) { sound.cue('danger'); hud.tip(this.once('rusher') ? `<i>Falcatus</i> has seen you. ${this.escape()}` : '<i>Falcatus</i> is coming. Fold up, and keep still.', 5); } else if (this.once('feast')) hud.tip('<i>Falcatus</i> comes for the swarm. Keep out of its way, and take whoever it knocks loose.', 6); }
    if (n === 'aim') { sound.step(1.8, 0.5); if (!feast) hud.tip(`It is about to rush. ${touch ? 'Use' : 'Press'} ${key('Shift', this.buttons.dash)} and dash aside!`, 2); else if (near < 70) hud.tip('It lines up on the swarm. Stay out of its line!', 2); } if (n === 'rush') sound.step(2, 0.35); if (n === 'hit' && !feast && life.grace <= 0) this.struck('falcatus' as HunterId, R); if (n === 'lost') { sound.cue('find'); journal.learn('falcatus', 2); hud.tip(this.once('lost') ? 'It looked right at you, and saw nothing.' : 'It has lost you.', 3); } if (n === 'past') { if (feast && this.swarm.strays.length && this.once('strays')) hud.tip(`Strays! They are dazed, and alone. Shoot with ${key('F', this.buttons.action)}.`, 4); else if (!feast && this.once('past')) hud.tip('It shot past you.', 2); }
  }
  private feast = true;
  /** The last chapter: the swarm streams past, and the bad water rises below it. */
  private stream(dt: number, able: boolean): void {
    const { pass: S, sea, life, player } = this, { hud, sound } = sea, M = sea.community.milk, n = S.update(dt, player.position); M.phase = 'settle'; M.left = 99; M.low = LOW - 14; M.thick = S.top - M.low; M.veil = 0.7; if (!able || life.adult) return; life.food = S.fed; this.wilds = Math.max(0, this.wilds - dt);
    if (n === 'swerve') { this.wilds = 2; sound.step(1.4, 0.5); if (this.once('swerve')) hud.tip('They twitch: all of them are about to swerve, and every shot goes wide. Wait until they swim straight again.', 5); }
    if (n === 'passed') { sound.cue('danger'); this.letGo(); const kept = Math.floor(S.fed * 0.6); S.tries++; this.after(() => { if (!life.alive || life.stage !== PASS || !S.over) return; this.card('They are gone', `<p>The last of them went by with ${S.fed} of ${NEED} caught. Swim along with them, and shoot only while they swim straight: every miss tires your mouthpart.</p>${GUESS}`, 'Wait for the next swarm'); const again = document.getElementById('again')!; again.onclick = () => { life.food = kept; this.closeCard(); this.begin(); }; }, 1); }
  }
  private shoot(dt: number, able: boolean, L: number): void {
    const { shot, sea, life, pass } = this, down = sea.controls.holding('KeyF', 'moult'), hit = down && !this.pressed, m = this.mouth, last = life.stage === PASS; this.pressed = down; const f = this.facing;
    shot.slow = last ? 1 + 0.35 * (pass.fed / NEED) : 1; if (hit && able && life.stage > 0 && !shot.busy && !life.adult) { if (last && pass.strong < TIRED) sea.hud.tip('Your mouthpart is worn out. Give it a moment.', 2); else { const t = this.mark, d = t ? Math.hypot(t.x - m.x, t.y - m.y, t.z - m.z) || 1 : 1; shot.fire(t ? { x: (t.x - m.x) / d, y: (t.y - m.y) / d, z: (t.z - m.z) / d } : f, range(L)); sea.sound.step(1.7, 0.7); } }
    const n = shot.update(dt, m, f, (tip) => { if (last && pass.wild) return null; let best: Darter | null = null, near = 1e9; for (const c of life.stage === 2 ? this.swarm.strays : this.list) { if (c.held || c.gone > 0) continue; const d = Math.hypot(c.x - tip.x, c.y - tip.y, c.z - tip.z); if (d < 0.45 + c.length * 0.32 && d < near) { near = d; best = c; } } return best; });
    if (n === 'hit') { sea.sound.cue('crack'); sea.journal.learn('conodont', 1); this.misses = 0; if (this.once('reel')) sea.hud.tip('Hooked. While you reel it in, you can only glide straight on.', 4); }
    if (n === 'miss') { this.misses++; if (last) { pass.missed(); } if (this.misses === 2) sea.hud.tip(last ? 'Every miss tires it. Shoot only while they swim straight.' : life.stage === 2 ? 'In the thick of the swarm you can pick out nobody. Aim at one that swims alone.' : 'Shoot while it pauses, and when it is close ahead of you.', 4); else if (this.once('limp')) sea.hud.tip('Missed. The mouthpart hangs out, and you have to pull it back in first.', 3.5); }
    if (n === 'fed') { this.gulp = 1; sea.community.spill(m, 3, 0.12); if (last) { pass.caught(); this.ate(0); life.food = pass.fed; sea.hud.toast(`<b>Reeled in</b> ${pass.fed} of ${NEED}`, 2); if (pass.fed >= NEED) { life.food = life.now.food; pass.over = true; sea.journal.learn(this.id, 3); } } else this.ate(1); if (life.eaten > 20) sea.journal.learn('conodont', 2); }
  }
  protected override struck(who: HunterId, from: Spot): void { super.struck(who, from); if (this.life.alive) { this.player.speed = 30 * Math.sqrt(this.player.size); } this.rusher.left = Math.max(this.rusher.left, this.rusher.state === 'away' ? 14 : 0); }

  private bigger(): void {
    const { life, sea } = this; sea.sound.cue('find'); life.grace = Math.max(life.grace, 5); this.letGo(); this.misses = 0; if (!life.adult) sea.hud.toast(`<b>${life.now.name}</b> You are now ${life.now.length} cm long.`, 5); this.onSave(); this.meet(); const F = key('F', this.buttons.action);
    if (life.stage === 1) this.after(() => sea.hud.tip(`Specks no longer fill you. In your gut a toothed mouthpart has grown, and ${F} shoots it out. Get close to a conodont, and shoot while it pauses.`, 9), 2); if (life.stage === 2) this.after(() => sea.hud.tip('A swarm! In the thick of it you can pick out nobody. Wait at its edge for <i>Falcatus</i> to tear through, and shoot the strays.', 9), 2);
    if (life.stage === PASS) { this.pass.begin(this.player.position, 0); this.after(() => sea.hud.tip('Rain has spoiled the water below, and it rises. Above it the great swarm of the year comes through, once. Swim along with it, and fill yourself before it is gone.', 9), 2); }
    if (life.adult) { this.rusher.rest(1e9); this.finish = 4.5; sea.hud.toast('<b>Full to the brim</b> Not one more fits in.', 4); }
  }

  /** The ending: it sinks, folds up, and lies down on its side. `share` runs from 0 to 1, and below 0 it is over. */
  override lie(share: number): void {
    const { player: q, life, sea, o } = this, L = life.length, p = q.position; if (share < 0) { if (this.laid >= 0) { this.laid = -1; this.begin(); } return; } if (this.laid < 0) { this.finish = -1; this.letGo(); this.rusher.rest(1e9); Object.assign(o, { x: p.x, y: Math.max(p.y, sea.terrain.height(p.x, p.z) + 30), z: p.z, yaw: sea.community.openWay(p, 50, q.yaw) }); } const step = clamp(share - Math.max(0, this.laid), 0, 0.05) * 14; this.laid = share;
    const ground = sea.terrain.height(p.x, p.z) + L * 0.09, down = smooth(0.04, 0.72, share), gone = 50 * smooth(0, 0.68, share), v = 9 * (1 - smooth(0.2, 0.7, share)), turn = o.yaw + 0.3 * Math.sin(share * 17) - q.yaw; q.yaw += clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -1.2, 1.2) * Math.min(1, step * 1.6); p.x = o.x + Math.sin(o.yaw) * gone; p.z = o.z + Math.cos(o.yaw) * gone; p.y = Math.max(ground, lerp(o.y, ground, down) + 1.5 * Math.sin(share * 26) * (1 - down)); q.pitch = -0.35 * Math.sin(Math.PI * smooth(0.05, 0.75, share)); q.speed = v; q.phase += step * 3 * (1 - smooth(0.4, 0.8, share)); this.fold = 0.55 * smooth(0.5, 0.9, share); this.still = smooth(0.55, 0.85, share); this.draw(step);
  }

  private draw(dt: number): void {
    const q = this.player, p = q.position, { life, shot } = this, L = life.length, live = life.alive && this.laid < 0, limp = this.laid >= 0 ? this.still : live ? 0 : 1, s = life.stage, work = lerp((0.3 + 0.7 * clamp(q.speed / (FINS.cruise * Math.sqrt(q.size)), 0, 1.4)) * (1 - 0.85 * this.fold), 0.02, limp);
    this.art.set(0, p, L * (1 + 0.04 * Math.sin(this.gulp * Math.PI)), q.yaw, q.pitch, q.phase * 1.1 + this.clock * 1.5, work, this.fold, clamp(q.turn * 0.1, -0.3, 0.3), (live ? -clamp(q.turn * 0.16, -0.4, 0.4) : 0) + 1.4 * limp);
    // The mouthpart: a soft line from the mouth to its tip, that sags while it hangs out limp.
    const m = this.mouth, t = shot.tip(m), out = shot.out > 0.15 && live, sag = shot.state === 'limp' ? shot.out * 0.3 * smooth(0, 0.5, shot.t) : 0; this.mouthpart.spine.forEach((v, i) => { const u = 1 - i / (REEL - 1), w = Math.sin(u * Math.PI); v.set(lerp(m.x, t.x, u) + 0.05 * shot.out * w * Math.sin(this.clock * 23 + u * 7), lerp(m.y, t.y, u) - sag * w, lerp(m.z, t.z, u) + 0.05 * shot.out * w * Math.cos(this.clock * 21 + u * 6)); }); this.mouthpart.set(0, t, out ? L * 0.52 : 0, 0, 0, 0, 0);
    const small = s === 0 && this.laid < 0; this.specks.list.forEach((c, i) => this.food.set(i, c, small && !c.gone ? 0.5 + 0.06 * Math.sin(this.clock * 4 + c.seed) : 0, c.seed + this.clock * 0.6, 0.4 * Math.sin(this.clock + c.seed), this.clock * 9 + c.seed, 1)); this.sitters.list.forEach((f, i) => this.fish.set(i, f, small ? f.length : 0, f.yaw, 0, f.phase, f.state === 'snap' ? 1.2 : 0.5, f.state === 'aim' ? 0.35 : f.state === 'snap' ? 0.9 : 0.06));
    const list = this.laid >= 0 ? [] : this.list; for (let i = 0; i < this.pass.list.length; i++) { const c = list[i]; if (!c || c.gone > 0) this.meals.set(i, p, 0, 0, 0, 0, 0); else this.meals.set(i, c, c.length, c.yaw, c.pitch, c.phase, c.held ? 1.3 : 0.9 + 0.3 * clamp(c.speed / 20), 0.1); }
    const R = this.rusher; this.big.set(0, R, R.here && this.laid < 0 ? R.length : 0, R.yaw, R.pitch, R.phase, 0.5 + 0.6 * clamp(R.speed / 100), R.state === 'rush' ? 0.9 : R.state === 'aim' ? 0.3 : 0.04, clamp(R.turn * 0.12, -0.3, 0.3), -clamp(R.turn * 0.15, -0.4, 0.4));
    this.lines.forEach((l, i) => { const r = this.streams.run(l.k, l.a), past = wrapAngle(l.a - this.streams.near(l.k, p).a); l.a += r.da * FLOW * 1.05 * dt; if (Math.abs(past) > 0.6) { l.a -= Math.sign(past) * 1.18; return; } const c = this.streams.at(l.k, l.a), f = Math.hypot(r.x, r.z) || 1; this.flow.set(i, { x: c.x + (r.z / f) * l.u * 8, y: c.y + l.v * 6, z: c.z - (r.x / f) * l.u * 8 }, s === 0 && this.laid < 0 ? l.l * smooth(0.6, 0.45, Math.abs(past)) : 0, Math.atan2(r.x, r.z), Math.asin(clamp(r.y, -1, 1)), 0, 0); });
  }
  private advice(): string {
    const { life: l, shot } = this, F = key('F', this.buttons.action), E = key('E', this.buttons.dig); if (!l.alive || l.adult || this.rusher.state === 'aim') return ''; if (this.rusher.state === 'come' && !this.feast) return this.safe > 0 ? 'Keep still.' : `Hold ${E}, and let go of everything else.`;
    if (l.stage === 0) { if (l.eaten > 6) return ''; if (this.clock < 7) return `The current carries you. ${touch ? 'Push the stick' : 'Hold <b>W</b>'} and look where you want to go.`; return this.here.share < 0.3 ? 'You have left the current. The streaks show where it runs, and food drifts in it.' : 'Steer into the glowing specks.'; }
    if (shot.busy) return ''; if (l.stage === PASS && (this.wilds > 0 || this.pass.strong < TIRED)) return ''; if (this.mark && l.food < 4) return `In reach! ${F} shoots.`; if (l.stage === 1 && l.food < 2) return 'Swim up gently behind a conodont. It darts, then pauses.'; if (l.stage === 2 && l.food < 2) return this.swarm.strays.length ? 'One swims alone. Get close, and shoot.' : 'Wait at the edge of the swarm, not in it.'; if (l.stage === PASS && l.food < 2) return this.pass.run < 0 ? 'They come from behind you. Get ready.' : 'Swim along with them.'; return '';
  }
  private show(dt: number, playing: boolean): void {
    const { life, shot, pass } = this, last = life.stage === PASS, state = shot.state === 'reel' ? 'Reeling in' : shot.state === 'limp' ? 'Mouthpart hangs out' : this.safe > 0 ? 'Folded and still' : last ? (this.wilds > 0 ? 'They swerve!' : 'The swarm is passing') : life.stage === 0 && this.here.share > 0.4 ? 'In a current' : 'In open water';
    this.bars(dt, playing, clamp(life.food / life.now.food), this.breath.left < 0.98 ? null : last ? { label: 'Mouthpart', level: pass.strong } : null, state, this.safe > 0, shot.state === 'limp' || (last && this.wilds > 0), this.advice());
  }
}
const TIRED = 0.15;
