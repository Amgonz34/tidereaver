/**
 * Post-fight rewards (§9): pick 1-of-3 cards plus gold. The reward pool is "mostly neutral +
 * occasional class" — wider than, and weighted differently from, the class-skewed draft pool, so a
 * run can round out its deck and surface cards it didn't open with.
 */
import type { Card, CaptainId } from '@/schema';
import type { Rng } from '@/core/rng';
import { POST_FIGHT_REWARD_CHOICES } from '@/config/constants';
import { classCards, NEUTRAL_POOL } from '@/content';
import type { NodeType } from './map';

/** Probability a reward slot rolls a class card rather than neutral (inverse skew from the draft). */
const CLASS_SLOT_CHANCE = 0.35;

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

export function goldReward(rng: Rng, nodeType: NodeType): number {
  const base = nodeType === 'reckoning' ? 60 : nodeType === 'bounty' ? 35 : 18;
  return base + rng.int(0, 10);
}
