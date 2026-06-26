/**
 * Thorn's boss mechanics (§14, reworked): he opens with a FULL board of crew, and every 3rd turn his
 * whole crew gains On Guard (the shield), going passive that turn.
 */
import { describe, it, expect } from 'vitest';
import { createRng } from '@/core/rng';
import { createBattle, endTurn, livingUnits, startBattle, type BattleState } from '@/core/combat';
import { enemyStep } from '@/core/ai';
import type { Boat, Card } from '@/schema';

const P_BOAT: Boat = { id: 'pb', name: 'P', grid: { rows: 1, cols: 2 }, shipHP: 90, drawPerTurn: 5, art: 'boat/pb' };
const THORN_BOAT: Boat = { id: 'mow', name: "Thorn's Man-o-War", grid: { rows: 2, cols: 2 }, shipHP: 90, drawPerTurn: 3, art: 'boat/mow' };

const crew = (id: string): Card => ({ id, name: id, type: 'crewmate', class: 'enemy', cost: 2, attack: 2, health: 3, keywords: [], text: '', art: 'crew/x' });

/** Run the boss's whole turn (deploy/play/attack) then hand back to the player. */
function runEnemyTurn(s: BattleState): void {
  let guard = 0;
  while (s.phase === 'active' && s.active === 'enemy' && guard++ < 50) {
    if (!enemyStep(s)) break;
  }
  if (s.phase === 'active' && s.active === 'enemy') endTurn(s, 'enemy');
}

function build(): BattleState {
  const s = createBattle({
    rng: createRng(3),
    player: { boat: P_BOAT, deck: [] },
    enemy: { boat: THORN_BOAT, deck: [crew('c1'), crew('c2'), crew('c3'), crew('c4'), crew('c5')], boss: 'thorn' },
  });
  startBattle(s);
  return s;
}

describe('Thorn (reworked)', () => {
  it('opens with his board full of crew', () => {
    const s = build();
    expect(livingUnits(s.enemy).length).toBe(4); // 2x2 board filled from his deck
    expect(livingUnits(s.enemy).every((u) => !u.onGuard)).toBe(true); // unshielded at the start
  });

  it('shields his whole crew every third turn', () => {
    const s = build();
    // Drive rounds until Thorn has taken 3 turns; the shield fires at the start of that turn.
    let guard = 0;
    while (s.enemy.turnsTaken < 3 && s.phase === 'active' && guard++ < 20) {
      if (s.active === 'player') endTurn(s, 'player');
      else runEnemyTurn(s);
    }
    expect(s.enemy.turnsTaken).toBe(3);
    expect(livingUnits(s.enemy).length).toBeGreaterThan(0);
    expect(livingUnits(s.enemy).every((u) => u.onGuard)).toBe(true);
    expect(s.log.some((e) => e.type === 'boss_lockdown')).toBe(true);
  });

  it('does not shield on turns 1 or 2', () => {
    const s = build();
    endTurn(s, 'player'); // → Thorn's turn 1
    expect(livingUnits(s.enemy).every((u) => !u.onGuard)).toBe(true);
    runEnemyTurn(s);
    endTurn(s, 'player'); // → Thorn's turn 2
    expect(livingUnits(s.enemy).some((u) => u.onGuard)).toBe(false);
  });
});
