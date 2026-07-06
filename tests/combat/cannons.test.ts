/**
 * Cannons (per-turn Captain-Command cap) + the On Guard toggle.
 */
import { describe, it, expect } from 'vitest';
import { createRng } from '@/core/rng';
import {
  canToggleGuard,
  createBattle,
  emptySlots,
  endTurn,
  playCommand,
  playCrew,
  playableCommands,
  playableCrew,
  startBattle,
  toggleGuard,
  type BattleState,
} from '@/core/combat';
import type { Boat, Card } from '@/schema';

const BOAT: Boat = { id: 'b', name: 'B', grid: { rows: 1, cols: 2 }, shipHP: 30, drawPerTurn: 5, art: 'boat/b' };
const CMD: Card = {
  id: 'p_order', name: 'Order', type: 'command', class: 'neutral', cost: 0, keywords: [], text: 'Repair 1.', art: 'command/x',
  effects: [{ action: 'repair_ship', target: 'own_ship', value: 1 }], targeting: 'none',
};
const WALL: Card = { id: 'p_wall', name: 'Wall', type: 'crewmate', class: 'neutral', cost: 0, attack: 2, health: 5, keywords: ['on_guard'], text: 'On Guard.', art: 'crew/w' };

function build(playerDeck: Card[], cannons?: number, relics?: string[]): BattleState {
  const s = createBattle({ rng: createRng(1), player: { boat: BOAT, deck: playerDeck, cannons, relics }, enemy: { boat: BOAT, deck: [] } });
  startBattle(s);
  return s;
}

describe('cannons — Captain-Command cap', () => {
  it('caps commands per turn at the cannon count (1)', () => {
    const s = build([CMD, CMD], 1);
    expect(playableCommands(s, 'player').length).toBeGreaterThan(0);
    playCommand(s, 'player', playableCommands(s, 'player')[0]!.instanceId);
    expect(playableCommands(s, 'player')).toHaveLength(0); // no cannon free this turn
    const remaining = s.player.hand.find((c) => c.card.type === 'command')!;
    expect(() => playCommand(s, 'player', remaining.instanceId)).toThrow();
  });

  it('allows exactly as many commands as cannons (2)', () => {
    const s = build([CMD, CMD], 2);
    playCommand(s, 'player', playableCommands(s, 'player')[0]!.instanceId);
    expect(playableCommands(s, 'player').length).toBeGreaterThan(0); // a cannon still free
    playCommand(s, 'player', playableCommands(s, 'player')[0]!.instanceId);
    expect(playableCommands(s, 'player')).toHaveLength(0);
  });

  it('is uncapped when cannons is undefined (enemies)', () => {
    const s = build([CMD, CMD]);
    playCommand(s, 'player', playableCommands(s, 'player')[0]!.instanceId);
    expect(playableCommands(s, 'player').length).toBeGreaterThan(0); // no cap for uncapped sides
  });
});

describe('On Guard toggle', () => {
  it('lets an On Guard crew flip its shield for the cost of its action', () => {
    const s = build([WALL]);
    const unitId = playCrew(s, 'player', playableCrew(s, 'player')[0]!.instanceId, emptySlots(s.player)[0]!);
    const u = s.player.units[unitId]!;
    expect(u.onGuard).toBe(true); // printed On Guard crew enter guarded
    expect(canToggleGuard(s, 'player', unitId)).toBe(true);
    toggleGuard(s, 'player', unitId);
    expect(u.onGuard).toBe(false); // shield dropped (free to attack next turn)
    expect(u.hasActed).toBe(true); // spent its action
    expect(canToggleGuard(s, 'player', unitId)).toBe(false); // already acted this turn
  });

  it('a lowered guard STAYS down through the next turn (no auto re-raise)', () => {
    const s = build([WALL]);
    const unitId = playCrew(s, 'player', playableCrew(s, 'player')[0]!.instanceId, emptySlots(s.player)[0]!);
    toggleGuard(s, 'player', unitId);
    expect(s.player.units[unitId]!.onGuard).toBe(false);
    endTurn(s, 'player'); // → enemy turn
    endTurn(s, 'enemy'); // → player's next turn (beginTurn ran)
    expect(s.player.units[unitId]!.onGuard).toBe(false); // must remain lowered
  });

  it('a manual lower is respected even with Iron Discipline (does NOT auto re-raise)', () => {
    const s = build([WALL], undefined, ['iron_discipline']);
    const unitId = playCrew(s, 'player', playableCrew(s, 'player')[0]!.instanceId, emptySlots(s.player)[0]!);
    toggleGuard(s, 'player', unitId); // lower it deliberately
    expect(s.player.units[unitId]!.onGuard).toBe(false);
    endTurn(s, 'player');
    endTurn(s, 'enemy'); // Iron Discipline's turn-start re-raise runs here
    expect(s.player.units[unitId]!.onGuard).toBe(false); // still down — the player's choice wins
  });
});
