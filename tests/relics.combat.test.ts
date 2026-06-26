/**
 * Relic combat-effect tests (§8). Each builds a minimal battle and proves one relic's hook fires.
 * Aggregate integration is covered by the balance sim; these pin specific behaviors.
 */
import { describe, it, expect } from 'vitest';
import { createRng } from '@/core/rng';
import {
  activateRelic,
  attack,
  createBattle,
  dealDamageToShip,
  endTurn,
  playCommand,
  playCrew,
  startBattle,
  type BattleState,
} from '@/core/combat';
import { enemyStep } from '@/core/ai';
import type { Boat, Card } from '@/schema';

const PLAYER_BOAT: Boat = { id: 'tb', name: 'Test Sloop', grid: { rows: 1, cols: 2 }, shipHP: 30, drawPerTurn: 5, art: 'boat/tb' };
const ENEMY_BOAT: Boat = { id: 'te', name: 'Test Hull', grid: { rows: 1, cols: 1 }, shipHP: 20, drawPerTurn: 2, art: 'boat/te' };

const VANILLA: Card = { id: 't_vanilla', name: 'Vanilla', type: 'crewmate', class: 'neutral', cost: 1, attack: 1, health: 3, keywords: [], text: '', art: 'crew/t' };
const DEADSHOT_CMD: Card = {
  id: 't_shot', name: 'Test Shot', type: 'command', class: 'neutral', cost: 1, keywords: ['dead_shot'],
  text: 'Deal 3 to any.', art: 'command/t', effects: [{ action: 'damage', target: 'chosen', value: 3 }], targeting: 'enemy_any',
};

function build(playerDeck: Card[], enemyDeck: Card[], relics: string[]): BattleState {
  const s = createBattle({
    rng: createRng(1),
    player: { boat: PLAYER_BOAT, deck: playerDeck, relics },
    enemy: { boat: ENEMY_BOAT, deck: enemyDeck },
  });
  startBattle(s);
  return s;
}

describe('passive relics', () => {
  it('Spare Rations grants +1 Morale on the first turn', () => {
    const withR = build([], [], ['spare_rations']);
    const without = build([], [], []);
    expect(withR.player.morale).toBe(without.player.morale + 1);
  });

  it('Lucky Anchor reduces only the first ship-damage instance by 3', () => {
    const s = build([], [], ['lucky_anchor']);
    dealDamageToShip(s, s.player, 10);
    expect(s.player.shipHP).toBe(30 - 7); // first hit softened
    dealDamageToShip(s, s.player, 10);
    expect(s.player.shipHP).toBe(30 - 7 - 10); // second hit full
  });

  it('Iron Discipline guards the front row at the start of your turn', () => {
    const s = build([VANILLA], [], ['iron_discipline']);
    const id = playCrew(s, 'player', s.player.hand[0]!.instanceId, { row: 0, col: 0 });
    expect(s.player.units[id]!.onGuard).toBe(false); // vanilla isn't printed On Guard
    endTurn(s, 'player');
    enemyStep(s); // empty enemy deck → no action
    endTurn(s, 'enemy'); // back to the player's turn 2
    expect(s.player.units[id]!.onGuard).toBe(true); // relic guarded it
  });

  it("Admiral's Commission adds +1 to Captain Command damage", () => {
    const withR = build([DEADSHOT_CMD], [], ['admirals_commission']);
    const without = build([DEADSHOT_CMD], [], []);
    const ship = { kind: 'ship', side: 'enemy' } as const;
    playCommand(withR, 'player', withR.player.hand[0]!.instanceId, ship);
    playCommand(without, 'player', without.player.hand[0]!.instanceId, ship);
    expect(without.enemy.shipHP).toBe(20 - 3);
    expect(withR.enemy.shipHP).toBe(20 - 4); // +1 from the relic
  });
});

describe('activated relics', () => {
  it('Bilge Pump repairs 6 ship HP, once per battle', () => {
    const s = build([], [], ['bilge_pump']);
    dealDamageToShip(s, s.player, 10);
    expect(s.player.shipHP).toBe(20);
    expect(activateRelic(s, 'player', 'bilge_pump')).toBe(true);
    expect(s.player.shipHP).toBe(26);
    expect(activateRelic(s, 'player', 'bilge_pump')).toBe(false); // already used this battle
  });

  it('Cursed Powder Horn burns the enemy ship for kills-this-battle', () => {
    const s = build([], [], ['cursed_powder_horn']);
    s.player.relicState.killsThisBattle = 4; // pretend four enemy crew fell
    expect(activateRelic(s, 'player', 'cursed_powder_horn')).toBe(true);
    expect(s.enemy.shipHP).toBe(20 - 4);
  });

  it('Boarding Plank lets a unit hit the shielded enemy ship this turn', () => {
    // Enemy fields a blocker, then it's the player's turn with Boarding Plank up.
    const s = build([VANILLA], [VANILLA], []);
    s.player.relics.push('boarding_plank');
    const pid = playCrew(s, 'player', s.player.hand[0]!.instanceId, { row: 0, col: 0 });
    endTurn(s, 'player');
    enemyStep(s); // enemy deploys a blocker
    endTurn(s, 'enemy');
    // Player turn 2: a wall is up, so the ship is normally unreachable — until Boarding Plank.
    expect(activateRelic(s, 'player', 'boarding_plank')).toBe(true);
    const before = s.enemy.shipHP;
    attack(s, 'player', pid, { kind: 'ship' });
    expect(s.enemy.shipHP).toBeLessThan(before);
  });
});
