import type { AnyLayout, CustomFrame, CustomLayout } from './types';
import { roundRectPath } from './draw-utils';

const ALPHA_THRESHOLD = 28;

function loadBitmap(file: File): Promise<{ width: number; height: number; source: CanvasImageSource }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight, source: img });
      // Object URL stays alive for the lifetime of the image element.
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('PNG tidak bisa dibaca. Coba simpan ulang sebagai PNG biasa.'));
    };
    img.src = url;
  });
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Berkas gagal dibaca.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Finds transparent holes in a PNG frame:
 * alpha threshold → connected components → area/aspect filter → top-left reading order.
 */
export async function analyzeCustomFrame(file: File): Promise<CustomFrame> {
  if (!file.type.includes('png') && !file.type.includes('webp')) {
    throw new Error('Frame sendiri harus berupa PNG atau WebP dengan latar transparan.');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Ukuran berkas frame di atas 12 MB. Perkecil dulu supaya cepat dimuat.');
  }
  const { width: nw, height: nh, source } = await loadBitmap(file);
  if (nw < 200 || nh < 200) throw new Error('Ukuran PNG terlalu kecil. Gunakan minimal 200 piksel.');

  const W = Math.min(360, nw);
  const H = Math.max(1, Math.round((nh / nw) * W));
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Kanvas tidak didukung peramban ini.');
  ctx.drawImage(source, 0, 0, W, H);
  const data = ctx.getImageData(0, 0, W, H).data;

  const transparent = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    transparent[i] = data[i * 4 + 3] < ALPHA_THRESHOLD ? 1 : 0;
  }
  const visited = new Uint8Array(W * H);
  const stack = new Int32Array(W * H);
  const raw: { x0: number; y0: number; x1: number; y1: number; area: number }[] = [];

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const start = y * W + x;
      if (!transparent[start] || visited[start]) continue;
      let sp = 0;
      stack[sp++] = start;
      visited[start] = 1;
      let area = 0;
      let x0 = x;
      let x1 = x;
      let y0 = y;
      let y1 = y;
      while (sp > 0) {
        const cur = stack[--sp];
        const cx = cur % W;
        const cy = (cur / W) | 0;
        area++;
        if (cx < x0) x0 = cx;
        if (cx > x1) x1 = cx;
        if (cy < y0) y0 = cy;
        if (cy > y1) y1 = cy;
        if (cx > 0) {
          const n = cur - 1;
          if (transparent[n] && !visited[n]) {
            visited[n] = 1;
            stack[sp++] = n;
          }
        }
        if (cx < W - 1) {
          const n = cur + 1;
          if (transparent[n] && !visited[n]) {
            visited[n] = 1;
            stack[sp++] = n;
          }
        }
        if (cy > 0) {
          const n = cur - W;
          if (transparent[n] && !visited[n]) {
            visited[n] = 1;
            stack[sp++] = n;
          }
        }
        if (cy < H - 1) {
          const n = cur + W;
          if (transparent[n] && !visited[n]) {
            visited[n] = 1;
            stack[sp++] = n;
          }
        }
      }
      raw.push({ x0, y0, x1, y1, area });
    }
  }

  const total = W * H;
  let holes = raw
    .map((h) => {
      const w = (h.x1 - h.x0 + 1) / W;
      const hh = (h.y1 - h.y0 + 1) / H;
      return {
        x: h.x0 / W,
        y: h.y0 / H,
        w,
        h: hh,
        area: h.area / total,
        aspect: w / Math.max(0.0001, hh),
      };
    })
    .filter(
      (h) =>
        h.area >= 0.008 &&
        h.area <= 0.82 &&
        h.w >= 0.07 &&
        h.w <= 0.96 &&
        h.h >= 0.045 &&
        h.h <= 0.96 &&
        h.aspect >= 0.18 &&
        h.aspect <= 5.5,
    );

  if (holes.length === 0) {
    throw new Error(
      'Tidak ada lubang transparan yang terdeteksi. Pastikan area foto benar-benar transparan (alpha 0), bukan putih.',
    );
  }

  // If a PNG has many decorative cut-outs, keep the largest photo-sized ones.
  if (holes.length > 8) {
    holes = holes.sort((a, b) => b.area - a.area).slice(0, 8);
  }

  // Sort in reading order: group rows, then left to right.
  holes.sort((a, b) => a.y + a.h / 2 - (b.y + b.h / 2));
  const rows: typeof holes[] = [];
  for (const hole of holes) {
    const cy = hole.y + hole.h / 2;
    const row = rows.find((r) => Math.abs(r[0].y + r[0].h / 2 - cy) < Math.max(0.05, r[0].h * 0.5));
    if (row) row.push(hole);
    else rows.push([hole]);
  }
  const sorted = rows.flatMap((row) => row.sort((a, b) => a.x - b.x));

  const dataUrl = await fileToDataUrl(file);
  return {
    name: file.name.replace(/\.png$/i, '').slice(0, 40) || 'Frame sendiri',
    dataUrl,
    aspect: nw / nh,
    holes: sorted.map(({ x, y, w, h }) => ({ x, y, w, h })),
  };
}

export function makeCustomLayout(custom: CustomFrame): CustomLayout {
  const D = 600 / custom.aspect;
  return {
    id: 'custom',
    custom: true,
    name: 'Frame sendiri',
    poses: custom.holes.length,
    width: 600,
    height: D,
    aspect: custom.aspect,
    slots: custom.holes.map((h) => ({ x: h.x * 600, y: h.y * D, w: h.w * 600, h: h.h * D })),
  };
}

/** A ready-to-edit PNG template: opaque porcelain frame with transparent openings. */
export function createTemplatePng(layout: AnyLayout): string {
  const W = 1200;
  const H = Math.round((W * layout.height) / layout.width);
  const u = W / 600;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  ctx.fillStyle = '#EFEDE8';
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'destination-out';
  for (const s of layout.slots) {
    roundRectPath(ctx, s.x * u, s.y * u, s.w * u, s.h * u, 14 * u);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  return c.toDataURL('image/png');
}
