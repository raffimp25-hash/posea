import { GIFEncoder, applyPalette, quantize } from 'gifenc';

interface EncodeMessage {
  type: 'encode';
  width: number;
  height: number;
  /** One RGBA buffer per pose, rendered by the main thread. */
  buffers: ArrayBuffer[];
  holdMs: number;
  transitionCount: number;
  transitionDelayMs: number;
}

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<EncodeMessage>) => void) | null;
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
};

scope.onmessage = (event) => {
  const msg = event.data;
  if (!msg || msg.type !== 'encode') return;
  try {
    const { width, height, buffers, holdMs, transitionCount, transitionDelayMs } = msg;
    const poses = buffers.map((b) => new Uint8ClampedArray(b));
    if (poses.length === 0) throw new Error('Tidak ada foto untuk dibuat GIF.');

    // One shared palette keeps colors stable between frames and makes encoding fast.
    const palette = quantize(poses[0], 256, { format: 'rgb565' });
    const gif = GIFEncoder();
    const total = poses.length * (1 + transitionCount);
    let written = 0;

    const writeFrame = (pixels: Uint8ClampedArray, delay: number) => {
      const index = applyPalette(pixels, palette, 'rgb565');
      gif.writeFrame(index, width, height, written === 0 ? { palette, delay, repeat: 0 } : { delay });
      written += 1;
      scope.postMessage({ type: 'progress', done: written, total });
    };

    const blend = (a: Uint8ClampedArray, b: Uint8ClampedArray, t: number): Uint8ClampedArray => {
      const out = new Uint8ClampedArray(a.length);
      const keep = 1 - t;
      for (let i = 0; i < a.length; i += 4) {
        out[i] = a[i] * keep + b[i] * t;
        out[i + 1] = a[i + 1] * keep + b[i + 1] * t;
        out[i + 2] = a[i + 2] * keep + b[i + 2] * t;
        out[i + 3] = 255;
      }
      return out;
    };

    for (let i = 0; i < poses.length; i++) {
      writeFrame(poses[i], holdMs);
      const next = poses[(i + 1) % poses.length];
      for (let t = 1; t <= transitionCount; t++) {
        writeFrame(blend(poses[i], next, t / (transitionCount + 1)), transitionDelayMs);
      }
    }

    gif.finish();
    const bytes = gif.bytes();
    // Copy out of gifenc's internal (possibly larger) buffer before transferring.
    const copy = bytes.slice();
    scope.postMessage({ type: 'done', buffer: copy.buffer, frames: written, bytes: copy.byteLength }, [copy.buffer as ArrayBuffer]);
  } catch (err) {
    scope.postMessage({ type: 'error', message: err instanceof Error ? err.message : 'GIF gagal dibuat.' });
  }
};
