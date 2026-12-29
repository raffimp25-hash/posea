/**
 * "Lo-fi Posea" — a small, original lo-fi loop synthesised on the device
 * with Web Audio. No audio files, no samples, no existing song or melody: only
 * a warm four-chord progression, soft bass, mellow kick/hat/brush and a sparse
 * sine melody at 90 BPM. It belongs to Posea, not to any artist or release.
 *
 * The AudioContext is created lazily on the first play click (never on page
 * load), and stop() silences the master bus, disconnects every node and closes
 * the context so leaving the page never leaves sound running.
 */

export const LO_FI_TITLE = 'Lo-fi Posea';
export const LO_FI_CREDIT = 'Loop lo-fi orisinal · dibuat di perangkatmu';
export const LO_FI_BPM = 90;

type AudioContextCtor = new () => AudioContext;

function audioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/** True when this browser exposes an AudioContext constructor at all. */
export function isWebAudioAvailable(): boolean {
  return audioContextCtor() !== null;
}

export interface LoFiHandle {
  /** Stops the loop, silences the output, disconnects nodes and closes the AudioContext. Idempotent. */
  stop(): void;
  /** Current AudioContext state (mostly useful for debugging). */
  state(): AudioContextState | 'closed';
}

const BEAT_SEC = 60 / LO_FI_BPM; // 0.666… s
const EIGHTH_SEC = BEAT_SEC / 2;
const STEPS_PER_BAR = 8; // eighth notes in 4/4
const BARS = 8;
const TOTAL_STEPS = BARS * STEPS_PER_BAR;

interface Chord {
  /** Four soft chord tones (MIDI notes), voiced close together. */
  pad: number[];
  /** Bass root, one or two octaves below the pad. */
  bass: number;
  /** Sparse original motif: [eighth-step inside the two-bar chord, MIDI note]. */
  motif: Array<[number, number]>;
}

/** IV – iii – ii – I in C, two bars each. Warm, unhurried, a little nostalgic. */
const CHORDS: Chord[] = [
  { pad: [53, 57, 60, 64], bass: 41, motif: [[2, 72], [3, 69], [6, 67], [10, 64], [13, 69]] }, // Fmaj7
  { pad: [52, 55, 59, 62], bass: 40, motif: [[2, 71], [5, 67], [8, 64], [11, 67], [14, 71]] }, // Em7
  { pad: [50, 53, 57, 60], bass: 38, motif: [[2, 69], [4, 65], [7, 62], [10, 65], [13, 69]] }, // Dm7
  { pad: [48, 52, 55, 59], bass: 36, motif: [[2, 67], [3, 64], [6, 62], [9, 64], [12, 67], [15, 64]] }, // Cmaj7
];

const HAT_PEAKS = [0.05, 0.026, 0.042, 0.024, 0.048, 0.028, 0.042, 0.03];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function disconnectLater(source: AudioScheduledSourceNode, nodes: AudioNode[]): void {
  source.onended = () => {
    try {
      source.disconnect();
    } catch {
      // Already disconnected when the context closed.
    }
    for (const node of nodes) {
      try {
        node.disconnect();
      } catch {
        // Already disconnected when the context closed.
      }
    }
  };
}

/** Short deterministic noise buffer, reused for hats and brushes. */
function makeNoise(ctx: AudioContext): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.5));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 0x2f6e2b1;
  for (let i = 0; i < length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = (seed / 4294967296) * 2 - 1;
  }
  return buffer;
}

function playPad(ctx: AudioContext, dest: AudioNode, notes: number[], time: number, duration: number): void {
  notes.forEach((midi, i) => {
    const osc = ctx.createOscillator();
    osc.type = i === 0 ? 'triangle' : 'sine';
    osc.frequency.value = midiToFreq(midi);
    osc.detune.value = i % 2 === 0 ? -4 : 4;
    const gain = ctx.createGain();
    const peak = i === 0 ? 0.05 : 0.036;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.55);
    gain.gain.setValueAtTime(peak, time + Math.max(0.6, duration - 0.6));
    gain.gain.linearRampToValueAtTime(0.0001, time + duration + 0.35);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + duration + 0.4);
    disconnectLater(osc, [gain]);
  });
}

function playBass(ctx: AudioContext, dest: AudioNode, midi: number, time: number, duration: number): void {
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = midiToFreq(midi);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(0.085, time + 0.035);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(0.2, duration));
  osc.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc.stop(time + duration + 0.04);
  disconnectLater(osc, [gain]);
}

function playKick(ctx: AudioContext, dest: AudioNode, time: number, peak = 0.5): void {
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(116, time);
  osc.frequency.exponentialRampToValueAtTime(46, time + 0.13);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(peak, time + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.26);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc.stop(time + 0.28);
  disconnectLater(osc, [gain]);
}

function playHat(
  ctx: AudioContext,
  dest: AudioNode,
  noise: AudioBuffer,
  time: number,
  peak: number,
  duration: number,
): void {
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 6800;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(Math.max(0.0002, peak), time);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
  src.connect(hp);
  hp.connect(gain);
  gain.connect(dest);
  src.start(time, (time * 0.37) % 0.3, 0.12);
  src.stop(time + duration + 0.02);
  disconnectLater(src, [hp, gain]);
}

function playBrush(ctx: AudioContext, dest: AudioNode, noise: AudioBuffer, time: number): void {
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1900;
  bp.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(0.05, time + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.13);
  src.connect(bp);
  bp.connect(gain);
  gain.connect(dest);
  src.start(time, (time * 0.61) % 0.25, 0.2);
  src.stop(time + 0.16);
  disconnectLater(src, [bp, gain]);
}

function playPluck(ctx: AudioContext, dest: AudioNode, midi: number, time: number): void {
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.value = midiToFreq(midi);
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 1700;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(0.055, time + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 1.35);
  osc.connect(tone);
  tone.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc.stop(time + 1.4);
  disconnectLater(osc, [tone, gain]);
}

function scheduleStep(
  ctx: AudioContext,
  bus: AudioNode,
  noise: AudioBuffer,
  stepIndex: number,
  time: number,
): void {
  const bar = Math.floor(stepIndex / STEPS_PER_BAR);
  const inBar = stepIndex % STEPS_PER_BAR;
  const chord = CHORDS[Math.floor(bar / 2) % CHORDS.length];
  const inChord = stepIndex % (STEPS_PER_BAR * 2);

  // Warm pad, one chord every two bars.
  if (inBar === 0) {
    playPad(ctx, bus, chord.pad, time, BEAT_SEC * 8);
  }

  // Soft bass: root on beat 1, again on beat 3, and a quiet fifth pickup.
  if (inBar === 0) playBass(ctx, bus, chord.bass, time, BEAT_SEC * 1.7);
  if (inBar === 4) playBass(ctx, bus, chord.bass, time, BEAT_SEC * 1.2);
  if (inBar === 7) playBass(ctx, bus, chord.bass + 7, time, BEAT_SEC * 0.55);

  // Mellow boom-bap kick with an occasional ghost note on odd bars.
  if (inBar === 0) playKick(ctx, bus, time, 0.5);
  if (inBar === 3) playKick(ctx, bus, time, 0.34);
  if (inBar === 6 && bar % 2 === 1) playKick(ctx, bus, time, 0.24);

  // Brushed backbeat on beats 2 and 4.
  if (inBar === 2 || inBar === 6) playBrush(ctx, bus, noise, time);

  // Uneven eighth-note hats.
  playHat(ctx, bus, noise, time, HAT_PEAKS[inBar], inBar % 2 === 0 ? 0.05 : 0.032);

  // Sparse original motif floating above the chords.
  for (const [position, midi] of chord.motif) {
    if (position === inChord) playPluck(ctx, bus, midi, time);
  }
}

/**
 * Starts the loop. Must be called from a user gesture (click/tap) so the
 * browser lets the AudioContext run. Rejects with a normal Error when Web
 * Audio is missing or blocked; callers show a friendly note instead.
 */
export async function startLoFi(): Promise<LoFiHandle> {
  const Ctor = audioContextCtor();
  if (!Ctor) throw new Error('Web Audio tidak tersedia di peramban ini.');

  let ctx: AudioContext;
  try {
    ctx = new Ctor();
  } catch {
    throw new Error('AudioContext gagal dibuat.');
  }

  let closed = false;
  let timer = 0;
  const nodes: AudioNode[] = [];
  let master: GainNode | null = null;

  const stop = () => {
    if (closed) return;
    closed = true;
    if (timer) {
      window.clearInterval(timer);
      timer = 0;
    }
    try {
      if (master) {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setValueAtTime(0, ctx.currentTime);
      }
    } catch {
      // The context may already be closed.
    }
    for (const node of nodes) {
      try {
        node.disconnect();
      } catch {
        // Already disconnected.
      }
    }
    nodes.length = 0;
    master = null;
    try {
      void ctx.close().catch(() => undefined);
    } catch {
      // Some very old implementations throw synchronously on close.
    }
  };

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (ctx.state === 'closed') {
      throw new Error('AudioContext tertutup sebelum sempat berbunyi.');
    }

    // Master bus: gentle low-pass for a warm, lo-fi top end and a light compressor.
    master = ctx.createGain();
    master.gain.value = 0.55;
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 2600;
    tone.Q.value = 0.4;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 18;
    comp.ratio.value = 3;
    comp.attack.value = 0.008;
    comp.release.value = 0.25;

    // A short tape-like echo (dotted eighth) mixed quietly for depth.
    const delay = ctx.createDelay(1);
    delay.delayTime.value = BEAT_SEC * 0.75;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.24;
    const wet = ctx.createGain();
    wet.gain.value = 0.16;

    const bus = ctx.createGain();
    bus.gain.value = 0.9;

    bus.connect(tone);
    tone.connect(comp);
    bus.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(wet);
    wet.connect(comp);
    comp.connect(master);
    master.connect(ctx.destination);
    nodes.push(bus, tone, comp, delay, feedback, wet, master);

    const noise = makeNoise(ctx);
    let nextStepTime = ctx.currentTime + 0.12;
    let stepIndex = 0;
    const LOOKAHEAD = 0.32;

    const pump = () => {
      if (closed) return;
      const now = ctx.currentTime;
      // Background tabs throttle timers; skip ahead quietly instead of bursting notes.
      if (nextStepTime < now - 0.4) nextStepTime = now + 0.06;
      while (nextStepTime < now + LOOKAHEAD) {
        scheduleStep(ctx, bus, noise, stepIndex % TOTAL_STEPS, nextStepTime);
        stepIndex += 1;
        nextStepTime += EIGHTH_SEC;
      }
    };

    pump();
    timer = window.setInterval(pump, 70);
  } catch (err) {
    stop();
    throw err instanceof Error ? err : new Error('Musik gagal dimulai.');
  }

  return {
    stop,
    state: () => (closed ? 'closed' : ctx.state),
  };
}
