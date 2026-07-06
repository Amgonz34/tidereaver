/**
 * Mid-run save/resume (§15). The run is checkpointed continuously (after setup and after each node
 * resolves) and CLEARED on a loss — so reload-on-death save-scumming is impossible.
 *
 * The only non-serializable bit of `RunState` is its seeded `rng` (a closure); we persist its
 * numeric state and rebuild the generator on load, so the run resumes deterministically.
 *
 * NOTE (slice): saves are taken between nodes, not mid-battle. Quitting mid-battle and resuming
 * restarts that node's encounter — acceptable, and a loss still clears the save (no death-scum).
 */
import { createRng } from '@/core/rng';
import type { RunState } from '@/core/run';
import { storage, STORAGE_KEYS } from './storage';

const SAVE_VERSION = 2; // bumped for RunState.cannons — older saves are discarded rather than migrated

interface RunSave {
  version: number;
  rngState: number;
  run: Omit<RunState, 'rng'>;
}

export function saveRun(run: RunState): void {
  const { rng, ...rest } = run;
  const save: RunSave = { version: SAVE_VERSION, rngState: rng.state(), run: rest };
  storage.set(STORAGE_KEYS.run, save);
}

export function loadRun(): RunState | null {
  const save = storage.get<RunSave>(STORAGE_KEYS.run);
  if (!save || save.version !== SAVE_VERSION) return null;
  return { ...save.run, rng: createRng(save.rngState) };
}

export function clearRun(): void {
  storage.remove(STORAGE_KEYS.run);
}

export function hasRunSave(): boolean {
  return storage.has(STORAGE_KEYS.run);
}
