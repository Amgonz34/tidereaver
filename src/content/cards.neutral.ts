/**
 * Neutral card pool (§7, §9). Available to every class: a MINORITY of the class-skewed draft and
 * the MAJORITY of post-fight rewards. Generic bodies, a couple of universal keywords (To Arms,
 * Dead Shot), and flexible commands that any captain can lean on.
 *
 * Design notes (combat meta: retaliation + overkill-spillover ON, see RULES):
 *  - Attacking a defended crew takes a hit back, so glass-cannon attackers trade rather than swing
 *    freely. Bodies skew slightly tankier than a no-retaliation game would want.
 *  - Only engine-implemented actions are used (damage/heal/repair_ship/buff/grant_keyword/
 *    apply_status/draw/gain_morale). No summon/move/return-to-hand yet (§17).
 */
import type { Card } from '@/schema';

export const NEUTRAL_CARDS: readonly Card[] = [
  {
    id: 'neutral_deck_swab', name: 'Deck Swab', type: 'crewmate', class: 'neutral', cost: 2, attack: 1, health: 3,
    keywords: [], text: 'A reliable hand.', art: 'crew/deck_swab',
    upgrades: [{ health: '+1' }, { attack: '+1' }],
  },
  {
    id: 'neutral_corsair', name: 'Corsair', type: 'crewmate', class: 'neutral', cost: 2, attack: 3, health: 2,
    keywords: [], text: 'A free-sailing cutthroat for hire.', art: 'crew/corsair',
    upgrades: [{ attack: '+1' }, { health: '+1' }],
  },
  {
    id: 'neutral_dockhand', name: 'Dockhand', type: 'crewmate', class: 'neutral', cost: 2, attack: 2, health: 4,
    keywords: [], text: 'Broad shoulders, steady feet.', art: 'crew/dockhand',
    upgrades: [{ health: '+2' }, { attack: '+1' }],
  },
  {
    id: 'neutral_powder_monkey', name: 'Powder Monkey', type: 'crewmate', class: 'neutral', cost: 2, attack: 3, health: 2,
    keywords: ['to_arms'], text: 'To Arms.', art: 'crew/powder_monkey',
    upgrades: [{ attack: '+1' }, { health: '+1' }],
  },
  {
    id: 'neutral_quartermaster', name: 'Quartermaster', type: 'crewmate', class: 'neutral', cost: 3, attack: 2, health: 4,
    keywords: [], text: 'Battle cry: draw a card next turn.', art: 'crew/quartermaster',
    triggers: { on_play: [{ action: 'draw', target: 'self', value: 1, when: 'next_turn' }] },
    upgrades: [{ health: '+1' }, { setText: 'Battle cry: draw 2 cards next turn.', addEffect: { trigger: 'on_play', effect: { action: 'draw', target: 'self', value: 1, when: 'next_turn' } } }],
  },
  {
    id: 'neutral_bruiser', name: 'Harbour Bruiser', type: 'crewmate', class: 'neutral', cost: 3, attack: 4, health: 4,
    keywords: [], text: 'Hits hard, takes a beating.', art: 'crew/bruiser',
    upgrades: [{ attack: '+1' }, { health: '+1' }],
  },
  {
    id: 'neutral_sharpshooter', name: 'Sharpshooter', type: 'crewmate', class: 'neutral', cost: 2, attack: 2, health: 1,
    keywords: ['dead_shot'], text: 'Dead Shot. Picks its mark anywhere on the board.', art: 'crew/sharpshooter',
    upgrades: [{ attack: '+1' }, { health: '+1' }],
  },
  {
    id: 'neutral_first_mate', name: 'First Mate', type: 'crewmate', class: 'neutral', cost: 4, attack: 4, health: 5,
    keywords: [], text: 'A seasoned officer worth a crew of hands.', art: 'crew/first_mate',
    upgrades: [{ health: '+2' }, { attack: '+1' }],
  },
  {
    id: 'neutral_cannon_volley', name: 'Cannon Volley', type: 'command', class: 'neutral', cost: 3,
    keywords: ['dead_shot'], text: 'Deal 4 damage to any target.', art: 'command/cannon_volley',
    effects: [{ action: 'damage', target: 'chosen', value: 4 }], targeting: 'enemy_any',
    upgrades: [{ setText: 'Deal 6 damage to any target.', addEffect: { trigger: null, effect: { action: 'damage', target: 'chosen', value: 2 } } }],
  },
  {
    id: 'neutral_grapeshot', name: 'Grapeshot', type: 'command', class: 'neutral', cost: 3,
    keywords: [], text: 'Deal 2 damage 3 times to random enemies.', art: 'command/grapeshot',
    effects: [{ action: 'damage', target: 'enemy_random_any', value: 2, times: 3 }], targeting: 'none',
    upgrades: [{ setText: 'Deal 2 damage 4 times to random enemies.', addEffect: { trigger: null, effect: { action: 'damage', target: 'enemy_random_any', value: 2 } } }],
  },
  {
    id: 'neutral_marksmans_shot', name: "Marksman's Shot", type: 'command', class: 'neutral', cost: 2,
    keywords: ['dead_shot'], text: 'Dead Shot. Deal 3 damage to any target.', art: 'command/marksmans_shot',
    effects: [{ action: 'damage', target: 'chosen', value: 3 }], targeting: 'enemy_any',
    upgrades: [{ setText: 'Dead Shot. Deal 5 damage to any target.', addEffect: { trigger: null, effect: { action: 'damage', target: 'chosen', value: 2 } } }],
  },
  {
    id: 'neutral_repair_kit', name: 'Repair Kit', type: 'command', class: 'neutral', cost: 2,
    keywords: [], text: 'Repair 8 ship HP.', art: 'command/repair_kit',
    effects: [{ action: 'repair_ship', target: 'own_ship', value: 8 }], targeting: 'none',
    upgrades: [{ setText: 'Repair 12 ship HP.', addEffect: { trigger: null, effect: { action: 'repair_ship', target: 'own_ship', value: 4 } } }],
  },

  // --- Additional neutral pool (2026-06-28): more bodies + commands for deck variety ---
  {
    id: 'neutral_rigger', name: 'Rigger', type: 'crewmate', class: 'neutral', cost: 2, attack: 2, health: 3,
    keywords: [], text: 'Battle cry: gain 1 Morale next turn.', art: 'crew/rigger',
    triggers: { on_play: [{ action: 'gain_morale', target: 'self', value: 1, when: 'next_turn' }] },
    upgrades: [{ health: '+1' }, { attack: '+1' }],
  },
  {
    id: 'neutral_ironside', name: 'Ironside', type: 'crewmate', class: 'neutral', cost: 3, attack: 2, health: 5,
    keywords: ['on_guard'], text: 'On Guard.', art: 'crew/ironside',
    upgrades: [{ health: '+2' }, { attack: '+1' }],
  },
  {
    id: 'neutral_brawler', name: 'Brawler', type: 'crewmate', class: 'neutral', cost: 4, attack: 5, health: 4,
    keywords: ['to_arms'], text: 'To Arms. Swings the moment it hits the deck.', art: 'crew/brawler',
    upgrades: [{ attack: '+1' }, { health: '+1' }],
  },
  {
    id: 'neutral_surgeon', name: "Ship's Surgeon", type: 'crewmate', class: 'neutral', cost: 3, attack: 2, health: 4,
    keywords: [], text: 'Action: heal a crewmate 3 (instead of attacking).', art: 'crew/surgeon',
    activatedAction: { name: 'Mend', targeting: 'ally_any', effects: [{ action: 'heal', target: 'chosen', value: 3 }] },
    upgrades: [{ health: '+1' }, { attack: '+1' }],
  },
  {
    id: 'neutral_gun_captain', name: 'Gun Captain', type: 'crewmate', class: 'neutral', cost: 4, attack: 4, health: 4,
    keywords: [], text: 'Battle cry: deal 1 damage to all enemy crew.', art: 'crew/gun_captain',
    triggers: { on_play: [{ action: 'damage', target: 'enemy_all', value: 1 }] },
    upgrades: [{ health: '+1' }, { setText: 'Battle cry: deal 2 damage to all enemy crew.', addEffect: { trigger: 'on_play', effect: { action: 'damage', target: 'enemy_all', value: 1 } } }],
  },
  {
    id: 'neutral_volley_fire', name: 'Volley Fire', type: 'command', class: 'neutral', cost: 2,
    keywords: [], text: 'Deal 2 damage to all enemy crew.', art: 'command/volley_fire',
    effects: [{ action: 'damage', target: 'enemy_all', value: 2 }], targeting: 'none',
    upgrades: [{ setText: 'Deal 3 damage to all enemy crew.', addEffect: { trigger: null, effect: { action: 'damage', target: 'enemy_all', value: 1 } } }],
  },
  {
    id: 'neutral_rouse', name: 'Rouse the Crew', type: 'command', class: 'neutral', cost: 2,
    keywords: [], text: 'Your crew gain +1/+1.', art: 'command/rouse',
    effects: [{ action: 'buff', target: 'ally_all', attack: 1, health: 1 }], targeting: 'none',
    upgrades: [{ setText: 'Your crew gain +1/+2.', addEffect: { trigger: null, effect: { action: 'buff', target: 'ally_all', attack: 0, health: 1 } } }],
  },
  {
    id: 'neutral_make_ready', name: 'Make Ready', type: 'command', class: 'neutral', cost: 1,
    keywords: [], text: 'Draw 2 cards next turn.', art: 'command/make_ready',
    effects: [{ action: 'draw', target: 'self', value: 2, when: 'next_turn' }], targeting: 'none',
    upgrades: [{ setText: 'Draw 3 cards next turn.', addEffect: { trigger: null, effect: { action: 'draw', target: 'self', value: 1, when: 'next_turn' } } }],
  },
  {
    id: 'neutral_grog_ration', name: 'Grog Ration', type: 'command', class: 'neutral', cost: 1,
    keywords: [], text: 'Gain 2 Morale next turn.', art: 'command/grog_ration',
    effects: [{ action: 'gain_morale', target: 'self', value: 2, when: 'next_turn' }], targeting: 'none',
    upgrades: [{ setText: 'Gain 3 Morale next turn.', addEffect: { trigger: null, effect: { action: 'gain_morale', target: 'self', value: 1, when: 'next_turn' } } }],
  },
];
