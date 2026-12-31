/** Pages that lie over the game, the topmost last. The Back button of a browser or phone closes them one at a time instead of leaving the game. */
const layers: (() => void)[] = []; let held = false;
/** One step of history stands for however many pages are open. */
const hold = () => { if (held) return; try { history.pushState(history.state, ''); held = true; } catch { /* Back leaves the game, as it did */ } };
export function opened(close: () => void): void { if (!layers.includes(close)) layers.push(close); hold(); }
export function closed(close: () => void): void { const i = layers.indexOf(close); if (i >= 0) layers.splice(i, 1); }
addEventListener('popstate', () => { if (!held) return; held = false; const top = layers.at(-1); if (!top) { history.back(); return; } top(); closed(top); if (layers.length) hold(); });
