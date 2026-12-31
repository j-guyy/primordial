import { key, type Sea } from './chapter.ts';
import { DeltaLife } from './delta-life.ts';
import { AMPLECTOBELUA_STAGES, dimness, filling, handful } from './delta.ts';
import { Life, type Saved } from './life.ts';
import { inGrasp } from './raptor.ts';
import type { Fins, Steer } from '../creature/swimmer.ts';
import type { Limit } from '../creature/walker.ts';
import { CREATURES } from '../data/creatures.ts';
import type { DeltaCompany } from '../world/chengjiang.ts';
import type { Dweller } from '../world/dwellers.ts';
import { clamp, damp, lerp } from '../core/noise.ts';

const FULL = 90, FINS: Fins = { cruise: 44, dash: 128, turn: 2.5, climb: 26, keel: 11, ceiling: 86, dashTime: 2.1, rest: 6, bulk: { front: 45, back: 45, wide: 17, tall: 6 } };
const SOFT = new Set(['yunnanozoon', 'haikouichthys', 'isoxys', 'leanchoilia']), HARD = new Set(['eoredlichia', 'fuxianhuia', 'vetulicola']);
/** From this size on it can pick up a Fuxianhuia, whose skin was thin. A trilobite stays too hard for it at any size. Both are our guess. */
const CRAWLERS = 2;

/** The size from which it can hold a Vetulicola by the tail. */
const TAILS = 1;

const nameOf = (id: string): string => CREATURES.find((c) => c.id === id)!.name;

/** One life as Amplectobelua: from 10 to 90 cm, pinching prey and carrying it off, until the bright shallows are too small for it. */
export class AmplectobeluaLife extends DeltaLife {
  readonly id = 'amplectobelua'; readonly buttons = { swim: 'Rise', dig: 'Dive', action: 'Pinch', dash: 'Dash' }; readonly keys = 'Shift dash, F pinch, Space rise, E dive'; readonly life: Life; protected override readonly moults = true; protected override readonly frail = false;
  readonly held: Dweller[] = []; private snap = 0; private cool = 0; private was = false; private struck = false; private eatTime = 0; private catchId = ''; private worth = 1; override readonly roam = { near: 20, far: 160, edge: 2150 };
  constructor(sea: Sea<DeltaCompany>, saved: Partial<Saved> | null) {
    super(sea, 'amplectobelua', FULL, { ...FINS }, 1.8); this.life = new Life(saved, AMPLECTOBELUA_STAGES); this.done = this.life.adult; this.hide = 'It is far bigger than you. Dash aside when it comes.'; this.warning = 'The river is in flood, and its brown, fresh water is spreading overhead. Stay under it, and follow the blue arrow to deeper water.'; this.raining = 'Now the mud comes down. The flood pushes you out to deeper water. Go with it, along the blue arrow: near the river you tire faster.'; this.after_ = 'The flood is over. The swarms are coming back to feed.'; this.begin(true);
  }
  protected override get start(): number { return 7 + this.life.length * 0.22; }
  private get big(): boolean { return this.life.stage >= 2; }
  /** The shoal of its last chapter stays so far from the shallows that there is room to swim all the way round it. */ protected override readonly west = 150;
  protected override get shore(): Limit { return this.sea.far; }
  protected override far(): void { const s = this.view.scale; this.roam.far = 118 + 34 * s; this.roam.near = 16 + this.life.length * 0.7; this.home.x = this.big ? 420 : -90; }
  /** What the arrow points to: soft swimmers, and never one that is already under its belly, or it would circle round that for ever. */
  override forage() { return this.lead((t) => this.suits(t) && SOFT.has(t.id) && !(this.big && t.x < -30)); }
  protected override freshest() { return (this.life.stage === TAILS ? this.lead((t) => t.id === 'vetulicola' && this.suits(t)) : null) ?? this.forage(); }
  private lead(fits: (t: Dweller) => boolean): { x: number; y: number; z: number } | null {
    // One that is still calm comes first: a frightened one keeps ahead of it for a long time.
    const p = this.player.position, far = (t: Dweller) => Math.hypot(t.x - p.x, (t.y - p.y) * 3, t.z - p.z) * (t.fear > 0 ? 2 : 1) * (t === this.aimed ? 0.7 : 1); let a: Dweller | null = null, d = Infinity;
    for (const t of this.sea.community.small.list) if (fits(t) && !this.under(t)) { const l = far(t); if (l < d) { d = l; a = t; } } this.aimed = a;
    if (!a) return null; this.goal = nameOf(a.id); return { x: a.x, y: a.y, z: a.z };
  }
  /** The one the arrow stays with, so that it does not jump about inside a swarm. */ private aimed: Dweller | null = null;
  /** Whether it is so close to the body that the claws, far out in front, cannot get at it. */
  private under(t: Dweller): boolean { const p = this.player.position, y = this.player.yaw, L = this.life.length, x = t.x - p.x, z = t.z - p.z; return Math.hypot(x, z) < L * 1.1 && x * Math.sin(y) + z * Math.cos(y) < L * 0.34; }
  protected settle(): void { this.release(); this.snap = this.cool = 0; }
  protected override present(id: string): boolean { return id === 'amplectobelua'; }
  protected override lost(): void { this.release(); }
  private release(): void { for (const t of this.held) { t.held = false; t.fear = 2; } this.held.length = 0; }

  protected steer(dt: number, playing: boolean): Steer {
    const { life, player, sea } = this, c = sea.controls, i = c.read(), p = player.position, able = playing && life.alive, action = able && c.holding('KeyF', 'moult');
    if (playing) { if (sea.calm) life.energy = 1; else { if (life.hunger(dt * 0.72)) this.starved(); life.energy = Math.max(0, life.energy - (sea.community.flood.at(p.x, 20) * dt) / 160); } }
    const shed = life.ready && action && !this.held.length; if (life.moult(dt, shed)) { this.was = true; life.soft = 0.75; sea.sound.cue('crack'); this.bigger('Moulted', ' Your new claws are soft, and cannot hold anything yet.'); if (life.stage === 2) this.after(() => sea.hud.tip('You have outgrown the shallows by the river. From now on you live out in the deeper, dimmer water.', 8), 5); }
    if (action && !this.was && !life.ready && life.soft >= 0.4 && this.once('soft' + life.stage)) sea.hud.tip('Your new claws are still too soft to hold anything. Wait a few seconds until they have hardened.', 4);
    this.cool -= dt; this.shown -= dt; if (action && !this.was && !this.seized && !life.ready && this.cool <= 0 && !this.held.length && life.soft < 0.4) { this.snap = 0.5; this.cool = 0.95; this.struck = false; } this.was = action;
    // The bright half is too shallow for a grown one: the slope turns it back.
    if (this.big && p.x < -40) { p.x += (-40 - p.x) * 0.9 * dt + 6 * dt; if (p.x < -70 && this.once('shoals')) sea.hud.tip('The water near the river is too shallow for an animal of your size. Follow the blue arrow back to deeper water.', 6); }
    // A flood presses it down under the brown water and out to the deeper half: it can swim against that, but hardly gets anywhere.
    const F = sea.community.flood; player.fins.ceiling = lerp(FINS.ceiling, 12 + life.length * 0.34, F.cover); p.x += FINS.cruise * Math.sqrt(player.size) * 0.75 * Math.max(F.murk, F.cover * 0.35) * (1 - dimness(p.x - 40)) * dt;
    player.pace = (1 - 0.3 * life.soft) * (this.held.length ? 0.72 : 1); let up = (i.swim ? 1 : 0) - (i.dig ? 1 : 0); const t = this.nearest(); if (up === 0 && player.dashing && t) up = clamp((t.y + life.length * 0.05 - p.y) / (3 + life.length * 0.08), -1, 1);
    return shed ? { x: 0, z: 0, up: 0, dash: false } : { x: i.x, z: i.z, up, dash: c.dash };
  }
  private suits(t: Dweller): boolean { return (SOFT.has(t.id) || (t.id === 'vetulicola' && this.life.stage >= TAILS) || (t.id === 'fuxianhuia' && this.life.stage >= CRAWLERS)) && t.gone <= 0 && !t.held; }
  /** Whether the only thing in front of its claws is an animal that it cannot eat. */
  private armoured(): boolean { const p = this.player.position, y = this.player.yaw, L = this.life.length; let d = 12 + L * 1.1, hard = false; for (const t of this.sea.community.small.list) { if (t.gone > 0 || t.held || !(HARD.has(t.id) || SOFT.has(t.id)) || Math.abs(t.y - p.y) > 6 + L * 0.35) continue; const x = t.x - p.x, z = t.z - p.z, l = Math.hypot(x, z); if (l < d && (x * Math.sin(y) + z * Math.cos(y)) / l > 0.75) { d = l; hard = !this.suits(t) && t.id !== 'vetulicola'; } } return hard; }
  /** Whether it has a Vetulicola by the tail, and not by its stiff front. */
  private behind(t: Dweller): boolean { return t.id !== 'vetulicola' || Math.cos(t.yaw - this.player.yaw) > 0.25; }
  /** The closest thing ahead that is worth a dash. */
  nearest(): Dweller | null { const p = this.player.position, y = this.player.yaw; let best: Dweller | null = null, d = 46 + this.life.length * 1.4; for (const t of this.sea.community.small.list) { if (!this.suits(t) || (this.big && t.x < -30)) continue; const x = t.x - p.x, z = t.z - p.z, l = Math.hypot(x, z); if (l < d && (x * Math.sin(y) + z * Math.cos(y)) / l > 0.5) { d = l; best = t; } } return best; }

  protected live(dt: number, playing: boolean): void {
    const { life, player, sea } = this, C = sea.community, p = player.position, s = Math.sin(player.yaw), c = Math.cos(player.yaw), L = life.length;
    if (this.snap > 0 && life.alive) { this.snap -= dt; if (this.snap < 0.4 && !this.struck) { this.struck = this.pinch(); if (!this.struck && this.snap < 0.12) { this.struck = true; this.miss(); } } if (this.struck && !this.held.length && this.snap < 0.12) C.small.scare(p, L); }
    this.act = damp(this.act, this.snap > 0 || this.held.length ? 1 : player.dashing ? -0.35 : 0, this.snap > 0 ? 24 : 8, dt); this.state = this.held.length ? 'Holding your catch' : this.shown > 0 ? this.why : this.armoured() ? 'Too hard to eat' : life.energy < 0.3 ? 'Starving' : ''; if (!this.held.length || !playing) return;
    this.eatTime -= dt; const k = clamp(this.eatTime / 0.6, 0.05, 1); this.held.forEach((t, i) => C.small.hold(t, { x: p.x + s * L * 0.74 + c * (i - (this.held.length - 1) / 2) * t.length * 0.4, y: p.y - L * 0.085 + Math.sin(i * 2) * t.length * 0.2, z: p.z + c * L * 0.74 - s * (i - (this.held.length - 1) / 2) * t.length * 0.4 }, k, player.yaw + 1.4 + i * 0.5));
    if (this.eatTime > 0) return; for (const t of this.held) C.small.take(t); this.held.length = 0; sea.journal.learn(this.catchId, 1); sea.journal.learn(this.catchId, 2); this.part += this.worth; life.energy = Math.min(1, life.energy + 0.34 * this.worth); let meal = false; while (this.part >= 0.999) { this.part = Math.max(0, this.part - 1); this.fed(); meal = true; }
    if (!meal && this.once('swarm')) sea.hud.tip('That was only part of a meal for an animal of your size. Dash into the thick of a swarm, and take several at once.', 6); if (life.ready) { sea.sound.cue('find'); sea.hud.tip(this.ripe(), 7); }
  }
  private pinch(): boolean {
    const { life, sea, player } = this, C = sea.community, p = player.position, b = { x: p.x, y: p.y, z: p.z, yaw: player.yaw, length: life.length, floor: 0 } as any, ease = 1.12; let first: Dweller | null = null;
    for (const t of C.small.list) if (this.suits(t) && this.behind(t) && inGrasp(b, t.x, t.y, t.z, ease)) { first = t; break; }
    if (first) { const most = handful(life.length, first.length), near = C.small.list.filter((t) => t.id === first!.id && this.suits(t) && this.behind(t) && inGrasp(b, t.x, t.y, t.z, ease * 1.7)).slice(0, most); if (!near.includes(first)) near[0] = first; for (const t of near) { t.held = true; this.held.push(t); } this.catchId = first.id; this.worth = first.id === 'vetulicola' && life.stage === TAILS ? 2 : filling(life.length, first.length, near.length); if (life.stage === TAILS ? first.id === 'vetulicola' : near.length > 1) this.lesson.used(); this.eatTime = 1 + 0.12 * near.length; sea.sound.cue('eat'); sea.journal.learn(first.id, 1); return true; }
    for (const t of C.small.list) if (HARD.has(t.id) && !(t.id === 'fuxianhuia' && this.suits(t)) && t.gone <= 0 && inGrasp(b, t.x, t.y, t.z, ease * 1.2)) { sea.sound.step(1.6, 0.7); this.cool = 1.2; sea.journal.learn(t.id, 1); sea.hud.tip(t.id === 'vetulicola' && life.stage >= TAILS ? 'Its front is a stiff box, and your claws slip off. Come from behind and take it by the tail.' : `<i>${CREATURES.find((c) => c.id === t.id)!.name}</i> is too hard: your claws slip off its shell. That does not hurt you, but it is no food. Look for soft swimmers.`, 5); return true; } return false;
  }
  /** What went wrong with the last pinch, and for how long it still says so. */ private why = ''; private shown = 0;
  /** Its claws closed on nothing: says why, if something was close enough to have been meant. */
  private miss(): void {
    const { life, player, sea } = this, p = player.position, y = player.yaw, L = life.length, s = Math.sin(y), c = Math.cos(y); let best: Dweller | null = null, d = L * 1.5 + 10; for (const t of sea.community.small.list) { if (!this.suits(t)) continue; const l = Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z); if (l < d) { d = l; best = t; } } if (!best) return;
    const x = best.x - p.x, z = best.z - p.z, on = x * s + z * c, up = best.y - p.y + L * 0.05, tall = L * 0.16 + 1.4, [short, long] = on < L * 0.34 ? ['It is beside you', 'It is too close: your claws reach out far in front of you. Swim on, then turn and come back at it.'] : on > L * 0.86 + 1.2 ? ['Too early', 'Too early. Let it come right between your claws before you pinch.'] : up > tall ? ['It is above you', `It was above your claws. ${key('Space', 'Rise')} brings you up to it.`] : up < -tall ? ['It is below you', `It was below your claws. ${key('E', 'Dive')} brings you down to it.`] : !this.behind(best) ? ['Take it from behind', 'Its front is a stiff box, and your claws slip off. Come from behind and take it by the tail.'] : ['Just missed', 'Just past it. Steer until it is straight ahead, then pinch.'];
    this.why = short; this.shown = 1.6; const n = (this.missed.get(short) ?? 0) + 1; this.missed.set(short, n); if (n <= 2) sea.hud.tip(long, 3);
  }
  private missed = new Map<string, number>();
  private starved(): void { this.release(); this.onSave(); this.over('You starved', '<p>A big swimmer has to eat often. Every dash that misses costs more than it brings in.</p><p>How long <i>Amplectobelua</i> could really go without food is not known.</p><p class="proof"><b class="guess">Our guess</b></p>'); }
  protected override gauge() { return { label: 'Energy', level: this.life.energy, show: !this.sea.calm }; }
  protected override effort(): number { return this.player.dashing ? 1.1 : 0.4 + clamp(this.player.speed / (FINS.cruise * Math.sqrt(this.player.size))) * 0.4; }
  protected adult(): void {
    this.grown(`<p>You are ${this.life.now.length} cm long without your claws and streamers. Hardly anything in this sea is bigger.</p><p>That length is worked out from single claws, as no whole animal of this size has been found.</p>${this.proof({ text: '432 fossils were measured to learn how it grew, from about 10 to about 90 cm.', evidence: 'inferred', source: ['Wu and others, 2023', 'https://doi.org/10.1093/nsr/nwad284'] })}`, 'Keep hunting');
  }
  /** It can bear the fresh water, but tires in it, and the shallows are too small for it once it is big. */
  protected override wayOut(): { way: number; label: string } | null { const x = this.player.position.x; return this.sea.community.flood.risky(x) || (this.big && x < -40) ? { way: -this.river, label: 'Deeper water' } : null; }
  protected override rescue(): string { return this.advice(this.sea.hud.danger); }
  protected advice(threat: number): string {
    const l = this.life; if (threat > 0.3 || this.held.length) return ''; if (l.ready) return this.ripe(); const t = this.nearest(); if (l.eaten < 2) return t ? `<i>${CREATURES.find((c) => c.id === t.id)!.name}</i> ahead. Dash with ${key('Shift', 'Dash')}, then pinch with ${key('F', 'Pinch')} when it is right before your claws.` : 'Look for swarms of soft swimmers, and leave hard shells alone.'; if (l.energy < 0.3) return 'You are starving. Find a swarm.'; return '';
  }
}
