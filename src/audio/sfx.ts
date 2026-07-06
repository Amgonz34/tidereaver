/**
 * 8-bit sound effects (§12) — short synthesized blips, one per combat/UI event. Each is a small list
 * of `Tone`s (oscillator + pitch sweep + a quick attack/decay envelope). If a real file exists at
 * `audio/sfx/<name>` it plays that instead (decoded + cached). Routed through the SFX bus, so the
 * mute toggle + volume apply uniformly.
 */
import { getCtx, sfxBus, sfxEnabled } from './engine';
import { audioUrl } from './assets';

interface Tone {
  type: OscillatorType;
  from: number;
  /** Optional pitch sweep target. */
  to?: number;
  dur: number;
  vol?: number;
  /** Start offset (for little arpeggios). */
  delay?: number;
}

/** The synth recipes — classic chiptune gestures. */
const SFX: Record<string, Tone[]> = {
  attack: [{ type: 'square', from: 440, to: 220, dur: 0.09, vol: 0.5 }],
  hit: [{ type: 'square', from: 180, to: 90, dur: 0.12, vol: 0.5 }],
  ship_hit: [{ type: 'sawtooth', from: 95, to: 48, dur: 0.24, vol: 0.6 }],
  death: [{ type: 'sawtooth', from: 300, to: 55, dur: 0.34, vol: 0.5 }],
  heal: [{ type: 'triangle', from: 520, to: 784, dur: 0.18, vol: 0.45 }],
  buff: [
    { type: 'square', from: 440, dur: 0.06, vol: 0.35 },
    { type: 'square', from: 660, dur: 0.09, vol: 0.35, delay: 0.06 },
  ],
  debuff: [
    { type: 'square', from: 330, dur: 0.07, vol: 0.35 },
    { type: 'square', from: 210, dur: 0.11, vol: 0.35, delay: 0.07 },
  ],
  guard: [{ type: 'square', from: 900, to: 680, dur: 0.06, vol: 0.3 }],
  card: [{ type: 'square', from: 660, to: 740, dur: 0.05, vol: 0.3 }],
  deploy: [{ type: 'triangle', from: 300, to: 460, dur: 0.09, vol: 0.42 }],
  select: [{ type: 'square', from: 880, dur: 0.03, vol: 0.25 }],
  victory: [
    { type: 'square', from: 523, dur: 0.12, vol: 0.5 },
    { type: 'square', from: 659, dur: 0.12, vol: 0.5, delay: 0.12 },
    { type: 'square', from: 784, dur: 0.22, vol: 0.5, delay: 0.24 },
  ],
  defeat: [
    { type: 'sawtooth', from: 330, dur: 0.2, vol: 0.5 },
    { type: 'sawtooth', from: 262, dur: 0.2, vol: 0.5, delay: 0.18 },
    { type: 'sawtooth', from: 196, dur: 0.34, vol: 0.5, delay: 0.36 },
  ],
};

const bufferCache = new Map<string, AudioBuffer | null>();

function playTone(ctx: AudioContext, bus: GainNode, t: Tone): void {
  const start = ctx.currentTime + (t.delay ?? 0);
  const osc = ctx.createOscillator();
  osc.type = t.type;
  osc.frequency.setValueAtTime(t.from, start);
  if (t.to !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, t.to), start + t.dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(t.vol ?? 0.4, start + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, start + t.dur);
  osc.connect(g);
  g.connect(bus);
  osc.start(start);
  osc.stop(start + t.dur + 0.03);
}

function playFile(ctx: AudioContext, bus: GainNode, url: string): void {
  const cached = bufferCache.get(url);
  if (cached === null) return; // decoding failed earlier
  if (cached) {
    const src = ctx.createBufferSource();
    src.buffer = cached;
    src.connect(bus);
    src.start();
    return;
  }
  void fetch(url)
    .then((r) => r.arrayBuffer())
    .then((ab) => ctx.decodeAudioData(ab))
    .then((buf) => {
      bufferCache.set(url, buf);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(bus);
      src.start();
    })
    .catch(() => bufferCache.set(url, null));
}

/** Play a named SFX (real file if bundled, else the synth recipe). Silently no-ops when SFX are off. */
export function playSfx(name: string): void {
  if (!sfxEnabled()) return;
  const ctx = getCtx();
  const bus = sfxBus();
  if (!ctx || !bus) return;
  const url = audioUrl(`sfx/${name}`);
  if (url) {
    playFile(ctx, bus, url);
    return;
  }
  const tones = SFX[name];
  if (tones) for (const t of tones) playTone(ctx, bus, t);
}
