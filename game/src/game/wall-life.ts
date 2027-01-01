import * as THREE from 'three/webgpu';
import { clamp, lerp, smooth } from '../core/noise.ts';
import type { Flock } from '../creature/kit.ts';
import { gogoFlock } from '../creature/gogo.ts';
import { Swimmer, type Fins } from '../creature/swimmer.ts';
import type { Body } from '../world/apart.ts';
import { swimmer } from '../world/bodies.ts';
import type { News, WallCompany } from '../world/gogo.ts';
import { Chapter, key, type Sea, type Spot } from './chapter.ts';
import { Life, type Saved, type Stage } from './life.ts';
import { Breath, ledge, WALL } from './tide.ts';

export const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>';
export const named = (id: string): string => `<i>${id[0].toUpperCase()}${id.slice(1)}</i>`;
/** What is said of each hunter when it has caught the player. */
const CAUGHT: Record<string, string> = {
  onychodus: '<p>It shot out of its hole, and the tusks at the tip of its jaw did the rest.</p><p>That it lay in wait in holes of the reef is an idea of scientists, not a certainty.</p>',
  mcnamaraspis: '<p>It was faster than you in open water.</p><p>We found no record of a meal inside <i>Mcnamaraspis</i>. That it hunted fish like you is our guess.</p>',
  kimberleyichthys: '<p>A stout fang in front and blunt blades behind: of eight armoured fish whose jaws were tested, this one had the longest, suited to breaking into armour.</p><p>That it hunted fish like you is our guess.</p>',
  eastmanosteus: '<p>Its jaws closed like a pair of shears. It is one of the largest hunters known from this reef, about a metre and a half long.</p><p>We found no record of a meal inside one. That it hunted fish like you is our guess.</p>',
};

/** What every life on the wall at Gogo shares: a breath held in the poison, hunters that come and give up, and a body that sinks into the mud in the end. */
export abstract class WallLife extends Chapter<WallCompany> {
  readonly life: Life; readonly player: Swimmer; override readonly roam = { near: 60, far: 300, edge: WALL }; readonly breath = new Breath(); protected art: Flock; protected clock = 0; protected pressed = false; protected done: boolean; protected finish = -1; protected laid = -1; private rest = { x: 0, y: 0, z: 0, yaw: 0, tx: 0, tz: 0 }; private heard = 0; readonly fins: Fins; readonly full: number;
  constructor(sea: Sea<WallCompany>, saved: Partial<Saved> | null, id: string, stages: Stage[], fins: Fins, full: number) {
    super(sea); this.fins = fins; this.full = full; this.life = new Life(saved, stages); this.done = this.life.adult; this.player = new Swimmer(fins, sea.terrain, sea.solids); this.art = gogoFlock(id, 1, 2); this.art.room = 0.3; this.art.exact.add(0); this.root.add(this.art.mesh);
  }
  get view() { const p = this.player; return { position: p.position, yaw: p.yaw, scale: Math.pow(this.life.length / 9, 0.8), steps: 0, weight: 0, digging: 0, swimming: clamp(p.speed / 50) }; }
  *outlines(): Generator<Body> { if (this.life.alive) yield swimmer(this.player, { player: true }); }
  /** How fast it swims, as a share of its easy pace. */
  protected get work(): number { const q = this.player; return clamp(q.speed / (this.fins.cruise * Math.sqrt(q.size)), 0, 1.5); }
  protected at(ahead: number, drop = 0): Spot { const q = this.player, L = this.life.length, c = Math.cos(q.pitch); return { x: q.position.x + Math.sin(q.yaw) * L * ahead * c, y: q.position.y + Math.sin(q.pitch) * L * ahead - L * drop, z: q.position.z + Math.cos(q.yaw) * L * ahead * c }; }
  /** Who is after it at this size. */ abstract get foes(): string[];
  /** What to lose hold of when it is bitten or dies. */ protected abstract letGo(): void;

  /** Dead, and sinking down the wall into the mud of the basin. Returns how limp it is, or null if nothing is to be drawn. */
  protected sink(share: number): { limp: number; step: number } | null {
    const { player: q, life, sea } = this, L = life.length, p = q.position, o = this.rest; if (share < 0) { if (this.laid >= 0) { this.laid = -1; this.begin(); } return null; }
    if (this.laid < 0) { this.finish = -1; sea.community.watcher = null; Object.assign(o, { x: p.x, y: p.y, z: p.z, yaw: q.yaw, tx: p.x + L + 12, tz: ledge(p.x + L + 12, -330) + 30 }); } const step = clamp(share - Math.max(0, this.laid), 0, 0.05) * 10; this.laid = share;
    const k = smooth(0.3, 0.95, share), limp = smooth(0.18, 0.45, share), x = lerp(o.x, o.tx, k), z = lerp(o.z, o.tz, k), ground = sea.terrain.height(x, z) + L * 0.1, rise = o.y + L * smooth(0, 0.22, share); p.set(x, Math.max(ground, lerp(rise, ground, smooth(0.4, 0.95, share))), z); q.yaw = o.yaw + 1.2 * k; q.pitch = 0.5 * smooth(0, 0.1, share) * (1 - limp) - 0.25 * Math.sin(k * Math.PI); q.phase += step * 9 * (1 - limp); return { limp, step };
  }
  protected breathe(dt: number, share = 1): void {
    const { sea, player, life } = this, T = sea.community.tide, inside = T.under(player.position) > 0, was = this.breath.left, out = this.breath.update(dt * (inside ? share : 1), inside, player.dashing), now = this.breath.left; if (!inside) return;
    if (this.once('poison')) sea.hud.tip('Poisoned water. Hold your breath and swim up. The bar shows how long it lasts.', 5); if (was > 0.5 && now <= 0.5) { sea.sound.cue('danger'); sea.hud.tip('Half your breath is gone. Swim up out of the poison.', 3); } if (was > 0.25 && now <= 0.25) { this.hit(); sea.sound.cue('danger'); sea.hud.tip('Up, now!', 2.5); }
    if (!out || life.grace > 0) { if (out) this.breath.left = 0.05; return; } this.letGo(); life.die(); this.hit(); this.onSave(); this.after(() => { if (!life.alive) this.card('Out of breath', `<p>The water down there holds no oxygen, and sulphur that poisons whatever breathes it.</p><p>Traces of bacteria that live on such sulphur were found in rock from this basin. What killed the fish that lie there is not known.</p>${GUESS}`, life.stage ? 'Start again from this size' : 'Start again'); }, 1.4);
  }
  /** Up the wall, for as long as the poison has it or is about to. */
  protected refuge(): { way: number; label: string } | null { const T = this.sea.community.tide, p = this.player.position, u = T.under(p); if (u < (T.phase === 'rise' ? -9 : 0)) return null; const z = ledge(p.x, Math.min(-20, T.level + 40)); return { way: z < p.z ? Math.PI : 0, label: u > 0 ? 'Up to clean water' : 'Higher ground' }; }
  /** What the tide and the hunters are up to. `escape` is the advice for getting away. */
  protected listen(able: boolean, escape: string, calm: boolean): void {
    const { sea, player, life } = this, C = sea.community, { hud, sound, journal } = sea, p = player.position, T = C.tide, foe = this.foes[0] ?? 'mcnamaraspis';
    for (const n of C.told.splice(0)) { if (!able) continue; if (n === 'warn') { sound.cue('danger'); if (this.once('warn')) hud.toast('<b>The poison stirs</b> It is about to climb the reef.', 4); } this.tide(n); }
    for (const n of C.news.splice(0)) {
      const seen = !!n.at && this.onScreen(new THREE.Vector3(n.at.x, n.at.y, n.at.z)), hole = !!n.at && C.lurkers.some((l) => l.den === n.at), who = hole ? 'onychodus' : C.hunters.find((h) => h.mind === n.at)?.local.id ?? foe, WHO = named(who);
      if (n.what === 'caught' && seen) { journal.learn(who, 1); journal.learn(who, 2); } if (!able) continue;
      switch (n.what) {
        case 'seen': sound.cue('danger'); journal.learn(who, 1); hud.tip(this.once(`seen${who}`) ? `${WHO} is after you. ${escape}` : `${WHO} is after you.`, this.told.has(`again${who}`) ? 2.5 : 6); this.told.add(`again${who}`); break;
        case 'lunge': sound.step(1.8, 0.5); if (this.once('lunge')) hud.tip(`It is about to rush. Dash aside with ${key('Shift', this.buttons.dash)}.`, 2.5); break;
        case 'balk': sound.cue('find'); if (this.once('balk')) hud.tip('It will not go into the poison. Mind your breath.', 4); break;
        case 'quit': case 'left': if (this.once('left')) hud.tip(`${named(foe)} has given up on you, and looks for others.`, 4); journal.learn(foe, 2); break;
        case 'gape': sound.cue('danger'); journal.learn('onychodus', 1); hud.tip(this.once('gape') ? 'Jaws open in that hole. Get out of the way!' : 'Jaws!', 2); break;
        case 'dodge': journal.learn('onychodus', 2); break;
        case 'bite': this.struck(who, n.at!); break;
        default: this.hear(n);
      }
    }
    const t = C.threat; this.compass(Math.atan2(t.at.x - p.x, t.at.z - p.z), able && life.alive ? t.level * (calm ? 0.5 : 1) : 0); if (able && T.under(p) > 0) { this.heard += 1; if (this.heard % 40 === 0 && this.breath.left < 0.5) sound.step(0.9, 0.7); }
  }
  protected tide(_told: string | null): void { /* only where it has something to say */ }
  protected hear(_news: News): void { /* only where it has something to say */ }
  protected struck(who: string, from: Spot): void {
    const { life, sea, player } = this, C = sea.community, p = player.position, a = Math.atan2(p.x - from.x, p.z - from.z), bite = life.bite(); if (bite === 'safe') return; this.hit(); sea.sound.cue('crack'); C.dismiss(); this.letGo(); C.spill(p, 6, 0.5); player.yaw = a; player.speed = 70 * Math.sqrt(player.size); sea.journal.learn(who, 2);
    if (bite === 'hurt') { sea.hud.tip(`${named(who)} bit you, and you tore free. A second bite before that heals would be the end.`, 6); return; } this.onSave();
    this.after(() => { if (!life.alive) this.card(`Caught by ${who[0].toUpperCase()}${who.slice(1)}`, `${CAUGHT[who]}${GUESS}`, life.stage ? 'Start again from this size' : 'Start again'); }, 1.3);
  }
}
