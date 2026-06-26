/**
 * Run orchestrator — a state machine over `RunState`, now with meta-progression and saves.
 *
 * - Setup is captain → boat (skipped if only one boat is unlocked) → draft → relic.
 * - The run is checkpointed (saveRun) after setup and after every return to the map; a run end
 *   (win or loss) evaluates achievements, persists meta, and CLEARS the save (anti-scum, §15).
 * - Pass a `resumeFrom` run to continue a saved run straight at the map.
 */
import { useReducer, useRef, useState } from 'react';
import { CARD_UPGRADE_CAP } from '@/config/constants';
import { boatById } from '@/content';
import type { CaptainId, Card, Relic } from '@/schema';
import type { BattleConfig, BattleResult } from '@/ui/combat/useBattle';
import { evaluateRun, unlockedBoatIds, type Achievement, type MetaState } from '@/core/meta';
import { loadMeta, saveMeta } from '@/persistence/meta';
import { clearRun, saveRun } from '@/persistence/saveRun';
import {
  addCard,
  addGold,
  addRelic,
  applyRunEffects,
  clearNode,
  createRun,
  DRAFT_PICKS,
  encounterForNode,
  enterNode,
  goldReward,
  PRICES,
  removeCard,
  resolveDeck,
  rollCardChoices,
  rollCardRewards,
  rollEvent,
  rollIsland,
  rollShop,
  rollSignatureRelics,
  spendGold,
  upgradeCard,
  type IslandOutcome,
  type NodeType,
  type RunEvent,
  type RunState,
  type ShopItem,
} from '@/core/run';

type RunView =
  | { screen: 'captain' }
  | { screen: 'boat'; captain: CaptainId }
  | { screen: 'draft'; pickIndex: number; choices: Card[] }
  | { screen: 'relic'; choices: Relic[] }
  | { screen: 'map' }
  | { screen: 'combat'; config: BattleConfig; nodeType: NodeType; islandGold?: number }
  | { screen: 'reward'; choices: Card[]; gold: number }
  | { screen: 'port'; shop: ShopItem[] }
  | { screen: 'event'; event: RunEvent }
  | { screen: 'island'; outcome: IslandOutcome }
  | { screen: 'won'; unlocked: Achievement[]; captain: CaptainId; battlesWon: number; gold: number }
  | { screen: 'lost'; unlocked: Achievement[]; captain: CaptainId; battlesWon: number; gold: number };

export function useRun(resumeFrom?: RunState) {
  const [, force] = useReducer((c: number) => c + 1, 0);
  const runRef = useRef<RunState | null>(resumeFrom ?? null);
  const metaRef = useRef<MetaState>(loadMeta());
  const [view, setView] = useState<RunView>(resumeFrom ? { screen: 'map' } : { screen: 'captain' });
  const [battleKey, setBattleKey] = useState(0);
  const [bought, setBought] = useState<Set<string>>(new Set());
  const bump = () => force();
  const run = runRef.current;

  function checkpoint() {
    if (runRef.current) saveRun(runRef.current);
  }

  // --- setup: captain → boat → draft → relic ---
  function beginRun(captain: CaptainId, boatId: string) {
    const r = createRun({ captain, boat: boatById(boatId), upgradeCap: CARD_UPGRADE_CAP });
    runRef.current = r;
    setView({ screen: 'draft', pickIndex: 0, choices: rollCardChoices(r.rng, captain) });
    bump();
  }

  function chooseCaptain(captain: CaptainId) {
    clearRun(); // starting fresh discards any old in-progress save
    const boats = unlockedBoatIds(metaRef.current);
    if (boats.length <= 1) beginRun(captain, boats[0] ?? 'sloop');
    else setView({ screen: 'boat', captain });
    bump();
  }

  function chooseBoat(boatId: string) {
    if (view.screen !== 'boat') return;
    beginRun(view.captain, boatId);
  }

  function pickDraftCard(card: Card) {
    const r = runRef.current;
    if (!r || view.screen !== 'draft') return;
    addCard(r, card.id);
    const next = view.pickIndex + 1;
    if (next < DRAFT_PICKS) setView({ screen: 'draft', pickIndex: next, choices: rollCardChoices(r.rng, r.captain) });
    else setView({ screen: 'relic', choices: rollSignatureRelics(r.rng, r.captain) });
    bump();
  }

  function pickRelic(relic: Relic) {
    const r = runRef.current;
    if (!r) return;
    addRelic(r, relic);
    setView({ screen: 'map' });
    checkpoint();
    bump();
  }

  // --- map / nodes ---
  function chooseNode(nodeId: string) {
    const r = runRef.current;
    if (!r) return;
    enterNode(r, nodeId);
    const type = r.map.nodes[nodeId]?.type ?? 'skirmish';
    if (type === 'skirmish' || type === 'bounty' || type === 'reckoning') startCombat(type);
    else if (type === 'port') {
      setBought(new Set());
      setView({ screen: 'port', shop: rollShop(r.rng, false) });
    } else if (type === 'event') setView({ screen: 'event', event: rollEvent(r.rng) });
    else if (type === 'island') resolveIsland();
    bump();
  }

  function startCombat(type: NodeType, islandGold?: number) {
    const r = runRef.current;
    if (!r) return;
    const enc = encounterForNode(r.rng, type);
    const config: BattleConfig = {
      player: { boat: r.boat, deck: resolveDeck(r), shipHP: r.shipHP, shipMaxHP: r.shipMaxHP, relics: r.relics.map((relic) => relic.id) },
      enemy: { boat: enc.boat, deck: enc.deck, boss: enc.boss },
    };
    setBattleKey((k) => k + 1);
    setView({ screen: 'combat', config, nodeType: type, islandGold });
    bump();
  }

  function endRun(won: boolean) {
    const r = runRef.current;
    if (!r) return;
    const { meta, newlyEarned } = evaluateRun(metaRef.current, {
      won,
      captain: r.captain,
      battlesWon: r.battlesWon,
    });
    metaRef.current = meta;
    saveMeta(meta);
    clearRun();
    setView({
      screen: won ? 'won' : 'lost',
      unlocked: newlyEarned,
      captain: r.captain,
      battlesWon: r.battlesWon,
      gold: r.gold,
    });
    bump();
  }

  function onCombatComplete(result: BattleResult) {
    const r = runRef.current;
    if (!r || view.screen !== 'combat') return;
    r.shipHP = result.playerShipHP;
    if (result.winner !== 'player' || r.shipHP <= 0) {
      endRun(false);
      return;
    }
    r.battlesWon += 1;
    clearNode(r);
    if (view.islandGold !== undefined) {
      addGold(r, view.islandGold);
      setView({ screen: 'map' });
      checkpoint();
    } else if (view.nodeType === 'reckoning') {
      endRun(true);
    } else {
      const gold = goldReward(r.rng, view.nodeType);
      addGold(r, gold);
      setView({ screen: 'reward', choices: rollCardRewards(r.rng, r.captain), gold });
    }
    bump();
  }

  function takeReward(card: Card | null) {
    const r = runRef.current;
    if (!r) return;
    if (card) addCard(r, card.id);
    setView({ screen: 'map' });
    checkpoint();
    bump();
  }

  function resolveIsland() {
    const r = runRef.current;
    if (!r) return;
    const outcome = rollIsland(r.rng);
    if (outcome.type === 'skirmish') startCombat('skirmish', outcome.gold);
    else setView({ screen: 'island', outcome });
    bump();
  }

  function continueIsland() {
    const r = runRef.current;
    if (!r || view.screen !== 'island') return;
    if (view.outcome.type === 'treasure') {
      addGold(r, view.outcome.gold);
      addCard(r, view.outcome.cardId);
    }
    clearNode(r);
    setView({ screen: 'map' });
    checkpoint();
    bump();
  }

  function resolveEvent(choiceIndex: number) {
    const r = runRef.current;
    if (!r || view.screen !== 'event') return;
    const choice = view.event.choices[choiceIndex];
    if (choice) applyRunEffects(r, choice.effects);
    clearNode(r);
    setView({ screen: 'map' });
    checkpoint();
    bump();
  }

  // --- port ---
  function buyShopItem(item: ShopItem) {
    const r = runRef.current;
    if (!r || bought.has(item.id) || !spendGold(r, item.price)) return;
    if (item.kind === 'card') addCard(r, item.card.id);
    else addRelic(r, item.relic);
    setBought((prev) => new Set(prev).add(item.id));
    bump();
  }

  function repairHull() {
    const r = runRef.current;
    if (!r) return;
    const amount = Math.min(r.shipMaxHP - r.shipHP, Math.floor(r.gold / PRICES.repairPerHP));
    if (amount <= 0) return;
    spendGold(r, amount * PRICES.repairPerHP);
    r.shipHP += amount;
    bump();
  }

  function removeDeckCard(uid: string) {
    const r = runRef.current;
    if (!r || !spendGold(r, PRICES.removeCard)) return;
    removeCard(r, uid);
    bump();
  }

  function upgradeDeckCard(uid: string) {
    const r = runRef.current;
    if (!r || !spendGold(r, PRICES.upgradeCard)) return;
    upgradeCard(r, uid);
    bump();
  }

  function leavePort() {
    setView({ screen: 'map' });
    checkpoint();
    bump();
  }

  return {
    run,
    view,
    meta: metaRef.current,
    battleKey,
    bought,
    actions: {
      chooseCaptain,
      chooseBoat,
      pickDraftCard,
      pickRelic,
      chooseNode,
      onCombatComplete,
      takeReward,
      continueIsland,
      resolveEvent,
      buyShopItem,
      repairHull,
      removeDeckCard,
      upgradeDeckCard,
      leavePort,
    },
  };
}

export type { RunView };
