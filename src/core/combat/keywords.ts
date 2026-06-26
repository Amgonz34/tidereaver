/**
 * Keyword logic that is INTRINSIC to combat resolution (targeting / damage / attack legality):
 * To Arms, On Guard, Dead Shot, and curse-adjusted attack power.
 *
 * The trigger/status-driven keywords (Poison, Stun, Curse application, Resurface, Plunder, Rally)
 * are layered on in the keyword phase via the effect resolver + triggers — this module only owns
 * what the attack step itself must know. The `skipTurn`/curse fields it reads are already on the
 * unit, so those keywords plug in without changing this file.
 */
import type { KeywordId } from '@/schema';
import type { CrewUnit } from './state';

export function hasKeyword(unit: CrewUnit, keyword: KeywordId): boolean {
  return unit.keywords.includes(keyword);
}

export function hasDeadShot(unit: CrewUnit): boolean {
  return hasKeyword(unit, 'dead_shot');
}

/** Effective attack: base attack minus the sum of active Curse magnitudes, floored at 0. */
export function attackPower(unit: CrewUnit): number {
  const curse = unit.statuses
    .filter((s) => s.status === 'curse')
    .reduce((sum, s) => sum + s.value, 0);
  return Math.max(0, unit.attack - curse);
}

export interface AttackCheck {
  ok: boolean;
  reason?: string;
}

/** Whether `unit` may take its Attack action right now. */
export function canAttack(unit: CrewUnit): AttackCheck {
  if (unit.hasActed) return { ok: false, reason: 'already acted this turn' };
  if (unit.skipTurn) return { ok: false, reason: 'stunned' };
  if (unit.onGuard) return { ok: false, reason: 'on guard (cannot attack while active)' };
  if (unit.summonedThisTurn && !hasKeyword(unit, 'to_arms')) {
    return { ok: false, reason: 'summoning sickness' };
  }
  return { ok: true };
}
