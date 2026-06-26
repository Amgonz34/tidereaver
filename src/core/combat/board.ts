/**
 * Board / grid model (§4). Handles arbitrary boat dimensions. Row 0 is the front-most rank.
 * The occupancy grid (`side.grid`) and the unit record (`side.units`) are kept in sync here.
 */
import type { UnitId } from './events';
import type { CrewUnit, SideState } from './state';

export function inBounds(side: SideState, row: number, col: number): boolean {
  return row >= 0 && row < side.grid.length && col >= 0 && col < (side.grid[row]?.length ?? 0);
}

export function cellAt(side: SideState, row: number, col: number): UnitId | null {
  if (!inBounds(side, row, col)) return null;
  return side.grid[row]?.[col] ?? null;
}

export function isSlotEmpty(side: SideState, row: number, col: number): boolean {
  return inBounds(side, row, col) && cellAt(side, row, col) === null;
}

export function emptySlots(side: SideState): { row: number; col: number }[] {
  const out: { row: number; col: number }[] = [];
  for (let row = 0; row < side.grid.length; row++) {
    const cols = side.grid[row]?.length ?? 0;
    for (let col = 0; col < cols; col++) {
      if (cellAt(side, row, col) === null) out.push({ row, col });
    }
  }
  return out;
}

export function placeUnit(side: SideState, unit: CrewUnit, row: number, col: number): void {
  if (!isSlotEmpty(side, row, col)) {
    throw new Error(`placeUnit: slot ${row},${col} is not empty or out of bounds`);
  }
  unit.row = row;
  unit.col = col;
  const r = side.grid[row];
  if (r) r[col] = unit.unitId;
  side.units[unit.unitId] = unit;
}

export function removeUnit(side: SideState, unitId: UnitId): void {
  const unit = side.units[unitId];
  if (!unit) return;
  const r = side.grid[unit.row];
  if (r && r[unit.col] === unitId) r[unit.col] = null;
  delete side.units[unitId];
}

/** Relocate a living unit to an empty cell. Returns false if the destination is occupied/invalid. */
export function moveUnit(side: SideState, unitId: UnitId, row: number, col: number): boolean {
  const unit = side.units[unitId];
  if (!unit || !isSlotEmpty(side, row, col)) return false;
  const from = side.grid[unit.row];
  if (from && from[unit.col] === unitId) from[unit.col] = null;
  unit.row = row;
  unit.col = col;
  const to = side.grid[row];
  if (to) to[col] = unitId;
  return true;
}

export function livingUnits(side: SideState): CrewUnit[] {
  return Object.values(side.units);
}

export function unitsInRow(side: SideState, row: number): CrewUnit[] {
  return livingUnits(side).filter((u) => u.row === row);
}

/** Smallest row index that contains at least one unit, or `null` if the board is empty. */
export function frontMostOccupiedRow(side: SideState): number | null {
  for (let row = 0; row < side.grid.length; row++) {
    if (unitsInRow(side, row).length > 0) return row;
  }
  return null;
}

/** consume-while-alive: is a unit with this crew identity already on the board? */
export function hasUnitWithCardId(side: SideState, cardId: string): boolean {
  return livingUnits(side).some((u) => u.cardId === cardId);
}
