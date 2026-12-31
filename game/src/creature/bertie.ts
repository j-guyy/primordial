import { NEIGHBOURS, type Neighbour } from './lagoon.ts';
import { Troupe, Shape, type Pose } from './rig.ts';
import { ScorpionBody, scorpion, type Ground, type Places, type Scorpion } from './scorpions.ts';

export type BertieId = Scorpion | Neighbour;
/** What every living animal of the lagoon has in common, whoever steers it. */
export interface Living { readonly pose: Pose; x: number; y: number; z: number; yaw: number; pitch: number; roll: number; length: number; youth: number; swim: number; /** How high its middle is above the mud when it stands, in lengths. */ readonly ride: number;
  /** For the checks: the bones of its back, those that ought to move, how far at least (in lengths), and whether it swims. */ readonly shell: number[]; readonly limbs: number[]; readonly lively: number; readonly swims: boolean;
  place(x: number, y: number, z: number, yaw: number): void; update(dt: number, ground?: Ground): void }
export interface Kind { troupe: Troupe; animal(): Living }

const shapes = new Map<string, { shape: Shape; places?: Places }>(), other = (id: BertieId): id is Neighbour => id in NEIGHBOURS;
function shapeOf(id: BertieId, detail: number): { shape: Shape; places?: Places } { const key = `${id} ${detail}`; let s = shapes.get(key); if (!s) { const made = other(id) ? { build: NEIGHBOURS[id].build, places: undefined } : scorpion(id); s = { shape: new Shape(made.build, detail), places: made.places }; shapes.set(key, s); } return s; }
export const bertieIds: BertieId[] = ['eurypterus', 'acutiramus', 'dolichopterus', 'pterygotus', 'buffalopterus', 'diploaspis', 'ceratiocaris', 'naraoia', 'proscorpius', 'mound', 'cooksonia', 'bertratis', 'dawsonoceras'];
/** One animal to steer or measure, without drawing it. */
export function bertieAnimal(id: BertieId, detail = 1): Living { const { shape, places } = shapeOf(id, detail); return other(id) ? NEIGHBOURS[id].make(shape) : new ScorpionBody(id, shape, places!); }
/** Any number of one kind. `husk` draws them as empty skins. */
export function bertie(id: BertieId, count: number, detail = 1, husk = false): Kind { return { troupe: new Troupe(shapeOf(id, detail).shape, count, { ...(other(id) ? NEIGHBOURS[id].look : { grain: 0.42, roughness: 0.42 }), husk }), animal: () => bertieAnimal(id, detail) }; }
