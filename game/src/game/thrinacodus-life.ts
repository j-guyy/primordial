import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, smooth, wrapAngle } from '../core/noise.ts';
import { EELJOINTS, gulchEel, gulchFlock } from '../creature/bear-gulch.ts';
import type { Flock } from '../creature/kit.ts';
import type { Fins } from '../creature/swimmer.ts';
import type { Body } from '../world/apart.ts';
import { swimmer } from '../world/bodies.ts';
import type { GulchCompany, HunterId } from '../world/bear-gulch.ts';
import { BayLife, GUESS } from './bay-life.ts';
import { key, touch, type Sea, type Spot } from './chapter.ts';
import type { Saved } from './life.ts';
import { GULCH, down, LOW } from './rafts.ts';
import { Callers, Clingers, Coil, DIVER, DIVES, Dives, hug, reach, stem, THRINA_FULL, THRINACODUS_STAGES, Trail, type Caller } from './eel.ts';

/** Centimetres at full size. Only the head meets the sponges, as the rest goes where the head has been. How fast it swam is our guess. */
const FINS: Fins = { cruise: 56, dash: 122, turn: 3.5, climb: 50, keel: 3.4, ceiling: 200, dashTime: 1.2, rest: 4.5, bulk: { front: 1, back: 9, wide: 2.5, tall: 3.2 } };
const PREY: Record<number, string> = { 1: '<i>Harpagofututor</i>', 2: '<i>Falcatus</i>' }, OUT = { x: 20, z: -350 }, LUNGE = 0.52;

/** One life as Thrinacodus, a shark like an eel: it shuts shrimps in with its own body, then strikes at fish while it holds on to a sponge, and at last dives into bad water for stunned ones. */
export class ThrinacodusLife extends BayLife {
  readonly id = 'thrinacodus'; readonly buttons = { swim: 'Rise', dig: 'Wind', action: 'Strike', dash: 'Dash' }; readonly keys = 'Space rise, E wind round a sponge or sink, Shift dash, F strike';
  readonly trail = new Trail(); readonly coil = new Coil(); readonly shrimps: Clingers; readonly callers: Callers; readonly dives = new Dives(); readonly joints: Spot[] = []; private art: Flock; private crumbs: Flock; private fish: Record<Caller['id'], Flock>; private stunned: Record<string, Flock>; private mid = new THREE.Vector3(); private jaw = 0; private gulp = 0; private rest = 0; private lunge = -1; private hitOne = false; private catch: Caller | null = null; private still = 0; private among = 0; /** How much of the body sticks out of the sponges, 0 to 1. */ private shown = 1; private worst: Spot = { x: 0, y: 0, z: 0 }; /** A shrimp that can go no further. */ private shut = 0; private miss = 0; private loosed = 0; private o = { x: 0, y: 0, z: 0, yaw: 0 };
  constructor(sea: Sea<GulchCompany>, saved: Partial<Saved> | null) {
    super(sea, saved, THRINACODUS_STAGES, FINS, THRINA_FULL); const C = sea.community, one = (id: string, n: number, d: number) => { const f = gulchFlock(id, n, d); f.room = 0.2; this.root.add(f.mesh); return f; }; this.shrimps = new Clingers(C.sponges); this.callers = new Callers(C.stands); this.art = gulchEel(2); this.art.room = 0.02; this.art.exact.add(0); this.root.add(this.art.mesh);
    this.crumbs = one('shrimp', this.shrimps.list.length, 0.7); this.fish = { harpagofututor: one('harpagofututor', this.callers.list.length, 1.2), falcatusmale: one('falcatusmale', this.callers.list.length, 1.2) }; this.stunned = { harpagofututor: one('harpagofututor', 3, 1), allenypterus: one('allenypterus', 3, 1), falcatusmale: one('falcatusmale', 3, 1) }; this.begin(true);
  }
  get view() { const p = this.player; return { position: this.mid, yaw: this.coil.on ? this.sea.controls.yaw + Math.PI : p.yaw, scale: Math.pow(this.life.length / 9, 0.7), steps: 0, weight: 0, digging: 0, swimming: clamp(p.speed / 50) }; }
  get dangers() { const p = this.player; return [this.threat(p.position, p.speed + 2, this.life.length * 0.3)]; }
  *outlines(): Generator<Body> { if (this.life.alive) yield swimmer(this.player, { player: true }); if (this.life.stage === 1 || this.life.stage === 2) for (const c of this.callers.list) if (c.gone <= 0 && !c.held) yield { at: c, x: c.x, y: c.y, z: c.z, yaw: c.yaw, pitch: c.pitch, front: c.length * 0.4, back: c.length * 0.4, wide: c.length * 0.05, tall: c.length * 0.07, touches: [] }; }
  get safe(): number { return this.among; }
  protected escape(): string { return this.life.stage ? 'Get in between the sponges, all of you: a tail left outside gives you away.' : `Get in between the sponges, or hold ${key('E', this.buttons.dig)} at one and wind yourself round it.`; }
  protected caught(_: HunterId): string { return '<p>It was faster than you in open water, and it saw what you had left outside. Between the sponges it could not have followed.</p><p>We found no record of a meal of <i>Stethacanthus</i> from this bay. That it hunted young <i>Thrinacodus</i> is our guess.</p>'; }
  protected letGo(): void { this.coil.end(); this.lunge = -1; this.trail.out = 0; if (this.catch) { this.callers.take(this.catch); this.catch = null; } }

  begin(first = false): void {
    const { life, player, sea } = this, C = sea.community, p = player.position; life.restart(); this.letGo(); this.breath.left = 1; this.finish = -1; this.jaw = this.rest = this.gulp = this.still = this.miss = 0; player.size = life.length / THRINA_FULL; C.peace.clear(); C.peace.add('thrinacodus'); if (life.stage >= DIVER) C.peace.add('stethacanthus');
    // A life starts beside the stand nearest to the middle of the bay, and the last chapter over the basin.
    const home = C.stands.slice().sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0], deep = life.stage >= DIVER, { x, z } = deep ? (down(p.x, p.z) > 0.97 && !first ? { x: clamp(p.x, -300, 300), z: clamp(p.z, -420, -300) } : OUT) : first ? { x: home.x + home.r + 16, z: home.z + 10 } : { x: clamp(p.x, -420, 420), z: clamp(p.z, -230, 200) };
    sea.terrain.follow(x, z); player.place(x, z, 0, deep ? 130 : 14); this.trail.place(p, 0, life.length); this.mid.copy(p); C.quarry = null; C.gather(x, z, this.roam.near, this.roam.far, this.roam.edge); this.shrimps.gather(p, 230); this.kinds(); C.running = !deep; C.milk.begin('clear', 62); if (life.stage === DIVER) this.dives.begin(p, Math.min(DIVES - 1, Math.floor(life.food))); else if (life.adult) { this.dives.begin(p, DIVES - 1); this.dives.fed = DIVES; this.dives.over = true; }
    this.face(this.forage() ?? { x: home.x, z: home.z }); this.trail.place(p, player.yaw, life.length); this.closeCard();
  }
  private kinds(): void { this.callers.gather(this.player.position, this.life.stage === 1 ? 'harpagofututor' : this.life.stage === 2 ? 'falcatusmale' : null); }
  private get mouth(): Spot { const q = this.player, L = this.life.length, c = Math.cos(q.pitch), h = this.joints[0] ?? q.position, on = this.lunge >= 0 ? this.trail.way : { x: Math.sin(q.yaw) * c, y: Math.sin(q.pitch), z: Math.cos(q.yaw) * c }; return { x: h.x + on.x * L * 0.01, y: h.y + on.y * L * 0.01, z: h.z + on.z * L * 0.01 }; }

  override forage(): Spot | null {
    const { life, player } = this, p = player.position; if (life.adult) return null;
    if (life.stage === DIVER) { const D = this.dives; if (D.carried) return null; this.goal = 'Stunned fish'; return D.nearest(p); }
    if (life.stage === 0) { const list = this.shrimps.list.filter((c) => c.state !== 'gone'), d = (c: Spot) => Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z); let best: Spot | null = null, n = 1e9; for (const c of list) { const k = d(c) * (this.coil.on === c.stem ? 0.3 : 1); if (k < n) { n = k; best = c; } } this.goal = 'Shrimp on a sponge'; return best; }
    if (this.coil.firm) { const c = this.callers.closest(p, 260); this.goal = life.stage === 1 ? 'Harpagofututor' : 'Falcatus'; return c; }
    // A stem well inside a stand, so that the tail finds room there too.
    let best: Spot | null = null, n = 1e9; for (const t of this.sea.community.stands) { const k = Math.hypot(t.x - p.x, t.z - p.z); if (k < n) { n = k; best = t as unknown as Spot; } } if (!best) return null; const t = best, s = this.sea.community.sponges.filter((o) => Math.hypot(o.x - t.x, o.z - t.z) < 16).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; this.goal = 'A sponge to hold on to'; return s ? { x: s.x, y: this.sea.terrain.height(s.x, s.z) + s.h * 0.35, z: s.z } : null;
  }

  update(dt: number): void {
    const { life, player, sea, coil, trail } = this, { controls, community: C } = sea, p = player.position, playing = controls.enabled, able = playing && life.alive, L = life.length; if (playing) life.update(dt); this.clock += dt; this.gulp = Math.max(0, this.gulp - dt * 1.6); player.size = L / THRINA_FULL; if (this.laid >= 0) { this.draw(dt); return; }
    const D = this.dives, diving = life.stage >= DIVER; player.pace = damp(player.pace, diving && D.carried ? 0.68 : 1, 4, dt); const was = { x: p.x, y: p.y, z: p.z };
    if (life.alive) { if (!this.wind(dt, able)) this.swim(dt, playing, this.lunge < 0); } else p.y = Math.max(p.y - dt * 12, sea.terrain.height(p.x, p.z) + L * 0.03);
    trail.follow(p, L); this.strike(dt, able); trail.joints(EELJOINTS, L, this.joints); { const v = player.velocity.y, flat = Math.max(player.speed, Math.abs(v) * 0.75, 1), up = coil.on ? 0 : v / flat; trail.supple(this.joints, L, this.lunge >= 0 || trail.out > 1 ? trail.way : { x: Math.sin(player.yaw), y: clamp(up, -1.2, 1.2), z: Math.cos(player.yaw) }, coil.on ? 0.85 : 0.2); } const speed = Math.hypot(p.x - was.x, p.y - was.y, p.z - was.z) / Math.max(dt, 1e-3); this.still = speed < 5 && this.lunge < 0 && !coilMoving(coil) ? this.still + dt : 0; this.cover(C);
    C.quarry = { ...this.worst, length: L, cover: 0, among: this.among, open: able && !sea.calm && life.grace <= 0 && !diving }; C.me = { speed: 0, lurk: null, wary: 60 }; C.running = playing && !diving; /* The rain waits until the pup is big enough to strike. */ if (life.stage === 0 && C.milk.phase === 'clear') C.milk.left = Math.max(C.milk.left, 62);
    if (life.stage === 0) { const c = this.shrimps.update(dt, this.joints, L, player.dashing, 230); this.shut = c ? c.shut : 0; }
    if (life.stage === 1 || life.stage === 2) { this.callers.update(dt, { head: p, length: L, still: this.still, speed, shown: this.shown }, C.blocked); if (this.callers.warned > 2.9 && able && this.once('tail')) sea.hud.tip('It saw your tail outside the sponges, and turned away. Pull all of yourself in.', 5); }
    if (diving) this.dive(dt, able); else if (able) this.breathe(dt); if (able && life.grow()) this.bigger(); this.haven = able ? (diving ? this.up() : this.refuge()) : null; this.listen(able); const m = this.joints[6], k = 1 - Math.exp(-8 * dt); this.mid.x += (lerp(p.x, m.x, 0.5) - this.mid.x) * k; this.mid.y += (lerp(p.y, m.y, 0.5) - this.mid.y) * k; this.mid.z += (lerp(p.z, m.z, 0.5) - this.mid.z) * k; if (this.mid.distanceTo(p) > L * 0.5) this.mid.copy(p);
    if (playing) this.look(dt, diving ? 0.45 : coil.on ? 0.62 : 0.28 - 0.2 * clamp(player.velocity.y / 30, -1, 1)); this.draw(dt); this.show(dt, playing);
    if (this.finish > 0 && (this.finish -= dt) <= 0 && life.alive) { this.card('Full to the brim', `<p>Four dives, four fish. Your belly is round, and your breath comes slowly.</p><p>More fish lie down there, and the bad water still rises. One <i>Thrinacodus</i> from this bay was found with its last meals still inside. Why it died is not known. That greed kept it down there is our guess.</p>${GUESS}`, 'One more dive'); const again = document.getElementById('again')!, stay = document.getElementById('stayon')!; again.onclick = () => { this.closeCard(); this.onEnd(); }; stay.textContent = 'Keep swimming'; stay.hidden = false; stay.onclick = () => this.closeCard(); }
  }
  /** Round a stem, for as long as E is held, and after that for as long as nobody swims off. Returns false if it swims freely. */
  private wind(dt: number, able: boolean): boolean {
    const { sea, player, coil, trail, life } = this, p = player.position, L = life.length, held = sea.controls.holding('KeyE', 'dig'), i = sea.controls.read(), push = Math.hypot(i.x, i.z); if (!able || life.stage >= DIVER) { coil.end(); return false; }
    if (!coil.on) { // A pup winds round a stem with a shrimp on it, and round any other only to hide. Otherwise E just sinks.
      const C = sea.community, good = life.stage > 0 || C.hunters.some((h) => h.onMe) ? C.sponges : this.shrimps.list.filter((c) => c.state !== 'gone').map((c) => c.stem), s = held && !this.catch ? stem(good, p, L) : null; if (!s) return false; coil.begin(s, p, player.yaw); this.loosed = 0; sea.sound.step(0.7, 0.6); }
    this.loosed = coil.firm && (push > 0.3 || i.swim) && !held ? this.loosed + dt : 0; if ((!held && !coil.firm) || this.loosed > 0.16) { coil.end(); player.speed = 20 * Math.sqrt(player.size); return false; }
    const s = coil.on!, was = coil.firm, prey = life.stage === 0 ? this.shrimps.list.find((c) => c.state === 'on' && c.stem === s) : null, high = Math.max(sea.terrain.height(s.x, s.z) + 2.5 + L * 0.03, prey ? prey.y : sea.terrain.height(s.x, s.z) + s.h * 0.34), h = coil.update(dt, L, trail, sea.controls.yaw + Math.PI, life.stage === 0, high, !!prey && prey.shut > 0 && Math.hypot(prey.x - p.x, prey.z - p.z) < hug(s, L) * 1.1); player.position.set(h.x, h.y, h.z); player.yaw = coil.yaw; player.pitch = damp(player.pitch, 0, 6, dt); player.speed = coil.firm ? 0 : 26 * Math.sqrt(L / 20); player.velocity.set(0, 0, 0); player.turn = 0; player.stamina = clamp(player.stamina + dt / FINS.rest); player.phase += dt * (coil.firm ? 1 : 5); if (coil.firm && !was) sea.sound.step(0.6, 1);
    return true;
  }
  /** How much of it is among the sponges. Wound right round a single one it is as good as hidden too. */
  private cover(C: GulchCompany): void { const j = this.joints, s = this.coil.on; let low = 1e9, out = 0; for (let i = 0; i < j.length; i += 2) { const round = s && Math.hypot(j[i].x - s.x, j[i].z - s.z) < 5 + this.life.length * 0.08, d = Math.max(C.stand(j[i]), round ? 7 : 0); if (d <= 0) out++; if (d < low) { low = d; Object.assign(this.worst, j[i]); } } this.among = low; this.shown = out / Math.ceil(j.length / 2); if (low > 0) Object.assign(this.worst, { x: j[0].x, y: j[0].y, z: j[0].z }); }

  /** F throws the head forwards. Held by a stem it goes far, and otherwise hardly at all. */
  private strike(dt: number, able: boolean): void {
    const { sea, life, player, trail, coil } = this, down = sea.controls.holding('KeyF', 'moult'), hit = down && !this.pressed, L = life.length, far = reach(L, coil.firm), base = trail.head; this.pressed = down; this.rest = Math.max(0, this.rest - dt);
    const lean = coil.firm ? L * 0.05 : 0, facing = { x: Math.sin(player.yaw), y: 0, z: Math.cos(player.yaw) };
    if (hit && able && this.rest <= 0 && this.lunge < 0 && !this.catch && life.stage < 4) {
      this.lunge = 0; this.hitOne = false; this.rest = coil.firm ? 1 : 0.45; sea.sound.step(1.5, coil.firm ? 1.4 : 0.8); this.jaw = 1; const look = coil.firm ? sea.controls.yaw + Math.PI : player.yaw, t = this.target(base, far * 1.15 + 6), to = t && Math.atan2(t.x - base.x, t.z - base.z), d = t ? Math.hypot(t.x - base.x, t.y - base.y, t.z - base.z) : 1, aimed = t && ((life.stage === DIVER && d < far + 4) || Math.abs(wrapAngle(to! - look)) < (coil.firm ? 0.62 : 1.1));
      trail.way = aimed ? { x: (t!.x - base.x) / d, y: (t!.y - base.y) / d, z: (t!.z - base.z) / d } : coil.firm ? { x: Math.sin(look), y: 0.1, z: Math.cos(look) } : facing;
    }
    if (this.lunge >= 0) {
      this.lunge += dt; const t = this.lunge, k = coil.firm ? LUNGE : 0.3, out = smooth(0, k * 0.28, t) * (1 - smooth(k * 0.42, k, t)); trail.out = Math.max(lean, lerp(lean, far, out)); if (!this.hitOne && t < k * 0.5) { const q = { x: base.x + trail.way.x * trail.out, y: base.y + trail.way.y * trail.out, z: base.z + trail.way.z * trail.out }; if (this.take(q, L)) this.hitOne = true; } if (t >= k) { if (!this.hitOne) this.missed(); this.lunge = -1; }
    } else { const w = trail.way, k = 1 - Math.exp(-7 * dt); w.x += (facing.x - w.x) * k; w.y += (facing.y - w.y) * k; w.z += (facing.z - w.z) * k; const l = Math.hypot(w.x, w.y, w.z) || 1; w.x /= l; w.y /= l; w.z /= l; trail.out = damp(trail.out, lean, 6, dt); }
    const c = this.catch; if (c) { const m = this.mouth, yaw = player.yaw + 1.5; c.held = true; Object.assign(c, { x: m.x, y: m.y, z: m.z, yaw: yaw + 0.25 * Math.sin(this.clock * 15) * clamp(c.left * 1.5), pitch: 0 }); c.left -= dt; if (c.left <= 0) { this.callers.take(c); this.catch = null; sea.community.spill(m, 5, 0.45); this.gulp = 1; this.ate(1); } }
  }
  private target(from: Spot, far: number): Spot | null { const s = this.life.stage; return s === 0 ? this.shrimps.closest(from, far) : s < DIVER ? this.callers.closest(from, far) : this.dives.carried ? null : this.dives.fish.filter((f) => !f.taken).sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y, a.z - from.z) - Math.hypot(b.x - from.x, b.y - from.y, b.z - from.z))[0] ?? null; }
  /** Whether the jaws close on something here. */
  private take(m: Spot, L: number): boolean {
    const { life, sea } = this, s = life.stage, journal = sea.journal;
    if (s === 0) { const c = this.shrimps.closest(m, 2 + L * 0.04); if (!c) return false; this.shrimps.take(c); sea.community.spill(c, 3, 0.25); journal.learn('shrimp', 1); if (life.eaten > 5) journal.learn('shrimp', 2); this.gulp = 1; this.miss = 0; this.ate(1); if (life.eaten === 1) sea.hud.tip('Got it. Your own body had shut it in.', 4); return true; }
    if (s < DIVER) { const c = this.callers.closest(m, 3.5 + this.callers.list[0].length * 0.28); if (!c) return false; c.held = true; c.left = 1.1; this.catch = c; this.miss = 0; sea.community.spill(m, 4, 0.4); const id = c.id === 'falcatusmale' ? 'falcatus' : c.id; journal.learn(id, 1); if (life.food >= 2) journal.learn(id, 2); return true; }
    if (!this.dives.seize(m, 7)) return false; sea.sound.cue('crack'); sea.community.spill(m, 4, 0.5); if (this.once('seized')) sea.hud.tip('You have it. Now up with it, out of the top, before your breath is gone!', 4); return true;
  }
  private missed(): void {
    const { life, coil, sea } = this; this.miss++; if (life.stage === 0) { if (coil.on) for (const c of this.shrimps.list) if (c.state === 'on' && c.stem === coil.on) this.shrimps.spring(c, this.player.position); if (this.miss === 2) sea.hud.tip(`Too soon. Keep ${key('E', this.buttons.dig)} held until the shrimp has nowhere left to go.`, 4); return; }
    if (life.stage >= DIVER) return; if (coil.firm) this.callers.scare(this.player.position, 45 + life.length * 0.5); if (!coil.firm && this.miss > 1) sea.hud.tip(`Swimming free, you have nothing to push against. Hold on to a sponge first with ${key('E', this.buttons.dig)}.`, 4.5); else if (this.miss === 2) sea.hud.tip('Look towards the fish, and strike when it passes close.', 4);
  }

  /** The last chapter: down into the bad water for a stunned fish, and up with it. */
  private dive(dt: number, able: boolean): void {
    const { sea, life, player } = this, D = this.dives, M = sea.community.milk, { hud, sound } = sea, p = player.position; if (!sea.controls.enabled) return; const word = life.alive ? D.update(dt, p, p) : null, was = this.breath.left; M.phase = 'settle'; M.left = 99; M.low = LOW - 14; M.thick = D.top - M.low; M.veil = 0.42; this.breath.left = D.breath; if (!able || life.adult) return; life.food = D.fed;
    if (D.carried) { const m = this.mouth; Object.assign(D.carried, { x: m.x, y: m.y, z: m.z, yaw: player.yaw + 1.5 }); } if (was > 0.45 && D.breath <= 0.45) { sound.cue('danger'); hud.tip(D.carried ? 'Up, up!' : 'Half your breath is gone. Turn back, or be quick.', 2); } if (p.y < D.top && this.once('under')) hud.tip('No oxygen in here. You hold your breath.', 3);
    switch (word) {
      case 'surge': sound.cue('danger'); sound.step(2, 0.35); hud.tip(this.once('surge') ? 'A wave is coming that lifts the bad water. Stay above, or come up now!' : 'A wave is coming. Up!', 3); break;
      case 'fed': this.gulp = 1; this.ate(0); this.onSave(); hud.toast(`<b>Swallowed whole</b> ${D.fed} of ${DIVES}`, 3.5); this.after(() => hud.tip(D.fed === DIVES - 1 ? 'The last one lies deepest, and your breath is short by now. Wait for a calm moment.' : 'The bad water has risen. The next dive is deeper.', 5), 1.5); break;
      case 'done': this.gulp = 1; this.ate(0); life.food = life.now.food; sea.journal.learn(this.id, 3); break;
      case 'choked': this.choke('<p>You stayed down too long. The water on the floor of the basin holds no oxygen, which is why the fish there lie so still.</p>'); break;
    }
  }
  private up(): { way: number; label: string } | null { const D = this.dives, p = this.player.position; if (this.life.adult || p.y > D.top) return null; return D.carried || D.breath < 0.42 || D.due > 0 || D.surge > 0 ? { way: this.player.yaw, label: 'Up, out of the top' } : null; }

  private bigger(): void {
    const { life, sea } = this; sea.sound.cue('find'); life.grace = Math.max(life.grace, 6); this.letGo(); this.miss = 0; if (!life.adult) sea.hud.toast(`<b>${life.now.name}</b> You are now ${life.now.length} cm long.`, 5); this.onSave(); this.kinds(); const E = key('E', this.buttons.dig);
    if (life.stage === 1) this.after(() => sea.hud.tip(`Shrimps are crumbs to you now. Hold on to a sponge with ${E}, keep still, and strike at the fish that pass.`, 8), 2.5); if (life.stage === 2) this.after(() => sea.hud.tip('You can take <i>Falcatus</i> now, but it looks out for you. Hide all of yourself among the sponges, tail and all, before you wait.', 8), 2.5);
    if (life.stage === DIVER) { sea.community.peace.add('stethacanthus'); sea.community.dismiss(); this.dives.begin(this.player.position, 0); this.after(() => sea.hud.tip('Nothing here hunts you any more. Bad water has settled in the basin, and stunned fish lie in it. Follow the arrow, stay above the milky layer, and dive for one.', 9), 2.5); } if (life.adult && !this.done) { this.done = true; this.finish = 2.6; }
  }

  /** The way from here over open mud, clear of the sponges, so that nothing stands before the last picture. */
  private open(p: Spot): number { let best = 0, most = -1e9; for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832; let clear = 200; for (let d = 60; d <= 340; d += 40) { const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; for (const s of this.sea.community.stands) clear = Math.min(clear, Math.hypot(s.x - x, s.z - z) - s.r + (340 - d) * 0.25); clear = Math.min(clear, (GULCH * 0.85 - Math.hypot(x, z)) * 1.2); } clear -= Math.abs(Math.atan2(Math.sin(a - this.player.yaw), Math.cos(a - this.player.yaw))) * 4; if (clear > most) { most = clear; best = a; } } return best; }
  /** Down for one more, and then still, on the floor of the basin under the milky water. */
  override lie(share: number): void {
    const { player: q, life, sea, trail, o } = this, L = life.length, p = q.position; if (share < 0) { if (this.laid >= 0) { this.laid = -1; this.begin(); } return; } if (this.laid < 0) { this.finish = -1; this.letGo(); Object.assign(o, { x: p.x, y: Math.max(p.y, sea.terrain.height(p.x, p.z) + 60), z: p.z, yaw: this.open(p) }); } const step = clamp(share - Math.max(0, this.laid), 0, 0.05) * 14; this.laid = share;
    const limp = smooth(0.5, 0.78, share), v = 46 * (1 - smooth(0.42, 0.86, share)); const turn = o.yaw + 0.5 * Math.sin(share * 21) - q.yaw; q.yaw += clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -1.6, 1.6) * Math.min(1, step * 2.2); p.x += Math.sin(q.yaw) * v * step; p.z += Math.cos(q.yaw) * v * step; const ground = sea.terrain.height(p.x, p.z) + L * 0.022; p.y = Math.max(ground, damp(p.y, lerp(o.y, ground, smooth(0.06, 0.5, share)), 3, step)); q.phase += step * 7 * (1 - limp); this.still = limp; trail.follow(p, L); trail.joints(EELJOINTS, L, this.joints); for (const j of this.joints) j.y = Math.max(sea.terrain.height(j.x, j.z) + L * 0.02, lerp(j.y, sea.terrain.height(j.x, j.z) + L * 0.022, smooth(0.5, 0.9, share))); this.mid.lerp(new THREE.Vector3(this.joints[9].x, this.joints[9].y, this.joints[9].z), 1 - Math.exp(-4 * step)); this.draw(step);
  }

  private draw(dt: number): void {
    const q = this.player, L = this.life.length, live = this.life.alive && this.laid < 0, j = this.joints, tip = j[0] ?? q.position, limp = this.laid >= 0 ? this.still : live ? 0 : 1; this.jaw = damp(this.jaw, this.catch || (this.dives.carried && this.life.stage === DIVER) ? 0.45 : 0, this.lunge >= 0 && this.lunge < 0.2 ? 0 : 7, dt); const work = lerp(this.coil.firm ? 0.12 : 0.3 + 0.55 * clamp(q.speed / (FINS.cruise * Math.sqrt(q.size)), 0, 1.5), 0.02, limp);
    this.art.spine.forEach((s, i) => { const b = j[i]; if (b) s.set(b.x, b.y, b.z); }); this.art.set(0, tip, L, q.yaw, q.pitch, q.phase * 1.3 + this.clock * 1.2, work, Math.max(clamp(this.jaw) * 0.9, 0.04, limp * 0.4), 0, 0.9 * limp);
    this.callers.eager = this.miss >= 2; const near = this.life.stage === 0; this.shrimps.list.forEach((c, i) => { const on = c.state === 'on'; this.crumbs.set(i, c, near && c.state !== 'gone' ? c.length : 0, c.yaw, on ? 0.5 : 0.1, this.clock * (on ? 2 : 9) + c.seed * 5, on ? (c.shut > 0 ? 0.9 : 0.3) : 1, c.snap, 0, on ? 0.6 : 0); });
    const s = this.life.stage; this.callers.list.forEach((c, i) => { for (const id of ['harpagofututor', 'falcatusmale'] as const) this.fish[id].set(i, c, (s === 1 || s === 2) && c.gone <= 0 && c.id === id ? c.length * (c.held ? clamp(c.left / 0.4, 0.1, 1) : 1) : 0, c.yaw, c.pitch, c.phase, c.held ? 0.9 : 0.5 + 0.6 * clamp(c.speed / 60), 0.05, clamp(c.turn * 0.12, -0.35, 0.35), -clamp(c.turn * 0.12, -0.4, 0.4)); });
    const D = this.dives; for (const id in this.stunned) D.fish.forEach((f, i) => this.stunned[id].set(i, f, s >= DIVER && this.laid < 0 && f.id === id && (!f.taken || D.carried === f) ? f.length : 0, f.yaw, 0, 0.6 + 0.15 * Math.sin(this.clock * 0.6 + i), 0.05 + 0.05 * Math.max(0, Math.sin(this.clock * 0.9 + i * 2)), 0.5, 0.12, D.carried === f ? 0 : 1.45));
  }
  private advice(): string {
    const { life: l, sea, coil } = this, C = sea.community, p = this.player.position; if (!l.alive || sea.hud.danger > 0.3 || C.milk.phase === 'rain' || C.milk.phase === 'sink') return ''; const E = key('E', this.buttons.dig), F = key('F', this.buttons.action);
    if (l.stage === 0 && l.eaten < 4) { if (this.shut > 0.12) return `Shut in! ${F} now.`; if (coil.on) return `Keep ${E} held. Your body closes the way round.`; const c = this.shrimps.closest(p, 24); if (c && c.stem && stem(C.sponges, p, l.length)) return `It slips behind the stem whenever you come close. Hold ${E} to wind round it.`; if (this.clock < 7) return `${touch ? 'Push the stick' : 'Hold <b>W</b>'} to swim. ${key('Space', this.buttons.swim)} takes you up, ${E} down.`; return 'Shrimps hide on the stems of the sponges. The arrow shows the way. Come slowly.'; }
    if ((l.stage === 1 || l.stage === 2) && l.food < 3) { if (this.catch) return ''; const far = reach(l.length, true); if (coil.firm) { const c = this.callers.closest(p, far + 4); if (c) return `Within reach! Look at it and press ${F}.`; if (l.stage === 2 && this.shown > 0.06) return 'Your tail sticks out of the sponges. Let go, swim further in, and hold on again.'; return `Keep still. ${PREY[l.stage]} will come.`; } if (coil.on) return `Keep ${E} held until you have a firm hold.`; return stem(C.sponges, p, l.length) ? `Hold ${E} to wind round this sponge.` : ''; }
    if (l.stage === DIVER) { const D = this.dives; if (D.due > 0 || D.carried) return ''; const f = D.nearest(p), d = f ? Math.hypot(f.x - p.x, f.z - p.z) : 1e9; if (p.y > D.top) return D.breath < 0.9 ? 'Catch your breath first.' : D.fed < 2 && d < 16 ? `It lies right below you. ${E} to dive.` : D.fed < 1 ? 'Swim above the milky water until you are right over a fish.' : ''; return f && Math.hypot(d, f.y - p.y) < 16 + l.length * 0.1 ? `${F} to seize it.` : ''; } return '';
  }
  private show(dt: number, playing: boolean): void {
    const { life, coil } = this, D = this.dives, diving = life.stage === DIVER, tail = this.among <= 0 && this.shown < 0.6 && life.stage < DIVER && !!this.sea.community.stand(this.player.position);
    const state = diving ? (this.player.position.y < D.top ? 'No oxygen' : D.due > 0 ? 'A wave is coming' : 'Above the bad water') : this.shut > 0 ? 'A shrimp is shut in' : tail ? 'Your tail sticks out' : coil.firm ? 'Holding on' : coil.on ? 'Winding round' : this.among > 0 ? 'Between the sponges' : this.weather; this.bars(dt, playing, diving ? D.progress : clamp(life.food / life.now.food), diving && D.breath < 0.99 ? { label: 'Breath', level: D.breath } : null, state, this.among > 0 && !diving, tail || (diving && D.due > 0), this.advice());
  }
}
const coilMoving = (c: Coil): boolean => !!c.on && !c.firm;
