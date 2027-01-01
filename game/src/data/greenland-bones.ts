import { armZ, brink } from '../game/river-plain.ts';

/**
 * The bones to look for in East Greenland between one life and the next: what each piece is, where it lies on the plain, and what the real fossils of it show.
 * That they lie about while the player is alive, and in these places, is made up, and the game says so. No graphics here.
 */
type Source = [string, string];
export interface Bone { id: string; /** What it is, for the message when it comes free. */ name: string; /** What is known of it. */ text: string; source: Source; /** Where it lies, in cm. */ x: number; z: number; yaw: number; /** Pulls until it comes free. */ pulls: number; /** Said when the player first comes near. */ near?: string }
export interface Hunt { /** Whose bones they are, and who finds them. */ of: string; by: string; name: string; finder: string; /** Said at the start, and when all lie together. */ start: string; whole: string; guess: string; /** How long the animal is that they come from, and how large it is drawn above the mud, in cm. */ length: number; drawn: number; bones: Bone[] }

const FINGERS: Source = ['Coates and Clack, 1990', 'https://doi.org/10.1038/347066a0'], GILLS: Source = ['Coates and Clack, 1991', 'https://doi.org/10.1038/352234a0'], BODY: Source = ['Tree of Life: Acanthostega', 'https://tolweb.org/Acanthostega/15016'], FISH: Source = ['Downs, 2025', 'https://doi.org/10.1017/S1755691025000015'];

export const GREENLAND_HUNTS: Hunt[] = [
  {
    of: 'acanthostega', by: 'ichthyostega', name: 'Acanthostega', finder: 'Ichthyostega', length: 58, drawn: 58,
    start: 'An <i>Acanthostega</i> died on this plain, and the last flood has scattered its bones. Find all five, and you can live as one.',
    whole: 'Put together, they are <i>Acanthostega</i>: hands and feet like yours, but the tail and the gills of a fish.',
    guess: 'That these bones lay here in your lifetime, in these places, is made up. Scientists put the real one together the same way, from pieces out of the rock.',
    bones: [
      { id: 'leg', name: 'A hind leg', text: 'It was a flat paddle, hardly able to bend at the knee.', source: BODY, x: 262, z: -60, yaw: 0.7, pulls: 3 },
      { id: 'ribs', name: 'Backbone and ribs', text: 'The ribs are short. Yours are broad and overlap.', source: BODY, x: -190, z: -270, yaw: 2.1, pulls: 3 },
      { id: 'skull', name: 'The skull', text: 'Bones that carried gills were found with real ones, so it could breathe as a fish does.', source: GILLS, x: brink(-420) + 62, z: -420, yaw: -0.6, pulls: 4, near: 'The skull lies in the shallows, where the big fish hunts. Pull it free before you are seen, or come back for it.' },
      { id: 'hands', name: 'Both arms', text: 'Count the fingers: eight on each hand.', source: FINGERS, x: -235, z: 335, yaw: 1.2, pulls: 4 },
      { id: 'tail', name: 'The tail', text: 'Long rays of bone hold up a deep fin. This was a swimmer.', source: BODY, x: -60, z: armZ(-60) - 20, yaw: 1.9, pulls: 4 },
    ],
  },
  {
    of: 'eusthenodon', by: 'acanthostega', name: 'Eusthenodon', finder: 'Acanthostega', length: 235, drawn: 92,
    start: 'Rain! The river has carried you out of the pool. On its bed lie the bones of a huge <i>Eusthenodon</i>. Find all three, and you can live as one.',
    whole: 'This is all that is known of <i>Eusthenodon</i>: its head, and a little of its shoulder and front fin. The rest is borrowed from its relatives.',
    guess: 'That these bones lay here in your lifetime, in these places, is made up. So is the body that now grows behind the skull: no fossil shows it.',
    bones: [
      { id: 'skull', name: 'The roof of a skull', text: 'The best one found is nearly whole. It lay in the same layer of rock as many <i>Ichthyostega</i>.', source: FISH, x: brink(-60) + 120, z: -60, yaw: 0.5, pulls: 4 },
      { id: 'jaw', name: 'The lower jaws', text: 'They carry large, stout tusks. They took big prey.', source: FISH, x: -205, z: -310, yaw: 2.4, pulls: 4, near: 'The flood has washed the jaws out of the river and into a pool on the plain.' },
      { id: 'fin', name: 'Shoulder and front fin', text: 'Only a few bones of the fin are known, and nobody has found the rest.', source: FISH, x: -300, z: armZ(-300) + 15, yaw: -0.9, pulls: 5, near: '<i>Holoptychius</i> lives in this arm. If it turns to you, stir up mud and hide in it.' },
    ],
  },
];
