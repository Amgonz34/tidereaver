import { describe, it, expect } from 'vitest';
import { discardHand, drawCards, resetDepths, sendToDepths } from '@/core/combat';
import { crew, makeBattle } from './helpers';

describe('three-pile system', () => {
  it('draws cards from the draw pile into hand', () => {
    const state = makeBattle({ playerDeck: [crew('a', 1, 1), crew('b', 1, 1), crew('c', 1, 1)] });
    const drawn = drawCards(state, state.player, 2);
    expect(drawn).toHaveLength(2);
    expect(state.player.hand).toHaveLength(2);
    expect(state.player.draw).toHaveLength(1);
  });

  it('reshuffles the discard pile into an empty draw pile and keeps drawing', () => {
    const state = makeBattle({ playerDeck: [crew('a', 1, 1), crew('b', 1, 1)] });
    const s = state.player;
    drawCards(state, s, 2); // draw pile now empty, hand has both
    discardHand(state, s); // both cards now in discard
    expect(s.draw).toHaveLength(0);
    expect(s.discard).toHaveLength(2);

    const drawn = drawCards(state, s, 1);
    expect(drawn).toHaveLength(1);
    expect(s.discard).toHaveLength(0); // reshuffle moved ALL discard into draw...
    expect(s.draw).toHaveLength(1); // ...then one of the two was drawn into hand
    expect(state.log.some((e) => e.type === 'reshuffle')).toBe(true);
  });

  it('stops drawing when both piles are exhausted', () => {
    const state = makeBattle({ playerDeck: [crew('a', 1, 1)] });
    const drawn = drawCards(state, state.player, 5);
    expect(drawn).toHaveLength(1); // only one card existed
  });

  it('discardHand empties the hand into discard', () => {
    const state = makeBattle({ playerDeck: [crew('a', 1, 1), crew('b', 1, 1)] });
    drawCards(state, state.player, 2);
    discardHand(state, state.player);
    expect(state.player.hand).toHaveLength(0);
    expect(state.player.discard).toHaveLength(2);
  });

  it('the Depths collects and resets', () => {
    const state = makeBattle();
    const s = state.player;
    sendToDepths(s, { instanceId: 'x', card: crew('dead', 1, 1), upgradeLevel: 0 });
    expect(s.depths).toHaveLength(1);
    resetDepths(s);
    expect(s.depths).toHaveLength(0);
  });
});
