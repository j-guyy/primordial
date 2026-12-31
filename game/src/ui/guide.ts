import { EVIDENCE, type Creature, type Note } from '../data/creatures.ts';
import type { FarCard } from '../data/faraway.ts';
import { LEVELS, type Journal } from '../game/journal.ts';
import { sizePicture } from './silhouette.ts';
import { $ } from './hud.ts';

export const note = (n: Note) => `<li>${n.text}<span class="proof">${n.evidence ? `<b class="${n.evidence}">${EVIDENCE[n.evidence]}</b>` : ''}${n.source ? `<a href="${n.source[1]}" target="_blank" rel="noopener">${n.source[0]}</a>` : ''}</span></li>`;

/** What a page says about an animal of the sandbox, before and after it is open. */
export const EARN = 'Understand this animal fully, and you can play as it.', FREELY = 'You understand this animal, so you can play as it freely: nothing hunts you, and there is nothing to finish.';

/** What is written about an animal, as far as it is known. `extra` goes under the introduction. */
export const page = (c: Creature, level: number, extra = '') => `<h2 tabindex="-1"><i>${c.full}</i></h2><p class="when">${c.kind}. ${c.size}.</p><p>${c.intro}</p>${extra}
      <figure>${sizePicture(c.id, c.lengthCm)}<figcaption>${c.lengthCm < 0.35 ? 'Beside a grain of sand half a millimetre wide' : 'Full size, beside an adult hand'}</figcaption></figure>
      <h3>How it lived</h3>${level >= 2 ? `<ul>${c.lived.map(note).join('')}</ul>` : `<p class="locked">To open this: ${c.toObserve}</p>`}
      <h3>How we know</h3>${level >= 3 ? `<ul>${c.known.map(note).join('')}</ul>` : `<p class="locked">To open this: ${c.toUnderstand}</p>`}
      <p class="fine">Colours in the game are guesses for every animal. Several of the papers were found through PubMed.</p>`;
/** The same for an animal that lived elsewhere. */
export const farPage = (c: FarCard, first: string) => `<p class="when">${first}</p><h2 tabindex="-1"><i>${c.full}</i></h2><p class="when">${c.kind}. ${c.size}.</p><p>${c.intro}</p>
      <dl><dt>Where</dt><dd>${c.where}</dd><dt>When</dt><dd>${c.when}</dd></dl><figure>${sizePicture(c.id, c.lengthCm)}<figcaption>Full size, beside an adult hand</figcaption></figure>
      <h3>What is known</h3><ul>${c.facts.map(note).join('')}</ul><p class="fine">Colours in the game are guesses for every animal. Several of the papers were found through PubMed.</p>`;

/** The creature database. The picture behind it is drawn by the studio. */
export class Guide {
  open = false; private at: string;
  onToggle: (open: boolean) => void = () => {}; onShow: (id: string) => void = () => {};
  /** Set by the main loop: whether the player has left a fossil of this animal, and how to look at it. */
  hasFossil: (id: string) => boolean = () => false; onFossil: (id: string) => void = () => {};

  /** Which animals can be played freely here, and what happens when one is picked. */
  free: string[] = []; onPlay: (id: string) => void = () => {}; playing: () => string = () => '';

  constructor(private journal: Journal, private creatures: Creature[], private faraway: FarCard[] = []) {
    this.at = creatures[0].id;
    $('closebook').onclick = () => this.toggle(false);
    $('shelf').onclick = (e) => { const b = (e.target as HTMLElement).closest('button'); if (!b || b.disabled) return; if (b.dataset.away) this.away(this.faraway[0].id); else if (this.faraway.some((c) => c.id === b.dataset.id)) this.away(b.dataset.id!); else this.select(b.dataset.id ?? this.at); $('shelf').querySelector<HTMLElement>('[aria-current]')?.focus(); };
    $('entry').onclick = (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-fossil]'); if (b) this.onFossil(b.dataset.fossil!); const p = (e.target as HTMLElement).closest<HTMLElement>('[data-play]'); if (p) this.onPlay(p.dataset.play!); };
    addEventListener('keydown', (e) => { if (e.code === 'Escape' && this.open && (!document.body.classList.contains('ending') || document.body.classList.contains('aside'))) this.toggle(false); });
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
    $('shelf').innerHTML = this.creatures.map((x) => { const l = this.journal.of(x.id); return `<button data-id="${x.id}" ${l ? '' : 'disabled'} ${x.id === id ? 'aria-current="true"' : ''}>${l ? `<i>${x.name}</i><small>${LEVELS[l]}</small>` : `Unknown<small>${x.ready ? 'Not met yet' : 'In a later build'}</small>`}</button>`; }).join('') + (this.faraway.length ? `<button class="far" data-away="1">Meanwhile, far away<small>${this.faraway.length} animals from other seas</small></button>` : ''); this.centre();
    $('entry').innerHTML = page(c, level, (this.hasFossil(id) ? `<button data-fossil="${id}">See your fossil</button>` : '') + (!this.free.includes(id) ? '' : level < 3 ? `<p class="quiet">${EARN}</p>` : this.playing() === id ? '<p class="quiet">You are playing as this animal.</p>' : `<p class="quiet">${FREELY}</p><p class="go"><button class="first" data-play="${id}">Play as <i>${c.name}</i></button></p>`)); $('entry').scrollTop = 0;
  }
  private centre(): void { const now = $('shelf').querySelector<HTMLElement>('[aria-current]'); if (!now) return; const s = $('shelf'); s.scrollLeft = now.offsetLeft - (s.clientWidth - now.offsetWidth) / 2; s.scrollTop = now.offsetTop - (s.clientHeight - now.offsetHeight) / 2; }

  /** A card about an animal that lived elsewhere at the time. All of it is open from the start. */
  away(id: string): void {
    const c = this.faraway.find((x) => x.id === id)!; this.onShow(id);
    $('shelf').innerHTML = `<button class="far">Back to this sea<small>The animals you can meet</small></button>` + this.faraway.map((x) => `<button data-id="${x.id}" ${x.id === id ? 'aria-current="true"' : ''}><i>${x.name}</i><small>${x.where}</small></button>`).join(''); this.centre();
    $('entry').innerHTML = farPage(c, 'Meanwhile, far away. You will not meet this one here.'); $('entry').scrollTop = 0;
  }
}
