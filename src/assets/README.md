# Assets — drop-in art & audio

Everything on screen and every sound is referenced **by key**. Drop a file at `src/assets/<key>.<ext>`
and it appears in-game **with no code change**. A key with no file falls back to a generated placeholder
(pixel sprite / synth sound), so the game always runs during a partial art pass. Pixel art renders crisp
(`image-rendering: pixelated`). Adding assets never touches `src/core` (the engine), content, or balance.

The **key** is the path under `assets/` without the extension, and it matches the `art` field on the
card/boat/relic data (see `src/content/`).

## Where files go

| Key shape | What it is | Example file |
|---|---|---|
| `crew/<cardId>` | a crewmate's sprite | `src/assets/crew/dj_ghoul.png` |
| `command/<cardId>` | a command (spell) card portrait | `src/assets/command/dj_hex.png` |
| `boat/<boatId>` | a ship / monster formation | `src/assets/boat/manofwar.png` |
| `relic/<relicId>` | a relic | `src/assets/relic/black_flag.png` |
| `captain/<captainId>` | a captain portrait | `src/assets/captain/blackbeard.png` |
| `scene/battle_bg` | combat backdrop (also `scene/deep`, `scene/ghost`) | `src/assets/scene/battle_bg.png` |
| `sfx/<name>` | a sound effect (overrides the synth) | `src/assets/sfx/attack.wav` |
| `music/theme` | looping background track | `src/assets/music/theme.mp3` |

The **authoritative, always-current list** of every key — with its kind, recommended frame size, and
expected animation states — is generated from content by `src/ui/art/manifest.ts` (`assetSpecs()`).
Print it + see what's still on placeholders:

```
npx vitest run tests/art/coverage.test.ts
```

## Tier 1 — static image (simplest)

Drop one transparent PNG at the key. Recommended source frame sizes: crew/command 48², boat 96²,
relic 32², captain 64², backdrop 16:9 (e.g. 960×540+). It scales into the slot.

## Tier 2 — animated sprite sheet (PNG + JSON)

Drop a sprite-sheet PNG at the key **and** a sibling JSON manifest at `<key>.json`. Format = the
**Aseprite "Array" export** (File ▸ Export Sprite Sheet ▸ Output ▸ JSON Data, type *Array*, *Frame
Tags* on). The renderer reads:

```jsonc
{
  "frames": [
    { "frame": { "x": 0, "y": 0, "w": 48, "h": 48 }, "duration": 120 },
    { "frame": { "x": 48, "y": 0, "w": 48, "h": 48 }, "duration": 120 }
    // …one per frame, in order
  ],
  "meta": {
    "size": { "w": 480, "h": 48 },
    "frameTags": [
      { "name": "idle",   "from": 0, "to": 1 },
      { "name": "attack", "from": 2, "to": 4 },
      { "name": "hurt",   "from": 5, "to": 6 },
      { "name": "death",  "from": 7, "to": 9 }
    ]
  }
}
```

**Animation states** the engine plays automatically from combat events (`useBattle.drainFx`):

- **crew**: `idle` (loops), `attack`, `hurt`, `death`, `spawn`
- **boat/ship**: `idle`, `hurt`, `cast`
- everything else: `idle`

A missing tag falls back to `idle` / the first frame, so you can ship animations incrementally (add
`idle` first, `attack` later). Square frame cells assumed.

## Audio

Synth by default; drop a real file to override. SFX names the engine fires: `attack`, `hit`, `ship_hit`,
`death`, `heal`, `buff`, `debuff`, `guard`, `card`, `deploy`, `select`, `victory`, `defeat`. Background
music: `music/theme`.
