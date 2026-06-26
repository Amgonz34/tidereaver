/**
 * Effect-vocabulary tests for the formerly no-op actions (move_position, return_to_hand, summon,
 * add_card) plus the three relics they unblock (Old Compass, Life Boat, Weighted Dice).
 */
import { describe, it, expect } from 'vitest';
import { createRng } from '@/core/rng';
import {
  activateRelic,
  applyEffect,
  createBattle,
  dealDamageToUnit,
  spawnToken,
  startBattle,
  type BattleState,
  type EffectTarget,
} from '@/core/combat';
import { cardById } from '@/content';
import type { Boat, Card } from '@/schema';

const COL2_2ROW: Boat = { id: 'tb2', name: 'Two Rows', grid: { rows: 2, cols: 1 }, shipHP: 40, drawPerTurn: 5, art: 'boat/tb2' };
const FLAT: Boat = { id: 'tbf', name: 'Flat', grid: { rows: 1, cols: 2 }, shipHP: 40, drawPerTurn: 5, art: 'boat/tbf' };
const ENEMY: Boat = { id: 'tbe', name: 'E', grid: { rows: 1, cols: 2 }, shipHP: 20, drawPerTurn: 2, art: 'boat/tbe' };

const VANILLA = (id: string, atk: number, hp: number): Card => ({ id, name: id, type: 'crewmate', class: 'neutral', cost: 1, attack: atk, health: hp, keywords: [], text: '', art: 'crew/x' });

function build(boat: Boat, relics: string[] = []): BattleState {
  const s = createBattle({
    rng: createRng(1),
    player: { boat, deck: [], relics },
    enemy: { boat: ENEMY, deck: [] },
    cardResolver: (id) => { try { return cardById(id); } catch { return undefined; } },
  });
  startBattle(s);
  return s;
}

const unitTarget = (s: BattleState, unitId: string): EffectTarget => ({ kind: 'unit', unit: s.player.units[unitId]!, side: 'player' });

describe('effect vocabulary', () => {
  it('move_position relocates a unit to the back row', () => {
    const s = build(COL2_2ROW);
    const u = spawnToken(s, s.player, VANILLA('mover', 2, 2), { row: 0, col: 0 })!;
    applyEffect({ action: 'move_position', target: 'chosen', slot: 'back' }, { state: s, side: 'player', chosen: unitTarget(s, u.unitId) });
    expect(s.player.units[u.unitId]!.row).toBe(1);
  });

  it('return_to_hand bounces a board crew into the hand', () => {
    const s = build(FLAT);
    const u = spawnToken(s, s.player, VANILLA('boomerang', 2, 2), { row: 0, col: 0 })!;
    applyEffect({ action: 'return_to_hand', target: 'chosen' }, { state: s, side: 'player', chosen: unitTarget(s, u.unitId) });
    expect(s.player.units[u.unitId]).toBeUndefined();
    expect(s.player.hand.some((c) => c.card.id === 'boomerang')).toBe(true);
  });

  it('summon spawns a token from the injected resolver', () => {
    const s = build(FLAT);
    applyEffect({ action: 'summon', target: 'self', crewmateId: 'neutral_deck_swab', count: 1 }, { state: s, side: 'player' });
    expect(Object.values(s.player.units).some((u) => u.cardId === 'neutral_deck_swab')).toBe(true);
  });

  it('add_card deposits a card into the chosen pile', () => {
    const s = build(FLAT);
    const before = s.player.hand.length;
    applyEffect({ action: 'add_card', target: 'self', cardId: 'neutral_corsair', to: 'hand' }, { state: s, side: 'player' });
    expect(s.player.hand.length).toBe(before + 1);
    expect(s.player.hand.some((c) => c.card.id === 'neutral_corsair')).toBe(true);
  });

  it('enemy_all damage hits every enemy crew (AOE)', () => {
    const s = build(FLAT);
    const a = spawnToken(s, s.enemy, VANILLA('a', 1, 5), { row: 0, col: 0 })!;
    const b = spawnToken(s, s.enemy, VANILLA('b', 1, 5), { row: 0, col: 1 })!;
    applyEffect({ action: 'damage', target: 'enemy_all', value: 2 }, { state: s, side: 'player' });
    expect(s.enemy.units[a.unitId]!.health).toBe(3);
    expect(s.enemy.units[b.unitId]!.health).toBe(3);
  });

  it('times re-rolls a random target each pass (multi-hit scatter)', () => {
    const s = build(FLAT);
    const a = spawnToken(s, s.enemy, VANILLA('a', 1, 9), { row: 0, col: 0 })!;
    const b = spawnToken(s, s.enemy, VANILLA('b', 1, 9), { row: 0, col: 1 })!;
    applyEffect({ action: 'damage', target: 'enemy_random_any', value: 1, times: 4 }, { state: s, side: 'player' });
    const dealt = (9 - s.enemy.units[a.unitId]!.health) + (9 - s.enemy.units[b.unitId]!.health);
    expect(dealt).toBe(4); // four total hits spread across the two units
  });

  it('a target-anything command can hit the enemy ship directly', () => {
    const s = build(FLAT);
    spawnToken(s, s.enemy, VANILLA('wall', 1, 5), { row: 0, col: 0 }); // a wall is up
    const before = s.enemy.shipHP;
    applyEffect({ action: 'damage', target: 'chosen', value: 4 }, { state: s, side: 'player', chosen: { kind: 'ship', side: 'enemy' } });
    expect(s.enemy.shipHP).toBe(before - 4); // ignored the wall
  });
});

describe('relics unblocked by the vocabulary', () => {
  it('Old Compass buffs the back row when the front falls', () => {
    const s = build(COL2_2ROW, ['old_compass']);
    const front = spawnToken(s, s.player, VANILLA('front', 2, 2), { row: 0, col: 0 })!;
    const back = spawnToken(s, s.player, VANILLA('back', 1, 3), { row: 1, col: 0 })!;
    dealDamageToUnit(s, s.player, s.player.units[front.unitId]!, 10); // front dies → back moves up
    expect(s.player.units[front.unitId]).toBeUndefined();
    expect(s.player.units[back.unitId]!.attack).toBe(2); // +1
    expect(s.player.units[back.unitId]!.maxHealth).toBe(4); // +1
  });

  it('Life Boat returns the most-wounded crew to hand', () => {
    const s = build(FLAT, ['life_boat']);
    const hurt = spawnToken(s, s.player, VANILLA('hurt', 2, 5), { row: 0, col: 0 })!;
    dealDamageToUnit(s, s.player, s.player.units[hurt.unitId]!, 3); // 5 → 2
    expect(activateRelic(s, 'player', 'life_boat')).toBe(true);
    expect(s.player.units[hurt.unitId]).toBeUndefined();
    expect(s.player.hand.some((c) => c.card.id === 'hurt')).toBe(true);
  });

  it('Weighted Dice pins the highest-cost affordable card for the next draw', () => {
    const s = build(FLAT, ['weighted_dice']);
    s.player.morale = 6;
    s.player.draw.push({ instanceId: 'cheap', card: cardById('neutral_deck_swab'), upgradeLevel: 0 });
    s.player.draw.push({ instanceId: 'pinme', card: cardById('neutral_first_mate'), upgradeLevel: 0 }); // cost 4
    expect(activateRelic(s, 'player', 'weighted_dice')).toBe(true);
    expect(s.player.pinnedDraw).toBe('pinme');
  });
});
