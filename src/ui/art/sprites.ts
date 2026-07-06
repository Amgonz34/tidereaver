/**
 * Iconographic pixel-art placeholders, keyed by archetype. All DEMO — swap for real sprites by
 * dropping art at the card's `art` key later. `P`/`p` cells take the per-use "primary" colour
 * (team tint), everything else is fixed in the shared palette.
 *
 * `spriteForCard` matches a card to a THEMATIC silhouette by its name (a crab reads as a crab, a gull
 * as a bird, Davy's drowned crew as undead), so placeholders are recognisable before real art lands.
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
  g: '#6aa84f', // green (sickly / sea)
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

// ─── Human crew ──────────────────────────────────────────────────────────────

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

/** An officer (three-pointed tricorn + gold epaulettes & buttons). */
export const OFFICER = make([
  '............',
  '..kk.kk.kk..',
  '.kkPPPPPPkk.',
  '...ssssss...',
  '...skssks...',
  '...ssssss...',
  '..yPPPPPPy..',
  '..PPPPPPPP..',
  '..PyPPPPyP..',
  '..PPPPPPPP..',
  '..PP....PP..',
  '..kk....kk..',
]);

/** A gunner (shouldering a musket that juts out to the side). */
export const GUNNER = make([
  '............',
  '...kkkkk....',
  '..kPPPPPk...',
  '..ssssss....',
  '..skssks....',
  '..ssssss....',
  '.kPPPPPPk...',
  '.PPPPPPkmmmm',
  '.PPPPPPk....',
  '.PPPPPP.....',
  '.PP..PP.....',
  '.kk..kk.....',
]);

/** A heavy brute (broad shoulders, slab arms). */
export const BRUTE = make([
  '............',
  '...kkkkkk...',
  '..kPPPPPPk..',
  '..ssssssss..',
  '..sksssks...',
  '..ssssssss..',
  '.kPPPPPPPPk.',
  'kPPPPPPPPPPk',
  'kPPPPPPPPPPk',
  '.PPP..PPP...',
  '.kkk..kkk...',
  '............',
]);

/** A drowned / undead figure (sickly green, hollow eyes, tattered). */
export const UNDEAD = make([
  '............',
  '...gggggg...',
  '..gPPPPPPg..',
  '..gwg.gwg...',
  '..gggggggg..',
  '..gkgggkg...',
  '.gPPPPPPPg..',
  '.gPgPPgPg...',
  '.gP.PP.Pg...',
  '.gP.PP.Pg...',
  '.g..gg..g...',
  '............',
]);

// ─── Sea creatures ───────────────────────────────────────────────────────────

/** A seagull (white body, spread tinted wings, yellow beak). */
export const GULL = make([
  '............',
  '..P......P..',
  '.PPk....kPP.',
  '.PPPwwwwPPP.',
  '..PwwwwwwP..',
  '..wwwwwwww..',
  '..wwkwwkww..',
  '...wwwwww...',
  '....wyyw....',
  '.....ww.....',
  '............',
  '............',
]);

/** An armoured crab (raised claws, eyestalks, scuttling legs). */
export const CRAB = make([
  '............',
  '.k........k.',
  '.kP......Pk.',
  '..kP....Pk..',
  '...PPPPPP...',
  '..PPPPPPPP..',
  '.PPwPPPPwPP.',
  '.PPPPPPPPPP.',
  '.PkP.PP.PkP.',
  '.k.k.PP.k.k.',
  '............',
  '............',
]);

/** A shark (torpedo body, dorsal fin, toothy grin). */
export const SHARK = make([
  '............',
  '......k.....',
  '.....kPk....',
  '....kPPPk...',
  'kkPPPPPPPk..',
  'kPPPPPPPPPk.',
  'kwwPPPPPPmk.',
  'kPPPPPPPPPk.',
  '.kPPPPPPPk..',
  '..kk..kPPk..',
  '.......kk...',
  '............',
]);

/** A jellyfish (domed bell + dangling tendrils). */
export const JELLY = make([
  '............',
  '...kPPPPk...',
  '..kPPPPPPk..',
  '.kPPPPPPPPk.',
  '.PPPPPPPPPP.',
  '.PwPPPPPPwP.',
  '.kPPPPPPPPk.',
  '..PP.PP.PP..',
  '..P..P..P.P.',
  '..P..P..P.P.',
  '.....P....P.',
  '............',
]);

/** An eel / serpent (S-curved body). */
export const EEL = make([
  '............',
  '..kPPk......',
  '.kPwPk......',
  '.kPPPk......',
  '..kPPk......',
  '...kPPk.....',
  '....kPPk....',
  '.....kPPk...',
  '......kPPk..',
  '.....kPPk...',
  '....kPk.....',
  '............',
]);

/** A kraken / squid (bulbous head + spreading tentacles). */
export const KRAKEN = make([
  '............',
  '...kPPPPk...',
  '..kPwwwwPk..',
  '..PPkkkkPP..',
  '..PPPPPPPP..',
  '.P.PP..PP.P.',
  'P..P.PP.P..P',
  '.PP.P..P.PP.',
  'P..PP..PP..P',
  '.P..P..P..P.',
  '..PP....PP..',
  '............',
]);

/** An anglerfish (gaping toothy maw + glowing lure). */
export const ANGLER = make([
  '.........yy.',
  '........y...',
  '.......y....',
  '..kPPPk.....',
  '.kPPPPPk....',
  'kPwPPPPkmk..',
  'kPPPPPPk.m..',
  '.kPPPPk.m...',
  '..kPPk..k...',
  '...kk..kPk..',
  '.......kk...',
  '............',
]);

/** A generic sea beast (fallback when no specific creature matches). */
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

// ─── Captain Commands (spells) ───────────────────────────────────────────────

/** A cannon (damage commands: volleys, broadsides, pot shots). */
export const CANNON = make([
  '............',
  '............',
  '.......kkkk.',
  '......kmmmmk',
  '.kkkkkmmmmmk',
  'kmmmmmmmmmk.',
  'kmmmmmmmk...',
  '.kkkkkkk....',
  '..k.bb.k....',
  '.bbk..kbb...',
  '.bbb..bbb...',
  '............',
]);

/** A war drum (buff / rally commands). */
export const DRUM = make([
  '............',
  '....kkkk....',
  '...kyyyyk...',
  '..kwwwwwwk..',
  '..kwPwPwwk..',
  '..kwwwwwwk..',
  '..kwPwPwwk..',
  '..kwwwwwwk..',
  '...kyyyyk...',
  '..k......k..',
  '.k........k.',
  '............',
]);

/** A vial of sickly brew (poison / hex / curse commands). */
export const POTION = make([
  '............',
  '.....kk.....',
  '.....kk.....',
  '....kwwk....',
  '....kPPk....',
  '...kPPPPk...',
  '..kPgggPPk..',
  '..kPgggPPk..',
  '..kPggggPk..',
  '..kPgggPPk..',
  '..kPPPPPPk..',
  '...kkkkkk...',
]);

/** A scroll (generic Captain Command fallback). */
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

// ─── Boats / world / stat icons (unchanged, reused elsewhere) ────────────────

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

// ─── Matcher ─────────────────────────────────────────────────────────────────

/** Name-keyword → creature/role sprite, checked in order (first match wins). */
const CREW_RULES: [RegExp, PixelArt][] = [
  // Specific sea creatures
  [/gull|albatross|\bbird/, GULL],
  [/crab/, CRAB],
  [/shark|hammerhead|reef/, SHARK],
  [/jelly|jellyfish|man-?o-?war|medusa|siphon/, JELLY],
  [/kraken|tentacle|squid|\bmaw|gnash|leviathan/, KRAKEN],
  [/angler|lantern|gulper/, ANGLER],
  // Undead / haunted (Davy's crew, drowned things) — checked before plain sea creatures so a
  // "Drowned Thrall" reads as undead rather than as a serpent.
  [/drowned|ghoul|revenant|wraith|haunt|siren|plague|ghost|spectre|spawn|ghast/, UNDEAD],
  [/eel|serpent|brine/, EEL],
  // Human roles
  [/gunner|cannon|powder|sharpshooter|musket|gun\b/, GUNNER],
  [/captain|admiral|first mate|quarter|bosun|boatswain|flag|commodore|drillmaster|steward|mate\b|marshal/, OFFICER],
  [/brute|bruiser|hulk|\bpit\b|bouncer|barnacled|harbour|dock brute/, BRUTE],
  // Generic human fallbacks (so navy/merchant fodder don't fall through to a sea-beast).
  [/marine|guard|navy|lookout|sentry|drillmaster/, SOLDIER],
  [/deckhand|stevedore|corsair|swab|cabin|dockhand|buccaneer|cutthroat|firebrand|monkey|crew|sailor|bosun/, SAILOR],
];

/** Command name-keyword → spell sprite. */
const CMD_RULES: [RegExp, PixelArt][] = [
  [/ink|swarm|poison|hex|curse|grasp|plague|sting|venom|brine|riptide/, POTION],
  [/drum|rally|hands|charge|order|banner|signal|brace|steady|repair|tend|kit|mend/, DRUM],
  [/cannon|volley|broadside|grape|pot shot|fusillade|raking|powder|fire|shot|scuttle|slam/, CANNON],
];

/** Pick a placeholder sprite for a card (real art at `card.art` overrides this later). */
export function spriteForCard(card: Card): PixelArt {
  const name = card.name.toLowerCase();
  if (card.type === 'command') {
    for (const [re, art] of CMD_RULES) if (re.test(name)) return art;
    return SCROLL;
  }
  for (const [re, art] of CREW_RULES) if (re.test(name)) return art;
  // Fallbacks: an enemy with no creature/role match is a generic beast; a player crew, a sailor.
  return card.class === 'enemy' ? BEAST : SAILOR;
}

/** Pick a placeholder sprite from a bare asset key (boats, relics, …). */
export function spriteForKey(key: string): PixelArt {
  if (key.startsWith('boat/')) return SHIP;
  if (key.startsWith('relic/')) return GEM;
  if (key.startsWith('command/')) return SCROLL;
  return SAILOR;
}
