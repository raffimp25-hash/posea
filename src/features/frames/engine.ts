import { FILTER_MAP, applyFilter, hasPixelEffect } from './filters';
import { DEFAULT_FRAME_ID, FRAME_MAP } from './frames';
import { PALETTES } from './palettes';
import type {
  AnyLayout,
  CustomFrame,
  DrawLayer,
  FilterDef,
  FrameDef,
  PaletteId,
  SongInfo,
} from './types';
import { MONO, SANS, SERIF, drawMark, fitSize, roundRectPath, setFont, withAlpha } from './draw-utils';

const BASE = import.meta.env.BASE_URL;
export const DEMO_PHOTOS = [
  `${BASE}demo/portrait-1.jpg`,
  `${BASE}demo/portrait-2.jpg`,
  `${BASE}demo/portrait-3.jpg`,
  `${BASE}demo/portrait-4.jpg`,
  `${BASE}demo/portrait-5.jpg`,
  `${BASE}demo/portrait-6.jpg`,
];

export const STICKERS: { id: string; name: string }[] = [
  { id: 'pita', name: 'Pita' },
  { id: 'hati', name: 'Hati' },
  { id: 'bunga', name: 'Bunga' },
  { id: 'bintang', name: 'Bintang' },
  { id: 'kamera', name: 'Kamera' },
  { id: 'bulan', name: 'Bulan' },
  { id: 'awan', name: 'Awan' },
  { id: 'kilau', name: 'Kilau' },
  { id: 'tiket', name: 'Tiket' },
  { id: 'daun', name: 'Daun' },
  { id: 'balon', name: 'Balon' },
  { id: 'senyum', name: 'Senyum' },
  { id: 'kupu', name: 'Kupu-kupu' },
  { id: 'ceri', name: 'Ceri' },
  { id: 'petir', name: 'Petir' },
  { id: 'mahkota', name: 'Mahkota' },
];

const imageCache = new Map<string, Promise<HTMLImageElement>>();

export function loadImage(src: string): Promise<HTMLImageElement> {
  let p = imageCache.get(src);
  if (!p) {
    p = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => {
        imageCache.delete(src);
        reject(new Error(`Gagal memuat gambar: ${src.slice(0, 60)}`));
      };
      img.src = src;
    });
    imageCache.set(src, p);
  }
  return p;
}

let fontsPromise: Promise<void> | null = null;

export function ensureFonts(): Promise<void> {
  if (!fontsPromise) {
    const loads: Promise<unknown>[] = [];
    const sample = 'Posea 0123456789';
    for (const spec of [
      `500 40px ${SERIF}`,
      `600 40px ${SERIF}`,
      `700 40px ${SERIF}`,
      `italic 500 40px ${SERIF}`,
      `500 16px ${SANS}`,
      `600 16px ${SANS}`,
      `700 16px ${SANS}`,
      `800 16px ${SANS}`,
      `500 12px ${MONO}`,
      `600 12px ${MONO}`,
    ]) {
      loads.push(document.fonts.load(spec, sample).catch(() => undefined));
    }
    fontsPromise = Promise.all(loads).then(() => undefined);
  }
  return fontsPromise;
}

export function formatDateLong(d: Date): string {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
}

export function formatDateShort(d: Date): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}.${mm}.${d.getFullYear()}`;
}

export interface RenderOptions {
  layout: AnyLayout;
  frameId: string;
  paletteId: PaletteId;
  title: string;
  filterId: string;
  song: SongInfo;
  /** Real photos (data URLs). Omitted means the bundled demo portraits. */
  photos?: (string | null)[] | null;
  /** Optional uploaded song cover (data URL) used by the Lagu Pilihan frame. */
  songCover?: string | null;
  layers?: DrawLayer[];
  customFrame?: CustomFrame | null;
  width: number;
  selectedLayerId?: string | null;
  date?: Date;
  demoOffset?: number;
  /** Optional subtle camera zoom (>= 1) per slot for Live Photo motion frames. */
  slotZoom?: number;
  /** Normalized pan offset (-0.5..0.5) applied when slotZoom > 1. */
  slotPanX?: number;
  slotPanY?: number;
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
  focusY = 0.4,
  zoom = 1,
  panX = 0,
  panY = 0,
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
  if (zoom > 1.001) {
    const zsw = sw / zoom;
    const zsh = sh / zoom;
    sx = Math.max(0, Math.min(iw - zsw, sx + (sw - zsw) * (0.5 + panX)));
    sy = Math.max(0, Math.min(ih - zsh, sy + (sh - zsh) * (0.5 + panY)));
    sw = zsw;
    sh = zsh;
  }
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
}

function drawPlaceholder(
  ctx: CanvasRenderingContext2D,
  slot: { x: number; y: number; w: number; h: number },
  color: string,
  radius: number,
  label = 'Belum ada foto',
): void {
  ctx.save();
  fill(ctx, slot.x, slot.y, slot.w, slot.h, withAlpha(color, 0.09), radius);
  // simple authored frame glyph, not an emoji
  const cx = slot.x + slot.w / 2;
  const cy = slot.y + slot.h / 2 - 8;
  ctx.strokeStyle = withAlpha(color, 0.3);
  ctx.lineWidth = 2;
  roundRectPath(ctx, cx - 28, cy - 22, 56, 44, 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.font = `500 11px ${MONO}`;
  ctx.fillStyle = withAlpha(color, 0.5);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, cy + 42);
  ctx.restore();
}

function fill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  r = 0,
): void {
  ctx.fillStyle = color;
  if (r > 0) {
    roundRectPath(ctx, x, y, w, h, r);
    ctx.fill();
  } else {
    ctx.fillRect(x, y, w, h);
  }
}

async function resolvePhotoSrcs(opts: RenderOptions, count: number): Promise<(string | null)[]> {
  const out: (string | null)[] = [];
  for (let i = 0; i < count; i++) {
    // With real session photos, empty slots stay empty so bundled demo portraits
    // never sneak into someone's personal sheet.
    if (opts.photos !== null && opts.photos !== undefined) {
      out.push(opts.photos[i] || null);
    } else {
      const offset = opts.demoOffset ?? 0;
      out.push(DEMO_PHOTOS[(i + offset) % DEMO_PHOTOS.length]);
    }
  }
  return out;
}

async function drawPhotoInSlot(
  ctx: CanvasRenderingContext2D,
  u: number,
  slot: { x: number; y: number; w: number; h: number },
  radius: number,
  img: HTMLImageElement | null,
  filter: FilterDef,
  paletteColor: string,
  zoom = 1,
  panX = 0,
  panY = 0,
): Promise<void> {
  ctx.save();
  roundRectPath(ctx, slot.x, slot.y, slot.w, slot.h, radius);
  ctx.clip();
  if (!img) {
    drawPlaceholder(ctx, slot, paletteColor, radius);
    ctx.restore();
    return;
  }
  const dw = Math.max(2, Math.round(slot.w * u));
  const dh = Math.max(2, Math.round(slot.h * u));
  const tmp = document.createElement('canvas');
  tmp.width = dw;
  tmp.height = dh;
  const tctx = tmp.getContext('2d', { willReadFrequently: true });
  if (!tctx) {
    ctx.restore();
    return;
  }
  tctx.imageSmoothingEnabled = true;
  tctx.imageSmoothingQuality = 'high';
  drawCover(tctx, img, dw, dh, 0.4, zoom, panX, panY);
  if (hasPixelEffect(filter)) applyFilter(tctx, filter);
  ctx.drawImage(tmp, slot.x, slot.y, slot.w, slot.h);
  ctx.restore();
}

function stickerFontSize(ctx: CanvasRenderingContext2D, layer: Extract<DrawLayer, { kind: 'text' }>, size: number): number {
  const family = layer.font === 'serif' ? 'serif' : 'sans';
  const weight = layer.font === 'strong' ? 800 : 600;
  return fitSize(ctx, layer.text, 530, size, weight, family, false, 10);
}

/** Width and height (in 600px design units) of a date/logo stamp plate. */
export function stampPlateSize(size: number): { w: number; h: number } {
  const w = size * 600;
  return { w, h: Math.max(30, Math.min(64, w * 0.26)) };
}

const STAMP_WORDMARK = 'Posea';

function drawStampLayer(
  ctx: CanvasRenderingContext2D,
  layer: Extract<DrawLayer, { kind: 'stamp' }>,
  palette: { bg: string; ink: string },
  dateText: string,
): void {
  const { showDate, showLogo } = layer;
  if (!showDate && !showLogo) return;
  const { w: W, h } = stampPlateSize(layer.size);
  const radius = h / 2;
  const both = showDate && showLogo;

  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  // Paper plate + hairline border, built from the active palette so it reads on light and dark frames.
  fill(ctx, -W / 2, -h / 2, W, h, withAlpha(palette.bg, 0.94), radius);
  ctx.strokeStyle = withAlpha(palette.ink, 0.22);
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, -W / 2 + 0.75, -h / 2 + 0.75, Math.max(1, W - 1.5), Math.max(1, h - 1.5), Math.max(0, radius - 0.75));
  ctx.stroke();

  const pad = Math.max(h * 0.34, radius * 0.62);
  const inner = Math.max(10, W - pad * 2);
  let dateSize = h * (both ? 0.3 : 0.36);
  let logoSize = h * (both ? 0.36 : 0.44);
  let markR = h * (both ? 0.2 : 0.24);
  let markGap = h * (both ? 0.1 : 0.12);
  let gap = both ? h * 0.24 : 0;
  let ruleW = Math.max(1.3, h * 0.028);

  const measure = () => {
    let dw = 0;
    let lw = 0;
    if (showDate) {
      setFont(ctx, dateSize, 600, 'sans');
      dw = ctx.measureText(dateText).width;
    }
    if (showLogo) {
      setFont(ctx, logoSize, 600, 'serif');
      lw = markR * 2 + markGap + ctx.measureText(STAMP_WORDMARK).width;
    }
    return { dw, lw, total: dw + lw + (both ? gap * 2 + ruleW : 0) };
  };

  let m = measure();
  if (m.total > inner) {
    // Scale every piece down together so the plate keeps its proportions.
    const f = Math.max(0.5, inner / m.total);
    dateSize *= f;
    logoSize *= f;
    markR *= f;
    markGap *= f;
    gap *= f;
    ruleW *= f;
    m = measure();
  }
  if (m.total > inner) {
    // Very narrow plate: fit the date to the leftover room, then shrink the logo if still too wide.
    if (showDate) {
      const reserve = m.lw + (both ? gap * 2 + ruleW : 0);
      const avail = Math.max(8, inner - reserve);
      dateSize = fitSize(ctx, dateText, avail, dateSize, 600, 'sans', false, Math.max(5, dateSize * 0.55));
      m = measure();
    }
    if (m.total > inner && showLogo) {
      const reserve = showDate ? m.dw + (both ? gap * 2 + ruleW : 0) : 0;
      const avail = Math.max(8, inner - reserve);
      const f2 = Math.min(1, avail / Math.max(1, m.lw));
      logoSize *= f2;
      markR *= f2;
      markGap *= f2;
      m = measure();
    }
  }

  const yText = h * 0.02;
  let x = -m.total / 2;

  if (showDate) {
    setFont(ctx, dateSize, 600, 'sans');
    ctx.fillStyle = palette.ink;
    ctx.textAlign = 'left';
    ctx.fillText(dateText, x, yText);
    x += m.dw;
  }

  if (both) {
    x += gap;
    ctx.fillStyle = withAlpha(palette.ink, 0.32);
    roundRectPath(ctx, x, -h * 0.18, ruleW, h * 0.36, ruleW / 2);
    ctx.fill();
    x += ruleW + gap;
  }

  if (showLogo) {
    drawMark(ctx, x + markR, markR * 0.12, markR, palette.ink);
    x += markR * 2 + markGap;
    setFont(ctx, logoSize, 600, 'serif');
    ctx.fillStyle = palette.ink;
    ctx.textAlign = 'left';
    ctx.fillText(STAMP_WORDMARK, x, yText);
  }

  ctx.restore();
}

function layerBounds(
  ctx: CanvasRenderingContext2D,
  layer: DrawLayer,
  designW: number,
  designH: number,
): { cx: number; cy: number; w: number; h: number } {
  const cx = layer.x * designW;
  const cy = layer.y * designH;
  if (layer.kind === 'sticker') {
    const s = layer.size * designW;
    return { cx, cy, w: s, h: s };
  }
  if (layer.kind === 'stamp') {
    const { w, h } = stampPlateSize(layer.size);
    return { cx, cy, w: w + 16, h: h + 10 };
  }
  const size = layer.size * designW;
  const fs = stickerFontSize(ctx, layer, size);
  ctx.font = `${layer.font === 'strong' ? 800 : 600} ${fs}px ${layer.font === 'serif' ? SERIF : SANS}`;
  const w = Math.min(530, ctx.measureText(layer.text).width) + 16;
  return { cx, cy, w, h: fs * 1.2 + 8 };
}

export async function renderComposition(opts: RenderOptions): Promise<HTMLCanvasElement> {
  const { layout, width } = opts;
  const height = Math.round((width * layout.height) / layout.width);
  const u = width / layout.width;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: false });
  if (!ctx) throw new Error('Kanvas tidak didukung peramban ini.');

  await ensureFonts();
  const palette = PALETTES[opts.paletteId] ?? PALETTES.putih;
  const frame: FrameDef | undefined = FRAME_MAP[opts.frameId];
  const filter = FILTER_MAP[opts.filterId] ?? FILTER_MAP.original;
  const date = opts.date ?? new Date();
  const D = layout.height;
  const isCustom = layout.id === 'custom' && !!opts.customFrame && !frame;
  const title = opts.title.trim() || frame?.sampleTitle || 'Posea';

  const realFrame = !isCustom ? frame ?? FRAME_MAP[DEFAULT_FRAME_ID] : undefined;
  const drawTitle = realFrame ? title : opts.title.trim() || 'Posea';

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.scale(u, u);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  const args = {
    ctx,
    W: layout.width,
    H: D,
    D,
    layout,
    palette,
    title: drawTitle,
    dateText: formatDateLong(date),
    dateShort: formatDateShort(date),
    song: opts.song,
    frame: realFrame as FrameDef,
    u,
    cover: null,
  };

  if (isCustom && opts.customFrame) {
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, 600, D);
  } else if (realFrame) {
    realFrame.back(args);
  } else {
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, 600, D);
  }

  // Photos
  const sources = await resolvePhotoSrcs(opts, layout.slots.length);
  const images = await Promise.all(
    sources.map(async (src) => {
      if (!src) return null;
      try {
        return await loadImage(src);
      } catch {
        return null;
      }
    }),
  );
  for (let i = 0; i < layout.slots.length; i++) {
    const z = opts.slotZoom ?? 1;
    const px = opts.slotPanX ? opts.slotPanX * (i % 2 === 0 ? 1 : -1) : 0;
    const py = opts.slotPanY ?? 0;
    await drawPhotoInSlot(ctx, u, layout.slots[i], realFrame?.slotRadius ?? 0, images[i], filter, palette.ink, z, px, py);
  }

  // Front decoration, built-in cutout WebP overlay, or uploaded custom PNG overlay.
  if (isCustom && opts.customFrame) {
    try {
      const overlay = await loadImage(opts.customFrame.dataUrl);
      ctx.drawImage(overlay, 0, 0, 600, D);
    } catch {
      // The frame analysis already succeeded once, so this is only a decode hiccup.
    }
  } else if (realFrame?.overlaySrc) {
    try {
      const overlay = await loadImage(realFrame.overlaySrc);
      ctx.drawImage(overlay, 0, 0, 600, D);
    } catch {
      // Overlay load failed; photos stay visible cleanly.
    }
  } else if (realFrame?.front) {
    realFrame.front(args);
  }

  // Stickers and text
  for (const layer of opts.layers ?? []) {
    const cx = layer.x * 600;
    const cy = layer.y * D;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((layer.rotation * Math.PI) / 180);
    ctx.globalAlpha = layer.opacity;
    if (layer.kind === 'sticker') {
      const size = layer.size * 600;
      try {
        const img = await loadImage(`${BASE}stickers/${layer.stickerId}.svg`);
        ctx.drawImage(img, -size / 2, -size / 2, size, size);
      } catch {
        // Missing sticker asset is skipped rather than breaking the export.
      }
    } else if (layer.kind === 'stamp') {
      drawStampLayer(ctx, layer, palette, args.dateText);
    } else {
      const size = layer.size * 600;
      const fs = stickerFontSize(ctx, layer, size);
      const family = layer.font === 'serif' ? SERIF : SANS;
      const weight = layer.font === 'strong' ? 800 : 600;
      ctx.font = `${weight} ${fs}px ${family}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const text = layer.text.length > 46 ? `${layer.text.slice(0, 45)}…` : layer.text;
      ctx.shadowColor = 'rgba(0,0,0,0.28)';
      ctx.shadowBlur = Math.max(3, fs * 0.06);
      ctx.shadowOffsetY = Math.max(1.5, fs * 0.035);
      ctx.fillStyle = layer.color;
      ctx.fillText(text, 0, fs * 0.04);
    }
    ctx.restore();
  }

  // Editor selection ring (never included in exports).
  if (opts.selectedLayerId) {
    const layer = (opts.layers ?? []).find((l) => l.id === opts.selectedLayerId);
    if (layer) {
      const b = layerBounds(ctx, layer, 600, D);
      ctx.save();
      ctx.translate(b.cx, b.cy);
      ctx.rotate((layer.rotation * Math.PI) / 180);
      ctx.setLineDash([7, 5]);
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      roundRectPath(ctx, -b.w / 2 - 6, -b.h / 2 - 6, b.w + 12, b.h + 12, 8);
      ctx.stroke();
      ctx.strokeStyle = '#262B31';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#262B31';
      for (const [hx, hy] of [
        [-b.w / 2 - 6, -b.h / 2 - 6],
        [b.w / 2 + 6, -b.h / 2 - 6],
        [-b.w / 2 - 6, b.h / 2 + 6],
        [b.w / 2 + 6, b.h / 2 + 6],
      ]) {
        ctx.beginPath();
        ctx.arc(hx, hy, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  ctx.restore();
  return canvas;
}

/** Renders one small filtered preview for the filter picker. */
export async function renderFilterPreview(filterId: string, size = 84): Promise<string> {
  await ensureFonts();
  const img = await loadImage(`${BASE}demo/portrait-1.jpg`);
  const w = size;
  const h = Math.round(size * 1.06);
  const c = document.createElement('canvas');
  c.width = w * 2;
  c.height = h * 2;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  drawCover(ctx, img, c.width, c.height, 0.32);
  const f = FILTER_MAP[filterId];
  if (f) applyFilter(ctx, f);
  return c.toDataURL('image/jpeg', 0.86);
}
