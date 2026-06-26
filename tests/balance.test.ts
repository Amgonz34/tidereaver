/**
 * BALANCE HARNESS (not a pass/fail unit test — a tunable report).
 *
 * Simulates complete Act 1 runs end-to-end through the REAL engine + run layer: auto-draft a deck,
 * walk the branching map toward Thorn, fight each encounter with the headless auto-player vs the
 * stock enemy AI, carry ship HP across nodes, repair at ports, resolve events/islands — then a run
 * is WON only by clearing the Reckoning and LOST the moment the hull hits 0 (permadeath).
 *
 * It prints per-captain run win-rates and per-tier battle stats so the numbers in constants.ts /
 * content can be tuned against real outcomes. The assertions are loose sanity guards only.
 *
 * Run just this file:  npx vitest run tests/balance.test.ts
 */
import { describe, it, expect } from 'vitest';
import { createRng } from '@/core/rng';
import { createBattle, endTurn, startBattle, type BattleState } from '@/core/combat';
import { enemyStep, playerTurn } from '@/core/ai';
import { CARD_UPGRADE_CAP } from '@/config/constants';
import { cardById } from '@/content';
import {
  addCard,
  addGold,
  addRelic,
  applyRunEffects,
  availableNext,
  createRun,
  DRAFT_PICKS,
  encounterForNode,
  goldReward,
  PRICES,
  repair,
  resolveDeck,
  rollCardChoices,
  rollCardRewards,
  rollEvent,
  rollIsland,
  rollSignatureRelics,
  type RunState,
} from '@/core/run';
import type { Boat, BossId, Card, CaptainId } from '@/schema';

const RUNS_PER_CAPTAIN = 200;
const CAPTAINS: CaptainId[] = ['blackbeard', 'burke', 'davy_jones'];
const BATTLE_TURN_CAP = 200; // declare a stall (no winner) past this many half-turns

type Tier = 'skirmish' | 'bounty' | 'reckoning';

interface BattleStat {
  winner: 'player' | 'enemy' | null;
  playerHP: number;
  turns: number;
}

// --- one battle, played to a conclusion ------------------------------------------------------

function enemyTurn(s: BattleState): void {
  let guard = 0;
  while (s.phase === 'active' && s.active === 'enemy' && guard++ < BATTLE_TURN_CAP) {
    if (!enemyStep(s)) {
      endTurn(s, 'enemy');
      return;
    }
  }
}

function simulateBattle(run: RunState, enc: { boat: Boat; deck: Card[]; boss?: BossId }): BattleStat {
  const s = createBattle({
    rng: createRng(run.rng.int(0, 0x7fffffff)),
    player: {
      boat: run.boat,
      deck: resolveDeck(run),
      shipHP: run.shipHP,
      shipMaxHP: run.shipMaxHP,
      relics: run.relics.map((r) => r.id),
    },
    enemy: { boat: enc.boat, deck: enc.deck, boss: enc.boss },
    cardResolver: (id) => { try { return cardById(id); } catch { return undefined; } },
  });
  startBattle(s);
  let guard = 0;
  while (s.phase === 'active' && guard++ < BATTLE_TURN_CAP) {
    if (s.active === 'player') playerTurn(s);
    else enemyTurn(s);
  }
  return { winner: s.winner, playerHP: s.player.shipHP, turns: s.player.turnsTaken };
}

// --- run-level policy ------------------------------------------------------------------------

/**
 * Draft/reward valuation. Offense-weighted and damage-aware so the bot builds a deck a real player
 * would: it values attack and removal commands, not just fat passive bodies. (A flat stat-sum made
 * the bot hoard Burke's inert On Guard walls and never draft his commands — his actual win engine.)
 */
function cardValue(c: Card): number {
  if (c.type === 'crewmate') return c.attack * 1.5 + c.health * 0.8 + c.keywords.length;
  let dmg = 0;
  let util = 0;
  for (const e of c.effects) {
    if (e.action === 'damage') dmg += (e.value ?? 0) * (String(e.target).includes('all') ? 1.4 : 1);
    else if (e.action === 'apply_status') util += 2;
    else if (e.action === 'buff' || e.action === 'grant_keyword') util += 2.5;
    else if (e.action === 'repair_ship') util += 1;
  }
  return 5 + dmg * 1.6 + util;
}

function autoDraft(run: RunState, captain: CaptainId): void {
  for (let i = 0; i < DRAFT_PICKS; i++) {
    const choices = rollCardChoices(run.rng, captain);
    const pick = [...choices].sort((a, b) => cardValue(b) - cardValue(a))[0];
    if (pick) addCard(run, pick.id);
  }
  const relics = rollSignatureRelics(run.rng, captain);
  if (relics[0]) addRelic(run, relics[0]);
}

function chooseNode(run: RunState, nexts: string[]): string {
  const typeOf = (id: string) => run.map.nodes[id]?.type;
  const byType = (t: string) => nexts.find((id) => typeOf(id) === t);
  const boss = byType('reckoning');
  if (boss) return boss;
  const hurt = run.shipHP < 0.6 * run.shipMaxHP;
  if (hurt) {
    const port = byType('port');
    if (port) return port;
  }
  for (const t of ['skirmish', 'event', 'island', 'port', 'bounty']) {
    const n = byType(t);
    if (n) return n;
  }
  return nexts[0]!;
}

function resolveEvent(run: RunState): void {
  const ev = rollEvent(run.rng);
  const safe = ev.choices.filter((c) => !c.effects.some((e) => e.kind === 'damage'));
  const pool = safe.length > 0 ? safe : ev.choices;
  const hurt = run.shipHP < 0.7 * run.shipMaxHP;
  const choice =
    (hurt ? pool.find((c) => c.effects.some((e) => e.kind === 'heal')) : undefined) ??
    pool.find((c) => c.effects.some((e) => e.kind === 'gold')) ??
    pool[0];
  if (choice) applyRunEffects(run, choice.effects);
}

function visitPort(run: RunState): void {
  const missing = run.shipMaxHP - run.shipHP;
  const afford = Math.floor(run.gold / PRICES.repairPerHP);
  const amount = Math.min(missing, afford);
  if (amount > 0) {
    run.gold -= amount * PRICES.repairPerHP;
    repair(run, amount);
  }
}

interface RunResult {
  won: boolean;
  battles: number;
  endHP: number;
  deathTier: Tier | null;
  battleStats: { tier: Tier; stat: BattleStat }[];
}

function simulateRun(captain: CaptainId, seed: number): RunResult {
  const run = createRun({ captain, seed, upgradeCap: CARD_UPGRADE_CAP });
  autoDraft(run, captain);

  const battleStats: { tier: Tier; stat: BattleStat }[] = [];
  const fight = (tier: Tier): BattleStat | 'lost' => {
    const enc = encounterForNode(run.rng, tier);
    const stat = simulateBattle(run, enc);
    battleStats.push({ tier, stat });
    run.shipHP = stat.playerHP;
    if (stat.winner !== 'player' || run.shipHP <= 0) return 'lost';
    run.battlesWon += 1;
    return stat;
  };

  let pos: string | null = null;
  let nodeGuard = 0;
  while (nodeGuard++ < 40) {
    const nexts = availableNext(run.map, pos);
    if (nexts.length === 0) break;
    pos = chooseNode(run, nexts);
    const type = run.map.nodes[pos]?.type ?? 'skirmish';

    if (type === 'skirmish' || type === 'bounty' || type === 'reckoning') {
      const res = fight(type);
      if (res === 'lost') {
        return { won: false, battles: run.battlesWon, endHP: 0, deathTier: type, battleStats };
      }
      if (type === 'reckoning') {
        return { won: true, battles: run.battlesWon, endHP: run.shipHP, deathTier: null, battleStats };
      }
      addGold(run, goldReward(run.rng, type));
      const rewards = rollCardRewards(run.rng, captain);
      const best = [...rewards].sort((a, b) => cardValue(b) - cardValue(a))[0];
      if (best) addCard(run, best.id);
    } else if (type === 'port') {
      visitPort(run);
    } else if (type === 'event') {
      resolveEvent(run);
    } else if (type === 'island') {
      const out = rollIsland(run.rng);
      if (out.type === 'skirmish') {
        const res = fight('skirmish');
        if (res === 'lost') {
          return { won: false, battles: run.battlesWon, endHP: 0, deathTier: 'skirmish', battleStats };
        }
        addGold(run, out.gold);
      } else if (out.type === 'treasure') {
        addGold(run, out.gold);
        addCard(run, out.cardId);
      }
    }
  }
  // Ran out of map without reaching the boss (shouldn't happen — every path converges on it).
  return { won: false, battles: run.battlesWon, endHP: run.shipHP, deathTier: null, battleStats };
}

// --- report ----------------------------------------------------------------------------------

const pct = (n: number, d: number): string => (d === 0 ? '  n/a' : `${((100 * n) / d).toFixed(1)}%`);
const avg = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

describe('Act 1 balance simulation', () => {
  it('reports run win-rates and battle stats per captain', () => {
    const lines: string[] = [];
    lines.push('');
    lines.push(`=== Tidereaver — Act 1 balance (${RUNS_PER_CAPTAIN} runs/captain, auto-player vs stock AI) ===`);

    const tierAgg: Record<Tier, { wins: number; total: number; turns: number[] }> = {
      skirmish: { wins: 0, total: 0, turns: [] },
      bounty: { wins: 0, total: 0, turns: [] },
      reckoning: { wins: 0, total: 0, turns: [] },
    };

    for (const captain of CAPTAINS) {
      let won = 0;
      const battlesPerRun: number[] = [];
      const endHPs: number[] = [];
      const deaths: Record<string, number> = {};

      for (let i = 0; i < RUNS_PER_CAPTAIN; i++) {
        const r = simulateRun(captain, 1000 + i);
        if (r.won) {
          won += 1;
          endHPs.push(r.endHP);
        } else if (r.deathTier) {
          deaths[r.deathTier] = (deaths[r.deathTier] ?? 0) + 1;
        }
        battlesPerRun.push(r.battles);
        for (const { tier, stat } of r.battleStats) {
          tierAgg[tier].total += 1;
          tierAgg[tier].turns.push(stat.turns);
          if (stat.winner === 'player') tierAgg[tier].wins += 1;
        }
      }

      lines.push('');
      lines.push(`• ${captain.toUpperCase()}`);
      lines.push(`    run win-rate : ${pct(won, RUNS_PER_CAPTAIN)}  (${won}/${RUNS_PER_CAPTAIN})`);
      lines.push(`    avg battles  : ${avg(battlesPerRun).toFixed(1)} survived`);
      lines.push(`    avg end HP   : ${won ? avg(endHPs).toFixed(1) : '—'} (winning runs)`);
      const deathStr = Object.entries(deaths).map(([t, n]) => `${t} ${n}`).join(', ') || 'none recorded';
      lines.push(`    deaths by tier: ${deathStr}`);

      expect(won).toBeGreaterThanOrEqual(0);
      expect(won).toBeLessThanOrEqual(RUNS_PER_CAPTAIN);
    }

    lines.push('');
    lines.push('  battle win-rate by tier (all captains):');
    for (const tier of ['skirmish', 'bounty', 'reckoning'] as Tier[]) {
      const a = tierAgg[tier];
      lines.push(`    ${tier.padEnd(10)} ${pct(a.wins, a.total).padStart(6)}  over ${String(a.total).padStart(4)} fights, avg ${avg(a.turns).toFixed(1)} turns`);
    }
    lines.push('');
    lines.push('===============================================================================');

    // eslint-disable-next-line no-console
    console.log(lines.join('\n'));
    expect(true).toBe(true);
  });
});
