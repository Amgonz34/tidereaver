/**
 * Enemy Captain Commands (the AI now plays them). Damage commands always target anybody — any
 * player crew OR the player ship directly, ignoring the wall — and buff commands pump the enemy line.
 */
import { describe, it, expect } from 'vitest';
import { createRng } from '@/core/rng';
import { createBattle, endTurn, startBattle, type BattleState } from '@/core/combat';
import { enemyStep } from '@/core/ai';
import type { Boat, Card } from '@/schema';

const BOAT = (id: string): Boat => ({ id, name: id, grid: { rows: 1, cols: 2 }, shipHP: 30, drawPerTurn: 3, art: `boat/${id}` });

const E_BURN: Card = {
  id: 'enemy_test_burn', name: 'Test Burn', type: 'command', class: 'enemy', cost: 1,
  keywords: ['dead_shot'], text: 'Deal 3 to any.', art: 'command/x',
  effects: [{ action: 'damage', target: 'chosen', value: 3 }], targeting: 'enemy_any',
};
const E_BUFF: Card = {
  id: 'enemy_test_buff', name: 'Test Buff', type: 'command', class: 'enemy', cost: 1,
  keywords: [], text: 'Enemy crew +1/+1.', art: 'command/y',
  effects: [{ action: 'buff', target: 'ally_all', attack: 1, health: 1 }], targeting: 'none',
};
const E_CREW: Card = { id: 'enemy_test_crew', name: 'Grunt', type: 'crewmate', class: 'enemy', cost: 0, attack: 2, health: 3, keywords: [], text: '', art: 'crew/g' };

function toEnemyTurn(player: Card[], enemyDeck: Card[]): BattleState {
  const s = createBattle({
    rng: createRng(1),
    player: { boat: BOAT('p'), deck: player },
    enemy: { boat: BOAT('e'), deck: enemyDeck },
  });
  startBattle(s);
  endTurn(s, 'player'); // hand control to the enemy (turn 1, 1 Morale)
  return s;
}

describe('enemy commands', () => {
  it('plays a damage command straight at the player ship when the wall is down', () => {
    const s = toEnemyTurn([], [E_BURN]);
    const before = s.player.shipHP;
    const acted = enemyStep(s);
    expect(acted).toBe(true);
    expect(s.player.shipHP).toBe(before - 3); // burned the hull directly, no crew needed
  });

  it('plays a buff command on its own deployed crew', () => {
    const s = toEnemyTurn([], [E_CREW, E_BUFF]);
    enemyStep(s); // deploy the grunt (cheapest crew first)
    const grunt = Object.values(s.enemy.units)[0]!;
    expect(grunt.attack).toBe(2);
    enemyStep(s); // now buff it
    expect(Object.values(s.enemy.units)[0]!.attack).toBe(3); // +1/+1 applied
  });
});
