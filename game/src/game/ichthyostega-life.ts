import * as THREE from 'three/webgpu';
import { clamp, damp, smooth } from '../core/noise.ts';
import { Herd } from '../creature/flesh.ts';
import { Limbed, LimbedHide } from '../creature/greenland-limbed.ts';
import { COAT } from '../periods/greenland-models.ts';
import { $ } from '../ui/hud.ts';
import type { Body } from '../world/apart.ts';
import type { PlainCompany } from '../world/greenland.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import { BEAT, brink, Flood, ICHTHYOSTEGA_STAGES, PLAIN, STREAK, TRIES, TRUE } from './flood.ts';
import type { Mark } from './legacy.ts';
import { Life, type Saved } from './life.ts';
import { LastRest } from '../world/last-rest.ts';
import { GreenlandTracks, HANDS } from './greenland-tracks.ts';
import { Ring } from './ring.ts';

const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>', ME = '<i>Ichthyostega</i>', BIG = '<i>Eusthenodon</i>', FOOD = ['Young fish', 'Cut-off fish', 'Lungfish', 'River’s edge'];

/** One life as Ichthyostega, from half grown on: at home in the water, and clumsy but able on the mud that no fish can cross. */
export class IchthyostegaLife extends Chapter<PlainCompany> {
  readonly id = 'ichthyostega'; readonly buttons = { swim: 'Push', dig: 'Creep', action: 'Snap', dash: 'Dash' }; readonly keys = 'Space push on land, F snap, Shift dash in water, E creep along the bottom';
  readonly life: Life; readonly player = { position: new THREE.Vector3(), yaw: 0, altitude: 0 }; override readonly roam = { near: 60, far: 600, edge: PLAIN }; readonly flood: Flood;
  private normal = new THREE.Vector3(); private across = new THREE.Quaternion();
  private atPrint = new THREE.Vector3(); private printSize = new THREE.Vector3();
  private tracks = new GreenlandTracks();
  private bodies: { hide: LimbedHide; herd: Herd; art: Limbed }[]; private keysDown = { push: false, snap: false }; private rings = [new Ring(), new Ring()]; private wetness = 0; private steps = 0; private streaks: THREE.InstancedMesh; private smears: { x: number; z: number; yaw: number; long: number; age: number }[] = []; private learnt = 0; private finish = -1; private jaw = 0; private ached = 0;
  constructor(sea: Sea<PlainCompany>, saved: Partial<Saved> | null) {
    super(sea); const low = sea.texture <= 512; this.life = new Life(saved, ICHTHYOSTEGA_STAGES); this.flood = new Flood(this.life, (x, z) => sea.terrain.height(x, z)); this.bodies = (['young', 'half', 'grown'] as const).map((age) => { const hide = new LimbedHide('ichthyostega', age, low ? 0.6 : 1), herd = new Herd(hide, 1, COAT.ichthyostega); herd.room = 0.1; this.root.add(herd.mesh); return { hide, herd, art: new Limbed(hide, 'ichthyostega') }; });
    this.rest = new LastRest('ichthyostega', this.root, low); const smear = new THREE.MeshStandardMaterial({ color: 0x2c1b12, roughness: 0.22, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }); this.streaks = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 26).rotateX(-Math.PI / 2), smear, 36 + HANDS); this.streaks.frustumCulled = false; this.streaks.count = 0; this.streaks.receiveShadow = true; this.root.add(this.streaks, ...this.rings.map((r) => r.mesh)); this.begin(true);
  }
  private get body() { return this.bodies[this.life.length < 26 ? 0 : this.life.length < 62 ? 1 : 2]; }
  get view() { const m = this.flood.me; return { position: this.player.position, yaw: this.player.yaw, scale: this.life.length / 9.5, steps: this.steps, weight: 1.6, digging: 0, swimming: m.ashore ? 0 : clamp(m.speed / m.L), foot: 1 }; }
  get dangers() { return []; } *outlines(): Generator<Body> { /* the rules keep everybody apart */ }

  begin(first = false): void {
    const { flood: F, sea, player: p, life } = this, C = sea.community; F.begin(); if (this.search()) Object.assign(F.hunter, { bold: false, tries: 0, reach: 75, off: 14 }); C.flood = F; F.calm = sea.calm; const m = F.me; m.stride = this.body.art.stride; F.kin.stride = this.bodies[2].art.stride; sea.terrain.follow(m.x, m.z); p.position.set(m.x, m.y, m.z); p.yaw = m.yaw; this.jaw = 0; this.finish = -1; this.smears.length = 0; this.tracks.marks.length = 0; C.gather(); sea.controls.reset(m.yaw); sea.controls.pitch = life.stage ? 0.36 : 0.14; this.closeCard();
    if (!first || life.stage) this.after(() => this.brief(), 1.2); else this.after(() => this.brief(), 0.6);
  }
  private brief(): void {
    const { life, sea: { hud } } = this; if (!life.alive) return; if (life.stage === 0) hud.tip('You hatched in a still arm of the river. Its weed is full of young fish, and of something large that looks for you.', 7); if (life.stage === 1) hud.tip('The flood is running off the plain. Fish are being cut off in the hollows, where nothing from the river can reach them. You can.', 8);
    if (life.stage === 2) hud.tip('The small fish no longer fill you. Lungfish graze where the river begins, right at the edge of deep water. You are not the only one that knows it.', 8);
    if (this.seek) return this.seek.brief(hud, key('F', this.buttons.action)); if (life.stage === 3) hud.tip(`${BIG} has hunted you all your life. It cannot walk. Show yourself at the edge, draw its strike, and shove yourself back out of reach. Each time it gets farther up the mud.`, 10);
  }
  override forage(): Spot | null { const F = this.flood, f = this.life.adult ? null : this.life.stage ? F.food() : F.arm.fry.near(F.small); return f && { x: f.x, y: f.y, z: f.z }; }
  override get errand(): Mark | null { const h = this.flood.hunter, m = this.flood.me; if (this.seek) return this.life.alive ? this.seek.mark(m, (x, z) => this.sea.terrain.height(x, z)) : null; if (!this.life.alive || !this.life.adult || h.mood === 'stuck') return null; return brink(m.z) - m.x > h.reach * 1.15 ? { x: brink(m.z) - h.reach * 0.8, z: m.z, label: 'River’s edge' } : null; }

  update(dt: number): void {
    const { life, sea, flood: F, player: p } = this, { controls } = sea, playing = controls.enabled, i = controls.read(), m = F.me; F.calm = sea.calm; const push = controls.holding('Space', 'swim'), snap = controls.holding('KeyF', 'moult'), hit = { push: push && !this.keysDown.push, snap: snap && !this.keysDown.snap }; this.keysDown = { push, snap };
    if (document.body.classList.contains('card') && life.alive) return this.draw(dt); m.stride = this.body.art.stride;
    const afloat = !m.ashore, speed = m.speed;
    F.update(dt, { x: i.x, z: i.z, push: hit.push, snap: hit.snap && life.alive, dash: controls.dash, rise: push, sink: i.dig }, playing); p.position.set(m.x, m.y, m.z); p.yaw = m.yaw; p.altitude = m.y - sea.terrain.height(m.x, m.z); if (hit.snap && m.snap > 0.55) this.jaw = 1;
    // A final wake behind the shoulders when the belly first takes the weight.
    if (afloat && m.ashore && playing && life.alive && speed > m.L * 0.15) {
      const x = m.x - Math.sin(m.yaw) * m.L * 0.22, z = m.z - Math.cos(m.yaw) * m.L * 0.22;
      sea.community.ripple(x, z, m.L * 0.95, 1.25);
      sea.community.puff(x, sea.terrain.height(x, z) + 0.5, z, m.L * 0.18);
      sea.sound.thud(0.2 * clamp(speed / m.L), 0, 68);
    }
    for (const n of F.news.splice(0)) this.tell(n);  this.goal = FOOD[life.stage]; const wet = F.skin; this.haven = life.alive && playing && (!life.adult || !!this.seek) && wet < 0.35 && m.ashore ? this.toWater() : null;
    this.hunted(playing); this.draw(dt); this.show(dt, playing); this.seeking(dt, m, F.level, (x, y, z, r) => sea.community.puff(x, y, z, r)); if (this.finish > 0 && (this.finish -= dt) <= 0) this.over();
  }
  private toWater(): { way: number; label: string } | null { const w = this.flood.water(), m = this.flood.me; return w && { way: Math.atan2(w.x - m.x, w.z - m.z), label: 'Water' }; }

  private tell(n: string): void {
    if (n === 'nothing' && this.seek) return; const { life, sea, flood: F } = this, last = life.adult && !this.seek, { hud, sound, journal, community: C } = sea, m = F.me, L = m.L, s = Math.sin(m.yaw), c = Math.cos(m.yaw), say = (id: string, text: string, t = 5) => { if (this.once(id)) hud.tip(text, t); };
    if (n === 'planted') { this.tracks.plant(m.x, m.z, m.yaw, L, F.level, (x, z) => sea.terrain.height(x, z)); this.steps += 0.25; sound.step(0.8, 0.7); for (const q of [1, -1]) sea.terrain.dig(m.x + s * L * 0.27 + c * q * L * 0.13, m.z + c * L * 0.27 - s * q * L * 0.13, Math.max(3, L * 0.045), 0.8, 1.4); C.ripple(m.x, m.z, L * 0.6, 1); }
    if (n === 'push' || n === 'true') { this.learnt++; sound.step(n === 'true' ? 2.6 : 1.5, 0.5); if (n === 'true') sound.thud(0.16 + 0.05 * m.streak, 0, 80); C.puff(m.x - s * L * 0.2, m.y, m.z - c * L * 0.2, L * 0.3); if (this.learnt === 2) hud.tip('That is it. Keep the beat, and every push carries you farther than the last.', 4); if (m.streak === STREAK) say('streak', 'You are sliding over the mud on your belly. Do not break the beat.', 3.5); }
    if (n === 'slip') { sound.step(0.7, 1.9); say('slip', `Too early or too late, and your hands slip. Push just as the two rings meet.`, 4.5); }
    if (n === 'splash') { sound.thud(0.3, 0, 120); C.ripple(m.x, m.z, L * 1.4, 1.5); } if (n === 'wet') sound.cue('find');
    if (n === 'caught') { sound.cue('eat'); this.jaw = 0.6; C.ripple(m.x, m.z, L, 1); journal.learn(this.id, life.eaten > 3 ? 2 : 1); this.onSave(); if (!life.stage) { if (life.eaten === 1) hud.tip('Caught! The others scatter. Pick the next shoal, and creep again.', 4); } else if (this.once('hollow')) hud.tip('Caught. When this hollow is empty, haul yourself over the mud to the next.', 5); }
    if (n === 'nothing') { sound.step(0.6, 1.6); say('nothing' + (life.stage ? 1 : 0), !life.stage ? `Not close enough. Hold ${key('E', this.buttons.dig)} and creep until its tail is right at your snout.` : 'You snapped at nothing. Get its tail in front of your snout first.', 3.5); } if (n === 'aground') { sound.step(1.2, 1.3); say('aground', 'You have rushed it into water too shallow to swim in. Snap at it while it thrashes!', 4); }
    if (n === 'parted') say('parted', 'The hollows are cut off from the river now. Their fish have nowhere to go.', 5);
    if (n === 'grown') { sound.cue('find'); hud.toast(`<b>${life.now.name}</b> You are ${life.now.length >= 100 ? 'a metre' : `${life.now.length} cm`} long.`, 5); this.onSave(); this.after(() => this.brief(), 3); } if (n === 'flood' && !life.adult) hud.toast('<b>Rain in the hills</b> The river rises over the plain once more.', 5);
    if (n === 'dry') { sound.cue('danger'); say('dry' + life.stage, 'Your skin is drying out. Get into water!', 4); } if (n === 'dried') this.fallen('Dried out', `<p>You lay in the sun for too long. The skin of ${ME} probably lost water quickly, as that of living amphibians does.</p><p>What its skin was like is not known.</p>`);
    if (n === 'spotted') { sound.cue('danger'); journal.learn('holoptychius', 1); say('spotted', `<i>Holoptychius</i> has seen you. Into the weed, and hold ${key('E', this.buttons.dig)} until it gives up!`, 5); } if (n === 'opens') { sound.cue('danger'); say('opens', 'It opens its jaws. Dart aside, out of its line!', 2.5); }
    if (n === 'lost') say('lost', 'It has lost you, and goes after other young fish.', 3.5); if (n === 'dodged') { sound.thud(0.4, 0, 90); say('dodged', 'Missed! It needs a moment to turn. Hide.', 3); journal.learn('holoptychius', 2); }
    if (n === 'bites') { this.hit(); sound.cue('crack'); this.fallen('Swallowed', '<p><i>Holoptychius</i> had a wide mouth with fangs in it. In open water you were too slow for it. In the weed, close to the bottom and still, it could not see you.</p><p>That it hunted young limbed animals is not known.</p>'); }
    if (n === 'seen') { sound.cue('danger'); journal.learn('eusthenodon', 1); say('seen' + (this.seek ? 'bones' : Math.min(1, life.stage)), last ? 'It has seen you. Hold your nerve until it opens its jaws.' : `${BIG} has seen you. Get onto the mud, well away from the edge!`, 4); }
    if (n === 'aims') { sound.cue('danger'); say('aims' + (last ? 'last' : ''), last ? `Now! ${touch ? 'Pull the stick back' : 'Hold <b>S</b>'} and push!` : 'It is about to strike. Move!', 2); } if (n === 'lunges') { sound.thud(0.9, 0, 48); C.ripple(F.hunter.x, F.hunter.z, 160, 1.8); }
    if (n === 'hurt') { this.hit(); sound.cue('crack'); hud.tip('Its fangs caught you, but you tore yourself free. A second bite before that heals would be the end.', 5); } if (n === 'dead') { this.hit(); sound.cue('crack'); this.fallen(`Taken by ${BIG.replace(/<.*?>/g, '')}`, last ? '<p>You stayed a moment too long. It has grown bolder, and so may you: its last streak on the mud shows how far it gets.</p><p>No fossil shows this hunt.</p>' : `<p>It came out of the deep water faster than you could turn. On the mud, a few lengths from the edge, it could not have reached you.</p><p>What ${BIG} hunted is not known. Its fangs say that it took large prey.</p>`); }
    if (n === 'miss' || n === 'stuck') { const k = F.hunter.mark; if (k && k.far > 20) this.smears.push({ x: k.x, z: k.z, yaw: k.yaw, long: k.far, age: 0 }); journal.learn('eusthenodon', 2); if (n === 'miss') { if (last) hud.tip(F.hunter.tries === 1 ? 'It slides back, and leaves a wet streak on the mud. That is how far it gets. Next time it will throw itself farther.' : 'Farther again, and it had to fight its way back. Once more!', 6); else say('miss', 'Missed. It wriggles back into the river, and will look for somebody slower.', 4); } }
    if (n === 'stuck') { sound.thud(1, 0, 40); sound.cue('find'); hud.toast('<b>Stranded</b> The hunter of your whole life cannot get back.', 6); this.finish = 7; life.legacy = 1; journal.learn(this.id, 3); this.onSave(); } if (n === 'left') say('left', 'It has lost you, and goes after something else.', 3); if (n === 'kin' && life.stage > 0 && this.once('kin')) hud.tip(`Another ${ME} has taken a fish from a hollow. The plain feeds more than you.`, 4);
  }
  private fallen(title: string, html: string): void { this.onSave(); this.after(() => { if (!this.life.alive) this.card(title, html + GUESS, this.life.stage ? 'Start again from this size' : 'Start again'); }, 1.6); }
  private over(): void {
    const { life } = this; if (!life.alive || !this.sea.controls.enabled) return; this.card('The hunter is stranded', `<p>It lies on the mud, where no water will reach it before morning. A fish that could swallow you whole could not do the one thing that you can.</p>${GUESS}<p>When you are ready, let time pass and see what becomes of you.</p>`, 'Let time pass');
    $('stayon').textContent = 'Stay here'; $('stayon').hidden = false; $('stayon').onclick = () => this.closeCard(); $('again').onclick = () => { this.closeCard(); this.onEnd(); };
  }
  /** Dead on the plain, and what the last flood leaves of it: see `last-rest.ts`. */ private rest: LastRest;
  override lie(part: number): void { this.finish = -1; this.rest.lie(part, { ...this.flood.me, length: this.life.length }, this.sea.community); }
  override swept(): void { /* the river does that: see `LastRest.update` */ }
  private hunted(playing: boolean): void { const { flood: F, life } = this, m = F.me, k = F.arm.lurker; if (!life.stage) return this.compass(Math.atan2(k.x - m.x, k.z - m.z), playing && life.alive && k.after ? (k.mood === 'stalk' ? 0.55 : 1) : 0); const h = F.hunter, level = !playing || !life.alive || !h.after ? 0 : h.mood === 'stalk' ? 0.55 : 1; this.compass(Math.atan2(h.x - m.x, h.z - m.z), level); }

  private draw(dt: number): void {
    const { flood: F, life, sea, player: p } = this, m = F.me, L = life.length, now = this.body, a = now.art, g = (x: number, z: number) => sea.terrain.height(x, z), on = sea.controls.enabled; this.jaw = Math.max(0, this.jaw - dt * 3.4); for (const b of this.bodies) b.herd.mesh.visible = b === now && !this.rest.on; this.rest.update(dt, sea.community);
    a.stance.length = L; a.update(dt, { speed: life.alive ? m.speed / L : 0, land: m.ashore ? 1 : 0, turn: m.turn, climb: m.climb, jaw: Math.max(this.jaw, m.snap > 0.4 ? 1 : 0), prop: life.alive && m.ashore && m.speed < L * 0.03 ? 0.8 : 0, at: { x: m.x, y: m.y, z: m.z, yaw: m.yaw, beat: m.beat, back: m.back } }, g); if (m.ashore) p.position.y = a.y; if (!life.alive) a.stance.aim.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), (this.ached = damp(this.ached, 1.2, 2, dt)))); else this.ached = 0;
    this.wetness = damp(this.wetness, m.ashore ? 1 + smooth(0.75, 0.05, F.skin) : 0, m.ashore ? 2.5 : 6, dt); now.herd.show(0, a.stance, this.wetness);
    // Two rings on the mud: one stands still, the other closes in, and they meet at the moment to push.
    const [still, moving] = this.rings, show = on && life.alive && m.hauling && life.length > 0, u = m.u, mid = (TRUE[0] + TRUE[1]) / 2, left = (((mid - u) % 1) + 1) % 1, open = u > TRUE[0] && u < TRUE[1], R = L * 0.44, faint = this.learnt > 12 ? 0.55 : 1, x = m.x + Math.sin(m.yaw) * L * 0.08, z = m.z + Math.cos(m.yaw) * L * 0.08, flat = { height: (a_: number, b: number) => Math.max(g(a_, b), F.level) };
    if (!show) { still.hide(); moving.hide(); } else { still.lay(flat, x, z, R, 0.7, open || m.surge > 0.5 ? 0xffd27a : 0xffffff, (open ? 0.75 : 0.26) * faint, 0.978); if (left < 0.62) moving.lay(flat, x, z, R * (1 + left * BEAT * 1.15), 0.8, 0xffe6b0, 0.5 * faint * (1 - left / 0.62), 0.98); else moving.hide(); }
    // Wet streaks where the big fish has slid up the bank and back.
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), up = new THREE.Vector3(0, 1, 0); let n = 0; for (const s of this.smears.slice(-4)) { s.age += dt; for (let k = 0; k < 9; k++) { const t = k / 8, X = s.x - Math.sin(s.yaw) * s.long * t, Z = s.z - Math.cos(s.yaw) * s.long * t, tilt = Math.atan2(g(X + Math.sin(s.yaw) * 14, Z + Math.cos(s.yaw) * 14) - g(X - Math.sin(s.yaw) * 14, Z - Math.cos(s.yaw) * 14), 28); q.setFromAxisAngle(up, s.yaw).multiply(new THREE.Quaternion().setFromEuler(e.set(-tilt, 0, 0))); this.streaks.setMatrixAt(n++, M.compose(new THREE.Vector3(X, g(X, Z) + 0.5, Z), q, new THREE.Vector3(13 + 9 * t, 1, s.long * 0.1 + 8))); } }
    // Share the hunter's wet-mud material and draw call. The paired marks narrow as they dry.
    this.tracks.update(on ? dt : 0, F.level);
    for (const mark of this.tracks.marks) {
      const { x, y, z, dx, dz, radius: r, yaw, age } = mark;
      q.setFromUnitVectors(up, this.normal.set(-dx, 1, -dz).normalize()).multiply(this.across.setFromAxisAngle(up, yaw));
      const size = r * smooth(24, 14, age);
      this.streaks.setMatrixAt(n++, M.compose(this.atPrint.set(x, y + 0.16, z), q, this.printSize.set(size, 1, size * 1.4)));
    }
    this.streaks.count = n; this.streaks.visible = n > 0; this.streaks.instanceMatrix.needsUpdate = true;
  }
  private advice(): string {
    const { life: l, flood: F, sea } = this, m = F.me, F_ = key('F', this.buttons.action); if (!l.alive || sea.hud.danger > 0.8) return '';
    if (!l.stage) { const E = key('E', this.buttons.dig); if (F.arm.lurker.after) return F.hidden ? 'It cannot see you. Keep still.' : `Hide in the weed and hold ${E}.`; const q = F.small.mouth, f = F.arm.fry.near(q); if (!f || l.eaten > 3) return ''; const d = Math.hypot(f.x - q.x, f.y - q.y, f.z - q.z); return d < m.L * 0.3 + f.length * 0.5 ? `Press ${F_} to snap.` : d < m.L * 3.4 ? `Hold ${E} to creep up on it. Fast swimmers scare them off.` : ''; } if (m.ashore && m.hauling && this.learnt < 3) return `${touch ? `Tap ${key('Space', this.buttons.swim)}` : `Press ${key('Space', this.buttons.swim)}`} just as the two rings meet, to push with both arms.`; if (m.ashore && !m.hauling && !this.learnt && !l.adult) return `${touch ? 'Push the stick' : 'Hold <b>W</b>'} to haul yourself over the mud.`;
    const f = F.food(); if (!l.adult && f && !m.ashore) { const q = m.mouth(), d = Math.hypot(f.x - q.x, f.z - q.z); if (d < m.L * 0.3 + f.length * 0.5 && l.eaten < 11) return `Press ${F_} to snap.`; if (d < m.L * 2.4 && l.eaten < 11) return `Rush at it with ${key('Shift', this.buttons.dash)} and drive it into the shallows.`; } if (this.seek) return this.seek.advice(F_); if (l.adult && F.hunter.mood === 'cruise' && !m.ashore) return 'Go up to the river’s edge, and wait on the mud.'; return '';
  }
  private show(dt: number, playing: boolean): void {
    const { life, flood: F, sea: { hud } } = this, label = $('energy').firstChild!, m = F.me; if (label.nodeValue !== 'Skin') label.nodeValue = 'Skin'; const h = F.hunter, tries = h.mood === 'stuck' ? TRIES : h.tries;
    hud.text('stage', `${life.now.name}, ${life.length >= 99.5 ? '1 m' : `${Math.round(life.length)} cm`}`); hud.bar('growth', this.seek ? this.seek.have / this.seek.all : life.adult ? tries / TRIES : clamp(life.food / life.now.food)); hud.flag('growbar', 'ready', false); hud.flag('energy', 'show', playing && life.stage > 0); hud.bar('fuel', F.skin); hud.flag('energy', 'low', F.skin < 0.35); hud.flag('moult', 'show', playing && touch); hud.flag('state', 'bad', life.wound > 0 || F.skin <= 0); hud.flag('state', 'good', !life.stage && F.hidden && life.wound <= 0);
    hud.text('state', F.skin <= 0 ? 'Dried out!' : life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : !life.stage && F.hidden ? 'Out of sight' : this.seek ? this.seek.line : life.adult ? `Strikes drawn: ${tries} of ${TRIES}` : `${this.goal}: ${Math.floor(life.food)} of ${life.now.food}`); hud.bar('stamina', m.stamina); hud.flag('effort', 'show', m.stamina < 0.98 && !m.ashore); if (!playing) return; hud.tip(this.advice()); hud.update(dt);
  }
}
