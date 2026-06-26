/**
 * Scripted boss mechanics (§14). Currently only Act 1's Sea Admiral Augustus Thorn.
 *
 * Dependency-clean (imports state/board/spawn) so `battle.ts` can call these without a cycle. A side
 * only runs a mechanic if it carries `bossState` (set from the encounter).
 *
 * Thorn:
 *  - Starts the battle with his board ALREADY FULL of crew (a disciplined wall facing you from turn 1).
 *  - Signature "Lockdown": every 3rd turn of his, his whole crew gains On Guard (the shield). Because
 *    On Guard means "cannot attack while active", his line goes passive that turn — a recurring stall.
 */
import { emit, type BattleState, type SideState } from './state';
import { emptySlots, livingUnits, placeUnit } from './board';
import { makeUnit } from './spawn';

const SHIELD_EVERY_TURNS = 3;

/** Fill the boss's board from his deck at battle start, so he opens with a full wall. */
export function deployBossStartingBoard(state: BattleState, side: SideState): void {
  if (side.bossState?.kind !== 'thorn') return;
  for (const slot of emptySlots(side)) {
    const idx = side.draw.findIndex((ci) => ci.card.type === 'crewmate');
    if (idx < 0) break; // out of crew to field
    const inst = side.draw.splice(idx, 1)[0]!;
    const unit = makeUnit(state, side.side, inst);
    unit.summonedThisTurn = false; // they've been standing watch — not summoning-sick
    placeUnit(side, unit, slot.row, slot.col);
    emit(state, { type: 'crew_deployed', side: side.side, unitId: unit.unitId, cardId: unit.cardId, row: slot.row, col: slot.col });
  }
}

/** At the start of the boss side's turn, raise the shield if one is due (every 3rd turn). */
export function applyBossTurnStart(state: BattleState, side: SideState): void {
  if (side.bossState?.kind !== 'thorn') return;
  if (side.turnsTaken <= 0 || side.turnsTaken % SHIELD_EVERY_TURNS !== 0) return;

  let any = false;
  for (const unit of livingUnits(side)) {
    if (!unit.keywords.includes('on_guard')) unit.keywords.push('on_guard');
    unit.onGuard = true; // re-raise even if a previous shield was spent
    any = true;
  }
  if (any) emit(state, { type: 'boss_lockdown', side: side.side, which: side.turnsTaken / SHIELD_EVERY_TURNS });
}
