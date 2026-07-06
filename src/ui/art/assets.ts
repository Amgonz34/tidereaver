/**
 * Asset-by-key pipeline (§12). Real art lives under `src/assets/<key>.<ext>` and is discovered at
 * build time; a key with no file falls back to a generated placeholder. Drop a PNG at the right
 * path and it appears in-game with no code change.
 *
 * Keys mirror the `art` fields on cards/boats/relics — e.g. `crew/powder_monkey`, `boat/sloop`,
 * `command/cannon_volley`, and the special `scene/battle_bg` backdrop.
 *
 * ANIMATED art: drop a sprite-sheet PNG at the key AND a sibling JSON manifest at `<key>.json`
 * (Aseprite "Array" export — frames[] + meta.frameTags[]). `manifestFor(key)` returns it; the
 * `AnimatedSprite` renderer plays named animations (idle/attack/hurt/death…) from the atlas.
 */

/** One frame's sub-rect in the atlas + how long it shows (ms) — Aseprite frame shape. */
export interface SpriteFrame {
  frame: { x: number; y: number; w: number; h: number };
  duration: number;
}
/** A named animation = a contiguous run of frames (Aseprite frame tag). */
export interface SpriteTag {
  name: string;
  from: number;
  to: number;
}
/** Parsed sprite-sheet manifest (the subset of the Aseprite JSON export we use). */
export interface SpriteManifest {
  frames: SpriteFrame[];
  meta: { size: { w: number; h: number }; frameTags?: SpriteTag[] };
}

const imageModules = import.meta.glob('/src/assets/**/*.{png,webp,gif,jpg,jpeg}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const manifestModules = import.meta.glob('/src/assets/**/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, unknown>;

const ASSETS: Record<string, string> = {};
for (const [path, url] of Object.entries(imageModules)) {
  const match = /\/assets\/(.+)\.[a-z0-9]+$/i.exec(path);
  if (match?.[1]) ASSETS[match[1]] = url;
}

const MANIFESTS: Record<string, SpriteManifest> = {};
for (const [path, data] of Object.entries(manifestModules)) {
  const match = /\/assets\/(.+)\.json$/i.exec(path);
  if (match?.[1] && isManifest(data)) MANIFESTS[match[1]] = data;
}

function isManifest(d: unknown): d is SpriteManifest {
  return !!d && typeof d === 'object' && Array.isArray((d as SpriteManifest).frames) && !!(d as SpriteManifest).meta?.size;
}

/** URL of the real art for a key, or `undefined` if none is bundled (→ use a placeholder). */
export function assetUrl(key: string | undefined): string | undefined {
  return key ? ASSETS[key] : undefined;
}

/** Parsed sprite-sheet manifest for a key, or `undefined` if it's a static image / has no art. */
export function manifestFor(key: string | undefined): SpriteManifest | undefined {
  return key ? MANIFESTS[key] : undefined;
}

/** Does a key have ANY real art bundled (static or animated)? (drives the asset-coverage report.) */
export function hasRealArt(key: string | undefined): boolean {
  return !!key && key in ASSETS;
}
