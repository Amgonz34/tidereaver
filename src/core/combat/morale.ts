/**
 * Morale curve (§3). Starts at MORALE_START on a side's first turn, grows by MORALE_GROWTH each of
 * that side's turns, capped at MORALE_CAP. Refills to the current max at the start of each turn.
 */
import { MORALE_START, MORALE_GROWTH, MORALE_CAP } from '@/config/constants';

/** Max Morale for a side that has taken `turnsTaken` turns (1-based: first turn → MORALE_START). */
export function moraleForTurn(turnsTaken: number): number {
  if (turnsTaken < 1) return 0;
  return Math.min(MORALE_CAP, MORALE_START + (turnsTaken - 1) * MORALE_GROWTH);
}
