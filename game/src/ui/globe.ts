import * as THREE from 'three/webgpu';
import { Fn, If, abs, asin, atan, cos, cross, dot, exp, float, floor, fract, hash, length, max, min, mix, normalize, pow, rand, reflect, screenUV, select, sin, smoothstep, sqrt, texture, time, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { CLOUDS, EARTH, type Vec } from '../core/flight.ts';
import { fbm } from '../core/noise.ts';

/** Two fields of soft noise and the slope of the first, tiling, for coast detail, clouds and waves. */
function noiseTexture(n: number): THREE.DataTexture {
  const a = new Float32Array(n * n), d = new Uint8Array(n * n * 4), at = (x: number, y: number) => a[((y + n) % n) * n + (x + n) % n];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { a[y * n + x] = fbm(x / n * 8, y / n * 8, 5, 3, 8); d[(y * n + x) * 4 + 1] = 255 * fbm(x / n * 8, y / n * 8, 5, 71, 8); }
  const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; d[i] = byte(at(x, y)); d[i + 2] = byte(0.5 + (at(x + 1, y) - at(x - 1, y)) * n / 60); d[i + 3] = byte(0.5 + (at(x, y + 1) - at(x, y - 1)) * n / 60); }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/** Made once, and shared by the title and the way down. */
let shared: THREE.DataTexture | null = null;
/** Soft noise that tiles: two fields, and the slope of the first. */
export const softNoise = (): THREE.DataTexture => shared ??= noiseTexture(512);
const blank = () => { const t = new THREE.DataTexture(new Uint8Array([100, 0, 0, 255]), 1, 1); t.needsUpdate = true; return t; };

/**
 * The Earth seen from space down to a few metres above the waves, worked out for each pixel in one pass.
 * Everything is measured from the spot the flight ends at, because distances from the centre of the Earth are
 * too large for a graphics card to tell one wave from the next.
 *
 * The map holds the height of the land and the depth of the sea in red, and in green the distance to
 * the coast of today's North America, carried back with its old plate. Blue says how much grows on the land.
 *
 * A `wide` globe is the one on the title. It is only seen from space, but from every side, and it can stand between two maps.
 * There, every point is looked up where its block of the Earth lay on either map, so that the lands slide instead of fading.
 */
export class Globe {
  readonly scene = new THREE.Scene(); private lens = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private at = uniform(new THREE.Vector3()); private high = uniform(20000); private right = uniform(new THREE.Vector3()); private up = uniform(new THREE.Vector3()); private ahead = uniform(new THREE.Vector3());
  private east = uniform(new THREE.Vector3()); private zenith = uniform(new THREE.Vector3()); private south = uniform(new THREE.Vector3());
  readonly sun = uniform(new THREE.Vector3(0.5, 0.7, 0.4).normalize()); /** How strongly today's coastline is drawn, 0 to 1. */ readonly trace = uniform(0); /** Depth of the water around the spot, in metres, or 0 to follow the map. */ readonly depth = uniform(0);
  /** The poleward latitude, in degrees, from which land is under ice in the south and in the north; 95 for none. */ readonly ice = uniform(new THREE.Vector2(95, 95)); /** How much of the cloud is drawn, 0 to 1. */ readonly cover = uniform(1); /** How many metres the sea has fallen below the map. */ readonly fall = uniform(0); /** How far `depth` is trusted, 0 to 1. */ readonly sure = uniform(1);
  /** For a wide globe, a ring of rubble over the equator: how far it has spread round the Earth, and how much of it is drawn, 0 to 1. */ readonly ring = uniform(0); readonly haze = uniform(1);
  readonly map: any; /** For a wide globe, the next map in time, and how far towards it we are. */ readonly later: any; readonly blend = uniform(0); /** For a wide globe, the turn of every block from the first map to the next, and how far the fine shape of the ground is the one that the way down has, 0 to 1. */ readonly drift: any; readonly near = uniform(0);
  private bake: { scene: THREE.Scene; target: THREE.RenderTarget } | null = null; private mesh: THREE.Mesh; private look = new THREE.Vector3(); private shift: [number, number] = [0, 0];

  constructor(private renderer: THREE.WebGPURenderer, detail: 'high' | 'low', wide = false) {
    const map = this.map = texture(blank()), later = this.later = texture(blank()), still = new THREE.DataTexture(new Uint16Array(4), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType), noise = softNoise(), R = EARTH, layers = detail === 'high' ? 5 : 3;
    const { at, high, sun, trace } = this; still.needsUpdate = true; this.drift = texture(still);
    // Where two of these hold the same map while the shader is made, three would make them one for good, and the globe would leap from map to map.
    for (const t of [this.map, this.later, this.drift]) t.mergeable = false;
    const n2 = (p: any) => texture(noise, p);
    const metres = (v: any) => { const s = v.sub(0.50196).mul(2); return s.mul(abs(s)).mul(10000); };

    // Flat coordinates in km, spreading out from the spot, exact close to it.
    const flat = (v: any) => { const l = length(v.xz).max(1e-6); return v.xz.div(l).mul(atan(l, v.y.add(R))).mul(R); };
    // Those coordinates tear on the far side of the Earth, so a wide globe has a second set there, and fades between the two.
    const behind = (v: any) => { const l = length(v.xz).max(1e-6); return v.xz.div(l).mul(atan(l, v.y.add(R).negate())).mul(R).add(5300); };
    const both = (v: any, f: (c: any) => any): any => wide ? mix(f(flat(v)), f(behind(v)), smoothstep(0.12, -0.3, v.y.add(R).div(length(v.add(vec3(0, R, 0)))))) : f(flat(v));
    // The detail that the maps lack: how rough the coasts are, how the colour of the soil varies, and the slopes of small hills.
    const grain = (g: any) => vec4(n2(g.div(1500)).r.sub(0.5).add(n2(g.div(330)).g.sub(0.5).mul(0.6)).add(n2(g.div(70)).r.sub(0.5).mul(0.35)).add(wide ? float(0) : n2(g.div(13)).g.sub(0.5).mul(0.2)), n2(g.div(2600)).g.mul(0.6).add(n2(g.div(520)).r.mul(0.28)).add(n2(g.div(90)).g.mul(0.12)), n2(g.div(330)).ba.sub(0.5).add(n2(g.div(70)).ba.sub(0.5)));
    const sheets = wide ? this.prepare(grain, (n) => both(n.mul(R).sub(vec3(0, R, 0)), grain)) : null;

    const shade = Fn(() => {
      const q = screenUV.mul(2).sub(1), d = normalize(this.ahead.add(this.right.mul(q.x)).sub(this.up.mul(q.y))).toVar();
      const oc = at.add(vec3(0, R, 0)), b = dot(oc, d).toVar();
      /** Distance to a shell this many km above the sea, seen from outside it; negative if the ray misses. */
      const shell = (k: any) => { const h = high.sub(k), c = h.mul(float(2 * R).add(high).add(k)), w = b.mul(b).sub(c); return select(w.greaterThan(0).and(b.lessThan(0)), c.div(b.negate().add(sqrt(max(w, 0)))), float(-1)); };
      const t = shell(float(0)).toVar(), hit = t.greaterThan(0);
      const reach = max(t, 0), p = at.add(d.mul(reach)).toVar(), n = normalize(p.add(vec3(0, R, 0))).toVar();
      const g = flat(p).toVar(), pixel = reach.mul(0.0008);

      // --- the ground
      const w = normalize(this.east.mul(n.x).add(this.zenith.mul(n.y)).add(this.south.mul(n.z))), lat = asin(w.y.clamp(-1, 1)).toVar(), lon = atan(w.x, w.z);
      const place = (v: any) => vec2(atan(v.x, v.z).div(Math.PI * 2).add(0.5), asin(v.y.clamp(-1, 1)).div(Math.PI).add(0.5)), st: any = vec2(lon.div(Math.PI * 2).add(0.5), lat.div(Math.PI).add(0.5)).toVar();
      // Where this ground lay when the first map was drawn, and where it will lie on the next.
      const move = this.drift.sample(st).level(float(0)).xyz.toVar(), pace = length(move).max(1e-6).toVar(), axis = move.div(pace), turned = (k: any) => { const a = pace.mul(k); return w.mul(cos(a)).add(cross(axis, w).mul(sin(a))).add(axis.mul(dot(axis, w)).mul(float(1).sub(cos(a)))); };
      const was = wide ? place(turned(this.blend.negate())).toVar() : st, willBe = wide ? place(turned(float(1).sub(this.blend))).toVar() : st;
      const read = (o: any): any => wide ? mix(map.sample(was.add(o)).level(float(0)), later.sample(willBe.add(o)).level(float(0)), this.blend) : map.sample(st.add(o)).level(float(0));
      const seen = read(vec2(0, 0)).toVar();
      // Seen from everywhere, the detail is drawn once for the whole Earth and then moves with the ground. It dims where two copies mix, so it is raised a little there.
      const mixed = (this.blend as any).mul(this.blend).add(float(1).sub(this.blend).mul(float(1).sub(this.blend))), lift = mix(float(1), float(1).div(sqrt(mixed)), smoothstep(0.004, 0.03, pace)), spread = (v: any) => v.sub(vec4(0, 0.5, 0, 0)).mul(lift).add(vec4(0, 0.5, 0, 0));
      const detailed: any = (sheets ? mix(spread(mix(sheets.all.sample(was).level(float(0)), sheets.all.sample(willBe).level(float(0)), this.blend)), sheets.here.sample(st).level(float(0)), this.near) : grain(g)).toVar(), rough = detailed.x;
      const calm = wide ? mix(float(1), smoothstep(40, 420, length(g)), this.near) : smoothstep(40, 420, length(g)), known = smoothstep(1000, 80, length(g).add(n2(g.div(1300)).g.sub(0.5).mul(900))).mul(this.depth.greaterThan(0).select(this.sure, float(0))), base = mix(metres(seen.r), this.depth.negate(), known).toVar();
      const h = base.add(rough.mul(min(abs(base).mul(0.75).add(60), 900)).mul(calm)).add(this.fall).toVar();
      const dx = vec2(1 / 2048, 0), dy = vec2(0, 1 / 1024), slope = vec2(read(dx).r.sub(read(dx.negate()).r), read(dy).r.sub(read(dy.negate()).r));
      const fine = detailed.zw;
      const land = smoothstep(-4, 6, h).toVar();
      const tilt = vec2(slope.x.negate().mul(9).sub(fine.x.mul(0.5)), slope.y.mul(9).sub(fine.y.mul(0.5)));
      // Near the spot, east and south are x and z. Seen from every side, they have to be worked out for each place.
      const eastward = normalize(vec3(w.z, 0, w.x.negate())), southward = cross(eastward, w), local = (v: any) => vec3(dot(v, this.east), dot(v, this.zenith), dot(v, this.south));
      const bump = normalize(n.add((wide ? local(eastward).mul(tilt.x).add(local(southward).mul(tilt.y)) : vec3(tilt.x, 0, tilt.y)).mul(land)));
      const day = dot(n, sun).toVar(), dusk = smoothstep(-0.12, 0.25, day);
      const light = vec3(1, 0.96, 0.9).mul(exp(vec3(0.0058, 0.0135, 0.0331).mul(-6).div(max(day, 0).add(0.06)))).mul(smoothstep(-0.08, 0.1, day)).toVar();

      // Bare ground: sand near the sea, darker rock inland, pale heights. Before there were plants, that was all.
      const dirt = detailed.y, ground = mix(mix(vec3(0.36, 0.21, 0.115), vec3(0.17, 0.1, 0.07), smoothstep(0.42, 0.66, dirt)), vec3(0.46, 0.34, 0.22), smoothstep(0.5, 0.32, dirt).mul(smoothstep(900, 100, h)));
      const rock = mix(mix(vec3(0.4, 0.33, 0.24), ground, smoothstep(0, 130, h)), vec3(0.3, 0.27, 0.25), smoothstep(1200, 3500, h));
      const grown = smoothstep(0.05, 0.36, seen.b.add(dirt.sub(0.5).mul(0.35)).mul(smoothstep(0, 0.12, seen.b))), leaf = mix(vec3(0.17, 0.17, 0.06), vec3(0.028, 0.075, 0.022), smoothstep(0.25, 0.75, seen.b.add(dirt.sub(0.5).mul(0.3))));
      const cold = abs(lat).mul(180 / Math.PI).add(max(h, 0).div(125)).add(rough.mul(7)), frozen = select(lat.lessThan(0), smoothstep(this.ice.x, this.ice.x.add(3), cold), smoothstep(this.ice.y, this.ice.y.add(3), cold)).toVar();
      const earth = mix(mix(rock, leaf, grown.mul(0.92)), vec3(0.72, 0.77, 0.82), frozen).mul(max(dot(bump, sun), 0).mul(1.45).add(0.04)).mul(light);

      const depth = max(h.negate(), 0), sea = mix(mix(vec3(0.055, 0.25, 0.25), vec3(0.018, 0.11, 0.16), smoothstep(5, 130, depth)), vec3(0.004, 0.022, 0.06), smoothstep(90, 1900, depth));
      const near = smoothstep(120, 6, reach), wind = vec2(time.mul(0.004), time.mul(0.0025));
      const swell = n2(g.div(3.1).add(wind.mul(0.6))).ba.sub(0.5).mul(0.6).add(n2(g.div(0.61).sub(wind.yx.mul(1.6))).ba.sub(0.5)).add(n2(g.div(0.093).add(wind.mul(5))).ba.sub(0.5).mul(0.9)).add(n2(g.div(0.017).sub(wind.yx.mul(14))).ba.sub(0.5).mul(0.7)).mul(near).mul(0.42);
      const face = normalize(n.sub(vec3(swell.x, 0, swell.y))), r = reflect(d, face), fres = pow(float(1).sub(max(dot(face, d.negate()), 0)), 5).mul(0.94).add(0.02);
      const above = mix(vec3(0.5, 0.62, 0.72), vec3(0.09, 0.22, 0.46), pow(max(r.y, 0), 0.55));
      const spark = max(dot(r, sun), 0), glint = pow(spark, 900).mul(26).mul(near).add(pow(spark, mix(float(22), float(260), near)).mul(mix(mix(float(0.16), float(0.035), smoothstep(100, 3000, high)), float(1.6), near)));
      const water = sea.mul(max(day, 0).mul(1.1).add(0.03)).mul(light).add(above.mul(fres).mul(dusk).mul(near.mul(0.85).add(0.15))).add(light.mul(glint));
      const colour = mix(water, earth, land).toVar();

      // Today's coast, as a fine glowing line of the same width at any height.
      const broad = max(pixel.mul(1.6), 9), drawn = (v: any) => { const line = abs(v.sub(0.50196)).mul(2 * 640); return smoothstep(broad.mul(1.7), broad.mul(0.5), line).mul(0.85).add(smoothstep(broad.mul(9), 0, line).mul(0.13)).mul(select(v.greaterThan(0.004), float(1), float(0))); };
      // Between two maps the lines themselves are faded: the mean of two distances would draw a coast where there is none.
      const coastline = wide ? mix(drawn(map.sample(was).level(float(0)).g), drawn(later.sample(willBe).level(float(0)).g), this.blend) : drawn(seen.g);
      colour.addAssign(vec3(1, 0.72, 0.32).mul(coastline).mul(trace));

      // --- clouds, as a few thin sheets one above the other
      const cloud = (v: any, lift: any, soft: any) => both(v, (c) => {
        const up = normalize(v.add(vec3(0, R, 0))), y = dot(vec3(this.east.y, this.zenith.y, this.south.y), up);
        const soft1 = n2(c.div(7400)), soft2 = n2(c.div(2300).add(0.21)), bend = soft1.rg.sub(0.5).mul(3800).add(soft2.rg.sub(0.5).mul(560)), e = c.add(bend).add(time.mul(2));
        const big = n2(e.div(vec2(9800, 6100)).add(0.37)).g, mid = n2(e.div(vec2(2300, 1500))).r, small = n2(e.div(330)).g, tiny = wide ? float(0.5) : n2(c.div(37)).r, wisp = wide ? float(0.5) : n2(c.div(6.3)).g, puff = wide ? float(0.5) : n2(c.div(1.1)).r;
        // Wet belts at the equator and the middle latitudes, drier ones between, as on any turning globe with this much sun.
        const belt = exp(y.mul(y).mul(-60)).mul(0.07).add(smoothstep(0.55, 0.85, abs(y)).mul(0.09)).sub(exp(abs(y).sub(0.4).pow(2).mul(-50)).mul(0.05));
        const open = smoothstep(900, 60, length(c)).mul(0.045);
        const m = big.mul(0.44).add(mid.mul(0.31)).add(small.mul(0.12)).add(tiny.mul(0.07)).add(wisp.mul(0.04)).add(puff.mul(0.03)).add(belt).sub(open);
        return smoothstep(float(0.52).add(lift), float(0.52).add(lift).add(soft), m).pow(1.25).mul(this.cover);
      });
      const shadow = cloud(p.add(sun.mul(float(CLOUDS + 6).div(max(sun.y, 0.3)))), float(0.012), float(0.2)).mul(0.55);
      colour.mulAssign(float(1).sub(shadow.mul(smoothstep(0, 0.3, day))));
      colour.assign(select(hit, colour, vec3(0)));

      // --- the air: how much of it the ray goes through, and what it scatters
      const H = 8.5, thin = exp(high.div(-H)), low = b.div(length(oc)), chap = (mu: any) => float(1).div(mu.add(0.025));
      const skim = max(sqrt(max(dot(oc, oc).sub(b.mul(b)), 0)).sub(R), 0);
      const through = select(hit, min(chap(max(dot(n, d).negate(), 0)).sub(thin.mul(chap(max(low.negate(), 0)))).mul(H), reach), select(b.greaterThan(0), thin.mul(chap(max(low, 0))).mul(H), max(exp(skim.div(-H)).mul(80).sub(thin.mul(chap(max(low.negate(), 0)))), 0).mul(H))).max(0);
      const tau = vec3(0.0058, 0.0135, 0.0331).mul(through), pass = exp(tau.negate());
      const mid = normalize(select(hit, p, at.add(d.mul(max(b.negate(), 0)))).add(vec3(0, R, 0))), sunny = dot(mid, sun);
      // From space the blue veil is held back a little, as a photographer would, so that the lands keep their colour.
      const glow = vec3(0.62, 0.74, 0.92).mul(select(hit, mix(float(1), float(0.27), smoothstep(30, 2500, high).mul(smoothstep(0.12, 0.6, dot(n, d).negate()))), float(1))).mul(smoothstep(-0.22, 0.35, sunny)).mul(mix(vec3(1.25, 0.72, 0.4), vec3(1), smoothstep(-0.05, 0.3, sunny)));
      const halo = pow(max(dot(d, sun), 0), 24).mul(0.6).mul(thin);
      // Stars only show where there is no air in front of them.
      const cell = d.mul(170), id = floor(cell).add(200), seed = hash(floor(hash(id.x.add(id.y.mul(401))).mul(30000)).add(id.z.mul(401))), star = smoothstep(0.32, 0.04, length(fract(cell).sub(0.5))).mul(smoothstep(0.985, 1, seed)).mul(1.4);
      const veil = (from: any) => from.mul(pass).add(glow.mul(vec3(1).sub(pass)).mul(halo.add(0.72)));
      const out = veil(select(hit, colour, vec3(star))).toVar();
      // The sheets go over the air below them; from up here nearly all of it is.
      for (let i = 0; i < layers; i++) {
        const lift = i / Math.max(1, layers - 1), k = CLOUDS - 1.6 + lift * 3.2, tc = shell(float(k)).toVar(), v = at.add(d.mul(max(tc, 0)));
        const seenFrom = smoothstep(0, 0.5, high.sub(k)), a = cloud(v, float(lift * 0.055 - 0.012), float(0.235)).mul(detail === 'high' ? 0.5 : 0.72).mul(select(tc.greaterThan(0), seenFrom, float(0)));
        const nc = normalize(v.add(vec3(0, R, 0))), lit = max(dot(nc, sun), 0), sunlight = exp(vec3(0.0058, 0.0135, 0.0331).mul(-5).div(lit.add(0.06))).mul(smoothstep(-0.06, 0.12, dot(nc, sun)));
        const edge = smoothstep(0, 0.12, dot(nc, d).negate());
        out.assign(mix(out, sunlight.mul(lit.mul(0.75).add(0.2)).mul(0.62 + lift * 0.5).add(vec3(0.02, 0.03, 0.05).mul(lit)), a.mul(edge)));
      }
      if (wide) If(this.ring.greaterThan(0), () => {
        // The ring lies flat over the equator. Its shape is made up; its edge is about as far out as the Earth can tear a loose asteroid apart.
        const pole = vec3(this.east.y, this.zenith.y, this.south.y), dense = (k: any) => { const band = n2(vec2(k.mul(0.83), 0.37)).r.mul(0.65).add(n2(vec2(k.mul(4.1), 0.71)).g.mul(0.35)); return smoothstep(1.38, 1.46, k).mul(smoothstep(2.3, 2.16, k)).mul(smoothstep(0.3, 0.62, band).mul(0.8).add(0.12)); };
        const far = dot(oc, pole).negate().div(dot(d, pole)).toVar(), q = oc.add(d.mul(far)).toVar(), k = length(q).div(R).toVar(), front = far.greaterThan(0).and(hit.not().or(far.lessThan(t)));
        // It begins as a streak on the near side. The inner pieces go round faster, so the streak is sheared as it grows.
        const c0 = normalize(oc.sub(pole.mul(dot(oc, pole)))), s0 = cross(pole, c0), turn = atan(dot(q, s0), dot(q, c0)).sub(k.sub(1.8).mul(-1.1).mul(float(1).sub(this.ring))), round = smoothstep(0, 0.28, this.ring.mul(3.6).sub(abs(turn))).mul(smoothstep(0, 0.12, this.ring));
        const back = dot(q, sun), shade2 = select(back.lessThan(0), smoothstep(0.97, 1.03, length(q.sub(sun.mul(back))).div(R)), float(1));
        const speck = n2(vec2(turn.mul(1.9), k.mul(7))).r.mul(0.5).add(0.75), dust = vec3(0.62, 0.55, 0.47).mul(speck).mul(shade2.mul(0.96).add(0.04));
        // The shadow it throws on the ground, seen where the light comes through it.
        const up2 = dot(n, pole).negate().div(dot(sun, pole)), cast = select(hit.and(up2.greaterThan(0)), dense(length(n.add(sun.mul(up2)))), float(0)).mul(this.ring).mul(this.haze); out.mulAssign(float(1).sub(cast.mul(0.5)));
        out.assign(mix(out, dust, select(front, dense(k).mul(round), float(0)).mul(this.haze).mul(0.92)));
      });
      // Falling through the cloud itself.
      const inside2 = exp(high.sub(CLOUDS).div(1.5).pow(2).negate()).mul(0.97);
      out.assign(mix(out, vec3(0.72, 0.78, 0.84).mul(d.y.mul(0.25).add(0.9)), inside2));
      return vec4(out.add(rand(screenUV.add(fract(time))).sub(0.5).mul(0.006)).max(0), 1);
    });
    const m = new THREE.MeshBasicNodeMaterial({ depthTest: false, depthWrite: false }); m.colorNode = shade();
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); this.mesh.frustumCulled = false; this.mesh.position.z = -0.5;
    this.scene.add(this.mesh);
  }

  /** Draws the detail of the ground on two sheets: one for the whole Earth, without any seam, and one that settle() draws around a spot. */
  private prepare(grain: (g: any) => any, around: (n: any) => any): { all: any; here: any } {
    const at = () => { const a = uv().y.sub(0.5).mul(Math.PI), o = uv().x.sub(0.5).mul(Math.PI * 2); return vec3(cos(a).mul(sin(o)), sin(a), cos(a).mul(cos(o))); };
    const sheet = (shade: () => any) => {
      const m = new THREE.MeshBasicNodeMaterial({ depthTest: false, depthWrite: false }); m.fragmentNode = Fn(shade)(); const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), scene = new THREE.Scene(); mesh.frustumCulled = false; mesh.position.z = -0.5; scene.add(mesh);
      const target = new THREE.RenderTarget(2048, 1024, { type: THREE.HalfFloatType, depthBuffer: false }); target.texture.wrapS = THREE.RepeatWrapping; return { scene, target };
    };
    // Looked at from three sides and mixed, so that nothing is stretched anywhere.
    const all = sheet(() => { const w = at().toVar(), k = pow(abs(w), vec3(5)).toVar(), q = w.mul(EARTH); return grain(q.yz.add(900)).mul(k.x).add(grain(q.xz.add(4100)).mul(k.y)).add(grain(q.xy.add(7700)).mul(k.z)).div(k.x.add(k.y).add(k.z)); });
    const here = this.bake = sheet(() => { const w = at(); return around(vec3(dot(w, this.east), dot(w, this.zenith), dot(w, this.south))); });
    const kept = this.renderer.getRenderTarget(); this.renderer.setRenderTarget(all.target); this.renderer.render(all.scene, this.lens); this.renderer.setRenderTarget(kept);
    return { all: texture(all.target.texture), here: texture(here.target.texture) };
  }
  /** Draws the fine shape of the ground around the present spot, as the way down will have it. */
  settle(): void { if (!this.bake) return; const { scene, target } = this.bake, kept = this.renderer.getRenderTarget(); this.renderer.setRenderTarget(target); this.renderer.render(scene, this.lens); this.renderer.setRenderTarget(kept); }

  /** Points the camera. `half` is the tangent of half the vertical angle of view, `aside` moves the picture right and up in half-screens, to leave room for the words. */
  face(frame: { east: number[]; up: number[]; south: number[] }): void { this.east.value.fromArray(frame.east); this.zenith.value.fromArray(frame.up); this.south.value.fromArray(frame.south); }
  aim(frame: { east: number[]; up: number[]; south: number[] }, at: number[], height: number, ahead: THREE.Vector3, up: THREE.Vector3, half: number, aspect: number, aside: [number, number]): void {
    // The frame's vectors are given in globe coordinates.
    this.face(frame);
    this.at.value.fromArray(at); this.high.value = height; const right = new THREE.Vector3().crossVectors(ahead, up).normalize();
    this.right.value.copy(right).multiplyScalar(half * aspect); this.up.value.crossVectors(right, ahead).normalize().multiplyScalar(half);
    this.look.copy(ahead); this.shift = aside; this.ahead.value.copy(ahead).addScaledVector(this.right.value, -aside[0]).addScaledVector(this.up.value, -aside[1]);
  }
  /** Where a point of the globe falls in the picture, from -1 to 1 to the right and up, and how squarely it faces the camera (0 or less: over the horizon). */
  screen(q: Vec): { x: number; y: number; facing: number } {
    const n = new THREE.Vector3(...q), v = new THREE.Vector3(n.dot(this.east.value), n.dot(this.zenith.value), n.dot(this.south.value)), up = v.clone();
    v.multiplyScalar(EARTH); v.y -= EARTH; v.sub(this.at.value); const z = v.dot(this.look), r = this.right.value, u = this.up.value;
    return { x: v.dot(r) / r.lengthSq() / z + this.shift[0], y: v.dot(u) / u.lengthSq() / z + this.shift[1], facing: -v.normalize().dot(up) };
  }
  async warm(): Promise<void> { await this.renderer.compileAsync(this.scene, this.lens); }
  render(): void { this.renderer.render(this.scene, this.lens); }
}
