/**
 * Ports (§9): a single menu of services — Repair, Shop, Remove card, Upgrade card. Two flavors:
 * Standard and Black Market (rarer/pricier — here just pricier). Bounty (elite) is also offered at
 * a Port in the full spec; in this slice it's a map node instead.
 */
import type { Card, Relic } from '@/schema';
import type { Rng } from '@/core/rng';
import { BLACK_MARKET_CARDS, PLAYER_CARDS, NEUTRAL_RELICS } from '@/content';
import { applyUpgrades } from './upgrades';

export const PRICES = {
  removeCard: 25,
  upgradeCard: 30, // base cost for the FIRST upgrade (+0 → +1)
  upgradeStep: 25, // each further level costs this much more
  repairPerHP: 1,
  fitCannon: 45, // fit a cannon into a free slot (+1 Captain Command/turn)
} as const;

/** Gold to take a card from its current upgrade level to the next — pricier the higher it already is. */
export function upgradePrice(currentLevel: number): number {
  return PRICES.upgradeCard + Math.max(0, currentLevel) * PRICES.upgradeStep;
}

export interface ShopCard {
  id: string;
  kind: 'card';
  card: Card;
  /** Upgrade level the card is sold AT (Black Market goods come pre-upgraded). */
  level: number;
  price: number;
}
export interface ShopRelic {
  id: string;
  kind: 'relic';
  relic: Relic;
  price: number;
}
export type ShopItem = ShopCard | ShopRelic;

function cardPrice(card: Card, blackMarket: boolean): number {
  const base = 20 + card.cost * 8;
  return blackMarket ? Math.round(base * 1.4) : base;
}

/**
 * Roll a port's stock. A **Black Market** (§9) is rarer, pricier, and stocks BETTER goods: more cards
 * (4 vs 3), two relics (vs 1), and its cards come **pre-upgraded** (level 1) — "more powerful items".
 */
export function rollShop(rng: Rng, blackMarket = false): ShopItem[] {
  const level = blackMarket ? 1 : 0;
  // Standard: 3 cards from the regular pool. Black Market: 4 cards, guaranteeing 2 EXCLUSIVES (its
  // whole draw — `BLACK_MARKET_CARDS` — never appears anywhere else) plus 2 regular cards, all pre-upgraded.
  const pool: Card[] = blackMarket
    ? [...rng.shuffle(BLACK_MARKET_CARDS as Card[]).slice(0, 2), ...rng.shuffle(PLAYER_CARDS as Card[]).slice(0, 2)]
    : rng.shuffle(PLAYER_CARDS as Card[]).slice(0, 3);
  const cards: ShopItem[] = pool.map((base, i) => {
    const card = applyUpgrades(base, level); // pre-upgraded for the black market
    return { id: `shop_c${i}`, kind: 'card', card, level, price: cardPrice(card, blackMarket) };
  });
  const relics: ShopItem[] = rng
    .shuffle(NEUTRAL_RELICS as Relic[])
    .slice(0, blackMarket ? 2 : 1)
    .map((relic, i) => ({ id: `shop_r${i}`, kind: 'relic', relic, price: blackMarket ? 90 : 60 }));
  return [...cards, ...relics];
}
