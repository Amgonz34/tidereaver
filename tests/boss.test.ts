/**
 * Thorn's boss mechanics (§14, reworked): he opens with a FULL board of crew, and every 3rd turn his
 * whole crew gains On Guard (the shield), going passive that turn.
 */
import { describe, it, expect } from 'vitest';
import { createRng } from '@/core/rng';
import { canTargetShip, createBattle, dealDamageToShip, endTurn, killUnit, livingUnits, startBattle, type BattleState } from '@/core/combat';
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

const BEAST = (id: string, hp: number): Card => ({ id, name: id, type: 'crewmate', class: 'enemy', cost: 1, attack: 1, health: hp, keywords: [], text: '', art: 'crew/x' });

describe('no-ship monster groups (§13)', () => {
  it('opens with its full set of creatures and has no targetable hull', () => {
    const s = createBattle({
      rng: createRng(2),
      player: { boat: P_BOAT, deck: [] },
      enemy: { boat: { id: 'shoal', name: 'Shoal', grid: { rows: 1, cols: 2 }, shipHP: 1, drawPerTurn: 1, art: 'b' }, deck: [BEAST('a', 2), BEAST('b', 2)], noShip: true },
    });
    startBattle(s);
    expect(livingUnits(s.enemy).length).toBe(2); // both creatures fielded at once
    expect(canTargetShip(s.enemy)).toBe(false); // no hull to hit, even with the wall cleared
  });

  it('is defeated the moment its LAST creature dies (no hull to chip)', () => {
    const s = createBattle({
      rng: createRng(2),
      player: { boat: P_BOAT, deck: [] },
      enemy: { boat: { id: 'shoal', name: 'Shoal', grid: { rows: 1, cols: 2 }, shipHP: 1, drawPerTurn: 1, art: 'b' }, deck: [BEAST('a', 2), BEAST('b', 2)], noShip: true },
    });
    startBattle(s);
    const [a, b] = livingUnits(s.enemy);
    killUnit(s, s.enemy, a!);
    expect(s.phase).toBe('active'); // one left → fight continues
    killUnit(s, s.enemy, b!);
    expect(s.phase).toBe('ended');
    expect(s.winner).toBe('player'); // clearing the creatures IS the win
  });
});

const TENTACLE: Card = { id: 'enemy_kraken_tentacle', name: 'Kraken Tentacle', type: 'crewmate', class: 'enemy', cost: 3, attack: 3, health: 6, keywords: ['on_guard'], text: '', art: 'crew/t' };
const KRAKEN_BOAT: Boat = { id: 'kb', name: 'The Kraken', grid: { rows: 2, cols: 2 }, shipHP: 40, drawPerTurn: 3, art: 'boat/kb' };

function buildKraken(): BattleState {
  const s = createBattle({
    rng: createRng(5),
    player: { boat: P_BOAT, deck: [] },
    enemy: { boat: KRAKEN_BOAT, deck: [TENTACLE, TENTACLE, TENTACLE, TENTACLE], boss: 'kraken' },
    cardResolver: (id) => (id === 'enemy_kraken_tentacle' ? TENTACLE : undefined),
  });
  startBattle(s);
  return s;
}

describe('The Kraken', () => {
  it('opens with a full set of tentacles (its wall)', () => {
    const s = buildKraken();
    expect(livingUnits(s.enemy).length).toBe(4); // a 2x2 set of tentacles
  });

  it('regrows a tentacle to refill the wall', () => {
    const s = buildKraken();
    killUnit(s, s.enemy, livingUnits(s.enemy)[0]!); // tear one off
    expect(livingUnits(s.enemy).length).toBe(3);

    let guard = 0;
    while (s.enemy.turnsTaken < 3 && s.phase === 'active' && guard++ < 12) {
      if (s.active === 'player') endTurn(s, 'player');
      else runEnemyTurn(s);
    }
    expect(livingUnits(s.enemy).length).toBe(4); // regrown back to a full wall
  });

  it('re-summons a FULL set of tentacles when the body drops past 50% then 25%', () => {
    const s = buildKraken(); // body 40/40
    // Tear off two tentacles, then hurt the body past 50% (→ 19/40).
    for (const u of livingUnits(s.enemy).slice(0, 2)) killUnit(s, s.enemy, u);
    expect(livingUnits(s.enemy).length).toBe(2);
    dealDamageToShip(s, s.enemy, 21);
    expect(livingUnits(s.enemy).length).toBe(4); // wrath phase 1 — full wall back
    expect(s.enemy.bossState?.krakenPhasesDone).toBe(1);

    // More chip above 25% should NOT re-trigger.
    for (const u of livingUnits(s.enemy).slice(0, 1)) killUnit(s, s.enemy, u);
    dealDamageToShip(s, s.enemy, 5); // → 14/40 (35%, still above 25%)
    expect(livingUnits(s.enemy).length).toBe(3); // no re-summon yet

    // Cross 25% (→ 7/40) → re-summon again.
    dealDamageToShip(s, s.enemy, 7);
    expect(livingUnits(s.enemy).length).toBe(4); // wrath phase 2
    expect(s.enemy.bossState?.krakenPhasesDone).toBe(2);
  });
});

const WRAITH_BOAT: Boat = { id: 'fd', name: 'The Flying Dutchman', grid: { rows: 2, cols: 2 }, shipHP: 30, drawPerTurn: 3, art: 'boat/fd' };

function buildWraith(): BattleState {
  const s = createBattle({
    rng: createRng(7),
    player: { boat: P_BOAT, deck: [] },
    enemy: { boat: WRAITH_BOAT, deck: [crew('c1'), crew('c2')], boss: 'wraith' },
  });
  startBattle(s);
  return s;
}

describe('The Wraith', () => {
  it('hull is INTANGIBLE until it turns solid (untouchable even by Dead Shot or spillover)', () => {
    const s = buildWraith();
    expect(canTargetShip(s.enemy, { deadShot: true })).toBe(false); // intangible at the start
    const hp = s.enemy.shipHP;
    dealDamageToShip(s, s.enemy, 5);
    expect(s.enemy.shipHP).toBe(hp); // damage to the ghost hull is ignored

    endTurn(s, 'player'); // → the Wraith's first turn flips it solid
    expect(s.enemy.bossState?.wraithSolid).toBe(true);
    expect(canTargetShip(s.enemy, { deadShot: true })).toBe(true); // now hittable
    dealDamageToShip(s, s.enemy, 5);
    expect(s.enemy.shipHP).toBe(hp - 5);
  });

  it('phases back to intangible on its next turn (a timing window)', () => {
    const s = buildWraith();
    endTurn(s, 'player'); // Wraith turn 1 → solid
    expect(s.enemy.bossState?.wraithSolid).toBe(true);
    runEnemyTurn(s);
    endTurn(s, 'player'); // Wraith turn 2 → intangible again
    expect(s.enemy.bossState?.wraithSolid).toBe(false);
    expect(canTargetShip(s.enemy, { deadShot: true })).toBe(false);
  });
});
