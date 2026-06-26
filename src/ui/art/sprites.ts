/**
 * Iconographic pixel-art placeholders, keyed by archetype. All DEMO — swap for real sprites by
 * dropping art at the card's `art` key later. `P`/`p` cells take the per-use "primary" colour
 * (team tint), everything else is fixed in the shared palette.
 */
import type { Card } from '@/schema';
import type { PixelArt } from './PixelSprite';

const PALETTE: Record<string, string> = {
  k: '#3a2416', // warm brown outline
  w: '#fdf3df', // warm cream highlight
  s: '#f0c08a', // skin
  b: '#7a4a25', // wood / brown
  m: '#b9c0cc', // metal / grey
  r: '#d2533f', // red
  g: '#6aa84f', // green
  y: '#f4c64f', // brass / gold
  P: '#2bb1a8', // primary (overridden per use)
  p: '#1d837c', // primary-dark
};

const make = (grid: string[]): PixelArt => ({
  w: Math.max(...grid.map((r) => r.length)),
  h: grid.length,
  grid,
  palette: PALETTE,
});

/** A deckhand / crew figure (bandana + striped shirt). */
export const SAILOR = make([
  '............',
  '....PPPP....',
  '...PPPPPP...',
  '...ssssss...',
  '...skssks...',
  '...ssssss...',
  '..kPPPPPPk..',
  '..PPwwwwPP..',
  '..PPwwwwPP..',
  '..PPPPPPPP..',
  '..PP....PP..',
  '..kk....kk..',
]);

/** A uniformed soldier (tricorn + buttoned coat). */
export const SOLDIER = make([
  '............',
  '..kkkkkkkk..',
  '...kPPPPk...',
  '...ssssss...',
  '...skssks...',
  '...ssssss...',
  '..mPPPPPPm..',
  '..PPPPPPPP..',
  '..PPyPPyPP..',
  '..PPPPPPPP..',
  '..PP....PP..',
  '..kk....kk..',
]);

/** A sea creature (gulls, jellies, sharks, …). */
export const BEAST = make([
  '............',
  '...P....P...',
  '..PPP..PPP..',
  '..PPPPPPPP..',
  '.PPPPPPPPPP.',
  '.PwkPPPPkwP.',
  '.PPPPPPPPPP.',
  '.PPkkkkkkPP.',
  '..PPPPPPPP..',
  '...P.PP.P...',
  '...k.kk.k...',
  '............',
]);

/** A little ship (boats / ship-tier enemies). */
export const SHIP = make([
  '.....k......',
  '.....k......',
  '.....kPP....',
  '.....k......',
  '...wwwww....',
  '..wwwwww....',
  '.wwwwwww....',
  '.....k......',
  '..bbbbbbbb..',
  '.bbbbbbbbbb.',
  '.kkkkkkkkkk.',
  '..mwmwmwmw..',
]);

/** A faceted gem (relics). */
export const GEM = make([
  '............',
  '.....kk.....',
  '....kPPk....',
  '...kPwwPk...',
  '..kPwwwwPk..',
  '.kPPwwwwPPk.',
  '..kPwwwwPk..',
  '...kPwwPk...',
  '....kPPk....',
  '.....kk.....',
  '............',
  '............',
]);

/** A scroll (Captain Commands). */
export const SCROLL = make([
  '............',
  '.kkkkkkkkkk.',
  '.kwwwwwwwwk.',
  '.kwkkkkkkwk.',
  '.kwwwwwwwwk.',
  '.kwkkkkkkwk.',
  '.kwwwwwwwwk.',
  '.kwkkkkkkwk.',
  '.kwwwwwwwwk.',
  '.kkkkkkkkkk.',
  '............',
  '............',
]);

/** Attack stat icon (a cutlass). */
export const SWORD = make([
  '...mm...',
  '...mm...',
  '...mm...',
  '.yymmyy.',
  '...yy...',
  '...yy...',
  '...kk...',
]);

/** Health stat icon (a heart). */
export const HEART = make([
  '.rr.rr..',
  'rrrrrrr.',
  'rrrrrrr.',
  'rrrrrrr.',
  '.rrrrr..',
  '..rrr...',
  '...r....',
]);

/** A fluffy cloud for the sky. */
export const CLOUD = make([
  '....wwww....',
  '..wwwwwwww..',
  '.wwwwwwwwww.',
  'wwwwwwwwwwww',
  '..wwwwwwww..',
]);

/** A small island on the horizon. */
export const ISLAND = make([
  '......gg......',
  '.....gggg.....',
  '....gggggg....',
  '...gbggggbg...',
  '..bbggggggbb..',
  '.bbbbbbbbbbbb.',
  'wwwwwwwwwwwwww',
]);

const CREATURE = /gull|jelly|jellyfish|shark|kraken|beast|crab|eel|serpent|squid|leviathan/;

/** Pick a placeholder sprite for a card (real art at `card.art` overrides this later). */
export function spriteForCard(card: Card): PixelArt {
  if (card.type === 'command') return SCROLL;
  if (card.class === 'enemy') return CREATURE.test(card.name.toLowerCase()) ? BEAST : SOLDIER;
  return SAILOR;
}

/** Pick a placeholder sprite from a bare asset key (boats, relics, …). */
export function spriteForKey(key: string): PixelArt {
  if (key.startsWith('boat/')) return SHIP;
  if (key.startsWith('relic/')) return GEM;
  if (key.startsWith('command/')) return SCROLL;
  return SAILOR;
}
