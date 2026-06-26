/**
 * Ports (§9): a single menu of services — Repair, Shop, Remove card, Upgrade card. Two flavors:
 * Standard and Black Market (rarer/pricier — here just pricier). Bounty (elite) is also offered at
 * a Port in the full spec; in this slice it's a map node instead.
 */
import type { Card, Relic } from '@/schema';
import type { Rng } from '@/core/rng';
import { PLAYER_CARDS, NEUTRAL_RELICS } from '@/content';

export const PRICES = {
  removeCard: 25,
  upgradeCard: 30,
  repairPerHP: 1,
} as const;

export interface ShopCard {
  id: string;
  kind: 'card';
  card: Card;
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

export function rollShop(rng: Rng, blackMarket = false): ShopItem[] {
  const cards: ShopItem[] = rng
    .shuffle(PLAYER_CARDS as Card[])
    .slice(0, 3)
    .map((card, i) => ({ id: `shop_c${i}`, kind: 'card', card, price: cardPrice(card, blackMarket) }));
  const relic = rng.pick(NEUTRAL_RELICS as Relic[]);
  const relicItem: ShopItem = { id: 'shop_r', kind: 'relic', relic, price: blackMarket ? 90 : 60 };
  return [...cards, relicItem];
}
