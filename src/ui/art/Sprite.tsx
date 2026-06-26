/**
 * Art slot keyed by an asset id. If a real image is bundled at that key it's drawn (pixelated);
 * otherwise the generated `fallback` placeholder is rendered. This is the single swap point — every
 * crew/enemy/boat/relic on screen goes through here, so dropping real PNGs upgrades the whole game.
 */
import { assetUrl } from './assets';
import { PixelSprite, type PixelArt } from './PixelSprite';

export function Sprite({
  artKey,
  fallback,
  primary,
  size = 44,
  className,
  title,
}: {
  artKey?: string;
  fallback: PixelArt;
  primary?: string;
  size?: number;
  className?: string;
  title?: string;
}) {
  const url = assetUrl(artKey);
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
