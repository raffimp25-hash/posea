import { renderComposition, type RenderOptions } from '../frames/engine';
import { MONO } from '../frames/draw-utils';
import type { AnyLayout } from '../frames/types';

export type ExportBase = Omit<RenderOptions, 'width'> & {
  liveClips?: string[][];
};

/** Sheet dimensions for a 4×6 inch print at 300 DPI. */
export const SHEET_WIDTH = 1200;
export const SHEET_HEIGHT = 1800;

/** Tall strips are exported at 1200px wide; wider layouts get 1600px. */
export function exportWidthFor(layout: AnyLayout): number {
  return layout.height / layout.width > 1.8 ? 1200 : 1600;
}

export function gifWidthFor(layout: AnyLayout): number {
  const ratio = layout.height / layout.width;
  if (ratio > 2.4) return 300;
  if (ratio > 1.6) return 360;
  return 420;
}

export function renderFinal(base: ExportBase): Promise<HTMLCanvasElement> {
  return renderComposition({ ...base, width: exportWidthFor(base.layout) });
}

export function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/png', quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Peramban gagal membuat berkas gambar.'));
      },
      type,
      quality,
    );
  });
}

export function safeFilename(name: string, fallback = 'posea'): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || fallback;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/* ------------------------------------------------------------------ */
/* Save targets: native Save dialog where available, download link elsewhere */
/* ------------------------------------------------------------------ */
export type SaveTarget =
  | { kind: 'picker'; handle: FileSystemFileHandle }
  | { kind: 'anchor' }
  | { kind: 'cancelled' };

interface SavePickerOptions {
  suggestedName: string;
  types: Array<{ description: string; accept: Record<string, string[]> }>;
}

type PickerWindow = Window & {
  showSaveFilePicker?: (options: SavePickerOptions) => Promise<FileSystemFileHandle>;
};

/**
 * Ask where to save *before* doing heavy work. On Chromium desktop the native
 * Save dialog lets people download PNG, 4×6 sheet, and GIF one after another
 * without the browser's "multiple automatic downloads" block. Browsers
 * without the picker (or calls without a user gesture) fall back to a plain
 * download link, which is what the app used before.
 */
export async function requestSaveTarget(
  suggestedName: string,
  description: string,
  mime: string,
  ext: string,
): Promise<SaveTarget> {
  const picker = typeof window !== 'undefined' ? (window as PickerWindow).showSaveFilePicker : undefined;
  if (typeof picker !== 'function') return { kind: 'anchor' };
  try {
    const handle = await picker.call(window, {
      suggestedName,
      types: [{ description, accept: { [mime]: [ext] } }],
    });
    return { kind: 'picker', handle };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return { kind: 'cancelled' };
    return { kind: 'anchor' };
  }
}

/** Write the finished blob to the chosen file, or download it the classic way. */
export async function saveWithTarget(blob: Blob, filename: string, target: SaveTarget): Promise<void> {
  if (target.kind === 'cancelled') return;
  if (target.kind === 'picker') {
    try {
      const writable = await target.handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return;
    } catch {
      // The chosen location refused the write (drive unplugged, permission revoked) —
      // keep the result reachable with a regular download instead of failing silently.
    }
  }
  downloadBlob(blob, filename);
}

/* ------------------------------------------------------------------ */
/* 4×6 print sheet (1200 × 1800 px, two copies + cut line)             */
/* ------------------------------------------------------------------ */
export function composeSheet(source: HTMLCanvasElement): HTMLCanvasElement {
  const sheet = document.createElement('canvas');
  sheet.width = SHEET_WIDTH;
  sheet.height = SHEET_HEIGHT;
  const ctx = sheet.getContext('2d');
  if (!ctx) throw new Error('Kanvas tidak didukung peramban ini.');

  ctx.fillStyle = '#F4F3EF';
  ctx.fillRect(0, 0, SHEET_WIDTH, SHEET_HEIGHT);

  const padX = 44;
  const padTop = 52;
  const padBottom = 56;
  const gap = 36;
  const colW = (SHEET_WIDTH - padX * 2 - gap) / 2;
  const maxH = SHEET_HEIGHT - padTop - padBottom;
  const scale = Math.min(colW / source.width, maxH / source.height);
  const dw = source.width * scale;
  const dh = source.height * scale;
  const y = padTop + (maxH - dh) / 2;

  const positions = [padX + (colW - dw) / 2, padX + colW + gap + (colW - dw) / 2];

  positions.forEach((x) => {
    ctx.save();
    ctx.shadowColor = 'rgba(31, 36, 41, 0.16)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x, y, dw, dh);
    ctx.restore();
    ctx.drawImage(source, x, y, dw, dh);
  });

  // Cut line between the two copies.
  const cx = SHEET_WIDTH / 2;
  ctx.save();
  ctx.strokeStyle = 'rgba(31, 36, 41, 0.34)';
  ctx.lineWidth = 2;
  ctx.setLineDash([14, 12]);
  ctx.beginPath();
  ctx.moveTo(cx, 26);
  ctx.lineTo(cx, SHEET_HEIGHT - 44);
  ctx.stroke();
  ctx.restore();

  // Small cut marks at top and bottom (kept clear of the footer line).
  ctx.fillStyle = 'rgba(31, 36, 41, 0.5)';
  ctx.fillRect(cx - 26, 14, 52, 2.5);
  ctx.fillRect(cx - 26, SHEET_HEIGHT - 46, 52, 2.5);

  ctx.font = `500 17px ${MONO}`;
  ctx.fillStyle = 'rgba(31, 36, 41, 0.52)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('POSEA · LEMBAR CETAK 4×6 INCI · 1200×1800 PX · POTONG DI TENGAH', cx, SHEET_HEIGHT - 14);

  return sheet;
}

export async function buildSheetBlob(base: ExportBase): Promise<{ blob: Blob; count: number }> {
  const source = await renderComposition({ ...base, width: 1080 });
  const sheet = composeSheet(source);
  const blob = await canvasToBlob(sheet, 'image/png');
  return { blob, count: 2 };
}

/* ------------------------------------------------------------------ */
/* Animated GIF (Foto Live + Slideshow)                                */
/* ------------------------------------------------------------------ */
export type GifStyle = 'live' | 'slideshow';

export interface GifResult {
  blob: Blob;
  width: number;
  height: number;
  frames: number;
  holdMs: number;
  usedCameraLive: boolean;
}

export interface GifOptions {
  style?: GifStyle;
  onProgress?: (done: number, total: number) => void;
  signal?: AbortSignal;
}

function abortError(): Error {
  const err = new Error('Dibatalkan.');
  err.name = 'AbortError';
  return err;
}

const LIVE_MOTION_FRAMES = 14;
const LIVE_MOTION_DELAY_MS = 92;
const LIVE_HOLD_MS = 620;

export interface LivePreviewFrame {
  canvas: HTMLCanvasElement;
  delayMs: number;
}

function liveStepRenderParams(
  base: ExportBase,
  step: number,
  poses: number,
): {
  isFinalFreeze: boolean;
  photosForStep: string[];
  slotZoom: number;
  slotPanX: number;
  slotPanY: number;
} {
  const isFinalFreeze = step === LIVE_MOTION_FRAMES;
  if (isFinalFreeze) {
    return {
      isFinalFreeze: true,
      photosForStep: Array.from({ length: poses }, (_, i) => base.photos?.[i] ?? ''),
      slotZoom: 1,
      slotPanX: 0,
      slotPanY: 0,
    };
  }
  const rawClips = base.liveClips ?? [];
  const progress = step / LIVE_MOTION_FRAMES;
  const ease = 1 - (1 - progress) * (1 - progress) * (1 - progress);
  let anyMissingClip = false;
  const photosForStep = Array.from({ length: poses }, (_, i) => {
    const clip = rawClips[i];
    if (clip && clip.length > 0) {
      const clipIdx = Math.min(clip.length - 1, Math.floor((step / LIVE_MOTION_FRAMES) * clip.length));
      return clip[clipIdx] || base.photos?.[i] || '';
    }
    anyMissingClip = true;
    return base.photos?.[i] ?? '';
  });
  if (anyMissingClip) {
    return {
      isFinalFreeze: false,
      photosForStep,
      slotZoom: 1 + (1 - ease) * 0.09,
      slotPanX: (1 - ease) * 0.14,
      slotPanY: -(1 - ease) * 0.08,
    };
  }
  return {
    isFinalFreeze: false,
    photosForStep,
    slotZoom: 1,
    slotPanX: 0,
    slotPanY: 0,
  };
}

/**
 * Renders a lightweight sequence of canvases for instant real-time Foto Live
 * stage playback on the Result screen, matching the exported GIF timing.
 */
export async function renderLivePreviewFrames(
  base: ExportBase,
  previewWidth = 380,
  signal?: AbortSignal,
): Promise<LivePreviewFrame[]> {
  const poses = base.layout.slots.length;
  const stepCount = LIVE_MOTION_FRAMES + 1;
  const frames: LivePreviewFrame[] = [];
  for (let s = 0; s < stepCount; s++) {
    if (signal?.aborted) throw abortError();
    const p = liveStepRenderParams(base, s, poses);
    const canvas = await renderComposition({
      ...base,
      photos: p.photosForStep,
      width: previewWidth,
      selectedLayerId: null,
      slotZoom: p.slotZoom,
      slotPanX: p.slotPanX,
      slotPanY: p.slotPanY,
    });
    frames.push({ canvas, delayMs: p.isFinalFreeze ? LIVE_HOLD_MS : LIVE_MOTION_DELAY_MS });
  }
  return frames;
}

/**
 * Renders animated GIFs in two styles:
 * - 'live' (default): plays pre-shutter Live Photo motion in every slot (or subtle
 *   ease-out settle motion when photos came from the gallery) before locking onto the
 *   crisp final photo frame, just like iOS Live Photo / Korean photobooths.
 * - 'slideshow': cycles each pose across the frame with soft cross-fade transitions.
 */
export async function buildGif(base: ExportBase, opts: GifOptions = {}): Promise<GifResult> {
  const { signal, onProgress, style = 'live' } = opts;
  const poses = base.layout.slots.length;
  const width = gifWidthFor(base.layout);
  const height = Math.max(2, Math.round((width * base.layout.height) / base.layout.width));

  const buffers: ArrayBuffer[] = [];
  let delays: number[] = [];
  let usedCameraLive = false;
  let totalSteps = poses + poses * 3;
  let holdMs = poses <= 3 ? 1050 : poses <= 4 ? 880 : 720;

  if (style === 'live') {
    holdMs = LIVE_HOLD_MS;
    const rawClips = base.liveClips ?? [];
    usedCameraLive = rawClips.some((c) => Array.isArray(c) && c.length > 0);
    const stepCount = LIVE_MOTION_FRAMES + 1;
    totalSteps = stepCount * 2;

    for (let s = 0; s < stepCount; s++) {
      if (signal?.aborted) throw abortError();
      const p = liveStepRenderParams(base, s, poses);
      const canvas = await renderComposition({
        ...base,
        photos: p.photosForStep,
        width,
        selectedLayerId: null,
        slotZoom: p.slotZoom,
        slotPanX: p.slotPanX,
        slotPanY: p.slotPanY,
      });
      if (signal?.aborted) throw abortError();
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Kanvas tidak didukung peramban ini.');
      const data = ctx.getImageData(0, 0, width, height).data;
      buffers.push(data.buffer as ArrayBuffer);
      delays.push(p.isFinalFreeze ? LIVE_HOLD_MS : LIVE_MOTION_DELAY_MS);
      onProgress?.(s + 1, totalSteps);
    }
  } else {
    const transitionDelayMs = 90;
    const stepCount = poses;
    totalSteps = stepCount + stepCount * 3;
    for (let i = 0; i < poses; i++) {
      if (signal?.aborted) throw abortError();
      const photos: string[] = Array.from({ length: poses }, () => base.photos?.[i] ?? '');
      const canvas = await renderComposition({ ...base, photos, width, layers: [], selectedLayerId: null });
      if (signal?.aborted) throw abortError();
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) throw new Error('Kanvas tidak didukung peramban ini.');
      const data = ctx.getImageData(0, 0, width, height).data;
      buffers.push(data.buffer as ArrayBuffer);
      delays.push(transitionDelayMs);
      onProgress?.(i + 1, totalSteps);
    }
  }

  return new Promise<GifResult>((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const worker = new Worker(new URL('./gif.worker.ts', import.meta.url), { type: 'module' });
    let settled = false;
    const renderDone = style === 'live' ? buffers.length : poses;
    const cleanup = () => {
      worker.onmessage = null;
      worker.onerror = null;
      worker.terminate();
      signal?.removeEventListener('abort', onAbort);
    };
    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(abortError());
    };
    signal?.addEventListener('abort', onAbort, { once: true });

    worker.onmessage = (event: MessageEvent) => {
      const data = event.data as
        | { type: 'progress'; done: number; total: number }
        | { type: 'done'; buffer: ArrayBuffer; frames: number }
        | { type: 'error'; message: string };
      if (data.type === 'progress') {
        onProgress?.(renderDone + data.done, renderDone + data.total);
        return;
      }
      if (settled) return;
      settled = true;
      cleanup();
      if (data.type === 'error') {
        reject(new Error(data.message));
        return;
      }
      resolve({
        blob: new Blob([data.buffer], { type: 'image/gif' }),
        width,
        height,
        frames: data.frames,
        holdMs,
        usedCameraLive,
      });
    };
    worker.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Pembuat GIF berhenti mendadak. Coba lagi dengan foto lebih sedikit.'));
    };

    if (style === 'live') {
      worker.postMessage(
        {
          type: 'encodeSequence',
          width,
          height,
          buffers,
          delays,
          paletteIndex: buffers.length - 1,
          loopCrossfadeMs: 0,
        },
        buffers,
      );
    } else {
      worker.postMessage(
        {
          type: 'encode',
          width,
          height,
          buffers,
          holdMs,
          transitionCount: 2,
          transitionDelayMs: 90,
        },
        buffers,
      );
    }
  });
}

/* ------------------------------------------------------------------ */
/* Web Share                                                           */
/* ------------------------------------------------------------------ */
export function canShareFiles(file: File): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    typeof navigator.share === 'function' &&
    navigator.canShare({ files: [file] })
  );
}

export async function shareFile(file: File, title: string, text: string): Promise<'shared' | 'cancelled'> {
  try {
    await navigator.share({ files: [file], title, text });
    return 'shared';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled';
    throw err;
  }
}

/** Turns a File / Blob into a data URL. */
export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Berkas gagal dibaca.'));
    reader.readAsDataURL(blob);
  });
}

/** Creates a small JPEG preview to keep in on-device history. */
export async function makeHistoryThumb(source: HTMLCanvasElement, maxWidth = 640): Promise<{ dataUrl: string; width: number; height: number }> {
  const scale = Math.min(1, maxWidth / source.width, 1100 / source.height);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(source.width * scale));
  c.height = Math.max(1, Math.round(source.height * scale));
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Kanvas tidak didukung peramban ini.');
  ctx.fillStyle = '#F7F8FA';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(source, 0, 0, c.width, c.height);
  return { dataUrl: c.toDataURL('image/jpeg', 0.84), width: c.width, height: c.height };
}
