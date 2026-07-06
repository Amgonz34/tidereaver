/**
 * CombatEvent — the engine→UI seam.
 *
 * The combat engine resolves a turn SYNCHRONOUSLY and appends to a `CombatEvent[]` log. The UI
 * later *replays* that log to drive tween animations (slide/scale/shake/flash). The engine never
 * waits on animation, and the UI never inspects engine internals — it only reads these events.
 *
 * This is an initial vocabulary; it will grow as the engine lands (Phase 1). Adding a new event
 * variant is a non-breaking change for exhaustive consumers (TypeScript flags the missing case).
 */
import type { StatusId, KeywordId } from '@/schema';

export type Side = 'player' | 'enemy';

/** Stable per-battle id for a deployed crew unit (distinct from its source card id). */
export type UnitId = string;

/** A damage/heal recipient: a board unit or a side's ship. */
export type CombatTarget = { kind: 'unit'; id: UnitId } | { kind: 'ship'; side: Side };

export type CombatEvent =
  | { type: 'battle_start' }
  | { type: 'turn_start'; side: Side; turn: number; morale: number }
  | { type: 'turn_end'; side: Side }
  | { type: 'draw'; side: Side; cardId: string }
  | { type: 'card_played'; side: Side; cardId: string; cardName: string; cardType: 'crewmate' | 'command'; cost: number }
  | { type: 'crew_deployed'; side: Side; unitId: UnitId; cardId: string; row: number; col: number }
  | { type: 'attack'; side: Side; attacker: UnitId; target: CombatTarget }
  | { type: 'damage'; target: CombatTarget; amount: number; remaining: number }
  | { type: 'heal'; target: CombatTarget; amount: number; remaining: number }
  | { type: 'buff'; unitId: UnitId; attack?: number; health?: number }
  | { type: 'status_applied'; unitId: UnitId; status: StatusId; value?: number; duration?: number }
  | { type: 'keyword_granted'; unitId: UnitId; keyword: KeywordId }
  | { type: 'move_position'; unitId: UnitId; row: number; col: number }
  | { type: 'return_to_hand'; side: Side; unitId: UnitId; cardId: string } // a board crew bounced to hand
  | { type: 'death'; side: Side; unitId: UnitId; cardId: string; art: string; row: number; col: number; toDepths: boolean }
  | { type: 'resurface'; side: Side; cardId: string } // a card returned from the Depths to discard
  | { type: 'guard_negated'; unitId: UnitId } // On Guard absorbed a damage instance
  | { type: 'guard_toggled'; unitId: UnitId; on: boolean } // crew spent its action to raise/lower its shield
  | { type: 'reshuffle'; side: Side } // discard pile reshuffled into an empty draw pile
  | { type: 'morale_changed'; side: Side; morale: number }
  | { type: 'relic_activated'; side: Side; relicId: string } // an activated relic was used (free, 1/battle)
  | { type: 'relic_triggered'; side: Side; relicId: string } // a passive relic fired (Black Flag, etc.)
  | { type: 'boss_lockdown'; side: Side; which: number } // Thorn's Lockdown fired (which = 1 or 2)
  | { type: 'boss_phase'; side: Side; solid: boolean } // the Wraith turned solid (true) or faded to mist (false)
  | { type: 'battle_end'; winner: Side };

export type CombatEventType = CombatEvent['type'];
