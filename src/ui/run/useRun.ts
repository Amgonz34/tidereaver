/**
 * Run orchestrator — a state machine over `RunState`, now with meta-progression and saves.
 *
 * - Setup is captain → boat (skipped if only one boat is unlocked) → draft → relic.
 * - The run is checkpointed (saveRun) after setup and after every return to the map; a run end
 *   (win or loss) evaluates achievements, persists meta, and CLEARS the save (anti-scum, §15).
 * - Pass a `resumeFrom` run to continue a saved run straight at the map.
 */
import { useReducer, useRef, useState } from 'react';
import { CARD_UPGRADE_CAP, DESIGNED_ACTS } from '@/config/constants';
import { difficultyStatScale, resolveAiProfile, scaleEnemyBoat, scaleEnemyCard } from '@/config/ai';
import { boatById, STARTING_CANNON } from '@/content';
import type { CaptainId, Card, Relic } from '@/schema';
import type { BattleConfig, BattleResult } from '@/ui/combat/useBattle';
import { evaluateRun, unlockedBoatIds, type Achievement, type MetaState } from '@/core/meta';
import { loadMeta, saveMeta } from '@/persistence/meta';
import { clearRun, saveRun } from '@/persistence/saveRun';
import {
  addCannon,
  addCard,
  addGold,
  addRelic,
  advanceAct,
  cannonSlotsFree,
  applyRunEffects,
  clearNode,
  createRun,
  devSetAct,
  DRAFT_PICKS,
  encounterForNode,
  enterNode,
  PRICES,
  removeCard,
  resolveDeck,
  upgradePrice,
  rollCardChoices,
  rollEvent,
  rollIsland,
  rollReward,
  rollShop,
  rollSignatureRelics,
  spendGold,
  upgradeCard,
  type IslandOutcome,
  type NodeType,
  type RewardBundle,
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
  | { screen: 'reward'; bundle: RewardBundle }
  | { screen: 'port'; shop: ShopItem[]; blackMarket: boolean }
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
      const blackMarket = !!r.map.nodes[nodeId]?.blackMarket;
      setView({ screen: 'port', shop: rollShop(r.rng, blackMarket), blackMarket });
    } else if (type === 'event') setView({ screen: 'event', event: rollEvent(r.rng) });
    else if (type === 'island') resolveIsland();
    bump();
  }

  function startCombat(type: NodeType, islandGold?: number) {
    const r = runRef.current;
    if (!r) return;
    const enc = encounterForNode(r.rng, type, r.act);
    const aiProfile = resolveAiProfile(r.act, enc.tier, enc.aiLevel, r.difficulty);
    const scale = difficultyStatScale(r.difficulty);
    const config: BattleConfig = {
      player: { boat: r.boat, deck: resolveDeck(r), shipHP: r.shipHP, shipMaxHP: r.shipMaxHP, relics: r.relics.map((relic) => relic.id), cannons: r.cannons.length },
      enemy: {
        boat: scaleEnemyBoat(enc.boat, scale),
        deck: enc.deck.map((c) => scaleEnemyCard(c, scale)),
        boss: enc.boss,
        aiProfile,
        noShip: enc.noShip,
      },
      act: r.act,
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
      // Act bosses cleared: if you won you cleared the act you're in; if you died you cleared up to the previous.
      actsCleared: won ? r.act : r.act - 1,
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
      if (r.act < DESIGNED_ACTS) {
        // Beat an act boss but more ocean lies ahead — patch up (25%) and sail to the next region.
        advanceAct(r);
        showReward(r, 'reckoning'); // boss reward: card + relic + gold
      } else {
        endRun(true); // beat the FINAL boss → the run is won
      }
    } else {
      showReward(r, view.nodeType === 'bounty' ? 'bounty' : 'skirmish');
    }
    bump();
  }

  /** Roll the tier's reward bundle, bank the gold, and either show the pick screen or skip to the map. */
  function showReward(r: RunState, tier: 'skirmish' | 'bounty' | 'reckoning') {
    const bundle = rollReward(r.rng, r, tier);
    addGold(r, bundle.gold);
    if (bundle.cards.length === 0 && bundle.relics.length === 0 && bundle.upgrades.length === 0) {
      setView({ screen: 'map' }); // gold-only → straight back to the chart
      checkpoint();
    } else {
      setView({ screen: 'reward', bundle });
    }
  }

  function takeRewardCard(card: Card | null) {
    const r = runRef.current;
    if (r && card) addCard(r, card.id);
    bump();
  }

  function takeRewardRelic(relic: Relic | null) {
    const r = runRef.current;
    if (r && relic) addRelic(r, relic);
    bump();
  }

  function takeRewardUpgrade(uid: string | null) {
    const r = runRef.current;
    if (r && uid) upgradeCard(r, uid);
    bump();
  }

  function finishReward() {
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
    if (item.kind === 'card') addCard(r, item.card.id, item.level); // black-market cards arrive pre-upgraded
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

  function fitCannon() {
    const r = runRef.current;
    if (!r || cannonSlotsFree(r) <= 0 || !spendGold(r, PRICES.fitCannon)) return;
    addCannon(r, STARTING_CANNON);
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
    if (!r) return;
    const entry = r.deck.find((e) => e.uid === uid);
    if (!entry || !spendGold(r, upgradePrice(entry.upgradeLevel))) return; // scaling cost by current level
    upgradeCard(r, uid);
    bump();
  }

  function leavePort() {
    setView({ screen: 'map' });
    checkpoint();
    bump();
  }

  /** DEV ONLY: jump the current run to an act (for playtesting later bosses). */
  function devJumpToAct(act: number) {
    const r = runRef.current;
    if (!r) return;
    devSetAct(r, act);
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
      takeRewardCard,
      takeRewardRelic,
      takeRewardUpgrade,
      finishReward,
      continueIsland,
      resolveEvent,
      buyShopItem,
      repairHull,
      fitCannon,
      removeDeckCard,
      upgradeDeckCard,
      leavePort,
      devJumpToAct,
    },
  };
}

export type { RunView };
