import { clamp, damp, smooth } from '../core/noise.ts';
import type { Stage } from './life.ts';
import type { Hunting } from './stalker.ts';
import { mode } from './mode.ts';

/** The rules of the muddy delta at Chengjiang, free of graphics. Lengths are cm. The river lies towards -x and deeper water towards +x. */
export const HAIKOUICHTHYS_STAGES: Stage[] = [{ name: 'Very young', length: 1, food: 7 }, { name: 'Young', length: 1.5, food: 11 }, { name: 'Nearly grown', length: 2, food: 13 }, { name: 'Adult', length: 2.5, food: 0 }];
export const FUXIANHUIA_STAGES: Stage[] = [{ name: 'Very young', length: 2, food: 7 }, { name: 'Young', length: 3.5, food: 12 }, { name: 'Nearly grown', length: 5.5, food: 14 }, { name: 'Adult', length: 8, food: 0 }];
export const AMPLECTOBELUA_STAGES: Stage[] = [{ name: 'Young hunter', length: 10, food: 6 }, { name: 'Growing', length: 22, food: 9 }, { name: 'Nearly grown', length: 45, food: 13 }, { name: 'Adult', length: 90, food: 0 }];

/** How far from the river: 0 in the bright, muddy half and 1 in the calm, dim one. */
export const dimness = (x: number): number => smooth(-110, 150, x);
/** How little oxygen there is, 0 to 1: only far out, and only close to the mud. */
export const staleness = (x: number, above: number): number => smooth(300, 560, x) * smooth(26, 6, above);

export interface Prowler extends Hunting { least: number; most: number }
/** Who hunts whom, by the length of the prey. All of it is our guess. */
export const PROWLERS: Record<string, Prowler> = {
  isoxys: { length: 3.2, sight: 17, pace: 5, leap: 48, grasp: 0.8, stare: 1.5, high: [3, 11], tries: 2, least: 0, most: 2.8 },
  amplectobelua: { length: 62, sight: 74, pace: 15, leap: 112, grasp: 4, stare: 2.4, high: [18, 44], tries: 1, least: 1.8, most: 30 },
};
export const prowls = (id: string, length: number): boolean => { const h = PROWLERS[id]; return length >= h.least && length <= h.most; };

/** The soft animals that each hunter goes after when it is not after the player. Also our guess. */
export const MENU: Record<string, string[]> = { isoxys: ['kunmingella', 'haikouichthys'], amplectobelua: ['yunnanozoon', 'haikouichthys', 'isoxys', 'leanchoilia'] };

/** Omnidens: out of sight under the mud until something swims over it. It heaves itself up, gapes, snaps shut, and then sinks back. */
export class Ambush {
  /** How far it has come out of the mud, how wide its mouth is open, and seconds until it can snap again. */ up = 0; gape = 0; rest = 0; /** Seconds that it stays up. */ stay = 0; /** Set by whoever watches the prey: something is close, something is right over the mouth, or something is held in it. */ near = false; over = false; grip = false;
  static GAPE = 1.5;
  /** True at the moment its mouth snaps shut. */
  update(dt: number): boolean {
    this.rest = Math.max(0, this.rest - dt); this.stay = Math.max(0, this.stay - dt); const strike = this.over && this.rest <= 0, was = this.up;
    const goal = this.grip || strike || this.stay > 0 ? 1 : this.near && this.rest <= 0 ? 0.3 : 0; this.up = goal > was ? Math.min(goal, was + dt * (goal === 1 ? 0.95 : 0.4)) : Math.max(goal, was - dt * 0.24);
    if (this.grip) { this.gape = damp(this.gape, 0.35, 8, dt); return false; } this.gape = clamp(this.gape + (strike ? dt / Ambush.GAPE : -dt * (this.stay > 0 ? 6 : 1.4)));
    if (this.gape < 1) return false; this.rest = 11; this.stay = 1.8; return true;
  }
}

export type Wave = 'calm' | 'ceiling' | 'rain' | 'clearing';
export const CEILING = 10, RAIN = 13, CLEARING = 9;
/** How much of the river's water gets this far, 0 to 1, and how much of it does no harm. */
const reach = (x: number): number => 1 - smooth(-60, 210, x); export const BEARABLE = 0.1;
/** A flood of the river. First fresh brown water spreads out overhead, then its mud rains down, and then the water clears. */
export class Flood {
  phase: Wave = 'calm'; clock = 0; wait: number; passed = 0; /** 0 to 1: the brown ceiling, the falling mud, how fresh the water near the river is, and how loud it is. */ cover = 0; murk = 0; fresh = 0; roar = 0; onPhase: (p: Wave) => void = () => {}; private rand: () => number;
  constructor(rand: () => number = Math.random) { this.rand = rand; this.wait = 75; }
  private to(p: Wave): void { this.phase = p; this.clock = 0; if (p === 'calm') { this.wait = 85 + this.rand() * 45; this.passed++; } this.onPhase(p); }
  start(): void { if (this.phase === 'calm') this.to('ceiling'); }
  end(): void { this.phase = 'calm'; this.clock = 0; this.wait = Math.max(this.wait, 55); this.cover = this.murk = this.fresh = this.roar = 0; }
  update(dt: number, running: boolean): void {
    if (running) this.clock += dt;
    if (this.phase === 'calm') { if (running && (this.wait -= dt) <= 0) this.to('ceiling'); } else if (this.clock > { ceiling: CEILING, rain: RAIN, clearing: CLEARING }[this.phase]) this.to(this.phase === 'ceiling' ? 'rain' : this.phase === 'rain' ? 'clearing' : 'calm');
    const p = this.phase, ease = (a: number, b: number, k: number) => damp(a, b, k, dt);
    this.cover = ease(this.cover, p === 'ceiling' ? smooth(0, CEILING * 0.8, this.clock) : p === 'rain' ? 1 : 0, p === 'clearing' ? 0.45 : 1.6); this.murk = ease(this.murk, p === 'rain' ? 1 : 0, p === 'rain' ? 0.5 : 0.35); this.fresh = ease(this.fresh, p === 'rain' ? 1 : 0, 0.7); this.roar = ease(this.roar, p === 'ceiling' ? 0.3 : p === 'rain' ? 0.6 : 0, 1);
  }
  /** How fresh the water is at a place. Fresh water floats, so it is weaker close to the mud, and it hardly reaches the dim half. */
  at(x: number, above: number): number { return this.fresh * reach(x) * (0.3 + 0.7 * smooth(1, 14, above)); }
  /** Whether the water at this distance from the river harms at some height, now or later in this flood. */
  risky(x: number): boolean { return (this.phase === 'ceiling' || this.phase === 'rain' ? 1 : this.fresh) * reach(x) > BEARABLE; }
}

/** Seconds that a body can stand fully fresh water and water without oxygen, and how fast it recovers. */
export const STANDS = { fresh: 11, stale: 34 }, RECOVER = 7;
export class Breath {
  level = 1; falling = false;
  /** `spared` is the share of the harm that is kept off, by being dug in. True at the moment it runs out. */
  update(dt: number, fresh: number, stale: number, spared = 0): boolean { const loss = (fresh / STANDS.fresh + stale / STANDS.stale) * (1 - spared) * mode.air, was = this.level; this.falling = loss > BEARABLE / STANDS.fresh; this.level = clamp(this.level + (this.falling ? -loss : 1 / RECOVER) * dt); return was > 0 && this.level <= 0; }
}

/** Mud that has been swept clean, in squares. A flood lays down new mud, and then there is food everywhere again. */
export class Swept {
  private done = new Set<number>(); static CELL = 1.6;
  private key(x: number, z: number): number { return Math.round(x / Swept.CELL + 4096) * 8192 + Math.round(z / Swept.CELL + 4096); }
  /** Cleans what is within `r` of a point, and returns how many squares were still fresh. */
  sweep(x: number, z: number, r: number): number { let n = 0; const C = Swept.CELL, k = Math.ceil(r / C); for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) { if (Math.hypot(i, j) * C > r) continue; const q = this.key(x + i * C, z + j * C); if (!this.done.has(q)) { this.done.add(q); n++; } } return n; }
  has(x: number, z: number): boolean { return this.done.has(this.key(x, z)); }
  clear(): void { this.done.clear(); }
}

export const YOUNG = 4, HATCHLING = 1.4, HALF_GROWN = 4;
export interface Child { length: number; food: number; state: 'here' | 'raised' | 'lost' }
/** Four young that follow a grown Fuxianhuia. That it looked after them is our guess. */
export class Brood {
  readonly young: Child[] = Array.from({ length: YOUNG }, () => ({ length: HATCHLING, food: 0, state: 'here' as const }));
  static MEALS = 13;
  get here(): Child[] { return this.young.filter((y) => y.state === 'here'); }
  get raised(): number { return this.young.filter((y) => y.state === 'raised').length; }
  /** How far those still with it have got, 0 to 1. */
  get fed(): number { const all = this.young.filter((y) => y.state !== 'lost'); return all.length ? all.reduce((a, y) => a + y.food, 0) / (all.length * Brood.MEALS) : 0; }
  get over(): boolean { return this.here.length === 0; }
  /** Feeds one of them. True when it is half grown and goes its own way. */
  feed(y: Child, amount: number): boolean { if (y.state !== 'here') return false; y.food = Math.min(Brood.MEALS, y.food + amount); if (y.food < Brood.MEALS) return false; y.state = 'raised'; return true; }
  lose(y: Child): void { if (y.state === 'here') y.state = 'lost'; }
  update(dt: number): void { for (const y of this.young) y.length = damp(y.length, HATCHLING + (HALF_GROWN - HATCHLING) * clamp(y.food / Brood.MEALS), 0.8, dt); }
}

/** How many prey of this length one catch of a hunter takes from a swarm: the bigger it is, the more. */
export const handful = (hunter: number, prey: number): number => clamp(Math.round(hunter / Math.max(prey, 1) / 5), 1, 6);
/** The share of a meal that so many prey make. */
export const filling = (hunter: number, prey: number, count: number): number => clamp((prey * count) / (hunter * 0.17), 0.25, 1);

export const AGE = 518;
/** What happens to the mud and the rock, each with the point in the count, 0 to 1, where it is told. */
export const EPOCHS: [number, string][] = [
  [0, 'The flood has carried you down the slope, into the still, dim water. Its mud closes over you.'],
  [0.2, 'There is hardly any oxygen here, so nothing digs you up. A mineral called pyrite grows where your body was.'],
  [0.42, 'More mud piles on top. It is pressed and hardens into mudstone.'],
  [0.64, 'The sea is long gone, and the rock lies in the hills of Yunnan. Water seeps in, and the pyrite turns to rust.'],
  [0.82, '1984. Hou Xianguang finds soft-bodied animals on the hill of Maotianshan, in rock like yours.'],
];
export const epoch = (part: number): string => EPOCHS.filter(([at]) => at <= part).pop()![1];
export const dateText = (part: number): string => (part >= 0.96 ? 'Today' : part >= 0.82 ? '1984' : `${Math.max(1, Math.round(AGE * (1 - smooth(0, 0.84, part))))} million years ago`);
