/**
 * Cannon schema. Cannons are ship equipment: each one you equip into a ship's cannon slot lets you
 * fire ONE more Captain Command per turn. Kept minimal for now (identity only) — future fields
 * (cooldown, damage bonus, per-cannon effects) slot in here without a data migration.
 */
export interface Cannon {
  id: string;
  name: string;
  art: string;
  text: string;
}
