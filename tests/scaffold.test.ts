import { describe, it, expect } from 'vitest';
import {
  HAND_CAP,
  MORALE_CAP,
  MORALE_START,
  CARD_UPGRADE_CAP,
  RULES,
} from '@/config/constants';
import { BOATS, STARTING_BOAT, CAPTAINS, validateAllContent } from '@/content';

describe('config invariants', () => {
  it('Morale cap is at least the start value', () => {
    expect(MORALE_CAP).toBeGreaterThanOrEqual(MORALE_START);
  });
  it('hand cap is 15 (spec §18)', () => {
    expect(HAND_CAP).toBe(15);
  });
  it('card upgrade cap is 2 (spec §10/§18)', () => {
    expect(CARD_UPGRADE_CAP).toBe(2);
  });
  it('crew card policy is the confirmed consume-while-alive rule', () => {
    expect(RULES.crewCardPolicy).toBe('consume-while-alive');
  });
  it('combat retaliation is on (designer override of spec §4 — defenders strike back)', () => {
    expect(RULES.combatRetaliation).toBe(true);
  });
});

describe('boats (source of truth for grid/HP/draw)', () => {
  it('every boat draws within the hand cap', () => {
    for (const b of BOATS) expect(b.drawPerTurn).toBeLessThanOrEqual(HAND_CAP);
  });
  it('starting boat is a 2x1 grid with a lean draw', () => {
    expect(STARTING_BOAT.grid).toEqual({ rows: 1, cols: 2 });
    expect(STARTING_BOAT.drawPerTurn).toBe(3);
  });
});

describe('captains', () => {
  it('ships the three starting captains', () => {
    expect(CAPTAINS.map((c) => c.id)).toEqual(['blackbeard', 'burke', 'davy_jones']);
  });
});

describe('content integrity', () => {
  it('has no error-level validation issues (stubs included)', () => {
    const errors = validateAllContent().filter((i) => i.level === 'error');
    expect(errors).toEqual([]);
  });
});
