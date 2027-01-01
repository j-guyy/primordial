import * as THREE from 'three/webgpu';
import { clamp, damp, wrapAngle } from '../core/noise.ts';
import { Swimmer, type Fins } from '../creature/swimmer.ts';
import { $ } from '../ui/hud.ts';
import type { HunterId, ShaleCompany } from '../world/cleveland.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import { Life, type Saved, type Stage } from './life.ts';
import { Breath, metres, SEA, SURFACE } from './shale-sea.ts';

export const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>', named = (id: string): string => `<i>${id[0].toUpperCase()}${id.slice(1)}</i>`, plainly = (id: string): string => `${id[0].toUpperCase()}${id.slice(1)}`;

/** What the lives in the sea over Cleveland share: air held in the dead water, hunters that come and give up, and the bars. One unit is ten centimetres. */
export abstract class ShaleLife extends Chapter<ShaleCompany> {
  readonly life: Life; readonly player: Swimmer; override readonly roam: { near: number; far: number; edge: number } = { near: 120, far: 560, edge: SEA }; readonly breath = new Breath(); protected clock = 0; protected pressed = false; protected done: boolean; protected finish = -1; protected laid = -1; readonly fins: Fins; readonly full: number; protected shelter = 0; private told2 = 0; private climb: number; /** Thrown off its course by a blow. */ protected knock = new THREE.Vector3();
  constructor(sea: Sea<ShaleCompany>, saved: Partial<Saved> | null, stages: Stage[], fins: Fins, full: number) { super(sea); this.fins = { ...fins }; this.climb = fins.climb; this.full = full; this.life = new Life(saved, stages); this.done = this.life.adult; this.player = new Swimmer(this.fins, sea.terrain, sea.solids); }
  /** Whether it is down in the dead water. */ get dark(): boolean { return this.player.position.y < this.sea.community.lid - this.life.length * 0.06; }
  /** What is said once it has been caught. */ protected abstract caught(who: HunterId): string;
  /** What to lose hold of when it is bitten or dies. */ protected abstract letGo(): void;
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow(this.life.length / 9, 0.8), steps: 0, weight: 0, digging: 0, swimming: clamp(p.speed / (this.fins.cruise * Math.sqrt(p.size))) }; }
  get dangers() { const p = this.player; return [this.threat(p.position, p.speed + 2, this.life.length * 0.6)]; }
  protected get mouth(): Spot { const q = this.player, L = this.life.length * 0.45, c = Math.cos(q.pitch); return { x: q.position.x + Math.sin(q.yaw) * L * c, y: q.position.y + Math.sin(q.pitch) * L, z: q.position.z + Math.cos(q.yaw) * L * c }; }
  protected far(o: Spot): number { const p = this.player.position; return Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z); }

  /** Swims by the keys, and stays in the water. A dash straight up or down goes as fast as one ahead. */
  protected swim(dt: number, playing: boolean, steer = true): void {
    const { player: q, sea } = this, p = q.position, i = sea.controls.read(), on = playing && steer; const up = on ? (i.swim ? 1 : 0) - (i.dig ? 1 : 0) : 0, idle = Math.hypot(i.x, i.z) < 0.05, steep = on && up !== 0 && sea.controls.dash; this.fins.climb = this.climb * (!q.dashing || up === 0 ? 1 : this.life.length < 9 ? 1.6 : 0.62) * (this.dark && up > 0 && this.breath.left < 0.55 ? 1.5 : 1); q.update(dt, on ? { x: steep ? (idle ? Math.sin(q.yaw) * 0.25 : i.x * 0.6) : i.x, z: steep ? (idle ? Math.cos(q.yaw) * 0.25 : i.z * 0.6) : i.z, up, dash: sea.controls.dash } : { x: 0, z: 0, up: 0, dash: false }, sea.near); p.addScaledVector(this.knock, dt); this.knock.multiplyScalar(Math.exp(-2.4 * dt)); const top = SURFACE - 3 - this.life.length * 0.13; if (p.y > top) { p.y = damp(p.y, top, 12, dt); q.velocity.y = Math.min(0, q.velocity.y); }
  }
  /** Instinct: close to what it is after and headed for it, it swims a little towards it by itself. */
  protected homing(t: Spot | null, reach: number, strength: number, dt: number): void { const q = this.player, p = q.position, m = this.mouth; if (!t) return; const dx = t.x - m.x, dy = t.y - m.y, dz = t.z - m.z, d = Math.hypot(dx, dy, dz), off = Math.abs(wrapAngle(Math.atan2(t.x - p.x, t.z - p.z) - q.yaw)); if (d > reach || d < 0.3 || (off > 1 && Math.hypot(t.x - p.x, t.z - p.z) > this.life.length * 0.7)) return; const k = Math.min(1, (strength * dt) / d); p.x += dx * k; p.y += dy * k; p.z += dz * k; }
  /** Headed for it at a dash from farther off, it finds the height of its prey by itself, so that the player only has to steer. */
  protected levelling(t: Spot | null, reach: number, speed: number, dt: number): void { const q = this.player, p = q.position; if (!t) return; const flat = Math.hypot(t.x - p.x, t.z - p.z), dy = t.y - p.y; if (flat > reach || Math.abs(dy) > reach * 0.55 || Math.abs(wrapAngle(Math.atan2(t.x - p.x, t.z - p.z) - q.yaw)) > 0.6) return; p.y += clamp(dy * 2.4, -speed, speed) * dt; }
  protected look(dt: number, pitch: number): void { const c = this.sea.controls, p = this.player.position; c.under = -0.62; c.tilt(pitch - 0.24 * clamp(this.player.velocity.y / (this.fins.climb * Math.sqrt(this.player.size)), -1, 1), dt); const most = Math.asin(clamp((SURFACE - 4 - p.y) / Math.max(8, c.distance), 0.02, 1)); if (c.pitch > most) c.pitch = damp(c.pitch, most, 7, dt); }
  protected breathe(dt: number): void {
    const { sea, life } = this, inside = this.dark, was = this.breath.left, out = this.breath.update(dt * (inside ? 1 : 1), inside), now = this.breath.left; if (!inside) return;
    if (this.once('inside')) sea.hud.tip('This water is dead: there is no oxygen in it. You hold your breath. Hunters do not follow you here, but do not stay long.', 6); if (was > 0.55 && now <= 0.55) { sea.sound.cue('danger'); sea.hud.tip('Your breath is running out. Up!', 2.5); } if (!out) return; if (life.grace > 0) { this.breath.left = 0.05; return; } this.letGo(); life.die(); this.hit(); this.onSave();
    this.after(() => { if (!life.alive) this.card('Out of breath', `<p>The water down here holds no oxygen, and the way up was too long.</p><p>Nearly all fossils of this sea lie in black shale, the mud of a sea floor without oxygen. That it reached up so high, and that animals could hold out in it for a moment, is our guess.</p>${GUESS}`, life.stage ? 'Start again from this size' : 'Start again'); }, 1.4);
  }
  /** The way out of the dead water. */ protected refuge(): { way: number; label: string; plain: boolean } | null { return this.dark && this.breath.left < 0.5 ? { way: this.player.yaw, label: 'Up, out of the dead water', plain: true } : null; }
  /** How to get away from this hunter, for the first time it comes. */
  protected escape(who: HunterId): string { void who; return this.life.length < 16 ? 'Hide in the garden under a log, or hold your breath and dive into the black water.' : 'Hold your breath and dive into the black water, or dash aside when it rushes.'; }
  protected listen(able: boolean): void {
    const { sea, player, life } = this, C = sea.community, { hud, sound, journal } = sea, p = player.position;
    for (const n of C.news.splice(0)) {
      const id = n.who, seen = this.onScreen(new THREE.Vector3(n.at.x, n.at.y, n.at.z)); if (n.what === 'caught' && seen) { journal.learn(id, 1); journal.learn(id, 2); } if (!able) continue;
      switch (n.what) {
        case 'seen': sound.cue('danger'); journal.learn(id, 1); hud.tip(this.once(`seen ${id}`) ? `${named(id)} has seen you. ${this.escape(id)}` : `${named(id)} is after you.`, this.told.has(`again ${id}`) ? 2.5 : 6); this.told.add(`again ${id}`); break;
        case 'rears': sound.cue('danger'); sound.step(1.8, 0.5); hud.tip(`It is about to rush. ${touch ? 'Use' : 'Press'} ${key('Shift', this.buttons.dash)} and dash aside!`, 2); break;
        case 'miss': sound.step(1.4, 0.9); if (this.once('dodged')) hud.tip('It shot past you. Get out of its sight before it comes round again!', 3.5); break;
        case 'quit': case 'left': if (this.once(`left ${id}`)) hud.tip(`${named(id)} has given up on you, and looks for others.`, 4); journal.learn(id, 2); break;
        case 'bite': this.struck(id, n.at); break;
      }
    }
    const t = C.threat; this.compass(Math.atan2(t.at.x - p.x, t.at.z - p.z), able && life.alive ? t.level * (this.shelter > 0 || this.dark ? 0.45 : 1) : 0); if (able && this.dark && this.breath.left < 0.45 && ++this.told2 % 30 === 0) sound.step(0.9, 0.7);
  }
  protected struck(who: HunterId, from: Spot): void {
    const { life, sea, player } = this, C = sea.community, p = player.position, bite = life.bite(); if (bite === 'safe') return; this.hit(); sea.sound.cue('crack'); C.dismiss(); this.letGo(); C.bleed(p, 9, life.length * 0.4); C.churn(p, 12, life.length); this.knock.set(p.x - from.x, (p.y - from.y) * 0.4, p.z - from.z).normalize().multiplyScalar(60 + life.length); player.stamina = Math.max(player.stamina, 0.8); sea.journal.learn(who, 2);
    if (bite === 'hurt') { sea.hud.tip(`${named(who)} bit you, and you tore yourself away. A second bite before that heals would be the end.`, 6); return; } this.onSave(); this.after(() => { if (!life.alive) this.card(`Caught by ${plainly(who)}`, `${this.caught(who)}${GUESS}`, life.stage ? 'Start again from this size' : 'Start again'); }, 1.3);
  }
  protected ate(worth: number): void { const { life, sea } = this; life.eat(worth); sea.sound.cue('eat'); sea.journal.learn(this.id, 1); if (life.eaten > 9) sea.journal.learn(this.id, 2); this.onSave(); }

  /** The bars and the words under them. `second` is what the bar under the one for growing shows, if there is one. */
  protected bars(dt: number, playing: boolean, growth: number, second: { label: string; level: number } | null, state: string, good: boolean, bad: boolean, tip: string): void {
    const { life, player, sea: { hud } } = this, inside = this.dark, label = $('energy').firstChild!, b = inside || this.breath.left < 0.97 ? { label: 'Breath', level: this.breath.left } : second, word = b?.label ?? 'Breath'; if (label.nodeValue !== word) label.nodeValue = word;
    hud.text('stage', `${life.now.name}, ${metres(life.length)}`); hud.bar('growth', life.adult ? life.goal : growth); hud.flag('growbar', 'ready', false); hud.flag('energy', 'show', playing && life.alive && !!b); hud.flag('energy', 'low', !!b && b.level < 0.4); hud.bar('fuel', b?.level ?? 1); hud.flag('moult', 'show', playing && touch); const B = $('moult'); if (B.textContent !== this.buttons.action) B.textContent = this.buttons.action;
    const hurt = life.wound > 0; hud.text('state', hurt ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : inside ? 'In dead water, holding your breath' : state); hud.flag('state', 'bad', hurt || bad || (inside && this.breath.left < 0.45)); hud.flag('state', 'good', (good || inside) && !hurt && !bad); hud.bar('stamina', player.stamina); hud.flag('effort', 'show', player.stamina < 0.98); if (!playing) return; hud.tip(tip); hud.update(dt);
  }
}
