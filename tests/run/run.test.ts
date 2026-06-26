import { describe, it, expect } from 'vitest';
import { createRng } from '@/core/rng';
import {
  addCard,
  addRelic,
  applyUpgrades,
  availableNext,
  canUpgrade,
  cardById,
  createRun,
  encounterForNode,
  generateMap,
  removeCard,
  resolveDeck,
  rollCardChoices,
  rollSignatureRelics,
  spendGold,
  upgradeCard,
} from '@/core/run';
import { DRAFT_CHOICES } from '@/config/constants';
import { RELICS } from '@/content';

describe('upgrades', () => {
  it('applies stat deltas in order and never mutates the base card', () => {
    const base = cardById('neutral_deck_swab'); // 1/3, upgrades [{health:+1},{attack:+1}]
    const l1 = applyUpgrades(base, 1);
    const l2 = applyUpgrades(base, 2);
    expect(l1.type === 'crewmate' && l1.health).toBe(4);
    expect(l2.type === 'crewmate' && l2.attack).toBe(2);
    expect(base.type === 'crewmate' && base.health).toBe(3); // untouched
  });

  it('applies addEffect deltas to commands', () => {
    const volley = cardById('neutral_cannon_volley'); // 1 effect, upgrade adds another damage effect
    const up = applyUpgrades(volley, 1);
    expect(up.type === 'command' && up.effects.length).toBe(2);
  });
});

describe('map', () => {
  it('generates a fully reachable map ending at the boss', () => {
    const map = generateMap(createRng(7));
    const seen = new Set(map.rows[0] ?? []);
    const queue = [...(map.rows[0] ?? [])];
    while (queue.length) {
      const id = queue.shift()!;
      for (const n of map.nodes[id]?.next ?? []) {
        if (!seen.has(n)) {
          seen.add(n);
          queue.push(n);
        }
      }
    }
    expect(seen.has(map.bossId)).toBe(true);
    for (const id of Object.keys(map.nodes)) expect(seen.has(id)).toBe(true);
  });

  it('availableNext returns row 0 from the start, then a node’s edges', () => {
    const map = generateMap(createRng(3));
    expect(availableNext(map, null)).toEqual(map.rows[0]);
    const first = map.rows[0]?.[0] ?? '';
    expect(availableNext(map, first)).toEqual(map.nodes[first]?.next);
  });
});

describe('run state', () => {
  it('builds, edits, and resolves the deck with upgrades', () => {
    const run = createRun({ captain: 'blackbeard', seed: 1, upgradeCap: 2 });
    expect(run.deck).toHaveLength(0);
    expect(run.gold).toBe(60);
    expect(run.shipHP).toBe(run.shipMaxHP);

    addCard(run, 'neutral_deck_swab');
    const uid = run.deck[0]!.uid;
    expect(canUpgrade(run, uid)).toBe(true);
    upgradeCard(run, uid);
    expect(run.deck[0]!.upgradeLevel).toBe(1);
    const resolved = resolveDeck(run)[0]!;
    expect(resolved.type === 'crewmate' && resolved.health).toBe(4); // upgrade applied

    removeCard(run, uid);
    expect(run.deck).toHaveLength(0);
  });

  it('Reinforced Hull raises max ship HP; gold is spendable', () => {
    const run = createRun({ captain: 'burke', seed: 1, upgradeCap: 2 });
    const before = run.shipMaxHP;
    const hull = RELICS.find((r) => r.id === 'reinforced_hull')!;
    addRelic(run, hull);
    expect(run.shipMaxHP).toBe(before + 15);
    expect(spendGold(run, 30)).toBe(true);
    expect(run.gold).toBe(30);
    expect(spendGold(run, 100)).toBe(false);
  });
});

describe('draft & rewards & encounters', () => {
  it('rolls a distinct card offer', () => {
    const choices = rollCardChoices(createRng(2), 'blackbeard');
    expect(choices).toHaveLength(DRAFT_CHOICES);
    expect(new Set(choices.map((c) => c.id)).size).toBe(DRAFT_CHOICES);
  });

  it('signature relic offer includes the captain’s class relic', () => {
    const relics = rollSignatureRelics(createRng(2), 'burke');
    expect(relics).toHaveLength(3);
    expect(relics.some((r) => r.id === 'iron_discipline')).toBe(true);
  });

  it('encounterForNode returns the right tier', () => {
    expect(encounterForNode(createRng(1), 'reckoning').tier).toBe('reckoning');
    expect(encounterForNode(createRng(1), 'bounty').tier).toBe('bounty');
    expect(encounterForNode(createRng(1), 'skirmish').tier).toBe('skirmish');
    expect(encounterForNode(createRng(1), 'event').tier).toBe('skirmish'); // non-combat falls back
  });
});
