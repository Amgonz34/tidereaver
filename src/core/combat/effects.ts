/**
 * The effect resolver (Card Schema §3). Turns a structured `Effect` into concrete changes against
 * the battle: it resolves the `TargetSpec` to units/ships, then applies the `ActionId`. Triggers,
 * command cards, and activated abilities all run their effect lists through here.
 *
 * Effect damage does NOT trigger retaliation — only the Attack action does (battle.ts). That keeps
 * spells/abilities one-directional.
 */
import { DEFAULT_DRAW_WHEN, HAND_CAP } from '@/config/constants';
import type { Card, Effect, SlotRef, TargetSpec } from '@/schema';
import type { Side } from './events';
import { emit, hullTargetable, opponentSide, sideOf, type BattleState, type CardInstance, type CrewUnit, type SideState } from './state';
import { emptySlots, frontMostOccupiedRow, isSlotEmpty, livingUnits, moveUnit, removeUnit, unitsInRow } from './board';
import { dealDamageToShip, dealDamageToUnit, killUnit } from './damage';
import { drawCards } from './piles';
import { addStatus } from './status';
import { tagResurfaceBonus } from './relicHooks';
import { spawnToken } from './spawn';

export type EffectTarget =
  | { kind: 'unit'; unit: CrewUnit; side: Side }
  | { kind: 'ship'; side: Side };

export interface EffectContext {
  state: BattleState;
  /** Controller of the source (the side that "owns" this effect). */
  side: Side;
  /** The unit firing the effect, if any (crew triggers / activated abilities). */
  source?: CrewUnit;
  /** The target the player/AI picked, for `chosen` / `*_choose` / `*_any` specs. */
  chosen?: EffectTarget;
  /** Flat bonus added to this effect list's `damage` actions (Admiral's Commission on commands). */
  damageBonus?: number;
}

export function applyEffects(effects: readonly Effect[], ctx: EffectContext): void {
  for (const effect of effects) applyEffect(effect, ctx);
}

export function applyEffect(effect: Effect, ctx: EffectContext): void {
  const state = ctx.state;
  const me = sideOf(state, ctx.side);

  switch (effect.action) {
    case 'draw': {
      const n = effect.value ?? 1;
      if ((effect.when ?? DEFAULT_DRAW_WHEN) === 'now') drawCards(state, me, n);
      else me.pendingDraws += n;
      return;
    }
    case 'gain_morale': {
      const n = effect.value ?? 1;
      if ((effect.when ?? 'now') === 'now') {
        me.morale += n;
        emit(state, { type: 'morale_changed', side: me.side, morale: me.morale });
      } else {
        me.pendingMorale += n;
      }
      return;
    }
    case 'repair_ship':
      healShip(state, me, effect.value ?? 0);
      return;
    case 'return_from_depths':
      returnFromDepths(state, ctx);
      return;
    case 'summon':
      summon(state, me, effect);
      return;
    case 'add_card':
      addCardToPile(state, me, effect);
      return;
    default: {
      // `times` re-resolves the target each pass — so a random target re-rolls (multi-hit scatter).
      const times = Math.max(1, effect.times ?? 1);
      for (let i = 0; i < times; i++) {
        for (const t of resolveTargets(effect.target, ctx)) {
          if (t.kind === 'unit' && !isUnitAlive(state, t)) continue;
          applyToTarget(effect, t, ctx);
        }
      }
    }
  }
}

function applyToTarget(effect: Effect, t: EffectTarget, ctx: EffectContext): void {
  const state = ctx.state;
  const tside = sideOf(state, t.side);
  switch (effect.action) {
    case 'damage': {
      const dmg = (effect.value ?? 0) + (ctx.damageBonus ?? 0);
      if (t.kind === 'ship') dealDamageToShip(state, tside, dmg);
      else dealDamageToUnit(state, tside, t.unit, dmg);
      return;
    }
    case 'heal':
      if (t.kind === 'ship') healShip(state, tside, effect.value ?? 0);
      else healUnit(state, t.unit, effect.value ?? 0);
      return;
    case 'buff':
      if (t.kind === 'unit') buffUnit(state, t.unit, effect.attack ?? 0, effect.health ?? 0);
      return;
    case 'grant_keyword':
      if (t.kind === 'unit' && effect.keyword) grantKeyword(state, t.unit, effect.keyword);
      return;
    case 'apply_status':
      if (t.kind === 'unit' && effect.status) {
        addStatus(state, t.unit, effect.status, effect.value ?? 1, effect.duration);
      }
      return;
    case 'destroy':
      if (t.kind === 'unit') killUnit(state, tside, t.unit);
      return;
    case 'move_position':
      if (t.kind === 'unit') movePosition(state, tside, t.unit, effect.slot);
      return;
    case 'return_to_hand':
      if (t.kind === 'unit') returnToHand(state, tside, t.unit);
      return;
    default:
      return;
  }
}

// --- target resolution -------------------------------------------------------

export function resolveTargets(spec: TargetSpec, ctx: EffectContext): EffectTarget[] {
  const me = sideOf(ctx.state, ctx.side);
  const foeSide = opponentSide(ctx.side);
  const foe = sideOf(ctx.state, foeSide);
  const rng = ctx.state.rng;

  const units = (list: CrewUnit[], side: Side): EffectTarget[] =>
    list.map((unit) => ({ kind: 'unit', unit, side }));

  switch (spec) {
    case 'self':
      return ctx.source ? [{ kind: 'unit', unit: ctx.source, side: ctx.side }] : [];
    case 'chosen':
    case 'ally_any':
    case 'enemy_front_choose':
    case 'enemy_any':
      return ctx.chosen ? [ctx.chosen] : [];
    case 'ally_front_row':
      return units(unitsInRow(me, 0), ctx.side);
    case 'ally_back_row':
      return units(livingUnits(me).filter((u) => u.row >= 1), ctx.side);
    case 'ally_all':
      return units(livingUnits(me), ctx.side);
    case 'ally_random': {
      const list = livingUnits(me);
      return list.length ? [{ kind: 'unit', unit: rng.pick(list), side: ctx.side }] : [];
    }
    case 'enemy_front_all': {
      const row = frontMostOccupiedRow(foe);
      return row === null ? [] : units(unitsInRow(foe, row), foeSide);
    }
    case 'enemy_all':
      return units(livingUnits(foe), foeSide);
    case 'enemy_random': {
      const row = frontMostOccupiedRow(foe);
      if (row === null) return [];
      const list = unitsInRow(foe, row);
      return list.length ? [{ kind: 'unit', unit: rng.pick(list), side: foeSide }] : [];
    }
    case 'enemy_random_any': {
      const list = livingUnits(foe); // any row, ignoring the wall — for scatter/multi-hit
      return list.length ? [{ kind: 'unit', unit: rng.pick(list), side: foeSide }] : [];
    }
    case 'enemy_ship':
      return [{ kind: 'ship', side: foeSide }];
    case 'own_ship':
      return [{ kind: 'ship', side: ctx.side }];
    default:
      return [];
  }
}

/** Targets a player/AI may choose for a `targeting` spec (used by the UI to highlight). */
export function legalChoices(spec: TargetSpec | 'none', state: BattleState, side: Side): EffectTarget[] {
  const me = sideOf(state, side);
  const foeSide = opponentSide(side);
  const foe = sideOf(state, foeSide);
  const units = (list: CrewUnit[], s: Side): EffectTarget[] =>
    list.map((unit) => ({ kind: 'unit' as const, unit, side: s }));

  switch (spec) {
    case 'enemy_front_choose': {
      const row = frontMostOccupiedRow(foe);
      return row === null ? [] : units(unitsInRow(foe, row), foeSide);
    }
    case 'enemy_any': {
      // Dead-Shot reach offers the hull directly — but not while it's intangible (Wraith) or absent (no-ship).
      const ship: EffectTarget[] = hullTargetable(foe) && !foe.noShip ? [{ kind: 'ship', side: foeSide }] : [];
      return [...units(livingUnits(foe), foeSide), ...ship];
    }
    case 'ally_any':
      return units(livingUnits(me), side);
    default:
      return [];
  }
}

// --- action helpers ----------------------------------------------------------

function isUnitAlive(state: BattleState, t: EffectTarget): boolean {
  if (t.kind !== 'unit') return true;
  return sideOf(state, t.side).units[t.unit.unitId] !== undefined && t.unit.health > 0;
}

function healShip(state: BattleState, side: SideState, amount: number): void {
  if (amount <= 0) return;
  side.shipHP = Math.min(side.shipMaxHP, side.shipHP + amount);
  emit(state, { type: 'heal', target: { kind: 'ship', side: side.side }, amount, remaining: side.shipHP });
}

function healUnit(state: BattleState, unit: CrewUnit, amount: number): void {
  if (amount <= 0) return;
  unit.health = Math.min(unit.maxHealth, unit.health + amount);
  emit(state, { type: 'heal', target: { kind: 'unit', id: unit.unitId }, amount, remaining: unit.health });
}

function buffUnit(state: BattleState, unit: CrewUnit, attack: number, health: number): void {
  unit.attack = Math.max(0, unit.attack + attack);
  unit.health += health;
  unit.maxHealth += health;
  emit(state, { type: 'buff', unitId: unit.unitId, attack: attack || undefined, health: health || undefined });
}

function grantKeyword(state: BattleState, unit: CrewUnit, keyword: NonNullable<Effect['keyword']>): void {
  if (!unit.keywords.includes(keyword)) unit.keywords.push(keyword);
  if (keyword === 'on_guard') unit.onGuard = true;
  emit(state, { type: 'keyword_granted', unitId: unit.unitId, keyword });
}

/** Resolve a SlotRef against a side to a concrete empty cell, or null if none fits. */
function resolveSlot(side: SideState, ref: SlotRef | undefined): { row: number; col: number } | null {
  const empties = emptySlots(side);
  if (ref === undefined || ref === 'front') return empties.find((s) => s.row === 0) ?? empties[0] ?? null;
  if (ref === 'back') {
    const back = side.grid.length - 1;
    return empties.find((s) => s.row === back) ?? empties[0] ?? null;
  }
  if (typeof ref === 'number') return isSlotEmpty(side, 0, ref) ? { row: 0, col: ref } : null;
  return isSlotEmpty(side, ref.row, ref.col) ? { row: ref.row, col: ref.col } : null;
}

/** move_position: relocate a unit to the slot named by the effect's SlotRef. */
function movePosition(state: BattleState, side: SideState, unit: CrewUnit, ref: SlotRef | undefined): void {
  const dest = resolveSlot(side, ref);
  if (!dest) return;
  if (moveUnit(side, unit.unitId, dest.row, dest.col)) {
    emit(state, { type: 'move_position', unitId: unit.unitId, row: dest.row, col: dest.col });
  }
}

/** return_to_hand: bounce a board crew back to its controller's hand (replayable later). */
function returnToHand(state: BattleState, side: SideState, unit: CrewUnit): void {
  removeUnit(side, unit.unitId);
  if (side.hand.length < HAND_CAP) side.hand.push(unit.source);
  else side.discard.push(unit.source); // hand full → it recirculates instead of vanishing
  emit(state, { type: 'return_to_hand', side: side.side, unitId: unit.unitId, cardId: unit.cardId });
}

/** summon: spawn `count` crewmate tokens of `crewmateId` (needs an injected card resolver). */
function summon(state: BattleState, side: SideState, effect: Effect): void {
  const card = effect.crewmateId ? state.cardResolver?.(effect.crewmateId) : undefined;
  if (!card) return;
  const slot = typeof effect.slot === 'object' ? effect.slot : undefined;
  for (let i = 0; i < (effect.count ?? 1); i++) spawnToken(state, side, card, slot);
}

/** add_card: deposit a specific card into a pile (needs an injected card resolver). */
function addCardToPile(state: BattleState, side: SideState, effect: Effect): void {
  const card: Card | undefined = effect.cardId ? state.cardResolver?.(effect.cardId) : undefined;
  if (!card) return;
  const inst: CardInstance = { instanceId: `add_${card.id}_${state.nextUnitSeq++}`, card, upgradeLevel: 0 };
  const pile = effect.to ?? 'hand';
  if (pile === 'hand') {
    if (side.hand.length < HAND_CAP) side.hand.push(inst);
  } else if (pile === 'draw') side.draw.push(inst);
  else side.discard.push(inst);
}

/** Resurface: move the source unit's card from the controller's Depths to its discard pile. */
function returnFromDepths(state: BattleState, ctx: EffectContext): void {
  const unit = ctx.source;
  if (!unit) return;
  const side = sideOf(state, unit.side);
  const idx = side.depths.findIndex((ci) => ci.instanceId === unit.source.instanceId);
  if (idx < 0) return;
  const card = side.depths.splice(idx, 1)[0];
  if (!card) return;
  side.discard.push(card);
  tagResurfaceBonus(state, side, card.instanceId); // Barnacled Heart: first Resurface returns with +0/+2
  emit(state, { type: 'resurface', side: side.side, cardId: card.card.id });
}
