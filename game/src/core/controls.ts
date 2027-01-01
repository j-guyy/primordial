import { veil } from './veil.ts';
import * as THREE from 'three/webgpu';
import { clamp, damp, lerp, smooth } from './noise.ts';
import type { Ground, Input } from '../creature/walker.ts';

/** How far to one side of its animal the camera stands at a new start. */
export const LEAN = 0.5;

/** Keyboard, mouse and touch, plus the follow camera. */
export class Controls {
  /** Something leads the animal, so the camera follows it without a key held. */ led = false; yaw = 2.5; pitch = 0.3; distance = 15; enabled = false; scale = 1; paused = false; /** 1 when the camera has just come down from the surface, easing to 0 as it reaches the animal. */ sink = 0;
  private keys = new Set<string>(); private stick = new THREE.Vector2(); private held = new Set<string>();
  private look = new THREE.Vector3(); private far = 15; private idle = 0; private fresh = true; private shift = 1; private near = 15; private lift = 0;

  constructor(canvas: HTMLElement, stick: HTMLElement, onKey: (code: string) => void) {
    addEventListener('keydown', (e) => {
      if (!this.enabled || e.metaKey || e.ctrlKey || e.altKey) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && !this.paused) e.preventDefault(); // in a menu they work its buttons
      if (!e.repeat) onKey(e.code); this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.held.clear(); this.stick.set(0, 0); this.keep = false; this.lit?.classList.remove('on'); });

    const touches = new Map<number, [number, number]>();
    canvas.addEventListener('pointerdown', (e) => { touches.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => {
      const p = touches.get(e.pointerId); if (!p || !this.enabled || this.paused) return;
      if (touches.size === 2) {
        const other = [...touches].find(([id]) => id !== e.pointerId)![1];
        const before = Math.hypot(p[0] - other[0], p[1] - other[1]), now = Math.hypot(e.clientX - other[0], e.clientY - other[1]);
        this.far = clamp(this.far * (before / Math.max(1, now)), 6, 34);
      } else { this.yaw -= (e.clientX - p[0]) * 0.0052; this.pitch = clamp(this.pitch + (e.clientY - p[1]) * 0.004, this.under, 1.25); this.idle = 0; this.turning = null; }
      touches.set(e.pointerId, [e.clientX, e.clientY]);
    });
    for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => touches.delete((e as PointerEvent).pointerId));
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (!this.paused) this.far = clamp(this.far * Math.exp(e.deltaY * 0.0011), 6, 34); }, { passive: false });

    const knob = stick.firstElementChild as HTMLElement;
    const move = (e: PointerEvent) => {
      const r = stick.getBoundingClientRect(), v = new THREE.Vector2(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2).divideScalar(r.width / 2);
      if (v.length() > 1) v.normalize(); this.stick.copy(v); knob.style.transform = `translate(${v.x * 34}px, ${v.y * 34}px)`;
    };
    stick.addEventListener('pointerdown', (e) => { stick.setPointerCapture(e.pointerId); move(e); });
    stick.addEventListener('pointermove', (e) => { if (stick.hasPointerCapture(e.pointerId)) move(e); });
    for (const n of ['pointerup', 'pointercancel']) stick.addEventListener(n, () => { this.stick.set(0, 0); knob.style.transform = ''; this.keep = false; this.lit?.classList.remove('on'); });
  }

  /** Makes an on-screen button act while held. */
  hold(el: HTMLElement, name: string): void {
    el.addEventListener('pointerdown', (e) => { el.setPointerCapture(e.pointerId); this.held.add(name); });
    let since = 0; el.addEventListener('pointerdown', () => { since = performance.now(); });
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => {
      this.held.delete(name); if (name !== 'dash' || !this.sticky) return;
      // A tap keeps hurrying until the stick is let go or the button is tapped again, so that a thumb is free to look around.
      const tap = n === 'pointerup' && performance.now() - since < 300; this.keep = tap && !this.keep && this.stick.length() > 0.1; el.classList.toggle('on', this.keep);
    });
    if (name === 'dash') this.lit = el;
  }

  /** True while a key or its on-screen button is held. */
  holding(code: string, name: string): boolean { return this.enabled && !this.paused && (this.keys.has(code) || this.held.has(name)); }
  /** Asked to sprint with a key or the button. Unlike `run`, pushing the stick hard does not count. */
  get dash(): boolean { return this.holding('ShiftLeft', 'dash') || this.holding('ShiftRight', 'dash') || (this.keep && this.enabled && !this.paused); }
  /** Whether a tap on the button for hurrying keeps it on. */
  sticky = false; private keep = false; private lit: HTMLElement | null = null;
  /** How far below its animal the camera may go, to look up at what swims above: less than 0. */ under = -0.04;
  /** How far the view goes up to what stands above the water, 0 to 1. */ gaze = 0; private up = new THREE.Vector3();
  /** Leaves grow as high as the lens, so they are always thinned out between it and the animal. */ bushy = false;
  /** How high the rocks stand, where there are any that the lens has to rise over. */ over: ((x: number, z: number) => number) | null = null;
  /** Steps back, so many times as far, to show something far larger than the animal. */ back = 1;
  /** How far the animal may run ahead of the picture, in units of `scale`, for one that leaps many times its own length. */ leash = Infinity;
  /** Whether something solid stands in this place, within so much room of it, for a lens that moves among stems. */ solid: ((x: number, y: number, z: number, room: number) => boolean) | null = null; /** How close the lens may come, as a share of its usual distance, where something solid stays in the way. */ close = 0.74; private shut = 0;
  /** Tips the camera gently, unless the player has just moved it. */
  tilt(pitch: number, dt: number): void { if (this.idle > 1.6) this.pitch = damp(this.pitch, clamp(pitch, this.under, 1.25), 1.1, dt); }
  /** Swings the camera round until it looks this way, unless the player takes over. */
  turnTo(way: number): void { this.turning = way + Math.PI; this.idle = 0; } private turning: number | null = null;
  /** Puts the camera behind the animal at once, for a new start. */
  reset(heading: number): void { this.led = false; this.yaw = heading + Math.PI - LEAN; this.turning = null; this.pitch = 0.32; this.fresh = true; this.lift = 0; this.idle = 0; }

  read(): Input {
    if (!this.enabled || this.paused) return { x: 0, z: 0, run: false, swim: false, dig: false };
    const k = (...c: string[]) => (c.some((x) => this.keys.has(x)) ? 1 : 0);
    const sx = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + this.stick.x, sy = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') - this.stick.y;
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), l = Math.max(1, Math.hypot(sx, sy));
    // The camera sits at +yaw from the animal, so "up" on the keys points away from it.
    return { x: (-s * sy + c * sx) / l, z: (-c * sy - s * sx) / l, run: !!k('ShiftLeft', 'ShiftRight') || this.stick.length() > 0.95, swim: !!k('Space') || this.held.has('swim'), dig: !!k('KeyE') || this.held.has('dig') };
  }

  update(dt: number, camera: THREE.PerspectiveCamera, target: THREE.Vector3, heading: number, moving: boolean, ground: Ground, blockers: { x: number; z: number; r: number; top: number }[]): void {
    const k = this.scale; this.idle += dt; this.distance = damp(this.distance, this.far * k * this.back, this.back > 1 ? 4 : 2.5, dt);
    if (!this.enabled) this.yaw += dt * 0.09;
    else if (this.turning !== null) { const d = Math.atan2(Math.sin(this.turning - this.yaw), Math.cos(this.turning - this.yaw)); this.yaw += d * (1 - Math.exp(-3 * dt)); if (Math.abs(d) < 0.03) this.turning = null; }
    else if ((moving || this.led) && this.idle > 1.6) {
      const want = heading + Math.PI, d = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
      this.yaw += clamp(d, -1, 1) * dt * 0.55 * (Math.abs(d) > 2.4 ? 0 : 1); // drift round behind, but never fight someone walking at the lens
    }
    const aim = target.clone(); aim.y += 0.5 * k;
    if (this.fresh) { this.look.copy(aim); this.fresh = false; } else { this.look.lerp(aim, 1 - Math.exp(-9 * dt)); const off = this.look.distanceTo(aim), most = this.leash * k; if (off > most) this.look.lerp(aim, 1 - most / off); }
    const c = Math.cos(this.pitch);
    // Come closer when a sponge would stand between the lens and the animal.
    const ux = Math.sin(this.yaw) * c, uy = Math.sin(this.pitch), uz = Math.cos(this.yaw) * c; let clear = this.distance;
    for (const o of this.solid ? [] : blockers) { // among stems, `squeeze` sees to it
      const dx = o.x - this.look.x, dz = o.z - this.look.z, along = (dx * ux + dz * uz) / (c * c), miss = Math.hypot(dx - ux * along, dz - uz * along);
      if (along > 3 * k && along < clear + 2 && miss < o.r + 0.5 * k && this.look.y + uy * along < o.top) clear = Math.max(5 * k, along - o.r - 1.6 * k);
    }
    this.near = damp(this.near, clear, clear < this.near ? 10 : 2.5, dt);
    const at = new THREE.Vector3(Math.sin(this.yaw) * c, Math.sin(this.pitch), Math.cos(this.yaw) * c).multiplyScalar(this.near).add(this.look);
    at.y = Math.max(at.y, ground.height(at.x, at.z) + (this.solid ? Math.min(0.3, k) : 0.3) + 0.8 * k);
    // Rise over any hump that would hide the animal, easing so that small bumps do not shake the picture.
    let need = at.y; const top = this.over ?? ((x: number, z: number) => ground.height(x, z));
    for (let t = 0.25; t < (this.over ? 1.1 : 1); t += 0.125) need = Math.max(need, this.look.y + (top(lerp(this.look.x, at.x, t), lerp(this.look.z, at.z, t)) + 0.5 * k - this.look.y) / t);
    this.lift = damp(this.lift, Math.min(need - at.y, this.near), 5, dt); at.y += this.lift;
    // After the opening it sinks out of the blue, so the floor comes up through the haze.
    this.sink = Math.max(0, this.sink - dt / 5.5); at.y += 170 * Math.max(1, k) ** 0.65 * smooth(0, 1, this.sink) ** 1.5;
    this.squeeze(at, dt, ground); camera.position.copy(at);
    // `gaze` lifts the lens out of the water and its view up into the trees, with the animal still at the foot of the picture.
    if (this.gaze > 0.001) { camera.position.y = Math.max(camera.position.y, lerp(camera.position.y, this.look.y + 7.5 * k, this.gaze)); this.up.copy(this.look); this.up.y += this.distance * 0.62 * this.gaze; camera.lookAt(this.up); } else camera.lookAt(this.look);
    // Behind the title, keep the animal clear of the words.
    this.shift = damp(this.shift, this.enabled ? 0 : 1, 2.5, dt);
    // On a phone held sideways the advice is right below the animal, so the picture sits a little higher.
    const w = innerWidth, h = innerHeight, wide = w > h, low = wide && h <= 560 ? h * 0.08 * (1 - this.shift) : 0;
    camera.setViewOffset(w, h, wide ? -w * 0.17 * this.shift : 0, wide ? low : h * 0.16 * this.shift, w, h);
  }

  /** Among stems: the lens never stands inside one, comes in front of one that stays in the way, and thins out whatever is left between it and the animal. */
  private slid = 1;
  private squeeze(at: THREE.Vector3, dt: number, ground: Ground): void {
    const { solid, look, scale: k } = this; if (!solid) { veil.part.value = 0; return; }
    const way = at.clone().sub(look), far = way.length(), least = Math.min(1, Math.max(this.close, ((this.close < 0.7 ? 5 : 7) * k) / far)), N = 28, hit = (t: number, room: number) => solid(look.x + way.x * t, look.y + way.y * t, look.z + way.z * t, room);
    let open = 1, across = false; for (let i = 1; i <= N; i++) { const t = (i / N) * 0.97 + 0.03, d = t * far; if (d < 1.2 * k) continue; if (hit(t, 0.12 * k)) { across = true; if (t > least) { open = Math.max(least, t - (1.1 * k) / far); break; } } }
    this.shut = across ? Math.min(1, this.shut + dt) : Math.max(0, this.shut - dt * 2);
    // What only passes by is thinned out; what stays makes the lens come closer.
    const want = open < 1 && this.shut > 0.35 ? open : 1; this.slid = damp(this.slid, want, want < this.slid ? 7 : 1.6, dt); let t = Math.min(1, this.slid);
    for (let i = 0; i < 24 && t > least && hit(t, 0.7 * k); i++) t = Math.max(least, t - 0.04); this.slid = Math.min(this.slid, t + 0.12);
    at.copy(look).addScaledVector(way, t); at.y = Math.max(at.y, (this.over ? this.over(at.x, at.z) : ground.height(at.x, at.z)) + 0.6 * k); veil.part.value = damp(veil.part.value as number, across || this.bushy ? 1 : 0, across ? 14 : 5, dt); veil.at.value.copy(look); veil.wide.value = 3.1 * k;
  }
}
