/**
 * The three starting captains (§6). Metadata only — their card pools live in the `cards.*` files.
 * Keyword density and a distinct win condition are what differentiate them.
 */
import type { Captain } from '@/schema';

export const CAPTAINS: readonly Captain[] = [
  {
    id: 'blackbeard',
    name: 'Blackbeard',
    identity:
      'Aggro / kill-engine. Aggressive crew act as weapons; commands support the offense. Break the crew wall and burn the ship down.',
    signatureKeywords: ['plunder', 'to_arms'],
    art: 'captain/blackbeard',
  },
  {
    id: 'burke',
    name: 'Disgraced Admiral Burke',
    identity:
      'Control / protector. Crew are the wall; Captain Commands are the primary damage source. Stall safely and win by spell attrition.',
    signatureKeywords: ['on_guard', 'rally'],
    art: 'captain/burke',
  },
  {
    id: 'davy_jones',
    name: 'Davy Jones',
    identity:
      'Debuff / ghost ship. Cripple the enemy with stacking Curse; recycle the damned crew out of the Depths to outlast them.',
    signatureKeywords: ['curse', 'resurface'],
    art: 'captain/davy_jones',
  },
];
