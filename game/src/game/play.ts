import * as THREE from 'three/webgpu';
import { Walker, type Input, type Limit } from '../creature/walker.ts';
import { olenoides } from '../creature/olenoides.ts';
import { sidneyia } from '../creature/sidneyia.ts';
import type { Terrain } from '../world/terrain.ts';
import type { Silt } from '../world/water.ts';
import type { Obstacle } from '../world/flora.ts';
import { Worms, type Worm } from '../world/worms.ts';
import type { Controls } from '../core/controls.ts';
import type { Sound } from '../core/audio.ts';
import { damp, wrapAngle } from '../core/noise.ts';
import { Life, type Saved } from './life.ts';
import { Hunter, type Prey } from './hunter.ts';
import type { Journal } from './journal.ts';
import { $, type Hud } from '../ui/hud.ts';

const FULL = olenoides.half * 2, touch = matchMedia('(pointer: coarse)').matches;
const key = (code: string, button: string) => (touch ? `<b>${button}</b>` : `<b>${code}</b>`);

/** One life on the sea floor: ties the rules to the animals, the mud and the screen. */
export class Play {
  readonly player: Walker; readonly life: Life; readonly worms: Worms;
  readonly hunters: { body: Walker; mind: Hunter; order: Input; steps: number }[] = [];
  readonly sheds: THREE.Group[] = [];
  onSave: () => void = () => {};
  private meal: Worm | null = null; private bites = 0; private finish = 0; private time = 0; private told = new Set<string>(); private caught: THREE.Vector3 | null = null; private hidden = false; private emerge = 0;
  private husk = new THREE.MeshPhysicalNodeMaterial({ color: 0xb59a68, roughness: 0.6, transparent: true, opacity: 0.62, side: THREE.DoubleSide });

  constructor(private scene: THREE.Scene, private terrain: Terrain, silt: Silt, private rocks: Obstacle[], private limit: Limit, private controls: Controls, private hud: Hud, private sound: Sound, private journal: Journal, texture: number, saved: Partial<Saved> | null) {
    this.life = new Life(saved); this.player = new Walker(olenoides, terrain, silt.puff, texture); scene.add(this.player.group);
    this.worms = new Worms(terrain, 44, rocks); scene.add(this.worms.group);
    for (let i = 0; i < 2; i++) { const body = new Walker(sidneyia, terrain, silt.puff, texture); scene.add(body.group); this.hunters.push({ body, mind: new Hunter(), order: { x: 0, z: 0, run: false, swim: false, dig: false }, steps: 0 }); }
    $('again').onclick = () => { if (!this.life.alive) this.begin(); else this.closeCard(); };
    this.begin(true);
  }

  /** Starts, or restarts, from the last moult. */
  begin(first = false): void {
    const { player, life } = this; life.restart(); this.emerge = 0; this.meal = null; this.caught = null; this.bites = 0;
    let x = 0, z = 0, yaw = 0.5;
    if (!first) for (let k = 0; k < 40; k++) { const a = Math.random() * 6.28, r = 15 + Math.random() * 60; x = Math.cos(a) * r; z = Math.sin(a) * r; yaw = Math.random() * 6.28; if (!this.rocks.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 5)) break; }
    player.size = life.length / FULL; player.place(x, z, yaw); player.group.visible = true; this.controls.reset(yaw); this.worms.offer(x, z, 4);
    this.hunters.forEach((h, i) => {
      const a = yaw + Math.PI * (0.75 + i * 0.5), r = 62 + i * 14, d = Math.max(1, Math.hypot(x + Math.sin(a) * r, z + Math.cos(a) * r) / 95);
      h.body.place((x + Math.sin(a) * r) / d, (z + Math.cos(a) * r) / d, a); h.mind.begin(h.body.position.x, h.body.position.z);
    });
    this.closeCard(); this.told.delete('worm');
  }

  private closeCard(): void { document.body.classList.remove('card'); $('view').focus(); }
  private card(title: string, html: string, button: string): void { $('cardtitle').textContent = title; $('cardtext').innerHTML = html; $('again').textContent = button; document.body.classList.add('card'); }
  private once(name: string): boolean { if (this.told.has(name)) return false; this.told.add(name); return true; }

  update(dt: number): void {
    const { player, life, controls, hud, journal, worms } = this; this.time += dt;
    const alive = life.alive, want = alive ? controls.read() : { x: 0, z: 0, run: false, swim: false, dig: false };
    const playing = controls.enabled, trying = alive && controls.holding('KeyF', 'moult');
    const still = life.ready && trying && player.altitude < 0.3; if (still || this.meal) { want.x *= still ? 0 : 0.15; want.z *= still ? 0 : 0.15; want.dig = false; want.swim = want.swim && !still; }

    // Growth, softness and wounds.
    if (playing) life.update(dt);
    const old = player.size, split = life.moult(dt, still);
    if (split) this.moulted(old);
    player.size = life.length / FULL; player.soft.value = life.soft; player.scar.value = damp(player.scar.value, life.scar, 6, dt); player.tremble = life.moulting;
    player.pace = (1 - 0.38 * life.soft) * (1 - 0.18 * life.wound) * (life.grace > 0 && life.wound > 0 ? 1.45 : 1); // a burst of speed just after a bite
    if (this.emerge > 0) { this.emerge -= dt; const v = life.length * 1.05; player.velocity.x = Math.sin(player.yaw) * v; player.velocity.z = Math.cos(player.yaw) * v; want.x = want.z = 0; }
    if (alive) player.update(dt, want, this.limit); else this.carried(dt);

    // Food.
    const digging = player.digging > 0.5, me = { x: player.position.x, z: player.position.z, yaw: player.yaw, length: life.length, digging };
    if (!playing) me.digging = false;
    const found = worms.update(dt, me, this.meal, this.eye);
    if (found) { journal.learn('ottoia', 1); if (this.once('worm')) hud.tip('A young <i>Ottoia</i>. Walk onto it to feed.', 5); }
    if (!this.meal && alive && player.altitude < 0.4 && !digging) { this.meal = worms.within(me.x + Math.sin(me.yaw) * life.length * 0.12, me.z + Math.cos(me.yaw) * life.length * 0.12, life.length * 0.33 + 0.35); this.bites = 0; }
    if (this.meal) {
      const m = this.meal; if (!alive || want.swim || Math.hypot(m.x - me.x, m.z - me.z) > life.length * 0.6 + 1) this.meal = null;
      else { m.left -= dt / 1.7; if (1 - m.left > this.bites * 0.34) { this.bites++; this.sound.cue('eat'); } if (m.left <= 0) { worms.eaten(m); this.meal = null; this.fed(); } }
    }
    player.feeding = damp(player.feeding, this.meal ? 1 : 0, 8, dt);

    // Hunters.
    this.hidden = alive && !digging && player.altitude < 0.2 && Math.hypot(player.velocity.x, player.velocity.z) < 0.5 && this.terrain.depth(me.x, me.z) > 0.3;
    const prey: Prey = { x: me.x, z: me.z, altitude: player.altitude, length: life.length, speed: Math.hypot(player.velocity.x, player.velocity.z), digging, hidden: this.hidden, soft: life.soft > 0.15, wanted: playing && life.hunted && life.grace <= 0 };
    let threat = 0, angle = 0;
    for (const h of this.hunters) {
      const b = h.body, before = h.mind.mood, d = Math.hypot(b.position.x - me.x, b.position.z - me.z);
      const o = h.mind.update(dt, { x: b.position.x, z: b.position.z, yaw: b.yaw, half: sidneyia.half, radius: sidneyia.width * 0.82 }, prey, this.rocks);
      h.order.x = o.x; h.order.z = o.z; h.order.run = o.run; b.feeding = damp(b.feeding, h.mind.mood === 'eat' ? 1 : 0, 5, dt); b.group.visible = b.position.distanceTo(this.eye) < 170; b.update(dt, h.order, this.limit, b.group.visible);
      if (playing && d < 26 + life.length && this.onScreen(b.position)) { journal.learn('sidneyia', 1); if (this.once('sidneyia')) hud.tip(life.hunted ? '<i>Sidneyia</i>. It eats small trilobites. Keep your distance.' : '<i>Sidneyia</i>. You are too big for it now, while your shell is hard.', 6); }
      if (before !== h.mind.mood) {
        if (h.mind.mood === 'notice') { this.sound.cue('danger'); journal.learn('sidneyia', 1); hud.tip('<i>Sidneyia</i> has noticed you. Run for the sponges, swim, or lie still in mud you have dug.', 6); }
        if (h.mind.mood === 'chase') journal.learn('sidneyia', 2);
        if (before === 'chase' && (h.mind.mood === 'search' || h.mind.mood === 'rest')) { hud.tip(h.mind.mood === 'search' ? 'It has lost you. Stay out of sight.' : 'It has run out of breath. Move on while you can.', 4); if (this.hunters.reduce((n, x) => n + x.mind.escaped, 0) >= 2) journal.learn('sidneyia', 3); }
      }
      if (o.strike) this.struck(h);
      if (h.steps !== b.steps) { h.steps = b.steps; if (d < 45 && b.steps % 2 === 0) this.sound.step(1.5 * (1 - d / 45), 0.22); }
      const level = h.mind.mood === 'chase' ? 1 : h.mind.mood === 'notice' ? 0.75 : h.mind.mood === 'search' ? 0.35 : 0;
      if (level > threat) { threat = level; angle = Math.atan2(b.position.x - me.x, b.position.z - me.z); }
    }
    this.show(dt, threat, angle);
    for (const s of this.sheds) if ((s.userData.age += dt) > 240) { this.scene.remove(s); this.sheds.splice(this.sheds.indexOf(s), 1); break; }
    if (life.soft === 0 && life.stage > 0 && this.once('hard' + life.stage)) { if (this.time > 5) hud.tip('Your new shell has hardened.', 4); journal.learn('olenoides', 3); if (life.adult && this.finish === 0) this.finish = 2.5; }
    if (this.finish > 0 && (this.finish -= dt) <= 0) { this.finish = -1; this.card('Fully grown', `<p>You are ${life.now.length} cm long, close to the largest <i>Olenoides</i> known. You ate ${life.eaten} worms and were eaten ${life.deaths === 1 ? 'once' : `${life.deaths} times`} on the way.</p><p>This is where this build ends. <i>Sidneyia</i> will leave you alone now, so you can keep exploring.</p>`, 'Keep exploring'); }
  }

  /** Set by the main loop, so that nothing here needs the camera itself. */
  eye = new THREE.Vector3(); onScreen: (p: THREE.Vector3) => boolean = () => true;

  private fed(): void {
    const { life, journal } = this; life.eat(); journal.learn('ottoia', 1); journal.learn('ottoia', 2); journal.learn('olenoides', 2); if (life.eaten >= 5) journal.learn('ottoia', 3);
    if (life.ready) { this.sound.cue('find'); this.hud.tip(`You have outgrown your shell. Find shelter, then hold ${key('F', 'Moult')} to shed it.`, 9); }
    this.onSave();
  }

  private moulted(size: number): void {
    const { player, life } = this; player.size = size; this.sound.cue('crack');
    const s = player.shed(this.husk); s.userData.age = 0; this.scene.add(s); this.sheds.push(s);
    // It climbs out forwards, leaving the empty shell behind it.
    this.emerge = 1.2;
    this.hud.toast(`<b>Moulted</b> You are now ${life.now.length} cm long.`); this.hud.tip('Your new shell is soft. One bite would kill you, so hide until it hardens.', 8); this.onSave();
  }

  private struck(h: { body: Walker; mind: Hunter }): void {
    const { life, player } = this, result = life.bite(); if (result === 'safe') return;
    this.sound.cue('crack'); this.journal.learn('sidneyia', 2); this.journal.learn('sidneyia', 3); this.meal = null; h.mind.feed(result === 'hurt' ? 5.5 : 14);
    document.body.classList.remove('hit'); void document.body.offsetWidth; document.body.classList.add('hit');
    if (result === 'hurt') {
      const a = Math.atan2(player.position.x - h.body.position.x, player.position.z - h.body.position.z); player.velocity.x += Math.sin(a) * 16; player.velocity.z += Math.cos(a) * 16;
      this.hud.tip('It bit a piece out of your shell. Another bite before you heal would kill you. Get away!', 7);
    } else {
      this.caught = new THREE.Vector3(); this.hunter = h.body;
      const soft = life.soft > 0.15;
      setTimeout(() => { if (!life.alive) this.card('Eaten by Sidneyia', `<p>${soft ? 'Your new shell was still soft. Moulting was one of the most dangerous moments in a trilobite’s life.' : 'Two bites were too many.'}</p><p>We know <i>Sidneyia</i> ate trilobites because pieces of them are still inside its fossils, collected in a pocket near the end of the gut.</p><p class="proof"><b class="fossil">Fossil evidence</b><a href="https://doi.org/10.1016/j.asd.2015.09.003" target="_blank" rel="noopener">Zacaï and others, 2016</a></p>`, life.stage ? 'Start again from your last moult' : 'Start again'); }, 2200);
    }
    this.onSave();
  }
  private hunter: Walker | null = null;

  /** The end: held under the hunter's head, between its spiny leg bases. */
  private carried(dt: number): void {
    const h = this.hunter, p = this.player; if (!h || !this.caught) return;
    const x = h.position.x + Math.sin(h.yaw) * 2.6, z = h.position.z + Math.cos(h.yaw) * 2.6;
    p.position.x = damp(p.position.x, x, 5, dt); p.position.z = damp(p.position.z, z, 5, dt); p.velocity.set(0, 0, 0); p.stamina = 1;
    p.update(dt, { x: 0, z: 0, run: false, swim: false, dig: false }, () => {}); p.tremble = 0;
  }

  private show(dt: number, threat: number, angle: number): void {
    const { hud, life, player, controls } = this;
    hud.text('stage', `${life.now.name}, ${life.length.toFixed(1)} cm`); hud.bar('growth', life.moulting > 0 ? life.moulting : life.full); hud.flag('growbar', 'ready', life.ready);
    hud.text('state', life.moulting > 0 ? 'Shedding your shell' : life.soft > 0 ? `Soft shell: ${Math.ceil(life.soft * 25)} s` : life.wound > 0 ? `Wounded: ${Math.ceil(life.wound * 45)} s` : this.hidden ? 'Hidden' : life.ready ? 'Ready to moult' : life.adult ? 'Fully grown' : `Food ${life.food} of ${life.now.food}`);
    hud.flag('state', 'bad', life.soft > 0 || life.wound > 0); hud.flag('state', 'good', this.hidden && life.soft === 0 && life.wound === 0);
    hud.flag('moult', 'show', life.ready); hud.bar('stamina', player.stamina); hud.flag('effort', 'show', player.stamina < 0.98);
    hud.threat(-wrapAngle(angle - (controls.yaw + Math.PI)), life.alive ? threat : 0);
    if (controls.enabled) {
      if (life.ready) hud.tip(`Find shelter, then hold ${key('F', 'Moult')} to shed your shell.`);
      else if (life.eaten === 0) hud.tip(`Amber specks rise from a buried worm. Stand on them and hold ${key('E', 'Dig')}.`);
      else if (threat === 0) hud.tip('');
      hud.update(dt);
    }
  }
}
