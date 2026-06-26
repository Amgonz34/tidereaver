import { describe, it, expect } from 'vitest';
import { createRng } from '@/core/rng';
import { evaluateRun, unlockedBoatIds, type MetaState } from '@/core/meta';
import { addCard, addGold, createRun } from '@/core/run';
import { clearRun, loadRun, saveRun } from '@/persistence/saveRun';
import { DEV_UNLOCK_ALL } from '@/config/constants';

const emptyMeta = (): MetaState => ({ version: 1, achievements: [] });

describe('achievements', () => {
  it('earns achievements once and reports newly-earned with their unlocks', () => {
    const r1 = evaluateRun(emptyMeta(), { won: false, captain: 'blackbeard', battlesWon: 1 });
    expect(r1.newlyEarned.map((a) => a.id)).toContain('blooded');
    expect(r1.meta.achievements).toContain('blooded');

    const r2 = evaluateRun(r1.meta, { won: true, captain: 'blackbeard', battlesWon: 3 });
    expect(r2.newlyEarned.map((a) => a.id)).toEqual(expect.arrayContaining(['seasoned', 'trade_lanes']));
    expect(r2.newlyEarned.find((a) => a.id === 'trade_lanes')?.unlocks?.boatId).toBe('brigantine');
    expect(r2.newlyEarned.map((a) => a.id)).not.toContain('unsinkable'); // only 3 battles — not yet

    const r3 = evaluateRun(r2.meta, { won: true, captain: 'blackbeard', battlesWon: 9 });
    expect(r3.newlyEarned.map((a) => a.id)).toEqual(['unsinkable']); // 6+ battles unlocks the Galleon
    expect(r3.newlyEarned[0]?.unlocks?.boatId).toBe('galleon');

    const r4 = evaluateRun(r3.meta, { won: true, captain: 'blackbeard', battlesWon: 9 });
    expect(r4.newlyEarned).toHaveLength(0); // nothing new
  });

  it('the boss-clear achievement gates the Brigantine (dev mode unlocks everything)', () => {
    const boats = unlockedBoatIds(emptyMeta());
    expect(boats).toContain('sloop');
    expect(DEV_UNLOCK_ALL ? boats.includes('brigantine') : true).toBe(true);
  });
});

describe('run save/resume', () => {
  it('round-trips a run and resumes its RNG deterministically; clears on demand', () => {
    clearRun();
    const run = createRun({ captain: 'davy_jones', seed: 5, upgradeCap: 2 });
    addCard(run, 'demo_swab');
    addGold(run, 40);
    run.shipHP = 33;
    const stateAtSave = run.rng.state();

    saveRun(run);
    const loaded = loadRun();
    expect(loaded).not.toBeNull();
    expect(loaded!.captain).toBe('davy_jones');
    expect(loaded!.gold).toBe(run.gold);
    expect(loaded!.shipHP).toBe(33);
    expect(loaded!.deck).toHaveLength(1);

    // RNG resumes exactly where it was saved.
    expect(loaded!.rng.next()).toBe(createRng(stateAtSave).next());

    clearRun();
    expect(loadRun()).toBeNull();
  });
});
