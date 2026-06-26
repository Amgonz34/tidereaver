/**
 * Trigger dispatch (Card Schema §1 `triggers`). Fires a deployed crew's triggered effects at the
 * right moment by running them through the effect resolver.
 *
 *   on_play       — when the crewmate is played onto the board
 *   on_attack     — when it takes its Attack action (`chosen` = the thing it attacked)
 *   on_kill       — Plunder: when its attack kills an enemy crewmate (never on ship damage)
 *   on_death      — Resurface etc.: when it dies (the card is already in the Depths)
 *   on_turn_start / on_turn_end — while on the board, at its controller's turn boundaries
 */
import type { Trigger } from '@/schema';
import { applyEffects, type EffectTarget } from './effects';
import type { BattleState, CrewUnit } from './state';

export function fireTriggers(
  state: BattleState,
  unit: CrewUnit,
  trigger: Trigger,
  opts: { chosen?: EffectTarget } = {},
): void {
  const card = unit.source.card;
  if (card.type !== 'crewmate') return;
  const effects = card.triggers?.[trigger];
  if (!effects || effects.length === 0) return;
  applyEffects(effects, { state, side: unit.side, source: unit, chosen: opts.chosen });
}
