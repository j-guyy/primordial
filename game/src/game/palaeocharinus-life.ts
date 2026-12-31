import * as THREE from 'three/webgpu';
import { clamp, damp } from '../core/noise.ts';
import { rhynie } from '../creature/rhynie.ts';
import { $ } from '../ui/hud.ts';
import type { Body } from '../world/apart.ts';
import type { V3 } from '../world/footing.ts';
import type { ThicketCompany } from '../world/rhynie.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import type { Mark } from './legacy.ts';
import { wrapAngle } from '../core/noise.ts';
import { Life, type Saved } from './life.ts';
import { Ring } from './ring.ts';
import { PALAEOCHARINUS_STAGES, SAFE, SCALD, Thicket, THICKET } from './thicket.ts';

const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>', CENTIPEDE = '<i>Crussolum</i>', ME = '<i>Palaeocharinus</i>';

/** One life as Palaeocharinus, from half grown on: a stem is its web, and it drops on whatever walks below. */
export class PalaeocharinusLife extends Chapter<ThicketCompany> {
  readonly id = 'palaeocharinus'; readonly buttons = { swim: 'Leap', dig: 'Hide', action: '', dash: 'Run' }; readonly keys = 'Space leap, Shift run, E hide';
  readonly life: Life; readonly player = { position: new THREE.Vector3(), yaw: 0, altitude: 0 }; override readonly roam = { near: 10, far: 90, edge: THICKET }; readonly rules: Thicket;
  private kind; private art; private rings = [new Ring(), new Ring()]; private focus = new THREE.Vector3(); private still = 0; private leapt = false; private steps = 0; private stride = 0; private caught = 0; private climbed = 0; private grownFor = 0;
  constructor(sea: Sea<ThicketCompany>, saved: Partial<Saved> | null) {
    super(sea); this.life = new Life(saved, PALAEOCHARINUS_STAGES); const C = sea.community, all = C.footing.stems.list; this.rules = new Thicket(C.footing, this.life, (s) => C.hollow(all.indexOf(s as typeof all[number]))); this.kind = rhynie('palaeocharinus', 1, sea.texture <= 512 ? 0.8 : 1.5); this.kind.troupe.room = 0.1; this.art = this.kind.animal(); for (const r of this.rings) (r.mesh.material as THREE.Material).depthTest = false; this.root.add(this.kind.troupe.mesh, ...this.rings.map((r) => r.mesh)); this.begin(true);
  }
  get view() { const b = this.rules.body, yaw = b.stem === null ? b.yaw : this.sea.controls.yaw + Math.PI; return { position: this.focus, yaw, scale: this.life.length / 5.6, steps: this.steps, weight: 0.12, digging: 0, swimming: 0, foot: 0.05 }; }
  get dangers() { return []; } *outlines(): Generator<Body> { /* the rules keep everybody apart */ }

  begin(first = false): void {
    const { rules: R, sea, player: p, life } = this; life.restart(); R.calm = sea.calm; R.begin(first ? 0 : p.position.x, first ? 0 : p.position.z, 2.6); sea.community.rules = R; sea.community.gather(); const q = R.body.p; p.position.set(...q); this.focus.set(...q); sea.terrain.follow(q[0], q[2]); this.art.length = life.length; this.art.place([...q], [...R.body.ahead], [...R.body.up]); sea.controls.reset(R.body.yaw); sea.controls.pitch = 0.3; this.closeCard(); this.grownFor = 0; const food = this.stemNearFood(); if (food) this.face(food); this.after(() => this.brief(), 0.8);
  }
  private stemNearFood(): Spot | null { const s = this.rules.perch(); return s ? { x: s.x, y: 0, z: s.z } : null; }
  private brief(): void { const { life, sea: { hud } } = this; if (life.alive && !life.adult) hud.tip(`On the ground everybody feels your steps. A stem is your web: hold on to one, and you feel theirs.`, 7); }
  /** From the ground it points to a stem above a springtail, and from a stem to the springtail. */
  override forage(): Spot | null { if (this.life.adult || this.life.ready) return null; const R = this.rules, t = R.food(); if (!t || R.aim?.on || R.catch || R.body.loose || R.flood.phase === 'rise' || R.flood.phase === 'stand') return null; if (R.stem === null) { this.goal = 'A stem above food'; const s = R.perch(); if (s) return { x: s.x, y: this.player.position.y, z: s.z }; } this.goal = 'Food'; return { x: t.x, y: t.y, z: t.z }; }
  override get errand(): Mark | null { if (!this.life.ready || !this.life.alive) return null; const s = this.rules.shelter(); return s ? { x: s[0], y: s[1], z: s[2], label: 'Empty stem' } : null; }

  update(dt: number): void {
    const { rules: R, sea, player: p, life } = this, { controls } = sea, playing = controls.enabled && !document.body.classList.contains('card'), i = controls.read(), b = R.body; R.calm = sea.calm; const jump = controls.holding('Space', 'swim'), leap = jump && !this.leapt; this.leapt = jump;
    const s = Math.sin(controls.yaw), c = Math.cos(controls.yaw), facing = b.up[0] * s + b.up[2] * c >= -0.15 ? 1 : -1, up = -(i.x * s + i.z * c), side = i.x * c - i.z * s, look = this.sight();
    // Left to itself on a stem, it creeps round to the side that one looks past, so that neither it nor the stem is in the way of a drop.
    let round = side * facing; this.still = Math.hypot(i.x, i.z) > 0.1 || jump ? 0 : this.still + dt; if (b.stem !== null && this.still > 0.3) { const out = Math.atan2(b.up[0], b.up[2]), ahead = controls.yaw + Math.PI, off = wrapAngle(out - ahead), want = (off < 0 ? -1 : 1) * 1.25; round = clamp(wrapAngle(want - off) * 2.2, -0.8, 0.8); if (Math.abs(round) < 0.08) round = 0; }
    R.update(dt, playing ? { x: i.x, z: i.z, up, round, run: controls.dash, leap, hide: i.dig } : { x: 0, z: 0, up: 0, round: 0, run: false, leap: false, hide: false }, look, playing);
    p.position.set(...b.p); p.yaw = b.yaw; p.altitude = R.high; const L = life.length, k = b.stem !== null && !R.catch ? 1 : 0, out = Math.hypot(b.up[0], b.up[2]) || 1, e = 1 - Math.exp(-7 * dt); for (const [axis, to] of [['x', b.p[0] + (b.up[0] / out) * L * 0.95 * k], ['y', b.p[1] + L * 0.55 * k], ['z', b.p[2] + (b.up[2] / out) * L * 0.95 * k]] as const) this.focus[axis] += (to - this.focus[axis]) * (k ? e : 1 - Math.exp(-22 * dt)); for (const n of R.news.splice(0)) this.tell(n); this.stride += b.pace * dt; if (this.stride > life.length * 0.5 && !b.loose) { this.stride = 0; this.steps += 0.5; sea.sound.step(R.loud === 2 ? 0.3 : 0.12, 2.6); }
    const h = R.hunter; this.compass(Math.atan2(h.x - b.p[0], h.z - b.p[2]), playing && life.alive ? R.threat : 0); this.haven = life.alive && R.stem === null && (R.flood.phase === 'warn' || R.flood.phase === 'rise' || R.threat > 0) ? this.toStem() : null; this.draw(dt); this.show(dt, playing); if (life.adult && life.alive && playing && (this.grownFor += dt) > 9 && this.once('over')) this.over();
  }
  /** From the animal to where the middle of the picture meets the ground. */
  private sight(): V3 { const { eye, focus: f } = this, b = this.rules.body, d = f.clone().sub(eye).normalize(); d.y += 0.035; const sink = Math.max(0.09, -d.y), y = this.rules.floor(b.p[0], b.p[2]), far = Math.max(0, eye.y - y) / sink; return [eye.x + d.x * far - b.p[0], y - b.p[1], eye.z + d.z * far - b.p[2]]; }
  private toStem(): { way: number; label: string } | null { const p = this.rules.body.p, n = this.rules.footing.stems.near(p, 60, (s) => !s.lies && s.radii[0] > 0.5 && s.points[s.points.length - 1][1] > p[1] + 25); return n && { way: Math.atan2(n.middle[0] - p[0], n.middle[2] - p[2]), label: 'Climb!' }; }

  private tell(n: string): void {
    const { life, sea, rules: R } = this, { hud, sound, journal, community: C } = sea, p = R.body.p, say = (id: string, text: string, t = 5) => { if (this.once(id)) hud.tip(text, t); };
    if (n === 'climbs') { sound.step(0.3, 2); if (++this.climbed === 1) hud.tip(`${touch ? 'Push the stick up and down' : '<b>W</b> up, <b>S</b> down'}. The rings are steps that you feel through the stem.`, 6); }
    if (n === 'leap' || n === 'hop') sound.step(0.5, 1.6); if (n === 'landed' || n === 'missed') { sound.step(0.9, 1.1); C.ring([p[0], R.floor(p[0], p[2]) + 0.1, p[2]], 9, 0.6); } if (n === 'splash') { sound.thud(0.2, 0, 150); C.ring([p[0], R.level + 0.1, p[2]], 7, 0.9); }
    if (n === 'missed') say('missed', 'Missed, and everybody near felt you land. Climb up again and wait for the ring to light up.', 5); if (n === 'felt') say('felt', 'They felt your steps and leapt away. From above they will not feel you.', 5);
    if (n === 'caught') { sound.cue('crack'); this.caught++; journal.learn('rhyniella', 1); journal.learn(this.id, this.caught > 2 ? 2 : 1); } if (n === 'eaten') { sound.cue('eat'); this.onSave(); if (life.eaten === 1) hud.tip('Caught. Your fangs fold down like a clasp knife. What it ate is our guess.', 5); }
    if (n === 'ready') { sound.cue('find'); hud.tip(`Your skin is too tight. Creep into an empty stem and hold ${key('E', this.buttons.dig)} until you are out of it.`, 9); } if (n === 'hidden') sound.step(0.4, 1.4);
    if (n === 'grown') { sound.cue('split'); hud.toast(`<b>${life.now.name}</b> You are 4 mm long.`, 5); journal.learn(this.id, 3); this.onSave(); }
    if (n === 'hunted') { sound.cue('danger'); journal.learn('crussolum', 1); say('hunted' + Math.min(2, life.deaths), `${CENTIPEDE} feels your steps. Get up a stem, higher than it can reach!`, 4); } if (n === 'rears') sound.cue('danger'); if (n === 'baulked') { sound.step(1.2, 0.7); say('baulked', 'It cannot reach you up here. It will soon go after somebody else.', 4); } if (n === 'lost') say('lost', 'You are folded up in the stem, and it has lost you.', 4); if (n === 'left') { journal.learn('crussolum', 2); say('left', 'It has given up on you.', 3); } if (n === 'feast' && Math.hypot(R.hunter.x - p[0], R.hunter.z - p[2]) < 60) { sound.cue('eat'); journal.learn('crussolum', 2); say('feast', `${CENTIPEDE} has caught a springtail. While it eats, it leaves you alone.`, 4); }
    if (n === 'hurt') { this.hit(); sound.cue('crack'); hud.tip('It caught a leg, and you tore free. A second bite before that heals would be the end.', 5); } if (n === 'dead') { this.hit(); sound.cue('crack'); this.fallen(`Caught by ${CENTIPEDE.replace(/<.*?>/g, '')}`, `<p>It felt your steps on the ground and ran you down.</p><p>${CENTIPEDE} is known only from pieces of legs and jaws. That it hunted ${ME} is not shown by any fossil.</p>`); }
    if (n === 'trembles') { sound.cue('danger'); hud.tip('The ground trembles, and steam is rising. Warm water is coming up. <b>Climb!</b>', 6); } if (n === 'rises') { sound.thud(0.5, 0, 46); } if (n === 'stands') say('stands', 'The springtails float. You do not. Wait until the water runs off.', 5); if (n === 'falls') say('falls', 'The water is running off again.', 3); if (n === 'scalds') { this.hit(); hud.tip(`The water is too warm to live in. Get out of it within ${Math.round(SCALD)} seconds!`, 2.5); }
    if (n === 'boiled') { sound.cue('crack'); this.fallen('Caught by the water', `<p>The spring rose faster than you climbed.</p><p>Hot springs ran over this ground again and again, and the silica in their water turned plants and animals to stone. How animals like ${ME} died there is not known.</p>`); }
  }
  private fallen(title: string, html: string): void { this.onSave(); this.after(() => { if (!this.life.alive) this.card(title, html + GUESS, 'Start again from this size'); }, 1.8); }
  private over(): void {
    const { life } = this; this.card('Fully grown', `<p>You are as large as the largest ${ME} of the main bed at Rhynie.</p><p>This is a first piece of the hot springs, made to try how climbing and dropping play. The first weeks of life, the hunt for harvestmen, the last chapter and the fossil ending are not built yet.</p>${GUESS}`, 'Start a new life'); $('stayon').textContent = 'Stay here'; $('stayon').hidden = false; $('stayon').onclick = () => this.closeCard(); $('again').onclick = () => { life.stage = life.food = life.eaten = 0; this.caught = this.climbed = 0; this.told.clear(); this.begin(true); this.onSave(); };
  }

  private draw(dt: number): void {
    const { rules: R, life, sea, art: a } = this, b = R.body, F = R.footing, T = { height: (x: number, z: number) => R.floor(x, z) }, L = life.length; a.length = L; a.youth = clamp((4 - L) / 3); [a.x, a.y, a.z] = b.p; a.ahead = b.ahead; a.up = b.up; const eating = !!R.catch; a.jump = b.loose && !eating ? 1 : 0; a.reach = (b.loose && b.v[1] < 0) || (eating && R.chew < 0.2) ? 1 : 0; a.grip = eating && R.chew < 0.35 ? 1 : 0; a.feed = eating && R.chew >= 0.25 ? 1 : 0; a.tuck = damp(a.tuck, R.hidden || !life.alive ? 1 : 0, 6, dt); a.crouch = b.stem !== null && R.aim?.on ? 1 : 0; a.groom = 0;
    const on = b.stem; a.update(dt, b.loose ? undefined : (p) => F.foot(p, L * 0.5, on)); this.kind.troupe.show(0, a.pose, life.soft);
    const [spot, straw] = this.rings, A = R.aim; if (A && life.alive && sea.controls.enabled) spot.lay(T, A.x, A.z, A.on ? 1.5 : 1.2, 0.12, A.on ? 0xffd27a : 0xffffff, A.on ? 0.95 : 0.34, A.on ? 0.84 : 0.9); else spot.hide(); const d = life.ready && life.alive && !R.hidden ? R.shelter() : null; if (d) straw.lay(T, d[0], d[2], 3 + 0.3 * Math.sin(R.clock * 3), 0.2, 0xffd27a, 0.7); else straw.hide();
  }
  private advice(): string {
    const { life: l, rules: R, sea } = this; if (!l.alive || sea.hud.danger > 0.8) return ''; if (R.hidden && l.ready) return 'Stay in here. Your old skin is splitting.'; if (l.ready) return R.nearDen(l.length * 1.6) && R.stem === null ? `Hold ${key('E', this.buttons.dig)} to creep into the stem.` : 'Find an empty stem.'; if (l.adult || l.eaten >= 3) return ''; if (R.stem === null) return 'Walk up against a stem to climb it.'; if (R.aim?.on) return `Now! ${touch ? 'Tap' : 'Press'} ${key('Space', this.buttons.swim)} to drop on it.`; if (R.high < 6) return 'Climb a little higher.'; return `${touch ? 'Swipe' : 'Drag'} to look down at a springtail. The ring shows where you would land.`;
  }
  private show(dt: number, playing: boolean): void {
    const { life, rules: R, sea: { hud } } = this; hud.text('stage', `${life.now.name}, ${life.length.toFixed(1).replace(/\.0$/, '')} mm`); hud.bar('growth', life.adult ? 1 : clamp(life.food / life.now.food)); hud.flag('growbar', 'ready', life.ready); const label = $('energy').firstChild!; if (label.nodeValue !== 'Heat') label.nodeValue = 'Heat'; hud.flag('energy', 'show', playing && R.heat > 0.01); hud.bar('fuel', 1 - R.heat); hud.flag('energy', 'low', R.heat > 0.3); hud.flag('moult', 'show', false); hud.flag('effort', 'show', false); hud.flag('state', 'bad', life.wound > 0 || R.heat > 0.2); hud.flag('state', 'good', R.stem !== null && R.high > SAFE);
    hud.text('state', R.heat > 0.02 ? 'Too warm!' : life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : life.moulting > 0 ? 'Shedding your skin' : R.hidden ? 'Hidden' : life.adult ? 'Fully grown' : R.stem !== null ? (R.high > SAFE ? 'Out of reach' : 'On a stem') : `Springtails: ${Math.floor(life.food)} of ${life.now.food}`); if (!playing) return; hud.tip(this.advice()); hud.update(dt);
  }
}
