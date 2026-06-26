/**
 * The structured effect vocabulary (Card Schema §3).
 *
 * Every structured effect is `{ action, target, ...params }`. The central effect resolver
 * (built in the combat-engine phase) interprets these against the battle context. A rare card
 * that can't be expressed here uses a `script` hook instead (§5).
 */
import type { KeywordId, StatusId, When } from './ids';

export const ACTION_IDS = [
  'damage',
  'heal',
  'repair_ship',
  'buff',
  'grant_keyword',
  'apply_status',
  'draw',
  'gain_morale',
  'summon',
  'return_to_hand',
  'return_from_depths',
  'move_position',
  'destroy',
  'add_card',
] as const;
export type ActionId = (typeof ACTION_IDS)[number];

export const TARGET_SPECS = [
  'self',
  'chosen',
  'ally_front_row',
  'ally_back_row',
  'ally_all',
  'ally_any',
  'ally_random',
  'enemy_front_choose',
  'enemy_front_all',
  'enemy_any',
  'enemy_all',
  'enemy_random',
  'enemy_random_any',
  'enemy_ship',
  'own_ship',
] as const;
export type TargetSpec = (typeof TARGET_SPECS)[number];

/** Where a crewmate is placed/moved. A rank (`front`/`back`), an index, or an explicit cell. */
export type SlotRef = 'front' | 'back' | number | { row: number; col: number };

/** Where `add_card` deposits a card. */
export type PileRef = 'hand' | 'draw' | 'discard';

/**
 * A single structured effect. Only the params relevant to `action` are set; the rest are
 * omitted. (Kept as one wide interface for ergonomic authoring; the resolver reads per-action.)
 */
export interface Effect {
  action: ActionId;
  target: TargetSpec;
  /** Generic magnitude: damage/heal/repair amount, draw/morale count, status magnitude, etc. */
  value?: number;
  /** Apply this effect this many times, re-resolving the target each pass (multi-hit; default 1). */
  times?: number;
  /** `buff` stat deltas (negative allowed). */
  attack?: number;
  health?: number;
  /** `grant_keyword`. */
  keyword?: KeywordId;
  /** `apply_status`. */
  status?: StatusId;
  /** Status/keyword lifetime in turns (omit = battle-permanent, per spec defaults). */
  duration?: number;
  /** Draw/morale timing — defaults to `next_turn` per the system-wide convention (§3). */
  when?: When;
  /** `summon`. */
  crewmateId?: string;
  count?: number;
  /** `summon` / `move_position` placement. */
  slot?: SlotRef;
  /** `add_card`. */
  cardId?: string;
  to?: PileRef;
}
