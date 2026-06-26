import { describe, it, expect } from 'vitest';
import { dealDamageToShip, dealDamageToUnit } from '@/core/combat';
import { crew, deploy, makeBattle } from './helpers';

describe('damage', () => {
  it('reduces unit health and emits a damage event', () => {
    const state = makeBattle();
    const u = deploy(state.enemy, crew('grunt', 2, 4), 0, 0);
    dealDamageToUnit(state, state.enemy, u, 3);
    expect(u.health).toBe(1);
    expect(state.log.some((e) => e.type === 'damage')).toBe(true);
  });

  it('lethal damage sends the unit off the board and its card to the Depths', () => {
    const state = makeBattle();
    const u = deploy(state.enemy, crew('grunt', 2, 3), 0, 0);
    dealDamageToUnit(state, state.enemy, u, 5);
    expect(state.enemy.units[u.unitId]).toBeUndefined();
    expect(state.enemy.depths).toHaveLength(1);
    expect(state.log.some((e) => e.type === 'death')).toBe(true);
  });

  it('On Guard negates the next damage instance, then wears off', () => {
    const state = makeBattle();
    const u = deploy(state.enemy, crew('bosun', 1, 5, { keywords: ['on_guard'] }), 0, 0);
    expect(u.onGuard).toBe(true);

    dealDamageToUnit(state, state.enemy, u, 99); // fully absorbed
    expect(u.health).toBe(5);
    expect(u.onGuard).toBe(false);
    expect(state.log.some((e) => e.type === 'guard_negated')).toBe(true);

    dealDamageToUnit(state, state.enemy, u, 2); // now lands
    expect(u.health).toBe(3);
  });

  it('ship damage reduces ship HP and ending it wins the battle', () => {
    const state = makeBattle();
    state.phase = 'active';
    dealDamageToShip(state, state.enemy, 5);
    expect(state.enemy.shipHP).toBe(25);
    expect(state.phase).toBe('active');

    dealDamageToShip(state, state.enemy, 999);
    expect(state.phase).toBe('ended');
    expect(state.winner).toBe('player');
    expect(state.log.some((e) => e.type === 'battle_end')).toBe(true);
  });
});
