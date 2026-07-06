/**
 * Headless "good-enough" auto-player — drives the PLAYER side through the same public battle
 * functions a human clicks (no special powers), so a battle can be simulated end-to-end without the
 * UI. Used by the balance harness (tests/balance.test.ts) and handy for engine soak tests.
 *
 * Policy (deliberately a touch conservative, so win-rate reads are a LOWER bound on a skilled human):
 *  1. Play phase — spend Morale: useful commands first (removal/curse on the best mark, buffs/grants
 *     only with crew on board, repair only when the hull is hurt), then deploy the beefiest
 *     affordable crew into the front-most empty slot.
 *  2. Ability phase — any idle crew with a heal ability tops up the most-wounded ally.
 *  3. Attack phase — secure kills (max overkill-spillover to the hull), smash an exposed ship, and
 *     only chip into a wall when the attacker survives the retaliation. Never throw crew away.
 */
import {
  activatableRelics,
  activateRelic,
  activateUnit,
  attack,
  attackPower,
  canActivate,
  emptySlots,
  endTurn,
  legalActivateTargets,
  legalAttackTargets,
  legalCommandTargets,
  livingUnits,
  playCommand,
  playCrew,
  playableCommands,
  playableCrew,
  type AttackTarget,
  type BattleState,
  type CrewUnit,
  type EffectTarget,
} from '@/core/combat';
import type { Card, CommandCard } from '@/schema';

const ACTION_CAP = 80; // safety net against any pathological loop within one turn

function isPlayerActive(s: BattleState): boolean {
  return s.phase === 'active' && s.active === 'player';
}

function tryRun(fn: () => void): boolean {
  try {
    fn();
    return true;
  } catch {
    return false;
  }
}

/** Crew draft/deploy value: raw stat mass plus a nudge for keywords. */
function crewValue(card: Card): number {
  if (card.type !== 'crewmate') return 5;
  return card.attack + card.health + card.keywords.length;
}

/** Does a 'none'-targeted command actually do something useful right now? */
function commandIsUseful(s: BattleState, card: CommandCard): boolean {
  const haveCrew = livingUnits(s.player).length > 0;
  const enemyHasCrew = livingUnits(s.enemy).length > 0;
  let buffsAllies = false;
  let repairs = false;
  let aoeEnemy = false;
  for (const e of card.effects) {
    if (e.action === 'repair_ship') repairs = true;
    if ((e.action === 'buff' || e.action === 'grant_keyword') && String(e.target).startsWith('ally')) buffsAllies = true;
    if ((e.action === 'damage' || e.action === 'apply_status') && (e.target === 'enemy_all' || e.target === 'enemy_front_all')) aoeEnemy = true;
  }
  if (repairs && s.player.shipHP >= s.player.shipMaxHP - 4) return false; // don't waste an overheal
  if (buffsAllies && !haveCrew) return false; // nothing to buff yet
  if (aoeEnemy && !enemyHasCrew) return false; // an enemy-AOE with no enemy crew to hit
  return true;
}

/**
 * Pick a target for a damage command. With target-anything reach the ship is usually offered too, so:
 * hit the lowest-health NON-guarded crew (real damage / secure a kill); if every crew is On Guard
 * (the hit would just be negated) burn the ship directly instead; else strip a guard as a last resort.
 */
function pickCommandTarget(targets: EffectTarget[]): EffectTarget | undefined {
  const units = targets.filter((t): t is Extract<EffectTarget, { kind: 'unit' }> => t.kind === 'unit');
  const ship = targets.find((t) => t.kind === 'ship');
  const hittable = units.filter((t) => !t.unit.onGuard);
  if (hittable.length > 0) return hittable.reduce((best, t) => (t.unit.health < best.unit.health ? t : best));
  if (ship) return ship; // all crew guarded (or none) → punch the hull through the wall
  return units[0]; // only guarded crew available — pop a guard
}

/**
 * Play priority for a command this turn. Default to spending the most Morale first, but float an AOE
 * damage command to the top when it would hit several enemies (its value scales with the crowd) — a
 * competent pilot clears a wide board with the board-clear before chipping with single-target removal.
 */
function commandPlayValue(s: BattleState, card: CommandCard): number {
  let score = card.cost;
  for (const e of card.effects) {
    if (e.action !== 'damage') continue;
    const dmg = e.value ?? 0;
    const isAoe = e.target === 'enemy_all' || e.target === 'enemy_front_all';
    if (isAoe) {
      // Value a board-clear by the KILLS it secures, not raw hits — so a weak AOE that only tickles
      // a beefy board stays low priority (don't burn it before single-target removal lands a kill).
      const kills = livingUnits(s.enemy).filter((u) => u.health <= dmg).length;
      score += dmg * Math.max(1, kills);
    } else {
      score += dmg;
    }
  }
  return score;
}

function tryPlayCommand(s: BattleState): boolean {
  const cmds = [...playableCommands(s, 'player')].sort(
    (a, b) => commandPlayValue(s, b.card as CommandCard) - commandPlayValue(s, a.card as CommandCard),
  );
  for (const inst of cmds) {
    const card = inst.card as CommandCard;
    if (card.targeting === 'none') {
      if (!commandIsUseful(s, card)) continue;
      if (tryRun(() => playCommand(s, 'player', inst.instanceId))) return true;
    } else {
      const targets = legalCommandTargets(s, 'player', inst.instanceId);
      if (targets.length === 0) continue;
      const chosen = pickCommandTarget(targets);
      if (chosen && tryRun(() => playCommand(s, 'player', inst.instanceId, chosen))) return true;
    }
  }
  return false;
}

function tryDeploy(s: BattleState): boolean {
  const playable = [...playableCrew(s, 'player')].sort((a, b) => crewValue(b.card) - crewValue(a.card));
  const slots = [...emptySlots(s.player)].sort((a, b) => a.row - b.row || a.col - b.col);
  const pick = playable[0];
  const slot = slots[0];
  if (!pick || !slot) return false;
  return tryRun(() => playCrew(s, 'player', pick.instanceId, slot));
}

function tryHealAbility(s: BattleState): boolean {
  for (const u of livingUnits(s.player)) {
    if (!canActivate(s, 'player', u.unitId)) continue;
    const targets = legalActivateTargets(s, 'player', u.unitId).filter(
      (t): t is Extract<EffectTarget, { kind: 'unit' }> => t.kind === 'unit',
    );
    const wounded = targets.filter((t) => t.unit.health < t.unit.maxHealth);
    if (wounded.length === 0) continue;
    const target = wounded.reduce((best, t) => (t.unit.health < best.unit.health ? t : best));
    if (tryRun(() => activateUnit(s, 'player', u.unitId, target))) return true;
  }
  return false;
}

function enemyHealth(s: BattleState, t: AttackTarget): number {
  return t.kind === 'unit' ? s.enemy.units[t.unitId]?.health ?? Infinity : Infinity;
}

/** Choose what an attacker should hit; `undefined` = hold (no worthwhile, survivable target). */
function chooseAttack(s: BattleState, attacker: CrewUnit, targets: AttackTarget[]): AttackTarget | undefined {
  const power = attackPower(attacker);
  const unitTargets = targets.filter((t): t is Extract<AttackTarget, { kind: 'unit' }> => t.kind === 'unit');
  const ship = targets.find((t) => t.kind === 'ship');

  // 1) Secure a kill — among killable units, hit the LOWEST health to maximise spillover to the hull.
  const killable = unitTargets.filter((t) => enemyHealth(s, t) <= power);
  if (killable.length > 0) {
    return killable.reduce((best, t) => (enemyHealth(s, t) < enemyHealth(s, best) ? t : best));
  }
  // 2) Ship exposed → smash it.
  if (ship) return ship;
  // 3) Otherwise only chip a wall unit if we'd survive its retaliation; else hold.
  if (unitTargets.length > 0) {
    const weakest = unitTargets.reduce((best, t) => (enemyHealth(s, t) < enemyHealth(s, best) ? t : best));
    const retaliation = s.enemy.units[weakest.unitId]?.attack ?? 0;
    if (attacker.health > retaliation) return weakest;
  }
  return undefined;
}

function tryAttack(s: BattleState): boolean {
  for (const u of livingUnits(s.player)) {
    const targets = legalAttackTargets(s, 'player', u.unitId);
    if (targets.length === 0) continue;
    const choice = chooseAttack(s, u, targets);
    if (!choice) continue;
    if (tryRun(() => attack(s, 'player', u.unitId, choice))) return true;
  }
  return false;
}

function readyAttackPower(s: BattleState): number {
  return livingUnits(s.player).reduce((sum, u) => sum + (u.onGuard ? 0 : attackPower(u)), 0);
}

/** Use activated relics that help BEFORE committing attacks (recycle / burn / set up lethal). */
function preAttackRelics(s: BattleState): void {
  const have = (id: string) => activatableRelics(s, 'player').includes(id);
  if (have('weighted_dice')) activateRelic(s, 'player', 'weighted_dice'); // rig a strong card into next draw
  if (have('lockers_key')) activateRelic(s, 'player', 'lockers_key'); // recycle a dead crew into the cycle
  if (have('cursed_powder_horn') && s.player.relicState.killsThisBattle >= 3) activateRelic(s, 'player', 'cursed_powder_horn');
  if (have('bilge_pump') && s.player.shipHP < 0.6 * s.player.shipMaxHP) activateRelic(s, 'player', 'bilge_pump');
  // Life Boat: if a wounded crew is about to be lost, pull it back to hand to replay later.
  const wounded = livingUnits(s.player).some((u) => u.health <= 1 && u.maxHealth >= 3);
  if (have('life_boat') && wounded) activateRelic(s, 'player', 'life_boat');
  // Boarding Plank: if we could kill the exposed-by-Dead-Shot ship this turn, pierce the wall now.
  if (have('boarding_plank') && livingUnits(s.enemy).length > 0 && readyAttackPower(s) >= s.enemy.shipHP) {
    activateRelic(s, 'player', 'boarding_plank');
  }
}

/** Use defensive activated relics AFTER attacking (guard the crew that stayed home). */
function postAttackRelics(s: BattleState): void {
  const have = (id: string) => activatableRelics(s, 'player').includes(id);
  if (have('drumbeat_of_war') && livingUnits(s.player).length > 0) activateRelic(s, 'player', 'drumbeat_of_war');
  if (have('bilge_pump') && s.player.shipHP < 0.5 * s.player.shipMaxHP) activateRelic(s, 'player', 'bilge_pump');
  if (have('cursed_powder_horn') && s.player.relicState.killsThisBattle > 0) activateRelic(s, 'player', 'cursed_powder_horn');
}

/** Play out one full player turn (plays, abilities, relics, attacks) and end it. */
export function playerTurn(s: BattleState): void {
  let guard = 0;
  while (isPlayerActive(s) && guard++ < ACTION_CAP) {
    if (tryPlayCommand(s)) continue;
    if (tryDeploy(s)) continue;
    break;
  }
  guard = 0;
  while (isPlayerActive(s) && guard++ < ACTION_CAP) {
    if (!tryHealAbility(s)) break;
  }
  preAttackRelics(s);
  guard = 0;
  while (isPlayerActive(s) && guard++ < ACTION_CAP) {
    if (!tryAttack(s)) break;
  }
  postAttackRelics(s);
  if (isPlayerActive(s)) endTurn(s, 'player');
}
