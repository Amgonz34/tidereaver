/**
 * Seeded deterministic RNG (mulberry32). The engine threads ONE `Rng` through everything;
 * `Math.random` is never used in `src/core`. Determinism is what makes battles replayable and
 * the save/resume anti-scum guarantee possible (same seed + same inputs → same outcome).
 */

export interface Rng {
  /** Next float in [0, 1). */
  next(): number;
  /** Integer in [min, max], inclusive. */
  int(min: number, max: number): number;
  /** Pick a random element (throws on empty input). */
  pick<T>(items: readonly T[]): T;
  /** Return a shuffled COPY (Fisher–Yates); the source array is untouched. */
  shuffle<T>(items: readonly T[]): T[];
  /** Current internal state — persist this to resume a sequence deterministically. */
  state(): number;
}

export function createRng(seed: number): Rng {
  let a = seed >>> 0;

  const next = (): number => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const int = (min: number, max: number): number => min + Math.floor(next() * (max - min + 1));

  const pick = <T>(items: readonly T[]): T => {
    if (items.length === 0) throw new Error('rng.pick: empty array');
    return items[int(0, items.length - 1)] as T;
  };

  const shuffle = <T>(items: readonly T[]): T[] => {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = int(0, i);
      const tmp = out[i] as T;
      out[i] = out[j] as T;
      out[j] = tmp;
    }
    return out;
  };

  const state = (): number => a >>> 0;

  return { next, int, pick, shuffle, state };
}
