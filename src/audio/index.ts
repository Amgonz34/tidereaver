/**
 * Audio barrel (§12). Synthesized 8-bit SFX + a looping chiptune track, with an asset-by-key override
 * so real sound can drop in later. Call `initAudioOnGesture()` once at app start; everything else is
 * `playSfx(name)` and the music/sfx toggles.
 */
export { playSfx } from './sfx';
export { startMusic, stopMusic } from './music';
export { resumeAudio, sfxEnabled, musicEnabled, setSfxEnabled, setMusicEnabled } from './engine';

import { resumeAudio, musicEnabled } from './engine';
import { startMusic } from './music';

let initialized = false;

/**
 * Wire the one-time "unlock on first user gesture" listener (browsers block audio until then). On the
 * first pointer/key event it resumes the context and starts the music if enabled, then detaches.
 */
export function initAudioOnGesture(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  const onGesture = (): void => {
    resumeAudio();
    if (musicEnabled()) startMusic();
    window.removeEventListener('pointerdown', onGesture);
    window.removeEventListener('keydown', onGesture);
  };
  window.addEventListener('pointerdown', onGesture);
  window.addEventListener('keydown', onGesture);
}
