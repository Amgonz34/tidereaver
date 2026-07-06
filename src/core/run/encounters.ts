/** Pick the combat encounter behind a map node, by tier and act (§13, §14). */
import type { Encounter } from '@/schema';
import type { Rng } from '@/core/rng';
import { ACT1_ENCOUNTERS, ACT2_ENCOUNTERS, ACT3_ENCOUNTERS } from '@/content';
import type { NodeType } from './map';

function actPool(act: number): readonly Encounter[] {
  if (act >= 3) return ACT3_ENCOUNTERS;
  return act === 2 ? ACT2_ENCOUNTERS : ACT1_ENCOUNTERS;
}

export function encounterForNode(rng: Rng, type: NodeType, act = 1): Encounter {
  const tier = type === 'reckoning' ? 'reckoning' : type === 'bounty' ? 'bounty' : 'skirmish';
  const pool = actPool(act).filter((e) => e.tier === tier);
  return rng.pick(pool as Encounter[]);
}
