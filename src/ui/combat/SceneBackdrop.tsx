/**
 * The battle scene behind the board. If a real backdrop image is bundled at `scene/battle_bg` it's
 * used directly (drop your reference art there); otherwise a placeholder sky/clouds/island/sea is
 * drawn with pixel sprites + CSS.
 */
import { assetUrl, CLOUD, ISLAND, PixelSprite } from '@/ui/art';

export function SceneBackdrop() {
  const bg = assetUrl('scene/battle_bg');
  if (bg) {
    return <div className="scene scene--img" style={{ backgroundImage: `url(${bg})` }} aria-hidden />;
  }
  return (
    <div className="scene" aria-hidden>
      <PixelSprite art={CLOUD} size={96} className="cloud cloud--a" />
      <PixelSprite art={CLOUD} size={60} className="cloud cloud--b" />
      <PixelSprite art={CLOUD} size={124} className="cloud cloud--c" />
      <PixelSprite art={CLOUD} size={78} className="cloud cloud--d" />
      <PixelSprite art={ISLAND} size={132} className="scene__island" />
      <div className="scene__foam" />
    </div>
  );
}
