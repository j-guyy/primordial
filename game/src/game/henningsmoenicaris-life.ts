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
/** The largest prey, as a share of its own length; the youngest takes on nearly everything its own size. Our guess. */
const BITE = 0.78, YOUNG = 0.95;
/** The size from which its eyes stay fixed after a catch, and the one from which it takes shelled prey. What it could do at each size is our guess. */
const TWICE = 1, SHELLS = 2, KEEN = 3.2;

/** One life as Henningsmoenicaris: hold still, let both eyes measure the distance, and take the prey in one dart. */
export class HenningsmoenicarisLife extends TinyLife {
  readonly id = 'henningsmoenicaris'; readonly buttons = { swim: 'Rise', dig: 'Sink', action: 'Grab', dash: 'Dart' }; readonly keys = 'F grab, Shift dart, Space rise, E sink'; readonly life: Life; readonly stare = new Stare();
  private art = tinyFlock('henningsmoenicaris', 1, 1.5); private ring: THREE.Mesh; /** What it could look at next: thin, pale rings that say what is small enough to eat. */ private hints: THREE.Mesh[]; private pale = new THREE.MeshBasicNodeMaterial({ color: 0xf3ead2, transparent: true, opacity: 0.42, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false }); /** The one that it is looking at, measured or not. */ private mark: Tiny | null = null; private spot = new THREE.Vector3(); /** Seconds since its last catch. */ private dry = 0; private prey: Tiny | null = null; private grab = 0; private rest = 0; private pressed = false; private hit2 = 0; private target: Tiny | null = null; /** Whether the prey is close enough for one dart. */ inReach = false; private paint = new THREE.MeshBasicNodeMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false });

  constructor(sea: Sea<Shallows>, saved: Partial<Saved> | null) {
    super(sea, 'henningsmoenicaris', 25, OARS); this.life = new Life(saved, HENNINGSMOENICARIS_STAGES); this.done = this.life.adult; this.ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1, 56), this.paint); this.ring.renderOrder = 5; this.ring.visible = false; const thin = new THREE.RingGeometry(0.955, 1, 40); this.hints = [0, 1].map(() => { const m = new THREE.Mesh(thin, this.pale); m.renderOrder = 5; m.visible = false; return m; }); this.root.add(this.art.mesh, this.ring, ...this.hints); this.begin(true);
  }
  override forage() { return this.mark && this.mark.gone <= 0 ? this.mark : closest(this.player.position, this.sea.community.small.list.filter((t) => t.gone <= 0 && t.y > -900 && this.fits(t))); }
  protected override freshest() { return this.life.stage === SHELLS ? closest(this.player.position, this.sea.community.small.list.filter((t) => t.gone <= 0 && t.y > -900 && t.id === 'hesslandona' && this.fits(t))) : null; }
  private get gape(): number { return this.life.stage ? BITE : YOUNG; }
  /** Small enough, or a shelled one that has not shut itself. */
  private fits(t: Tiny): boolean { return t.length <= this.life.length * this.gape || (t.id === 'hesslandona' && this.life.stage >= SHELLS && t.length <= this.life.length * 1.35); }
  private open(t: Tiny): boolean { return t.id !== 'hesslandona' || t.act < 0.35 || t === this.target; }
  /** Seconds that its eyes stay fixed after a catch. */ private keen = 0;
  protected override get bite(): number { return this.life.length * this.gape; }
  protected settle(): void {
    // For a first catch, something small hangs in the water not far ahead, a little to one side and higher, where its own shield does not hide it, and the youngest finds two more a little farther on.
    const p = this.player, q = p.position, a = p.yaw - LEAN, easy = this.sea.community.small.list.filter((t) => t.id === 'rehbachiella' && t.y > -900 && t.length <= this.life.length * this.gape).slice(0, this.life.stage ? 1 : 3); easy.forEach((t, i) => { const r = this.reach * (1.1 + i * 0.7), w = a + [0.25, -0.3, 0.4][i]; t.x = q.x + Math.sin(w) * r; t.z = q.z + Math.cos(w) * r; t.high = Math.max(24, p.altitude + r * 0.12); t.y = this.sea.terrain.height(t.x, t.z) + t.high; t.gone = 0; t.timer = 3; });
    this.stare.sharp = this.keen = 0; this.prey = this.target = this.mark = null; this.grab = this.rest = this.dry = 0;
  }
  /** How far one dart carries, and so how far a prey may be. */
  get reach(): number { return (OARS.dart * Math.sqrt(this.player.size)) / 4.6 * 0.86 + this.life.length * 0.45; }

  protected steer(_dt: number, playing: boolean): Pull {
    const c = this.sea.controls, i = c.read(), p = this.player, press = playing && c.holding('KeyF', 'moult');
    if (press && !this.pressed && this.rest <= 0 && this.grab <= 0 && !this.prey) this.sea.hud.tip(this.mark ? 'Not yet: your eyes have not measured the distance. Let go of every key until the ring turns green or orange.' : 'Nothing small enough in front of you. Follow the arrow or look around.', 3);
    else if (press && !this.pressed && this.rest <= 0 && this.grab <= 0) {
      if (this.prey) { const t = this.prey; p.yaw = Math.atan2(t.x - p.position.x, t.z - p.position.z); p.pitch = clamp(Math.atan2(t.y - p.position.y, Math.hypot(t.x - p.position.x, t.z - p.position.z)), -0.9, 0.9); }
      if (p.stamina < OARS.cost) p.stamina = OARS.cost; p.shoot(); this.target = this.prey; this.near = this.inReach; this.grab = 0.62; this.sea.sound.step(1.6, 1.7);
    }
    this.pressed = press; if (this.grab > 0) return { x: 0, z: 0, up: 0, dart: false }; const tired = this.rest > 0 ? 0.55 : 0; return { x: i.x, z: i.z, up: (i.swim ? 1 : 0) - (i.dig ? 1 : 0), dart: c.dash && !tired, held: Math.max(tired, this.inFluff ? 0.35 : 0), sink: Math.hypot(i.x, i.z) < 0.05 ? 0.7 : 0, bury: i.dig ? this.life.length * 0.12 : 0 };
  }

  protected act(dt: number, playing: boolean): void {
    const { life, player, sea } = this, p = player.position, C = sea.community, floor = sea.terrain.height(p.x, p.z), dim = smooth(34, 6, p.y - floor) * 0.9, sees = this.stare.update(dt, player.speed + player.burst + Math.abs(player.velocity.y), Math.max(dim, C.storm.dark)), range = this.reach * 1.9 * (this.keen > 0 ? 1 : sees); if (this.keen > 0) { this.keen -= dt; this.stare.sharp = 1; } this.rest = Math.max(0, this.rest - dt); this.hit2 = Math.max(0, this.hit2 - dt);
    // The nearest thing small enough that is in the picture. It stays with the one it has chosen, unless another is much closer.
    const wide = Math.max(this.reach * 2.4, 120), looks = life.alive && playing && !sea.controls.paused, seen: { t: Tiny; d: number; k: number; hid: boolean }[] = []; if (looks && this.grab <= 0 && !this.lastly) for (const t of C.small.list) { if (t.gone > 0 || t.held || t.y < -900 || !this.fits(t) || !this.open(t)) continue; const d = Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z); if (d < wide && this.onScreen(this.spot.set(t.x, t.y, t.z))) { const hid = this.behind(this.spot); seen.push({ t, d, k: d * (t === this.mark ? 0.7 : 1) * (hid ? 1.8 : 1), hid }); } }
    seen.sort((u, v) => u.k - v.k); const first = seen[0], near = first?.d ?? Infinity; this.mark = first?.t ?? null; if (this.prey && this.prey === this.mark && player.speed + player.burst < 45) this.stare.sharp = Math.min(1, this.stare.sharp + 0.22 * dt); // it keeps its eyes on one that it creeps up to
    if (this.grab <= 0) this.prey = this.rest <= 0 && near < range && this.stare.sharp > (this.prey ? 0.3 : 0.5) ? this.mark : null; this.inReach = !!this.prey && near < this.reach;
    if (this.mark) { // Pale and wide at first, it closes while the eyes measure, then shows whether one dart is enough.
      const q = this.mark, far = clamp(near / this.reach, 0.3, 2.2), sharp = clamp(this.stare.sharp * 2); this.circle(this.ring, q, this.prey ? 1 + Math.max(0, far - 1) * 0.4 : 1.45 - 0.45 * sharp); this.paint.color.set(this.inReach ? 0x9cf0b0 : this.prey ? 0xffc46b : 0xf3ead2); this.paint.opacity = this.prey ? 0.85 : this.rest > 0 ? 0.25 : 0.6; if (this.prey) sea.journal.learn(q.id, 1);
    } else this.ring.visible = false;
    const others = seen.filter((o, i) => i > 0 && !o.hid); this.hints.forEach((m, i) => { const o = others[i]; if (o) this.circle(m, o.t, 1); else m.visible = false; }); this.dry += looks ? dt : 0;
    if (this.dry > 6 && !this.mark && looks) { let t: Tiny | null = null, d = Infinity; for (const o of C.small.list) { const e = Math.hypot(o.x - p.x, o.z - p.z); if (o.gone <= 0 && !o.held && o.y > -900 && o.fear <= 0 && e < d && this.fits(o)) { d = e; t = o; } } if (t) t.goal = Math.atan2(p.x - t.x, p.z - t.z); } // out of sight, the nearest happens to drift this way
    if (this.grab > 0) {
      this.grab -= dt; const mouth = new THREE.Vector3(Math.sin(player.yaw) * Math.cos(player.pitch), Math.sin(player.pitch), Math.cos(player.yaw) * Math.cos(player.pitch)).multiplyScalar(life.length * 0.38).add(p); const got = C.small.list.find((t) => t.gone <= 0 && this.fits(t) && this.open(t) && Math.hypot(t.x - mouth.x, t.y - mouth.y, t.z - mouth.z) < life.length * (t === this.target ? 0.75 : 0.4) + t.length * 0.5);
      if (this.target && this.target.gone <= 0) { const t = this.target, k = 1 - Math.exp(-9 * dt), flat = Math.hypot(t.x - p.x, t.z - p.z); player.yaw += wrapAngle(Math.atan2(t.x - p.x, t.z - p.z) - player.yaw) * k; player.pitch += (clamp(Math.atan2(t.y - p.y, flat), -0.9, 0.9) - player.pitch) * k; p.y += clamp(t.y - p.y, -20 * dt, 20 * dt); }
      if (got) { C.small.take(got); this.grab = this.dry = 0; player.burst *= 0.2; this.hit2 = 1.1; sea.sound.cue('eat'); if (got.id !== this.id) { sea.journal.learn(got.id, 1); sea.journal.learn(got.id, 2); } const again = this.keen > 0, shelled = got.id === 'hesslandona' && got.length > life.length * this.gape; if (life.stage === TWICE ? again : shelled) this.lesson.used(); if (again && life.stage < 3) sea.hud.toast('<b>Two in a row</b> The second one counts double.', 3);
        const quick = life.stage >= TWICE; this.fed(again || shelled ? 2 : 1); this.state = 'Eating'; this.keen = quick && !again ? KEEN : 0; this.rest = quick && !again ? 0.2 : 0.7; this.short = false; }
      else if (this.grab <= 0) { this.rest = 1; this.keen = 0; this.short = !this.near;  C.small.scare(p, this.reach * 1.1); if (playing && this.short && this.once('short')) sea.hud.tip('Too far for one dart: the ring was still orange. Wait until it is green. You have scared everything close by.', 5); else if (playing && !this.short && this.once('miss')) sea.hud.tip('Missed, and now everything close by is alarmed. Rest for a moment, then hold still again.', 5); }
    }
    this.state = this.hit2 > 0 ? 'Eating' : this.rest > 0 ? (this.short ? 'Too far, catching its breath' : 'Catching its breath') : this.keen > 0 && this.prey ? 'Eyes still fixed: grab another' : this.prey ? (this.inReach ? 'Close enough to grab' : `Too far: ${mm(near)} away`) : this.stare.sharp > 0.3 && this.stare.sharp < 0.6 ? 'Looking' : '';
    this.effort = damp(this.effort, player.darting ? 1.3 : 0.25 + clamp(player.speed / 25) * 0.7, 8, dt); this.art.set(0, p, life.length, player.yaw, player.pitch, player.phase, life.alive ? this.effort : 0.03, this.grab > 0 || this.hit2 > 0.5 ? 1 : this.stare.sharp * 0.45, clamp(player.turn * 0.05, -0.2, 0.2));
  }
  private effort = 0.4; /** Whether the ring was green when it grabbed, and whether the last grab fell short. */ private near = false; private short = false;
  private ray = new THREE.Vector3(); private body = new THREE.Vector3();
  /** Whether its own shield hides that point from the player. */
  private behind(q: THREE.Vector3): boolean { const r = this.ray.copy(q).sub(this.eye), far = r.length(), b = this.body.copy(this.player.position).sub(this.eye), along = b.dot(r) / far; return along < far && Math.sqrt(Math.max(0, b.lengthSq() - along * along)) < this.life.length * 0.4; }
  /** A ring round one of them, `wide` times as big as it needs to be. */
  private circle(m: THREE.Mesh, t: Tiny, wide: number): void { m.visible = true; m.position.set(t.x, t.y, t.z); m.lookAt(this.eye); m.scale.setScalar((t.length * 0.55 + this.life.length * 0.12) * wide); }
  protected advice(threat: number): string {
    // The first meals explain how it hunts, and so does a long time without one.
    const l = this.life; if (threat > 0.3 || l.adult || this.rest > 0) return ''; if (l.eaten >= 2 && this.dry < 14) return '';
    if (this.inReach) return `The ring is green: grab it with ${key('F', 'Grab')}.`; if (this.prey) { const up = this.prey.y - this.player.position.y, far = this.reach * 0.6; return `The ring is orange: too far for one dart. Swim slowly towards it${up > far ? `, and rise with ${key('Space', 'Rise')},` : up < -far ? `, and sink with ${key('E', 'Sink')},` : ''} until it turns green.`; }
    if (this.player.altitude < 22 && this.stare.sharp < 0.5) return `It is too dark to see well so close to the mud. Rise a little with ${key('Space', 'Rise')}.`; if (!this.mark) return 'Nothing small enough is in sight. Follow the arrow, or swim on and look around.';
    return this.stare.sharp > 0.5 ? 'What you can eat has a pale ring round it. Swim closer, then let go of every key and hold still.' : 'The pale rings mark what you can eat. Let go of every key and hold still, while your eyes measure how far away it is.';
  }
  protected override news(): string { return ' Bigger prey is within your power now.'; }
  protected adult(): void {
    this.grown(`<p>You are ${mm(this.life.now.length)} long, the size that one broken piece of a body hints at. The complete ones are 1 mm or smaller.</p><p>With an eye on each long stalk, you could see almost all the way round, and judge how far away a thing was. We made you a hunter because of that. Nobody has found your last meal.</p>${this.proof({ text: 'The eyes had fewer than 200 facets each and worked in daylight, probably up near the surface.', evidence: 'inferred', source: ['Schoenemann and others, 2012', 'https://doi.org/10.1098/rspb.2011.1888'] })}`, 'Keep hunting');
  }
}
