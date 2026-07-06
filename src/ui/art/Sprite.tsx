/**
 * Art slot keyed by an asset id — the single swap point for every crew/enemy/boat/relic on screen.
 * Three tiers, picked automatically so the game always renders during a partial asset rollout:
 *   1. sprite-sheet PNG + `<key>.json` manifest → ANIMATED (plays `state`: idle/attack/hurt/death…)
 *   2. a plain PNG at the key → static image (pixelated)
 *   3. nothing bundled → the generated `fallback` placeholder (PixelSprite)
 * Drop real art at the key and it upgrades the whole game with no code change.
 */
import { assetUrl, manifestFor } from './assets';
import { AnimatedSprite } from './AnimatedSprite';
import { PixelSprite, type PixelArt } from './PixelSprite';

export function Sprite({
  artKey,
  fallback,
  primary,
  size = 44,
  className,
  title,
  state = 'idle',
}: {
  artKey?: string;
  fallback: PixelArt;
  primary?: string;
  size?: number;
  className?: string;
  title?: string;
  /** Animation state for animated assets (idle/attack/hurt/death…); ignored by static/placeholder. */
  state?: string;
}) {
  const url = assetUrl(artKey);
  const manifest = manifestFor(artKey);
  if (url && manifest) {
    return <AnimatedSprite atlas={url} manifest={manifest} state={state} size={size} className={className} title={title} />;
  }
  if (url) {
    return (
      <img
        src={url}
        alt={title ?? ''}
        width={size}
        height={size}
        className={className}
        style={{ imageRendering: 'pixelated', objectFit: 'contain', display: 'block' }}
      />
    );
  }
  return <PixelSprite art={fallback} primary={primary} size={size} className={className} title={title} />;
}
