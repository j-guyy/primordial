import * as THREE from 'three/webgpu';
import { Globe } from './globe.ts';
import { $ } from './hud.ts';
import { FOSSIL } from './record.ts';
import { AGES, NAMED, HOME, OLDEST, ageAt, along, between, iceAt, nearest, placesIn, spoken, yearAt, type Land } from '../data/ages.ts';
import { PLACES } from '../data/places.ts';
import { legAt, type Leg } from '../data/tours.ts';
import { passageTo } from '../data/passages.ts';
import type { Teller } from './teller.ts';
import { ASIDE, camera, EARTH, frame, onGlobe, outside, type Vec } from '../core/flight.ts';
import { across, NET, unpack } from '../core/drift.ts';
import { clamp, damp, smooth } from '../core/noise.ts';

const STEADY = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Within this many million years, letting go of the line settles on a place that can be visited, and its pin is on the globe. */
const PULL = 12, PIN = 18;
/** How fast time may go by, in millions of years a second: the Earth glides after a quick hand instead of leaping. */
const RUSH = 260;
/** Where the light comes from at the start of the way down, so that the picture does not jump. */
export const MORNING = new THREE.Vector3(0.75, 0.75, 0.35).normalize();

/** The title page: the Earth through time. Drag the line to a moment, then choose where to go. */
export class Timeline {
  showing = false; /** Set while something else needs the graphics card to itself. */ hold = false; /** Set while the Fossil Record lies over it. */ covered = false;
  /** Millions of years ago: what is shown, and what it is on its way to. */ private age = 0; private want = 0; private speed = 0;
  private chosen = ''; private globe: Globe; private bar = $<HTMLInputElement>('when'); private files = new Map<number, Blob>(); private asked = new Set<number>(); private sheets = new Map<number, THREE.Texture>(); private making = new Map<number, Promise<void>>(); private frames: number;
  private net: ImageData | null = null; private steps = new Map<number, Float32Array>(); private drifts = new Map<string, THREE.DataTexture>(); private pair = '';
  private axes = frame(0, 0); private anchor = ''; private turn = new THREE.Quaternion(); private lat = 0; private lon = 0; private follow = true; private sun = MORNING.clone(); private cover = 1; private opening = false; private wait = 0; private told = ''; private busy = 0;
  private labels: { el: HTMLElement; land: Land }[]; private pins: { el: HTMLButtonElement; id: string; at: Vec }[];
  /** Told when a place is chosen. */ onChoose: (id: string) => void = () => {};
  /** Told to show the film before a period again. */ onFilm: (period: string) => void = () => {}; /** What keeps a period shut, as lines for the panel, or nothing if it is open. */ private shut: (period: string) => string = () => '';

  constructor(private renderer: THREE.WebGPURenderer, detail: 'high' | 'low', canvas: HTMLElement) {
    this.frames = detail === 'high' ? 20 : 40;
    this.globe = new Globe(renderer, detail, true); this.globe.trace.value = 0.8; this.globe.sure.value = 0;
    const share = (t: number) => (1 - Math.min(t, OLDEST) / OLDEST) * 100;
    $('strip').innerHTML = AGES.map((a) => `<i style="left:${share(a.from)}%;width:${share(a.to) - share(a.from)}%;--c:${a.color}"><span>${a.name}</span></i>`).join('') + Object.entries(PLACES).map(([id, p]) => `<u data-id="${id}" style="left:${share(p.million)}%"></u>`).join('');
    this.bar.max = String(OLDEST);
    this.bar.oninput = () => { this.opening = false; this.want = OLDEST - Number(this.bar.value); this.follow = true; this.tell(this.want); };
    // Only a hand on the line is pulled to a place. With the arrow keys every year can be reached.
    this.bar.onpointerup = () => { const p = PLACES[nearest(this.want)]; if (Math.abs(p.million - this.want) <= PULL) this.go(p.million); };
    $('spots').onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; if (b.dataset.id) this.choose(b.dataset.id); else if (b.dataset.film) this.onFilm(b.dataset.film); else this.go(Number(b.dataset.at)); };
    $('back').onclick = () => { this.open(''); this.bar.focus({ preventScroll: true }); }; // until the sea is ready, which then has its own say
    this.labels = NAMED.map((land) => { const el = document.createElement('span'); el.className = 'land'; el.textContent = land.name; $('names').append(el); return { el, land }; });
    this.pins = Object.entries(PLACES).map(([id, p]) => { const el = document.createElement('button'); el.className = 'pin'; el.innerHTML = `<i></i><b>${p.name}</b>`; el.onclick = () => this.choose(id); $('names').append(el); return { el, id, at: onGlobe(p.lat, p.lon) }; });
    // The globe turns under the hand.
    let hand: [number, number, number] | null = null;
    canvas.addEventListener('pointerdown', (e) => { if (this.showing && !this.chosen && !this.covered) hand = [e.pointerId, e.clientX, e.clientY]; });
    canvas.addEventListener('pointermove', (e) => { if (!hand || hand[0] !== e.pointerId || !this.showing || this.chosen) return; const k = 75 / (0.4 * Math.min(innerWidth, innerHeight)); this.follow = false; this.lon -= (e.clientX - hand[1]) * k; this.lat = clamp(this.lat + (e.clientY - hand[2]) * k, -80, 80); hand = [e.pointerId, e.clientX, e.clientY]; });
    for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { hand = null; });
  }

  /** Shows the Earth. With `sweep` it runs from today back to the time of this place; with `pick` the place is chosen at once. */
  async begin(id: string, how: 'sweep' | 'pick' | 'look'): Promise<void> {
    const at = PLACES[id].million; this.want = at; this.opening = how === 'sweep' && !STEADY; this.age = this.opening ? 0 : at; this.wait = this.opening ? 0.9 : 0; this.lean();
    this.open(how === 'pick' ? id : ''); this.turn.copy(this.aim()); this.set();
    await Promise.race([Promise.all([this.chart(), ...[...new Set(this.needed(this.age))].map((t) => this.make(t))]), new Promise((r) => setTimeout(r, 4000))]);
    this.set(); await this.globe.warm();
    // Then the rest, coarsely first, so that the line can be dragged as soon as possible.
    void (async () => { const list = [40, 20, 10, 5].flatMap((step) => Array.from({ length: 540 / step + 1 | 0 }, (_, i) => i * step).concat(540)); let i = 0; await Promise.all(Array.from({ length: 6 }, async () => { while (i < list.length) await this.fetch(list[i++]); })); })();
  }
  /** Brings the title back to the globe, on the way to a place or free to look around. */
  open(id: string): void {
    if (this.chosen && !id) { this.lean(); this.follow = true; }
    this.chosen = id; this.showing = true; document.body.classList.add('globe'); document.body.classList.toggle('exploring', !id); this.tell(this.want);
  }
  private trip: { legs: Leg[]; time: number; teller: Teller; done: () => void } | null = null;
  /** Shows the Earth going through time by itself, and resolves at the end, with true, or when it is skipped. `onStart` is called once the maps are there and it moves. The title is left as it was. */
  async tour(legs: Leg[], teller: Teller, onStart = () => {}): Promise<boolean> {
    const kept = { age: this.age, want: this.want, chosen: this.chosen, showing: this.showing }, first = legs[0]; this.chosen = ''; this.opening = false; this.age = this.want = first.age[0]; this.follow = true; this.lean(); this.globe.sure.value = 0; this.cover = 0;
    await Promise.race([Promise.all([...new Set(legs.flatMap((l) => l.age.flatMap((t) => this.needed(t))))].map((t) => this.fetch(t)).concat(this.chart(), this.needed(first.age[0]).map((t) => this.make(t)))), new Promise((r) => setTimeout(r, 5000))]);
    this.turn.copy(this.aim()); this.set(); await this.globe.warm(); this.speed = 0; this.showing = true; document.body.classList.add('globe');
    const whole = await new Promise<boolean>((r) => { this.trip = { legs, time: 0, teller, done: () => r(true) }; teller.begin(() => r(false)); onStart(); });
    this.trip = null; teller.end(); this.globe.fall.value = this.globe.ring.value = 0; this.away = 1; this.age = kept.age; this.want = kept.want; this.chosen = kept.chosen; this.showing = kept.showing; this.lean(); if (!kept.showing) document.body.classList.remove('globe'); else { this.settle(this.chosen || nearest(this.want)); this.turn.copy(this.aim()); this.set(); } return whole;
  }
  private travel(dt: number): void {
    const t = this.trip!; t.time += dt; const here = legAt(t.legs, t.time); if (!here) { t.done(); return; }
    const [i, part] = here, l = t.legs[i], k = smooth(0.04, 0.96, part), mix = (p: [number, number]) => p[0] + (p[1] - p[0]) * k, before = t.legs.slice(0, i).reduce((s, x) => s + x.long, 0); this.age = this.want = mix(l.age); t.teller.tell(this.age, l.words, t.time - before);
    const [lat, lon] = l.over === 'home' ? [along(HOME, this.age)[0] * 0.6, along(HOME, this.age)[1] + 10] : l.over, s = 1 - Math.exp(-1.1 * dt); this.lat += (lat - this.lat) * s; this.lon += (((lon - this.lon) % 360 + 540) % 360 - 180) * s;
    this.turn.slerp(this.aim(), STEADY ? 1 : 1 - Math.exp(-3 * dt)); this.cover = damp(this.cover, 0.35, 1, dt); this.globe.sure.value = 0; this.globe.fall.value = l.fall ? mix(l.fall) : 0; this.globe.near.value = 0; this.stock();
    const since = t.time - before; this.globe.ring.value = l.ring === undefined ? 0 : (STEADY ? (since > l.ring ? 1 : 0) : smooth(l.ring, l.ring + 6, since)); this.globe.haze.value = 1 - smooth(l.long - 1.6, l.long - 0.2, since); this.away = damp(this.away, l.ring === undefined ? 1 : innerWidth < innerHeight ? 2.05 : 1.75, 0.9, dt);
    this.set(); if (l.ice) this.globe.ice.value.setX(mix(l.ice));
  }
  /** How many times further off the camera stands, to have room for the ring. */ private away = 1;
  private still = (() => { const t = new THREE.DataTexture(new Uint16Array(4), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType); t.needsUpdate = true; return t; })();
  private stones: Record<string, number> = {};
  /** Lays a fossil on the line, above its place, for every life finished there. */
  mark(stones: Record<string, number>): void { this.stones = stones; for (const u of $('strip').querySelectorAll('u')) u.innerHTML = FOSSIL.repeat(stones[u.dataset.id!] ?? 0); this.told = ''; this.tell(this.want); }
  /** Goes to a place, as if it had been picked here. */
  visit(id: string): void { this.choose(id); }
  /** Says which periods are shut. Their places stay on the globe, without their glow. */
  lock(shut: (period: string) => string): void { this.shut = shut; for (const p of this.pins) p.el.classList.toggle('shut', !!shut(ageAt(PLACES[p.id].million).name)); this.told = ''; this.tell(this.want); }
  close(): void { this.showing = false; document.body.classList.remove('globe', 'exploring'); }
  private choose(id: string): void { if (this.shut(ageAt(PLACES[id].million).name)) { this.open(''); this.go(PLACES[id].million); return; } this.go(PLACES[id].million); this.open(id); this.onChoose(id); }
  private go(t: number): void { this.opening = false; this.want = t; this.follow = true; this.tell(t); }

  /** Writes what this moment was like. */
  private tell(t: number): void {
    const a = ageAt(t), words = spoken(t); this.bar.value = String(Math.round(OLDEST - t)); this.bar.setAttribute('aria-valuetext', `${words}, ${a.name}`); this.bar.style.setProperty('--at', String(1 - t / OLDEST));
    $('now').innerHTML = Math.round(t) === 0 ? '<b>Today</b>' : `<b>${Math.round(t)}</b> million years ago${yearAt(t) && `<small>${yearAt(t)}</small>`}`; if (this.told === a.name) return; this.told = a.name;
    $('span').textContent = a.name; $('tale').textContent = a.tale; const here = placesIn(a), shut = here.length ? this.shut(a.name) : '', film = shut ? undefined : passageTo(a.name);
    $('spots').innerHTML = shut ? shut : here.length ? `<p><span>Choose where to go</span>${film ? `<button class="film" data-film="${film.opens}">Watch: ${film.name}</button>` : ''}</p>${here.map(([id, p]) => `<button data-id="${id}"><b>${p.name}<em>${/what is now ([^.]+)/.exec(p.scene)?.[1] ?? ''}</em>${this.stones[id] ? `<i class="laid" title="Lives finished here: ${this.stones[id]}">${FOSSIL.repeat(this.stones[id])}</i>` : ''}</b><span>${p.scene}</span></button>`).join('')}`
      : `<p>There is nowhere to land here yet. You can visit:</p><div>${[...new Map(Object.values(PLACES).map((p): [string, number] => [ageAt(p.million).name, p.million]).reverse())].reverse().map(([name, at]) => `<button data-at="${at}">${name}</button>`).join('')}</div>`;
  }

  // --- maps
  private needed(t: number): number[] { const a = clamp(Math.floor(t / 5) * 5, 0, 540); return [a, Math.min(540, a + 5)]; }
  private async fetch(t: number): Promise<void> {
    if (this.asked.has(t)) return; this.asked.add(t);
    try { const r = await fetch(`${import.meta.env.BASE_URL}earth/time/${t}.webp`); if (!r.ok) throw new Error(String(r.status)); this.files.set(t, await r.blob()); } catch { setTimeout(() => this.asked.delete(t), 5000); }
  }
  /** Fetches how the ground moves from each map to the next. Without it the maps are only faded into each other. */
  private async chart(): Promise<void> {
    if (this.net) return;
    try { const i = await createImageBitmap(await (await fetch(`${import.meta.env.BASE_URL}earth/drift.webp`)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(i, 0, 0); this.net = x.getImageData(0, 0, i.width, i.height); this.pair = ''; } catch { /* tried again with the next globe */ }
  }
  /** Unpacks a map away from the picture and lays it on the graphics card, so that nothing stops when it is first needed. */
  private make(t: number): Promise<void> {
    if (this.sheets.has(t)) return Promise.resolve(); const now = this.making.get(t); if (now) return now;
    const p = (async () => {
      await this.fetch(t); const f = this.files.get(t); if (!f) return;
      const s = new THREE.Texture(await createImageBitmap(f, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })); s.colorSpace = THREE.NoColorSpace; s.generateMipmaps = false; s.minFilter = s.magFilter = THREE.LinearFilter; s.wrapS = THREE.RepeatWrapping; s.needsUpdate = true; this.renderer.initTexture(s); this.sheets.set(t, s);
    })().catch(() => { /* asked for again later */ }).finally(() => this.making.delete(t)); this.making.set(t, p); return p;
  }
  /** Keeps the maps around this moment at hand, and a few from all of time for a quick hand, and lets go of the others. */
  private stock(): void {
    const here = Math.round(this.age / 5) * 5, list = [...this.needed(this.want)]; for (let d = 0; d <= 15; d += 5) list.push(here + d, here - d); for (let t = 0; t <= 540; t += this.frames) list.push(t); list.push(540);
    for (const t of list) if (t >= 0 && t <= 540 && !this.sheets.has(t)) { if (this.files.has(t)) { if (this.making.size < 4) void this.make(t); } else void this.fetch(t); }
    if (this.sheets.size > 540 / this.frames + 16) { const spare = [...this.sheets.keys()].filter((t) => !list.includes(t) && !this.pair.split(' ').includes(String(t))).sort((a, b) => Math.abs(b - this.age) - Math.abs(a - this.age))[0]; if (spare !== undefined) { const s = this.sheets.get(spare)!; this.sheets.delete(spare); s.dispose(); (s.image as ImageBitmap).close(); } }
  }
  /** The movement between two maps, on the graphics card. */
  private drift(a: number, b: number): THREE.DataTexture | null {
    const key = `${a} ${b}`, kept = this.drifts.get(key); if (kept) return kept; if (!this.net || a === b) return null;
    const step = (t: number) => { let s = this.steps.get(t); if (!s) this.steps.set(t, s = unpack(this.net!, t / NET.step)); return s; }, turns = across(step, a, b), { w, h } = NET, d = new Uint16Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) d[((h - 1 - y) * w + x) * 4 + c] = THREE.DataUtils.toHalfFloat(turns[(y * w + x) * 3 + c]);
    const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; this.drifts.set(key, t);
    if (this.drifts.size > 60) { const [old, x] = this.drifts.entries().next().value!; this.drifts.delete(old); x.dispose(); } return t;
  }

  // --- the view
  /** Turns the free view towards home, as the lands move. */
  private lean(): void { const [a, o] = along(HOME, this.age); this.lat = a * 0.6; this.lon = o + 18; }
  private far(): number { const w = innerWidth, h = innerHeight; return outside(Math.atan(Math.tan((w < h ? 50 : 36) * Math.PI / 360) * Math.min(1, w / h))); }
  /** The way the camera is turned: over a point of the globe with north up, or exactly as the way down to the chosen place begins. */
  private aim(): THREE.Quaternion {
    let back: THREE.Vector3, up: THREE.Vector3;
    if (this.chosen) {
      const p = PLACES[this.chosen], x = frame(p.lat, p.lon), eye = camera(0, this.far(), p.side).at, out = (v: Vec) => new THREE.Vector3().addScaledVector(new THREE.Vector3(...x.east), v[0]).addScaledVector(new THREE.Vector3(...x.up), v[1]).addScaledVector(new THREE.Vector3(...x.south), v[2]);
      back = out([eye[0], eye[1] + EARTH, eye[2]]).normalize(); up = out([0, 0, -1]);
    } else { back = new THREE.Vector3(...onGlobe(this.lat, this.lon)); up = new THREE.Vector3(...frame(this.lat, this.lon).south).negate(); }
    const right = new THREE.Vector3().crossVectors(up, back).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, new THREE.Vector3().crossVectors(back, right), back));
  }

  update(dt: number): void {
    if (this.trip) { this.travel(dt); return; }
    const from = this.age;
    if (this.opening) {
      if (this.wait > 0) this.wait -= dt; else { const left = this.want - this.age, all = this.want; this.age += Math.min(left, dt * all * (0.05 + 0.42 * smooth(0, 0.12, this.age / all) * smooth(-0.02, 0.2, left / all))); if (left < 0.3) { this.age = this.want; this.opening = false; } }
      this.tell(this.age);
    } else if (STEADY) this.age = this.want;
    else { // drawn after the hand as if on a spring, so that it never starts or stops with a jerk
      for (let i = 0; i < 3; i++) { this.speed = clamp(this.speed + ((this.want - this.age) * 81 - this.speed * 18) * dt / 3, -RUSH, RUSH); this.age = clamp(this.age + this.speed * dt / 3, 0, OLDEST); }
      if (Math.abs(this.age - this.want) < 0.02 && Math.abs(this.speed) < 0.3) { this.age = this.want; this.speed = 0; }
    }
    this.stock();
    if (this.follow && !this.chosen) { const [a, o] = along(HOME, this.age), k = 1 - Math.exp(-2.2 * dt); this.lat += (a * 0.6 - this.lat) * k; this.lon += (((o + 18 - this.lon) % 360 + 540) % 360 - 180) * k; }
    this.turn.slerp(this.aim(), STEADY ? 1 : 1 - Math.exp(-(this.follow || this.chosen ? 3 : 14) * dt));
    // Weather makes no sense while millions of years go by, so the clouds clear, and come back when time stands still.
    const next = this.chosen || nearest(this.want), racing = Math.abs(this.age - from) > dt * 4, swap = next !== this.anchor; this.busy = racing ? 0.35 : this.busy - dt;
    this.cover = damp(this.cover, swap || this.busy > 0 ? 0 : 1, swap || racing ? 9 : 1.6, dt); if (swap && this.cover < 0.04 && !this.hold) this.settle(next);
    const p = PLACES[this.anchor]; this.globe.sure.value = damp(this.globe.sure.value, p && Math.abs(this.age - p.million) < 3 ? 1 : 0, 3, dt); this.globe.near.value = damp(this.globe.near.value, this.chosen && this.chosen === this.anchor && Math.abs(this.age - p.million) < 3 ? 1 : 0, 3, dt); this.set();
  }
  private settle(id: string): void { const p = PLACES[id]; this.anchor = id; this.axes = frame(p.lat, p.lon); this.globe.depth.value = p.depth; this.globe.sure.value = this.globe.near.value = 0; this.globe.face(this.axes); this.globe.settle(); }

  private set(): void {
    if (!this.anchor) this.settle(this.chosen || nearest(this.want));
    const g = this.globe, w = innerWidth, h = innerHeight, aspect = w / h, far = this.far(), pair = between(this.sheets.keys(), this.age);
    if (pair) { const key = `${pair[0]} ${pair[1]}`; g.blend.value = pair[2]; if (key !== this.pair) { this.pair = key; g.map.value = this.sheets.get(pair[0]); g.later.value = this.sheets.get(pair[1]); g.drift.value = this.drift(pair[0], pair[1]) ?? this.still; } }
    g.ice.value.set(...iceAt(this.age)); g.cover.value = this.cover;
    const back = new THREE.Vector3(0, 0, 1).applyQuaternion(this.turn), up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.turn), x = this.axes, inside = (v: THREE.Vector3) => new THREE.Vector3(v.dot(new THREE.Vector3(...x.east)), v.dot(new THREE.Vector3(...x.up)), v.dot(new THREE.Vector3(...x.south)));
    const height = (camera(0, far, 0).height + EARTH) * this.away - EARTH, at = inside(back).multiplyScalar(EARTH + height); at.y -= EARTH;
    // The light keeps its place beside the camera, where it will be when the way down begins.
    const p = PLACES[this.anchor], eye = camera(0, far, p.side).at, b = new THREE.Vector3(eye[0], eye[1] + EARTH, eye[2]).normalize(), r = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 0, -1), b).normalize(), u = new THREE.Vector3().crossVectors(b, r);
    this.sun.set(MORNING.dot(r), MORNING.dot(u), MORNING.dot(b)); g.sun.value.copy(inside(this.sun.clone().applyQuaternion(this.turn)));
    g.aim(x, at.toArray(), height, inside(back).negate(), inside(up), Math.tan((w < h ? 50 : 36) * Math.PI / 360), aspect, ASIDE(aspect));
    const put = (el: HTMLElement, q: Vec, shown: number, middle: boolean) => { const s = g.screen(q), o = shown * smooth(0.1, 0.32, s.facing); el.style.opacity = o.toFixed(3); el.style.visibility = o > 0.05 ? '' : 'hidden'; if (o > 0) el.style.transform = `${middle ? 'translate(-50%, -50%) ' : ''}translate(${(w * (0.5 + s.x / 2)).toFixed(1)}px, ${(h * (0.5 - s.y / 2)).toFixed(1)}px)`; };
    for (const { el, land } of this.labels) put(el, onGlobe(...along(land, this.age)), smooth(land.to - 0.1, land.to + (land.to ? 6 : 0), this.age) * (1 - smooth(land.from - 6, land.from, Math.min(this.age, OLDEST - 6))), true);
    for (const { el, id, at: q } of this.pins) put(el, q, this.trip || this.chosen && this.chosen !== id ? 0 : 1 - smooth(PIN - 4, PIN, Math.abs(this.age - PLACES[id].million)), false);
  }
  render(): void { if (!this.hold) this.globe.render(); }
}
