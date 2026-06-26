/**
 * Card schemas (Card Schema §1, §2, §6). Two shapes share the effect vocabulary and enums:
 *  - `CrewmateCard` — persistent board units with attack/health.
 *  - `CommandCard`  — instant-resolve Captain Commands.
 */
import type { ClassId, KeywordId, Trigger } from './ids';
import type { Effect, TargetSpec } from './effects';

/** Triggered effects keyed by when they fire. Omit triggers that don't apply. */
export type TriggerMap = Partial<Record<Trigger, Effect[]>>;

/** A crewmate's chosen non-attack action (heal/buff/debuff). Free; one action/turn total. */
export interface ActivatedAction {
  name: string;
  targeting: TargetSpec | 'none';
  effects: Effect[];
}

/** A single upgrade level expressed as deltas layered on the base card (§6). */
export interface UpgradeDelta {
  /** `"+1"`, `"-1"`, or an absolute number. */
  attack?: string | number;
  health?: string | number;
  cost?: string | number;
  addKeyword?: KeywordId;
  removeKeyword?: KeywordId;
  setText?: string;
  /** Append an effect to a named trigger (crewmate) or the command's effect list (`trigger: null`). */
  addEffect?: { trigger: Trigger | null; effect: Effect };
}

interface CardBase {
  /** Unique, stable, snake_case. Prefix by class: bb_/burke_/dj_/neutral_/enemy_. Never reused. */
  id: string;
  name: string;
  class: ClassId;
  /** Morale cost to play (≤ MORALE_CAP unless deliberately an outlier). */
  cost: number;
  keywords: KeywordId[];
  /** Player-facing display string (authored, not parsed). Kept in sync with effects by hand. */
  text: string;
  /** Asset path/key — swappable; placeholder for now. */
  art: string;
  /** Optional script-hook id (§5); null/omitted normally. */
  script?: string | null;
  /** Up to CARD_UPGRADE_CAP (+1 with Limes) delta levels, applied in order. */
  upgrades?: UpgradeDelta[];
}

export interface CrewmateCard extends CardBase {
  type: 'crewmate';
  /** Printed stats — upgrades/buffs modify runtime copies, never this source data. */
  attack: number;
  health: number;
  triggers?: TriggerMap;
  activatedAction?: ActivatedAction | null;
}

export interface CommandCard extends CardBase {
  type: 'command';
  /** Resolves immediately as an ordered list. No board persistence. */
  effects: Effect[];
  /** TargetSpec the UI prompts with, or `none` if fully automatic. */
  targeting: TargetSpec | 'none';
}

export type Card = CrewmateCard | CommandCard;
