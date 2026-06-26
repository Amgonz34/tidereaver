/**
 * Battle ↔ view bridge. Holds the authoritative `BattleState` in a ref (the engine mutates it),
 * forces re-renders on change, runs a single unified target-selection flow for every player action
 * (deploy a crew, play a command, attack, use an ability), drives the enemy turn imperatively on a
 * cancellable timer, and turns new `CombatEvent`s into transient FX flags.
 *
 * The engine stays the source of truth; this hook is the only React-aware glue around it.
 */
import { useEffect, useReducer, useRef, useState } from 'react';
import { createRng } from '@/core/rng';
import {
  activatableRelics,
  activateRelic,
  activateUnit,
  attack,
  canActivate,
  createBattle,
  emptySlots,
  endTurn,
  legalActivateTargets,
  legalAttackTargets,
  legalCommandTargets,
  livingUnits,
  playCommand,
  playCrew,
  playableCommands,
  playableCrew,
  startBattle,
  type BattleState,
  type EffectTarget,
  type Side,
  type UnitId,
} from '@/core/combat';
import { enemyStep } from '@/core/ai';
import { cardById } from '@/content';
import type { Boat, BossId, Card } from '@/schema';

/** Safe id→card lookup for summon/add_card effects (cardById throws on unknown ids). */
function resolveCardSafe(id: string): Card | undefined {
  try {
    return cardById(id);
  } catch {
    return undefined;
  }
}

const FX_MS = 400;
const ENEMY_STEP_MS = 750;
const DEATH_MS = 500;
const ENEMY_TOAST_MS = 1500;

/** A transient announcement of what the enemy just played (card/command name). */
export interface EnemyToast {
  id: number;
  name: string;
  kind: 'crewmate' | 'command';
}

/** A fading death sprite left in a dead unit's cell for the death animation. */
export interface Ghost {
  id: number;
  side: Side;
  art: string;
  row: number;
  col: number;
}

export type FxMap = Record<string, string>;

export interface BattleConfig {
  player: { boat: Boat; deck: Card[]; shipHP?: number; shipMaxHP?: number; relics?: string[] };
  enemy: { boat: Boat; deck: Card[]; boss?: BossId };
}

export interface BattleResult {
  winner: Side;
  playerShipHP: number;
}

export function shipFxKey(side: Side): string {
  return `ship_${side}`;
}

type Selection =
  | { type: 'deploy'; instanceId: string }
  | { type: 'command'; instanceId: string }
  | { type: 'attack'; unitId: UnitId }
  | { type: 'ability'; unitId: UnitId }
  | null;

export function useBattle(config: BattleConfig) {
  const [, force] = useReducer((c: number) => c + 1, 0);
  const stateRef = useRef<BattleState | null>(null);
  const enemyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [selection, setSelection] = useState<Selection>(null);
  const [fx, setFx] = useState<FxMap>({});
  const [ghosts, setGhosts] = useState<Ghost[]>([]);
  const ghostSeq = useRef(0);
  const [enemyToast, setEnemyToast] = useState<EnemyToast | null>(null);
  const toastSeq = useRef(0);
  const seenLog = useRef(0);

  const bump = () => force();

  function clearEnemyTimer() {
    if (enemyTimer.current) {
      clearTimeout(enemyTimer.current);
      enemyTimer.current = null;
    }
  }
  useEffect(() => clearEnemyTimer, []);

  function setFxFor(key: string, kind: string) {
    setFx((prev) => ({ ...prev, [key]: kind }));
    setTimeout(() => {
      setFx((prev) => {
        if (prev[key] !== kind) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }, FX_MS);
  }

  function drainFx() {
    const s = stateRef.current;
    if (!s) return;
    for (let i = seenLog.current; i < s.log.length; i++) {
      const e = s.log[i]!;
      switch (e.type) {
        case 'card_played':
          if (e.side === 'enemy') {
            const id = ++toastSeq.current;
            setEnemyToast({ id, name: e.cardName, kind: e.cardType });
            setTimeout(() => setEnemyToast((cur) => (cur?.id === id ? null : cur)), ENEMY_TOAST_MS);
          }
          break;
        case 'attack':
          setFxFor(e.attacker, 'attack');
          break;
        case 'damage':
          setFxFor(e.target.kind === 'unit' ? e.target.id : shipFxKey(e.target.side), 'hit');
          break;
        case 'heal':
          setFxFor(e.target.kind === 'unit' ? e.target.id : shipFxKey(e.target.side), 'heal');
          break;
        case 'guard_negated':
          setFxFor(e.unitId, 'guard');
          break;
        case 'status_applied':
          setFxFor(e.unitId, 'status');
          break;
        case 'buff':
        case 'keyword_granted':
          setFxFor(e.unitId, 'buff');
          break;
        case 'death': {
          const id = ghostSeq.current++;
          const ghost: Ghost = { id, side: e.side, art: e.art, row: e.row, col: e.col };
          setGhosts((prev) => [...prev, ghost]);
          setTimeout(() => setGhosts((prev) => prev.filter((g) => g.id !== id)), DEATH_MS);
          break;
        }
        default:
          break;
      }
    }
    seenLog.current = s.log.length;
  }

  function tryRun(fn: () => void): boolean {
    const s = stateRef.current;
    if (!s) return false;
    try {
      fn();
    } catch {
      return false;
    }
    drainFx();
    bump();
    return true;
  }

  function enemyTick() {
    enemyTimer.current = null;
    const st = stateRef.current;
    if (!st || st.phase !== 'active' || st.active !== 'enemy') return;
    const acted = enemyStep(st);
    drainFx();
    bump();
    if (st.phase !== 'active') return;
    if (acted) {
      scheduleEnemyTurn();
    } else {
      endTurn(st, 'enemy');
      drainFx();
      bump();
    }
  }
  function scheduleEnemyTurn() {
    clearEnemyTimer();
    enemyTimer.current = setTimeout(enemyTick, ENEMY_STEP_MS);
  }

  function newBattle() {
    clearEnemyTimer();
    const s = createBattle({
      rng: createRng((Date.now() & 0xffffffff) >>> 0),
      player: {
        boat: config.player.boat,
        deck: config.player.deck,
        shipHP: config.player.shipHP,
        shipMaxHP: config.player.shipMaxHP,
        relics: config.player.relics,
      },
      enemy: { boat: config.enemy.boat, deck: config.enemy.deck, boss: config.enemy.boss },
      cardResolver: resolveCardSafe,
    });
    startBattle(s);
    stateRef.current = s;
    seenLog.current = s.log.length;
    setSelection(null);
    setFx({});
    setGhosts([]);
    setEnemyToast(null);
    bump();
  }

  const isPlayerTurn = (): boolean => {
    const s = stateRef.current;
    return !!s && s.phase === 'active' && s.active === 'player';
  };

  // --- player actions (a single click router) ---
  function clickHandCard(instanceId: string) {
    const s = stateRef.current;
    if (!s || !isPlayerTurn()) return;
    const inst = s.player.hand.find((ci) => ci.instanceId === instanceId);
    if (!inst) return;

    if (inst.card.type === 'crewmate') {
      if (!playableCrew(s, 'player').some((ci) => ci.instanceId === instanceId)) return;
      setSelection((cur) =>
        cur?.type === 'deploy' && cur.instanceId === instanceId ? null : { type: 'deploy', instanceId },
      );
    } else {
      if (inst.card.cost > s.player.morale) return;
      if (inst.card.targeting === 'none') {
        if (tryRun(() => playCommand(s, 'player', instanceId))) setSelection(null);
      } else {
        setSelection((cur) =>
          cur?.type === 'command' && cur.instanceId === instanceId ? null : { type: 'command', instanceId },
        );
      }
    }
  }

  function clickSlot(row: number, col: number) {
    const s = stateRef.current;
    if (!s || !isPlayerTurn() || selection?.type !== 'deploy') return;
    if (tryRun(() => playCrew(s, 'player', selection.instanceId, { row, col }))) setSelection(null);
  }

  function clickUnit(side: Side, unitId: UnitId) {
    const s = stateRef.current;
    if (!s || !isPlayerTurn()) return;

    // 1) Resolve as a target if a selection is awaiting one.
    if (selection?.type === 'attack') {
      const ok = legalAttackTargets(s, 'player', selection.unitId).some(
        (t) => t.kind === 'unit' && t.unitId === unitId,
      );
      if (ok) {
        if (tryRun(() => attack(s, 'player', selection.unitId, { kind: 'unit', unitId }))) setSelection(null);
        return;
      }
    } else if (selection?.type === 'command') {
      const t = legalCommandTargets(s, 'player', selection.instanceId).find(
        (x) => x.kind === 'unit' && x.unit.unitId === unitId,
      );
      if (t) {
        if (tryRun(() => playCommand(s, 'player', selection.instanceId, t))) setSelection(null);
        return;
      }
    } else if (selection?.type === 'ability') {
      const t = legalActivateTargets(s, 'player', selection.unitId).find(
        (x) => x.kind === 'unit' && x.unit.unitId === unitId,
      );
      if (t) {
        if (tryRun(() => activateUnit(s, 'player', selection.unitId, t))) setSelection(null);
        return;
      }
    }

    // 2) Otherwise, clicking your own unit starts (or toggles off) an action.
    if (side !== 'player') return;
    if (
      (selection?.type === 'attack' || selection?.type === 'ability') &&
      selection.unitId === unitId
    ) {
      setSelection(null);
      return;
    }
    if (legalAttackTargets(s, 'player', unitId).length > 0) setSelection({ type: 'attack', unitId });
    else if (canActivate(s, 'player', unitId)) setSelection({ type: 'ability', unitId });
  }

  function clickShip(side: Side) {
    const s = stateRef.current;
    if (!s || !isPlayerTurn()) return;
    if (selection?.type === 'attack' && side === 'enemy') {
      if (legalAttackTargets(s, 'player', selection.unitId).some((t) => t.kind === 'ship')) {
        if (tryRun(() => attack(s, 'player', selection.unitId, { kind: 'ship' }))) setSelection(null);
      }
    } else if (selection?.type === 'command') {
      const t = legalCommandTargets(s, 'player', selection.instanceId).find(
        (x) => x.kind === 'ship' && x.side === side,
      );
      if (t && tryRun(() => playCommand(s, 'player', selection.instanceId, t))) setSelection(null);
    }
  }

  function useAbility() {
    const s = stateRef.current;
    if (!s || selection?.type !== 'attack') return;
    if (canActivate(s, 'player', selection.unitId)) setSelection({ type: 'ability', unitId: selection.unitId });
  }

  function clickRelic(id: string) {
    const s = stateRef.current;
    if (!s || !isPlayerTurn()) return;
    if (tryRun(() => activateRelic(s, 'player', id))) setSelection(null);
  }

  function endPlayerTurn() {
    const s = stateRef.current;
    if (!s || !isPlayerTurn()) return;
    endTurn(s, 'player');
    drainFx();
    setSelection(null);
    bump();
    if (s.phase === 'active' && s.active === 'enemy') scheduleEnemyTurn();
  }

  function clearSelection() {
    setSelection(null);
  }

  // --- derived, render-time view ---
  const state = stateRef.current;
  const playerTurn = isPlayerTurn();

  const targetUnits = new Set<string>();
  const targetShips = new Set<Side>();
  const selectableSlots: { row: number; col: number }[] = [];
  let selectedUnitId: UnitId | null = null;
  let selectedCardId: string | null = null;
  let canSwitchToAbility = false;
  let prompt = '';

  const collect = (targets: EffectTarget[]) => {
    for (const t of targets) {
      if (t.kind === 'unit') targetUnits.add(t.unit.unitId);
      else targetShips.add(t.side);
    }
  };

  if (state && playerTurn && selection) {
    if (selection.type === 'deploy') {
      selectedCardId = selection.instanceId;
      selectableSlots.push(...emptySlots(state.player));
      prompt = 'Choose a slot to deploy';
    } else if (selection.type === 'command') {
      selectedCardId = selection.instanceId;
      collect(legalCommandTargets(state, 'player', selection.instanceId));
      prompt = 'Choose a target';
    } else if (selection.type === 'attack') {
      selectedUnitId = selection.unitId;
      for (const t of legalAttackTargets(state, 'player', selection.unitId)) {
        if (t.kind === 'unit') targetUnits.add(t.unitId);
        else targetShips.add('enemy');
      }
      canSwitchToAbility = canActivate(state, 'player', selection.unitId);
      prompt = 'Choose a target';
    } else {
      selectedUnitId = selection.unitId;
      collect(legalActivateTargets(state, 'player', selection.unitId));
      prompt = 'Choose a target for the ability';
    }
  }

  const actionableUnits = new Set<string>();
  const playableCardIds = new Set<string>();
  if (state && playerTurn) {
    for (const u of livingUnits(state.player)) {
      if (legalAttackTargets(state, 'player', u.unitId).length > 0 || canActivate(state, 'player', u.unitId)) {
        actionableUnits.add(u.unitId);
      }
    }
    for (const c of playableCrew(state, 'player')) playableCardIds.add(c.instanceId);
    for (const c of playableCommands(state, 'player')) playableCardIds.add(c.instanceId);
  }

  const playerRelics = state ? state.player.relics : [];
  const usableRelics = new Set(state && playerTurn ? activatableRelics(state, 'player') : []);

  return {
    state,
    fx,
    ghosts,
    enemyToast,
    playerTurn,
    selection,
    selectedUnitId,
    selectedCardId,
    selectableSlots,
    targetUnits,
    targetShips,
    actionableUnits,
    playableCardIds,
    canSwitchToAbility,
    prompt,
    playerRelics,
    usableRelics,
    actions: {
      newBattle,
      clickHandCard,
      clickSlot,
      clickUnit,
      clickShip,
      useAbility,
      clickRelic,
      endPlayerTurn,
      clearSelection,
    },
  };
}
