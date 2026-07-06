/**
 * The battle scene behind the board. If a real backdrop image is bundled at `scene/battle_bg` it's
 * used directly (drop your reference art there); otherwise a placeholder sky/clouds/island/sea is
 * drawn with pixel sprites + CSS.
 */
import { assetUrl, CLOUD, ISLAND, PixelSprite } from '@/ui/art';

export function SceneBackdrop({ act = 1 }: { act?: number }) {
  const bg = assetUrl('scene/battle_bg');
  if (bg) {
    return <div className="scene scene--img" style={{ backgroundImage: `url(${bg})` }} aria-hidden />;
  }
  // Act 3 ("The Ghost Tide") — a pale, fog-bound spectral sea. Wan mist instead of clouds.
  if (act >= 3) {
    return (
      <div className="scene scene--ghost" aria-hidden>
        <PixelSprite art={CLOUD} size={110} className="cloud cloud--a" />
        <PixelSprite art={CLOUD} size={84} className="cloud cloud--c" />
        <PixelSprite art={CLOUD} size={120} className="cloud cloud--d" />
        <div className="scene__foam" />
      </div>
    );
  }
  // Act 2 ("The Deep") is a dark, abyssal sea — no daylight clouds/island, drifting deep currents instead.
  if (act >= 2) {
    return (
      <div className="scene scene--deep" aria-hidden>
        <PixelSprite art={CLOUD} size={70} className="cloud cloud--b" />
        <PixelSprite art={CLOUD} size={96} className="cloud cloud--d" />
        <div className="scene__foam" />
      </div>
    );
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
