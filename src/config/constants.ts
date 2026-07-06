/**
 * Single source of truth for globally-tunable values (Design Spec §18).
 *
 * NO magic numbers in logic — always import from here. The designer tunes these heavily.
 *
 * NOTE: boat-defined values (grid size, max ship HP, draw-per-turn) are intentionally NOT
 * here. The boat is their source of truth (§11) — see `src/content/boats.ts`.
 */

/** Absolute ceiling on hand size, regardless of boat/effects (§3, §18). */
export const HAND_CAP = 15;

/** Morale resource curve (§3). Refills to the current max at the start of each turn. */
export const MORALE_START = 1;
export const MORALE_GROWTH = 1;
export const MORALE_CAP = 6;
/**
 * First-turn Morale FLOOR (designer choice 2026-06-28). The opener gets at least this much so you can
 * field a sturdier turn-1 board (a 2-drop, or two bodies) instead of a lone fragile 1-drop that the
 * enemy's starting vanguard instantly kills. Only lifts turn 1 — the rest of the curve is unchanged.
 */
export const MORALE_OPENING = 2;

/** Printed crew stat sanity range, used by content validation (§4, §18). */
export const CREW_STAT_MIN = 1;
export const CREW_STAT_MAX = 8;

/** Draft — "Fitting Out Your Ship" (§7). Lean starting deck (designer choice 2026-06-28: 6). */
export const DRAFT_PICKS_MIN = 6;
export const DRAFT_PICKS_MAX = 15;
export const DRAFT_CHOICES = 3;

/** Choice counts for relics and rewards (§7, §8, §9). */
export const SIGNATURE_RELIC_CHOICES = 3;
export const POST_FIGHT_REWARD_CHOICES = 3;

/** Card upgrades (§10). The Limes relic raises the cap by `LIMES_UPGRADE_BONUS` at runtime. */
export const CARD_UPGRADE_CAP = 2;
export const LIMES_UPGRADE_BONUS = 1;

/** Number of acts with designed content (§9: 3 acts). Beat the final act's boss (the Wraith) to win. */
export const DESIGNED_ACTS = 3;

/** Default status durations (turns). Per-card values override these (§5, §18). */
export const STATUS_DEFAULTS = {
  /** Poison ticks at the start of the affected unit's controller's turn (timing flag). */
  poisonTicksAtControllerTurnStart: true,
  /** Stun lasts one full turn cycle; clears at the stunned unit's next turn start. */
  stunDurationTurns: 1,
  /** Curse lifetime used only when a card omits its own duration. */
  curseDurationTurns: 2,
} as const;

/** Crew card ↔ deployed unit relationship within a battle (designer choice — see RULES). */
export type CrewCardPolicy = 'consume-while-alive' | 'recirculate';

/** Engine rule toggles the designer wants to playtest (§18). */
export const RULES = {
  /** End of your turn: discard ALL unplayed cards (§3). Toggle for variant testing. */
  endOfTurnHandDiscard: true,
  /**
   * Combat retaliation. Spec §4 defines this OFF (attacker-only, offense-favored). Designer
   * override (2026-06-25): ON — a defending crewmate deals its attack back to the attacker when
   * hit (Hearthstone-style trades, both can die). Attacks on a SHIP never retaliate. On Guard blocks
   * the WHOLE exchange: a negated hit deals no damage AND triggers no retaliation (so attacking a
   * shield just pops the guard — no longer pure downside). Resolved in attack() (battle.ts).
   */
  combatRetaliation: true,
  /** The player always takes the first turn of every battle (§3). */
  playerTakesFirstTurn: true,
  /**
   * Overkill spillover (designer tuning, 2026-06-25 — was in the earlier prototype's design).
   * When an Attack action KILLS a defending crewmate, damage beyond that crew's health carries
   * through to the owning ship. Restores offense under retaliation: a perpetual crew wall no longer
   * makes the enemy ship unreachable — punching through chips the hull. Attack action only (not
   * retaliation, not spell/effect damage); On Guard still fully negates the hit (no kill → no spill).
   */
  overkillSpillover: true,
  /**
   * - `consume-while-alive`: a deployed crew's card is held OUT of the draw/discard piles until that
   *   unit dies (then it goes to the Depths). Each DRAFTED copy is its own instance, so you CAN field
   *   multiple copies of the same crew at once (one per copy you hold). ← current choice.
   * - `recirculate`: the card returns to discard on play and may be redrawn/replayed while the
   *   unit lives; one matching card goes to the Depths on death.
   */
  crewCardPolicy: 'consume-while-alive' as CrewCardPolicy,
} as const;

/** The system-wide draw-timing convention: "draw a card" grants it next turn (§3). */
export const DEFAULT_DRAW_WHEN = 'next_turn' as const;

/** Dev flag: unlock all captains and boats for testing (§0, §11). Ship value is `false`. */
export const DEV_UNLOCK_ALL = true;
