/**
 * The targeting rule (§4) — universal, applies to both sides.
 *
 * - Attacks hit the front-most OCCUPIED row; within it the attacker freely chooses a target.
 * - If the front row is empty but a back row has crew, that row becomes targetable.
 * - If a side has no crew at all, its ship becomes targetable.
 * - Crew are the wall: the ship can't be hit while any crew protect the targetable row.
 * - Exception: Dead Shot ignores all of the above (any crew, or the ship, directly).
 */
import { hullTargetable, type CrewUnit, type SideState } from './state';
import { frontMostOccupiedRow, livingUnits, unitsInRow } from './board';

export interface TargetingOpts {
  deadShot?: boolean;
}

/** Crew the attacker may legally hit on the defending side. */
export function targetableUnits(defender: SideState, opts: TargetingOpts = {}): CrewUnit[] {
  if (opts.deadShot) return livingUnits(defender);
  const row = frontMostOccupiedRow(defender);
  return row === null ? [] : unitsInRow(defender, row);
}

/** Whether the defending ship may be hit. */
export function canTargetShip(defender: SideState, opts: TargetingOpts = {}): boolean {
  if (defender.noShip) return false; // §13 monster groups / solo beasts have no hull — only the creatures
  if (!hullTargetable(defender)) return false; // Wraith intangible phase: the ghost hull can't be touched
  if (opts.deadShot) return true;
  return livingUnits(defender).length === 0;
}
