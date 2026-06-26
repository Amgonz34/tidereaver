/**
 * Event & Deserted Island nodes (§9). Events resolve into a narrative choice with structured
 * outcomes; Islands resolve into skirmish+treasure / treasure / empty. DEMO templates (§17).
 */
import type { Card } from '@/schema';
import type { Rng } from '@/core/rng';
import { addCard, addGold, repair, type RunState } from './runState';
import { NEUTRAL_POOL } from '@/content';

export type RunEffect =
  | { kind: 'gold'; amount: number }
  | { kind: 'heal'; amount: number }
  | { kind: 'damage'; amount: number }
  | { kind: 'addCard'; cardId: string };

export interface EventChoice {
  label: string;
  detail: string;
  effects: RunEffect[];
}
export interface RunEvent {
  title: string;
  text: string;
  choices: EventChoice[];
}

export function applyRunEffect(run: RunState, eff: RunEffect): void {
  switch (eff.kind) {
    case 'gold':
      addGold(run, eff.amount);
      break;
    case 'heal':
      repair(run, eff.amount);
      break;
    case 'damage':
      run.shipHP = Math.max(1, run.shipHP - eff.amount); // events never sink you outright
      break;
    case 'addCard':
      addCard(run, eff.cardId);
      break;
  }
}

export function applyRunEffects(run: RunState, effects: RunEffect[]): void {
  for (const eff of effects) applyRunEffect(run, eff);
}

export function rollEvent(rng: Rng): RunEvent {
  const card = rng.pick(NEUTRAL_POOL as Card[]);
  const templates: RunEvent[] = [
    {
      title: 'Drifting Wreck',
      text: 'A half-sunk hull bobs in the swell, cargo glinting below the waterline.',
      choices: [
        { label: 'Salvage cautiously', detail: '+20 gold', effects: [{ kind: 'gold', amount: 20 }] },
        { label: 'Strip it bare', detail: '+45 gold, −6 hull', effects: [{ kind: 'gold', amount: 45 }, { kind: 'damage', amount: 6 }] },
        { label: 'Sail on', detail: 'Nothing ventured', effects: [] },
      ],
    },
    {
      title: 'Castaway',
      text: 'A marooned sailor waves frantically from a sandbar.',
      choices: [
        { label: 'Take them aboard', detail: `Add ${card.name} to your deck`, effects: [{ kind: 'addCard', cardId: card.id }] },
        { label: 'Trade supplies', detail: 'Repair 10 hull', effects: [{ kind: 'heal', amount: 10 }] },
        { label: 'Leave them', detail: 'Nothing', effects: [] },
      ],
    },
    {
      title: 'Favourable Winds',
      text: 'Clear skies and a strong tail wind carry you onward.',
      choices: [
        { label: 'Press on', detail: 'Repair 8 hull', effects: [{ kind: 'heal', amount: 8 }] },
        { label: 'Chart a detour for cargo', detail: '+25 gold', effects: [{ kind: 'gold', amount: 25 }] },
      ],
    },
  ];
  return rng.pick(templates);
}

export type IslandOutcome =
  | { type: 'skirmish'; gold: number }
  | { type: 'treasure'; gold: number; cardId: string }
  | { type: 'empty' };

export function rollIsland(rng: Rng): IslandOutcome {
  const roll = rng.next();
  if (roll < 0.4) return { type: 'skirmish', gold: 25 + rng.int(0, 15) };
  if (roll < 0.8) return { type: 'treasure', gold: 15 + rng.int(0, 15), cardId: rng.pick(NEUTRAL_POOL as Card[]).id };
  return { type: 'empty' };
}
