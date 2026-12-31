import * as THREE from 'three/webgpu';
import { closest, key, type Sea } from './chapter.ts';
import { Life, type Saved } from './life.ts';
import { HENNINGSMOENICARIS_STAGES, mm, Stare } from './tiny.ts';
import { TinyLife } from './tiny-life.ts';
import type { Oars, Pull } from '../creature/darter.ts';
import { tinyFlock } from '../creature/orsten.ts';
import type { Shallows } from '../world/orsten.ts';
import type { Tiny } from '../world/tinies.ts';
import { LEAN } from '../core/controls.ts';
import { clamp, damp, smooth, wrapAngle } from '../core/noise.ts';

const OARS: Oars = { cruise: 34, dart: 230, turn: 5, climb: 24, keel: 0.14, ceiling: 170, stop: 9, beat: 2.2, jerk: 0.5, cost: 0.34, rest: 4.5, bulk: { front: 0.5, back: 0.45, wide: 0.3, tall: 0.2 } };
/** The largest prey, as a share of its own length. */
const BITE = 0.78;
/** The size from which its eyes stay fixed after a catch, and the one from which it takes shelled prey. What it could do at each size is our guess. */
const TWICE = 1, SHELLS = 2, KEEN = 3.2;

/** One life as Henningsmoenicaris: hold still, let both eyes measure the distance, and take the prey in one dart. */
export class HenningsmoenicarisLife extends TinyLife {
  readonly id = 'henningsmoenicaris'; readonly buttons = { swim: 'Rise', dig: 'Sink', action: 'Grab', dash: 'Dart' }; readonly keys = 'F grab, Shift dart, Space rise, E sink'; readonly life: Life; readonly stare = new Stare();
  private art = tinyFlock('henningsmoenicaris', 1, 1.5); private ring: THREE.Mesh; private prey: Tiny | null = null; private grab = 0; private rest = 0; private pressed = false; private hit2 = 0; private target: Tiny | null = null; /** Whether the prey is close enough for one dart. */ inReach = false; private paint = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false });

  constructor(sea: Sea<Shallows>, saved: Partial<Saved> | null) {
    super(sea, 'henningsmoenicaris', 25, OARS); this.life = new Life(saved, HENNINGSMOENICARIS_STAGES); this.done = this.life.adult; this.ring = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48), this.paint); this.ring.renderOrder = 5; this.ring.visible = false; this.root.add(this.art.mesh, this.ring); this.begin(true);
  }
  override forage() { return closest(this.player.position, this.sea.community.small.list.filter((t) => t.gone <= 0 && t.y > -900 && this.fits(t))); }
  protected override freshest() { return this.life.stage === SHELLS ? closest(this.player.position, this.sea.community.small.list.filter((t) => t.gone <= 0 && t.y > -900 && t.id === 'hesslandona' && this.fits(t))) : null; }
  /** Small enough, or a shelled one that has not shut itself. */
  private fits(t: Tiny): boolean { return t.length <= this.life.length * BITE || (t.id === 'hesslandona' && this.life.stage >= SHELLS && t.length <= this.life.length * 1.35); }
  private open(t: Tiny): boolean { return t.id !== 'hesslandona' || t.act < 0.35 || t === this.target; }
  /** Seconds that its eyes stay fixed after a catch. */ private keen = 0;
  protected override get bite(): number { return this.life.length * BITE; }
  protected settle(): void {
    // For a first catch, something small hangs in the water not far ahead.
    const p = this.player, q = p.position, a = p.yaw - LEAN, r = this.reach * 1.1, t = this.sea.community.small.list.find((t) => t.id === 'rehbachiella' && t.length <= this.life.length * BITE); if (t) { t.x = q.x + Math.sin(a) * r; t.z = q.z + Math.cos(a) * r; t.high = Math.max(24, p.altitude); t.y = q.y - p.altitude + t.high; t.gone = 0; t.timer = 3; }
    this.stare.sharp = this.keen = 0; this.prey = this.target = null; this.grab = this.rest = 0;
  }
  /** How far one dart carries, and so how far a prey may be. */
  get reach(): number { return (OARS.dart * Math.sqrt(this.player.size)) / 4.6 * 0.86 + this.life.length * 0.45; }

  protected steer(_dt: number, playing: boolean): Pull {
    const c = this.sea.controls, i = c.read(), p = this.player, press = playing && c.holding('KeyF', 'moult');
    if (press && !this.pressed && this.rest <= 0 && this.grab <= 0) {
      if (this.prey) { const t = this.prey; p.yaw = Math.atan2(t.x - p.position.x, t.z - p.position.z); p.pitch = clamp(Math.atan2(t.y - p.position.y, Math.hypot(t.x - p.position.x, t.z - p.position.z)), -0.9, 0.9); }
      if (p.stamina < OARS.cost) p.stamina = OARS.cost; p.shoot(); this.target = this.prey; this.grab = 0.62; this.sea.sound.step(1.6, 1.7);
    }
    this.pressed = press; if (this.grab > 0) return { x: 0, z: 0, up: 0, dart: false }; const tired = this.rest > 0 ? 0.55 : 0; return { x: i.x, z: i.z, up: (i.swim ? 1 : 0) - (i.dig ? 1 : 0), dart: c.dash && !tired, held: Math.max(tired, this.inFluff ? 0.35 : 0), sink: Math.hypot(i.x, i.z) < 0.05 ? 0.7 : 0, bury: i.dig ? this.life.length * 0.12 : 0 };
  }

  protected act(dt: number, playing: boolean): void {
    const { life, player, sea } = this, p = player.position, C = sea.community, floor = sea.terrain.height(p.x, p.z), dim = smooth(34, 6, p.y - floor) * 0.9, sees = this.stare.update(dt, player.speed + player.burst + Math.abs(player.velocity.y), Math.max(dim, C.storm.dark)), range = this.reach * 1.9 * (this.keen > 0 ? 1 : sees); if (this.keen > 0) { this.keen -= dt; this.stare.sharp = 1; } this.rest = Math.max(0, this.rest - dt); this.hit2 = Math.max(0, this.hit2 - dt);
    // The nearest thing small enough, roughly ahead: its eyes looked over almost everything but what was behind.
    let best: Tiny | null = null, near = range; if (life.alive && playing && this.grab <= 0 && this.rest <= 0) for (const t of C.small.list) { if (t.gone > 0 || !this.fits(t) || !this.open(t)) continue; const d = Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z); if (d < near && Math.abs(wrapAngle(Math.atan2(t.x - p.x, t.z - p.z) - player.yaw)) < 2.6) { near = d; best = t; } }
    if (this.grab <= 0) this.prey = this.stare.sharp > (this.prey ? 0.3 : 0.5) ? best : null; this.inReach = !!this.prey && near < this.reach;
    if (this.prey && playing && !this.sea.controls.paused) { const q = this.prey, far = clamp(near / this.reach, 0.3, 2.2); this.ring.visible = true; this.ring.position.set(q.x, q.y, q.z); this.ring.lookAt(this.eye); this.ring.scale.setScalar(q.length * (0.5 + 0.55 * Math.max(0, far - 0.75)) + life.length * 0.12); this.paint.color.set(this.inReach ? 0x9cf0b0 : 0xffc46b); this.paint.opacity = 0.75 * clamp((this.stare.sharp - 0.5) * 2.4); sea.journal.learn(q.id, 1); } else this.ring.visible = false;
    if (this.grab > 0) {
      this.grab -= dt; const mouth = new THREE.Vector3(Math.sin(player.yaw) * Math.cos(player.pitch), Math.sin(player.pitch), Math.cos(player.yaw) * Math.cos(player.pitch)).multiplyScalar(life.length * 0.38).add(p); const got = C.small.list.find((t) => t.gone <= 0 && this.fits(t) && this.open(t) && Math.hypot(t.x - mouth.x, t.y - mouth.y, t.z - mouth.z) < life.length * (t === this.target ? 0.75 : 0.4) + t.length * 0.5);
      if (this.target && this.target.gone <= 0) { const t = this.target, k = 1 - Math.exp(-9 * dt), flat = Math.hypot(t.x - p.x, t.z - p.z); player.yaw += wrapAngle(Math.atan2(t.x - p.x, t.z - p.z) - player.yaw) * k; player.pitch += (clamp(Math.atan2(t.y - p.y, flat), -0.9, 0.9) - player.pitch) * k; p.y += clamp(t.y - p.y, -20 * dt, 20 * dt); }
      if (got) { C.small.take(got); this.grab = 0; player.burst *= 0.2; this.hit2 = 1.1; sea.sound.cue('eat'); if (got.id !== this.id) { sea.journal.learn(got.id, 1); sea.journal.learn(got.id, 2); } const again = this.keen > 0, shelled = got.id === 'hesslandona' && got.length > life.length * BITE; if (life.stage === TWICE ? again : shelled) this.lesson.used(); if (again && life.stage < 3) sea.hud.toast('<b>Two in a row</b> The second one counts double.', 3);
        const quick = life.stage >= TWICE; this.fed(again || shelled ? 2 : 1); this.state = 'Eating'; this.keen = quick && !again ? KEEN : 0; this.rest = quick && !again ? 0.2 : 0.7; }
      else if (this.grab <= 0) { this.rest = 1; this.keen = 0; C.small.scare(p, this.reach * 1.1); if (playing && this.once('miss')) sea.hud.tip('Missed, and now everything close by is alarmed. Rest for a moment, then hold still again.', 5); }
    }
    this.state = this.hit2 > 0 ? 'Eating' : this.rest > 0 ? 'Catching its breath' : this.prey ? (this.inReach ? 'Close enough to grab' : `Too far: ${mm(near)} away`) : this.stare.sharp > 0.3 && this.stare.sharp < 0.6 ? 'Looking' : '';
    this.effort = damp(this.effort, player.darting ? 1.3 : 0.25 + clamp(player.speed / 25) * 0.7, 8, dt); this.art.set(0, p, life.length, player.yaw, player.pitch, player.phase, life.alive ? this.effort : 0.03, this.grab > 0 || this.hit2 > 0.5 ? 1 : this.stare.sharp * 0.45, clamp(player.turn * 0.05, -0.2, 0.2));
  }
  private effort = 0.4;
  protected advice(threat: number): string {
    const l = this.life; if (threat > 0.3) return ''; if (l.eaten > 0 && l.stage > 0) return '';
    if (this.inReach) return `The ring is green: grab it with ${key('F', 'Grab')}.`; if (this.prey) return 'Your two eyes have measured the distance. The ring is orange, so swim slowly towards it until it turns green.';
    if (this.player.altitude < 22) return 'It is too dark to see well so close to the mud. Rise a little.'; return this.stare.sharp > 0.55 ? 'Nothing small enough in sight. Swim on, then hold still and look again.' : 'Let go of every key and hold still. Your eyes need a moment to work out how far away things are.';
  }
  protected override news(): string { return ' Bigger prey is within your power now.'; }
  protected adult(): void {
    this.grown(`<p>You are ${mm(this.life.now.length)} long, the size that one broken piece of a body hints at. The complete ones are 1 mm or smaller.</p><p>With an eye on each long stalk, you could see almost all the way round, and judge how far away a thing was. We made you a hunter because of that. Nobody has found your last meal.</p>${this.proof({ text: 'The eyes had fewer than 200 facets each and worked in daylight, probably up near the surface.', evidence: 'inferred', source: ['Schoenemann and others, 2012', 'https://doi.org/10.1098/rspb.2011.1888'] })}`, 'Keep hunting');
  }
}
