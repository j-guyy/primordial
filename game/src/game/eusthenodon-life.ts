import * as THREE from 'three/webgpu';
import { attribute, vec4 } from 'three/tsl';
import { clamp, damp } from '../core/noise.ts';
import { Herd } from '../creature/flesh.ts';
import { Fish, FishHide } from '../creature/greenland-fish.ts';
import { Limbed, LimbedHide } from '../creature/greenland-limbed.ts';
import { Kit } from '../creature/kit.ts';
import { COAT, FISH } from '../periods/greenland-models.ts';
import { $ } from '../ui/hud.ts';
import type { Body } from '../world/apart.ts';
import { shaped } from '../world/garden.ts';
import { log, type PlainCompany } from '../world/greenland.ts';
import { LastRest } from '../world/last-rest.ts';
import { TIDE } from '../world/tide.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import { Eusthenodon, EUSTHENODON_STAGES, FALLS, type Asks, type Tale } from './eusthenodon.ts';
import { PLAIN } from './flood.ts';
import type { Mark } from './legacy.ts';
import { Life, type Saved } from './life.ts';
import { Ring } from './ring.ts';

const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>', ME = '<i>Eusthenodon</i>', HOLO = '<i>Holoptychius</i>', PREY = '<i>Ichthyostega</i>', FOOD = ['Young fish', 'Passing fish', 'Fish', 'Ichthyostega'];

/** One life as Eusthenodon, the big hunter of the river, that never leaves the water for longer than one strike. */
export class EusthenodonLife extends Chapter<PlainCompany> {
  readonly id = 'eusthenodon'; readonly buttons = { swim: 'Rise', dig: 'Still', action: 'Strike', dash: 'Dash' }; readonly keys = 'F strike (hold it when young or grown), E keep still, Space rise, Shift dash';
  readonly life: Life; readonly player = { position: new THREE.Vector3(), yaw: 0, altitude: 0 }; override readonly roam = { near: 60, far: 600, edge: PLAIN }; readonly fish: Eusthenodon; get flood() { return this.fish.world; }
  private herd: Herd; private art: Fish; private elder: Fish; private shoals: { kind: 'oervigia' | 'remigolepis'; herd: Herd; fish: Fish[] }[]; private bank: { herd: Herd; art: Limbed[] }; private trunk: THREE.Mesh; private hoop = new Ring(); private path = [new Ring(), new Ring(), new Ring(), new Ring(), new Ring(), new Ring()]; private pulses: THREE.InstancedMesh; private steps = 0; private jaw = 0; private roll = 0; private wet = 0; private finish = -1; private done = 0; private dug = 0; private rest: LastRest;
  constructor(sea: Sea<PlainCompany>, saved: Partial<Saved> | null) {
    super(sea); const low = sea.texture <= 512; this.life = new Life(saved, EUSTHENODON_STAGES); this.fish = new Eusthenodon(this.life, (x, z) => sea.terrain.height(x, z)); this.rest = new LastRest('eusthenodon', this.root, low); const hide = new FishHide('eusthenodon', low ? 0.65 : 1.1); this.herd = new Herd(hide, 2, FISH.eusthenodon); this.herd.room = 0.05; this.art = new Fish(hide, 'eusthenodon'); this.elder = new Fish(hide, 'eusthenodon');
    this.shoals = (['oervigia', 'remigolepis'] as const).map((kind) => { const h = new FishHide(kind, low ? 0.35 : 0.6); return { kind, herd: new Herd(h, 9, FISH[kind]), fish: Array.from({ length: 9 }, () => new Fish(h, kind)) }; }); const half = new LimbedHide('ichthyostega', 'half', low ? 0.45 : 0.8); this.bank = { herd: new Herd(half, 3, COAT.ichthyostega), art: [0, 1, 2].map(() => new Limbed(half, 'ichthyostega')) };
    const bark = new THREE.MeshStandardNodeMaterial({ roughness: 0.8, side: THREE.DoubleSide }); bark.colorNode = vec4((attribute('tint', 'vec4') as any).xyz, 1); this.trunk = new THREE.Mesh(shaped(log(new Kit(low ? 0.6 : 1), 4)), bark); this.trunk.castShadow = true; this.trunk.visible = false; this.trunk.frustumCulled = false;
    // What the skin of its sides feels is drawn as rings, which mud cannot hide.
    this.pulses = new THREE.InstancedMesh(new THREE.RingGeometry(0.82, 1, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }), 30); this.pulses.frustumCulled = false; this.pulses.renderOrder = 3; this.pulses.count = 0; for (let i = 0; i < 30; i++) this.pulses.setColorAt(i, new THREE.Color(0));
    this.root.add(this.herd.mesh, this.bank.herd.mesh, this.trunk, this.pulses, this.hoop.mesh, ...this.path.map((r) => r.mesh), ...this.shoals.map((s) => s.herd.mesh)); this.begin(true);
  }
  get view() { const m = this.fish.me; return { position: this.player.position, yaw: this.player.yaw, scale: this.life.length / 9.5, steps: this.steps, weight: 1.6, digging: 0, swimming: clamp(m.speed / m.L), foot: 1 }; }
  *outlines(): Generator<Body> { /* the rules keep everybody apart */ }
  /** How far its weight presses it into the wet mud. */ private sunk = 0;
  override leave(): void { super.leave(); TIDE.murk.value = 1; TIDE.brown.value = 0; }

  begin(first = false): void {
    const { fish: E, sea, player: p, life } = this, C = sea.community; E.calm = sea.calm; E.begin(); C.flood = E.world; const m = E.me; sea.terrain.follow(m.x, m.z); p.position.set(m.x, m.y, m.z); p.yaw = m.yaw; this.jaw = 0; this.finish = -1; this.roll = 0; C.gather(); sea.controls.reset(m.yaw); sea.controls.pitch = [0.16, 0.02, 0.2, 0.3][life.stage]; TIDE.murk.value = life.stage === 2 ? 0.95 : 1; TIDE.brown.value = life.stage === 2 ? 0.7 : 0; this.closeCard(); this.after(() => this.brief(), first ? 0.6 : 1.2);
  }
  private brief(): void {
    const { life, sea: { hud } } = this; if (!life.alive) return;
    if (life.stage === 0) hud.tip(`You are as long as an arm, and your fins sit far back on your body. That is a build for one sudden dart. Swim at a shoal from the weed, and strike through the middle of it.`, 8);
    if (life.stage === 1) hud.tip('Small fry no longer fill you. Follow the arm out into the deep channel. Your back is dark, and so is the river bed.', 7);
    if (life.stage === 2) hud.tip('Rain in the hills. The river comes up over its banks, brown with mud, and you cannot see your own tail. But your sides feel everything that moves in the water.', 8);
    if (life.stage === 3) hud.tip(`The flood runs off, and young ${PREY} lie on the mud where no fish can follow. Unless it throws itself after them.`, 8);
  }
  override forage(): Spot | null { return this.fish.way() || (this.life.stage === 2 && this.fish.feel < 0.6) ? null : this.fish.prey(); }
  override get errand(): Mark | null { const E = this.fish, b = this.life.stage === 3 && this.life.alive && !this.done && !E.aground && !E.catching ? E.prey() : null; return b && { x: b.x, z: b.z, label: 'Ichthyostega' }; }

  update(dt: number): void {
    const { life, sea, fish: E, player: p } = this, { controls } = sea, on = controls.enabled, i = controls.read(), m = E.me; E.calm = sea.calm; const ask: Asks = { x: i.x, z: i.z, coil: controls.holding('KeyF', 'moult'), still: i.dig, rise: controls.holding('Space', 'swim'), dash: controls.dash };
    if (this.rest.on || (document.body.classList.contains('card') && life.alive)) return this.draw(dt); E.update(dt, ask, on); this.clear(); p.position.set(m.x, m.y, m.z); p.yaw = m.yaw; p.altitude = m.y - sea.terrain.height(m.x, m.z); for (const n of E.news.splice(0)) this.tell(n);
    this.goal = FOOD[life.stage]; const w = E.way(); this.aim = w && life.alive ? { way: Math.atan2(w.x - m.x, w.z - m.z), label: 'Deep channel' } : null; this.haven = E.aground ? { way: Math.PI / 2, label: 'River' } : null;
    TIDE.murk.value = damp(TIDE.murk.value, 1 - 0.05 * E.murk, 0.8, dt); TIDE.brown.value = damp(TIDE.brown.value, 0.7 * E.murk, 0.8, dt); this.hunted(on); this.draw(dt); this.show(dt, on); if (this.finish > 0 && (this.finish -= dt) <= 0) this.over();
  }
  /** The two big fish of the channel mind their own business, and it swims round them. */
  private clear(): void { const m = this.fish.me; if (this.life.stage === 0 || this.fish.aground) return; for (const a of this.sea.community.all()) { if (a.id !== 'holoptychius' || a.length < 100 || Math.abs(a.y - m.y) > (a.length + m.L) * 0.1) continue; const dx = m.x - a.x, dz = m.z - a.z, d = Math.hypot(dx, dz) || 1, r = a.length * 0.26 + m.L * 0.14; if (d < r) { m.x += (dx / d) * (r - d); m.z += (dz / d) * (r - d); } } }
  private hunted(on: boolean): void {
    const { fish: E, life } = this, m = E.me, S = life.stage, k = S === 0 ? E.world.arm.lurker : E.elder, T = E.trunk; let way = Math.atan2(k.x - m.x, k.z - m.z), level = S < 2 && k.after ? (k.mood === 'stalk' ? 0.55 : 1) : 0;
    if (S === 2 && T.live && T.told && T.z < m.z + 120) { way = Math.atan2(T.x - m.x, T.z - m.z); level = Math.abs(T.x - m.x) < 110 ? 1 : 0.4; } this.compass(way, on && life.alive ? level : 0);
  }

  private tell(n: Tale): void {
    const { life, sea, fish: E } = this, { hud, sound, journal, community: C } = sea, m = E.me, S = life.stage, say = (id: string, text: string, t = 5) => { if (this.once(id)) hud.tip(text, t); }, E_ = key('E', this.buttons.dig), F_ = key('F', this.buttons.action), beast = S === 0 ? HOLO : `a full-grown ${ME}`;
    if (n === 'dart') { sound.thud(0.3 + 0.1 * S, 0, 90 - S * 14); this.jaw = 1; C.puff(m.x - Math.sin(m.yaw) * m.L * 0.4, m.y, m.z - Math.cos(m.yaw) * m.L * 0.4, m.L * 0.3); }
    if (n === 'cramp') { sound.step(0.7, 1.7); hud.tip(`Too long. Your muscles tire, and the coil is gone. Let go of ${F_} once you are drawn together.`, 3.5); }
    if (n === 'caught') { sound.cue('eat'); if (S < 3) { this.onSave(); if (life.eaten > 3) journal.learn(this.id, 2); if (S === 1) { journal.learn('oervigia', 1); say('moved', 'Caught! The others know this place now. Swim on a little, and lie down somewhere new.', 5); } } else { hud.toast(`<b>${E.wins} of ${FALLS.length}</b> ${E.wins < FALLS.length ? 'The river sinks further, and the others lie farther off.' : ''}`, 4); this.done = 0; } }
    if (n === 'missed') { sound.step(0.6, 1.6); if (S === 0) say('miss0', 'Past them. Start closer, with the shoal right in front of you.', 3.5); if (S === 1) say('miss1', 'Missed, and now they shun this place. Move on, lie still, and strike when the ring turns gold.', 5); if (S === 2) say('miss2', 'Nothing there. It swims on between two pulses, so aim a little ahead of the ring.', 4); if (S === 3) say('miss3', 'Beside it. Take your time to aim: they only flee when you stir with your head up in the shallows.', 4); }
    if (n === 'grown') { sound.cue('find'); hud.toast(`<b>${life.now.name}</b> You are ${(life.now.length / 100).toFixed(1).replace('.0', '')} m long.`, 5); this.onSave(); this.after(() => this.brief(), 3); }
    if (n === 'near') { sound.cue('danger'); journal.learn('eusthenodon', 1); if (E.quiet > 0.5) say('near', `A full-grown ${ME} comes up the channel. Keep holding ${E_}, and it will pass over you.`, 4); else hud.tip(`A full-grown ${ME} comes up the channel. Down to the floor and hold ${E_}!`, 3.5); }
    if (n === 'spotted') { sound.cue('danger'); if (S === 0) journal.learn('holoptychius', 1); say(`spotted${S}`, S ? `It has seen you. Lie flat on the floor with ${E_} until it gives up, or dash out of its line.` : `${HOLO} has seen you. Into the weed and stop, or dart away with ${F_}!`, 5); } if (n === 'opens') { sound.cue('danger'); say(`opens${S}`, 'Its jaws open. Out of its line!', 2.5); }
    if (n === 'lost') say('lost', 'It has lost you, and goes after others.', 3); if (n === 'dodged') { sound.thud(0.4, 0, 80); say('dodged', 'Missed you! It needs a moment to turn.', 3); }
    if (n === 'hurt') { this.hit(); sound.cue('crack'); hud.tip('Bitten, but free. A second bite before that heals would be the end.', 5); }
    if (n === 'bitten') { this.hit(); sound.cue('crack'); this.fallen('Eaten', `<p>You were in the open, and ${beast} was faster over that short way.</p><p>${S ? 'That they ate their own young is not known. Many big hunting fish do today.' : `What ${HOLO} hunted is not known, but it had fangs.`}</p>`); }
    if (n === 'trunk') { sound.cue('danger'); hud.tip('A slow, heavy push of water: a <b>tree trunk</b> is coming down on you. Out of its way!', 3); } if (n === 'struck') { this.hit(); sound.cue('crack'); hud.tip('The trunk has hit you. A second blow before that heals would be the end. Its rings are red and wide.', 5); } if (n === 'crushed') { this.hit(); sound.cue('crack'); this.fallen('Struck by a trunk', '<p>Floods carried whole trees down these rivers. You felt it as red, slow rings, and had a moment to swim aside.</p>'); }
    if (n === 'throw') { sound.thud(0.9, 0, 46); this.jaw = 1; C.ripple(m.x, m.z, 170, 1.8); this.dug = 1; } if (n === 'short') { sound.step(1, 1.2); say('short', 'Too short. Let go later, when the ring lies right on it.', 4); }
    if (n === 'bowled') { sound.thud(0.7, 0, 70); hud.tip('Too hard: you bowled it aside. Let go just as the ring reaches it.', 4); } if (n === 'held') { sound.cue('crack'); journal.learn('ichthyostega', 1); }
    if (n === 'aground') hud.tip(`${touch ? 'Swing the stick left and right' : 'Press <b>A</b> and <b>D</b> by turns'} to wriggle back into the river!`, 6); if (n === 'stroke') { sound.step(2, 0.6); C.puff(m.x, m.y, m.z, 50); } if (n === 'afloat') { sound.thud(0.4, 0, 100); C.ripple(m.x, m.z, 200, 1.6); }
    if (n === 'fled') say('fled', `It saw you stir, and hauls itself off. Glide in with ${E_} held, and only when its head is down swim faster.`, 5); if (n === 'choked') { this.hit(); this.fallen('Stranded', '<p>On land your own weight lies on your gills, and nobody has ever wriggled back holding still. Beat your body from one side to the other, and do not throw yourself farther than you must.</p><p>Killer whales strand themselves like this on purpose today. That any fish of this time did is made up for the game.</p>'); }
    if (n === 'won') { sound.cue('find'); this.finish = 4; hud.toast('<b>Three from the bank</b> Nothing on this river is out of your reach.', 5); }
  }
  private fallen(title: string, html: string): void { this.onSave(); this.after(() => { if (!this.life.alive) this.card(title, html + GUESS, 'Start again from this size'); }, 1.6); }
  /** The end of the last chapter. */
  over(): void {
    const { life, sea } = this; life.legacy = 1; this.done = 1; sea.journal.learn(this.id, 3); this.onSave(); this.card('The hunter of the river', `<p>The river has gone back to its bed, and you to yours. Skulls like yours lie in the same layer of rock, on the same mountain, as many ${PREY}.</p><p>That one hunted the other, and that it came out of the water to do so, is our guess.</p>${GUESS}<p>When you are ready, let time pass and see what becomes of you.</p>`, 'Let time pass'); $('stayon').textContent = 'Stay here'; $('stayon').hidden = false; $('stayon').onclick = () => this.closeCard();
    $('again').onclick = () => { this.closeCard(); this.onEnd(); };
  }
  override lie(part: number): void { const m = this.fish.me; this.rest.lie(part, { x: m.x, z: m.z, yaw: m.yaw, length: this.life.length }, this.sea.community); }
  override swept(): void { /* the flood takes the body away by itself */ }

  private draw(dt: number): void {
    this.rest.update(dt, this.sea.community); const gone = this.rest.on; for (const o of [this.herd.mesh, this.bank.herd.mesh, ...this.shoals.map((q) => q.herd.mesh)]) o.visible = !gone; if (gone) { this.hoop.hide(); this.path.forEach((r) => r.hide()); this.pulses.visible = this.trunk.visible = false; return; }
    const { fish: E, life, sea } = this, m = E.me, L = life.length, g = (x: number, z: number) => sea.terrain.height(x, z), on = sea.controls.enabled && life.alive, a = this.art, S = life.stage; this.jaw = Math.max(0, this.jaw - dt * 1.7); const s = Math.sin(m.yaw), c = Math.cos(m.yaw), dry = E.aground || (S === 3 && m.depth < L * 0.09);
    // Drawn together for a strike, the body bends and trembles. On the mud it throws itself about.
    const bend = E.aground ? m.turn * 1.4 : E.coil > 0 && S < 3 ? E.coil * (1.5 + 0.12 * Math.sin(E.clock * 40)) : S === 3 && E.coil > 0 ? 0.9 * E.coil : m.turn, lean = dry ? Math.atan2(g(m.x + s * L * 0.3, m.z + c * L * 0.3) - g(m.x - s * L * 0.3, m.z - c * L * 0.3), L * 0.6) : E.pitch || clamp(m.climb, -0.5, 0.5); a.stance.length = L; Object.assign(a, { x: m.x, y: m.y - (this.sunk = damp(this.sunk, E.aground ? L * 0.032 : 0, 8, dt)), z: m.z, yaw: m.yaw - bend * dt, pitch: damp(a.pitch, lean, 14, dt) });
    a.update(dt, { speed: life.alive ? (E.strike > 0 ? 2.4 : E.quiet > 0.4 ? 0 : m.speed / L) : 0, turn: bend, climb: lean / 1.1, jaw: Math.max(this.jaw, E.catching ? 0.35 : 0) }); this.roll = damp(this.roll, life.alive ? 0 : 1.35, 1.6, dt); if (this.roll > 0.01) a.stance.aim.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), this.roll)); a.stance.place.set(m.x, m.y, m.z); this.wet = damp(this.wet, dry ? 1 : 0, 4, dt); this.herd.show(0, a.stance, this.wet);
    if (S === 1) { const h = E.elder, f = this.elder; f.stance.length = h.length; Object.assign(f, { x: h.x, y: h.y, z: h.z, yaw: h.yaw - h.turn * dt }); f.update(dt, { speed: h.speed / h.length, turn: h.turn, jaw: h.jaw }); f.stance.place.set(h.x, h.y, h.z); this.herd.show(1, f.stance, 0); } else this.herd.hide(1);
    for (const o of this.shoals) { let n = 0; for (const p of E.passers) { if (p.kind !== o.kind || p.gone > 0 || n >= o.herd.count) continue; const q = o.fish[n]; q.stance.length = p.length; Object.assign(q, { x: p.x, y: p.y, z: p.z, yaw: p.yaw - p.turn * dt }); q.update(dt, { speed: Math.min(2, p.speed / p.length), turn: p.turn }); q.stance.place.set(p.x, p.y, p.z); o.herd.show(n++, q.stance, 0); } for (; n < o.herd.count; n++) o.herd.hide(n); }
    this.bank.art.forEach((q, i) => { const b = E.baskers[i]; if (!b || b.state === 'gone') return this.bank.herd.hide(i); const held = b.state === 'held'; q.stance.length = b.length; Object.assign(q, { x: b.x, y: b.y, z: b.z, yaw: b.yaw }); q.update(dt, { speed: b.speed / b.length, land: held ? 0 : 1, turn: b.turn, climb: 0, jaw: held ? 0.8 : 0, prop: !held && b.speed < 3 ? (E.watching(b) ? 1 : 0.15) : 0, at: held ? undefined : { x: b.x, y: b.y, z: b.z, yaw: b.yaw, beat: b.beat, back: false } }, g); if (held) q.stance.place.set(b.x, b.y, b.z); this.bank.herd.show(i, q.stance, 1); });
    const T = E.trunk, t = this.trunk; t.visible = T.live && S === 2; if (t.visible) { t.position.set(T.x, T.y, T.z); t.rotation.set(0.05 * Math.sin(T.roll), T.yaw, T.roll, 'YXZ'); t.scale.setScalar(T.length); }
    // The ring over an ambush, and the ring that runs out over the mud.
    if (on && S === 1 && E.quiet > 0.25 && E.strike <= 0) { const q = E.mark(); this.hoop.lay({ height: () => q.y }, q.x, q.z, 27, 0, q.lit ? 0xffc65a : 0xcfe0d8, (q.lit ? 0.95 : 0.3) * clamp(E.quiet * 1.4), 0.93); } else if (on && E.throwing > 0) { const o = m.mouth, R = E.throwing, x = o.x + s * R, z = o.z + c * R, hot = E.baskers.some((b) => b.state !== 'gone' && Math.hypot(b.x - x, b.z - z) < 34), flat = { height: (X: number, Z: number) => Math.max(g(X, Z), E.level) }; this.hoop.lay(flat, x, z, 27, 1.4, hot ? 0xffc65a : 0xffffff, hot ? 0.95 : 0.55, 0.9); this.path.forEach((r, i) => { const d = (i + 1) * 62; if (d > R - 34) return r.hide(); r.lay(flat, o.x + s * d, o.z + c * d, 5, 1.2, 0xffffff, 0.4, 0.2); }); } else this.hoop.hide(); if (!(on && E.throwing > 0)) this.path.forEach((r) => r.hide());
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), C = new THREE.Color(); let n = 0; if (S === 2) for (const p of E.pulses) { if (n >= 30) break; const u = p.age / p.long, k = (1 - u) * (p.bad ? 0.9 : E.feel * 0.85); if (k < 0.02) continue; this.pulses.setMatrixAt(n, M.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3().setScalar(6 + p.wide * Math.sqrt(u)))); this.pulses.setColorAt(n++, p.bad ? C.setRGB(k, k * 0.2, k * 0.1) : C.setRGB(k * 0.75, k * 0.85, k * 0.6)); } this.pulses.count = n; this.pulses.visible = n > 0; this.pulses.instanceMatrix.needsUpdate = true; this.pulses.instanceColor!.needsUpdate = true;
    if (this.dug > 0 && dry) { this.dug -= dt; for (const k of [-0.25, 0, 0.25]) sea.terrain.dig(m.x + s * L * k, m.z + c * L * k, L * 0.07, 0.35, 0.5); }
  }
  private advice(): string {
    const { life: l, fish: E, sea } = this, m = E.me, F_ = key('F', this.buttons.action), E_ = key('E', this.buttons.dig); if (!l.alive || sea.hud.danger > 0.8 || this.done) return '';
    if (l.stage === 0) { if (E.world.arm.lurker.after) return E.hidden ? 'It cannot see you here. Keep still.' : 'Into the weed, and stop there!'; if (l.eaten > 9) return ''; const f = E.prey(); if (!f) return ''; const d = Math.hypot(f.x - m.x, f.z - m.z); return E.coil > 0.9 ? 'Steer at the middle of the shoal, and <b>let go</b>!' : E.coil > 0 ? 'Keep holding…' : d < 130 ? `Hold ${F_} to draw yourself together. Slow, you do not scare them.` : ''; }
    if (l.stage === 1) { if (E.way()) return ''; if (E.elder.after) return E.hidden ? 'It does not see you. Do not stir.' : `Down, and hold ${E_}!`; if (l.food > 3) return ''; if (E.stale) return 'They shun this place now. Swim a few lengths on.'; return E.quiet > 0.6 ? `Turn to where they come from. Press ${F_} when one swims into the ring and it turns gold.` : `Hold ${E_} to lie flat on the floor. Fish swim over what they do not notice.`; }
    if (l.stage === 2) { if (E.level < 20 || l.food > 4) return ''; return E.feel < 0.6 ? `Hold ${E_} to hang still. Your own swimming drowns out every other movement.` : `Pale rings are fish. Turn to one within two lengths, and press ${F_}. Red rings are trunks.`; }
    if (E.aground || E.wins > 1) return ''; const b = E.prey(); if (!b || E.level > 9) return ''; const d = Math.hypot(b.x - m.x, b.z - m.z); return E.throwing > 0 ? 'Steer to aim. <b>Let go</b> when the ring reaches it.' : d < 480 ? `Point your snout at it from the shallows, then hold ${F_} to gather strength.` : '';
  }
  private show(dt: number, on: boolean): void {
    const { life, fish: E, sea: { hud } } = this, label = $('energy').firstChild!, m = E.me; if (label.nodeValue !== 'Strength') label.nodeValue = 'Strength'; hud.text('stage', `${life.now.name}, ${life.length >= 99.5 ? `${(life.length / 100).toFixed(1).replace('.0', '')} m` : `${Math.round(life.length)} cm`}`); hud.bar('growth', life.adult ? E.wins / FALLS.length : clamp(life.food / life.now.food)); hud.flag('growbar', 'ready', false); hud.flag('energy', 'show', on && E.aground); hud.bar('fuel', E.air); hud.flag('energy', 'low', E.air < 0.4); hud.flag('moult', 'show', on && touch); const unseen = life.stage < 2 && E.hidden && life.wound <= 0; hud.flag('state', 'bad', life.wound > 0); hud.flag('state', 'good', unseen);
    hud.text('state', life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : unseen ? 'Out of sight' : life.adult ? `Taken from the bank: ${E.wins} of ${FALLS.length}` : `${this.goal}: ${Math.floor(life.food)} of ${life.now.food}`); hud.bar('stamina', m.stamina); hud.flag('effort', 'show', m.stamina < 0.98 && !E.aground); if (!on) return; hud.tip(this.advice()); hud.update(dt);
  }
}
