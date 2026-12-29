/**
 * Foto Bareng Virtual — frame-first keepsake postcard composer.
 * Every slot of the host's chosen frame holds a host + guest diptych, then a
 * paper caption strip with names, the host's message, and the date sits below
 * the framed composition. Everything is drawn on a local canvas.
 */
import { ellipsize, fitSize, roundRectPath, setFont, spacedText } from '../frames/draw-utils';
import { ensureFonts, formatDateLong, renderComposition } from '../frames/engine';
import { FRAME_MAP, layoutForFrame } from '../frames/frames';
import type { SongInfo } from '../frames/types';
import { resolveBarengFrameId } from './link';

export const BARENG_WIDTH = 1200;
/** Paper caption strip under the framed composition, in output pixels. */
export const BARENG_CAPTION_HEIGHT = 440;

export interface ComposeBarengOptions {
  hostName: string;
  hostPhoto: string;
  guestName: string;
  guestPhoto: string;
  message: string;
  /** Frame chosen by the host before creating the invitation. */
  frameId?: string;
  date?: Date;
}

const PAPER = '#F4F1EA';
const INK = '#1F2429';
const INK_SOFT = '#2E343A';
const WARM_MUTED = '#6A6157';
const ROSE_DEEP = '#BF8A82';
const CHAMPAGNE_DEEP = '#9A8459';
const RULE = 'rgba(31, 36, 41, 0.14)';

const CAPTION_W = BARENG_WIDTH;
const CAPTION_H = BARENG_CAPTION_HEIGHT;
const CAPTION_MARGIN = 56;
const CAPTION_SONG: SongInfo = { title: 'Lo-fi Posea', artist: 'Posea Studio' };

/** Final postcard size for a frame, so UI copy can stay honest before composing. */
export function barengSizeFor(frameId?: string | null): { width: number; height: number } {
  const frame = FRAME_MAP[resolveBarengFrameId(frameId)];
  const layout = layoutForFrame(frame);
  const compHeight = Math.round((BARENG_WIDTH * layout.height) / layout.width);
  return { width: BARENG_WIDTH, height: compHeight + CAPTION_H };
}

function loadPhoto(src: string | null | undefined): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src || !src.startsWith('data:image/')) {
      resolve(null);
      return;
    }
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
  focusY = 0.32,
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
  const size = Math.max(16, Math.min(w, h) * 0.17);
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
 * Builds one slot's "diptych": host and guest inside the same pose frame,
 * side by side in a wide slot or stacked in a tall slot. The tile matches the
 * slot's aspect ratio so the frame renderer crops nothing when placing it.
 */
async function makePairTile(
  hostSrc: string | null | undefined,
  guestSrc: string | null | undefined,
  slotW: number,
  slotH: number,
): Promise<string | null> {
  const [hostImg, guestImg] = await Promise.all([loadPhoto(hostSrc), loadPhoto(guestSrc)]);
  if (!hostImg && !guestImg) return null;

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
  const gap = Math.max(3, Math.round((sideBySide ? w : h) * 0.014));

  if (sideBySide) {
    const leftW = Math.floor((w - gap) / 2);
    const rightW = w - gap - leftW;
    if (hostImg) drawCover(ctx, hostImg, 0, 0, leftW, h, 0.3);
    else drawMissingHalf(ctx, 0, 0, leftW, h);
    if (guestImg) drawCover(ctx, guestImg, leftW + gap, 0, rightW, h, 0.3);
    else drawMissingHalf(ctx, leftW + gap, 0, rightW, h);
  } else {
    const topH = Math.floor((h - gap) / 2);
    const bottomH = h - gap - topH;
    if (hostImg) drawCover(ctx, hostImg, 0, 0, w, topH, 0.3);
    else drawMissingHalf(ctx, 0, 0, w, topH);
    if (guestImg) drawCover(ctx, guestImg, 0, topH + gap, w, bottomH, 0.3);
    else drawMissingHalf(ctx, 0, topH + gap, w, bottomH);
  }

  try {
    return canvas.toDataURL('image/webp', 0.93);
  } catch {
    return null;
  }
}

/**
 * Returns one pair photo per pose slot of the given frame, ready to hand to
 * the frame renderer or the live HTML preview.
 */
export async function barengPairPhotos(
  hostPhoto: string | null | undefined,
  guestPhoto: string | null | undefined,
  frameId?: string | null,
): Promise<(string | null)[]> {
  const frame = FRAME_MAP[resolveBarengFrameId(frameId)];
  const layout = layoutForFrame(frame);
  return Promise.all(
    layout.slots.map((slot) => makePairTile(hostPhoto, guestPhoto, slot.w, slot.h)),
  );
}

/* ------------------------------------------------------------------ */
/* Paper caption strip                                                 */
/* ------------------------------------------------------------------ */

function drawSparkle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx + r * 0.18, cy - r * 0.18, cx + r, cy);
  ctx.quadraticCurveTo(cx + r * 0.18, cy + r * 0.18, cx, cy + r);
  ctx.quadraticCurveTo(cx - r * 0.18, cy + r * 0.18, cx - r, cy);
  ctx.quadraticCurveTo(cx - r * 0.18, cy - r * 0.18, cx, cy - r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHeart(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, color: string): void {
  const w = size;
  const h = size;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.46);
  ctx.bezierCurveTo(-w * 0.64, h * 0.06, -w * 0.54, -h * 0.44, -w * 0.21, -h * 0.42);
  ctx.bezierCurveTo(-w * 0.07, -h * 0.41, 0, -h * 0.3, 0, -h * 0.2);
  ctx.bezierCurveTo(0, -h * 0.3, w * 0.07, -h * 0.41, w * 0.21, -h * 0.42);
  ctx.bezierCurveTo(w * 0.54, -h * 0.44, w * 0.64, h * 0.06, 0, h * 0.46);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Two overlapping circles: the "bareng" (together) mark, drawn with multiply. */
function drawTogetherMark(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
  ctx.save();
  ctx.fillStyle = '#E3CBC8';
  ctx.beginPath();
  ctx.arc(cx - r * 0.62, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = '#CBD6CA';
  ctx.beginPath();
  ctx.arc(cx + r * 0.62, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = 'rgba(31, 36, 41, 0.22)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx - r * 0.62, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + r * 0.62, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawPaperBase(ctx: CanvasRenderingContext2D, y0: number): void {
  ctx.save();
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, y0, CAPTION_W, CAPTION_H);

  // Soft warm washes keep the paper from looking flat without turning it into a gradient.
  const rose = ctx.createRadialGradient(CAPTION_W - 40, y0, 10, CAPTION_W - 40, y0, 560);
  rose.addColorStop(0, 'rgba(230, 213, 213, 0.42)');
  rose.addColorStop(1, 'rgba(230, 213, 213, 0)');
  ctx.fillStyle = rose;
  ctx.fillRect(0, y0, CAPTION_W, CAPTION_H);

  const sage = ctx.createRadialGradient(20, y0 + CAPTION_H, 10, 20, y0 + CAPTION_H, 620);
  sage.addColorStop(0, 'rgba(216, 224, 216, 0.46)');
  sage.addColorStop(1, 'rgba(216, 224, 216, 0)');
  ctx.fillStyle = sage;
  ctx.fillRect(0, y0, CAPTION_W, CAPTION_H);

  // Thin ink frame on the caption strip, echoing the old postcard border.
  ctx.strokeStyle = 'rgba(31, 36, 41, 0.14)';
  ctx.lineWidth = 2;
  roundRectPath(ctx, 24, y0 + 16, CAPTION_W - 48, CAPTION_H - 32, 34);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(31, 36, 41, 0.06)';
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, 34, y0 + 26, CAPTION_W - 68, CAPTION_H - 52, 26);
  ctx.stroke();
  ctx.restore();
}

function wrapAll(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (!current || ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawHeader(ctx: CanvasRenderingContext2D, date: Date): void {
  // "Bareng" set large in Fraunces, with a hand-placed rose period.
  ctx.save();
  setFont(ctx, 62, 640, 'serif');
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('Bareng', CAPTION_MARGIN, 98);
  const wordW = ctx.measureText('Bareng').width;
  ctx.fillStyle = ROSE_DEEP;
  ctx.beginPath();
  ctx.arc(CAPTION_MARGIN + wordW + 10, 90, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Mono meta line, right aligned.
  ctx.save();
  setFont(ctx, 14.5, 500, 'mono');
  ctx.fillStyle = WARM_MUTED;
  const meta = `POSEA · FOTO BARENG VIRTUAL · ${formatDateLong(date).toUpperCase()}`;
  spacedText(ctx, meta, CAPTION_W - CAPTION_MARGIN, 94, 1.2, 'right');
  ctx.restore();

  // Small together mark on the left of the meta line.
  ctx.save();
  setFont(ctx, 14.5, 500, 'mono');
  const metaW = ctx.measureText(meta).width + Math.max(0, meta.length - 1) * 1.2;
  ctx.restore();
  drawTogetherMark(ctx, CAPTION_W - CAPTION_MARGIN - metaW - 44, 88, 15);

  // Header rule with a short champagne tick.
  ctx.save();
  ctx.strokeStyle = RULE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(CAPTION_MARGIN, 130);
  ctx.lineTo(CAPTION_W - CAPTION_MARGIN, 130);
  ctx.stroke();
  ctx.strokeStyle = CHAMPAGNE_DEEP;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(CAPTION_MARGIN, 130);
  ctx.lineTo(CAPTION_MARGIN + 44, 130);
  ctx.stroke();
  ctx.restore();
}

function drawNames(ctx: CanvasRenderingContext2D, hostName: string, guestName: string): void {
  const colW = 460;

  ctx.save();
  setFont(ctx, 36, 600, 'serif');
  const hostSize = fitSize(ctx, hostName, colW, 36, 600, 'serif', false, 22);
  setFont(ctx, hostSize, 600, 'serif');
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(ellipsize(ctx, hostName, colW), CAPTION_MARGIN, 196);
  ctx.restore();

  ctx.save();
  setFont(ctx, 12.5, 600, 'mono');
  ctx.fillStyle = WARM_MUTED;
  spacedText(ctx, 'TUAN RUMAH', CAPTION_MARGIN, 222, 2.2, 'left');
  ctx.restore();

  ctx.save();
  setFont(ctx, 36, 600, 'serif');
  const guestSize = fitSize(ctx, guestName, colW, 36, 600, 'serif', false, 22);
  setFont(ctx, guestSize, 600, 'serif');
  ctx.fillStyle = INK;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(ellipsize(ctx, guestName, colW), CAPTION_W - CAPTION_MARGIN, 196);
  ctx.restore();

  ctx.save();
  setFont(ctx, 12.5, 600, 'mono');
  ctx.fillStyle = WARM_MUTED;
  spacedText(ctx, 'TAMU', CAPTION_W - CAPTION_MARGIN, 222, 2.2, 'right');
  ctx.restore();

  ctx.save();
  setFont(ctx, 34, 500, 'serif', true);
  ctx.fillStyle = CHAMPAGNE_DEEP;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('&', CAPTION_W / 2, 196);
  ctx.restore();
}

function drawMessage(ctx: CanvasRenderingContext2D, message: string): void {
  const clean = message.replace(/\s+/g, ' ').trim();
  const centerY = 300;

  if (!clean) {
    ctx.save();
    ctx.strokeStyle = 'rgba(31, 36, 41, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(CAPTION_W / 2 - 84, centerY);
    ctx.lineTo(CAPTION_W / 2 - 22, centerY);
    ctx.moveTo(CAPTION_W / 2 + 22, centerY);
    ctx.lineTo(CAPTION_W / 2 + 84, centerY);
    ctx.stroke();
    drawSparkle(ctx, CAPTION_W / 2, centerY, 13, 'rgba(154, 132, 89, 0.82)');
    ctx.restore();
    return;
  }

  ctx.save();
  const quoted = `\u201C${clean}\u201D`;
  const maxWidth = 1000;
  const maxSize = 34;
  const minSize = 24;
  let size = minSize;
  let lines: string[] = [];

  for (let s = maxSize; s >= minSize; s -= 1) {
    setFont(ctx, s, 500, 'serif', true);
    const all = wrapAll(ctx, quoted, maxWidth);
    if (all.length <= 2) {
      size = s;
      lines = all;
      break;
    }
    if (s === minSize) {
      size = minSize;
      const tail = all.slice(1).join(' ');
      lines = [all[0] ?? '', ellipsize(ctx, tail, maxWidth)];
    }
  }
  if (lines.length === 0) lines = [quoted];
  setFont(ctx, size, 500, 'serif', true);

  ctx.fillStyle = INK_SOFT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const lineHeight = Math.round(size * 1.32);
  const firstBaseline = lines.length === 1 ? centerY + Math.round(size * 0.34) : centerY + Math.round(size * 0.34) - Math.round(lineHeight / 2);
  lines.forEach((line, i) => {
    ctx.fillText(line, CAPTION_W / 2, firstBaseline + i * lineHeight);
  });
  ctx.restore();
}

function drawCaptionFooter(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.strokeStyle = RULE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(CAPTION_MARGIN, 374);
  ctx.lineTo(CAPTION_W - CAPTION_MARGIN, 374);
  ctx.stroke();

  const text = 'Dibuat di perangkatmu · tanpa server';
  setFont(ctx, 21, 500, 'sans');
  const textW = ctx.measureText(text).width;
  ctx.fillStyle = WARM_MUTED;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, CAPTION_W / 2, 412);
  drawHeart(ctx, CAPTION_W / 2 - textW / 2 - 24, 404, 15, 'rgba(191, 138, 130, 0.92)');
  ctx.restore();
}

function drawCaptionStrip(
  ctx: CanvasRenderingContext2D,
  y0: number,
  opts: { hostName: string; guestName: string; message: string; date: Date },
): void {
  drawPaperBase(ctx, y0);
  ctx.save();
  ctx.translate(0, y0);
  drawHeader(ctx, opts.date);
  drawNames(ctx, opts.hostName, opts.guestName);
  drawMessage(ctx, opts.message);
  drawCaptionFooter(ctx);
  ctx.restore();
}

/** Composes the finished "bareng" postcard using the host's chosen frame. */
export async function composeBareng(opts: ComposeBarengOptions): Promise<HTMLCanvasElement> {
  await ensureFonts();
  const date = opts.date ?? new Date();
  const frame = FRAME_MAP[resolveBarengFrameId(opts.frameId)];
  const layout = layoutForFrame(frame);
  const photos = await barengPairPhotos(opts.hostPhoto, opts.guestPhoto, frame.id);

  const composition = await renderComposition({
    layout,
    frameId: frame.id,
    paletteId: frame.palettes.includes('putih') ? 'putih' : frame.palettes[0],
    title: frame.sampleTitle,
    filterId: 'original',
    song: CAPTION_SONG,
    photos,
    layers: [],
    customFrame: null,
    width: BARENG_WIDTH,
    date,
  });

  const canvas = document.createElement('canvas');
  canvas.width = BARENG_WIDTH;
  canvas.height = composition.height + CAPTION_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Kanvas tidak didukung peramban ini.');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.drawImage(composition, 0, 0);
  drawCaptionStrip(ctx, composition.height, {
    hostName: opts.hostName.trim() || 'Tuan rumah',
    guestName: opts.guestName.trim() || 'Tamu',
    message: opts.message,
    date,
  });
  return canvas;
}

/** YYYYMMDD stamp for the export filename. */
export function barengFileStamp(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}
