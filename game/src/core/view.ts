import * as THREE from 'three/webgpu';
import { mrt, normalView, output, pass, renderOutput, screenUV, uniform, vec3, vec4, float, mix, rand, time, dot, smoothstep } from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js';
import { sight } from './thrift.ts';
import { reveal } from './warm.ts';
import { smaa } from 'three/addons/tsl/display/SMAANode.js';

export type Quality = 'high' | 'low';
export interface Preset { ratio: number; shadow: number; texture: number; density: number; snow: number }
export const PRESETS: Record<Quality, Preset> = {
  high: { ratio: 2, shadow: 2048, texture: 1024, density: 1, snow: 2600 },
  low: { ratio: 1.25, shadow: 1024, texture: 512, density: 0.45, snow: 900 },
};

/** The camera "film stock": contact shading, shallow focus, soft highlights, grade, vignette and grain. */
export class View {
  readonly focus = uniform(14);
  /** 1 for a full-grown trilobite. Smaller animals need a shallower focus and finer contact shading. */
  readonly scale = uniform(1); /** How deep the sharp part of the picture is, in units of `scale`. */ readonly keen = uniform(11);
  readonly sight = sight; private pipeline: THREE.RenderPipeline; private look: () => void; private compile: (painted: Promise<void>) => Promise<void>;

  /** Marks what is see-through in something added to the sea later, such as the food of an animal that is chosen. */
  clear: (root: THREE.Object3D) => void = () => { /* only high graphics needs it */ };

  constructor(renderer: THREE.WebGPURenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, quality: Quality, /** Everything is in focus, near and far. */ sharp = false) {
    const p = new THREE.RenderPipeline(renderer), shot = pass(scene, camera, { samples: 0 });
    const size = new THREE.Vector2(); this.look = () => sight.look(scene, camera, renderer.getDrawingBufferSize(size).y);
    // Built for the same target as the pictures: shaders for the bare screen are other ones, and would only be thrown away.
    this.compile = async (painted) => { const hide = reveal(scene); try { await shot.compileAsync(renderer); await painted; p.render(); } finally { hide(); } };
    let image: any;
    if (quality === 'high') {
      // Specks, mud clouds and shafts of light have no surface: without this they would leave dark patches on what is behind them. Animals that are seen through do have one (`skin`), and would be shaded like the ground behind them.
      const both = mrt({ output, normal: vec4(normalView, 1) }); both.setBlendMode('normal', new THREE.BlendMode(THREE.MaterialBlending)); shot.setMRT(both);
      this.clear = (root) => root.traverse((o) => { const m = (o as THREE.Mesh).material as any; if (m?.transparent && !m.mrtNode) m.mrtNode = mrt({ normal: m.userData.skin ? vec4(normalView, 1) : vec4(0) }); }); this.clear(scene);
      const colour = shot.getTextureNode('output'), depth = shot.getTextureNode('depth'), normal = shot.getTextureNode('normal');
      const shade = ao(depth, normal as any, camera);
      shade.radius = this.scale.mul(1.1) as any; shade.resolutionScale = 0.5;
      // Far off, the water between hides the shade in corners as it hides everything else.
      const near = shot.getViewZNode().div(this.scale.max(1).pow(0.65)).mul(0.014).exp(), lit = colour.mul(vec4(vec3(mix(float(1), shade.getTextureNode().r, near.mul(0.95))), 1));
      // One pixel that is not a number would spread into a black square when it is blurred.
      const whole = vec4(lit.rgb.max(0).min(64), 1) as any; /* In an open sea nothing may blur: the haze around small fish would turn a school into soft dots. */
      image = sharp ? whole : dof(whole, shot.getViewZNode(), this.focus, this.scale.mul(this.keen), 1.7);
    } else image = shot.getTextureNode('output');
    image = image.add(bloom(image, 0.22, 0.65, 0.75));
    const grey = dot(image.rgb, vec3(0.2126, 0.7152, 0.0722));
    // The film curve that follows is soft, so the picture is given its depth here: darker darks around an unchanged middle.
    let c: any = mix(vec3(grey), image.rgb, 1.14).max(0).div(0.2).pow(1.12).mul(0.2);
    c = c.mul(mix(vec3(0.9, 1.02, 1.08), vec3(1.05, 1, 0.95), smoothstep(0.02, 0.5, grey)));
    c = c.mul(float(1).sub(smoothstep(0.32, 0.95, screenUV.sub(0.5).length()).mul(0.62)));
    let final: any = renderOutput(vec4(c, 1));
    final = smaa(final);
    p.outputColorTransform = false;
    p.outputNode = vec4(final.rgb.add(rand(screenUV.add(time.fract())).sub(0.5).mul(0.022)), 1);
    this.pipeline = p;
  }
  /** Builds every shader before the first picture, also of what is hidden for now and of its shadows, so that nothing stutters when it first shows. */
  warm(/** Resolves once every texture has its paint. The shaders need not wait for that. */ painted: Promise<void>): Promise<void> { return this.compile(painted); }
  render(): void { this.look(); this.pipeline.render(); }
}
