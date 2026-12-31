/**
 * How hard the seas are: picked on the title page, the same for every place and animal, and read afresh each moment, so that it can be changed in the
 * middle of a life. Every number is a share of the usual one, and medium is the game as it was balanced. Only what threatens the player changes: how
 * much food there is, how large it grows and what the other animals do among themselves stay as they are. No graphics here.
 */
export interface Mode {
  /** How far hunters make out the player. */ sight: number;
  /** How long they give themselves away before they strike, and how much time a contest leaves to answer. */ warn: number;
  /** How long they leave the player alone after a bite or an escape. */ peace: number;
  /** How long a wound stays open. */ heal: number;
  /** How fast hunger grows. */ hunger: number;
  /** How fast bad mud, fresh water and salt wear the player down. */ air: number;
  /** How many skins more, or fewer, the giant of New York looks under at night. */ lifts: number;
  /** The share of its meals that an animal still has after a death. */ kept: number;
}
export type ModeId = 'easy' | 'medium' | 'hard';
export const MODES: Record<ModeId, Mode & { name: string; blurb: string }> = {
  easy: { name: 'Easy', blurb: 'Hunters notice you later, and you heal faster.', sight: 0.85, warn: 1.3, peace: 1.25, heal: 0.8, hunger: 0.75, air: 0.75, lifts: -1, kept: 0.75 },
  medium: { name: 'Medium', blurb: 'Danger and hunger as they were meant to be.', sight: 1, warn: 1, peace: 1, heal: 1, hunger: 1, air: 1, lifts: 0, kept: 0.5 },
  hard: { name: 'Hard', blurb: 'Hunters strike sooner, and hunger comes faster.', sight: 1.15, warn: 0.8, peace: 0.75, heal: 1.2, hunger: 1.25, air: 1.25, lifts: 1, kept: 0.25 },
};
export const isMode = (v: unknown): v is ModeId => typeof v === 'string' && Object.hasOwn(MODES, v);
/** The numbers in force. */
export const mode: Mode & { id: ModeId } = { id: 'medium', ...MODES.medium };
export function setMode(id: ModeId): void { Object.assign(mode, MODES[id], { id }); }
/** How long before it strikes a hunter stops following and aims at one spot. All the time that an easier sea adds goes into this part, so that whoever moves early still gets away. */
export const locked = (usual: number, whole: number): number => (mode.warn > 1 ? usual + whole * (mode.warn - 1) : usual * mode.warn);
/** A smaller step in the same direction as `warn`, where a full one would change too much. */
export const lenient = (): number => 1 + (mode.warn - 1) * 0.4;
