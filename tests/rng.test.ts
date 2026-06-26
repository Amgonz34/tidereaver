import { describe, it, expect } from 'vitest';
import { createRng } from '@/core/rng';

describe('createRng', () => {
  it('is deterministic for a given seed', () => {
    const a = createRng(123);
    const b = createRng(123);
    const seqA = Array.from({ length: 16 }, () => a.next());
    const seqB = Array.from({ length: 16 }, () => b.next());
    expect(seqA).toEqual(seqB);
  });

  it('diverges for different seeds', () => {
    const a = createRng(1);
    const b = createRng(2);
    expect(a.next()).not.toEqual(b.next());
  });

  it('next() stays within [0, 1)', () => {
    const r = createRng(99);
    for (let i = 0; i < 1000; i++) {
      const n = r.next();
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(1);
    }
  });

  it('int() respects inclusive bounds', () => {
    const r = createRng(42);
    for (let i = 0; i < 1000; i++) {
      const n = r.int(1, 6);
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(6);
    }
  });

  it('shuffle() preserves elements and does not mutate the source', () => {
    const src = [1, 2, 3, 4, 5];
    const out = createRng(7).shuffle(src);
    expect(out).toHaveLength(5);
    expect([...out].sort((x, y) => x - y)).toEqual([1, 2, 3, 4, 5]);
    expect(src).toEqual([1, 2, 3, 4, 5]);
  });

  it('pick() throws on an empty array', () => {
    expect(() => createRng(0).pick([])).toThrow();
  });

  it('state() can resume an identical sequence', () => {
    const a = createRng(2024);
    a.next();
    a.next();
    const resumed = createRng(a.state());
    const fresh = createRng(2024);
    fresh.next();
    fresh.next();
    expect(resumed.next()).toEqual(fresh.next());
  });
});
