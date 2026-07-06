import { describe, it, expect } from 'vitest';
import { createRng } from '@/core/rng';
import {
  addCard,
  addRelic,
  advanceAct,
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
  rollReward,
  rollShop,
  rollUpgradeChoices,
  rollSignatureRelics,
  spendGold,
  upgradeCard,
} from '@/core/run';
import { DRAFT_CHOICES } from '@/config/constants';
import { BLACK_MARKET_CARDS, PLAYER_CARDS, RELICS } from '@/content';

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

  it('advancing an act bumps the counter, patches the hull 25%, and rolls a fresh map', () => {
    const run = createRun({ captain: 'davy_jones', seed: 9, upgradeCap: 2 });
    run.shipHP = 5;
    const oldMap = run.map;
    advanceAct(run);
    expect(run.act).toBe(2);
    expect(run.shipHP).toBe(5 + Math.floor(run.shipMaxHP * 0.25)); // a 25% patch-up, not a full heal
    expect(run.shipHP).toBeLessThan(run.shipMaxHP);
    expect(run.nodeId).toBeNull();
    expect(run.cleared).toHaveLength(0);
    expect(run.map).not.toBe(oldMap); // a fresh map was rolled for the new act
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

describe('reward tiers', () => {
  it('reckoning gives all three; bounty gives gold + relic; skirmish gives exactly one outcome', () => {
    const run = createRun({ captain: 'blackbeard', seed: 1, upgradeCap: 2 });
    const reck = rollReward(run.rng, run, 'reckoning');
    expect(reck.gold).toBeGreaterThan(0);
    expect(reck.cards.length).toBeGreaterThan(0);
    expect(reck.relics.length).toBeGreaterThan(0);

    const bounty = rollReward(run.rng, run, 'bounty');
    expect(bounty.gold).toBeGreaterThan(0);
    expect(bounty.cards).toHaveLength(0);
    expect(bounty.relics.length).toBeGreaterThan(0);

    for (let i = 0; i < 40; i++) {
      const s = rollReward(run.rng, run, 'skirmish');
      const outcomes = [s.gold > 0, s.cards.length > 0, s.relics.length > 0, s.upgrades.length > 0].filter(Boolean).length;
      expect(outcomes).toBe(1); // exactly one of gold / card / relic / upgrade
    }
  });

  it('the upgrade choice offers only upgradeable cards (and none when there are none)', () => {
    const run = createRun({ captain: 'blackbeard', seed: 2, upgradeCap: 2 });
    expect(rollUpgradeChoices(run.rng, run)).toHaveLength(0); // empty deck → no upgrade outcome

    addCard(run, 'neutral_deck_swab'); // has an upgrade path
    addCard(run, 'neutral_corsair');
    const choices = rollUpgradeChoices(run.rng, run);
    expect(choices.length).toBe(2); // only the two upgradeable cards (fewer than 3)
    expect(choices.every((c) => c.level === 1 && c.uid && c.card)).toBe(true);
  });
});

describe('map ports', () => {
  it('places ports only in the back half of the route', () => {
    for (const seed of [1, 2, 3, 7, 11]) {
      const map = generateMap(createRng(seed));
      const portStart = Math.max(1, Math.floor((map.rows.length - 2) * 0.5));
      for (const node of Object.values(map.nodes)) {
        if (node.type === 'port') expect(node.row).toBeGreaterThanOrEqual(portStart);
      }
    }
  });

  it('only ever flags a PORT node as black market', () => {
    for (const seed of [1, 2, 3, 7, 11, 13, 17, 23]) {
      for (const node of Object.values(generateMap(createRng(seed)).nodes)) {
        if (node.blackMarket) expect(node.type).toBe('port');
      }
    }
  });
});

describe('black market shop', () => {
  it('stocks more goods, pricier and pre-upgraded, vs a standard port', () => {
    const std = rollShop(createRng(5), false);
    const black = rollShop(createRng(5), true);
    const cards = (s: typeof std) => s.filter((i) => i.kind === 'card');
    expect(cards(std).every((c) => c.kind === 'card' && c.level === 0)).toBe(true);
    expect(cards(black).length).toBeGreaterThan(cards(std).length); // 4 vs 3
    expect(cards(black).every((c) => c.kind === 'card' && c.level === 1)).toBe(true); // pre-upgraded
    // two relics on the black market vs one standard
    expect(black.filter((i) => i.kind === 'relic').length).toBe(2);
    expect(std.filter((i) => i.kind === 'relic').length).toBe(1);
  });

  it('keeps exclusives out of the draftable pool but stocks them (and they resolve when bought)', () => {
    const draftable = new Set(PLAYER_CARDS.map((c) => c.id));
    for (const c of BLACK_MARKET_CARDS) expect(draftable.has(c.id)).toBe(false); // never in draft/standard shop
    const exclusiveIds = new Set(BLACK_MARKET_CARDS.map((c) => c.id));
    const black = rollShop(createRng(5), true);
    expect(black.some((i) => i.kind === 'card' && exclusiveIds.has(i.card.id))).toBe(true); // a black market stocks them
    expect(() => cardById(BLACK_MARKET_CARDS[0]!.id)).not.toThrow(); // a purchased copy resolves in the deck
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
