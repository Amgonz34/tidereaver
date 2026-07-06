/**
 * A small always-on-top audio control: independent Music and Sound toggles. State persists via the
 * audio engine (localStorage). Toggling Music also starts/stops the actual track.
 */
import { useState } from 'react';
import {
  musicEnabled,
  playSfx,
  resumeAudio,
  setMusicEnabled,
  setSfxEnabled,
  sfxEnabled,
  startMusic,
  stopMusic,
} from '@/audio';
import './audio-controls.css';

export function AudioControls() {
  const [music, setMusic] = useState(musicEnabled());
  const [sfx, setSfx] = useState(sfxEnabled());

  function toggleMusic() {
    resumeAudio();
    const on = !music;
    setMusic(on);
    setMusicEnabled(on);
    if (on) startMusic();
    else stopMusic();
  }

  function toggleSfx() {
    resumeAudio();
    const on = !sfx;
    setSfx(on);
    setSfxEnabled(on);
    if (on) playSfx('select'); // a blip to confirm
  }

  return (
    <div className="audioctl">
      <button
        type="button"
        className={`audioctl__btn${music ? '' : ' audioctl__btn--off'}`}
        onClick={toggleMusic}
        title={music ? 'Music: on' : 'Music: off'}
        aria-label={music ? 'Turn music off' : 'Turn music on'}
      >
        ♪
      </button>
      <button
        type="button"
        className={`audioctl__btn${sfx ? '' : ' audioctl__btn--off'}`}
        onClick={toggleSfx}
        title={sfx ? 'Sound: on' : 'Sound: off'}
        aria-label={sfx ? 'Turn sound off' : 'Turn sound on'}
      >
        ♬
      </button>
    </div>
  );
}
