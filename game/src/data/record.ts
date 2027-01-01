import { PERIODS } from '../periods/period.ts';
import { BURGESS_SHALE, type Creature } from './creatures.ts';
import { GULCH_ANIMALS } from './bear-gulch.ts';
import { BERTIE } from './bertie.ts';
import { CHENGJIANG } from './chengjiang.ts';
import { SHALE_ANIMALS } from './cleveland.ts';
import { FARAWAY } from './faraway.ts';
import { FEZOUATA } from './fezouata.ts';
import { ZAPLA_LIFE } from './zapla.ts';
import { GOGO_ANIMALS } from './gogo.ts';
import { PLAIN_ANIMALS } from './greenland-plain.ts';
import { IOWA } from './iowa.ts';
import { REEF_ANIMALS } from './herefordshire-reef.ts';
import { MAT_ANIMALS } from './nilpena.ts';
import { OHIO } from './ohio.ts';
import { ORSTEN } from './orsten.ts';
import { PLACES } from './places.ts';
import { QUJING } from './qujing.ts';
import { POOL_ANIMALS } from './texas.ts';
import { KAROO_ANIMALS } from './karoo.ts';
import { RIFT_ANIMALS } from './madagascar.ts';
import { FOREST_ANIMALS } from './joggins.ts';
import { TIDE_ANIMALS } from './garnett.ts';
import { CAIRO_ANIMALS } from './cairo.ts';
import { RHYNIE_ANIMALS } from './rhynie.ts';
import { MORE_RHYNIE } from './rhynie-more.ts';

/** One place in the Fossil Record: everything that lived there, which of it can be lived as, and which can be played freely once it is fully understood. Kept apart from the levels, so that the title knows it without loading one. */
export interface Shelf { place: string; creatures: Creature[]; players: string[]; free: string[] }
/** Oldest first. A new place needs a line here. */
export const SHELVES: Shelf[] = [
  { place: 'nilpena', creatures: MAT_ANIMALS, players: ['dickinsonia', 'kimberella', 'ikaria'], free: [] },
  { place: 'chengjiang', creatures: CHENGJIANG, players: ['haikouichthys', 'fuxianhuia', 'amplectobelua'], free: ['omnidens'] },
  { place: 'burgess', creatures: BURGESS_SHALE, players: ['olenoides', 'pikaia', 'anomalocaris'], free: ['cambroraster', 'sidneyia', 'hallucigenia'] },
  { place: 'orsten', creatures: ORSTEN, players: ['henningsmoenicaris', 'rehbachiella', 'agnostus'], free: [] },
  { place: 'fezouata', creatures: FEZOUATA, players: ['aegirocassis', 'ampyx', 'carcinosoma'], free: [] },
  { place: 'zapla', creatures: ZAPLA_LIFE, players: ['sprout'], free: [] },
  { place: 'iowa', creatures: IOWA, players: ['iowagnathus', 'pentecopterus'], free: [] },
  { place: 'ohio', creatures: OHIO, players: ['isotelus', 'treptoceras', 'megalograptus'], free: ['endocerid'] },
  { place: 'herefordshire', creatures: REEF_ANIMALS, players: ['pauline', 'carimersa'], free: [] },
  { place: 'qujing', creatures: QUJING, players: ['entelognathus', 'dunyu', 'megamastax'], free: [] },
  { place: 'bertie', creatures: BERTIE, players: ['eurypterus', 'acutiramus', 'proscorpius'], free: [] },
  { place: 'rhynie', creatures: [...RHYNIE_ANIMALS, ...MORE_RHYNIE], players: ['palaeocharinus', 'rhyniella', 'crussolum'], free: [] },
  { place: 'cairo', creatures: CAIRO_ANIMALS, players: ['groenlandaspis'], free: [] },
  { place: 'gogo', creatures: GOGO_ANIMALS, players: ['austroptyctodus', 'onychodus', 'eastmanosteus'], free: [] },
  { place: 'cleveland', creatures: SHALE_ANIMALS, players: ['dunkleosteus', 'cladoselache'], free: [] },
  { place: 'greenland', creatures: PLAIN_ANIMALS, players: ['ichthyostega', 'acanthostega', 'eusthenodon'], free: [] },
  { place: 'beargulch', creatures: GULCH_ANIMALS, players: ['falcatus', 'thrinacodus', 'typhloesus'], free: [] },
  { place: 'joggins', creatures: FOREST_ANIMALS, players: ['hylonomus', 'dendrerpeton', 'arthropleura'], free: [] },
  { place: 'garnett', creatures: TIDE_ANIMALS, players: ['petrolacosaurus', 'haptodus', 'ianthasaurus'], free: [] },
  { place: 'texas', creatures: POOL_ANIMALS, players: ['dimetrodon', 'diplocaulus', 'orthacanthus'], free: [] },
  { place: 'madagascar', creatures: RIFT_ANIMALS, players: ['coelurosauravus', 'hovasaurus', 'thadeosaurus'], free: [] },
  { place: 'karoo', creatures: KAROO_ANIMALS, players: ['inostrancevia', 'daptocephalus', 'lystrosaurus'], free: [] },
];
/** Animals of other seas that no place here holds. Ohio's own cards also tell of Aegirocassis and Pentecopterus, which can be met in Morocco and Iowa. */
export const FAR = FARAWAY.filter((c) => c.id !== 'farAegirocassis' && c.id !== 'farPentecopterus');
export const shelfOf = (id: string): Shelf => SHELVES.find((s) => s.creatures.some((c) => c.id === id))!;
/** The animals of a place, the ones that can be played first. */
export const inOrder = (s: Shelf): Creature[] => [...s.players.map((id) => s.creatures.find((c) => c.id === id)!), ...s.creatures.filter((c) => !s.players.includes(c.id))];
/** "Cambrian, 505 million years ago". */
export const whenOf = (place: string): string => { const p = PERIODS[PLACES[place].level]; return `${p.name}, ${p.ago}`; };

/** A life worth living next: one from the place already begun that is nearest to being finished, else from the oldest place that is not finished. Nothing when every life is finished. `open` leaves out places that cannot be visited yet. */
export function next(done: (id: string) => boolean, open: (place: string) => boolean = () => true): { place: string; id: string } | null {
  const left = SHELVES.filter((s) => open(s.place)).map((s) => ({ s, todo: s.players.filter((id) => !done(id)) })).filter((x) => x.todo.length), begun = left.filter((x) => x.todo.length < x.s.players.length), at = begun.length ? begun.reduce((a, b) => (a.todo.length <= b.todo.length ? a : b)) : left[0]; return at ? { place: at.s.place, id: at.todo[0] } : null;
}
