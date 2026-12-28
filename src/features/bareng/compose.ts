/**
 * Foto Bareng Virtual — keepsake postcard composer.
 * Draws a 1200×1500 portrait postcard entirely on a local canvas.
 */
import { ellipsize, fitSize, roundRectPath, setFont, spacedText } from '../frames/draw-utils';
import { ensureFonts, formatDateLong } from '../frames/engine';

export const BARENG_WIDTH = 1200;
export const BARENG_HEIGHT = 1500;

export interface ComposeBarengOptions {
  hostName: string;
  hostPhoto: string;
  guestName: string;
  guestPhoto: string;
  message: string;
  date?: Date;
}

const PAPER = '#F4F1EA';
const INK = '#1F2429';
const INK_SOFT = '#2E343A';
const WARM_MUTED = '#6A6157';
const ROSE_DEEP = '#BF8A82';
const CHAMPAGNE_DEEP = '#9A8459';
const RULE = 'rgba(31, 36, 41, 0.16)';

/* Design space is 600×750; the canvas is scaled ×2 to 1200×1500. */
const W = 600;
const H = 750;
const MARGIN = 34;

interface Tile {
  x: number;
  y: number;
  w: number;
  h: number;
}

const TILE_Y = 160;
const TILE_W = (W - MARGIN * 2 - 14) / 2;
const TILE_H = 326;
const TILES: [Tile, Tile] = [
  { x: MARGIN, y: TILE_Y, w: TILE_W, h: TILE_H },
  { x: MARGIN + TILE_W + 14, y: TILE_Y, w: TILE_W, h: TILE_H },
];

function loadPhoto(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src || !src.startsWith('data:image/')) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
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
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(cx - r * 0.62, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + r * 0.62, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawPaper(ctx: CanvasRenderingContext2D, date: Date): void {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);

  // Soft warm washes keep the paper from looking flat without turning it into a gradient.
  const rose = ctx.createRadialGradient(W - 30, 30, 10, W - 30, 30, 300);
  rose.addColorStop(0, 'rgba(230, 213, 213, 0.42)');
  rose.addColorStop(1, 'rgba(230, 213, 213, 0)');
  ctx.fillStyle = rose;
  ctx.fillRect(0, 0, W, H);

  const sage = ctx.createRadialGradient(10, H - 20, 10, 10, H - 20, 320);
  sage.addColorStop(0, 'rgba(216, 224, 216, 0.45)');
  sage.addColorStop(1, 'rgba(216, 224, 216, 0)');
  ctx.fillStyle = sage;
  ctx.fillRect(0, 0, W, H);

  // Thin double ink frame.
  ctx.save();
  ctx.strokeStyle = 'rgba(31, 36, 41, 0.18)';
  ctx.lineWidth = 1.1;
  roundRectPath(ctx, 18, 18, W - 36, H - 36, 24);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(31, 36, 41, 0.07)';
  ctx.lineWidth = 1;
  roundRectPath(ctx, 25, 25, W - 50, H - 50, 19);
  ctx.stroke();
  ctx.restore();

  // Header: "Bareng" set large in Fraunces, with a hand-placed rose period.
  ctx.save();
  setFont(ctx, 60, 640, 'serif');
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('Bareng', 46, 98);
  const wordW = ctx.measureText('Bareng').width;
  ctx.fillStyle = ROSE_DEEP;
  ctx.beginPath();
  ctx.arc(46 + wordW + 9, 91, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Mark + sparkle on the right side of the header.
  drawTogetherMark(ctx, 529, 79, 14.5);
  drawSparkle(ctx, 556, 52, 6.5, CHAMPAGNE_DEEP);
  drawSparkle(ctx, 505, 50, 3.2, 'rgba(154, 132, 89, 0.7)');

  // Mono meta line.
  ctx.save();
  setFont(ctx, 9.4, 500, 'mono');
  ctx.fillStyle = WARM_MUTED;
  const meta = `POSEA · FOTO BARENG VIRTUAL · ${formatDateLong(date).toUpperCase()}`;
  const metaText = ellipsize(ctx, meta, W - MARGIN * 2);
  spacedText(ctx, metaText, 46, 127, 0.95, 'left');
  ctx.restore();

  // Header rule with a tiny champagne tick.
  ctx.save();
  ctx.strokeStyle = RULE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(46, 142);
  ctx.lineTo(W - 46, 142);
  ctx.stroke();
  ctx.strokeStyle = CHAMPAGNE_DEEP;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(46, 142);
  ctx.lineTo(86, 142);
  ctx.stroke();
  ctx.restore();
}

function drawTile(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  tile: Tile,
  tapeColor: string,
  tapeTilt: number,
  initial: string,
): void {
  // Paper print backing with a soft drop shadow.
  ctx.save();
  ctx.shadowColor = 'rgba(31, 36, 41, 0.22)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = '#FCFAF5';
  roundRectPath(ctx, tile.x - 5, tile.y - 5, tile.w + 10, tile.h + 10, 20);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = 'rgba(31, 36, 41, 0.1)';
  ctx.lineWidth = 1;
  roundRectPath(ctx, tile.x - 5, tile.y - 5, tile.w + 10, tile.h + 10, 20);
  ctx.stroke();
  ctx.restore();

  // Photo, cover-cropped inside a rounded window.
  ctx.save();
  roundRectPath(ctx, tile.x, tile.y, tile.w, tile.h, 15);
  ctx.clip();
  if (img) {
    drawCover(ctx, img, tile.x, tile.y, tile.w, tile.h, 0.32);
  } else {
    const fallback = ctx.createLinearGradient(tile.x, tile.y, tile.x + tile.w, tile.y + tile.h);
    fallback.addColorStop(0, '#EAE4D8');
    fallback.addColorStop(1, '#DDD5C6');
    ctx.fillStyle = fallback;
    ctx.fillRect(tile.x, tile.y, tile.w, tile.h);
    ctx.fillStyle = 'rgba(31, 36, 41, 0.34)';
    setFont(ctx, 76, 520, 'serif', true);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initial || '?', tile.x + tile.w / 2, tile.y + tile.h / 2 + 4);
  }
  ctx.restore();

  // Thin ink keyline around the photo.
  ctx.save();
  ctx.strokeStyle = 'rgba(31, 36, 41, 0.24)';
  ctx.lineWidth = 1;
  roundRectPath(ctx, tile.x + 0.5, tile.y + 0.5, tile.w - 1, tile.h - 1, 15);
  ctx.stroke();
  ctx.restore();

  // Washi tape strip across the top edge.
  ctx.save();
  ctx.translate(tile.x + tile.w / 2, tile.y + 1);
  ctx.rotate(tapeTilt);
  ctx.fillStyle = tapeColor;
  ctx.fillRect(-25, -6.5, 50, 13);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.fillRect(-25, -6.5, 50, 2);
  ctx.fillStyle = 'rgba(31, 36, 41, 0.06)';
  ctx.fillRect(-25, 5, 50, 1.5);
  ctx.restore();
}

function drawCaption(ctx: CanvasRenderingContext2D, name: string, role: string, cx: number): void {
  ctx.save();
  setFont(ctx, 22, 600, 'serif');
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const maxW = TILE_W - 14;
  const size = fitSize(ctx, name, maxW, 22, 600, 'serif', false, 13);
  setFont(ctx, size, 600, 'serif');
  ctx.fillText(ellipsize(ctx, name, maxW), cx, 514);
  ctx.restore();

  ctx.save();
  setFont(ctx, 8.6, 600, 'mono');
  ctx.fillStyle = WARM_MUTED;
  ctx.textBaseline = 'alphabetic';
  spacedText(ctx, role.toUpperCase(), cx, 531, 1.5, 'center');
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

function drawQuote(ctx: CanvasRenderingContext2D, message: string): void {
  const clean = message.replace(/\s+/g, ' ').trim();
  if (!clean) {
    // Nothing to quote: leave a quiet little flourish in the reserved space.
    ctx.save();
    ctx.strokeStyle = 'rgba(31, 36, 41, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(252, 592);
    ctx.lineTo(284, 592);
    ctx.moveTo(316, 592);
    ctx.lineTo(348, 592);
    ctx.stroke();
    drawSparkle(ctx, 300, 592, 8, 'rgba(154, 132, 89, 0.8)');
    ctx.restore();
    return;
  }

  ctx.save();
  const quoted = `\u201C${clean}\u201D`;
  const maxWidth = 448;
  const maxSize = 22;
  const minSize = 15;
  let size = minSize;
  let lines: string[] = [];

  // Shrink until the quote fits in two lines; only truncate as a last resort.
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
  if (lines.length === 0) lines = [clean];
  setFont(ctx, size, 500, 'serif', true);

  ctx.fillStyle = INK_SOFT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const lineHeight = Math.round(size * 1.34);
  const firstBaseline = lines.length === 1 ? 594 : 592 - Math.round(lineHeight / 2);
  lines.forEach((line, i) => {
    ctx.fillText(line, W / 2, firstBaseline + i * lineHeight);
  });
  ctx.restore();
}

function drawFooter(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(31, 36, 41, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(46, 674);
  ctx.lineTo(W - 46, 674);
  ctx.stroke();

  setFont(ctx, 11.5, 500, 'sans');
  ctx.fillStyle = WARM_MUTED;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('Dibuat di perangkatmu · tanpa server', W / 2, 699);
  drawHeart(ctx, W / 2 - 118, 695, 7.5, 'rgba(191, 138, 130, 0.9)');
  ctx.restore();
}

/** Composes the finished "bareng" postcard (1200×1500 px). */
export async function composeBareng(opts: ComposeBarengOptions): Promise<HTMLCanvasElement> {
  await ensureFonts();
  const date = opts.date ?? new Date();
  const canvas = document.createElement('canvas');
  canvas.width = BARENG_WIDTH;
  canvas.height = BARENG_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Kanvas tidak didukung peramban ini.');

  const [hostImg, guestImg] = await Promise.all([loadPhoto(opts.hostPhoto), loadPhoto(opts.guestPhoto)]);

  ctx.save();
  ctx.scale(BARENG_WIDTH / W, BARENG_HEIGHT / H);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  drawPaper(ctx, date);

  drawTile(ctx, hostImg, TILES[0], 'rgba(212, 195, 163, 0.84)', -0.045, Array.from(opts.hostName.trim())[0] ?? '');
  drawTile(ctx, guestImg, TILES[1], 'rgba(214, 184, 178, 0.8)', 0.04, Array.from(opts.guestName.trim())[0] ?? '');

  const [hostTile, guestTile] = TILES;
  drawCaption(ctx, opts.hostName.trim() || 'Tuan rumah', 'tuan rumah', hostTile.x + hostTile.w / 2);
  drawCaption(ctx, opts.guestName.trim() || 'Tamu', 'tamu', guestTile.x + guestTile.w / 2);

  // Small italic ampersand between the two captions.
  ctx.save();
  setFont(ctx, 21, 500, 'serif', true);
  ctx.fillStyle = CHAMPAGNE_DEEP;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('&', W / 2, 513);
  ctx.restore();

  // Ornament rule above the quote: heart flanked by two short ink lines.
  ctx.save();
  ctx.strokeStyle = 'rgba(31, 36, 41, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(256, 555);
  ctx.lineTo(290, 555);
  ctx.moveTo(310, 555);
  ctx.lineTo(344, 555);
  ctx.stroke();
  ctx.restore();
  drawHeart(ctx, W / 2, 555, 10, ROSE_DEEP);

  drawQuote(ctx, opts.message);
  drawFooter(ctx);

  ctx.restore();
  return canvas;
}

/** YYYYMMDD stamp for the export filename. */
export function barengFileStamp(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}
