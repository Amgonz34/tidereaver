/** Pick the combat encounter behind a map node, by tier (§13, §14). */
import type { Encounter } from '@/schema';
import type { Rng } from '@/core/rng';
import { ACT1_ENCOUNTERS } from '@/content';
import type { NodeType } from './map';

export function encounterForNode(rng: Rng, type: NodeType): Encounter {
  const tier = type === 'reckoning' ? 'reckoning' : type === 'bounty' ? 'bounty' : 'skirmish';
  const pool = ACT1_ENCOUNTERS.filter((e) => e.tier === tier);
  return rng.pick(pool as Encounter[]);
}
