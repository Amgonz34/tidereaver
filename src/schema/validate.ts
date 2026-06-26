/**
 * Content integrity checks. Run over the assembled content (cards/boats) to catch authoring
 * mistakes early: duplicate ids, out-of-range costs/stats, and boats that would break invariants.
 * Returns a list of issues; `error`-level issues should fail a test/CI, `warn` are advisory.
 */
import { HAND_CAP, MORALE_CAP, CREW_STAT_MIN, CREW_STAT_MAX } from '@/config/constants';
import type { Card } from './card';
import type { Boat } from './boat';

export interface ValidationIssue {
  level: 'error' | 'warn';
  id: string;
  message: string;
}

export interface ContentInput {
  cards: readonly Card[];
  boats: readonly Boat[];
}

export function validateContent(input: ContentInput): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const seen = new Set<string>();

  for (const card of input.cards) {
    if (seen.has(card.id)) {
      issues.push({ level: 'error', id: card.id, message: 'duplicate card id' });
    }
    seen.add(card.id);

    if (card.cost < 0 || card.cost > MORALE_CAP) {
      issues.push({ level: 'warn', id: card.id, message: `cost ${card.cost} outside 0..${MORALE_CAP}` });
    }

    if (card.type === 'crewmate') {
      if (card.attack < CREW_STAT_MIN || card.attack > CREW_STAT_MAX) {
        issues.push({ level: 'warn', id: card.id, message: `attack ${card.attack} outside ${CREW_STAT_MIN}..${CREW_STAT_MAX}` });
      }
      if (card.health < CREW_STAT_MIN || card.health > CREW_STAT_MAX) {
        issues.push({ level: 'warn', id: card.id, message: `health ${card.health} outside ${CREW_STAT_MIN}..${CREW_STAT_MAX}` });
      }
    }
  }

  for (const boat of input.boats) {
    if (boat.drawPerTurn > HAND_CAP) {
      issues.push({ level: 'error', id: boat.id, message: `drawPerTurn ${boat.drawPerTurn} exceeds HAND_CAP ${HAND_CAP}` });
    }
    if (boat.grid.rows < 1 || boat.grid.cols < 1) {
      issues.push({ level: 'error', id: boat.id, message: 'grid must be at least 1x1' });
    }
    if (boat.shipHP <= 0) {
      issues.push({ level: 'error', id: boat.id, message: 'shipHP must be positive' });
    }
  }

  return issues;
}
