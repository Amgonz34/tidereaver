# Art assets (drop real pixel art here)

Anything you put under `src/assets/<key>.<ext>` (`.png`, `.webp`, `.gif`, `.jpg`) is picked up
automatically at build time and used in-game **with no code change**. If a key has no file, the game
falls back to a generated placeholder sprite. Pixel art is rendered crisp (`image-rendering: pixelated`).

The **key** is the path under `assets/` without the extension, and it matches the `art` field on the
card/boat/relic data (see `src/content/`). Examples:

| Drop a file at… | Used for |
|---|---|
| `src/assets/scene/battle_bg.png` | the **combat backdrop** (your two-ships-on-the-sea reference goes here) |
| `src/assets/crew/demo_powder.png` | the Powder Monkey crew sprite (key = its card's `art`) |
| `src/assets/crew/enemy_gull.png` | the Screeching Gull enemy sprite |
| `src/assets/command/demo_volley.png` | the Cannon Volley command art |
| `src/assets/boat/sloop.png` | the Weathered Sloop ship sprite |
| `src/assets/relic/reinforced_hull.png` | a relic icon |

Recommended sizes (placeholders are small; real art can be larger and will scale): crew/command/relic
~32–64px square, ships ~96–160px wide, the backdrop 16:9 (e.g. 960×540+). Transparent PNGs for
sprites; the backdrop can be opaque.

To find a card's exact key, look at its `art:` value in the card pools under `src/content/cards.*.ts`
(`cards.blackbeard`, `cards.burke`, `cards.davy_jones`, `cards.neutral`, `cards.enemy`). Boats/relics
live in `src/content/boats.ts` and `src/content/relics.ts`.
