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

const KW_LABEL: Record<string, string> = {
  to_arms: 'To Arms', on_guard: 'On Guard', dead_shot: 'Dead Shot', poison: 'Poison',
  stun: 'Stun', resurface: 'Resurface', plunder: 'Plunder', rally: 'Rally', curse: 'Curse',
};

/**
 * Human-readable summary of what the NEXT upgrade (from `currentLevel` to `currentLevel + 1`) actually
 * CHANGES — e.g. "ATK 3→4 · HP 4→5 · +On Guard". Computed by diffing the card before vs. after, so it's
 * robust to how the delta is authored. Empty string if there's nothing further to upgrade.
 */
export function describeUpgrade(card: Card, currentLevel: number): string {
  if (currentLevel >= (card.upgrades?.length ?? 0)) return '';
  const before = applyUpgrades(card, currentLevel);
  const after = applyUpgrades(card, currentLevel + 1);
  const parts: string[] = [];
  if (before.type === 'crewmate' && after.type === 'crewmate') {
    if (after.attack !== before.attack) parts.push(`ATK ${before.attack}→${after.attack}`);
    if (after.health !== before.health) parts.push(`HP ${before.health}→${after.health}`);
  }
  if (after.cost !== before.cost) parts.push(`Cost ${before.cost}→${after.cost}`);
  for (const k of after.keywords.filter((kw) => !before.keywords.includes(kw))) parts.push(`+${KW_LABEL[k] ?? k}`);
  for (const k of before.keywords.filter((kw) => !after.keywords.includes(kw))) parts.push(`−${KW_LABEL[k] ?? k}`);
  // A text change with no stat/keyword diff means new rules text (e.g. a command gained an effect).
  if (parts.length === 0 && after.text !== before.text) parts.push('improved effect');
  return parts.join(' · ');
}
