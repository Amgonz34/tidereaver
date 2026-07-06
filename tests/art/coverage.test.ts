/**
 * Asset coverage report (not a pass/fail gate — a living checklist, like the balance harness).
 * Asserts the manifest covers every piece of content, and prints how much real art is in vs still on
 * generated placeholders. Run alone:  npx vitest run tests/art/coverage.test.ts
 */
import { describe, it, expect } from 'vitest';
import { assetSpecs, assetCoverage, type AssetKind } from '@/ui/art/manifest';
import { ALL_CARDS } from '@/content';

describe('asset manifest', () => {
  it('lists an art key for every card in the game', () => {
    const keys = new Set(assetSpecs().map((s) => s.key));
    expect(keys.size).toBeGreaterThan(0);
    for (const c of ALL_CARDS) expect(keys.has(c.art)).toBe(true);
  });

  it('reports real-vs-placeholder coverage', () => {
    const cov = assetCoverage();
    const lines = ['', `=== Asset coverage: ${cov.real}/${cov.total} real art (${cov.animated} animated), rest on placeholders ===`];
    for (const kind of Object.keys(cov.missingByKind) as AssetKind[]) {
      const missing = cov.missingByKind[kind] ?? [];
      if (missing.length) lines.push(`  ${kind.padEnd(8)} ${missing.length} need art`);
    }
    lines.push('===========================================================================');
    // eslint-disable-next-line no-console
    console.log(lines.join('\n'));
    expect(cov.real).toBeLessThanOrEqual(cov.total);
  });
});
