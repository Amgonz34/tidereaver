/**
 * Enemy AI — drives the enemy through the SAME public battle functions the player uses (symmetry, no
 * special powers). It is *stepped*: each `enemyStep` performs exactly ONE action (play a command,
 * deploy, or attack) and returns whether it acted; the UI calls it on a timer so the turn animates one
 * beat at a time, and tests loop it synchronously.
 *
 * How cleverly it plays is set by `state.enemy.aiProfile` (config/ai.ts) — a TUNABLE difficulty knob,
 * tiered from BRUTE fodder (naive, no commands, makes mistakes) to APEX bosses (lethal-aware, optimal).
 * If no profile is present it falls back to GRUNT, i.e. the behaviour before profiles existed.
 *
 * Per-turn priority: damage command → debuff command → deploy crew → buff command → attack.
 */
import {
  attack,
  attackPower,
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
  type CrewUnit,
  type EffectTarget,
} from '@/core/combat';
import { DEFAULT_AI_PROFILE, type AiProfile } from '@/config/ai';
import type { CommandCard } from '@/schema';

function profileOf(state: BattleState): AiProfile {
  return state.enemy.aiProfile ?? DEFAULT_AI_PROFILE;
}

/** Mistake model: with `mistakeChance` (rng-driven) pick a random legal option instead of the best. */
function maybeRandom<T>(state: BattleState, p: AiProfile, best: T, pool: readonly T[]): T {
  if (p.mistakeChance > 0 && pool.length > 1 && state.rng.next() < p.mistakeChance) return state.rng.pick([...pool]);
  return best;
}

export function enemyStep(state: BattleState): boolean {
  if (state.phase !== 'active' || state.active !== 'enemy') return false;
  const p = profileOf(state);
  return (
    (p.useDamageCommands && playDamageCommand(state, p)) ||
    (p.useDebuffCommands && playDebuffCommand(state, p)) ||
    deployCrew(state, p) ||
    (p.useBuffCommands && playBuffCommand(state, p)) ||
    attackWithCrew(state, p)
  );
}

// --- command classification --------------------------------------------------

function commandDamage(card: CommandCard): number {
  return card.effects.filter((e) => e.action === 'damage').reduce((sum, e) => sum + (e.value ?? 0), 0);
}
function isBuffCommand(card: CommandCard): boolean {
  return card.effects.some((e) => e.action === 'buff' || e.action === 'grant_keyword');
}
function isDebuffCommand(card: CommandCard): boolean {
  return card.effects.some((e) => e.action === 'apply_status' && String(e.target).startsWith('enemy'));
}

const units = (targets: EffectTarget[]) => targets.filter((t): t is Extract<EffectTarget, { kind: 'unit' }> => t.kind === 'unit');

// --- damage commands ---------------------------------------------------------

/** Choose a single-target damage-command target per the profile's command targeting. */
function pickDamageTarget(state: BattleState, p: AiProfile, targets: EffectTarget[], dmg: number): EffectTarget | undefined {
  const us = units(targets);
  const ship = targets.find((t) => t.kind === 'ship');

  // Lethal: a clever AI burns the hull for the kill even through the wall (commands have Dead-Shot reach).
  if (p.recognizeLethal && ship && dmg >= state.player.shipHP) return ship;

  if (p.commandTargeting === 'naive') {
    if (p.mistakeChance > 0) return maybeRandom(state, p, us[0] ?? ship, targets);
    return us[0] ?? ship; // just hit the first thing
  }
  // smart: secure a kill first.
  const killable = us.filter((t) => t.unit.health <= dmg);
  if (killable.length > 0) return maybeRandom(state, p, killable.reduce((b, t) => (t.unit.attack > b.unit.attack ? t : b)), killable);
  // No kill: aggressive AIs burn the hull DIRECTLY (commands have Dead-Shot reach) instead of chipping
  // a crew — the one reliable way to threaten the player. Cautious AIs only burn when the wall is thin.
  if (ship && (us.length <= 1 || p.aggression >= 0.55)) return ship;
  if (us.length > 0) return maybeRandom(state, p, us.reduce((b, t) => (t.unit.attack > b.unit.attack ? t : b)), us);
  return ship;
}

function playDamageCommand(state: BattleState, p: AiProfile): boolean {
  const cmds = playableCommands(state, 'enemy')
    .filter((ci) => ci.card.type === 'command' && commandDamage(ci.card) > 0)
    .sort((a, b) => commandDamage(b.card as CommandCard) - commandDamage(a.card as CommandCard));
  for (const ci of cmds) {
    const dmg = commandDamage(ci.card as CommandCard);
    const targets = legalCommandTargets(state, 'enemy', ci.instanceId);
    if (targets.length === 0) {
      if (livingUnits(state.player).length === 0) continue; // auto AoE with nothing to hit
      playCommand(state, 'enemy', ci.instanceId);
      return true;
    }
    const chosen = pickDamageTarget(state, p, targets, dmg);
    if (!chosen) continue;
    // Hold burst: a careful AI won't waste a damage command on a non-killing chip (save it for a kill).
    if (p.holdForLethal && chosen.kind === 'unit' && chosen.unit.health > dmg && !p.recognizeLethal) continue;
    playCommand(state, 'enemy', ci.instanceId, chosen);
    return true;
  }
  return false;
}

// --- debuff / buff commands --------------------------------------------------

function playDebuffCommand(state: BattleState, p: AiProfile): boolean {
  if (livingUnits(state.player).length === 0) return false;
  const cmds = playableCommands(state, 'enemy').filter((ci) => ci.card.type === 'command' && isDebuffCommand(ci.card));
  for (const ci of cmds) {
    const targets = legalCommandTargets(state, 'enemy', ci.instanceId);
    if (targets.length === 0) {
      playCommand(state, 'enemy', ci.instanceId); // enemy_all
      return true;
    }
    const us = units(targets);
    if (us.length > 0) {
      const best = us.reduce((b, t) => (t.unit.attack > b.unit.attack ? t : b));
      playCommand(state, 'enemy', ci.instanceId, maybeRandom(state, p, best, us));
      return true;
    }
  }
  return false;
}

function playBuffCommand(state: BattleState, p: AiProfile): boolean {
  if (livingUnits(state.enemy).length === 0) return false;
  const cmds = playableCommands(state, 'enemy').filter((ci) => ci.card.type === 'command' && isBuffCommand(ci.card));
  for (const ci of cmds) {
    const targets = legalCommandTargets(state, 'enemy', ci.instanceId);
    if (targets.length === 0) {
      playCommand(state, 'enemy', ci.instanceId);
      return true;
    }
    const own = units(targets);
    if (own.length > 0) {
      const best = own.reduce((b, t) => (t.unit.attack > b.unit.attack ? t : b));
      playCommand(state, 'enemy', ci.instanceId, maybeRandom(state, p, best, own));
      return true;
    }
  }
  return false;
}

// --- crew --------------------------------------------------------------------

function deployCrew(state: BattleState, p: AiProfile): boolean {
  const me = state.enemy;
  const slots = emptySlots(me).sort((a, b) => a.row - b.row || a.col - b.col);
  const slot = slots[0];
  if (!slot) return false;
  const playable = [...playableCrew(state, 'enemy')];
  if (playable.length === 0) return false;
  // cheapest body vs. the highest-value body affordable.
  const score = (ci: (typeof playable)[number]) =>
    p.deploy === 'value' && ci.card.type === 'crewmate'
      ? ci.card.attack + ci.card.health + ci.card.keywords.length
      : -ci.card.cost; // 'cheapest' = highest -cost
  const best = playable.reduce((b, ci) => (score(ci) > score(b) ? ci : b));
  const pick = maybeRandom(state, p, best, playable);
  playCrew(state, 'enemy', pick.instanceId, slot);
  return true;
}

function attackWithCrew(state: BattleState, p: AiProfile): boolean {
  for (const unit of livingUnits(state.enemy)) {
    const targets = legalAttackTargets(state, 'enemy', unit.unitId);
    if (targets.length === 0) continue;
    const choice = chooseAttack(state, p, unit, targets);
    if (!choice) continue; // this unit holds the wall this turn (no worthwhile, survivable attack)
    attack(state, 'enemy', unit.unitId, choice);
    return true;
  }
  return false;
}

/**
 * What an enemy unit should hit, or `undefined` = HOLD. The old AI swung every unit every turn into the
 * lowest-hp crew — so it threw its whole wall forward, died to retaliation, and exposed its own ship for
 * the player to burst. Now (for non-fodder profiles) it plays like the player bot: secure a kill, smash
 * an exposed ship, strip a free guard, else only chip if it SURVIVES the retaliation — otherwise keep
 * the body home as a wall protecting its hull. BRUTE fodder still swings blindly (that's its charm).
 */
function chooseAttack(
  state: BattleState,
  p: AiProfile,
  attacker: CrewUnit,
  targets: AttackTarget[],
): AttackTarget | undefined {
  const unitTargets = targets.filter((t): t is { kind: 'unit'; unitId: string } => t.kind === 'unit');
  const ship = targets.find((t) => t.kind === 'ship');
  if (unitTargets.length === 0) return targets[0]!; // only the ship is reachable
  const unit = (t: { unitId: string }) => state.player.units[t.unitId];
  const hp = (t: { unitId: string }) => unit(t)?.health ?? Infinity;
  const retaliation = (t: { unitId: string }) => { const u = unit(t); return u ? attackPower(u) : 0; };
  const lowest = (ts: typeof unitTargets) => ts.reduce((b, t) => (hp(t) < hp(b) ? t : b));

  // Fodder (BRUTE): just swing front-most, no self-preservation.
  if (p.attackTargeting === 'naive') return maybeRandom(state, p, unitTargets[0]!, targets);

  const power = attackPower(attacker);
  // 1) Secure a kill — lowest-hp killable (overkill spills to the hull).
  const killable = unitTargets.filter((t) => hp(t) <= power && !unit(t)?.onGuard);
  if (killable.length > 0) return maybeRandom(state, p, lowest(killable), killable);
  // 2) Ship exposed → smash it.
  if (ship) return ship;
  // 3) Strip a free guard (post-On-Guard-fix a negated hit deals no damage AND no retaliation).
  const guarded = unitTargets.filter((t) => unit(t)?.onGuard);
  if (guarded.length > 0) return guarded[0]!;
  // 4) No kill, ship walled: chip only if the attacker SURVIVES the retaliation; else hold the wall.
  const weakest = lowest(unitTargets);
  return attacker.health > retaliation(weakest) ? maybeRandom(state, p, weakest, targets) : undefined;
}
