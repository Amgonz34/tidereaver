/**
 * Battle orchestrator — the turn loop and the player/controller-facing actions. Fully symmetric:
 * the same functions drive the player and the enemy (the AI is just another caller).
 *
 * Public flow:
 *   createBattle (state.ts) → startBattle → [ playCrew / playCommand / attack / activateUnit ]* →
 *   endTurn → (auto) next turn …
 *
 * This file owns turn structure, the embedded keywords (To Arms / On Guard / Dead Shot), and the
 * attack action incl. retaliation. The effect resolver (effects.ts), triggers (triggers.ts), and
 * statuses (status.ts) handle everything data-driven: command/ability effects and the keywords
 * Poison / Stun / Curse / Resurface / Plunder / Rally.
 */
import { HAND_CAP, MORALE_OPENING, RULES } from '@/config/constants';
import type { Side, UnitId } from './events';
import {
  emit,
  opponentSide,
  sideOf,
  type BattleState,
  type CardInstance,
} from './state';
import { emptySlots, isSlotEmpty, livingUnits, placeUnit } from './board';
import { applyPinnedDraw, drawCards, discardHand } from './piles';
import { moraleForTurn } from './morale';
import { processStartOfTurnStatuses } from './status';
import { canTargetShip, targetableUnits } from './targeting';
import { attackPower, canAttack, hasDeadShot, hasKeyword } from './keywords';
import { dealDamageToShip, dealDamageToUnit } from './damage';
import { applyEffects, legalChoices, type EffectTarget } from './effects';
import { fireTriggers } from './triggers';
import { makeUnit } from './spawn';
import {
  applyEndOfTurnRelics,
  applyTurnStartGuards,
  commandDamageBonus,
  consumeDoublePlunder,
  resetTurnRelicCounters,
  sideHasDeadShot,
  turnStartMoraleBonus,
} from './relicHooks';
import { applyBossTurnStart, deployEnemyStartingBoard } from './boss';

/** What an attack can be aimed at. */
export type AttackTarget = { kind: 'ship' } | { kind: 'unit'; unitId: UnitId };

function assertActive(state: BattleState, side: Side): void {
  if (state.phase !== 'active') throw new Error(`battle is not active (phase: ${state.phase})`);
  if (state.active !== side) throw new Error(`not ${side}'s turn (active: ${state.active})`);
}

/** Begin the active side's turn: grow+refill Morale, tick statuses, fire turn-start, draw a hand. */
function beginTurn(state: BattleState): void {
  const side = sideOf(state, state.active);
  state.turn += 1;
  side.turnsTaken += 1;

  resetTurnRelicCounters(side); // clear per-turn kill count + any expired Boarding Plank
  side.commandsThisTurn = 0; // refresh the cannon budget for captain commands

  side.moraleMax = moraleForTurn(side.turnsTaken);
  // Player-only opening floor: the human opens with a sturdier board (a 2-drop / two bodies) so the
  // enemy's starting vanguard can't instantly kill a lone 1-drop. The enemy keeps the plain curve.
  if (side.side === 'player' && side.turnsTaken === 1) side.moraleMax = Math.max(side.moraleMax, MORALE_OPENING);
  // bonus Morale from effects (pending) + passive relics (Spare Rations / Captain's Hat), on top of refill
  side.morale = side.moraleMax + side.pendingMorale + turnStartMoraleBonus(side);
  side.pendingMorale = 0;

  for (const unit of livingUnits(side)) {
    unit.hasActed = false;
    unit.summonedThisTurn = false; // survived to a new turn → no longer summoning-sick
  }

  emit(state, { type: 'turn_start', side: side.side, turn: side.turnsTaken, morale: side.morale });

  processStartOfTurnStatuses(state, side); // Poison ticks, Stun consumed into a skip, durations decay
  for (const unit of livingUnits(side)) fireTriggers(state, unit, 'on_turn_start');

  const count = side.boat.drawPerTurn + side.pendingDraws;
  side.pendingDraws = 0;
  applyPinnedDraw(side); // Weighted Dice: guarantee the pinned card into this draw
  drawCards(state, side, count);

  applyTurnStartGuards(state, side); // Iron Discipline: front-row crew gain On Guard
  applyBossTurnStart(state, side); // Thorn's Lockdown (full-crew On Guard, twice per fight)
}

/** Move from `setup` into turn 1 (the player's turn). */
export function startBattle(state: BattleState): void {
  if (state.phase !== 'setup') throw new Error(`startBattle: expected setup phase, got ${state.phase}`);
  state.phase = 'active';
  emit(state, { type: 'battle_start' });
  deployEnemyStartingBoard(state, state.enemy); // every enemy opens with crew (bosses full, others partial)
  beginTurn(state);
}

/** Play a crewmate card from hand into an empty slot. Returns the new unit's id. */
export function playCrew(
  state: BattleState,
  side: Side,
  instanceId: string,
  slot: { row: number; col: number },
): UnitId {
  assertActive(state, side);
  const s = sideOf(state, side);

  const idx = s.hand.findIndex((ci) => ci.instanceId === instanceId);
  if (idx < 0) throw new Error('playCrew: card not in hand');
  const inst = s.hand[idx];
  if (!inst) throw new Error('playCrew: card not in hand');
  if (inst.card.type !== 'crewmate') throw new Error('playCrew: card is not a crewmate');

  const card = inst.card;
  if (card.cost > s.morale) throw new Error('playCrew: not enough Morale');
  // Each drafted copy is its own card instance — you can field as many copies as you hold (a played
  // instance is still held out of the piles until it dies; duplicates of the same crew are allowed).
  if (!isSlotEmpty(s, slot.row, slot.col)) throw new Error('playCrew: slot is occupied or out of bounds');

  s.morale -= card.cost;
  emit(state, { type: 'morale_changed', side: s.side, morale: s.morale });

  s.hand.splice(idx, 1);
  const unit = makeUnit(state, side, inst);
  placeUnit(s, unit, slot.row, slot.col);

  emit(state, { type: 'card_played', side: s.side, cardId: card.id, cardName: card.name, cardType: 'crewmate', cost: card.cost });
  emit(state, {
    type: 'crew_deployed',
    side: s.side,
    unitId: unit.unitId,
    cardId: card.id,
    row: slot.row,
    col: slot.col,
  });
  fireTriggers(state, unit, 'on_play');
  return unit.unitId;
}

/** Play a Captain Command from hand. `chosen` is required when its targeting is a choose-spec. */
export function playCommand(
  state: BattleState,
  side: Side,
  instanceId: string,
  chosen?: EffectTarget,
): void {
  assertActive(state, side);
  const s = sideOf(state, side);

  const idx = s.hand.findIndex((ci) => ci.instanceId === instanceId);
  const inst = idx >= 0 ? s.hand[idx] : undefined;
  if (!inst) throw new Error('playCommand: card not in hand');
  if (inst.card.type !== 'command') throw new Error('playCommand: card is not a command');

  const card = inst.card;
  if (card.cost > s.morale) throw new Error('playCommand: not enough Morale');
  // Cannons gate how many commands fire per turn (in addition to Morale). undefined = unlimited.
  if (s.cannons !== undefined && s.commandsThisTurn >= s.cannons) throw new Error('playCommand: no cannon free this turn');

  s.commandsThisTurn += 1;
  s.morale -= card.cost;
  emit(state, { type: 'morale_changed', side: s.side, morale: s.morale });
  s.hand.splice(idx, 1);
  s.discard.push(inst); // commands resolve then go to discard (they recirculate; not the Depths)
  emit(state, { type: 'card_played', side: s.side, cardId: card.id, cardName: card.name, cardType: 'command', cost: card.cost });

  applyEffects(card.effects, { state, side, chosen, damageBonus: commandDamageBonus(s) });
}

/** A deployed crewmate takes its Attack action against a legal target. */
export function attack(
  state: BattleState,
  side: Side,
  attackerId: UnitId,
  target: AttackTarget,
): void {
  assertActive(state, side);
  const atkSide = sideOf(state, side);
  const attacker = atkSide.units[attackerId];
  if (!attacker) throw new Error('attack: no such attacker');

  const check = canAttack(attacker);
  if (!check.ok) throw new Error(`attack: ${check.reason}`);

  const defSide = sideOf(state, opponentSide(side));
  const deadShot = hasDeadShot(attacker) || sideHasDeadShot(atkSide); // Boarding Plank grants it side-wide this turn

  if (target.kind === 'ship') {
    if (!canTargetShip(defSide, { deadShot })) throw new Error('attack: ship is protected by crew');
  } else {
    const reachable = targetableUnits(defSide, { deadShot }).some((u) => u.unitId === target.unitId);
    if (!reachable) throw new Error('attack: target is not in the front-most occupied row');
  }

  emit(state, { type: 'attack', side: atkSide.side, attacker: attackerId, target: toEventTarget(target, defSide.side) });

  const power = attackPower(attacker);
  if (target.kind === 'ship') {
    dealDamageToShip(state, defSide, power); // ships have no attack — never retaliate
    fireTriggers(state, attacker, 'on_attack', { chosen: { kind: 'ship', side: defSide.side } });
  } else {
    const targetUnit = defSide.units[target.unitId];
    if (targetUnit) {
      // Capture retaliation BEFORE the defender can die, so a trade is simultaneous (both may fall).
      // If On Guard is up, the shield blocks the WHOLE exchange: the hit is negated AND there is no
      // retaliation (attacking a shield is no longer pure downside — you just pop the guard).
      const wasGuarded = targetUnit.onGuard;
      const retaliation = RULES.combatRetaliation && !wasGuarded ? attackPower(targetUnit) : 0;
      const chosen: EffectTarget = { kind: 'unit', unit: targetUnit, side: defSide.side };
      const targetHealthBefore = targetUnit.health;
      dealDamageToUnit(state, defSide, targetUnit, power);
      if (defSide.units[target.unitId] === undefined) {
        if (RULES.overkillSpillover) {
          const excess = power - Math.max(0, targetHealthBefore); // damage beyond the kill carries to the hull
          if (excess > 0) dealDamageToShip(state, defSide, excess);
        }
        fireTriggers(state, attacker, 'on_kill'); // Plunder — crew kills only, never ship damage
        if (consumeDoublePlunder(state, atkSide)) fireTriggers(state, attacker, 'on_kill'); // Black Flag: first Plunder twice
      }
      fireTriggers(state, attacker, 'on_attack', { chosen });
      if (retaliation > 0) dealDamageToUnit(state, atkSide, attacker, retaliation);
    }
  }

  attacker.hasActed = true; // one action per turn — the attacker is spent
}

/** A crewmate takes its activated (non-attack) action. `chosen` per the ability's targeting. */
export function activateUnit(
  state: BattleState,
  side: Side,
  unitId: UnitId,
  chosen?: EffectTarget,
): void {
  assertActive(state, side);
  const unit = sideOf(state, side).units[unitId];
  if (!unit) throw new Error('activateUnit: no such unit');
  const card = unit.source.card;
  if (card.type !== 'crewmate' || !card.activatedAction) {
    throw new Error('activateUnit: unit has no activated ability');
  }
  if (unit.hasActed) throw new Error('activateUnit: already acted this turn');
  if (unit.skipTurn) throw new Error('activateUnit: stunned');

  applyEffects(card.activatedAction.effects, { state, side, source: unit, chosen });
  unit.hasActed = true;
}

/** Whether an On Guard crew may spend its action to flip its shield right now. */
export function canToggleGuard(state: BattleState, side: Side, unitId: UnitId): boolean {
  const unit = sideOf(state, side).units[unitId];
  if (!unit) return false;
  return hasKeyword(unit, 'on_guard') && !unit.hasActed && !unit.skipTurn;
}

/** An On Guard crew spends its action to RAISE or LOWER its shield (drop it to attack next turn, or re-raise). */
export function toggleGuard(state: BattleState, side: Side, unitId: UnitId): void {
  assertActive(state, side);
  const unit = sideOf(state, side).units[unitId];
  if (!unit) throw new Error('toggleGuard: no such unit');
  if (!hasKeyword(unit, 'on_guard')) throw new Error('toggleGuard: unit is not On Guard');
  if (unit.hasActed) throw new Error('toggleGuard: already acted this turn');
  if (unit.skipTurn) throw new Error('toggleGuard: stunned');
  unit.onGuard = !unit.onGuard;
  unit.guardDown = !unit.onGuard; // a manual lower suppresses passive re-raises (Iron Discipline); a raise clears it
  unit.hasActed = true; // flipping the shield costs the unit's turn
  emit(state, { type: 'guard_toggled', unitId, on: unit.onGuard });
}

function toEventTarget(target: AttackTarget, defenderSide: Side) {
  return target.kind === 'ship'
    ? ({ kind: 'ship', side: defenderSide } as const)
    : ({ kind: 'unit', id: target.unitId } as const);
}

/** End the active side's turn: fire turn-end, discard the hand, hand control to the opponent. */
export function endTurn(state: BattleState, side: Side): void {
  if (state.phase === 'ended') return;
  assertActive(state, side);
  const s = sideOf(state, side);

  for (const unit of livingUnits(s)) fireTriggers(state, unit, 'on_turn_end');
  applyEndOfTurnRelics(state, s); // Severed Hand: +1 Morale next turn if you killed this turn
  if (RULES.endOfTurnHandDiscard) discardHand(state, s);
  emit(state, { type: 'turn_end', side: s.side });

  state.active = opponentSide(side);
  if (state.phase === 'active') beginTurn(state);
}

// --- query helpers (for UI / AI) ---------------------------------------------

/** Crew cards in hand the side can legally play right now (enough Morale + a free slot). */
export function playableCrew(state: BattleState, side: Side): CardInstance[] {
  const s = sideOf(state, side);
  if (emptySlots(s).length === 0) return [];
  return s.hand.filter((ci) => ci.card.type === 'crewmate' && ci.card.cost <= s.morale);
}

/** Command cards in hand the side can afford right now (Morale + a free cannon). */
export function playableCommands(state: BattleState, side: Side): CardInstance[] {
  const s = sideOf(state, side);
  if (s.cannons !== undefined && s.commandsThisTurn >= s.cannons) return []; // out of cannons this turn
  return s.hand.filter((ci) => ci.card.type === 'command' && ci.card.cost <= s.morale);
}

/** Targets the player must pick for a command in hand (empty when it auto-resolves). */
export function legalCommandTargets(state: BattleState, side: Side, instanceId: string): EffectTarget[] {
  const inst = sideOf(state, side).hand.find((ci) => ci.instanceId === instanceId);
  if (!inst || inst.card.type !== 'command') return [];
  return legalChoices(inst.card.targeting, state, side);
}

/** Whether a deployed unit can use its activated ability right now. */
export function canActivate(state: BattleState, side: Side, unitId: UnitId): boolean {
  const unit = sideOf(state, side).units[unitId];
  if (!unit) return false;
  const card = unit.source.card;
  return card.type === 'crewmate' && !!card.activatedAction && !unit.hasActed && !unit.skipTurn;
}

/** Targets the player must pick for a unit's activated ability (empty when it auto-resolves). */
export function legalActivateTargets(state: BattleState, side: Side, unitId: UnitId): EffectTarget[] {
  const unit = sideOf(state, side).units[unitId];
  if (!unit) return [];
  const card = unit.source.card;
  if (card.type !== 'crewmate' || !card.activatedAction) return [];
  return legalChoices(card.activatedAction.targeting, state, side);
}

/** Legal attack targets for `attackerId`, or `[]` if it cannot attack. */
export function legalAttackTargets(state: BattleState, side: Side, attackerId: UnitId): AttackTarget[] {
  const s = sideOf(state, side);
  const attacker = s.units[attackerId];
  if (!attacker || !canAttack(attacker).ok) return [];
  const def = sideOf(state, opponentSide(side));
  const deadShot = hasDeadShot(attacker) || sideHasDeadShot(s);
  const targets: AttackTarget[] = targetableUnits(def, { deadShot }).map((u) => ({
    kind: 'unit',
    unitId: u.unitId,
  }));
  if (canTargetShip(def, { deadShot })) targets.push({ kind: 'ship' });
  return targets;
}

export { HAND_CAP };
