/**
 * Card upgrades (§10, Card Schema §6). Upgrades are stored as ordered DELTAS on a card's `upgrades`
 * array; `applyUpgrades(card, level)` returns a NEW card with deltas 0..level-1 applied in order.
 * The base definition is never mutated. Level 2 assumes level 1 is already applied.
 */
import type { Card, Trigger, UpgradeDelta } from '@/schema';

function applyNumber(base: number, delta: string | number): number {
  if (typeof delta === 'number') return delta; // absolute
  const t = delta.trim();
  if (t.startsWith('+')) return base + Number(t.slice(1));
  if (t.startsWith('-')) return base - Number(t.slice(1));
  return Number(t);
}

function applyDelta(card: Card, delta: UpgradeDelta): void {
  if (delta.cost !== undefined) card.cost = Math.max(0, applyNumber(card.cost, delta.cost));

  if (card.type === 'crewmate') {
    if (delta.attack !== undefined) card.attack = applyNumber(card.attack, delta.attack);
    if (delta.health !== undefined) {
      card.health = applyNumber(card.health, delta.health);
    }
  }

  if (delta.addKeyword && !card.keywords.includes(delta.addKeyword)) card.keywords.push(delta.addKeyword);
  if (delta.removeKeyword) card.keywords = card.keywords.filter((k) => k !== delta.removeKeyword);
  if (delta.setText !== undefined) card.text = delta.setText;

  if (delta.addEffect) {
    const { trigger, effect } = delta.addEffect;
    if (card.type === 'command' && trigger === null) {
      card.effects.push(effect);
    } else if (card.type === 'crewmate' && trigger) {
      const triggers = (card.triggers ??= {});
      (triggers[trigger as Trigger] ??= []).push(effect);
    }
  }
}

/** Return a copy of `card` with the first `level` upgrade deltas applied (0 = base, unchanged). */
export function applyUpgrades(card: Card, level: number): Card {
  if (level <= 0 || !card.upgrades || card.upgrades.length === 0) return structuredClone(card);
  const copy = structuredClone(card);
  const steps = Math.min(level, copy.upgrades?.length ?? 0);
  for (let i = 0; i < steps; i++) {
    const delta = copy.upgrades?.[i];
    if (delta) applyDelta(copy, delta);
  }
  return copy;
}

/** The max upgrade level a card can reach given the current cap (raised by the Limes relic). */
export function maxUpgradeLevel(card: Card, cap: number): number {
  return Math.min(cap, card.upgrades?.length ?? 0);
}
