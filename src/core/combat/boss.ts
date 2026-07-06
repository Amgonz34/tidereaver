/**
 * Scripted boss mechanics (§14): Act 1's Sea Admiral Thorn and Act 2's Kraken.
 *
 * Dependency-clean (imports state/board/spawn) so `battle.ts` can call these without a cycle. A side
 * only runs a mechanic if it carries `bossState` (set from the encounter).
 *
 * Thorn — opens with a full crew wall; every 3rd turn his whole crew gains On Guard (the shield),
 *   going passive that turn (a recurring stall).
 * Kraken — its BODY is the ship and its TENTACLES are the crew. It opens with a full set of tentacles
 *   and REGROWS one into an empty slot every couple of turns. PLUS, when its body drops past 50% then
 *   25% HP, it RE-SUMMONS a full set of tentacles at once (a wrath phase) — so out-damage it or harpoon
 *   the body with Dead Shot commands. (Tentacle tokens come from the injected card resolver.)
 */
import { emit, type BattleState, type SideState } from './state';
import { emptySlots, livingUnits, placeUnit } from './board';
import { makeUnit, spawnToken } from './spawn';

const SHIELD_EVERY_TURNS = 3;
const KRAKEN_REGROW_EVERY = 3;
const KRAKEN_TENTACLE_ID = 'enemy_kraken_tentacle';
/** Body-HP fractions that each trigger a full tentacle re-summon (highest first). */
const KRAKEN_PHASE_THRESHOLDS = [0.5, 0.25];

/**
 * Pre-deploy crew onto an enemy's board at battle start, so NO fight opens against an empty wall.
 * Bosses field a FULL board (their whole formation stands watch); regular enemies field a PARTIAL one
 * (about half the grid, min 1) — present from turn 1 but with room to reinforce. Crew pulled here come
 * off the draw pile and start un-summoning-sick (they've been standing watch, so they can act at once).
 */
export function deployEnemyStartingBoard(state: BattleState, side: SideState): void {
  const slots = emptySlots(side);
  // Bosses AND no-ship monster formations field their FULL set of creatures at once (the creatures ARE
  // the enemy); ordinary ships open with just a 1-crew vanguard.
  const target = side.bossState || side.noShip ? slots.length : 1;
  let placed = 0;
  for (const slot of slots) {
    if (placed >= target) break;
    const idx = side.draw.findIndex((ci) => ci.card.type === 'crewmate');
    if (idx < 0) break; // out of crew to field
    const inst = side.draw.splice(idx, 1)[0]!;
    const unit = makeUnit(state, side.side, inst);
    unit.summonedThisTurn = false; // they've been standing watch — not summoning-sick
    placeUnit(side, unit, slot.row, slot.col);
    emit(state, { type: 'crew_deployed', side: side.side, unitId: unit.unitId, cardId: unit.cardId, row: slot.row, col: slot.col });
    placed += 1;
  }
}

/** At the start of the boss side's turn, run its signature mechanic. */
export function applyBossTurnStart(state: BattleState, side: SideState): void {
  const kind = side.bossState?.kind;
  if (kind === 'thorn') thornLockdown(state, side);
  else if (kind === 'kraken') krakenRegrow(state, side);
  else if (kind === 'wraith') wraithPhase(state, side);
}

/**
 * The Wraith (Flying Dutchman): its ghost hull PHASES. It starts intangible (untouchable) and flips at
 * the start of each of its turns — solid (hull exposed) ↔ intangible (only its spectral crew can be
 * hit, see `hullTargetable`). So the player banks burst for the solid windows. Its crew still wall the
 * hull normally, so reaching it needs BOTH a solid phase AND a breached wall (or a Dead-Shot command).
 */
function wraithPhase(state: BattleState, side: SideState): void {
  const boss = side.bossState;
  if (!boss) return;
  boss.wraithSolid = !boss.wraithSolid;
  emit(state, { type: 'boss_phase', side: side.side, solid: boss.wraithSolid });
}

/** Thorn: every 3rd turn, his whole crew gains On Guard. */
function thornLockdown(state: BattleState, side: SideState): void {
  if (side.turnsTaken <= 0 || side.turnsTaken % SHIELD_EVERY_TURNS !== 0) return;
  let any = false;
  for (const unit of livingUnits(side)) {
    if (!unit.keywords.includes('on_guard')) unit.keywords.push('on_guard');
    unit.onGuard = true; // re-raise even if a previous shield was spent
    any = true;
  }
  if (any) emit(state, { type: 'boss_lockdown', side: side.side, which: side.turnsTaken / SHIELD_EVERY_TURNS });
}

/**
 * Kraken body just took damage: if it crossed a new HP threshold (50%, then 25%), RE-SUMMON a full set
 * of tentacles into every empty slot (its wrath phase). Each threshold fires once. Called from
 * `dealDamageToShip` so it reacts the instant the body is hurt, by any source.
 */
export function krakenOnBodyDamaged(state: BattleState, side: SideState): void {
  const boss = side.bossState;
  if (boss?.kind !== 'kraken') return;
  const frac = side.shipMaxHP > 0 ? side.shipHP / side.shipMaxHP : 0;
  const due = KRAKEN_PHASE_THRESHOLDS.filter((t) => frac <= t).length;
  if (due <= (boss.krakenPhasesDone ?? 0)) return; // no NEW threshold crossed
  boss.krakenPhasesDone = due;
  const card = state.cardResolver?.(KRAKEN_TENTACLE_ID);
  if (!card) return;
  let summoned = false;
  for (const slot of emptySlots(side)) {
    spawnToken(state, side, card, slot);
    summoned = true;
  }
  if (summoned) emit(state, { type: 'boss_lockdown', side: side.side, which: 0 }); // reuse event (which:0 = re-summon)
}

/** Kraken: regrow one tentacle into an empty slot every couple of turns, keeping the wall up. */
function krakenRegrow(state: BattleState, side: SideState): void {
  if (side.turnsTaken <= 1 || side.turnsTaken % KRAKEN_REGROW_EVERY !== 0) return;
  const slot = emptySlots(side)[0];
  if (!slot) return; // wall already full
  const card = state.cardResolver?.(KRAKEN_TENTACLE_ID);
  if (!card) return;
  spawnToken(state, side, card, slot);
  emit(state, { type: 'boss_lockdown', side: side.side, which: 0 }); // reuse boss event (which:0 = regrow)
}
