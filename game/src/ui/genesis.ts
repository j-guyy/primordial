import * as THREE from 'three/webgpu';
import { Break, Fn, If, Loop, abs, dot, exp, float, floor, fract, hash, instancedDynamicBufferAttribute, length, max, min, mix, normalGeometry, normalize, positionGeometry, pow, reflect, screenUV, select, smoothstep, texture, time, uniform, uniformArray, vec2, vec3, vec4 } from 'three/tsl';
import { View, type Quality } from '../core/view.ts';
import { clamp, lerp, rng, smooth } from '../core/noise.ts';
import { DIVE, FILM, TOUCH, YEARS, yearAt } from '../data/origins.ts';
import { softNoise } from './globe.ts';

const STEADY = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** One unit is the radius of the Earth. The two worlds touch here, 45 degrees off the line they move on. */
const THEIA = 0.53, SPEED = 1, MOON = 0.27, HIT = new THREE.Vector3(Math.SQRT1_2, Math.SQRT1_2, 0), MEET = HIT.clone().multiplyScalar(1 + THEIA * 0.94);
const SUN = new THREE.Vector3(-0.82, 0.42, 0.42).normalize(), BLOBS = 6;
/** Time of the impact itself, which runs slowly at the moment they touch. */
const beat = (t: number) => { const s = t - TOUCH; return s < 0 ? s : s < 2 ? s * 0.45 : 0.9 + (s - 2) * 0.85; };

/** The way of the Moon after the impact: thrown out ahead, and round into an orbit close by. */
const orbit = (s: number): [number, number] => [1.5 + 1.75 * (1 - Math.exp(-s / 3.2)), 0.785 + 2.1 * (1 - Math.exp(-s / 4.5)) + 0.05 * s];
const round = (r: number, a: number) => new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, Math.sin(a * 1.3) * r * 0.06);
/** Theia as six balls of rock, which look like one until they touch the Earth: the main body, three pieces of an arm, a piece that falls back, and the Moon. */
function blobs(s: number): THREE.Vector4[] {
  const back = MEET.clone().add(new THREE.Vector3(-s * SPEED, s < 0 ? 0.012 * s * s : 0, 0)), [far, turn] = orbit(Math.max(0, s)), join = smooth(0, 1.1, s), out: THREE.Vector4[] = [];
  const put = (offset: [number, number], to: THREE.Vector3, r0: number, r: number) => { const p = back.clone().add(new THREE.Vector3(offset[0], offset[1], 0)).lerp(to, join); out.push(new THREE.Vector4(p.x, p.y, p.z, lerp(r0, r, join))); };
  put([0, 0], round(lerp(1.42, 0.35, smooth(0.3, 4.5, s)), 0.785 + 0.5 * smooth(0, 4, s)), THEIA, 0.5);
  for (const f of [0.28, 0.52, 0.76]) { const fall = smooth(5 + f * 2, 11 + f * 3, s); put([-0.1 * f, 0.1 * f], round(lerp(lerp(1, far, f ** 0.9), 0.6, fall), turn - (1 - f) * 1.15 * smooth(0, 4, s)), 0.3, lerp(0.3, 0.13, smooth(1, 6, s)) * (1 - 0.8 * fall)); }
  const up = 1.35 + 0.75 * Math.sin(clamp(s / 8.6) * Math.PI) - 0.9 * smooth(6.5, 9.5, s); put([0, 0.05], round(up, 0.785 + 1.35 * smooth(0, 9, s)), 0.35, 0.13);
  put([-0.12, 0.12], round(far, turn), 0.27, lerp(0.24, MOON, smooth(4, 9, s))); return out;
}

/** What the Earth looks like at one moment. */
interface Look { heat: number; steam: number; sea: number; haze: number; ice: number; land: number; green: number; cloud: number }
const mixLook = (list: [number, Look][], t: number): Look => { let i = 1; while (i < list.length - 1 && list[i][0] < t) i++; const [a, x] = list[i - 1], [b, y] = list[i], k = smooth(a, b, t); return Object.fromEntries(Object.keys(x).map((n) => [n, lerp(x[n as keyof Look], y[n as keyof Look], k)])) as unknown as Look; };
const look = (heat: number, steam: number, sea: number, haze: number, ice = 0, land = 0, green = 0, cloud = 0): Look => ({ heat, steam, sea, haze, ice, land, green, cloud });
const YOUNG: [number, Look][] = [[0, look(0.3, 0, 0, 0.2)], [TOUCH, look(0.34, 0, 0, 0.25)], [TOUCH + 5, look(1.12, 0, 0, 0.5)], [35, look(1.02, 0, 0, 0.6)], [42, look(0.5, 0.75, 0, 0.9)], [45, look(0.36, 1, 0, 1)], [48, look(0.2, 0.95, 1, 1)], [53, look(0.05, 0.3, 1, 0.9, 0, 0.03, 0.55, 0.6)], [FILM, look(0.03, 0.2, 1, 0.85, 0, 0.04, 0.6, 0.6)]];
const GROWN: [number, Look][] = [[0, look(0.03, 0.15, 1, 0.9, 0, 0.05, 0.6, 0.6)], [6.2, look(0, 0.05, 1, 0.75, 0, 0.16, 1, 0.55)], [10.8, look(0, 0, 1, 0.1, 0.05, 0.26, 0.5, 0.6)], [15.1, look(0, 0, 1, 0, 0.1, 0.32, 0.1, 0.62)], [16.6, look(0, 0, 1, 0, 1, 0.32, 0, 0.25)], [17.7, look(0, 0, 1, 0, 1, 0.32, 0, 0.25)], [18.4, look(0, 0, 1, 0, 0.35, 0.32, 0, 0.6)], [18.9, look(0, 0, 1, 0, 1, 0.32, 0, 0.25)], [19.4, look(0, 0, 1, 0, 1, 0.32, 0, 0.3)], [21.5, look(0, 0, 1, 0, 0.08, 0.34, 0.1, 0.65)], [YEARS, look(0, 0, 1, 0, 0.02, 0.34, 0, 0.62)]];

type Shot = [t: number, at: [number, number, number], to: [number, number, number]];
const FLIGHT: Shot[] = [[0, [-5.6, 0.7, 2.7], [2.4, 0.75, 0]], [8.6, [-4.3, 1.3, 5.6], [1.4, 0.7, 0]], [14.4, [0.4, 1.0, 7.4], [0.75, 0.55, 0]], [18, [0.9, 1.5, 6.8], [0.2, 0.75, 0]], [24, [-0.9, 2.6, 10.2], [-0.5, 0.2, 0]], [31, [-3.0, 1.8, 9.6], [-1.1, 0, 0]], [37, [-2.2, 0.9, 8.2], [-0.9, 0, 0]], [41, [-1.2, 0.5, 5.6], [0.3, 0, 0]], [46, [-0.6, 0.4, 4.6], [0.35, 0, 0]], [DIVE - 3, [0, 0.5, 4], [0.3, 0.05, 0]], [FILM, [-0.32, 0.36, 1.06], [-0.1, 0.1, 0]]];
/** On a tall screen the camera starts farther behind the Earth, so that Theia is in the picture as well. */
const TALL: Shot[] = [[0, [-4.79, 1.84, 2.1], [8, 1.25, 0.33]], [8.6, [-6.33, 1.86, 3.38], [8, 1.1, 0.26]], ...FLIGHT.slice(2)];
const DRIFT: Shot[] = [[0, [-0.4, 0.4, 1.5], [0.1, 0.1, 0]], [5, [-1.5, 0.5, 4.2], [-0.42, 0, 0]], [14, [-0.9, 0.35, 4.4], [-0.6, 0, 0]], [18, [-0.5, 0.3, 3.5], [-0.5, 0, 0]], [23, [-0.4, 0.35, 4.7], [-0.62, 0, 0]], [YEARS, [-0.3, 0.3, 4.1], [-0.6, 0, 0]]];
const along = (list: Shot[], t: number): [THREE.Vector3, THREE.Vector3] => {
  let i = 1; while (i < list.length - 1 && list[i][0] < t) i++; const p = [list[Math.max(0, i - 2)], list[i - 1], list[i], list[Math.min(list.length - 1, i + 1)]], h = p[2][0] - p[1][0], u = clamp((t - p[1][0]) / h), a = new THREE.Vector3(), b = new THREE.Vector3();
  // A smooth curve through the shots, whatever the time between them.
  for (const [n, v] of [[1, a], [2, b]] as [1 | 2, THREE.Vector3][]) for (let c = 0; c < 3; c++) { const y = p.map((q) => q[n][c]), m1 = p[2][0] > p[0][0] ? (y[2] - y[0]) / (p[2][0] - p[0][0]) * h : 0, m2 = p[3][0] > p[1][0] ? (y[3] - y[1]) / (p[3][0] - p[1][0]) * h : 0; v.setComponent(c, (2 * u ** 3 - 3 * u * u + 1) * y[1] + (u ** 3 - 2 * u * u + u) * m1 + (3 * u * u - 2 * u ** 3) * y[2] + (u ** 3 - u * u) * m2); }
  return [a, b];
};

/** The birth of the Earth and the Moon, and later the long way from the first cells to the Cambrian, both seen from space. */
export class Genesis {
  private scene = new THREE.Scene(); private camera = new THREE.PerspectiveCamera(36, 1, 0.02, 200); private view: View;
  private at = uniform(new THREE.Vector3()); private ahead = uniform(new THREE.Vector3()); private right = uniform(new THREE.Vector3()); private up = uniform(new THREE.Vector3());
  private balls = uniformArray(Array.from({ length: BLOBS }, () => new THREE.Vector4(0, 0, -50, 0.1))); private melt = uniform(0.05); private thread = uniform(0); private ragged = uniform(0); private front = uniform(0); private flash = uniform(0); private moonHeat = uniform(0); private spin = uniform(0); private spot = uniform(HIT.clone()); private glowing = uniform(0);
  private earth = Object.fromEntries(['heat', 'steam', 'sea', 'haze', 'ice', 'land', 'green', 'cloud'].map((n) => [n, uniform(0)])) as unknown as Record<keyof Look, any>;
  private grains: { mesh: THREE.InstancedMesh; place: THREE.InstancedBufferAttribute; hot: THREE.InstancedBufferAttribute; p: Float32Array; v: Float32Array; size: Float32Array; born: Float32Array; time: number };

  constructor(private renderer: THREE.WebGPURenderer, private quality: Quality) {
    this.sky(); this.grains = this.dust(quality === 'high' ? 14000 : 5000); this.view = new View(renderer, this.scene, this.camera, 'low');
  }

  /** Both worlds, worked out for each pixel, so that they can melt into each other. */
  private sky(): void {
    const noise = softNoise(), balls = this.balls as any, { melt, front, flash, moonHeat, spin, glowing, earth: E } = this, high = this.quality === 'high', sun = vec3(...SUN.toArray()), hit = vec3(...HIT.toArray());
    const soft = (a: any, b: any, k: any) => { const h = float(0.5).add(b.sub(a).div(k.mul(2))).clamp(0, 1); return mix(b, a, h).sub(k.mul(h).mul(h.oneMinus())); };
    const line = (p: any, a: any, b: any) => { const ab = b.xyz.sub(a.xyz), k = dot(p.sub(a.xyz), ab).div(dot(ab, ab).add(1e-4)).clamp(0, 1); return length(p.sub(a.xyz).sub(ab.mul(k))).sub(mix(a.w, b.w, k).mul(this.thread)); };
    // Torn rock is lumpy, and hangs together in an arm for a while.
    const lumps = (p: any) => texture(noise, p.xy.mul(0.42).add(p.z.mul(0.31))).level(float(1)).r.sub(0.5).add(texture(noise, p.yx.mul(1.3).add(p.z)).level(float(1)).g.sub(0.5).mul(0.4)).mul(this.ragged);
    const rest = (p: any) => { let d: any = float(60); for (let i = 0; i < BLOBS; i++) { const b = balls.element(i); d = soft(d, length(p.sub(b.xyz)).sub(b.w), melt); } for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 5]]) d = soft(d, line(p, balls.element(i), balls.element(j)).add(this.thread.lessThan(0.02).select(float(9), float(0))), melt); return d.add(lumps(p)); };
    const map = (p: any) => soft(length(p).sub(1), rest(p), melt);
    // Noise from three sides, so that a ball has no seams.
    const tri = (p: any, n: any, f: number, shift = 0): any => { const w0 = (pow as any)(abs(n), 4), w = w0.div(w0.x.add(w0.y).add(w0.z)), q = p.mul(f).add(shift); return texture(noise, q.yz).mul(w.x).add(texture(noise, q.zx).mul(w.y)).add(texture(noise, q.xy).mul(w.z)); };
    // Craters of one size: at most one in each cell of a grid, a bowl with a raised rim. Gives how the ground leans, and how light it is.
    const craters = (q0: any, f: number) => { const q = q0.mul(f), id: any = floor(q).add(300), h1 = hash(floor(hash(id.x.add(id.y.mul(601))).mul(30000)).add(id.z.mul(601))), h2 = hash(h1.mul(9000).add(7)), h3 = hash(h1.mul(9000).add(31)), away = fract(q).sub(vec3(h2.mul(0.3).add(0.35), h3.mul(0.3).add(0.35), h1.mul(0.3).add(0.35))), l = length(away).add(1e-4), x = l.div(h2.mul(0.17).add(0.16)), there = smoothstep(0.35, 0.4, h3);
      const wall = smoothstep(0.35, 0.8, x).mul(smoothstep(1.02, 0.86, x)), apron = smoothstep(0.98, 1.08, x).mul(smoothstep(1.5, 1.08, x)); return { lean: away.div(l).mul(wall.negate().add(apron.mul(0.55))).mul(there), tone: smoothstep(0.9, 0.5, x).mul(-0.22).add(apron.mul(0.22)).mul(there) }; };
    const fire = (h: any) => vec3(pow(h, 1.7).mul(0.72), pow(h, 3.6).mul(0.15), pow(h, 7).mul(0.018));
    const shade = Fn(() => {
      const q = screenUV.mul(2).sub(1), d = normalize(this.ahead.add(this.right.mul(q.x)).sub(this.up.mul(q.y))).toVar(), ro = this.at, t = float(0).toVar(), gone = float(0).toVar(), near = float(9).toVar();
      Loop(high ? 72 : 44, () => { const e = map(ro.add(d.mul(t))); near.assign(min(near, e)); If(e.lessThan(t.mul(0.0009).add(0.0002)), () => { gone.assign(1); Break(); }); t.addAssign(e.mul(0.86)); If(t.greaterThan(40), () => { Break(); }); });
      // Stars, and a faint band of the dust that the worlds are made of.
      const cell = d.mul(150), id = floor(cell).add(200), seed = hash(floor(hash(id.x.add(id.y.mul(401))).mul(30000)).add(id.z.mul(401))), star = smoothstep(0.34, 0.03, length(fract(cell).sub(0.5))).mul(smoothstep(0.982, 1, seed)).mul(1.5);
      const band = exp(pow(d.y.add(d.x.mul(0.22)).sub(0.05), 2).mul(-26)).mul(texture(noise, vec2(d.x.add(d.z), d.y).mul(0.6)).r.mul(0.9).add(0.1));
      const colour = vec3(star).add(vec3(0.05, 0.032, 0.024).mul(band).mul(E.sea.oneMinus())).toVar();
      const p = ro.add(d.mul(t)).toVar(), a = length(p).sub(1), b = rest(p), other = smoothstep(-0.02, 0.05, a.sub(b)).toVar();
      If(gone.greaterThan(0.5), () => {
        const e = 0.003, n = normalize(vec3(map(p.add(vec3(e, 0, 0))).sub(map(p.sub(vec3(e, 0, 0)))), map(p.add(vec3(0, e, 0))).sub(map(p.sub(vec3(0, e, 0)))), map(p.add(vec3(0, 0, e))).sub(map(p.sub(vec3(0, 0, e)))))).toVar();
        // The Earth turns under its own axis. The other body carries its own pattern along.
        const cs = spin.cos(), sn = spin.sin(), turn = (v: any) => vec3(v.x.mul(cs).sub(v.z.mul(sn)), v.y, v.x.mul(sn).add(v.z.mul(cs)));
        const main = balls.element(BLOBS - 1), ground = mix(turn(p), p.sub(main.xyz).mul(1.6).add(3.7), step2(other)).toVar(), m = mix(turn(n), n, step2(other)).toVar(), swim = mix(spin.mul(0), time.mul(0.004), smoothstep(0.6, 1, E.heat));
        const wide = tri(ground.add(swim), m, 0.16).toVar(), bend = wide.rg.sub(0.5).mul(0.5), g2 = ground.add(vec3(bend.x, bend.y, bend.x.negate())).toVar(), mid = tri(g2, m, 0.55, 0.3).toVar(), fine = tri(g2, m, 1.9, 0.7).toVar(), tiny = tri(g2, m, 6.3, 0.1).toVar();
        const rough = mid.r.mul(0.5).add(fine.g.mul(0.32)).add(tiny.r.mul(0.18)).toVar(), bump = fine.ba.sub(0.5).mul(0.55).add(tiny.ba.sub(0.5).mul(0.5)).add(mid.ba.sub(0.5).mul(0.35));
        const across = normalize(vec3(n.z, 0, n.x.negate()).add(vec3(0.001, 0, 0))), upward = across.cross(n), solid = E.sea.mul(other.oneMinus()).oneMinus(), nn = normalize(n.sub(across.mul(bump.x).add(upward.mul(bump.y)).mul(mix(float(0.12), float(0.75), solid)))).toVar(), cold = smoothstep(0.55, 0.22, moonHeat).mul(other), pits = [craters(ground, 5.2), craters(ground.add(4.4), 11), craters(ground.add(9.1), 23)], lean = pits[0].lean.add(pits[1].lean.mul(0.85)).add(pits[2].lean.mul(0.6)), pale = pits[0].tone.add(pits[1].tone).add(pits[2].tone); nn.assign(normalize(nn.add(lean.mul(cold).mul(0.95))));
        const day = max(dot(nn, sun), 0).toVar(), dayside = smoothstep(-0.12, 0.3, dot(n, sun)).toVar();
        // Heat: what the whole body has, and what the impact brings, which runs round the Earth from where they touched.
        const angle = dot(normalize(p), hit).clamp(-1, 1).acos(), lead = front.sub(angle), wave = smoothstep(-0.12, 0.35, lead), rim = exp(pow(lead.sub(0.05).div(0.13), 2).negate()).mul(smoothstep(0, 0.4, front)).mul(smoothstep(3.6, 1.6, front));
        const own = mix(float(0.42), E.heat, wave).add(rim.mul(1.05)), torn = moonHeat.mul(mix(float(1), float(1.2).sub(smoothstep(0.1, 2.3, a).mul(0.5)).sub(rough.sub(0.5).mul(0.5)), glowing)).add(exp(max(a, 0).mul(-3)).mul(glowing).mul(0.35)), warm = mix(own, torn, other).add(exp(max(a, b).mul(-16)).mul(glowing).mul(0.5)).toVar();
        // Dark crust floats on it: a skin with glowing cracks when it is cool, a few rafts when it is hot.
        const ridge = pow(float(1).sub(abs(mid.g.sub(0.5).mul(2).add(fine.r.sub(0.5).mul(0.5)))), 13), hair = pow(float(1).sub(abs(fine.g.sub(0.5).mul(2).add(tiny.g.sub(0.5).mul(0.5)))), 11), open = smoothstep(rough.sub(0.05), rough.add(0.09), warm.mul(0.54)).toVar();
        const lava = fire(warm.mul(rough.mul(1.75).add(0.1)).clamp(0, 1.7)).mul(open).add(fire(warm.mul(1.6).clamp(0, 1.05)).mul(ridge.mul(0.85).add(hair.mul(0.4))).mul(smoothstep(0.06, 0.4, warm)));
        const basalt = mix(vec3(0.022, 0.018, 0.016), vec3(0.1, 0.08, 0.068), smoothstep(0.3, 0.7, rough)), grey = mix(vec3(0.075, 0.072, 0.07), vec3(0.3, 0.285, 0.265), smoothstep(0.32, 0.62, wide.r.mul(0.5).add(rough.mul(0.5))));
        const stone = mix(basalt, mix(vec3(0.2, 0.125, 0.085).mul(rough.mul(1.7).add(0.15)), grey, smoothstep(0.75, 0.2, moonHeat)).mul(pale.mul(cold).add(1)), other).toVar(); const bare = stone.mul(day.mul(1.35).add(0.005)).mul(open.oneMinus()).add(lava).toVar();
        // The sea, land and ice of the later Earth.
        const relief = wide.r.mul(0.62).add(mid.r.mul(0.26)).add(fine.r.mul(0.12)), dry = smoothstep(-0.008, 0.012, relief.sub(float(0.68).sub(E.land.mul(0.44)))).toVar(), shelf = smoothstep(-0.1, 0, relief.sub(float(0.68).sub(E.land.mul(0.44))));
        const lat = abs(m.y).add(rough.sub(0.5).mul(0.22)), frozen = smoothstep(0, 0.05, lat.sub(mix(float(1.12), float(-0.2), E.ice))).toVar();
        const deep = mix(vec3(0.007, 0.03, 0.075), vec3(0.012, 0.075, 0.058), E.green), shoal = mix(vec3(0.03, 0.15, 0.2), vec3(0.06, 0.19, 0.1), E.green), rust = mix(vec3(0.09, 0.052, 0.038), vec3(0.31, 0.215, 0.14), smoothstep(0.32, 0.68, rough)), white = mix(vec3(0.27, 0.36, 0.42), vec3(0.55, 0.6, 0.64), smoothstep(0.3, 0.55, rough)).sub(hair.mul(0.22));
        const glint = pow(max(dot(reflect(d, normalize(n.add(vec3(tiny.b.sub(0.5), tiny.a.sub(0.5), 0).mul(0.03)))), sun), 0), 26).mul(0.5).mul(dry.oneMinus()).mul(frozen.oneMinus()), sea = mix(mix(deep, shoal, shelf.mul(0.6)), rust, dry), top = mix(sea, white, frozen).mul(max(dot(mix(n, nn, max(dry, frozen).mul(0.8)), sun), 0).mul(2.3).add(0.005)).add(vec3(1, 0.86, 0.66).mul(glint));
        const vents = fire(float(1.0)).mul(smoothstep(0.7, 0.78, rough)).mul(dry).mul(E.heat.mul(10).min(1)), sheet = tri(ground.add(vec3(time.mul(0.0025), 0, 0)), m, 0.42, 0.5), curl = tri(ground.add(sheet.xyz.mul(0.22)), m, 1.5, 0.2);
        const wet = mix(bare, mix(top, top.add(vents), frozen.oneMinus()).toVar(), E.sea.mul(other.oneMinus())).toVar();
        const over = sheet.r.mul(0.6).add(curl.g.mul(0.4)), clouds = smoothstep(0.49, 0.7, over).mul(E.cloud).mul(0.92), lid = smoothstep(float(0.72).sub(E.steam.mul(0.6)), float(0.95).sub(E.steam.mul(0.6)), over).mul(E.steam.min(1)), under = fire(E.heat.mul(1.25)).mul(0.3).mul(lid);
        const cover = max(clouds, lid).mul(other.oneMinus()), tone = mix(vec3(0.8, 0.84, 0.88), mix(vec3(0.2, 0.115, 0.07), vec3(0.6, 0.45, 0.32), smoothstep(0.36, 0.66, sheet.g.mul(0.55).add(curl.r.mul(0.45)))), E.steam.min(1)), billow = max(dot(normalize(n.sub(across.mul(curl.b.sub(0.5)).add(upward.mul(curl.a.sub(0.5))).mul(1.1))), sun), 0);
        wet.assign(mix(wet, tone.mul(billow.mul(1.75).add(0.005)).add(under), cover.mul(mix(float(0.96), smoothstep(0.3, 0.44, curl.g).mul(0.22).add(0.76), E.steam.min(1)))));
        const edge = pow(float(1).sub(max(dot(n, d.negate()), 0)), 3.2), air = mix(vec3(0.26, 0.5, 1.05), vec3(1.0, 0.5, 0.2), E.haze.min(1));
        wet.addAssign(air.mul(edge.mul(0.5).add(E.haze.mul(0.03))).mul(dayside).mul(E.sea.mul(0.75).add(E.haze.mul(0.35)).min(1)).mul(other.oneMinus()));
        colour.assign(wet.add(fire(warm.min(1.1)).mul(edge).mul(0.25)));
      });
      // The light around a hot world, and the air of a cool one.
      const mid2 = dot(ro, d).negate(), close = ro.add(d.mul(max(mid2, 0))), miss = length(close).sub(1), out = gone.oneMinus();
      const halo = mix(vec3(0.3, 0.55, 1.1), vec3(1.0, 0.5, 0.2), E.haze.min(1)).mul(exp(max(miss, 0).mul(-52)).mul(0.6)).mul(smoothstep(-0.35, 0.4, dot(normalize(close), sun))).mul(E.sea.mul(0.6).add(E.haze.mul(0.4)).min(1));
      colour.addAssign(halo.mul(out)); colour.addAssign(vec3(1, 0.3, 0.07).mul(exp(max(near, 0).mul(-6)).mul(smoothstep(0.55, 1.2, max(E.heat, glowing))).mul(0.12)).mul(out));
      const spot = (this.spot as any).sub(ro), away = length(spot.sub(d.mul(dot(spot, d))));
      colour.addAssign(vec3(1, 0.75, 0.48).mul(exp(away.mul(-3.1)).mul(flash).mul(3.2))); colour.addAssign(vec3(1, 0.62, 0.34).mul(exp(away.mul(-0.7)).mul(flash).mul(0.22)));
      return vec4(colour.max(0).min(12), 1);
    });
    /** One body or the other, without a mix between two patterns. */
    const step2 = (v: any) => select(v.greaterThan(0.5), float(1), float(0));
    const m = new THREE.MeshBasicNodeMaterial({ depthTest: false, depthWrite: false }); m.vertexNode = vec4(positionGeometry.xy, 0, 1); m.colorNode = shade(); const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); quad.frustumCulled = false; quad.renderOrder = -10; this.scene.add(quad);
  }

  /** Rock thrown out by the impact. Each piece falls freely round the Earth; what stays up is slowly pressed into a ring. */
  private dust(count: number) {
    const place = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4), hot = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2); place.setUsage(THREE.DynamicDrawUsage); hot.setUsage(THREE.DynamicDrawUsage);
    const g = new THREE.IcosahedronGeometry(1, 0), m = new THREE.MeshBasicNodeMaterial({ transparent: false }), a = instancedDynamicBufferAttribute(place) as any, h = instancedDynamicBufferAttribute(hot) as any, balls = this.balls as any;
    // A piece behind one of the worlds is not drawn, because those have no depth of their own.
    const hidden = (c: any, r: any) => { const ray = a.xyz.sub(this.at), l = length(ray), d = ray.div(l), k = dot(c.sub(this.at), d), miss = length(c.sub(this.at).sub(d.mul(k))); return select(miss.lessThan(r).and(k.lessThan(l)), float(0), float(1)); };
    let shown: any = hidden(vec3(0), float(0.995)); for (const i of [0, 4, 5]) shown = shown.mul(hidden(balls.element(i).xyz, balls.element(i).w.mul(0.98)));
    const lit: any = vec3(...SUN.toArray()), chunk: any = vec3(1, 0.72, 0.85), way = h.y.mul(40).add(time.mul(h.y.mul(1.4).add(0.3))), c = way.cos(), s = way.sin(), q = (positionGeometry as any).mul(chunk), spun = vec3(q.x.mul(c).sub(q.y.mul(s)), q.x.mul(s).add(q.y.mul(c)), q.z), n0 = normalGeometry as any, n: any = vec3(n0.x.mul(c).sub(n0.y.mul(s)), n0.x.mul(s).add(n0.y.mul(c)), n0.z);
    m.positionNode = spun.mul(a.w).mul(shown).add(a.xyz); const f: any = h.x; m.colorNode = (vec4 as any)((vec3(pow(f, 1.6).mul(1.1), pow(f, 3.2).mul(0.25), pow(f, 6).mul(0.035)).add(vec3(0.12, 0.1, 0.085).mul((max as any)(dot(n, lit), 0).mul(2).add(0.03))) as any).toVarying('v_grain'), 1);
    const mesh = new THREE.InstancedMesh(g, m, count); mesh.frustumCulled = false; for (let i = 0; i < count; i++) mesh.setMatrixAt(i, new THREE.Matrix4()); this.scene.add(mesh);
    return { mesh, place, hot, p: new Float32Array(count * 3), v: new Float32Array(count * 3), size: new Float32Array(count), born: new Float32Array(count), time: 1e9 };
  }
  private launch(): void {
    const g = this.grains, rand = rng(4500), n = g.size.length, spread = () => rand() + rand() - 1;
    for (let i = 0; i < n; i++) {
      const k = rand(), born = rand() ** 2 * 1.5, a = 0.785 + born * 0.35 + spread() * 0.32, r = 1.02 + rand() * 0.12, z = spread() * 0.45, speed = lerp(0.62, 1.13, rand() ** 0.7), rise = lerp(-0.05, 0.95, rand());
      // Ahead along the way Theia went, and up.
      const tx = -Math.sin(a), ty = Math.cos(a), ux = Math.cos(a), uy = Math.sin(a), c = Math.cos(rise), s = Math.sin(rise); g.p.set([ux * r, uy * r, z * 0.8], i * 3); g.v.set([(tx * c + ux * s) * speed, (ty * c + uy * s) * speed, spread() * 0.42 * speed], i * 3); g.size[i] = k < 0.008 ? 0.02 + rand() * 0.02 : 0.003 + 0.011 * rand() ** 4; g.born[i] = born;
    }
    g.time = 0;
  }
  private grain(s: number, clear: number): void {
    const g = this.grains, n = g.size.length, A = g.place.array as Float32Array, H = g.hot.array as Float32Array; g.mesh.visible = s > 0 && clear > 0.01; if (!g.mesh.visible) { g.time = 1e9; return; }
    if (s < g.time) this.launch(); const dt = 1 / 40, MU = 0.62;
    while (g.time + dt <= s) { g.time += dt; for (let i = 0; i < n; i++) { if (g.born[i] > g.time || g.size[i] === 0) continue; const j = i * 3, x = g.p[j], y = g.p[j + 1], z = g.p[j + 2], r2 = x * x + y * y + z * z, r = Math.sqrt(r2); if (r < 0.985) { g.size[i] = 0; continue; } const k = -MU / (r2 * r) * dt, late = smooth(3, 9, g.time) * dt; let vx = g.v[j] + x * k, vy = g.v[j + 1] + y * k, vz = g.v[j + 2] + z * k; if (late) { const vr = (vx * x + vy * y) / r2, c = Math.sqrt(MU / r) / r, e = r < 4.6 ? late * 0.35 : 0; vx += (-vr * x + (-y * c - vx) * 0.25) * e; vy += (-vr * y + (x * c - vy) * 0.25) * e; vz -= (vz * 0.9 + z * 0.5) * e; } g.v[j] = vx; g.v[j + 1] = vy; g.v[j + 2] = vz; g.p[j] = x + vx * dt; g.p[j + 1] = y + vy * dt; g.p[j + 2] = z + vz * dt; } }
    for (let i = 0; i < n; i++) { const out = g.born[i] <= g.time ? 1 : 0; A[i * 4] = g.p[i * 3]; A[i * 4 + 1] = g.p[i * 3 + 1]; A[i * 4 + 2] = g.p[i * 3 + 2]; A[i * 4 + 3] = g.size[i] * out * clear; const age = g.time - g.born[i]; H[i * 2] = Math.max(0, 1.25 * Math.exp(-age / (3.2 + g.size[i] * 160))); H[i * 2 + 1] = (i % 97) / 97; } g.place.needsUpdate = g.hot.needsUpdate = true;
  }

  /** How loud the moment is, 0 to 1, for the sound. */ roar = 0;
  /** Puts everything where it belongs at this moment. */
  set(which: 'film' | 'years', time: number): void {
    const film = which === 'film', s = film ? beat(time) : 60, l = mixLook(film ? YOUNG : GROWN, time); for (const n of Object.keys(l) as (keyof Look)[]) this.earth[n].value = l[n];
    const list = this.balls.array as THREE.Vector4[], now = film ? blobs(s) : [];
    if (film) { now.forEach((b, i) => list[i].copy(b)); this.thread.value = 0.5 * smooth(0.2, 1.5, s) * (1 - smooth(4, 9.5, s)); this.ragged.value = 0.34 * smooth(0, 1.5, s) * (1 - smooth(9, 16, s)); this.melt.value = s < 0 ? 0.02 : lerp(0.02, 0.26, smooth(0, 1.2, s)) * (1 - 0.85 * smooth(8, 14, s)); if (s > 14) for (let i = 0; i < 5; i++) list[i].set(0, 0, 0, 0.3); }
    else { this.thread.value = this.ragged.value = 0; const a = 2.2 + time * 0.05, far = 7 + time * 0.12; for (let i = 0; i < 5; i++) list[i].set(0, 0, 0, 0.3); list[5].set(Math.cos(a) * far, 0.9, Math.sin(a) * far, MOON); this.melt.value = 0.02; }
    if (film && time > 42.5) list[5].set(lerp(7, 2.1, smooth(42.5, 56, time)), 1.25, -3.6, MOON); // round again, behind the Earth
    // Each settles back into a clean ball in time: the pieces inside the Earth stop pulling at its surface.
    this.front.value = film ? s < 0 ? -1 : 0.25 + s * 0.62 : 9; this.flash.value = film && s > -0.05 ? (STEADY ? 0.35 : 1) * smooth(-0.05, 0.3, s) * Math.exp(-Math.max(0, s - 0.2) / 0.8) + 0.4 * Math.exp(-(((s - 8.8) / 0.7) ** 2)) : 0; this.spot.value.copy(s < 6 ? HIT : round(1, 2.1)); this.glowing.value = film ? smooth(0, 0.6, s) * (1 - smooth(9, 14, s)) : 0;
    this.moonHeat.value = film ? s < 0 ? 0.24 : lerp(1.18, 0.1, smooth(5, 26, s)) : 0; this.spin.value = film ? time * 0.02 + Math.max(0, s) * 0.1 : 1.2 + time * 0.045; this.grain(film ? s : -1, film ? 1 - smooth(34, 41, time) : 0);
    this.roar = film ? Math.max(0.12 * smooth(TOUCH - 7, TOUCH, time) * (s < 0 ? 1 : 0), s > 0 ? Math.exp(-s / 5) : 0, 0.5 * Math.exp(-(((s - 8.8) / 1.2) ** 2))) : 0;
    const w = innerWidth, h = innerHeight, c = this.camera, tall = w < h, [at, to] = along(film ? tall ? TALL : FLIGHT : DRIFT, STEADY ? (film ? [3, 12, 20, 28, 34, 42, 52].filter((x) => x <= Math.max(3, time)).pop()! : 9) : time);
    // On a tall screen it stands farther back, and the worlds hang above the words.
    const near = film ? smooth(FILM, DIVE - 3, time) : smooth(0, 5, time); if (tall) { to.x *= 1 - 0.75 * near; at.sub(to).multiplyScalar(1 + 0.62 * near).add(to); to.y -= 0.35 * near; }
    if (film && !STEADY && s > 0) { const k = 0.03 * Math.exp(-s / 1.6); at.x += Math.sin(time * 41) * k; at.y += Math.sin(time * 53) * k; }
    c.aspect = w / h; c.fov = tall ? 50 : 36; c.updateProjectionMatrix(); c.position.copy(at); c.lookAt(to); c.updateMatrixWorld(); const half = Math.tan(c.fov * Math.PI / 360), ahead = to.clone().sub(at).normalize(), right = new THREE.Vector3().crossVectors(ahead, c.up).normalize();
    this.at.value.copy(at); this.ahead.value.copy(ahead); this.right.value.copy(right).multiplyScalar(half * c.aspect); this.up.value.crossVectors(right, ahead).multiplyScalar(half);
  }
  year(time: number): number { return yearAt(time); }
  async warm(): Promise<void> { this.set('film', TOUCH + 3); await this.renderer.compileAsync(this.scene, this.camera); this.set('film', 0); }
  render(): void { this.view.render(); }
  dispose(): void { this.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); }
}
