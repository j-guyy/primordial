import * as THREE from 'three';
import { clamp, damp, rng, wrapAngle } from '../../src/core/noise.ts';
import { Chase, EDGE, SIZES } from './chase.ts';
import { clear, eye, Fish, haze, Many, matt, me as spot } from './shapes.ts';
import { Sound } from './sound.ts';

const $ = (id: string) => document.getElementById(id)!, body = document.body, canvas = $('view') as HTMLCanvasElement, asked = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const HAZE = new THREE.Color(0.105, 0.235, 0.16), scene = new THREE.Scene(); scene.background = HAZE;
const camera = new THREE.PerspectiveCamera(42, 1, 1, 1200), sun = new THREE.DirectionalLight(0xfff6d0, 2.6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 10, far: 420 }); sun.shadow.bias = -0.002;
scene.add(sun, sun.target, new THREE.HemisphereLight(0xcfe8c8, 0x3d5a40, 1.7));
const sound = new Sound();

// The floor: grey-green mud with low swells and pale patches, so that speed shows.
{
  const g = new THREE.PlaneGeometry(1100, 1100, 150, 150).rotateX(-Math.PI / 2), p = g.attributes.position, c = new Float32Array(p.count * 3), rand = rng(4);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), in_ = clamp((Math.hypot(x, z) - 130) / 40); p.setY(i, in_ * (Math.sin(x * 0.045) * Math.cos(z * 0.052) * 1.6 - 0.8)); const s = 0.86 + rand() * 0.14 + Math.sin(x * 0.021 + 2) * Math.sin(z * 0.026) * 0.09; c.set([0.42 * s, 0.47 * s, 0.33 * s], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, matt(0xffffff, false, { vertexColors: true })); m.receiveShadow = true; scene.add(m);
  const stones = new Many(new THREE.IcosahedronGeometry(1, 0), matt(0x8b9274), 420); stones.start(); for (let i = 0; i < 420; i++) { const a = rand() * 6.283, d = 145 + Math.sqrt(rand()) * 260, s = 0.6 + rand() * 1.7; stones.put(Math.sin(a) * d, 0, Math.cos(a) * d, rand() * 6, s, s * 0.5, s); } stones.end(); scene.add(stones.mesh);
}
const player = new Fish(false), giant = new Fish(true); player.group.rotation.order = giant.group.rotation.order = 'YXZ'; scene.add(player.group, giant.group); giant.group.scale.setScalar(100);
const worms = new Many(new THREE.CapsuleGeometry(0.42, 2.6, 2, 6), matt(0xff9f9f), 80), shrimps = new Many(new THREE.ConeGeometry(0.75, 3, 6).rotateX(Math.PI / 2), matt(0xffffff), 60), shells = new Many(new THREE.SphereGeometry(1, 10, 6), matt(0x7f5fae), 40), scraps = new Many(new THREE.TetrahedronGeometry(1.7), matt(0xffd45a), 30), crumbs = new Many(new THREE.OctahedronGeometry(0.8), matt(0xf6f0b0), 20), shoal = new Many(new THREE.ConeGeometry(1.3, 7, 5).rotateX(Math.PI / 2), matt(0xb9d8e8), 24), puffs = new Many(new THREE.IcosahedronGeometry(1, 1), matt(0xa9ae8b), 90, false);
for (const m of [worms, shrimps, shells, scraps, crumbs, shoal, puffs]) scene.add(m.mesh);
const TINTS = [0xc46a5a, 0xd0a055, 0x8f79b8, 0x5fa39a, 0xc27f9d].map((c) => new THREE.Color(c)), FITS = new THREE.Color(0xf6ff8a), NOT = new THREE.Color(0x3a2a22);

let game = new Chase(1), corals: THREE.Group | null = null, marks: Many, seed = 0, playing = false, begun = false, first = true, slow = 0, shake = 0, jaw = 0, spun = 0, last = 0, turn = 0, drawn = false, close = 0, bites = 0;
let bits: { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; t: number }[] = []; let squeeze = new Float32Array(0), polyps: Many;
function build(n: number): void {
  seed = n; game = new Chase(n); if (corals) scene.remove(corals); corals = new THREE.Group(); bits = []; close = 0; bites = 0;
  const heads = game.maze.heads, rock = new Many(new THREE.IcosahedronGeometry(1, 2), matt(0xffffff, true), heads.length), rand = rng(n), c = new THREE.Color(); rock.mesh.receiveShadow = true; rock.start();
  for (const h of heads) { c.copy(TINTS[h.tint]).multiplyScalar(0.78 + rand() * 0.34); rock.put(h.x, h.tall * 0.32, h.z, rand() * 6, h.r * 1.04, h.tall * 0.72, h.r * 1.04, 0, c); } rock.end();
  polyps = new Many(new THREE.ConeGeometry(0.5, 2.2, 5), matt(0xf3ead0, true), heads.length * 5); squeeze = new Float32Array(heads.length); marks = new Many(new THREE.BoxGeometry(1, 0.35, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), 200, false); marks.mesh.receiveShadow = false;
  corals.add(rock.mesh, polyps.mesh, marks.mesh); scene.add(corals); look.set(game.me.x, 0, game.me.z); dist = 90; begun = false;
}
const look = new THREE.Vector3(); let dist = 90, yaw = 0, behind = false;

// ---- what the player asks for
const keys = new Set<string>(), stick = { id: -1, x: 0, z: 0, ox: 0, oy: 0 }; let press = false, touch = false;
addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (playing && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (!e.repeat) { if (e.code === 'KeyV' && playing) change(); if ((e.code === 'KeyP' || e.code === 'Escape') && begun && !game.over) (playing ? pause : go)(); } keys.add(e.code); });
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); if (playing) pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && playing) pause(); });
function touched(): void { if (touch) return; touch = true; body.classList.add('touch'); $('sprint').hidden = false; }
canvas.addEventListener('pointerdown', (e) => { if (!playing) return; if (e.pointerType !== 'touch') { stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = NaN; canvas.setPointerCapture(e.pointerId); return; } touched(); if (stick.id >= 0) return; stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; canvas.setPointerCapture(e.pointerId); const s = $('stick'); s.hidden = false; s.style.left = `${e.clientX}px`; s.style.top = `${e.clientY}px`; });
canvas.addEventListener('pointermove', (e) => { if (e.pointerId !== stick.id) return; if (Number.isNaN(stick.oy)) { yaw -= (e.clientX - stick.ox) * 0.006; stick.ox = e.clientX; return; } let x = (e.clientX - stick.ox) / 46, z = (e.clientY - stick.oy) / 46; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } stick.x = x; stick.z = z; ($('stick').firstElementChild as HTMLElement).style.transform = `translate(${x * 40}px, ${z * 40}px)`; });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => { if ((e as PointerEvent).pointerId !== stick.id) return; Object.assign(stick, { id: -1, x: 0, z: 0 }); $('stick').hidden = true; ($('stick').firstElementChild as HTMLElement).style.transform = ''; });
$('sprint').addEventListener('pointerdown', (e) => { press = true; $('sprint').classList.add('on'); $('sprint').setPointerCapture((e as PointerEvent).pointerId); }); for (const n of ['pointerup', 'pointercancel']) $('sprint').addEventListener(n, () => { press = false; $('sprint').classList.remove('on'); });
function order(): { x: number; z: number; dash: boolean } {
  const k = (...c: string[]) => (c.some((x) => keys.has(x)) ? 1 : 0), x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + stick.x, z = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp') + stick.z, l = Math.max(1, Math.hypot(x, z)), s = Math.sin(yaw), c = Math.cos(yaw);
  return { x: (x * c + z * s) / l, z: (z * c - x * s) / l, dash: press || !!k('Space', 'ShiftLeft', 'ShiftRight') };
}
function change(): void { behind = !behind; if (!behind) yaw = 0; else yaw = game.me.h + Math.PI; say(behind ? 'View from behind' : 'View from above', 1.2); }
$('look').addEventListener('click', () => { change(); canvas.focus(); });

// ---- menus and words
function go(): void { playing = true; begun = true; body.classList.remove('menu'); $('start').hidden = $('stop').hidden = true; sound.start(); canvas.focus(); }
const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function sheet(head: string, won: boolean): void {
  playing = false; keys.clear(); press = false; body.classList.add('menu'); $('stop').hidden = false; $('head').textContent = head; $('on').hidden = won; $('new').className = won ? 'go' : '';
  const why = [...new Set(game.caught)]; $('sum').innerHTML = `<dl><dt>Size</dt><dd>${game.now.name}, ${game.now.long} cm</dd><dt>Time</dt><dd>${clock(game.time)}</dd><dt>Caught</dt><dd>${game.caught.length}</dd><dt>Best trip</dt><dd>${game.best.toFixed(0)}</dd><dt>Close calls</dt><dd>${close}</dd></dl>${why.length ? `<p>What got you:</p><ul>${why.map((w) => `<li>${w}</li>`).join('')}</ul>` : ''}`;
  (won ? $('new') : $('on')).focus();
}
function pause(): void { sheet('Paused', false); sound.stop(); }
$('play').addEventListener('click', go); $('on').addEventListener('click', go); $('pause').addEventListener('click', pause); $('new').addEventListener('click', () => { build(seed + 1); go(); });
$('how').textContent = matchMedia('(pointer: coarse)').matches ? 'Drag anywhere to swim. Hold Sprint to go faster.' : 'Swim with the arrow keys or WASD. Hold Space to sprint. V changes the view, P pauses.';
if (matchMedia('(pointer: coarse)').matches) touched();
let hush = 0; function say(text: string, long = 1.6, kind = ''): void { const s = $('say'); s.textContent = text; s.className = `on ${kind}`; hush = long; }
const told = new Set<string>(); let tipFor = 0; function tip(id: string, text: string, long = 5): boolean { if (told.has(id) || tipFor > 0) return false; told.add(id); $('tip').textContent = text; $('tip').classList.add('on'); tipFor = long; return true; }
function pop(text: string, x: number, z: number): void { const v = new THREE.Vector3(x, 6, z).project(camera), o = document.createElement('div'); o.className = 'pop'; o.textContent = text; $('hud').append(o); const px = (v.x + 1) * innerWidth / 2, py = (1 - v.y) * innerHeight / 2; o.animate([{ transform: `translate(${px}px, ${py}px)`, opacity: 1 }, { transform: `translate(${px}px, ${py - 46}px)`, opacity: 0 }], { duration: 800, easing: 'ease-out' }).onfinish = () => o.remove(); }
function burst(x: number, z: number, n: number, power: number, y = 5): void { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = power * (0.3 + Math.random()); bits.push({ x, y: y * Math.random() * 2, z, vx: Math.sin(a) * v, vy: Math.random() * power * 0.5, vz: Math.cos(a) * v, r: 0.5 + Math.random() * power * 0.05, t: 0.7 + Math.random() * 0.8 }); } if (bits.length > 90) bits.splice(0, bits.length - 90); }

let heard = 0, heardAt = 0;
const side = (x: number, z: number) => { const a = Math.atan2(x - game.me.x, z - game.me.z) - yaw; return { a, pan: clamp(Math.sin(a), -1, 1) * 0.8 }; };
function hear(): void {
  for (const e of game.events) {
    if (e.type === 'thump') { const s = side(e.x, e.z); sound.tone(62 + e.near * 14, 30, 0.34, 0.25 + e.near * 0.6, 'sine', s.pan); heard = 0.35 + e.near * 0.65; heardAt = s.a; if (e.near > 0.6) shake = Math.max(shake, e.near * 0.5); tip('thump', 'That thump is the giant. The arc shows where from, and quicker beats mean it is closer.', 6); }
    else if (e.type === 'windup') { sound.tone(90, 240, 0.5, 0.3, 'sawtooth', side(game.giant.x, game.giant.z).pan); }
    else if (e.type === 'charge') { sound.noise(900, 0.8, 0.5, side(game.giant.x, game.giant.z).pan); sound.tone(130, 45, 0.7, 0.5, 'sawtooth'); }
    else if (e.type === 'crash') { sound.noise(1800, 0.7, 1.1); sound.tone(70, 24, 0.6, 1, 'triangle'); shake = 2.4 * e.power + 0.6; burst(e.x, e.z, 26, 34, 9); }
    else if (e.type === 'snap') { sound.noise(4000, 0.08, 0.7); shake = Math.max(shake, 0.8); }
    else if (e.type === 'kill') { sound.noise(2600, 0.25, 0.7, side(e.x, e.z).pan); sound.tone(120, 40, 0.3, 0.6, 'triangle'); burst(e.x, e.z, 14, 22, 9); say('It caught something. Scraps are falling: steal some!', 2.4); }
    else if (e.type === 'bite') { bites++; jaw = 1; slow = 0.035; sound.noise(5200, 0.05, 0.5); sound.tone(330 * 1.06 ** Math.min(e.chain, 16), 520 * 1.06 ** Math.min(e.chain, 16), 0.12, 0.2, 'triangle'); burst(e.x, e.z, 3, 8, 2); pop(e.chain > 1 ? `+${e.worth}  ×${game.factor.toFixed(1)}` : `+${e.worth}`, e.x, e.z); }
    else if (e.type === 'hard') say('Its shell is too hard for you now. Come back bigger.', 2.2);
    else if (e.type === 'bank') { [0, 4, 7, 12].forEach((n, i) => sound.tone(262 * 2 ** (n / 12), 264 * 2 ** (n / 12), 0.22, 0.16, 'triangle', 0, i * 0.07)); say(`Safe. ${e.bites} ${e.bites === 1 ? 'bite' : 'bites'}, worth ${e.worth.toFixed(0)}`, 1.8, e.worth >= 20 ? 'big' : ''); }
    else if (e.type === 'close') { close++; say('That was close! +2', 1.5, 'big'); sound.tone(520, 1040, 0.25, 0.25, 'triangle'); }
    else if (e.type === 'grow') { say(`You grew to ${SIZES[e.size].long} cm. ${e.size === 1 ? 'Hit trilobites at a sprint to bite pieces off.' : 'Only the wide gaps are left.'}`, 4.5, 'big'); [0, 5, 9, 12, 17].forEach((n, i) => sound.tone(196 * 2 ** (n / 12), 198 * 2 ** (n / 12), 0.4, 0.2, 'triangle', 0, i * 0.09)); burst(game.me.x, game.me.z, 14, 18, 3); }
    else if (e.type === 'full') say('Full, but too cramped to grow here. Find a bigger room.', 2.5);
    else if (e.type === 'tight') say('Too tight for you', 1);
    else if (e.type === 'leaves') { if (!told.has('leaves')) { told.add('leaves'); say('It gave up on you and goes after a shoal.', 2.2); } }
    else if (e.type === 'caught') { sound.noise(1400, 0.5, 1.2); sound.tone(180, 30, 0.7, 0.9, 'sawtooth'); shake = 3; say(e.why, 5, 'bad'); burst(game.me.x, game.me.z, 22, 26, 5); $('red').style.opacity = '1'; }
    else if (e.type === 'home') sound.tone(196, 262, 0.3, 0.15, 'triangle');
    else if (e.type === 'won') setTimeout(() => sheet('Full grown. The coral is yours.', true), 900);
  }
  game.events.length = 0;
}

// ---- drawing
function size(): void { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', size); size();
let long = SIZES[0].long, squash = 1;
function draw(dt: number, now: number): void {
  const m = game.me, g = game.giant, fast = Math.hypot(m.vx, m.vz); long = damp(long, game.now.long, 3, dt); jaw = damp(jaw, 0, 9, dt);
  // The fish leans into its turns and stretches a little when it sprints.
  const t = wrapAngle(m.h - spun) / Math.max(dt, 1e-3); spun = m.h; turn = damp(turn, clamp(t / 7, -1, 1), 10, dt); squash = damp(squash, m.dash ? 1.1 : 1, 8, dt); const y = game.now.r + 1.6;
  player.group.visible = !game.down; player.group.position.set(m.x, y + Math.sin(now * 2) * 0.2, m.z); player.group.rotation.set(0, m.h, turn * -0.5); player.group.scale.set(long / squash ** 0.5, long / squash ** 0.5, long * squash);
  const mouth = Math.min(...game.foods.slice(0, 80).filter((f) => f.kind !== 'trilobite' || game.size).map((f) => Math.hypot(f.x - m.x, f.z - m.z)), 99); player.pose(dt, fast / 70, -turn, Math.max(jaw * 0.2, clamp(1 - (mouth - game.now.r) / 9) * 0.9));
  // The rules know the giant by its head; the drawn fish hangs behind it.
  const by = 22; giant.group.position.set(g.x - Math.sin(g.h) * by * 0.35, 9, g.z - Math.cos(g.h) * by * 0.35); giant.group.rotation.set(0, g.h, clamp(g.turn, -1, 1) * -0.25); giant.pose(dt, g.mood === 'charge' ? 1.3 : clamp(g.speed / 110, 0.1, 1), -g.turn * 0.5, g.jaw, g.reach); giant.group.visible = Math.hypot(g.x - m.x, g.z - m.z) < 330;

  for (const k of [worms, shrimps, shells, scraps, crumbs, shoal, puffs]) k.start();
  for (const f of game.foods) {
    if (f.kind === 'worm') worms.put(f.x, 1.2, f.z, f.h, 1.35, 1.35 + Math.sin(now * 5 + f.h * 9) * 0.12, 1.35, Math.sin(now * 3 + f.h * 7) * 0.5);
    else if (f.kind === 'shrimp') shrimps.put(f.x, 1.8 + Math.sin(now * 6 + f.x) * 0.3, f.z, f.h, 1.35);
    else if (f.kind === 'trilobite') { const s = 1.9 + f.bites * 0.55; shells.put(f.x, 0.4, f.z, f.h, s * 0.72, s * 0.45, s); }
    else if (f.kind === 'scrap') scraps.put(f.x, 1.3 + f.y, f.z, f.h + now, f.life < 4 ? f.life / 4 : 1); else crumbs.put(f.x, 1.5 + Math.sin(now * 2 + f.x) * 0.4, f.z, now, 1);
  }
  if (game.shoal.on) for (let i = 0; i < 18; i++) { const a = i * 2.4, r = 5 + (i % 6) * (2.6 + game.shoal.panic * 3), w = now * 1.5 + i; shoal.put(game.shoal.x + Math.sin(a + w * 0.3) * r, 8 + Math.sin(w) * 4, game.shoal.z + Math.cos(a + w * 0.3) * r, game.shoal.h + Math.sin(w) * 0.4, 1); }
  if (m.dash && Math.random() < dt * 26) bits.push({ x: m.x - Math.sin(m.h) * long * 0.5, y: 1, z: m.z - Math.cos(m.h) * long * 0.5, vx: 0, vy: 2, vz: 0, r: 0.35 + long * 0.03, t: 0.6 });
  if (g.speed > 60 && Math.random() < dt * 20) bits.push({ x: g.x - Math.sin(g.h) * 40, y: 2, z: g.z - Math.cos(g.h) * 40, vx: 0, vy: 5, vz: 0, r: 2.5, t: 0.9 });
  bits = bits.filter((b) => { b.t -= dt; b.x += b.vx * dt; b.y = Math.max(0.3, b.y + b.vy * dt); b.z += b.vz * dt; const k = Math.exp(-3 * dt); b.vx *= k; b.vz *= k; b.vy = b.vy * k - 4 * dt; if (b.t > 0) puffs.put(b.x, b.y, b.z, b.x, b.r * Math.min(1, b.t * 2)); return b.t > 0; });
  for (const k of [worms, shrimps, shells, scraps, crumbs, shoal, puffs]) k.end();

  // Corals draw in where the fish brushes past, and gaps say on the mud whether they fit.
  const heads = game.maze.heads; polyps.start(); heads.forEach((h, i) => { const d = Math.hypot(h.x - m.x, h.z - m.z) - h.r, far = d > 150; squeeze[i] = d < game.now.r + 3.5 ? damp(squeeze[i], 1, 14, dt) : damp(squeeze[i], 0, 0.7, dt); if (far) return; const s = 1 - squeeze[i] * 0.85; for (let k = 0; k < 5; k++) { const a = k * 1.257 + i, r = k ? h.r * 0.55 : 0; polyps.put(h.x + Math.sin(a) * r, h.tall * (k ? 0.87 : 1.02) + s * 0.8, h.z + Math.cos(a) * r, a, s * 1.1, s, s * 1.1); } }); polyps.end();
  marks.start(); const wide = game.wide(); for (const p of game.maze.gaps) { const d = Math.hypot(p.x - m.x, p.z - m.z), show = clamp((95 - d) / 30) + (p.b < 0 ? clamp((150 - d) / 40) * (m.inside ? 0 : 1) : 0); if (show <= 0 || p.w >= 13 && game.size < 1 && p.b >= 0) continue; const ok = p.w >= wide, s = Math.min(1, show) * (ok ? 1 : 0.8); marks.put(p.x, 0.5, p.z, Math.atan2(p.nx, p.nz), p.w * 0.8 * s, 1, ok ? 1.5 : 0.8, 0, ok ? FITS : NOT); } marks.end();

  // The view: close in the coral, further back over the mud, and wide enough to hold the giant as well.
  const tall = camera.aspect < 1 ? 1.32 : 1, gap = game.gapGiant(), threat = ['stalk', 'windup', 'charge', 'turn', 'hunt', 'poke', 'lurk'].includes(g.mood) ? clamp((190 - gap) / 90) : 0, want = ((m.inside ? 66 : 96) + game.now.r * 11 + threat * (m.inside ? 18 : 42)) * tall * (behind ? 0.72 : 1);
  dist = damp(dist, want, 2.2, dt); if (behind && fast > 8) yaw += clamp(wrapAngle(m.h + Math.PI - yaw), -1.2, 1.2) * 1.9 * dt * (Math.abs(wrapAngle(m.h + Math.PI - yaw)) > 2.5 ? 0.25 : 1);
  const pull = game.down ? 0 : threat * 0.26, ax = m.x + m.vx * 0.22 + (g.x - m.x) * pull, az = m.z + m.vz * 0.22 + (g.z - m.z) * pull; look.x = damp(look.x, ax, 5, dt); look.z = damp(look.z, az, 5, dt); look.y = 3;
  const up = behind ? 0.52 : 0.98; shake = damp(shake, 0, 6, dt); const j = shake * dist * 0.008; camera.position.set(look.x + Math.sin(yaw) * Math.cos(up) * dist + (Math.random() - 0.5) * j, 3 + Math.sin(up) * dist + (Math.random() - 0.5) * j, look.z + Math.cos(yaw) * Math.cos(up) * dist + (Math.random() - 0.5) * j); camera.lookAt(look);
  if (!playing && !begun && camera.aspect > 1) camera.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.2, 0, innerWidth, innerHeight); else camera.clearViewOffset();
  eye.value.copy(camera.position); spot.value.set(m.x, y, m.z); clear.value = 4 + long * 0.5; haze.value.set(62 + game.size * 8, 158 + game.size * 14); sun.position.set(look.x - 90, 200, look.z - 60); sun.target.position.copy(look);

  const s = game.now, meal = game.belly * game.factor; $('name').textContent = `${s.name}, ${s.long} cm`; $('grown').style.transform = `scaleX(${clamp(game.grown / s.need)})`; $('soon').style.transform = `scaleX(${clamp((game.grown + meal) / s.need)})`;
  $('meal').textContent = game.chain ? `Meal ${meal.toFixed(0)}  ×${game.factor.toFixed(1)}` : 'Belly empty'; $('meal').className = game.chain ? 'on' : ''; $('air').style.transform = `scaleX(${game.breath})`; $('breath').className = game.breath < 0.3 ? 'low' : ''; $('breath').style.opacity = game.breath > 0.98 ? '0.6' : '1';
  heard = damp(heard, 0, 2.6, dt); $('ear').style.opacity = String(Math.min(1, heard * 1.4)); $('ear').style.transform = `rotate(${Math.PI - heardAt}rad)`; if (!game.down) $('red').style.opacity = String(['charge', 'windup'].includes(g.mood) ? 0.3 : 0);
  let nearest = Infinity, way = 0; for (const f of game.foods) if (f.kind !== 'crumb' && (f.kind !== 'trilobite' || game.size)) { const d = Math.hypot(f.x - m.x, f.z - m.z); if (d < nearest) { nearest = d; way = side(f.x, f.z).a; } }
  $('scent').style.opacity = nearest > 58 && !game.down && !['windup', 'charge', 'turn'].includes(g.mood) ? '1' : '0'; $('scent').style.transform = `rotate(${Math.PI - way}rad)`;
  hush -= dt; if (hush <= 0) $('say').classList.remove('on'); tipFor -= dt; if (tipFor <= 0) $('tip').classList.remove('on');
  renderer.render(scene, camera); drawn = true;
}
function guide(): void {
  const m = game.me, t = game.time; if (tipFor > 0) return;
  if (m.inside && !bites && t > 0.5) tip('out', 'Find a way out of the coral. Bright marks show gaps that fit you.', 5); if (!m.inside && t > 1) tip('food', 'Out here is the food. Swim into it to bite. White ones dart away, so sprint.', 5);
  if (!m.inside && game.chain >= 5) tip('greed', 'Every bite is worth more than the last. It counts once you are back in the coral.', 5); if (game.giant.mood === 'lurk' && m.inside) tip('lurk', 'It waits outside and follows you round. Cut across and leave by another side.', 6);
}
function frame(now: number): void {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
  if (playing) { slow = Math.max(0, slow - dt); let left = dt * (slow > 0 ? 0.25 : 1); const o = order(); while (left > 1e-4) { const k = Math.min(left, 1 / 90); game.update(k, o); left -= k; } hear(); guide(); }
  draw(dt, now / 1000); if (drawn && first) { first = false; body.classList.add('ready'); }
}
build(Number(asked.get('maze')) || 1 + Math.floor(Math.random() * 900)); requestAnimationFrame(frame);
if (asked.has('test')) Object.assign(window, { trial: { get game() { return game; }, go, keys, hear, EDGE, draw, stopLoop: () => { last = NaN; } } });
