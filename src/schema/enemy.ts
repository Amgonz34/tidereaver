/**
 * Enemy formation schema (§13). Enemies follow the EXACT same targeting/placement/grid rules as
 * the player (fully symmetric engine). Formations differ in structure, AI, and whether they have
 * a deck and/or a ship layer.
 *
 * Kept deliberately loose during scaffold — per-type structure (stat blocks, decks) is §17 work.
 */
import type { Card } from './card';
import type { Boat, GridSize } from './boat';

export const FORMATION_TYPES = [
  'solo_simple', // single unit, direct HP, no ship/crew layer; randomized action pool
  'solo_complex', // plays like a large ship; its "crew" are parts of itself (e.g. Kraken tentacles)
  'dinghy', // small ship: 1–2 crew, low ship HP, very few simple cards
  'ship', // full mirror of the player: deck, Morale, crew grid, ship HP
  'monster_group', // 2–4 separate creatures on the grid, no ship layer; randomized action pool
] as const;
export type FormationType = (typeof FORMATION_TYPES)[number];

export interface EnemyFormation {
  id: string;
  name: string;
  type: FormationType;
  art: string;
  /** Present for ship-like formations (`dinghy`/`ship`/`solo_complex`). */
  grid?: GridSize;
  shipHP?: number;
  drawPerTurn?: number;
  /** Enemy-only deck (separate from player pools); present for deck-driven formations. */
  deck?: Card[];
  /** Flagged-for-design stub not yet statted (§17). */
  placeholder?: boolean;
}

/** Named boss with a scripted signature mechanic (§14). Currently only Act 1's Thorn. */
export type BossId = 'thorn';

/** A concrete combat encounter behind a map node: an enemy ship + its deck, at a difficulty tier. */
export interface Encounter {
  id: string;
  name: string;
  tier: 'skirmish' | 'bounty' | 'reckoning';
  boat: Boat;
  deck: Card[];
  /** Set on Reckoning bosses to run their signature mechanic (e.g. Thorn's "Lockdown"). */
  boss?: BossId;
}
