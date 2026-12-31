import * as THREE from 'three/webgpu';
import { exp, float, fog, Fn, Loop, mix, positionWorld, smoothstep, uniform, uniformArray, vec3, vec4 } from 'three/tsl';
import { clamp, damp, fbm, rng, smooth, wrapAngle } from '../core/noise.ts';
import { View } from '../core/view.ts';
import { farawayFlock } from '../creature/faraway.ts';
import { Flock } from '../creature/kit.ts';
import { Water, type Climate } from '../world/water.ts';
import { Blind, BODY, CURRENT, type Told } from './blind-sim.ts';
import { ampyxFlock } from './models.ts';
import { $, Dust, mudGrain, Plain, type Stage, type Trial } from './stage.ts';

/** Not what the sea looked like: a pale, soft nothing that stands for a world without sight. */
const PALE = [0.44, 0.42, 0.37] as [number, number, number];
const SOFT: Climate = { below: PALE, level: PALE, above: PALE, haze: 0.001, sun: 0xfff3dd, sunlight: 2.6, sky: 0xf2eee2, bounce: 0x9a8a70, skylight: 1.1, fill: 0.7, mirror: [[0.3, 0.27, 0.22], [0.45, 0.43, 0.38], [0.9, 0.9, 0.85]], exposure: 1.15, ripple: 0, shafts: 0, snow: PALE, lamp: 0 };
const RINGS = 12, TIME = 180, HUNTER = 6.5, FOOD = [0.8, 0.33, 0.05], KIN = [0.1, 0.25, 0.55], PUFFS = 26, MARKS = 60, NTH = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth'];

export function blind(stage: Stage): Trial & { sim: unknown } {
  const { renderer, canvas, controls, hud, tones, sound } = stage, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.1, 700), sim = new Blind(1 + Math.floor(Math.random() * 900)), me = sim.me, k = 1.05;
  const water = new Water(scene, renderer, 1024, SOFT, 256), pale = vec3(...PALE), here = uniform(new THREE.Vector3()), touch = uniform(4), clear = uniform(0);
  const beyond = smoothstep(touch, touch.mul(2.1), positionWorld.sub(here).length()); scene.fogNode = fog(pale, beyond); scene.backgroundNode = vec4(pale, 1);
  // Tremors run out over the silt in rings, so that the bend of a ring shows where it began.
  const waves = uniformArray(Array.from({ length: RINGS }, () => new THREE.Vector4()), 'vec4'), kinds = uniformArray(Array.from({ length: RINGS }, () => new THREE.Vector4()), 'vec4');
  const felt = Fn(() => { const red = float(0).toVar(), blue = float(0).toVar(); Loop(RINGS, ({ i }: any) => { const w = waves.element(i) as any, q = kinds.element(i) as any, d = positionWorld.xz.sub(w.xy).length().sub(w.z), band = exp(d.mul(d).div(q.y.mul(q.y)).negate()).mul(w.w); red.addAssign(band.mul(q.x)); blue.addAssign(band.mul(q.x.oneMinus())); }); return vec4(red.mul(2.4).min(1), blue.mul(1.7).min(1), 0, 0); })() as any;
  const grain = mudGrain(6.5, 0.9), mud = new THREE.MeshStandardNodeMaterial({ roughness: 1 }), strong = clear.mul(0.12).add(0.88), ring = (c: any) => mix(mix(c, vec3(0.1, 0.2, 0.42), felt.y.mul(strong)), vec3(0.23, 0.012, 0.0), felt.x.mul(strong));
  mud.fog = false; mud.colorNode = vec4(ring(mix(vec3(0.24, 0.21, 0.16), vec3(0.5, 0.45, 0.36), grain.shade)).mul(beyond.oneMinus()), 1); mud.normalNode = grain.normal; mud.emissiveNode = ring(pale.mul(grain.shade.mul(0.1).add(0.95))).mul(beyond);
  const floor = new Plain(260, 104, (x, z) => (fbm(x / 26 + 90, z / 26 + 90, 2, 5) - 0.5) * 1.6 + (fbm(x / 5 + 90, z / 5 + 90, 2, 9) - 0.5) * 0.35, mud); scene.add(floor.mesh);
  const kin = ampyxFlock(9), hunter = farawayFlock('pentecopterus', 1); scene.add(kin.mesh, hunter.mesh);
  const smell = new Dust(PUFFS * 9, { near: 3, soft: 0, fog: false }), trail = new Dust(MARKS, { near: 2, soft: 0.12, fog: false, tall: 0.45 }), crumbs = new Dust(9 * 40, { near: 2, soft: 0.2 }); scene.add(trail.mesh, crumbs.mesh, smell.mesh);
  const marks: { x: number; z: number; t: number }[] = [], r = rng(3), spot = Float32Array.from({ length: 80 }, () => r()), felts = new WeakSet<object>();
  const view = new View(renderer, scene, camera, 'low'), at = new THREE.Vector3(); let done = false, asking = false, asked = 0, right = 0, reveal = 0, mark = 0, pulse = 0, hit = 0, chewing = 0;
  controls.scale = k; controls.reset(me.yaw); controls.pitch = 0.72; controls.enabled = true;
  hud.say('You have no eyes. Blue marks are the smell of a line of your own kind. Follow them.', 8);

  const TELL: Partial<Record<Told, string>> = { joined: 'You are in the line. Let go of the stick and it leads you. Push hard to one side to leave.', lead: 'You lead the line. You reach food first, and danger too. Turn gently or the line breaks.', left: 'You have lost the line.', broke: 'Too sharp a turn. The line has broken away.', chased: 'It feels your steps. Let go of the stick and stop dead.', gone: 'It has lost you and is looking elsewhere.', caught: 'Caught. A spine snapped and you got away.', snatched: 'It took one from the line.' };
  sim.onTell = (w) => { if (w === 'ask') { asking = true; controls.paused = true; $('ask').hidden = false; hud.clear(); return; } hud.say(TELL[w]!, w === 'joined' || w === 'lead' ? 7 : 4); if (w === 'chased') sound.cue('danger'); if (w === 'joined' || w === 'lead') sound.cue('find'); if (w === 'caught') { hit = 1; sound.cue('crack'); } };
  const side = (p: { x: number; z: number }) => Math.sin(wrapAngle(controls.yaw + Math.PI - Math.atan2(p.x - me.x, p.z - me.z)));
  /** The player's answer: a way over the ground, or nothing if they could not tell. */
  const answer = (way: number | null) => { const h = sim.hunter, off = way === null ? 9 : Math.abs(wrapAngle(way - Math.atan2(h.x - me.x, h.z - me.z))), far = Math.round(Math.hypot(h.x - me.x, h.z - me.z) / BODY); asked++; if (off < Math.PI / 4) right++; hud.say(`${off < Math.PI / 4 ? 'Yes' : 'No'}, this is where it is: ${far} body lengths away.`, 4); asking = false; $('ask').hidden = true; reveal = 3.4; controls.paused = false; controls.turnTo(Math.atan2(h.x - me.x, h.z - me.z)); };
  const down = new THREE.Vector2(); const press = (e: PointerEvent) => down.set(e.clientX, e.clientY), lift = (e: PointerEvent) => { if (!asking || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 24) return; const c = new THREE.Raycaster(); c.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera); const d = c.ray.direction, o = c.ray.origin; if (d.y > -0.02) { answer(Math.atan2(d.x, d.z)); return; } const q = (o.y - at.y) / -d.y; answer(Math.atan2(o.x + d.x * q - me.x, o.z + d.z * q - me.z)); };
  canvas.addEventListener('pointerdown', press); canvas.addEventListener('pointerup', lift); $('unsure').onclick = () => answer(null); $('view-kind').onclick = () => { clear.value = clear.value ? 0 : 1; hud.text('view-kind', clear.value ? 'Softer view' : 'Clearer view'); };

  return {
    scene, camera, sim,
    update(dt) {
      const w = controls.read(), h = sim.hunter;
      if (!done && !asking && reveal <= 0) { controls.paused = false; sim.update(dt, { x: w.x, z: w.z, hurry: controls.holding('ShiftLeft', 'dash'), still: controls.holding('Space', 'swim') }); }
      else if (!done) { sim.time += dt; if (asking && (pulse -= dt) < 0) { pulse = 0.8; sim.rings.push({ x: h.x, z: h.z, born: sim.time, power: 1, danger: true }); sim.rings = sim.rings.slice(-24); } }
      reveal -= dt; touch.value = damp(touch.value, reveal > 0.4 ? 34 : clear.value ? 7.5 : 4, 4, dt); floor.follow(me.x, me.z); at.set(me.x, floor.height(me.x, me.z), me.z); here.value.copy(at);
      if (sim.time >= TIME && !done && !asking) { done = true; stage.finish(`<h2>You pointed at the danger ${right} of ${asked} time${asked === 1 ? '' : 's'}</h2><p>Food found: <b>${sim.food.toFixed(0)}</b>. Caught: <b>${sim.caught}</b>. Time in the line: <b>${sim.inLine.toFixed(0)} seconds</b> of ${TIME}.</p><p>What I would like to know: could you tell where the danger was before you were asked, and did the line feel worth joining?</p>`); }
      // Rings: the newest dozen, each with its own reach.
      const list = sim.rings.slice(-RINGS); for (let i = 0; i < RINGS; i++) { const q = list[i], a = waves.array![i] as THREE.Vector4, b = kinds.array![i] as THREE.Vector4; if (!q) { a.w = 0; continue; } const age = sim.time - q.born, run = age * (q.danger ? 26 : 11); a.set(q.x, q.z, run, q.power * smooth(0, 0.08, age) * Math.exp(-run / (q.danger ? 75 : 9))); b.set(q.danger ? 1 : 0, q.danger ? 0.36 + run * 0.011 : 0.22, 0, 0);
        const d = Math.hypot(q.x - me.x, q.z - me.z); if (run > d && !felts.has(q)) { felts.add(q); const loud = q.power * Math.exp(-d / 30); tones.thud(q.danger ? 0.9 * loud : 0.1 * loud, side(q), q.danger ? 58 : 150); if (q.danger && loud > 0.3 && !done) try { navigator.vibrate?.(Math.round(10 + 26 * loud)); } catch { /* not every phone allows it */ } } }
      // Smells: food drifts off on the current in round puffs, and the line leaves low streaks where it walked.
      const near = sim.patches(me).filter((p) => Math.hypot(p.x - me.x, p.z - me.z) < 62); let n = 0, c = 0;
      for (const p of near.slice(0, 9)) { for (let i = 0; i < PUFFS; i++) { const u = (sim.time / 24 + i / PUFFS + spot[i]! * 0.02) % 1, away = u * 24 * 1.35, x = p.x + CURRENT.x * away + (spot[i + 20]! - 0.5) * (p.r + away * 0.28) + Math.sin(sim.time * 0.4 + away * 0.2) * away * 0.06, z = p.z + CURRENT.z * away + (spot[i + 45]! - 0.5) * (p.r + away * 0.28), d = Math.hypot(x - me.x, z - me.z); smell.set(n++, x, floor.height(x, z) + 0.8 + spot[i]! * 1.6, z, 1.6 + away * 0.07, FOOD, (0.5 + clear.value * 0.25) * clamp(p.left * 1.6) * smooth(38, 14, d) * smooth(0, 0.06, u) * (1 - u) ** 0.8); }
        for (let i = 0; i < 40; i++) { const a = spot[i]! * 6.283, q = Math.sqrt(spot[i + 40]!) * p.r, x = p.x + Math.sin(a) * q, z = p.z + Math.cos(a) * q; crumbs.set(c++, x, floor.height(x, z) + 0.06, z, 0.34, FOOD, i / 40 < p.left ? 0.95 * smooth(touch.value * 2, touch.value * 1.1, Math.hypot(x - me.x, z - me.z)) : 0); } }
      while (n < smell.count) smell.set(n++, 0, 0, 0, 0, FOOD, 0); while (c < crumbs.count) crumbs.set(c++, 0, 0, 0, 0, FOOD, 0); smell.send(); crumbs.send();
      const last = sim.line[sim.line.length - 1]; if ((mark -= dt) < 0 && last && !last.player) { mark = 0.55; marks.push({ x: last.x, z: last.z, t: sim.time }); if (marks.length > MARKS) marks.shift(); }
      for (let i = 0; i < MARKS; i++) { const m = marks[i]; if (!m) { trail.set(i, 0, 0, 0, 0, KIN, 0); continue; } const age = sim.time - m.t; trail.set(i, m.x, floor.height(m.x, m.z) + 0.25, m.z, 1.25, KIN, (0.75 + clear.value * 0.2) * Math.max(0, 1 - age / 34) * smooth(44, 24, Math.hypot(m.x - me.x, m.z - me.z)) * smooth(1.5, 4, Math.hypot(m.x - me.x, m.z - me.z))); } trail.send();
      const all = [me, ...sim.line.filter((m) => !m.player)]; for (let i = 0; i < 9; i++) { const m = all[i]; if (!m) { kin.set(i, { x: 0, y: -50, z: 0 }, 0, 0, 0, 0, 0); continue; } const y = floor.height(m.x, m.z), s = Math.sin(m.yaw), q = Math.cos(m.yaw), rise = Math.atan2(floor.height(m.x + s, m.z + q) - floor.height(m.x - s, m.z - q), 2); kin.set(i, { x: m.x, y: y + 0.04, z: m.z }, BODY, m.yaw, rise, m.phase, clamp(m.speed / 2.5)); }
      hunter.set(0, { x: h.x, y: floor.height(h.x, h.z) + 0.75, z: h.z }, HUNTER, h.yaw, 0, h.phase * 1.4, 0.3 + clamp(h.speed / 6));
      controls.update(dt, camera, at, me.yaw, me.speed > 0.5, floor, []); Flock.eye = camera.position; water.update(dt, at, camera, k);
      const d = Math.hypot(h.x - me.x, h.z - me.z), threat = h.target === me ? clamp(1.25 - d / 26) : 0; chewing = damp(chewing, sim.eating && !done ? 1 : 0, 6, dt); tones.flow(chewing * 0.6, 0.1); sound.update(dt, { digging: chewing * 0.3, swimming: 0, threat: done || asking ? 0 : threat, size: 1 });
      hit = Math.max(0, hit - dt * 1.2); $('flash').style.opacity = hit.toFixed(2); const i = sim.joined; hud.text('score', `Food: ${sim.food.toFixed(0)}`); hud.text('clock', `${Math.max(0, Math.ceil(TIME - sim.time))} s left`); hud.text('place', i < 0 ? 'On your own' : i === 0 ? `Leading ${sim.line.length - 1}` : i === sim.line.length - 1 ? 'Last in the line' : `${NTH[i]} of ${sim.line.length}`);
      view.render();
    },
  };
}
