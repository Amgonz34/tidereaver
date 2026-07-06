/**
 * Sprite animation state→frame resolution (pure). Proves the renderer plays the right frame range for
 * each state and loops only when it should — the core of the animated-asset pipeline.
 */
import { describe, it, expect } from 'vitest';
import { framesForState } from '@/ui/art/AnimatedSprite';
import type { SpriteManifest } from '@/ui/art';

const frame = () => ({ frame: { x: 0, y: 0, w: 16, h: 16 }, duration: 100 });
const MANIFEST: SpriteManifest = {
  frames: [frame(), frame(), frame(), frame(), frame()], // 5 frames
  meta: {
    size: { w: 80, h: 16 },
    frameTags: [
      { name: 'idle', from: 0, to: 1 },
      { name: 'attack', from: 2, to: 4 },
    ],
  },
};

describe('framesForState', () => {
  it('loops the idle tag', () => {
    expect(framesForState(MANIFEST, 'idle')).toEqual({ from: 0, to: 1, loop: true });
  });
  it('plays a named one-shot (attack) once, no loop', () => {
    expect(framesForState(MANIFEST, 'attack')).toEqual({ from: 2, to: 4, loop: false });
  });
  it('falls back to the whole sheet, looping, for an unknown state', () => {
    expect(framesForState(MANIFEST, 'death')).toEqual({ from: 0, to: 4, loop: true });
  });
  it('handles a tagless manifest (whole sheet loops)', () => {
    const tagless: SpriteManifest = { frames: [frame(), frame()], meta: { size: { w: 32, h: 16 } } };
    expect(framesForState(tagless, 'attack')).toEqual({ from: 0, to: 1, loop: true });
  });
});
