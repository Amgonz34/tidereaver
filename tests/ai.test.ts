/**
 * AI difficulty knob — proves the profile system actually changes how the enemy plays, and that the
 * resolver combines its four layers (per-zone base, per-encounter override, global difficulty, clamp).
 */
import { describe, it, expect } from 'vitest';
import { createRng } from '@/core/rng';
import {
  createBattle,
  emptySlots,
  endTurn,
  playCrew,
  playableCrew,
  startBattle,
  type BattleState,
} from '@/core/combat';
import { enemyStep } from '@/core/ai';
import { PROFILES, resolveAiProfile, zoneBaseLevel, type AiProfile } from '@/config/ai';
import type { Boat, Card } from '@/schema';

const profile = (name: string): AiProfile => PROFILES.find((p) => p.name === name)!;
const BOAT = (id: string): Boat => ({ id, name: id, grid: { rows: 1, cols: 2 }, shipHP: 30, drawPerTurn: 3, art: `boat/${id}` });

const E_BURN: Card = {
  id: 'enemy_test_burn', name: 'Test Burn', type: 'command', class: 'enemy', cost: 1,
  keywords: ['dead_shot'], text: 'Deal 3 to any.', art: 'command/x',
  effects: [{ action: 'damage', target: 'chosen', value: 3 }], targeting: 'enemy_any',
};
const P_WALL: Card = { id: 'p_wall', name: 'Wall', type: 'crewmate', class: 'neutral', cost: 0, attack: 1, health: 9, keywords: [], text: '', art: 'crew/w' };
const P_BRUISER: Card = { id: 'p_bruiser', name: 'Bruiser', type: 'crewmate', class: 'neutral', cost: 0, attack: 3, health: 9, keywords: [], text: '', art: 'crew/b' };
const E_GRUNT: Card = { id: 'e_grunt', name: 'Grunt', type: 'crewmate', class: 'enemy', cost: 0, attack: 2, health: 3, keywords: [], text: '', art: 'crew/g' };

/** Build a battle with a chosen enemy profile, deploy the player's wall, and hand the turn to the enemy. */
function enemyTurn(opts: {
  enemyProfile: AiProfile;
  enemyDeck: Card[];
  playerDeck?: Card[];
  playerShipHP?: number;
}): BattleState {
  const s = createBattle({
    rng: createRng(7),
    player: { boat: BOAT('p'), deck: opts.playerDeck ?? [], shipHP: opts.playerShipHP },
    enemy: { boat: BOAT('e'), deck: opts.enemyDeck, aiProfile: opts.enemyProfile },
  });
  startBattle(s);
  // Deploy every free crew the player drew so the wall is up before the enemy acts.
  let pc = playableCrew(s, 'player')[0];
  let slot = emptySlots(s.player)[0];
  while (pc && slot) {
    playCrew(s, 'player', pc.instanceId, slot);
    pc = playableCrew(s, 'player')[0];
    slot = emptySlots(s.player)[0];
  }
  endTurn(s, 'player');
  return s;
}

function runEnemyTurn(s: BattleState): void {
  let guard = 0;
  while (enemyStep(s) && guard++ < 50) {
    /* step until the enemy is done */
  }
}

describe('resolveAiProfile (the four-layer knob)', () => {
  it('uses the per-zone base table at NORMAL', () => {
    expect(resolveAiProfile(1, 'skirmish', undefined, 'normal').level).toBe(zoneBaseLevel(1, 'skirmish'));
    expect(resolveAiProfile(1, 'reckoning', undefined, 'normal').level).toBe(zoneBaseLevel(1, 'reckoning'));
  });

  it('shifts ±1 with global difficulty and clamps to [0, MAX]', () => {
    const base = zoneBaseLevel(1, 'skirmish'); // 1
    expect(resolveAiProfile(1, 'skirmish', undefined, 'easy').level).toBe(base - 1);
    expect(resolveAiProfile(1, 'skirmish', undefined, 'hard').level).toBe(base + 1);
    // Act 2 boss is already MAX; Hard can't exceed it.
    expect(resolveAiProfile(2, 'reckoning', undefined, 'hard').level).toBe(PROFILES.length - 1);
    // Easy can't drop a skirmish below BRUTE.
    expect(resolveAiProfile(1, 'skirmish', 0, 'easy').level).toBe(0);
  });

  it('honours a per-encounter override over the zone base', () => {
    expect(resolveAiProfile(1, 'skirmish', 3, 'normal').level).toBe(3);
  });
});

describe('profile-driven enemy behaviour', () => {
  it('BRUTE never fires damage commands (useDamageCommands: false)', () => {
    const s = enemyTurn({ enemyProfile: profile('BRUTE'), enemyDeck: [E_BURN] });
    const before = s.player.shipHP;
    runEnemyTurn(s);
    expect(s.player.shipHP).toBe(before); // the burn was held — BRUTE doesn't use commands
  });

  it('GRUNT does fire the same damage command', () => {
    const s = enemyTurn({ enemyProfile: profile('GRUNT'), enemyDeck: [E_BURN] });
    const before = s.player.shipHP;
    enemyStep(s);
    expect(s.player.shipHP).toBeLessThan(before);
  });

  it('APEX recognises lethal and burns the hull THROUGH the wall for the kill', () => {
    // Two beefy walls up, hull at 3, one 3-damage command in hand.
    const s = enemyTurn({ enemyProfile: profile('APEX'), enemyDeck: [E_BURN], playerDeck: [P_WALL, P_WALL], playerShipHP: 3 });
    expect(Object.keys(s.player.units).length).toBe(2); // wall is up
    enemyStep(s);
    expect(s.player.shipHP).toBeLessThanOrEqual(0); // went face for the kill, ignoring the crew
    expect(s.winner).toBe('enemy');
  });

  it('GRUNT (no lethal sense, cautious) chips the crew instead of going face', () => {
    const s = enemyTurn({ enemyProfile: profile('GRUNT'), enemyDeck: [E_BURN], playerDeck: [P_WALL, P_WALL], playerShipHP: 3 });
    enemyStep(s);
    expect(s.player.shipHP).toBe(3); // hull untouched — it can't see the lethal and won't burn past a 2-crew wall
  });

  it('HOLDS its wall instead of suiciding into a trade it would lose (no kill, dies to retaliation)', () => {
    // Enemy 2/3 grunt vs a 3/9 player bruiser: it can't kill it (9hp) and would die to the 3 retaliation.
    const s = enemyTurn({ enemyProfile: profile('GRUNT'), enemyDeck: [E_GRUNT], playerDeck: [P_BRUISER] });
    expect(Object.keys(s.enemy.units).length).toBe(1); // the vanguard grunt is up
    runEnemyTurn(s);
    expect(Object.keys(s.enemy.units).length).toBe(1); // still alive — it held rather than threw itself away
    expect(Object.values(s.player.units)[0]?.health).toBe(9); // and it didn't chip into the losing trade
  });

  it('BRUTE fodder still swings blindly into the same bad trade', () => {
    const s = enemyTurn({ enemyProfile: profile('BRUTE'), enemyDeck: [E_GRUNT], playerDeck: [P_BRUISER] });
    runEnemyTurn(s);
    expect(Object.values(s.player.units)[0]?.health).toBe(7); // it attacked (9 → 7, deals 2), taking lethal retaliation
  });

  it('is deterministic under a fixed seed even with BRUTE mistakes', () => {
    const make = () => {
      const s = enemyTurn({ enemyProfile: profile('BRUTE'), enemyDeck: [E_GRUNT, E_GRUNT], playerDeck: [P_WALL, P_WALL] });
      runEnemyTurn(s);
      return s;
    };
    const a = make();
    const b = make();
    expect(a.player.shipHP).toBe(b.player.shipHP);
    expect(Object.values(a.enemy.units).map((u) => `${u.row},${u.col}`).sort()).toEqual(
      Object.values(b.enemy.units).map((u) => `${u.row},${u.col}`).sort(),
    );
  });
});
