/**
 * Post-fight rewards (§9). A reward is a BUNDLE of any of: gold, a 1-of-3 card pick, a 1-of-3 relic
 * pick, or a 1-of-3 card UPGRADE. The kind depends on the tier (designer choice 2026-06-27):
 *  - Skirmish → exactly ONE outcome, weighted: gold (most common) > card > upgrade > relic.
 *    (The upgrade outcome is only offered if the deck has upgradeable cards.)
 *  - Bounty   → gold + a relic pick.
 *  - Reckoning (boss) → all three (gold + card + relic).
 * The card pool is "mostly neutral + occasional class"; relics come from the universal neutral pool.
 */
import type { Card, CaptainId, Relic } from '@/schema';
import type { Rng } from '@/core/rng';
import { POST_FIGHT_REWARD_CHOICES } from '@/config/constants';
import { cardById, classCards, NEUTRAL_POOL, NEUTRAL_RELICS } from '@/content';
import { applyUpgrades, describeUpgrade } from './upgrades';
import { canUpgrade, type RunState } from './runState';
import type { NodeType } from './map';

/** Probability a reward slot rolls a class card rather than neutral (inverse skew from the draft). */
const CLASS_SLOT_CHANCE = 0.35;

/** Skirmish outcome weights (cumulative): gold most common, then card, then upgrade, then relic. */
const SKIRMISH_GOLD_CHANCE = 0.48;
const SKIRMISH_CARD_CHANCE = 0.72; // 0.48..0.72 = card
const SKIRMISH_UPGRADE_CHANCE = 0.88; // 0.72..0.88 = upgrade; 0.88..1 = relic

export type RewardTier = 'skirmish' | 'bounty' | 'reckoning';

/** One upgradeable deck card offered as a reward: its uid + a preview of the card at the next level. */
export interface UpgradeChoice {
  uid: string;
  /** The card as it WILL look after the upgrade (previewed). */
  card: Card;
  /** The level it upgrades to. */
  level: number;
  /** Human-readable summary of what changes, e.g. "ATK 3→4 · +On Guard". */
  delta: string;
}

/** A post-fight reward. Empty arrays mean "no choice offered"; `gold` may be 0. */
export interface RewardBundle {
  gold: number;
  cards: Card[];
  relics: Relic[];
  upgrades: UpgradeChoice[];
}

export function rollCardRewards(rng: Rng, captain: CaptainId): Card[] {
  const klass = rng.shuffle(classCards(captain) as Card[]);
  const neutral = rng.shuffle(NEUTRAL_POOL as Card[]);
  const out: Card[] = [];
  const used = new Set<string>();
  let ki = 0;
  let ni = 0;
  while (out.length < POST_FIGHT_REWARD_CHOICES) {
    const wantClass = rng.next() < CLASS_SLOT_CHANCE && ki < klass.length;
    const card = wantClass ? klass[ki++] : neutral[ni++] ?? klass[ki++];
    if (!card) break;
    if (used.has(card.id)) continue;
    used.add(card.id);
    out.push(card);
  }
  return out;
}

/** A 1-of-N relic pick from the universal pool, excluding relics already held. */
export function rollRelicRewards(rng: Rng, ownedRelicIds: readonly string[]): Relic[] {
  const pool = NEUTRAL_RELICS.filter((r) => !ownedRelicIds.includes(r.id));
  return rng.shuffle(pool as Relic[]).slice(0, POST_FIGHT_REWARD_CHOICES);
}

/** A 1-of-N pick of upgradeable deck cards (previewed at their next level). Empty if none can upgrade. */
export function rollUpgradeChoices(rng: Rng, run: RunState): UpgradeChoice[] {
  const upgradeable = run.deck.filter((e) => canUpgrade(run, e.uid));
  return rng.shuffle(upgradeable).slice(0, POST_FIGHT_REWARD_CHOICES).map((e) => ({
    uid: e.uid,
    level: e.upgradeLevel + 1,
    card: applyUpgrades(cardById(e.cardId), e.upgradeLevel + 1),
    delta: describeUpgrade(cardById(e.cardId), e.upgradeLevel),
  }));
}

export function goldReward(rng: Rng, nodeType: NodeType): number {
  const base = nodeType === 'reckoning' ? 60 : nodeType === 'bounty' ? 35 : 18;
  return base + rng.int(0, 10);
}

const empty = (over: Partial<RewardBundle>): RewardBundle => ({ gold: 0, cards: [], relics: [], upgrades: [], ...over });

/** Roll the reward bundle for a cleared combat node. */
export function rollReward(rng: Rng, run: RunState, tier: RewardTier): RewardBundle {
  const captain: CaptainId = run.captain;
  const owned = run.relics.map((r) => r.id);
  if (tier === 'reckoning') {
    return empty({ gold: goldReward(rng, 'reckoning'), cards: rollCardRewards(rng, captain), relics: rollRelicRewards(rng, owned) });
  }
  if (tier === 'bounty') {
    return empty({ gold: goldReward(rng, 'bounty'), relics: rollRelicRewards(rng, owned) });
  }
  // Skirmish: exactly one outcome, weighted. Outcomes with nothing to offer fall back to gold.
  const roll = rng.next();
  if (roll < SKIRMISH_GOLD_CHANCE) return empty({ gold: goldReward(rng, 'skirmish') });
  if (roll < SKIRMISH_CARD_CHANCE) return empty({ cards: rollCardRewards(rng, captain) });
  if (roll < SKIRMISH_UPGRADE_CHANCE) {
    const upgrades = rollUpgradeChoices(rng, run);
    return upgrades.length > 0 ? empty({ upgrades }) : empty({ gold: goldReward(rng, 'skirmish') });
  }
  const relics = rollRelicRewards(rng, owned);
  return relics.length > 0 ? empty({ relics }) : empty({ gold: goldReward(rng, 'skirmish') });
}
