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
    id: 'neutral_deck_swab', name: 'Deck Swab', type: 'crewmate', class: 'neutral', cost: 1, attack: 1, health: 3,
    keywords: [], text: 'A reliable hand.', art: 'crew/deck_swab',
    upgrades: [{ health: '+1' }, { attack: '+1' }],
  },
  {
    id: 'neutral_cabin_boy', name: 'Cabin Boy', type: 'crewmate', class: 'neutral', cost: 1, attack: 2, health: 1,
    keywords: ['to_arms'], text: 'To Arms. An eager hand — all cutlass, no caution.', art: 'crew/cabin_boy',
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
];
