import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, color, exp, float, Fn, If, Loop, output, uniformArray, instancedBufferAttribute, mix, normalWorldGeometry, positionLocal, positionWorld, smoothstep, texture, time, uniform, uv, vec2, vec3, vec4, sin, mod } from 'three/tsl';
import { sight } from '../core/thrift.ts';
import { damp, lerp, rng } from '../core/noise.ts';
import { maskTexture, rippleTexture } from './textures.ts';
import { Shade } from './shade.ts';
import { aglow, shining } from './glow.ts';
import type { Ground } from '../creature/walker.ts';

type RGB = [number, number, number];
const PALE_SKY = new THREE.Color(0xf2eee2), PALE_MUD = new THREE.Color(0x9a8a70), PALE_SUN = new THREE.Color(0xfff3dd);
const LAMP = new THREE.Color(0xffe2bd), MOONLIT = new THREE.Color(0x8fb8e6), NIGHT_MUD = new THREE.Color(0x26313c);
/** What the water of one level looks like. Colours are linear light. */
export interface Climate {
  /** Water seen looking down, level and up. */
  below: RGB; level: RGB; above: RGB;
  /** How quickly things fade with distance, per cm, for a trilobite a few centimetres long. */
  haze: number;
  /** How much faster than the average red, green and blue are lost with distance. Clear sea water takes the red first; mud and algae take the blue as well. */
  absorb?: RGB;
  /** How bright the water glows around the sun, because fine mud throws most light forwards. */
  glow?: number;
  sun: number; sunlight: number; sky: number; bounce: number; skylight: number; fill: number;
  /** What shiny things reflect: from below, from the side, and the glow from the surface. */
  mirror: [RGB, RGB, RGB]; exposure: number;
  /** How strongly the waves above throw moving light on the floor, and how bright the shafts of light are. 0 is none. */
  ripple: number; /** The net of light blurs and fades with depth: between these two heights, down to this share of it. */ blur?: [number, number, number]; shafts: number; snow: RGB;
  /** Strength of the film crew's lamp. */
  lamp: number;
  /** How fast the edge of a shadow blurs with the height of what throws it. */ soft?: number;
  /** The lamp throws shadows of its own. For seas so dark that it, or something like it, is the only light; elsewhere the sun throws the only ones. */ lampShadow?: boolean;
  /** In a sea so dark that stirred water shines (see `glow.ts`): how strongly that light falls on things. */ stirred?: number;
  /** A pale world without sight can be drawn over this sea (see `veil`): its colour. */ veil?: RGB;
  /** Dead, dark water lies below the clear water (see `pit`): its colour, how many times faster things fade in it, and over how many cm the daylight above it falls to a third. */ deep?: { dark: RGB; thick: number; fall: number; /** The thin mist where the two meet. */ mist: RGB; /** Seen from above, that mist is a deck of cloud. */ deck?: boolean };
  /** Water that lies in two layers, with a sharp edge between them (see `layer`): the colour of the lower one deep inside and near its edge. */ layer?: { deep: RGB; edge: RGB; /** How quickly it swallows the light, per cm. */ thick: number; /** It has an underside as well (see `layer.from`), with clear water below, and keeps its colour all the way through. */ slab?: boolean };
}
/** The dead water of a sea that has some: the height of its top, and how far the player's eyes have got used to the dark, 0 to 1. */
export const pit = { lid: uniform(-1e5), used: uniform(0) };
/** The height of the edge between two layers of water. The game moves it. */
export const layer = { at: uniform(-1e5), /** The underside of a layer that has one. */ from: uniform(-2e5), /** How much of its usual thickness it has. */ veil: uniform(1) };
/** What the lower layer adds to a look along `way` for `dist`: how much of what lies behind it still shows, and its own light. Only the part of the look that runs below the edge counts. */
function lower(L: NonNullable<Climate['layer']>, way: any, dist: any, haze: any, texSize: number): (behind: any, water: any) => any {
  const eye = cameraPosition as any, end = way.y.mul(dist), low = eye.y.add(end.min(0)), deep = (at: any) => at.sub(low).div((end as any).abs().max(0.5)).clamp(0, 1) as any, under = deep(layer.at), over = eye.y.greaterThan(layer.at).select(float(1), float(0)) as any, beneath = (L.slab ? deep(layer.from) : float(0)) as any, low_ = (L.slab ? eye.y.lessThan(layer.from).select(float(1), float(0)) : float(0)) as any;
  const share = (L.slab ? under.sub(beneath).max(0) : under) as any, above = (L.slab ? over.max(low_) : over) as any, front = (L.slab ? dist.mul(under.oneMinus().mul(over).add(beneath.mul(low_))) : dist.mul(share.oneMinus()).mul(over)) as any, path = dist.mul(share) as any;
  // Slow swirls, seen where the look meets the edge.
  const q = eye.add(way.mul(front)).xz as any, map = maskTexture(Math.min(texSize, 256)), one = (texture(map, q.div(210).add(vec2(time.mul(0.004), time.mul(0.0025))) as any) as any).g, two = (texture(map, q.yx.div(83).add(vec2(time.mul(-0.007), time.mul(0.005))) as any) as any).g, swirl = smoothstep(0.75, 1.25, one.add(two)) as any;
  const much = exp(path.mul(-L.thick).mul(layer.veil)).oneMinus() as any, stain = mix(vec3(...L.edge).mul(swirl.mul(0.9).add(0.45)), vec3(...L.deep).mul(L.slab ? vec3(1, 1, 1) : vec3(2, 1.1, 1.75)), smoothstep(12, 120, path).mul(0.9)) as any, within = mix(vec3(...L.deep).mul(way.y.mul(0.8).add(1.25)), vec3(...L.edge).mul(swirl.mul(0.5).add(0.5)), smoothstep(0.12, 0.8, way.y)) as any, tone = mix(within, stain, above) as any, seenAt = exp(front.mul(haze).negate()) as any;
  return (behind, water) => mix(behind, mix(water, tone, seenAt), much);
}
/** A glowing line on everything that the edge touches, so that its height can be read off the wall. */
const brim = (L: NonNullable<Climate['layer']>): any => { const p = positionWorld as any, far = p.sub(cameraPosition).length().div(130).clamp(0, 3).add(1) as any /* softer from afar, or it looks drawn on */, w = sin(p.x.div(17).add(time.mul(0.7))).add(sin(p.z.div(11).sub(time.mul(0.9)))).mul(0.7), d = p.y.sub(layer.at).add(w).div(far) as any; return vec3(...L.edge).mul(exp(d.mul(d).div(-5)).mul(float(1.3).div(far.mul(far))).add(exp((d as any).abs().div(-9)).mul(0.35))); };
/** Deep and dim: the foot of the Burgess Shale escarpment. */
export const DIM: Climate = {
  below: [0.006, 0.02, 0.026], level: [0.018, 0.068, 0.082], above: [0.055, 0.2, 0.225], haze: 0.0084, absorb: [1.7, 0.92, 0.86], glow: 0.3, sun: 0x9fd8e0, sunlight: 2.1, sky: 0x6fb6bd, bounce: 0x4a3f30, skylight: 0.55, fill: 0.95,
  mirror: [[0.018, 0.02, 0.018], [0.03, 0.09, 0.105], [0.42, 0.85, 0.9]], exposure: 1.35, ripple: 0, shafts: 0, snow: [0.5, 0.62, 0.58], lamp: 1, soft: 0.16,
};
const below = uniform(new THREE.Vector3(...DIM.below)), level = uniform(new THREE.Vector3(...DIM.level)), above = uniform(new THREE.Vector3(...DIM.above));
/** Water colour by view direction: dim blue-green from above, near black below. */
/** The color of open water when looking this way, for ground that melts into it far off. */ export const clearWater = (y: any) => mix(mix(below, level, smoothstep(-0.35, 0.12, y)), above, smoothstep(0.05, 0.95, y).pow(1.4));
/** How much stirred-up mud hangs in the water, and how much of the light it has taken, each 0 to 1. */
const mud = uniform(0), gloom = uniform(0);
/** How far heavy cloud above the sea has put out the moving light, 0 to 1. */
const dull = uniform(0);
/** How brown the daylight is, 0 to 1, under a lid of muddy water. */
const amber = uniform(0);
/** How blue and pale the light is, 0 to 1, under a moon. */
const moon = uniform(0);
/** 1 while the lens is out of the water, in the open air. */
export const air = uniform(0);
const heaven = (y: any) => mix(mix((vec3 as any)(0.62, 0.6, 0.52), (vec3 as any)(0.72, 0.82, 0.86), smoothstep(-0.12, 0.02, y)), (vec3 as any)(0.085, 0.27, 0.6), smoothstep(0.0, 0.6, y).pow(0.55));
const muddied = (clear: any, y: any) => mix(clear, mix(vec3(0.045, 0.036, 0.025), vec3(0.15, 0.12, 0.082), smoothstep(-0.6, 0.9, y)), mud).mul(gloom.oneMinus()).mul(mix(vec3(1), vec3(1.05, 0.68, 0.34), amber)).mul(mix(vec3(1), vec3(0.42, 0.72, 1.3), moon));
export const waterColor = (y: any) => muddied(clearWater(y), y);
/** Where the sun stands, seen from the sea floor. */
const SUN = new THREE.Vector3(14, 52, -9), toSun = vec3(...SUN.clone().normalize().toArray()), glow = uniform(0.4);
/** The light the water itself sends towards the eye from one direction, brighter around the sun. */
const inWater = (way: any, extra: any = float(0)) => { const near = way.dot(toSun).max(0), y = way.y; const light = near.pow(5).mul(0.55).add(near.pow(28).mul(0.9)); return muddied(mix(clearWater(y).add(above.mul(light.mul(glow).mul(dull.oneMinus()))).add(extra), mix(heaven(y), (vec3 as any)(1.0, 0.56, 0.3), amber.mul(smoothstep(0.42, -0.02, y)).mul(near.mul(0.5).add(0.45))).mul(moon.mul(0.6).oneMinus()).add(light.mul(0.5).mul(dull.oneMinus())), air), y); };

/** The light that comes from all sides in this water, for whatever stands in it. */
export function skylight(renderer: THREE.WebGPURenderer, climate: Climate): THREE.Texture {
  const heaven = new THREE.Scene(), dome = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide });
  const up = normalWorldGeometry.y.negate();
  dome.colorNode = vec4(mix(vec3(...climate.mirror[0]), vec3(...climate.mirror[1]), smoothstep(-0.2, 0.2, up)).add(vec3(...climate.mirror[2]).mul(smoothstep(0.35, 1, up).pow(2))), 1);
  heaven.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), dome));
  return new THREE.PMREMGenerator(renderer).fromScene(heaven, 0.04).texture;
}

/**
 * What is seen along one line of sight where clear water lies on dark water. The line is cut where it passes from one to the other, and each part fades and glows in its own way,
 * so that light, haze and black can stand in one picture. `lit` is what stands at the end of the line, `far` how far off that is.
 */
function layered(C: Climate, haze: any, way: any, far: any, lit: any, extra: any, size: number): any {
  const D = C.deep!, a = (cameraPosition as any).y, slope = way.y.abs().max(1e-3).mul(way.y.lessThan(0).select(float(-1), float(1))), first = pit.lid.sub(a).div(slope), at = (cameraPosition as any).xz.add(way.xz.mul(first.clamp(0, 2500)));
  const net = rippleTexture(size), t = time.mul(0.008), wave = (texture(net, at.div(190).add(vec2(t, t.mul(0.6)))) as any).a.min((texture(net, at.yx.div(139).add(vec2(t.mul(-0.8), t))) as any).a), cut = pit.lid.add(wave.sub(0.3).mul(13)).sub(a).div(slope), crosses = cut.greaterThan(0).and(cut.lessThan(far)), near = crosses.select(cut, far), rest = far.sub(near), over = a.greaterThan(pit.lid.add(wave.sub(0.3).mul(13)));
  const absorb = vec3(...(C.absorb ?? [1.3, 0.92, 1])), U = over.select(near, rest), V = over.select(rest, near), through = (d: any, k: any) => exp(k.mul(d.mul(haze.negate())) as any) as any, tu = through(U, absorb), tv = through(V, mix(absorb, vec3(1), 0.7).mul(D.thick)), day = (y: any) => exp(y.sub(90).div(D.fall).min(0)) as any;
  const reach = float(0.6).div(haze), high = over.select(a.add(way.y.mul(U.min(reach))), pit.lid.add(way.y.mul(U.min(reach)))), clear = inWater(way, extra).mul(day(high)), black = muddied(vec3(...D.dark), way.y).mul(way.y.mul(0.5).add(1)).mul(pit.used.mul(0.9).add(1));
  /* Seen from above, the top of dead water that is full of bacteria is a deck of cloud. It is cut at several heights, and only the heaps reach the upper cuts, so that they stand up, hide one another and shift as you swim over them. */
  const cloudy = () => { const m = maskTexture(size), T = time.mul(0.003), fine = size > 300, cuts = fine ? 7 : 3, flow = (texture(net, at.div(290)) as any).xy.sub(0.5).mul(34) as any; let hue: any = float(0), left: any = float(1), seen: any = float(0); for (let i = 0; i < cuts; i++) { const q = i / (cuts - 1), d = pit.lid.add(20 - 34 * q).sub(a).div(slope) as any, p = (cameraPosition as any).xz.add(way.xz.mul(d.clamp(0, 2500))) as any, w = fine ? (texture(net, p.div(290).add(q * 0.04)) as any).xy.sub(0.5).mul(34) : flow, h = (texture(m, p.add(w).div(390).add(vec2(T, T.mul(0.4)))) as any).r.mul(0.62).add((texture(m, p.yx.add(w).div(127).add(vec2(T.mul(-1.5), T))) as any).r.mul(0.28)).add(fine ? (texture(m, p.div(41).add(0.37)) as any).g.mul(0.1) : float(0.05)) as any, even = mix(h, float(0.47), smoothstep(170, 460, d)) as any;
      const full = smoothstep(0.52 - 0.24 * q, 0.86 - 0.22 * q, even).mul(fine ? 0.56 : 0.72).mul(d.greaterThan(0).and(d.lessThan(far)).select(float(1), float(0))).mul(smoothstep(4, 40, d)) as any, shine = exp(d.max(0).mul(haze).mul(-1.15)) as any, part = left.mul(full); hue = hue.add(part.mul(shine).mul(1.5 - 1.25 * q)); seen = seen.add(part.mul(shine)); left = left.mul(full.oneMinus()); } return { hue, seen }; };
  const sheet = crosses.select(float(0.05).div(slope.abs().add(0.045)).min(0.62).mul(wave.mul(1.5).add(0.45)).min(0.85), float(0)).mul(smoothstep(0, 60, near)), mist = vec3(...D.mist).mul(day(pit.lid)).mul(over.select(float(1), float(D.deck ? 0.3 : 0.55)));
  const behind = over.select(mix(black, lit, tv), mix(clear, lit, tu)), below = mix(black, mix(behind, mist, sheet), tv) as any; if (!D.deck) return over.select(mix(clear, mix(behind, mist, sheet), tu), below);
  const deck = cloudy(), base = mix(clear, behind, tu) as any; return over.select(base.mul(deck.seen.oneMinus()).add(mist.mul(deck.hue)), below);
}
/** How much light reaches something at this height. */
const sunk = (D: NonNullable<Climate['deep']>, y: any) => mix(D.deck ? vec3(0.2, 0.2, 0.18).add(vec3(0.16, 0.13, 0.04).mul(pit.used)) : pit.used.mul(0.4).add(0.2), exp(y.sub(90).div(D.fall).min(0)) as any, smoothstep(pit.lid.sub(26), pit.lid.add(10), y));

const RINGS = 8, LINKS = 16, none = (n: number) => Array.from({ length: n }, () => new THREE.Vector4());
/**
 * What an animal without eyes knows of the world. The sea floor and everybody on it are always there as a dim, cool relief, like a model in clay, that
 * thins out evenly with distance, so that nothing blinks in or out. Whatever it can touch has colour, and so has all that the others in its line touch.
 * Round it lies a thin ring, whose glowing arcs say from which side a smell or a tremor comes. Steps of a hunter spread small red ripples.
 */
export const veil = {
  /** Fades it in. */ on: uniform(0), here: uniform(new THREE.Vector3()), /** Half a body length, on which all of it is scaled. */ unit: uniform(1), /** How far it touches. */ touch: uniform(4), /** A brighter view for those who need it. */ clear: uniform(0),
  /** The others that it touches through its line: where, and how far each reaches, or 0. */ links: uniformArray(none(LINKS), 'vec4'), most: LINKS,
  /** Ripples of steps: a middle, a radius and a strength. */ waves: uniformArray(none(RINGS), 'vec4'), rings: RINGS,
  /** The arcs of the ring, for food, its own kind and danger: a direction, a strength, and the cosine of how far the arc spreads. */ cues: uniformArray(none(3), 'vec4'),
  /** A lane where the water is being pressed down: a place on it and its direction, half its width, and how strongly it is felt. */ lane: uniform(new THREE.Vector4()), half: uniform(1), press: uniform(0),
};
const CUES = [vec3(1.0, 0.42, 0.06), vec3(0.16, 0.5, 1.0), vec3(1.0, 0.05, 0.03)];
function veiled(pale: any): { colour: any } {
  const colour = Fn(() => {
    const seen = (output as any).rgb.toVar(), off = positionWorld.xz.sub(veil.here.xz).toVar(), U = veil.unit, away = off.length().toVar(), near = away.sub(veil.touch).toVar(), red = float(0).toVar();
    If(veil.on.greaterThan(0.001), () => {
      Loop(LINKS, ({ i }: any) => { const l = veil.links.element(i) as any; near.assign(near.min(mix(float(1e6), positionWorld.xz.sub(l.xy).length().sub(l.z), l.z.greaterThan(0.001).select(float(1), float(0))))); });
      Loop(RINGS, ({ i }: any) => { const w = veil.waves.element(i) as any, d = positionWorld.xz.sub(w.xy).length().sub(w.z).div(U.mul(0.32)); red.addAssign(exp(d.mul(d).negate()).mul(w.w)); });
    });
    const light = seen.dot(vec3(0.3, 0.59, 0.11)), clay = mix(vec3(0.012, 0.022, 0.034), vec3(0.42, 0.55, 0.64), light.mul(veil.clear.mul(0.7).add(1.35)).min(1).pow(1.25)), L = veil.lane as any;
    const beside = positionWorld.x.sub(L.x).mul(L.w).sub(positionWorld.z.sub(L.y).mul(L.z)).abs(), lane = smoothstep(veil.half.mul(1.1), veil.half.mul(0.9), beside).mul(veil.press), rim = smoothstep(U.mul(0.45), U.mul(0.05), beside.sub(veil.half).abs()).mul(veil.press);
    const c = mix(seen, clay, smoothstep(0, U.mul(3.6), near)).toVar(), haze = smoothstep(U.mul(16), U.mul(veil.clear.mul(12).add(46)), away);
    c.assign(mix(c, c.mul(vec3(0.4, 0.22, 0.2)), lane)); c.assign(mix(c, vec3(0.5, 0.06, 0.04), rim.mul(0.6)));
    // The ring lies on the mud just beyond its spines.
    const way = off.div(away.max(1e-4)), low = smoothstep(U.mul(1.6), U.mul(0.7), positionWorld.y.sub(veil.here.y).abs()), at = away.sub(U.mul(5.4)), thin = smoothstep(U.mul(0.09), U.mul(0.02), at.abs()).mul(low), thick = smoothstep(U.mul(0.34), U.mul(0.12), at.abs()).mul(low);
    c.assign(mix(c, vec3(0.5, 0.6, 0.66), thin.mul(0.3)));
    CUES.forEach((tint, i) => { const q = veil.cues.element(i) as any, arc = smoothstep(q.w, mix(q.w, float(1), 0.45), way.dot(q.xy)).mul(q.z); c.assign(mix(c, tint.mul(0.85), arc.mul(thick).mul(0.92))); });
    c.assign(mix(c, vec3(0.62, 0.05, 0.03), red.mul(0.8).min(0.85))); return mix(c, pale, haze);
  })() as any;
  return { colour };
}

/**
 * The light. At the foot of the Burgess Shale escarpment, fossil algae suggest that some sunlight got through, but far
 * below the waves there would be no rippling light patterns, so the glow from above is soft and even. A shallow sea has both.
 * The warm lamp is the documentary crew's: it shows colour that daylight would lose at this depth.
 */
export class Water {
  readonly sun: THREE.DirectionalLight;
  private readonly shade: Shade;
  readonly lamp: THREE.SpotLight;
  private readonly sky: THREE.HemisphereLight; private readonly climate: Climate; private readonly power = uniform(0); private shafts: ReturnType<typeof lightShafts> | null = null;
  lampOn = true;
  private level = 0; private blue = false; private haze = uniform(0);

  constructor(private scene: THREE.Scene, renderer: THREE.WebGPURenderer, shadowSize: number, climate: Climate = DIM, texSize = 512) {
    this.climate = climate; below.value.set(...climate.below); level.value.set(...climate.level); above.value.set(...climate.above); glow.value = climate.glow ?? 0.4; this.haze.value = climate.haze;
    this.sun = new THREE.DirectionalLight(climate.sun, climate.sunlight); this.sky = new THREE.HemisphereLight(climate.sky, climate.bounce, climate.skylight);
    // Made after the sun, because three works lights out in the order they were made, and the lamp uses the shade already found for the sun instead of finding it twice.
    this.lamp = new THREE.SpotLight(0xffe2bd, 0, 0, 0.62, 0.85, 1.1); renderer.toneMappingExposure = climate.exposure; let shimmer: any = float(0);
    if (climate.ripple) {
      // Two copies of the net slide over each other, and only where both are bright does the floor light up. On average they change nothing.
      const net = rippleTexture(texSize), p = positionWorld.xz.add(positionWorld.y.mul(0.27)), a = texture(net, p.div(172).add(vec2(time.mul(0.013), time.mul(0.009)))).a, b = texture(net, p.yx.div(137).add(vec2(time.mul(-0.011), time.mul(0.014)))).a;
      const tint = vec3(...new THREE.Color(climate.sun).toArray()), both = a.min(b).mul(4 / 0.73), glint = both.mul(both).mul(both.mul(0.3).add(0.62)).min(2.5); (this.sun as any).colorNode = tint.mul(mix(vec3(1), vec3(1, 0.62, 0.3), amber)).mul(mix(vec3(1), vec3(0.5, 0.78, 1.25), moon)).mul(this.power).mul(mix(float(1), glint, dull.oneMinus().mul(climate.ripple).mul(air.oneMinus()).mul(climate.blur ? mix(float(climate.blur[2]), float(1), smoothstep(climate.blur[0], climate.blur[1], positionWorld.y)) : 1)));
    }
    if (climate.ripple) {
      // The waves far overhead, blurred by all the water in between: a slow, bright unrest in the part of the sea one looks up into.
      const way = normalWorldGeometry as any, net = rippleTexture(texSize), q = way.xz.div(way.y.max(0.2)).mul(0.16).add(cameraPosition.xz.div(2600)), t = time.mul(0.006), one = (texture(net, q.add(vec2(t, t.mul(0.7)))) as any).level(3).a, two = (texture(net, q.yx.mul(1.31).add(vec2(t.mul(-0.9), t))) as any).level(3).a;
      shimmer = above.mul(one.min(two).mul(4).sub(0.7)).mul(smoothstep(0.3, 0.9, way.y)).mul(climate.ripple * 0.85).mul(dull.oneMinus()).mul(air.oneMinus());
      // In the open air: long, thin clouds.
      const high = way.xz.div(way.y.max(0.03).add(0.08)), puff = (texture(net, high.mul(vec2(0.021, 0.058)).add(vec2(time.mul(0.0004), 0.3))) as any).level(1).a.add((texture(net, high.yx.mul(0.047).add(0.6)) as any).level(2).a), band = smoothstep(0.42, 0.95, puff).mul(smoothstep(0.015, 0.14, way.y)); shimmer = shimmer.add((vec3 as any)(0.55, 0.52, 0.47).mul(band).mul(air).mul(dull.mul(0.5).oneMinus()));
    }
    if (climate.shafts) { this.shafts = lightShafts(climate); scene.add(this.shafts.mesh); }
    scene.backgroundNode = vec4(inWater(normalWorldGeometry, shimmer).max(0), 1);
    const away = positionWorld.sub(cameraPosition), dist = away.length();
    // Every colour fades at its own pace, so that far things lose their red before their shape. Mud in the water takes all colours alike.
    const left = exp(mix(vec3(...(climate.absorb ?? [1.3, 0.92, 1])), vec3(1), mud.max(air)).mul(dist.mul(this.haze.negate())) as any) as any;
    const seen = (output as any).rgb.mul(left).add(inWater(away.div(dist)).mul(left.oneMinus()));
    if (climate.veil) { const pale = vec3(...climate.veil), v = veiled(pale); scene.backgroundNode = vec4(mix(inWater(normalWorldGeometry, shimmer).max(0), pale, veil.on), 1); scene.fogNode = vec4(mix(seen, v.colour, veil.on), (output as any).a); } else if (climate.stirred) { scene.backgroundNode = vec4(inWater(normalWorldGeometry).max(0).add(aglow((normalWorldGeometry as any).normalize())), 1); scene.fogNode = vec4(shining(left, inWater(away.div(dist)).mul(left.oneMinus()), climate.stirred), (output as any).a); } else if (climate.layer) {
      const L = climate.layer, way = away.div(dist) as any, up = (normalWorldGeometry as any).normalize(), glow = (L.slab ? vec3(0) : brim(L)) as any, near = (output as any).rgb.add(glow).mul(left).add(inWater(way).mul(left.oneMinus())) as any;
      scene.fogNode = vec4(lower(L, way, dist, this.haze, texSize)(near, inWater(way)), (output as any).a); const sky = inWater(up, shimmer).max(0); scene.backgroundNode = vec4(lower(L, up, float(2600), this.haze, texSize)(sky, sky), 1);
    } else scene.fogNode = vec4(seen, (output as any).a);
    if (climate.deep) { scene.backgroundNode = vec4(layered(climate, this.haze, normalWorldGeometry, float(1e5), vec3(0), shimmer, texSize).max(0), 1); scene.fogNode = vec4(layered(climate, this.haze, away.div(dist), dist, (output as any).rgb.mul(sunk(climate.deep, (positionWorld as any).y)), float(0), texSize), (output as any).a); }

    scene.environment = skylight(renderer, climate); scene.environmentIntensity = 0.62;

    const { sun, lamp } = this;
    sun.castShadow = true; this.shade = new Shade(sun, SUN, shadowSize, shadowSize > 1024, !!(renderer.backend as any).isWebGPUBackend, climate.soft ?? 0.1);
    // Two lights would give every animal two shadows, and the lamp's would swing round whenever the view turns. So the lamp has none, and is dimmed where the sun is blocked.
    if (climate.lampShadow ?? climate.sunlight < 0.5) { lamp.castShadow = true; lamp.shadow.mapSize.setScalar(shadowSize); lamp.shadow.radius = 4; lamp.shadow.normalBias = 0.03; lamp.shadow.bias = -0.0005; lamp.shadow.camera.near = 1; lamp.shadow.camera.far = 260; }
    else (lamp as any).colorNode = (Fn as any)(() => this.shade.dim(0.18));
    scene.add(this.sky);
    scene.add(sun, sun.target, lamp, lamp.target);
  }

  /** Fills the water with mud and takes the light away, for the mudflow. */
  cloud(murk: number, dark: number, warm = 0, overcast = 0, night = 0): void { dull.value = overcast; mud.value = murk; gloom.value = dark; amber.value = warm; moon.value = night; }

  update(dt: number, focus: THREE.Vector3, camera: THREE.Camera, scale = 1): void {
    this.shade.update(focus, scale); const big = Math.max(1, scale), light = (1 - gloom.value) * (1 - mud.value * 0.6) * (1 - dull.value * 0.3);
    const W = this.climate; this.haze.value = W.haze / Math.pow(big, 0.65) + (0.13 / big) * mud.value ** 2; this.haze.value = lerp(this.haze.value, 0.00075, air.value); const v = W.veil ? veil.on.value : 0; const night = moon.value; this.sun.intensity = this.power.value = lerp(W.sunlight * light * (1 + 0.55 * night), 2.6, v); if (this.shafts) { this.shafts.centre.value.copy(focus); this.shafts.scale.value = scale; this.shafts.power.value = light * (1 - dull.value) * (1 - air.value); }
    this.level = damp(this.level, this.lampOn ? 1 : 0, 4, dt);
    const to = focus.clone().sub(camera.position), side = new THREE.Vector3(to.z, 0, -to.x).normalize(), d = to.length();
    // Set to one side and above the lens, so that it models the shell instead of flattening it.
    const want = camera.position.clone().addScaledVector(side, d * 0.95 + 3 * scale).add(new THREE.Vector3(0, d * 0.5 + 6 * scale, 0)).addScaledVector(to, 0.25);
    this.lamp.position.lerp(want, this.lamp.position.lengthSq() === 0 ? 1 : 1 - Math.exp(-3 * dt));
    this.lamp.target.position.copy(focus);
    this.lamp.color.set(LAMP).lerp(MOONLIT, night); this.lamp.intensity = (1 + (W.deep?.deck ? 0.15 : 1.5) * pit.used.value) * (1 - v) * light * (1 - 0.35 * night) * this.level * 6.2 * W.lamp * Math.pow(Math.max(8 * scale, this.lamp.position.distanceTo(focus)), 1.1);
    // Under a moon the shadows go deep and blue, so that whatever its light falls on stands out.
    this.scene.environmentIntensity = lerp(W.fill * light * (1 - 0.45 * night), 0.7, v); this.sky.intensity = lerp(W.skylight * light * (1 - 0.5 * night), 1.25, v); if (night > 0 || this.blue) { this.blue = night > 0; this.sky.color.set(W.sky).lerp(MOONLIT, night * 0.7); this.sky.groundColor.set(W.bounce).lerp(NIGHT_MUD, night); } if (W.veil) { this.sky.color.set(W.sky).lerp(PALE_SKY, v); this.sky.groundColor.set(W.bounce).lerp(PALE_MUD, v); this.sun.color.set(W.sun).lerp(PALE_SUN, v); }
    sight.near = Math.max(15, 26 * scale); // whatever is this close is drawn also behind the lens, for the sake of its shadow
  }
}

/** Pale shafts of sunlight that lean with the sun and fade in and out. They stay around the player like the specks do. */
function lightShafts(climate: Climate): { mesh: THREE.Mesh; centre: any; scale: any; power: any } {
  const count = 26, rand = rng(31), g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1, 1, 6) as any) as THREE.InstancedBufferGeometry, seeds = new Float32Array(count * 4), centre = uniform(new THREE.Vector3()), scale = uniform(1), power = uniform(1);
  for (let i = 0; i < seeds.length; i++) seeds[i] = rand(); g.instanceCount = count; g.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
  const s = attribute('seed', 'vec4') as any, span = scale.mul(64), lean = toSun, at = (mod as any)(s.xy.mul(span).sub(centre.xz), span).sub(span.div(2)), foot = vec3(at.x.add(centre.x), centre.y.sub(scale.mul(3)), at.y.add(centre.z));
  const along = foot.add(lean.mul(uv().y.mul(scale).mul(46))), side = lean.cross(along.sub(cameraPosition)).normalize(), wide = s.z.mul(s.z).mul(climate.deep?.deck ? 11 : 7).add(climate.deep?.deck ? 3 : 1.6).mul(scale).mul(uv().y.mul(0.5).add(0.8));
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  m.positionNode = along.add(side.mul(uv().x.sub(0.5).mul(wide)));
  const across = smoothstep(0, 0.5, uv().x).mul(smoothstep(1, 0.5, uv().x)), breath = sin(time.mul(s.w.mul(0.35).add(0.2)).add(s.x.mul(40))).mul(0.5).add(0.5), far = positionWorld.sub(cameraPosition).length().div(scale);
  m.colorNode = vec4(vec3(...climate.above).mul(1.4), 1); m.opacityNode = across.mul(across).mul(climate.deep?.deck ? across.mul(0.62) : across).mul(s.z.mul(-0.6).add(1)).mul(smoothstep(0, 0.35, uv().y)).mul(smoothstep(1, 0.6, uv().y)).mul(breath).mul(smoothstep(7, climate.deep?.deck ? 48 : 26, far)).mul(smoothstep(1, 0.72, at.length().div(span.mul(0.5)))).mul(power).mul(climate.shafts).mul(climate.deep ? (smoothstep(climate.deep.deck ? 5 : -25, climate.deep.deck ? 150 : 45, (positionWorld as any).y.sub(pit.lid)) as any).mul((pit.used as any).oneMinus()) : float(1));
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 3; return { mesh, centre, scale, power };
}

/** Distance from the middle of a speck, bent so that it looks like a flake of clotted slime and not like a ball. */
export const floc = (seed: any): any => { const p = uv() as any, k = seed.mul(61); return p.sub(0.5).length().add(sin(p.x.mul(11).add(k)).mul(sin(p.y.mul(9).add(k.mul(1.7)))).mul(0.12)).add(sin(p.x.add(p.y).mul(19).add(k.mul(2.3))).mul(0.04)).max(p.sub(0.5).length()); };
/** Drifting organic specks that wrap around the camera, so the water always has depth. */
export function marineSnow(count: number, tint: RGB = DIM.snow): { mesh: THREE.Sprite; centre: any; scale: any; flow: any } {
  const rand = rng(8), seeds = new Float32Array(count * 4), centre = uniform(new THREE.Vector3()), scale = uniform(1), flow = uniform(new THREE.Vector3()), box = 46;
  for (let i = 0; i < seeds.length; i++) seeds[i] = rand();
  const s = instancedBufferAttribute(new THREE.InstancedBufferAttribute(seeds, 4)) as any;
  const m = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false });
  const span = scale.max(1).mul(box);
  const drift = (vec3 as any)(sin(time.mul(0.21).add(s.w.mul(40))).mul(0.9).add(time.mul(0.35)), time.mul(-0.32).mul(s.w.add(0.4)), sin(time.mul(0.17).add(s.x.mul(50))).mul(0.9));
  const p = (mod as any)(s.xyz.mul(span).add(drift).add(flow).sub(centre), span).sub(span.div(2));
  m.positionNode = p.add(centre);
  m.scaleNode = s.w.pow(5).mul(0.085).add(0.018).mul(scale.mul(0.6).add(0.4));
  const d = floc(s.w), edge = p.length().div(span.div(2));
  m.colorNode = vec4(vec3(...tint), 1);
  m.opacityNode = smoothstep(0.5, 0.1, d).mul(veil.on.oneMinus()).mul(air.oneMinus()).mul(0.34).mul(smoothstep(1, 0.7, edge)).mul(smoothstep(3, 8, p.add(centre).sub(cameraPosition).length().div(scale)));
  const mesh = new THREE.Sprite(m as any); mesh.count = count; mesh.frustumCulled = false;
  return { mesh, centre, scale, flow };
}

/** Clouds of disturbed mud that swell, hang and settle. */
export class Silt {
  readonly mesh: THREE.InstancedMesh;
  /** A current that carries the clouds along, in cm/s. */
  readonly wind = { x: 0, z: 0 };
  private n: number; private next = 0; private p: Float32Array; private v: Float32Array; private life: Float32Array; private size: Float32Array; private thick: Float32Array;
  private fade: THREE.InstancedBufferAttribute;

  constructor(count: number, private ground: Ground, tint = 0x6f624d, /** The colour of the mud in a dim half, towards +x, if a level has one. */ dim = tint) {
    this.n = count; this.p = new Float32Array(count * 3); this.v = new Float32Array(count * 3);
    this.life = new Float32Array(count).fill(1); this.size = new Float32Array(count); this.thick = new Float32Array(count).fill(1);
    this.fade = new THREE.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    const m = new THREE.MeshLambertNodeMaterial({ transparent: true, depthWrite: false });
    const d = uv().sub(0.5).length().mul(2), a = instancedBufferAttribute(this.fade) as any;
    m.colorNode = vec4(dim === tint ? color(tint) : mix(color(tint), color(dim), smoothstep(-110, 150, positionWorld.x)), 1); m.normalNode = vec3(0, 1, 0).toVar();
    m.opacityNode = smoothstep(1, 0, d).pow(1.6).mul(a);
    m.positionNode = positionLocal;
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), m, count); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2;
  }

  /** `thick` makes a denser cloud than a small animal does. */
  puff = (x: number, y: number, z: number, strength: number, thick = 1): void => {
    for (let k = 0; k < (strength > 0.6 ? 3 : 1); k++) {
      const i = this.next; this.next = (i + 1) % this.n;
      this.p.set([x + (Math.random() - 0.5) * 0.5, y, z + (Math.random() - 0.5) * 0.5], i * 3);
      this.v.set([(Math.random() - 0.5) * 1.8 * strength, (0.5 + Math.random() * 1.5) * strength, (Math.random() - 0.5) * 1.8 * strength], i * 3);
      this.life[i] = 0; this.thick[i] = thick; this.size[i] = (0.5 + Math.random() * 0.9) * (0.5 + strength * 0.5);
    }
  };

  update(dt: number, camera: THREE.Camera): void {
    const m = new THREE.Matrix4(), s = new THREE.Vector3(), p = new THREE.Vector3(), slow = Math.exp(-1.7 * dt);
    for (let i = 0; i < this.n; i++) {
      this.life[i] = Math.min(1, this.life[i] + dt / 3.6);
      const t = this.life[i];
      for (let k = 0; k < 3; k++) { this.v[i * 3 + k] *= slow; this.p[i * 3 + k] += this.v[i * 3 + k] * dt; }
      this.p[i * 3] += this.wind.x * dt; this.p[i * 3 + 2] += this.wind.z * dt;
      if (t > 0.3) this.p[i * 3 + 1] -= dt * 0.16;
      this.p[i * 3 + 1] = Math.max(this.p[i * 3 + 1], this.ground.height(this.p[i * 3], this.p[i * 3 + 2]) + 0.1);
      this.fade.setX(i, t >= 1 ? 0 : 0.3 * this.thick[i] * Math.min(1, t * 12) * (1 - t) ** 1.4);
      s.setScalar(t >= 1 ? 0 : this.size[i] * (0.6 + 2.6 * Math.sqrt(t)));
      this.mesh.setMatrixAt(i, m.compose(p.fromArray(this.p, i * 3), camera.quaternion, s));
    }
    this.mesh.instanceMatrix.needsUpdate = true; this.fade.needsUpdate = true;
  }
}
