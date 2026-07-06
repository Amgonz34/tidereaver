/**
 * PASSIVE relic hooks (§8). Low-level, dependency-clean: imports only `state` + `board` so that
 * `damage.ts` and `battle.ts` can call these without an import cycle. Each hook is a no-op unless the
 * side actually carries the relic, so enemies (who hold none) are never affected.
 *
 * Activated relics (free, 1/battle) live in `relicActions.ts` — they need damage/pile primitives.
 *
 * Implemented here:
 *   spare_rations  · captains_hat  — start-of-turn Morale bonuses
 *   iron_discipline                — start-of-turn front-row On Guard
 *   lucky_anchor                   — first ship-damage instance reduced
 *   black_flag                     — first Plunder of the battle triggers twice
 *   severed_hand                   — killed ≥1 this turn → +1 Morale next turn
 *   ghost_light                    — enemy dies Cursed → draw an extra card next turn
 *   admirals_commission            — Captain Commands deal +1 damage
 *   barnacled_heart                — first Resurface returns with +0/+2
 */
import { emit, opponentSide, sideOf, type BattleState, type CrewUnit, type SideState } from './state';
import { frontMostOccupiedRow, unitsInRow } from './board';

export function hasRelic(side: SideState, id: string): boolean {
  return side.relics.includes(id);
}

/** Extra Morale this side gets at the start of its turn from passive relics (§8). */
export function turnStartMoraleBonus(side: SideState): number {
  let bonus = 0;
  if (hasRelic(side, 'spare_rations') && side.turnsTaken === 1) bonus += 1;
  if (hasRelic(side, 'captains_hat') && side.turnsTaken > 0 && side.turnsTaken % 3 === 0) bonus += 1;
  return bonus;
}

/** Iron Discipline: at the start of your turn, your front-row crew gain On Guard. */
export function applyTurnStartGuards(state: BattleState, side: SideState): void {
  if (!hasRelic(side, 'iron_discipline')) return;
  let any = false;
  for (const unit of unitsInRow(side, 0)) {
    if (unit.guardDown) continue; // the player deliberately lowered this — don't force it back up
    if (!unit.keywords.includes('on_guard')) unit.keywords.push('on_guard');
    if (!unit.onGuard) {
      unit.onGuard = true;
      emit(state, { type: 'keyword_granted', unitId: unit.unitId, keyword: 'on_guard' });
      any = true;
    }
  }
  if (any) emit(state, { type: 'relic_triggered', side: side.side, relicId: 'iron_discipline' });
}

/** Lucky Anchor: reduce the FIRST instance of ship damage each battle by a flat amount. */
export function reduceShipDamage(state: BattleState, side: SideState, amount: number): number {
  if (amount <= 0 || side.relicState.firstShipDamageReduced || !hasRelic(side, 'lucky_anchor')) return amount;
  side.relicState.firstShipDamageReduced = true;
  emit(state, { type: 'relic_triggered', side: side.side, relicId: 'lucky_anchor' });
  return Math.max(0, amount - LUCKY_ANCHOR_REDUCTION);
}

/** Black Flag: the first Plunder of the battle triggers twice. Returns true once (then latches). */
export function consumeDoublePlunder(state: BattleState, side: SideState): boolean {
  if (side.relicState.firstPlunderDone || !hasRelic(side, 'black_flag')) return false;
  side.relicState.firstPlunderDone = true;
  emit(state, { type: 'relic_triggered', side: side.side, relicId: 'black_flag' });
  return true;
}

/**
 * Record an enemy crew kill for relic counters. `deadSide` owns the unit that died, so the KILLER is
 * the opposite side. Drives Cursed Powder Horn / Severed Hand counters and Ghost Light's bonus draw.
 */
export function recordKill(state: BattleState, deadSide: SideState, dead: CrewUnit): void {
  const killer = sideOf(state, opponentSide(deadSide.side));
  killer.relicState.killsThisBattle += 1;
  killer.relicState.killsThisTurn += 1;
  const wasCursed = dead.statuses.some((s) => s.status === 'curse');
  if (wasCursed && hasRelic(killer, 'ghost_light')) {
    killer.pendingDraws += 1;
    emit(state, { type: 'relic_triggered', side: killer.side, relicId: 'ghost_light' });
  }
}

/**
 * Old Compass: when this side's front row is wiped out and a back row moves up to become front-most,
 * the newly-exposed crew gain a small permanent buff. Call from killUnit (after the board updates).
 */
export function onUnitDeathRelics(state: BattleState, side: SideState, dead: CrewUnit): void {
  if (dead.row !== 0 || !hasRelic(side, 'old_compass')) return;
  const newFront = frontMostOccupiedRow(side);
  if (newFront === null || newFront === 0) return; // the front row still stands → nobody moved up
  for (const u of unitsInRow(side, newFront)) {
    u.attack += OLD_COMPASS_BUFF;
    u.health += OLD_COMPASS_BUFF;
    u.maxHealth += OLD_COMPASS_BUFF;
    emit(state, { type: 'buff', unitId: u.unitId, attack: OLD_COMPASS_BUFF, health: OLD_COMPASS_BUFF });
  }
  emit(state, { type: 'relic_triggered', side: side.side, relicId: 'old_compass' });
}

/** Severed Hand: if this side killed at least one enemy this turn, gain +1 Morale next turn. */
export function applyEndOfTurnRelics(state: BattleState, side: SideState): void {
  if (hasRelic(side, 'severed_hand') && side.relicState.killsThisTurn > 0) {
    side.pendingMorale += 1;
    emit(state, { type: 'relic_triggered', side: side.side, relicId: 'severed_hand' });
  }
}

/** Reset per-turn relic counters at the start of a side's turn. */
export function resetTurnRelicCounters(side: SideState): void {
  side.relicState.killsThisTurn = 0;
  side.relicState.deadShotThisTurn = false;
}

/** Admiral's Commission: this side's Captain Commands deal +1 damage. */
export function commandDamageBonus(side: SideState): number {
  return hasRelic(side, 'admirals_commission') ? ADMIRALS_COMMISSION_BONUS : 0;
}

/** Whether this side's attacks currently ignore the wall (Boarding Plank, for the rest of the turn). */
export function sideHasDeadShot(side: SideState): boolean {
  return side.relicState.deadShotThisTurn;
}

/**
 * Barnacled Heart: the FIRST crewmate Resurfaced each battle comes back with +0/+2. Tags the card
 * instance so the bonus applies when it is next deployed. Call right after a successful Resurface.
 */
export function tagResurfaceBonus(state: BattleState, side: SideState, instanceId: string): void {
  if (side.relicState.firstResurfaceDone || !hasRelic(side, 'barnacled_heart')) return;
  side.relicState.firstResurfaceDone = true;
  const card = side.depths.find((c) => c.instanceId === instanceId) ?? side.discard.find((c) => c.instanceId === instanceId);
  if (card) {
    card.deployBonus = { attack: (card.deployBonus?.attack ?? 0), health: (card.deployBonus?.health ?? 0) + BARNACLED_HEART_HEALTH };
    emit(state, { type: 'relic_triggered', side: side.side, relicId: 'barnacled_heart' });
  }
}

// --- tunables ----------------------------------------------------------------
const LUCKY_ANCHOR_REDUCTION = 3;
const ADMIRALS_COMMISSION_BONUS = 1;
const BARNACLED_HEART_HEALTH = 2;
const OLD_COMPASS_BUFF = 1;
