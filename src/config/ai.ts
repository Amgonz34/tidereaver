/**
 * AI difficulty profiles — the tunable knob for ENEMY smartness (the player auto-player is a separate,
 * harness-only thing). A profile parameterizes how cleverly the enemy AI plays; profiles are TIERED
 * (dumb fodder → clever bosses). The effective profile for an encounter is:
 *
 *   resolveAiLevel(act, tier, encounterOverride?, difficulty)
 *     = clamp((encounterOverride ?? zoneBaseLevel(act, tier)) + difficultyOffset(difficulty), 0, MAX)
 *
 * So there are four layers, exactly as the designer asked: a per-zone base table, a per-encounter
 * override (behind-the-scenes), and a global Easy/Normal/Hard that scales everything up or down — and
 * the base table escalates by act so the game gets cleverer as it advances.
 *
 * This module is DATA ONLY and imports nothing from `core` (so `core/combat/state` can depend on the
 * `AiProfile` type without a cycle). The behaviours these flags gate live in `core/ai/simpleAI.ts`.
 */

import type { Boat, Card } from '@/schema';

export type Difficulty = 'easy' | 'normal' | 'hard';
export type EncounterTier = 'skirmish' | 'bounty' | 'reckoning';

export interface AiProfile {
  /** 0..MAX, for reference/scaling and debugging. */
  level: number;
  name: string;
  /** Attack target choice: front-most (dumb) / lowest-health kills / lethal-aware optimal. */
  attackTargeting: 'naive' | 'threat' | 'lethal';
  /** Damage-command target choice: front-most / smart (kill or burn the hull through a thin wall). */
  commandTargeting: 'naive' | 'smart';
  /** Crew deployment: cheapest body / highest-value body. */
  deploy: 'cheapest' | 'value';
  useDamageCommands: boolean;
  useDebuffCommands: boolean;
  useBuffCommands: boolean;
  /** Hold a damage command if spending it now wastes a guaranteed kill next turn. */
  holdForLethal: boolean;
  /** Commit everything to the player ship when it can be killed this turn (wall down / Dead Shot). */
  recognizeLethal: boolean;
  /** 0..1 chance to pick a random legal action/target instead of the best one (deterministic via rng). */
  mistakeChance: number;
  /** 0..1 bias toward burning the ship vs. methodical board control. */
  aggression: number;
}

/** GRUNT (level 1) is deliberately ≈ the AI's behaviour before profiles existed, so NORMAL is unchanged. */
export const PROFILES: AiProfile[] = [
  {
    level: 0, name: 'BRUTE',
    attackTargeting: 'naive', commandTargeting: 'naive', deploy: 'cheapest',
    useDamageCommands: false, useDebuffCommands: false, useBuffCommands: false,
    holdForLethal: false, recognizeLethal: false, mistakeChance: 0.35, aggression: 0.4,
  },
  {
    level: 1, name: 'GRUNT',
    attackTargeting: 'threat', commandTargeting: 'smart', deploy: 'cheapest',
    useDamageCommands: true, useDebuffCommands: true, useBuffCommands: true,
    holdForLethal: false, recognizeLethal: false, mistakeChance: 0, aggression: 0.5,
  },
  {
    level: 2, name: 'CUNNING',
    attackTargeting: 'threat', commandTargeting: 'smart', deploy: 'value',
    useDamageCommands: true, useDebuffCommands: true, useBuffCommands: true,
    holdForLethal: true, recognizeLethal: true, mistakeChance: 0, aggression: 0.55,
  },
  {
    level: 3, name: 'APEX',
    attackTargeting: 'lethal', commandTargeting: 'smart', deploy: 'value',
    useDamageCommands: true, useDebuffCommands: true, useBuffCommands: true,
    holdForLethal: true, recognizeLethal: true, mistakeChance: 0, aggression: 0.65,
  },
];

const MAX_LEVEL = PROFILES.length - 1;

/** Default profile when none is resolved (e.g. a battle created without act/difficulty context). */
export const DEFAULT_AI_PROFILE: AiProfile = PROFILES[1]!; // GRUNT

/** The default global difficulty for a fresh run (architected for a run-start picker later). */
export const DEFAULT_DIFFICULTY: Difficulty = 'normal';

/**
 * Per-zone base AI level (the main designer knob). Tiered within a zone (skirmish < bounty < boss) and
 * escalating by act so the game gets cleverer as it advances. Tune freely.
 */
export function zoneBaseLevel(act: number, tier: EncounterTier): number {
  const byTier: Record<EncounterTier, number> =
    act <= 1
      ? { skirmish: 1, bounty: 2, reckoning: 2 } // Act 1 — GRUNT fodder, CUNNING elites/boss
      : act === 2
        ? { skirmish: 2, bounty: 2, reckoning: 3 } // Act 2 — CUNNING fodder, APEX boss
        : { skirmish: 2, bounty: 3, reckoning: 3 }; // Act 3 — CUNNING fodder, APEX elites + boss
  return byTier[tier];
}

/** Global difficulty shifts every enemy's effective level up or down. */
export function difficultyOffset(difficulty: Difficulty): number {
  return difficulty === 'easy' ? -1 : difficulty === 'hard' ? 1 : 0;
}

const clamp = (n: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, n));

// --- difficulty STAT scalar --------------------------------------------------
//
// AI cleverness is an asymmetric knob: dumber play makes the game clearly easier, but smarter play
// can't push much HARDER — the player's wall+ship defense resists it. So a SECOND layer scales enemy
// stats with global difficulty (HP + attack + command damage). Normal is exactly 1.0 (no change to the
// hand-tuned balance); Easy softens the numbers a touch, Hard gives the late game real teeth. This is
// applied caller-side to the enemy's cards + boat, so the combat engine stays pure (receives scaled
// data, like it receives the resolved AiProfile).

export interface StatScale {
  hp: number;
  attack: number;
}

export function difficultyStatScale(difficulty: Difficulty): StatScale {
  return difficulty === 'easy'
    ? { hp: 0.9, attack: 0.9 }
    : difficulty === 'hard'
      ? { hp: 1.15, attack: 1.1 } // small per-battle bump — it COMPOUNDS hard over a full run
      : { hp: 1, attack: 1 };
}

const scaleStat = (n: number, mult: number): number => (mult === 1 ? n : Math.max(1, Math.round(n * mult)));

/** Scale one enemy card's combat stats (crew bodies, command damage) by the difficulty scalar. */
export function scaleEnemyCard(card: Card, scale: StatScale): Card {
  if (scale.hp === 1 && scale.attack === 1) return card;
  if (card.type === 'crewmate') {
    return { ...card, attack: scaleStat(card.attack, scale.attack), health: scaleStat(card.health, scale.hp) };
  }
  if (card.type === 'command') {
    return {
      ...card,
      effects: card.effects.map((e) =>
        e.action === 'damage' && e.value != null ? { ...e, value: scaleStat(e.value, scale.attack) } : e,
      ),
    };
  }
  return card;
}

/** Scale an enemy boat's ship/boss HP by the difficulty scalar. */
export function scaleEnemyBoat(boat: Boat, scale: StatScale): Boat {
  return scale.hp === 1 ? boat : { ...boat, shipHP: scaleStat(boat.shipHP, scale.hp) };
}

/** Resolve the effective AI profile for an encounter, combining all four knob layers. */
export function resolveAiProfile(
  act: number,
  tier: EncounterTier,
  encounterOverride: number | undefined,
  difficulty: Difficulty,
): AiProfile {
  const base = encounterOverride ?? zoneBaseLevel(act, tier);
  const level = clamp(base + difficultyOffset(difficulty), 0, MAX_LEVEL);
  return PROFILES[level]!;
}
