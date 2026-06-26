/**
 * Status effects (§5): Poison, Stun, Curse. Statuses ride on a unit as `StatusInstance`s.
 *
 * - **Poison** — ticks (deals its total magnitude as damage) at the start of the affected unit's
 *   controller's turn.
 * - **Stun** — the unit misses its next action; the stun is consumed at that turn's start (it has
 *   "used up" the stun by missing) so the unit is free again next turn.
 * - **Curse** — a stacking flat debuff (currently expressed as −attack, read at attack time in
 *   keywords.ts `attackPower`). Lasts a set number of turns, then wears off.
 *
 * Finite `duration`s tick down at the affected unit's turn start; `Infinity` lasts the battle.
 */
import { emit, type BattleState, type CrewUnit, type SideState } from './state';
import { livingUnits } from './board';
import { dealDamageToUnit } from './damage';
import type { StatusId } from '@/schema';

/** Apply a status to a unit. `duration` omitted = lasts the whole battle. */
export function addStatus(
  state: BattleState,
  unit: CrewUnit,
  status: StatusId,
  value: number,
  duration?: number,
): void {
  unit.statuses.push({ status, value, duration: duration ?? Infinity });
  emit(state, { type: 'status_applied', unitId: unit.unitId, status, value, duration });
}

function sumStatus(unit: CrewUnit, status: StatusId): number {
  return unit.statuses.filter((s) => s.status === status).reduce((acc, s) => acc + s.value, 0);
}

/**
 * Resolve start-of-turn statuses for one side: tick Poison (can kill → fires on_death), consume
 * Stun into a one-turn skip, and decay finite durations. Run before the side's units act.
 */
export function processStartOfTurnStatuses(state: BattleState, side: SideState): void {
  // Poison ticks first — iterate a snapshot since a tick can kill the unit.
  for (const unit of [...livingUnits(side)]) {
    const poison = sumStatus(unit, 'poison');
    if (poison > 0) dealDamageToUnit(state, side, unit, poison);
  }

  // Survivors: consume Stun into a skip, then decay durations.
  for (const unit of livingUnits(side)) {
    const stunned = unit.statuses.some((s) => s.status === 'stun');
    unit.skipTurn = stunned;
    if (stunned) unit.statuses = unit.statuses.filter((s) => s.status !== 'stun');

    unit.statuses = unit.statuses
      .map((s) => ({ ...s, duration: s.duration === Infinity ? Infinity : s.duration - 1 }))
      .filter((s) => s.duration === Infinity || s.duration > 0);
  }
}
