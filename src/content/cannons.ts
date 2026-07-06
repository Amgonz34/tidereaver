/**
 * Cannons (ship equipment). Each equipped cannon = +1 Captain Command per turn (up to the ship's
 * cannon slots). One generic type for now; the run starts with `STARTING_CANNON` and you fit more at
 * Ports. Future cannons (cooldowns / bonuses) just get added to this list.
 */
import type { Cannon } from '@/schema';

export const CANNONS: readonly Cannon[] = [
  {
    id: 'iron_cannon',
    name: 'Iron Cannon',
    art: 'cannon/iron_cannon',
    text: 'Fire one more Captain Command each turn.',
  },
];

/** The cannon every run opens with (one, fitted into a slot). */
export const STARTING_CANNON: Cannon = CANNONS[0]!;

export function cannonById(id: string): Cannon {
  const c = CANNONS.find((x) => x.id === id);
  if (!c) throw new Error(`unknown cannon id: ${id}`);
  return c;
}
