# Tidereaver

A fantasy-pirate roguelite deck-builder. Slay-the-Spire run structure + positional,
Hearthstone-style combat. The signature hook: **your health bar is your ship**, which
can only be damaged once the **crew** protecting it (board units on a grid) are dead.

> Authoritative design lives in the design spec + card schema docs. This codebase
> is a fresh build from that spec. Act 1 ("The Trade Lanes") is the current vertical slice.

## Stack

- **Vite + TypeScript (strict)** — build/dev.
- **React** — view layer only. It renders engine state and replays the combat event log.
- **Vitest** — tests, focused on the pure engine.
- **`src/core`** is **pure, DOM-free TypeScript**: deterministic, seeded RNG, no rendering
  imports. Combat resolves synchronously and emits a `CombatEvent[]` log the UI replays
  for animation. This is the hard boundary between game logic and rendering.

## Layout

```
src/
  config/      tunable constants (the designer tunes these heavily — no magic numbers)
  schema/      TypeScript types + validators for all content data
  content/     DATA ONLY — one file per pool (cards, relics, boats, captains, enemies)
  core/        pure engine: combat, run/map, meta, AI
  persistence/ save/load behind a storage abstraction (localStorage → Electron/Steam later)
  ui/          React: screens, components, animation helpers
  audio/       generated chiptune, referenced by key
tests/         Vitest (engine-focused)
public/assets/ placeholder art/audio, swappable by path/key
```

## Scripts

```sh
npm run dev        # Vite dev server
npm run build      # typecheck + production build
npm run typecheck  # tsc --noEmit
npm test           # run the Vitest suite
```

> **Note (this machine):** Node was installed via winget and may not be on every shell's
> PATH. In PowerShell, refresh it first:
> `$env:Path = [Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [Environment]::GetEnvironmentVariable("Path","User")`
