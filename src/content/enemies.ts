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
  // --- Skirmish (sea life & merchant fodder — thin walls) ---
  {
    id: 'skirmish_gulls', name: 'Screeching Flock', tier: 'skirmish',
    boat: boat('flock', 'Screeching Flock', 1, 2, 12, 2),
    deck: deck('enemy_gull', 'enemy_gull', 'enemy_shark', 'enemy_crab'),
  },
  {
    id: 'skirmish_merchant', name: 'Merchant Sloop', tier: 'skirmish',
    boat: boat('merchantman', 'Merchantman', 1, 2, 14, 2),
    deck: deck('enemy_deckhand', 'enemy_stevedore', 'enemy_corsair', 'enemy_dock_brute', 'enemy_gull'),
  },
  {
    id: 'skirmish_sealife', name: 'Restless Shoal', tier: 'skirmish',
    boat: boat('shoal', 'Restless Shoal', 1, 2, 12, 2),
    deck: deck('enemy_shark', 'enemy_jelly', 'enemy_crab', 'enemy_eel', 'enemy_gull'),
  },

  // --- Bounty (elite navy ship — sticky wall, real beef, and a Cannonade or two) ---
  {
    id: 'bounty_navy', name: 'Navy Cutter', tier: 'bounty',
    boat: boat('cutter', 'Navy Cutter', 2, 2, 24, 3),
    deck: deck('enemy_marine', 'enemy_lookout', 'enemy_first_mate', 'enemy_gunner', 'enemy_cannonade', 'enemy_war_drums'),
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

/** §13 structural metadata for Act 1 threats (kept in sync with the encounters above). */
export const ENEMIES: readonly EnemyFormation[] = [
  { id: 'flock', name: 'Screeching Flock', type: 'monster_group', art: 'boat/flock', grid: { rows: 1, cols: 2 }, shipHP: 12 },
  { id: 'shoal', name: 'Restless Shoal', type: 'monster_group', art: 'boat/shoal', grid: { rows: 1, cols: 2 }, shipHP: 12 },
  { id: 'merchantman', name: 'Merchantman', type: 'dinghy', art: 'boat/merchantman', grid: { rows: 1, cols: 2 }, shipHP: 14, drawPerTurn: 2 },
  { id: 'cutter', name: 'Navy Cutter', type: 'ship', art: 'boat/cutter', grid: { rows: 2, cols: 2 }, shipHP: 24, drawPerTurn: 3 },
  { id: 'manofwar', name: "Thorn's Man-o-War", type: 'ship', art: 'boat/manofwar', grid: { rows: 2, cols: 2 }, shipHP: 40, drawPerTurn: 4 },
];
