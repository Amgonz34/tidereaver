/**
 * Storage abstraction (§15, §16). All save/load goes through `GameStorage` so the backend can be
 * swapped — `localStorage` in the browser now, Electron `fs` / Steam Cloud later — with zero
 * changes to engine/run code. Keep this the ONLY place that touches a concrete storage API.
 */

export interface GameStorage {
  get<T>(key: string): T | null;
  set<T>(key: string, value: T): void;
  remove(key: string): void;
  has(key: string): boolean;
}

class LocalGameStorage implements GameStorage {
  get<T>(key: string): T | null {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? null : (JSON.parse(raw) as T);
    } catch {
      return null;
    }
  }
  set<T>(key: string, value: T): void {
    localStorage.setItem(key, JSON.stringify(value));
  }
  remove(key: string): void {
    localStorage.removeItem(key);
  }
  has(key: string): boolean {
    return localStorage.getItem(key) !== null;
  }
}

/** In-memory fallback for tests / non-browser hosts (e.g. an Electron main process). */
class MemoryGameStorage implements GameStorage {
  private readonly map = new Map<string, string>();
  get<T>(key: string): T | null {
    const raw = this.map.get(key);
    return raw === undefined ? null : (JSON.parse(raw) as T);
  }
  set<T>(key: string, value: T): void {
    this.map.set(key, JSON.stringify(value));
  }
  remove(key: string): void {
    this.map.delete(key);
  }
  has(key: string): boolean {
    return this.map.has(key);
  }
}

export const storage: GameStorage =
  typeof localStorage !== 'undefined' ? new LocalGameStorage() : new MemoryGameStorage();

/** Namespaced, versioned keys. Bump the suffix when a save shape changes (see migrations). */
export const STORAGE_KEYS = {
  run: 'tidereaver.run.v1', // the in-progress run (cleared on loss — anti-save-scum)
  meta: 'tidereaver.meta.v1', // persistent unlocks (captains/boats/achievements)
} as const;
