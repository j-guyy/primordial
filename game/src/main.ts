import * as THREE from 'three/webgpu';
import './style.css';
import './ui/book.css';
import './ui/menus.css';
import './ui/hints.css';
import type { Chapter, Sea } from './game/chapter.ts';
import { PERIODS, type PeriodId } from './periods/period.ts';
import { Journal, LEVELS } from './game/journal.ts';
import { Guide } from './ui/guide.ts';
import { tendCards } from './ui/card.ts';
import { Studio } from './ui/studio.ts';
import { $, Hud } from './ui/hud.ts';
import { CREATURES } from './data/creatures.ts';
import { Terrain } from './world/terrain.ts';
import { drifted } from './world/bounds.ts';
import { wrapAngle } from './core/noise.ts';
import { Coach, fill, page, sizeOf } from './game/coach.ts';
import { FoodArrow } from './game/food-arrow.ts';
import { texturesReady } from './world/textures.ts';
import { marineSnow, Silt, skylight, Water } from './world/water.ts';
import { Air, isOpen } from './world/air.ts';
import { Flock } from './creature/kit.ts';
import { watch } from './core/watch.ts';
import { Descent } from './ui/descent.ts';
import { Shrink } from './ui/shrink.ts';
import { Timeline } from './ui/timeline.ts';
import { PLACES, SOON } from './data/places.ts';
import { SHELVES } from './data/record.ts';
import { FOSSIL, FossilRecord } from './ui/record.ts';
import { BLOOM, RING, rising } from './data/tours.ts';
import { passageTo } from './data/passages.ts';
import { Finds } from './game/bones.ts';
import { after, CHAPTERS, periodOf, Progress } from './game/progress.ts';
import { Passage } from './ui/passage.ts';
import { Teller } from './ui/teller.ts';
import type { Origins } from './ui/origins.ts';
import type { Flourish } from './ui/flourish.ts';
import { Apart } from './world/apart.ts';
import { Naturalist } from './game/naturalist.ts';
import { Pace } from './core/pace.ts';
import { sight } from './core/thrift.ts';
import { PRESETS, View, type Quality } from './core/view.ts';
import { Controls } from './core/controls.ts';
import { Sound } from './core/audio.ts';
import { isMode, mode, MODES, setMode, type ModeId } from './game/mode.ts';

/** A copy that opens one place by itself says so on the page, where the address can't. */
const params = new URLSearchParams(location.search || document.documentElement.dataset.open || '');
const phone = matchMedia('(pointer: coarse)').matches;

function chosenQuality(): Quality {
  let saved: string | null = null;
  try { saved = localStorage.getItem('primordial.quality'); } catch { /* storage can be blocked */ }
  const q = params.get('quality') ?? saved; return q === 'high' || q === 'low' ? q : phone ? 'low' : 'high';
}

const SAVE = 'primordial.life', BEGUN = 'primordial.begun';
/** Whether the opening of the whole game has been watched or skipped here. Without storage it never plays by itself, or it would come back on every visit. */
const begun = (): boolean => { try { return localStorage.getItem(BEGUN) === '1'; } catch { return true; } };
/** Kept apart from the life, so that it can be picked before any sea is built and outlasts a fresh start. */
const HARD = 'primordial.mode';
function chooseMode(): void {
  let saved: string | null = null; try { saved = localStorage.getItem(HARD); } catch { /* storage can be blocked */ }
  const asked = params.get('mode'), box = $('mode'), ids = Object.keys(MODES) as ModeId[]; box.querySelector('div')!.innerHTML = ids.map((id) => `<button data-id="${id}">${MODES[id].name}</button>`).join('');
  const pick = (id: ModeId) => { setMode(id); for (const b of box.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.id === id)); box.querySelector('p')!.textContent = MODES[id].blurb; $('harder').textContent = `Difficulty: ${MODES[id].name.toLowerCase()}`; $('harderis').textContent = MODES[id].blurb; };
  const change = (id: ModeId) => { pick(id); try { localStorage.setItem(HARD, id); } catch { /* it still holds for this visit */ } };
  pick(isMode(asked) ? asked : isMode(saved) ? saved : 'medium');
  box.onclick = (e) => { const id = (e.target as HTMLElement).closest('button')?.dataset.id; if (isMode(id)) change(id); };
  $('harder').onclick = () => change(ids[(ids.indexOf(mode.id) + 1) % ids.length]);
}

const load = (): { life?: any; lives?: any; journal?: any; animal?: string; animals?: any; period?: string; fossils?: any; calm?: boolean; seen?: unknown; finds?: unknown } => { try { const v = JSON.parse(localStorage.getItem(SAVE) ?? '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };

/** The controls as the pause menu lists them: keys on a computer, and on a phone what each button does. */
function menuKeys(verb: string, c: Chapter<any>): string {
  const line = (k: string, does: string) => `<span><b>${k}</b> ${does}</span>`; if (!phone) return $('help').innerHTML.replace('hide this', 'hide all words');
  const button: Record<string, string> = { Shift: c.buttons.dash, Space: c.buttons.swim, E: c.buttons.dig, F: c.buttons.action };
  return line('Left circle', verb) + line('Drag', 'look around') + c.keys.split(', ').map((k) => { const i = k.indexOf(' '), b = button[k.slice(0, i)], does = k.slice(i + 1); return b && b.toLowerCase() !== does.toLowerCase() ? line(b, does) : ''; }).join('');
}

/** While one of these is on the page, Escape means something else than going back to the globe. */
const BUSY = ['playing', 'exploring', 'descent', 'falling', 'shrinking', 'crossing', 'touring', 'passage', 'paused', 'collecting', 'reading'];

const breathe = () => new Promise((r) => setTimeout(r, 0));
const progress = async (text: string, part: number) => { $('status').textContent = text; $('bar').style.width = `${part * 100}%`; await breathe(); await breathe(); };

/** The level to open: the one asked for in the address, else the one played last. */
const chosenPeriod = (saved?: string): PeriodId => { const want = params.get('period') ?? saved; return want && Object.hasOwn(PERIODS, want) ? (want as PeriodId) : 'cambrian'; };

/** A game in which the life before the search is just finished. */
const trialSave = (of: string): ReturnType<typeof load> => { const second = of === 'eusthenodon', won = (id: string, length: number) => [id, { id, length, scar: 0 }] as const, done = { stage: 3, scar: 0, deaths: 0, eaten: 18, food: 0, legacy: 1 }; return { animals: { greenland: second ? 'acanthostega' : 'ichthyostega' }, period: 'greenland', seen: ['greenland'], fossils: Object.fromEntries([won('ichthyostega', 100), ...(second ? [won('acanthostega', 55)] : [])]), lives: { ichthyostega: done, ...(second ? { acanthostega: done } : {}) }, finds: second ? { acanthostega: ['leg', 'ribs', 'skull', 'hands', 'tail'] } : {} }; };

async function main(): Promise<void> {
  chooseMode(); tendCards();
  /** A try-out of the search for bones, from a link: as whoever has just won, with nothing read from the saved game and nothing written to it. */ const trial = params.get('period') === 'greenland' && params.has('hunt');
  const saved = trial ? trialSave(params.get('hunt')!) : load(), quality = chosenQuality(), preset = PRESETS[quality], canvas = $<HTMLCanvasElement>('view'), manual = params.has('manual');
  // The code of the sea that comes next is fetched while the picture gets ready: at once if the address names it, else a little later, so that the title goes first.
  { const place = PLACES[params.get('place') ?? '']?.level as PeriodId | undefined, known = !!place || params.has('period') || params.has('straight') || manual; setTimeout(() => { PERIODS[place ?? chosenPeriod(saved.period)].load().catch(() => { /* asked for again when it is needed */ }); }, known ? 0 : 4000); }
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, powerPreference: 'high-performance', forceWebGL: params.has('webgl') });
  await renderer.init();
  const below = new Pace(Math.min(devicePixelRatio, preset.ratio)), above = new Pace(Math.min(below.ratio, 1.5)); let pace = below; renderer.toneMapping = THREE.AgXToneMapping;
  let resize = () => renderer.setSize(innerWidth, innerHeight, false); addEventListener('resize', () => resize());
  /** Out in space every pixel is worked out in full, so fewer are drawn; the sea gets its own number back. */
  const space = (on: boolean) => { const next = on ? above : below; if (next === pace) return; pace = next; pace.rest(); renderer.setPixelRatio(pace.ratio); resize(); };
  renderer.setPixelRatio(pace.ratio); resize();
  /** Fewer dots if the machine cannot keep up, more again when it can. */
  const ease = (real: number) => { if (document.visibilityState !== 'visible') pace.rest(); else if (pace.feel(real)) { renderer.setPixelRatio(pace.ratio); resize(); } };

  const journal = new Journal(saved.journal);
  const fossils: Record<string, { id: string; length: number; scar: number; young?: number }> = saved.fossils && typeof saved.fossils === 'object' ? Object.fromEntries(Object.entries(saved.fossils as Record<string, any>).filter(([, v]) => v?.length > 0).map(([k, v]) => [k, { id: k, length: Number(v.length), scar: k === 'olenoides' ? Number(v.scar) || 0 : 0, young: Number(v.young) || 0 }])) : {};
  /** Which periods are open. The switch for it stands on the title page while the game is being built. */
  let vault: Storage | undefined; try { vault = localStorage; } catch { /* storage can be blocked */ } const chart = new Progress((id) => !!fossils[id], vault);
  // Every animal of every place, from the title. Only the levels whose animals are looked at are loaded.
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; let reading = () => false; const ready = new Set<string>();
  const studio = new Studio(renderer, quality, canvas, () => record.staged || reading());
  const record = new FossilRecord(journal, (id) => !!fossils[id], async (id, level) => { if (!ready.has(level)) { const p = await PERIODS[level as PeriodId].load(); if (!ready.has(level)) { ready.add(level); studio.add(p.models(preset.texture / 2), skylight(renderer, p.climate)); } } await breathe(); await breathe(); studio.show(id); await texturesReady(); });
  /** The animal asked for along with a place. Once its sea is there it is chosen at once. */
  let wish = params.get('as') ?? '', take = (animal: string) => { wish = animal; };
  const nameOf = (id: string) => SHELVES.flatMap((s) => s.creatures).find((c) => c.id === id)!.name;
  /** What the title says about a period that is still shut. */
  const shut = (name: string): string => {
    if (!CHAPTERS.includes(name) || chart.open(name)) return ''; const { left, of } = chart.missing(name), places = [...new Set(left.map((x) => x.place))], first = places[0], more = left.filter((x) => !places.slice(0, 2).includes(x.place)).length;
    return `<p class="shut">The ${name} is still shut. Finish every earlier life to open it: ${of - left.length} of ${of} done.</p>${places.slice(0, 2).map((p) => `<p class="todo"><b>${PLACES[p].name}</b> ${left.filter((x) => x.place === p).map((x) => `<i>${nameOf(x.id)}</i>`).join(', ')}</p>`).join('')}${more ? `<p class="todo">and ${more} more ${more === 1 ? 'life' : 'lives'} in other places</p>` : ''}<div><button data-at="${PLACES[first].million}">Go to ${PLACES[first].name}</button></div>`;
  };
  let lead = () => { /* set once there is a sea */ };
  const gates = () => { const b = $('allopen'); b.setAttribute('aria-pressed', String(chart.everything)); b.querySelector('b')!.textContent = `All periods open: ${chart.everything ? 'on' : 'off'}`; b.querySelector('span')!.textContent = chart.everything ? 'For testing. Switch it off to open periods one by one.' : 'Finish every life of a period to open the next.'; title?.lock(shut); };
  let redraw = () => { /* set once there are animals to choose */ }; $('allopen').onclick = () => { chart.everything = !chart.everything; gates(); lead(); redraw(); }; record.visitable = (place) => chart.visitable(place);
  const marks = () => title?.mark(Object.fromEntries(SHELVES.map((s) => [s.place, s.players.filter((id) => fossils[id]).length])));
  record.onToggle = (open) => { if (title) title.covered = open; }; record.onVisit = (place, animal) => { record.toggle(false); if (chart.visitable(place)) take(animal); title!.visit(place); };

  // How it all began: a film, the first cells and the way to the Cambrian. It comes before the title on the first visit, and can be asked for again there.
  const sound = new Sound(), PLAIN = ['title', 'period', 'straight', 'place', 'from', 'as', 'film'].every((k) => !params.has(k)); let origins: Origins | null = null; /** The opening was just shown, and its last words lead into the Cambrian already. */ let began = false;
  if (params.has('beginning') || (PLAIN && !manual && !begun())) {
    const { Origins } = await import('./ui/origins.ts'), o = origins = new Origins(renderer, quality, canvas, sound); (window as any).primordial = { origins, renderer }; space(true);
    let then = performance.now(); if (!manual) renderer.setAnimationLoop((now: number) => { const real = now - then; then = now; o.update(Math.min(0.05, real / 1000)); o.render(); ease(real); });
    try { await o.play(); } catch (e) { console.warn('The opening could not be shown.', e); o.finish(); } renderer.setAnimationLoop(null); try { localStorage.setItem(BEGUN, '1'); } catch { /* it plays when asked for */ } o.dispose(); began = true; space(false);
    if (params.has('beginning')) { params.delete('beginning'); const to = new URL(location.href); to.searchParams.delete('beginning'); history.replaceState(null, '', to); }
  }
  $('beginning').onclick = () => { keep(); const to = new URL(location.href); for (const k of ['period', 'straight', 'from', 'as', 'place', 'film']) to.searchParams.delete(k); to.searchParams.set('beginning', ''); location.href = to.href; };

  // The title is the Earth through time, and the sea is only built once a place is chosen. An address that names a period goes straight to its sea.
  let title: Timeline | null = null, era = chosenPeriod(saved.period); const lately = () => Object.entries(PLACES).find(([, p]) => p.level === era)?.[0] ?? 'burgess', home = () => (chart.visitable(lately()) ? lately() : SHELVES.filter((s) => chart.visitable(s.place)).at(-1)!.place);
  /** Another place is another sea, so the page starts afresh and only ever holds one of them. */
  let keep = () => { /* nothing to save yet */ }; const travel = (id: string, from = '') => { if (PLACES[id].level === era) return; keep(); const to = new URL(location.href); for (const k of ['period', 'straight', 'from', 'as', 'film']) to.searchParams.delete(k); to.searchParams.set('place', id); if (wish) to.searchParams.set('as', wish); if (from) to.searchParams.set('from', from); location.href = to.href; };
  /** The film before a period, on a page of its own, because it needs the graphics card to itself. It ends on the title, at that period. */
  const show = (name: string) => { keep(); const to = new URL(location.href); for (const k of ['period', 'straight', 'from', 'as', 'place']) to.searchParams.delete(k); to.searchParams.set('film', name); location.href = to.href; };
  const wanted = params.get('film') ?? '', film = chart.open(wanted) ? passageTo(wanted) : undefined, teller = new Teller();
  if (params.has('title') || film || !(params.has('period') || params.has('straight') || manual)) {
    const t = title = new Timeline(renderer, quality, canvas), named = params.get('place') ?? '', pick = !film && Object.hasOwn(PLACES, named) && chart.visitable(named), passage = new Passage(renderer, quality, t, teller, sound); (window as any).primordial = { title, record, studio, passage }; space(true); marks(); gates(); t.onFilm = show;
    const picked = new Promise<string>((r) => { t.onChoose = r; }); if (film) document.body.classList.add('passage'); await t.begin(film ? SHELVES.find((s) => periodOf(s.place) === film.opens)!.place : pick ? named : home(), pick ? 'pick' : origins || film ? 'look' : 'sweep');
    let then = performance.now(); if (!manual) renderer.setAnimationLoop((now: number) => { const real = now - then; then = now; const dt = Math.min(0.05, real / 1000); if (passage.running) { passage.update(dt); passage.render(); } else if (!record.open) { t.update(dt); t.render(); } else if (record.staged && !t.hold) studio.render(dt); ease(real); });
    if (film) { await passage.play(film); chart.watch(film.opens); const to = new URL(location.href); to.searchParams.delete('film'); history.replaceState(null, '', to); $('when').focus({ preventScroll: true }); }
    // The first way into a period leads through its film. From one place to another in the same period there is another one.
    const goal = pick ? named : await picked, before = passageTo(periodOf(goal)); if (before && !(began && before.opens === 'Cambrian') && !params.has('from') && !manual && !chart.watched(before.opens)) { if (navigator.userActivation?.hasBeenActive) sound.start(); await passage.play(before); chart.watch(before.opens); }
    era = PLACES[goal].level; t.onChoose = (id) => travel(id);
  }
  const period = await PERIODS[era].load(); document.body.dataset.place = period.place; $('where').textContent = `${period.where}, about ${PERIODS[era].ago}`;  if (trial) $('where').textContent += '. This is a try-out, and nothing in it is saved.'; $('calm').hidden = !period.calm; if (period.calmName) $('calm').querySelector('b')!.textContent = period.calmName;
  $('choose').innerHTML = Object.entries(period.kinds).map(([id, k]) => `<button data-id="${id}"><b><i>${k.name}</i><i class="laid" role="img" aria-label="Life finished" title="You have finished this life" hidden>${FOSSIL}</i></b><span>${k.blurb}</span><small></small></button>`).join('') + `<div id="free" hidden><span>Play freely as</span>${Object.entries(period.sandbox ?? {}).map(([id, k]) => `<button data-id="${id}" title="${k.blurb}"><i>${k.name}</i></button>`).join('')}</div>`;

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 0.08, 1300);
  await progress('Laying down mud', 0.15); const terrain = new Terrain(preset.texture, period.floor); scene.add(terrain.mesh);
  const silt = new Silt(Math.round(period.silt.count * (quality === 'high' ? 1 : 0.46)), terrain, period.silt.color, period.silt.dim); scene.add(silt.mesh);
  const snow = marineSnow(preset.snow, period.climate.snow); scene.add(snow.mesh);
  await progress(period.growing, 0.45); const growth = period.grow(terrain, silt, preset, quality), community = growth.company; scene.add(growth.group, community.root);
  await progress('Building the animals', 0.65);
  const water = isOpen(period.climate) ? (new Air(scene, renderer, preset.shadow, period.climate, preset.texture / 2) as unknown as Water) : new Water(scene, renderer, preset.shadow, period.climate, preset.texture / 2); // on land, the sky does what the water does elsewhere
  const view = new View(renderer, scene, camera, quality, period.id === 'cleveland' || period.id === 'commentry'); if (period.id === 'greenland' || period.id === 'southchina' || period.id === 'texas' || period.id === 'madagascar' || period.id === 'karoo' || period.id === 'garnett' || period.id === 'ischigualasto') view.keen.value = 30; /* a wide plain in the open air is sharp farther out */

  resize = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = (w < h ? 50 : 36) * (play?.sweep ?? 1); camera.updateProjectionMatrix(); };
  let play!: Chapter<any>; resize();

  // Sponges stop each animal by its own shape (see Solids); this only carries it back into the level.
  let step = 1 / 60; const REACH = 0.14, within = (edge: number, strength: number) => (p: THREE.Vector3) => { const d = Math.hypot(p.x, p.z); if (d < edge * (1 - REACH)) return; const k = drifted(d, edge, edge * REACH, strength, step) / d; p.x *= k; p.z *= k; };

  const act: Record<string, () => void> = {
    KeyL: () => { water.lampOn = !water.lampOn; $('lamp').setAttribute('aria-pressed', String(water.lampOn)); },
    KeyM: () => { sound.toggle(); $('sound').setAttribute('aria-pressed', String(!sound.muted)); },
    KeyC: () => { if (!halted) guide.toggle(true, fresh()); },
    KeyP: () => pause(!halted), Escape: () => pause(!halted),
    KeyH: () => { if (!halted) document.body.classList.toggle('clean'); },
  };
  const controls = new Controls(canvas, $('stick'), (code) => { if (!ending?.running || code === 'KeyM') act[code]?.(); });
  controls.hold($('swim'), 'swim'); controls.hold($('dig'), 'dig'); controls.hold($('moult'), 'moult'); controls.hold($('dash'), 'dash');

  /** Stops the sea and opens the menu. Nothing to stop while a card, the database or the ending is on the screen. */
  let halted = false; const pause = (on: boolean) => {
    if (on === halted || (on && (!controls.enabled || guide.open || ending?.running || document.body.classList.contains('card')))) return;
    halted = controls.paused = on; document.body.classList.toggle('paused', on); $('menu').inert = !on; $('hud').inert = on; unsure(); if (on) { $('howto').innerHTML = page(play.id, KNOWN.find((x) => x.id === play.id)!.name, play.life.stage, play.buttons, phone, sea.calm, play.seek?.task); store(); $('resume').focus(); } else canvas.focus();
  };

  const hud = new Hud(), coach = new Coach(); sound.onCue = (kind) => { if (kind === 'danger' || kind === 'crack') hud.warn(); };
  new ResizeObserver(() => $('hud').style.setProperty('--life', `${$('life').offsetHeight}px`)).observe($('life'));
  new ResizeObserver(() => $('hud').style.setProperty('--tools', `${$('tools').offsetHeight}px`)).observe($('tools'));
  /** The lines beside the bars, the goal of this size, and help for whoever finds no food. */
  let taught = 0; const teach = (dt: number, able: boolean) => {
    const l = play.life, size = play.free ? null : sizeOf(play.id, l.stage), moulting = l.moulting > 0, grown = l.adult || play.free, last = grown && !l.legacy && (l.goal < 1 || play.concluding) && !play.free;
    coach.update(dt, play.id, { stage: l.stage, food: l.food, growth: hud.level('growth'), moulting, stamina: hud.level('stamina'), fuel: hud.on('energy', 'show') ? { label: $('energy').firstChild!.nodeValue!, level: hud.level('fuel'), low: hud.on('energy', 'low') } : null });
    if (l.stage !== taught) { taught = l.stage; hud.forget(); if (labelled !== play.id + play.keys) label(play.id, play); }
    const goal = !size || !l.alive || l.ready || play.resting ? '' : `${Math.floor(l.food + 1e-6)} of ${l.now.food}: ${fill(size.goal, play.buttons, phone)}`; hud.html('aimline', goal);
    hud.text('growname', moulting ? 'Shedding' : play.seek ? 'Bones' : last ? 'Last chapter' : grown ? 'Full grown' : play.id === 'sprout' && l.stage === 2 ? 'Ripe piece' : 'Growth'); hud.text('growwhy', moulting ? '' : l.ready ? 'Full: ready to grow.' : coach.growth); hud.text('fuelwhy', coach.fuel); hud.text('tired', play.strain || coach.stamina);
    hud.flag('state', 'counted', !!goal && !hud.on('state', 'bad') && !hud.on('state', 'good') && /\d+ of \d+$/.test($('state').textContent!));
    const hide = coach.hide(l.wound > 0 && !sea.calm, able && !play.hushed && !hud.busy && !hud.on('state', 'good')); if (hide) hud.tip(fill(hide, play.buttons, phone), 8);
    const help = coach.stuck(dt, l.stage, l.eaten + hud.level('growth'), able && !!size && !l.ready && l.soft <= 0.15 && l.wound <= 0 && !play.resting && hud.danger < 0.3 && !hud.busy); if (help) hud.tip(fill(help, play.buttons, phone), 8);
  };
  // Saves from the first build held only the trilobite's life.
  const lives: Record<string, any> = saved.lives && typeof saved.lives === 'object' ? { ...saved.lives } : saved.life ? { olenoides: saved.life } : {};
  const sea: Sea<any> = { community, terrain, silt, rocks: growth.obstacles, near: within(period.near.edge, period.near.current), far: within(period.far.edge, period.far.current), solids: growth.solids, controls, hud, sound, journal, texture: preset.texture / 2, calm: saved.calm === true,
    clear: (b) => { const A = b.anatomy, S = b.size, p = b.position; for (let i = 0; i < 20; i++) { const r = growth.solids.brace(p, b.yaw, A.half * S, A.width * S, p.y - 0.6 * S, p.y + 1.1 * S); if (r.fits) { b.yaw = r.yaw; b.place(p.x, p.z, b.yaw); return true; } b.yaw = r.yaw; } return false; } };
  const KNOWN = [...CREATURES, ...(period.rough ? period.creatures : [])], KINDS = { ...period.kinds, ...period.sandbox }, FREE = Object.keys(period.sandbox ?? {}), made = new Map<string, Chapter<any>>(); let steps = 0;
  /** An animal of the sandbox is only open once it is fully understood. */
  const finds = new Finds(period.hunts ?? [], saved.finds), played = new Set(Object.keys(lives).filter((id) => lives[id]?.stage > 0 || lives[id]?.eaten > 0));
  /** An animal whose bones are still out there, unless it has been played before or everything is open for testing. */
  const buried = (id: string) => (trial || !chart.everything) && !fossils[id] && !played.has(id) && !finds.complete(id);
  const may = (id: string) => (Object.hasOwn(period.kinds, id) && !buried(id)) || (FREE.includes(id) && journal.of(id) === 3);
  const guide = new Guide(journal, period.creatures, period.faraway); reading = () => guide.open; if (!ready.has(era)) { ready.add(era); studio.add(period.models(preset.texture / 2), scene.environment); }
  // Saves from before there were periods hold one animal, from the Cambrian.
  const animals: Record<string, string> = saved.animals && typeof saved.animals === 'object' ? { ...saved.animals } : saved.animal ? { cambrian: saved.animal } : {};
  /** Places whose opening has been watched. */
  const seen = new Set<string>(Array.isArray(saved.seen) ? saved.seen : []);
  const store = () => { if (trial) return; for (const [id, c] of made) if (!c.free) lives[id] = c.life.save(); try { localStorage.setItem(SAVE, JSON.stringify({ lives, journal: journal.save(), fossils, finds: { ...(saved.finds as object), ...finds.save() }, calm: sea.calm, seen: [...seen], period: period.rough ? saved.period : era, animals: play.free ? animals : (animals[era] = play.id, animals) })); } catch { /* playing without saving still works */ } };
  const probe2 = new THREE.Vector3(), probe = new THREE.Vector3(), onScreen = (p: THREE.Vector3) => { probe.copy(p).project(camera); return Math.abs(probe.x) < 0.95 && Math.abs(probe.y) < 0.95 && probe.z < 1; };
  // Once everybody has moved, those that would overlap are eased apart.
  const apart = new Apart(), height = (x: number, z: number) => terrain.height(x, z), bodies = function* () { const held = new Set<unknown>(play.clasped); for (const b of community.outlines(height)) if (!held.has(b.at)) yield b; for (const b of play.outlines()) if (!held.has(b.at)) yield b; if (play.epilogue) yield* play.epilogue.bodies(); };
  const pointer = new FoodArrow(), inView = (p: { x: number; y: number; z: number }) => onScreen(probe2.set(p.x, p.y, p.z));
  const naturalist = new Naturalist(journal, community, onScreen, growth.garden);
  const measure = period.size ?? ((l: number) => `${l} cm`), describe = () => { for (const b of document.querySelectorAll<HTMLButtonElement>('#choose button')) { const id = b.dataset.id!; b.setAttribute('aria-pressed', String(id === play.id)); if (FREE.includes(id)) { b.hidden = !may(id); continue; } b.querySelector<HTMLElement>('.laid')!.hidden = !fossils[id]; const l = lives[id], n = KINDS[id].stages, at = n[l?.stage] ? l.stage : 0; const shut = buried(id), F = finds.of(id), name = F?.hunt.finder; b.classList.toggle('buried', shut); b.setAttribute('aria-disabled', String(shut)); b.querySelector('span')!.innerHTML = !shut ? period.kinds[id].blurb : fossils[F!.hunt.by] ? `Its bones lie scattered over this place. Find them as <i>${name}</i> to put it together.` : `Finish the life of <i>${name}</i> first. Then you can look for the bones of this one.`; if (shut) { b.querySelector('small')!.textContent = `${F!.have} of ${F!.all} bones found`; continue; } b.querySelector('small')!.textContent = at === n.length - 1 ? 'Fully grown' : l && (at > 0 || l.eaten > 0) ? `${n[at].name}, ${measure(n[at].length)}` : 'New life'; } $('free').hidden = !FREE.some(may); $('start').textContent = lives[play.id]?.stage > 0 || lives[play.id]?.eaten > 0 ? 'Continue' : 'Start'; };

  /** The keys and buttons, and what they do for this animal at its size. */
  let labelled = ''; const label = (id: string, c: Chapter<any>) => {
    labelled = id + c.keys; $('help').innerHTML = [`W-A-S-D ${KINDS[id].verb}`, ...c.keys.split(', '), 'C creatures', 'P pause', 'Drag look', 'Scroll zoom', 'H hide this'].map((k) => { const i = k.indexOf(' '); return `<span><b>${k.slice(0, i).replace(/-/g, ' ')}</b> ${k.slice(i + 1)}</span>`; }).join(''); $('menukeys').innerHTML = menuKeys(KINDS[id].verb, c);
    for (const [el, label] of [['swim', c.buttons.swim], ['dig', c.buttons.dig], ['moult', c.buttons.action], ['dash', c.buttons.dash]]) { $(el).textContent = label; $(el).hidden = !label; }
  };
  /** Puts one animal in the water and hides the others. Each is built the first time it is chosen. */
  const choose = (id: string) => {
    if (play) play.leave();
    let c = made.get(id); if (!c) { c = new KINDS[id].make(sea, lives[id] ?? null); c.onScreen = onScreen; c.onSave = store; c.onEnd = () => ending?.begin(c!); made.set(id, c); scene.add(c.root); view.clear(c.root); }
    else if (!c.life.alive) c.begin(); else { controls.reset(c.view.yaw); community.gather(c.view.position.x, c.view.position.z, c.roam.near, c.roam.far, c.roam.edge); }
    const own = (c as any).art; if (own instanceof Flock) own.exact.add(0); play = c; resize(); steps = c.view.steps; for (const x of made.values()) x.root.visible = x === c; document.body.classList.remove('card'); document.body.classList.toggle('free', c.free); hud.clear();
    hud.flag('energy', 'show', false); hud.flag('moult', 'show', false);
    label(id, c);
    canvas.setAttribute('aria-label', `${KNOWN.find((x) => x.id === id)!.name} in ${period.sea}`); describe();
  };
  redraw = () => { describe(); if (buried(play.id)) choose(period.first); };
  sea.hunts = period.hunts && { after: (id) => (fossils[id] ? finds.after(id) : null), begin: (h) => finds.begin(h), note: (h) => { finds.note(h); store(); }, live: (id) => { store(); choose(id); enter(); } };
  const first = may(wish) ? wish : animals[era]; choose(Object.hasOwn(KINDS, first ?? '') && may(first!) ? first : period.first); wish = '';
  if (params.has('as')) { const to = new URL(location.href); to.searchParams.delete('as'); history.replaceState(null, '', to); }
  take = (animal) => { if (!may(animal)) wish = animal; else if (animal !== play.id) choose(animal); };
  $('choose').onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (b && may(b.dataset.id!) && b.dataset.id !== play.id) choose(b.dataset.id!); };
  const ending = period.ending?.(sea, scene, water, renderer, quality, preset.texture / 2, canvas);
  if (ending) {
  ending.onFound = (r) => { fossils[r.id] = r; opened = chart.check() ?? opened; marks(); gates(); lead(); store(); };
  ending.staying = (id) => { const h = fossils[id] ? finds.after(id) : null; return h ? `Look for the bones of ${h.name}` : 'Back to the sea'; };
  ending.onBack = () => { if (guide.open) { $('closebook').focus(); return; } play.begin(); canvas.focus(); };
  ending.onOver = () => { const l = play.life; l.stage = l.eaten = l.deaths = l.scar = l.legacy = 0; play.leave(); lives[play.id] = null; made.get(play.id)?.root.removeFromParent(); made.delete(play.id); controls.enabled = false; document.body.classList.remove('playing', 'card'); choose(play.id); store(); $('start').focus(); };
  ending.knows = (id) => journal.of(id) > 0; ending.onCard = (id) => { ending.aside = true; document.body.classList.add('aside'); guide.toggle(true, id); };
  guide.hasFossil = (id) => !!fossils[id]; guide.onFossil = (id) => { if (fossils[id]) ending.show(fossils[id]); };
  }
  $('end').onclick = () => { play.endSearch(); play.onEnd(); };
  const calmly = () => { $('calm').setAttribute('aria-pressed', String(sea.calm)); $('calm').querySelector('span')!.textContent = sea.calm ? (period.id === 'zapla' ? 'On. You never dry out.' : 'On. Nothing hunts you, and you never starve.') : period.id === 'zapla' ? 'Off. Sun and salt can kill you.' : 'Off. Hunters will chase you.'; }; calmly();
  $('calm').onclick = () => { sea.calm = !sea.calm; calmly(); store(); };
  let latest = '';
  journal.onNew = (id, level) => { const c = KNOWN.find((x) => x.id === id)!; latest = id; guide.count(); const opened = level === 3 && FREE.includes(id); if (opened) describe(); sound.cue('find'); hud[opened ? 'toast' : 'found'](`<b>${LEVELS[level]}: <i>${c.name}</i></b> ${opened ? 'You can now play as it. ' : ''}${phone ? 'Tap Creatures to read more.' : 'Press C to read more.'}`); store(); };
  guide.onToggle = (open) => { controls.paused = open; if (open) latest = ''; else if (ending?.aside) { ending.aside = false; document.body.classList.remove('aside'); setTimeout(() => $('real').focus()); } };
  const fresh = () => latest || undefined; // open at whatever was just discovered
  $('book').onclick = () => guide.toggle(true, fresh());
  guide.free = FREE; guide.playing = () => play.id;
  guide.onPlay = (id) => { if (!may(id) || ending?.running) return; store(); guide.toggle(false); choose(id); if (document.body.classList.contains('playing')) enter(); };
  guide.onShow = (id) => studio.show(id);
  if (journal.met > 0 && !trial) $('fresh').hidden = false;
  let sure = false; const wipe = $('fresh'); wipe.onblur = () => { sure = false; wipe.classList.remove('sure'); wipe.textContent = 'Erase progress'; }; wipe.onclick = () => { if (!sure) { sure = true; wipe.classList.add('sure'); wipe.textContent = `${phone ? 'Tap' : 'Click'} again to erase every life`; return; } try { localStorage.removeItem(SAVE); localStorage.removeItem(BEGUN); Progress.forget(localStorage); } catch { /* nothing was stored */ } location.reload(); };

  { const home = ({ zapla: 'mud', joggins: 'forest', cairo: 'forest', garnett: 'shore', commentry: 'lake', rhynie: 'hot springs', greenland: 'lake', texas: 'pool', madagascar: 'lake', karoo: 'valley', ischigualasto: 'plain' } as Record<string, string>)[period.place]; if (home) for (const b of ['resume', 'closebook']) $(b).textContent = `Back to the ${home}`; }
  $('pause').onclick = () => pause(true); $('resume').onclick = () => pause(false);
  // Coming back to the page finds the sea as it was left, and closing it loses nothing.
  document.addEventListener('visibilitychange', () => { if (document.hidden && controls.enabled) { store(); if (!manual) pause(true); } });
  $('lamp').onclick = act.KeyL; $('sound').onclick = act.KeyM;
  // Another picture quality needs a fresh start of the page, so it asks first.
  let asked = false; const unsure = () => { asked = false; $('quality').textContent = quality === 'high' ? 'Graphics: high' : 'Graphics: light'; }; unsure();
  $('quality').onclick = () => { const next = quality === 'high' ? 'low' : 'high'; if (!asked) { asked = true; $('quality').textContent = `Reload with ${next === 'high' ? 'high' : 'light'} graphics? Your life is saved.`; return; } store(); try { localStorage.setItem('primordial.quality', next); location.reload(); } catch { location.search = `?quality=${next}`; } };

  // The zoom from the ancient Earth down to this sea. It opens a level the first time, then the first new life of each visit, and can be asked for again.
  const descent = new Descent(renderer, quality); let flown = params.has('straight') || (!!period.rough && !SOON[period.place]); if (period.rough) { $('journey').hidden = !SOON[period.place]; $('back').hidden = true; } if (period.unlit) { water.lampOn = false; $('lamp').setAttribute('aria-pressed', 'false'); }
  descent.onHeight = (km) => sound.wind(km > 60 ? 0.02 : 0.9 / (1 + km / 9));
  const shrink = new Shrink(renderer, quality, () => scene.environment); let adrift = false;
  let blooming: Flourish | null = null, bloomed = 0, bloomOver = () => { /* set while it plays */ };
  /** The globe of the title, made when it is first needed. */
  const earth = () => { if (!title) { title = new Timeline(renderer, quality, canvas); title.onChoose = (id) => travel(id); title.onFilm = show; marks(); gates(); } return title; };
  const tick = (dt: number) => {
    if (record.open) return;
    if (descent.running) { descent.update(dt); return; }
    if (shrink.running) { shrink.update(dt); return; }
    if (blooming) { bloomed += dt; const { long, age, words } = BLOOM, part = Math.min(1, bloomed / long); blooming.set(part); teller.tell(age[0] + (age[1] - age[0]) * part, words, bloomed); if (part >= 1) bloomOver(); return; }
    if (title?.showing) { title.update(dt); return; }
    if (halted) { sound.update(dt, { digging: 0, swimming: 0, threat: 0, size: 1 }); return; }
    step = dt; if (Flock.clock < 0) Flock.clock = 0; Flock.clock += dt;
    if (guide.open || ending?.inDark || ending?.inRock) { ending?.update(dt, camera); if (ending?.running) sound.update(dt, { digging: 0, swimming: 0, threat: 0, size: 1 }); return; } // reading pauses the sea
    const input = controls.read(); play.eye.copy(camera.position); camera.getWorldDirection(play.picture.way); play.picture.tall = Math.tan((camera.fov * Math.PI) / 360); play.picture.wide = play.picture.tall * camera.aspect; play.tick(dt);
    // Everything about the camera follows the size of the animal, so that a young one sees a bigger world.
    const at = play.view, scale = at.scale; Object.assign(Flock.eye, { x: camera.position.x, y: camera.position.y, z: camera.position.z }); community.update(dt, at.position, [...play.dangers, ...(ending?.danger ?? []), { ...Flock.eye, speed: 0, reach: 3 + scale * 3 }], play.roam.near, play.roam.far, play.roam.edge); if (!ending?.running) apart.update(dt, bodies(), height); if (controls.enabled && play.life.alive && play.sees && !ending?.running) naturalist.update(dt, at.position, scale, play.id); controls.scale = view.scale.value = snow.scale.value = scale; if (period.place === 'rhynie') view.keen.value = Math.max(30, 110 / scale); /* open air, and hunters a hand's breadth off have to be read at any size */ const deep = Math.max(1300, scale * 260, (isOpen(period.climate) && period.climate.air.far) || 0); if (Math.abs(camera.far - deep) > deep * 0.06) { camera.far = deep; camera.near = deep * 6.2e-5; camera.updateProjectionMatrix(); } // a giant sees as many of its own lengths as a small one
    const edge = (play.roam.edge > period.near.edge ? period.far : period.near).edge, out = Math.hypot(at.position.x, at.position.z) / edge; if (out < 1 - REACH) adrift = false; else if (!adrift && out > 1 - REACH * 0.6 && controls.enabled && !ending?.running && !play.hushed) { adrift = true; hud.tip(period.brink ?? 'The current is strong out here, and carries you back. Turn round to find more life.', 5); }
    terrain.follow(at.position.x, at.position.z); controls.update(dt, camera, at.position, at.yaw, Math.hypot(input.x, input.z) > 0.05, terrain, growth.obstacles);
    const sky = growth.weather?.(); if (sky) { if (!ending?.running) water.cloud(sky.murk, sky.dark, sky.warm, sky.overcast, sky.moon); if (sky.sun && isOpen(period.climate)) (water as unknown as Air).aim(sky.sun); if (sky.clear !== undefined) (water as unknown as Air).thin(sky.clear); snow.flow.value.y -= (sky.fall ?? 0) * dt; sound.rumble(sky.roar); silt.wind.x = sky.x; silt.wind.z = sky.z; snow.flow.value.x += sky.x * dt; snow.flow.value.z += sky.z * dt; }
    water.update(dt, at.position, camera, scale); snow.centre.value.copy(camera.position).lerp(at.position, 0.6); silt.update(dt, camera); growth.update(camera.position, at, camera);
    ending?.update(dt, camera); hud.flag('end', 'show', !!ending && !play.free && play.life.adult && play.life.alive && !ending.running);
    teach(dt, controls.enabled && play.life.alive && !ending?.running);
    // What is new stays in the lead until the player has managed it once; after a while only a place to go to comes before it. Its name on the arrow says so while the old food is nearer and in plain sight.
    // The way out of bad water, or else to food; and the way to the river. Straight ahead of the camera is 0.
    // Food comes in this order: the first meals and whatever is new at this size, then a place the animal has to go to, then the nearest thing to eat for as long as it still grows or is hungry.
    const bearing = (way: number) => -wrapAngle(way - controls.yaw - Math.PI), l = play.life, able = controls.enabled && l.alive && !ending?.running, calm = able && hud.danger < 0.3;
    const fresh = calm && !l.ready && !(l.stage === 0 && l.eaten < 2) ? play.newFood() : null, first = calm && l.stage === 0 && l.eaten < 2 ? play.forage() : null, going = able && !first && !(fresh && play.telling) ? play.errand : null, lead = going ? null : first ?? fresh, errand = lead ? null : going, eats = calm && !errand && !l.ready && (play.free || !l.adult || l.energy < 0.6), me = { x: at.position.x, y: at.position.y, z: at.position.z, length: l.length };
    const find = lead ? () => lead : errand ? () => ({ x: errand.x, y: errand.y ?? me.y, z: errand.z }) : eats ? () => play.forage() : null, away = able ? play.haven : null, goal = pointer.update(dt, me, away ? null : find, inView, height, errand ? 6 : 18);
    const old = fresh && lead === fresh && goal ? play.forage() : null, other = !!old && inView(old) && Math.hypot(old.x - me.x, old.z - me.z) < Math.hypot(fresh!.x - me.x, fresh!.z - me.z) * 0.95;
    if (away) hud.scent(bearing(away.way), away.label, true, 0, false, away.plain); else hud.scent(goal && bearing(goal.way), errand?.label ?? (other ? 'New food' : play.goal), false, goal?.lift, goal?.sheer); const to = away ?? play.aim; if (to) hud.river(bearing(to.way), to.label, !!away); else hud.river(play.river === null ? null : bearing(play.river));
    view.focus.value = Math.max(1.2, camera.position.distanceTo(at.position) - scale) + controls.gaze * 600; /* looking up at the trees, they are sharp */ if (period.id === 'cairo') view.keen.value = 11 + 600 * controls.gaze;
    if (at.steps !== steps) { sound.step((input.run ? 0.9 : 0.55) * at.weight); steps = at.steps; }
    sound.update(dt, { digging: at.digging, swimming: at.swimming, threat: hud.danger, size: scale });
  };

  await progress('Painting mud and shell', 0.78); const painted = texturesReady(); painted.catch(() => { /* `warm` waits for it */ });
  camera.position.set(3, 2, 3); tick(1 / 60);
  if (title) title.hold = true; await view.warm(painted); if (manual) sight.prepare(Infinity); view.render(); if (title) title.hold = false;
  await progress('', 1); document.body.classList.add('ready');
  // With the keyboard, Enter starts at once and Escape goes back to the globe.
  if (!phone && [document.body, canvas].includes(document.activeElement as HTMLElement)) $('start').focus({ preventScroll: true });
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && !BUSY.some((c) => document.body.classList.contains(c)) && !record.open && !guide.open && !ending?.running) $('back').click(); }, true);
  let diving = false; const dive = async () => { diving = true; sound.start(); await descent.prepare(period.place).catch(() => { /* play says so */ }); space(true); await descent.play(period.place); if (period.tiny) { const l = play.life; await shrink.prepare(period.tiny(play.id, l.stage), l.now.length / 10, PLACES[period.place].water); await shrink.play(); } title?.close(); space(false); flown = true; seen.add(period.place); store(); sound.wind(0); controls.sink = 1; diving = false; };
  const enter = () => { document.body.classList.add('playing'); controls.enabled = true; const m = play.life.eaten < 2 ? play.forage() : null, p = play.player.position; if (m) controls.turnTo(Math.atan2(m.x - p.x, m.z - p.z)); journal.learn(play.id, 1); store(); sound.start(); canvas.focus(); };
  $('start').onclick = async () => { if (diving || descent.busy) return; const l = play.life; if (from) { sound.start(); await cross(); flown = false; seen.delete(period.place); l.grace = Math.max(l.grace, 8); await dive(); document.body.classList.remove('crossing'); } else if (!flown && (!seen.has(period.place) || !(l.stage > 0 || l.eaten > 0))) { await dive(); l.grace = Math.max(l.grace, 8); } else if (title?.showing) { diving = true; await descent.wash(period.place); title.close(); space(false); diving = false; } enter(); }; // nothing bites while the camera sinks
  $('journey').onclick = async () => { if (!diving && !descent.busy) { await dive(); $('journey').focus(); } };
  /** The way here from an older place: the Earth through time, up to the asteroid and its ring, then for Ohio a sea floor that fills with life. Who comes from Iowa has the asteroid behind them. It leads into the way down. */
  let from = era === 'ordovician' || era === 'iowa' ? params.get('from') ?? '' : ''; if (!Object.hasOwn(PLACES, from) || PLACES[from].million <= PLACES[period.place].million) from = '';
  const cross = async () => {
    diving = true; $('start').textContent = 'One moment'; await breathe(); const body = document.body.classList, f = period.flourish?.(renderer, quality, () => scene.environment); await f?.prepare();
    const since = PLACES[from].million; let whole = true; if (since > RING) { space(true); whole = await earth().tour(rising(since), teller); } body.add('crossing'); space(false);
    if (whole && f) { bloomed = 0; await new Promise<void>((r) => { bloomOver = r; teller.begin(r); blooming = f; }); teller.end(); }
    await descent.prepare(period.place).catch(() => { /* the way down says so */ }); blooming = null; from = ''; const to = new URL(location.href); to.searchParams.delete('from'); history.replaceState(null, '', to); describe(); diving = false;
  };
  // What a fossil leads on to: the next period once it is open, and before that the next place of the Ordovician. While the next one is shut, it says what is left to do.
  let opened: string | null = null;
  lead = () => {
    const onward = $('onward'), gate = $('gate'), to = ending && !period.rough && after(periodOf(period.place)), way = (text: string, go: () => void) => { onward.hidden = false; onward.textContent = text; onward.onclick = go; }; onward.hidden = gate.hidden = true; if (!to) return;
    const { left, of } = chart.missing(to), won = chart.won(to), todo = [...left].sort((a, b) => Number(b.place === period.place) - Number(a.place === period.place)).slice(0, 3).map((x) => `<i>${nameOf(x.id)}</i> in ${PLACES[x.place].name}`);
    if (won) { gate.hidden = opened !== to; gate.textContent = `You have finished every life so far. The ${to} is open.`; } else { gate.hidden = false; gate.innerHTML = `${of - left.length} of ${of} lives finished on the way to the ${to}. Still to come: ${todo.join(', ')}${left.length > 3 ? ` and ${left.length - 3} more` : ''}.`; }
    if (era === 'fezouata' && !won) way('Go on to Iowa, 14 million years later', () => travel('iowa', period.place)); else if (era === 'zapla' && !won) way('Go on to Iowa, 7 million years later', () => travel('iowa', period.place)); else if (era === 'iowa' && !won) way('Go on to Ohio, 18 million years later', () => travel('ohio', period.place)); else if (chart.open(to)) way(opened === to ? `See how the ${to} begins` : `Go on to the ${to}`, () => show(to));
  }; lead();
  // Back out to the whole Earth.
  keep = store; let roamed = !!title;
  $('back').onclick = async () => { if (diving || descent.busy) return; if (title && roamed) { space(true); title.open(''); } else { title = earth(); roamed = true; space(true); await title.begin(period.place, 'look'); } $('when').focus({ preventScroll: true }); };
  if (!period.rough || SOON[period.place]) void descent.prepare(period.place).catch(() => { /* Start tries again */ });
  $('change').onclick = () => { pause(false); store(); play.leave(); controls.enabled = false; document.body.classList.remove('playing', 'card'); if (!play.life.alive) play.begin(); $('fresh').hidden = false; describe(); $('start').focus(); };

  const draw = (dt: number) => { if (record.open) { if (record.staged && !title?.hold) studio.render(dt); } else if (descent.running) descent.render(); else if (shrink.running) shrink.render(); else if (blooming) blooming.render(); else if (title?.showing) title.render(); else if (ending?.inRock && !ending.aside) ending.render(dt); else if (ending?.inDark) return; else if (guide.open) studio.render(dt); else view.render(); };
  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000), real = now - last; last = now; tick(dt); draw(dt);
    ease(real);
  };
  if (!manual) renderer.setAnimationLoop(frame);
  // The simpler shapes of far animals are made a few at a time between pictures. Until one is ready the whole shape stands in.
  if (!manual) { const more = () => { if (sight.prepare(4)) setTimeout(more, 40); }; setTimeout(more, 200); }
  (window as any).primordial = { watch, apart, bodies, get title() { return title; }, get play() { return play; }, get animal() { return (play as any).player; }, choose, ending, descent, shrink, community, growth, garden: growth.garden, guide, record, studio, journal, terrain, controls, camera, water, renderer, backend: (renderer.backend as any).isWebGPUBackend ? 'webgpu' : 'webgl2', view, step: (dt: number, n = 1) => { for (let i = 0; i < n; i++) tick(dt); }, render: () => draw(1 / 60) };
}

main().catch((e) => { console.error(e); document.body.classList.add('failed'); $('status').textContent = 'This browser could not start the 3D view. Try the latest Chrome, Edge or Safari.'; });
