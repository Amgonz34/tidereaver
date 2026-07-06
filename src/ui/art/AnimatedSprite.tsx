/**
 * Sprite-sheet renderer. Given an atlas PNG + its `SpriteManifest`, it plays a named animation
 * (`state`, e.g. idle/attack/hurt/death) by clipping the current frame out of the atlas and scaling it
 * crisply (`image-rendering: pixelated`) into a `size`×`size` box — so it drops into the exact slots
 * the static `Sprite`/`PixelSprite` use. `idle` (and any untagged sheet) loops; other states play once
 * and hold the last frame until `state` changes back (the caller reverts it, like the CSS-FX flags).
 */
import { useEffect, useState, type CSSProperties } from 'react';
import type { SpriteManifest } from './assets';

/**
 * Resolve which frame range a state plays (pure — unit-tested). A named tag plays its `from..to`; an
 * unknown state (or `idle`) loops. `idle` and any untagged sheet loop; named one-shots (attack/death…)
 * play once and hold the last frame.
 */
export function framesForState(manifest: SpriteManifest, state: string): { from: number; to: number; loop: boolean } {
  const tag = manifest.meta.frameTags?.find((t) => t.name === state);
  const from = tag ? tag.from : 0;
  const to = tag ? tag.to : Math.max(0, manifest.frames.length - 1);
  const loop = state === 'idle' || !tag;
  return { from, to, loop };
}

/** Advance through a manifest's frames for `state`; returns the current frame index. */
export function useSpriteAnimation(manifest: SpriteManifest, state: string): number {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    const { from, to, loop } = framesForState(manifest, state);
    let i = from;
    setFrame(i);
    if (to <= from) return; // single frame — nothing to animate
    let timer: ReturnType<typeof setTimeout>;
    let cancelled = false;
    const tick = () => {
      timer = setTimeout(() => {
        if (cancelled) return;
        if (i >= to) {
          if (!loop) return; // hold the last frame
          i = from;
        } else {
          i += 1;
        }
        setFrame(i);
        tick();
      }, manifest.frames[i]?.duration ?? 100);
    };
    tick();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [manifest, state]);
  return Math.min(frame, manifest.frames.length - 1);
}

export function AnimatedSprite({
  atlas,
  manifest,
  state = 'idle',
  size = 44,
  className,
  title,
}: {
  atlas: string;
  manifest: SpriteManifest;
  state?: string;
  size?: number;
  className?: string;
  title?: string;
}) {
  const idx = useSpriteAnimation(manifest, state);
  const f = (manifest.frames[idx] ?? manifest.frames[0])?.frame;
  if (!f) return null;

  // Fit the frame into a size×size box (matching the static/placeholder renderers), centred + crisp.
  const scale = size / Math.max(f.w, f.h);
  const cw = f.w * scale;
  const ch = f.h * scale;
  const box: CSSProperties = { width: size, height: size, position: 'relative', overflow: 'hidden', display: 'inline-block' };
  const img: CSSProperties = {
    position: 'absolute',
    left: 0,
    top: 0,
    width: manifest.meta.size.w * scale,
    height: manifest.meta.size.h * scale,
    transform: `translate(${(size - cw) / 2 - f.x * scale}px, ${(size - ch) / 2 - f.y * scale}px)`,
    imageRendering: 'pixelated',
  };
  return (
    <div className={className} style={box} role={title ? 'img' : 'presentation'} aria-label={title}>
      <img src={atlas} alt={title ?? ''} draggable={false} style={img} />
    </div>
  );
}
