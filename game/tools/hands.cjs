// The hands of the test players of East Greenland's river: the keys of the game or, with TOUCH=1, the stick and buttons of a phone held sideways. Only what is on the screen and not covered can be pressed.
const PHONE = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true };
const KEYS = () => {
  window.down = new Set(); window.blocked = {}; const phone = matchMedia('(pointer: coarse)').matches, BUTTON = { KeyF: '#moult', KeyE: '#dig', Space: '#swim', ShiftLeft: '#dash' };
  if (phone) Element.prototype.setPointerCapture = () => {};
  const touch = (k, on) => {
    const el = document.querySelector(BUTTON[k] ?? '#stick'), r = el.getBoundingClientRect(), x = r.x + r.width / 2 + (k === 'KeyA' ? -r.width * 0.45 : k === 'KeyD' ? r.width * 0.45 : 0), y = r.y + r.height / 2 + (k === 'KeyW' ? -r.height * 0.45 : k === 'KeyS' ? r.height * 0.45 : 0);
    if (on && !(r.width && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))) { blocked[k] = (blocked[k] ?? 0) + 1; return false; }
    el.dispatchEvent(new PointerEvent(on ? 'pointerdown' : 'pointerup', { pointerId: 9, pointerType: 'touch', clientX: x, clientY: y, bubbles: true })); return true;
  }, key = (k, on) => { if (phone) return touch(k, on); dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: k })); return true; };
  // A thumb is in one place at a time, so the four ways of the stick are put together before it moves.
  const WAYS = { KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] }; let thumb = ''; const steer = (want) => { const x = want.reduce((n, k) => n + (WAYS[k]?.[0] ?? 0), 0), y = want.reduce((n, k) => n + (WAYS[k]?.[1] ?? 0), 0), l = Math.max(1, Math.hypot(x, y)), now = x || y ? `${x} ${y}` : ''; if (now === thumb) return; const el = document.querySelector('#stick'), r = el.getBoundingClientRect(); if (now && !(r.width && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)))) { blocked.stick = (blocked.stick ?? 0) + 1; return; } el.dispatchEvent(new PointerEvent(now ? 'pointerdown' : 'pointerup', { pointerId: 9, pointerType: 'touch', clientX: r.x + r.width * (0.5 + (0.45 * x) / l), clientY: r.y + r.height * (0.5 + (0.45 * y) / l), bubbles: true })); thumb = now; };
  window.keys = (want) => { if (phone) { steer(want); want = want.filter((k) => !WAYS[k]); } for (const k of [...down]) if (!want.includes(k)) { key(k, false); down.delete(k); } for (const k of want) if (!down.has(k) && key(k, true)) down.add(k); };
};
module.exports = { KEYS, hands: (screen) => (process.env.TOUCH ? PHONE : screen) };
