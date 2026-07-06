/**
 * Blackbeard card pool (Aggro / Kill-Engine, §6.1). Signature density: Plunder (on-kill rewards)
 * with a seam of To Arms for tempo. The plan: chew through the enemy crew wall, snowball the
 * Plunder rewards, and burn the ship down.
 *
 * Plunder = `keywords: ['plunder']` PLUS effects under `triggers.on_kill` (fires only on enemy CREW
 * kills, never ship damage — Card Schema §1 notes). To Arms lets a crew attack the turn it's played.
 */
import type { Card } from '@/schema';

export const BLACKBEARD_CARDS: readonly Card[] = [
  {
    id: 'bb_powder_monkey', name: 'Powder Monkey', type: 'crewmate', class: 'blackbeard', cost: 2, attack: 3, health: 3,
    keywords: ['to_arms'], text: 'To Arms.', art: 'crew/bb_powder_monkey',
    upgrades: [{ health: '+1' }, { attack: '+1' }],
  },
  {
    id: 'bb_firebrand', name: 'Firebrand', type: 'crewmate', class: 'blackbeard', cost: 2, attack: 3, health: 2,
    keywords: ['to_arms', 'plunder'], text: 'To Arms. Plunder: draw a card next turn.', art: 'crew/bb_firebrand',
    triggers: { on_kill: [{ action: 'draw', target: 'self', value: 1, when: 'next_turn' }] },
    upgrades: [{ health: '+1' }, { attack: '+1' }],
  },
  {
    id: 'bb_cutthroat', name: 'Cutthroat', type: 'crewmate', class: 'blackbeard', cost: 3, attack: 4, health: 3,
    keywords: ['to_arms', 'plunder'], text: 'To Arms. Plunder: draw a card next turn.', art: 'crew/bb_cutthroat',
    triggers: { on_kill: [{ action: 'draw', target: 'self', value: 1, when: 'next_turn' }] },
    upgrades: [{ attack: '+1' }, { health: '+2' }],
  },
  {
    id: 'bb_boarder', name: 'Boarding Party', type: 'crewmate', class: 'blackbeard', cost: 2, attack: 3, health: 3,
    keywords: ['plunder'], text: 'Plunder: gain 1 Morale next turn.', art: 'crew/bb_boarder',
    triggers: { on_kill: [{ action: 'gain_morale', target: 'self', value: 1, when: 'next_turn' }] },
    upgrades: [{ health: '+1' }, { attack: '+1' }],
  },
  {
    id: 'bb_buccaneer', name: 'Buccaneer', type: 'crewmate', class: 'blackbeard', cost: 4, attack: 5, health: 4,
    keywords: ['plunder'], text: 'Plunder: this gains +1/+1.', art: 'crew/bb_buccaneer',
    triggers: { on_kill: [{ action: 'buff', target: 'self', attack: 1, health: 1 }] },
    upgrades: [{ attack: '+1' }, { health: '+1' }],
  },
  {
    id: 'bb_gunner', name: 'Reckless Gunner', type: 'crewmate', class: 'blackbeard', cost: 3, attack: 3, health: 3,
    keywords: ['plunder'], text: 'Plunder: deal 2 damage to the enemy ship.', art: 'crew/bb_gunner',
    triggers: { on_kill: [{ action: 'damage', target: 'enemy_ship', value: 2 }] },
    upgrades: [{ attack: '+1' }, { setText: 'Plunder: deal 3 damage to the enemy ship.', addEffect: { trigger: 'on_kill', effect: { action: 'damage', target: 'enemy_ship', value: 1 } } }],
  },
  {
    id: 'bb_brute', name: 'Pit Brute', type: 'crewmate', class: 'blackbeard', cost: 4, attack: 5, health: 4,
    keywords: ['to_arms'], text: 'To Arms. A wrecking ball with a cutlass.', art: 'crew/bb_brute',
    upgrades: [{ health: '+2' }, { attack: '+1' }],
  },
  {
    id: 'bb_quartergunner', name: 'Quarter Gunner', type: 'crewmate', class: 'blackbeard', cost: 3, attack: 2, health: 5,
    keywords: ['plunder'], text: 'Plunder: gain 1 Morale next turn.', art: 'crew/bb_quartergunner',
    triggers: { on_kill: [{ action: 'gain_morale', target: 'self', value: 1, when: 'next_turn' }] },
    upgrades: [{ health: '+1' }, { attack: '+1' }],
  },
  {
    id: 'bb_black_powder', name: 'Black Powder', type: 'command', class: 'blackbeard', cost: 2,
    keywords: ['dead_shot'], text: 'Deal 4 damage to any target.', art: 'command/bb_black_powder',
    effects: [{ action: 'damage', target: 'chosen', value: 4 }], targeting: 'enemy_any',
    upgrades: [{ setText: 'Deal 5 damage to any target.', addEffect: { trigger: null, effect: { action: 'damage', target: 'chosen', value: 2 } } }],
  },
  {
    id: 'bb_all_hands', name: 'All Hands on Deck', type: 'command', class: 'blackbeard', cost: 3,
    keywords: [], text: 'Your crew gain +2 Attack.', art: 'command/bb_all_hands',
    effects: [{ action: 'buff', target: 'ally_all', attack: 2, health: 0 }], targeting: 'none',
    upgrades: [{ setText: 'Your crew gain +3 Attack.', addEffect: { trigger: null, effect: { action: 'buff', target: 'ally_all', attack: 1, health: 0 } } }],
  },
  {
    id: 'bb_scuttle', name: 'Scuttle', type: 'command', class: 'blackbeard', cost: 3,
    keywords: ['dead_shot'], text: 'Dead Shot. Deal 5 damage to any target.', art: 'command/bb_scuttle',
    effects: [{ action: 'damage', target: 'chosen', value: 5 }], targeting: 'enemy_any',
    upgrades: [{ setText: 'Dead Shot. Deal 7 damage to any target.', addEffect: { trigger: null, effect: { action: 'damage', target: 'chosen', value: 2 } } }],
  },
];
