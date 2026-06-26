/** Shared test fixtures for the combat engine. Not a spec file (no `.test.` suffix). */
import type {
  ActivatedAction,
  Boat,
  Card,
  CommandCard,
  CrewmateCard,
  Effect,
  KeywordId,
  TargetSpec,
  TriggerMap,
} from '@/schema';
import { createRng } from '@/core/rng';
import {
  createBattle,
  placeUnit,
  type BattleState,
  type CrewUnit,
  type SideState,
} from '@/core/combat';

export function crew(
  id: string,
  attack: number,
  health: number,
  opts: {
    cost?: number;
    keywords?: KeywordId[];
    triggers?: TriggerMap;
    activatedAction?: ActivatedAction | null;
  } = {},
): CrewmateCard {
  return {
    id,
    name: id,
    type: 'crewmate',
    class: 'neutral',
    cost: opts.cost ?? 1,
    attack,
    health,
    keywords: opts.keywords ?? [],
    text: '',
    art: '',
    triggers: opts.triggers,
    activatedAction: opts.activatedAction ?? null,
  };
}

export function command(
  id: string,
  cost: number,
  effects: Effect[],
  targeting: TargetSpec | 'none' = 'none',
  keywords: KeywordId[] = [],
): CommandCard {
  return { id, name: id, type: 'command', class: 'neutral', cost, keywords, text: '', art: '', effects, targeting };
}

export function boat(
  grid: { rows: number; cols: number },
  shipHP = 30,
  drawPerTurn = 5,
): Boat {
  return { id: 'test_boat', name: 'Test Boat', grid, shipHP, drawPerTurn, art: '' };
}

export function makeBattle(
  opts: {
    playerDeck?: Card[];
    enemyDeck?: Card[];
    playerBoat?: Boat;
    enemyBoat?: Boat;
    seed?: number;
  } = {},
): BattleState {
  return createBattle({
    rng: createRng(opts.seed ?? 1),
    player: { boat: opts.playerBoat ?? boat({ rows: 1, cols: 2 }), deck: opts.playerDeck ?? [] },
    enemy: { boat: opts.enemyBoat ?? boat({ rows: 1, cols: 2 }), deck: opts.enemyDeck ?? [] },
  });
}

let seq = 0;

/** Place a unit directly onto a side for low-level board/targeting/damage tests (bypasses Morale). */
export function deploy(
  side: SideState,
  card: CrewmateCard,
  row: number,
  col: number,
  overrides: Partial<CrewUnit> = {},
): CrewUnit {
  const unit: CrewUnit = {
    unitId: `t${seq++}`,
    side: side.side,
    source: { instanceId: `s${seq}`, card, upgradeLevel: 0 },
    cardId: card.id,
    name: card.name,
    attack: card.attack,
    health: card.health,
    maxHealth: card.health,
    keywords: [...card.keywords],
    row: -1,
    col: -1,
    hasActed: false,
    summonedThisTurn: false,
    onGuard: card.keywords.includes('on_guard'),
    skipTurn: false,
    statuses: [],
    ...overrides,
  };
  placeUnit(side, unit, row, col);
  return unit;
}

/** Find a card instance in a side's hand by its definition id. */
export function handCardId(side: SideState, cardId: string): string {
  const inst = side.hand.find((ci) => ci.card.id === cardId);
  if (!inst) throw new Error(`hand has no card ${cardId}`);
  return inst.instanceId;
}
