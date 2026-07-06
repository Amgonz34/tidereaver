/**
 * "Fitting Out Your Ship" — the draft (§7): choose captain, draft DRAFT_PICKS cards (1-of-3 each),
 * then pick 1-of-3 class-signature relics.
 *
 * Offers are CLASS-SKEWED (§7): each card slot is drawn mostly from the captain's class pool with a
 * minority chance of a neutral card. Duplicates ACROSS offers are allowed (the same card can be seen
 * again), but a single 1-of-3 offer shows three DISTINCT cards. The signature relic offer is the
 * captain's three class-signature relics.
 */
import type { Card, CaptainId, Relic } from '@/schema';
import type { Rng } from '@/core/rng';
import { DRAFT_CHOICES, DRAFT_PICKS_MIN, SIGNATURE_RELIC_CHOICES } from '@/config/constants';
import { SIGNATURE_RELICS, classCards, NEUTRAL_POOL } from '@/content';

/** Number of draft picks = the whole starting deck (lean: a small, focused deck). */
export const DRAFT_PICKS = DRAFT_PICKS_MIN;

/** Probability that a given draft slot rolls a neutral card instead of a class card (§7 skew). */
const NEUTRAL_SLOT_CHANCE = 0.3;

/** Roll a single 1-of-N card offer (distinct cards within the offer; duplicates across offers OK). */
export function rollCardChoices(rng: Rng, captain: CaptainId): Card[] {
  const klass = rng.shuffle(classCards(captain) as Card[]);
  const neutral = rng.shuffle(NEUTRAL_POOL as Card[]);
  const out: Card[] = [];
  const used = new Set<string>();
  let ki = 0;
  let ni = 0;
  while (out.length < DRAFT_CHOICES) {
    const wantNeutral = rng.next() < NEUTRAL_SLOT_CHANCE && ni < neutral.length;
    // Prefer the chosen lane, but fall back to the other so an offer always fills.
    const card = wantNeutral ? neutral[ni++] : klass[ki++] ?? neutral[ni++] ?? klass[ki++];
    if (!card) break;
    if (used.has(card.id)) continue;
    used.add(card.id);
    out.push(card);
  }
  return out;
}

/** Roll the end-of-draft signature relic offer: the captain's three class-signature relics. */
export function rollSignatureRelics(rng: Rng, captain: CaptainId): Relic[] {
  const own = SIGNATURE_RELICS.filter((r) => r.class === captain);
  return rng.shuffle(own as Relic[]).slice(0, SIGNATURE_RELIC_CHOICES);
}
