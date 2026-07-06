/**
 * Enemy formations + Act 1 encounters (§13, §14). Encounters are what the run layer actually pulls
 * (one per map node, by tier); formations capture the §13 structural metadata.
 *
 * Tuning notes (retaliation + overkill-spillover meta): enemy crew wall their ship, so a fight is
 * decided by punching THROUGH the wall (spillover chips the hull) more than by raw ship HP. Skirmish
 * walls are thin (low HP/draw, little On Guard) so the hull gets exposed quickly; Bounty and the
 * Reckoning are stickier — bigger grids, On Guard discipline, more beef.
 *
 * Ship enemies (navy Bounty, Thorn) carry Captain Commands too — damage commands that always target
 * anybody (your crew OR your ship) plus buffs for their own crew. The simple AI plays them.
 */
import type { Boat, Card, Encounter, EnemyFormation } from '@/schema';
import { ENEMY_CARDS } from './cards.enemy';

const BY_ID: Record<string, Card> = Object.fromEntries(ENEMY_CARDS.map((c) => [c.id, c]));

/** Build an enemy deck from card ids (duplicates allowed). Throws on a bad id so typos fail loud. */
function deck(...ids: string[]): Card[] {
  return ids.map((id) => {
    const card = BY_ID[id];
    if (!card) throw new Error(`unknown enemy card id: ${id}`);
    return card;
  });
}

const boat = (id: string, name: string, rows: number, cols: number, shipHP: number, drawPerTurn: number): Boat => ({
  id, name, grid: { rows, cols }, shipHP, drawPerTurn, art: `boat/${id}`,
});

export const ACT1_ENCOUNTERS: readonly Encounter[] = [
  // --- Skirmish ---
  // Sea-life are §13 NO-SHIP monster groups: the creatures ARE the enemy (no hull), opening with a full
  // grid; clear them all to win. Simple, aggressive AI (aiLevel 0). No commands (they have no "ship").
  {
    id: 'skirmish_gulls', name: 'Screeching Flock', tier: 'skirmish', noShip: true, aiLevel: 0,
    boat: boat('flock', 'Screeching Flock', 1, 2, 1, 1),
    deck: deck('enemy_gull', 'enemy_shark'),
  },
  {
    id: 'skirmish_sealife', name: 'Restless Shoal', tier: 'skirmish', noShip: true, aiLevel: 0,
    boat: boat('shoal', 'Restless Shoal', 1, 2, 1, 1),
    deck: deck('enemy_crab', 'enemy_eel'),
  },
  // Solo monster (§13 solo_simple): a single big beast on a 1x1 grid — whittle it down, no hull.
  {
    id: 'skirmish_megalodon', name: 'Lurking Megalodon', tier: 'skirmish', noShip: true, aiLevel: 0,
    boat: boat('megalodon', 'Lurking Megalodon', 1, 1, 1, 1),
    deck: deck('enemy_megalodon'),
  },
  // Merchant Sloop stays a §13 dinghy SHIP (crew wall + a hull to chip) — the contrast is the point.
  {
    id: 'skirmish_merchant', name: 'Merchant Sloop', tier: 'skirmish',
    boat: boat('merchantman', 'Merchantman', 1, 2, 11, 2),
    deck: deck('enemy_deckhand', 'enemy_stevedore', 'enemy_corsair', 'enemy_dock_brute', 'enemy_pot_shot'),
  },

  // --- Bounty (elite navy ship — sticky wall, real beef, Cannonade + Pot Shot) ---
  {
    id: 'bounty_navy', name: 'Navy Cutter', tier: 'bounty',
    boat: boat('cutter', 'Navy Cutter', 2, 2, 26, 3),
    deck: deck('enemy_marine', 'enemy_lookout', 'enemy_first_mate', 'enemy_gunner', 'enemy_cannonade', 'enemy_pot_shot', 'enemy_war_drums'),
  },

  // --- Reckoning (Act 1 boss: Sea Admiral Augustus Thorn — Burke-style wall + "Lockdown") ---
  {
    id: 'reckoning_thorn', name: 'Sea Admiral Augustus Thorn', tier: 'reckoning',
    boat: boat('manofwar', "Thorn's Man-o-War", 2, 2, 40, 4),
    deck: deck(
      'enemy_guardsman', 'enemy_guardsman', 'enemy_boatswain', 'enemy_flag_captain', 'enemy_master_gunner',
      'enemy_admirals_volley', // Captain Command: snipe any crew, or burn the hull once the wall thins
    ),
    boss: 'thorn', // signature mechanic: full-crew On Guard, twice per fight (§14)
  },
];

/**
 * ACT 2 — "The Deep": abyssal monsters, escalated. Skirmishes are tougher beast-shoals; the Bounty
 * is a complex solo monster (a young leviathan with killable parts + its own attacks); the Reckoning
 * is THE KRAKEN — its body is the ship, its tentacles are the crew, and it REGROWS a tentacle every
 * turn (boss: 'kraken'), so you must out-damage the wall or harpoon the body with Dead Shot commands.
 */
export const ACT2_ENCOUNTERS: readonly Encounter[] = [
  // --- Skirmish (beast shoals) ---
  {
    id: 'a2_skirmish_anglers', name: 'Lantern Shoal', tier: 'skirmish',
    boat: boat('a2_shoal', 'Lantern Shoal', 1, 2, 13, 2),
    deck: deck('enemy_lantern_angler', 'enemy_lantern_angler', 'enemy_hammerhead', 'enemy_deep_crab', 'enemy_riptide'),
  },
  {
    id: 'a2_skirmish_serpents', name: "Serpent's Coil", tier: 'skirmish',
    boat: boat('a2_coil', "Serpent's Coil", 1, 2, 13, 2),
    deck: deck('enemy_brine_serpent', 'enemy_manowar', 'enemy_gulper', 'enemy_drowned_thrall', 'enemy_riptide'),
  },
  {
    id: 'a2_skirmish_drowned', name: 'Drowned Host', tier: 'skirmish',
    boat: boat('a2_host', 'Drowned Host', 1, 2, 12, 2),
    deck: deck('enemy_drowned_thrall', 'enemy_drowned_thrall', 'enemy_manowar', 'enemy_deep_crab', 'enemy_swarm_sting'),
  },

  // --- Bounty (complex solo monster: a young leviathan with parts + attacks) ---
  {
    id: 'a2_bounty_leviathan', name: 'Lesser Leviathan', tier: 'bounty',
    boat: boat('a2_leviathan', 'Lesser Leviathan', 2, 2, 32, 3),
    deck: deck('enemy_kraken_tentacle', 'enemy_kraken_maw', 'enemy_gulper', 'enemy_brine_serpent', 'enemy_tentacle_slam', 'enemy_ink_cloud', 'enemy_riptide'),
  },

  // --- Reckoning (Act 2 boss: THE KRAKEN — regrows a tentacle each turn) ---
  {
    id: 'a2_reckoning_kraken', name: 'The Kraken', tier: 'reckoning',
    boat: boat('a2_kraken', 'The Kraken', 2, 2, 28, 4),
    deck: deck(
      'enemy_kraken_tentacle', 'enemy_kraken_tentacle', 'enemy_kraken_tentacle', 'enemy_kraken_maw',
      'enemy_tentacle_slam', 'enemy_tentacle_slam', 'enemy_ink_cloud', // its attacks
    ),
    boss: 'kraken', // signature: regrows a tentacle every turn (its body is unreachable until cleared)
  },
];

/**
 * ACT 3 — "The Ghost Tide": a spectral sea of the damned, the run's finale. Beefier ghost crew; the
 * Reckoning is THE WRAITH aboard the Flying Dutchman — its hull PHASES intangible/solid (boss:'wraith'),
 * so its damned crew are the obstacle most turns and you must bank burst for the solid windows.
 */
export const ACT3_ENCOUNTERS: readonly Encounter[] = [
  // --- Skirmish (ghost crews) ---
  {
    id: 'a3_skirmish_phantoms', name: 'Phantom Raiders', tier: 'skirmish',
    boat: boat('a3_phantom', 'Phantom Sloop', 1, 2, 20, 3),
    deck: deck('enemy_phantom_corsair', 'enemy_phantom_corsair', 'enemy_drowned_reaver', 'enemy_wraith_sentinel', 'enemy_spectral_barrage', 'enemy_dead_mans_wail'),
  },
  {
    id: 'a3_skirmish_drowned', name: 'Drowned Reavers', tier: 'skirmish',
    boat: boat('a3_reavers', 'Drowned Hulk', 1, 2, 20, 3),
    deck: deck('enemy_drowned_reaver', 'enemy_revenant_pirate', 'enemy_bone_brute', 'enemy_spectral_gunner', 'enemy_spectral_barrage', 'enemy_ghostly_volley'),
  },
  {
    id: 'a3_skirmish_bone', name: 'Bone Pickets', tier: 'skirmish',
    boat: boat('a3_bone', 'Bone Brigantine', 1, 2, 19, 3),
    deck: deck('enemy_bone_brute', 'enemy_wraith_sentinel', 'enemy_phantom_corsair', 'enemy_revenant_pirate', 'enemy_dead_mans_wail', 'enemy_spectral_barrage'),
  },

  // --- Bounty (a heavy ghost galleon) ---
  {
    id: 'a3_bounty_galleon', name: 'The Bone Galleon', tier: 'bounty',
    boat: boat('a3_galleon', 'The Bone Galleon', 2, 2, 38, 3),
    deck: deck('enemy_damned_crew', 'enemy_spectral_gunner', 'enemy_bone_brute', 'enemy_revenant_pirate', 'enemy_ghostly_volley', 'enemy_spectral_barrage', 'enemy_dead_mans_wail'),
  },

  // --- Reckoning (Act 3 boss: THE WRAITH — phasing hull) ---
  {
    id: 'a3_reckoning_wraith', name: 'The Wraith Captain', tier: 'reckoning',
    boat: boat('a3_dutchman', 'The Flying Dutchman', 2, 2, 30, 4),
    deck: deck(
      'enemy_damned_crew', 'enemy_damned_crew', 'enemy_wraith_sentinel', 'enemy_spectral_gunner',
      'enemy_ghostly_volley', 'enemy_spectral_barrage', 'enemy_dead_mans_wail', // the Wraith's commands
    ),
    boss: 'wraith', // signature: the hull phases intangible ↔ solid each turn (§14)
  },
];

/** §13 structural metadata for Act 1 threats (kept in sync with the encounters above). */
export const ENEMIES: readonly EnemyFormation[] = [
  { id: 'flock', name: 'Screeching Flock', type: 'monster_group', art: 'boat/flock', grid: { rows: 1, cols: 2 }, shipHP: 12 },
  { id: 'shoal', name: 'Restless Shoal', type: 'monster_group', art: 'boat/shoal', grid: { rows: 1, cols: 2 }, shipHP: 12 },
  { id: 'merchantman', name: 'Merchantman', type: 'dinghy', art: 'boat/merchantman', grid: { rows: 1, cols: 2 }, shipHP: 14, drawPerTurn: 2 },
  { id: 'cutter', name: 'Navy Cutter', type: 'ship', art: 'boat/cutter', grid: { rows: 2, cols: 2 }, shipHP: 24, drawPerTurn: 3 },
  { id: 'manofwar', name: "Thorn's Man-o-War", type: 'ship', art: 'boat/manofwar', grid: { rows: 2, cols: 2 }, shipHP: 40, drawPerTurn: 4 },
];
