import * as THREE from 'three/webgpu';
import { mix, vec3, vec4 } from 'three/tsl';
import { clamp, damp, fbm, rng } from '../core/noise.ts';
import { View } from '../core/view.ts';
import { farawayFlock } from '../creature/faraway.ts';
import { Flock } from '../creature/kit.ts';
import { marineSnow, Water, type Climate } from '../world/water.ts';
import { begin, Clouds, Feeder, LAYERS, NODES, Straight } from './feeding-sim.ts';
import { netFlock } from './models.ts';
import { $, Dust, mudGrain, Plain, type Stage, type Trial } from './stage.ts';

/** Cold, open water near the south pole of the time. How clear and what colour it was is a guess. */
const COLD: Climate = { below: [0.012, 0.045, 0.055], level: [0.04, 0.15, 0.175], above: [0.2, 0.52, 0.55], haze: 0.0085, sun: 0xe6f4f0, sunlight: 3, sky: 0x8fc8d0, bounce: 0x4f5a50, skylight: 0.85, fill: 0.62, mirror: [[0.03, 0.05, 0.05], [0.07, 0.2, 0.22], [0.7, 1.1, 1.1]], exposure: 1.3, ripple: 0, shafts: 0.07, snow: [0.55, 0.68, 0.66], lamp: 0.7 };
const FOOD = [0.86, 0.8, 0.36], SILT = [0.36, 0.27, 0.19], PER = 84, TRAIL = 46, TIME = 180, NEAR = LAYERS * 4;

export function feeding(stage: Stage, length: number): Trial & { sim: unknown } {
  const { renderer, controls, hud, tones, sound } = stage, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.02 * length, 160 * length);
  const sea = new Clouds(length, 1 + Math.floor(Math.random() * 900)), me = new Feeder(length), S = sea.S, k = length / 5.6; begin(me, sea); const straight = new Straight(me);
  const water = new Water(scene, renderer, 1024, COLD, 256), snow = marineSnow(500, COLD.snow); scene.add(snow.mesh);
  const grain = mudGrain(34 * S, 1.2), mud = new THREE.MeshStandardNodeMaterial({ roughness: 1 }); mud.colorNode = vec4(mix(vec3(0.1, 0.1, 0.085), vec3(0.26, 0.25, 0.2), grain.shade), 1); mud.normalNode = grain.normal;
  const floor = new Plain(3600 * S, 90, (x, z) => (fbm(x / (260 * S) + 50, z / (260 * S) + 50, 3, 5) - 0.5) * 46 * S, mud); scene.add(floor.mesh);
  const body = farawayFlock('aegirocassis', 1.1), net = netFlock(); scene.add(body.mesh, net.mesh);
  const specks = new Dust(NEAR * (NODES * PER + TRAIL), { near: length * 0.5 }), haze = new Dust(NEAR * NODES, { near: length * 1.7, soft: 0 }); scene.add(haze.mesh, specks.mesh);
  // Where each speck sits in its cloud: thick in the core, thin outside. `took` holds how far one has gone into the net.
  const r = rng(4), gauss = () => Math.sqrt(-2 * Math.log(1 - r() * 0.999)) * Math.cos(r() * 6.283), seat = new Float32Array(NODES * PER * 5); for (let i = 0; i < seat.length; i += 5) { const wide = r() < 0.78 ? 0.62 : 2.1; seat.set([r(), gauss() * wide, gauss() * wide, gauss() * wide, 0.5 + r() ** 3 * 1.3], i); }
  const took = new Map<string, Float32Array>(); const wake = Float32Array.from({ length: TRAIL * 4 }, () => r());
  const view = new View(renderer, scene, camera, 'low'), target = new THREE.Vector3(); view.scale.value = k; view.focus.value = 15 * k;
  let t = 0, beat = 0, done = false, calm = 0, pass = 0, best = 0, tip = 0, wasOpen = true;
  controls.scale = k; controls.reset(me.yaw); controls.enabled = true; controls.distance = 34 * k;
  const TIPS: [() => boolean, string][] = [[() => t > 0.6, 'Steer into the cloud ahead. The thick middle holds most of the food.'], [() => pass > 1.5, 'The hum rises when food flows in. Follow the bend of the cloud.'], [() => t > 26, 'Between clouds, shut the net to swim faster. Open it again before you arrive.'], [() => t > 42, 'Clouds lie at three heights. Use Up and Down.'], [() => me.clog > 0.4, 'The net is clogging. Shut it to shake it clean, then open it.']];
  const toggle = () => { if (!me.open && me.shaking > 0) return; me.toggle(); if (!me.open && me.clog > 0.15) sound.cue('eat'); };
  $('net').onclick = toggle;

  const paint = (dt: number) => {
    const near = sea.near(me, t), mouth = me.mouth, reach = length * 0.55, pull = me.net * clamp(me.speed / (10 * me.quick)); let n = 0, h = 0;
    for (const c of near) {
      const colour = c.silt ? SILT : FOOD, L = c.nodes; let gone = took.get(c.key); if (!gone) took.set(c.key, gone = new Float32Array(NODES * PER));
      const close = Math.hypot(c.middle.x - me.x, c.middle.z - me.z) < 420 * S;
      for (let q = 0; q < NODES; q++) {
        const a = L[q], b = L[Math.min(NODES - 1, q + 1)], end = Math.min(1, 0.35 + Math.min(q, NODES - 1 - q) * 0.35);
        for (let i = 0; i < PER; i++) {
          const id = q * PER + i, e = id * 5, u = seat[e], w = c.core * end; let x = a.x + (b.x - a.x) * u + seat[e + 1] * w, y = a.y + (b.y - a.y) * u + seat[e + 2] * w * 0.8, z = a.z + (b.z - a.z) * u + seat[e + 3] * w, g = gone[id];
          if (close && g < 1 && pull > 0.1) { const dx = mouth.x - x, dy = mouth.y - y, dz = mouth.z - z, d2 = dx * dx + dy * dy + dz * dz; if (g > 0 || (d2 < reach * reach && r() < dt * (c.silt ? 2.2 : 3.2) * pull)) { g = gone[id] = Math.min(1, g + dt * 2.6 / me.slow); const f = g * g; x += dx * f; y += dy * f; z += dz * f; } }
          specks.set(n++, x, y, z, 0.8 * S * seat[e + 4], colour, g >= 1 ? 0 : (c.silt ? 0.62 : 0.85) * (1 - g * 0.5));
        }
        const m = c.left[q]; haze.set(h++, a.x, a.y, a.z, c.core * 3.7 * end, colour, (c.silt ? 0.34 : 0.3) * (0.25 + 0.75 * m));
      }
      // Stragglers stream out behind, thicker towards the cloud they came from.
      const f = sea.flow(c.layer), fl = Math.hypot(f.x, f.z); for (let i = 0; i < TRAIL; i++) { const e = i * 4, u = wake[e] ** 1.7, d = (60 + u * 420) * S; specks.set(n++, c.middle.x - f.x / fl * d + (wake[e + 1] - 0.5) * (90 + 200 * u) * S, c.middle.y + (wake[e + 2] - 0.5) * (40 + 90 * u) * S, c.middle.z - f.z / fl * d + (wake[e + 3] - 0.5) * (90 + 200 * u) * S, 0.8 * S, colour, 0.75 * (1 - u * 0.6)); }
    }
    specks.send(); haze.send();
  };

  return {
    scene, camera, sim: { me, sea, straight, get t() { return t; }, set t(v: number) { t = v; } }, key: (c) => { if (c === 'KeyF') toggle(); },
    update(dt) {
      if (!done) {
        const w = controls.read(); t += dt; me.update(dt, { x: w.x, z: w.z, up: (w.swim ? 1 : 0) - (w.dig ? 1 : 0) }, sea, t); straight.update(dt, sea, t);
        pass = me.rate > 0.08 ? pass + dt : Math.max(0, pass - dt * 2); best = Math.max(best, me.rate);
        while (tip < TIPS.length && !hud.busy && TIPS[tip][0]()) hud.say(TIPS[tip++][1], 6); if (tip < 4 && me.clog > 0.4 && !hud.busy) hud.say(TIPS[4][1], 5);
        if (t >= TIME) { done = true; const k = me.eaten / Math.max(0.1, straight.eaten); tones.flow(0, 0); stage.finish(`<h2>${me.eaten.toFixed(0)} mouthfuls</h2><p>That is <b>${k.toFixed(1)} times</b> what the same animal gets if it swims straight through each cloud without steering (${straight.eaten.toFixed(0)}). The aim for this test is at least 2 times.</p><p>What I would like to know: did steering feel good, and did you want another go?</p>`); }
      }
      target.set(me.x, me.y, me.z); floor.follow(me.x, me.z); beat += dt * (0.9 + 3 * me.speed / (17 * me.quick)) / me.slow;
      const shake = me.shaking > 0 ? 0.1 * Math.sin(t * 34) : 0, p = { x: me.x, y: me.y, z: me.z }, roll = clamp(-me.turn * 0.35 * me.slow, -0.4, 0.4), bend = clamp(-me.turn * 0.25, -0.35, 0.35); body.set(0, p, length, me.yaw, me.pitch, beat * 2.6, 0.55 + 0.4 * clamp(me.speed / (20 * me.quick)), 0, bend * 0.4, roll); net.set(0, p, length, me.yaw, me.pitch, beat, 0.4, me.net + shake, 0, roll);
      controls.update(dt, camera, target, me.yaw, me.speed > 2, floor, []); Flock.eye = camera.position; paint(dt);
      water.update(dt, target, camera, k); snow.centre.value.copy(camera.position).lerp(target, 0.5); snow.scale.value = k;
      calm = damp(calm, me.rate, 8, dt); tones.flow(done ? 0 : clamp(calm * 1.6), clamp(calm)); sound.update(dt, { digging: 0, swimming: clamp(me.speed / (30 * me.quick)) * 0.6, threat: 0, size: length > 100 ? 2 : 1 });
      hud.text('score', `Eaten: ${me.eaten.toFixed(0)}`); hud.text('clock', `${Math.max(0, Math.ceil(TIME - t))} s left`); hud.bar('fuel', me.fuel); hud.on('fuelrow', 'low', me.fuel < 0.2); hud.bar('clog', me.clog); hud.on('clogrow', 'low', me.clog > 0.55);
      if (wasOpen !== me.open || me.shaking > -1) { wasOpen = me.open; hud.text('net', me.open ? 'Shut net' : me.shaking > 0 ? 'Shaking' : 'Open net'); hud.on('net', 'on', me.open); }
      view.render();
    },
  };
}
