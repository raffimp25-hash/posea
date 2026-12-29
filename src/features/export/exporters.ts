import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { renderComposition, type RenderOptions } from '../frames/engine';
import { MONO } from '../frames/draw-utils';
import type { AnyLayout } from '../frames/types';

export type ExportBase = Omit<RenderOptions, 'width'> & {
  liveClips?: string[][];
};

/** Sheet dimensions for a 4×6 inch print at 300 DPI. */
export const SHEET_WIDTH = 1200;
export const SHEET_HEIGHT = 1800;

/** Tall strips are exported at 1500px wide; wider layouts get 1800px (1:1 with HD WebP frames). */
export function exportWidthFor(layout: AnyLayout): number {
  return layout.height / layout.width > 1.8 ? 1500 : 1800;
}

/** MP4 widths: tall strips stay narrow, wider layouts get more pixels. */
export function videoWidthFor(layout: AnyLayout): number {
  const ratio = layout.height / layout.width;
  if (ratio > 2.4) return 420;
  if (ratio > 1.6) return 480;
  return 540;
}

export function renderFinal(base: ExportBase): Promise<HTMLCanvasElement> {
  return renderComposition({ ...base, width: exportWidthFor(base.layout) });
}

export const EXPORT_IMAGE_MIME = 'image/webp';
export const EXPORT_IMAGE_QUALITY = 0.94;

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  type = EXPORT_IMAGE_MIME,
  quality: number | undefined = type === 'image/png' ? undefined : EXPORT_IMAGE_QUALITY,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob);
          return;
        }
        if (type === 'image/webp') {
          canvas.toBlob(
            (fallback) => {
              if (fallback) resolve(fallback);
              else reject(new Error('Peramban gagal membuat berkas gambar.'));
            },
            'image/png',
          );
          return;
        }
        reject(new Error('Peramban gagal membuat berkas gambar.'));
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
 * Save dialog lets people download PNG, 4×6 sheet, and MP4 one after another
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
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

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
  const source = await renderComposition({ ...base, width: exportWidthFor(base.layout) });
  const sheet = composeSheet(source);
  const blob = await canvasToBlob(sheet, EXPORT_IMAGE_MIME, EXPORT_IMAGE_QUALITY);
  return { blob, count: 2 };
}

/* ------------------------------------------------------------------ */
/* Animated MP4 (Foto Live + Slideshow)                                */
/* ------------------------------------------------------------------ */
export type VideoStyle = 'live' | 'slideshow';

export interface VideoResult {
  blob: Blob;
  width: number;
  height: number;
  frames: number;
  durationMs: number;
  holdMs: number;
  usedCameraLive: boolean;
}

export interface VideoOptions {
  style?: VideoStyle;
  onProgress?: (done: number, total: number) => void;
  signal?: AbortSignal;
}

function abortError(): Error {
  const err = new Error('Dibatalkan.');
  err.name = 'AbortError';
  return err;
}

const VIDEO_FPS = 30;
const LIVE_MOTION_FRAMES = 14;
const LIVE_MOTION_DELAY_MS = 92;
const LIVE_HOLD_MS = 620;
const SLIDESHOW_TRANSITION_COUNT = 3;
const SLIDESHOW_TRANSITION_MS = 90;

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
 * stage playback on the Result screen, matching the exported MP4 timing.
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

function framesForMs(ms: number): number {
  return Math.max(1, Math.round((ms / 1000) * VIDEO_FPS));
}

async function pickAvcConfig(width: number, height: number, bitrate: number): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42001f', 'avc1.42001e']) {
    const config: VideoEncoderConfig = {
      codec,
      width,
      height,
      bitrate,
      framerate: VIDEO_FPS,
      avc: { format: 'avc' },
    };
    try {
      const support = await VideoEncoder.isConfigSupported(config);
      if (support.supported) return support.config ?? config;
    } catch {
      // Coba kandidat codec berikutnya.
    }
  }
  return null;
}

async function renderVideoStep(
  base: ExportBase,
  photos: string[],
  width: number,
  height: number,
  extra: Partial<Pick<RenderOptions, 'layers' | 'slotZoom' | 'slotPanX' | 'slotPanY'>> = {},
): Promise<HTMLCanvasElement> {
  const rendered = await renderComposition({ ...base, ...extra, photos, width, selectedLayerId: null });
  if (rendered.width === width && rendered.height === height) return rendered;
  // H.264 butuh dimensi genap; gambar ulang kanvas ganjil ke kanvas target.
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Kanvas tidak didukung peramban ini.');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(rendered, 0, 0, rendered.width, rendered.height, 0, 0, width, height);
  return canvas;
}

/**
 * Renders a silent H.264 MP4 at a constant 30 fps with WebCodecs + mp4-muxer
 * in two styles:
 * - 'live' (default): plays pre-shutter Live Photo motion in every slot (or subtle
 *   ease-out settle motion when photos came from the gallery) before locking onto the
 *   crisp final photo frame, just like iOS Live Photo / Korean photobooths.
 * - 'slideshow': cycles each pose across the frame with soft cross-fade transitions.
 */
export async function buildMp4(base: ExportBase, opts: VideoOptions = {}): Promise<VideoResult> {
  const { signal, onProgress, style = 'live' } = opts;
  const poses = base.layout.slots.length;
  const width = videoWidthFor(base.layout);
  const height = Math.max(2, Math.round((width * base.layout.height) / base.layout.width / 2) * 2);
  const bitrate = Math.min(4_000_000, Math.max(1_200_000, Math.round(width * height * 4.5)));

  if (signal?.aborted) throw abortError();
  const config = await pickAvcConfig(width, height, bitrate);
  if (!config) {
    throw new Error(
      'Peramban ini belum bisa membuat MP4 (butuh WebCodecs H.264). Coba Chrome, Edge, atau Safari terbaru.',
    );
  }

  // 1. Render every distinct step, then lay it out on a constant 30 fps timeline.
  const timeline: HTMLCanvasElement[] = [];
  let usedCameraLive = false;
  let holdMs: number;
  let renderSteps: number;
  let totalFrames: number;
  let total: number;

  if (style === 'live') {
    holdMs = LIVE_HOLD_MS;
    usedCameraLive = (base.liveClips ?? []).some((c) => Array.isArray(c) && c.length > 0);
    const stepCount = LIVE_MOTION_FRAMES + 1;
    renderSteps = stepCount;
    totalFrames = LIVE_MOTION_FRAMES * framesForMs(LIVE_MOTION_DELAY_MS) + framesForMs(LIVE_HOLD_MS);
    total = stepCount + totalFrames;
    for (let s = 0; s < stepCount; s++) {
      if (signal?.aborted) throw abortError();
      const p = liveStepRenderParams(base, s, poses);
      const canvas = await renderVideoStep(base, p.photosForStep, width, height, {
        slotZoom: p.slotZoom,
        slotPanX: p.slotPanX,
        slotPanY: p.slotPanY,
      });
      const count = framesForMs(p.isFinalFreeze ? LIVE_HOLD_MS : LIVE_MOTION_DELAY_MS);
      for (let n = 0; n < count; n++) timeline.push(canvas);
      onProgress?.(s + 1, total);
    }
  } else {
    holdMs = poses <= 3 ? 1050 : poses <= 4 ? 880 : 720;
    renderSteps = poses;
    const holdFrames = framesForMs(holdMs);
    const transitionFrames = framesForMs(SLIDESHOW_TRANSITION_MS);
    totalFrames = poses * (holdFrames + SLIDESHOW_TRANSITION_COUNT * transitionFrames);
    total = poses + totalFrames;
    const poseCanvases: HTMLCanvasElement[] = [];
    for (let i = 0; i < poses; i++) {
      if (signal?.aborted) throw abortError();
      const photos: string[] = Array.from({ length: poses }, () => base.photos?.[i] ?? '');
      const canvas = await renderVideoStep(base, photos, width, height, { layers: [] });
      poseCanvases.push(canvas);
      onProgress?.(i + 1, total);
    }
    for (let i = 0; i < poses; i++) {
      const from = poseCanvases[i];
      const to = poseCanvases[(i + 1) % poses];
      for (let n = 0; n < holdFrames; n++) timeline.push(from);
      for (let t = 1; t <= SLIDESHOW_TRANSITION_COUNT; t++) {
        const blended = document.createElement('canvas');
        blended.width = width;
        blended.height = height;
        const ctx = blended.getContext('2d');
        if (!ctx) throw new Error('Kanvas tidak didukung peramban ini.');
        ctx.drawImage(from, 0, 0);
        ctx.globalAlpha = t / (SLIDESHOW_TRANSITION_COUNT + 1);
        ctx.drawImage(to, 0, 0);
        for (let n = 0; n < transitionFrames; n++) timeline.push(blended);
      }
    }
  }

  if (timeline.length === 0) throw new Error('Tidak ada foto untuk dibuat video.');

  // 2. Encode H.264 and mux into a regular MP4 with the index up front (fast start).
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: { codec: 'avc', width, height, frameRate: VIDEO_FPS },
    fastStart: 'in-memory',
  });
  const encState: { error: Error | null } = { error: null };
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (err) => {
      encState.error = err instanceof Error ? err : new Error(String(err));
    },
  });
  encoder.configure(config);

  const encodeFailed = () =>
    new Error('Video MP4 gagal dikodekan di peramban ini. Coba muat ulang halaman atau pakai peramban lain.');

  try {
    for (let i = 0; i < timeline.length; i++) {
      if (signal?.aborted) throw abortError();
      if (encState.error) throw encodeFailed();
      const timestamp = Math.round((i * 1_000_000) / VIDEO_FPS);
      const nextTimestamp = Math.round(((i + 1) * 1_000_000) / VIDEO_FPS);
      const frame = new VideoFrame(timeline[i], { timestamp, duration: nextTimestamp - timestamp });
      encoder.encode(frame, { keyFrame: i % VIDEO_FPS === 0 });
      frame.close();
      onProgress?.(renderSteps + i + 1, total);
      while (encoder.encodeQueueSize > 6) {
        if (signal?.aborted) throw abortError();
        await new Promise<void>((resolve) => window.setTimeout(resolve, 6));
      }
    }
    if (signal?.aborted) throw abortError();
    await encoder.flush();
    if (encState.error) throw encodeFailed();
  } catch (err) {
    try {
      encoder.close();
    } catch {
      // Encoder sudah berhenti.
    }
    throw err;
  }
  encoder.close();
  muxer.finalize();

  return {
    blob: new Blob([target.buffer], { type: 'video/mp4' }),
    width,
    height,
    frames: totalFrames,
    durationMs: Math.round((totalFrames * 1000) / VIDEO_FPS),
    holdMs,
    usedCameraLive,
  };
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

/** Creates a lightweight WebP preview to keep in on-device history. */
export async function makeHistoryThumb(source: HTMLCanvasElement, maxWidth = 640): Promise<{ dataUrl: string; width: number; height: number }> {
  const scale = Math.min(1, maxWidth / source.width, 1100 / source.height);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(source.width * scale));
  c.height = Math.max(1, Math.round(source.height * scale));
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Kanvas tidak didukung peramban ini.');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#F7F8FA';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(source, 0, 0, c.width, c.height);
  return { dataUrl: c.toDataURL('image/webp', 0.88), width: c.width, height: c.height };
}
