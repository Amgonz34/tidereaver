/**
 * Meta-progression (§11). Persistent across runs: achievements earned, which gate content unlocks
 * (boats and captains). Achievements are the source of truth; unlocks are DERIVED from them plus
 * the always-available defaults. The `DEV_UNLOCK_ALL` flag opens everything for testing (§0).
 */
import { DEV_UNLOCK_ALL } from '@/config/constants';
import type { CaptainId } from '@/schema';
import { BOATS } from '@/content';

const ALL_BOAT_IDS = BOATS.map((b) => b.id);
const ALL_CAPTAIN_IDS: CaptainId[] = ['blackbeard', 'burke', 'davy_jones'];

/** Always available from a fresh save (§11: the original 3 captains + the starting boat). */
const DEFAULT_BOAT_IDS = ['sloop'];
const DEFAULT_CAPTAIN_IDS: CaptainId[] = ['blackbeard', 'burke', 'davy_jones'];

export interface MetaState {
  version: number;
  achievements: string[];
}

export const META_VERSION = 1;
export const DEFAULT_META: MetaState = { version: META_VERSION, achievements: [] };

/** A summary of a finished run, used to evaluate which achievements were earned. */
export interface RunSummary {
  /** Beat the FINAL act's boss (cleared the whole run). */
  won: boolean;
  captain: CaptainId;
  battlesWon: number;
  /** How many act bosses were defeated this run (Thorn = 1, Kraken = 2, the Wraith = 3). */
  actsCleared: number;
}

export interface Achievement {
  id: string;
  name: string;
  description: string;
  /** Content this achievement unlocks when first earned. */
  unlocks?: { boatId?: string; captainId?: CaptainId };
  isEarned: (summary: RunSummary) => boolean;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'blooded', name: 'Blooded', description: 'Win a battle.', isEarned: (s) => s.battlesWon >= 1 },
  { id: 'seasoned', name: 'Seasoned Crew', description: 'Win 3 battles in one run.', isEarned: (s) => s.battlesWon >= 3 },
  {
    id: 'trade_lanes',
    name: 'The Trade Lanes',
    description: 'Defeat Sea Admiral Augustus Thorn (clear Act 1).',
    unlocks: { boatId: 'brigantine' },
    isEarned: (s) => s.actsCleared >= 1,
  },
  {
    id: 'the_deep',
    name: 'Into the Deep',
    description: 'Slay the Kraken (clear Act 2).',
    unlocks: { boatId: 'galleon' },
    isEarned: (s) => s.actsCleared >= 2,
  },
  {
    id: 'ghost_tide',
    name: 'The Ghost Tide',
    description: 'Banish the Wraith Captain (clear Act 3 — the true ending).',
    isEarned: (s) => s.actsCleared >= 3,
  },
];

/** Evaluate a finished run: return updated meta + the newly-earned achievements (for a UI flourish). */
export function evaluateRun(meta: MetaState, summary: RunSummary): { meta: MetaState; newlyEarned: Achievement[] } {
  const newlyEarned = ACHIEVEMENTS.filter((a) => !meta.achievements.includes(a.id) && a.isEarned(summary));
  return {
    meta: { ...meta, achievements: [...meta.achievements, ...newlyEarned.map((a) => a.id)] },
    newlyEarned,
  };
}

function unlocksFor(meta: MetaState, key: 'boatId' | 'captainId'): string[] {
  return meta.achievements.flatMap((id) => {
    const value = ACHIEVEMENTS.find((a) => a.id === id)?.unlocks?.[key];
    return value ? [value] : [];
  });
}

export function unlockedBoatIds(meta: MetaState): string[] {
  if (DEV_UNLOCK_ALL) return [...ALL_BOAT_IDS];
  return Array.from(new Set([...DEFAULT_BOAT_IDS, ...unlocksFor(meta, 'boatId')]));
}

export function unlockedCaptainIds(meta: MetaState): CaptainId[] {
  if (DEV_UNLOCK_ALL) return [...ALL_CAPTAIN_IDS];
  return Array.from(new Set([...DEFAULT_CAPTAIN_IDS, ...(unlocksFor(meta, 'captainId') as CaptainId[])]));
}
