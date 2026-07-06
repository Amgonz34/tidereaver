/**
 * ACTIVATED relics (§8) — free, once per battle. Higher-level than relicHooks: these touch damage /
 * pile primitives, so they live in their own module (imported by battle.ts, never by damage.ts).
 *
 * Implemented:
 *   bilge_pump         — repair a chunk of your ship HP
 *   drumbeat_of_war    — grant On Guard to your whole crew
 *   cursed_powder_horn — deal damage to the enemy ship equal to enemy crew you've killed this battle
 *   boarding_plank     — your attacks ignore the wall (Dead Shot) for the rest of this turn
 *   lockers_key        — Resurface the best crew in your Depths (→ discard) with +1/+1
 *
 * Not yet implemented (need engine features that don't exist): old_compass (repositioning buff),
 * weighted_dice (draw rigging), life_boat (return-to-hand). They stay `placeholder` in content.
 */
import { HAND_CAP } from '@/config/constants';
import { emit, sideOf, type BattleState, type CardInstance, type CrewUnit, type SideState } from './state';
import type { Side } from './events';
import { livingUnits, removeUnit } from './board';
import { dealDamageToShip } from './damage';

const BILGE_PUMP_REPAIR = 6;
const LOCKERS_KEY_BUFF = 1;

/** The activated relic ids the engine knows how to resolve. */
export const ACTIVATED_RELIC_IDS = [
  'bilge_pump',
  'drumbeat_of_war',
  'cursed_powder_horn',
  'boarding_plank',
  'lockers_key',
  'life_boat',
  'weighted_dice',
] as const;
export type ActivatedRelicId = (typeof ACTIVATED_RELIC_IDS)[number];

function used(side: SideState, id: string): boolean {
  return side.relicState.usedActivated.includes(id);
}

/** Whether this relic would actually do something right now (so the UI can disable dead buttons). */
function isMeaningful(side: SideState, id: string): boolean {
  switch (id) {
    case 'bilge_pump':
      return side.shipHP < side.shipMaxHP;
    case 'drumbeat_of_war':
      return livingUnits(side).some((u) => !u.onGuard);
    case 'cursed_powder_horn':
      return side.relicState.killsThisBattle > 0;
    case 'boarding_plank':
      return !side.relicState.deadShotThisTurn;
    case 'lockers_key':
      return side.depths.some((c) => c.card.type === 'crewmate');
    case 'life_boat':
      return livingUnits(side).length > 0 && side.hand.length < HAND_CAP;
    case 'weighted_dice':
      return side.pinnedDraw === undefined && affordableDeckCard(side) !== undefined;
    default:
      return false;
  }
}

/** Highest-cost card in this side's draw+discard piles that it can currently afford to play. */
function affordableDeckCard(side: SideState): CardInstance | undefined {
  let best: CardInstance | undefined;
  for (const c of [...side.draw, ...side.discard]) {
    if (c.card.cost <= side.morale && (!best || c.card.cost > best.card.cost)) best = c;
  }
  return best;
}

/** Most-wounded own crew — Life Boat saves it. */
function mostWounded(side: SideState): CrewUnit | undefined {
  let best: CrewUnit | undefined;
  for (const u of livingUnits(side)) {
    if (!best || u.health < best.health) best = u;
  }
  return best;
}

/** Activated relics this side can use right now (owned, activated-type, unused, and meaningful). */
export function activatableRelics(state: BattleState, side: Side): string[] {
  const s = sideOf(state, side);
  return (ACTIVATED_RELIC_IDS as readonly string[]).filter(
    (id) => s.relics.includes(id) && !used(s, id) && isMeaningful(s, id),
  );
}

export function canActivateRelic(state: BattleState, side: Side, id: string): boolean {
  return activatableRelics(state, side).includes(id);
}

/** Best (highest stat-mass) crewmate card sitting in the Depths — Locker's Key's pick. */
function bestDepthsCrew(side: SideState): CardInstance | undefined {
  let best: CardInstance | undefined;
  let bestScore = -Infinity;
  for (const c of side.depths) {
    if (c.card.type !== 'crewmate') continue;
    const score = c.card.attack + c.card.health;
    if (score > bestScore) {
      best = c;
      bestScore = score;
    }
  }
  return best;
}

/** Use an activated relic. No-op (returns false) if it isn't currently usable. */
export function activateRelic(state: BattleState, side: Side, id: string): boolean {
  if (state.phase !== 'active' || state.active !== side) return false;
  if (!canActivateRelic(state, side, id)) return false;
  const s = sideOf(state, side);

  switch (id) {
    case 'bilge_pump': {
      s.shipHP = Math.min(s.shipMaxHP, s.shipHP + BILGE_PUMP_REPAIR);
      emit(state, { type: 'heal', target: { kind: 'ship', side }, amount: BILGE_PUMP_REPAIR, remaining: s.shipHP });
      break;
    }
    case 'drumbeat_of_war': {
      for (const u of livingUnits(s)) {
        if (!u.keywords.includes('on_guard')) u.keywords.push('on_guard');
        u.guardDown = false; // an explicit "guard everyone" overrides any earlier manual lower
        if (!u.onGuard) {
          u.onGuard = true;
          emit(state, { type: 'keyword_granted', unitId: u.unitId, keyword: 'on_guard' });
        }
      }
      break;
    }
    case 'cursed_powder_horn': {
      const foe = sideOf(state, side === 'player' ? 'enemy' : 'player');
      dealDamageToShip(state, foe, s.relicState.killsThisBattle);
      break;
    }
    case 'boarding_plank': {
      s.relicState.deadShotThisTurn = true;
      break;
    }
    case 'lockers_key': {
      const card = bestDepthsCrew(s);
      if (!card) return false;
      s.depths = s.depths.filter((c) => c.instanceId !== card.instanceId);
      card.deployBonus = {
        attack: (card.deployBonus?.attack ?? 0) + LOCKERS_KEY_BUFF,
        health: (card.deployBonus?.health ?? 0) + LOCKERS_KEY_BUFF,
      };
      s.discard.push(card);
      emit(state, { type: 'resurface', side, cardId: card.card.id });
      break;
    }
    case 'life_boat': {
      const unit = mostWounded(s);
      if (!unit) return false;
      removeUnit(s, unit.unitId);
      if (s.hand.length < HAND_CAP) s.hand.push(unit.source);
      else s.discard.push(unit.source);
      emit(state, { type: 'return_to_hand', side, unitId: unit.unitId, cardId: unit.cardId });
      break;
    }
    case 'weighted_dice': {
      const card = affordableDeckCard(s);
      if (!card) return false;
      s.pinnedDraw = card.instanceId;
      break;
    }
    default:
      return false;
  }

  s.relicState.usedActivated.push(id);
  emit(state, { type: 'relic_activated', side, relicId: id });
  return true;
}
