import * as THREE from 'three/webgpu';
import { clamp, damp } from '../core/noise.ts';
import { Swimmer, type Fins } from '../creature/swimmer.ts';
import { MILK_NOTE } from '../data/bear-gulch.ts';
import { $ } from '../ui/hud.ts';
import type { GulchCompany, HunterId } from '../world/bear-gulch.ts';
import { Chapter, key, touch, type Sea, type Spot } from './chapter.ts';
import { Life, type Saved, type Stage } from './life.ts';
import { Breath, GULCH, SURFACE } from './rafts.ts';

export const GUESS = '<p class="proof"><b class="guess">Our guess</b></p>', named = (id: string): string => `<i>${id[0].toUpperCase()}${id.slice(1)}</i>`;
const HIGHEST = SURFACE - 12;

/** What the later lives in the bay at Bear Gulch share: a breath held in the milky water, hunters that come and give up, and the bars. */
export abstract class BayLife extends Chapter<GulchCompany> {
  readonly life: Life; readonly player: Swimmer; override readonly roam: { near: number; far: number; edge: number } = { near: 70, far: 320, edge: GULCH }; readonly breath = new Breath(); protected clock = 0; protected pressed = false; protected done: boolean; protected finish = -1; protected laid = -1; private heard = 0; readonly fins: Fins; readonly full: number;
  constructor(sea: Sea<GulchCompany>, saved: Partial<Saved> | null, stages: Stage[], fins: Fins, full: number) { super(sea); this.fins = fins; this.full = full; this.life = new Life(saved, stages); this.done = this.life.adult; this.player = new Swimmer(fins, sea.terrain, sea.solids); }
  /** How well it is hidden just now, in cm. */ abstract get safe(): number;
  /** How to get away from this hunter, for the first time it comes. */ protected abstract escape(who: HunterId): string;
  /** What is said once it has been caught. */ protected abstract caught(who: HunterId): string;
  /** What to lose hold of when it is bitten or dies. */ protected abstract letGo(): void;
  /** Used by the play test. */ get hidden(): number { return clamp(this.safe / 6); }

  /** Swims by the keys, and stays in the water. */
  protected swim(dt: number, playing: boolean, steer = true): void {
    const { player, sea } = this, p = player.position, i = sea.controls.read(), on = playing && steer; player.update(dt, on ? { x: i.x, z: i.z, up: (i.swim ? 1 : 0) - (i.dig ? 1 : 0), dash: sea.controls.dash } : { x: 0, z: 0, up: 0, dash: false }, sea.near); if (p.y > HIGHEST) { p.y = damp(p.y, HIGHEST, 14, dt); player.velocity.y = Math.min(0, player.velocity.y); }
  }
  /** Near the surface the camera stays in the water. */
  protected look(dt: number, pitch: number): void { const c = this.sea.controls, p = this.player.position; c.under = -0.5; c.tilt(pitch, dt); const most = Math.asin(clamp((SURFACE - 5 - p.y) / Math.max(8, c.distance), 0.02, 1)); if (c.pitch > most) c.pitch = damp(c.pitch, most, 7, dt); }

  protected breathe(dt: number): void {
    const { sea, player, life } = this, inside = sea.community.milk.inside(player.position) > 0, was = this.breath.left, out = this.breath.update(dt, inside), now = this.breath.left; if (!inside) return;
    if (this.once('inside')) { this.hit(); sea.hud.tip('There is no oxygen in here. You hold your breath: swim up, out of the top!', 4); } if (was > 0.5 && now <= 0.5) { sea.sound.cue('danger'); sea.hud.tip('Half your breath is gone. Up!', 2); } if (!out || life.grace > 0) { if (out) this.breath.left = 0.05; return; } this.choke('<p>The milky water sank over you, and there was no oxygen in it. The way out was up, through the top.</p>');
  }
  protected choke(html: string): void { const { life } = this; this.letGo(); life.die(); this.hit(); this.onSave(); this.after(() => { if (!life.alive) this.card('Out of breath', `${html}${MILK_NOTE}${GUESS}`, life.stage ? 'Start again from this size' : 'Start again'); }, 1.4); }
  protected refuge(): { way: number; label: string } | null { const M = this.sea.community.milk, p = this.player.position; if (M.phase !== 'sink' && M.phase !== 'settle') return null; const near = M.inside(p); if (near < (p.y < M.low ? -46 : 0) || p.y > M.top) return null; return { way: this.player.yaw, label: near > 0 ? 'Up, out of the top' : 'Up, straight through it' }; }

  protected listen(able: boolean): void {
    const { sea, player, life } = this, C = sea.community, { hud, sound, journal } = sea, p = player.position; C.tipped.length = 0;
    for (const n of C.told.splice(0)) { if (!able) continue; if (n === 'rain') { sound.cue('danger'); hud.toast('<b>Heavy rain</b> It washes mud into the bay, and a milky layer gathers at the surface.', 4.5); } if (n === 'sinks') { sound.cue('danger'); hud.tip(this.once('sinks') ? 'The milky water is sinking. Do not flee down! Hold your breath and swim up, straight through it.' : 'It sinks. Up, straight through it!', 5); } }
    for (const n of C.news.splice(0)) {
      const id = n.who, seen = !!n.at && this.onScreen(new THREE.Vector3(n.at.x, n.at.y, n.at.z)); if (n.what === 'caught' && seen) { journal.learn(id, 1); journal.learn(id, 2); } if (!able) continue;
      switch (n.what) {
        case 'seen': sound.cue('danger'); journal.learn(id, 1); hud.tip(this.once(`seen ${id}`) ? `${named(id)} has seen you. ${this.escape(id)}` : `${named(id)} is after you.`, this.told.has(`again ${id}`) ? 2.5 : 6); this.told.add(`again ${id}`); break;
        case 'lunge': sound.step(1.8, 0.5); hud.tip(`It is about to rush. ${touch ? 'Use' : 'Press'} ${key('Shift', this.buttons.dash)} and dash aside!`, 2); break;
        case 'balk': sound.cue('find'); if (this.once(`balk ${id}`)) hud.tip(`${named(id)} turns back.`, 3); break;
        case 'quit': case 'left': if (this.once(`left ${id}`)) hud.tip(`${named(id)} has given up on you, and looks for others.`, 4); journal.learn(id, 2); break;
        case 'bite': this.struck(id, n.at!); break;
      }
    }
    const t = C.threat; this.compass(Math.atan2(t.at.x - p.x, t.at.z - p.z), able && life.alive ? t.level * (this.safe > 4 ? 0.5 : 1) : 0); if (able && C.milk.inside(p) > 0 && this.breath.left < 0.5 && ++this.heard % 30 === 0) sound.step(0.9, 0.7);
  }
  protected struck(who: HunterId, from: Spot): void {
    const { life, sea, player } = this, C = sea.community, p = player.position, bite = life.bite(); if (bite === 'safe') return; this.hit(); sea.sound.cue('crack'); C.dismiss(); this.letGo(); C.spill(p, 6, 0.5); player.yaw = Math.atan2(p.x - from.x, p.z - from.z); player.speed = 80 * Math.sqrt(player.size); sea.journal.learn(who, 2);
    if (bite === 'hurt') { sea.hud.tip(`${named(who)} bit you, and you tore yourself away. A second bite before that heals would be the end.`, 6); return; } this.onSave(); this.after(() => { if (!life.alive) this.card(`Caught by ${who[0].toUpperCase()}${who.slice(1)}`, `${this.caught(who)}${GUESS}`, life.stage ? 'Start again from this size' : 'Start again'); }, 1.3);
  }
  protected ate(worth: number): void { const { life, sea } = this; life.eat(worth); sea.sound.cue('eat'); sea.journal.learn(this.id, 1); if (life.eaten > 9) sea.journal.learn(this.id, 2); this.onSave(); }

  /** The bars and the words under them. `second` is what the bar under the one for growing shows, if there is one. */
  protected bars(dt: number, playing: boolean, growth: number, second: { label: string; level: number } | null, state: string, good: boolean, bad: boolean, tip: string): void {
    const { life, player, sea: { hud, community: C } } = this, inside = C.milk.inside(player.position) > 0, label = $('energy').firstChild!, b = second ?? (inside || this.breath.left < 0.98 ? { label: 'Breath', level: this.breath.left } : null), word = b?.label ?? 'Breath'; if (label.nodeValue !== word) label.nodeValue = word;
    hud.text('stage', `${life.now.name}, ${life.length < 9.5 ? Math.round(life.length * 10) / 10 : Math.round(life.length)} cm`); hud.bar('growth', life.adult ? life.goal : growth); hud.flag('growbar', 'ready', false); hud.flag('energy', 'show', playing && life.alive && !!b); hud.flag('energy', 'low', !!b && b.level < 0.4); hud.bar('fuel', b?.level ?? 1); hud.flag('moult', 'show', playing && touch); const B = $('moult'); if (B.textContent !== this.buttons.action) B.textContent = this.buttons.action;
    const hurt = life.wound > 0; hud.text('state', hurt ? `Wounded: ${Math.ceil(life.wound * life.woundTime)} s` : inside ? 'In the milky water' : state); hud.flag('state', 'bad', hurt || inside || bad); hud.flag('state', 'good', good && !hurt && !inside && !bad); hud.bar('stamina', player.stamina); hud.flag('effort', 'show', player.stamina < 0.98); if (!playing) return; hud.tip(tip); hud.update(dt);
  }
  /** What the weather is up to, in a word or two. */ protected get weather(): string { const M = this.sea.community.milk; return M.phase === 'rain' ? 'Heavy rain' : M.phase === 'sink' ? 'Milky water is sinking' : 'In open water'; }
}
