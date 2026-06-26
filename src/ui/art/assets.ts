/**
 * Asset-by-key pipeline (§12). Real art lives under `src/assets/<key>.<ext>` and is discovered at
 * build time; a key with no file falls back to a generated placeholder. Drop a PNG at the right
 * path and it appears in-game with no code change.
 *
 * Keys mirror the `art` fields on cards/boats/relics — e.g. `crew/powder_monkey`, `boat/sloop`,
 * `command/cannon_volley`, and the special `scene/battle_bg` backdrop.
 */
const modules = import.meta.glob('/src/assets/**/*.{png,webp,gif,jpg,jpeg}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const ASSETS: Record<string, string> = {};
for (const [path, url] of Object.entries(modules)) {
  const match = /\/assets\/(.+)\.[a-z0-9]+$/i.exec(path);
  if (match?.[1]) ASSETS[match[1]] = url;
}

/** URL of the real art for a key, or `undefined` if none is bundled (→ use a placeholder). */
export function assetUrl(key: string | undefined): string | undefined {
  return key ? ASSETS[key] : undefined;
}
