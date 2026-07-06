# Tidereaver — AI assistant guide

Fantasy-pirate roguelite deck-builder (Slay-the-Spire run structure + positional Hearthstone-style
combat). Signature hook: **your health bar is your ship**, only damageable once the **crew** wall
protecting it is dead. Browser-first (Vite + React + TS strict), Electron/Steam later.

**Read order for design questions:** `docs/design-spec.md` + `docs/card-schema.md` are the original
brief, **but `docs/decisions.md` records every designer override and WINS on conflict**. Never "fix"
the game back toward the spec without checking decisions.md first.

## Architecture (the map)

- `src/core/` — **pure, DOM-free game logic**. Combat resolves synchronously and appends to a
  `CombatEvent[]` log (`core/combat/events.ts`); the UI *replays* that log for animation. Seeded
  mulberry32 RNG (`core/rng.ts`) threaded everywhere → deterministic. Subdirs: `combat/` (engine),
  `run/` (map/draft/rewards/shop/run state), `ai/` (enemy AI + harness auto-player), `meta/` (unlocks).
- `src/schema/` — typed content shapes + `validateContent`. Card effects are **structured data**
  (effect vocabulary in `schema/effects.ts`); script hooks are the rare escape hatch.
- `src/content/` — all game data: card pools (`cards.<class>.ts`, `cards.neutral.ts`,
  `cards.blackmarket.ts` = Black-Market-exclusive, `cards.enemy.ts` = never player-drafted), boats,
  captains, relics, cannons, encounters per act.
- `src/config/` — `constants.ts` (every tunable knob + RULES toggles) and `ai.ts` (difficulty system).
  **No magic numbers in logic.**
- `src/ui/` — React view. `combat/useBattle.ts` is the engine↔React bridge (drives enemy turns on a
  cancellable timer; converts events → FX/anim/SFX). `theme.ts` = all JS-side tints/sizes.
- `src/audio/` — synthesized SFX + chiptune; real files at `src/assets/audio/<key>` override.
- `src/persistence/` — storage abstraction (localStorage now, Electron-ready). Bump `SAVE_VERSION`
  when `RunState` shape changes (old saves are discarded by design).
- `tests/` — 136+ Vitest tests **plus** `tests/balance.test.ts`, a full-run simulation harness that
  prints per-captain win rates (the balance instrument, not a pass/fail test).

## Iron rules

1. `src/core` never imports React/DOM/content. Content flows IN via data/`cardResolver`; events flow OUT.
2. UI never mutates engine state directly — only through the engine's public actions/legal-move helpers.
3. New cards use only implemented effect verbs (see `schema/effects.ts` + `core/combat/effects.ts`);
   card `id`s are permanent once assigned.
4. Assets/audio load **by key** (`src/assets/<key>.<ext>` = the `art` field). Drop a file → it appears.
   No registration step, no cards.json. Contract: `src/assets/README.md` + `docs/asset-spec.md`.
5. Tunables live in `src/config/`, never inline.

## Verification loop (run after every change)

```
npm run typecheck && npm run build && npm run test
```

Balance-affecting change? Also run the harness and compare before/after:
```
npx vitest run tests/balance.test.ts     # per-captain win rates, Easy/Normal/Hard, per-zone
```
Normal currently sits ~26–29% per captain (tight band, ~2–3pt spread) with acts escalating. Two hard
lessons encoded in the harness history: the auto-player bot is far weaker than a skilled human (when
the designer says "too easy," believe them over the numbers), and buffing aggro/control captains works
through cheap REMOVAL/reach, not raw stat buffs (the bot can't pilot stats; humans over-benefit).

## Workflow

- **Commit per completed feature/fix** (designer-approved policy). Small, reviewable commits.
- Dev conveniences: `DEV_UNLOCK_ALL` (config) unlocks everything; the map screen has a
  `DEV ▸ jump to act` control for reaching later bosses fast.
- Live preview: `npm run dev` (launch config in `.claude/launch.json`). Note: drive UI interactions in
  SEPARATE evals so React re-renders between click steps; the enemy turn runs on an imperative timer
  (HMR-safe) — don't convert it to a `useEffect`.

## Asset generation (asset-gen MCP, Gemini)

Style contract: **`docs/asset-spec.md`** (8-bit, ¾ top-down, locked palette, per-type perspective,
ready-made prompt templates). Paths ARE the keys — no registration:
`src/assets/crew/<cardId>.png` · `command/<cardId>.png` · `boat/<boatId>.png` · `relic/<relicId>.png`
· `captain/<captainId>.png` · `scene/battle_bg.png`. Print every needed key + coverage:
`npx vitest run tests/art/coverage.test.ts`. Generate sprites on a plain WHITE background, then after
each batch run `powershell -File scripts/process-assets.ps1` (crops to the sprite, nearest-neighbor
downscales to per-kind source sizes — crew 48², boat 96², relic 32², captain 64² — and border-flood
keys the white to transparent; scenes untouched; idempotent). Single PNG = static; animation = Aseprite
sheet + JSON
at `<key>.json` (see `src/assets/README.md`). Free-tier daily cap: generate a few across types,
eyeball for consistency, then batch. 2D only.
