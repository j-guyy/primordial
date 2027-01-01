import * as THREE from 'three/webgpu';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Flock } from '../src/creature/kit.ts';
import type { Model } from '../src/ui/studio.ts';
import { texturesReady } from '../src/world/textures.ts';

/** A contact sheet of the animals for checking their design: each row is one animal, seen from several sides or over one beat. For development only: see models.cjs. */
const q = new URLSearchParams(location.search), W = Number(q.get('w') ?? 420), H = Number(q.get('h') ?? 300), canvas = document.querySelector('canvas')!;
const load: Record<string, () => Promise<{ models(t: number): Record<string, () => Model> }>> = {
  cambrian: async () => (await import('../src/periods/cambrian.ts')).cambrian, chengjiang: async () => (await import('../src/periods/chengjiang.ts')).chengjiang,
  orsten: async () => (await import('../src/periods/orsten.ts')).orsten, ordovician: async () => (await import('../src/periods/ordovician.ts')).ordovician,
  fezouata: async () => ({ models: (await import('../src/periods/fezouata-models.ts')).fezouataModels }),
  qujing: async () => ({ models: (await import('../src/periods/qujing-models.ts')).qujingModels }),
  // With `speed` (lengths a second) an animal of this place walks, or with `swim=1` swims; `youth`, `soft`, `feed`, `reach`, `turn` and `husk` change it further.
  bertie: async () => { const m = await import('../src/periods/bertie-models.ts'), n = (k: string) => Number(q.get(k) ?? 0); return { models: () => (['speed', 'swim', 'youth', 'soft', 'husk', 'feed', 'reach'].some((k) => q.has(k)) ? new Proxy(m.bertieModels(), { get: (_, id) => () => m.travelling(id as any, { speed: n('speed'), swim: q.has('swim') ? 1 : 0, youth: n('youth'), soft: n('soft'), feed: n('feed'), turn: n('turn'), husk: q.has('husk'), reach: n('reach') }) }) : m.bertieModels()) }; },
  // `stem=0.3` has an animal climb an upright stem of that half width (in lengths), `down=1` head first, `round` round it. `mid`, `size` and `long` frame the picture. The acts (`reach`, `grip`, `tuck` and so on) are 0 to 1.
  rhynie: async () => { const m = await import('../src/periods/rhynie-models.ts'), n = (k: string, or = 0) => Number(q.get(k) ?? or), acts = ['feed', 'reach', 'crouch', 'tuck', 'jump', 'grip', 'groom', 'swim', 'search', 'tumble'].filter((k) => q.has(k)), moving = ['speed', 'stem', 'turn', 'youth', 'soft', 'long'].some((k) => q.has(k)) || acts.length > 0; return { models: () => (moving ? new Proxy(m.rhynieModels(), { get: (_, id) => () => m.travelling(id as any, { speed: n('speed'), turn: n('turn'), youth: n('youth'), soft: n('soft'), stem: n('stem'), down: q.has('down'), round: n('round'), long: n('long', 5), mid: n('mid'), size: n('size', 4.4), acts: Object.fromEntries(acts.map((k) => [k, n(k)])) }) }) : m.rhynieModels()) }; },
  iowa: async () => { const m = await import('../src/periods/iowa-models.ts'), n = (k: string) => Number(q.get(k) ?? 0), moving = ['speed', 'swim', 'reach', 'grip', 'feed', 'turn', 'soft', 'dead'].some((k) => q.has(k)); return { models: (t) => m.iowaModels(t, moving ? { speed: n('speed'), swim: n('swim'), reach: n('reach'), grip: n('grip'), feed: n('feed'), turn: n('turn'), soft: n('soft'), dead: q.has('dead') } : undefined) }; },
  // `land=1` puts an animal of these rivers on a bank, and `wet` (0 to 2) says how dry its skin is.
  greenland: async () => { const m = await import('../src/periods/greenland-models.ts'), n = (k: string) => Number(q.get(k) ?? 0), told = ['speed', 'land', 'turn', 'climb', 'jaw', 'prop', 'wet'].some((k) => q.has(k)); return { models: (t) => m.greenlandModels(t, told ? { speed: n('speed'), land: n('land'), turn: n('turn'), climb: n('climb'), jaw: n('jaw'), prop: n('prop'), wet: q.has('wet') ? n('wet') : undefined } : undefined) }; },
  // On its feet with `land=1`; `speed`, `turn`, `jaw`, `nod`, `look`, `crouch`, `dig`, `down` and `wet` say what it does.
  texas: async () => { const m = await import('../src/periods/texas-models.ts'), n = (k: string) => Number(q.get(k) ?? 0), told = ['speed', 'land', 'turn', 'climb', 'jaw', 'nod', 'look', 'crouch', 'dig', 'down', 'wet'].some((k) => q.has(k)); return { models: (t) => m.texasModels(t, told ? { speed: n('speed'), land: n('land'), turn: n('turn'), climb: n('climb'), jaw: n('jaw'), nod: n('nod'), look: n('look'), crouch: n('crouch'), dig: n('dig'), down: n('down'), wet: q.has('wet') ? n('wet') : undefined } : undefined) }; },
  // `pose=air`, `stem` or `ground` for the glider, with `speed`, `flare`, `bank`, `facing`, `pitch`, `jaw`, `nod` and `look`.
  madagascar: async () => { const m = await import('../src/periods/madagascar-models.ts'), o: Record<string, any> = {}; for (const k of ['speed', 'flare', 'bank', 'facing', 'pitch', 'jaw', 'nod', 'look', 'crouch', 'turn']) if (q.has(k)) o[k] = Number(q.get(k)); if (q.has('pose')) o.pose = q.get('pose'); return { models: (t) => m.madagascarModels(t, o) }; },
  karoo: async () => { const m = await import('../src/periods/karoo-models.ts'), o: Record<string, number> = {}; for (const k of ['speed', 'turn', 'jaw', 'nod', 'look', 'crouch', 'dig', 'down']) if (q.has(k)) o[k] = Number(q.get(k)); return { models: (t) => m.karooModels(t, o) }; },
  ischigualasto: async () => { const m = await import('../src/periods/ischigualasto-models.ts'), o: Record<string, number> = {}; for (const k of ['speed', 'turn', 'jaw', 'nod', 'look', 'crouch', 'shake', 'down', 'grab']) if (q.has(k)) o[k] = Number(q.get(k)); return { models: (t) => m.ischigualastoModels(t, o) }; },
  // `grasp`, `perch`, `pitch`, `bank`, `beat`, `flap`, `bend`, `arch`, `look` and `nod` hold an insect in one pose.
  commentry: async () => { const m = await import('../src/periods/commentry-models.ts'), o: Record<string, number> = {}; for (const k of ['grasp', 'perch', 'pitch', 'bank', 'beat', 'flap', 'bend', 'arch', 'look', 'nod']) if (q.has(k)) o[k] = Number(q.get(k)); return { models: (t) => m.commentryModels(t, o) }; },
  // `open` (0 to 1) holds the jaws at one place.
  gogo: async () => { const m = await import('../src/periods/gogo-models.ts'); return { models: (t) => m.gogoModels(t, q.has('open') ? Number(q.get('open')) : undefined) }; },
  southchina: async () => { const m = await import('../src/periods/south-china-models.ts'); return { models: (t) => ({ ...m.southChinaModels(t, q.has('open') ? Number(q.get('open')) : undefined), ...m.southChinaGrowth() }) }; },
  beargulch: async () => { const m = await import('../src/periods/bear-gulch-models.ts'); const g = await import('../src/world/bear-gulch-growth.ts'); return { models: (t) => { const own = m.gulchModels(t, q.has('open') ? Number(q.get('open')) : undefined); return { ...own, ...(q.has('cut') ? { falcatus: own.falcatusmale } : {}), arborispongia: g.spongeModel, weed: g.weedModel, spinyshells: g.settlersModel, starfish: g.starfishModel }; } }; },
  cleveland: async () => { const m = await import('../src/periods/cleveland-models.ts'), g = await import('../src/world/cleveland-growth.ts'); return { models: (t) => ({ ...m.shaleModels(t, q.has('open') ? Number(q.get('open')) : undefined), driftwood: g.logModel }) }; },
  zapla: async () => ({ models: (await import('../src/periods/zapla-models.ts')).zaplaModels }),
  joggins: async () => { const m = await import('../src/periods/joggins-models.ts'), n = (k: string) => Number(q.get(k) ?? 0); return { models: (t) => m.jogginsModels(t, q.has('speed') || q.has('jaw') ? { speed: n('speed'), jaw: n('jaw') } : undefined) }; },
  cairo: async () => { const m = await import('../src/periods/cairo-models.ts'); return { models: (t) => m.cairoModels(t, q.has('open') ? Number(q.get('open')) : undefined) }; },
  garnett: async () => { const m = await import('../src/periods/garnett-models.ts'), n = (k: string) => Number(q.get(k) ?? 0); return { models: (t) => m.garnettModels(t, q.has('speed') || q.has('jaw') ? { speed: n('speed'), jaw: n('jaw') } : undefined) }; },
  nilpena: async () => ({ models: (await import('../src/periods/nilpena-models.ts')).nilpenaModels }),
  dudley: async () => ({ models: (await import('../src/periods/dudley-models.ts')).dudleyModels }),
  herefordshire: async () => ({ models: (await import('../src/periods/herefordshire-models.ts')).herefordshireModels }),
};
const SIDES: [number, number, number][] = [[0.75, 0.35, 1], [Math.PI / 2, 0.06, 1], [0.12, 0.16, 0.8], [0.02, 1.45, 1], [2.5, 0.4, 1]];
/** Long shells that stand on end are laid at a slant on their cards, by this many radians. */
const TILT: Record<string, number> = { treptoceras: 1.15, endocerid: 1.15 };
/** For the cards of the Fossil Record: the animal alone, without the empty space round it, as a small picture. Empty if the animal runs over the edge. */
function trimmed(from: ImageData, tilt: number): string {
  const box = ({ width: w, height: h, data }: ImageData) => { let [l, t, r, b] = [w, h, 0, 0]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 12) { l = Math.min(l, x); r = Math.max(r, x + 1); t = Math.min(t, y); b = Math.max(b, y + 1); } return [l, t, r, b]; };
  let [l, t, r, b] = box(from); if (l === 0 || t === 0 || r === from.width || b === from.height) return '';
  const whole = new OffscreenCanvas(from.width, from.height), g = whole.getContext('2d')!; g.putImageData(from, 0, 0);
  if (tilt) { const still = whole.transferToImageBitmap(); g.translate(from.width / 2, from.height / 2); g.rotate(tilt); g.drawImage(still, -from.width / 2, -from.height / 2); [l, t, r, b] = box(g.getImageData(0, 0, from.width, from.height)); }
  const k = Math.min(1, 320 / (r - l), 220 / (b - t)), small = document.createElement('canvas'); small.width = Math.round((r - l) * k); small.height = Math.round((b - t) * k);
  const c = small.getContext('2d')!; c.imageSmoothingQuality = 'high'; c.drawImage(whole, l, t, r - l, b - t, 0, 0, small.width, small.height); return small.toDataURL('image/webp', 0.82);
}
(async () => {
  const all = (await load[q.get('period') ?? 'cambrian']()).models(512), ids = q.get('ids')?.split(',') ?? Object.keys(all), beat = Number(q.get('beat') ?? 0), from = Number(q.get('at') ?? 0.6);
  const views = beat ? Array.from({ length: 6 }, (_, i) => i) : q.has('cut') ? [0] : SIDES, one = SIDES[Number(q.get('side') ?? 0)], cut = q.has('cut'), zoom = Number(q.get('zoom') ?? 1), ahead = Number(q.get('ahead') ?? 0);
  canvas.width = W * views.length; canvas.height = H * ids.length;
  const r = new THREE.WebGPURenderer({ antialias: true, forceWebGL: true }); r.setPixelRatio(1); r.setSize(W, H, true); await r.init(); r.shadowMap.enabled = true; r.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(); if (cut) r.setClearColor(0, 0); else scene.background = new THREE.Color(0x1d2f33); const sheet = canvas.getContext('2d')!; scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.25;
  const key = new THREE.DirectionalLight(0xffe6c8, 3.2), rim = new THREE.DirectionalLight(0x8fd8e6, 2.2); key.position.set(9, 14, 8); rim.position.set(-10, 7, -11); key.castShadow = true; key.shadow.mapSize.setScalar(1024); key.shadow.normalBias = 0.04; const c = key.shadow.camera; c.left = c.bottom = -13; c.right = c.top = 13; c.far = 50; scene.add(key, rim);
  Flock.eye.x = 1e6;  const cam = new THREE.PerspectiveCamera(28, W / H, 0.1, 200), sizes: Record<string, number> = {};
  for (const [row, id] of ids.entries()) {
    const m = all[id](); scene.add(m.group); await texturesReady();
    const go = (t: number) => { for (let n = Math.round(t * 60); n > 0; n--) { m.walker?.update(1 / 60, { x: 0, z: 0, run: false, swim: q.has('swim'), dig: false }, () => {}); m.live?.(1 / 60); } };
    go(from); let count = 0; m.group.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g) count += (g.index?.count ?? g.attributes.position.count) / 3 * ((o as THREE.InstancedMesh).count ?? 1); }); sizes[id] = Math.round(count);
    for (let i = 0, back = 1; i < views.length; i++) {
      if (beat && i) go(beat / views.length); const [yaw, pitch, far] = beat ? one : SIDES[i], d = m.size * 1.55 * far * zoom * back / Math.tan(14 * Math.PI / 180) * 0.55, mid = m.mid ?? 0.5;
      cam.position.set(Math.sin(yaw) * Math.cos(pitch) * d, mid + Math.sin(pitch) * d, Math.cos(yaw) * Math.cos(pitch) * d + ahead); cam.lookAt(0, mid, ahead);
      if (!i) r.render(scene, cam); /* else it still wears the shadow of the animal before */ r.render(scene, cam); sheet.drawImage(r.domElement, i * W, row * H, W, H);
      if (cut) { const card = trimmed(sheet.getImageData(0, row * H, W, H), TILT[id] ?? 0); if (!card && back < 6) { back *= 1.3; sheet.clearRect(0, row * H, W, H); i--; } else ((window as any).cards ??= {})[id] = card; }
    }
    scene.remove(m.group);
  }
  document.title = 'ready ' + JSON.stringify(sizes);
})().catch((e) => { document.title = 'failed ' + (e.stack ?? e); });
