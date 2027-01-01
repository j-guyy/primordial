import type { Creature } from '../data/creatures.ts';
import type { FarCard } from '../data/faraway.ts';
import { PLACES } from '../data/places.ts';
import { FAR, SHELVES, inOrder, next, shelfOf, whenOf, type Shelf } from '../data/record.ts';
import { LEVELS, type Journal } from '../game/journal.ts';
import { closed, opened } from './back.ts';
import { EARN, farPage, FREELY, page, pips, STEPS } from './guide.ts';
import { $ } from './hud.ts';

const picture = (id: string, lazy = true) => `<img src="${import.meta.env.BASE_URL}animals/${id}.webp" alt="" ${lazy ? 'loading="lazy"' : ''} draggable="false">`;
/** A small trilobite in stone, for each finished life. */
export const FOSSIL = '<svg class="stone" viewBox="0 0 12 16" aria-hidden="true"><path d="M6 .8C9 .8 11.2 3 11.2 6.2L10 6.6V11C10 13.6 8.2 15.2 6 15.2S2 13.6 2 11V6.6L.8 6.2C.8 3 3 .8 6 .8Z"/><path class="cut" d="M2 6.6h8M2.2 8.7h7.6M2.3 10.7h7.4M3 12.7h6M4.6 2.6v11.6M7.4 2.6v11.6"/></svg>';
const LOCKED = '<span class="quiet">Opens once every life of the periods before it is finished</span>';
const COUNT = new Map(FAR.map((c) => [c.id, c]));

/** The Fossil Record: every animal of the game by time and place, opened from the title page. The living animal on a page is drawn by the studio. */
export class FossilRecord {
  open = false; private at = ''; private asked = 0; private order: string[] = []; private scroll = 0;
  /** True while a living animal is to be drawn behind the page. */ staged = false;
  /** Told to go to a place, and as which animal if one was picked. */ onVisit: (place: string, animal: string) => void = () => {};
  onToggle: (open: boolean) => void = () => {};
  /** Whether a place can be visited yet. */ visitable: (place: string) => boolean = () => true;

  /** `stage` puts an animal on the turntable, and may have to load it first. */
  constructor(private journal: Journal, private lived: (id: string) => boolean, private stage: (id: string, level: string) => Promise<void>) {
    $('collection').onclick = () => this.toggle(true); $('closerecord').onclick = () => this.toggle(false); $('allanimals').onclick = () => this.shelves();
    $('before').onclick = () => this.turn(-1); $('after').onclick = () => this.turn(1);
    $('record').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-animal], [data-visit], [data-to]'); if (!b) return; if (b.dataset.to) { this.to(b.dataset.to); return; } if (b.dataset.visit) this.onVisit(b.dataset.visit, b.dataset.as ?? ''); else this.show(b.dataset.animal!); });
    addEventListener('keydown', (e) => { if (!this.open) return; if (e.code === 'Escape') { if (this.at) this.shelves(); else this.toggle(false); } else if (this.at && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) this.turn(e.code === 'ArrowLeft' ? -1 : 1); });
    this.count();
  }
  private total = SHELVES.reduce((n, s) => n + s.creatures.length, 0);
  private met(s: Shelf): number { return s.creatures.filter((c) => this.journal.of(c.id)).length; }
  count(): void { $('collection').innerHTML = `The Fossil Record <small>${SHELVES.reduce((n, s) => n + this.met(s), 0)} of ${this.total}</small>`; }

  private shut = () => this.toggle(false); private back = () => this.shelves();
  /** Scrolls to one place. */
  private to(place: string): void { $('cases').querySelector(`[data-case="${place}"]`)!.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }

  toggle(open: boolean): void {
    if (open === this.open) return; this.open = open; (open ? opened : closed)(this.shut); if (!open) closed(this.back); document.body.classList.toggle('collecting', open); $('record').inert = !open; for (const id of ['title', 'line', 'names']) $(id).inert = open;
    this.onToggle(open); if (open) { this.scroll = 0; this.shelves(); } else { this.leave(); this.count(); $('collection').focus({ preventScroll: true }); }
  }
  private leave(): void { this.asked++; this.staged = false; document.body.classList.remove('exhibiting', 'staged'); }

  /** Every place, oldest first, with what lived there. */
  private shelves(): void {
    const from = this.at; this.leave(); this.at = ''; closed(this.back); const met = SHELVES.reduce((n, s) => n + this.met(s), 0), todo = next(this.lived, this.visitable), name = todo && shelfOf(todo.id).creatures.find((c) => c.id === todo.id)!.name;
    $('tally').textContent = `${met} of ${this.total} animals met`;
    const card = (c: Creature, player: boolean, free: boolean) => { const l = this.journal.of(c.id), done = this.lived(c.id); return `<button data-animal="${c.id}" class="${l ? '' : 'unmet'}${player ? ' player' : ''}">${picture(c.id)}<b><i>${c.name}</i></b><small>${l ? pips(l) : ''}${LEVELS[l]}${done ? `, lived ${FOSSIL}` : player || (free && l === 3) ? ', playable' : ''}</small></button>`; };
    $('cases').innerHTML = (todo ? `<p class="onward"><span>${met || SHELVES.some((s) => s.players.some(this.lived)) ? 'A life to try next' : 'Every animal you meet is added here. A good place to begin'}</span><button data-visit="${todo.place}" data-as="${todo.id}"><i>${name}</i> in ${PLACES[todo.place].name}</button></p>` : '<p class="onward"><span>You have finished every life there is. Each one is a fossil on the timeline.</span></p>')
      + `<details class="how"${met < 6 ? ' open' : ''}><summary>How to fill the record</summary>${STEPS}</details><nav class="places" aria-label="Places">${SHELVES.map((s) => { const n = this.met(s), all = s.creatures.length; return `<button data-to="${s.place}" style="--part:${(n / all).toFixed(3)}">${PLACES[s.place].name}<small>${n} of ${all}</small></button>`; }).join('')}</nav>`
      + SHELVES.map((s) => { const p = PLACES[s.place], n = s.players.filter(this.lived).length, all = n === s.players.length; return `<section class="case${all ? ' whole' : ''}" data-case="${s.place}"><header><div><h2>${p.name}</h2><p class="when">${whenOf(s.place)}</p><p class="quiet">${p.today}</p></div><p class="lives"><span>${all ? 'Every life finished' : `Lives finished: ${n} of ${s.players.length}`}</span><span class="stones" aria-hidden="true">${s.players.map((_, i) => `<span class="${i < n ? 'got' : ''}">${FOSSIL}</span>`).join('')}</span><span>${this.met(s)} of ${s.creatures.length} animals met</span></p>${this.visitable(s.place) ? `<button data-visit="${s.place}">Visit this ${PLACES[s.place].ground ? 'place' : 'sea'}</button>` : LOCKED}</header><div class="cards">${inOrder(s).map((c) => card(c, s.players.includes(c.id), s.free.includes(c.id))).join('')}</div></section>`; }).join('')
      + `<section class="case"><header><div><h2>Far away</h2><p class="when">Ordovician</p><p class="quiet">Famous animals of other seas. You can read about them, but not meet them yet.</p></div></header><div class="cards">${FAR.map((c) => `<button data-animal="${c.id}">${picture(c.id)}<b><i>${c.name}</i></b><small>${c.where}</small></button>`).join('')}</div></section>`;
    this.order = [...SHELVES.flatMap((s) => inOrder(s).map((c) => c.id)), ...FAR.map((c) => c.id)]; $('cases').scrollTop = this.scroll; (from ? $('cases').querySelector<HTMLElement>(`[data-animal="${from}"]`) : $('closerecord'))?.focus({ preventScroll: !from });
  }
  private turn(by: number): void { const n = this.order.length; this.show(this.order[(this.order.indexOf(this.at) + by + n) % n]); }

  /** One animal. Its picture stands in until the living one is ready, and an animal nobody has met stays an outline. */
  private show(id: string): void {
    if (!this.at) this.scroll = $('cases').scrollTop; opened(this.back); this.leave(); this.at = id; document.body.classList.add('exhibiting'); const far: FarCard | undefined = COUNT.get(id), still = $('still');
    let known = true, level = 'ordovician';
    if (far) $('plate').innerHTML = farPage(far, 'Far away. You cannot meet this one yet.');
    else {
      const s = shelfOf(id), c = s.creatures.find((x) => x.id === id)!, p = PLACES[s.place], l = this.journal.of(id), player = s.players.includes(id) || (s.free.includes(id) && l === 3), done = this.lived(id); known = l > 0; level = p.level;
      const go = `<p class="when">${p.name}, ${whenOf(s.place)}</p>${done ? `<p class="life">${FOSSIL}You lived a whole life as this animal, and left a fossil.</p>` : ''}<p class="go">${!this.visitable(s.place) ? LOCKED : player ? `<button class="first" data-visit="${s.place}" data-as="${id}">Play as <i>${c.name}</i></button>` : `<button class="first" data-visit="${s.place}">Visit ${p.ground ? 'the place' : 'its sea'}</button>`}</p>${s.free.includes(id) ? (l === 3 ? `<p class="quiet">${FREELY}</p>` : `<p class="quiet">${EARN}</p>`) : ''}`;
      $('plate').innerHTML = known ? page(c, l, go) : `<h2 tabindex="-1"><i>${c.name}</i></h2><p>You have not met this animal yet.${player ? ' You can play as it.' : ` Come close to one ${p.ground ? 'where it lived' : 'in its sea'} until its name appears, and this page opens.`}</p>${go}`;
    }
    still.innerHTML = picture(id, false); still.classList.toggle('unmet', !known); $('plate').scrollTop = 0; $('plate').querySelector('h2')?.focus({ preventScroll: true });
    if (!known) return; const mine = this.asked; void this.stage(id, level).then(() => { if (mine === this.asked) { this.staged = true; document.body.classList.add('staged'); } }, () => { /* the picture stays */ });
  }
}
