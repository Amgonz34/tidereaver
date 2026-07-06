/**
 * Looping chiptune background track (§12) — synthesized. A gentle 4-bar arpeggio (square lead +
 * triangle bass) over a classic i–VI–III–VII progression (Am–F–C–G), scheduled with the standard
 * WebAudio lookahead pattern (a JS timer queues notes a little ahead of the audio clock). If a real
 * file exists at `audio/music/theme` it loops that instead. Routed through the music bus.
 */
import { getCtx, musicBus, musicEnabled } from './engine';
import { audioUrl } from './assets';

const BPM = 104;
const STEP = 60 / BPM / 2; // eighth-note grid
const LOOKAHEAD = 0.12; // seconds of notes to schedule ahead
const TICK_MS = 25;

const midi = (n: number): number => 440 * Math.pow(2, (n - 69) / 12);

// 4 bars × 8 steps. Lead arpeggiates each chord; bass plucks the root on beats 1 and 3. 0 = rest.
// Am(A3 C4 E4) · F(F3 A3 C4) · C(C4 E4 G4) · G(G3 B3 D4)
const LEAD = [
  57, 60, 64, 60, 57, 60, 64, 60,
  53, 57, 60, 57, 53, 57, 60, 57,
  60, 64, 67, 64, 60, 64, 67, 64,
  55, 59, 62, 59, 55, 59, 62, 59,
];
const BASS = [
  45, 0, 0, 0, 45, 0, 0, 0,
  41, 0, 0, 0, 41, 0, 0, 0,
  48, 0, 0, 0, 48, 0, 0, 0,
  43, 0, 0, 0, 43, 0, 0, 0,
];
const STEPS = LEAD.length;

let playing = false;
let timer: ReturnType<typeof setTimeout> | null = null;
let nextTime = 0;
let step = 0;
let fileSource: AudioBufferSourceNode | null = null;

function voice(ctx: AudioContext, bus: GainNode, type: OscillatorType, freq: number, time: number, dur: number, vol: number): void {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, time);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(vol, time + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  osc.connect(g);
  g.connect(bus);
  osc.start(time);
  osc.stop(time + dur + 0.02);
}

function scheduleStep(ctx: AudioContext, bus: GainNode, idx: number, time: number): void {
  const lead = LEAD[idx % STEPS] ?? 0;
  const bass = BASS[idx % STEPS] ?? 0;
  if (lead) voice(ctx, bus, 'square', midi(lead), time, STEP * 0.85, 0.4);
  if (bass) voice(ctx, bus, 'triangle', midi(bass - 12), time, STEP * 1.8, 0.6);
}

function tick(): void {
  const ctx = getCtx();
  const bus = musicBus();
  if (!playing || !ctx || !bus) return;
  while (nextTime < ctx.currentTime + LOOKAHEAD) {
    scheduleStep(ctx, bus, step, nextTime);
    nextTime += STEP;
    step += 1;
  }
  timer = setTimeout(tick, TICK_MS);
}

function startFile(ctx: AudioContext, bus: GainNode, url: string): void {
  void fetch(url)
    .then((r) => r.arrayBuffer())
    .then((ab) => ctx.decodeAudioData(ab))
    .then((buf) => {
      if (!playing) return; // toggled off while loading
      fileSource = ctx.createBufferSource();
      fileSource.buffer = buf;
      fileSource.loop = true;
      fileSource.connect(bus);
      fileSource.start();
    })
    .catch(() => {
      /* fall back silently */
    });
}

/** Start the loop (idempotent). No-ops when music is disabled or audio is unavailable. */
export function startMusic(): void {
  if (playing || !musicEnabled()) return;
  const ctx = getCtx();
  const bus = musicBus();
  if (!ctx || !bus) return;
  playing = true;
  const url = audioUrl('music/theme');
  if (url) {
    startFile(ctx, bus, url);
    return;
  }
  step = 0;
  nextTime = ctx.currentTime + 0.12;
  tick();
}

/** Stop the loop and silence any playing file. */
export function stopMusic(): void {
  playing = false;
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (fileSource) {
    try {
      fileSource.stop();
    } catch {
      /* already stopped */
    }
    fileSource = null;
  }
}
