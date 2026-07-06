/**
 * Asset manifest — the single, derived list of EVERY art key the game references, with the kind,
 * recommended source frame size, and the animation states the renderer will play for it. This is the
 * contract you hand a pixel artist ("produce these N sheets at these sizes with these animations"),
 * and the basis of the asset-coverage report (real-vs-placeholder). It is generated from content, so
 * it can never drift out of sync with the cards/boats/relics that actually exist.
 *
 * See `src/assets/README.md` for the drop-in instructions + sprite-sheet/JSON format.
 */
import { ACT1_ENCOUNTERS, ACT2_ENCOUNTERS, ACT3_ENCOUNTERS, ALL_CARDS, BOATS, CAPTAINS, RELICS } from '@/content';
import { hasRealArt, manifestFor } from './assets';

export type AssetKind = 'crew' | 'command' | 'boat' | 'relic' | 'captain' | 'scene';

export interface AssetSpec {
  /** Asset key — drop the file at `src/assets/<key>.png` (+ `<key>.json` for animation). */
  key: string;
  kind: AssetKind;
  /** Recommended atlas FRAME cell size in px (square); `0` = full-screen backdrop. */
  frame: number;
  /** Animation states the renderer plays from the sheet (empty = a single static image is fine). */
  states: string[];
}

/** Per-kind defaults: recommended frame size + the animation states the engine drives via combat events. */
const KIND: Record<AssetKind, { frame: number; states: string[] }> = {
  crew: { frame: 48, states: ['idle', 'attack', 'hurt', 'death', 'spawn'] },
  command: { frame: 48, states: ['idle'] }, // hand-card portrait; idle loop at most
  boat: { frame: 96, states: ['idle', 'hurt', 'cast'] },
  relic: { frame: 32, states: ['idle'] },
  captain: { frame: 64, states: ['idle'] },
  scene: { frame: 0, states: [] }, // full backdrop (static or, later, an animated/tiling sheet)
};

/** Every art key the game references, de-duplicated, derived from content. */
export function assetSpecs(): AssetSpec[] {
  const out = new Map<string, AssetSpec>();
  const add = (key: string | undefined, kind: AssetKind) => {
    if (key && !out.has(key)) out.set(key, { key, kind, ...KIND[kind] });
  };
  for (const c of ALL_CARDS) add(c.art, c.type === 'command' ? 'command' : 'crew');
  for (const b of BOATS) add(b.art, 'boat');
  for (const enc of [...ACT1_ENCOUNTERS, ...ACT2_ENCOUNTERS, ...ACT3_ENCOUNTERS]) add(enc.boat.art, 'boat');
  for (const r of RELICS) add(r.art, 'relic');
  for (const cap of CAPTAINS) add(cap.art, 'captain');
  add('scene/battle_bg', 'scene');
  add('scene/deep', 'scene');
  add('scene/ghost', 'scene');
  return [...out.values()];
}

export interface AssetCoverage {
  total: number;
  /** Keys with a real bundled image (static or animated). */
  real: number;
  /** Keys with an animated sprite sheet (PNG + JSON). */
  animated: number;
  /** Keys still on the generated placeholder, grouped for a tidy report. */
  missingByKind: Record<AssetKind, string[]>;
}

/** Snapshot of how much real art is in vs still on placeholders — for a dev report/overlay. */
export function assetCoverage(): AssetCoverage {
  const specs = assetSpecs();
  const missingByKind = {} as Record<AssetKind, string[]>;
  let real = 0;
  let animated = 0;
  for (const s of specs) {
    if (hasRealArt(s.key)) real += 1;
    else (missingByKind[s.kind] ??= []).push(s.key);
    if (manifestFor(s.key)) animated += 1;
  }
  return { total: specs.length, real, animated, missingByKind };
}
