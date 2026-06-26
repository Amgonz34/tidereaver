/** Load/save persistent meta-progression (§11, §15: always persists, even on a run loss). */
import { storage, STORAGE_KEYS } from './storage';
import { DEFAULT_META, META_VERSION, type MetaState } from '@/core/meta';

export function loadMeta(): MetaState {
  const meta = storage.get<MetaState>(STORAGE_KEYS.meta);
  if (!meta || meta.version !== META_VERSION) return { ...DEFAULT_META };
  return meta;
}

export function saveMeta(meta: MetaState): void {
  storage.set(STORAGE_KEYS.meta, meta);
}
