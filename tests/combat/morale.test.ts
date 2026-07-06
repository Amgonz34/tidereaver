import { describe, it, expect } from 'vitest';
import { moraleForTurn } from '@/core/combat';
import { MORALE_CAP, MORALE_START } from '@/config/constants';

describe('moraleForTurn', () => {
  it('starts at MORALE_START on the first turn (the player-only opening floor lives in beginTurn)', () => {
    expect(moraleForTurn(1)).toBe(MORALE_START);
  });

  it('grows by 1 each turn up to the cap', () => {
    expect(moraleForTurn(2)).toBe(2);
    expect(moraleForTurn(6)).toBe(6);
    expect(moraleForTurn(MORALE_CAP)).toBe(MORALE_CAP);
  });

  it('never exceeds the cap', () => {
    expect(moraleForTurn(7)).toBe(MORALE_CAP);
    expect(moraleForTurn(99)).toBe(MORALE_CAP);
  });

  it('is 0 before any turn has been taken', () => {
    expect(moraleForTurn(0)).toBe(0);
  });
});
