/**
 * Core enums shared by every content schema (Card Schema §4).
 *
 * Each is a `const` array (the runtime source of truth, usable for validation/iteration)
 * paired with a derived union type.
 */

export const CLASS_IDS = ['blackbeard', 'burke', 'davy_jones', 'neutral', 'enemy'] as const;
export type ClassId = (typeof CLASS_IDS)[number];

/** The nine universal keywords (§5). Not class-locked — classes differ only in density. */
export const KEYWORD_IDS = [
  'poison',
  'stun',
  'to_arms',
  'on_guard',
  'resurface',
  'plunder',
  'rally',
  'curse',
  'dead_shot',
] as const;
export type KeywordId = (typeof KEYWORD_IDS)[number];

export const STATUS_IDS = ['poison', 'stun', 'curse'] as const;
export type StatusId = (typeof STATUS_IDS)[number];

export const TRIGGERS = [
  'on_play',
  'on_attack',
  'on_death',
  'on_kill',
  'on_turn_start',
  'on_turn_end',
] as const;
export type Trigger = (typeof TRIGGERS)[number];

export const WHENS = ['now', 'next_turn'] as const;
export type When = (typeof WHENS)[number];
