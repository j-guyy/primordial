import type { Truth } from '../data/qujing-burial.ts';
import { note } from './guide.ts';
import { $ } from './hud.ts';

/** Writes "What was real?" beside the animal. `opens` says which animals have a card that can be opened from here. */
export function tellTruth(fades: string, lines: Truth[], opens: (id: string) => boolean): void {
  const line = (t: Truth) => note(t).replace('</span></li>', `${t.about && opens(t.about) ? `<button class="more" data-card="${t.about}">Open its card</button>` : ''}</span></li>`);
  $('foundtext').innerHTML = `<h2 tabindex="-1">What was real?</h2><p>${fades}</p><p><button data-alive aria-pressed="false">Show it as you played it</button></p><ul>${lines.map(line).join('')}</ul>`; $('real').textContent = 'Back to your fossil';
}
/** Between the animal as it was played and what fossils show of it. */
export function flipAlive(s: { whole: boolean }): void { const b = $('foundtext').querySelector('[data-alive]')!; s.whole = !s.whole; b.textContent = s.whole ? 'Show only what fossils show' : 'Show it as you played it'; b.setAttribute('aria-pressed', String(s.whole)); }
/** Listens for the buttons of that text. */
export function hearTruth(card: (id: string) => void, alive: () => void): void { $('found').addEventListener('click', (e) => { const t = e.target as HTMLElement, b = t.closest<HTMLElement>('[data-card]'); if (b) card(b.dataset.card!); if (t.closest('[data-alive]')) alive(); }); }
