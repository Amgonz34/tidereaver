/**
 * Black Market EXCLUSIVE cards (§9). These never appear in the draft, post-fight rewards, or a standard
 * Port — only a Black Market stocks them (and sells them pre-upgraded; see `rollShop`). Design brief
 * (user, 2026-06-28): "pure premium power" — straightforwardly strong, no downside, just rare + pricey.
 *
 * They carry `class: 'neutral'` (any captain can buy them post-draft) but live in their OWN pool so they
 * stay out of `PLAYER_CARDS`. They ARE in the `cardById` lookup so a purchased copy resolves in the deck.
 * Each has an upgrade path so the Black Market's pre-upgraded (level-1) sale is a real step up.
 */
import type { Card } from '@/schema';

export const BLACK_MARKET_CARDS: readonly Card[] = [
  {
    id: 'bm_privateer_lord', name: 'Privateer Lord', type: 'crewmate', class: 'neutral', cost: 5, attack: 5, health: 5,
    keywords: [], text: 'Battle cry: your crew gain +1/+1.', art: 'crew/bm_privateer_lord',
    triggers: { on_play: [{ action: 'buff', target: 'ally_all', attack: 1, health: 1 }] },
    upgrades: [{ health: '+1' }, { attack: '+1' }],
  },
  {
    id: 'bm_dreadnought', name: 'Dreadnought', type: 'crewmate', class: 'neutral', cost: 6, attack: 6, health: 7,
    keywords: ['on_guard'], text: 'On Guard. A floating fortress of iron and spite.', art: 'crew/bm_dreadnought',
    upgrades: [{ health: '+1' }, { attack: '+1' }],
  },
  {
    id: 'bm_corsair_king', name: 'Corsair King', type: 'crewmate', class: 'neutral', cost: 5, attack: 6, health: 5,
    keywords: ['to_arms', 'plunder'], text: 'To Arms. Plunder: deal 2 to the enemy ship.', art: 'crew/bm_corsair_king',
    triggers: { on_kill: [{ action: 'damage', target: 'enemy_ship', value: 2 }] },
    upgrades: [{ health: '+1' }, { attack: '+1' }],
  },
  {
    id: 'bm_sea_cannon', name: 'Sea Cannon', type: 'command', class: 'neutral', cost: 4,
    keywords: ['dead_shot'], text: 'Dead Shot. Deal 6 damage to any target.', art: 'command/bm_sea_cannon',
    effects: [{ action: 'damage', target: 'chosen', value: 6 }], targeting: 'enemy_any',
    upgrades: [
      { setText: 'Dead Shot. Deal 8 damage to any target.', addEffect: { trigger: null, effect: { action: 'damage', target: 'chosen', value: 2 } } },
      { setText: 'Dead Shot. Deal 10 damage to any target.', addEffect: { trigger: null, effect: { action: 'damage', target: 'chosen', value: 2 } } },
    ],
  },
  {
    id: 'bm_full_broadside', name: 'Full Broadside', type: 'command', class: 'neutral', cost: 4,
    keywords: [], text: 'Deal 3 damage to all enemy crew.', art: 'command/bm_full_broadside',
    effects: [{ action: 'damage', target: 'enemy_all', value: 3 }], targeting: 'none',
    upgrades: [
      { setText: 'Deal 4 damage to all enemy crew.', addEffect: { trigger: null, effect: { action: 'damage', target: 'enemy_all', value: 1 } } },
      { setText: 'Deal 5 damage to all enemy crew.', addEffect: { trigger: null, effect: { action: 'damage', target: 'enemy_all', value: 1 } } },
    ],
  },
  {
    id: 'bm_war_chest', name: 'War Chest', type: 'command', class: 'neutral', cost: 3,
    keywords: [], text: 'Draw 2 cards next turn.', art: 'command/bm_war_chest',
    effects: [{ action: 'draw', target: 'self', value: 2, when: 'next_turn' }], targeting: 'none',
    upgrades: [
      { setText: 'Draw 3 cards next turn.', addEffect: { trigger: null, effect: { action: 'draw', target: 'self', value: 1, when: 'next_turn' } } },
      { setText: 'Draw 3 cards and gain 2 Morale next turn.', addEffect: { trigger: null, effect: { action: 'gain_morale', target: 'self', value: 2, when: 'next_turn' } } },
    ],
  },
];
