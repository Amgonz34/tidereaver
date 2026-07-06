/**
 * Damage application primitives (§4). These apply a single instance of damage to a unit or ship.
 * Whether a defender retaliates is orchestrated in battle.ts `attack()` (a second application back
 * onto the attacker), gated by RULES.combatRetaliation — these helpers stay direction-agnostic.
 */
import { emit, hullTargetable, opponentSide, type BattleState, type CrewUnit, type SideState } from './state';
import { livingUnits, removeUnit } from './board';
import { sendToDepths } from './piles';
import { fireTriggers } from './triggers';
import { onUnitDeathRelics, recordKill, reduceShipDamage } from './relicHooks';
import { krakenOnBodyDamaged } from './boss';

/**
 * Apply `amount` damage to a crew unit. On Guard negates the whole instance (and is consumed).
 * Lethal damage kills the unit: it leaves the board and its card goes to the Depths.
 */
export function dealDamageToUnit(
  state: BattleState,
  side: SideState,
  unit: CrewUnit,
  amount: number,
): void {
  if (amount <= 0) return;

  if (unit.onGuard) {
    unit.onGuard = false;
    emit(state, { type: 'guard_negated', unitId: unit.unitId });
    return;
  }

  unit.health -= amount;
  emit(state, {
    type: 'damage',
    target: { kind: 'unit', id: unit.unitId },
    amount,
    remaining: Math.max(0, unit.health),
  });

  if (unit.health <= 0) killUnit(state, side, unit);
}

/** Kill a unit outright (lethal damage or a `destroy` effect): board → Depths. */
export function killUnit(state: BattleState, side: SideState, unit: CrewUnit): void {
  removeUnit(side, unit.unitId);
  sendToDepths(side, unit.source);
  recordKill(state, side, unit); // credit the killer for relic counters (Cursed Powder Horn, Ghost Light, …)
  onUnitDeathRelics(state, side, unit); // Old Compass: promote the back row into the breach
  emit(state, {
    type: 'death',
    side: side.side,
    unitId: unit.unitId,
    cardId: unit.cardId,
    art: unit.source.card.art,
    row: unit.row,
    col: unit.col,
    toDepths: true,
  });
  // On-death triggers (Resurface etc.) fire now — the card is already in the Depths, so a
  // self-targeting return_from_depths can pull it back to the discard pile.
  fireTriggers(state, unit, 'on_death');

  // §13 no-ship formations (monster groups / solo beasts) have no hull: clearing the last creature
  // IS the kill. Check AFTER on-death triggers so a Resurface that re-fields the unit can save it.
  if (side.noShip && state.phase === 'active' && livingUnits(side).length === 0) {
    state.phase = 'ended';
    state.winner = opponentSide(side.side);
    emit(state, { type: 'battle_end', winner: state.winner });
  }
}

/** Apply `amount` damage to a side's ship. Reaching 0 ends the battle (permadeath at run level). */
export function dealDamageToShip(state: BattleState, side: SideState, amount: number): void {
  if (amount <= 0 || side.noShip) return; // no-ship formations have no hull to chip (spillover is wasted)
  if (!hullTargetable(side)) return; // Wraith intangible: spillover/effects can't reach the ghost hull
  const dealt = reduceShipDamage(state, side, amount); // Lucky Anchor softens the first hull hit
  if (dealt <= 0) return;
  side.shipHP -= dealt;
  emit(state, {
    type: 'damage',
    target: { kind: 'ship', side: side.side },
    amount: dealt,
    remaining: Math.max(0, side.shipHP),
  });
  if (side.shipHP <= 0 && state.phase === 'active') {
    state.phase = 'ended';
    state.winner = opponentSide(side.side);
    emit(state, { type: 'battle_end', winner: state.winner });
  }
  // Kraken wrath: re-summon a full tentacle wall when the body crosses 50%/25% (skipped if it just died).
  if (state.phase === 'active') krakenOnBodyDamaged(state, side);
}
