/**
 * Relic schema (§8). Types: passive stat boosts, passive rule-modifiers, and activated abilities
 * (free, once per battle). No rarity tiers. No cap on how many you hold.
 */
import type { CaptainId } from './captain';

export type RelicType = 'passive' | 'activated';

/** Signature relics are class-specific (picked at end of draft); everything else is neutral. */
export type RelicPool = 'signature' | 'neutral';

export interface Relic {
  id: string;
  name: string;
  type: RelicType;
  pool: RelicPool;
  /** Set only for `pool: 'signature'`. */
  class?: CaptainId;
  /** For activated relics — uses per battle (usually 1). */
  activatedPerBattle?: number;
  text: string;
  art: string;
  script?: string | null;
  /** Flagged-for-design placeholder whose effect isn't finalized yet (§17). */
  placeholder?: boolean;
}
