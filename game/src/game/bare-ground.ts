import { clamp, damp, lerp, wrapAngle } from '../core/noise.ts';
import { mode } from './mode.ts';
import type { SailWalker } from './sail-walker.ts';
import type { Beast } from './tide-runner.ts';
import { baked, brow, EBB, height, keepOut, out, type Flat } from './tide-wood.ts';

/**
 * The last chapter of Ianthasaurus, free of graphics. For weeks no tide has reached the flat, and the sun has baked it hard. It crosses this bare ground, where nothing stands but itself, to others of its kind.
 * Hunters wait on both sides. Whoever is far off must see its edge, and whoever comes close must see its side. At the end it answers another sail with its own. All of it is our guess; that sails were for showing
 * is what the study of their bones speaks for.
 */
export type BarePhase = 'cross' | 'meet' | 'over';
export type BareWord = 'noticed' | 'comes' | 'close' | 'passed' | 'half' | 'meet' | 'done';
export const START = 1080, GOAL = -1080, /** How far out from the wood it starts and ends. */ LANE = 330, /** How far a hunter sees a raised side. */ SEES = 640;
/** Left and right in turn, so near that whoever passes one with its edge has its side to the next. */ const POSTS: [number, number][] = [[90, 620], [640, 180], [80, -250], [650, -660]];
const seg = (a: number, b: number, x: number, z: number): number => Math.hypot(a - x, b - z), face = (a: Flat, b: Flat): number => Math.atan2(b.x - a.x, b.z - a.z);
/** What one hunter is at. */ interface Guard { h: Beast; post: Flat; doing: 'watch' | 'come' | 'size' | 'bite' | 'off'; /** How sure it is that there is something, 0 to 1. */ heed: number; t: number; nerve: number; lost: number; turn: number; /** Seconds until it bites somebody it runs beside. */ fast: number; /** It has changed sides. */ over: boolean }

export class BareGround {
  phase: BarePhase = 'cross'; t = 0; readonly news: BareWord[] = []; guards: Guard[] = []; /** How far the answer to the other sail has come. */ answer = 0; /** Fewer hunters see, for the calm shore. */ pace = 1; private half = false;
  /** Where the others stand. */ get goal(): Flat { return { x: brow(GOAL) + LANE - 60, z: GOAL }; }
  get progress(): number { return this.phase === 'cross' ? 0 : this.answer; } way(R: SailWalker): number { return clamp((START - R.me.z) / (START - GOAL)); }
  end(): void { baked.k = 0; }
  begin(R: SailWalker): void {
    baked.k = 0.93; Object.assign(this, { phase: 'cross', t: 0, answer: 0, half: false }); this.news.length = 0; R.level = EBB - 8; const m = R.me, x = brow(START) + LANE; Object.assign(m, { x, z: START, yaw: Math.PI, speed: 0, afloat: false, sunk: 0, stuck: false }); m.y = height(m.x, m.z);
    this.guards = R.beasts.slice(0, 4).map((h, i) => { const [u, z] = POSTS[h.kind === 'ophiacodon' ? 3 : i], post = { x: brow(z) + u, z }; Object.assign(h, { ...post, prey: null, who: null, mood: 'roam', sunk: 0, speed: 0, off: 0, yaw: face(post, m) + 1, goal: post, head: 0 }); return { h, post, doing: 'watch', heed: 0, t: i * 1.3, nerve: 0, lost: 0, turn: i * 1.7, fast: 0, over: false }; });
    R.life.grace = Math.min(R.life.grace, 2); R.settle(); R.sails.forEach((k, i) => { const g = this.goal; Object.assign(k, { x: g.x - 30 + i * 95, z: g.z - 70 - i * 40, speed: 0, gone: 0, rest: 1e4, yaw: i ? 2.2 : 1.5 }); k.goal = { x: k.x, z: k.z }; }); for (const k of R.kin) { k.x = brow(k.z) - 260; k.goal = { x: k.x, z: k.z }; }
  }
  /** Who it has to mind most: the closest of those that come, or else whoever is nearest to noticing it. */
  private first(R?: SailWalker): Guard | null { const m = R?.me ?? this.at; let best: Guard | null = null, d = -1; for (const g of this.guards) { let q = g.doing === 'come' || g.doing === 'size' || g.doing === 'bite' ? 3 - seg(g.h.x, g.h.z, m.x, m.z) / 900 : g.doing === 'watch' ? g.heed + 0.35 * clamp(1 - seg(g.h.x, g.h.z, m.x, m.z) / SEES) : -1; if (q > 0.02 && g === this.pick) q += 0.3; if (q > d && q > 0.02) { d = q; best = g; } } return (this.pick = best); }
  /** Whom it minds now. It doesn't change its mind for every little thing. */ private pick: Guard | null = null; private at: Flat = { x: 0, z: 0 };
  get watcher(): Beast | null { return this.first()?.h ?? null; } /** How near somebody is to noticing it. */ get heed(): number { return this.guards.reduce((a, g) => Math.max(a, g.doing === 'watch' ? g.heed : 0), 0); }
  get danger(): { level: number; who: Beast | null } { const g = this.first(); return !g || g.doing === 'watch' || g.doing === 'off' ? { level: 0, who: null } : { level: g.doing === 'come' ? 0.55 : g.doing === 'size' ? 0.85 : 1, who: g.h }; }
  /** Somebody is near enough to be shown a side. */ near(R: SailWalker): Guard | null { const m = R.me; return this.guards.find((g) => (g.doing === 'size' || g.doing === 'come') && seg(g.h.x, g.h.z, m.x, m.z) < 235) ?? null; }
  aim(R: SailWalker): (Flat & { label: string }) | null { if (this.phase === 'over') return null; if (this.phase === 'meet') { const k = R.sails[0]; return { x: k.x, z: k.z, label: 'Another of your kind' }; } const m = R.me, g = this.goal, z = Math.max(g.z, m.z - 420); return { x: z > g.z + 50 ? lerp(m.x, brow(z) + LANE + 90, 0.5) : g.x, z, label: 'Others of your kind' }; }
  update(dt: number, R: SailWalker): void {
    const m = R.me; this.at = m; R.level = EBB - 8; if (this.phase === 'over' || !R.life.alive) return; this.t += dt;
    if (this.phase === 'cross') { if (!this.half && this.way(R) > 0.5) { this.half = true; this.news.push('half'); } const g = this.goal; if (seg(m.x, m.z, g.x, g.z) < 110) { this.phase = 'meet'; this.news.push('meet'); for (const o of this.guards) { o.doing = 'off'; o.t = 1e4; o.h.prey = null; o.h.mood = 'roam'; } } }
    else { const k = R.sails[0]; k.yaw = wrapAngle(k.yaw + clamp(wrapAngle(face(k, m) + Math.PI / 2 - k.yaw), -1.5 * dt, 1.5 * dt)); if (R.showingTo(k) && seg(k.x, k.z, m.x, m.z) < 260) this.answer += dt / 2; else this.answer = Math.max(0, this.answer - dt * 0.3); if (this.answer >= 1) { this.phase = 'over'; this.news.push('done'); } }
  }
  /** What one hunter does. True while the usual rules are not needed. */
  hunter(h: Beast, dt: number, able: boolean, R: SailWalker): boolean {
    const g = this.guards.find((q) => q.h === h); if (!g) return true; const m = R.me, L = R.L, S = h.length, big = h.kind === 'ophiacodon', d = seg(h.x, h.z, m.x, m.z), to = face(h, m), side = R.side(h), busy = this.guards.filter((q) => q.doing === 'come' || q.doing === 'size' || q.doing === 'bite').length; h.sunk = 0; h.off = 0; g.t -= dt; h.jaw = damp(h.jaw, g.doing === 'size' ? 0.4 : 0, 8, dt);
    // Somebody who walks or runs on is run down from the side. Whoever stands still is aimed at first.
    if (g.doing === 'bite' && g.fast > 0) { h.jaw = 1; h.speed = damp(h.speed, m.speed + clamp((d - S * 0.44) * 3.5, -90, 170), 12, dt); R.drive(h, { x: m.x + Math.sin(m.yaw) * m.speed * 0.15, z: m.z + Math.cos(m.yaw) * m.speed * 0.15 }, dt, S * 0.07, 6); g.fast -= dt; const at = seg(h.x + Math.sin(h.yaw) * S * 0.42, h.z + Math.cos(h.yaw) * S * 0.42, m.x, m.z) < S * 0.24 + L * 0.2; if (g.fast <= 0 || (at && g.fast < 0.2)) { g.fast = 0; R.news.push('strikes'); if (at && m.speed > 0.8 * L) { h.prey = 'me'; R.bitten(h); h.prey = null; this.limp(R); this.off(g, R, 4); } else { g.doing = 'size'; g.nerve = 0; R.news.push('dodged'); } } return true; }
    if (g.doing === 'bite') { if (h.prey === 'me' && (h.mood === 'aim' || h.mood === 'strike')) return false; h.prey = null; if (h.mood === 'rest' && h.timer > 0) { h.speed = damp(h.speed, 0, 9, dt); return true; } h.mood = 'roam'; if (R.life.grace > 2.2) { this.limp(R); this.off(g, R, 4); } else { g.doing = 'size'; g.nerve = 0; } }
    h.mood = 'roam'; h.prey = null; const walk = (p: Flat, v: number, near: number, turn = 3) => { const q = seg(h.x, h.z, p.x, p.z); h.speed = damp(h.speed, q < near ? 0 : v, 4, dt); R.drive(h, p, dt, S * 0.07, turn); return q < near; };
    if (!able || this.phase !== 'cross') { if (g.doing !== 'watch') this.off(g, R, 6); g.heed = 0; walk(g.doing === 'off' ? h.goal : g.post, 70, 30); return true; }
    if (g.doing === 'off') { if (walk(h.goal, 130, 40) && g.t < 0) { g.doing = 'watch'; g.heed = 0; } if (g.t < -7) { g.doing = 'watch'; g.heed = 0; } return true; }
    if (g.doing === 'watch') {
      // It stands at its place and looks slowly round. What is thin and still is a stem; what is broad, or runs, is food.
      const home = walk(g.post, g.over ? 95 : 62, 26, 1.6); g.turn += dt; if (home) { const look = face(h, { x: h.x + (out(h.x, h.z) < LANE ? 1 : -1) * 100, z: h.z }) + 1.15 * Math.sin(g.turn * 0.62 + g.post.z), aim = g.heed > 0.3 ? to : look; h.yaw = wrapAngle(h.yaw + clamp(wrapAngle(aim - h.yaw), -1.3 * dt, 1.3 * dt)); } h.head = damp(h.head ?? 0, g.heed > 0.2 ? -0.7 : 0, 5, dt);
      const sees = Math.abs(wrapAngle(to - h.yaw)) < 1.25 && d < SEES * mode.sight, v = m.speed / L, run = v > 2.7 ? 1 : 0, broad = Math.max(run, clamp((side - 0.3) / 0.6) * (v > 0.3 || R.flare > 0 ? 1 : 0.45)), was = g.heed; g.heed = clamp(g.heed + (sees && R.life.grace <= 0 ? (broad > 0 ? broad * (0.45 + 1.3 * (1 - d / SEES)) * (run ? 1.7 : 1) * this.pace : v < 0.3 ? -0.8 : -0.35) : -0.3) * dt); if (was < 0.3 && g.heed >= 0.3) this.news.push('noticed');
      // Now and then one walks over to the other side, and so comes close to whoever stands between. From near, an edge is an animal.
      if (!g.over && busy < 1 && R.life.grace <= 0 && d < 430 && Math.abs(h.z - m.z) < 330) { g.over = true; const u = out(g.post.x, g.post.z) < LANE ? 660 : 70, z = clamp(2 * m.z - h.z, -1000, 1000); g.post = { x: brow(z) + u, z }; } if (d < 150 && busy < 2 && R.life.grace <= 0) { g.doing = 'size'; g.nerve = 0; this.news.push('close'); return true; }
      if (g.heed >= 1 && busy < 2) { g.doing = 'come'; g.lost = 0; g.nerve = 0; this.news.push('comes'); } return true;
    }
    // On its way, it still loses somebody who turns into a line before it is near.
    if (g.doing === 'come') { h.head = damp(h.head ?? 0, 0, 5, dt); const gone = R.hidden && d > 210; g.lost = gone ? g.lost + dt : Math.max(0, g.lost - dt); walk(m, gone ? 60 : m.speed > 2.7 * L ? R.pace.run + 50 : 190, 1); if (g.lost > 1.5) { g.doing = 'watch'; g.heed = 0.1; this.off(g, R, 5); R.news.push('lost'); return true; } if (d < SIZE_UP) { g.doing = 'size'; this.news.push('close'); } return true; }
    // Close by it slows down, and looks at what stands there. A wall of sail wears it down. An edge, or a back that runs, does not.
    const wall = R.flare > 0 && side > 0.7, away = m.speed > 1.6 * L; g.nerve = clamp(g.nerve + (wall ? dt / ((big ? 1.9 : 1.25) * mode.warn) : -dt * 0.4)); h.head = damp(h.head ?? 0, wall ? -1 : -0.3, 6, dt); walk(m, away ? Math.max(260, m.speed + 60) : wall ? 30 : 165, 1, 4); if (g.nerve >= 1) { this.news.push('passed'); R.news.push('cowed'); this.off(g, R, 15); return true; } if (d > 420) { g.doing = 'come'; g.lost = 0; return true; }
    if (seg(h.x + Math.sin(h.yaw) * S * 0.42, h.z + Math.cos(h.yaw) * S * 0.42, m.x, m.z) < S * 0.24 + L * 0.2) { g.doing = 'bite'; if (m.speed > 0.8 * L) { g.fast = 0.6 * mode.warn; R.news.push('aims'); return true; } h.prey = 'me'; h.mood = 'aim'; h.timer = 0.6 * mode.warn; h.mark = { x: m.x, z: m.z }; R.news.push('aims'); return false; } return true;
  }
  /** Out here a bite doesn't buy much peace: the others have seen it. */ private limp(R: SailWalker): void { R.life.grace = Math.min(R.life.grace, 2.2); R.sore = Math.max(R.sore, 1.6); }
  /** It goes off, out of the way, and comes back to its place after a while. */
  private off(g: Guard, R: SailWalker, time: number): void { const m = R.me, a = face(m, g.h), p = { x: g.h.x + Math.sin(a) * 330, z: g.h.z + Math.cos(a) * 330 }; p.z = clamp(p.z, -1250, 1250); p.x = clamp(p.x, brow(p.z) + 20, brow(p.z) + 1050); keepOut(p, 9, false); g.doing = 'off'; g.heed = 0; g.nerve = 0; g.t = time * mode.peace; g.h.goal = p; g.h.prey = null; g.h.mood = 'roam'; }
}
const SIZE_UP = 215;
