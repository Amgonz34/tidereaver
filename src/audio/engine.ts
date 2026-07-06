/**
 * Audio engine core (§12). A single WebAudio graph: master → { sfx bus, music bus }. Everything is
 * SYNTHESIZED by default (oscillators — no asset files needed, Electron-safe); real audio can later be
 * dropped at `src/assets/audio/<key>.{mp3,ogg,wav}` and it overrides the synth (see assets.ts).
 *
 * Browsers block audio until a user gesture, so the context starts suspended; `resumeAudio()` (called
 * on the first click/keypress) unlocks it. SFX/music on-off prefs persist to localStorage.
 */
const STORAGE_KEY = 'tidereaver.audio';

interface Prefs {
  sfx: boolean;
  music: boolean;
}

function loadPrefs(): Prefs {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (raw) return { sfx: true, music: true, ...(JSON.parse(raw) as Partial<Prefs>) };
  } catch {
    /* ignore */
  }
  return { sfx: true, music: true };
}

const prefs = loadPrefs();

function savePrefs(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
}

const MASTER_VOL = 0.6;
const SFX_VOL = 0.5;
const MUSIC_VOL = 0.22;

let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let sfxGain: GainNode | null = null;
let musicGain: GainNode | null = null;

/** The shared AudioContext, created lazily. Returns null where WebAudio is unavailable (SSR/old). */
export function getCtx(): AudioContext | null {
  if (ctx) return ctx;
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  masterGain = ctx.createGain();
  masterGain.gain.value = MASTER_VOL;
  masterGain.connect(ctx.destination);
  sfxGain = ctx.createGain();
  sfxGain.gain.value = prefs.sfx ? SFX_VOL : 0;
  sfxGain.connect(masterGain);
  musicGain = ctx.createGain();
  musicGain.gain.value = prefs.music ? MUSIC_VOL : 0;
  musicGain.connect(masterGain);
  return ctx;
}

/** The bus SFX route through (null if audio unavailable). */
export function sfxBus(): GainNode | null {
  getCtx();
  return sfxGain;
}

/** The bus music routes through. */
export function musicBus(): GainNode | null {
  getCtx();
  return musicGain;
}

/** Unlock the context after a user gesture (no-op if already running). */
export function resumeAudio(): void {
  const c = getCtx();
  if (c && c.state === 'suspended') void c.resume();
}

export function sfxEnabled(): boolean {
  return prefs.sfx;
}
export function musicEnabled(): boolean {
  return prefs.music;
}

export function setSfxEnabled(on: boolean): void {
  prefs.sfx = on;
  savePrefs();
  const c = getCtx();
  if (c && sfxGain) sfxGain.gain.setTargetAtTime(on ? SFX_VOL : 0, c.currentTime, 0.01);
}

/** Toggle the music BUS volume. Starting/stopping the actual track is the caller's job (music.ts). */
export function setMusicEnabled(on: boolean): void {
  prefs.music = on;
  savePrefs();
  const c = getCtx();
  if (c && musicGain) musicGain.gain.setTargetAtTime(on ? MUSIC_VOL : 0, c.currentTime, 0.05);
}
