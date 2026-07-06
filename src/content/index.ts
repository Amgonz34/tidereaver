/**
 * Content barrel + integrity surface. Aggregates every pool and exposes `validateAllContent()`
 * so a test (and later CI) can assert the data is well-formed.
 */
import { validateContent, type ValidationIssue } from '@/schema';
import type { Card, CaptainId } from '@/schema';
import { BOATS } from './boats';
import { BLACKBEARD_CARDS } from './cards.blackbeard';
import { BURKE_CARDS } from './cards.burke';
import { DAVY_JONES_CARDS } from './cards.davy_jones';
import { NEUTRAL_CARDS } from './cards.neutral';
import { BLACK_MARKET_CARDS } from './cards.blackmarket';
import { ENEMY_CARDS } from './cards.enemy';

export { BOATS, STARTING_BOAT, UNLOCK_BOAT, boatById } from './boats';
export { CAPTAINS } from './captains';
export { BLACKBEARD_CARDS } from './cards.blackbeard';
export { BURKE_CARDS } from './cards.burke';
export { DAVY_JONES_CARDS } from './cards.davy_jones';
export { NEUTRAL_CARDS } from './cards.neutral';
export { BLACK_MARKET_CARDS } from './cards.blackmarket';
export { ENEMY_CARDS } from './cards.enemy';
export { RELICS, SIGNATURE_RELICS, NEUTRAL_RELICS, relicById } from './relics';
export { CANNONS, STARTING_CANNON, cannonById } from './cannons';
export { ENEMIES, ACT1_ENCOUNTERS, ACT2_ENCOUNTERS, ACT3_ENCOUNTERS } from './enemies';
export { SCRIPTS, type ScriptHandler } from './scripts';
export { ACT1 } from './act1';

/** The class-skewed draft/deck pool for a captain: their class cards. */
const CLASS_CARDS: Record<CaptainId, readonly Card[]> = {
  blackbeard: BLACKBEARD_CARDS,
  burke: BURKE_CARDS,
  davy_jones: DAVY_JONES_CARDS,
};

/** Every player-playable card (all classes + neutral). Enemy cards are excluded — never drafted. */
export const PLAYER_CARDS: readonly Card[] = [
  ...BLACKBEARD_CARDS,
  ...BURKE_CARDS,
  ...DAVY_JONES_CARDS,
  ...NEUTRAL_CARDS,
];

/** A captain's own class cards (the majority of their draft). */
export function classCards(captain: CaptainId): readonly Card[] {
  return CLASS_CARDS[captain];
}

/** The neutral pool (minority of the draft, majority of rewards). */
export { NEUTRAL_CARDS as NEUTRAL_POOL } from './cards.neutral';

/**
 * Every card a player can have IN THEIR DECK = the draftable/rewardable pool PLUS Black Market
 * exclusives (which only enter the deck via a purchase, never the draft/standard shop). This is the
 * `cardById` lookup so a bought Black Market card resolves in the deck.
 */
const DECKABLE_CARDS: readonly Card[] = [...PLAYER_CARDS, ...BLACK_MARKET_CARDS];
const CARD_BY_ID: Record<string, Card> = Object.fromEntries(DECKABLE_CARDS.map((c) => [c.id, c]));

export function cardById(id: string): Card {
  const card = CARD_BY_ID[id];
  if (!card) throw new Error(`unknown card id: ${id}`);
  return card;
}

/** Every card across all pools (incl. Black Market + enemy), for validation/lookup. */
export const ALL_CARDS = [...DECKABLE_CARDS, ...ENEMY_CARDS];

/** id → card across ALL pools incl. enemy (for engine summon/add_card — e.g. the Kraken's tentacles). */
const ANY_CARD_BY_ID: Record<string, Card> = Object.fromEntries(ALL_CARDS.map((c) => [c.id, c]));
export function cardByIdAny(id: string): Card | undefined {
  return ANY_CARD_BY_ID[id];
}

/** Validate the assembled content. Returns issues; callers decide how to treat warn vs error. */
export function validateAllContent(): ValidationIssue[] {
  return validateContent({ cards: ALL_CARDS, boats: BOATS });
}
