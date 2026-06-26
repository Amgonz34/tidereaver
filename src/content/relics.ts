/**
 * Relics (§8): class-signature (picked 1-of-3 at the end of the draft) + universal/neutral (found
 * during the run). No rarity tiers; no cap on how many you hold.
 *
 * Effect wiring status: run-level passives that the run layer already understands are LIVE —
 * `reinforced_hull` (+max ship HP) and `limes` (+1 upgrade cap), both handled in runState.addRelic.
 * The rest are carried/displayed but their in-combat hooks are still TODO (§17) and are flagged
 * `placeholder: true`. The data shape is final; only the combat resolver work remains.
 */
import type { Relic } from '@/schema';

export const SIGNATURE_RELICS: readonly Relic[] = [
  // Blackbeard
  { id: 'black_flag', name: 'Black Flag', type: 'passive', pool: 'signature', class: 'blackbeard', text: 'The first time you trigger Plunder each battle, it triggers twice.', art: 'relic/black_flag' },
  { id: 'severed_hand', name: 'Severed Hand', type: 'passive', pool: 'signature', class: 'blackbeard', text: 'If you killed at least one enemy this turn, gain +1 Morale next turn.', art: 'relic/severed_hand' },
  { id: 'cursed_powder_horn', name: 'Cursed Powder Horn', type: 'activated', pool: 'signature', class: 'blackbeard', activatedPerBattle: 1, text: 'Deal damage to the enemy ship equal to the enemy crew you have killed this battle.', art: 'relic/cursed_powder_horn' },

  // Disgraced Admiral Burke
  { id: 'iron_discipline', name: 'Iron Discipline', type: 'passive', pool: 'signature', class: 'burke', text: 'At the start of your turn, your front-row crew gain On Guard.', art: 'relic/iron_discipline' },
  { id: 'admirals_commission', name: "Admiral's Commission", type: 'passive', pool: 'signature', class: 'burke', text: 'Your Captain Commands deal +1 damage.', art: 'relic/admirals_commission' },
  { id: 'drumbeat_of_war', name: 'Drumbeat of War', type: 'activated', pool: 'signature', class: 'burke', activatedPerBattle: 1, text: 'Grant On Guard to your entire crew.', art: 'relic/drumbeat_of_war' },

  // Davy Jones
  { id: 'lockers_key', name: "Locker's Key", type: 'activated', pool: 'signature', class: 'davy_jones', activatedPerBattle: 1, text: 'Resurface a crewmate from the Depths for free; it also gets +1/+1.', art: 'relic/lockers_key' },
  { id: 'ghost_light', name: 'Ghost Light', type: 'passive', pool: 'signature', class: 'davy_jones', text: 'Whenever an enemy dies while Cursed, draw an extra card next turn.', art: 'relic/ghost_light' },
  { id: 'barnacled_heart', name: 'Barnacled Heart', type: 'passive', pool: 'signature', class: 'davy_jones', text: 'The first crewmate you Resurface each battle returns with +0/+2.', art: 'relic/barnacled_heart' },
];

export const NEUTRAL_RELICS: readonly Relic[] = [
  { id: 'reinforced_hull', name: 'Reinforced Hull', type: 'passive', pool: 'neutral', text: '+15 max ship HP.', art: 'relic/reinforced_hull' },
  { id: 'limes', name: 'Limes', type: 'passive', pool: 'neutral', text: 'Raises the card upgrade cap by 1 (a 3rd upgrade per card).', art: 'relic/limes' },
  { id: 'bilge_pump', name: 'Bilge Pump', type: 'activated', pool: 'neutral', activatedPerBattle: 1, text: 'Repair 6 ship HP (1/battle).', art: 'relic/bilge_pump' },
  { id: 'lucky_anchor', name: 'Lucky Anchor', type: 'passive', pool: 'neutral', text: 'The first instance of ship damage each battle is reduced by 3.', art: 'relic/lucky_anchor' },
  { id: 'spare_rations', name: 'Spare Rations', type: 'passive', pool: 'neutral', text: '+1 Morale on the first turn of each battle.', art: 'relic/spare_rations' },
  { id: 'captains_hat', name: "Captain's Hat", type: 'passive', pool: 'neutral', text: '+1 Morale every 3rd turn.', art: 'relic/captains_hat' },
  { id: 'boarding_plank', name: 'Boarding Plank', type: 'activated', pool: 'neutral', activatedPerBattle: 1, text: 'Grants Dead Shot for the rest of the turn (1/battle).', art: 'relic/boarding_plank' },
  { id: 'old_compass', name: 'Old Compass', type: 'passive', pool: 'neutral', text: 'When your front row falls, the crew that moves up gains a permanent +1/+1.', art: 'relic/old_compass' },
  { id: 'weighted_dice', name: 'Weighted Dice', type: 'activated', pool: 'neutral', activatedPerBattle: 1, text: 'Pin the highest-cost card you can afford into your next draw (1/battle).', art: 'relic/weighted_dice' },
  { id: 'life_boat', name: 'Life Boat', type: 'activated', pool: 'neutral', activatedPerBattle: 1, text: 'Return your most wounded crew to your hand, replayable this battle (1/battle).', art: 'relic/life_boat' },
];

export const RELICS: readonly Relic[] = [...SIGNATURE_RELICS, ...NEUTRAL_RELICS];

/** Lookup by id, across both pools. */
export function relicById(id: string): Relic | undefined {
  return RELICS.find((r) => r.id === id);
}
