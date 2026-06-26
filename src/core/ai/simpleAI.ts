/**
 * Simple, deterministic enemy AI for the playable slice. It drives the enemy through the SAME
 * public battle functions the player uses (symmetry) — it has no special powers.
 *
 * Designed to be *stepped*: each `enemyStep` performs exactly ONE action (play a command, deploy, or
 * attack) and returns whether it acted. The UI calls it on a timer so the turn animates one beat at
 * a time; when it returns `false`, the caller ends the enemy turn. (Tests loop it synchronously.)
 *
 * Strategy each turn, in priority order:
 *   1. Play a DAMAGE command — these always target anybody (Dead-Shot-like reach): finish off a
 *      dangerous player crew if it can, otherwise burn the player ship directly.
 *   2. Deploy the cheapest playable crew into the front-most empty slot.
 *   3. Play a BUFF command if it has crew on board to pump.
 *   4. Attack with the first able unit (prefer the lowest-health reachable crew, else the ship).
 */
import {
  attack,
  emptySlots,
  legalAttackTargets,
  legalCommandTargets,
  livingUnits,
  playCommand,
  playCrew,
  playableCommands,
  playableCrew,
  type AttackTarget,
  type BattleState,
  type EffectTarget,
} from '@/core/combat';
import type { CommandCard } from '@/schema';

export function enemyStep(state: BattleState): boolean {
  if (state.phase !== 'active' || state.active !== 'enemy') return false;
  return playDamageCommand(state) || deployCrew(state) || playBuffCommand(state) || attackWithCrew(state);
}

// --- command helpers ---------------------------------------------------------

/** Total flat damage a command deals (sum of its `damage` effects). */
function commandDamage(card: CommandCard): number {
  return card.effects.filter((e) => e.action === 'damage').reduce((sum, e) => sum + (e.value ?? 0), 0);
}

function isBuffCommand(card: CommandCard): boolean {
  return card.effects.some((e) => e.action === 'buff' || e.action === 'grant_keyword');
}

/**
 * Pick the best target for an enemy damage command. These CAN always hit anybody (the ship included),
 * but the AI uses that reach sensibly: secure a kill on a dangerous crew first; only burn the ship
 * when the player's wall is already thin (so the wall still matters); otherwise chip the top threat.
 */
function pickDamageTarget(targets: EffectTarget[], dmg: number): EffectTarget | undefined {
  const units = targets.filter((t): t is Extract<EffectTarget, { kind: 'unit' }> => t.kind === 'unit');
  const killable = units.filter((t) => t.unit.health <= dmg);
  if (killable.length > 0) return killable.reduce((b, t) => (t.unit.attack > b.unit.attack ? t : b));
  const ship = targets.find((t) => t.kind === 'ship');
  if (ship && units.length <= 1) return ship; // wall is down/thin → burn the hull
  if (units.length > 0) return units.reduce((b, t) => (t.unit.attack > b.unit.attack ? t : b));
  return ship; // nothing but the ship is on the board
}

function playDamageCommand(state: BattleState): boolean {
  const cmds = playableCommands(state, 'enemy')
    .filter((ci) => ci.card.type === 'command' && commandDamage(ci.card) > 0)
    .sort((a, b) => commandDamage(b.card as CommandCard) - commandDamage(a.card as CommandCard));
  for (const ci of cmds) {
    const targets = legalCommandTargets(state, 'enemy', ci.instanceId);
    if (targets.length === 0) {
      playCommand(state, 'enemy', ci.instanceId); // auto-target (e.g. the player's whole front row)
      return true;
    }
    const chosen = pickDamageTarget(targets, commandDamage(ci.card as CommandCard));
    if (chosen) {
      playCommand(state, 'enemy', ci.instanceId, chosen);
      return true;
    }
  }
  return false;
}

function playBuffCommand(state: BattleState): boolean {
  if (livingUnits(state.enemy).length === 0) return false; // nothing to buff yet
  const cmds = playableCommands(state, 'enemy').filter((ci) => ci.card.type === 'command' && isBuffCommand(ci.card));
  for (const ci of cmds) {
    const targets = legalCommandTargets(state, 'enemy', ci.instanceId);
    if (targets.length === 0) {
      playCommand(state, 'enemy', ci.instanceId); // ally_all / ally_front_row — no pick needed
      return true;
    }
    const own = targets.filter((t): t is Extract<EffectTarget, { kind: 'unit' }> => t.kind === 'unit');
    if (own.length > 0) {
      const best = own.reduce((b, t) => (t.unit.attack > b.unit.attack ? t : b));
      playCommand(state, 'enemy', ci.instanceId, best);
      return true;
    }
  }
  return false;
}

// --- crew helpers ------------------------------------------------------------

function deployCrew(state: BattleState): boolean {
  const me = state.enemy;
  const playable = [...playableCrew(state, 'enemy')].sort((a, b) => a.card.cost - b.card.cost);
  const slots = emptySlots(me).sort((a, b) => a.row - b.row || a.col - b.col);
  const toPlay = playable[0];
  const slot = slots[0];
  if (toPlay && slot) {
    playCrew(state, 'enemy', toPlay.instanceId, slot);
    return true;
  }
  return false;
}

function attackWithCrew(state: BattleState): boolean {
  for (const unit of livingUnits(state.enemy)) {
    const targets = legalAttackTargets(state, 'enemy', unit.unitId);
    if (targets.length === 0) continue;
    attack(state, 'enemy', unit.unitId, chooseTarget(state, targets));
    return true;
  }
  return false;
}

function chooseTarget(state: BattleState, targets: AttackTarget[]): AttackTarget {
  const unitTargets = targets.filter((t): t is { kind: 'unit'; unitId: string } => t.kind === 'unit');
  if (unitTargets.length === 0) return targets[0] as AttackTarget; // only the ship is reachable

  // Prefer the lowest-health player crew (secure kills / clear the wall).
  let best = unitTargets[0]!;
  let bestHp = state.player.units[best.unitId]?.health ?? Infinity;
  for (const t of unitTargets) {
    const hp = state.player.units[t.unitId]?.health ?? Infinity;
    if (hp < bestHp) {
      best = t;
      bestHp = hp;
    }
  }
  return best;
}
