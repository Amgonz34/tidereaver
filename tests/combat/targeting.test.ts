import { describe, it, expect } from 'vitest';
import { canTargetShip, removeUnit, targetableUnits } from '@/core/combat';
import { boat, crew, deploy, makeBattle } from './helpers';

describe('targeting rule', () => {
  it('only the front-most occupied row is targetable; ship is walled', () => {
    const def = makeBattle({ enemyBoat: boat({ rows: 2, cols: 2 }) }).enemy;
    const front = deploy(def, crew('front', 1, 1), 0, 0);
    deploy(def, crew('back', 1, 1), 1, 0);

    const ids = targetableUnits(def).map((u) => u.unitId);
    expect(ids).toEqual([front.unitId]); // back-row crew are shielded
    expect(canTargetShip(def)).toBe(false);
  });

  it('an empty front row exposes the back row', () => {
    const def = makeBattle({ enemyBoat: boat({ rows: 2, cols: 2 }) }).enemy;
    const front = deploy(def, crew('front', 1, 1), 0, 0);
    const back = deploy(def, crew('back', 1, 1), 1, 0);

    removeUnit(def, front.unitId);
    const ids = targetableUnits(def).map((u) => u.unitId);
    expect(ids).toEqual([back.unitId]);
    expect(canTargetShip(def)).toBe(false);
  });

  it('the ship becomes targetable only when no crew remain', () => {
    const def = makeBattle({ enemyBoat: boat({ rows: 1, cols: 2 }) }).enemy;
    expect(canTargetShip(def)).toBe(true);
    const u = deploy(def, crew('wall', 1, 1), 0, 0);
    expect(canTargetShip(def)).toBe(false);
    removeUnit(def, u.unitId);
    expect(canTargetShip(def)).toBe(true);
  });

  it('Dead Shot ignores rows and the wall entirely', () => {
    const def = makeBattle({ enemyBoat: boat({ rows: 2, cols: 2 }) }).enemy;
    const front = deploy(def, crew('front', 1, 1), 0, 0);
    const back = deploy(def, crew('back', 1, 1), 1, 0);

    const ids = targetableUnits(def, { deadShot: true }).map((u) => u.unitId).sort();
    expect(ids).toEqual([front.unitId, back.unitId].sort());
    expect(canTargetShip(def, { deadShot: true })).toBe(true); // can hit ship past the wall
  });
});
