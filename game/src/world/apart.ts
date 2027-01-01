import { clamp, wrapAngle } from '../core/noise.ts';

/**
 * Keeps animals out of each other. Every animal moves itself, in its own class, and knows about sponges and rocks but not about the
 * others. So after all of them have moved, this looks at the whole sea at once and eases apart any two that overlap. It only ever moves
 * them, and never adds speed, so nobody bounces: they come to rest against each other, or slide past. No graphics here.
 */
export interface Place { x: number; y?: number; z: number }
export interface Body {
  /** What is moved, and what tells one animal from another. Without a `y` it is only ever moved sideways. */ at: Place;
  /** Its middle, and which way it points. Up is a pitch of 90 degrees. */ x: number; y: number; z: number; yaw: number; pitch: number;
  /** Its shape in units: from the middle to the nose and to the tail, half its width and half its height. */ front: number; back: number; wide: number; tall: number;
  /** Walks on the ground. */ floor?: boolean; /** Cannot be moved. */ rooted?: boolean; /** So flat that anything much bigger just walks over it. */ flat?: boolean;
  /** Played by a person: nothing shoves it while it stands still. */ player?: boolean; /** So small among giants that they would throw it about: others stop it, but never carry it along. */ firm?: boolean; /** Works out for itself what happens when the player touches it. */ own?: boolean;
  /** Turns it a little, to the right if positive, so that it curves round others. */ turn?: (by: number) => void;
  /** The part of its speed that goes into another animal is lost. */ velocity?: { x: number; z: number };
  /** Those it may touch, such as a hunter its prey; true for everybody. */ touches?: Place[] | true;
}
interface Mover extends Body { /** How far it reaches to look for others, and where that begins on the x axis. */ room: number; from: number; r: number; h: number; ax: number; ay: number; az: number; nose: number; tail: number; long: number; mass: number; mx: number; my: number; mz: number; still: boolean; reach: number; veer: number; /** How fast it was being turned until now, and how fast it can be: one that hardly moves does not spin on the spot. */ was: number; most: number; dx: number; dy: number; dz: number; held: boolean; /** How deep it was in somebody at worst. */ worst: number; /** Which way it was pushed. */ hx: number; hz: number; /** How far its ends swung round. */ swung: number; /** How far a firm one has already been moved back in this frame. */ gave: number }
interface Pair { a: Mover; b: Mover; R: number; k: number; left: number }
/** How two bodies meet: how far they are inside each other, and which way `a` has to go. */
interface Meet { deep: number; x: number; y: number; z: number }

/** The feelers and leg tips at the very edge of a body may brush. */ const SNUG = 0.85;
const STEP = 3, TURN = 2.4, AHEAD = 0.9;

/** What `between` found last. It is asked thousands of times a second, so it makes nothing new. */
let vx = 0, vy = 0, vz = 0;
/** The closest points of two lines, as the way from the one on b to the one on a, in `vx`, `vy` and `vz`. Heights are stretched by `k`, which makes flat bodies round. */
function between(a: Mover, b: Mover, ox: number, oy: number, oz: number, k: number): void {
  const px = a.x + ox + a.ax * a.tail - b.x - b.ax * b.tail, py = (a.y + oy + a.ay * a.tail - b.y - b.ay * b.tail) * k, pz = a.z + oz + a.az * a.tail - b.z - b.az * b.tail, la = a.nose - a.tail, lb = b.nose - b.tail;
  const ux = a.ax * la, uy = a.ay * la * k, uz = a.az * la, wx = b.ax * lb, wy = b.ay * lb * k, wz = b.az * lb, A = ux * ux + uy * uy + uz * uz, E = wx * wx + wy * wy + wz * wz, f = wx * px + wy * py + wz * pz, c = ux * px + uy * py + uz * pz, B = ux * wx + uy * wy + uz * wz, det = A * E - B * B;
  let s = A < 1e-9 ? 0 : E < 1e-9 ? clamp(-c / A) : det > 1e-6 * A * E ? clamp((B * f - c * E) / det) : 0.5, t = E < 1e-9 ? 0 : (B * s + f) / E; if (t < 0 || t > 1) { t = clamp(t); if (A > 1e-9) s = clamp((B * t - c) / A); }
  vx = px + ux * s - wx * t; vy = py + uy * s - wy * t; vz = pz + uz * s - wz * t;
}

function meet(p: Pair, ground: (x: number, z: number) => number, ox = 0, oy = 0, oz = 0): Meet | null {
  const { a, b, R, k } = p; between(a, b, ox, oy, oz, k); const d = Math.sqrt(vx * vx + vy * vy + vz * vz); if (d >= R) return null;
  if (!((a.floor || a.at.y === undefined) && (b.floor || b.at.y === undefined)) && d > R * 0.02) {
    const nx = vx / d, ny = (vy / d) * k, nz = vz / d, g = Math.hypot(nx, ny, nz), up = ny / g;
    // Somebody low down is not pushed into the mud, and nobody that walks is pushed up or down: then it is sideways.
    const lower = up > 0 ? b : a, upper = up > 0 ? a : b; if (Math.abs(up) < 0.3 || (upper.at.y !== undefined && !upper.floor && !upper.rooted && !upper.still) || (lower.at.y !== undefined && !lower.floor && !lower.rooted && !lower.still && lower.y - lower.h * 1.3 - (R - d) > ground(lower.x, lower.z))) return { deep: (R - d) / g, x: nx / g, y: up, z: nz / g };
  }
  const wide = Math.sqrt(Math.max(0, R * R - vy * vy)), flat = Math.hypot(vx, vz); if (flat >= wide) return null; if (flat > R * 0.02) return { deep: wide - flat, x: vx / flat, y: 0, z: vz / flat };
  // Right across each other: part them the way their middles lie, or else to the side.
  let x = a.x + ox - b.x, z = a.z + oz - b.z, l = Math.hypot(x, z); if (l < 1e-4) { x = b.az || 1; z = -b.ax; l = Math.hypot(x, z); } return { deep: wide, x: x / l, y: 0, z: z / l };
}

const may = (a: Body, b: Body): boolean => a.touches === true || b.touches === true || !!a.touches?.includes(b.at) || !!b.touches?.includes(a.at) || !!(a.own && b.player) || !!(b.own && a.player) || (!!a.flat && b.front + b.back > (a.front + a.back) * STEP) || (!!b.flat && a.front + a.back > (b.front + b.back) * STEP);

export class Apart {
  /** Can be switched off, to see what it does. */ on = true; private last = new WeakMap<Place, { x: number; y: number; z: number; /** The last step it took. */ sx: number; sz: number; yaw: number; /** How fast it is being turned, and how fast it moves, in units a second. */ veer: number; pace: number }>();

  private movers(list: Iterable<Body>): Mover[] {
    const out: Mover[] = []; for (const q of list) {
      if (!(q.front + q.back > 0) || !Number.isFinite(q.x + q.y + q.z)) continue;
      const cp = Math.cos(q.pitch), r = q.wide * SNUG, long = q.front + q.back, was = this.last.get(q.at), nose = q.front - r, tail = r - q.back; let mx = was ? q.x - was.x : 0, my = was ? q.y - was.y : 0, mz = was ? q.z - was.z : 0;
      const jumped = !was || Math.hypot(mx, my, mz) > long * 1.5 + 4; if (jumped) mx = my = mz = 0;
      out.push({ at: q.at, x: q.x, y: q.y, z: q.z, yaw: q.yaw, pitch: q.pitch, front: q.front, back: q.back, wide: q.wide, tall: q.tall, floor: q.floor, rooted: q.rooted, flat: q.flat, player: q.player, firm: q.firm, own: q.own, turn: q.turn, velocity: q.velocity, touches: q.touches, from: 0, room: 0, r, h: q.tall * SNUG, ax: Math.sin(q.yaw) * cp, ay: Math.sin(q.pitch), az: Math.cos(q.yaw) * cp, nose: nose > tail ? nose : (q.front - q.back) / 2, tail: nose > tail ? tail : (q.front - q.back) / 2, long, mass: long * q.wide * q.tall, was: was?.veer ?? 0, most: Math.min(TURN, 0.2 + (1.8 * (was?.pace ?? 0)) / long), mx: jumped ? NaN : mx, my, mz, still: !!q.player && !jumped && Math.hypot(mx, mz) < long * 1e-3, reach: Math.max(q.front, q.back, q.wide) + Math.hypot(mx, mz), veer: 0, dx: 0, dy: 0, dz: 0, held: false, worst: 0, hx: 0, hz: 0, gave: 0, swung: jumped ? 0 : Math.abs(wrapAngle(q.yaw - was!.yaw)) * long * 0.5 * Math.abs(cp) });
    } return out;
  }
  /** All pairs closer together than their bodies and `more` lengths. */
  private pairs(list: Mover[], more: number): Pair[] {
    const out: Pair[] = [], n = list.length; for (const m of list) { m.room = m.reach + m.long * more; m.from = m.x - m.room; } list.sort((a, b) => a.from - b.from);
    for (let i = 0; i < n; i++) { const a = list[i], end = a.x + a.room; for (let j = i + 1; j < n; j++) { const b = list[j]; if (b.from > end) break; const R = a.room + b.room; if (Math.abs(a.z - b.z) > R || Math.abs(a.y - b.y) > R || a.at === b.at || may(a, b)) continue; const r = a.r + b.r; out.push({ a, b, R: r, k: r / (a.h + b.h), left: Infinity }); } } return out;
  }

  /** Everybody has moved: ease apart those that overlap, and turn those that are about to. */
  update(dt: number, bodies: Iterable<Body>, ground: (x: number, z: number) => number): void {
    if (dt <= 0) return; const all = this.movers(bodies);
    if (this.on) {
      const pairs = this.pairs(all, 0.6);
      for (const p of pairs) {
        const { a, b } = p, known = !Number.isNaN(a.mx) && !Number.isNaN(b.mx);
        // Bodies that were already inside each other, as after a growth spurt or a bite, slip apart gently.
        if (known) { p.left = Math.hypot(a.mx - b.mx, a.my - b.my, a.mz - b.mz) * 1.05 + a.swung + b.swung + (Math.min(a.long, b.long) + (a.long + b.long) * 0.12) * dt; this.look(dt, a, b, p.k); this.look(dt, b, a, p.k); }
      }
      for (let pass = 0; pass < 6; pass++) for (const p of pairs) this.part(p, ground, pass === 0);
      for (const m of all) {
        // Touching somebody, it turns along them or away, and never swings its length further into them.
        const push = Math.hypot(m.hx, m.hz); if (push > 0) { const s = Math.sin(m.yaw), c = Math.cos(m.yaw), side = (m.hx * c - m.hz * s) / push; m.veer = (m.hx * s + m.hz * c) / push < 0.2 ? (Math.abs(side) < 0.25 && m.was ? Math.sign(m.was) : side < 0 ? -1 : 1) * TURN * 0.6 * Math.max(0.3, Math.abs(side)) : 0; }
        // It swings into such a turn and out of it again, and one that holds fast is not turned at all.
        m.veer = m.was + (clamp(m.veer, -m.most, m.most) - m.was) * (1 - Math.exp(-7 * dt)); if (Math.abs(m.veer) < 1e-3) m.veer = 0; if (m.veer && m.turn && !m.rooted) m.turn(m.veer * dt); if (!m.dx && !m.dy && !m.dz) continue;
        // Pressed from two sides, or against a rock, it stands still for a moment instead of shivering.
        const was = this.last.get(m.at); if (was && !Number.isNaN(m.mx)) { const x = m.x - was.x, z = m.z - was.z, step = Math.hypot(x, z); if (m.worst < m.r * 0.25 && x * was.sx + z * was.sz < 0 && step < m.long * 0.06 && Math.hypot(was.sx, was.sz) > step * 0.3) { m.dx -= x; m.dz -= z; m.x = was.x; m.z = was.z; was.sx *= 0.85; was.sz *= 0.85; m.held = true; } }
        m.at.x += m.dx; m.at.z += m.dz; if (m.at.y !== undefined) m.at.y += m.dy;
      }
    }
    for (const m of all) { const was = this.last.get(m.at); if (!was) { this.last.set(m.at, { x: m.x, y: m.y, z: m.z, sx: 0, sz: 0, yaw: m.yaw, veer: 0, pace: 0 }); continue; } was.yaw = m.yaw; was.veer = m.veer; was.pace += ((Number.isNaN(m.mx) ? 0 : Math.min(m.long * 4, Math.hypot(m.mx, m.mz) / dt)) - was.pace) * (1 - Math.exp(-6 * dt)); if (!m.held) { was.sx = Number.isNaN(m.mx) ? 0 : m.x - was.x; was.sz = Number.isNaN(m.mx) ? 0 : m.z - was.z; } was.x = m.x; was.y = m.y; was.z = m.z; }
  }

  /** Curves `a` round `b` if it is about to run into it. Two that meet head-on both keep to the right. */
  private look(dt: number, a: Mover, b: Mover, k: number): void {
    if (!a.turn) return; const ox = b.x - a.x, oz = b.z - a.z, s = Math.sin(a.yaw), c = Math.cos(a.yaw), on = ox * s + oz * c, off = ox * c - oz * s; if (on <= 0) return;
    const l = Math.hypot(ox, oz) || 1, closing = ((a.mx - b.mx) * ox + (a.mz - b.mz) * oz) / l / dt, side = Math.abs(b.ax * c - b.az * s) * b.long * 0.5, r = (a.r + b.r) * 1.15 + side, view = a.front + b.r + Math.abs(b.ax * s + b.az * c) * b.long * 0.5 + Math.max(0, closing) * AHEAD;
    if (closing <= 0 || on > view || Math.abs(off) > r || Math.abs(a.y - b.y) * k > (a.r + b.r) * 1.3 + Math.abs(b.ay) * b.long * 0.5 * k) return; const aside = Math.abs(off) / r, to = aside < 0.3 && a.was ? Math.sign(a.was) : off > r * 0.08 ? -1 : 1;
    a.veer += to * TURN * (1.15 - 0.7 * aside) * Math.min(1, (1 - aside) * 3) * Math.min(1, 1.6 * (1 - on / view)); // it fades out towards the edges, so that nobody turns away and back again without end
  }

  private part(p: Pair, ground: (x: number, z: number) => number, first: boolean): void {
    const { a, b, R } = p; if (p.left <= 0) return; let m: Meet | null = null, rest = 0;
    const rx = a.mx - b.mx, ry = a.my - b.my, rz = a.mz - b.mz, n = first && !Number.isNaN(rx) ? Math.min(8, Math.ceil(Math.hypot(rx, ry, rz) / (R * 0.7))) : 1;
    // One that covers more than its own width in a frame is followed along the way, so that it cannot jump through anybody.
    for (let i = 1; i <= Math.max(1, n) && !m; i++) { const f = n > 1 ? i / n - 1 : 0; m = meet(p, ground, rx * f || 0, ry * f || 0, rz * f || 0); if (m && f) rest = Math.max(0, (rx * m.x + ry * m.y + rz * m.z) * f); }
    if (!m) return; a.worst = Math.max(a.worst, m.deep); b.worst = Math.max(b.worst, m.deep); if (first) { a.hx += m.x * m.deep; a.hz += m.z * m.deep; b.hx -= m.x * m.deep; b.hz -= m.z * m.deep; } const A = a.rooted || a.still, B = b.rooted || b.still; if (A && B) return;
    const deep = Math.min(m.deep + rest, p.left); p.left -= deep; let w = A ? 0 : B ? 1 : b.mass / (a.mass + b.mass);
    // Up and down is only for those that swim, and the one that swims makes room for the one that walks.
    const swims = (q: Mover) => q.at.y !== undefined && !q.floor; if (Math.abs(m.y) > 0.6 && !A && !B) { if (!swims(a)) w = 0; else if (!swims(b)) w = 1; }
    // Nobody is pressed into the mud from above, however small: then the upper one lifts.
    if (Math.abs(m.y) > 0.3 && !A && !B) { const low = m.y > 0 ? b : a, up = m.y > 0 ? a : b; if (swims(up) && low.y - low.h * 1.3 - deep <= ground(low.x, low.z)) w = up === a ? 1 : 0; }
    // A firm one gives up its own last step at most, and the other makes room for the rest.
    if (!!a.firm !== !!b.firm && !A && !B) { const f = a.firm ? a : b, own = Math.max(0, -(f.mx * m.x + f.mz * m.z) * (f === a ? 1 : -1) || 0), by = Math.min(deep * (f === a ? w : 1 - w), Math.max(0, own - f.gave)); f.gave += by; w = f === a ? by / deep : 1 - by / deep; }
    this.shift(a, m, deep * w, 1); this.shift(b, m, deep * (1 - w), -1);
  }
  private shift(q: Mover, m: Meet, by: number, way: number): void {
    if (by <= 0) return; const x = m.x * way, z = m.z * way; q.x += x * by; q.z += z * by; q.dx += x * by; q.dz += z * by; if (q.at.y !== undefined && !q.floor) { q.y += m.y * way * by; q.dy += m.y * way * by; }
    const v = q.velocity, l = Math.hypot(x, z); if (v && l > 0.3) { const into = (v.x * x + v.z * z) / l; if (into < 0) { const lost = Math.min(-into, (by / Math.max(1e-6, Math.hypot(q.mx, q.mz) || by)) * -into); v.x += (x / l) * lost; v.z += (z / l) * lost; } }
  }

  /** Everybody that is inside somebody else, and how deep, as a share of the thinner one's width. For tests and measurements. */
  overlaps(bodies: Iterable<Body>): { a: Body; b: Body; deep: number }[] {
    const out: { a: Body; b: Body; deep: number }[] = []; for (const p of this.pairs(this.movers(bodies), 0)) { between(p.a, p.b, 0, 0, 0, p.k); const deep = (p.R - Math.hypot(vx, vy, vz)) / (2 * Math.min(p.a.r, p.b.r)); if (deep > 0) out.push({ a: p.a, b: p.b, deep }); } return out;
  }
}
