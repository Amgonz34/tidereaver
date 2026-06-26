/**
 * Act 1 — "The Trade Lanes" (§14). The vertical-slice region: grounded, mundane danger on busy
 * shipping routes. Map graph, node weighting, and the enemy roster references are built in the
 * run/map phase (Phase 4).
 *
 * TODO §17: map config + roster wiring deferred. This is a metadata stub only.
 */
export const ACT1 = {
  id: 'act1',
  name: 'The Trade Lanes',
  tone: 'Grounded, mundane danger — commerce + law enforcement; daylight, open ocean.',
  // map: <branching node graph>            // Phase 4
  // enemyRoster: <ids into content/enemies> // Phase 4
  boss: 'Sea Admiral Augustus Thorn', // Reckoning (medium/large ship, Burke-style deck) — §17
} as const;
