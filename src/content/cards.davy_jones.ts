/**
 * Davy Jones card pool (Debuff / Ghost Ship, §6.3). Signature density: Curse (stacking flat
 * debuffs that compound) and Resurface (his version returns a dead crew's card from the Depths to
 * the discard pile, re-entering the draw cycle at the same stats — recycle the damned to outlast).
 *
 * Curse = `apply_status` with `status: 'curse'` (stacks; lasts a per-card number of turns).
 * Resurface = `keywords: ['resurface']` PLUS `triggers.on_death` = return_from_depths(self).
 */
import type { Card } from '@/schema';

export const DAVY_JONES_CARDS: readonly Card[] = [
  {
    id: 'dj_ghoul', name: 'Drowned Ghoul', type: 'crewmate', class: 'davy_jones', cost: 2, attack: 2, health: 3,
    keywords: ['resurface'], text: 'Resurface: return this from the Depths to your discard pile.', art: 'crew/dj_ghoul',
    triggers: { on_death: [{ action: 'return_from_depths', target: 'self' }] },
    upgrades: [{ health: '+1' }, { attack: '+1' }],
  },
  {
    id: 'dj_revenant', name: 'Revenant', type: 'crewmate', class: 'davy_jones', cost: 3, attack: 3, health: 3,
    keywords: ['resurface'], text: 'Resurface: return this from the Depths to your discard pile.', art: 'crew/dj_revenant',
    triggers: { on_death: [{ action: 'return_from_depths', target: 'self' }] },
    upgrades: [{ health: '+1' }, { attack: '+1' }],
  },
  {
    id: 'dj_brineblade', name: 'Brineblade', type: 'crewmate', class: 'davy_jones', cost: 2, attack: 2, health: 3,
    keywords: [], text: 'On attack: Curse the target (-1 attack, 2 turns).', art: 'crew/dj_brineblade',
    triggers: { on_attack: [{ action: 'apply_status', target: 'chosen', status: 'curse', value: 1, duration: 2 }] },
    upgrades: [{ health: '+1' }, { attack: '+1' }],
  },
  {
    id: 'dj_drowned_gunner', name: 'Drowned Gunner', type: 'crewmate', class: 'davy_jones', cost: 4, attack: 3, health: 3,
    keywords: ['resurface'], text: 'Resurface. On attack: Curse the target (-1 attack, 2 turns).', art: 'crew/dj_drowned_gunner',
    triggers: {
      on_death: [{ action: 'return_from_depths', target: 'self' }],
      on_attack: [{ action: 'apply_status', target: 'chosen', status: 'curse', value: 1, duration: 2 }],
    },
    upgrades: [{ attack: '+1' }, { health: '+1' }],
  },
  {
    id: 'dj_siren', name: 'Siren', type: 'crewmate', class: 'davy_jones', cost: 3, attack: 2, health: 3,
    keywords: [], text: 'Battle cry: Curse the enemy front row (-1 attack, 2 turns).', art: 'crew/dj_siren',
    triggers: { on_play: [{ action: 'apply_status', target: 'enemy_front_all', status: 'curse', value: 1, duration: 2 }] },
    upgrades: [{ health: '+1' }, { attack: '+1' }],
  },
  {
    id: 'dj_plaguebearer', name: 'Plaguebearer', type: 'crewmate', class: 'davy_jones', cost: 3, attack: 2, health: 4,
    keywords: [], text: 'On attack: Poison the target (2).', art: 'crew/dj_plaguebearer',
    triggers: { on_attack: [{ action: 'apply_status', target: 'chosen', status: 'poison', value: 2 }] },
    upgrades: [{ health: '+1' }, { attack: '+1' }],
  },
  {
    id: 'dj_leviathan_spawn', name: 'Leviathan Spawn', type: 'crewmate', class: 'davy_jones', cost: 4, attack: 4, health: 4,
    keywords: ['resurface'], text: 'Resurface: return this from the Depths to your discard pile.', art: 'crew/dj_leviathan_spawn',
    triggers: { on_death: [{ action: 'return_from_depths', target: 'self' }] },
    upgrades: [{ attack: '+1' }, { health: '+1' }],
  },
  {
    id: 'dj_barnacle', name: 'Barnacled Hulk', type: 'crewmate', class: 'davy_jones', cost: 4, attack: 2, health: 7,
    keywords: ['on_guard'], text: 'On Guard. A drowned thing that will not fall.', art: 'crew/dj_barnacle',
    upgrades: [{ health: '+1' }, { attack: '+1' }],
  },
  {
    id: 'dj_hex', name: 'Hex', type: 'command', class: 'davy_jones', cost: 1,
    keywords: ['curse'], text: 'Curse a target (-2 attack, 3 turns).', art: 'command/dj_hex',
    effects: [{ action: 'apply_status', target: 'chosen', status: 'curse', value: 2, duration: 3 }], targeting: 'enemy_any',
    upgrades: [{ setText: 'Curse a target (-3 attack, 3 turns).', addEffect: { trigger: null, effect: { action: 'apply_status', target: 'chosen', status: 'curse', value: 1, duration: 3 } } }],
  },
  {
    id: 'dj_haunting_bell', name: 'Haunting Bell', type: 'command', class: 'davy_jones', cost: 3,
    keywords: ['curse'], text: 'Curse every enemy crewmate (-1 attack, 2 turns).', art: 'command/dj_haunting_bell',
    effects: [{ action: 'apply_status', target: 'enemy_all', status: 'curse', value: 1, duration: 2 }], targeting: 'none',
    upgrades: [{ setText: 'Curse every enemy crewmate (-2 attack, 2 turns).', addEffect: { trigger: null, effect: { action: 'apply_status', target: 'enemy_all', status: 'curse', value: 1, duration: 2 } } }],
  },
  {
    id: 'dj_briny_grasp', name: 'Briny Grasp', type: 'command', class: 'davy_jones', cost: 2,
    keywords: ['curse', 'dead_shot'], text: 'Deal 3 damage to any target and Curse it (-1 attack, 2 turns).', art: 'command/dj_briny_grasp',
    effects: [
      { action: 'damage', target: 'chosen', value: 3 },
      { action: 'apply_status', target: 'chosen', status: 'curse', value: 1, duration: 2 },
    ],
    targeting: 'enemy_any',
    upgrades: [{ setText: 'Deal 5 damage to any target and Curse it (-1 attack, 2 turns).', addEffect: { trigger: null, effect: { action: 'damage', target: 'chosen', value: 2 } } }],
  },
  {
    id: 'dj_dead_mans_chest', name: "Dead Man's Chest", type: 'command', class: 'davy_jones', cost: 2,
    keywords: ['dead_shot'], text: 'Dead Shot. Deal 4 damage to any target and Curse it (-1 attack, 2 turns).', art: 'command/dj_dead_mans_chest',
    effects: [
      { action: 'damage', target: 'chosen', value: 4 },
      { action: 'apply_status', target: 'chosen', status: 'curse', value: 1, duration: 2 },
    ],
    targeting: 'enemy_any',
    upgrades: [{ cost: '-1' }, { setText: 'Dead Shot. Deal 6 damage to any target and Curse it.', addEffect: { trigger: null, effect: { action: 'damage', target: 'chosen', value: 2 } } }],
  },
];
