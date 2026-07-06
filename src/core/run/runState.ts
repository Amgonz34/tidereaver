/**
 * Run state (§9, §11) — the persistent run object: captain, boat-derived ship HP, deck, relics,
 * gold, and the map with the current position. Reset between runs; only meta-progression persists.
 *
 * The deck is a list of `DeckEntry` (a card id + upgrade level + per-run uid so removal/upgrade can
 * target a specific copy). `resolveDeck` turns it into combat-ready `Card[]` (upgrades applied).
 */
import type { Boat, Cannon, CaptainId, Card, Relic } from '@/schema';
import { createRng, type Rng } from '@/core/rng';
import { STARTING_BOAT, STARTING_CANNON, cardById } from '@/content';
import { DEFAULT_DIFFICULTY, type Difficulty } from '@/config/ai';
import { applyUpgrades, maxUpgradeLevel } from './upgrades';
import { generateMap, type GameMap } from './map';

const STARTING_GOLD = 60;
const REINFORCED_HULL_HP = 15;

/** Card lookup by id, across all player-playable pools (re-exported from the content barrel). */
export { cardById };

export interface DeckEntry {
  uid: string;
  cardId: string;
  upgradeLevel: number;
}

export interface RunState {
  seed: number;
  rng: Rng;
  captain: CaptainId;
  boat: Boat;
  shipHP: number;
  shipMaxHP: number;
  gold: number;
  deck: DeckEntry[];
  relics: Relic[];
  /** Cannons fitted to the ship — each = +1 Captain Command per turn (capped by `boat.cannonSlots`). */
  cannons: Cannon[];
  map: GameMap;
  /** Current node id, or `null` before the first node is chosen. */
  nodeId: string | null;
  /** Node ids already cleared. */
  cleared: string[];
  act: number;
  nextUid: number;
  /** Card upgrade cap (raised by the Limes relic). */
  upgradeCap: number;
  /** Battles won this run — feeds achievement evaluation (§11). */
  battlesWon: number;
  /** Global AI difficulty for the run — scales every enemy's AI profile (config/ai.ts). */
  difficulty: Difficulty;
}

export function createRun(opts: { captain: CaptainId; seed?: number; boat?: Boat; upgradeCap: number; difficulty?: Difficulty }): RunState {
  const seed = opts.seed ?? (Date.now() & 0xffffffff) >>> 0;
  const rng = createRng(seed);
  const boat = opts.boat ?? STARTING_BOAT;
  return {
    seed,
    rng,
    captain: opts.captain,
    boat,
    shipHP: boat.shipHP,
    shipMaxHP: boat.shipHP,
    gold: STARTING_GOLD,
    deck: [],
    relics: [],
    cannons: [STARTING_CANNON, STARTING_CANNON], // opens with the Sloop's 2 slots fitted → 2 Captain Commands/turn
    map: generateMap(rng),
    nodeId: null,
    cleared: [],
    act: 1,
    nextUid: 0,
    upgradeCap: opts.upgradeCap,
    battlesWon: 0,
    difficulty: opts.difficulty ?? DEFAULT_DIFFICULTY,
  };
}

// --- deck ops ----------------------------------------------------------------

export function addCard(run: RunState, cardId: string, upgradeLevel = 0): void {
  run.deck.push({ uid: `c${run.nextUid++}`, cardId, upgradeLevel });
}

export function removeCard(run: RunState, uid: string): void {
  run.deck = run.deck.filter((e) => e.uid !== uid);
}

/** Upgrade a specific deck card by one level (clamped to its upgrade path and the run's cap). */
export function upgradeCard(run: RunState, uid: string): void {
  const entry = run.deck.find((e) => e.uid === uid);
  if (!entry) return;
  const cap = maxUpgradeLevel(cardById(entry.cardId), run.upgradeCap);
  if (entry.upgradeLevel < cap) entry.upgradeLevel += 1;
}

export function canUpgrade(run: RunState, uid: string): boolean {
  const entry = run.deck.find((e) => e.uid === uid);
  if (!entry) return false;
  return entry.upgradeLevel < maxUpgradeLevel(cardById(entry.cardId), run.upgradeCap);
}

/** The resolved (upgrade-applied) card for a deck entry — for display and combat. */
export function resolveEntry(entry: DeckEntry): Card {
  return applyUpgrades(cardById(entry.cardId), entry.upgradeLevel);
}

/** The full combat-ready deck. */
export function resolveDeck(run: RunState): Card[] {
  return run.deck.map(resolveEntry);
}

// --- relics, gold, hull ------------------------------------------------------

export function addRelic(run: RunState, relic: Relic): void {
  if (run.relics.some((r) => r.id === relic.id)) return;
  run.relics.push(relic);
  // Wired run-level relic effects (others are carried but combat-TODO, §17).
  if (relic.id === 'reinforced_hull') {
    run.shipMaxHP += REINFORCED_HULL_HP;
    run.shipHP += REINFORCED_HULL_HP;
  }
  if (relic.id === 'limes') run.upgradeCap += 1;
}

export function repair(run: RunState, amount: number): void {
  run.shipHP = Math.min(run.shipMaxHP, run.shipHP + amount);
}

// --- cannons -----------------------------------------------------------------

/** Empty cannon slots left on the current ship. */
export function cannonSlotsFree(run: RunState): number {
  return Math.max(0, (run.boat.cannonSlots ?? 0) - run.cannons.length);
}

/** Fit a cannon into a free slot (no-op if the ship is full). Each = +1 Captain Command/turn. */
export function addCannon(run: RunState, cannon: Cannon): boolean {
  if (cannonSlotsFree(run) <= 0) return false;
  run.cannons.push(cannon);
  return true;
}

export function addGold(run: RunState, amount: number): void {
  run.gold += amount;
}

export function spendGold(run: RunState, amount: number): boolean {
  if (run.gold < amount) return false;
  run.gold -= amount;
  return true;
}

// --- acts --------------------------------------------------------------------

/** The themed name of an act (§9). */
export function actName(act: number): string {
  return act === 1 ? 'The Trade Lanes' : act === 2 ? 'The Deep' : act === 3 ? 'The Ghost Tide' : `Act ${act}`;
}

/** Fraction of max hull restored for beating an act boss (designer choice — a partial patch-up). */
const ACT_CLEAR_HEAL_FRACTION = 0.25;

/** DEV ONLY (§0): jump straight to an act for playtesting — full heal + a fresh map at that act. */
export function devSetAct(run: RunState, act: number): void {
  run.act = Math.max(1, act);
  run.shipHP = run.shipMaxHP;
  run.map = generateMap(run.rng);
  run.nodeId = null;
  run.cleared = [];
}

/** Advance to the next act: bump the counter, patch the hull 25%, and roll a new map. */
export function advanceAct(run: RunState): void {
  run.act += 1;
  const heal = Math.floor(run.shipMaxHP * ACT_CLEAR_HEAL_FRACTION);
  run.shipHP = Math.min(run.shipMaxHP, run.shipHP + heal);
  run.map = generateMap(run.rng);
  run.nodeId = null;
  run.cleared = [];
}

// --- map traversal -----------------------------------------------------------

/** Move onto a node (must be reachable; caller validates via availableNext). */
export function enterNode(run: RunState, nodeId: string): void {
  run.nodeId = nodeId;
}

/** Mark the current node cleared (after its encounter/visit resolves). */
export function clearNode(run: RunState): void {
  if (run.nodeId && !run.cleared.includes(run.nodeId)) run.cleared.push(run.nodeId);
}
