import type { FilterDef, FilterParams } from './types';

export const FILTERS: FilterDef[] = [
  { id: 'original', name: 'Asli' },
  { id: 'bw', name: 'Hitam putih', grayscale: 1, contrast: 1.08 },
  { id: 'hangat', name: 'Hangat', brightness: 1.03, saturation: 1.06, tint: [255, 176, 108, 0.1] },
  { id: 'dingin', name: 'Dingin', brightness: 1.02, saturation: 0.92, tint: [120, 158, 196, 0.1] },
  { id: 'film', name: 'Film', contrast: 0.94, saturation: 0.86, fade: 0.035, tint: [236, 196, 148, 0.08] },
  { id: 'pudar', name: 'Pudar', contrast: 0.88, saturation: 0.72, brightness: 1.04, fade: 0.08 },
  { id: 'lembut', name: 'Lembut', contrast: 0.9, saturation: 1.02, brightness: 1.05, tint: [255, 222, 214, 0.08], fade: 0.04 },
  { id: 'kontras', name: 'Kontras', contrast: 1.24, saturation: 1.05 },
  { id: 'sepia', name: 'Sepia', sepia: 0.9, contrast: 0.96, fade: 0.03 },
  { id: 'malam', name: 'Malam', contrast: 1.08, saturation: 0.8, brightness: 0.95, tint: [72, 96, 138, 0.14] },
  { id: 'rose', name: 'Rose', saturation: 0.94, tint: [196, 120, 124, 0.12], fade: 0.025 },
  { id: 'sage', name: 'Sage', saturation: 0.9, tint: [118, 142, 122, 0.13], fade: 0.025 },
  { id: 'krem', name: 'Krem', saturation: 0.84, brightness: 1.04, tint: [233, 208, 168, 0.12] },
  { id: 'retro', name: 'Retro', sepia: 0.28, contrast: 1.06, saturation: 1.08, tint: [214, 118, 92, 0.06] },
];

export const FILTER_MAP: Record<string, FilterDef> = Object.fromEntries(FILTERS.map((f) => [f.id, f]));

export function hasPixelEffect(filter: FilterParams): boolean {
  return Object.keys(filter).some((k) => k !== 'id' && k !== 'name');
}

/**
 * One pixel pipeline for every surface: preview, WebP HD, 4×6 sheet, and MP4.
 * Keeping filters out of CSS guarantees the download matches what you see.
 */
export function applyFilter(ctx: CanvasRenderingContext2D, filter: FilterParams): void {
  if (!hasPixelEffect(filter)) return;
  const { width, height } = ctx.canvas;
  const image = ctx.getImageData(0, 0, width, height);
  const d = image.data;
  const gray = filter.grayscale ?? 0;
  const sepia = filter.sepia ?? 0;
  const sat = filter.saturation ?? 1;
  const con = filter.contrast ?? 1;
  const bri = filter.brightness ?? 1;
  const fade = filter.fade ?? 0;
  const tint = filter.tint;
  const tr = tint ? tint[0] : 0;
  const tg = tint ? tint[1] : 0;
  const tb = tint ? tint[2] : 0;
  const ta = tint ? tint[3] : 0;

  for (let i = 0; i < d.length; i += 4) {
    let r = d[i];
    let g = d[i + 1];
    let b = d[i + 2];

    if (gray > 0) {
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      r += (l - r) * gray;
      g += (l - g) * gray;
      b += (l - b) * gray;
    }
    if (sepia > 0) {
      const sr = 0.393 * r + 0.769 * g + 0.189 * b;
      const sg = 0.349 * r + 0.686 * g + 0.168 * b;
      const sb = 0.272 * r + 0.534 * g + 0.131 * b;
      r += (sr - r) * sepia;
      g += (sg - g) * sepia;
      b += (sb - b) * sepia;
    }
    if (sat !== 1) {
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      r = l + (r - l) * sat;
      g = l + (g - l) * sat;
      b = l + (b - l) * sat;
    }
    if (con !== 1) {
      r = (r - 128) * con + 128;
      g = (g - 128) * con + 128;
      b = (b - 128) * con + 128;
    }
    if (bri !== 1) {
      r *= bri;
      g *= bri;
      b *= bri;
    }
    if (fade > 0) {
      const lift = fade * 255;
      const span = 1 - fade;
      r = r * span + lift;
      g = g * span + lift;
      b = b * span + lift;
    }
    if (tint && ta > 0) {
      r = r * (1 - ta) + tr * ta;
      g = g * (1 - ta) + tg * ta;
      b = b * (1 - ta) + tb * ta;
    }
    d[i] = r < 0 ? 0 : r > 255 ? 255 : r;
    d[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
    d[i + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
  }
  ctx.putImageData(image, 0, 0);
}
