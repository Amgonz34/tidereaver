/**
 * Battle state shapes + the lowest-level helpers shared across the engine.
 *
 * Design: the engine is a functional core. Modules MUTATE a `BattleState` in place and append to
 * `state.log` (a `CombatEvent[]`). The UI never reads engine internals — it renders the final
 * state and replays the event log for animation. State is kept JSON-friendly (plain objects /
 * arrays / records, no `Map`/`Set`) so the save system can snapshot it later.
 */
import type { Rng } from '@/core/rng';
import type { Boat, BossId, Card, KeywordId, StatusId } from '@/schema';
import type { CombatEvent, Side, UnitId } from './events';

/** Scripted boss state for the active side (only Thorn so far, §14). */
export interface BossState {
  kind: BossId;
}

/** A specific copy of a card definition inside a battle (duplicates allowed → unique instanceId). */
export interface CardInstance {
  instanceId: string;
  card: Card;
  upgradeLevel: number;
  /** Relic-granted stat bonuses applied when this card is next deployed (Locker's Key, Barnacled Heart). */
  deployBonus?: { attack?: number; health?: number };
}

/** Battle-scoped relic bookkeeping for one side (counters + once-per-battle flags). */
export interface RelicBattleState {
  /** Enemy crew this side has killed this battle (Cursed Powder Horn, Severed Hand). */
  killsThisBattle: number;
  /** Enemy crew this side has killed during its current turn (Severed Hand). */
  killsThisTurn: number;
  /** Black Flag: has the first Plunder of the battle already been doubled? */
  firstPlunderDone: boolean;
  /** Lucky Anchor: has the once-per-battle ship-damage reduction been spent? */
  firstShipDamageReduced: boolean;
  /** Barnacled Heart: has the first Resurface of the battle already granted its bonus? */
  firstResurfaceDone: boolean;
  /** Activated relic ids already used this battle (free, 1/battle). */
  usedActivated: string[];
  /** Boarding Plank: this side's attacks ignore the wall for the rest of this turn. */
  deadShotThisTurn: boolean;
}

/** A Poison/Stun/Curse instance riding on a unit. `duration` counts down; `Infinity` = battle-long. */
export interface StatusInstance {
  status: StatusId;
  value: number;
  duration: number;
}

/** A deployed crewmate on the board. Distinct from the `CardInstance` that summoned it. */
export interface CrewUnit {
  unitId: UnitId;
  side: Side;
  /** The card instance that was consumed to deploy this unit; returns to the Depths on death. */
  source: CardInstance;
  /** Convenience mirror of `source.card.id` — the crew identity (for consume-while-alive checks). */
  cardId: string;
  name: string;
  /** Current base attack (printed + permanent buffs). Curse etc. are applied at read-time. */
  attack: number;
  health: number;
  maxHealth: number;
  keywords: KeywordId[];
  row: number;
  col: number;
  /** Used its single action this turn. */
  hasActed: boolean;
  /** Summoning sickness — cannot attack the turn it was played (unless To Arms). */
  summonedThisTurn: boolean;
  /** On Guard active: negates the next damage instance AND cannot attack while active. */
  onGuard: boolean;
  /** Stun: misses this turn's action (set by the Stun keyword in the keyword phase). */
  skipTurn: boolean;
  statuses: StatusInstance[];
}

export interface SideState {
  side: Side;
  /** Source of truth for grid size / max ship HP / draw-per-turn (§11). */
  boat: Boat;
  shipHP: number;
  shipMaxHP: number;
  morale: number;
  moraleMax: number;
  /** How many turns THIS side has taken — drives its Morale curve. */
  turnsTaken: number;
  hand: CardInstance[];
  draw: CardInstance[];
  discard: CardInstance[];
  /** The Depths: dead crew cards land here; does not recycle automatically; emptied each battle. */
  depths: CardInstance[];
  units: Record<UnitId, CrewUnit>;
  /** Occupancy grid: `grid[row][col]` is a unitId or null. Row 0 is the front-most rank. */
  grid: (UnitId | null)[][];
  /** Accumulated "draw a card next turn" effects, consumed at the next turn start. */
  pendingDraws: number;
  /** Accumulated "gain Morale next turn" effects, added on top of the refill next turn. */
  pendingMorale: number;
  /** Weighted Dice: a card instance id guaranteed into the next draw (consumed on the next turn). */
  pinnedDraw?: string;
  /** Relic ids this side carries into battle (player only in practice; enemies carry none). */
  relics: string[];
  /** Battle-scoped relic counters/flags (see RelicBattleState). */
  relicState: RelicBattleState;
  /** Scripted boss state, if this side is a named boss (Thorn). */
  bossState?: BossState;
}

export interface BattleState {
  rng: Rng;
  /** Global turn counter (increments on every side's turn). */
  turn: number;
  active: Side;
  phase: 'setup' | 'active' | 'ended';
  winner: Side | null;
  player: SideState;
  enemy: SideState;
  log: CombatEvent[];
  nextUnitSeq: number;
  /** Injected id→card lookup for `summon`/`add_card` (keeps the engine content-free). */
  cardResolver?: (id: string) => Card | undefined;
}

export interface SideSetup {
  boat: Boat;
  /** Card definitions forming this side's deck (instantiated + shuffled by `createBattle`). */
  deck: readonly Card[];
  /** Starting ship HP (defaults to the boat's). The run passes its carried-over HP here. */
  shipHP?: number;
  /** Max ship HP (defaults to the boat's). The run passes boat HP + relic modifiers here. */
  shipMaxHP?: number;
  /** Relic ids carried into the battle (their in-combat hooks fire via the relic subsystem). */
  relics?: readonly string[];
  /** Boss id, if this side runs a scripted boss mechanic (Thorn). */
  boss?: BossId;
}

export interface CreateBattleOpts {
  rng: Rng;
  player: SideSetup;
  enemy: SideSetup;
  /** Optional id→card lookup enabling `summon`/`add_card` effects (injected from content). */
  cardResolver?: (id: string) => Card | undefined;
}

// --- helpers -----------------------------------------------------------------

export function emit(state: BattleState, event: CombatEvent): void {
  state.log.push(event);
}

export function sideOf(state: BattleState, side: Side): SideState {
  return side === 'player' ? state.player : state.enemy;
}

export function opponentSide(side: Side): Side {
  return side === 'player' ? 'enemy' : 'player';
}

function emptyGrid(rows: number, cols: number): (UnitId | null)[][] {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => null));
}

function makeSide(side: Side, setup: SideSetup, rng: Rng): SideState {
  const prefix = side === 'player' ? 'p' : 'e';
  const instances: CardInstance[] = setup.deck.map((card, i) => ({
    instanceId: `${prefix}i${i}`,
    card,
    upgradeLevel: 0,
  }));
  return {
    side,
    boat: setup.boat,
    shipHP: setup.shipHP ?? setup.boat.shipHP,
    shipMaxHP: setup.shipMaxHP ?? setup.boat.shipHP,
    morale: 0,
    moraleMax: 0,
    turnsTaken: 0,
    hand: [],
    draw: rng.shuffle(instances),
    discard: [],
    depths: [],
    units: {},
    grid: emptyGrid(setup.boat.grid.rows, setup.boat.grid.cols),
    pendingDraws: 0,
    pendingMorale: 0,
    relics: [...(setup.relics ?? [])],
    relicState: {
      killsThisBattle: 0,
      killsThisTurn: 0,
      firstPlunderDone: false,
      firstShipDamageReduced: false,
      firstResurfaceDone: false,
      usedActivated: [],
      deadShotThisTurn: false,
    },
    bossState: setup.boss ? { kind: setup.boss } : undefined,
  };
}

/** Build a battle in the `setup` phase. Call `startBattle` (battle.ts) to begin turn 1. */
export function createBattle(opts: CreateBattleOpts): BattleState {
  return {
    rng: opts.rng,
    turn: 0,
    active: 'player', // player always takes the first turn (RULES.playerTakesFirstTurn)
    phase: 'setup',
    winner: null,
    player: makeSide('player', opts.player, opts.rng),
    enemy: makeSide('enemy', opts.enemy, opts.rng),
    log: [],
    nextUnitSeq: 0,
    cardResolver: opts.cardResolver,
  };
}
