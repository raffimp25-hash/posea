import { ensureFonts, formatDateLong } from '../frames/engine';
import { fitSize, fitText, roundRectPath, setFont, spacedText } from '../frames/draw-utils';

export type LdrResultStyle = 'poster' | 'film' | 'kartu';

export interface LdrResultOptions {
  localPhotos: (string | null)[];
  remotePhotos: (string | null)[];
  localName: string;
  remoteName: string;
  style: LdrResultStyle;
  date?: Date;
}

export const LDR_RESULT_WIDTH = 1200;
export const LDR_RESULT_HEIGHT = 1800;

export const LDR_RESULT_STYLES: ReadonlyArray<{ id: LdrResultStyle; label: string }> = [
  { id: 'poster', label: 'Poster' },
  { id: 'film', label: 'Film' },
  { id: 'kartu', label: 'Kartu' },
];

const POSES = 4;
const PHOTO_W = 440;
const PHOTO_H = 330;
const GAP_X = 24;
const GRID_W = PHOTO_W * 2 + GAP_X;
const GRID_X = (LDR_RESULT_WIDTH - GRID_W) / 2;
const GRID_R = GRID_X + GRID_W;
const ROW_TOP = 208;
const ROW_STEP = 384;
const TOP_META_Y = 64;
const TITLE_BASE_Y = 136;
const NAMES_BASE_Y = 184;
const FOOTER_LINE_Y = 1742;
const FOOTER_TEXT_Y = 1772;
const MISSING_LABEL = 'Pose belum masuk';
const FOOTER_LABEL = 'POSEA · DIPROSES DI PERANGKATMU · TANPA SERVER';

interface LdrPalette {
  bg: string;
  ink: string;
  muted: string;
  accent: string;
  soft: string;
  line: string;
  placeholderBg: string;
  placeholderInk: string;
  radius: number;
  frameStroke: string | null;
  footerText: string;
}

const PALETTES: Record<LdrResultStyle, LdrPalette> = {
  poster: {
    bg: '#F4F1EA',
    ink: '#1F2429',
    muted: '#5F6771',
    accent: '#96605B',
    soft: '#E6D5D5',
    line: 'rgba(31, 36, 41, 0.16)',
    placeholderBg: '#E9E3D8',
    placeholderInk: '#7C7468',
    radius: 10,
    frameStroke: 'rgba(31, 36, 41, 0.14)',
    footerText: '#5F6771',
  },
  film: {
    bg: '#1E2125',
    ink: '#F3F0E9',
    muted: '#A9A7A0',
    accent: '#D4C3A3',
    soft: 'rgba(212, 195, 163, 0.16)',
    line: 'rgba(243, 240, 233, 0.18)',
    placeholderBg: '#2A2E33',
    placeholderInk: '#B5B2AA',
    radius: 8,
    frameStroke: 'rgba(212, 195, 163, 0.52)',
    footerText: '#A9A7A0',
  },
  kartu: {
    bg: '#DCE4DB',
    ink: '#222C26',
    muted: '#4B5A50',
    accent: '#222C26',
    soft: '#C7D4C6',
    line: 'rgba(34, 44, 38, 0.18)',
    placeholderBg: '#CFDCCD',
    placeholderInk: '#44534A',
    radius: 26,
    frameStroke: 'rgba(34, 44, 38, 0.12)',
    footerText: '#3F4E45',
  },
};

/** Suggested download name, mirroring Result page conventions: posea-bilik-ldr-YYYYMMDD.png */
export function ldrResultFilename(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `posea-bilik-ldr-${y}${m}${d}.png`;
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

function cleanName(raw: string, fallback: string): string {
  const value = raw.replace(/\s+/g, ' ').trim();
  return value || fallback;
}

function drawHeart(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, color: string): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(size / 100, size / 100);
  ctx.beginPath();
  ctx.moveTo(0, 34);
  ctx.bezierCurveTo(-58, -6, -42, -52, 0, -24);
  ctx.bezierCurveTo(42, -52, 58, -6, 0, 34);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawSprockets(ctx: CanvasRenderingContext2D, color: string): void {
  ctx.save();
  ctx.fillStyle = color;
  const holeW = 30;
  const holeH = 20;
  const step = 54;
  for (const x of [58, LDR_RESULT_WIDTH - 58 - holeW]) {
    for (let y = 44; y + holeH <= LDR_RESULT_HEIGHT - 44; y += step) {
      roundRectPath(ctx, x, y, holeW, holeH, 6);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawHeader(
  ctx: CanvasRenderingContext2D,
  style: LdrResultStyle,
  p: LdrPalette,
  localName: string,
  remoteName: string,
  date: Date,
): void {
  const left = GRID_X;
  const right = GRID_R;

  if (style === 'poster') {
    ctx.fillStyle = p.soft;
    ctx.fillRect(0, 0, LDR_RESULT_WIDTH, 12);
  }
  if (style === 'kartu') {
    ctx.save();
    ctx.strokeStyle = 'rgba(34, 44, 38, 0.13)';
    ctx.lineWidth = 3;
    roundRectPath(ctx, 26, 26, LDR_RESULT_WIDTH - 52, LDR_RESULT_HEIGHT - 52, 46);
    ctx.stroke();
    ctx.restore();
  }

  ctx.textBaseline = 'alphabetic';
  setFont(ctx, 15, 600, 'mono');
  ctx.fillStyle = style === 'film' ? p.accent : p.muted;
  spacedText(ctx, 'POSEA · BILIK FOTO LDR', left, TOP_META_Y, 2.2, 'left');

  setFont(ctx, 15, 500, 'mono');
  ctx.fillStyle = p.muted;
  spacedText(ctx, formatDateLong(date).toUpperCase(), right, TOP_META_Y, 2.2, 'right');

  const titleSize = 82;
  setFont(ctx, titleSize, 600, 'serif');
  ctx.fillStyle = p.ink;
  ctx.textAlign = 'left';
  const lead = 'Bilik Foto ';
  ctx.fillText(lead, left, TITLE_BASE_Y);
  const leadW = ctx.measureText(lead).width;
  setFont(ctx, titleSize, 500, 'serif', true);
  ctx.fillStyle = style === 'kartu' ? p.ink : p.accent;
  ctx.fillText('LDR', left + leadW, TITLE_BASE_Y);
  const ldrW = ctx.measureText('LDR').width;

  if (style === 'kartu') drawHeart(ctx, left + leadW + ldrW + 32, TITLE_BASE_Y - 28, 30, '#C58C86');

  const names = `${localName} & ${remoteName}`;
  const namesSize = fitSize(ctx, names, GRID_W - 24, 31, 500, 'serif', true, 18);
  setFont(ctx, namesSize, 500, 'serif', true);
  ctx.globalAlpha = style === 'poster' ? 0.82 : 0.94;
  ctx.fillStyle = p.ink;
  ctx.fillText(names, left, NAMES_BASE_Y);
  ctx.globalAlpha = 1;
}

function drawPlaceholder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  p: LdrPalette,
): void {
  ctx.save();
  ctx.fillStyle = p.placeholderBg;
  roundRectPath(ctx, x, y, w, h, p.radius);
  ctx.fill();

  ctx.strokeStyle = p.placeholderInk;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([12, 10]);
  roundRectPath(ctx, x + 7, y + 7, w - 14, h - 14, Math.max(2, p.radius - 5));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.strokeStyle = p.placeholderInk;
  ctx.lineWidth = 3;
  roundRectPath(ctx, cx - 30, cy - 46, 60, 44, 9);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy - 24, 10, 0, Math.PI * 2);
  ctx.stroke();

  setFont(ctx, 19, 600, 'mono');
  ctx.fillStyle = p.placeholderInk;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(MISSING_LABEL, cx, cy + 34);
  ctx.restore();
}

function drawPhotoCell(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  style: LdrResultStyle,
  p: LdrPalette,
): void {
  if (!img) {
    drawPlaceholder(ctx, x, y, PHOTO_W, PHOTO_H, p);
    return;
  }
  ctx.save();
  roundRectPath(ctx, x, y, PHOTO_W, PHOTO_H, p.radius);
  ctx.clip();
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const ir = iw / ih;
  const br = PHOTO_W / PHOTO_H;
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
    sy = Math.max(0, (ih - sh) * 0.36);
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, PHOTO_W, PHOTO_H);
  ctx.restore();

  if (p.frameStroke) {
    ctx.save();
    ctx.strokeStyle = p.frameStroke;
    ctx.lineWidth = style === 'film' ? 2.5 : 2;
    roundRectPath(ctx, x + 1, y + 1, PHOTO_W - 2, PHOTO_H - 2, Math.max(0, p.radius - 1));
    ctx.stroke();
    ctx.restore();
  }
}

function drawFooter(ctx: CanvasRenderingContext2D, p: LdrPalette): void {
  ctx.save();
  ctx.strokeStyle = p.line;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(GRID_X, FOOTER_LINE_Y);
  ctx.lineTo(GRID_R, FOOTER_LINE_Y);
  ctx.stroke();

  setFont(ctx, 15, 600, 'mono');
  ctx.fillStyle = p.footerText;
  ctx.textBaseline = 'alphabetic';
  spacedText(ctx, FOOTER_LABEL, LDR_RESULT_WIDTH / 2, FOOTER_TEXT_Y, 2.4, 'center');
  ctx.restore();
}

/**
 * Composes the shared 1200×1800 keepsake for both people in a room:
 * four rows, local (Kamu) on the left and the partner on the right.
 */
export async function composeLdrResult(opts: LdrResultOptions): Promise<HTMLCanvasElement> {
  await ensureFonts();
  const style: LdrResultStyle = opts.style === 'film' || opts.style === 'kartu' ? opts.style : 'poster';
  const p = PALETTES[style];
  const date = opts.date ?? new Date();
  const localName = cleanName(opts.localName, 'Kamu');
  const remoteName = cleanName(opts.remoteName, 'Teman');

  const canvas = document.createElement('canvas');
  canvas.width = LDR_RESULT_WIDTH;
  canvas.height = LDR_RESULT_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Kanvas tidak didukung peramban ini.');

  const localImgs = await Promise.all(
    Array.from({ length: POSES }, (_, i) => loadPhoto(opts.localPhotos[i])),
  );
  const remoteImgs = await Promise.all(
    Array.from({ length: POSES }, (_, i) => loadPhoto(opts.remotePhotos[i])),
  );

  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, LDR_RESULT_WIDTH, LDR_RESULT_HEIGHT);

  if (style === 'film') drawSprockets(ctx, 'rgba(243, 240, 233, 0.14)');
  drawHeader(ctx, style, p, localName, remoteName, date);

  for (let k = 0; k < POSES; k++) {
    const y = ROW_TOP + k * ROW_STEP;
    drawPhotoCell(ctx, localImgs[k], GRID_X, y, style, p);
    drawPhotoCell(ctx, remoteImgs[k], GRID_X + PHOTO_W + GAP_X, y, style, p);

    const capY = y + PHOTO_H + 30;
    ctx.textBaseline = 'alphabetic';
    setFont(ctx, 17, 600, 'mono');
    ctx.fillStyle = style === 'kartu' ? p.ink : p.accent;
    ctx.textAlign = 'left';
    ctx.fillText(`Pose ${k + 1}`, GRID_X + 2, capY);
    fitText(ctx, `Kamu · ${remoteName}`, GRID_R - 2, capY, 380, 15, 500, 'mono', {
      color: p.muted,
      align: 'right',
      min: 11,
    });
  }

  drawFooter(ctx, p);
  return canvas;
}
