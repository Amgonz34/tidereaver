import { describe, it, expect } from 'vitest';
import {
  activateUnit,
  attack,
  attackPower,
  canAttack,
  dealDamageToUnit,
  endTurn,
  legalCommandTargets,
  playCommand,
  playCrew,
  startBattle,
} from '@/core/combat';
import { command, crew, deploy, handCardId, makeBattle } from './helpers';

// Advance from the player's turn, through the enemy's, back to the player's next turn.
function cyclePlayerTurn(state: ReturnType<typeof makeBattle>): void {
  endTurn(state, 'player');
  endTurn(state, 'enemy');
}

describe('Poison', () => {
  it('ticks for its magnitude at the start of the affected unit’s controller turn', () => {
    const state = makeBattle();
    startBattle(state);
    const u = deploy(state.enemy, crew('rotting', 1, 5), 0, 0, {
      statuses: [{ status: 'poison', value: 2, duration: Infinity }],
    });
    endTurn(state, 'player'); // enemy turn begins → poison ticks
    expect(state.enemy.units[u.unitId]?.health).toBe(3);
  });

  it('can kill, sending the card to the Depths', () => {
    const state = makeBattle();
    startBattle(state);
    const u = deploy(state.enemy, crew('frail', 1, 2), 0, 0, {
      statuses: [{ status: 'poison', value: 3, duration: Infinity }],
    });
    endTurn(state, 'player');
    expect(state.enemy.units[u.unitId]).toBeUndefined();
    expect(state.enemy.depths).toHaveLength(1);
  });
});

describe('Stun', () => {
  it('makes a unit miss one turn, then frees it', () => {
    const state = makeBattle();
    startBattle(state);
    const u = deploy(state.player, crew('groggy', 3, 4), 0, 0, {
      statuses: [{ status: 'stun', value: 0, duration: 1 }],
    });

    cyclePlayerTurn(state); // player turn 2: stun is consumed into a skip
    expect(state.player.units[u.unitId]?.skipTurn).toBe(true);
    expect(canAttack(state.player.units[u.unitId]!).ok).toBe(false);

    cyclePlayerTurn(state); // player turn 3: free again
    expect(state.player.units[u.unitId]?.skipTurn).toBe(false);
    expect(canAttack(state.player.units[u.unitId]!).ok).toBe(true);
  });
});

describe('Curse', () => {
  it('reduces attack, stacks, and wears off after its duration', () => {
    const state = makeBattle();
    startBattle(state);
    const u = deploy(state.player, crew('hexed', 4, 4), 0, 0, {
      statuses: [
        { status: 'curse', value: 2, duration: 2 },
        { status: 'curse', value: 1, duration: Infinity },
      ],
    });
    expect(attackPower(u)).toBe(1); // 4 − (2 + 1)

    cyclePlayerTurn(state); // duration 2 → 1
    cyclePlayerTurn(state); // duration 1 → 0, removed
    expect(attackPower(state.player.units[u.unitId]!)).toBe(3); // only the permanent −1 remains
  });
});

describe('Resurface', () => {
  it('returns the dying crew’s card from the Depths to the discard pile', () => {
    const ghost = crew('ghost', 2, 1, {
      keywords: ['resurface'],
      triggers: { on_death: [{ action: 'return_from_depths', target: 'self' }] },
    });
    const state = makeBattle({ playerDeck: [ghost] });
    startBattle(state);
    const id = playCrew(state, 'player', handCardId(state.player, 'ghost'), { row: 0, col: 0 });

    dealDamageToUnit(state, state.player, state.player.units[id]!, 5); // lethal

    expect(state.player.depths).toHaveLength(0); // pulled back out
    expect(state.player.discard.some((ci) => ci.card.id === 'ghost')).toBe(true); // recirculated
  });
});

describe('Plunder', () => {
  it('rewards the controller when its attack kills an enemy crewmate', () => {
    const reaver = crew('reaver', 3, 3, {
      cost: 1,
      keywords: ['to_arms', 'plunder'],
      triggers: { on_kill: [{ action: 'gain_morale', target: 'self', value: 1, when: 'next_turn' }] },
    });
    const state = makeBattle({ playerDeck: [reaver] });
    startBattle(state);
    const id = playCrew(state, 'player', handCardId(state.player, 'reaver'), { row: 0, col: 0 });
    const victim = deploy(state.enemy, crew('chum', 1, 1), 0, 0);

    attack(state, 'player', id, { kind: 'unit', unitId: victim.unitId });

    expect(state.enemy.units[victim.unitId]).toBeUndefined();
    expect(state.player.pendingMorale).toBe(1);
  });

  it('does not trigger on ship damage', () => {
    const reaver = crew('reaver', 3, 3, {
      cost: 1,
      keywords: ['to_arms', 'plunder'],
      triggers: { on_kill: [{ action: 'gain_morale', target: 'self', value: 1, when: 'next_turn' }] },
    });
    const state = makeBattle({ playerDeck: [reaver] });
    startBattle(state);
    const id = playCrew(state, 'player', handCardId(state.player, 'reaver'), { row: 0, col: 0 });

    attack(state, 'player', id, { kind: 'ship' }); // enemy has no crew
    expect(state.player.pendingMorale).toBe(0);
  });
});

describe('triggers & effects', () => {
  it('on_play fires a battlecry', () => {
    const zealot = crew('zealot', 2, 2, {
      cost: 1,
      triggers: { on_play: [{ action: 'buff', target: 'self', attack: 1, health: 1 }] },
    });
    const state = makeBattle({ playerDeck: [zealot] });
    startBattle(state);
    const id = playCrew(state, 'player', handCardId(state.player, 'zealot'), { row: 0, col: 0 });
    expect(state.player.units[id]?.attack).toBe(3);
    expect(state.player.units[id]?.health).toBe(3);
  });

  it('on_attack curses the struck target', () => {
    const gunner = crew('drowned', 2, 3, {
      cost: 1,
      keywords: ['to_arms'],
      triggers: { on_attack: [{ action: 'apply_status', target: 'chosen', status: 'curse', value: 1, duration: 2 }] },
    });
    const state = makeBattle({ playerDeck: [gunner] });
    startBattle(state);
    const id = playCrew(state, 'player', handCardId(state.player, 'drowned'), { row: 0, col: 0 });
    const foe = deploy(state.enemy, crew('sailor', 1, 5), 0, 0);

    attack(state, 'player', id, { kind: 'unit', unitId: foe.unitId });

    const foeUnit = state.enemy.units[foe.unitId]!;
    expect(foeUnit.health).toBe(3); // took the 2 damage
    expect(attackPower(foeUnit)).toBe(0); // 1 − 1 curse
  });
});

describe('Commands', () => {
  it('Rally grants On Guard and buffs the front row', () => {
    const rally = command(
      'rally_cmd',
      1,
      [
        { action: 'grant_keyword', target: 'ally_front_row', keyword: 'on_guard' },
        { action: 'buff', target: 'ally_front_row', attack: 1, health: 1 },
      ],
      'none',
      ['rally'],
    );
    const state = makeBattle({ playerDeck: [rally] });
    startBattle(state);
    const ally = deploy(state.player, crew('marine', 2, 3), 0, 0);

    playCommand(state, 'player', handCardId(state.player, 'rally_cmd'));

    const a = state.player.units[ally.unitId]!;
    expect(a.onGuard).toBe(true);
    expect(a.attack).toBe(3);
    expect(a.health).toBe(4);
  });

  it('a targeted command damages the chosen enemy', () => {
    const bolt = command('bolt', 1, [{ action: 'damage', target: 'chosen', value: 3 }], 'enemy_front_choose');
    const state = makeBattle({ playerDeck: [bolt] });
    startBattle(state);
    const foe = deploy(state.enemy, crew('mook', 1, 5), 0, 0);

    const targets = legalCommandTargets(state, 'player', handCardId(state.player, 'bolt'));
    expect(targets).toHaveLength(1);
    playCommand(state, 'player', handCardId(state.player, 'bolt'), targets[0]);

    expect(state.enemy.units[foe.unitId]?.health).toBe(2); // 5 − 3
  });
});

describe('Activated abilities', () => {
  it('heals a chosen ally (and is usable the turn the crew is played)', () => {
    const medic = crew('medic', 1, 4, {
      cost: 1,
      activatedAction: { name: 'Patch Up', targeting: 'ally_any', effects: [{ action: 'heal', target: 'chosen', value: 3 }] },
    });
    const state = makeBattle({ playerDeck: [medic] });
    startBattle(state);
    const id = playCrew(state, 'player', handCardId(state.player, 'medic'), { row: 0, col: 0 });
    const wounded = deploy(state.player, crew('hurt', 1, 5), 0, 1, { health: 2 });

    activateUnit(state, 'player', id, { kind: 'unit', unit: state.player.units[wounded.unitId]!, side: 'player' });

    expect(state.player.units[wounded.unitId]?.health).toBe(5); // 2 + 3, capped at max
  });
});
