import { ensureFonts, renderComposition } from '../frames/engine';
import { FRAME_MAP, layoutForFrame } from '../frames/frames';
import type { SongInfo } from '../frames/types';
import { resolveLdrFrameId } from './signaling';

export interface LdrResultOptions {
  localPhotos: (string | null)[];
  remotePhotos: (string | null)[];
  localName: string;
  remoteName: string;
  /** Frame chosen by the host before opening the room. */
  frameId: string | null;
  date?: Date;
}

export const LDR_RESULT_WIDTH = 1500;

const RESULT_SONG: SongInfo = { title: 'Lo-fi Posea', artist: 'Posea Studio' };

/** Suggested download name, mirroring Result page conventions: posea-bilik-ldr-YYYYMMDD.webp */
export function ldrResultFilename(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `posea-bilik-ldr-${y}${m}${d}.webp`;
}

function loadPhoto(src: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img.naturalWidth > 0 && img.naturalHeight > 0 ? img : null);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  focusY = 0.36,
): void {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const ir = iw / ih;
  const br = w / h;
  let sw: number;
  let sh: number;
  let sx: number;
  let sy: number;
  if (ir > br) {
    sh = ih;
    sw = ih * br;
    sx = (iw - sw) / 2;
    sy = 0;
  } else {
    sw = iw;
    sh = iw / br;
    sx = 0;
    sy = Math.max(0, (ih - sh) * focusY);
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function drawMissingHalf(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.save();
  ctx.fillStyle = '#E9E3D8';
  ctx.fillRect(x, y, w, h);
  const cx = x + w / 2;
  const cy = y + h / 2;
  const size = Math.max(18, Math.min(w, h) * 0.16);
  ctx.strokeStyle = 'rgba(95, 103, 113, 0.55)';
  ctx.lineWidth = Math.max(2, size * 0.09);
  ctx.lineJoin = 'round';
  ctx.strokeRect(cx - size, cy - size * 0.72, size * 2, size * 1.44);
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/**
 * Builds one slot's "diptych": both people in the same pose side by side when
 * the slot is wide, or stacked when it is tall. The composite matches the
 * slot's aspect ratio so the engine crops nothing when placing it.
 */
async function makePairTile(
  localSrc: string | null | undefined,
  remoteSrc: string | null | undefined,
  slotW: number,
  slotH: number,
): Promise<string | null> {
  const [localImg, remoteImg] = await Promise.all([loadPhoto(localSrc), loadPhoto(remoteSrc)]);
  if (!localImg && !remoteImg) return null;

  const aspect = slotW / slotH;
  let w = Math.max(96, Math.min(1600, Math.round(slotW * 2.4)));
  let h = Math.max(96, Math.round(w / aspect));
  if (h > 1600) {
    h = 1600;
    w = Math.max(96, Math.round(h * aspect));
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.fillStyle = '#F7F4EE';
  ctx.fillRect(0, 0, w, h);

  const sideBySide = aspect >= 1;
  const gap = Math.max(3, Math.round((sideBySide ? w : h) * 0.012));

  if (sideBySide) {
    const halfW = Math.floor((w - gap) / 2);
    const rightW = w - gap - halfW;
    if (localImg) drawCover(ctx, localImg, 0, 0, halfW, h);
    else drawMissingHalf(ctx, 0, 0, halfW, h);
    if (remoteImg) drawCover(ctx, remoteImg, halfW + gap, 0, rightW, h);
    else drawMissingHalf(ctx, halfW + gap, 0, rightW, h);
  } else {
    const halfH = Math.floor((h - gap) / 2);
    const bottomH = h - gap - halfH;
    if (localImg) drawCover(ctx, localImg, 0, 0, w, halfH, 0.3);
    else drawMissingHalf(ctx, 0, 0, w, halfH);
    if (remoteImg) drawCover(ctx, remoteImg, 0, halfH + gap, w, bottomH, 0.3);
    else drawMissingHalf(ctx, 0, halfH + gap, w, bottomH);
  }

  try {
    return canvas.toDataURL('image/webp', 0.93);
  } catch {
    return null;
  }
}

/**
 * Composes the shared keepsake in the host's chosen frame. Every slot of the
 * frame holds that pose's diptych (Kamu + Teman), then the frame overlay and
 * finishing layers are applied by the shared frame renderer at 1200 px wide.
 */
export async function composeLdrResult(opts: LdrResultOptions): Promise<HTMLCanvasElement> {
  await ensureFonts();
  const frame = FRAME_MAP[resolveLdrFrameId(opts.frameId)];
  const layout = layoutForFrame(frame);
  const slotCount = layout.slots.length;

  const pairPhotos = await Promise.all(
    layout.slots.map((slot, i) => makePairTile(opts.localPhotos[i], opts.remotePhotos[i], slot.w, slot.h)),
  );

  return renderComposition({
    layout,
    frameId: frame.id,
    paletteId: frame.palettes.includes('putih') ? 'putih' : frame.palettes[0],
    title: frame.sampleTitle,
    filterId: 'original',
    song: RESULT_SONG,
    photos: Array.from({ length: slotCount }, (_, i) => pairPhotos[i] ?? null),
    layers: [],
    customFrame: null,
    width: LDR_RESULT_WIDTH,
    date: opts.date ?? new Date(),
  });
}
