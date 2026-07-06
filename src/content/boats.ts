/**
 * Boats (§11). The boat is the source of truth for grid size, max ship HP, and draw-per-turn.
 * Start with 2–3 boats; expand later. Values here are config-tunable.
 */
import type { Boat } from '@/schema';

/** Starting boat: 2x1 (single row of 2, no back row). Every crewmate is exposed. */
export const STARTING_BOAT: Boat = {
  id: 'sloop',
  name: 'Weathered Sloop',
  grid: { rows: 1, cols: 2 },
  shipHP: 50, // medium range (~40–60, tunable)
  drawPerTurn: 3, // lean hand to match the small starting deck
  cannonSlots: 2, // opens with 1 cannon fitted; fit the 2nd at a Port
  art: 'boat/sloop',
  notes: 'No back row — every crewmate is exposed. Back-row mechanics do not exist on this boat.',
};

/** First unlock boat: 2x2 (front 2 + back 2). The protected-backline experience. */
export const UNLOCK_BOAT: Boat = {
  id: 'brigantine',
  name: 'Brigantine',
  grid: { rows: 2, cols: 2 },
  shipHP: 60,
  drawPerTurn: 3,
  cannonSlots: 3,
  art: 'boat/brigantine',
  notes: 'Protected backline: crew behind an occupied front row are shielded until the front falls.',
};

/** Second unlock boat: 2x3 (front 3 + back 3). A floating fortress — bigger board, hull, and hand. */
export const GALLEON_BOAT: Boat = {
  id: 'galleon',
  name: 'War Galleon',
  grid: { rows: 2, cols: 3 },
  shipHP: 75,
  drawPerTurn: 4,
  cannonSlots: 4,
  art: 'boat/galleon',
  notes: 'Six crew slots, a heavier hull, and a larger hand — room to build a real formation.',
};

export const BOATS: readonly Boat[] = [STARTING_BOAT, UNLOCK_BOAT, GALLEON_BOAT];

export function boatById(id: string): Boat {
  const boat = BOATS.find((b) => b.id === id);
  if (!boat) throw new Error(`unknown boat: ${id}`);
  return boat;
}
