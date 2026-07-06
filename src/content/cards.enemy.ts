/**
 * Enemy-only card pool (§13, §14). `class: 'enemy'`, `enemy_`-prefixed ids. Entirely separate from
 * the player class pools and never offered to the player; NOT balanced against player cards.
 *
 * Act 1 — "The Trade Lanes": three threat families map to formation tiers (§14):
 *  - Merchant ships  → Dinghy fodder (cheap, simple bodies).
 *  - Sea life        → Solo monster / monster group (gulls, jellies, sharks, crabs, eels).
 *  - Navy ships      → Medium/large ships (disciplined crew; the Bounty + Reckoning threats).
 *
 * Enemy decks are mostly crew, but ship enemies (navy / Thorn) also carry Captain Commands — damage
 * commands that always target anybody (your crew OR your ship) and buffs for their own line. The
 * simple AI plays commands, deploys crew, and attacks; keyword/trigger effects fire automatically.
 */
import type { Card } from '@/schema';

/** Helper for a plain enemy crewmate (no triggers). */
function crew(id: string, name: string, cost: number, attack: number, health: number, keywords: Card['keywords'] = []): Card {
  return { id, name, type: 'crewmate', class: 'enemy', cost, attack, health, keywords, text: keywordText(keywords), art: `crew/${id}` };
}

function keywordText(keywords: Card['keywords']): string {
  const labels: Record<string, string> = { to_arms: 'To Arms.', on_guard: 'On Guard.', dead_shot: 'Dead Shot.' };
  return keywords.map((k) => labels[k] ?? '').join(' ').trim();
}

export const ENEMY_CARDS: readonly Card[] = [
  // --- Merchant ships (Dinghy fodder) ---
  crew('enemy_deckhand', 'Merchant Deckhand', 1, 2, 2),
  crew('enemy_stevedore', 'Stevedore', 2, 3, 3),
  crew('enemy_dock_brute', 'Dock Brute', 2, 3, 3),
  crew('enemy_corsair', 'Sea Corsair', 2, 3, 2),

  // --- Sea life (solo monster / monster group) ---
  crew('enemy_gull', 'Screeching Gull', 1, 2, 1, ['to_arms']),
  crew('enemy_shark', 'Reef Shark', 3, 4, 2, ['to_arms']),
  crew('enemy_crab', 'Armoured Crab', 2, 2, 6, ['on_guard']),
  {
    id: 'enemy_jelly', name: 'Stinging Jelly', type: 'crewmate', class: 'enemy', cost: 2, attack: 2, health: 4,
    keywords: ['to_arms'], text: 'To Arms. On attack: Poison the target (1).', art: 'crew/enemy_jelly',
    triggers: { on_attack: [{ action: 'apply_status', target: 'chosen', status: 'poison', value: 1 }] },
  },
  // Solo monster (§13 solo_simple): a single big beast that IS the encounter (no ship behind it).
  crew('enemy_megalodon', 'Lurking Megalodon', 4, 4, 10, ['to_arms']),
  {
    id: 'enemy_eel', name: 'Brine Eel', type: 'crewmate', class: 'enemy', cost: 3, attack: 3, health: 3,
    keywords: [], text: 'On attack: Curse the target (-1 attack, 2 turns).', art: 'crew/enemy_eel',
    triggers: { on_attack: [{ action: 'apply_status', target: 'chosen', status: 'curse', value: 1, duration: 2 }] },
  },

  // --- Navy ships (medium/large ship crew) ---
  crew('enemy_marine', 'Navy Marine', 3, 4, 3),
  crew('enemy_lookout', 'Navy Lookout', 2, 2, 4, ['on_guard']),
  crew('enemy_first_mate', 'Navy First Mate', 3, 4, 4),
  crew('enemy_gunner', 'Navy Gunner', 4, 4, 3),

  // --- Thorn's flagship crew (Burke-style: a disciplined On Guard wall that bites back via
  //     retaliation, plus heavy gunners for offense). Thorn-exclusive — safe to tune in isolation. ---
  crew('enemy_guardsman', 'Marine Guardsman', 2, 2, 6, ['on_guard']),
  crew('enemy_boatswain', 'Flag Boatswain', 3, 2, 5, ['on_guard']),
  crew('enemy_flag_captain', "Thorn's Flag-Captain", 4, 3, 7, ['on_guard']),
  crew('enemy_master_gunner', 'Master Gunner', 4, 5, 4),

  // --- Enemy Captain Commands (ship enemies). DAMAGE commands always target anybody — any of your
  //     crew OR your ship directly (targeting: enemy_any), ignoring your wall. BUFF commands pump
  //     the enemy's own crew. The AI plays these (see simpleAI.ts). ---
  {
    id: 'enemy_cannonade', name: 'Cannonade', type: 'command', class: 'enemy', cost: 3,
    keywords: ['dead_shot'], text: 'Deal 2 damage to any target.', art: 'command/enemy_cannonade',
    effects: [{ action: 'damage', target: 'chosen', value: 2 }], targeting: 'enemy_any',
  },
  {
    id: 'enemy_admirals_volley', name: "Admiral's Volley", type: 'command', class: 'enemy', cost: 4,
    keywords: ['dead_shot'], text: 'Deal 2 damage to any target.', art: 'command/enemy_admirals_volley',
    effects: [{ action: 'damage', target: 'chosen', value: 2 }], targeting: 'enemy_any',
  },
  {
    id: 'enemy_war_drums', name: 'War Drums', type: 'command', class: 'enemy', cost: 2,
    keywords: [], text: 'The enemy crew gain +1/+1.', art: 'command/enemy_war_drums',
    effects: [{ action: 'buff', target: 'ally_all', attack: 1, health: 1 }], targeting: 'none',
  },
  // Low-tier "command-like" threats so skirmishes/bounties bite back (the AI plays them).
  {
    id: 'enemy_pot_shot', name: 'Pot Shot', type: 'command', class: 'enemy', cost: 2,
    keywords: ['dead_shot'], text: 'Deal 2 damage to any target.', art: 'command/enemy_pot_shot',
    effects: [{ action: 'damage', target: 'chosen', value: 2 }], targeting: 'enemy_any',
  },
  {
    id: 'enemy_swarm_sting', name: 'Swarm Sting', type: 'command', class: 'enemy', cost: 2,
    keywords: [], text: 'Poison every player crew (1).', art: 'command/enemy_swarm_sting',
    effects: [{ action: 'apply_status', target: 'enemy_all', status: 'poison', value: 1 }], targeting: 'none',
  },

  // ===========================================================================
  // ACT 2 — "The Deep": abyssal monsters. No human crew; bigger, nastier beasts.
  // ===========================================================================
  crew('enemy_lantern_angler', 'Lantern Angler', 2, 3, 3, ['to_arms']),
  crew('enemy_hammerhead', 'Hammerhead Shark', 3, 5, 3, ['to_arms']),
  crew('enemy_deep_crab', 'Abyssal Crab', 3, 3, 8, ['on_guard']),
  crew('enemy_gulper', 'Gulper Eel', 4, 5, 5),
  {
    id: 'enemy_manowar', name: 'Man-o-War Jelly', type: 'crewmate', class: 'enemy', cost: 3, attack: 2, health: 5,
    keywords: ['to_arms'], text: 'To Arms. On attack: Poison the target (1).', art: 'crew/enemy_manowar',
    triggers: { on_attack: [{ action: 'apply_status', target: 'chosen', status: 'poison', value: 1 }] },
  },
  {
    id: 'enemy_brine_serpent', name: 'Brine Serpent', type: 'crewmate', class: 'enemy', cost: 4, attack: 3, health: 5,
    keywords: [], text: 'On attack: Curse the target (-2 attack, 2 turns).', art: 'crew/enemy_brine_serpent',
    triggers: { on_attack: [{ action: 'apply_status', target: 'chosen', status: 'curse', value: 2, duration: 2 }] },
  },
  {
    id: 'enemy_drowned_thrall', name: 'Drowned Thrall', type: 'crewmate', class: 'enemy', cost: 3, attack: 3, health: 4,
    keywords: ['resurface'], text: 'Resurface: claw back from the Depths.', art: 'crew/enemy_drowned_thrall',
    triggers: { on_death: [{ action: 'return_from_depths', target: 'self' }] },
  },

  // --- The Kraken's parts (boss-exclusive). Tentacles are its "crew"; the AI regrows them. ---
  crew('enemy_kraken_tentacle', 'Kraken Tentacle', 3, 3, 6, ['on_guard']),
  crew('enemy_kraken_maw', 'Gnashing Maw', 4, 4, 5),
  {
    id: 'enemy_ink_cloud', name: 'Ink Cloud', type: 'command', class: 'enemy', cost: 3,
    keywords: [], text: 'Poison every player crew (1).', art: 'command/enemy_ink_cloud',
    effects: [{ action: 'apply_status', target: 'enemy_all', status: 'poison', value: 1 }], targeting: 'none',
  },
  {
    id: 'enemy_riptide', name: 'Riptide', type: 'command', class: 'enemy', cost: 3,
    keywords: [], text: 'Deal 2 damage to all player crew.', art: 'command/enemy_riptide',
    effects: [{ action: 'damage', target: 'enemy_all', value: 2 }], targeting: 'none',
  },
  {
    id: 'enemy_tentacle_slam', name: 'Tentacle Slam', type: 'command', class: 'enemy', cost: 4,
    keywords: ['dead_shot'], text: 'Deal 3 damage to any target.', art: 'command/enemy_tentacle_slam',
    effects: [{ action: 'damage', target: 'chosen', value: 3 }], targeting: 'enemy_any',
  },

  // ===========================================================================
  // ACT 3 — "The Ghost Tide": a spectral sea of the damned. Beefier than the Deep; the Wraith's hull
  // PHASES intangible/solid (boss.ts), so its crew are the real obstacle most turns.
  // ===========================================================================
  crew('enemy_phantom_corsair', 'Phantom Corsair', 2, 4, 3, ['to_arms']),
  crew('enemy_drowned_reaver', 'Drowned Reaver', 3, 5, 4),
  crew('enemy_wraith_sentinel', 'Wraith Sentinel', 3, 3, 6, ['on_guard']),
  crew('enemy_spectral_gunner', 'Spectral Gunner', 4, 5, 5),
  crew('enemy_bone_brute', 'Bone Brute', 4, 4, 7),
  {
    id: 'enemy_revenant_pirate', name: 'Revenant Pirate', type: 'crewmate', class: 'enemy', cost: 3, attack: 4, health: 4,
    keywords: ['resurface'], text: 'Resurface: claw back from the Depths.', art: 'crew/enemy_revenant_pirate',
    triggers: { on_death: [{ action: 'return_from_depths', target: 'self' }] },
  },
  // The Flying Dutchman's damned crew (boss-exclusive wall) + the Wraith's Captain Commands.
  crew('enemy_damned_crew', 'Damned Crew', 3, 4, 5, ['on_guard']),
  {
    id: 'enemy_ghostly_volley', name: 'Ghostly Volley', type: 'command', class: 'enemy', cost: 3,
    keywords: ['dead_shot'], text: 'Deal 3 damage to any target.', art: 'command/enemy_ghostly_volley',
    effects: [{ action: 'damage', target: 'chosen', value: 3 }], targeting: 'enemy_any',
  },
  {
    id: 'enemy_dead_mans_wail', name: "Dead Man's Wail", type: 'command', class: 'enemy', cost: 3,
    keywords: [], text: 'Curse every player crew (-1 attack, 2 turns).', art: 'command/enemy_dead_mans_wail',
    effects: [{ action: 'apply_status', target: 'enemy_all', status: 'curse', value: 1, duration: 2 }], targeting: 'none',
  },
  {
    id: 'enemy_spectral_barrage', name: 'Spectral Barrage', type: 'command', class: 'enemy', cost: 4,
    keywords: [], text: 'Deal 3 damage to all player crew.', art: 'command/enemy_spectral_barrage',
    effects: [{ action: 'damage', target: 'enemy_all', value: 3 }], targeting: 'none',
  },
];
