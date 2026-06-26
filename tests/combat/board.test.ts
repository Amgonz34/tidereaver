import { describe, it, expect } from 'vitest';
import {
  emptySlots,
  frontMostOccupiedRow,
  hasUnitWithCardId,
  isSlotEmpty,
  livingUnits,
  removeUnit,
  unitsInRow,
} from '@/core/combat';
import { boat, crew, deploy, makeBattle } from './helpers';

describe('board', () => {
  it('starts empty with one slot per grid cell', () => {
    const s = makeBattle({ playerBoat: boat({ rows: 2, cols: 2 }) }).player;
    expect(emptySlots(s)).toHaveLength(4);
    expect(livingUnits(s)).toHaveLength(0);
    expect(frontMostOccupiedRow(s)).toBeNull();
  });

  it('tracks placement, occupancy, and rows', () => {
    const s = makeBattle({ playerBoat: boat({ rows: 2, cols: 2 }) }).player;
    deploy(s, crew('gull', 2, 2), 1, 1); // back row first (allowed — placement is free)

    expect(isSlotEmpty(s, 1, 1)).toBe(false);
    expect(emptySlots(s)).toHaveLength(3);
    expect(unitsInRow(s, 1)).toHaveLength(1);
    expect(frontMostOccupiedRow(s)).toBe(1); // back row is the front-most OCCUPIED row
    expect(hasUnitWithCardId(s, 'gull')).toBe(true);

    deploy(s, crew('shark', 3, 3), 0, 0); // now front row is occupied
    expect(frontMostOccupiedRow(s)).toBe(0);
  });

  it('rejects placing into an occupied or out-of-bounds slot', () => {
    const s = makeBattle({ playerBoat: boat({ rows: 1, cols: 2 }) }).player;
    deploy(s, crew('a', 1, 1), 0, 0);
    expect(() => deploy(s, crew('b', 1, 1), 0, 0)).toThrow();
    expect(() => deploy(s, crew('c', 1, 1), 1, 0)).toThrow(); // no row 1 on a 2x1 boat
  });

  it('removeUnit frees the slot', () => {
    const s = makeBattle({ playerBoat: boat({ rows: 1, cols: 2 }) }).player;
    const u = deploy(s, crew('a', 1, 1), 0, 0);
    removeUnit(s, u.unitId);
    expect(isSlotEmpty(s, 0, 0)).toBe(true);
    expect(livingUnits(s)).toHaveLength(0);
  });
});
