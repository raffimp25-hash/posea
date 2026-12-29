/**
 * Shared frame + newspaper helpers for the "Foto Kita Blur" booth.
 *
 * - drawVideoCover(): one place that draws a webcam frame with cover-cropping,
 *   optional mirror and the booth's sharp/blur Canvas 2D filter.
 * - composeNewspaper(): builds the final "FOTO KITA BLUR" front page
 *   (portrait 1200×1800, landscape 1600×1080) with two photo tiles, captions,
 *   date line and newsprint grain. Fonts are awaited via ensureFonts() first.
 */
import { ensureFonts } from '../frames/engine';
import { MONO, SANS, SERIF, fitSize, seeded, spacedText } from '../frames/draw-utils';

export type BlurOrientation = 'portrait' | 'landscape';
export type PoseTag = 'blur' | 'sharp';

/** Canvas 2D filter strings used for every live frame and captured pose. */
export const SHARP_FILTER = 'brightness(1.04) saturate(1.08) contrast(1.02)';
export const BLUR_FILTER = 'blur(16px) brightness(1.06) saturate(1.14)';

/** Preview canvas resolution (portrait ≈ 3:4, landscape ≈ 4:3). */
export const PREVIEW_SIZE: Record<BlurOrientation, { width: number; height: number }> = {
  portrait: { width: 720, height: 960 },
  landscape: { width: 960, height: 720 },
};

/** Captured pose resolution: 1200 px wide portrait, 1400 px wide landscape. */
export const CAPTURE_SIZE: Record<BlurOrientation, { width: number; height: number }> = {
  portrait: { width: 1200, height: 1600 },
  landscape: { width: 1400, height: 1050 },
};

/** Final newspaper canvas sizes. */
export const NEWS_SIZE: Record<BlurOrientation, { width: number; height: number }> = {
  portrait: { width: 1200, height: 1800 },
  landscape: { width: 1600, height: 1080 },
};

export const MASTHEAD = 'FOTO KITA BLUR';
export const EDITION_LABEL = 'EDISI BLUR';

const INK = '#1f2429';
const PAPER = '#f2eee4';
const MUTED = '#575b5d';
const CHAMPAGNE = '#d4c3a3';

/** True when the browser implements the Canvas 2D `filter` property. */
export function supportsCanvasFilter(): boolean {
  try {
    const probe = document.createElement('canvas').getContext('2d');
    return !!probe && typeof (probe as CanvasRenderingContext2D & { filter?: unknown }).filter === 'string';
  } catch {
    return false;
  }
}

/** YYYY-MM-DD in local time, used in download filenames. */
export function fileDateStamp(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface VideoCoverOptions {
  /** Mirror horizontally (selfie view). Defaults to false. */
  mirror?: boolean;
  /** Canvas 2D filter string, or null/undefined for an unfiltered draw. */
  filter?: string | null;
  /** Where to anchor a vertical crop (0 = top, 0.5 = middle). Defaults to 0.42. */
  focusY?: number;
}

/**
 * Draws `video` into the target rectangle with object-fit: cover semantics,
 * optional mirroring and an optional Canvas 2D filter. Returns false when the
 * video has no frame yet.
 */
export function drawVideoCover(
  ctx: CanvasRenderingContext2D,
  video: HTMLVideoElement,
  targetW: number,
  targetH: number,
  opts: VideoCoverOptions = {},
): boolean {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh || targetW <= 0 || targetH <= 0) return false;
  const sourceRatio = vw / vh;
  const targetRatio = targetW / targetH;
  let sx: number;
  let sy: number;
  let sw: number;
  let sh: number;
  if (sourceRatio > targetRatio) {
    sh = vh;
    sw = vh * targetRatio;
    sx = (vw - sw) / 2;
    sy = 0;
  } else {
    sw = vw;
    sh = vw / targetRatio;
    sx = 0;
    sy = Math.max(0, (vh - sh) * (opts.focusY ?? 0.42));
  }
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (opts.mirror) {
    ctx.translate(targetW, 0);
    ctx.scale(-1, 1);
  }
  if (opts.filter) ctx.filter = opts.filter;
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, targetW, targetH);
  ctx.restore();
  return true;
}

export interface NewspaperInput {
  /** Two photos as data URLs / object URLs, or already-loaded images. */
  photos: [string | HTMLImageElement, string | HTMLImageElement];
  /** Whether each pose was captured blurry or sharp. */
  tags: [PoseTag, PoseTag];
  orientation: BlurOrientation;
  date?: Date;
  /** Masthead text; defaults to "FOTO KITA BLUR". */
  masthead?: string;
}

export function poseWord(tag: PoseTag): 'blur' | 'tajam' {
  return tag === 'blur' ? 'blur' : 'tajam';
}

export function headlineFor(tags: [PoseTag, PoseTag]): string {
  const [a, b] = tags;
  if (a === 'blur' && b === 'blur') return 'Dua-duanya melembut.';
  if (a === 'sharp' && b === 'sharp') return 'Dua-duanya tajam.';
  return a === 'sharp' ? 'Tajam dulu, lalu melembut.' : 'Melembut dulu, lalu tajam.';
}

function poseSummary(tags: [PoseTag, PoseTag]): string {
  const [a, b] = tags;
  if (a === 'blur' && b === 'blur') return 'Kedua pose tampil melembut.';
  if (a === 'sharp' && b === 'sharp') return 'Kedua pose tampil tajam.';
  return a === 'sharp' ? 'Pose pertama tajam, pose kedua melembut.' : 'Pose pertama melembut, pose kedua tajam.';
}

function loadPhoto(src: string | HTMLImageElement): Promise<HTMLImageElement> {
  if (typeof src !== 'string') return Promise.resolve(src);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Salah satu foto pose gagal dimuat untuk disusun.'));
    img.src = src;
  });
}

function measureSpaced(ctx: CanvasRenderingContext2D, text: string, spacing: number): number {
  let width = 0;
  for (const ch of [...text]) width += ctx.measureText(ch).width + spacing;
  return Math.max(0, width - spacing);
}

function rule(ctx: CanvasRenderingContext2D, x1: number, x2: number, y: number, width: number, color = INK): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x2, y);
  ctx.stroke();
  ctx.restore();
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  focusY = 0.4,
): void {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const ir = iw / ih;
  const br = w / h;
  let sx: number;
  let sy: number;
  let sw: number;
  let sh: number;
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

/** Small boxed sans/mono tag, e.g. BLUR! (solid ink) or TAJAM (outlined). */
function drawTagBox(
  ctx: CanvasRenderingContext2D,
  label: string,
  x: number,
  top: number,
  opts: { align: 'left' | 'right'; filled: boolean },
): void {
  ctx.save();
  ctx.font = `600 9.5px ${MONO}`;
  ctx.textBaseline = 'alphabetic';
  const spacing = 1.2;
  const textWidth = measureSpaced(ctx, label, spacing);
  const padX = 8;
  const width = textWidth + padX * 2;
  const height = 20;
  const left = opts.align === 'right' ? x - width : x;
  if (opts.filled) {
    ctx.fillStyle = INK;
    ctx.fillRect(left, top, width, height);
    ctx.fillStyle = PAPER;
  } else {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    ctx.strokeRect(left + 0.65, top + 0.65, width - 1.3, height - 1.3);
    ctx.fillStyle = INK;
  }
  spacedText(ctx, label, left + padX, top + 13.7, spacing, 'left');
  ctx.restore();
}

/** Rubber-stamp mark placed on top of a blurry pose. */
function drawStamp(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  label: string,
  angle: number,
  size = 11,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.font = `600 ${size}px ${MONO}`;
  ctx.textBaseline = 'alphabetic';
  const spacing = 1.6;
  const textWidth = measureSpaced(ctx, label, spacing);
  const w = textWidth + 22;
  const h = 27;
  ctx.fillStyle = 'rgba(242, 238, 228, 0.92)';
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = INK;
  spacedText(ctx, label, 0, 4, spacing, 'center');
  ctx.restore();
}

/** Faint paper mottling + fibres drawn over the whole page for a newsprint feel. */
function drawNewsprintGrain(ctx: CanvasRenderingContext2D, w: number, h: number, seedText: string): void {
  const rand = seeded(seedText);
  ctx.save();
  for (let i = 0; i < 26; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 18 + rand() * 52;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(212, 195, 163, 0.055)' : 'rgba(31, 36, 41, 0.02)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 560; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const dark = rand() > 0.42;
    ctx.fillStyle = dark ? 'rgba(31, 36, 41, 0.045)' : 'rgba(255, 255, 255, 0.16)';
    const s = 0.7 + rand() * 1.5;
    ctx.fillRect(x, y, s, s * (0.5 + rand()));
  }
  ctx.restore();
}

function wrapPlain(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth || !line) {
      line = test;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Body copy column in serif with a two-line drop cap. Returns the next free baseline. */
function drawDropCapColumn(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  firstBaseline: number,
  width: number,
  lineHeight: number,
  maxLines: number,
): number {
  const clean = text.trim();
  if (!clean) return firstBaseline;
  const first = clean[0];
  const rest = clean.slice(1);
  ctx.save();
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  const capSize = 40;
  ctx.font = `700 ${capSize}px ${SERIF}`;
  const capW = ctx.measureText(first).width;
  // Cap top sits on the first line's cap height; baseline extends over two lines.
  ctx.fillText(first, x, firstBaseline - 9 + capSize * 0.7);

  ctx.font = `500 12.5px ${SERIF}`;
  const words = rest.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  let lineIndex = 0;
  for (const word of words) {
    const indent = lineIndex < 2 ? capW + 4.5 : 0;
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width <= width - indent || !line) {
      line = test;
    } else {
      lines.push(line);
      line = word;
      lineIndex += 1;
    }
  }
  if (line) lines.push(line);

  const count = Math.min(lines.length, maxLines);
  for (let i = 0; i < count; i++) {
    const indent = i < 2 ? capW + 4.5 : 0;
    ctx.fillText(lines[i], x + indent, firstBaseline + i * lineHeight);
  }
  ctx.restore();
  return firstBaseline + count * lineHeight;
}

/** Plain body copy column in serif. Returns the next free baseline. */
function drawBodyColumn(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  firstBaseline: number,
  width: number,
  lineHeight: number,
  maxLines: number,
): number {
  ctx.save();
  ctx.font = `500 12.5px ${SERIF}`;
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const lines = wrapPlain(ctx, text, width);
  const count = Math.min(lines.length, maxLines);
  for (let i = 0; i < count; i++) ctx.fillText(lines[i], x, firstBaseline + i * lineHeight);
  ctx.restore();
  return firstBaseline + count * lineHeight;
}

/* ------------------------------------------------------------------ */
/* Portrait front page · 600 × 900 design units (×2 = 1200 × 1800 px)  */
/* ------------------------------------------------------------------ */
function drawPortrait(
  ctx: CanvasRenderingContext2D,
  a: HTMLImageElement,
  b: HTMLImageElement,
  tags: [PoseTag, PoseTag],
  masthead: string,
  dateText: string,
): void {
  const W = 600;
  const M = 36;
  const gap = 24;

  // Top strip
  ctx.font = `600 8.5px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.textBaseline = 'alphabetic';
  spacedText(ctx, 'POSEA · KABAR SORE DARI STUDIO RUMAHAN', M, 33, 1.1, 'left');
  spacedText(ctx, 'GRATIS · TANPA UNGGAHAN', W - M, 33, 1.1, 'right');
  rule(ctx, M, W - M, 42, 1, INK);

  // Masthead in Fraunces
  const mSize = fitSize(ctx, masthead, W - M * 2, 86, 700, 'serif', false, 34);
  ctx.font = `700 ${mSize}px ${SERIF}`;
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.fillText(masthead, W / 2, 112);
  ctx.textAlign = 'left';
  ctx.font = `italic 500 13px ${SERIF}`;
  ctx.fillStyle = MUTED;
  ctx.textAlign = 'center';
  ctx.fillText('Catatan ringan soal wajah, jari, dan sore yang melembut.', W / 2, 136);
  ctx.textAlign = 'left';
  rule(ctx, M, W - M, 150, 3, INK);
  rule(ctx, M, W - M, 156.5, 1, INK);

  // Dateline + champagne edition box
  ctx.font = `600 8.8px ${MONO}`;
  ctx.fillStyle = INK;
  spacedText(ctx, dateText.toUpperCase(), M, 176, 0.7, 'left');
  ctx.font = `600 8.8px ${MONO}`;
  const edLabel = EDITION_LABEL;
  const edTextW = measureSpaced(ctx, edLabel, 1.1);
  const edW = edTextW + 18;
  ctx.fillStyle = CHAMPAGNE;
  ctx.fillRect(W - M - edW, 163, edW, 18);
  ctx.fillStyle = INK;
  spacedText(ctx, edLabel, W - M - edW + 9, 175.5, 1.1, 'left');
  rule(ctx, M, W - M, 190, 1, 'rgba(31, 36, 41, 0.45)');

  // Headline
  const headline = headlineFor(tags);
  const hSize = fitSize(ctx, headline, W - M * 2, 31, 500, 'serif', true, 21);
  ctx.font = `italic 500 ${hSize}px ${SERIF}`;
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.fillText(headline, W / 2, 228);
  ctx.textAlign = 'left';
  rule(ctx, M, W - M, 246, 1, INK);

  // Two photo tiles side by side (3:4)
  const colW = (W - M * 2 - gap) / 2;
  const photoH = (colW * 4) / 3;
  const y = 264;
  const xs = [M, M + colW + gap];
  const images = [a, b];
  for (let i = 0; i < 2; i++) {
    const x = xs[i];
    const tag = tags[i];
    drawImageCover(ctx, images[i], x, y, colW, photoH, 0.4);
    // Ink border plus a printed hairline offset
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 1, y - 1, colW + 2, photoH + 2);
    ctx.strokeStyle = 'rgba(31, 36, 41, 0.35)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(x - 4.5, y - 4.5, colW + 9, photoH + 9);
    if (tag === 'blur') drawStamp(ctx, x + colW - 41, y + 27, 'BLUR!', -0.1);
    // Caption
    ctx.font = `italic 500 14.5px ${SERIF}`;
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`Pose ${i + 1} — ${poseWord(tag)}`, x, y + photoH + 26);
    drawTagBox(ctx, tag === 'blur' ? 'BLUR!' : 'TAJAM', x + colW, y + photoH + 10, {
      align: 'right',
      filled: tag === 'blur',
    });
  }

  rule(ctx, M, W - M, 648, 1, INK);

  // Two-column body copy
  const bodyTop = 668;
  const lineH = 18.5;
  const col1 = `Sore ini kamera Posea menangkap dua pose berturut-turut. ${poseSummary(tags)} Angkat dua jari di depan kamera, gambar langsung melembut; turunkan tangan, tajamnya kembali. Tidak ada unggahan dan tidak ada awan, semuanya diproses di perangkat yang sama.`;
  const col2 =
    'Musik lo-fi orisinal Posea berputar pelan di latar, ditemani hitungan tiga, dua, satu sebelum setiap jepretan. Hasilnya bukan foto yang sempurna, melainkan catatan kecil tentang sore yang dirayakan dengan cara yang menyenangkan.';
  drawDropCapColumn(ctx, col1, M, bodyTop, colW, lineH, 9);
  const col2End = drawBodyColumn(ctx, col2, xs[1], bodyTop, colW, lineH, 6);

  // Column divider
  ctx.save();
  ctx.strokeStyle = 'rgba(31, 36, 41, 0.22)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(W / 2, bodyTop - 11);
  ctx.lineTo(W / 2, 828);
  ctx.stroke();
  ctx.restore();

  // Italic sign-off under the second column
  const signBaseline = Math.min(col2End + 10, 822);
  ctx.font = `italic 500 12.5px ${SERIF}`;
  ctx.fillStyle = MUTED;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('— Studio Posea, sore ini', W - M, signBaseline);
  ctx.textAlign = 'left';

  // Footer
  rule(ctx, M, W - M, 844, 2.5, INK);
  rule(ctx, M, W - M, 850.5, 1, INK);
  ctx.font = `600 8.5px ${MONO}`;
  ctx.fillStyle = INK;
  spacedText(ctx, 'POSEA · FOTO KITA BLUR · DIBUAT DI PERANGKATMU', W / 2, 867, 1, 'center');
}

/* ------------------------------------------------------------------ */
/* Landscape front page · 800 × 540 design units (×2 = 1600 × 1080 px) */
/* ------------------------------------------------------------------ */
function drawLandscape(
  ctx: CanvasRenderingContext2D,
  a: HTMLImageElement,
  b: HTMLImageElement,
  tags: [PoseTag, PoseTag],
  masthead: string,
  dateText: string,
): void {
  const W = 800;
  const M = 32;
  const gap = 24;

  // Top strip
  ctx.font = `600 8.5px ${MONO}`;
  ctx.fillStyle = INK;
  ctx.textBaseline = 'alphabetic';
  spacedText(ctx, 'POSEA · KABAR SORE DARI STUDIO RUMAHAN', M, 25, 1.1, 'left');
  spacedText(ctx, 'GRATIS · TANPA UNGGAHAN', W - M, 25, 1.1, 'right');
  rule(ctx, M, W - M, 33, 1, INK);

  // Masthead on the left, edition block on the right
  const mSize = fitSize(ctx, masthead, 520, 78, 700, 'serif', false, 34);
  ctx.font = `700 ${mSize}px ${SERIF}`;
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.fillText(masthead, M, 92);

  const edLabel = EDITION_LABEL;
  ctx.font = `600 8.8px ${MONO}`;
  const edW = measureSpaced(ctx, edLabel, 1.1) + 18;
  const edLeft = W - M - edW;
  ctx.fillStyle = CHAMPAGNE;
  ctx.fillRect(edLeft, 46, edW, 18);
  ctx.fillStyle = INK;
  spacedText(ctx, edLabel, edLeft + 9, 58.5, 1.1, 'left');
  ctx.font = `600 9px ${MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText(dateText.toUpperCase(), W - M, 80);
  ctx.fillStyle = MUTED;
  ctx.font = `500 8.5px ${MONO}`;
  ctx.fillText('DICETAK DI PERANGKAT · TANPA UNGGAHAN', W - M, 95);
  ctx.textAlign = 'left';

  rule(ctx, M, W - M, 106, 3, INK);
  rule(ctx, M, W - M, 112.5, 1, INK);

  // Headline + short deck
  const headline = headlineFor(tags);
  const hSize = fitSize(ctx, headline, 500, 34, 500, 'serif', true, 22);
  ctx.font = `italic 500 ${hSize}px ${SERIF}`;
  ctx.fillStyle = INK;
  ctx.textAlign = 'left';
  ctx.fillText(headline, M, 150);
  ctx.font = `600 11px ${SANS}`;
  ctx.fillStyle = MUTED;
  ctx.textAlign = 'right';
  ctx.fillText('Kabar sore dari studio rumahan.', W - M, 141);
  ctx.fillText('Dua pose dalam satu edisi.', W - M, 156);
  ctx.textAlign = 'left';
  rule(ctx, M, W - M, 168, 1, INK);

  // Two photo tiles side by side (4:3 crop of the 3:4 poses)
  const colW = (W - M * 2 - gap) / 2;
  const photoH = (colW * 3) / 4;
  const y = 184;
  const xs = [M, M + colW + gap];
  const images = [a, b];
  for (let i = 0; i < 2; i++) {
    const x = xs[i];
    const tag = tags[i];
    drawImageCover(ctx, images[i], x, y, colW, photoH, 0.34);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 1, y - 1, colW + 2, photoH + 2);
    ctx.strokeStyle = 'rgba(31, 36, 41, 0.35)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(x - 4.5, y - 4.5, colW + 9, photoH + 9);
    if (tag === 'blur') drawStamp(ctx, x + colW - 43, y + 27, 'BLUR!', -0.1, 11.5);
    ctx.font = `italic 500 14.5px ${SERIF}`;
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`Pose ${i + 1} — ${poseWord(tag)}`, x, y + photoH + 24);
    drawTagBox(ctx, tag === 'blur' ? 'BLUR!' : 'TAJAM', x + colW, y + photoH + 8, {
      align: 'right',
      filled: tag === 'blur',
    });
  }

  // Footer
  rule(ctx, M, W - M, 492, 2.5, INK);
  rule(ctx, M, W - M, 498.5, 1, INK);
  ctx.font = `600 8.5px ${MONO}`;
  ctx.fillStyle = INK;
  spacedText(ctx, 'POSEA · FOTO KITA BLUR · DIBUAT DI PERANGKATMU', W / 2, 514, 1, 'center');
}

/**
 * Composes the newspaper front page. Awaits bundled fonts first so Fraunces,
 * Plus Jakarta Sans and IBM Plex Mono are ready for canvas text, then loads
 * both poses. Throws a normal Error when the canvas or a photo is unavailable.
 */
export async function composeNewspaper(input: NewspaperInput): Promise<HTMLCanvasElement> {
  await ensureFonts();
  const { orientation } = input;
  const { width, height } = NEWS_SIZE[orientation];
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Kanvas tidak didukung peramban ini.');

  const [imgA, imgB] = await Promise.all([loadPhoto(input.photos[0]), loadPhoto(input.photos[1])]);
  const date = input.date ?? new Date();
  const dateText = new Intl.DateTimeFormat('id-ID', { dateStyle: 'full' }).format(date);
  const masthead = (input.masthead ?? MASTHEAD).trim().toUpperCase() || MASTHEAD;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.scale(2, 2); // draw in design units; the canvas is 2× for crisp export
  const designW = width / 2;
  const designH = height / 2;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, designW, designH);
  if (orientation === 'portrait') {
    drawPortrait(ctx, imgA, imgB, input.tags, masthead, dateText);
  } else {
    drawLandscape(ctx, imgA, imgB, input.tags, masthead, dateText);
  }
  drawNewsprintGrain(ctx, designW, designH, `posea-blur-${orientation}-${dateText}`);
  ctx.restore();
  return canvas;
}
