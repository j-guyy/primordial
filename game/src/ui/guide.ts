import { EVIDENCE, type Creature, type Note } from '../data/creatures.ts';
import { LEVELS, type Journal } from '../game/journal.ts';
import { sizePicture } from './silhouette.ts';
import { $ } from './hud.ts';

export const note = (n: Note) => `<li>${n.text}<span class="proof">${n.evidence ? `<b class="${n.evidence}">${EVIDENCE[n.evidence]}</b>` : ''}${n.source ? `<a href="${n.source[1]}" target="_blank" rel="noopener">${n.source[0]}</a>` : ''}</span></li>`;

/** The creature database. The picture behind it is drawn by the studio. */
export class Guide {
  open = false; private at: string;
  onToggle: (open: boolean) => void = () => {}; onShow: (id: string) => void = () => {};
  /** Set by the main loop: whether the player has left a fossil of this animal, and how to look at it. */
  hasFossil: (id: string) => boolean = () => false; onFossil: (id: string) => void = () => {};

  constructor(private journal: Journal, private creatures: Creature[]) {
    this.at = creatures[0].id;
    $('closebook').onclick = () => this.toggle(false);
    $('shelf').onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (b && !b.disabled) this.select(b.dataset.id!); };
    $('entry').onclick = (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-fossil]'); if (b) this.onFossil(b.dataset.fossil!); };
    addEventListener('keydown', (e) => { if (e.code === 'Escape' && this.open && !document.body.classList.contains('ending')) this.toggle(false); });
    this.count();
  }
  count(): void { $('book').textContent = `Creatures ${this.creatures.filter((c) => this.journal.of(c.id)).length}/${this.creatures.length}`; }

  toggle(open = !this.open, id?: string): void {
    if (open === this.open) return; this.open = open; document.body.classList.toggle('reading', open);
    $('guide').inert = !open; this.onToggle(open);
    if (open) { this.select(id && this.journal.of(id) ? id : this.at); $('closebook').focus(); } else $('view').focus();
  }

  select(id: string): void {
    const c = this.creatures.find((x) => x.id === id)!, level = this.journal.of(id); this.at = id; this.onShow(id);
    $('shelf').innerHTML = this.creatures.map((x) => { const l = this.journal.of(x.id); return `<button data-id="${x.id}" ${l ? '' : 'disabled'} ${x.id === id ? 'aria-current="true"' : ''}>${l ? `<i>${x.name}</i><small>${LEVELS[l]}</small>` : `Unknown<small>${x.ready ? 'Not met yet' : 'In a later build'}</small>`}</button>`; }).join('');
    const now = $('shelf').querySelector<HTMLElement>('[aria-current]'); if (now) $('shelf').scrollLeft = now.offsetLeft - ($('shelf').clientWidth - now.offsetWidth) / 2;
    $('entry').innerHTML = `<h2><i>${c.full}</i></h2><p class="when">${c.kind}. ${c.size}.</p><p>${c.intro}</p>${this.hasFossil(id) ? `<button data-fossil="${id}">See your fossil</button>` : ''}
      <figure>${sizePicture(c.id, c.lengthCm)}<figcaption>${c.lengthCm < 0.35 ? 'Beside a grain of sand half a millimetre wide' : 'Full size, beside an adult hand'}</figcaption></figure>
      <h3>How it lived</h3>${level >= 2 ? `<ul>${c.lived.map(note).join('')}</ul>` : `<p class="locked">To open this: ${c.toObserve}</p>`}
      <h3>How we know</h3>${level >= 3 ? `<ul>${c.known.map(note).join('')}</ul>` : `<p class="locked">To open this: ${c.toUnderstand}</p>`}
      <p class="fine">Colours in the game are guesses for every animal. Several of the papers were found through PubMed.</p>`;
    $('entry').scrollTop = 0; $('entry').querySelector('h2')!.setAttribute('tabindex', '-1');
  }
}
