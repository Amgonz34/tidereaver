/**
 * Unit creation + token spawning. Shared by `battle.ts` (deploying a played card) and `effects.ts`
 * (the `summon` action). Kept here so the effect resolver can spawn tokens without importing
 * `battle.ts` (which would create a cycle).
 *
 * Spawned tokens deliberately do NOT fire `on_play` triggers — they're simple board pieces, and
 * routing triggers through here would couple this module back to the trigger/effect layer.
 */
import { emit, type BattleState, type CardInstance, type CrewUnit, type SideState } from './state';
import type { Side } from './events';
import type { Card, CrewmateCard } from '@/schema';
import { emptySlots, isSlotEmpty, placeUnit } from './board';

/** Build a CrewUnit from a card instance (applies one-time relic deploy bonuses). */
export function makeUnit(state: BattleState, side: Side, inst: CardInstance): CrewUnit {
  const card = inst.card as CrewmateCard; // caller guarantees type === 'crewmate'
  const keywords = [...card.keywords];
  const bonusAtk = inst.deployBonus?.attack ?? 0; // relic-granted (Locker's Key, Barnacled Heart)
  const bonusHp = inst.deployBonus?.health ?? 0;
  inst.deployBonus = undefined; // one-time: consumed on this deploy
  return {
    unitId: `${side === 'player' ? 'p' : 'e'}u${state.nextUnitSeq++}`,
    side,
    source: inst,
    cardId: card.id,
    name: card.name,
    attack: card.attack + bonusAtk,
    health: card.health + bonusHp,
    maxHealth: card.health + bonusHp,
    keywords,
    row: -1,
    col: -1,
    hasActed: false,
    summonedThisTurn: true,
    onGuard: keywords.includes('on_guard'), // a printed On Guard crew enters play guarded
    skipTurn: false,
    statuses: [],
  };
}

/** Spawn a crewmate token onto an empty slot (the `summon` effect). Returns the unit, or null. */
export function spawnToken(
  state: BattleState,
  side: SideState,
  card: Card,
  slot?: { row: number; col: number },
): CrewUnit | null {
  if (card.type !== 'crewmate') return null;
  const target = slot && isSlotEmpty(side, slot.row, slot.col) ? slot : emptySlots(side)[0];
  if (!target) return null;
  const inst: CardInstance = { instanceId: `tok_${card.id}_${state.nextUnitSeq}`, card, upgradeLevel: 0 };
  const unit = makeUnit(state, side.side, inst);
  placeUnit(side, unit, target.row, target.col);
  emit(state, { type: 'crew_deployed', side: side.side, unitId: unit.unitId, cardId: card.id, row: target.row, col: target.col });
  return unit;
}
