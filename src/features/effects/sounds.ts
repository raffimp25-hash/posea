/**
 * Tiny WebAudio helpers for countdown ticks and the capture chirp.
 *
 * There are no audio assets: every sound is synthesized from oscillators or a
 * short noise burst. All calls are best-effort and synchronous — an unsupported
 * browser, blocked autoplay or a closed context never throws and never delays
 * the actual capture.
 */

type AudioContextCtor = new (contextOptions?: AudioContextOptions) => AudioContext;

let ctx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const w = window as typeof window & { webkitAudioContext?: AudioContextCtor };
  const Ctor: AudioContextCtor | undefined = window.AudioContext ?? w.webkitAudioContext;
  if (!Ctor) return null;
  try {
    if (!ctx || ctx.state === 'closed') {
      ctx = new Ctor();
    }
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
    return ctx;
  } catch {
    return null;
  }
}

/**
 * Call from a user gesture (button press) so the browser lets the audio context
 * start. Safe to call repeatedly; does nothing when WebAudio is unavailable.
 */
export function primeSounds(): void {
  try {
    getAudioContext();
  } catch {
    // Audio is a nice-to-have; ignore every failure.
  }
}

interface ToneOptions {
  freq: number;
  /** Frequency to glide to by the end of the tone (defaults to a steady pitch). */
  endFreq?: number;
  /** Seconds from now. */
  delay?: number;
  duration: number;
  peak?: number;
  type?: OscillatorType;
}

function playTone({ freq, endFreq, delay = 0, duration, peak = 0.12, type = 'sine' }: ToneOptions): void {
  try {
    const ac = getAudioContext();
    if (!ac) return;
    const t0 = ac.currentTime + Math.max(0, delay);
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t0 + duration);
    }
    const level = Math.max(0.0002, peak);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(level, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.04);
    osc.onended = () => {
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Already disconnected.
      }
    };
  } catch {
    // Ignore audio failures entirely.
  }
}

/** One short clock tick, played on each countdown second. */
export function playCountdownTick(): void {
  playTone({ freq: 1040, duration: 0.075, peak: 0.11, type: 'sine' });
}

/** Higher, slightly longer two-note chirp when the frame is captured. */
export function playCaptureBeep(): void {
  playTone({ freq: 1568, duration: 0.11, peak: 0.13, type: 'sine' });
  playTone({ freq: 2093, delay: 0.085, duration: 0.16, peak: 0.12, type: 'sine' });
}

/** Optional soft shutter click: a tiny band-passed noise burst. */
export function playShutterClick(): void {
  try {
    const ac = getAudioContext();
    if (!ac) return;
    const frames = Math.max(1, Math.floor(ac.sampleRate * 0.045));
    const buffer = ac.createBuffer(1, frames, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) {
      const decay = 1 - i / frames;
      data[i] = (Math.random() * 2 - 1) * decay * decay;
    }
    const source = ac.createBufferSource();
    source.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2400;
    filter.Q.value = 0.9;
    const gain = ac.createGain();
    gain.gain.value = 0.07;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    source.start();
    source.onended = () => {
      try {
        source.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {
        // Already disconnected.
      }
    };
  } catch {
    // Ignore audio failures entirely.
  }
}
