import { describe, it, expect } from 'vitest';
import { endTurn, livingUnits, playCrew, startBattle } from '@/core/combat';
import { enemyStep } from '@/core/ai';
import { boat, crew, handCardId, makeBattle } from '../combat/helpers';

describe('simple enemy AI', () => {
  it('plays a legal turn: deploys crew then attacks, and terminates', () => {
    const state = makeBattle({
      enemyDeck: [crew('grunt', 2, 2, { cost: 1 }), crew('rusher', 3, 1, { cost: 1, keywords: ['to_arms'] })],
      enemyBoat: boat({ rows: 1, cols: 2 }),
    });
    startBattle(state);
    endTurn(state, 'player'); // hand control to the enemy
    expect(state.active).toBe('enemy');

    let steps = 0;
    while (enemyStep(state) && steps < 50) steps += 1;

    expect(steps).toBeGreaterThan(0); // it actually did things
    expect(steps).toBeLessThan(50); // and stopped on its own (no infinite loop)
    expect(livingUnits(state.enemy).length).toBeGreaterThan(0); // deployed at least one crew
  });

  it('attacks the exposed player ship when the player has no crew', () => {
    const state = makeBattle({
      enemyDeck: [crew('rusher', 4, 1, { cost: 1, keywords: ['to_arms'] })],
    });
    startBattle(state);
    const startHP = state.player.shipHP;
    endTurn(state, 'player');

    let steps = 0;
    while (enemyStep(state) && steps < 50) steps += 1;

    expect(state.player.shipHP).toBeLessThan(startHP); // the rusher hit the undefended ship
  });

  it('attacks a blocking player crew instead of stalling', () => {
    const state = makeBattle({
      playerDeck: [crew('blocker', 0, 5, { cost: 1 })],
      enemyDeck: [crew('rusher', 3, 1, { cost: 1, keywords: ['to_arms'] })],
    });
    startBattle(state);
    const blocker = playCrew(state, 'player', handCardId(state.player, 'blocker'), { row: 0, col: 0 });
    endTurn(state, 'player'); // enemy turn

    let steps = 0;
    while (enemyStep(state) && steps < 50) steps += 1;

    expect(state.player.units[blocker]?.health).toBeLessThan(5); // the rusher hit the blocker
  });
});
