import { $ } from './hud.ts';

/** How long a card has to be up before Enter answers it, so that a key still held from the chase does not. */
const READ = 700;
/** Gives the cards that interrupt a life the keyboard: screen readers hear them, and Enter answers. */
export function tendCards(): void {
  const card = $('card'), body = document.body; let up = 0; card.tabIndex = -1;
  new MutationObserver(() => { const on = body.classList.contains('card'); if (on === up > 0) return; up = on ? performance.now() : 0; if (on) { card.firstElementChild!.scrollTop = 0; setTimeout(() => { if (up) card.focus({ preventScroll: true }); }, 60); } }).observe(body, { attributeFilter: ['class'] });
  addEventListener('keydown', (e) => { if (e.code !== 'Enter' || e.repeat || !up || performance.now() - up < READ || body.classList.contains('reading') || (e.target as HTMLElement).closest?.('button, a')) return; e.preventDefault(); $('again').click(); });
}
