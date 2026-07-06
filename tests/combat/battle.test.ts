import { describe, it, expect } from 'vitest';
import { attack, endTurn, legalAttackTargets, playCrew, playableCrew, startBattle } from '@/core/combat';
import { boat, crew, deploy, handCardId, makeBattle } from './helpers';

describe('battle — turn structure', () => {
  it('the player takes the first turn, with the opening Morale floor and a fresh hand', () => {
    const state = makeBattle({ playerDeck: [crew('a', 1, 1)] });
    startBattle(state);
    expect(state.active).toBe('player');
    expect(state.player.morale).toBe(2); // turn-1 opening floor (MORALE_OPENING)
    expect(state.player.hand).toHaveLength(1);
    expect(state.log[0]?.type).toBe('battle_start');
  });

  it('discards the hand at end of turn and grows Morale across turns', () => {
    const state = makeBattle({ playerDeck: [crew('a', 1, 1), crew('b', 1, 1), crew('c', 1, 1)] });
    startBattle(state);
    expect(state.player.hand).toHaveLength(3);

    endTurn(state, 'player');
    expect(state.player.hand).toHaveLength(0);
    expect(state.player.discard).toHaveLength(3);
    expect(state.active).toBe('enemy');
    expect(state.enemy.morale).toBe(1); // enemy keeps the plain curve (floor is player-only)

    endTurn(state, 'enemy');
    expect(state.active).toBe('player');
    expect(state.player.morale).toBe(2); // turn 2 → curve (unchanged by the floor)
  });
});

describe('battle — playing crew & attacking', () => {
  it('pays Morale to deploy and respects summoning sickness', () => {
    const state = makeBattle({ playerDeck: [crew('slow', 5, 1, { cost: 1 })] });
    startBattle(state);
    const unitId = playCrew(state, 'player', handCardId(state.player, 'slow'), { row: 0, col: 0 });

    expect(state.player.morale).toBe(1); // opened with 2, paid 1
    expect(legalAttackTargets(state, 'player', unitId)).toHaveLength(0); // can't act the turn it lands
    expect(() => attack(state, 'player', unitId, { kind: 'ship' })).toThrow();
  });

  it('To Arms lets a crewmate attack the turn it is played', () => {
    const state = makeBattle({ playerDeck: [crew('striker', 5, 1, { cost: 1, keywords: ['to_arms'] })] });
    startBattle(state);
    const unitId = playCrew(state, 'player', handCardId(state.player, 'striker'), { row: 0, col: 0 });
    attack(state, 'player', unitId, { kind: 'ship' });
    expect(state.enemy.shipHP).toBe(25); // 30 − 5, enemy has no crew so the ship is exposed
  });

  it('defenders retaliate when attacked — a non-lethal trade damages both', () => {
    const state = makeBattle({
      playerDeck: [crew('striker', 2, 4, { cost: 1, keywords: ['to_arms'] })],
    });
    startBattle(state);
    const striker = playCrew(state, 'player', handCardId(state.player, 'striker'), { row: 0, col: 0 });
    const guard = deploy(state.enemy, crew('guard', 1, 4), 0, 0);

    expect(() => attack(state, 'player', striker, { kind: 'ship' })).toThrow(); // walled by the guard
    attack(state, 'player', striker, { kind: 'unit', unitId: guard.unitId });

    expect(state.enemy.units[guard.unitId]?.health).toBe(2); // took the striker's 2
    expect(state.player.units[striker]?.health).toBe(3); // took 1 back in retaliation
  });

  it('a lethal trade can kill both attacker and defender (both → Depths)', () => {
    const state = makeBattle({
      playerDeck: [crew('striker', 5, 2, { cost: 1, keywords: ['to_arms'] })],
    });
    startBattle(state);
    const striker = playCrew(state, 'player', handCardId(state.player, 'striker'), { row: 0, col: 0 });
    const guard = deploy(state.enemy, crew('guard', 3, 5), 0, 0);

    attack(state, 'player', striker, { kind: 'unit', unitId: guard.unitId });

    expect(state.enemy.units[guard.unitId]).toBeUndefined(); // striker's 5 ≥ 5 hp
    expect(state.player.units[striker]).toBeUndefined(); // guard's 3 retaliation ≥ 2 hp
    expect(state.enemy.depths).toHaveLength(1);
    expect(state.player.depths).toHaveLength(1);
  });

  it('attacking a ship draws no retaliation', () => {
    const state = makeBattle({
      playerDeck: [crew('cannon', 4, 1, { cost: 1, keywords: ['to_arms'] })],
    });
    startBattle(state);
    const cannon = playCrew(state, 'player', handCardId(state.player, 'cannon'), { row: 0, col: 0 });
    attack(state, 'player', cannon, { kind: 'ship' });
    expect(state.player.units[cannon]?.health).toBe(1); // a ship can't hit back
  });

  it('On Guard blocks the whole exchange: hit negated AND no retaliation', () => {
    const state = makeBattle({
      playerDeck: [crew('striker', 4, 3, { cost: 1, keywords: ['to_arms'] })],
    });
    startBattle(state);
    const striker = playCrew(state, 'player', handCardId(state.player, 'striker'), { row: 0, col: 0 });
    const guard = deploy(state.enemy, crew('guard', 2, 5, { keywords: ['on_guard'] }), 0, 0);

    attack(state, 'player', striker, { kind: 'unit', unitId: guard.unitId });

    expect(state.enemy.units[guard.unitId]?.health).toBe(5); // incoming damage negated
    expect(state.enemy.units[guard.unitId]?.onGuard).toBe(false); // On Guard consumed
    expect(state.player.units[striker]?.health).toBe(3); // shield blocked the exchange — no retaliation
  });
});

describe('battle — duplicate crew', () => {
  it('lets you field both copies of a crew at once (each drafted copy is its own instance)', () => {
    const state = makeBattle({
      playerDeck: [crew('twin', 2, 2, { cost: 0 }), crew('twin', 2, 2, { cost: 0 })],
    });
    startBattle(state);
    const twins = state.player.hand.filter((ci) => ci.card.id === 'twin');
    expect(twins).toHaveLength(2);

    const firstUnit = playCrew(state, 'player', twins[0]!.instanceId, { row: 0, col: 0 });
    // The second copy is still playable while the first is alive — no duplicate restriction.
    expect(playableCrew(state, 'player').some((ci) => ci.card.id === 'twin')).toBe(true);
    const secondUnit = playCrew(state, 'player', twins[1]!.instanceId, { row: 0, col: 1 });

    expect(firstUnit).not.toBe(secondUnit);
    expect(Object.values(state.player.units).filter((u) => u.cardId === 'twin')).toHaveLength(2);
  });
});

describe('battle — winning', () => {
  it('ends when a ship reaches 0 HP', () => {
    const state = makeBattle({
      playerDeck: [crew('cannon', 9, 1, { cost: 1, keywords: ['to_arms'] })],
      enemyBoat: boat({ rows: 1, cols: 2 }, 8), // 8 ship HP
    });
    startBattle(state);
    const cannon = playCrew(state, 'player', handCardId(state.player, 'cannon'), { row: 0, col: 0 });
    attack(state, 'player', cannon, { kind: 'ship' }); // 9 ≥ 8
    expect(state.phase).toBe('ended');
    expect(state.winner).toBe('player');
  });
});

describe('battle — overkill spillover', () => {
  it('damage beyond a killed crew’s health carries through to the ship', () => {
    const state = makeBattle({
      playerDeck: [crew('breaker', 5, 3, { cost: 1, keywords: ['to_arms'] })],
      enemyBoat: boat({ rows: 1, cols: 2 }, 20),
    });
    startBattle(state);
    const breaker = playCrew(state, 'player', handCardId(state.player, 'breaker'), { row: 0, col: 0 });
    const chaff = deploy(state.enemy, crew('chaff', 1, 2), 0, 0);

    attack(state, 'player', breaker, { kind: 'unit', unitId: chaff.unitId });
    expect(state.enemy.units[chaff.unitId]).toBeUndefined();
    expect(state.enemy.shipHP).toBe(17); // 20 − (5 − 2) overkill
  });

  it('On Guard negates the hit, so nothing spills to the ship', () => {
    const state = makeBattle({
      playerDeck: [crew('breaker', 9, 3, { cost: 1, keywords: ['to_arms'] })],
      enemyBoat: boat({ rows: 1, cols: 2 }, 20),
    });
    startBattle(state);
    const breaker = playCrew(state, 'player', handCardId(state.player, 'breaker'), { row: 0, col: 0 });
    const wall = deploy(state.enemy, crew('wall', 1, 4, { keywords: ['on_guard'] }), 0, 0);

    attack(state, 'player', breaker, { kind: 'unit', unitId: wall.unitId });
    expect(state.enemy.units[wall.unitId]?.health).toBe(4); // negated, alive
    expect(state.enemy.shipHP).toBe(20); // no kill → no spill
  });
});
