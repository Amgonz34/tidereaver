/**
 * Boat schema (§4, §11). The boat is the SOURCE OF TRUTH for three values that are NOT global
 * player stats: grid size, max ship HP, and cards drawn per turn.
 */

/**
 * Board dimensions. `rows` = ranks front→back (row 0 is the front-most), `cols` = slots per rank.
 * Starting boat "2x1" = `{ rows: 1, cols: 2 }`; unlock boat "2x2" = `{ rows: 2, cols: 2 }`.
 */
export interface GridSize {
  rows: number;
  cols: number;
}

export interface Boat {
  id: string;
  name: string;
  /** Battle grid dimensions (drives placement + targeting; must handle arbitrary sizes). */
  grid: GridSize;
  /** Max ship HP — the persistent run resource, restored only by Repair at Ports. */
  shipHP: number;
  /** Cards drawn at the start of each turn (effects can modify on top; never exceed HAND_CAP). */
  drawPerTurn: number;
  /**
   * How many cannon slots the ship has = the MAX Captain Commands it can fire per turn once fully
   * fitted. Player boats set this; enemy boats may omit it (the command cap is player-only for now).
   */
  cannonSlots?: number;
  art: string;
  notes?: string;
}
