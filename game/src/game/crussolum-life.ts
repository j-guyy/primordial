import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { dice } from '../creature/rhynie-walk.ts';
import { rhynie } from '../creature/rhynie.ts';
import { LEGACIES } from '../data/legacies.ts';
import { note } from '../ui/guide.ts';
import { $ } from '../ui/hud.ts';
import type { Body } from '../world/apart.ts';
import type { V3 } from '../world/footing.ts';
import type { ThicketCompany } from '../world/rhynie.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import type { Mark } from './legacy.ts';
import { Life, type Saved } from './life.ts';
import { CRUSSOLUM_STAGES, LongRun } from './long-run.ts';
import { Trace } from './ring.ts';
import { THICKET } from './thicket.ts';

const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>', ME = '<i>Crussolum</i>', TALE = LEGACIES.crussolum, GOLD = 0xffd27a, RED = 0xff4a2a, BLUE = 0x8fd0ff, PALE = 0xffffff;

/** Loose bits of dead plants that lie over its back while it hides. */
const COUNT = 340; function flakes(): THREE.InstancedMesh { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.1, 0.16), new THREE.MeshStandardNodeMaterial({ roughness: 0.95 }), COUNT), c = new THREE.Color(); m.frustumCulled = false; m.receiveShadow = true; m.visible = false; for (let i = 0; i < COUNT; i++) m.setColorAt(i, c.setHSL(0.05 + 0.025 * dice(i * 3), 0.5, 0.035 + 0.09 * dice(i * 7 + 1))); return m; }

/**
 * One life as Crussolum, the hunter that runs. The smallest catches springtails where they land, the half grown one cuts off relatives of spiders from their stems,
 * the nearly grown one shakes harvestmen down and fights another of its kind, and the grown one runs down the giant. It dries out in the open, and the litter is its shelter.
 */
export class CrussolumLife extends Chapter<ThicketCompany> {
  readonly id = 'crussolum'; readonly buttons = { swim: 'Strike', dig: 'Hide', action: '', dash: 'Run' }; readonly keys = 'Space strike, Shift run, E hide';
  readonly life: Life; readonly player = { position: new THREE.Vector3(), yaw: 0, altitude: 0 }; override readonly roam = { near: 10, far: 90, edge: THICKET }; readonly rules: LongRun;
  private kind; private art; private rings = Array.from({ length: 5 }, () => new Trace()); private focus = new THREE.Vector3(); private struck = false; private steps = 0; private stride = 0; private caught = 0; /** Meals at this size, for the hints. */ private meals = 0; /** Seconds until the last chapter begins. */ private pause = 4; /** How deep it lies in the litter, and the litter that lies on it. */ private sunk = 0; private cover = flakes(); /** The nearest litter and wet ground, looked for now and then. */ private near: { litter: Spot | null; wet: Spot | null; t: number } = { litter: null, wet: null, t: 0 };
  /** Lying at the water's edge at the end, and what was before. */ private laid: { part: number; p: V3; up: V3; ahead: V3; level: number; from: V3; to: V3; way: V3 } | null = null;
  constructor(sea: Sea<ThicketCompany>, saved: Partial<Saved> | null) {
    super(sea); this.life = new Life(saved, CRUSSOLUM_STAGES); const C = sea.community, all = C.footing.stems.list; this.rules = new LongRun(C.footing, this.life, (s) => C.hollow(all.indexOf(s as typeof all[number]))); this.kind = rhynie('crussolum', 1, sea.texture <= 512 ? 0.8 : 1.5); this.kind.troupe.room = 0.1; this.art = this.kind.animal(); this.rules.lens = () => this.lens; this.root.add(this.kind.troupe.mesh, this.cover, ...this.rings.map((r) => r.mesh)); this.begin(true);
  }
  get view() { return { position: this.focus, yaw: this.rules.yaw, scale: this.life.length / 8, steps: this.steps, weight: 0.2, digging: 0, swimming: 0, foot: 0.08 }; }
  get dangers() { return []; } *outlines(): Generator<Body> { /* the rules keep everybody apart */ }

  begin(first = false): void {
    const { rules: R, sea, player: p, life } = this; life.restart(); R.calm = sea.calm; R.begin(first ? 0 : p.position.x, first ? 0 : p.position.z, 2.6); sea.community.rules = R; sea.controls.solid = R.solid; sea.controls.leash = 2.6; sea.community.gather(); const q = R.body.p; p.position.set(...q); this.focus.set(...q); sea.terrain.follow(q[0], q[2]); const a = this.art; a.length = life.length; a.place([...q], [...R.body.ahead], [...R.body.up]); a.tuck = a.crouch = a.feed = 0; this.sunk = 0; sea.controls.reset(R.yaw); sea.controls.pitch = 0.42; this.closeCard(); this.meals = 0; this.pause = 4; this.laid = null; this.near.t = 0; const food = R.wants(); if (food) { this.face(food); R.body.place(q[0], q[2], this.player.yaw, life.length * 0.1); sea.controls.pitch = 0.42; } this.after(() => this.brief(), 0.8);
  }
  private brief(): void { const { life, rules: R, sea: { hud } } = this; if (!life.alive || this.laid) return; if (R.chase) { hud.tip('It got away from you. Find its trail again.', 4); return; }
    if (life.stage === 0) hud.tip('You are 10 mm long, and fast. Springtails leap away from you, but for a moment after they land they cannot leap again.', 8); if (life.stage === 1) hud.tip('Small cousins of spiders hunt between the stems. They feel you run, and make for the nearest stem, where you cannot follow.', 8); if (life.stage === 2) hud.tip('Harvestmen hang on the stems above you, out of reach. Shake a stem at its foot, and the harvestman drops.', 8); }
  override forage(): Spot | null { const R = this.rules, l = this.life; if (l.adult || l.ready || R.hidden) return null; const f = R.wants(); if (!f) return null; this.goal = f.label; return f; }
  /** The arrow stays on until the food of a new size has been caught twice. */ override newFood(): Spot | null { return this.meals < 2 && this.rules.water > 0.3 ? this.forage() : null; }
  override get errand(): Mark | null { const R = this.rules, l = this.life; if (!l.alive || this.laid || R.hidden) return null; if (l.ready) return this.near.litter && { ...this.near.litter, label: 'Litter' }; if (R.chase && !l.legacy) return R.chase.guide(R); return null; }

  update(dt: number): void {
    if (this.laid) { this.lull(dt); return; }
    const { rules: R, sea, player: p, life } = this, { controls } = sea, playing = controls.enabled && !document.body.classList.contains('card'), i = controls.read(), b = R.body; R.calm = sea.calm; sea.community.rules = R; sea.controls.solid = R.solid; sea.controls.leash = 2.6; /* The lens rises over the great trunk, which could swallow it. */ controls.over = (x, z) => R.footing.ground.height(x, z); const press = controls.holding('Space', 'swim'), leap = press && !this.struck; this.struck = press;
    R.playRun(dt, playing ? { x: i.x, z: i.z, run: controls.dash, leap, hide: i.dig } : { x: 0, z: 0, run: false, leap: false, hide: false }, playing);
    p.position.set(...b.p); p.yaw = R.yaw; p.altitude = 0; const L = life.length, e = 1 - Math.exp(-16 * dt), lead = R.at(0.16); this.focus.x += (lead.x - this.focus.x) * e; this.focus.y += (b.p[1] + L * 0.06 - this.focus.y) * (1 - Math.exp(-8 * dt)); this.focus.z += (lead.z - this.focus.z) * e;
    if ((this.near.t -= dt) < 0) { this.near.t = 0.5; this.near.litter = life.ready && life.alive ? this.spot(R.seek((x, z) => R.litter(x, z))) : null; this.near.wet = R.water < 0.5 ? this.spot(R.seek((x, z) => R.moist(x, z))) : null; }
    for (const n of R.news.splice(0)) this.tell(n); this.stride += R.speed * dt; if (this.stride > L * 0.35) { this.stride = 0; this.steps += 0.5; sea.sound.step(R.loud === 2 ? 0.26 : 0.1, 2.9); }
    const h = R.foe; this.compass(Math.atan2(h.x - b.p[0], h.z - b.p[2]), playing && life.alive ? R.threat : 0); this.haven = life.alive && playing ? this.way() : null; this.last(dt, playing); this.draw(dt); this.show(dt, playing);
  }
  private spot(q: { x: number; z: number } | null): Spot | null { return q && { x: q.x, y: this.rules.floor(q.x, q.z), z: q.z }; }
  /** Out of the way of a strike, or to water. */
  private way(): { way: number; label: string; plain?: boolean } | null {
    const R = this.rules, p = R.body.p, S = R.strike; if (S && S.left > 0) { const own = R.raiding === 'rear', f = own ? R.hunter : S, to = Math.atan2(p[0] - f.x, p[2] - f.z); if (own) { const off = wrapAngle(Math.atan2(p[0] - f.x, p[2] - f.z) - Math.atan2(S.x - f.x, S.z - f.z)); return { way: to + (off < 0 ? -1.35 : 1.35), label: `${this.where(f)}. Step aside!`, plain: true }; } return R.near(S.x, S.z) < S.wide + 3 ? { way: to, label: `${this.where(f)}. Get away!`, plain: true } : null; }
    const w = this.near.wet; return w && R.water < 0.3 && !R.drinks && !R.hidden ? { way: Math.atan2(w.x - p[0], w.z - p[2]), label: 'Wet ground' } : null;
  }
  /** The last chapter begins by itself, once the player has seen how large it is now. */
  private last(dt: number, playing: boolean): void {
    const { life, sea, rules: R } = this, C = R.chase, reading = document.body.classList.contains('card'); if (!life.adult || life.legacy) { if (!life.adult || !C) { life.goal = 1; life.task = 'Fully grown'; } return; } life.goal = C?.progress ?? 0; life.task = C?.task ?? 'Fully grown'; if (C || !playing || !life.alive || reading || (this.pause -= dt) > 0) return;
    if (this.once('grown')) { this.pause = 1.5; this.card('Fully grown', `<p>You are 35 mm long, the largest hunter on the ground that is known from Rhynie. That size was worked out from pieces.</p><p>${TALE.about}</p>${GUESS}`, TALE.button); return; } R.hunt(); sea.sound.cue('find'); sea.hud.toast(`<b>Your last chapter</b> ${TALE.title}`, 5);
  }
  private saved(): void { this.grown(`<p><b>${TALE.title}</b></p>${TALE.done}<ul>${TALE.proof.map(note).join('')}</ul>`, 'Stay a while'); }

  /** The end: it creeps under a fallen stem or into the litter at the water's edge, and the water rises over it. Below 0 all of that is undone. */
  override lie(part: number): void {
    const { rules: R, life } = this, b = R.body, L = life.length; if (part < 0) { const o = this.laid; this.laid = null; if (!o) return; b.p = [...o.p]; b.up = [...o.up]; b.ahead = [...o.ahead]; R.level = o.level; R.water = 1; life.grace = 8; this.art.tuck = this.art.crouch = 0; this.art.place([...b.p], [...b.ahead], [...b.up]); this.sea.controls.reset(R.yaw); return; }
    if (!this.laid) {
      const q = this.edge(), way: V3 = [Math.sin(q.yaw), 0, Math.cos(q.yaw)], from: V3 = [q.x - way[0] * L * 1.25, 0, q.z - way[2] * L * 1.25]; from[1] = R.floor(from[0], from[2]) + L * 0.1; this.laid = { part: 0, p: [...b.p], up: [...b.up], ahead: [...b.ahead], level: R.level, from, to: [q.x, R.footing.ground.height(q.x, q.z), q.z], way };
      b.place(from[0], from[2], q.yaw, L * 0.1); this.player.position.set(...from); this.focus.set(...from); this.sea.terrain.follow(from[0], from[2]); this.art.place([...from], [...way], [0, 1, 0]); this.art.length = L; this.sea.controls.reset(q.yaw + 0.9); this.sea.controls.pitch = 0.3; for (const r of this.rings) r.hide();
    } this.laid.part = part;
  }
  /** A place to lie at the water's edge: a little above it, flat, with a way in, and if there is one, beside a fallen stem and along it. */
  private edge(): { x: number; z: number; yaw: number } {
    const R = this.rules, p = R.body.p, L = this.life.length; let best = { x: p[0], z: p[2], yaw: R.yaw }, score = 1e9; for (let d = 0; d < 420; d += 14) for (let k = 0, n = Math.max(1, Math.round(d / 12)); k < n; k++) {
      const a = (k / n) * 6.283, x = p[0] + Math.cos(a) * d, z = p[2] + Math.sin(a) * d; if (Math.hypot(x, z) > THICKET - 60) continue; const y = R.footing.ground.height(x, z), high = y - R.lowest; if (high < 1 || high > 7) continue; const log = R.footing.stems.near([x, y + 2, z], 16, (s) => !!s.lies && s.kind !== 'prototaxites'), yaw = log ? Math.atan2(log.way[0], log.way[2]) : a;
      let clear = true; for (let t = -1.8; t <= 0.5 && clear; t += 0.2) { const u = x + Math.sin(yaw) * L * t, v = z + Math.cos(yaw) * L * t; if (!R.room(u, v, L * 0.07) || R.footing.ground.height(u, v) < R.lowest + 0.3) clear = false; } if (!clear) continue; const v = d * 0.2 + high * 3 + (log ? 0 : 60) + (R.litter(x, z) ? 0 : 25); if (v < score) { score = v; best = { x, z, yaw }; } } return best;
  }
  private lull(dt: number): void {
    const o = this.laid!, { rules: R, art: a, life } = this, b = R.body, k = smooth(0.02, 0.42, o.part), L = life.length, down = smooth(0.3, 0.55, o.part), x = lerp(o.from[0], o.to[0], k), z = lerp(o.from[2], o.to[2], k), H = (t: number) => R.footing.ground.height(x + o.way[0] * L * t, z + o.way[2] * L * t), y1 = H(0.34), y0 = H(-0.34), rise = Math.atan2(y1 - y0, L * 0.68), c = Math.cos(rise); b.stem = null; b.p = [x, (y0 + y1) / 2 + L * (0.1 - 0.035 * down), z]; b.ahead = [o.way[0] * c, Math.sin(rise), o.way[2] * c]; b.up = [-o.way[0] * Math.sin(rise), c, -o.way[2] * Math.sin(rise)];
    this.player.position.set(...b.p); for (const [i, q] of (['x', 'y', 'z'] as const).entries()) this.focus[q] = damp(this.focus[q], b.p[i], 6, dt); R.level = lerp(o.level, Math.max(o.level, o.to[1] + L * 0.28), smooth(0.55, 0.97, o.part)); a.length = L; a.youth = 0; [a.x, a.y, a.z] = b.p; a.ahead = b.ahead; a.up = b.up; a.reach = a.grip = a.feed = 0; this.litter(down); a.search = 0.7 * (1 - down); a.crouch = down; a.tuck = 0.35 * down; a.update(dt, (p) => [p[0], R.footing.ground.height(p[0], p[2]), p[2]]); this.kind.troupe.show(0, a.pose, life.soft); this.sea.hud.flag('energy', 'show', false);
  }

  private tell(n: string): void {
    const { life, sea, rules: R } = this, { hud, sound, journal, community: C } = sea, say = (id: string, text: string, t = 5) => { if (this.once(id)) hud.tip(text, t); }, size = life.stage;
    if (n === 'lunge') sound.step(0.6, 1.5); if (n === 'missed' && life.alive) { const f = R.front; C.ring([f.x, R.floor(f.x, f.z) + 0.1, f.z], 5, 0.4); if (size < 3) say('missed' + size, ['Too early. Run to where it lands, and strike when the ring turns gold.', 'Missed. Do not run after it: run to the stem that it is heading for.', 'Missed. It is faster than it looks. Strike again when the ring is gold.'][size], 5); }
    if (n === 'caught') { sound.cue('crack'); this.caught++; this.meals++; const id = (['rhyniella', 'palaeocharinus', 'eophalangium', 'giant'] as const)[size]; journal.learn(id, 1); if (this.meals > 2) journal.learn(id, 2); if (this.meals > 4) journal.learn(id, 3); journal.learn(this.id, this.caught > 2 ? 2 : 1); if (this.caught === 1) hud.tip('The ends of your legs wind round it like a lasso. Slow down to eat, or run on and catch more: you can hold three.', 7); }
    if (n === 'eaten') { sound.cue('eat'); this.onSave(); } if (n === 'hidden') { sound.step(0.5, 1.2); if (!life.ready) say('hidden', 'Under the litter nobody feels you. Lie still, and strike when something comes close.', 5); } if (n === 'bare') hud.tip('There is nothing to hide under here. Find dark, loose litter.', 3);
    if (n === 'ready') { sound.cue('find'); hud.tip(`Your skin is too tight. Creep under damp litter and hold ${key('E', this.buttons.dig)} until you are out of it.`, 9); }
    if (n === 'grown') { sound.cue('split'); hud.toast(`<b>${life.now.name}</b> You are ${life.now.length} mm long.`, 5); this.meals = 0; this.pause = 9; if (life.adult) journal.learn(this.id, 3); this.onSave(); this.after(() => this.brief(), 3); }
    if (n === 'dry') { sound.cue('danger'); hud.tip('You are drying out. Your skin does not hold water well. Get to dark, wet ground!', 5); }
    if (n === 'dried') this.end('You dried out', `<p>You ran in the open for too long, and did not get to water.</p><p>Living house centipedes need damp places. It is likely that ${ME} did as well, but no fossil shows it.</p>`);
    if (n === 'bolts') { journal.learn('palaeocharinus', 1); say('bolts', 'It has felt you, and runs for a stem. <b>Get there first!</b> The white ring is that stem.', 5); } if (n === 'climbed') say('climbed', 'It is up its stem, and you cannot climb. Go away, and it comes down again. Or look for another one.', 5);
    if (n === 'shook') { sound.thud(0.2, 0, 150); const r = R.reach; if (r) C.ring([r.x, r.y + 0.2, r.z], 9, 0.6); say('shook', 'It is coming down. Strike just as it lands!', 4); } if (n === 'leg') { sound.cue('crack'); say('leg', 'It left a leg in your grip and ran on, as harvestmen do today. It is slower now.', 5); }
    this.fights(n, say);
  }
  /** What the giant and its own kind do. */
  private fights(n: string, say: (id: string, text: string, t?: number) => void): void {
    const { life, sea } = this, { hud, sound, journal } = sea, tries = Math.min(2, life.deaths);
    if (n === 'rears') { sound.cue('danger'); journal.learn('giant', 1); say('rears' + tries, 'Something huge was lying in wait. It is about to spring. Get out of the <b>red ring</b>!', 4); } if (n === 'springs') sound.step(1.3, 0.7); if (n === 'dodged') { journal.learn('giant', 2); say('dodged', 'It missed. It cannot keep up with you: <b>run!</b>', 4); } if (n === 'giantleft') { journal.learn('giant', 2); say('giantleft', 'It has given up on you, and goes to lie in wait elsewhere.', 4); }
    if (n === 'rival') { sound.cue('danger'); say('rival', `Another ${ME} is coming. It wants this ground for itself.`, 4); } if (n === 'rivalrears') { sound.cue('danger'); hud.tip('It rears up, and will charge straight ahead. <b>Step aside!</b>', 2.4); } if (n === 'spent') { sound.step(1, 0.8); hud.tip('It charged past you. Strike it now, before it has turned!', 3); } if (n === 'drove') { sound.cue('eat'); hud.tip('You bit it, and it runs. This ground is yours.', 4); } if (n === 'rivalleft') say('rivalleft', 'It has had enough, and leaves.', 3);
    if (n === 'hurtgiant' || n === 'hurtrival') { this.hit(); sound.cue('crack'); hud.tip('You shed a leg, and got away. A second bite before you have rested would be the end.', 5); }
    if (n === 'deadgiant') this.end('Caught by the giant', `<p>${life.adult ? 'You came at it from the front, while it stood at bay.' : 'It lay in wait between the stems, and you ran right up to it.'}</p><p>A few slices of rock show trigonotarbids up to 14 mm long or more. Nobody has seen all of one, and how they hunted is not known.</p>`);
    if (n === 'deadrival') this.end('Killed by your own kind', `<p>It charged, and you were in its way.</p><p>Many centipedes today attack others of their kind. That ${ME} did is not shown by any fossil.</p>`);
    if (n in TALE.news) { if (n === 'grip') { const g = this.rules.chase!.grips; if (g === 1) hud.tip(TALE.news.grip, 4); else if (g < 5) hud.tip('You have it again! Get away from its fangs.', 2); } else if (n === 'slipped' || n === 'again') say(n, TALE.news[n], 5); else if (n === 'whirled') say(n, TALE.news[n], 3.5); else hud.tip(TALE.news[n], 4); } if (n === 'bolt' || n === 'again') sound.cue('find'); if (n === 'grip') { sound.cue('crack'); journal.learn('giant', 2); } if (n === 'slipped') sound.step(0.9, 0.9);
    if (n === 'won') { sound.cue('eat'); journal.learn('giant', 3); life.legacy = 1; this.onSave(); this.after(() => { if (life.alive && !this.laid) this.saved(); }, 3.2); }
  }
  private end(title: string, html: string): void { this.hit(); this.sea.sound.cue('crack'); this.onSave(); this.after(() => { if (!this.life.alive) this.card(title, html + GUESS, 'Start again from this size'); }, 1.8); }

  private draw(dt: number): void {
    const { rules: R, life, sea, art: a } = this, b = R.body, T = { height: (x: number, z: number) => R.floor(x, z) }, L = life.length, on = R.lunge > 0, eats = R.held.length > 0 && R.speed < 30, won = R.chase?.part === 'done', dead = !life.alive; this.sunk = damp(this.sunk, R.hidden ? 1 : 0, 7, dt); a.length = L; a.youth = clamp((35 - L) / 27); [a.x, a.y, a.z] = [b.p[0], b.p[1] - this.sunk * L * 0.09, b.p[2]]; a.ahead = b.ahead; a.up = b.up;
    a.reach = on || R.raiding === 'spent' && !!R.reach ? 1 : 0; a.grip = on && R.lunge < 0.13 || R.held.length > 0 ? 1 : 0; a.feed = eats || won ? 1 : 0; a.search = R.speed < 6 && !dead ? 0.8 : 0.15; a.crouch = R.hidden ? 1 : R.reach ? 0.3 : 0; a.tuck = dead ? 1 : R.hidden ? 0.3 : 0; this.litter(this.sunk); a.update(dt, (p) => this.foot(p)); this.kind.troupe.show(0, a.pose, life.soft);
    Trace.body.middle.set(...b.p); Trace.body.eye.copy(this.eye); Trace.body.r = L * 0.24; const [hit, aim, goal, red, far] = this.rings, r = R.reach, S = R.strike, pulse = Math.sin(R.clock * 4), able = life.alive && sea.controls.enabled; for (const q of this.rings) q.hide(); if (!able) return;
    // While something is about to strike, the red ring is the only one.
    if (S) { red.lay(T, S.x, S.z, S.wide + (R.raiding === 'rear' || R.raiding === 'charge' ? 0 : S.left * 4), 0.6, RED, 0.7 + 0.3 * (1 - S.left), 0.8); return; }
    if (r) { const w = r.shake ? 4 : r.on && r.on === R.giant.it ? 8 : life.stage === 0 ? 1.9 : life.stage === 1 ? 3.1 : 4.4; hit.lay(T, r.x, r.z, w + 0.15 * pulse, 0.25, GOLD, 0.95, 0.86); } else if (!R.hidden && !life.ready && !life.adult) { const f = R.at(0.44 + R.span / L); aim.lay(T, f.x, f.z, L * 0.07 + 0.4, 0.2, PALE, R.rest > 0 ? 0.1 : 0.28, 0.86); }
    // The stem that somebody runs for, the hole that the giant makes for, litter to hide in, or water to drink.
    const hole = R.chase?.hole, run = life.stage === 1 && !life.ready ? this.runs() : null, lie = life.ready && !R.hidden ? this.near.litter : null, wet = R.water < 0.3 && !R.drinks ? this.near.wet : null; if (run) goal.lay(T, run.x, run.z, 4.5 + 0.3 * pulse, 0.25, PALE, 0.7, 0.88); else if (hole) goal.lay(T, hole.x, hole.z, 8 + 0.5 * pulse, 0.3, PALE, 0.8, 0.86); else if (lie) goal.lay(T, lie.x, lie.z, L * 0.5 + 0.5 * pulse, 0.25, GOLD, 0.7); if (wet) far.lay(T, wet.x, wet.z, 7 + 0.5 * pulse, 0.25, BLUE, 0.8);
  }
  /** Covers its back with litter, 0 to 1. */
  private litter(k: number): void {
    this.cover.visible = k > 0.02; if (!this.cover.visible) return; const R = this.rules, L = this.life.length, M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), [sx, , sz] = [R.body.ahead[2], 0, -R.body.ahead[0]];
    for (let i = 0; i < COUNT; i++) { const along = (dice(i * 11) - 0.5) * 1.15, side = (dice(i * 5 + 2) + dice(i * 13 + 4) - 1) * 0.4, o = R.at(along), x = o.x + sx * side * L, z = o.z + sz * side * L, hump = 0.11 * Math.max(0, 1 - (side / 0.36) ** 4) * Math.max(0, 1 - (along / 0.58) ** 4), size = L * (0.07 + 0.11 * dice(i * 17)) * smooth(0, 0.6, k); e.set((dice(i * 19) - 0.5) * 0.7, dice(i * 23) * 6.28, (dice(i * 29) - 0.5) * 0.5); this.cover.setMatrixAt(i, M.compose(new THREE.Vector3(x, R.steps.ground.height(x, z) + L * (hump + 0.012 * dice(i * 31)) * k, z), q.setFromEuler(e), new THREE.Vector3(size, size * 0.5, size * 0.8))); } this.cover.instanceMatrix.needsUpdate = true;
  }
  override leave(): void { super.leave(); this.sea.controls.over = this.sea.controls.solid = null; this.sea.controls.leash = Infinity; }
  /** Where a foot comes down: on the ground, and beside a stem instead of inside it. */
  private foot(p: V3): V3 { const R = this.rules, H = R.steps.ground, n = R.steps.stems.near([p[0], H.height(p[0], p[2]) + 1, p[2]], 0.3, (s) => !s.lies); let [x, , z] = p; if (n && n.gap < 0.3) { const dx = x - n.middle[0], dz = z - n.middle[2], d = Math.hypot(dx, dz) || 1; x += (dx / d) * (0.3 - n.gap); z += (dz / d) * (0.3 - n.gap); } return [x, H.height(x, z), z]; }
  /** The stem that the nearest one runs for now. */
  private runs(): { x: number; z: number } | null { const R = this.rules, f = R.front; let best = null, d = 75; for (const k of R.kin.list) { const g = R.goalOf(k), q = Math.hypot(k.x - f.x, k.z - f.z); if (g && q < d) { d = q; best = g; } } return best; }

  private advice(): string {
    const { life: l, rules: R, sea } = this; if (!l.alive || sea.hud.danger > 0.8 || R.strike) return ''; const now = `${touch ? 'Tap' : 'Press'} ${key('Space', this.buttons.swim)}`, run = `Hold ${key('Shift', this.buttons.dash)} to run`; if (R.hidden && l.ready) return 'Stay under here. Your old skin is splitting.'; if (l.ready) { const p = R.body.p; return R.litter(p[0], p[2]) ? `Hold ${key('E', this.buttons.dig)} to creep under the litter.` : 'Find damp litter to hide under.'; }
    if (R.water < 0.3) return R.drinks ? 'Drinking. Stay until you are full.' : 'Get to the blue ring and drink.'; if (R.chase && !l.legacy) return R.chase.part === 'go' ? `Creep up on the giant before you run.` : R.chase.bay > 0 ? 'It stands at bay. Stay out of the red ring!' : R.reach ? `Now! ${now} to grip it.` : R.chase.grips < 2 && R.chase.hole ? `${run}. Cut it off from the white ring: that is its hole.` : ''; if (l.adult || this.meals >= 3) return '';
    if (R.reach?.shake) return `${now} to shake the stem.`; if (R.reach) return `Now! ${now} to strike.`; if (R.held.length) return 'Slow down to eat.'; if (l.stage === 0) return `${run} at a springtail. Strike it where it lands.`; if (l.stage === 1) return this.runs() ? 'Run to the white ring, and cut it off.' : 'Creep close to one before it feels you. Walking is quieter than running.'; return R.reapers.list.some((h) => h.mood === 'run') ? 'It is down. After it!' : 'Follow the arrow to the foot of its stem.';
  }
  private show(dt: number, playing: boolean): void {
    const { life, rules: R, sea: { hud } } = this; hud.text('stage', `${life.now.name}, ${life.length.toFixed(0)} mm`); hud.bar('growth', life.adult ? life.goal : clamp(life.food / life.now.food)); hud.flag('growbar', 'ready', life.ready); const label = $('energy').firstChild!; if (label.nodeValue !== 'Water') label.nodeValue = 'Water'; hud.flag('energy', 'show', playing); hud.bar('fuel', R.water); hud.flag('energy', 'low', R.water < 0.3); hud.flag('moult', 'show', false); hud.flag('effort', 'show', false); hud.flag('state', 'bad', life.wound > 0 || R.water < 0.15); hud.flag('state', 'good', R.hidden || R.drinks);
    hud.text('state', R.water < 0.02 ? 'Drying out!' : life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : life.moulting > 0 ? 'Shedding your skin' : R.hidden ? 'Hidden' : R.drinks ? 'Drinking' : life.adult ? life.task : R.held.length ? `Holding ${R.held.length} of 3` : `${['Springtails', 'Spiders’ cousins', 'Harvestmen'][life.stage]}: ${Math.floor(life.food)} of ${life.now.food}`); if (!playing) return; hud.tip(this.advice()); hud.update(dt);
  }
}
