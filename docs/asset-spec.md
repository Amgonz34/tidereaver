# Tidereaver — Art Style Spec (asset generation)

Authoritative style guide for every generated asset. Goal: **8-bit, ¾ top-down** pixel art that is
**stylistically identical across the whole game**. The 16-bit reference image guides *composition &
subject* only — the fidelity target is **8-bit** (simpler, flatter, chunkier than the reference).

## 1. The golden rule — prepend this to EVERY prompt

> **8-bit NES-style pixel art, ¾ top-down JRPG perspective, low resolution, limited retro palette,
> chunky blocky pixels, flat colour fills, hard black outlines, NO gradients, NO anti-aliasing,
> minimal dithering, single centered subject, [transparent background | opaque].**

Then append the per-type perspective + the subject. Keep the wording verbatim so nothing drifts.

## 2. Perspective by asset type (do NOT use one blanket "top-down")

A strict top-down character is just a hat and shoulders. The world is top-down; **living things face the
viewer**. Match the reference: the ship is overhead, the pirates & kraken face you.

| Asset (key)                     | Perspective to prompt                                                        | Bg      |
|---------------------------------|------------------------------------------------------------------------------|---------|
| Ships/boats `boat/<id>`         | **Top-down deck view** — hull from directly above, masts, planks, side cannons | transparent |
| Crew `crew/<id>`                | **Front / ¾ character sprite**, full body, readable face, feet at the bottom  | transparent |
| Captains `captain/<id>`         | **Front-facing character** portrait/sprite, heroic pose                       | transparent |
| Sea monsters (Kraken body = `boat/a2_kraken`, tentacles/beasts = `crew/<id>`) | **¾ facing**, emerging from the water toward the viewer | transparent |
| Relics `relic/<id>`             | **Flat front-facing item icon**, single object                               | transparent |
| Scene `scene/battle_bg` (+ `scene/deep`, `scene/ghost`) | **True top-down** tileable open water + rocky shore edges | **opaque** |

## 3. Palette (lock it — reuse in every prompt)

Limited & cohesive, derived from the reference then flattened for 8-bit. **≤4–5 colours per sprite**,
hard edges only. Add this line to prompts: *"palette: navy sea, teal foam, warm brown + gold wood,
lavender/pink kraken, tan skin, bone/parchment, dark shore, black outlines."*

- Sea: `#14294d` deep · `#274a7a` mid · `#4a9dc0` crest · `#a9e0f0` foam
- Wood/ship: `#3a2416` dark · `#6b4a2a` mid · `#a06a34` light · `#e0a838` gold trim
- Skin/cloth: `#e0a878` skin · navy `#2a3a6a` · red `#b03030` · teal `#2bb1a8`
- Kraken/curse: `#8a4f9e` purple · `#b878c8` light · `#e0a0c8` sucker-pink · `#9b6fd4` curse
- Neutral: `#4a4038` rock · `#efe0b0` bone/parchment · `#9fb0bc` ghost · `#d2533f` enemy accent
- Outline: `#120e1a` (near-black, used on all edges)

## 4. Where files go (drop-in — no JSON, no registration)

The game loads art by **key = the card/boat/relic's `art` field** via a build-time glob. Put the PNG at
`src/assets/<key>.png` and it appears **with zero code changes**. There is **no `cards.json`** and no
registration step.

| Kind        | Path                              | Source size (px, square) |
|-------------|-----------------------------------|--------------------------|
| Crew        | `src/assets/crew/<cardId>.png`    | 48 |
| Command     | `src/assets/command/<cardId>.png` | 48 |
| Boat/ship   | `src/assets/boat/<boatId>.png`    | 96 |
| Relic       | `src/assets/relic/<relicId>.png`  | 32 |
| Captain     | `src/assets/captain/<captainId>.png` | 64 |
| Scene       | `src/assets/scene/battle_bg.png`  | 16:9 backdrop |

The **complete, always-current key list** (every card/boat/relic id) is generated from content — run
`npx vitest run tests/art/coverage.test.ts` to print all keys + real-vs-placeholder coverage. Full
drop-in instructions: `src/assets/README.md`.

## 5. Ready-to-use prompt templates

Ship: `<golden rule, transparent> Top-down deck view of {a weathered pirate galleon}, masts and rigging seen from above, cannons out the sides, black Jolly Roger sail. palette: {…}.`

Crew: `<golden rule, transparent> Front ¾ character sprite of {a grizzled pirate deckhand with a cutlass}, full body, readable face, standing. palette: {…}.`

Captain: `<golden rule, transparent> Front-facing hero sprite of {Blackbeard, black beard, tricorn hat, twin flintlocks}, full body. palette: {…}.`

Monster: `<golden rule, transparent> ¾ view of {a purple kraken}, body and tentacles rising out of the water toward the viewer, one glowing eye. palette: {…}.`

Relic: `<golden rule, transparent> Flat front-facing item icon of {a reinforced iron ship hull plate}, single object. palette: {…}.`

Scene: `<golden rule, opaque> Top-down open sea with foamy waves and dark rocky shore along the top and bottom edges, tileable, empty centre. palette: {…}.`

## 6. Practical notes

- **Processing:** generate SPRITES on a **plain solid white background**, then run
  **`powershell -File scripts/process-assets.ps1`** after each batch. It crops to the sprite,
  nearest-neighbor downscales to the source size above (48/96/…), and keys the white margin to
  transparent (interior whites preserved). In place, idempotent; scenes left full-size + opaque. Big
  smooth renders look mushy in-game otherwise.
- **Static only for now:** a single PNG = a static sprite (the game's static render tier). Per-state
  animation (idle/attack/hurt/death) needs an **Aseprite sprite-sheet PNG + `<key>.json`** — a later,
  hand-made pass; Gemini won't produce clean sheets. See `src/assets/README.md` §"Tier 2".
- **Transparency:** transparent background for all sprites/icons/monsters; **opaque** for `scene/*`.
- **Consistency check:** generate 3–4 across types first (a ship, a crew, a relic, the backdrop), eyeball
  them together, and only batch the rest once the look is locked. Free-tier daily image cap — batch, don't loop.
