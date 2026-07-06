/**
 * View THEME — the single source of truth for the JS side of the visual skin: team tints and the
 * display sizes of each on-screen entity. Components import from here instead of hardcoding colours or
 * `size={…}` literals, so a full re-skin is a one-file edit (plus swapping assets).
 *
 * NOTE: the CSS side of the palette lives in `styles.css :root` (kept in sync with `palette` below).
 * When you restyle, edit BOTH this file (JS-driven sprite tints/sizes) and `:root` (CSS-driven chrome).
 * The class names are the third, stable lever — leave them alone so CSS overrides stay localized.
 */

/** Team/accent tints applied to the recolourable cells of placeholder pixel sprites (`P`/`p`). */
export const TINT = {
  player: '#2bb1a8', // friendly crew (teal)
  enemy: '#d2533f', // enemy (warm red)
  crew: '#2bb1a8', // a card's crew portrait tint
  relic: '#f0a93a', // relic gem
  boat: '#2bb1a8', // boat preview on the captain/boat select
  lost: '#7a8a96', // a defeated ship (run-end portrait)
} as const;

/** Per-captain identity tint (their placeholder portrait colour). */
export const CAPTAIN_TINT: Record<string, string> = {
  blackbeard: '#d2533f',
  burke: '#4a86c4',
  davy_jones: '#9b6fd4',
};

/** On-screen pixel sizes for each entity kind (drives both placeholder and real-asset rendering). */
export const SIZE = {
  unit: 40, // a deployed crew token on the board
  ship: 84, // a ship at the end of the broadside
  card: 42, // crew/command portrait on a hand card
  runCard: 46, // portrait on a run-screen (draft/shop/reward) card
  relic: 26, // relic pin in the combat tray
  runRelic: 34, // relic chip on run screens
} as const;
