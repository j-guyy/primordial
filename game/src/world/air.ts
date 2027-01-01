import * as THREE from 'three/webgpu';
import { cameraPosition, exp, float, mix, normalWorldGeometry, output, positionWorld, smoothstep, texture, time, uniform, vec2, vec3, vec4, Fn, reference } from 'three/tsl';
import { damp } from '../core/noise.ts';
import { maskTexture } from './textures.ts';
import { TIDE } from './tide.ts';
import { skylight, type Climate } from './water.ts';

type RGB = [number, number, number];
/** The open air of one level. Colours are linear light, and lengths are in the units of the level, so it fits a springtail as well as an animal of a metre. */
export interface Sky {
  zenith: RGB; horizon: RGB; /** Far ground, below the horizon. */ low: RGB;
  /** The way to the sun at the start. */ sun: RGB; /** How wide and bright the glow round it is. */ glow: number;
  /** How much of the sky is under cloud, 0 to 1. */ cloud: number;
  /** Share of the light that is lost over one unit of plain air. */ haze: number;
  /** Mist or steam that lies on the ground: how thick it is there, over how many units it thins out upwards, and its colour. */ mist?: { thick: number; high: number; color: RGB };
  /** What the light goes through below the tide: how fast each colour is lost per unit, and the colour of the water itself. */ water?: { fade: RGB; color: RGB; /** How high the water stands over a place, where it is not the same everywhere, and far below the ground where there is none. */ level?: (xz: any) => any };
  /** Half the side of the square round the player in which things cast shadows, for a `scale` of 1, and how tall the tallest thing is that does. */ shade: number; tall: number; /** How far one can see at least, in the units of the level: hills and woods on the horizon need more than a sea does. */ far?: number; /** Sun through leaves far overhead: how wide the patches of light on the ground are. */ dapple?: number;
}
export interface OpenAir extends Climate { air: Sky }
export const isOpen = (c: Climate): c is OpenAir => 'air' in c;

const V = (c: RGB) => uniform(new THREE.Vector3(...c)), zenith = V([0, 0, 0]), horizon = V([0, 0, 0]), low = V([0, 0, 0]), toSun = V([0, 1, 0]), tint = V([1, 1, 1]), steamy = V([1, 1, 1]), glow = uniform(0), cover = uniform(0), dark = uniform(0), dusk = uniform(0), night = uniform(0);
/** The way to the sun, and how much of its light gets through, for whatever lets light shine through itself. */
export const SUNLIT = { way: toSun, on: dark.oneMinus().mul(night.oneMinus()) as any };
let veilOfCloud: THREE.Texture | null = null;
/** The sky in one direction, without the disc of the sun. */
/** Muddy water is no flat colour: light comes down through it, so that it is bright and golden above and towards the sun, and dark below. */
const glowOf = (way: any): any => mix((vec3 as any)(0.5, 0.47, 0.44), (vec3 as any)(1.8, 1.95, 1.8), smoothstep(-0.4, 0.95, way.y)).mul(way.dot(toSun).max(0).pow(3).mul(0.75).add(0.85));
export const heaven = (way: any): any => {
  const y = way.y, near = way.dot(toSun).max(0), up = smoothstep(-0.02, 0.75, y).pow(0.55), base = mix(mix(low, horizon, smoothstep(-0.16, 0.01, y)), zenith, up), warm = (vec3 as any)(1.25, 0.62, 0.3).mul(dusk).mul(smoothstep(0.55, -0.05, y)).mul(near.mul(0.6).add(0.35));
  return mix(base, warm, dusk.mul(0.7)).add(tint.mul(near.pow(6).mul(0.22).add(near.pow(60).mul(0.5))).mul(glow)).mul(mix(float(1), float(0.45), dark)).mul(mix(vec3(1), (vec3 as any)(0.022, 0.034, 0.065), night));
};
const clouds = (way: any): any => {
  if (!veilOfCloud) return float(0); const q = way.xz.div(way.y.max(0.02).add(0.13)), t = time.mul(0.0006), read = (p: any, l: number) => (texture(veilOfCloud!, p) as any).level(l).r;
  const thick = read(q.mul(0.045).add(vec2(t, 0.31)), 1).mul(0.62).add(read(q.yx.mul(0.13).add(vec2(0.2, t.mul(1.7))), 1).mul(0.27)).add(read(q.mul(0.37).add(0.7), 1).mul(0.11)); return smoothstep(float(0.8).sub(cover.mul(0.62)), float(1.02).sub(cover.mul(0.5)), thick).mul(smoothstep(0.01, 0.16, way.y));
};

/**
 * The light on land: sun, sky and what the air does to both. It stands in for `Water` and answers to the same calls, so that the rest of the game need
 * not know which of the two it has. Below the tide the same light goes on through water. How much of each ray runs through water is worked out for
 * every point, so the lens can sit half in and half out, and nothing has to switch.
 */
export class Air {
  readonly sun: THREE.DirectionalLight; readonly lamp = new THREE.SpotLight(0xffe8cc, 0, 0, 0.62, 0.85, 1.1); lampOn = false; readonly sky: Sky;
  private readonly heavenly: THREE.HemisphereLight; private climate: OpenAir; private mist = uniform(0); private high = uniform(1); private haze = uniform(0); private level = 0; private scene: THREE.Scene; private dir = new THREE.Vector3(); private thick: number; private plain: number; /** The sun's light before leaves take their share of it, where there are any. */ private beam = uniform(new THREE.Vector3());
  constructor(scene: THREE.Scene, renderer: THREE.WebGPURenderer, shadowSize: number, climate: OpenAir, texSize = 512) {
    const S = this.sky = climate.air; this.scene = scene; this.climate = climate; zenith.value.set(...S.zenith); horizon.value.set(...S.horizon); low.value.set(...S.low); glow.value = S.glow; cover.value = S.cloud; dark.value = dusk.value = night.value = 0; const c0 = new THREE.Color(climate.sun); tint.value.set(c0.r, c0.g, c0.b);
    this.haze.value = this.plain = S.haze; this.thick = this.mist.value = S.mist?.thick ?? 0; this.high.value = S.mist?.high ?? 1; steamy.value.set(...(S.mist?.color ?? S.horizon)); veilOfCloud = maskTexture(texSize); this.aim(S.sun);
    this.sun = new THREE.DirectionalLight(climate.sun, climate.sunlight); this.heavenly = new THREE.HemisphereLight(climate.sky, climate.bounce, climate.skylight); renderer.toneMappingExposure = climate.exposure;
    const w = normalWorldGeometry as any, near = w.dot(toSun), disc = smoothstep(0.99955, 0.9998, near).mul(9), puff = clouds(w), lit = mix(horizon.mul(0.82), tint.mul(1.25), smoothstep(-0.2, 1, near).mul(0.5).add(0.32)).mul(mix(float(1), float(0.4), dark)).mul(mix(vec3(1), (vec3 as any)(0.03, 0.045, 0.08), night));
    const water = S.water, tideY = TIDE.level as any, inside = (y: any) => y.lessThan(tideY); scene.backgroundNode = vec4(mix(heaven(w).add(tint.mul(disc).mul(dark.oneMinus()).mul(night.oneMinus())), lit, puff.mul(0.88)).max(0), 1);
    if (water) { const deep = glowOf(w).mul(mix((vec3 as any)(...water.color), (vec3 as any)(0.052, 0.04, 0.022), TIDE.silty)).mul(mix(vec3(1), vec3(1.25, 0.82, 0.62), TIDE.brown)).mul(mix(float(1), float(0.4), dark)).mul(night.mul(0.95).oneMinus()), plain = (scene.backgroundNode as any).rgb; scene.backgroundNode = vec4(inside(cameraPosition.y as any).select(mix(deep, plain, smoothstep(0.42, 0.72, w.y).mul(0.75)), plain), 1); }
    const away = positionWorld.sub(cameraPosition), dist = away.length().max(1e-4), way = away.div(dist) as any, a = cameraPosition.y as any, b = positionWorld.y as any, lo = a.min(b), hi = a.max(b), wet = water ? (water.level ? water.level((positionWorld as any).xz) : tideY).sub(lo).div(hi.sub(lo).max(1e-3)).clamp(0, 1) : float(0), run = dist.mul((wet as any).oneMinus());
    // Steam thins out evenly upwards, so how much of it a ray crosses has an exact answer.
    const H = this.high, foot = TIDE.level.max(-1e4), ya = a.max(foot).div(H), yb = b.max(foot).div(H), d = yb.sub(ya), slab = d.abs().greaterThan(1e-3).select(exp(ya.negate()).sub(exp(yb.negate())).div(d.abs().greaterThan(1e-3).select(d, float(1))), exp(ya.negate())).max(0);
    const steam = this.mist.mul(run).mul(slab), plain = this.haze.mul(run), left = exp(steam.add(plain).negate()), veil = heaven((vec3 as any)(way.x, way.y.max(0.03), way.z)), mistLight = steamy.mul(way.dot(toSun).max(0).pow(5).mul(0.9).mul(dark.oneMinus()).add(0.85)).mul(mix(float(1), float(0.5), dark)).mul(mix(vec3(1), (vec3 as any)(0.03, 0.045, 0.08), night));
    const breath = mix(veil, mistLight, steam.div(steam.add(plain).max(1e-5))), throughAir = (c: any) => c.mul(left).add(breath.mul(left.oneMinus())), seen = (output as any).rgb; let out: any = throughAir(seen);
    if (water) { const kept = exp(mix((vec3 as any)(...water.fade), (vec3 as any)(0.0044, 0.0058, 0.0092), TIDE.silty).mul(TIDE.murk).mul(dist.mul(wet as any)).negate()) as any, body = glowOf(way).mul(mix((vec3 as any)(...water.color), (vec3 as any)(0.052, 0.04, 0.022), TIDE.silty)).mul(mix(vec3(1), vec3(1.25, 0.82, 0.62), TIDE.brown)).mul(mix(float(1), float(0.4), dark)).mul(night.mul(0.95).oneMinus()), throughWater = (c: any) => c.mul(kept).add(body.mul(kept.oneMinus())); const rim = smoothstep(0.42, 0.72, way.y); /* From below, the surface is a window only straight up. Towards the sides it shows the water again. */ out = inside(a).select(b.greaterThan(tideY.add(0.05) as any).select(mix(body, throughWater(throughAir(seen)), rim), throughWater(seen)), throughAir(throughWater(seen))); }
    scene.fogNode = vec4(out, (output as any).a); scene.environment = skylight(renderer, climate); scene.environmentIntensity = climate.fill;
    const { sun, lamp } = this; sun.castShadow = true; sun.shadow.mapSize.setScalar(shadowSize); sun.shadow.radius = 3; (sun.shadow as any).filterNode = softEdge; sun.shadow.normalBias = 0.04; sun.shadow.bias = -0.0004; lamp.castShadow = false; if (S.dapple) { const D = S.dapple, p = positionWorld as any, q = p.xz.sub((toSun as any).xz.div(toSun.y).mul(p.y)), t = time.mul(0.016), read = (k: number, o: any) => (texture(maskTexture(texSize), q.div(D * k).add(o)) as any).r, leaves = read(3.1, vec2(0.13, t.mul(0.3))).mul(0.5).add(read(1.03, vec2(t, 0.4)).mul(0.34)).add(read(0.37, vec2(0.7, t.mul(-1.6))).mul(0.2)); (sun as any).colorNode = this.beam.mul(smoothstep(0.43, 0.6, leaves).mul(0.9).add(0.1)); } scene.add(this.heavenly, sun, sun.target, lamp, lamp.target);
  }
  /** Moves the sun. */
  aim(way: RGB): void { this.dir.set(...way).normalize(); toSun.value.copy(this.dir); }
  /** How much steam lies on the ground, as a share of the usual. */
  steam(share: number): void { this.mist.value = this.thick * share; }
  /** Clearer air than usual, for a look from high up. */ thin(share: number): void { this.haze.value = this.plain * share; this.mist.value = this.thick * share; }
  fit(scale: number): void { const S = this.sky, r = S.shade * Math.max(0.5, scale), c = this.sun.shadow.camera, deep = r * 2 + S.tall * 1.6; if (Math.abs(c.top - r) < r * 0.02 && Math.abs(c.far - deep * 2) < 1) return; c.left = c.bottom = -r; c.right = c.top = r; c.near = 0.5; c.far = deep * 2; c.updateProjectionMatrix(); }
  /** The same call as for water: here `murk` is steam, `gloom` heavy cloud, `warm` a low sun, and `moon` the night. */
  cloud(murk: number, gloom: number, warm = 0, overcast = 0, moon = 0): void { this.steam(1 + murk * 6); dark.value = Math.max(gloom, overcast); dusk.value = warm; night.value = moon; cover.value = Math.min(1, this.sky.cloud + overcast * 0.8); }
  update(dt: number, focus: THREE.Vector3, camera: THREE.Camera, scale = 1): void {
    this.fit(scale); const C = this.climate, S = this.sky, light = (1 - dark.value * 0.86) * (1 - night.value * 0.93), r = S.shade * Math.max(0.5, scale), deep = r * 2 + S.tall * 1.6;
    // The square of shadows moves in steps of whole points, or edges would crawl as the player walks.
    const grid = (2 * r) / this.sun.shadow.mapSize.x, snap = (v: number) => Math.round(v / grid / 8) * grid * 8; this.sun.target.position.set(snap(focus.x), snap(focus.y), snap(focus.z)); this.sun.position.copy(this.sun.target.position).addScaledVector(this.dir, deep);
    this.sun.intensity = C.sunlight * light; this.sun.color.set(C.sun).lerp(LOW, dusk.value * 0.7).lerp(MOON, night.value); this.beam.value.set(this.sun.color.r, this.sun.color.g, this.sun.color.b).multiplyScalar(this.sun.intensity); const below = this.sky.water && camera.position.y < TIDE.level.value ? 3.4 : 1; /* mud in the water throws light back from all sides */ this.heavenly.intensity = below * C.skylight * (1 - dark.value * 0.45) * (1 - night.value * 0.86); this.scene.environmentIntensity = (below > 1 ? 1.9 : 1) * C.fill * (1 - dark.value * 0.5) * (1 - night.value * 0.9);
    this.level = damp(this.level, this.lampOn ? 1 : 0, 4, dt); this.lamp.intensity = this.level * 6 * C.lamp * Math.pow(8 * scale, 1.1); this.lamp.position.copy(camera.position); this.lamp.target.position.copy(focus);
  }
}
/** Soft edges of shadows. three.js turns its five looks by another angle at every point of the screen, which shows as dots on pale ground. These lie on a fixed ring. */
const softEdge = (Fn as any)(({ depthTexture, shadowCoord, shadow }: any) => { const step = vec2(1).div(reference('mapSize', 'vec2', shadow) as any) as any, look = (x: number, y: number) => (texture(depthTexture, shadowCoord.xy.add(step.mul(vec2(x, y)))) as any).compare(shadowCoord.z), near = look(0, 0).add(look(1.4, 0.5)).add(look(-0.5, 1.4)).add(look(-1.4, -0.5)).add(look(0.5, -1.4)).mul(0.2); const off = shadowCoord.xy.sub(0.5).abs(); /* Shadows fade out where their map ends. */ return mix(near, float(1), smoothstep(0.4, 0.49, off.x.max(off.y))); });
const LOW = new THREE.Color(1, 0.52, 0.24), MOON = new THREE.Color(0.5, 0.66, 1);
