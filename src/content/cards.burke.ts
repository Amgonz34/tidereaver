/**
 * Disgraced Admiral Burke card pool (Control / Protector, §6.2). Signature density: On Guard (the
 * crew are the WALL) and Rally (commands that buff/shield the line). Burke's win condition is spell
 * attrition — Captain Commands are the primary damage source while disciplined crew stall.
 *
 * On Guard is a pure engine keyword (negates the next damage instance; the unit can't attack while
 * it's up). Rally is a command keyword: when played, it grants the crew a bonus.
 */
import type { Card } from '@/schema';

export const BURKE_CARDS: readonly Card[] = [
  {
    id: 'burke_lookout', name: 'Lookout', type: 'crewmate', class: 'burke', cost: 2, attack: 2, health: 4,
    keywords: ['on_guard'], text: 'On Guard.', art: 'crew/burke_lookout',
    upgrades: [{ health: '+2' }, { attack: '+1' }],
  },
  {
    id: 'burke_guardsman', name: 'Guardsman', type: 'crewmate', class: 'burke', cost: 3, attack: 4, health: 5,
    keywords: ['on_guard'], text: 'On Guard.', art: 'crew/burke_guardsman',
    upgrades: [{ health: '+2' }, { attack: '+1' }],
  },
  {
    id: 'burke_bosun', name: 'Steadfast Bosun', type: 'crewmate', class: 'burke', cost: 3, attack: 1, health: 6,
    keywords: ['on_guard'], text: 'On Guard. Action: heal a crewmate 3 (instead of attacking).', art: 'crew/burke_bosun',
    activatedAction: { name: 'Tend Wounds', targeting: 'ally_any', effects: [{ action: 'heal', target: 'chosen', value: 3 }] },
    upgrades: [{ health: '+2' }, { setText: 'On Guard. Action: heal a crewmate 5.', addEffect: { trigger: 'on_play', effect: { action: 'grant_keyword', target: 'ally_front_row', keyword: 'on_guard' } } }],
  },
  {
    id: 'burke_drillmaster', name: 'Drillmaster', type: 'crewmate', class: 'burke', cost: 4, attack: 3, health: 5,
    keywords: [], text: 'Battle cry: your front row gains On Guard.', art: 'crew/burke_drillmaster',
    triggers: { on_play: [{ action: 'grant_keyword', target: 'ally_front_row', keyword: 'on_guard' }] },
    upgrades: [{ health: '+2' }, { attack: '+1' }],
  },
  {
    id: 'burke_marine', name: 'Marine', type: 'crewmate', class: 'burke', cost: 2, attack: 3, health: 4,
    keywords: [], text: 'A disciplined line soldier — and Burke wants someone who can actually swing.', art: 'crew/burke_marine',
    upgrades: [{ health: '+1' }, { attack: '+1' }],
  },
  {
    id: 'burke_quartermaster', name: 'Ship Steward', type: 'crewmate', class: 'burke', cost: 3, attack: 2, health: 4,
    keywords: [], text: 'Battle cry: draw a card next turn.', art: 'crew/burke_steward',
    triggers: { on_play: [{ action: 'draw', target: 'self', value: 1, when: 'next_turn' }] },
    upgrades: [{ health: '+2' }, { attack: '+1' }],
  },
  {
    id: 'burke_broadside', name: 'Broadside', type: 'command', class: 'burke', cost: 3,
    keywords: ['rally', 'dead_shot'], text: 'Deal 5 damage to any target. Rally: your front row gains On Guard.', art: 'command/burke_broadside',
    effects: [
      { action: 'damage', target: 'chosen', value: 5 },
      { action: 'grant_keyword', target: 'ally_front_row', keyword: 'on_guard' },
    ],
    targeting: 'enemy_any',
    upgrades: [{ setText: 'Deal 7 damage to any target. Rally: your front row gains On Guard.', addEffect: { trigger: null, effect: { action: 'damage', target: 'chosen', value: 2 } } }],
  },
  {
    id: 'burke_volley', name: 'Disciplined Volley', type: 'command', class: 'burke', cost: 3,
    keywords: [], text: 'Deal 3 damage to ALL enemy crew.', art: 'command/burke_volley',
    effects: [{ action: 'damage', target: 'enemy_all', value: 3 }], targeting: 'none',
    upgrades: [{ setText: 'Deal 4 damage to ALL enemy crew.', addEffect: { trigger: null, effect: { action: 'damage', target: 'enemy_all', value: 1 } } }],
  },
  {
    id: 'burke_rally', name: 'Rally the Line', type: 'command', class: 'burke', cost: 2,
    keywords: ['rally'], text: 'Rally: your front row gains +1/+2 and On Guard.', art: 'command/burke_rally',
    effects: [
      { action: 'buff', target: 'ally_front_row', attack: 1, health: 2 },
      { action: 'grant_keyword', target: 'ally_front_row', keyword: 'on_guard' },
    ],
    targeting: 'none',
    upgrades: [{ setText: 'Rally: your front row gains +2/+2 and On Guard.', addEffect: { trigger: null, effect: { action: 'buff', target: 'ally_front_row', attack: 1, health: 0 } } }],
  },
  {
    id: 'burke_raking_fire', name: 'Raking Fire', type: 'command', class: 'burke', cost: 1,
    keywords: [], text: 'Deal 2 damage to all enemy crew.', art: 'command/burke_raking_fire',
    effects: [{ action: 'damage', target: 'enemy_all', value: 2 }], targeting: 'none',
    upgrades: [
      { setText: 'Deal 3 damage to all enemy crew.', addEffect: { trigger: null, effect: { action: 'damage', target: 'enemy_all', value: 1 } } },
      { setText: 'Deal 3 damage to all enemy crew. Rally: your front row gains On Guard.', addKeyword: 'rally', addEffect: { trigger: null, effect: { action: 'grant_keyword', target: 'ally_front_row', keyword: 'on_guard' } } },
    ],
  },
  {
    id: 'burke_brace', name: 'Brace for Impact', type: 'command', class: 'burke', cost: 1,
    keywords: ['rally'], text: 'Rally: your whole crew gains On Guard.', art: 'command/burke_brace',
    effects: [{ action: 'grant_keyword', target: 'ally_all', keyword: 'on_guard' }], targeting: 'none',
    upgrades: [{ setText: 'Rally: your whole crew gains On Guard and +0/+1.', addEffect: { trigger: null, effect: { action: 'buff', target: 'ally_all', attack: 0, health: 1 } } }],
  },
  {
    id: 'burke_fusillade', name: 'Fusillade', type: 'command', class: 'burke', cost: 3,
    keywords: ['dead_shot'], text: 'Deal 6 damage to any target.', art: 'command/burke_fusillade',
    effects: [{ action: 'damage', target: 'chosen', value: 6 }], targeting: 'enemy_any',
    upgrades: [{ cost: '-1' }, { setText: 'Deal 8 damage to any target.', addEffect: { trigger: null, effect: { action: 'damage', target: 'chosen', value: 2 } } }],
  },
  {
    id: 'burke_signal_fire', name: 'Signal Fire', type: 'command', class: 'burke', cost: 2,
    keywords: ['dead_shot'], text: 'Dead Shot. Deal 5 damage to any target.', art: 'command/burke_signal_fire',
    effects: [{ action: 'damage', target: 'chosen', value: 5 }], targeting: 'enemy_any',
    upgrades: [{ setText: 'Dead Shot. Deal 5 damage to any target.', addEffect: { trigger: null, effect: { action: 'damage', target: 'chosen', value: 1 } } }],
  },
];
