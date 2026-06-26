/**
 * The three-pile system (§2): draw, discard, and the Depths.
 *
 * - Drawing from an empty draw pile immediately reshuffles the discard pile into it (no penalty).
 * - When a crewmate dies, its card goes to the Depths (handled in damage.ts via `sendToDepths`).
 *   The Depths does not recycle automatically and is emptied at the end of each battle.
 */
import { HAND_CAP } from '@/config/constants';
import { emit, type BattleState, type CardInstance, type SideState } from './state';

function reshuffleDiscardIntoDraw(state: BattleState, side: SideState): void {
  side.draw = state.rng.shuffle(side.discard);
  side.discard = [];
  emit(state, { type: 'reshuffle', side: side.side });
}

/**
 * Draw up to `count` cards into hand, reshuffling the discard pile when the draw pile empties.
 * Never exceeds HAND_CAP; stops early if both piles are exhausted. Returns the cards drawn.
 */
export function drawCards(state: BattleState, side: SideState, count: number): CardInstance[] {
  const drawn: CardInstance[] = [];
  for (let i = 0; i < count; i++) {
    if (side.hand.length >= HAND_CAP) break;
    if (side.draw.length === 0) {
      if (side.discard.length === 0) break; // nothing left anywhere
      reshuffleDiscardIntoDraw(state, side);
    }
    const card = side.draw.shift();
    if (!card) break;
    side.hand.push(card);
    drawn.push(card);
    emit(state, { type: 'draw', side: side.side, cardId: card.card.id });
  }
  return drawn;
}

/** End-of-turn: move all unplayed hand cards to the discard pile (§3, RULES.endOfTurnHandDiscard). */
export function discardHand(state: BattleState, side: SideState): void {
  void state;
  for (const card of side.hand) side.discard.push(card);
  side.hand = [];
}

/**
 * Weighted Dice: pull the pinned card to the top of the draw pile so the next draw includes it.
 * Looks in the discard first (then the draw), unshifts it, and clears the pin. Call before drawing.
 */
export function applyPinnedDraw(side: SideState): void {
  const id = side.pinnedDraw;
  if (!id) return;
  side.pinnedDraw = undefined;
  const di = side.discard.findIndex((c) => c.instanceId === id);
  if (di >= 0) {
    const [c] = side.discard.splice(di, 1);
    if (c) side.draw.unshift(c);
    return;
  }
  const wi = side.draw.findIndex((c) => c.instanceId === id);
  if (wi > 0) {
    const [c] = side.draw.splice(wi, 1);
    if (c) side.draw.unshift(c);
  }
}

/** Send a dead crewmate's card to the Depths. */
export function sendToDepths(side: SideState, instance: CardInstance): void {
  side.depths.push(instance);
}

/** Empty the Depths (called at end of battle). */
export function resetDepths(side: SideState): void {
  side.depths = [];
}
